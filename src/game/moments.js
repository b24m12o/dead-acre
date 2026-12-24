/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The first three places on the road each have one thing that belongs to them, and that you can turn on the dead:
//  - Main Street, the diner: somebody chained its door with a crowd inside. They press at the lit windows. Noise near it
//    works them up, the glass cracking as it goes, till they come out; on the last night here they come with its last
//    surge anyway. Fire or a blast at its front catches them all in there. Either way they're the night's own dead, no more
//  - St. Mary's, the school bell: still on its timer. It pulls the dead into the yard for a while. A round through it
//    rings it, or shuts it up
//  - the gas station: the power comes back under the canopy, and the dead who haven't found you go to the light, onto the
//    forecourt, by the pumps (station.js). You're seen from further in it too. The breaker box by the shop cuts it
import { GS } from '../core/gs.js';
import { TAU, clamp, d2, rand } from '../core/util.js';
import { MW, TILE, houses, roofs } from '../world/map.js';
import { BELL_AT } from '../world/layouts.js';
import { WINAT } from '../render/blocks.js';
import { addLight, lineQ, quad } from '../render/sprites.js';
import { R } from '../render/atlas.js';
import { breakWindow } from '../world/wear.js';
import { clueLights, tickClues } from '../world/clues.js';
import { ignite } from '../world/fire.js';
import { sparks } from '../render/effects.js';
import { sfx } from '../audio/sfx.js';
import { RADIO, radio } from '../audio/radio.js';
import { showStreak } from '../ui/callouts.js';
import { makeEnemy } from '../actors/enemies.js';
import { doorDown } from './doors.js';
import { startFlare } from './gadgets.js';
import { bossNight } from './waves.js';

export const DINER = {
  crowd: 8, // how many are in there
  ear: 300, // a shot this near its front works them up: most at the door, nothing out here
  shot: 0.07, // how much, right at the door (1: they're out)
  calm: 0.012, // and how fast they settle, a second
  fire: 70, // flames this near its front get in
};
export const BELL = { dur: 18, reach: 780, rest: 1.2, late: 40 };
export const CANOPY = { dur: 30, reach: 620, r: 330, late: 40, box: 330 };
GS.diner = null;
GS.bell = null;
GS.canopy = null;

const live = () => GS.nightLive && !GS.nightDone && GS.state === 'play' && !(GS.RUN && GS.RUN.tut);
const say = key => {
  // each explained once a run
  const T = (GS.RUN.told = GS.RUN.told || {});
  if (T[key]) return;
  T[key] = 1;
  radio(RADIO.place[key], 'Reyes', 2); // (Hawk only has the channel later, nights 11 and 12)
};
// a new map: what of the three it has (run.js, once its doors are hung)
export function momentsReset() {
  GS.diner = GS.bell = GS.canopy = null;
  const R0 = GS.RUN || {},
    h = houses.find(o => o.shop === 'diner');
  if (h) {
    const y = (h.y + h.h) * TILE,
      door = GS.doors.find(b => b.side === 2 && b.y > y - TILE && b.x > h.x * TILE && b.x < (h.x + h.w) * TILE),
      wins = [...WINAT.values()].filter(w => {
        const tx = w.i % MW,
          ty = Math.floor(w.i / MW);
        return ty === h.y + h.h - 1 && tx > h.x && tx < h.x + h.w - 1;
      });
    if (door) {
      GS.diner = { h, door, wins, x: door.x, y, st: R0.diner || 'full', press: 0, bangT: 1, n: 0 };
      if (GS.diner.st === 'full') {
        door.locked = door.chained = true;
        door.key = 'chain';
        for (const w of wins) w.crowd = true;
      } else {
        door.broken = true;
        for (const w of wins) breakWindow(w.i, false);
        h.burning = GS.diner.st === 'burnt';
        for (const w of wins) w.fire = h.burning;
      } // (come back to on a Continue: as you left it)
    }
  }
  if (houses.some(o => o.style === 'store' && o.x === 28 && o.y === 36) && BELL_AT.on) {
    const [tx, ty] = BELL_AT.tile;
    GS.bell = { i: ty * MW + tx, x: (tx + 0.5) * TILE, y: (ty + 1) * TILE, f: null, hitT: -9 };
  }
  const rf = roofs.find(r => r.reg === 'gs_roof');
  if (rf) GS.canopy = { x: rf.x, y: rf.y, on: 0, cut: false, f: null };
}
// tonight (setpieces.js): the ones on a timer
export function momentsNight() {
  const late = (t, fn) => GS.later.push({ t, fn: () => live() && fn() });
  if (GS.canopy) GS.canopy.cut = false;
  // (a boss's night and a horde's have no surges to hang them on)
  if (bossNight(GS.wave) || GS.horde || GS.RUN.sig === 'horde') {
    if (GS.bell) late(BELL.late, ringBell);
    if (GS.canopy) late(CANOPY.late, canopyOn);
    if (GS.diner && GS.wave >= 2) late(BELL.late, () => burst(false));
  }
  if (GS.diner && GS.diner.st === 'full' && GS.diner.open) late(3, () => burst(false)); // (its glass went at dawn)
}
// a new surge (surges.js): i, and whether it's the night's last
export function momentsSurge(i, last) {
  if (!live()) return;
  if (GS.bell && i === 1) ringBell();
  if (GS.canopy && (i === 1 || last)) canopyOn();
  if (GS.diner && GS.diner.st === 'full' && last && GS.wave >= 2) burst(false);
}

