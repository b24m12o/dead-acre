/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { edgeLights, horseLamps } from '../world/edge.js';
import { GROUND, drawTree } from './ground.js';
import { GS } from '../core/gs.js';
import { TAU, angDiff, clamp, d2, pick, rand, randi } from '../core/util.js';
import { SUNV, addLight, lineQ, quad, scaleNow, scaled, setH, viewH, viewW } from './sprites.js';
import { PROP_K, TILT } from '../core/scale.js';
import { R } from './atlas.js';
import { MAS, drawRoof } from './masonry.js';
import { stoneShake } from '../game/ways-up.js';
import { stoneOver } from '../game/headstones.js';
import { drawStreet3D, figFlush, pick3dOn, streetTop } from './fig3d.js';
import { GARAGE, LAYOUT, MH, MW, ROAD, RX, RY, TILE, cars, grid, houses, lamps, ttype } from '../world/map.js';
import { OXY, PARK, PIT, inPool, onSpanT } from '../world/layouts.js';
import { ROOM } from '../world/furnish.js';
import { spanOpen, tenderGlow } from '../game/drawbridge.js';
import { query } from '../world/nav.js';
import { noise, playS } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { cam } from '../game/state.js';
import { chips, decal, part, sparks } from './effects.js';
import { propShot } from '../world/physics.js';
import { WST, WSTN, hsh, windows } from './blocks.js';
import { O_SIZES, O_TURNS, RF_SIZES } from './bake.js';
// the same stone each time it's looked at: which of the eight, its size, where it stands on its plot, how it leans
const STONES = { on: null, at: new Map() };
export function stoneAt(i) {
  if (STONES.on !== houses) {
    STONES.on = houses; // (another place)
    STONES.at.clear();
  }
  let g = STONES.at.get(i);
  if (g) return g;
  const tx = i % MW,
    ty = (i / MW) | 0,
    h = hsh(tx, ty),
    k = Math.floor(h * 8) % 8,
    r = hsh(ty * 7, tx * 3),
    lean = hsh(tx, ty * 11) - 0.5;
  g = {
    k,
    sc: 1.2 + r * 0.4, // (its picture's)
    x: (tx + 0.5) * TILE + (hsh(tx * 5, ty) - 0.5) * 8,
    y: (ty + 0.5) * TILE,
    tilt: lean * 0.18,
    // in 3D: turned a little on its plot (a cross, some of them, with its back to you), and sunk over a few degrees
    // as the ground under it gave (lx, ly: which way, 1 lying flat), the cracked ones furthest
    s: 0.94 + r * 0.16,
    a: (hsh(tx * 3, ty * 5) - 0.5) * 0.3 + ((k === 1 || k === 5) && r > 0.6 ? Math.PI : 0),
    // (they lie back a little too, so their faces and what's cut in them show from up there)
    lx: (hsh(tx * 9, ty * 2) - 0.5) * 0.09 * (k === 3 ? 1.8 : k === 6 ? 0.3 : 1),
    ly: -(k === 6 || k === 7 ? 0.03 : 0.07 + 0.06 * Math.abs(lean) * 2),
    kerb: hsh(tx * 13, ty * 7) > 0.6 && LAYOUT !== 'hospital', // a stone kerb round its plot
    id: 'g' + i,
  };
  STONES.at.set(i, g);
  return g;
}
export const STONE_K = [0.85, 0.7, 0.75, 0.85, 0.55, 0.7, 0.9, 0.85]; // how big each is, thrown (an obelisk whole would fill the path)
export const graves3D = () => pick3dOn('st_grave0');
export function drawGrave(i) {
  const g = stoneAt(i),
    sh = stoneShake(i), // (something under it: game/ways-up.js)
    x = g.x + sh * 0.5,
    y = g.y;
  if (graves3D()) {
    // (shaken, it rocks from side to side on its foot)
    // (and it goes over forward, onto its grave: game/headstones.js)
    const over = stoneOver(i),
      lx = (g.lx + sh * 0.022) * (1 - over),
      ly = g.ly * (1 - over) + over;
    if (g.kerb && !GS.SHMODE) drawStreet3D('gravekerb', g.x, g.y + 26, 0, 1, 0, 0, 0, 0, 'k' + i);
    drawStreet3D('grave' + g.k, x, y, g.a, g.s, Math.hypot(lx, ly), Math.atan2(ly, lx), 0, 0, g.id);
    return;
  }
  const sc = g.sc,
    tilt = g.tilt + sh * 0.035; // no two rows alike: size, offset and lean vary
  if (GS.SHMODE) {
    setH(18 * sc);
    quad(R.pixel, x, y - 6, 0, 5 * sc, 1.6, 1, 1, 1, 1, 0, 0, 0, 0);
    return;
  }
  quad(R['grave' + g.k], x, y - 18 * sc, tilt, sc, sc, 0.92, 0.92, 0.92, 1, 0, 0, 0, 0);
}
// one that was thrown comes down: it lies there on its back, half in the earth it broke (the last dozen of them)
export function stoneDown(m) {
  if (!graves3D()) return decal(R['grave' + m.gk], m.tx, m.ty, 1.2, [0.7, 0.7, 0.7, 1], [0, 0, 0], 300);
  const L = (GS.lying = GS.lying || []),
    fa = Math.atan2(m.ty - m.y0, m.tx - m.x0),
    s = STONE_K[m.gk],
    half = (m.gk === 6 ? 6 : 18) * s;
  L.push({ stone: true, m: 'grave' + m.gk, x: m.tx - Math.cos(fa) * half, y: m.ty - Math.sin(fa) * half, a: fa + Math.PI / 2, fa, s, id: 'd' + Math.round(GS.time * 60) }); // prettier-ignore
  const st = L.filter(o => o.stone);
  if (st.length > 12) L.splice(L.indexOf(st[0]), 1);
}
export function drawPole(x, y, h, w, col = 0.16) {
  if (GS.SHMODE) {
    const s = GS.SHMODE === 1 ? 1 : 0;
    setH(0);
    lineQ(x, y, x + SUNV[0] * h * s + 0.01, y + SUNV[1] * h * s + 0.01, w, 1, 1, 1, 1, 0, 0, 0, 0, R.pixel);
    return;
  }
  lineQ(x, y, x, y - h, w, col, col, col * 1.08, 1, 0, 0, 0, 0, R.pixel);
}
export const LAMPV = L => (L.lantern ? 30 : POLE_H) * (TILT || 0.28); // (straight down, a short stub of it still shows) // seen from almost straight above, a lamp head sits just above its light pool, not a pole's height up the screen (the shadow still shows how tall it is)
// A street lamp, kept plain: a square base, a slim grey pole, a thin arm out over the street and a flat head seen from
// its top (about 70 by 30 cm), its lens showing as a line of light along the edge when lit. Standing, falling or lying
// in the road it is the same pole, arm and head
export const POLE_H = 72; // how tall the pole stands (its shadow), and how long it lies when it comes down
export const LAMP_FALL = 0.55; // seconds from the blast to the head hitting the street (physics.js times the thud to it)
const POLE = [0.33, 0.34, 0.36];
const tube = (x0, y0, x1, y1, w) => lineQ(x0, y0, x1, y1, w, POLE[0], POLE[1], POLE[2], 1, 0, 0, 0, 0, R.pixel);
const basePlate = (x, y) => quad(R.pixel, x, y + 0.5, 0, 2.2, 2.2, 0.36, 0.36, 0.35, 1, 0, 0, 0, 0);
// the head: x, y its centre, (ux, uy) the way it points, k how lit, broken: smashed
export function lampHousing(x, y, ux, uy, k, broken = false) {
  lineQ(x - ux * 7.5, y - uy * 7.5, x + ux * 7.5, y + uy * 7.5, 6.6, 0.4, 0.41, 0.43, 1, 0, 0, 0, 0);
  lineQ(x - ux * 6.6, y - uy * 6.6 - 0.5, x + ux * 6.6, y + uy * 6.6 - 0.5, 5, 0.22, 0.23, 0.25, 1, 0, 0, 0, 0);
  if (k > 0.02 && !broken)
    lineQ(
      x - ux * 6,
      y - uy * 6 + 2.6,
      x + ux * 6,
      y + uy * 6 + 2.6,
      1,
      0.9,
      0.8,
      0.6,
      k,
      2.4 * k,
      2 * k,
      1.3 * k,
      0,
      R.pixel
    );
}
// how far over a falling lamp has gone (0 standing, 1 down), accelerating as it goes
const fallOf = L => (L.down ? Math.min(1, ((GS.time - (L.fallT ?? -9)) / LAMP_FALL) ** 2) : 0);
// in 3D: the mast on its footing, its arm and head at the top of it, all of a piece as it comes down (then the arm lies
// bent off to one side)
const LH_LEN = 36.4; // from the mast to the middle of the head, as it's modelled
function lampArm3D(L, q) {
  const [tx, ty, tz] = streetTop(POLE_H, q, L.fa || 0),
    s = Math.hypot(L.hx - L.bx, L.hy - L.by) / LH_LEN,
    side = Math.sin((L.ph || 0) * 3) > 0 ? 1 : -1;
  return drawStreet3D(
    'lamphead',
    L.bx + tx,
    L.by + ty,
    L.a,
    s,
    q,
    L.fa || 0,
    side * 1.45 - (L.a - (L.fa || 0)),
    Math.max(tz, 2.2),
    'L' + L.bx + ',' + L.by
  );
}
const lamp3D = L => !L.lantern && pick3dOn('st_lamp');
export function drawLampPole(L) {
  if (lamp3D(L)) {
    if (GS.SHMODE && (GS.SHMODE !== 1 || L.down)) return;
    const q = fallOf(L);
    if (L.down) quad(R.glow, L.bx, L.by, 0, 0.14, 0.12, 0, 0, 0, 0.5, 0, 0, 0, 0);
    drawStreet3D('lamp', L.bx, L.by, 0, 1, q, L.fa || 0, 0, 1.6 * q);
    if (L.down || GS.SHMODE) lampArm3D(L, q);
    return;
  }
  const v = LAMPV(L);
  if (L.down) {
    const q = fallOf(L);
    if (GS.SHMODE) return;
    const th = (q * Math.PI) / 2,
      c0 = Math.cos(L.fa),
      s0 = Math.sin(L.fa),
      out = POLE_H * Math.sin(th), // along the street
      up = v * Math.cos(th), // still standing, seen from above
      ex = L.bx + c0 * out,
      ey = L.by + s0 * out - up,
      armL = Math.hypot(L.hx - L.bx, L.hy - L.by),
      sd = Math.sin(L.ph * 3) > 0 ? 1 : -1,
      down = L.fa + sd * 1.25, // lying, the arm bent off to one side
      ka = L.a + angDiff(L.a, down) * q,
      hx = ex + Math.cos(ka) * armL * (1 - 0.4 * q),
      hy = ey + Math.sin(ka) * armL * (1 - 0.4 * q);
    setH(1);
    if (q >= 1) lineQ(L.bx + c0 * 8 + 1.5, L.by + s0 * 8 + 3, ex + 1.5, ey + 3, 4, 0, 0, 0, 0.3, 0, 0, 0, 0, R.pixel); // its shadow, lying beside it
    basePlate(L.bx, L.by);
    tube(L.bx, L.by, ex, ey, 3.6);
    tube(ex, ey, hx, hy, 1.8);
    lampHousing(hx, hy, Math.cos(ka), Math.sin(ka), 0, q >= 1);
    return;
  }
  if (GS.SHMODE) {
    const h = L.lantern ? 30 : POLE_H;
    drawPole(L.bx, L.by, h, L.lantern ? 3 : 3.6);
    return;
  }
  quad(R.glow, L.bx + 3, L.by + 3, 0, 0.16, 0.13, 0, 0, 0, 0.55, 0, 0, 0, 0);
  if (L.lantern) {
    lineQ(L.bx, L.by + 1, L.bx, L.by - v, 4, 0.2, 0.2, 0.22, 1, 0, 0, 0, 0, R.pixel);
    quad(R.pixel, L.bx, L.by - v, 0, 1.1, 1.1, 0.27, 0.27, 0.3, 1, 0, 0, 0, 0);
    return;
  }
  basePlate(L.bx, L.by);
  tube(L.bx, L.by, L.bx, L.by - v, 3.6);
} // the arm and the head reach out from its top over the street (render.js draws them over the roofs: streetLampHead)
// the arm and head, high over the street: a thin straight tube out from the pole's top, the head at its end
export function streetLampHead(L, lh, k) {
  // (off the screen, arm and all: nothing to draw)
  if (
    Math.max(L.hx, L.bx) < GS.camX - 40 ||
    Math.min(L.hx, L.bx) > GS.camX + viewW + 40 ||
    Math.max(L.hy, L.by) - lh < GS.camY - 40 ||
    Math.min(L.hy, L.by) - lh > GS.camY + viewH + 40
  )
    return;
  if (lamp3D(L) && lampArm3D(L, 0)) {
    figFlush();
    if (k > 0.02 && !L.broken) {
      // lit: the lens under the head, a bar of light along its near edge
      const c = Math.cos(L.a),
        s = Math.sin(L.a);
      lineQ(
        L.hx - c * 4.6,
        L.hy - lh - s * 4.6 + 1.7,
        L.hx + c * 5.4,
        L.hy - lh + s * 5.4 + 1.7,
        1.3,
        0.9,
        0.8,
        0.6,
        k,
        2.4 * k,
        2 * k,
        1.3 * k,
        0,
        R.pixel
      );
    }
    return;
  }
  const dx = L.hx - L.bx,
    dy = L.hy - L.by,
    len = Math.hypot(dx, dy) || 1,
    ux = dx / len,
    uy = dy / len;
  tube(L.bx, L.by - lh, L.hx - ux * 7, L.hy - lh - uy * 7, 1.8);
  lampHousing(L.hx, L.hy - lh, ux, uy, L.broken ? 0 : k);
}
export function drawTrunk(t) {
  if (GROUND.on) {
    if (!GS.SHMODE) drawTree(t, 'bole');
    return;
  }
  if (GS.SHMODE) {
    drawPole(t.x, t.y, 40 * t.s, 9 * t.s, 0.2);
    return;
  }
  const h = 40 * t.s;
  lineQ(t.x, t.y, t.x, t.y - h * 0.55, 11 * t.s, 0.2, 0.16, 0.12, 1, 0, 0, 0, 0, R.pixel);
  lineQ(t.x, t.y - h * 0.5, t.x, t.y - h, 8 * t.s, 0.26, 0.21, 0.16, 1, 0, 0, 0, 0, R.pixel);
  quad(R.glow, t.x, t.y, 0, 0.3 * t.s, 0.16 * t.s, 0, 0, 0, 0.5, 0, 0, 0, 0);
} // the trunk: brown bark, thicker at the root flare, the same colour as the limbs above
/* ---------- decor ---------- */
export const DECOR = {
  hydrant: { reg: 'p_hydrant', n: 6, step: 2, shoot: true, o: 'o_hydrant' },
  mailbox: { reg: 'p_mailbox', n: 9, step: 2, o: 'o_mailbox' },
  trash: { reg: 'p_trash', n: 7, step: 2, shoot: true, o: 'o_bin' },
  dumpster: { reg: 'p_dumpster', n: 9, step: 2.2, o: 'o_dump' },
  cone: { reg: 'p_cone', n: 6, step: 2, taper: true, o: 'o_cone' },
  cart: { reg: 'p_cart', n: 4, step: 3, o: 'o_cart' },
  news: { reg: 'p_news', n: 8, step: 2, o: 'o_news' },
  bench: { reg: 'p_bench', n: 3, step: 3, o: 'o_bench' },
  tire: { reg: 'p_tire', n: 3, step: 2, o: 'o_tyre' },
  coffin: { reg: 'p_coffin', n: 4, step: 2, o: 'o_coffin' },
  wreath: { reg: 'p_wreath', n: 1, step: 1 },
}; // o: the 3D picture (shapes/props.js) drawn instead of the stacked slices when it is there
export function genDecor() {
  GS.decor = [];
  GS.jets = [];
  GS.puddles = []; // where water stands after rain: dips in the road and the pavement, a few muddy ones in the lots
  for (let k = 0, tries = 0; GS.puddles.length < 70 && tries < 900; tries++) {
    const tx = randi(3, MW - 4),
      ty = randi(3, MH - 4),
      i = ty * MW + tx;
    if (grid[i] || (!ROAD[i] && Math.random() < 0.7)) continue;
    const x = (tx + 0.5) * TILE + rand(-14, 14),
      y = (ty + 0.5) * TILE + rand(-14, 14);
    if (inPool(x, y, 30)) continue;
    if (GS.puddles.some(q => Math.hypot(q.x - x, q.y - y) < 60)) continue;
    GS.puddles.push({
      x,
      y,
      v: k++ % 4,
      a: rand(-0.4, 0.4) + (Math.random() < 0.5 ? 0 : Math.PI / 2),
      s: rand(0.55, 1.25),
      mud: !ROAD[i],
    });
  }
  const D = GS.RUN.district || 'town',
    c0 = MW / 2;
  const spot = (pred, minGap = 3) => {
    for (let k = 0; k < 60; k++) {
      const tx = randi(3, MW - 4),
        ty = randi(3, MH - 4),
        i = ty * MW + tx;
      if (
        grid[i] ||
        onSpanT(tx, ty, 1) ||
        inPool((tx + 0.5) * TILE, (ty + 0.5) * TILE, 40) ||
        (OXY.on && OXY.carts.some(([x, y]) => Math.hypot((tx + 0.5) * TILE - x, (ty + 0.5) * TILE - y) < 58)) ||
        !pred(tx, ty, i) ||
        Math.hypot(tx - c0, ty - c0) < 4
      )
        continue;
      if (houses.some(o => o.open && tx >= o.x - 1 && tx <= o.x + o.w && ty >= o.y - 1 && ty <= o.y + o.h)) continue; // the big ruin kept clear, inside and round its windows
      if (GARAGE && tx >= GARAGE.x && tx < GARAGE.x + GARAGE.w && ty >= GARAGE.y && ty <= GARAGE.y + GARAGE.h + 4)
        continue; // the garage and its apron: the truck's way out
      if (GS.decor.some(d => Math.hypot(d.tx - tx, d.ty - ty) < minGap)) continue;
      return [tx, ty];
    }
    return null;
  };
  const put = (kind, n, pred, extra = {}) => {
    for (let j = 0; j < n; j++) {
      const s = spot(pred, extra.gap || 3);
      if (!s) continue;
      const [tx, ty] = s;
      GS.decor.push(
        Object.assign(
          { kind, tx, ty, x: (tx + 0.5) * TILE + rand(-8, 8), y: (ty + 0.5) * TILE + rand(-8, 8), a: rand(0, TAU) },
          extra.fn ? extra.fn(tx, ty) : {}
        )
      );
    }
  };
  const side = (tx, ty, i) => ROAD[i] === 2,
    lot = (tx, ty, i) => !ROAD[i],
    road = (tx, ty, i) => ROAD[i] === 1 || ROAD[i] === 3;
  const nearHouse = (tx, ty, i) =>
    !ROAD[i] && houses.some(o => tx >= o.x - 1 && tx <= o.x + o.w && ty >= o.y - 1 && ty <= o.y + o.h);
  const inHouse = (tx, ty) => houses.some(o => tx >= o.x && tx <= o.x + o.w - 1 && ty >= o.y && ty <= o.y + o.h - 1),
    dumpOK = (tx, ty, i) =>
      nearHouse(tx, ty, i) &&
      !inHouse(tx, ty) &&
      !(
        GARAGE &&
        tx >= GARAGE.x - 1 &&
        tx <= GARAGE.x + GARAGE.w &&
        ty >= GARAGE.y + GARAGE.h - 1 &&
        ty <= GARAGE.y + GARAGE.h + 4
      ) && // not across the garage door
      ![
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([a, b]) => inHouse(tx + a, ty + b) && !grid[(ty + b) * MW + tx + a]); // against a wall outside, never in a doorway
  if (D === 'town') {
    // what's bolted down keeps clear of the poles on the pavement (the street lamps, and the lights and stop signs on the
    // corners, below) and off the doorsteps: a bench beside a stop sign made a pocket the dead walked into and stood in,
    // since the paths know nothing of either, and one across a shop's doorway shut it
    const poles = lamps.map(L => [L.bx, L.by]);
    for (const rx of RX)
      for (const ry of RY)
        for (const [dx, dy] of [
          [-2.4, -2.4],
          [2.4, 2.4],
          [2.4, -2.4],
        ])
          poles.push([(rx + 0.5 + dx) * TILE, (ry + 0.5 + dy) * TILE]);
    const doorway = (tx, ty) => inHouse(tx, ty) && !grid[ty * MW + tx],
      fixed = (tx, ty, i) =>
        side(tx, ty, i) &&
        !poles.some(([x, y]) => d2((tx + 0.5) * TILE, (ty + 0.5) * TILE, x, y) < 50 ** 2) &&
        !doorway(tx, ty - 1) &&
        !doorway(tx, ty + 1) &&
        !doorway(tx - 1, ty) &&
        !doorway(tx + 1, ty);
    put('hydrant', 14, fixed, { fn: () => ({ a: 0 }) });
    put('mailbox', 6, fixed, { fn: () => ({ a: 0 }) });
    put('trash', 12, (tx, ty, i) => side(tx, ty, i) || nearHouse(tx, ty, i));
    put('news', 4, fixed, { fn: () => ({ a: 0 }) });
    put('cone', 18, road, { gap: 1 });
    put('cart', 6, (tx, ty, i) => road(tx, ty, i) || lot(tx, ty, i));
    put('bench', 5, fixed, { fn: () => ({ a: 0 }) });
    put('tire', 5, lot);
    for (let j = 0; j < 5; j++) {
      const s = spot(dumpOK, 4);
      if (!s) continue;
      const [tx, ty] = s;
      grid[ty * MW + tx] = 1;
      ttype[ty * MW + tx] = 10;
      GS.decor.push({ kind: 'dumpster', tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, a: pick([0, Math.PI]) });
    }
    for (const rx of RX)
      for (const ry of RY)
        for (const [dx, dy] of [
          [-2.4, -2.4],
          [2.4, 2.4],
        ]) {
          if (Math.random() < 0.25) continue;
          const x = (rx + 0.5 + dx) * TILE,
            y = (ry + 0.5 + dy) * TILE;
          GS.decor.push({
            kind: 'tlight',
            tx: Math.floor(x / TILE),
            ty: Math.floor(y / TILE),
            x,
            y,
            a: dx < 0 ? 0 : Math.PI,
            ph: ((rx + ry) * 3.7) % 14,
            broken: Math.random() < 0.25,
          });
        }
    for (const rx of RX)
      for (const ry of RY)
        if (Math.random() < 0.5) {
          const x = (rx + 0.5 + 2.4) * TILE,
            y = (ry + 0.5 - 2.4) * TILE;
          GS.decor.push({ kind: 'stop', tx: Math.floor(x / TILE), ty: Math.floor(y / TILE), x, y, a: 0 });
        }
    for (let j = 0; j < 2; j++) {
      const s = spot((tx, ty, i) => side(tx, ty, i) && side(tx + 1, ty, i + 1) && ROAD[i - MW] === 1, 6);
      if (s) GS.decor.push({ kind: 'bus', tx: s[0], ty: s[1], x: (s[0] + 1) * TILE, y: (s[1] + 0.5) * TILE, a: 0 });
    }
    const pc = cars.filter(c => !c.truck && !c.burnt && !c.deer);
    if (pc.length) {
      const c = pick(pc);
      c.police = true;
      c.lights = 1;
    }
  } else if (D === 'highway') {
    put('cone', 30, road, { gap: 1 });
    put('tire', 12, (tx, ty, i) => true);
    put('trash', 5, nearHouse);
    for (let j = 0; j < 2; j++) {
      const s = spot(dumpOK, 4);
      if (!s) continue;
      const [tx, ty] = s;
      grid[ty * MW + tx] = 1;
      ttype[ty * MW + tx] = 10;
      GS.decor.push({ kind: 'dumpster', tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, a: 0 });
    }
    const pc = cars.filter(c => !c.truck && !c.burnt && !c.deer);
    for (let j = 0; j < 2 && pc.length; j++) {
      const c = pc.splice(randi(0, pc.length - 1), 1)[0];
      c.police = true;
      c.lights = 1;
    }
  } else {
    put(
      'bench',
      6,
      (tx, ty, i) => {
        for (const [ox, oy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (ROAD[(ty + oy) * MW + tx + ox] === 4) return !ROAD[i];
        return false;
      },
      { fn: () => ({ a: 0 }) }
    );
    put('wreath', 14, (tx, ty, i) => ttype[i + MW] === 8 || ttype[i - MW] === 8, { gap: 2 });
    if (LAYOUT === 'hospital')
      put('trash', 5, nearHouse); // (nobody was ever buried here)
    else {
      put('coffin', 4, lot);
      put('tire', 2, lot);
    }
  }
  for (const c of cars) if (!c.police && !c.burnt && Math.random() < 0.3) c.lights = 1;
  ROOM.props.forEach(q => GS.decor.push({ ...q, v: 0, fixed: true })); // what's inside the shops and the rest (world/furnish.js)
  if (LAYOUT === 'quarry' || LAYOUT === 'hospital' || LAYOUT === 'bridge' || LAYOUT === 'motel' || PARK.on || OXY.on)
    PIT.props.forEach((q, i) => GS.decor.push({ ...q, v: (i * 2) % 3, fixed: true })); // the pit's walls and machines; the stretcher outside County (clues.js); the bridge's railings and its tender's house; what's round the motel's pool
}
export function decorKey(d) {
  if (d.kind === 'tender') return d.y + 38;
  if (d.kind === 'gtent') return d.y + 46;
  if (d.kind === 'minesign') return d.y;
  if (d.kind === 'rail') return d.y;
  if (d.kind === 'lounger' || d.kind === 'wlamp') return d.y - 30; // (low: under whoever's beside it)
  if (d.fixed) return d.y + (d.kind === 'pitwall' && Math.abs(d.a) < 0.5 ? 18 : 10); // (rock and machines: over whoever's behind them)
  const D = DECOR[d.kind];
  if (D && D.n * D.step <= 12 && !d.down) return d.y - 34; // knee-high: a bench or a cone sits under anyone standing at it, so it never covers a gun
  return d.kind === 'tlight' || d.kind === 'stop' ? d.y : d.kind === 'bus' ? d.y + 16 : d.y + 6;
}
function tlightState(d) {
  if (GS.ev === 'blackout') return -1; // no mains power: the signals go dark with the street lights
  if (d.broken) return Math.sin(GS.time * 9 + d.ph) > 0.4 ? 1 : -1;
  const t = (GS.time + d.ph) % 14;
  return t < 6 ? 2 : t < 8 ? 1 : 0;
}
// ---- in 3D ----
// each kind's model, and how thick it is lying down (half its width, in its own units)
const ST = {
  hydrant: ['hydrant', 5],
  trash: ['bin', 9],
  mailbox: ['mailbox', 5],
  news: ['news', 4],
  bench: ['bench', 4],
  cone: ['cone', 3],
  tire: ['tyre', 0],
  dumpster: ['dump', 9],
  cart: ['cart', 7],
  coffin: ['coffin', 7],
  tlight: ['tl', 2],
  stop: ['stop', 1.2],
  bus: ['shelter', 0],
  jersey: ['jersey', 6],
  horse: ['horse', 4],
  pitwall: ['pit0', 0], // (one of three: pitwall, below)
  heap: ['heap', 0],
  digger: ['digger', 0],
  belt: ['belt', 0],
  gurney: ['gurney', 0],
  tender: ['tender', 0],
  rail: ['rail', 0],
  ladder: ['ladder', 0],
  lounger: ['lounger', 0],
  boxtr: ['boxtr', 0],
  bags: ['bags', 0],
  oxytr: ['oxytr', 0],
  wbed0: ['wbed0', 0],
  wbed1: ['wbed1', 0],
  wseats: ['wseats', 0],
  wdesk: ['wdesk', 0],
  wlamp: ['wlamp', 0],
  shelf0: ['shelf0', 0],
  shelf1: ['shelf1', 0],
  shelf2: ['shelf2', 0],
  shelf3: ['shelf3', 0],
  till: ['till', 0],
  washer: ['washer', 0],
  mbed: ['mbed', 0],
  table: ['table', 0],
  pew: ['pew', 0],
  gtent: ['gtent', 0],
  gcrates: ['gcrates', 0],
  minesign: ['minesign', 0],
  rig0: ['rig0', 0],
  rig1: ['rig1', 0],
};
const FALL = 0.5; // seconds to come down
function street3D(d) {
  const M = ST[d.kind];
  if (d.span && spanOpen()) return true; // (gone up with the bridge)
  if (!M || d.taken || !pick3dOn('st_' + (d.kind === 'tlight' ? 'tl0' : M[0]))) return false;
  const tl = d.kind === 'tlight',
    post = tl || d.kind === 'stop',
    s = scaleNow(),
    left = tl && Math.cos(d.a) < 0;
  let q = 0;
  if (d.down && d.kind !== 'tire') {
    if (d._ft === undefined) d._ft = d._up ? GS.time : -9; // (down already when first seen: it's been lying there)
    q = Math.min(1, ((GS.time - d._ft) / FALL) ** 2);
  } else d._up = true;
  const fa = d.fa ?? d.a ?? 0;
  if (post && GS.SHMODE && (GS.SHMODE !== 1 || d.down)) return true; // (a thin post: the moon's shadow of it only)
  // lying, a signal's arm is flat on the road and a stop sign's plate is face up
  drawStreet3D(
    tl ? (left ? 'tl1' : 'tl0') : d.kind === 'pitwall' ? 'pit' + (d.v || 0) : M[0],
    d.x,
    d.y,
    tl ? 0 : d.a || 0,
    s,
    q,
    fa,
    post ? Math.PI / 2 - (tl ? 0 : d.a || 0) + fa : 0,
    M[1] * s * q
  );
  if (GS.SHMODE) return true;
  if ((tl && !d.down) || d.kind === 'bus' || d.kind === 'horse') figFlush(); // (what's drawn over it, after it)
  if (d.kind === 'horse') horseLamps(d);
  if (d.kind === 'tender') {
    figFlush();
    tenderGlow(d.x, d.y);
  }
  if (tl && !d.down) {
    const st = tlightState(d);
    if (st >= 0) {
      const col = st === 2 ? [0.3, 2.6, 0.8] : st === 1 ? [2.8, 2.0, 0.3] : [2.8, 0.35, 0.25];
      quad(
        R.pixel,
        d.x + Math.cos(d.a) * 46,
        d.y + 3.4 - (54.5 + (st === 2 ? -6 : st === 1 ? 0 : 6)) * TILT,
        0,
        0.75,
        0.5,
        0,
        0,
        0,
        1,
        col[0],
        col[1],
        col[2],
        1
      );
    }
  } // the lit lamp, over its dark lens: red on top, amber, green at the bottom
  if (d.kind === 'bus' && !d.smashed) {
    const y = d.y + 12 - 16 * TILT;
    quad(R.pixel, d.x - 6, y, 0, 16.5, 28 * TILT * 0.25, 0.55, 0.66, 0.72, 0.2, 0.04, 0.05, 0.06, 0); // the back wall's glass
    quad(R.pixel, d.x + 33, y + 0.2, 0, 2.5, 26 * TILT * 0.25, 1, 0.97, 0.9, 0.1, 0.55, 0.52, 0.45, 0); // and the advert, lit from inside
  }
  return true;
}
// each at its size in life (scale.js)
export function drawDecor(d) {
  return scaled(d.x, d.y, PROP_K[d.kind] || 1, drawDecor0, d);
}
function drawDecor0(d) {
  const k = d.kind;
  if (d.gone || (d.tile !== undefined && !grid[d.tile])) return; // (a barricade the truck went through: world/edge.js)
  if ((k === 'bags' || k === 'wlamp') && GS.SHMODE === 2) return; // (sandbags are waist high: a torch looks over them)
  if (street3D(d) || d.fixed) return;
  if (k === 'jersey' || k === 'horse') {
    // (without the models: a plain block of it)
    setH(GS.SHMODE ? 16 : 0);
    const c = GS.SHMODE ? [1, 1, 1] : k === 'jersey' ? [0.5, 0.49, 0.46] : [0.8, 0.42, 0.16];
    quad(
      R.pixel,
      d.x,
      d.y - (GS.SHMODE ? 0 : 6),
      d.a,
      k === 'jersey' ? 13 : 10.5,
      k === 'jersey' ? 2 : 0.8,
      ...c,
      1,
      0,
      0,
      0,
      0
    );
    return;
  }
  if (d.taken) return; // (a stop sign Roadkill tore off the verge, post and all: in its fists now)
  if (d.down && (k === 'tlight' || k === 'stop')) {
    if (GS.SHMODE) return;
    const h = k === 'tlight' ? 64 : 40,
      ex = d.x + Math.cos(d.fa) * h,
      ey = d.y + Math.sin(d.fa) * h;
    setH(1);
    lineQ(d.x + 2, d.y + 4, ex + 2, ey + 4, 7, 0, 0, 0, 0.45, 0, 0, 0, 0, R.pixel);
    lineQ(d.x, d.y, ex, ey, 4.5, 0.34, 0.34, 0.37, 1, 0, 0, 0, 0, R.pixel);
    quad(k === 'tlight' ? R.p_tl : R.p_stop, ex, ey, d.fa + Math.PI / 2, 1, 1, 0.85, 0.85, 0.85, 1, 0, 0, 0, 0);
    return;
  }
  if (k === 'tlight') {
    const h = 64,
      ax = d.x + Math.cos(d.a) * 46;
    if (GS.SHMODE) {
      drawPole(d.x, d.y, h, 4);
      setH(h);
      lineQ(d.x, d.y, ax, d.y, 3, 1, 1, 1, 1, 0, 0, 0, 0, R.pixel);
      quad(R.p_tl, ax, d.y, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0);
      return;
    }
    const s = tlightState(d);
    if (drawProp('o_tl', d.x, d.y, d.a)) {
      if (s >= 0) {
        const col = s === 2 ? [0.3, 2.6, 0.8] : s === 1 ? [2.8, 2.0, 0.3] : [2.8, 0.35, 0.25];
        quad(
          R.pixel,
          ax,
          d.y - 51.6 + (s === 2 ? 6 : s === 1 ? 0 : -6),
          0,
          0.9,
          0.9,
          0,
          0,
          0,
          1,
          col[0],
          col[1],
          col[2],
          1
        );
      }
      return;
    } // the lit lamp, over the dark lens in the 3D head: red on top, amber, green at the bottom
    drawPole(d.x, d.y, h, 4);
    lineQ(d.x, d.y - h, ax, d.y - h, 3, 0.16, 0.16, 0.18, 1, 0, 0, 0, 0, R.pixel);
    quad(R.p_tl, ax, d.y - h + 6, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0);
    if (s >= 0) {
      const col = s === 2 ? [0.3, 2.6, 0.8] : s === 1 ? [2.8, 2.0, 0.3] : [2.8, 0.35, 0.25],
        oy = s === 2 ? 6 : s === 1 ? 0 : -6;
      quad(R.pixel, ax, d.y - h + 6 + oy, 0, 1.1, 1.1, 0, 0, 0, 1, col[0], col[1], col[2], 1);
    }
    return;
  }
  if (k === 'stop') {
    drawPole(d.x, d.y, 40, 3);
    if (GS.SHMODE) {
      setH(40);
      quad(R.p_stop, d.x, d.y, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0);
      return;
    }
    quad(R.p_stop, d.x, d.y - 46, 0, 1, 1, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0);
    return;
  }
  if (k === 'bus') {
    if (!GS.SHMODE && drawProp('o_shelter', d.x, d.y)) {
      quad(R.pixel, d.x - 6, d.y - 4, 0, 16.5, 7, 0.55, 0.66, 0.72, 0.2, 0.04, 0.05, 0.06, 0);
      quad(R.pixel, d.x - 20, d.y - 10, -0.5, 1.2, 5.5, 1, 1, 1, 0.08, 0.05, 0.05, 0.05, 0); // a reflection across the glass
      quad(R.pixel, d.x + 33, d.y - 4.2, 0, 2.5, 6.5, 1, 0.97, 0.9, 0.1, 0.55, 0.52, 0.45, 0);
      return;
    } // the back wall's glass, and the advert lit from inside
    for (const ox of [-34, 34]) drawPole(d.x + ox, d.y + 10, 34, 3);
    if (GS.SHMODE) {
      setH(36);
      quad(R.p_busroof, d.x, d.y, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0);
      return;
    }
    quad(R.p_busglass, d.x, d.y - 4, 0, 1, 1, 1, 1, 1, 0.55, 0.15, 0.2, 0.25, 0);
    quad(R.p_busroof, d.x, d.y - 34, 0, 1, 1, 1, 1, 1, 1, 0.4, 0.4, 0.4, 0);
    return;
  }
  const D = DECOR[k];
  if (!D) return;
  const reg = R[D.reg];
  const K = D.sc || 1;
  if (d.down) {
    if (!GS.SHMODE) quad(reg, d.x, d.y, d.a, K, 0.8 * K, 0.7, 0.7, 0.7, 1, 0, 0, 0, 0);
    return;
  }
  if (GS.SHMODE) {
    if (D.o && propShadow(D.o, d.x, d.y, d.a)) return;
    setH(D.n * D.step);
    quad(reg, d.x, d.y, d.a, K, K, 1, 1, 1, 1, 0, 0, 0, 0);
    return;
  }
  if (D.o && drawProp(D.o, d.x, d.y, d.a)) return;
  for (let j = 0; j <= D.n; j++) {
    const sh = 0.45 + (0.55 * j) / D.n,
      s = (D.taper ? 1 - (j / D.n) * 0.7 : 1) * K;
    quad(reg, d.x, d.y - j * D.step, d.a, s, s, sh, sh, sh, 1, 0, 0, 0, 0);
  }
}
// draws a street prop from its 3D picture, if it has one: the one for the nearest heading, its foot on the spot
// (a picture's centre sits half the object's height up). False when there is no picture, to draw the slices instead
export function drawProp(name, x, y, a = 0, k = 1) {
  if (k === 1 && drawStreet3D(name.slice(2), x, y, a, scaleNow())) return true;
  const t = O_TURNS[name],
    r = R[t ? name + (((Math.round((a / TAU) * t) % t) + t) % t) : name];
  if (!r || !r.bk) return false;
  const [, , z, ox = 0] = O_SIZES[t ? name + 0 : name];
  setH(z);
  quad(r, x + ox * Math.cos(a), y - z / 2, 0, 1, 1, k, k, k, 1, 0, 0, 0, 0);
  return true;
}
// a prop's shadow, from its outline seen straight down (turned to its heading), cast from its full height
export function propShadow(name, x, y, a = 0) {
  if (drawStreet3D(name.slice(2), x, y, a, scaleNow())) return true;
  const r = R[name + '_t'];
  if (!r || !r.bk) return false;
  setH(O_SIZES[name + '_t'][2]);
  quad(r, x, y, a, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0);
  return true;
}
// a hydrant or a bin is below the line a round flies along (chest high, at one of them or at the street beyond): it
// takes the round only when it was what you aimed at
export const aimedLow = (b, d) => b.ax !== undefined && d2(b.ax, b.ay, d.x, d.y - 8) < 24 * 24;
export function burstHydrant(d) {
  if (d.jet > 0) return;
  d.jet = 8; // (spent, hit again: it bursts again)
  if (!GS.jets.includes(d)) GS.jets.push(d);
  playS('dry', 0.2, 0.6, 0, 0);
  noise(0.6, 0.12, 2400, 1200, 'bandpass');
}
export function decorShot(b) {
  if (propShot(b)) return true;
  for (const d of GS.decor) {
    const D = DECOR[d.kind];
    if (!D || !D.shoot || d.down) continue;
    if (d2(b.x, b.y, d.x, d.y - 6) > 13 * 13 || !aimedLow(b, d)) continue;
    if (d.kind === 'hydrant') {
      burstHydrant(d);
      sparks(b.x, b.y, [1, 0.9, 0.7], 3, 200);
    } else if (d.kind === 'trash') {
      d.down = true;
      d.a = Math.atan2(b.vy, b.vx);
      d.x += Math.cos(d.a) * 8;
      d.y += Math.sin(d.a) * 8;
      chips(d.x, d.y, 6, [0.8, 0.78, 0.7], 3, 200);
      sfx.crunch(d.x, d.y);
    }
    return true;
  }
  return false;
}
// a hydrant's height (its model, at its street size: core/scale.js), the top of its bonnet: where the water comes out
const HYD_TOP = 15;
export function updateJets(dt) {
  for (const d of GS.jets) {
    d.jet -= dt;
    if (d.jet <= 0) continue;
    const vis = Math.abs(d.x - cam.x - viewW / 2) < viewW && Math.abs(d.y - cam.y - viewH / 2) < viewH;
    if (!vis) continue;
    for (let n = 0; n < 3; n++) {
      const a = -Math.PI / 2 + rand(-0.25, 0.25),
        s = rand(40, 120);
      part({
        k: 11,
        x: d.x + rand(-2, 2),
        y: d.y,
        z: HYD_TOP * TILT + 0.5, // out of the top of the bonnet, where the nut's been sheared off

        vz: rand(280, 380) * Math.min(1, d.jet / 2),
        vx: Math.cos(a) * s * 0.4 + rand(-30, 30),
        vy: rand(-30, 30),
        life: 1.4,
        max: 1.4,
        size: rand(0.12, 0.2),
        drag: 0.6,
      });
    }
    if (Math.random() < dt * 3)
      decal(
        R['splat' + randi(0, 3)],
        d.x + rand(-30, 30),
        d.y + rand(-30, 30),
        rand(0.3, 0.6),
        [0.22, 0.24, 0.28, 0.6],
        [0, 0, 0],
        20
      );
    query(d.x, d.y, 60, e => {
      if (!e.dead && d2(e.x, e.y, d.x, d.y) < 50 * 50) {
        const a = Math.atan2(e.y - d.y, e.x - d.x);
        e.kx += Math.cos(a) * 200 * dt;
        e.ky += Math.sin(a) * 200 * dt;
        if (e.burn > 0) e.burn = 0;
      }
    });
  }
  GS.jets = GS.jets.filter(d => d.jet > 0);
}
export function decorLights() {
  if (GS.ev !== 'blackout')
    for (const w of windows)
      if (!w.broke)
        addLight(w.x, w.y, w.cool ? 170 : 140, w.cool ? 0.45 : 0.62, w.cool ? 0.6 : 0.42, w.cool ? 0.55 : 0.2);
  for (const c of cars) {
    if (c.dead || c.burnt) continue;
    if (c.alarm > 0) {
      const on = (c.alarm * 2.2) % 1 < 0.5;
      if (on) {
        for (const sd of [1, -1])
          addLight(c.x + Math.cos(c.a) * 36 * sd, c.y + Math.sin(c.a) * 36 * sd, 170, 1.1, 0.62, 0.12);
        headBeams(c, 0.8, 0.78, 0.66, 1);
      }
    }
    if (c.police) {
      const on = Math.sin(GS.time * 14) > 0;
      addLight(c.x, c.y, 300, on ? 0.12 : 0.75, 0.08, on ? 0.85 : 0.12);
    }
    if (c.lights) headBeams(c, 1.0, 0.95, 0.8, 0);
  }
  for (let i = 0; i < GS.grassFire.length; i += 5) {
    const g = GS.grassFire[i],
      fk = 0.75 + Math.sin(GS.time * 11 + g.ph) * 0.25;
    addLight(g.x, g.y, 150, 0.9 * fk, 0.42 * fk, 0.1 * fk);
  }
  edgeLights();
  for (const d of GS.decor)
    if (d.kind === 'tlight' && !d.down) {
      const s = tlightState(d);
      if (s < 0) continue;
      const ax = d.x + Math.cos(d.a) * 46,
        col = s === 2 ? [0.1, 0.6, 0.25] : s === 1 ? [0.7, 0.5, 0.08] : [0.75, 0.1, 0.08];
      // (a signal lamp washes the road under it, it doesn't flood the junction: the green pools read louder than you)
      addLight(ax, d.y, 80, col[0] * 0.65, col[1] * 0.65, col[2] * 0.65);
    }
}
// a car's headlamps: a beam from each lamp, splayed a touch apart. Shot up, one of them flickers on a bad
// connection, and past a quarter of its strength it's gone (alarm: both flash, whatever the damage)
function headBeams(c, r, g, b, alarm) {
  const L = c.truck ? 60 : c.tanker ? 40 : 37, // the nose (fig3d's models: a truck's cab, the fuel van's, a car's)
    Wl = c.truck ? 14.5 : 13.5,
    ca = Math.cos(c.a),
    sa = Math.sin(c.a),
    bad = alarm ? 0 : c.hp < c.max * 0.25 ? 2 : c.hp < c.max * 0.5 ? 1 : 0,
    weak = (c.x * 7.3 + c.y) % 2 < 1 ? 1 : -1; // which lamp took the hit
  for (const sd of [1, -1]) {
    const k = sd !== weak || !bad ? 1 : bad === 2 ? 0 : Math.sin(GS.time * 23 + c.x) > 0.3 ? 0.12 : 1;
    if (!k) continue;
    addLight(
      c.x + ca * L - sa * Wl * sd,
      c.y + sa * L + ca * Wl * sd,
      340,
      0.72 * r * k,
      0.72 * g * k,
      0.72 * b * k,
      c.a + sd * 0.07,
      0.93
    );
  }
}
// a roof that's built (houses.js): lifted off when you're under it, or right behind the house, or out in front of the
// garage with its door up
function builtRoof(o) {
  const r = MAS.roof.get(o);
  if (!r) return false;
  if (
    r.cx + r.w / 2 < GS.camX - 40 ||
    r.cx - r.w / 2 > GS.camX + viewW + 40 ||
    r.cy + r.h / 2 < GS.camY - 40 ||
    r.cy - r.h / 2 > GS.camY + viewH + 40
  )
    return true;
  const x0 = o.x * TILE,
    y0 = o.y * TILE,
    P = GS.P,
    inside =
      P &&
      P.x > x0 - 6 &&
      P.x < x0 + o.w * TILE + 6 &&
      P.y > y0 - 38 - r.rise &&
      P.y < y0 + o.h * TILE + (o.garage && GARAGE && GARAGE.open ? 190 : 4);
  o.fade += ((inside ? 0.12 : 1) - o.fade) * 0.15;
  GS.gA = o.fade;
  drawRoof(o, 1.3);
  GS.gA = 1;
  return true;
}
export function drawHouseRoofs() {
  for (const o of houses) {
    if (!o.roof) continue;
    if (builtRoof(o)) continue;
    const RH = (WSTN[WST[o.y * MW + o.x]] === 'conc' ? 30 : WSTN[WST[o.y * MW + o.x]] === 'stone' ? 30 : 28) + 2;
    const x0 = o.x * TILE,
      y0 = o.y * TILE,
      x1 = (o.x + o.w) * TILE,
      y1 = (o.y + o.h) * TILE;
    if (x1 < GS.camX - 40 || x0 > GS.camX + viewW + 40 || y1 < GS.camY - 40 || y0 - RH > GS.camY + viewH + 40) continue;
    const flat = o.style === 'crypt' || o.style === 'store',
      rx = o.w >= o.h,
      pk = !flat && rx ? 'rf_f' + o.h : !flat ? 'rf_s' + o.w : '',
      p3 = pk && R[pk + '_0'] && R[pk + '_0'].bk && (rx ? o.h <= 6 : o.w <= 5), // a 3D pitched roof, when the pictures are in
      D = rx ? o.h * TILE + 16 : o.w * TILE + 12,
      rise = p3 ? D * 0.12 : 0,
      inside =
        GS.P &&
        GS.P.x > x0 - 6 &&
        GS.P.x < x1 + 6 &&
        GS.P.y > y0 - RH - rise - 10 &&
        GS.P.y < y1 + (o.garage && GARAGE && GARAGE.open ? 190 : 4); // the garage with its door up: you see in from the apron
    o.fade += ((inside ? 0.12 : 1) - o.fade) * 0.15;
    GS.gA = o.fade;
    const tint = [
      [0.95, 0.9, 0.86],
      [0.82, 0.62, 0.52],
      [0.7, 0.74, 0.8],
      [0.86, 0.82, 0.72],
      [0.62, 0.6, 0.58],
    ][Math.floor(hsh(o.x * 3 + 1, o.y * 5 + 2) * 5)]; // weathered shingles: brown, rust red, slate, sand, charcoal
    if (p3) {
      const piece = (nm, ax, ay) => {
        const r = R[nm],
          z = RF_SIZES[nm][2];
        setH(RH + z * 0.5);
        quad(r, ax, ay - z / 2, 0, 1, 1, tint[0] * 1.55, tint[1] * 1.55, tint[2] * 1.55, 1, 0, 0, 0, 0); // a roof catches the open sky: lit like the old flat roof tiles were
      };
      const xc = (x0 + x1) / 2,
        yc = (y0 + y1) / 2;
      if (rx) {
        for (const side of ['b', 'f'])
          for (let k = 0; k < o.w; k++) {
            const i = k === 0 ? 1 : k === o.w - 1 ? 2 : 0;
            piece(
              `rf_${side}${o.h}_${i}`,
              x0 + k * TILE + 20 + (i === 1 ? -2 : i === 2 ? 2 : 0),
              yc - RH + (side === 'f' ? D / 4 : -D / 4)
            );
          } // the far slope, then the near one over it at the ridge
      } else
        for (let k = 0; k < o.h; k++) {
          const i = k === 0 ? 2 : k === o.h - 1 ? 1 : 0;
          piece(`rf_s${o.w}_${i}`, xc, y0 + k * TILE + 20 - RH + (i === 1 ? 3 : i === 2 ? -3 : 0));
        } // row by row toward you, the gable end last
      const zr = (x, y) => rise * Math.max(0, 1 - Math.abs(rx ? y - yc : x - xc) / (D / 2)),
        h = hsh(o.x * 5 + 2, o.y * 7 + 1),
        sp = (fx, fy) => {
          const x = x0 + fx * (x1 - x0),
            y = y0 + fy * (y1 - y0);
          return [x, y - RH - zr(x, y)];
        }; // what sticks out of the roof sits on the slope
      if (o.style !== 'chapel') {
        const [cx, cy] = rx ? sp(0.25 + h * 0.5, 0.36) : sp(0.36, 0.25 + h * 0.5);
        drawProp('o_chim', cx, cy + 2, 0, 1.2);
      }
      for (let i = 0; i < 2; i++) {
        const a = hsh(o.x + i * 17, o.y * 3 + i);
        if (a < 0.6) {
          const [vx, vy] = sp(0.15 + a * 1.1, rx ? 0.7 : 0.3 + a * 0.5);
          drawProp('o_vent', vx, vy + 1, 0, 1.25);
        }
      }
      if (h > 0.68) {
        const [dx, dy] = sp(0.8, rx ? 0.62 : 0.28);
        drawProp('o_dish', dx, dy + 2, h * 6, 1.2);
      }
      GS.gA = 1;
      continue;
    }
    const tc = o.style === 'crypt' ? [0.8, 1, 1] : o.style === 'store' ? [1, 1.1, 1] : [1, 1, 1]; // houses get a pitched roof: a ridge along the long side, the slope facing the light paler than the one turned away
    for (let ty = o.y; ty < o.y + o.h; ty++)
      for (let tx = o.x; tx < o.x + o.w; tx++) {
        const sm = (fx, fy) => (hsh(fx, fy) + hsh(fx + 1, fy) + hsh(fx, fy + 1) + hsh(fx + 1, fy + 1)) * 0.25,
          n = sm(tx >> 1, ty >> 1) * 0.6 + hsh(tx * 7 + 1, ty * 11 + 3) * 0.4,
          m = sm((tx + 3) >> 1, (ty + 5) >> 1),
          u = rx ? (ty - o.y + 0.5) / o.h : (tx - o.x + 0.5) / o.w,
          lit = u < 0.5;
        let k = flat ? 1.35 : lit ? 1.7 - (0.5 - u) * 0.2 : 1.12 - (u - 0.5) * 0.12;
        k *= 0.95 + 0.08 * n; // weathering that drifts across the roof in patches, not tile by tile
        const mo = clamp((0.36 - m) * 4, 0, 1) * 0.12,
          t = [1 - mo * 1.2, 1, 1 - mo * 1.6]; // moss creeping in where the roof stays damp, fading in and out
        const rot = flat ? 0 : rx ? (lit ? Math.PI : 0) : lit ? Math.PI / 2 : -Math.PI / 2;
        const fm =
            (ty === o.y ? 1 : 0) |
            (ty === o.y + o.h - 1 ? 2 : 0) |
            (tx === o.x ? 4 : 0) |
            (tx === o.x + o.w - 1 ? 8 : 0),
          fp = flat && R[(o.style === 'crypt' ? 'rf_c' : 'rf_t') + fm];
        if (fp && fp.bk) {
          setH(RH + 2);
          quad(
            fp,
            (tx + 0.5) * TILE,
            (ty + 0.5) * TILE - RH - 2.5,
            0, // (never turned: the tile is a lit 3D slab seen from the south, and turned its dark front edge lies across the roof)
            fm || hsh(tx * 13 + 7, ty * 17 + 3) < 0.5 ? 1 : -1, // inner tiles mirrored at random, so the gravel doesn't repeat
            1,
            1.35 * t[0],
            1.35 * t[1],
            1.35 * t[2],
            1,
            0,
            0,
            0,
            0
          );
          continue;
        } // a flat roof from 3D tiles: gravelled tar or stone slabs, a parapet round the edge
        quad(
          R.roof_t,
          (tx + 0.5) * TILE,
          (ty + 0.5) * TILE - RH,
          rot,
          1.02,
          1.02,
          tc[0] * t[0] * k,
          tc[1] * t[1] * k,
          tc[2] * t[2] * k,
          1,
          0,
          0,
          0,
          0
        );
      }
    if (!flat) {
      // the ridge cap and its highlight
      if (rx) {
        const ry = (y0 + y1) / 2 - RH;
        lineQ(x0 + 4, ry, x1 - 4, ry, 7, 0.22, 0.2, 0.19, 1, 0, 0, 0, 0, R.pixel);
        lineQ(x0 + 4, ry - 2, x1 - 4, ry - 2, 2, 0.7, 0.66, 0.6, 1, 0, 0, 0, 0, R.pixel);
      } else {
        const rxx = (x0 + x1) / 2;
        lineQ(rxx, y0 - RH + 4, rxx, y1 - RH - 4, 7, 0.22, 0.2, 0.19, 1, 0, 0, 0, 0, R.pixel);
        lineQ(rxx - 2, y0 - RH + 4, rxx - 2, y1 - RH - 4, 2, 0.7, 0.66, 0.6, 1, 0, 0, 0, 0, R.pixel);
      }
    }
    if (!(flat && R.rf_t0 && R.rf_t0.bk)) {
      lineQ(x0 + 2, y0 - RH + 1.5, x1 - 2, y0 - RH + 1.5, 2.2, 0.32, 0.32, 0.3, 1, 0, 0, 0, 0, R.pixel); // the far gutter
      for (let tx = o.x; tx < o.x + o.w; tx++)
        quad(R.roof_edge, (tx + 0.5) * TILE, y1 - RH + 4, 0, 1.02, 1, 1, 1, 1, 1, 0, 0, 0, 0);
    } // (the 3D flat roofs have their own parapet)
    const h = hsh(o.x * 5 + 2, o.y * 7 + 1),
      sp = (fx, fy) => [x0 + fx * (x1 - x0), y0 + fy * (y1 - y0) - RH]; // the things that stick out of a roof, placed the same way every night
    if (!flat && o.style !== 'chapel') {
      const [cx, cy] = rx ? sp(0.25 + h * 0.5, 0.36) : sp(0.36, 0.25 + h * 0.5);
      if (!drawProp('o_chim', cx, cy + 2, 0, 1.3)) {
        setH(14);
        quad(R.r_chim, cx, cy - 6, 0, 1.2, 1.2, 1.35, 1.3, 1.25, 1, 0, 0, 0, 0);
      }
    }
    for (let i = 0; i < 2; i++) {
      const a = hsh(o.x + i * 17, o.y * 3 + i);
      if (a < 0.6) {
        const [vx, vy] = sp(0.15 + a * 1.1, rx ? 0.7 : 0.3 + a * 0.5);
        if (!drawProp('o_vent', vx, vy + 1, 0, 1.35)) {
          setH(3);
          quad(R.r_vent, vx, vy, 0, 1.15, 1.15, 1.4, 1.4, 1.4, 1, 0, 0, 0, 0);
        }
      }
    }
    if (!flat && h > 0.68) {
      const [dx, dy] = sp(0.8, 0.28);
      if (!drawProp('o_dish', dx, dy + 2, h * 6, 1.3)) {
        setH(6);
        quad(R.r_dish, dx, dy, h * 6, 1.1, 1.1, 1.3, 1.3, 1.3, 1, 0, 0, 0, 0);
      }
    }
    if (o.style === 'store')
      for (const [fx, fy] of [
        [0.3, 0.3],
        [0.62, 0.36],
      ]) {
        const [ax, ay] = sp(fx, fy);
        drawProp('o_ac', ax, ay - 1, 0, 1.25);
      } // the shop's air conditioning, on the flat roof
    if (h < 0.22 || o.style === 'store') {
      const [kx, ky] = sp(0.55, rx ? 0.68 : 0.5);
      setH(1);
      quad(R.r_sky, kx, ky, rx ? 0 : Math.PI / 2, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0);
    }
    GS.gA = 1;
  }
}
export function roofShadows() {
  for (const o of houses)
    if (o.roof) {
      setH(0);
      quad(R.pixel, (o.x + o.w / 2) * TILE, (o.y + o.h / 2) * TILE, 0, o.w * 10, o.h * 10, 1, 1, 1, 1, 0, 0, 0, 0);
    }
}

/* ---------- Fire: flames, smoke, burning, fire pools, cars, molotovs ---------- */
