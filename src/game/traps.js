/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Traps: a belt of them beside your gun, for any night, not only the horde's. Pick one on the Q wheel (or switch with
// the switch key) and the trap key uses it:
//  · Land mine: thrown to the cursor. It arms a moment after it lands and blows when the dead step near it.
//  · Gas drum: set down in front of you. Shoot it (or let a blast or a fire reach it) and it bursts into a wide pool
//    of burning fuel.
//  · Noise maker: an old alarm clock, thrown. For ten seconds it pulls every zombie within earshot to it, and a horde
//    from right across the map. Only the ones already on you stay on you; and your gunfire, a blast or a hit sends the
//    ones that hear it at you again: it bunches them up for one big blast, or buys you quiet time.
//  · Car rig: a charge for a parked car. Pick it like the others, stand by a car and the trap key rigs it; the next
//    hit blows it half again as wide. It only ever rigs when it is the trap you hold.
// You carry three of each at most. They come in supply crates, and the dawn before a horde brings a full kit.
import { roofStop } from '../world/roofs.js';
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { TAU, clamp, d2, rand } from '../core/util.js';
import { cars } from '../world/map.js';
import { query, blockPt } from '../world/nav.js';
import { sfx } from '../audio/sfx.js';
import { noise } from '../audio/audio.js';
import { floatText, sparks } from '../render/effects.js';
import { explode } from './combat.js';
import { S, cam } from './state.js';
import { startFlare } from './gadgets.js';
import { kn } from '../core/binds.js';
import { mouse } from '../core/input.js';
import { ZOOM } from '../render/sprites.js';
import { THROW_AT, flyK, inHand, thrown } from '../render/draw-player.js';
import { iconURL } from '../ui/icons.js';
import { radarBox } from '../ui/hud.js';

