/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { TAU, angDiff, clamp, orNum, d2, damp, rand } from '../core/util.js';
import { saveMeta } from '../core/settings.js';
import { GUNS, PERKS } from '../game/arsenal.js';
import { DIFF } from '../core/profile.js';
import { viewH, viewW, zoomK } from '../render/sprites.js';
import { collide, los, solidPt } from '../world/nav.js';
import { makeLegs, updateLegs } from '../actors/legs.js';
import { cam } from '../game/state.js';
import { newRun } from '../game/run.js';
import { hideCallouts } from './callouts.js';
import { makeEnemy } from '../actors/enemies.js';
import { HUMAN, flashLight } from '../render/effects.js';
import { R } from '../render/atlas.js';
import { GK } from '../core/scale.js';
import { AC, noiseBuf, playR, sfxBus } from '../audio/audio.js';
import { radioVoice } from '../audio/radio.js';
import { killEnemy } from '../game/combat.js';
import { muzzleOf } from '../actors/player-weapons.js';
import { PK, cleanRun } from './hangar.js';
import { rope } from '../core/later.js';
import { FINAL_NIGHT, INFECTION } from '../game/districts.js';
import { chalDone, stat, stopOpen } from '../game/challenges.js';
import { drawCounty } from './countymap.js';
import { savedRun } from '../game/save.js';
import { STOPS } from '../game/route.js';
// the setup screen is for the campaign, or for Horde Mode, which is fought on any place the campaign has taken
// you to: pick the ground
export let SETUP = 'camp';
// after a list is drawn afresh, focus goes back to the control that was used, if the keyboard had it
function refocus(box, sel) {
  const el = $(box) && $(box).querySelector(sel);
  if (
    el &&
    (document.activeElement === document.body || !document.activeElement || !document.activeElement.isConnected)
  )
    el.focus();
}
export const setSetup = m => (SETUP = m);
export function renderDistricts() {
  const hm = SETUP === 'hm';
  if (!STOPS.some((s, i) => s.id === GS.meta.hmPlace && stopOpen(i))) GS.meta.hmPlace = 'main';
  $('distWrap').hidden = !hm;
  // the campaign: where it starts and where it ends, from the road itself (route.js), so a stop added or taken out
  // changes nothing here
  $('survEye').hidden = !hm; // (the campaign's lede says it already: the chopper on the last night)
  $('survEye').textContent = 'Horde Mode';
  $('survTitle').textContent = hm ? 'Pick your ground' : 'The road out';
  $('survLede').innerHTML = hm
    ? 'Wave after wave of hordes, each bigger than the last, with a trap kit and a weapon case between them. No evac: hold as long as you can.'
    : `From <b>${STOPS[0].name}</b> to <b>${STOPS[STOPS.length - 1].name}</b>, on foot or in the back of a convoy truck. The chopper lands on the last night.`;
  $('startBtn').querySelector('b').textContent = hm ? 'Bring them on' : 'Hold the line';
  $('startSub').textContent = hm ? 'Horde 1' : `Night 1 of ${FINAL_NIGHT} · ${STOPS[0].name}`;
  // the campaign's map of the road out, with your furthest night pinned on it
  $('countyMap').hidden = hm;
  if (!hm) {
    const d = savedRun();
    drawCounty($('countyMap'), {
      best: stat('maxNight') || 0,
      evacs: stat('evacs') || 0,
      saved: d && !d.RUN.hm ? d.wave : 0,
    });
  }
  $('districts').innerHTML = STOPS.map((s, i) => {
    const open = stopOpen(i),
      on = GS.meta.hmPlace === s.id;
    return `<button type="button" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" class="place${on ? ' on' : ''}${open ? '' : ' locked'}" data-p="${s.id}" data-i="${i}" aria-describedby="placeDesc"${open ? '' : ' aria-disabled="true" title="Reach it in the campaign to fight here"'}><b>${s.name}</b><span>${open ? s.area : 'Locked · reach it first'}</span></button>`;
  }).join('');
  {
    const S = STOPS.find(s => s.id === GS.meta.hmPlace) || STOPS[0];
    $('placeDesc').innerHTML =
      `<b>${S.name}</b> · ${S.desc}${STOPS.some((s, i) => !stopOpen(i)) ? ' The locked places open as the campaign takes you there.' : ''}`;
  } // one description, for the place picked
  const pickPlace = id => {
    if (GS.meta.hmPlace !== id) {
      GS.meta.hmPlace = id;
      saveMeta();
      renderDistricts();
    }
    refocus('districts', `[data-p="${id}"]`);
  }; // the list is drawn afresh: the keyboard stays where it was
  for (const b of $('districts').children) {
    b.addEventListener('click', () => {
      if (stopOpen(+b.dataset.i)) pickPlace(b.dataset.p);
    });
    b.addEventListener('keydown', ev => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key],
        ends = ev.key === 'Home' ? 0 : ev.key === 'End' ? STOPS.length - 1 : -1;
      if (!d && ends < 0) return;
      ev.preventDefault();
      const opens = STOPS.map((q, i) => i).filter(stopOpen);
      if (!opens.length) return;
      let k = opens.indexOf(+b.dataset.i);
      k = ends === 0 ? 0 : ends > 0 ? opens.length - 1 : (k + d + opens.length) % opens.length;
      pickPlace(STOPS[opens[k]].id);
    }); // a radio group: the arrows move along the places you can pick, skipping the locked ones
  }
  const mx = GS.meta.infMax || 0;
  GS.meta.inf = Math.min(GS.meta.inf || 0, mx);
  $('infSeg').innerHTML = Array.from(
    { length: 11 },
    (_, i) =>
      `<button type="button" data-i="${i}" class="${(GS.meta.inf || 0) === i ? 'on' : ''}" aria-pressed="${(GS.meta.inf || 0) === i}" aria-label="Infection ${i}" ${i > mx ? 'disabled' : ''}>${i}</button>`
  ).join('');
  for (const b of $('infSeg').children)
    b.addEventListener('click', () => {
      if (b.disabled) return;
      GS.meta.inf = +b.dataset.i;
      saveMeta();
      renderDistricts();
      refocus('infSeg', `[data-i="${b.dataset.i}"]`);
    });
  renderRules();
  const n = GS.meta.inf || 0;
  $('infDesc').innerHTML = n
    ? `<b>${INFECTION[n].name}</b> · ${INFECTION[n].desc}${n > 1 ? ' Plus every level below.' : ''} · +${n * 12}% scrap`
    : mx
      ? 'Clean run. Turn up the Infection for more scrap.'
      : 'Make the evac to unlock Infection levels.';
  if (cleanRun()) $('infDesc').innerHTML += ' · <b>No perks</b> · +25% scrap';
}
export const DIFF_DESC = {
  relaxed: 'Relaxed · zombies have 20% less health and hit 40% softer · you earn 30% less scrap',
  normal: 'Normal · the game as it was built to be played',
  hard: 'Hard · zombies have 30% more health and hit 40% harder · you earn 50% more scrap',
};
function runScrapK() {
  const pk = PK();
  return (
    DIFF().seeds *
    (1 + 0.12 * Math.min(GS.meta.inf || 0, GS.meta.infMax || 0)) *
    (cleanRun() ? 1.25 : 1) *
    (1 + 0.15 * (pk.vault || 0))
  );
}
export function affordNow() {
  const out = [];
  for (const pk of PERKS) {
    if (pk.req && !chalDone(pk.req)) continue;
    const l = GS.meta.perks[pk.id] || 0;
    if (l >= pk.max) continue;
    const c = pk.cost(l);
    if (c <= GS.meta.seeds) out.push(`${pk.name} (${c})`);
  }
  return out;
}
// what the rules come to: on their button on the setup screen, and under them in the drawer
function renderRules() {
  const diff = { relaxed: 'Relaxed', normal: 'Normal', hard: 'Hard' }[GS.meta.diff] || 'Normal',
    inf = Math.min(GS.meta.inf || 0, GS.meta.infMax || 0);
  $('rulesSum').textContent = `${diff} · infection ${inf} · scrap ×${runScrapK().toFixed(2)}`;
  $('twDesc').innerHTML =
    `This run: <b>${diff}</b> difficulty · Infection <b>${inf}</b> · scrap <b>×${runScrapK().toFixed(2)}</b>`;
}
// a row of chips with one line under it that says what the chosen one does, and what one does when you point at it or
// tab to it; the line keeps the height of the longest, so nothing moves under the pointer
export function chipNote(box, note, say, cur) {
  const show = id => (note.innerHTML = say(id)),
    back = () => show(cur);
  if (note.offsetWidth) {
    note.style.minHeight = '';
    let h = 0;
    for (const b of box.children) {
      show(b.dataset.k);
      h = Math.max(h, note.offsetHeight);
    }
    note.style.minHeight = h + 'px';
  }
  back();
  for (const b of box.children) {
    b.addEventListener('mouseenter', () => show(b.dataset.k));
    b.addEventListener('focus', () => show(b.dataset.k));
    b.addEventListener('mouseleave', back);
    b.addEventListener('blur', back);
  }
}

