/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Route 9's truck stop, across the road from the pumps. Two things stand in it that you can use:
//  - four white refrigerated trailers. The first week, before anyone knew the dead get up, somebody loaded them with the
//    dead and chained the doors. Their motors are still running. Shoot a chain off and that trailer's dead fall out half
//    frozen, slow for a good while: a crowd met on your terms, early. Leave them, and each night two of the motors run
//    dry; those come out warm, both at once, with the night's last surge
//  - two log trailers, one each side of the yard those doors open on. Shoot a load's chain and it goes: nine logs across
//    the yard, over whatever is in their way, you too. They stay where they stop, three heaps of them, and the dead have
//    to come round
// The dead in the trailers come on top of the night's own: the two nights here were the easiest of their stretch by far.
// And a night's job here is done in the yard (parkSpot), so there's a reason to cross the road. Where it all stands is
// the layout's (world/layouts.js PARK).
import { GS } from '../core/gs.js';
import { TAU, clamp, rand } from '../core/util.js';
import { TILT } from '../core/scale.js';
import { PARK, PIT } from '../world/layouts.js';
import { MW, TILE, grid, ttype } from '../world/map.js';
import { gl } from '../render/gl.js';
import { addLight, flush, quad, setH } from '../render/sprites.js';
import { R } from '../render/atlas.js';
import { BLOOD } from '../render/draw-enemies.js';
import { drawPick3D, drawStreet3D, figFlush, pickTurn } from '../render/fig3d.js';
import { bleed, chips, dust, floatText, part, shake, sparks } from '../render/effects.js';
import { radarTile } from '../ui/radar.js';
import { sfx } from '../audio/sfx.js';
import { thr } from '../audio/audio.js';
import { RADIO, radio } from '../audio/radio.js';
import { showStreak } from '../ui/callouts.js';
import { makeEnemy } from '../actors/enemies.js';
import { hurtEnemy, hurtPlayer, tripOver } from './combat.js';
import { bossNight } from './waves.js';

export const COLD = {
  crowd: 7, // how many are in each
  chain: 30, // what its chain takes
  stiff: 16, // how long the cold holds them, s, from the moment they're out
  slow: 0.38, // their pace, fresh out of it; it comes back as they thaw
  warn: 4, // from a motor running dry to the doors giving way
  late: 45, // on a night without surges, when that is
  swing: 0.5, // the doors flying open
  gap: [0.5, 0.2], // from one falling out to the next: frozen, and warm
};
export const LOGS = {
  chain: 30,
  g: 760, // how hard they drop
  slow: 95, // how fast a rolling one loses its way, px/s²
  r: 7.5, // half as thick as one is
  half: 99, // and half as long
  dmg: [70, 26], // to the dead: and so much more a night
  you: 26,
  hurts: 55, // (slower than this it only shoves)
};
const FLOOR = 24, // how high a trailer's bed is
  // the load, as it's stacked: each log's way out from the middle, toward the yard, and its height; the first to go first
  STACK = [
    [0, 75],
    [15, 61.5],
    [0, 61.5],
    [7.5, 48.5],
    [-15, 61.5],
    [15, 35.5],
    [-7.5, 48.5],
    [0, 35.5],
    [-15, 35.5],
  ];
GS.park = null;
const live = () => GS.nightLive && !GS.nightDone && GS.state === 'play' && !(GS.RUN && GS.RUN.tut);
const lie = k => k.x + k.dir * TILE; // (a load's edge, on the yard's side)

