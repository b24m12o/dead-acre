/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The buildings that still have their roofs, built the way the ruins are (masonry.js: boxes, set out once, drawn once
// into a sheet). What each one is decides how it looks: brick and clapboard houses under shingles, the clinic and the
// hospital rendered and flat-roofed, with their strips of windows, the school brick, the Starlite one long roof over its
// rooms, the quarry's sheds in rusted sheet. Walls between two rooms are one wall, down the middle of their tile; an
// outside wall stands on its tile's outer side. A roof is a picture of its own for each room or house under it, so it
// still lifts off the one you walk into and not off the next.
import { GS } from '../core/gs.js';
import { GARAGE, LAYOUT, MW, TILE, houses, roofs as canopies } from '../world/map.js';
import { BELL_AT } from '../world/layouts.js';
import { WINAT } from './blocks.js';
import { M, MAS, T, TOP, box, drum, face, hash, reseed, rnd, wall } from './masonry.js';

const TH = 15, // a wall's thickness
  Q = 20, // (half a tile) roofs are shared out by the quarter tile
  rgb = c => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, 0],
  mixr = (a, b) => a + (b - a) * rnd();

// ---- what each is ----
// skin: its outside; col: the paint on it; inner: the paint indoors; win: its windows; roof: flat, or a pitch (along: which way
// its ridge runs); sign: the words on it
const HOUSE = [
    { skin: 'ext', look: 0.2, trim: 0xb4ab98 },
    { skin: 'board', col: 0xa9a797, trim: 0xc4bfae },
    { skin: 'ext', look: 0.5, trim: 0x8f8875 },
    { skin: 'board', col: 0x7f8f92, trim: 0xb9b5a6 },
    { skin: 'board', col: 0x9c8a63, trim: 0xb7ad93 },
    { skin: 'ext', look: 0.8, trim: 0x6f6a5c },
    { skin: 'board', col: 0x7c4a3c, trim: 0xb5ab98 },
  ],
  SHINGLE = [0x6e665c, 0x6d4a3c, 0x565e68, 0x776c58, 0x4c4a48, 0x50584c],
  FLAT = { roof: 'flat', trim: 0x6f7270 };
const KINDS = {
  clinic: { ...FLAT, skin: 'stucco', col: 0x8f8c7f, inner: 0x7d9184, win: 'ribbon', band: 0x3f6b5c },
  hospital: { ...FLAT, skin: 'stucco', col: 0x858681, inner: 0x7c8d92, win: 'ribbon', band: 0x5a6a74 },
  school: { ...FLAT, skin: 'ext', look: 0.1, inner: 0x958a66, win: 'ribbon', trim: 0x8d8874 },
  gym: { skin: 'ext', look: 0.1, inner: 0x8e8878, win: 'high', trim: 0x8d8874, roof: 'tin', col2: 0x74807c, rise: 34 },
  gas: { ...FLAT, skin: 'stucco', col: 0x8f8b81, inner: 0x8f8c7c, win: 'shop', band: 0x9c3527, trim: 0x868a88 },
  room: {
    skin: 'stucco',
    col: 0x64807d,
    inner: 0x857b68,
    win: 'room',
    trim: 0xa8705e,
    roof: 'pitch',
    along: 'x',
    rise: 26,
  },
  office: { ...FLAT, skin: 'stucco', col: 0x64807d, inner: 0x857b68, win: 'shop', band: 0xa04a5e, trim: 0x8a8d8c },
  bait: { skin: 'board', col: 0x5e7060, inner: 0x8f8a74, win: 'shop', trim: 0xb2aa94, roof: 'pitch', along: 'y' },
  quarry: { skin: 'board', col: 0x8b8470, inner: 0x8b8872, win: 'sash', trim: 0x6c6a60, roof: 'tin', col2: 0x7d8382 },
  shed: { skin: 'sheet', col: 0x76827e, inner: 0x76827e, win: 'high', trim: 0x55605e, roof: 'tin', col2: 0x808683 },
  // Main Street's shops
  diner: { ...FLAT, skin: 'stucco', col: 0xa39c8c, inner: 0x9a6a58, win: 'shop', band: 0x9c3527, trim: 0x8f9392 },
  pharmacy: { ...FLAT, skin: 'stucco', col: 0x87918a, inner: 0x8f9a90, win: 'shop', band: 0x2f6b55 },
  hardware: { ...FLAT, skin: 'ext', look: 0.35, inner: 0x857b62, win: 'shop', band: 0x3c5b46, trim: 0x8d8874 },
  barber: { ...FLAT, skin: 'ext', look: 0.7, inner: 0x8c8a80, win: 'shop', band: 0x4d6284, trim: 0x7f7a6c },
  bank: { ...FLAT, skin: 'ashlar', inner: 0x86806c, win: 'ribbon', trim: 0x8a877c },
  laundry: { ...FLAT, skin: 'stucco', col: 0x8a97a0, inner: 0x93a0a4, win: 'shop', band: 0x46708a },
  garage: { ...FLAT, skin: 'stucco', col: 0x7f7c73, inner: 0x73726a, win: 'none', trim: 0x6a6d6c },
  crypt: { ...FLAT, skin: 'ashlar', inner: 0x77756c, win: 'none', roof: 'slab' },
};
const SIGNS = {
  clinic: ["ST. MARY'S CLINIC", '#e8e6da', '#23564a', 116],
  hospital: ['COUNTY HOSPITAL', '#e9e9e4', '#3c5468', 118],
  emergency: ['EMERGENCY', '#9d2a22', '#f1ece0', 74],
  school: ['DEAD ACRE SCHOOL', '#463a2e', '#d8cda8', 110],
  gas: ['ROUTE 9  FOOD MART', '#a5372a', '#f0ead8', 118],
  motel: ['STARLITE MOTEL', '#20303a', '#f2a9bf', 126],
  bait: ['BAIT & TACKLE', '#e0d8bc', '#2f5245', 86],
  quarry: ['SITE OFFICE', '#d8c25a', '#26241e', 66],
  diner: ["MAE'S DINER", '#8e2a26', '#f3e6c4', 104],
  pharmacy: ['PHARMACY', '#e4e6de', '#2a6b52', 78],
  hardware: ['ACRE HARDWARE', '#2f4a3a', '#ecdfb8', 104],
  barber: ['BARBER', '#d9d6cc', '#8c2f2c', 60],
  bank: ['FARMERS BANK', '#33373b', '#d8c88e', 92],
  laundry: ['LAUNDROMAT', '#3f6c88', '#eef0ea', 92],
  garage: ['AUTO REPAIR', '#d9d3c0', '#8c3327', 78],
  fuel: ['ROUTE 9 GAS', '#a5372a', '#f0ead8', 112],
  help: ['HELP', null, '#e6e2d4', 0],
  sos: ['SOS', null, '#e6e2d4', 0],
};
export const place = () => LAYOUT || { highway: 'gas', cemetery: 'hill' }[GS.RUN && GS.RUN.district] || 'main';
// the name of the kind of building this is
export function kindOf(o) {
  if (o.garage) return 'garage';
  if (o.style === 'crypt') return 'crypt';
  if (o.shop) return o.shop;
  const id = place();
  if (id === 'motel' && !o.style && o.y === 9 && o.w === 5 && o.h === 6) return 'room';
  if (o.style !== 'store') return 'house';
  if (id === 'clinic') return o.y < 30 ? 'clinic' : o.w > 9 ? 'gym' : 'school';
  if (id === 'motel') return 'office';
  if (id === 'quarry') return o.w > 9 ? 'shed' : 'quarry';
  return { hospital: 'hospital', bridge: 'bait' }[id] || 'gas';
}
const LOOK = new WeakMap();
function lookOf(o) {
  if (LOOK.has(o)) return LOOK.get(o);
  const name = kindOf(o),
    h = hash(o.x * 3.1 + 1, o.y * 5.3 + 2),
    k =
      name === 'house'
        ? {
            ...HOUSE[Math.floor(h * HOUSE.length)],
            inner: null,
            win: 'sash',
            roof: 'pitch',
            col2: SHINGLE[Math.floor(hash(o.x, o.y * 2 + 7) * SHINGLE.length)],
          }
        : { ...KINDS[name] };
  if (name === 'room') k.col2 = 0x6b5148;
  if (name === 'bait') k.col2 = 0x4f5a58;
  k.name = name;
  k.sd =
    k.skin === 'ext'
      ? [k.look, hash(o.x * 31 + o.y * 17, 2), hash(o.x * 31 + o.y * 17, 3), TOP]
      : rgb(k.col || 0x8a867a);
  k.mat = M[k.skin];
  k.in = k.inner ? [M.tiled, rgb(k.inner)] : [M.plaster, [0.2, hash(o.x + 3, o.y), hash(o.x, o.y + 5), 400]];
  LOOK.set(o, k);
  return k;
}

