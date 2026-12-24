/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The weapon wheel, drawn (game/state.js opens it, points at a slot and draws the gun): a ring of steel plates, one for
// each gun and trap in its own place, your guns lying on them as they are (gunpics.js), what's left in each under it;
// in the middle, the one you point at: its name, what it does against the one in your hands, its rounds.
import { GS } from '../core/gs.js';
import { TAU, clamp } from '../core/util.js';
import { GUNS } from '../game/arsenal.js';
import { WHEEL, WHEEL_SLOTS, isTrap, magSize, slotA, slotHave, slotOk, wheelGeom } from '../game/state.js';
import { TRAP, anyTraps, have } from '../game/traps.js';
import { ui } from '../render/gl.js';
import { VH, VW } from '../render/sprites.js';
import { gunPic, picWidth } from './gunpics.js';
import { icon, iconId } from './icons.js';

const F = (w, s) => `${w} ${s}px "JetBrains Mono", monospace`;
const TYPE = { shells: '#d9533c', rifle: '#c9a24a', light: '#c9a24a', heavy: '#d98a3a', gren: '#7fa05a' }; // each kind of round in its own colour

// how a gun hits, against the best there is of each: a shot, how fast, how many
const shot = G => G.dmg * (G.pellets || 1);
const stats = id => {
  const G = GUNS[id];
  return [
    ['HIT', Math.sqrt(shot(G) / 170)],
    ['RATE', Math.sqrt(G.rate / 15)],
    ['MAG', Math.sqrt(magSize(id) / 100)],
  ];
};
function plate(W, i, r0, r1, out = 0) {
  const h = Math.PI / W.n - 0.013,
    a = slotA(i),
    x = W.cx + Math.cos(a) * out,
    y = W.cy + Math.sin(a) * out;
  ui.beginPath();
  ui.arc(x, y, r1, a - h, a + h);
  ui.arc(x, y, r0, a + h * 0.96, a - h * 0.96, true);
  ui.closePath();
}
export function drawWheel() {
  if (!WHEEL.open || !GS.P) return;
  const P = GS.P,
    W = wheelGeom(),
    k = W.k,
    R0 = W.R0,
    r0 = 88 * k,
    r1 = R0 + 54 * k,
    amber = '#ffb45a';
  const dim = ui.createRadialGradient(W.cx, W.cy, r1 * 0.7, W.cx, W.cy, r1 * 2.6);
  dim.addColorStop(0, 'rgba(6,8,11,0.66)');
  dim.addColorStop(1, 'rgba(6,8,11,0.38)');
  ui.fillStyle = dim;
  ui.fillRect(0, 0, VW, VH);
  const base = ui.createRadialGradient(W.cx, W.cy, r0, W.cx, W.cy, r1);
  base.addColorStop(0, 'rgba(17,20,24,0.94)');
  base.addColorStop(0.75, 'rgba(33,37,42,0.94)');
  base.addColorStop(1, 'rgba(25,28,33,0.94)');
  const lit = ui.createRadialGradient(W.cx, W.cy, r0, W.cx, W.cy, r1);
  lit.addColorStop(0, 'rgba(58,38,22,0.96)');
  lit.addColorStop(1, 'rgba(150,84,34,0.96)');
  ui.textBaseline = 'middle';
  ui.textAlign = 'center';
  for (let i = 0; i < W.n; i++) {
    const id = WHEEL_SLOTS[i],
      trap = isTrap(id),
      own = slotHave(id),
      ok = slotOk(id),
      on = i === WHEEL.sel,
      held = id === P.gun || (trap && GS.RUN.trapSel === id),
      out = on ? 7 * k : 0,
      a = slotA(i),
      x = W.cx + Math.cos(a) * (R0 + out),
      y = W.cy + Math.sin(a) * (R0 + out);
    // the plate
    plate(W, i, r0, r1, out);
    ui.fillStyle = on && ok ? lit : own ? base : 'rgba(12,14,17,0.72)';
    ui.fill();
    ui.strokeStyle = on ? (ok ? 'rgba(255,190,110,0.75)' : 'rgba(200,90,70,0.6)') : 'rgba(242,234,216,0.09)';
    ui.lineWidth = (on ? 1.6 : 1) * k;
    ui.stroke();
    if (held) {
      // in your hands now: a bright bar along the plate's outer edge
      const h = Math.PI / W.n - 0.03;
      ui.strokeStyle = amber;
      ui.lineWidth = 3.4 * k;
      ui.lineCap = 'butt';
      ui.beginPath();
      ui.arc(W.cx + Math.cos(a) * out, W.cy + Math.sin(a) * out, r1 - 3 * k, a - h, a + h);
      ui.stroke();
    }
    // what lies on it
    const G = GUNS[id],
      pic = trap ? null : gunPic(id),
      full = (on ? 116 : 104) * k;
    ui.save();
    ui.globalAlpha = !own ? 0.2 : ok ? 1 : 0.42;
    if (pic) {
      const w = picWidth(pic, full),
        h = (w * pic.h) / pic.w;
      if (own) {
        ui.shadowColor = 'rgba(0,0,0,0.85)';
        ui.shadowBlur = 7 * k;
        ui.shadowOffsetY = 3 * k;
      }
      ui.drawImage(own ? pic.img : pic.dark, x - w / 2, y - h / 2 - 5 * k, w, h);
    } else {
      const iw = (trap ? 50 : 74) * k,
        ih = iw * 0.4;
      ui.drawImage(icon(iconId(id), iw, ih, own ? '#d9c49a' : '#8b8f96'), x - iw / 2, y - ih / 2 - 5 * k, iw, ih);
    }
    ui.restore();
    if (!own) continue;
    // what's left in it, and behind it
    const ty = y + 17 * k;
    if (trap || !G.ammo) {
      ui.font = F(600, 10.5 * k);
      ui.fillStyle = 'rgba(242,234,216,0.82)';
      ui.fillText(trap ? `×${have()[id]}` : `${Math.floor(P.mag[id] ?? 0)} / ∞`, x, ty);
    } else {
      const m = Math.floor(P.mag[id] ?? 0),
        s = Math.floor(P.ammo[G.ammo] || 0),
        bw = 46 * k,
        q = clamp(m / Math.max(1, magSize(id)), 0, 1);
      ui.font = F(600, 10.5 * k);
      ui.fillStyle = ok ? 'rgba(242,234,216,0.88)' : '#e0705a';
      ui.fillText(ok ? `${m} / ${s}` : 'EMPTY', x, ty);
      ui.fillStyle = 'rgba(0,0,0,0.5)';
      ui.fillRect(x - bw / 2, ty + 8 * k, bw, 2.6 * k);
      ui.fillStyle = TYPE[G.ammo] || amber;
      if (q > 0) ui.fillRect(x - bw / 2, ty + 8 * k, bw * q, 2.6 * k);
    }
    if (!trap) {
      const n = P.owned.indexOf(id) + 1; // the number key that draws it
      if (n > 0 && n < 10) {
        const kx = x - 34 * k,
          ky = y - 25 * k;
        ui.fillStyle = 'rgba(0,0,0,0.45)';
        ui.beginPath();
        ui.roundRect(kx - 6.5 * k, ky - 6.5 * k, 13 * k, 13 * k, 3 * k);
        ui.fill();
        ui.font = F(700, 8.5 * k);
        ui.fillStyle = held ? amber : 'rgba(242,234,216,0.65)';
        ui.fillText(String(n), kx, ky + 0.5 * k);
      }
    }
  }
  // ---- the middle ----
  const id = WHEEL_SLOTS[WHEEL.sel],
    trap = id && isTrap(id),
    show = id || P.gun,
    gun = !isTrap(show),
    own = slotHave(show),
    nm = trap ? TRAP[id].name : GUNS[show].name;
  ui.beginPath();
  ui.arc(W.cx, W.cy, r0 - 7 * k, 0, TAU);
  ui.fillStyle = 'rgba(13,15,18,0.95)';
  ui.fill();
  ui.strokeStyle = 'rgba(242,234,216,0.13)';
  ui.lineWidth = k;
  ui.stroke();
  if (id) {
    // a pointer from the middle to what you point at
    const a = slotA(WHEEL.sel),
      r = r0 - 7 * k;
    ui.strokeStyle = amber;
    ui.lineWidth = 3 * k;
    ui.beginPath();
    ui.arc(W.cx, W.cy, r, a - 0.2, a + 0.2);
    ui.stroke();
  }
  ui.font = F(600, 8.5 * k);
  ui.fillStyle = 'rgba(242,234,216,0.5)';
  ui.fillText(show === P.gun ? 'IN YOUR HANDS' : trap ? 'TRAP' : own ? 'GUN' : 'NOT FOUND YET', W.cx, W.cy - 42 * k);
  // the full name, never cut: on one line if it fits, else split in two at the space nearest the middle
  const fit = 118 * k;
  let fs = 13.5,
    lines = [nm];
  ui.font = F(700, fs * k);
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
    ui.font = F(700, fs * k);
  }
  ui.fillStyle = '#f2ead8';
  lines.forEach((t, i) => ui.fillText(t, W.cx, W.cy + (lines.length > 1 ? -27 + i * fs * 1.12 : -21) * k));
  if (gun) {
    // how hard, how fast, how many: a bar each, a tick where the gun in your hands stands
    const cur = show !== P.gun ? stats(P.gun) : null,
      bw = 66 * k,
      bx = W.cx - 24 * k;
    stats(show).forEach(([t, v], i) => {
      const by = W.cy + (5 + i * 13) * k;
      ui.font = F(600, 8 * k);
      ui.textAlign = 'right';
      ui.fillStyle = 'rgba(242,234,216,0.55)';
      ui.fillText(t, bx - 5 * k, by + 0.5 * k);
      ui.fillStyle = 'rgba(242,234,216,0.13)';
      ui.fillRect(bx, by - 2 * k, bw, 4 * k);
      ui.fillStyle = own ? '#e8dcc0' : 'rgba(232,220,192,0.4)';
      ui.fillRect(bx, by - 2 * k, bw * clamp(v, 0.05, 1), 4 * k);
      if (cur) {
        ui.fillStyle = amber;
        ui.fillRect(bx + bw * clamp(cur[i][1], 0.05, 1) - k, by - 4 * k, 2 * k, 8 * k);
      }
    });
    ui.textAlign = 'center';
  } else {
    // (none of a kind you've never carried isn't a nought: it's nothing at all)
    ui.font = F(700, (own ? 20 : 13) * k);
    ui.fillStyle = own ? amber : 'rgba(242,234,216,0.5)';
    ui.fillText(own ? `×${have()[id]}` : 'None left', W.cx, W.cy + 14 * k);
  }
  // and under the ring, in a sentence
  const line = !id
    ? anyTraps()
      ? 'Point at a gun or a trap'
      : 'Point at a gun'
    : !own
      ? trap
        ? 'None left · supply crates carry them'
        : 'Not found yet'
      : trap
        ? TRAP[id].desc
        : id === P.gun
          ? 'In your hands'
          : slotOk(id)
            ? 'Release to draw it'
            : 'No ammo';
  ui.font = F(600, 11 * k);
  const lw = ui.measureText(line).width + 22 * k,
    ly = W.cy + r1 + 20 * k;
  ui.fillStyle = 'rgba(14,16,20,0.88)';
  ui.beginPath();
  ui.roundRect(W.cx - lw / 2, ly - 11 * k, lw, 22 * k, 11 * k);
  ui.fill();
  ui.fillStyle = 'rgba(242,234,216,0.9)';
  ui.fillText(line, W.cx, ly);
  ui.textAlign = 'left';
}
