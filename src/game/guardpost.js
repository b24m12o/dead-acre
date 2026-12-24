/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The National Guard held Mill River for a week, and left in a hurry. What they left still works:
//  - their heavy machine gun, in its ring of sandbags by the road at the west end of the bridge. Walk up to it, stop, and
//    you're on it: it swings slower than your own gun and goes through half a dozen of them at a time, engines too. You
//    can't move and shoot it, and the ring is open at the back. Walk off and you're off it
//  - it eats belts, eighty rounds each. One's in it; three more lie about the two banks, one a night at each spot: by the
//    tents, at the lookout down the river, and across the bridge. That's what the banks are for
//  - three strips of land mines, one by the road on your side and two at the far end of the bridge, wired off and signed.
//    The dead can't read: led across one, or held up at the water's edge with the bridge up, they find them. So do you,
//    with a click first and half a second to get clear. Shoot one and it goes too
// The relay's generator is by the gun, so the night that's about holding it is held from there. Where it all stands is the
// layout's (world/layouts.js POST).
import { GS } from '../core/gs.js';
import { clamp, damp, rand } from '../core/util.js';
import { GK, TILT } from '../core/scale.js';
import { moveInput } from '../core/input.js';
import { POST } from '../world/layouts.js';
import { MW, TILE, grid, ttype } from '../world/map.js';
import { query } from '../world/nav.js';
import { addLight, lineQ, quad, setH } from '../render/sprites.js';
import { R } from '../render/atlas.js';
import { drawPick3D, drawStreet3D, pickTurn } from '../render/fig3d.js';
import { chips, dust, flashLight, floatText, part, shake, sparks } from '../render/effects.js';
import { camKick } from '../render/camera.js';
import { AIMON } from '../actors/player-weapons.js';
import { radarTile } from '../ui/radar.js';
import { sfx } from '../audio/sfx.js';
import { RADIO, radio } from '../audio/radio.js';
import { explode, hurtPlayer } from './combat.js';
import { LOUD, makeNoise } from './noise.js';
import { freshWave, outOfView } from './restock.js';

export const HMG = {
  belt: 80,
  rate: 7.6, // rounds a second
  dmg: [70, 7], // and so much more a night: one of the ordinary dead, in one
  pierce: 5,
  speed: 1500,
  spread: 0.014,
  turn: 2.7, // how fast it comes round, radians a second
  load: 2.3, // a fresh belt laid in, s
  back: 25, // how far behind the pin you stand
  grab: 62, // this near it (in the mouth of its ring), standing still, you take hold of it
  h: 25.4, // how high its barrel is
  pin: 23,
};
export const MINES = {
  r: 11, // a foot this near the middle of one
  blast: 96,
  dmg: [80, 12],
  you: 34,
  fuse: [0.16, 0.5], // from the click: the dead, and you
};
GS.guard = null;
const live = () => GS.nightLive && !GS.nightDone && GS.state === 'play' && !(GS.RUN && GS.RUN.tut);

// a new map (run.js). What's in the gun, and which mines have gone, stays so over a Continue
export function guardReset() {
  GS.guard = null;
  if (!POST.on) return;
  const was = (GS.RUN && GS.RUN.post) || {},
    gone = new Set(was.gone || []);
  GS.guard = {
    x: POST.gun[0],
    y: POST.gun[1],
    a: POST.face,
    on: false,
    still: 0,
    off: 0,
    cd: 0,
    kick: 0,
    load: 0,
    rounds: was.rounds ?? HMG.belt,
    carry: 0,
    belts: POST.belts.map(([x, y]) => ({ x, y, on: true })),
    mines: POST.mines.map(([x, y], i) => ({ i, x, y, t: 0, st: gone.has(i) ? 'gone' : 'set' })),
  };
  for (const i of POST.walls) {
    grid[i] = 1;
    ttype[i] = 11; // (waist high: nobody gets over it, but sight and shots do, as with the river)
    radarTile(i);
  }
}
function keep() {
  const K = GS.guard;
  if (GS.RUN && K) GS.RUN.post = { rounds: K.rounds, gone: K.mines.filter(m => m.st === 'gone').map(m => m.i) };
}
// tonight (setpieces.js): a belt at each spot again
export function guardNight() {
  const K = GS.guard;
  if (!K) return;
  for (const b of K.belts) b.on = true;
  if (!K.rounds && !K.carry) K.rounds = HMG.belt;
  if (freshWave()) K.again = true;
  keep();
}
// where the relay's generator is, here (objectives.js)
export const guardSpot = job => (GS.guard && job === 'gen' ? POST.gen.slice() : null);