// ---- which rooms are one building: those that share a wall ----
let GRP = new Map();
export function groups() {
  GRP = new Map();
  const rs = houses.filter(o => o.roof);
  let n = 0;
  for (const o of rs) {
    if (GRP.has(o)) continue;
    const q = [o];
    GRP.set(o, ++n);
    while (q.length) {
      const a = q.pop();
      for (const b of rs)
        if (!GRP.has(b) && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) {
          GRP.set(b, n);
          q.push(b);
        }
    }
  }
  return rs;
}
const within = (o, x, y) => x >= o.x && y >= o.y && x < o.x + o.w && y < o.y + o.h;
export const roofedAt = (tx, ty) => houses.find(o => o.roof && within(o, tx, ty)) || null;
const inGroup = (g, x, y) => {
  for (const [o, k] of GRP) if (k === g && within(o, x, y)) return true;
  return false;
};

// ---- where the wall stands on its tile ----
// v: a wall running up the screen, from and to across the tile; h: one running across it; n, s, w, e: how far it goes.
// Null off the buildings
export function wallLine(tx, ty) {
  const own = houses.filter(o => o.roof && within(o, tx, ty));
  if (!own.length) return null;
  const g = GRP.get(own[0]),
    out = (x, y) => !inGroup(g, x, y),
    L = { own, g, n: false, s: false, w: false, e: false, outN: false, outS: false, outW: false, outE: false };
  let edge = false;
  for (const o of own) {
    const W = tx === o.x,
      E = tx === o.x + o.w - 1,
      N = ty === o.y,
      S = ty === o.y + o.h - 1;
    if (W || E) {
      edge = true;
      if (!N) L.n = true;
      if (!S) L.s = true;
    }
    if (N || S) {
      edge = true;
      if (!W) L.w = true;
      if (!E) L.e = true;
    }
  }
  if (!edge && !wall(tx, ty)) return null;
  // (a partition inside a room: on to whatever it meets)
  if (wall(tx, ty - 1) && (!edge || inner(tx, ty - 1))) L.n = true;
  if (wall(tx, ty + 1) && (!edge || inner(tx, ty + 1))) L.s = true;
  if (wall(tx - 1, ty) && (!edge || inner(tx - 1, ty))) L.w = true;
  if (wall(tx + 1, ty) && (!edge || inner(tx + 1, ty))) L.e = true;
  L.outW = out(tx - 1, ty);
  L.outE = out(tx + 1, ty);
  L.outN = out(tx, ty - 1);
  L.outS = out(tx, ty + 1);
  const mid = (TILE - TH) / 2;
  L.v = L.outW ? [0, TH] : L.outE ? [TILE - TH, TILE] : [mid, mid + TH];
  L.h = L.outN ? [0, TH] : L.outS ? [TILE - TH, TILE] : [mid, mid + TH];
  return L;
}
const inner = (x, y) =>
  houses.some(o => o.roof && within(o, x, y)) &&
  !houses.some(
    o => o.roof && within(o, x, y) && (x === o.x || y === o.y || x === o.x + o.w - 1 || y === o.y + o.h - 1)
  );