// a new map (run.js). What was opened or let go earlier in the run stays so (a Continue)
export function parkReset() {
  GS.park = null;
  if (!PARK.on) return;
  const was = (GS.RUN && GS.RUN.park) || { cold: [], logs: [], dry: null },
    dry = was.dry || (Math.random() < 0.5 ? [0, 1, 0, 1] : [1, 0, 1, 0]); // (which of the two nights each motor lasts)
  GS.park = {
    night: 0, // how many nights you've been here already
    cold: PARK.cold.map(([tx, ty], i) => ({
      i,
      x: (tx + 0.5) * TILE,
      y: (ty + 6) * TILE + 2, // its doors
      st: was.cold[i] ? 'open' : 'cold',
      t: 0,
      hp: COLD.chain,
      open: was.cold[i] ? 1 : 0,
      mist: rand(0, 1),
      bang: rand(1, 4),
      dry: dry[i],
    })),
    logs: PARK.logs.map(([tx, ty, dir], i) => {
      const L = {
        i,
        dir,
        x: (tx + 0.5) * TILE,
        y: (ty + 3) * TILE,
        st: 'up',
        t: 0,
        hp: LOGS.chain,
        logs: STACK.map(([u, z], k) => ({
          id: 20400 + i * 9 + k,
          still: true,
          m: 'st_log' + ((k + i) % 2),
          k,
          x: (tx + 0.5) * TILE + dir * u,
          y: (ty + 3) * TILE + rand(-3, 3),
          z,
          vx: 0,
          vz: 0,
          roll: rand(0, TAU),
          ax: Math.PI / 2 + rand(-0.012, 0.012),
          wait: 0.04 + k * 0.13,
          on: true, // still on the trailer
          to: (tx + 0.5 + dir * PARK.rest[2 - ((k / 3) | 0)]) * TILE + [-7.6, 7.6, 0][k % 3],
          top: k % 3 === 2, // the last of three comes to rest on the other two
          hit: null,
          done: false,
        })),
      };
      if (was.logs[i]) {
        L.st = 'done';
        for (const o of L.logs) settle(L, o);
      }
      return L;
    }),
  };
  keep(dry);
}
function keep(dry) {
  const K = GS.park;
  if (!GS.RUN || !K) return;
  GS.RUN.park = {
    ...GS.RUN.park,
    cold: K.cold.map(c => c.st === 'open'),
    logs: K.logs.map(l => l.st !== 'up'),
    dry: dry || GS.RUN.park.dry,
  };
}
// where a job is, here: the generator in the middle of the yard, before the trailers' doors and between the two loads;
// whoever you go out for, over by the workshop (objectives.js)
export function parkSpot(job) {
  if (!GS.park) return null;
  const [tx, ty] = PARK.jobs[job];
  return grid[ty * MW + tx] ? null : [(tx + 0.5) * TILE, (ty + 0.5) * TILE];
}
// tonight (setpieces.js), and its last surge (surges.js)
export function parkNight() {
  const K = GS.park;
  if (!K) return;
  const R0 = GS.RUN.park;
  if (R0.from === undefined) R0.from = GS.wave; // (the first night here)
  K.night = GS.wave - R0.from;
  if (bossNight(GS.wave) || GS.horde || GS.RUN.sig === 'horde')
    GS.later.push({ t: COLD.late, fn: () => live() && runDry() });
}
export function parkSurge(last) {
  if (last && live()) runDry();
}
function runDry() {
  const K = GS.park;
  if (!K) return;
  const n = K.cold.filter(c => c.st === 'cold' && c.dry <= K.night);
  for (const c of n) {
    c.st = 'dry';
    c.t = COLD.warn + c.i * 0.35;
    sfx.motorDies(c.x, c.y - 200);
  }
  if (n.length)
    showStreak(
      `${n.length === 1 ? 'A white trailer is' : 'Two white trailers are'} opening`,
      'The cooling stopped · fast zombies come out at the truck stop',
      true
    );
}