// ground nothing should be put on for you to fetch: among the mines, or in the gun's ring (combat.js, backups.js)
export function guardKeep(x, y) {
  const K = GS.guard;
  if (!K) return false;
  if (Math.hypot(x - K.x, y - K.y) < 70) return true;
  return POST.fields.some(F => x > F[0] - 30 && x < F[2] + 30 && y > F[1] - 30 && y < F[3] + 30);
}

// ---- you at the gun (core/update.js) ----
export const onGun = p => !!(GS.guard && GS.guard.on && p === GS.P);
// the pace that takes you to your place behind it, and round with it as it turns
export function gunStep(p) {
  const K = GS.guard,
    dx = K.x - Math.cos(K.a) * HMG.back - p.x,
    dy = K.y - Math.sin(K.a) * HMG.back - p.y,
    d = Math.hypot(dx, dy);
  if (d < 0.6) return [0, 0];
  const v = Math.min(120, d * 11);
  return [(dx / d) * v, (dy / d) * v];
}
export function gunAim(cwx, cwy, dt) {
  const K = GS.guard,
    dx = cwx - K.x,
    dy = cwy - K.y;
  if (!(dx * dx + dy * dy > 30 * 30)) return K.a; // (the cursor on the gun itself: it stays as it is)
  const t = Math.atan2(dy, dx),
    q = Math.atan2(Math.sin(t - K.a), Math.cos(t - K.a)),
    m = HMG.turn * (K.load > 0 ? 0.3 : 1) * dt;
  K.a += clamp(q * damp(16, dt), -m, m);
  return K.a;
}
export function gunFire(p, firing, cwx, cwy, dt) {
  const K = GS.guard;
  K.cd -= dt;
  if (!firing) K.dry = false;
  if (!firing || K.load > 0) return;
  if (K.rounds <= 0) {
    if (!K.dry) sfx.dry();
    K.dry = true;
    return;
  }
  if (K.cd > 0 || Math.hypot(p.x - K.x, p.y - K.y) > HMG.back + 16) return;
  K.cd = Math.max(K.cd, -1 / 60) + 1 / HMG.rate;
  K.rounds--;
  K.kick = 1;
  p.lastShotT = GS.time;
  const c = Math.cos(K.a),
    s = Math.sin(K.a),
    a = K.a + rand(-1, 1) * HMG.spread,
    mx = K.x + c * 31,
    my = K.y + s * 31,
    dmg = HMG.dmg[0] + HMG.dmg[1] * GS.wave;
  GS.pbullets.push({
    x: K.x + c * 4,
    y: K.y + s * 4,
    sx: K.x + c * 4,
    sy: K.y + s * 4,
    mz: 27,
    lx: 0,
    ly: 0,
    h: HMG.h,
    pl: true,
    h0: HMG.h,
    h1: AIMON.e ? (AIMON.e.crawl || AIMON.e.down > 0 ? AIMON.h : Math.max(17, AIMON.h)) : HMG.h, // (level enough to go on through the ones behind)
    D: Math.max(40, Math.hypot(cwx - K.x, cwy - K.y)),
    cv: 0,
    ax: cwx,
    ay: cwy,
    vx: Math.cos(a) * HMG.speed,
    vy: Math.sin(a) * HMG.speed,
    life: 0.5,
    dmg,
    pierce: HMG.pierce,
    fall: 0.92,
    ap: 1,
    heavy: true,
    bounce: 0,
    hits: [],
    kb: 2.4,
  });
  GS.flashes.push({ x: mx, y: my, h: HMG.h, rot: K.a, life: 0.05, max: 0.05, reg: R.mf_big, fs: rand(1.05, 1.4) });
  flashLight(mx, my, 300, [1.7, 1.05, 0.48], 0.065);
  shake(0.05);
  camKick(K.a, 'shotgun');
  sfx.heavyGun();
  makeNoise(K.x, K.y, LOUD.lmg * 1.25);
  // the case out of the bottom of it, the dust off the bags
  part({
    k: 7,
    reg: R.brass,
    x: K.x - c * 4 + s * 3,
    y: K.y - s * 4 - c * 3,
    z: 20 * TILT,
    vz: rand(5, 30),
    vx: s * rand(20, 48) - c * rand(0, 16),
    vy: -c * rand(20, 48) - s * rand(0, 16),
    life: 1.7,
    max: 1.7,
    size: 0.34,
    rot: rand(0, 6.28),
    vr: rand(-20, 20),
    drag: 2.6,
    c: [1, 1, 1],
  });
  if (Math.random() < 0.4) dust(mx, my, 1, 40, 0.5, 0.5);
  if (!K.rounds) {
    K.dry = true;
    keep();
  }
}
const walking = () => {
  const [x, y] = moveInput();
  return Math.hypot(x, y) > 0.25;
};
function letGo(K) {
  K.on = false;
  K.still = 0;
  K.off = 0.3;
  K.load = 0;
  keep();
}
export function tickGuard(dt) {
  const K = GS.guard,
    P = GS.P;
  if (!K || !P) return;
  tickMines(K, P, dt);
  K.kick = Math.max(0, K.kick - dt * 11);
  K.off -= dt;
  const d = Math.hypot(P.x - K.x, P.y - K.y),
    busy = P.dashT > 0 || P.ride || P.pour || P.busy || P.hp <= 0 || P.kickPend > 0;
  if (K.on) {
    if (walking() || busy || d > HMG.grab + 8) letGo(K);
  } else if (d < HMG.grab && !walking() && !busy && !(P.held > 0) && K.off <= 0) {
    if ((K.still += dt) > 0.12) {
      K.on = true;
      (GS.RUN.told = GS.RUN.told || {}).gun50 = 1;
      K.a = P.aimA;
      if (P.reload > 0) P.reload = 0;
      sfx.pump();
    }
  } else K.still = 0;
  // his hands to its grips, and off them
  K.k = clamp((K.k || 0) + (K.on ? dt : -dt) * 5, 0, 1);
  if (K.k > 0) P.hmg = K;
  else if (P.hmg === K) P.hmg = null; // (the truck's gun is his too: truckgun.js)
  // a fresh belt laid in
  if (K.on && K.rounds <= 0 && K.carry > 0) {
    if (!(K.load > 0)) {
      K.load = HMG.load;
      sfx.beltIn(0);
    }
    const u0 = 1 - K.load / HMG.load,
      u = 1 - (K.load -= dt) / HMG.load;
    if (u0 < 0.55 && u >= 0.55) sfx.beltIn(1);
    if (K.load <= 0) {
      K.load = 0;
      K.carry--;
      K.rounds = HMG.belt;
      sfx.beltIn(2);
      keep();
    }
  }
  // nothing stands in the gun
  query(K.x, K.y, 24, e => {
    if (e.dead || e.fly) return;
    const ex = e.x - K.x,
      ey = e.y - K.y,
      l = Math.hypot(ex, ey) || 1;
    if (l < 15) {
      e.x = K.x + (ex / l) * 15;
      e.y = K.y + (ey / l) * 15;
    }
  });
  for (const b of K.belts)
    if (b.on && Math.hypot(P.x - b.x, P.y - b.y) < 26 && !P.ride) {
      b.on = false;
      K.carry++;
      sfx.ammo();
      sfx.beltIn(1);
      floatText(
        b.x,
        b.y - 26,
        K.carry > 1 ? `${K.carry} ammo belts · take them to the heavy gun` : 'Ammo belt · take it to the heavy gun',
        '#ffcf7a',
        15
      );
    }
  if (live() && Math.min(d, Math.hypot(P.x - 30.5 * TILE, P.y - 30.5 * TILE)) < 560) {
    const T = (GS.RUN.told = GS.RUN.told || {});
    if (!T.guard) {
      T.guard = 1;
      radio(RADIO.placeHawk.guard, 'Hawk', 2);
    }
  }
}