// ---- the diner ----
const toFront = (D, x, y) => {
  const x0 = (D.h.x + 1) * TILE,
    x1 = (D.h.x + D.h.w - 1) * TILE;
  return Math.hypot(x - clamp(x, x0, x1), y - D.y);
};
// a shot, near it (noise.js)
export function dinerHears(x, y) {
  const D = GS.diner;
  if (!D || D.st !== 'full' || !live()) return;
  const d = toFront(D, x, y);
  if (d < DINER.ear) D.press = Math.min(1.05, D.press + DINER.shot * (1 - d / DINER.ear));
}
// a blast (combat.js), before it does anything else to the street: r as it is on the ground
export function dinerBlast(x, y, r) {
  const D = GS.diner;
  if (D && D.st === 'full' && live() && toFront(D, x, y) < r + 24) burst(true);
}
function burst(fire) {
  const D = GS.diner;
  if (!D || D.st !== 'full') return;
  D.st = fire ? 'burnt' : 'out';
  GS.RUN.diner = D.st;
  D.door.locked = false;
  D.door.broken = true;
  D.door.hp = 0;
  doorDown(D.door);
  for (const w of D.wins) {
    w.crowd = false;
    if (!w.broke) breakWindow(w.i, false);
  }
  if (fire) {
    D.h.burning = true;
    for (const w of D.wins) w.fire = true;
  }
  let n = 0;
  for (let i = GS.queue.length - 1; i >= 0 && n < DINER.crowd; i--)
    if (GS.queue[i] === 'skitter') {
      GS.queue.splice(i, 1);
      n++;
    } // they come out of here instead of out of the dark: no more of them than the night had
  if (GS.RUN.sg) GS.RUN.sg.m -= n; // (where its surges break is counted by what has come out of the queue)
  n = Math.max(n, 4);
  for (let k = 0; k < n; k++)
    GS.later.push({
      t: 0.05 + k * (fire ? 0.05 : 0.16),
      fn: () => {
        if (GS.state !== 'play') return;
        const e = makeEnemy(
          'skitter',
          clamp(D.x + rand(-70, 70), (D.h.x + 1.5) * TILE, (D.h.x + D.h.w - 1.5) * TILE),
          D.y - TILE * rand(1.4, 3)
        );
        e.emerge = 1;
        e.aw = 9;
        if (fire) {
          e.hp *= 0.35;
          ignite(e, 9);
        } else if (Math.random() < 0.45) {
          e.run = true;
          e.sp *= 1.5;
        }
      },
    });
  sfx.groan(D.x, D.y);
  showStreak(
    "Mae's Diner",
    fire ? 'The fire has the lot of them · that is so many fewer tonight' : 'The chain is off · they are coming out',
    !fire
  );
}
function tickDiner(D, dt) {
  if (D.st !== 'full') return;
  if (D.door.broken || D.wins.some(w => w.broke)) {
    // its glass shot out, or the door gone some other way
    if (live()) return burst(false);
    D.open = true;
    return;
  }
  const P = GS.P,
    d = P ? Math.hypot(P.x - D.x, P.y - D.y) : 1e9;
  D.bangT -= dt * (1 + D.press * 3);
  if (D.bangT <= 0 && d < 520) {
    D.bangT = rand(0.7, 2.2);
    const w = D.wins[Math.floor(Math.random() * D.wins.length)];
    if (w) {
      sfx.glassBang(w.x, w.y);
      w.bang = GS.time;
    }
    if (Math.random() < 0.3) sfx.groan(D.x, D.y);
  }
  if (!live()) return;
  if (d < 330) say('diner');
  D.press = Math.max(0, D.press - dt * DINER.calm);
  const st = Math.min(3, Math.floor(D.press * 4));
  for (const w of D.wins)
    if (st > (w.crack || 0)) {
      if (!w.crack) {
        w.hx = rand(-8, 8);
        w.hr = rand(0, TAU);
      }
      w.crack = st;
      sfx.glassCrack(w.x, w.y);
    }
  if (st >= 2 && !D.warned) {
    D.warned = true;
    showStreak("Mae's Diner", 'They hear you · the glass is going', true);
  }
  // (one of the dead that has got in there some way, over the roof or through a wall: it works them up till the door gives,
  // so nothing of the night's can be left shut in)
  for (const e of GS.enemies)
    if (
      !e.dead &&
      e.emerge >= 1 &&
      e.y < D.y - TILE &&
      e.y > (D.h.y + 1) * TILE &&
      e.x > (D.h.x + 1) * TILE &&
      e.x < (D.h.x + D.h.w - 1) * TILE &&
      e.st !== 'jump'
    )
      D.press = Math.min(1.05, D.press + dt * 0.2);
  for (const f of GS.firePools) if (toFront(D, f.x, f.y) < DINER.fire) return burst(true);
  if (D.press >= 1) burst(false);
}
// what's behind the glass (blocks.js): two or three of them against the light, swaying, a hand flat on the pane
export function drawCrowd(x, y, w, hw, hh) {
  const t = GS.time,
    k = clamp(1 - (t - (w.bang ?? -9)) * 4, 0, 1),
    n = 2 + (w.i % 2);
  for (let i = 0; i < n; i++) {
    const p = w.i * 1.7 + i * 2.4,
      cx = x + ((i + 0.5) / n - 0.5) * hw * 1.75 + Math.sin(t * (0.8 + i * 0.23) + p) * 1.8,
      top = y - hh * (0.35 + 0.22 * Math.sin(p * 3)) + Math.sin(t * 1.3 + p) * 0.4 - k * (i === 0 ? 0.8 : 0),
      lean = Math.sin(p * 5) * 1.2,
      c = 0.04;
    quad(R.limb, cx, top + 2.7, Math.PI / 2, 0.36, 0.6, c, c, c, 1, 0, 0, 0, 0); // its head, a little to one side
    quad(R.pixel, cx + lean * 0.5, top + 6, 0, 0.6, 0.6, c, c, c, 1, 0, 0, 0, 0);
    const s0 = top + 6.2,
      sh = y + hh - s0 - 2;
    quad(R.limb, cx + lean, s0 + 2.4, lean * 0.05, 0.66, 0.66, c, c, c, 1, 0, 0, 0, 0); // and shoulders
    if (sh > 0) quad(R.pixel, cx + lean, s0 + 2 + sh / 2, 0, 2.55, sh / 4, c, c, c, 1, 0, 0, 0, 0);
    if ((i + w.i) % 2 === 0) {
      const hx = cx + 6,
        hy = top + 4.5 + Math.sin(t * 0.9 + p) * 1.2 - (i === 0 ? k * 2 : 0);
      lineQ(cx + 3, s0 + 2, hx, hy, 1.5, c, c, c, 1, 0, 0, 0, 0, R.pixel);
      quad(R.limb, hx, hy, 0, 0.16, 0.36, 0.1, 0.07, 0.055, 1, 0, 0, 0, 0);
    } // a hand flat on the pane
  }
}