// ---- what a round or a blast does to the chains ----
const binders = L => [-56, 56].map(d => [L.x + L.dir * 27, L.y + d]);
// a round (actors/player-weapons.js): true if it stopped here
export function parkShot(b) {
  const K = GS.park;
  if (!K || b.small) return false; // (small: one of your people's, who leave the chains to you)
  for (const L of K.logs)
    if (L.st === 'up') {
      for (const [x, y] of binders(L))
        if (Math.abs(b.x - x) < 9 && Math.abs(b.y - y) < 14) {
          strike(L, b, x, y, 34);
          return true;
        }
      // the logs themselves: they take it, and creak against the chain that holds them
      const u = (b.x - L.x) * L.dir;
      if (u > 12 && u < 36 && Math.abs(b.y - L.y) < LOGS.half) {
        chips(b.x, b.y - 14, 4, [0.45, 0.33, 0.2], 3, 200);
        sfx.impact(b.x, b.y, 'wood');
        L.shook = GS.time;
        if (live()) hint(b.x, b.y - 40);
        return true;
      }
    }
  for (const c of K.cold)
    if ((c.st === 'cold' || c.st === 'dry') && b.y < c.y + 16 && b.y > c.y - 8) {
      const u = Math.abs(b.x - c.x);
      if (u < 10) {
        strike(c, b, c.x, c.y + 4, 42);
        return true;
      }
      // the doors either side of the chain: it takes half of it, they jolt, and what's in there answers
      if (u < 25) {
        c.hitT = GS.time;
        c.bang = Math.min(c.bang, 0.25);
        sfx.impact(b.x, b.y, 'metal');
        strike(c, b, b.x, c.y + 4, 42, 0.5);
        if (c.st !== 'open') hint(c.x, c.y - 40);
        return true;
      }
    }
  return false;
}
function hint(x, y) {
  if (thr('parkHint', 2500)) floatText(x, y, 'Shoot the chain', '#ffd08a', 14);
}
function strike(o, b, x, y, h, k = 1) {
  sparks(x, y - h * TILT, [1, 0.8, 0.45], 5, 240, Math.atan2(-b.vy, -b.vx), 1);
  sfx.ting();
  if (!live()) return;
  o.hp -= b.dmg * k;
  if (o.hp > 0) return;
  if (o.logs) letGo(o);
  else openUp(o, true);
}
// a blast, R as it is on the ground (combat.js explode, projectiles.js)
export function parkBlast(x, y, Rg) {
  const K = GS.park;
  if (!K || !live()) return;
  for (const L of K.logs)
    if (L.st === 'up' && binders(L).some(([bx, by]) => Math.hypot(bx - x, by - y) < Rg + 14))
      GS.later.push({ t: 0.1, fn: () => letGo(L) });
  for (const c of K.cold)
    if ((c.st === 'cold' || c.st === 'dry') && Math.hypot(c.x - x, c.y - y) < Rg + 14)
      GS.later.push({ t: 0.1, fn: () => openUp(c, true) });
}
// what the aim settles on (player-weapons.js): each chain, at the height it hangs
export function parkAims(look) {
  const K = GS.park;
  if (!K) return;
  for (const L of K.logs) if (L.st === 'up') for (const [x, y] of binders(L)) look(x, y, 9, 46);
  for (const c of K.cold) if (c.st === 'cold' || c.st === 'dry') look(c.x, c.y + 2, 9, 56);
}