// ---- the walls ----
const WIN = { sash: [11, 29, 21, 46], ribbon: [2.5, 37.5, 23, 48], shop: [2.5, 37.5, 9, 51], high: [6, 34, 38, 52] };
function windowOf(L, i, k) {
  const tx = i % MW,
    ty = (i / MW) | 0,
    S = L.outS && L.w && L.e,
    N = L.outN && L.w && L.e;
  if ((!S && !N) || L.n || L.s) return null;
  if (BELL_AT.on && tx === BELL_AT.tile[0] && ty === BELL_AT.tile[1]) return null; // (the school's bell hangs there)
  if (GARAGE && GARAGE.door.includes(i)) return null;
  const lit = S && WINAT.has(i);
  let t = k.win,
    r = hash(tx * 7 + 3, ty * 5 + 1);
  if (t === 'none') return lit ? 'sash' : null;
  if (t === 'room') return S ? (lit || (tx - L.own[0].x) % 4 === 3 ? 'sash' : null) : r < 0.3 ? 'sash' : null;
  if (t === 'shop' && N) t = 'high';
  if (t === 'ribbon' || t === 'shop') return t;
  return lit || r < (t === 'high' ? 0.5 : S ? 0.75 : 0.4) ? t : null;
}
// can a lit window go here (blocks.js prepBlocks, which chooses them first)
export function canLight(tx, ty) {
  const L = wallLine(tx, ty);
  if (!L || !L.outS || !L.w || !L.e || L.n || !wall(tx, ty)) return false;
  if (BELL_AT.on && tx === BELL_AT.tile[0] && ty === BELL_AT.tile[1]) return false;
  const k = lookOf(L.own[0]);
  return k.win === 'room' ? (tx - L.own[0].x) % 4 === 3 : k.win !== 'none' && k.win !== 'high';
}
function wallTile(tx, ty, P) {
  const L = wallLine(tx, ty);
  if (!L) return null;
  const i = ty * MW + tx,
    x0 = tx * TILE,
    y0 = ty * TILE,
    o = L.own[0],
    k = lookOf(o),
    solid = wall(tx, ty) && !(GARAGE && GARAGE.door.includes(i)),
    trim = { sd: rgb(k.trim || 0x8a867a) },
    z0 = solid ? 0 : 56;
  reseed(i * 7919 + 13);
  // a length of wall: two skins, each what its own side is
  const run = (across, lo, hi, [a, b], outA, outB, za, zb) => {
    if (hi - lo < 0.05 || zb - za < 0.3) return;
    const cut = a + (b - a) * (outA ? 0.42 : outB ? 0.58 : 0.5),
      put = (c0, c1, isOut) => {
        const [m, sd] = isOut ? [k.mat, k.sd] : k.in,
          om = { sd, run: across ? 0 : 1, s: 3 };
        if (across)
          box(
            P,
            x0 + (lo + hi) / 2,
            y0 + (c0 + c1) / 2,
            (za + zb) / 2,
            (hi - lo) / 2,
            (c1 - c0) / 2,
            (zb - za) / 2,
            m,
            om
          );
        else
          box(
            P,
            x0 + (c0 + c1) / 2,
            y0 + (lo + hi) / 2,
            (za + zb) / 2,
            (c1 - c0) / 2,
            (hi - lo) / 2,
            (zb - za) / 2,
            m,
            om
          );
      };
    put(a, cut, outA);
    put(cut, b, outB);
  };
  const v = L.n || L.s,
    hz = L.w || L.e,
    w = solid && windowOf(L, i, k);
  if (v) run(false, L.n ? 0 : L.h[0], L.s ? TILE : L.h[1], L.v, L.outW, L.outE, z0, TOP);
  if (hz) {
    const lo = L.w ? 0 : L.v[0],
      hi = L.e ? TILE : L.v[1],
      r = (a, b, za, zb) => run(true, a, b, L.h, L.outN, L.outS, za, zb);
    if (!w) r(lo, hi, z0, TOP);
    else {
      const [wl, wr, zl, zh] = WIN[w];
      r(lo, wl, 0, TOP);
      r(wr, hi, 0, TOP);
      r(wl, wr, 0, zl);
      r(wl, wr, zh, TOP);
      glaze(P, w, x0, y0 + (L.outS ? L.h[1] - 4 : L.h[0] + 4), L, i, k, trim);
    }
  }
  if (!solid) {
    // a doorway: its posts where the wall stops, the head across, a worn step
    const c = across => (across ? y0 + (L.h[0] + L.h[1]) / 2 : x0 + (L.v[0] + L.v[1]) / 2),
      post = (s, across) =>
        across
          ? box(P, x0 + s, c(1), 28, 1.7, 5, 28, M.trim, trim)
          : box(P, c(0), y0 + s, 28, 5, 1.7, 28, M.trim, trim),
      door = GARAGE && GARAGE.door.includes(i),
      isW = (x, y) => wall(x, y) && !(GARAGE && GARAGE.door.includes(y * MW + x));
    if (hz && !(v && L.n && L.s)) {
      if (isW(tx - 1, ty)) post(1.7, 1);
      if (isW(tx + 1, ty)) post(TILE - 1.7, 1);
      if (!door) box(P, x0 + 20, c(1), 55, 20, 5.2, 1.8, M.trim, trim);
      box(P, x0 + 20, L.outS ? y0 + L.h[1] - 2.5 : L.outN ? y0 + L.h[0] + 2.5 : c(1), 0.4, 20, 2.5, 0.4, M.stone, {});
    } else if (v) {
      if (isW(tx, ty - 1)) post(1.7, 0);
      if (isW(tx, ty + 1)) post(TILE - 1.7, 0);
      box(P, c(0), y0 + 20, 55, 5.2, 20, 1.8, M.trim, trim);
      box(P, L.outE ? x0 + L.v[1] - 2.5 : L.outW ? x0 + L.v[0] + 2.5 : c(0), y0 + 20, 0.4, 2.5, 20, 0.4, M.stone, {});
    }
  } else if (L.outS && hz) {
    // along the street side: a painted band or a plinth, a drainpipe at a corner, a meter or a grille here and there
    const y1 = y0 + L.h[1],
      band = k.band && { sd: rgb(k.band) },
      lo = L.w ? 0 : L.v[0],
      hi = L.e ? TILE : L.v[1],
      cx = x0 + (lo + hi) / 2,
      hw = (hi - lo) / 2;
    if (band) box(P, cx, y1 + 0.2, w === 'shop' ? 5.5 : 16.5, hw, 0.3, w === 'shop' ? 1.6 : 2.2, M.trim, band);
    if (k.skin !== 'sheet') box(P, cx, y1 + 0.4, 2, hw, 0.8, 2, k.skin === 'ashlar' ? M.ashlar : M.stone, {});
    if (!L.w || !L.e) {
      box(P, x0 + (L.w ? hi - 3 : lo + 3), y1 + 1.2, TOP / 2, 1.1, 1.1, TOP / 2, M.trim, { sd: rgb(0x5c605e) });
      if (k.skin === 'board' || k.skin === 'ext')
        box(
          P,
          x0 + (L.w ? hi - 0.9 : lo + 0.9),
          y1 + 0.3,
          TOP / 2,
          1,
          0.5,
          TOP / 2,
          k.skin === 'ext' ? M.stone : M.trim,
          trim
        );
    } else if (!w && rnd() < 0.3 && k.skin !== 'ashlar')
      if (rnd() < 0.5) {
        box(P, x0 + 12, y1 + 1.4, 24, 3, 1.5, 4.5, M.casing, { sd: rgb(0x7c807c), w: 3 });
        box(P, x0 + 12, y1 + 0.8, 42, 0.6, 0.6, 14, M.trim, { sd: rgb(0x55585a) });
      } else box(P, x0 + mixr(10, 30), y1 + 0.5, 12, 6, 0.5, 4, M.casing, { sd: rgb(0x6d706c), w: 6 });
  }
  return { L, k, solid, w };
}
// a window in its hole: the pane, the bars of its frame, the sill; and what's been done about it since
function glaze(P, w, x0, yc, L, i, k, trim) {
  const [wl, wr, zl, zh] = WIN[w],
    cx = x0 + (wl + wr) / 2,
    cz = (zl + zh) / 2,
    hw = (wr - wl) / 2,
    hz = (zh - zl) / 2,
    lit = L.outS && WINAT.has(i),
    y = yc,
    bar = (x, z, a, b) => box(P, x, y, z, a, 0.9, b, M.trim, trim),
    out = L.outS ? 1 : -1;
  MAS.win.set(i, { hw: hw - 1, z0: zl + 1, z1: zh - 1, w });
  box(P, cx, y - 0.7, cz, hw, 0.25, hz, lit ? M.glass : M.pane, { s: rnd() * 40 });
  bar(x0 + wl + 0.7, cz, 0.7, hz);
  bar(x0 + wr - 0.7, cz, 0.7, hz);
  bar(cx, zl + 0.6, hw, 0.6);
  bar(cx, zh - 0.6, hw, 0.6);
  if (w === 'sash') {
    bar(cx, cz, hw, 0.6);
    bar(cx, cz, 0.45, hz);
  } else if (w === 'shop') {
    bar(cx, zh - 10, hw, 0.6);
    bar(cx, cz - 5, 0.6, hz - 5);
  } else for (const f of [-1 / 3, 1 / 3]) bar(cx + f * hw * 2, cz, 0.6, hz);
  if (w !== 'shop')
    box(P, cx, yc + out * 3.4, zl - 0.7, hw + 1.4, 2.6, 0.8, k.skin === 'stucco' ? M.trim : M.stone, trim);
  if (lit) return;
  const r = rnd();
  if (r < 0.26) {
    // boarded over
    const n = Math.max(2, Math.round((zh - zl) / 9));
    for (let q = 0; q < n; q++) {
      if (rnd() < 0.15) continue;
      const z = zl + ((q + 0.5) / n) * (zh - zl);
      box(P, cx + mixr(-1, 1), yc + 3.2 * out, z + mixr(-1, 1), hw + 1, 0.6, 2.7, M.wood, {
        pitch: mixr(-0.05, 0.05),
        w: hw + 1,
      });
    }
  } else if (r < 0.5)
    box(P, cx, y - 0.35, zh - hz * mixr(0.3, 1), hw - 1.4, 0.2, hz * mixr(0.25, 0.7), M.trim, { sd: rgb(0x8b8570) }); // a blind, half down
  else if (r < 0.66)
    box(P, cx + mixr(-2, 2), y - 0.35, cz + mixr(-2, 3), hw * mixr(0.4, 0.8), 0.2, hz * mixr(0.4, 0.8), M.dark, {}); // the glass out of it
  if (k.name === 'room' && L.outS) box(P, cx, yc + 5.4, 12, 7, 3.4, 4.6, M.casing, { sd: rgb(0x9a968a), w: 7 }); // the room's air conditioner, under it
}

