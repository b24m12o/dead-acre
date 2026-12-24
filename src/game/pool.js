/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The Starlite's swimming pool. The convoy drew its water from it; what's left comes to a man's thighs. Whoever goes in
// wades: you as much as the dead, who come straight through it at you. Fire goes out in it, theirs on the road and
// yours on the dead alike: with the Fire Chief burning the street down round you it's the one place he can't, and you're
// slow in it. And the motel's old neon sign stands over it, still live. Shoot out the box at its foot and it comes down
// across the water, and for a few seconds everything standing in there gets the current, you too. Then the breaker trips;
// once it has reset, a round in the box shorts it into the pool again.
// Where it is, is the layout's (world/layouts.js POOL); the water is render/ground.js's, how deep a body stands in it
// render/fig3d.js's.
import { GS } from '../core/gs.js';
import { TAU, clamp, rand } from '../core/util.js';
import { TILT } from '../core/scale.js';
import { POOL, inPool } from '../world/layouts.js';
import { LAYOUT, crystals } from '../world/map.js';
import { query } from '../world/nav.js';
import { addLight, lineQ, quad } from '../render/sprites.js';
import { R } from '../render/atlas.js';
import { drawStreet3D, figFlush } from '../render/fig3d.js';
import { glint } from '../render/glint.js';
import { flashLight, floatText, part, ring, shake, sparks } from '../render/effects.js';
import { sfx } from '../audio/sfx.js';
import { thr } from '../audio/audio.js';
import { radio, RADIO } from '../audio/radio.js';
import { showStreak } from '../ui/callouts.js';
import { hurtEnemy, hurtPlayer } from './combat.js';

// wade: your pace in it, a walker's, a giant's; box: what the box takes before it shorts; fall: the sign coming down, s;
// live: how long the current runs; rest: before the breaker is back in; beat: between one jolt and the next; dead, brute:
// the share of its health a jolt takes off one of the dead, and off a big one; boss, stun: off a boss, once each time,
// and how long it's held; you: what it does to you, each time you can be hurt
export const WATER = {
  wade: { you: 0.66, dead: 0.6, big: 0.85 },
  box: 45,
  fall: 0.75,
  live: 4,
  rest: 45,
  beat: 0.3,
  dead: 0.3,
  brute: 0.1,
  boss: 0.05,
  stun: 1.8,
  you: 9,
};
const DEPTH = 11, // how far a grown body goes down in it
  LIE = 1.01; // how far over the sign ends up (1: flat)
GS.pool = null;
const live = () => GS.nightLive && !GS.nightDone && GS.state === 'play' && !(GS.RUN && GS.RUN.tut);
const dark = () => GS.ev === 'blackout'; // no mains, no current