// ---- the trailers ----
function openUp(c, cold) {
  if (c.st === 'open') return;
  const warm = !cold || c.st === 'dry';
  c.st = 'open';
  c.t = 0;
  keep();
  sfx.chainOff(c.x, c.y);
  sfx.signClang(c.x, c.y);
  sparks(c.x, c.y - 18, [1, 0.8, 0.45], 14, 320);
  shake(0.12);
  for (let k = 0; k < COLD.crowd; k++)
    GS.later.push({ t: 0.32 + k * COLD.gap[warm ? 1 : 0], fn: () => GS.state === 'play' && fallOut(c, k, warm) });
  for (let k = 0; k < 9; k++) GS.later.push({ t: 0.1 + k * 0.16, fn: () => mist(c, 3, 1) });
  sfx.groan(c.x, c.y);
  showStreak(
    warm ? 'The trailer is open' : 'They are frozen',
    warm ? 'These are not frozen · they are fast' : 'Kill them now, while they are slow',
    warm
  );
}
function fallOut(c, k, warm) {
  const side = k % 2 ? 1 : -1,
    e = makeEnemy('skitter', c.x + side * rand(3, 13), c.y + rand(6, 12));
  e.emerge = 1;
  e.aw = 9;
  e.a = Math.PI / 2;
  if (warm) {
    if (Math.random() < 0.5) {
      e.run = true;
      e.sp *= 1.5;
    }
  } else {
    e.run = false;
    e.cold = COLD.stiff + rand(-2, 2);
  }
  e.kx = side * rand(20, 80);
  e.ky = rand(90, 170);
  e.z = FLOOR;
  (GS.park.drop = GS.park.drop || []).push({ e, v: 20 });
  if (!warm || Math.random() < 0.35) tripOver(e, Math.PI / 2 + side * rand(0.1, 0.8));
}
// the cold rolling out of it, low along the ground
function mist(c, n, k) {
  for (let i = 0; i < n; i++)
    part({
      k: 2,
      x: c.x + rand(-18, 18),
      y: c.y + rand(-2, 8),
      vx: rand(-26, 26) * k,
      vy: rand(16, 78) * k,
      life: rand(1.2, 2.4),
      max: 2.4,
      size: rand(0.5, 0.9) * (0.6 + 0.5 * k),
      grow: 1.5,
      drag: 1.4,
      rot: rand(0, TAU),
      vr: rand(-0.4, 0.4),
      c: [0.4, 0.46, 0.52],
      wind: 0.4,
    });
}
// how much of its pace the cold leaves one of them (enemy-ai.js), and how white it is with it (fig3d.js), 0 to 1
export const frost = e => clamp((e.cold || 0) / (COLD.stiff * 0.8), 0, 1);
export function thaw(e, dt) {
  const f = frost(e);
  e.cold = Math.max(0, e.cold - dt * (e.burn > 0 ? 12 : 1)); // (fire sees to that)
  if (Math.random() < dt * 2.4 * f)
    part({
      k: 2,
      x: e.x + rand(-7, 7),
      y: e.y - rand(4, 16),
      vx: rand(-5, 5),
      vy: rand(-4, 8),
      life: rand(0.7, 1.3),
      max: 1.3,
      size: rand(0.16, 0.3),
      grow: 0.7,
      drag: 1,
      rot: rand(0, TAU),
      vr: 0,
      c: [0.4, 0.45, 0.5],
      wind: 0.6,
    });
  return 1 - (1 - COLD.slow) * Math.sqrt(f);
}