// ---- the roofs ----
// which of a building's rooms each quarter of a tile belongs to: a tile two rooms share is cut down the middle
function shares(g) {
  const at = new Map();
  for (const [o, k] of GRP) {
    if (k !== g) continue;
    for (let y = o.y * 2; y < (o.y + o.h) * 2; y++)
      for (let x = o.x * 2; x < (o.x + o.w) * 2; x++) {
        const d = Math.min(x - o.x * 2, (o.x + o.w) * 2 - 1 - x, y - o.y * 2, (o.y + o.h) * 2 - 1 - y),
          was = at.get(y * 1000 + x);
        if (!was || d > was[1]) at.set(y * 1000 + x, [o, d]);
      }
  }
  return (x, y) => {
    const r = at.get(y * 1000 + x);
    return r ? r[0] : null;
  };
}
// the runs of it along an edge: [fixed, from, to] in quarters
function runs(o, own, dx, dy) {
  const out = [],
    across = dy !== 0,
    A = across
      ? [o.y * 2, (o.y + o.h) * 2, o.x * 2, (o.x + o.w) * 2]
      : [o.x * 2, (o.x + o.w) * 2, o.y * 2, (o.y + o.h) * 2];
  for (let a = A[0]; a < A[1]; a++) {
    let from = -1;
    for (let b = A[2]; b <= A[3]; b++) {
      const [x, y] = across ? [b, a] : [a, b],
        on = b < A[3] && own(x, y) === o && !own(x + dx, y + dy);
      if (on && from < 0) from = b;
      if (!on && from >= 0) {
        out.push([a, from, b]);
        from = -1;
      }
    }
  }
  return out;
}
const SKY = 9; // how high a parapet stands over the roof
function flatRoof(o, P, own, k) {
  const zd = TOP + 1.5,
    slab = k.roof === 'slab',
    mat = slab ? M.ashlar : M.felt;
  // the deck, a row of quarters at a time
  for (let y = o.y * 2; y < (o.y + o.h) * 2; y++) {
    let from = -1;
    for (let x = o.x * 2; x <= (o.x + o.w) * 2; x++) {
      const on = x < (o.x + o.w) * 2 && own(x, y) === o;
      if (on && from < 0) from = x;
      if (!on && from >= 0) {
        const a = from * Q,
          b = x * Q,
          c = y * Q;
        face(P, [[a, c, zd], [b, c, zd], [b, c + Q, zd], [a, c + Q, zd]], [[a, c], [b, c], [b, c + Q], [a, c + Q]], mat, {}); // prettier-ignore
        from = -1;
      }
    }
  }
  const zt = slab ? TOP + 5 : zd + SKY,
    cap = { sd: rgb(k.trim || 0x6f7270) },
    edge = (x, y, hx, hy, up) => {
      if (slab) return box(P, x, y, TOP + 2, hx, hy, 3, M.ashlar, {});
      box(P, x, y, (TOP + zt) / 2, hx, hy, (zt - TOP) / 2, k.mat, { sd: k.sd, run: up ? 1 : 0, s: 3 });
      box(P, x, y, zt + 0.6, hx + (up ? 0.9 : 0), hy + (up ? 0 : 0.9), 0.6, M.trim, cap);
    };
  const t = slab ? 4.5 : 2.8,
    ov = slab ? 3 : 0;
  for (const [a, b, c] of runs(o, own, 0, -1)) edge(((b + c) / 2) * Q, a * Q + t - ov, ((c - b) / 2) * Q + ov, t, 0);
  for (const [a, b, c] of runs(o, own, -1, 0)) edge(a * Q + t - ov, ((b + c) / 2) * Q, t, ((c - b) / 2) * Q + ov, 1);
  for (const [a, b, c] of runs(o, own, 1, 0))
    edge((a + 1) * Q - t + ov, ((b + c) / 2) * Q, t, ((c - b) / 2) * Q + ov, 1);
  if (!slab) {
    // (the parapet's own shade on the deck, along the north and the west)
    for (const [a, b, c] of runs(o, own, 0, -1))
      shade(P, ((b + c) / 2) * Q - 3, a * Q + 7, ((c - b) / 2) * Q - 6, 4, zd);
    for (const [a, b, c] of runs(o, own, -1, 0))
      shade(P, a * Q + 5, ((b + c) / 2) * Q - 3, 3, ((c - b) / 2) * Q - 6, zd);
  }
  const front = runs(o, own, 0, 1);
  for (const [a, b, c] of front) edge(((b + c) / 2) * Q, (a + 1) * Q - t + ov, ((c - b) / 2) * Q + ov, t, 0);
  return front;
}
// the shade under a thing that stands on it, and to the side the sky's glow doesn't come from
const shade = (P, x, y, hx, hy, zd) => {
  const w = hx + 6,
    h = hy + 6;
  face(P, [[x - w + 3, y - h + 3, zd + 0.1], [x + w + 3, y - h + 3, zd + 0.1], [x + w + 3, y + h + 3, zd + 0.1], [x - w + 3, y + h + 3, zd + 0.1]], [[-w, -h], [w, -h], [w, h], [-w, h]], M.shade, { w, run: h }); // prettier-ignore
};
// what has collected on a flat roof
function plant(o, P, k) {
  const zd = TOP + 1.5,
    x0 = o.x * TILE + 26,
    x1 = (o.x + o.w) * TILE - 26,
    y0 = o.y * TILE + 26,
    y1 = (o.y + o.h) * TILE - 30,
    took = [],
    spot = (rx, ry) => {
      for (let t = 0; t < 30; t++) {
        const x = mixr(x0 + rx, x1 - rx),
          y = mixr(y0 + ry, y1 - ry);
        if (x1 - x0 < rx * 2 || y1 - y0 < ry * 2) return null;
        if (took.some(q => Math.abs(q[0] - x) < q[2] + rx + 5 && Math.abs(q[1] - y) < q[3] + ry + 9)) continue;
        took.push([x, y, rx, ry]);
        if (rx > 4) shade(P, x, y, rx - 3, ry - 3, zd);
        return [x, y];
      }
      return null;
    },
    area = (o.w * o.h) / 40,
    metal = { sd: rgb(0x8a8f8c) },
    old = { sd: rgb(0x6d716f) };
  // words on it for whoever flies over
  if (k.paint) {
    const [sx, sy] = k.paint.size,
      p = [(x0 + x1) / 2 + (k.paint.dx || 0), (y0 + y1) / 2 + (k.paint.dy || 0)];
    took.push([...p, sx, sy]);
    k.paint.at = [...p, zd + 0.15];
  }
  if (k.name === 'garage') {
    const s = spot(16, 12);
    if (s) skylight(P, ...s, 16, 12, zd);
  }
  for (let n = Math.max(1, Math.round(area * 1.2)); n--; ) {
    // an air handler: its box on two rails, the fan let into the top, a run of duct off it and down through the roof
    const s = spot(17, 12);
    if (!s) break;
    const [x, y] = s,
      two = rnd() < 0.4;
    for (const q of [-7, 7]) box(P, x, y + q, zd + 1.2, 15, 1.2, 1.2, M.trim, old);
    box(P, x, y, zd + 9, 13, 9.5, 6.6, M.casing, { sd: rgb(rnd() < 0.5 ? 0x9a9d98 : 0x86897f), w: 13, run: 0 });
    for (const q of two ? [-6.2, 6.2] : [0])
      drum(P, x + q, y, zd + 15, zd + 17, two ? 5.2 : 7.4, M.trim, { ...old, top: M.fan });
    if (rnd() < 0.6) {
      const d = x > (x0 + x1) / 2 ? -1 : 1,
        len = Math.min(30, (d > 0 ? x1 - x : x - x0) - 16);
      if (
        len > 8 &&
        !took.some(
          q => q[0] !== x && Math.abs(q[1] - y) < q[3] + 8 && (q[0] - x) * d > 0 && (q[0] - x) * d < len + 20 + q[2]
        )
      ) {
        box(P, x + d * (13 + len / 2), y, zd + 7, len / 2, 4, 3.6, M.casing, { ...metal, w: 99 });
        box(P, x + d * (13 + len), y, zd + 5.4, 5, 5, 5.4, M.casing, { ...metal, w: 5 });
        took.push([x + d * (13 + len / 2), y, len / 2 + 5, 6]);
      }
    }
  }
  for (let n = Math.round(area * 1.1); n--; ) {
    const s = spot(9, 15);
    if (s) skylight(P, ...s, 9, 14, zd);
  }
  for (let n = Math.max(2, Math.round(area * 3)); n--; ) {
    // a vent: a pipe with a hat, or a turbine
    const s = spot(5, 5);
    if (!s) break;
    const h = mixr(5, 10),
      r = mixr(1.4, 2.6);
    drum(P, s[0], s[1], zd, zd + 1, r + 1.8, M.trim, old);
    drum(P, s[0], s[1], zd, zd + h, r, M.trim, metal);
    drum(P, s[0], s[1], zd + h + 0.6, zd + h + 2, r + 1.7, M.trim, metal);
  }
  if (area > 1.3) {
    // the way up onto it, a hut with a door; a pipe across on its blocks; an aerial, guyed
    const s = spot(15, 13);
    if (s) {
      box(P, s[0], s[1], zd + 15, 14, 12, 15, k.mat, { sd: k.sd, s: 3 });
      box(P, s[0], s[1], zd + 30.8, 15, 13, 0.9, M.trim, old);
      box(P, s[0] - 3, s[1] + 12.3, zd + 11, 6, 0.4, 11, M.trim, { sd: rgb(0x5b4a40) });
    }
    const y = mixr(y0 + 20, y1 - 20);
    if (!took.some(q => Math.abs(q[1] - y) < q[3] + 4)) {
      box(P, (x0 + x1) / 2, y, zd + 2.4, (x1 - x0) / 2, 0.9, 0.9, M.trim, { sd: rgb(0x8c7a52) });
      for (let x = x0 + 8; x < x1; x += 30) box(P, x, y, zd + 0.8, 2.4, 2.2, 0.8, M.wood, { w: 3 });
    }
  }
  if (area > 0.9 && k.name !== 'garage') {
    const s = spot(6, 6);
    if (s) aerial(P, s[0], s[1], zd, 34);
  }
  for (let n = Math.round(1 + area * 2.2); n--; ) {
    // rubbish blown up there, a loose board, a brick holding the felt
    const s = spot(4, 4);
    if (!s) break;
    if (rnd() < 0.5) box(P, s[0], s[1], zd + 0.6, mixr(6, 13), 1.4, 0.6, M.wood, { yaw: mixr(0, 3), w: 9 });
    else box(P, s[0], s[1], zd + 1.2, 3.3, 1.6, 1.2, M.brick, { yaw: mixr(0, 3) });
  }
}
function skylight(P, x, y, hx, hy, zd) {
  box(P, x, y, zd + 2.2, hx, hy, 2.2, M.trim, { sd: rgb(0x787c78) });
  box(P, x, y, zd + 4.6, hx - 1.4, hy - 1.4, 0.3, rnd() < 0.3 ? M.dark : M.pane, { s: rnd() * 40 });
  for (const q of [-1, 0, 1])
    box(P, x, y + (q * (hy - 1)) / 1.5, zd + 5.1, hx - 1, 0.5, 0.4, M.trim, { sd: rgb(0x8a8e8a) });
}
function aerial(P, x, y, z, h) {
  const m = { sd: rgb(0x8f9290) };
  box(P, x, y, z + h / 2, 0.5, 0.5, h / 2, M.trim, m);
  for (const [q, l] of [[0.98, 7], [0.86, 9], [0.74, 11]]) box(P, x, y, z + h * q, l, 0.4, 0.4, M.trim, m); // prettier-ignore
  box(P, x, y, z + 1, 2.4, 2.4, 1, M.trim, m);
}
// a pitched roof over a rectangle: shingles, or sheet; its ridge along x or up y; hip: the ends slope as well
function pitched(o, P, own, k) {
  // (only the Starlite's rooms share a ridge; anything else that touches another keeps its own roof whole)
  if (k.name !== 'room') own = (x, y) => (within(o, x >> 1, y >> 1) ? o : null);
  const g = (x, y) => own(x, y) === o;
  let x0 = o.x * 2,
    x1 = (o.x + o.w) * 2;
  const my = o.y * 2 + o.h,
    y0 = o.y * TILE,
    y1 = (o.y + o.h) * TILE;
  while (x0 < x1 - 2 && !g(x0, my)) x0++;
  while (x1 > x0 + 2 && !g(x1 - 1, my)) x1--;
  const cutW = !!own(x0 - 1, my),
    cutE = !!own(x1, my),
    tin = k.roof === 'tin',
    mat = tin ? M.tin : M.shingle,
    alongX = k.along ? k.along === 'x' : tin ? o.w >= o.h : o.w >= o.h,
    ov = tin ? 5 : 7,
    X0 = x0 * Q - (cutW ? 0 : ov),
    X1 = x1 * Q + (cutE ? 0 : ov),
    Y0 = y0 - ov,
    Y1 = y1 + ov,
    half = (alongX ? Y1 - Y0 : X1 - X0) / 2,
    rise = k.rise || (tin ? half * 0.2 : half * 0.42),
    sl = rise / (half - ov),
    ze = TOP + 2 - ov * sl,
    zr = ze + half * sl,
    slope = Math.hypot(half, half * sl),
    sd = rgb(k.col2),
    seed = k.name === 'room' ? 11 : Math.floor(hash(o.x, o.y) * 60),
    om = { sd, s: seed },
    hip = !tin && !k.along && hash(o.x * 2 + 5, o.y) > 0.6 ? half * 0.95 : 0,
    trim = { sd: rgb(k.trim) },
    xm = (X0 + X1) / 2,
    ym = (Y0 + Y1) / 2,
    zAt = (x, y) => {
      const d = alongX ? Math.min(y - Y0, Y1 - y) : Math.min(x - X0, X1 - x),
        e = hip ? (alongX ? Math.min(x - X0, X1 - x) : Math.min(y - Y0, Y1 - y)) * (half / hip) : 1e9;
      return ze + Math.min(d, e) * sl;
    };
  if (alongX) {
    const a = X0 + hip,
      b = X1 - hip;
    face(P, [[X0, Y1, ze], [X1, Y1, ze], [b, ym, zr], [a, ym, zr]], [[X0, 0], [X1, 0], [b, slope], [a, slope]], mat, om); // prettier-ignore
    face(P, [[X0, Y0, ze], [X1, Y0, ze], [b, ym, zr], [a, ym, zr]], [[X0, 0], [X1, 0], [b, slope], [a, slope]], mat, { sd, s: seed + 7 }); // prettier-ignore
    if (hip)
      for (const [x, xi] of [[X0, a], [X1, b]]) face(P, [[x, Y0, ze], [x, Y1, ze], [xi, ym, zr]], [[Y0, 0], [Y1, 0], [ym, slope]], mat, { sd, s: seed + 3 }); // prettier-ignore
    for (let x = a; x < b - 1; x += 9)
      box(P, Math.min(b, x + 4.5), ym, zr + 0.5, 4.7, 2.2, 0.7, tin ? M.trim : M.shingle, { sd, s: seed });
    box(P, xm, Y1 + 0.6, ze - 1.4, (X1 - X0) / 2, 0.8, 1.8, M.trim, trim);
    box(P, xm, Y1 + 2.2, ze - 0.6, (X1 - X0) / 2, 1.3, 1.1, M.trim, { sd: rgb(0x6a6e6b) });
  } else {
    const a = Y0 + hip,
      b = Y1 - hip;
    for (const [x, s] of [[X0, 0], [X1, 7]]) face(P, [[x, Y0, ze], [x, Y1, ze], [xm, b, zr], [xm, a, zr]], [[Y0, 0], [Y1, 0], [b, slope], [a, slope]], mat, { sd, s: seed + s }); // prettier-ignore
    if (hip) for (const [y, yi] of [[Y0, a], [Y1, b]]) face(P, [[X0, y, ze], [X1, y, ze], [xm, yi, zr]], [[X0, 0], [X1, 0], [xm, slope]], mat, { sd, s: seed + 3 }); // prettier-ignore
    for (let y = a; y < b - 1; y += 9)
      box(P, xm, Math.min(b, y + 4.5), zr + 0.5, 2.2, 4.7, 0.7, tin ? M.trim : M.shingle, { sd, s: seed });
    if (!hip) {
      // the gable over the street: wall up to the ridge, a vent in it, boards along the edge of the roof
      const xa = x0 * Q,
        xb = x1 * Q;
      face(P, [[xa, y1, TOP], [xb, y1, TOP], [xm, y1, zr - 1]], [[xa, TOP], [xb, TOP], [xm, zr]], k.mat, { sd: k.sd, s: 3 }); // prettier-ignore
      if (!tin) {
        box(P, xm, y1 + 0.5, TOP + rise * 0.42, 6, 0.6, 5, M.casing, { sd: rgb(0x55564e), w: 6 });
        box(P, xm, y1 + 0.5, TOP + rise * 0.42 + 5.8, 7.4, 0.9, 0.8, M.trim, trim);
        box(P, xm, y1 + 0.5, TOP + rise * 0.42 - 5.8, 7.4, 0.9, 0.8, M.trim, trim);
      }
      const an = Math.atan2(zr - ze, half);
      for (const s of [-1, 1])
        box(P, xm + (s * half) / 2, Y1 + 0.5, (zr + ze) / 2 - 1.6, slope / 2 + 0.6, 0.8, 1.9, M.trim, {
          ...trim,
          pitch: -s * an,
        });
    } else {
      box(P, xm, Y1 + 0.6, ze - 1.4, half, 0.8, 1.8, M.trim, trim);
      box(P, xm, Y1 + 2.2, ze - 0.6, half, 1.3, 1.1, M.trim, { sd: rgb(0x6a6e6b) });
    }
  }
  const on = (fx, fy) => {
    const x = X0 + fx * (X1 - X0),
      y = Y0 + fy * (Y1 - Y0);
    return [x, y, zAt(x, y)];
  };
  if (k.name === 'house' || k.name === 'bait') {
    // the chimney, near the ridge
    const u = 0.24 + 0.5 * rnd(),
      [x, y] = alongX ? on(u, 0.4) : on(0.38, u),
      top = zr + 15 + rnd() * 8;
    box(P, x, y, (TOP + top) / 2, 7, 6, (top - TOP) / 2, M.ext, { sd: [k.look ?? 0.2, 0, 0.5, 900], w: 0.25, s: 3 });
    box(P, x, y, top + 1, 8.4, 7.4, 1.4, M.stone, {});
    for (const q of [-3.2, 3.2]) drum(P, x + q, y, top + 2, top + 7, 2, M.trim, { sd: rgb(0x7d4a38), top: M.dark });
    // where the rain got in, a tarp was nailed over it
    if (rnd() < 0.45) {
      const [tx, ty, tz] = alongX ? on(0.2 + 0.6 * rnd(), 0.74) : on(0.74, 0.3 + 0.4 * rnd()),
        [wx, wy] = [mixr(17, 26), mixr(12, 18)],
        up = alongX ? [0, -1] : [-1, 0],
        a = [tx, ty, tz],
        c = (s, t) => {
          const x = a[0] + (alongX ? s * wx : -up[0] * t * wy),
            y = a[1] + (alongX ? -up[1] * t * wy : s * wx);
          return [x, y, zAt(x, y) + 0.9];
        };
      face(P, [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)], [[-wx, -wy], [wx, -wy], [wx, wy], [-wx, wy]], M.tarp, { sd: rgb([0x35566e, 0x4f5f3c, 0x35566e][Math.floor(rnd() * 3)]), w: wx, run: wy, s: seed }); // prettier-ignore
    }
    if (rnd() < 0.5) {
      const [ax, ay, az] = alongX ? on(rnd() < 0.5 ? 0.12 : 0.88, 0.5) : on(0.5, 0.15);
      aerial(P, ax, ay, az, 26);
    }
  }
  for (let n = k.name === 'room' ? 1 : Math.max(1, Math.round((o.w * o.h) / 22)); n--; ) {
    const [x, y, z] = alongX
      ? on(mixr(0.12, 0.88), rnd() < 0.7 ? mixr(0.62, 0.8) : mixr(0.22, 0.38))
      : on(rnd() < 0.5 ? mixr(0.62, 0.8) : mixr(0.2, 0.38), mixr(0.12, 0.85));
    if (tin) {
      drum(P, x, y, z - 2, z + 5, 4, M.trim, { sd: rgb(0x7c817f) });
      drum(P, x, y, z + 5, z + 10, 5, M.casing, { sd: rgb(0x9a9f9c) });
    } else {
      drum(P, x, y, z - 2, z + 7, 1.7, M.trim, { sd: rgb(0x7c817f) });
      drum(P, x, y, z - 1, z + 1, 3, M.trim, { sd: rgb(0x4e5150) });
    }
  }
  if (tin && k.name !== 'quarry')
    // sheets of clear plastic let into it for light
    for (let n = Math.round(o.w / 3); n--; ) {
      const f = (n + 0.5) / Math.round(o.w / 3),
        c = (s, t) => {
          const [x, y] = alongX ? on(f, 0.75) : on(0.75, f),
            X = x + s * 8,
            Y = y + t * half * 0.32;
          return [X, Y, zAt(X, Y) + 0.4];
        };
      if (alongX) face(P, [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)], [[0, 0], [16, 0], [16, 60], [0, 60]], M.pane, { s: n * 5 + seed }); // prettier-ignore
    }
  return { ze, zr, xm, Y1 };
}
// ---- the words on them: drawn onto a sheet of their own first ----
let WORDS = new Map();
export function lettering() {
  const used = new Set();
  for (const o of GRP.keys()) for (const s of signsOf(o)) used.add(s.key);
  if (canopies.some(r => r.reg === 'gs_roof')) used.add('fuel');
  WORDS = new Map();
  if (!used.size) return null;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128 * used.size;
  const a = c.getContext('2d');
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  let y = 0;
  for (const key of used) {
    const [text, bg, fg, w] = SIGNS[key],
      W = w ? 1024 : 384;
    if (bg) {
      a.fillStyle = bg;
      a.fillRect(0, y, W, 128);
      a.strokeStyle = fg;
      a.lineWidth = 5;
      a.strokeRect(8, y + 9, W - 16, 110);
    }
    a.fillStyle = a.strokeStyle = fg;
    a.save();
    a.translate(W / 2, y + 68);
    a.font = `800 ${bg ? 92 : 120}px "Arial Narrow", "Roboto Condensed", Arial, sans-serif`;
    const m = a.measureText(text).width,
      room = W - (bg ? 70 : 16);
    a.scale(bg ? Math.min(1.35, room / m) : room / m, 1);
    a.fillText(text, 0, 0);
    a.restore();
    WORDS.set(key, [0, y / c.height, W / 1024, 128 / c.height]);
    y += 128;
  }
  return c;
}
// which words a building has, and where: over the way in, on the roof
export function signsOf(o) {
  const id = place(),
    n = lookOf(o).name,
    X = (o.x + o.w / 2) * TILE;
  if (n === 'clinic' && o.w === 12 && o.h === 7) return [{ key: 'clinic', x: 28.5 * TILE, h: 14, up: 10 }];
  if (n === 'clinic' && o.h === 14) return [{ key: 'help', paint: [92, 26], dy: 30 }];
  if (n === 'school' && o.x === 28) return [{ key: 'school', x: X, h: 13, up: 4 }];
  if (o.shop) return [{ key: n, x: X, h: 14, up: 9 }];
  if (n === 'gas') return [{ key: 'gas', x: X, h: 14, up: 9 }];
  if (n === 'office') return [{ key: 'motel', x: 43.5 * TILE, h: 16, up: 18 }];
  if (n === 'bait') return [{ key: 'bait', x: X, h: 11, over: 10 }];
  if (n === 'quarry') return [{ key: 'quarry', x: X, h: 9 }];
  if (n === 'garage') return [{ key: 'garage', x: X, h: 12, up: 5 }];
  if (id === 'hospital' && o.y === 12) return [{ key: 'hospital', x: 29.5 * TILE, h: 15, up: 13 }, { key: 'emergency', x: 29.5 * TILE, h: 8, low: true }]; // prettier-ignore
  if (id === 'hospital' && o.x === 34 && o.y === 8) return [{ key: 'sos', paint: [96, 34], dy: 24 }];
  return [];
}
function putSigns(o, P, k, at) {
  for (const s of signsOf(o)) {
    const uv = WORDS.get(s.key);
    if (!uv) continue;
    if (s.paint) {
      const [x, y, z] = k.paint.at,
        [w, h] = s.paint;
      face(P, [[x - w, y - h, z], [x + w, y - h, z], [x + w, y + h, z], [x - w, y + h, z]], [[-w, -h], [w, -h], [w, h], [-w, h]], M.sign, { sd: uv, w, run: h }); // prettier-ignore
      continue;
    }
    const w = SIGNS[s.key][3] / 2,
      y = at.y + 1.6,
      z = s.low ? TOP - 8 : at.z + s.h * 0.2 + (s.up || s.over || 0);
    box(P, s.x, y, z, w, 1.4, s.h, M.sign, { sd: uv, w, run: s.h });
    box(P, s.x, y, z + s.h + 0.5, w + 0.8, 1.9, 0.7, M.trim, { sd: rgb(0x5e6260) });
    if (s.up)
      // stood up over the roof on a frame
      for (let q = -1; q <= 1; q += 0.5) {
        box(P, s.x + q * (w - 5), y - 2, (TOP + z) / 2 + 4, 0.8, 0.8, (z - TOP) / 2 + 6, M.trim, { sd: rgb(0x54585a) });
      }
  }
}
function roofOf(o, P, own) {
  const k = lookOf(o);
  reseed(o.x * 977 + o.y * 3163);
  k.paint = null;
  for (const s of signsOf(o)) if (s.paint) k.paint = { size: s.paint, dy: s.dy || 0 };
  let at, rise;
  if (k.roof === 'flat' || k.roof === 'slab') {
    flatRoof(o, P, own, k);
    if (k.roof === 'flat') plant(o, P, k);
    at = { y: (o.y + o.h) * TILE, z: TOP + SKY - 4 };
    rise = k.roof === 'slab' ? 4 : 8;
    if ((k.win === 'shop' && k.name !== 'diner') || k.name === 'clinic')
      // a canopy along the shop front, or over the door
      canopy(o, P, k); // (not the diner: what's at its windows is there to be seen, moments.js)
    if (k.name === 'hardware') mast(P, (o.x + 4.6) * TILE, (o.y + 2.6) * TILE);
  } else {
    const r = pitched(o, P, own, k);
    at = { y: k.name === 'quarry' ? r.Y1 + 2 : (o.y + o.h) * TILE + 1, z: k.name === 'bait' ? TOP - 3 : TOP - 1 };
    rise = r.zr - TOP;
    if (k.name === 'bait') at.y += 7;
  }
  putSigns(o, P, k, at);
  return rise * T;
}
// relay 9: a lattice mast on the hardware store's roof, guyed to its corners, a dish and two whips on it
function mast(P, x, y) {
  const g = { sd: rgb(0x8d918e) },
    d = { sd: rgb(0x5c605e) },
    H = 150,
    at = (z, s) => 5.5 * (1 - (z / H) * 0.55) * s;
  shade(P, x, y, 13, 12, TOP + 1.6);
  box(P, x, y, TOP + 2.6, 11, 10, 1.6, M.trim, d);
  for (let z = 0; z < H; z += 12)
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      box(P, x + at(z + 6, i), y + at(z + 6, j), TOP + 4 + z + 6, 0.8, 0.8, 6.2, M.trim, g);
  for (let z = 12; z <= H; z += 12) {
    const r = at(z, 1);
    for (const s of [-1, 1]) {
      box(P, x, y + s * r, TOP + 4 + z, r, 0.5, 0.5, M.trim, g);
      box(P, x + s * r, y, TOP + 4 + z, 0.5, r, 0.5, M.trim, g);
      box(P, x, y + s * r, TOP + z - 2, 0.4, 0.4, 8, M.trim, { ...g, roll: s * 0.7 }); // the braces
    }
  }
  drum(P, x, y, TOP + H + 4, TOP + H + 34, 0.7, M.trim, g);
  drum(P, x + 5, y, TOP + H - 20, TOP + H + 14, 0.5, M.trim, g);
  drum(P, x - 7, y + 4, TOP + H - 42, TOP + H - 38, 8, M.trim, { sd: rgb(0xb3b5ae) }); // the dish
  box(P, x + 17, y + 6, TOP + 8, 8, 5.5, 6.5, M.casing, { sd: rgb(0x86897f), w: 8 }); // the set in its cabinet
}
function canopy(o, P, k) {
  const y1 = (o.y + o.h) * TILE,
    ty = o.y + o.h - 1;
  if (k.name === 'clinic') {
    if (o.h !== 7) return;
    box(P, 28.5 * TILE, y1 + 7, TOP - 4.5, 64, 7.5, 1.8, M.trim, { sd: rgb(k.band) });
    return;
  }
  for (let x = o.x; x < o.x + o.w; x++) {
    if (!wall(x, ty) || x === o.x || x === o.x + o.w - 1) continue;
    const a = x * TILE + 1.2,
      b = a + TILE - 2.4;
    face(P, [[a, y1 + 13, 47], [b, y1 + 13, 47], [b, y1, 55], [a, y1, 55]], [[a, 0], [b, 0], [b, 15], [a, 15]], M.awning, { sd: rgb(k.band), s: 5 }); // prettier-ignore
    box(P, (a + b) / 2, y1 + 13, 45.6, (b - a) / 2, 0.4, 1.5, M.awning, { sd: rgb(k.band), s: 90 });
  }
}

