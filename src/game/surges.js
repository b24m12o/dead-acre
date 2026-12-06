/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { placeNight } from './setpieces.js';
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { TAU, clamp, d2, pick, rand } from '../core/util.js';
import { saveMeta } from '../core/settings.js';
import { WEAPON_NIGHTS, nextGuns } from './arsenal.js';
import { MW, TILE, WH, WW, cars, crystals, grid, isWall, ttype } from '../world/map.js';
import { flow } from '../world/nav.js';
import { MUS } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { banner, bossNight, buildWave, lastNight, spawnPoint } from './waves.js';
import { shake, sparks } from '../render/effects.js';
import { dropCrate } from './combat.js';
import { startAlarm } from './noise.js';
import { FINAL_NIGHT } from './districts.js';
import { statMax } from './challenges.js';
import { nightSetup, objKey, objName } from './objectives.js';
import { EV_NAME, RADIO, radio, tip } from '../audio/radio.js';
import { OBJ_TIP } from './objective-flow.js';
import { BOSS_PRE, bossEntrance, bossName, bossType } from './boss-flow.js';
import { digPits } from '../actors/grave-pits.js';
import { tutStart, tutWanted } from './tutorial.js';
import { choiceLights, choiceNight } from './radio-choice.js';
import { laterNight, viaAmbush, viaNight } from './routes.js';
import { dirReset } from './director.js';
function surgeCuts(m) {
  const n = Math.random() < 0.25 ? 0 : Math.random() < 0.6 ? 1 : 2, // breathers between them
    at = [];
  for (let k = 0; k < n; k++) {
    let f = 0;
    for (let t = 0; t < 12; t++) {
      f = rand(0.22, 0.8);
      if (at.every(g => Math.abs(g - f) > 0.18)) break;
    }
    at.push(f);
  }
  return at.sort((a, b) => a - b).map(f => Math.round(m * f));
}
function surgePlan(w) {
  if (bossNight(w) || w < 2 || GS.RUN.tut || GS.RUN.practice || GS.horde) return null; // a horde night has no surges: the horde is the night
  const n = GS.queue.length;
  {
    let cut = Math.round(n * 0.08);
    for (let i = GS.queue.length - 1; i >= 0 && cut > 0; i--)
      if (GS.queue[i] === 'skitter') {
        GS.queue.splice(i, 1);
        cut--;
      }
  } // the dead come bunched up now, so a few less of them
  const m = GS.queue.length,
    sg = {
      m,
      i: 0,
      n: 0,
      cuts: surgeCuts(m), // one to three surges, breaking at no set point: a night can't be read ahead
      lull: 0,
      quiet: 0,
      horde: null,
      piece: null,
    };
  if (GS.RUN.sig === 'alarm') sg.piece = GS.RUN.sig;
  else if (w >= 6 && !GS.RUN.sig && Math.random() < 0.3)
    sg.piece = Math.random() < 0.6 || !cars.some(c => c.hasAlarm && !c.alarmUsed && !c.dead) ? 'horde' : 'alarm';
  return sg;
}
export function surgeLull(SG, dt) {
  SG.lull -= dt;
  let alive = 0; // only the ones still in it: near you, or onto you. A few wandering far off, unaware, don't hold the next surge back
  for (const e of GS.enemies)
    if (!e.dead && !e.dormant && (e.aw > 0 || e.los || d2(e.x, e.y, GS.P.x, GS.P.y) < (600 * GK) ** 2)) alive++;
  if (alive <= 3 || SG.lull <= 0) {
    SG.quiet = (SG.quiet || 0) + dt;
    if (SG.quiet >= 2 || SG.lull <= -4) surgeGo(SG);
  }
}
function surgeGo(SG) {
  SG.lull = 0;
  SG.quiet = 0;
  GS.spawnT = 0.4;
  const last = SG.i >= SG.cuts.length;
  MUS.sting = true;
  MUS.floor = last && SG.piece === 'horde' ? 0.85 : last ? 0.65 : 0.5;
  MUS.floorT = GS.time + (last ? 16 : 10);
  if (last && SG.piece === 'horde') {
    const a = rand(0, TAU),
      dir = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][
        Math.round((((a % TAU) + TAU) % TAU) / (TAU / 8)) % 8
      ];
    SG.horde = { a, x: GS.P.x + Math.cos(a) * 640 * GK, y: GS.P.y + Math.sin(a) * 640 * GK, t: GS.time + 8 };
    showStreak('Horde', `They are coming up out of the ground to the ${dir}`, true);
    radio('Nine, big group breaking through on your ' + dir + ' side. Find a choke point.');
    sfx.rumble(GS.P.x + Math.cos(a) * 400, GS.P.y + Math.sin(a) * 400);
    shake(0.12);
    return;
  }
  if (last && SG.piece === 'alarm') {
    const c = cars
      .filter(
        c =>
          c.hasAlarm &&
          !c.alarmUsed &&
          !c.dead &&
          d2(c.x, c.y, GS.P.x, GS.P.y) > (220 * GK) ** 2 &&
          d2(c.x, c.y, GS.P.x, GS.P.y) < (700 * GK) ** 2
      )
      .sort(() => Math.random() - 0.5)[0];
    if (c) {
      startAlarm(c);
      showStreak('Car alarm', 'Something set one off · it pulls them in, use it');
      return;
    }
  }
  sfx.growl && sfx.growl(GS.P.x + rand(-300, 300), GS.P.y + rand(-300, 300));
}
export function hordeSpot(H) {
  // up out of the ground in one stretch of the map, the way the horde came
  for (let k = 0; k < 30; k++) {
    const a = H.a + rand(-0.45, 0.45),
      d = rand(560, 760) * GK,
      x = clamp(GS.P.x + Math.cos(a) * d, 4 * TILE, WW - 4 * TILE),
      y = clamp(GS.P.y + Math.sin(a) * d, 4 * TILE, WH - 4 * TILE),
      tx = Math.floor(x / TILE),
      ty = Math.floor(y / TILE);
    let ok = flow[ty * MW + tx] < 65535;
    for (let j = -1; j <= 1 && ok; j++)
      for (let i = -1; i <= 1; i++)
        if (isWall(tx + i, ty + j)) {
          ok = false;
          break;
        }
    if (ok) return [x, y];
  }
  return spawnPoint(460, false);
}
export function startWave() {
  for (const c of GS.crates) if (c.dawn) c.dawn = false; // last dawn's drop is just a crate now
  GS.nightLive = true;
  GS.nightT0 = GS.time; // when tonight began: the radio has its say at the start, then keeps quiet (radio.js)
  GS.wave++;
  laterNight(); // the pharmacy's bandages run out after their third night
  GS.queue = buildWave(GS.wave);
  GS.spawnT = 0.3;
  const qb = bossNight(GS.wave),
    last = lastNight(GS.wave);
  nightSetup();
  placeNight(); // what this place does tonight (setpieces.js)
  viaAmbush(); // the way you came: waiting for you as night falls
  choiceLights(); // the streetlights, if you had a say in them this morning
  GS.RUN.sg = surgePlan(GS.wave);
  dirReset(); // the director starts each night fresh
  const evTxt = GS.ev ? EV_NAME[GS.ev] + ' · ' : '',
    why = [viaNight(GS.wave), choiceNight(GS.wave)]
      .filter(c => c && c.why)
      .map(c => ' · ' + c.why)
      .join(''); // the cost of this morning's choices, said where it lands
  if (qb) {
    const bt = bossType();
    banner(last ? `Night ${GS.wave} · the last night` : `Night ${GS.wave}`, BOSS_PRE[bt], true);
    if (bt === 'grave') digPits(); // the sexton's open graves, dug for the morning (actors/grave-pits.js)
    bossEntrance(bt);
  } else
    banner(
      GS.RUN.hm ? `Horde ${GS.wave}` : `Night ${GS.wave}`,
      GS.RUN.hm
        ? `${GS.horde ? GS.horde.n : ''} of them${GS.wave === 1 ? ' · lay your traps before they come' : ''}`
        : GS.wave === 1 && true && !GS.RUN.endless
          ? `Survive till dawn · ${FINAL_NIGHT} nights to the evac`
          : (GS.obj
              ? evTxt + objName()
              : evTxt +
                (GS.RUN.low ? `Lying low · ${GS.queue.length} dead walking` : `${GS.queue.length} dead walking`)) + why,
      GS.ev === 'blood',
      why ? 3.6 : 2.2
    );
  if (GS.obj && true) {
    GS.meta.tips = GS.meta.tips || {};
    const o = objKey();
    if (!GS.meta.tips[o]) {
      GS.meta.tips[o] = 1;
      saveMeta();
      const nm = objName();
      const full = (o === 'hale' || o === 'rescue') && GS.buddies.length >= 3,
        tx = full
          ? o === 'hale'
            ? 'Reach Dr. Hale and keep her alive till dawn. Your team is full: she rides with the convoy'
            : 'Reach them and keep them alive till dawn. Your team is full: they head for the convoy'
          : OBJ_TIP[o];
      GS.later.push({ t: 0.5, fn: () => showStreak(nm, tx) });
    }
  }
  {
    radio(
      GS.wave === 1 && !GS.RUN.endless
        ? RADIO.n1
        : last
          ? RADIO.last
          : qb
            ? null
            : GS.ev
              ? RADIO.ev[GS.ev]
              : !GS.obj && Math.random() < 0.55
                ? pick(RADIO.night)
                : null,
      null,
      GS.wave === 1 || last ? 2 : 1
    );
    if (GS.obj) {
      const ro = RADIO.obj[objKey()];
      radio(typeof ro === 'function' ? ro() : ro);
    }
  }
  if (qb) {
    const bb = $('bossBox').firstElementChild;
    if (bb) bb.textContent = bossName();
  }
  for (const b of GS.barrels)
    if (b.dead && Math.random() < 0.5) {
      b.dead = false;
      b.hp = 20;
    }
  if (GS.wave === 1 && WEAPON_NIGHTS[1] && nextGuns().length) {
    const gs = nextGuns();
    dropCrate(gs[0], gs[1]);
  } /* the convoy's drops now come at dawn, for the night ahead (see dawnDrops) */
  for (const c of crystals)
    if (
      !c.alive &&
      Math.random() < 0.45 &&
      d2(c.x, c.y, GS.P.x, GS.P.y) > (90 * GK) ** 2 &&
      !GS.enemies.some(e => d2(c.x, c.y, e.x, e.y) < (e.r + 30 * GK) ** 2)
    ) {
      c.alive = true;
      c.hp = 40 + GS.wave * 8;
      c.grow = 1;
      sparks(c.x, c.y - 8, [1, 0.85, 0.5], 8, 200);
      const i = c.ty * MW + c.tx;
      grid[i] = 1;
      ttype[i] = 4;
      GS.flowTile = -1;
    }
  if (tutWanted()) tutStart();
  if (!GS.RUN.tut && !GS.RUN.practice && GS.wave <= 2) GS.later.push({ t: 6, fn: () => tip('ability') });
  if (!GS.RUN.hm) statMax('maxNight', GS.wave - 1); // Horde Mode's waves are not nights of the campaign
}
/* ---------- objectives in play ---------- */