// ---- the logs ----
function letGo(L) {
  if (L.st !== 'up') return;
  L.st = 'roll';
  L.t = 0;
  L.killed = 0;
  L.got = new Set();
  keep();
  sfx.chainOff(lie(L), L.y);
  sfx.logs(lie(L), L.y);
  shake(0.3);
  for (const [x, y] of binders(L)) sparks(x, y - 16, [1, 0.8, 0.45], 12, 320);
  for (const o of L.logs) {
    const D = Math.abs(o.to - lie(L));
    o.v0 = Math.sqrt(2 * LOGS.slow * D) * 1.02; // (just fast enough to get there)
  }
}
function settle(L, o) {
  o.x = o.to;
  o.z = o.top ? LOGS.r * 2.72 : LOGS.r;
  o.vx = o.vz = 0;
  o.on = false;
  o.done = true;
  const kin3 = L.logs.filter(q => ((q.k / 3) | 0) === ((o.k / 3) | 0));
  if (!kin3.every(q => q.done)) return;
  // the heap lies where it is: solid from now on, though you can see over it
  const tx = Math.floor((o.to - [-7.6, 7.6, 0][o.k % 3]) / TILE);
  for (let ty = PARK.rows[0]; ty <= PARK.rows[1]; ty++) {
    grid[ty * MW + tx] = 1;
    ttype[ty * MW + tx] = 14;
    radarTile(ty * MW + tx);
  }
  GS.flowTile = -1;
}
function sweep(L, o) {
  const v = Math.abs(o.vx);
  if (v < 12 || o.z > 34) return;
  const at = q => Math.abs(q.y - o.y) < LOGS.half + 4 && Math.abs(q.x - o.x) < LOGS.r + (q.r || 10) * 0.8,
    hit = o.hit || (o.hit = new Set());
  for (const e of GS.enemies) {
    if (e.dead || e.fly || e.under || !(e.emerge >= 1) || !at(e)) continue;
    if (v < LOGS.hurts) {
      e.x = o.x + L.dir * (LOGS.r + (e.r || 10) * 0.8);
      continue;
    }
    if (hit.has(e)) continue;
    hit.add(e);
    e.cold = 0;
    const heavy = e.type === 'queen' || e.type === 'beetle' || e.big;
    hurtEnemy(
      e,
      (LOGS.dmg[0] + LOGS.dmg[1] * GS.wave) * clamp(v / 180, 0.6, 1.3),
      false,
      L.dir,
      0,
      heavy ? 1 : 2.4,
      'boom'
    );
    if (e.dead) L.killed++;
    else if (!heavy) tripOver(e, L.dir > 0 ? 0 : Math.PI);
    sfx.thump(e.x, e.y);
    dust(e.x, e.y, 2, 50, 0.8, 0.5);
  }
  if (v < LOGS.hurts) return;
  const P = GS.P;
  if (at(P) && !P.ride && !L.got.has(P)) {
    L.got.add(P); // (once a load, not once a log)
    if (hurtPlayer(LOGS.you, o.x - L.dir * 30, P.y, 'a rolling log')) {
      P.x += L.dir * 10;
      shake(0.4);
    }
  }
  for (const b of GS.buddies)
    if (at(b) && !(b.down > 0) && !L.got.has(b)) {
      L.got.add(b);
      b.hp -= LOGS.you; // (backups.js sees to it if that puts them down)
      b.inv = 0.6;
      b.hurt = 0.15;
      bleed(b.x, b.y, 16, L.dir, 0, 6, BLOOD, 200);
    }
}
function tickLogs(L, dt) {
  L.t += dt;
  let left = 0;
  for (const o of L.logs) {
    if (o.done) continue;
    left++;
    if (L.t < o.wait) {
      if (o.wait - L.t < 0.25) o.roll += L.dir * dt * 1.5; // (it stirs before it goes)
      continue;
    }
    if (o.on && !o.vx) o.vx = L.dir * 46;
    const edge = (o.x - lie(L)) * L.dir;
    if (o.on) {
      // over the others and off the side, the stakes gone from under it
      o.vx = L.dir * Math.min(o.v0, Math.abs(o.vx) + 520 * dt);
      if (edge > -22) o.on = false;
    }
    if (!o.on) {
      const near = (o.to - o.x) * L.dir,
        rest = o.top && near < 24 ? LOGS.r + (LOGS.r * 1.72 * (24 - near)) / 24 : LOGS.r; // (up onto the two before it)
      if (o.z > rest || o.vz > 0) {
        o.vz -= LOGS.g * dt;
        o.z += o.vz * dt;
      }
      if (o.z <= rest) {
        if (o.vz < -120) {
          sfx.logDown(o.x, o.y, clamp(-o.vz / 300, 0.3, 1));
          shake(0.1);
          for (let i = -2; i < 3; i++) dust(o.x + rand(-6, 6), o.y + i * 40 + rand(-18, 18), 1, 60, 0.8, 0.35);
          chips(o.x, o.y + rand(-80, 80), 4, [0.35, 0.25, 0.16], 3, 160);
          o.vz *= -0.24;
        } else o.vz = 0;
        o.z = rest;
      }
      if (near > 0) {
        const v = Math.sqrt(2 * LOGS.slow * near); // slowing all the way, to stop there
        o.vx = L.dir * Math.max(9, Math.min(v, Math.abs(o.vx) + 380 * dt));
      }
      if (near <= 0.4) {
        sfx.logDown(o.x, o.y, 0.25);
        settle(L, o);
        continue;
      }
    }
    o.x += o.vx * dt;
    o.roll += (o.vx * dt) / LOGS.r;
    sweep(L, o);
  }
  if (!left) {
    L.st = 'done';
    if (L.killed > 2) floatText(L.x + L.dir * 180, L.y - 60, `${L.killed} killed by the logs`, '#ffcf7a', 18);
  }
}