// a new map (run.js)
export function poolReset() {
  GS.pool = null;
  if (LAYOUT !== 'motel' || !POOL.on) return;
  const box = crystals.find(c => c.pool);
  if (!box) return;
  box.hp = WATER.box;
  GS.pool = { st: 'up', t: 0, fell: 0, rest: 0, red: 0, beatT: 0, box, x: POOL.sign[0], y: POOL.sign[1], w: GS.wave };
}
export const poolLive = () => !!(GS.pool && GS.pool.st === 'live');
// a round in the box, or a blast beside it (combat.js hitCrystal)
export function poolBox(c, dmg) {
  const B = GS.pool;
  if (B && live() && (dark() || B.rest > 0) && thr('poolOff', 1500))
    floatText(c.x, c.y - 34, dark() ? 'No power tonight' : `No power yet · ${Math.ceil(B.rest)} s`, '#cfd6d9', 14); // (why nothing happens)
  if (!B || !live() || dark() || B.rest > 0 || B.st === 'fall' || B.st === 'live') return;
  c.hp -= dmg;
  if (c.hp > 0) return;
  c.hp = WATER.box;
  sfx.boom(c.x, c.y, 0.5);
  sparks(c.x, c.y - 14, [0.8, 0.9, 1], 26, 420);
  flashLight(c.x, c.y, 260, [1, 1.3, 2], 0.25);
  B.t = 0;
  if (B.fell) return current(B);
  B.st = 'fall';
  sfx.signClang(B.x, B.y);
}
function current(B) {
  B.st = 'live';
  B.t = B.beatT = 0;
  B.hit = new Set(); // (the bosses it has had already this time)
  sfx.poolLive(POOL.cx, POOL.cy, WATER.live);
  showStreak('Electric water', 'It kills what stands in the pool · stay out', true);
}
function steam(x, y, n = 6) {
  sfx.hiss(x, y);
  for (let i = 0; i < n; i++)
    part({
      k: 2,
      x: x + rand(-10, 10),
      y: y + rand(-6, 6),
      vx: rand(-10, 10),
      vy: rand(-46, -20),
      life: rand(0.8, 1.6),
      max: 1.6,
      size: rand(0.4, 0.8),
      grow: 1.6,
      drag: 1,
      rot: rand(0, TAU),
      vr: rand(-0.5, 0.5),
      c: [0.62, 0.65, 0.68],
      wind: 0.8,
    });
}
// fire that comes down in it goes out (fire.js)
export function poolDouse(x, y) {
  if (!GS.pool || !inPool(x, y)) return false;
  steam(x, y, 9);
  splash(x, y, 0.7);
  return true;
}
function splash(x, y, k) {
  sfx.splash(x, y, k);
  ring(x, y, 3, 26 * k + 8, 0.5, [0.5, 0.6, 0.64], 0.5);
}
// how far down in the water someone stands: a grown body to the thighs, a dog to its back; one lying, crawling or dead
// floats, and the dead go under after a while
function depthOf(o) {
  if (!inPool(o.x, o.y, -3) || o.z > 4 || o.ride) return 0;
  if (o.dead) return o.dying > 5 ? DEPTH + 5 : 2.5;
  if (o.down > 0 || o.crawl || o.half) return 3;
  return o.type === 'hound' ? 6 : o.type === 'queen' ? DEPTH + 3 : o.dashT > 0 ? 7 : DEPTH;
}
function stand(o, dt) {
  const to = depthOf(o),
    was = o.wade || 0;
  if (!to && !was) return false;
  if (to && !was && !o.dead) splash(o.x, o.y, o.big ? 1.6 : 1);
  o.wade = to > was ? Math.min(to, was + dt * (o.dead && was > 2 ? 2 : 60)) : Math.max(to, was - dt * 60);
  return to > 0;
}
export const poolSlow = o => (o.wade > 5 ? WATER.wade.you : 1); // (yours: update.js)
function jolt(B) {
  let caught = 0;
  const k = B.box;
  for (const e of GS.enemies) {
    if (e.dead || !(e.emerge >= 1) || e.fly || !(e.wade > 0)) continue;
    caught++;
    if (e.type === 'queen') {
      if (B.hit.has(e)) continue;
      B.hit.add(e);
      e.hp = Math.max(1, e.hp - e.maxHp * WATER.boss);
      e.stunT = Math.max(e.stunT || 0, WATER.stun);
      e.st = 'move';
      e.busyT = 0;
      floatText(e.x, e.y - 100, 'The current holds him!', '#bfe4ff', 18);
      shake(0.4);
    } else {
      e.stag = Math.max(e.stag || 0, WATER.beat + 0.15);
      e.wob = 1;
      hurtEnemy(
        e,
        e.maxHp * (e.big || e.type === 'beetle' || e.elite ? WATER.brute : WATER.dead) + 1,
        false,
        0,
        0,
        0,
        'shock'
      );
    }
    const a = rand(0, TAU);
    if (GS.arcs.length < 40)
      GS.arcs.push({ x: e.x + Math.cos(a) * 34, y: e.y + Math.sin(a) * 20, e, t0: GS.time + rand(0, 0.12) });
    if (Math.random() < 0.4) sparks(e.x, e.y - 8, [0.7, 0.85, 1], 3, 160);
  }
  if (caught) sfx.zap();
  if (Math.random() < 0.6) sparks(k.x, k.y - 14, [0.8, 0.9, 1], 5, 240);
  flashLight(POOL.cx + rand(-90, 90), POOL.cy + rand(-40, 40), 240, [0.5, 0.75, 1.3], 0.12);
}
export function tickPool(dt) {
  const B = GS.pool,
    P = GS.P;
  if (!B || !P) return;
  stand(P, dt);
  if (P.wade > 5 && P.dashT > 0) P.dashT -= dt * 0.35; // (a roll doesn't carry as far)
  for (const o of GS.buddies)
    if (stand(o, dt)) {
      o.x -= (o.vx || 0) * dt * (1 - WATER.wade.you);
      o.y -= (o.vy || 0) * dt * (1 - WATER.wade.you);
    }
  if (B.st === 'up' && !(B.rest > 0) && live() && !dark() && Math.random() < dt * 0.7)
    sparks(B.box.x + rand(-4, 4), B.box.y - 16, [0.8, 0.9, 1], 4, 150); // (the box, spitting)
  for (const e of GS.enemies) {
    if (e.dead || e.fly || !stand(e, dt)) continue;
    // the water holds it back, whatever it's doing: walking, charging, being thrown
    const k = 1 - (e.type === 'queen' || e.big ? WATER.wade.big : WATER.wade.dead);
    e.x -= (e.vx || 0) * dt * k;
    e.y -= (e.vy || 0) * dt * k;
    if (e.burn > 0) {
      e.burn = 0;
      steam(e.x, e.y - 14, 4);
    }
  }
  for (const e of GS.corpses) {
    if (!stand(e, dt)) continue;
    if (!e.poolRed) {
      e.poolRed = 1;
      B.red = Math.min(0.6, B.red + (e.big ? 0.05 : 0.022));
    }
    if (e.wade > DEPTH + 4) {
      e.keep = 0;
      e.dying = 99;
    } // under, and gone
  }
  B.red = Math.max(0, B.red - dt * 0.004);
  if (B.w !== GS.wave) {
    B.w = GS.wave;
    B.rest = 0;
    B.box.hp = WATER.box;
  } // (a new night: the breaker's in)
  if (B.rest > 0) B.rest = Math.max(0, B.rest - dt);
  B.near = Math.hypot(P.x - POOL.cx, P.y - POOL.cy);
  if (live() && B.near < 460) {
    const T = (GS.RUN.told = GS.RUN.told || {});
    if (!T.pool) {
      T.pool = 1;
      radio(RADIO.place.pool, 'Reyes', 2);
    }
  }
  if (B.st === 'fall') {
    B.t += dt;
    const was = B.fell;
    B.fell = Math.min(LIE, LIE * (B.t / WATER.fall) ** 2); // (slow to go, and then all at once)
    if (B.fell >= LIE && was < LIE) {
      const y = B.y + 84;
      sfx.plunge(B.x, y);
      sfx.shatter();
      shake(0.35);
      for (const dx of [-36, -12, 12, 36]) splash(B.x + dx, y + rand(-8, 8), 1.6);
      sparks(B.x, y, [0.9, 0.6, 0.8], 30, 380);
      query(B.x, B.y + 60, 90, e => {
        if (!e.dead && !e.fly && Math.abs(e.x - B.x) < 48 && e.y > B.y && e.y < B.y + 116)
          hurtEnemy(e, 70 + GS.wave * 8, false, 0, 1, 1, 'boom');
      }); // (whoever was under it)
      if (Math.abs(P.x - B.x) < 48 && P.y > B.y && P.y < B.y + 116)
        hurtPlayer(16, undefined, undefined, 'the Starlite’s sign');
      current(B);
    }
  } else if (B.st === 'live') {
    B.t += dt;
    if ((B.beatT -= dt) <= 0) {
      B.beatT = WATER.beat;
      jolt(B);
    }
    if (P.wade > 0) hurtPlayer(WATER.you * (1 + 0.04 * GS.wave), undefined, undefined, 'the current in the pool');
    if (B.t > WATER.live || dark() || GS.nightDone) {
      B.st = 'down';
      B.rest = WATER.rest;
      sfx.breaker(B.box.x, B.box.y);
    }
  }
}
// what to say over the box: near it, or from further off in a horde or a boss's fight
export function poolMark() {
  const B = GS.pool;
  if (!B || !live() || dark() || B.st === 'fall') return null;
  const m = { x: B.box.x, y: B.box.y - 14, col: '#9fd0ff', low: true };
  if (B.st === 'live')
    return { ...m, x: POOL.cx, y: POOL.cy, col: '#ff9a4a', label: `STAY OUT · ${Math.ceil(WATER.live - B.t)} S` };
  if (B.rest > 0) return B.near < 300 ? { ...m, col: '#c8c2b4', label: `POWER BACK IN ${Math.ceil(B.rest)} S` } : null;
  return null; // (the box hums, spits and glints: the radio has said what for)
}