// the canopy over the pumps: steel sheets in a tray, its lip painted red, what the weather's left lying in it, a panel
// or two blown off and the frame showing
function forecourt(r) {
  const P = [],
    { x, y } = r,
    zt = 126,
    red = { sd: rgb(0x96382b) },
    pale = { sd: rgb(0xa39f94) };
  reseed(977);
  box(P, x, y, zt - 6, 124, 48, 2, M.trim, { sd: rgb(0x4a4a48) });
  for (let k = 0; k < 10; k++) {
    if (k === 7) {
      for (const q of [-20, 6, 26])
        box(P, x - 112.5 + k * 25, y + q, zt - 3.4, 12.5, 1.2, 1, M.trim, { sd: rgb(0x6b6e6c) });
      continue;
    }
    const a = x - 124 + k * 24.8;
    face(P, [[a, y - 47, zt - 2.4], [a + 24.4, y - 47, zt - 2.4], [a + 24.4, y + 47, zt - 2.4], [a, y + 47, zt - 2.4]], [[a, 0], [a + 24, 0], [a + 24, 94], [a, 94]], M.trim, { ...pale, s: k * 3.7 }); // prettier-ignore
    box(P, a, y, zt - 1.8, 0.7, 47, 0.7, M.trim, { sd: rgb(0x85827a) });
  }
  shade(P, x - 4, y - 42, 118, 3, zt - 2.4);
  shade(P, x - 119, y, 1, 42, zt - 2.4);
  box(P, x, y - 49, zt - 4, 126, 1.6, 6, M.trim, red);
  for (const s of [-1, 1]) box(P, x + s * 125, y, zt - 4, 1.6, 50, 6, M.trim, red);
  box(P, x, y + 49, zt - 11, 126, 1.6, 13, M.trim, red);
  box(P, x, y + 50.8, zt - 19, 126, 0.4, 2, M.trim, pale);
  box(P, x, y + 51.2, zt - 9.4, 56, 0.6, 8.6, M.sign, { sd: WORDS.get('fuel'), w: 56, run: 8.6 });
  for (let n = 5; n--; )
    box(P, x + mixr(-100, 100), y + mixr(-32, 32), zt - 1.6, mixr(5, 12), 1.3, 0.6, M.wood, { yaw: mixr(0, 3), w: 9 });
  drum(P, x + 60, y + 14, zt - 2.4, zt + 5, 3.4, M.trim, { sd: rgb(0x86898a) });
  box(P, x - 64, y - 8, zt + 3, 15, 10, 5, M.casing, { sd: rgb(0x86897f), w: 15 });
  return P;
}

// ---- all of it, for masonry.js to draw ----
export function planBuildings() {
  MAS.win.clear();
  const rs = groups(),
    walls = [],
    roofs = [],
    seen = new Set(),
    own = new Map();
  for (const o of rs)
    for (let y = o.y; y < o.y + o.h; y++)
      for (let x = o.x; x < o.x + o.w; x++) {
        const i = y * MW + x;
        if (seen.has(i)) continue;
        seen.add(i);
        const L = [],
          r = wallTile(x, y, L);
        if (!r || !L.length) continue;
        walls.push({ i, L, h: TOP, side: null, frame: !r.solid, fy: y * TILE + (r.L.w || r.L.e ? r.L.h[1] : TILE) });
      }
  const words = lettering();
  for (const o of rs) {
    const g = GRP.get(o);
    if (!own.has(g)) own.set(g, shares(g));
    const L = [],
      rise = roofOf(o, L, own.get(g));
    if (L.length) roofs.push({ o, L, rise });
  }
  for (const r of canopies) if (r.reg === 'gs_roof') roofs.push({ o: r, L: forecourt(r), rise: 0 });
  return { walls, roofs, words };
}