export function tickPark(dt) {
  const K = GS.park,
    P = GS.P;
  if (!K || !P) return;
  const T = (GS.RUN.told = GS.RUN.told || {});
  for (const c of K.cold) {
    const d = Math.hypot(P.x - c.x, P.y - c.y);
    if (c.st === 'open') {
      c.open = Math.min(1, c.open + dt / COLD.swing);
      continue;
    }
    if (d > 700) {
      if (c.st === 'dry' && live() && (c.t -= dt) <= 0) openUp(c, false);
      continue;
    }
    if ((c.mist -= dt) <= 0) {
      c.mist = rand(0.5, 1.1);
      mist(c, 1, 0.32);
    } // it leaks
    if (c.st === 'cold' && d < 420) sfx.motor(c.x, c.y - 220);
    if ((c.bang -= dt * (c.st === 'dry' ? 5 : 1)) <= 0) {
      c.bang = rand(2, 7);
      if (d < 420) {
        c.hitT = GS.time;
        sfx.boxBang(c.x, c.y);
      }
    }
    if (c.st === 'dry' && live() && (c.t -= dt) <= 0) openUp(c, false);
    if (d < 520 && live() && !T.cold) {
      T.cold = 1;
      radio(RADIO.place.cold, 'Reyes', 2);
    }
  }
  for (const L of K.logs) if (L.st === 'roll') tickLogs(L, dt);
  if (K.drop) {
    for (const q of K.drop) {
      q.v -= 620 * dt;
      q.e.z += q.v * dt;
      if (q.e.z <= 0 || q.e.dead) {
        q.e.z = 0;
        q.off = true;
        dust(q.e.x, q.e.y, 2, 40, 0.8, 0.5);
        sfx.thump(q.e.x, q.e.y);
      }
    }
    K.drop = K.drop.filter(q => !q.off);
  }
}
// what to say over them, near (ui/markers.js)
export function parkMarks() {
  const K = GS.park,
    P = GS.P;
  if (!K || !live()) return [];
  let best = null,
    bd = 330;
  const near = (x, y, label, col) => {
    const d = Math.hypot(P.x - x, P.y - y);
    if (d < bd) {
      bd = d;
      best = { x, y, col, low: true, label };
    }
  };
  for (const L of K.logs)
    if (L.st === 'up')
      for (const [x, y] of binders(L)) near(x, y - 12, 'SHOOT THE CHAIN · DROP THE LOGS ON THEM', '#ffb35c');
  for (const c of K.cold) {
    if (c.st === 'cold') near(c.x, c.y - 14, 'SHOOT THE CHAIN · THEY COME OUT FROZEN', '#a8d8ff');
    else if (c.st === 'dry') near(c.x, c.y - 14, `OPENING · ${Math.max(1, Math.ceil(c.t))}`, '#ff7a5a');
  }
  return best ? [best] : [];
}

// ---- drawn ----
const lampOf = c =>
  c.st === 'cold' ? [0.25, 1, 0.45] : c.st === 'dry' ? (Math.sin(GS.time * 13) > 0 ? [1.2, 0.5, 0.1] : null) : null;