// ---- the mines ----
function tickMines(K, P, dt) {
  const on = live();
  let gone = 0;
  for (const m of K.mines) {
    if (m.st === 'gone') {
      if (!K.again) continue;
      if (outOfView(m.x, m.y))
        m.st = 'set'; // (Horde Mode: laid again, restock.js)
      else gone++;
      continue;
    }
    if (m.st === 'lit') {
      if ((m.t -= dt) <= 0) blow(K, m);
      continue;
    }
    if (!P.ride && !(P.dashT > 0) && Math.hypot(P.x - m.x, P.y - m.y) < MINES.r) {
      light(m, MINES.fuse[1]);
      floatText(m.x, m.y - 30, 'Mine! Get away!', '#ff7a5a', 17);
      continue;
    }
    if (on)
      query(m.x, m.y, 26, e => {
        if (
          m.st === 'set' &&
          !e.dead &&
          !e.fly &&
          e.emerge >= 1 &&
          !e.under &&
          Math.hypot(e.x - m.x, e.y - m.y) < MINES.r
        )
          light(m, MINES.fuse[0]);
      });
  }
  if (K.again && !gone) {
    K.again = false;
    keep();
  }
}
function light(m, t) {
  if (m.st !== 'set') return;
  m.st = 'lit';
  m.t = t;
  sfx.mineClick(m.x, m.y);
}
function blow(K, m) {
  m.st = 'gone';
  keep();
  const P = GS.P,
    Rg = MINES.blast * GK;
  sparks(m.x, m.y, [1, 0.8, 0.45], 16, 560);
  chips(m.x, m.y, 10, [0.3, 0.25, 0.18], 4, 320);
  explode(m.x, m.y, MINES.blast, MINES.dmg[0] + MINES.dmg[1] * GS.wave, false);
  const d = Math.hypot(P.x - m.x, P.y - m.y);
  if (d < Rg + P.r) hurtPlayer(MINES.you * clamp(1.35 - d / Rg, 0.4, 1), m.x, m.y, 'a land mine');
}
// a round (actors/player-weapons.js): only what you aimed at. A mine goes off; the sandbags take it; and the gun rings
// with it, and it's said what the gun is for
export function guardShot(b) {
  const K = GS.guard;
  if (!K || b.small || b.ax === undefined) return false;
  if (!K.on && Math.hypot(b.x - K.x, b.y - K.y) < 14 && Math.abs(b.ax - K.x) < 34 && Math.abs(b.ay + 10 - K.y) < 18) {
    sparks(b.x, b.y - 20 * TILT, [1, 0.85, 0.5], 6, 240, Math.atan2(-b.vy, -b.vx), 1);
    sfx.ting();
    if (!(GS.time - (K.told ?? -9) < 6)) floatText(K.x, K.y - 44, 'Stand at it to use it', '#ffcf7a', 15);
    K.told = GS.time;
    return true;
  }
  const at = (Math.floor(b.y / TILE) * MW + Math.floor(b.x / TILE)) | 0;
  if (POST.walls.includes(at) && Math.hypot(b.ax - b.x, b.ay + 8 - b.y) < 26) {
    dust(b.x, b.y - 8, 3, 46, 0.6, 0.6, [0.5, 0.44, 0.34]);
    return true;
  }
  for (const m of K.mines)
    if (m.st === 'set' && Math.hypot(b.x - m.x, b.y - m.y) < 14 && Math.hypot(b.ax - m.x, b.ay - m.y) < 16) {
      light(m, 0.03);
      return true;
    }
  return false;
}
export function guardAims(look) {
  const K = GS.guard;
  if (K) for (const m of K.mines) if (m.st === 'set') look(m.x, m.y + 5, 10, 24);
}
// somebody else's blast, close enough to set one off (their own blasts don't: a strip doesn't go all at once)
export function guardBlast(x, y, Rg) {
  const K = GS.guard;
  if (!K) return;
  for (const m of K.mines)
    if (
      m.st === 'set' &&
      !K.mines.some(q => q.st === 'gone' && q.x === x && q.y === y) &&
      Math.hypot(m.x - x, m.y - y) < Rg * 0.5
    )
      light(m, rand(0.08, 0.2));
}