// ---- the school bell ----
const ringing = B => !!(B.f && B.f.alarm > 0);
function ringBell() {
  const B = GS.bell;
  if (!B || ringing(B)) return;
  B.f = startFlare(B.x, B.y + 60, true, true, { dur: BELL.dur, reach: BELL.reach, school: true });
  say('bell');
  showStreak('The school bell', 'It pulls them into the yard · a round through it stops it, or rings it again', true);
}
// a round in the wall it hangs on (wear.js)
export function bellHit(i, x) {
  const B = GS.bell;
  if (!B || i !== B.i || Math.abs(x - B.x) > 13 || GS.time - B.hitT < BELL.rest) return;
  B.hitT = GS.time;
  sparks(B.x, B.y - 16, [1, 0.85, 0.5], 8, 240);
  if (ringing(B)) {
    B.f.alarm = 0;
    sfx.bell(B.x, B.y); // one last note
  } else if (live()) ringBell();
}
export function drawBell(i) {
  const B = GS.bell;
  if (!B || i !== B.i || GS.SHMODE) return;
  const on = ringing(B),
    j = on ? Math.sin(GS.time * 90) * 0.5 : 0,
    x = B.x + j,
    y = B.y - 17;
  quad(R.limb, B.x, y + 0.8, 0, 0.78, 1.72, 0.05, 0.05, 0.05, 0.8, 0, 0, 0, 0); // its shadow on the brick
  for (const a of [0, Math.PI / 4]) quad(R.limb, x, y, a, 0.68, 1.5, 0.62, 0.1, 0.07, 1, 0, 0, 0, 0); // the gong, red
  for (const a of [0, Math.PI / 4]) quad(R.limb, x - 0.6, y - 0.8, a, 0.48, 1.08, 0.8, 0.17, 0.12, 1, 0, 0, 0, 0);
  quad(R.limb, x, y, 0, 0.14, 0.32, 0.75, 0.7, 0.6, 1, 0, 0, 0, 0); // the bolt it hangs on
  quad(R.pixel, B.x + 8.6, y + 2.5, 0, 0.9, 1.5, 0.3, 0.3, 0.28, 1, 0, 0, 0, 0); // the striker's box
  lineQ(B.x + 8, y, x + 5, y - 1, 0.9, 0.55, 0.53, 0.48, 1, 0, 0, 0, 0, R.pixel);
}