function drawCold(c) {
  const jolt = Math.max(0, 1 - (GS.time - (c.hitT ?? -9)) * 6) * (c.st === 'open' ? 0 : 1);
  drawStreet3D('reefer', c.x, c.y - 122, Math.PI / 2, 1, 0, 0, 0, 0, 'cold' + c.i);
  const e = 1 - (1 - c.open) ** 2,
    sw = 2.1 * e + (c.open > 0 && c.open < 1 ? 0.12 * Math.sin(c.open * 9) : 0) + 0.05 * jolt;
  drawStreet3D('rdoora', c.x + 22, c.y - 1, Math.PI / 2 - sw, 1, 0, 0, 0, 0, 'colda' + c.i);
  drawStreet3D('rdoorb', c.x - 22, c.y - 1, Math.PI / 2 + sw * 0.94, 1, 0, 0, 0, 0, 'coldb' + c.i);
  if (GS.SHMODE) return;
  figFlush();
  const l = lampOf(c);
  if (l) {
    const y = c.y - 79 * TILT;
    quad(R.pixel, c.x, y, 0, 0.9, 0.7, 0, 0, 0, 1, l[0] * 2.6, l[1] * 2.6, l[2] * 2.6, 1);
    quad(R.glow, c.x, y, 0, 0.16, 0.16, 0, 0, 0, 0, l[0] * 0.8, l[1] * 0.8, l[2] * 0.8, 0);
  } // the lamp over its doors: green while its motor runs
}
function drawLoad(L) {
  drawStreet3D(
    L.st === 'up' ? 'logtr' : 'logtrd',
    L.x,
    L.y,
    L.dir > 0 ? -Math.PI / 2 : Math.PI / 2,
    1,
    0,
    0,
    0,
    0,
    'load' + L.i
  );
}
function drawLog(o) {
  drawPick3D(
    o,
    o.m,
    pickTurn(o.ax + (o.k % 3 === 1 ? Math.PI : 0), o.ax, o.roll),
    o.x,
    o.y,
    o.z,
    1,
    1,
    GS.gA ?? 1,
    9999
  );
}
// with the street's things, back to front (draw-props.js)
export function parkProps(push, vis) {
  const K = GS.park;
  if (!K) return;
  for (const c of K.cold) if (vis(c.x, c.y - 122, 260)) push(c.y - 3, drawCold, c);
  for (const L of K.logs) {
    if (vis(L.x, L.y, 260)) push(L.y + 104, drawLoad, L);
    for (const o of L.logs)
      if (vis(o.x, o.y, 260)) push(o.on ? L.y + 105 + o.z * 0.1 : o.y + 60 + o.z * 0.1, drawLog, o);
  }
}
// the moon on their roofs: in the shadow picture (render.js) each trailer's own shadow lies over it, all but a strip, so
// it's taken off the roofs again (their backs stay in the shade, facing away from the moon as they do)
export function parkRoofs() {
  const K = GS.park;
  if (!K) return;
  flush();
  gl.blendEquation(gl.FUNC_ADD);
  gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_COLOR);
  GS.SHS = 1;
  setH(0);
  const roof = (x, y, w, h) => quad(R.pixel, x, y - 77 * TILT, 0, w, h, 1, 1, 1, 1, 0, 0, 0, 0);
  for (const c of K.cold) roof(c.x, c.y - 122, 46.8 / 4, 238 / 4);
  for (const q of PIT.props) if (q.kind === 'boxtr') roof(q.x, q.y, 238 / 4, 46.8 / 4);
  flush();
  gl.blendEquation(gl.MAX);
  gl.blendFunc(gl.ONE, gl.ONE);
}
export function parkLights() {
  const K = GS.park;
  if (!K) return;
  for (const c of K.cold) {
    const l = lampOf(c);
    if (l) addLight(c.x, c.y + 16, 90, l[0] * 0.42, l[1] * 0.42, l[2] * 0.42);
  }
}
