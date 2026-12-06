/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { heroSay } from '../audio/barks.js';
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { TAU, angDiff, clamp, rand } from '../core/util.js';
import { TS, store } from '../core/settings.js';
import { AMMO_BOX, AMMO_MAX, GUNS, GUN_ORDER, HEROES, HERO_TRAIT } from './arsenal.js';
import { ui } from '../render/gl.js';
import { R } from '../render/atlas.js';
import { VH, VW, ZOOM } from '../render/sprites.js';
import { thr, tone } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { floatText, part } from '../render/effects.js';
import { mouse } from '../core/input.js';
import { PK } from '../ui/hangar.js';
import { TW } from './districts.js';
import { tip } from '../audio/radio.js';
import { kitCarry, kitMod, setSidearm } from './kits.js';
import { TRAP, TRAP_ORDER, anyTraps, have, selectTrap } from './traps.js';
import { icon, iconId } from '../ui/icons.js';
/* =====================================================================
   State
   ===================================================================== */
export let S = {},
  LV = {};
GS.state = 'boot';
GS.P = null;
GS.pools = [];
GS.gasClouds = [];
GS.mortars = [];
GS.warns = [];
GS.screenBlood = [];
GS.bangs = [];
GS.whiteFlash = 0;
GS.freshGraves = [];
GS.pits = []; // the Gravekeeper's open graves (actors/grave-pits.js)
GS.enemies = [];
GS.corpses = [];
GS.pbullets = [];
GS.ebullets = [];
GS.arcs = []; // a shorted box's current, jumping to the dead it catches (render.js)
GS.darts = [];
GS.buddies = [];
GS.fallen = []; // your people who bled out, lying where they fell (backups.js)
GS.pickups = [];
GS.parts = [];
GS.decals = [];
GS.barrels = [];
GS.arcs = [];
GS.flashes = [];
GS.dwaves = [];
GS.texts = [];
GS.ghosts = [];
GS.later = [];
GS.dlights = [];
GS.rings = [];
GS.butterflies = [];
GS.pollen = [];
GS.clouds = [];
GS.crates = [];
GS.hitDirs = [];
GS.slowmo = 0;
GS.runSeeds = 0;
GS.rerolls = 0;
GS.streakT = 0;
GS.pickSource = 'level';
GS.wave = 0;
GS.queue = [];
GS.spawnT = 0;
GS.interT = 0;
GS.score = 0;
GS.kills = 0;
GS.level = 1;
GS.xp = 0;
GS.xpNeed = 1;
GS.combo = 0;
GS.comboT = 0;
GS.trauma = 0;
GS.hitstop = 0;
GS.chroma = 0;
GS.time = 0;
GS.nid = 1;
GS.boss = null;
GS.bannerT = -1;
export const cam = { x: 0, y: 0, vx: 0, vy: 0, lx: 0, ly: 0 };
export let rec;
export function resetStats() {
  const h = HEROES[GS.RUN.hero] || HEROES.ranger,
    pk = PK();
  S = {
    dmg: 1,
    rate: 1,
    shots: 1,
    pierce: 0,
    bounce: 0,
    crit: 0.05,
    maxHp: h.hp,
    regen: 0,
    magnet: 120 * GK,
    speed: h.speed * GK, // life size (core/scale.js)
    dashCd: 1.3,
    darts: 0,
    pulse: 0,
    buddy: 0,
    arc: 0,
    frag: 0,
    leech: 0,
    weapon: h.spec || 'rifle',
    gun: GUNS[h.spec || 'rifle'].reg,
    muzzle: GUNS[h.spec || 'rifle'].muzzle,
    dartCd: 2.5,
    pulseCd: 4,
    buddyCd: 0.55,
    evo: {},
    spreadK: 1,
    rangeK: 1,
    reloadK: 1,
    magK: 1,
    abCd: 1,
    abLv: 0,
    ammoK: 1 + 0.15 * (pk.magnet || 0),
  };
  S.maxHp += 10 * (pk.hp || 0);
  S.dmg *= 1 + 0.06 * (pk.dmg || 0);
  S.magnet *= 1 + 0.15 * (pk.magnet || 0);
  if (pk.molo) S.molo = 1;
  if (pk.laser) S.crit += 0.06;
  if (pk.drum) S.magK *= 1.25;
  if (pk.ap) S.pierce += 1;
  S.spreadMul = pk.comp ? 0.7 : 1;

  if (TW('glass')) {
    S.maxHp = Math.round(S.maxHp * 0.5);
    S.dmg *= 1.5;
  }
  GS.rerolls = pk.reroll || 0;
  LV = {};
}
export let gd;
export let magSize;
export let ammoMax;
export function heroGun(g) {
  const sp = (HEROES[GS.RUN.hero] || HEROES.ranger).spec,
    f = GUNS[g].fam,
    b =
      sp !== f
        ? { dmg: 1, rate: 1, pellets: 0, pierce: 0 }
        : f === 'rifle'
          ? { dmg: 1.2, rate: 1, pellets: 0, pierce: 0 }
          : f === 'shotgun'
            ? { dmg: 1.2, rate: 1, pellets: 1, pierce: 0 }
            : { dmg: 1.25, rate: g === 'pistol' ? 1.4 : 1.15, pellets: 0, pierce: 1 };
  b.spread = 1;
  if (braced()) {
    b.dmg *= HERO_TRAIT.brace.dmg + 0.1 * (LV.dugin || 0); // Dug In
    b.pierce += HERO_TRAIT.brace.pierce;
    b.spread = HERO_TRAIT.brace.spread;
  } // the Soldier, standing still: any gun
  return b;
}
// the Soldier's brace: full once he has stood still for a moment, gone the moment he moves
export const braced = () => !!GS.RUN && GS.RUN.hero === 'ranger' && !!GS.P && GS.P.brace >= 1 && !GS.P.ride;
export function braceTick(p, dt) {
  if (p.rollHot > 0) p.rollHot -= dt;
  if (!GS.RUN || GS.RUN.hero !== 'ranger') return;
  const still = Math.hypot(p.vx || 0, p.vy || 0) < HERO_TRAIT.brace.still && !(p.dashT > 0) && !p.held && !p.ride;
  p.brace = still ? Math.min(1, (p.brace || 0) + dt / (HERO_TRAIT.brace.time * (LV.setfeet ? 0.5 : 1))) : 0; // Planted Feet
}
export function armGuns(p) {
  setSidearm(GS.RUN && GS.RUN.hero);
  p.owned = ['pistol'];
  p.reload = 0;
  p.reloadMax = 1;
  p.swap = 0;
  p.mag = { pistol: magSize('pistol') };
  p.ammo = { light: 0, shells: 0, rifle: 0, heavy: 0, gren: 0 };
  equip('pistol', true);
}
export function hasAmmo(g) {
  const G = GUNS[g];
  return !G.ammo || GS.P.mag[g] > 0 || GS.P.ammo[G.ammo] > 0;
}
export function equip(g, silent) {
  const p = GS.P;
  if (p.gun && p.gun !== g) p.lastGun = p.gun;
  p.gun = g;
  p.reload = 0;
  p.pumpT = p.rackT = 0;
  p.fireCd = Math.min(p.fireCd || 0, 0); // the last gun's cooldown stays with it: the swap time is the wait
  S.weapon = g;
  S.gun = GUNS[g].reg;
  S.muzzle = GUNS[g].muzzle;
  if (!silent) {
    p.swap = 0.3;
    sfx.swap();
  }
}
export function switchGun(g) {
  if (!GS.P || GS.state !== 'play' || !g || GS.P.gun === g || !GS.P.owned.includes(g)) return;
  if (!hasAmmo(g)) {
    floatText(GS.P.x, GS.P.y - 40, `No ammo for the ${GUNS[g].name.toLowerCase()}`, '#ffb08a', 15);
    sfx.dry();
    return;
  }
  GS.P.forced = false;
  equip(g);
}
export let WHEEL;
function quickSwap() {
  const g = GS.P.lastGun;
  if (g && g !== GS.P.gun && GS.P.owned.includes(g) && hasAmmo(g)) switchGun(g);
  else cycleGun(1);
} // a tap: back to the gun you had before
// The wheel: every gun and trap has its own fixed place on it, like a clock face, so after a few nights your hand
// knows where the shotgun is without looking. Guns round the top and the sides, traps along the bottom. Places you
// haven't filled yet show as faint outlines.
export const WHEEL_SLOTS = [
  'pistol',
  'smg',
  'shotgun',
  'auto',
  'rifle',
  'mine',
  'drum',
  'noise',
  'rig',
  'hunter',
  'lever',
  'lmg',
  'launcher',
];
const isTrap = id => TRAP_ORDER.includes(id);
const slotOk = id => (isTrap(id) ? have()[id] > 0 : GS.P.owned.includes(id) && hasAmmo(id));
const slotHave = id => (isTrap(id) ? have()[id] > 0 : GS.P.owned.includes(id));
function wheelGeom() {
  const k = TS(),
    R0 = Math.min(168 * k, VH * 0.36),
    px = WHEEL.ax ?? (GS.P.x - GS.camX) * ZOOM,
    py = WHEEL.ay ?? (GS.P.y - GS.camY) * ZOOM,
    pad = R0 + 56 * k; // pinned where you stood when it opened: the camera still drifts toward the cursor, the wheel doesn't
  return {
    n: WHEEL_SLOTS.length,
    R0,
    k,
    cx: clamp(px, pad, VW - pad),
    cy: clamp(py, pad + 40 * k, VH - pad - 40 * k),
  }; /* clear of the night plate on top and the level bar below */
}
// where the open wheel sits on screen, and its scale: a gamepad's stick points from here (gamepad.js)
export function wheelCentre() {
  const W = wheelGeom();
  return [W.cx, W.cy, W.k];
}
const slotA = i => -Math.PI / 2 + (i * TAU) / WHEEL_SLOTS.length;
export function wheelTick() {
  // opens after a short hold; while open the mouse picks the slot it points at
  if (WHEEL.held && GS.state !== 'play') {
    WHEEL.held = null;
    WHEEL.open = false;
  }
  if (WHEEL.held && !WHEEL.open && performance.now() - WHEEL.downT > 170 && GS.P) {
    WHEEL.open = true;
    WHEEL.sel = -1;
    WHEEL.ax = (GS.P.x - GS.camX) * ZOOM;
    WHEEL.ay = (GS.P.y - GS.camY) * ZOOM;
    sfx.swap();
  }
  if (!WHEEL.open) return;
  const W = wheelGeom(),
    dx = mouse.x - W.cx,
    dy = mouse.y - W.cy;
  if (Math.hypot(dx, dy) < 54 * GK * W.k) {
    WHEEL.sel = -1;
    return;
  }
  const a = Math.atan2(dy, dx);
  let best = -1,
    bd = 9,
    bh = -1,
    bhd = 9;
  for (let i = 0; i < W.n; i++) {
    const d = Math.abs(angDiff(a, slotA(i)));
    if (d < bd) {
      bd = d;
      best = i;
    }
    if (slotHave(WHEEL_SLOTS[i]) && d < bhd) {
      bhd = d;
      bh = i;
    }
  }
  if (bh >= 0 && bhd < 0.75) best = bh; // pointing between two: the one you actually have wins
  if (best !== WHEEL.sel) {
    WHEEL.sel = best;
    if (thr('wtick', 40)) tone(1400, 0.03, 'sine', 0.03);
  }
}
export function wheelRelease() {
  const was = WHEEL.open,
    sel = WHEEL.sel;
  WHEEL.held = null;
  WHEEL.open = false;
  WHEEL.ax = WHEEL.ay = undefined;
  if (GS.state !== 'play' || !GS.P) return;
  if (!was) {
    quickSwap();
    return;
  }
  const id = WHEEL_SLOTS[sel];
  if (!id) return;
  if (isTrap(id)) selectTrap(id);
  else if (GS.P.owned.includes(id) && id !== GS.P.gun && hasAmmo(id)) switchGun(id);
}
export function drawWheel() {
  if (!WHEEL.open || !GS.P) return;
  const W = wheelGeom(),
    k = W.k,
    R0 = W.R0;
  ui.fillStyle = 'rgba(8,10,14,0.5)';
  ui.fillRect(0, 0, VW, VH);
  // the ring and its spokes
  ui.strokeStyle = 'rgba(242,234,216,0.12)';
  ui.lineWidth = 1;
  ui.beginPath();
  ui.arc(W.cx, W.cy, R0 + 34 * k, 0, TAU);
  ui.stroke();
  for (let i = 0; i < W.n; i++) {
    const a = slotA(i) + Math.PI / W.n;
    ui.beginPath();
    ui.moveTo(W.cx + Math.cos(a) * 58 * k, W.cy + Math.sin(a) * 58 * k);
    ui.lineTo(W.cx + Math.cos(a) * (R0 + 34 * k), W.cy + Math.sin(a) * (R0 + 34 * k));
    ui.stroke();
  }
  // what you hold now (and the trap you have set to lay): its wedge warm, a bright rim along its outer edge
  for (let i = 0; i < W.n; i++) {
    const id = WHEEL_SLOTS[i];
    if (!(id === GS.P.gun || (isTrap(id) && GS.RUN.trapSel === id))) continue;
    const a = slotA(i),
      h = Math.PI / W.n,
      ro = R0 + 34 * k;
    ui.beginPath();
    ui.arc(W.cx, W.cy, ro, a - h, a + h);
    ui.arc(W.cx, W.cy, 58 * k, a + h, a - h, true);
    ui.closePath();
    ui.fillStyle = 'rgba(255,176,90,0.2)';
    ui.fill();
    ui.strokeStyle = '#ffb45a';
    ui.lineWidth = 3.5 * k;
    ui.lineCap = 'butt';
    ui.beginPath();
    ui.arc(W.cx, W.cy, ro - 1.75 * k, a - h + 0.02, a + h - 0.02);
    ui.stroke();
  }
  // the slot you point at: its wedge lit
  if (WHEEL.sel >= 0) {
    const a = slotA(WHEEL.sel),
      h = Math.PI / W.n,
      ok = slotOk(WHEEL_SLOTS[WHEEL.sel]);
    ui.beginPath();
    ui.arc(W.cx, W.cy, R0 + 34 * k, a - h, a + h);
    ui.arc(W.cx, W.cy, 58 * k, a + h, a - h, true);
    ui.closePath();
    ui.fillStyle = ok ? 'rgba(255,140,50,0.32)' : 'rgba(150,150,160,0.18)';
    ui.fill();
  }
  ui.textBaseline = 'middle';
  ui.textAlign = 'center';
  for (let i = 0; i < W.n; i++) {
    const id = WHEEL_SLOTS[i],
      trap = isTrap(id),
      own = slotHave(id),
      ok = slotOk(id),
      on = i === WHEEL.sel,
      a = slotA(i),
      x = W.cx + Math.cos(a) * R0,
      y = W.cy + Math.sin(a) * R0,
      iw = 74 * k,
      ih = iw * 0.4,
      img = icon(iconId(id), iw, ih, on && ok ? '#ffe2b8' : '#f2ead8'),
      z = on ? 1.14 : 1; // the pointed one swells a little; nothing else on the wheel moves
    ui.globalAlpha = !own ? 0.13 : ok ? 1 : 0.4;
    ui.save();
    ui.shadowColor = on && ok ? 'rgba(255,150,60,0.9)' : 'rgba(0,0,0,0.75)';
    ui.shadowBlur = (on && ok ? 14 : 5) * k;
    ui.drawImage(img, x - (iw * z) / 2, y - (ih * z) / 2 - 6 * k, iw * z, ih * z);
    ui.restore();
    if (own) {
      ui.font = `600 ${10.5 * k}px "JetBrains Mono", monospace`;
      ui.fillStyle = on && ok ? '#ffd9a8' : 'rgba(242,234,216,0.8)';
      const G = GUNS[id],
        cnt = trap
          ? `×${have()[id]}`
          : !ok
            ? 'empty'
            : G.ammo
              ? `${Math.floor(GS.P.mag[id] ?? 0)} | ${Math.floor(GS.P.ammo[G.ammo] || 0)}`
              : `${Math.floor(GS.P.mag[id] ?? 0)} | ∞`;
      ui.fillText(cnt, x, y + ih / 2 + 4 * k);
      if (!trap) {
        const n = GS.P.owned.indexOf(id) + 1;
        ui.font = `600 ${9 * k}px "JetBrains Mono", monospace`;
        ui.fillStyle = 'rgba(242,234,216,0.45)';
        if (n > 0 && n < 10) ui.fillText(String(n), x - iw / 2 - 4 * k, y - ih / 2 - 4 * k);
      } // the number key that draws it
      if (id === GS.P.gun || (trap && GS.RUN.trapSel === id)) {
        const tg = trap ? 'SET' : 'IN HAND';
        ui.font = `700 ${8.5 * k}px "JetBrains Mono", monospace`;
        const tw = ui.measureText(tg).width + 10 * k,
          ty = y - ih / 2 - 15 * k;
        ui.fillStyle = '#ffb45a';
        ui.beginPath();
        ui.roundRect(x - tw / 2, ty - 7 * k, tw, 14 * k, 7 * k);
        ui.fill();
        ui.fillStyle = '#1a1208';
        ui.fillText(tg, x, ty + 0.5 * k);
      } // what you hold now: a tag over it
    }
    ui.globalAlpha = 1;
  }
  // the middle: what the pointed slot is
  ui.fillStyle = 'rgba(14,16,20,0.85)';
  ui.beginPath();
  ui.arc(W.cx, W.cy, 54 * k, 0, TAU);
  ui.fill();
  const id = WHEEL_SLOTS[WHEEL.sel],
    trap = id && isTrap(id),
    nm = !id ? '' : trap ? TRAP[id].name : GUNS[id].name,
    cat = !id ? (anyTraps() ? 'Guns · Traps' : 'Guns') : trap ? 'Trap' : 'Gun',
    line = !id
      ? `Holding the ${GUNS[GS.P.gun].name}`
      : !slotHave(id)
        ? trap
          ? 'None left · supply crates carry them'
          : 'Not found yet'
        : trap
          ? TRAP[id].desc
          : id === GS.P.gun
            ? 'In your hands'
            : slotOk(id)
              ? 'Release to draw it'
              : 'No ammo';
  // the full name, never cut: on one line if it fits, else split in two at the space nearest the middle
  const fit = 88 * k;
  let fs = 12,
    lines = [nm];
  ui.font = `700 ${fs * k}px "JetBrains Mono", monospace`;
  if (ui.measureText(nm).width > fit && nm.includes(' ')) {
    const w = nm.split(' ');
    let best = null;
    for (let i = 1; i < w.length; i++) {
      const l = [w.slice(0, i).join(' '), w.slice(i).join(' ')],
        m = Math.max(...l.map(t => ui.measureText(t).width));
      if (!best || m < best.m) best = { l, m };
    }
    lines = best.l;
  }
  while (fs > 9 && Math.max(...lines.map(t => ui.measureText(t).width)) > fit) {
    fs -= 0.5;
    ui.font = `700 ${fs * k}px "JetBrains Mono", monospace`;
  }
  const lh = fs * 1.15 * k,
    y0 = W.cy + (lines.length > 1 ? 1 : 6) * k - ((lines.length - 1) * lh) / 2;
  ui.font = `600 ${9 * k}px "JetBrains Mono", monospace`;
  ui.fillStyle = 'rgba(242,234,216,0.5)';
  ui.fillText(cat.toUpperCase(), W.cx, y0 - 15 * k);
  ui.font = `700 ${fs * k}px "JetBrains Mono", monospace`;
  ui.fillStyle = '#f2ead8';
  lines.forEach((t, i) => ui.fillText(t, W.cx, y0 + i * lh));
  // and under the ring, in a sentence
  ui.font = `600 ${11 * k}px "JetBrains Mono", monospace`;
  const lb = id ? `${nm} · ${line}` : `${line} · point at a gun or a trap`,
    lw = ui.measureText(lb).width + 18 * k,
    ly = W.cy + R0 + 58 * k;
  ui.fillStyle = 'rgba(14,16,20,0.85)';
  ui.beginPath();
  ui.roundRect(W.cx - lw / 2, ly - 11 * k, lw, 22 * k, 11 * k);
  ui.fill();
  ui.fillStyle = 'rgba(242,234,216,0.88)';
  ui.fillText(lb, W.cx, ly);
  ui.textAlign = 'left';
}
export function cycleGun(d = 1) {
  if (!GS.P || GS.state !== 'play') return;
  const o = GS.P.owned;
  let i = o.indexOf(GS.P.gun);
  for (let k = 0; k < o.length; k++) {
    i = (i + d + o.length) % o.length;
    if (hasAmmo(o[i])) {
      GS.P.forced = false;
      if (o[i] !== GS.P.gun) equip(o[i]);
      return;
    }
  }
}
function bestGun() {
  let best = null,
    bi = -1;
  for (const g of GS.P.owned)
    if (g !== 'launcher' && g !== 'pistol' && hasAmmo(g) && GUN_ORDER.indexOf(g) > bi) {
      bi = GUN_ORDER.indexOf(g);
      best = g;
    }
  return best || (hasAmmo('launcher') && GS.P.owned.includes('launcher') ? 'launcher' : 'pistol');
} // never the grenade launcher when anything else has rounds
// how long one reload (or one shell or round, for the guns loaded a round at a time) takes with this gun's kits
export function reloadTime(g) {
  return GUNS[g].reload * kitMod(g).reload * (g === 'lever' && S.evo.cowboy ? 0.5 : 1);
}
export function startReload() {
  const p = GS.P,
    g = p.gun,
    G = GUNS[g],
    n = magSize(g);
  if (p.reload > 0 || p.swap > 0 || p.mag[g] >= n || p.ride || p.temp === g) return; // a dropped drum gun (boons.js) isn't reloaded: it goes when the drum's spent
  if (G.ammo && p.ammo[G.ammo] <= 0) {
    if (p.mag[g] <= 0) {
      tip('dry');
      floatText(p.x, p.y - 40, 'Out of ammo', '#ffb08a', 16);
      sfx.dry();
      heroSay('empty', 0.2);
      GS.later.push({
        t: 0.25,
        fn: () => {
          if (GS.P && GS.P.gun === g && GS.P.mag[g] <= 0) {
            equip(bestGun());
            GS.P.forced = true;
          }
        },
      });
    }
    return;
  }
  p.reload = p.reloadMax = reloadTime(g);
  p.trigFresh = false;
  if (GS.RUN && GS.RUN.metrics) GS.RUN.metrics.reloads++;
  if (G.rev) {
    // the cylinder swings out and six empties drop at your feet
    sfx.reloadStart(p, g, p.mag[g] <= 0, true);
    for (let i = 0; i < Math.min(6, magSize(g) - p.mag[g]); i++)
      part({
        k: 7,
        reg: R.brass9,
        x: p.x + rand(-4, 4) * GK,
        y: p.y + rand(-4, 4) * GK,
        z: 10,
        vz: rand(20, 60),
        vx: rand(-25, 25),
        vy: rand(-25, 25),
        life: 1.4,
        max: 1.4,
        size: 0.22,
        rot: rand(0, TAU),
        vr: rand(-20, 20),
        drag: 3,
        c: [1, 1, 1],
      });
  } else if (!G.perShell) {
    sfx.reloadStart(p, g, p.mag[g] <= 0, false);
    // the empty: drawn out of the well and let go below the gun a fifth of the way in (render/fig3d.js heroArms has
    // the hand's path, and where the magazine is when it's let go), and down on the street, where it lies a while
    const rm = p.reloadMax,
      mod = MAGS[g] || (G.ammo === 'rifle' && g !== 'hunter' ? 'mag_rifle' : null);
    if (mod)
      GS.later.push({
        t: rm * 0.2,
        fn: () => {
          if (!(p.reload > 0) || p.gun !== g) return;
          const at = p._magW,
            cc = Math.cos(p.aimA),
            ss = Math.sin(p.aimA);
          part({
            k: 12,
            m3d: mod,
            x: at ? at[0] : p.x + cc * 8 * GK,
            y: at ? at[1] : p.y + ss * 8 * GK,
            z: at ? Math.max(4, at[2]) : 14,
            vz: rand(-10, 15),
            vx: cc * rand(10, 30) * GK + rand(-12, 12) * GK + (p.vx || 0) * 0.5,
            vy: ss * rand(10, 30) * GK + rand(-12, 12) * GK + (p.vy || 0) * 0.5,
            life: 12,
            max: 12,
            size: g === 'lmg' ? 1.5 : g === 'pistol' ? 0.6 : 1,
            rot: p.aimA,
            vr: rand(-3, 3),
            drag: 5,
            c: [1, 1, 1],
          });
          sfx.magDrop && sfx.magDrop(p.x, p.y);
        },
      });
  }
  if (GS.enemies.length > 2 && GS.nightLive) heroSay('reload', 0.15); // now and then you say so
}
// the magazine that comes out of each gun (tools/mesh/guns.mjs)
const MAGS = { rifle: 'mag_rifle', smg: 'mag_smg', auto: 'mag_auto', lmg: 'mag_lmg', pistol: 'mag_pistol' };
export function ammoRoomK() {
  const ts = new Set(GS.P.owned.map(g => GUNS[g].ammo).filter(Boolean));
  if (!ts.size) return 9;
  let best = 0;
  for (const t of ts) best = Math.max(best, (ammoMax(t) - GS.P.ammo[t]) / Math.max(1, AMMO_BOX[t]));
  return best;
} // in boxes: how much the emptiest type could take
// ammo boxes carry one calibre. Which one is decided when it drops: mostly what you are short of, with a lean toward the gun in your hands.
// Drops also thin out while you are well stocked. Supply crates and objectives still refill everything (addAmmo).
export let AMMO_NAME;
export function ammoTypes() {
  return GS.P ? [...new Set(GS.P.owned.map(g => GUNS[g].ammo).filter(Boolean))] : [];
}
export function ammoFill(t) {
  return GS.P.ammo[t] / Math.max(1, ammoMax(t));
}
export function ammoNeed() {
  const ts = ammoTypes();
  if (!ts.length) return 1;
  const avg = ts.reduce((a, t) => a + ammoFill(t), 0) / ts.length,
    held = GUNS[GS.P.gun].ammo,
    hf = held ? ammoFill(held) : avg;
  return clamp(1.35 - (avg + hf) / 2, 0.3, 1);
} // 1 = running low, 0.3 = well stocked
function pickAmmoKind() {
  const ts = ammoTypes();
  if (!ts.length) return null;
  const held = GUNS[GS.P.gun].ammo;
  let tw = 0;
  const w = ts.map(t => {
    const v = (0.08 + Math.pow(1 - ammoFill(t), 1.5) + (t === held ? 0.5 : 0)) * (t === 'gren' ? 0.45 : 1);
    tw += v;
    return v; /* grenades turn up less often */
  });
  let r = Math.random() * tw;
  for (let i = 0; i < ts.length; i++) {
    r -= w[i];
    if (r <= 0) return ts[i];
  }
  return ts[ts.length - 1];
}
export function dropAmmo(x, y, v, spd = 80) {
  GS.pickups.push({ k: 'ammo', at: pickAmmoKind(), v, x, y, vx: rand(-spd, spd) * GK, vy: rand(-spd, spd) * GK, t: 0 });
}
export function ammoRoomFor(k) {
  return k.at ? (ammoMax(k.at) - GS.P.ammo[k.at]) / Math.max(1, AMMO_BOX[k.at] * 1.5) : ammoRoomK();
} // in boxes
export function addAmmoType(t, k) {
  tip('ammo');
  const p = GS.P,
    n = Math.max(0, Math.min(ammoMax(t) - p.ammo[t], Math.round(AMMO_BOX[t] * k * 1.5)));
  p.ammo[t] = Math.floor(p.ammo[t] + n);
  {
    const ht = GUNS[p.gun] && GUNS[p.gun].ammo;
    if (S.scav && ht && ht !== t) p.ammo[ht] = Math.floor(Math.min(ammoMax(ht), p.ammo[ht] + AMMO_BOX[ht] * 0.4));
  } // Scavenger: a few rounds for the gun in your hands come with every box
  const cur = GUNS[p.gun] && GUNS[p.gun].ammo === t,
    og = cur ? null : p.owned.find(g => GUNS[g].ammo === t);
  floatText(
    p.x,
    p.y - 40,
    `+${n} ${AMMO_NAME[t] || 'ammo'}` + (og && n > 0 ? ` · ${GUNS[og].name} on ${p.owned.indexOf(og) + 1}` : ''),
    '#ffd08a',
    17
  );
  p.forced = false;
  sfx.ammo();
} /* never swaps your gun for you: it says which gun the rounds are for, and tapping Q gets you back to it */
export function addAmmo(k) {
  const p = GS.P,
    types = new Set(p.owned.map(g => GUNS[g].ammo).filter(Boolean));
  for (const t of types) p.ammo[t] = Math.floor(Math.min(ammoMax(t), p.ammo[t] + Math.round(AMMO_BOX[t] * k)));
  floatText(p.x, p.y - 40, types.size ? '+ammo' : '+scrap', '#ffd08a', 17);
  p.forced = false;
  if (!types.size) GS.runSeeds += 1;
  sfx.ammo();
}
export function giveGun(g) {
  const p = GS.P,
    G = GUNS[g];
  LV['gun_' + g] = 1; // combos that need this gun can come up now
  if (!p.owned.includes(g)) {
    p.owned.push(g);
    if (p.owned.length === 3) GS.later.push({ t: 2.5, fn: () => tip('wheel') }); // new guns join the end of the row, so the number keys you know never move
    p.mag[g] = magSize(g);
  }
  if (G.ammo) p.ammo[G.ammo] = Math.floor(Math.min(ammoMax(G.ammo), p.ammo[G.ammo] + G.give));
  equip(g);
  showStreak(G.name, `New weapon · key ${p.owned.indexOf(g) + 1}`);
  sfx.elite();
  sfx.pump();
}

// runs once, in order with every other part's init, when the game starts (see src/index.js)
export function init() {
  rec = { score: +(store.get('rr_best') || 0), wave: +(store.get('rr_wave') || 0) };
  gd = () => S.dmg * 10;
  magSize = g => Math.round((GUNS[g].mag + kitMod(g).magAdd) * S.magK * (g === 'smg' && S.evo.hose ? 1.3 : 1));
  ammoMax = t => Math.floor((AMMO_MAX[t] + kitCarry(t)) * S.ammoK);
  WHEEL = { open: false, held: null, downT: 0, sel: -1 };
  AMMO_NAME = { light: '9mm', shells: '12-gauge', rifle: '5.56', heavy: 'heavy rifle', gren: '40mm' };
}