// what to say over them, near (ui/markers.js)
export function guardMarks() {
  const K = GS.guard,
    P = GS.P;
  if (!K || !live()) return [];
  const out = [],
    d = Math.hypot(P.x - K.x, P.y - K.y),
    at = { x: K.x, y: K.y - 20, low: true, col: '#ffcf7a' },
    need = K.rounds <= 0 && !K.carry;
  if (K.on) {
    if (K.load > 0) out.push({ ...at, label: 'LOADING', f: clamp(1 - K.load / HMG.load, 0.01, 1) });
    else if (need) out.push({ ...at, col: '#ff9a4a', label: 'EMPTY · GET AN AMMO BELT' });
  } else if (d < 330 || (K.carry && !K.rounds) || (!need && !(GS.RUN.told && GS.RUN.told.gun50)))
    // (from anywhere, till you've been on it once)
    out.push({
      ...at,
      label: need ? 'HEAVY GUN · NEEDS AN AMMO BELT' : K.rounds ? 'HEAVY GUN' : 'HEAVY GUN · STAND AT IT TO LOAD',
    });
  // the belts: one close by, or with the gun out of rounds the nearest, wherever it is
  const far = b => Math.hypot(P.x - b.x, P.y - b.y),
    b = K.belts.filter(q => q.on).sort((p, q) => far(p) - far(q))[0];
  if (b && (need || far(b) < 260)) out.push({ x: b.x, y: b.y - 6, low: true, col: '#ffcf7a', label: 'AMMO BELT' });
  for (const F of POST.fields) {
    const dx = Math.max(F[0] - P.x, 0, P.x - F[2]),
      dy = Math.max(F[1] - P.y, 0, P.y - F[3]);
    if (dx + dy <= 0 && K.mines.some(m => m.st !== 'gone' && m.x > F[0] && m.x < F[2] && m.y > F[1] && m.y < F[3]))
      out.push({
        x: F[4],
        y: F[5] - 30,
        low: true,
        col: '#ff7a5a',
        label: 'MINES · GET OUT',
      });
  }
  return out;
}