// ---- the sign ----
// its neon, letter by letter, as the tubes were bent: on a box 0..4 across and 0..6 up
const TUBE = {
  S: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 4, 1, 3.2, 3, 2.8, 4, 2, 4, 1, 3, 0, 1, 0, 0, 1]],
  T: [
    [0, 6, 4, 6],
    [2, 6, 2, 0],
  ],
  A: [
    [0, 0, 2, 6, 4, 0],
    [0.8, 2.2, 3.2, 2.2],
  ],
  R: [
    [0, 0, 0, 6, 3, 6, 4, 5, 4, 4, 3, 3, 0, 3],
    [2, 3, 4, 0],
  ],
  L: [[0, 6, 0, 0, 4, 0]],
  I: [[2, 6, 2, 0]],
  E: [
    [4, 6, 0, 6, 0, 0, 4, 0],
    [0, 3, 3, 3],
  ],
  V: [[0, 6, 2, 0, 4, 6]],
  C: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 3, 0, 4, 1]],
  N: [[0, 0, 0, 6, 4, 0, 4, 6]],
  Y: [
    [0, 6, 2, 3, 4, 6],
    [2, 3, 2, 0],
  ],
};
const WORDS = [
  // text, its middle's height, a letter's width and height, the step from one to the next, its colour
  ['STARLITE', 84, 7.4, 16, 10.6, [3, 0.55, 1.5]],
  ['VACANCY', 61, 3.6, 7, 5.4, [2.8, 0.4, 0.25]],
];
const STAR = [];
for (let i = 0; i <= 10; i++) {
  const a = (i / 10) * TAU + Math.PI / 2,
    r = i % 2 ? 4.4 : 10;
  STAR.push(Math.cos(a) * r, 107 + Math.sin(a) * r);
}
// how bright its tubes are: humming, one of them bad; stuttering as the current runs; dead once the breaker's out
function neonK(i = -1) {
  const B = GS.pool,
    t = GS.time;
  if (!B || dark()) return 0;
  if (B.st === 'live' || B.st === 'fall') return Math.sin(t * 61 + i * 3) * Math.sin(t * 23 + i) > -0.1 ? 0.9 : 0.1;
  if (B.fell) return 0;
  const bad = i === 5 && (Math.sin(t * 31) > 0.5 || Math.sin(t * 1.1) > 0.4);
  return bad ? 0.12 : 0.92 + 0.08 * Math.sin(t * 7.3);
}
// how it leans as it goes: about its foot, toward the water
function signAt(B, u, h) {
  const th = (B.fell * Math.PI) / 2,
    c = Math.cos(th),
    s = Math.sin(th),
    over = th > 0.8, // (past that it's the back of it you see: it has its name on both sides)
    f = over ? -4 : 4;
  return [B.x + (over ? -u : u), B.y + f * c + h * s - (h * c - f * s) * TILT];
}
function drawSignPost(B) {
  drawStreet3D('starlite', B.x, B.y, 0, 1, B.fell, Math.PI / 2, 0, 0, 'pool');
  if (GS.SHMODE) return;
  figFlush();
  const tube = (pts, dx, y0, sx, sy, col, k) => {
    for (let j = 0; j + 3 < pts.length; j += 2) {
      const [x0, ya] = signAt(B, dx + pts[j] * sx, y0 + pts[j + 1] * sy),
        [x1, yb] = signAt(B, dx + pts[j + 2] * sx, y0 + pts[j + 3] * sy);
      lineQ(x0, ya, x1, yb, 1.1, 0.5, 0.42, 0.45, 1, col[0] * k, col[1] * k, col[2] * k, 0, R.pixel);
    }
  };
  WORDS.forEach(([text, mid, w, h, step, col], q) => {
    [...text].forEach((ch, i) => {
      const k = neonK(q ? -1 : i);
      for (const p of TUBE[ch]) tube(p, (i - (text.length - 1) / 2) * step - w / 2, mid - h / 2, w / 4, h / 6, col, k);
    });
  });
  tube(STAR, 0, 0, 1, 1, [2.6, 2, 0.7], neonK());
  const k = neonK();
  if (k > 0.05) {
    const [x, y] = signAt(B, 0, 84);
    quad(R.glow, x, y, 0, 1.7, 0.7, 0, 0, 0, 0, 0.5 * k, 0.09 * k, 0.25 * k, 0);
  }
}
// with the street's things, back to front (draw-props.js)
const boxGlint = k => {
  if (GS.SHMODE) return;
  figFlush();
  glint(k.x, k.y - 16, 0.3, 420);
};
export function poolProps(push) {
  const B = GS.pool;
  if (!B) return;
  push(B.fell >= 1 ? B.y - 6 : B.y + B.fell * 60, drawSignPost, B);
  if (live() && !dark() && B.st !== 'live' && !(B.rest > 0)) push(B.box.y + 1, boxGlint, B.box);
}
export function poolLights() {
  const B = GS.pool;
  if (!B || dark()) return;
  const k = neonK();
  if (B.st === 'live') {
    const f = 0.55 + 0.45 * Math.sin(GS.time * 47) * Math.sin(GS.time * 19);
    for (const dx of [-90, 0, 90]) addLight(POOL.cx + dx, POOL.cy, 210, 0.4 * f, 0.62 * f, 1.05 * f);
  } else if (k > 0) {
    addLight(B.x, B.y + 46, 260, 0.95 * k, 0.2 * k, 0.48 * k);
    addLight(B.x, B.y + 70, 120, 0.4 * k, 0.08 * k, 0.22 * k);
  }
  if (live() && !(B.rest > 0) && B.st !== 'live') {
    const f = 0.6 + 0.4 * Math.sin(GS.time * 3);
    addLight(B.box.x, B.box.y - 6, 60, 0.2 * f, 0.4 * f, 0.6 * f); // the box, humming
  }
}
// for the water (ground.js): how live it is, how much blood is in it
export const poolState = () => {
  const B = GS.pool;
  return B ? [B.st === 'live' ? clamp(Math.min(B.t * 8, (WATER.live - B.t) * 3), 0, 1) : 0, B.red] : [0, 0];
};