// ---- the canopy's lights ----
function canopyOn() {
  const C = GS.canopy;
  if (!C || C.cut || GS.ev === 'blackout' || (GS.RUN && GS.RUN.stationGone) || GS.station) return;
  C.on = GS.time;
  C.off = 0;
  C.f = startFlare(C.x, C.y + 105, true, false, { dur: CANOPY.dur, reach: CANOPY.reach, light: true });
  sfx.zap();
  say('canopy');
  showStreak(
    'The canopy lights',
    'They go to the light, by the pumps · stay out of it, or shoot the breaker box',
    true
  );
}
// the breaker box by the shop, shot (lights.js boxCut), or the tanks catching: dark for the night
export function canopyCut(x, y) {
  const C = GS.canopy;
  if (!C || !C.on || C.cut || d2(x, y, C.x, C.y) > CANOPY.box ** 2) return;
  C.cut = true;
  C.off = GS.time;
  if (C.f) C.f.alarm = 0;
}
export const canopyK = () => {
  const C = GS.canopy;
  if (!C || !C.on || GS.ev === 'blackout') return 0;
  const t = GS.time - C.on;
  if (C.off) return GS.time - C.off < 0.5 && Math.sin(GS.time * 70) > 0 ? 0.6 : 0;
  return t < 1.6 ? (Math.sin(t * 47) * Math.sin(t * 17) > 0.1 ? 0.9 : 0.08) : 0.95 + 0.05 * Math.sin(GS.time * 23); // tubes warming up
};
// how much of its light you stand in (draw-player.js lampHot), as a lamp's
export function canopyHot(x, y) {
  const k = canopyK();
  if (!k) return 0;
  const f = 1 - Math.hypot(x - GS.canopy.x, (y - GS.canopy.y - 40) * 1.2) / CANOPY.r;
  return f > 0 ? k * Math.min(1, f * 1.6) : 0;
}
export function momentLights() {
  clueLights();
  const C = GS.canopy,
    k = canopyK();
  if (k)
    for (const [dx, r] of [
      [-85, 0.8],
      [0, 1],
      [85, 0.8],
    ])
      addLight(C.x + dx, C.y + 58, 250, 0.98 * k * r, 1.02 * k * r, 0.9 * k * r);
  const B = GS.bell;
  if (B && ringing(B)) {
    const f = Math.sin(GS.time * 12) > 0 ? 1 : 0.35;
    addLight(B.x, B.y + 14, 150, 0.9 * f, 0.16 * f, 0.1 * f);
  }
  const D = GS.diner;
  if (D && D.st === 'full') addLight(D.x, D.y + 26, 200, 0.42, 0.27, 0.11); // its lights left on, warm on the pavement
}
export function tickMoments(dt) {
  tickClues();
  if (GS.diner) tickDiner(GS.diner, dt);
  const C = GS.canopy;
  if (C && C.on && !C.off && (GS.station || !GS.nightLive || GS.nightDone || (C.f && !(C.f.alarm > 0))))
    C.off = GS.time; // (it trips out again)
}