export const TRAP = {
  mine: { name: 'Land mine', short: 'Mine', desc: 'Thrown. Blows when they step near it.' },
  drum: { name: 'Gas drum', short: 'Gas drum', desc: 'Set down. Shoot it for a wide pool of fire.' },
  noise: { name: 'Noise maker', short: 'Noise maker', desc: 'Thrown. Pulls them to it for 10 s, a horde too.' },
  rig: { name: 'Car rig', short: 'Car rig', desc: 'Stand by a parked car. The next hit blows it big.' },
};
export const TRAP_ORDER = ['mine', 'drum', 'noise', 'rig']; // what the wheel and the switch key cycle through
export const TRAP_MAX = { mine: 3, drum: 3, noise: 3, rig: 2 };
GS.lmines = [];
GS.tthrows = [];
export function resetTraps() {
  GS.lmines = [];
  GS.tthrows = [];
}
let pill = '';
export const have = () => {
  const t = (GS.RUN && GS.RUN.traps) || {};
  if (t.board !== undefined) {
    delete t.board; // a run saved when you could still carry boards
    if (GS.RUN.trapSel === 'board') GS.RUN.trapSel = TRAP_ORDER.find(k => t[k] > 0);
  }
  return t;
};
export const anyTraps = () => TRAP_ORDER.some(t => have()[t] > 0);
export function giveTraps(kit) {
  GS.RUN.traps = { ...have() };
  const first = !GS.meta.tips || !GS.meta.tips.t_traps;
  for (const [t, n] of Object.entries(kit)) GS.RUN.traps[t] = Math.min(TRAP_MAX[t] || 3, (GS.RUN.traps[t] || 0) + n);
  if (!(have()[GS.RUN.trapSel] > 0)) GS.RUN.trapSel = TRAP_ORDER.find(t => have()[t] > 0);
  if (first) {
    GS.meta.tips = GS.meta.tips || {};
    GS.meta.tips.t_traps = 1;
    trapKitShow(kit);
  } // the first ever, however it came: what it is and the keys
}
// into your pack without a word (the road pays what it promised: routes.js says so itself)
export function giveTrapsQuiet(kit) {
  GS.RUN.traps = { ...have() };
  for (const [t, n] of Object.entries(kit)) GS.RUN.traps[t] = Math.min(TRAP_MAX[t] || 3, (GS.RUN.traps[t] || 0) + n);
  if (!(have()[GS.RUN.trapSel] > 0)) GS.RUN.trapSel = TRAP_ORDER.find(t => have()[t] > 0);
}
export function selectTrap(t) {
  if (!(have()[t] > 0)) return false;
  GS.RUN.trapSel = t;
  sfx.swap();
  floatText(GS.P.x, GS.P.y - 44, `${TRAP[t].name} ready · ${kn('trap')}`, '#e8c46a', 13);
  return true;
}
export function cycleTrap() {
  if (GS.state !== 'play' || !GS.P) return;
  const i = TRAP_ORDER.indexOf(GS.RUN.trapSel);
  for (let k = 1; k <= TRAP_ORDER.length; k++) {
    const t = TRAP_ORDER[(i + k) % TRAP_ORDER.length];
    if (have()[t] > 0) {
      if (t !== GS.RUN.trapSel) selectTrap(t);
      return;
    }
  }
}
// the nearest intact car you are standing beside (not one already burning, and not the fuel tanker: it needs no help)
export function carNear() {
  if (!GS.P) return null;
  let best = null,
    bd = (95 * GK) ** 2;
  for (const c of cars)
    if (!c.dead && !c.burnt && !c.rig && !c.fire && !c.tanker) {
      const d = d2(c.x, c.y, GS.P.x, GS.P.y);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
  return best;
}
function throwTo(kind, maxD) {
  const P = GS.P,
    cx = cam.x + mouse.x / ZOOM,
    cy = cam.y + mouse.y / ZOOM,
    a = Math.atan2(cy - P.y, cx - P.x),
    d = clamp(Math.hypot(cx - P.x, cy - P.y), 40 * GK, maxD * GK);
  let tx = P.x + Math.cos(a) * d,
    ty = P.y + Math.sin(a) * d;
  for (let k = 0; k < 8 && blockPt(tx, ty); k++) {
    tx -= Math.cos(a) * 24 * GK;
    ty -= Math.sin(a) * 24 * GK;
  } // short of a wall, never inside it
  {
    const st = roofStop(P.x, P.y, tx, ty);
    if (st) {
      [tx, ty] = st;
      floatText(P.x, P.y - 44, 'The roof is in the way', '#cfd6d9', 13);
    }
  } // and not through a roof (roofs.js)
  thrown(P, a);
  GS.tthrows.push({
    kind,
    x0: P.x,
    y0: P.y,
    x: P.x,
    y: P.y,
    tx,
    ty,
    t: -THROW_AT,
    dur: clamp(d / (560 * GK), 0.22, 0.55),
    z: 0,
    spin: rand(0, TAU),
  });
  sfx.swap();
}
// the trap key: uses the trap you hold, and nothing else (the car rig only rigs when it is the one picked)
export function trapDown() {
  if (GS.state !== 'play' || !GS.P || GS.P.hp <= 0) return;
  useTrap();
}
function rigCar(c) {
  c.rig = true;
  c.hp = Math.min(c.hp, 1);
  c.hasAlarm = false;
  GS.RUN.traps.rig--;
  GS.RUN.kitLit = false;
  sfx.ting();
  floatText(c.x, c.y - 40, 'Rigged · one hit and it goes', '#ff8a6a', 14);
}
function useTrap() {
  const P = GS.P;
  let t = GS.RUN.trapSel;
  if (!(have()[t] > 0)) t = GS.RUN.trapSel = TRAP_ORDER.find(k => have()[k] > 0);
  if (!t) {
    floatText(P.x, P.y - 44, 'No traps · supply crates carry them', '#cfd6d9', 13);
    return;
  }
  if (t === 'rig') {
    const c = carNear();
    if (!c) return floatText(P.x, P.y - 44, 'Stand by a parked car to rig it', '#cfd6d9', 13);
    rigCar(c);
    if (!(have().rig > 0)) GS.RUN.trapSel = TRAP_ORDER.find(k => have()[k] > 0) || t;
    return;
  } else if (t === 'mine') throwTo('mine', 330);
  else if (t === 'noise') throwTo('noise', 420);
  else if (t === 'drum') {
    const a = P.aimA,
      x = P.x + Math.cos(a) * 34 * GK,
      y = P.y + Math.sin(a) * 34 * GK;
    if (blockPt(x, y)) return floatText(P.x, P.y - 44, 'No room for the drum there', '#cfd6d9', 13);
    GS.barrels.push({ x, y, r: 14, hp: 20, dead: false, gas: true });
    noise(0.18, 0.06, 500, 160, 'lowpass'); // the clunk of a full drum set down
    floatText(P.x, P.y - 44, 'Gas drum down · shoot it when they come', '#e8c46a', 13);
  }
  GS.RUN.traps[t]--;
  GS.RUN.kitLit = false;
  if (!(have()[t] > 0)) GS.RUN.trapSel = TRAP_ORDER.find(k => have()[k] > 0) || t;
}
export function tickTraps(dt) {
  if (!GS.P) return;
  for (const g of GS.tthrows) {
    if (inHand(g, GS.P, dt)) continue;
    g.t += dt;
    const k = Math.min(1, g.t / g.dur);
    g.x = g.x0 + (g.tx - g.x0) * flyK(k);
    g.y = g.y0 + (g.ty - g.y0) * flyK(k);
    g.z = Math.sin(k * Math.PI) * (22 + g.dur * 80) * GK + (g.z0 || 0) * (1 - k);
    g.spin += dt * 12;
    if (k >= 1) {
      g.done = true;
      sfx.ting();
      if (g.kind === 'mine') GS.lmines.push({ x: g.tx, y: g.ty, arm: 0.6 });
      else startFlare(g.tx, g.ty, true);
    }
  }
  GS.tthrows = GS.tthrows.filter(g => !g.done);
  for (const m of GS.lmines) {
    m.arm -= dt;
    if (m.arm > 0 || m.done) continue;
    query(m.x, m.y, 70 * GK, e => {
      if (!m.done && !e.dead && e.emerge >= 1 && !e.fly && d2(m.x, m.y, e.x, e.y) < (40 * GK + e.r * 0.5) ** 2)
        m.done = true;
    });
    if (m.done) {
      sparks(m.x, m.y, [1, 0.8, 0.45], 18, 600);
      GS.trapBlast = true;
      explode(m.x, m.y, 125, (85 + 15 * GS.wave) * (0.5 + 0.5 * S.dmg), false);
      GS.trapBlast = false;
    }
  }
  GS.lmines = GS.lmines.filter(m => !m.done);
  if (GS.kitT > 0) {
    GS.kitT -= dt;
    if (GS.kitT <= 0 || (GS.nightLive && !GS.nightDone)) {
      GS.kitT = 0;
      $('kitPanel').classList.remove('in');
    }
  } // the kit panel goes after a while, or as the night starts
  if (GS.RUN && GS.RUN.kitLit && GS.nightLive && !GS.nightDone) GS.RUN.kitLit = false;
  trapPill();
  if (GS.kitT > 0) placeKit(); // (after the belt's own line under the gun, which makes the plate taller)
}
// the car the rig would go on: only while the rig is the trap you hold
export const rigTarget = () =>
  GS.state === 'play' && GS.RUN && GS.RUN.trapSel === 'rig' && have().rig > 0 ? carNear() : null;
// the belt, under the gun: the trap you hold, how many, and the key
function trapPill() {
  const el = $('trapPill');
  if (!el) return;
  const on = GS.state === 'play' && anyTraps(),
    sel = GS.RUN && GS.RUN.trapSel;
  let h = '';
  if (on) {
    if (sel && have()[sel] > 0) {
      const tail =
        sel === 'rig' && !rigTarget()
          ? `<span class="tk">find a parked car</span>`
          : `<span class="tk">${kn('trap')}</span>`;
      h = `<img alt="" src="${iconURL(sel)}"><span>${TRAP[sel].short} ×${have()[sel]}</span>${tail}`;
    } else h = `<span class="tk">Traps · ${kn('wheel')} wheel</span>`;
  }
  if (h !== pill) {
    pill = h;
    el.innerHTML = h;
    el.hidden = !on;
  }
  el.classList.toggle('lit', !!(on && GS.RUN && GS.RUN.kitLit)); // a new kit: the belt glows till the first one is set
}
// the kit's panel sits over the plate it's about (your gun and the belt under it), however tall that has grown; with no
// room left between it and the map, beside it
function placeKit() {
  const el = $('kitPanel'),
    g = $('gunPlate').getBoundingClientRect(),
    z = +getComputedStyle(el).zoom || 1,
    w = el.offsetWidth * z,
    h = el.offsetHeight * z,
    R = radarBox(),
    over = g.top - 10 - h > R.y0 + R.S0 + 12;
  el.style.left = (over ? g.right - w : g.left - 12 - w) / z + 'px';
  el.style.top = Math.max(12, over ? g.top - 10 - h : g.bottom - h) / z + 'px';
}
// a kit is shown, not just added: a panel of what came and how to use it, and the belt lit until you set the first
export function trapKitShow(kit) {
  const el = $('kitPanel');
  if (!el) return;
  const rows = Object.entries(kit)
    .filter(([, n]) => n > 0)
    .map(
      ([t, n]) =>
        `<li><img alt="" src="${iconURL(t)}"><b>${n}×</b><span>${TRAP[t].name}<small>${TRAP[t].desc}</small></span></li>`
    )
    .join('');
  el.innerHTML = `<h4>Trap kit</h4><ul>${rows}</ul><p><kbd>${kn('wheel')}</kbd> wheel to pick · <kbd>${kn('trap')}</kbd> to set · <kbd>${kn('trapNext')}</kbd> next</p>`;
  el.hidden = false;
  placeKit();
  el.classList.remove('in');
  void el.offsetWidth;
  el.classList.add('in');
  GS.kitT = 10;
  if (GS.RUN) GS.RUN.kitLit = true;
}
export const trapKitStreak = trapKitShow; // (every kit, wherever it comes from, shows this way)