/* ---------- Menu attract ---------- */
let menuT = 0;
// the stand: the next shot's wait, who's in the sights, when the next of the dead comes in
const STAND = { cd: 2.5, tgt: null, spawn: 0 };
const STAND_KINDS = ['skitter', 'skitter', 'skitter', 'skitter', 'mini', 'wasp', 'beetle', 'skitter'];
function standSpawn(d0) {
  const P = GS.P;
  for (let k = 0; k < 20; k++) {
    const a = rand(0, TAU),
      d = d0 ?? rand(430, 520),
      x = P.x + Math.cos(a) * d,
      y = P.y + Math.sin(a) * d;
    if (solidPt(x, y)) continue;
    const e = makeEnemy(STAND_KINDS[Math.floor(Math.random() * STAND_KINDS.length)], x, y);
    e.emerge = 1;
    e.a = Math.atan2(P.y - y, P.x - x);
    e.mT = rand(0, 2);
    if (e.legs) makeLegs(e, e.legSpec);
    return e;
  }
  return null;
}
// you, holding the crossroads: the nearest of them inside the light gets turned to and dropped, one round, a pause,
// the next; the closer they get the quicker you are. Never a miss, never a bite: it's the picture on the box
function standTick(dt) {
  const P = GS.P;
  for (let i = GS.enemies.length - 1; i >= 0; i--) if (GS.enemies[i].dead) GS.enemies.splice(i, 1); // (they lie in GS.corpses now)
  const live = GS.enemies;
  let tg = STAND.tgt && !STAND.tgt.dead ? STAND.tgt : null;
  if (!tg) {
    let bd = 250 ** 2; // (about the reach of the lamp)
    for (const e of live) {
      const dd = d2(e.x, e.y, P.x, P.y);
      if (dd < bd) {
        bd = dd;
        tg = e;
      }
    }
    STAND.tgt = tg;
  }
  STAND.cd -= dt;
  if (tg) {
    const want = Math.atan2(tg.y - P.y, tg.x - P.x),
      close = Math.hypot(tg.x - P.x, tg.y - P.y) < 130;
    P.aimA += angDiff(P.aimA, want) * damp(close ? 12 : 7, dt);
    if (STAND.cd <= 0 && Math.abs(angDiff(P.aimA, want)) < 0.05) {
      const c = Math.cos(P.aimA),
        s = Math.sin(P.aimA),
        G = GUNS[P.gun] || GUNS.pistol,
        M = muzzleOf(P, G, c, s);
      GS.flashes.push({
        x: M.x + c * 2 * GK,
        y: M.y + s * 2 * GK,
        h: M.h,
        rot: P.aimA,
        life: 0.05,
        max: 0.05,
        reg: R.mf_rifle,
        fs: rand(0.9, 1.1),
      });
      flashLight(M.x, M.y, 260, [1, 0.78, 0.5], 0.07);
      P.recoil = 5;
      P.lastShotT = GS.time;
      playR('rifle', 0.12, P.x, P.y, rand(0.97, 1.03));
      const np = GS.pickups.length;
      killEnemy(tg, 60, 'bolt', c, s);
      GS.pickups.length = np; // (nothing to pick up on the title screen)
      GS.combo = GS.kills = GS.score = GS.xp = 0; // (none of it is yours)
      STAND.tgt = null;
      STAND.cd = close ? rand(0.5, 0.9) : rand(1.4, 3.2);
    }
  } else P.aimA = -Math.PI / 2 + Math.sin(menuT * 0.5) * 1.3; // nothing near: watching the dark
  if (live.length < 10 && (STAND.spawn -= dt) <= 0) {
    standSpawn();
    STAND.spawn = rand(0.8, 2.2);
  }
}
export function menuInit() {
  GS.PRACTICE = null;
  GS.HM = null;
  {
    const b = $('hmBtn'),
      open = ((GS.meta.stats && GS.meta.stats.hordes) || 0) >= 1,
      best = GS.meta.hm && GS.meta.hm.wave;
    if (b) {
      b.disabled = !open;
      // what's behind it, beside it: your best, or how to open it (a tooltip reaches neither a keyboard nor a pad)
      $('hmSub').textContent = open ? (best ? `best: horde ${best}` : '') : 'wipe out a horde to open';
      b.title = open
        ? 'Wave after wave of hordes, bigger every time, with a trap kit and a weapon case between them'
        : 'Wipe out a horde in a run to open Horde Mode';
    }
  }
  hideCallouts();
  $('banner').classList.remove('show');
  GS.state = 'menu';
  GS.RUN = {
    hero: GS.meta.unlocked[GS.meta.hero] ? GS.meta.hero : 'ranger',
    district: 'town',
    inf: 0,
    endless: false,
    journey: true, // built as the road's first stop (Main Street), so Play takes this very map rather than baking another
    layout: 'main',
    stop: 0,
  };
  newRun(true);
  renderDistricts();
  // the last stand behind the title: you at the crossroads with a rifle, and the dead coming in out of the dark
  GS.RUN.attract = true;
  GS.menuAt = GS.time; // (the title theme comes in a few seconds after: world/tick.js) // (what happens here counts for nothing: challenges.js bump, statMax)
  {
    const P = GS.P;
    if (GUNS.rifle) {
      P.owned = P.owned || [];
      if (!P.owned.includes('rifle')) P.owned.push('rifle');
      P.gun = 'rifle';
    }
  }
  STAND.cd = 2.5;
  STAND.tgt = null;
  STAND.spawn = 0;
  for (let i = 0; i < 9; i++) standSpawn(rand(170, 380));
  for (let i = 0; i < 5; i++) {
    const e = standSpawn(rand(400, 520));
    if (e) e.mT = rand(8, 16);
  } // and a few more out at the edge of the light, standing a while before they come
  $('bossBox').hidden = true;
  // a night of its own each time: fog off the river, rain, or clear (the run's own nights set their weather afresh)
  const w = Math.random();
  GS.ev = w < 0.35 ? 'fog' : w < 0.65 ? 'storm' : null;
  SWEEP.t = -6; // the first searchlight a few seconds in, after the title has landed
}
// the Guard's chopper, far off, its searchlight crossing the street now and then, looking for anyone left: a pool of
// cold light drifting across the ground and the rotors faint under the music (render.js draws GS.menuLight)
const SWEEP = { t: -6, dur: 9, every: 26, a: 0, cx: 0, cy: 0, len: 760 };
let heli = null;
function heliSound() {
  if (heli || !AC || AC.state !== 'running') return heli;
  const src = AC.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = AC.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 340;
  const beat = AC.createGain();
  beat.gain.value = 0.6;
  const lfo = AC.createOscillator(),
    lg = AC.createGain();
  lfo.frequency.value = 15;
  lg.gain.value = 0.4;
  lfo.connect(lg);
  lg.connect(beat.gain);
  const lvl = AC.createGain();
  lvl.gain.value = 0;
  const pan = AC.createStereoPanner ? AC.createStereoPanner() : null;
  src.connect(f);
  f.connect(beat);
  beat.connect(lvl);
  if (pan) {
    lvl.connect(pan);
    pan.connect(sfxBus);
  } else lvl.connect(sfxBus);
  src.start();
  lfo.start();
  heli = { lvl, pan };
  return heli;
}
function sweepTick(dt) {
  SWEEP.t += dt;
  if (SWEEP.t > SWEEP.every) {
    SWEEP.t = 0;
    SWEEP.a = rand(0, TAU);
    SWEEP.cx = GS.P.x + rand(-160, 160);
    SWEEP.cy = GS.P.y + rand(-90, 90);
  }
  const u = SWEEP.t / SWEEP.dur,
    on = u >= 0 && u <= 1,
    k = on ? Math.sin(u * Math.PI) : 0;
  if (on) {
    const s = (u - 0.5) * SWEEP.len;
    GS.menuLight = {
      x: SWEEP.cx + Math.cos(SWEEP.a) * s + Math.sin(GS.time * 0.9) * 14,
      y: SWEEP.cy + Math.sin(SWEEP.a) * s + Math.cos(GS.time * 0.7) * 10,
      r: 300,
      k: 0.85 * Math.min(1, k * 1.6),
    };
  } else GS.menuLight = null;
  const h = heliSound();
  if (h) {
    const t = AC.currentTime;
    h.lvl.gain.setTargetAtTime(GS.state === 'menu' ? 0.045 * k : 0, t, 0.4);
    loud = true;
    if (h.pan && GS.menuLight) h.pan.pan.setTargetAtTime(clamp((GS.menuLight.x - GS.P.x) / 600, -0.8, 0.8), t, 0.3);
  }
}
let loud = false;
export function menuQuiet() {
  GS.menuLight = null;
  if (loud && heli && AC) heli.lvl.gain.setTargetAtTime(0, AC.currentTime, 0.15);
  loud = false;
} // (off the title, every frame: the light and the rotors go, once: main.js)
// Channel 9 on the title screen: the convoy on the air between nights, in Reyes' own recorded voice once the sound is
// up (the click, the hiss, the words: radio.js), the line typed out as he says it; a long quiet, then the next. The
// first is always the convoy's promise, the one that starts it all
const CH9 = [
  'Convoy to anyone on nine. We roll out in fifteen nights. Stay alive till then.',
  'Nine, convoy. Quiet on our end. Keep your head down.',
  'They are coming up out of the drains again. Watch your corners.',
  'Still here, nine. So are you. Keep it that way.',
  'Count your rounds before you count the dead.',
  'Fog is coming off the river. Listen before you look.',
  'Patrol saw a big group heading your way. Hold tight.',
];
const ch9 = { i: 0, n: 0, hold: 0, cps: 34, said: false, wait: 1.2 };
const ch9Dur = line => {
  const v = GS.VOX.find(r => r[4] === 'R' && r[1] === line);
  return v ? v[2] : 0;
};
// a page can't make a sound until it's clicked or a key is pressed (the browser's rule, not the game's): until then the
// radio asks for that, and the moment the sound is on it keys up from its first line, the theme two seconds behind
const TUNE = 'Click or press a key to tune in';
function ch9Tick(dt) {
  const el = $('ch9t');
  if (!el) return;
  const box = el.parentElement;
  if (!AC || AC.state !== 'running') {
    if (el.textContent !== TUNE) el.textContent = TUNE;
    box.classList.add('tune');
    ch9.tune = true;
    return;
  }
  if (ch9.tune) {
    ch9.tune = false;
    box.classList.remove('tune');
    el.textContent = '';
    ch9.i = ch9.n = ch9.hold = 0;
    ch9.said = false;
    ch9.wait = 3.6; // (after the title theme's entrance: its riser and hit, music.js)
    GS.menuAt = Math.min(GS.menuAt ?? GS.time, GS.time - 5); // (world/tick.js: the theme 5 s after the menu: now)
  }
  const L = CH9[ch9.i];
  if ((ch9.wait -= dt) > 0) return; // (the screen comes in first)
  if (!ch9.said) {
    // a line starts: on the air if the sound is up and the title is what you're looking at, typed as it's spoken
    ch9.said = true;
    const d = ch9Dur(L),
      live = AC && AC.state === 'running' && !$('menu').hidden && d > 0;
    if (live) radioVoice(L, 'Reyes');
    ch9.cps = live ? L.length / (d + 0.1) : 34;
    ch9.n = live ? -0.18 * ch9.cps : 0; // (the key-up click before the first word)
  }
  box.classList.toggle('live', ch9.n < L.length); // (the signal meter moves while he's talking)
  if (ch9.n < L.length) ch9.n = Math.min(L.length, ch9.n + dt * ch9.cps);
  else if ((ch9.hold += dt) > 9) {
    ch9.i = (ch9.i + 1) % CH9.length;
    ch9.n = ch9.hold = 0;
    ch9.said = false;
  }
  const t = L.slice(0, Math.max(0, Math.floor(ch9.n)));
  if (el.textContent !== t) el.textContent = t;
}
export function menuUpdate(dt) {
  menuT += dt;
  ch9Tick(dt);
  GS.time += dt;
  standTick(dt);
  sweepTick(dt);
  GS.P.bodyA += angDiff(GS.P.bodyA, GS.P.aimA) * damp(6, dt);
  rope(GS.P, dt, GS.P.x - Math.cos(GS.P.bodyA) * 9, GS.P.y - Math.sin(GS.P.bodyA) * 9);
  for (const e of GS.enemies) {
    // the dead behind the menu shamble about like the unaware ones in a run: pick a spot, lurch over to it, stand and sway a while, move on
    if (e.type === 'flower') e.open = Math.max(0, Math.sin(GS.time * 1.2 + e.id));
    const sp =
      e.type === 'flower'
        ? 0
        : e.type === 'beetle'
          ? 30
          : e.type === 'hound'
            ? 62
            : e.type === 'wasp'
              ? 46
              : e.type === 'hopper'
                ? 26
                : 30;
    e.mT = (e.mT ?? rand(0, 3)) - dt;
    if (sp && (e.mT <= 0 || (e.goal && d2(e.x, e.y, e.goal[0], e.goal[1]) < 26 * 26))) {
      if (e.goal && Math.random() < 0.3) {
        e.goal = null;
        e.mT = rand(1.5, 4.5);
      } // a rest: it stands and sways
      else {
        e.goal = null;
        for (let k = 0; k < 14; k++) {
          // in toward the light, a stretch at a time, never straight at it
          const a0 = Math.atan2(e.y - GS.P.y, e.x - GS.P.x),
            a = a0 + rand(-0.6, 0.6),
            d = Math.max(70, Math.hypot(e.x - GS.P.x, e.y - GS.P.y) - rand(50, 150)),
            x = GS.P.x + Math.cos(a) * d,
            y = GS.P.y + Math.sin(a) * d;
          if (!solidPt(x, y) && los(e.x, e.y, x, y) && Math.hypot(x - e.x, y - e.y) > 60) {
            e.goal = [x, y];
            break;
          }
        }
        e.mT = rand(6, 11);
      }
    }
    let tvx = 0,
      tvy = 0;
    if (e.goal) {
      const dx = e.goal[0] - e.x,
        dy = e.goal[1] - e.y,
        dl = Math.hypot(dx, dy) || 1,
        w = Math.sin(GS.time * 0.5 + e.id * 1.7) * 0.35,
        c = Math.cos(w),
        sn = Math.sin(w),
        ux = (dx * c - dy * sn) / dl,
        uy = (dx * sn + dy * c) / dl,
        lurch =
          e.type === 'hound'
            ? 1
            : e.limp
              ? 0.3 + Math.pow(Math.abs(Math.sin((e.stride || 0) * Math.PI)), 2) * 1.45
              : 0.6 + Math.abs(Math.sin((e.stride || 0) * Math.PI)) * 0.6;
      tvx = ux * sp * lurch;
      tvy = uy * sp * lurch;
    }
    for (const o of GS.enemies.concat(GS.P)) {
      if (o === e) continue;
      const ex = e.x - o.x,
        ey = e.y - o.y,
        el = Math.hypot(ex, ey),
        rr = (e.cr || e.r) + (o.cr || o.r) + (o === GS.P ? 60 : 6);
      if (el < rr && el > 0.01) {
        tvx += (ex / el) * (rr - el) * 3;
        tvy += (ey / el) * (rr - el) * 3;
      }
    } // they keep out of each other instead of piling up
    e.mvx = (e.mvx || 0) + (tvx - (e.mvx || 0)) * damp(4, dt);
    e.mvy = (e.mvy || 0) + (tvy - (e.mvy || 0)) * damp(4, dt);
    const ox = e.x,
      oy = e.y;
    e.x += e.mvx * dt;
    e.y += e.mvy * dt;
    collide(e);
    e.vx = (e.x - ox) / Math.max(dt, 1e-4);
    e.vy = (e.y - oy) / Math.max(dt, 1e-4);
    const mv = Math.hypot(e.vx, e.vy); // the gait follows how far it really went, so nothing walks on the spot against a wall
    if (e.goal && mv < Math.hypot(tvx, tvy) * 0.3) {
      e.stk = (e.stk || 0) + dt;
      if (e.stk > 0.7) {
        e.stk = 0;
        e.mT = 0;
      }
    } else e.stk = 0;
    e.stride = (e.stride || 0) + (mv * dt) / (e.type === 'hound' ? 70 : 58);
    if (mv > 6) e.a += angDiff(e.a, Math.atan2(e.vy, e.vx)) * damp(3, dt);
    if (HUMAN[e.type]) {
      const tg = e.a + Math.sin(GS.time * 0.7 + e.id) * 0.7;
      e.hl = orNum(e.hl, e.a) + angDiff(orNum(e.hl, e.a), tg) * damp(3, dt);
    }
    if (e.legs) updateLegs(e, dt);
  }
  // closer in than the game's own view, and you right of the middle, clear of the title: the camera drifts slowly
  // round the crossroads and leans in and out, as if from a long way up, so the street is never a still picture
  zoomK(1.4 + 0.07 * Math.sin(menuT * 0.05));
  // (before you've tuned in, the name is in the middle: you're down under it, and the camera glides over once in)
  const g = GS.titleGate,
    tx = GS.P.x + Math.cos(menuT * 0.045) * (g ? 26 : 110) + Math.cos(menuT * 0.15) * 14 - viewW * (g ? 0.5 : 0.63),
    ty = GS.P.y + Math.sin(menuT * 0.033) * (g ? 10 : 70) + Math.sin(menuT * 0.12) * 6 - viewH * (g ? 0.88 : 0.5);
  cam.x += (tx - cam.x) * damp(1.5, dt);
  cam.y += (ty - cam.y) * damp(1.5, dt);
}

/* ---------- Loop ---------- */

// the title's and the setup's menus: lists, walked with the arrow keys (up and down, wrapping round), the pointer
// over a line takes the focus too, so there is only ever one line lit
export function menuListKeys() {
  for (const nav of document.querySelectorAll('.tmenu')) {
    const lines = () => [...nav.querySelectorAll('.tm')].filter(b => !b.hidden && !b.disabled && b.offsetParent);
    nav.addEventListener('keydown', e => {
      const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!d) return;
      const L = lines(),
        i = L.indexOf(document.activeElement);
      if (!L.length) return;
      e.preventDefault();
      L[(i + d + L.length) % L.length].focus({ preventScroll: true });
    });
    nav.addEventListener('pointerover', e => {
      const b = e.target.closest('.tm');
      if (b && !b.disabled && document.activeElement !== b) b.focus({ preventScroll: true });
    });
  }
}