// ---- drawn ----
const GUNE = { id: 20600 };
function drawGun50(K) {
  drawStreet3D('hmgst', K.x, K.y, 0, 1, 0, 0, 0, 0, 'hmgst');
  drawHmg(K, GUNE, 0);
}
// the gun itself, on its pin, z0 up off the street (the truck's stands on its roof: truckgun.js)
export function drawHmg(K, key, z0) {
  const j = K.kick * 1.6,
    c = Math.cos(K.a),
    s = Math.sin(K.a);
  drawPick3D(key, 'st_hmg', pickTurn(K.a), K.x - c * j, K.y - s * j, z0 + HMG.pin, 1, 1, GS.gA ?? 1, 9999);
  if (GS.SHMODE || !(K.k > 0)) return;
  const [x, y] = gunLamp(K);
  setH(z0 + 26);
  quad(R.glow, x, y - (z0 + 26) * TILT, 0, 0.13, 0.13, 0, 0, 0, 0, 1.6 * K.k, 1.5 * K.k, 1.2 * K.k, 0); // the lamp's glass
}
// the searchlight clamped to its side, lit while you're at it (render.js)
export const gunLamp = K => {
  const c = Math.cos(K.a),
    s = Math.sin(K.a);
  return [K.x + c * 6 + s * 4, K.y + s * 6 - c * 4];
};
function drawMine(m) {
  const lit = m.st === 'lit';
  drawStreet3D('mine', m.x, m.y, (m.i * 1.7) % 6.28, 1, 0, 0, 0, lit ? -0.6 : 0, 'mine' + m.i);
}
const drawBelt = b => drawStreet3D('belt50', b.x, b.y, 0.35, 1.25, 0, 0, 0, 0, 'belt' + b.x);
// the strand round a strip, picket to picket
function drawWire(F) {
  if (GS.SHMODE) return;
  const n = Math.max(1, Math.round((F.x1 - F.x0) / 62));
  setH(9);
  for (let i = 0; i <= n; i++) {
    const x = F.x0 + ((F.x1 - F.x0) * i) / n;
    lineQ(x, F.y, x, F.y - 21 * TILT, 2.2, 0.42, 0.35, 0.25, 1, 0, 0, 0, 0, R.pixel);
  }
  for (const h of [10, 18])
    lineQ(F.x0, F.y - h * TILT, F.x1, F.y - h * TILT, 0.9, 0.62, 0.62, 0.62, 0.8, 0, 0, 0, 0, R.pixel);
}
// with the street's things, back to front (draw-props.js)
export function guardProps(push, vis) {
  const K = GS.guard;
  if (!K) return;
  if (vis(K.x, K.y, 80)) push(K.y + (K.on && Math.sin(K.a) < 0 ? -4 : 1), drawGun50, K);
  for (const b of K.belts) if (b.on && vis(b.x, b.y, 40)) push(b.y - 6, drawBelt, b);
  for (const m of K.mines) if (m.st !== 'gone' && vis(m.x, m.y, 30)) push(m.y - 40, drawMine, m);
  for (const F of POST.fields)
    for (const y of [F[1], F[3]]) if (vis((F[0] + F[2]) / 2, y, 220)) push(y, drawWire, { x0: F[0], x1: F[2], y });
}
export function guardLights() {
  const K = GS.guard;
  if (!K) return;
  const f = 0.92 + 0.08 * Math.sin(GS.time * 9) * Math.sin(GS.time * 3.7);
  for (const [x, y] of POST.lamps) addLight(x, y, 170, 0.62 * f, 0.42 * f, 0.2 * f); // the lanterns they left burning
}
