/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { drawHero3D } from './fig3d.js';
import { lampHid } from './lampocc.js';
import { GS } from '../core/gs.js';
import { TAU, angDiff, clamp, d2, lerp, rand } from '../core/util.js';
import { S } from '../game/state.js';
import { GUNS } from '../game/arsenal.js';
import { RIM, figTilt, lineQ, quad, scaled, setH, setRim } from './sprites.js';
import { PEOPLE, TILT } from '../core/scale.js';
import { R } from './atlas.js';
import { lamps } from '../world/map.js';
import { ik2 } from '../actors/legs.js';
import { solidPt } from '../world/nav.js';
import { canopyHot } from '../game/moments.js';
export const E1 = 1.6,
  NIGHT = { sun: [0.33, 0.39, 0.58], sky: [0.25, 0.28, 0.4] };
export function lampHot(x, y) {
  let h = canopyHot(x, y);
  for (const L of lamps) {
    if (L.down) continue;
    const R0 = L.lantern ? 110 : 170,
      dd = d2(L.hx, L.hy, x, y);
    if (dd > R0 * R0) continue;
    const k = lampK(L);
    if (k < 0.05) continue;
    const f = 1 - Math.sqrt(dd) / R0;
    h = Math.max(h, f * f * k * (1 - lampHid(L, x, y))); // behind a wall from it, you are not in its light (lampocc.js)
  }
  return h;
}
export function lampK(L) {
  if (GS.ev === 'blackout' || L.down || L.shot) return 0; // a shot-out bulb stays dark (lights.js)
  if (L.off) return GS.time - L.off < 0.5 ? (Math.sin(GS.time * 70 + L.ph) > 0 ? 0.8 : 0.05) : 0;
  if (L.on && GS.time - L.on < 0.7) return Math.sin(GS.time * 55 + L.ph) > -0.2 ? 1 : 0.1;
  if (!L.broken) return 1;
  const n = Math.sin(GS.time * 13 + L.ph) * Math.sin(GS.time * 5.3 + L.ph * 2) + Math.sin(GS.time * 0.7 + L.ph) * 0.6;
  return n > 0.1 ? 1 : n > -0.2 ? 0.4 : 0.06;
}

// what the body does for a moment after a blow or a throw: the game only notes when, and which way
export function blow(p, sx, sy, cap = 22, k = 1) {
  p.blowT = GS.time;
  p.blowK = k; // how hard
  p.blowA = Math.atan2(sy - p.y, sx - p.x);
  p.stains = p.stains || [];
  if (p.stains.length < cap) p.stains.push({ u: rand(-9, 9), v: rand(-11, 11), r: rand(0, TAU), s: rand(0.9, 1.6) });
} // and the blood stays on you (and on your people) through the night
// a throw: the free hand off the gun, back past the shoulder and through (fig3d.js). lite: the gear you carry lobbing
// its own while you fire (pipe bombs, stun grenades, a Molotov): the off hand flicks it out and the trunk barely turns,
// so the gun stays on its mark. A full throw (your E: a flashbang, dynamite, a road flare) turns the body into it, and
// the gun holds its fire while it does (update.js)
export function thrown(p, a, lite = false) {
  p.throwT = GS.time;
  p.throwA = a;
  p.throwLite = lite;
}
export const throwing = p => !p.throwLite && GS.time - (p.throwT ?? -9) < 0.5;
// what's thrown stays in the hand through the wind-up (this long), and leaves from it. Made with t: -THROW_AT; true:
// still in it
export const THROW_AT = 0.22;
export function inHand(g, p, dt) {
  if (!(g.t < 0)) return false;
  g.t = Math.min(0, g.t + dt);
  const h = p.__th && GS.time - (p.throwT ?? -9) < 0.5 ? p.__th : [p.x, p.y];
  if (Math.hypot(h[0] - p.x, h[1] - p.y) < 40 && !solidPt(h[0], h[1])) {
    g.x0 = g.x = h[0];
    g.y0 = g.y = h[1];
  } else {
    g.x0 = g.x = p.x;
    g.y0 = g.y = p.y;
  }
  g.z0 = g.z = (p.__thZ ?? 0) * TILT; // (drawn as high as the figure's hand is)
  return true;
}
// where a thing being thrown is drawn: in the hand, as the hand is now (g.x is where it was a frame ago: it trailed the
// fingers as the arm came through), a little smaller there than in the air, where it has to be seen
export function thrownAt(g, p) {
  if (g.t < 0 && p && p.__th && GS.time - (p.throwT ?? -9) < 0.5) {
    const h = p.__th;
    if (Math.hypot(h[0] - p.x, h[1] - p.y) < 40) return [h[0], h[1], (p.__thZ ?? 0) * TILT, 0.78];
  }
  return [g.x, g.y, g.z, 0.78 + 0.22 * Math.min(1, Math.max(0, g.t) / 0.15)];
}
// how far along its way it is, k through its time: quickest out of the hand (no slower than the hand it left), the air
// taking some of it off
export const flyK = k => k * (1 + 0.4 * (1 - k));
export const HLOOK = { ranger: 0, breacher: 1, grenadier: 2 };
const HSTYLE = [
  { sleeve: [0.31, 0.31, 0.28], pants: [0.25, 0.25, 0.23], hand: 'h_glove', pack: 'h_pack' }, // a worn field jacket: greys and browns, so lamplight doesn't turn it lime
  { sleeve: [0.8, 0.72, 0.54], pants: [0.24, 0.31, 0.48], hand: 'h_glove2', pack: null },
  { sleeve: [0.66, 0.2, 0.16], pants: [0.16, 0.17, 0.22], hand: 'h_hand', pack: 'h_bag' },
];
const RLWELL = {
  pistol: [-1, 0],
  smg: [10, 0],
  rifle: [17, 0],
  auto: [18, 0],
  hunter: [20, 0],
  lmg: [21, 2],
  launcher: [20, 0],
}; // where a fresh magazine goes (gun-local)
const RLRACK = {
  pistol: [
    [7, 0],
    [-2, 0],
  ],
  smg: [
    [2, -2.5],
    [-4, -2.5],
  ],
  rifle: [
    [3, -2.5],
    [-4, -2.5],
  ],
  auto: [
    [4, -2.5],
    [-3, -2.5],
  ],
  hunter: [
    [9, 4],
    [2, 5.5],
  ],
  lmg: [
    [6, -3],
    [-2, -3],
  ],
  launcher: [
    [20, 0],
    [12, 0],
  ],
}; // charging handle / slide / bolt pull (gun-local)
const GHW = { pistol: 2.4, smg: 3.6, rifle: 3.4, auto: 3.6, hunter: 3, lmg: 4, shotgun: 3.2, lever: 3, launcher: 4.6 }; // half-width of each gun seen from above
const GPOSE = {
  pistol: {
    go: 30,
    hands: [
      [0, -1.8],
      [1.5, 1.8],
    ],
  },
  smg: {
    go: 10,
    hands: [
      [8, 1.5],
      [26, 0],
    ],
  },
  shotgun: {
    go: 1,
    hands: [
      [16, 1.5],
      [39, 0],
    ],
  },
  auto: {
    go: 1,
    hands: [
      [14, 1.5],
      [36, 0],
    ],
  },
  rifle: {
    go: 1,
    hands: [
      [14, 1.5],
      [41, 0],
    ],
  },
  hunter: {
    go: 0,
    hands: [
      [16, 1.5],
      [44, 0],
    ],
  },
  lmg: {
    go: -1,
    hands: [
      [16, 1.5],
      [46, 2],
    ],
  },
  lever: {
    go: 0,
    hands: [
      [16, 1.5],
      [42, 0],
    ],
  },
  launcher: {
    go: 1,
    hands: [
      [12, 1.5],
      [36, 0],
    ],
  },
};
// you, a shade lighter and cooler than the lamp-lit street: easy to find in a crowd
export const YOU_TINT = [1.06, 1.08, 1.13];
export const CHEM = { r: 60, c: [0.3, 0.66, 1.0], k: 1.1 }; // your chemlight: how far it lights the ground (3 m), its colour and strength
// drawn at life size (scale.js)
// you, the one figure found at a glance in a crowd: the night catches your edges harder than anyone's, and your blue
// chemlight lights the ground round you. Your people get the rim the dead get
export const YOU_RIM = 0.8,
  THEM_RIM = 0.42;
export function drawRanger(p) {
  if (drawHero3D(p)) return; // in 3D, when it can be (fig3d.js); otherwise the picture (the Armory's preview)
  const r0 = RIM;
  setRim(GS.SHMODE || GS.state === 'menu' ? r0 : p.npc ? THEM_RIM : YOU_RIM);
  figTilt(!GS.SHMODE);
  try {
    return scaled(p.x, p.y, PEOPLE, drawRanger0, p);
  } finally {
    setRim(r0);
    figTilt(false);
  }
}
function drawRanger0(p) {
  const fl = p.hurt > 0 ? 1 : 0,
    blink = p.inv > 0 && p.dashT <= 0 && Math.sin(GS.time * 40) < -0.3 ? 0.55 : 1;
  const look = p.look ?? (HLOOK[GS.RUN?.hero] || 0), // (GS.RUN: none yet at the menu)
    st = HSTYLE[look],
    ot = p.npc ? p.tint || [1, 1, 1] : GS.state === 'menu' ? [1, 1, 1] : YOU_TINT;
  const dn = p.down > 0,
    amp = dn ? 0 : Math.max(p.strideAmp, p.turnAmp || 0),
    ph = p.stride * TAU,
    la = dn ? p.bodyA : (p.legA ?? p.moveA), // the legs' own heading (update.js): they step round after the body, never under a spinning one
    c = Math.cos(la),
    s = Math.sin(la); // down: sitting on the ground, legs out in front
  const T = GS.time,
    rp = p.dashT > 0 ? Math.sin(clamp(1 - p.dashT / 0.17, 0, 1) * Math.PI) : 0, // the roll: tucked in, turned the way you go
    bt = T - (p.blowT ?? -9),
    hk = bt < 0 || bt > 0.32 ? 0 : bt < 0.05 ? bt / 0.05 : ((0.32 - bt) / 0.27) ** 2, // a blow: the body jolts away from it and comes back
    tt = T - (p.throwT ?? -9),
    tk = tt >= 0 && tt < 0.5 && !dn ? tt / 0.5 : -1, // a throw: 0 to 1 over the whole swing, -1 when there is none
    hpF = p.hp > 0 ? p.hp / ((p.npc ? p.max : S.maxHp) || 100) : 1,
    low = dn || p.ride ? 0 : clamp(1 - hpF / 0.35, 0, 1); // badly hurt: the breath comes hard and the shoulders drop
  const bob = Math.abs(Math.sin(ph)) * amp * 1.2,
    breathe = 1 + Math.sin(T * (2.4 + low * 2.2)) * (0.012 + low * 0.026);
  const roll = p.dashT > 0 ? 1 : 0;
  GS.gA = blink * (GS.xray || 1);
  let tw = 0;
  if (tk >= 0)
    tw =
      tk < 0.08 ? (0.35 * tk) / 0.08 : tk < 0.3 ? lerp(0.35, -0.3, (tk - 0.08) / 0.22) : -0.3 * (1 - (tk - 0.3) / 0.7); // the throwing shoulder goes back, then through
  if (hk) tw -= Math.sign(angDiff(p.bodyA, p.blowA) || 1) * 0.2 * hk;
  const ba = p.bodyA + tw + (rp ? angDiff(p.bodyA, p.dashA ?? p.bodyA) * rp * 0.85 : 0),
    bc = Math.cos(ba),
    bs = Math.sin(ba),
    lean = dn ? -7 : 3 * amp + roll * 4 + low * 2,
    kick = (p.recoil || 0) * 0.3, // the gun's kick goes into the shoulders
    jx = hk ? -Math.cos(p.blowA) * 3.5 * hk : 0,
    jy = hk ? -Math.sin(p.blowA) * 3.5 * hk : 0,
    lx = p.x + c * lean + jx - Math.cos(p.aimA) * kick,
    ly = p.y + s * lean - bob + jy - Math.sin(p.aimA) * kick;
  // During a dodge, two light afterimages trail the body opposite its travel vector.
  // Render-only (and disabled in shadow passes), so it adds feel without changing gameplay timing.
  if (!GS.SHMODE && p.dashT > 0.025 && !dn && !p.npc) {
    const ov = GS.gA;
    for (const [age, alpha] of [
      [0.032, 0.1],
      [0.018, 0.16],
    ]) {
      const dx = -(p.vx || 0) * age,
        dy = -(p.vy || 0) * age;
      GS.gA = blink * alpha;
      setH(20);
      quad(
        R['hb' + look],
        lx + dx,
        ly + dy,
        ba,
        breathe,
        breathe,
        ot[0] * 0.78,
        ot[1] * 0.84,
        Math.min(1, ot[2] * 1.16),
        1,
        0.35,
        0.48,
        0.8,
        0
      );
      setH(28);
      quad(R['hh' + look], lx + dx + bc * 2, ly + dy + bs * 2 - 1, ba, 1, 1, 0.78, 0.84, 1, 1, 0.35, 0.48, 0.8, 0);
    }
    GS.gA = ov;
  }
  // legs + boots
  for (const side of [-1, 1]) {
    const k = ph + (side > 0 ? Math.PI : 0),
      fwd = dn ? 17 : Math.sin(k) * 13 * amp * (1 - 0.7 * rp),
      lat = side * (dn ? 6 : 7.5) * (1 - 0.3 * rp),
      lift = Math.max(0, Math.cos(k)) * amp;
    const fx = p.x + c * fwd - s * lat,
      fy = p.y + s * fwd + c * lat,
      hx = lx - bc * 2 - bs * side * 6,
      hy = ly - bs * 2 + bc * side * 6;
    setH(4 + lift * 4);
    lineQ(hx, hy, fx, fy, 8.6, st.pants[0], st.pants[1], st.pants[2], 1, 0, 0, 0, fl);
    setH(2 + lift * 6);
    quad(R.h_foot, fx, fy, p.moveA, 1 + lift * 0.1, 1 + lift * 0.1, 1, 1, 1, 1, 1, 1, 1, fl);
  }
  if (st.pack) {
    setH(22);
    quad(R[st.pack], lx - bc * 12, ly - bs * 12, ba, breathe, breathe, 1, 1, 1, 1, 1, 1, 1, fl);
  }
  if (look === 0 && p.ant && p.ant.bx !== undefined) {
    setH(30);
    lineQ(p.ant.bx, p.ant.by - bob, p.ant.x, p.ant.y - bob, 1.2, 0.08, 0.08, 0.08, 1, 0, 0, 0, fl);
    quad(
      R.pixel,
      p.ant.x,
      p.ant.y - bob,
      0,
      0.6,
      0.6,
      1,
      0.2,
      0.15,
      1,
      Math.sin(GS.time * 6) > 0 ? 3 : 0.5,
      0.4,
      0.3,
      0
    );
  }
  // weapon pose: swap lowers the gun, reload tilts it
  const gid =
      p.ride === 'truck'
        ? 'lmg' // in the truck bed you're on its machine gun, not your own
        : p.gun || 'rifle',
    pose = GPOSE[gid],
    swap = p.swap > 0 ? Math.sin(Math.min(1, p.swap / 0.3) * Math.PI) : 0,
    rk = p.rk || 0,
    shv = p.shoveT > 0 ? Math.sin(Math.PI * clamp(1 - p.shoveT / 0.25, 0, 1)) : 0, // the shove: the gun goes out butt-first and back
    pis = gid === 'pistol';
  const idle = Math.max(0, 1 - amp * 3),
    tg = tk >= 0 ? Math.sin(tk * Math.PI) : 0, // one hand on the gun while the other throws: it dips
    ga =
      p.aimA +
      swap * 0.9 +
      rk * (pis ? -0.42 : 0.5) +
      shv * 0.35 +
      tg * 0.3 +
      Math.sin(GS.time * 1.1 + 0.5) * (0.022 + low * 0.03) * idle,
    gc = Math.cos(ga),
    gs = Math.sin(ga),
    GO =
      pose.go -
      p.recoil -
      swap * 8 -
      rk * (pis ? 7 : 4) +
      shv * 13 -
      rp * 9 -
      tg * 4 -
      low * 2 +
      Math.sin(GS.time * 2.4) * 0.7 * idle;
  const gx = lx + Math.cos(p.aimA) * GO,
    gy = ly + Math.sin(p.aimA) * GO;
  const ghw = GHW[gid] || 3.4,
    hands = pose.hands.map(([u, v], i) => {
      v = pis ? v * 1.5 : i ? ghw * 0.95 : -ghw * 0.8;
      return [gx + gc * u - gs * v, gy + gs * u + gc * v];
    }); // each hand sits half beside the gun, wrapping the side nearest its arm, so fingers show at the edge
  // reload choreography for the support hand: strip, reach for the chest pouch, seat a fresh mag, rack; shotguns feed shell by shell
  const G2W = (u, v) => [gx + gc * u - gs * v, gy + gs * u + gc * v],
    mix = (A, B, t) => {
      t = clamp(t, 0, 1);
      t = t * t * (3 - 2 * t);
      return [lerp(A[0], B[0], t), lerp(A[1], B[1], t)];
    };
  const pouch = [lx + bc * 3 - bs * 11, ly + bs * 3 + bc * 11],
    GD = GUNS[gid] || {},
    MWL = RLWELL[gid] || [16, 0];
  let carry = null;
  if (p.reload > 0 && !p.npc) {
    const rt = clamp(1 - p.reload / (GD.perShell ? GD.reload : p.reloadMax || 1), 0, 1),
      grip = hands[1];
    if (GD.perShell) {
      const port = G2W(17, 4.5);
      let H;
      if (rt < 0.35) H = mix(port, pouch, rt / 0.35);
      else if (rt < 0.45) H = [pouch[0] + Math.sin(rt * 70) * 0.5, pouch[1]];
      else if (rt < 0.85) {
        H = mix(pouch, port, (rt - 0.45) / 0.4);
        carry = ['shell', H, 1];
      } else {
        H = mix(port, G2W(21, 2.5), (rt - 0.85) / 0.15);
        carry = ['shell', H, 0];
      }
      hands[1] = H;
    } else {
      const well = G2W(MWL[0], MWL[1] + 3.5),
        below = G2W(MWL[0], MWL[1] + 10),
        seat = G2W(MWL[0], MWL[1] + 2);
      let H;
      if (rt < 0.12) H = mix(grip, well, rt / 0.12);
      else if (rt < 0.4) H = mix(well, pouch, (rt - 0.12) / 0.28);
      else if (rt < 0.5) H = [pouch[0] + Math.sin(rt * 70) * 0.6, pouch[1]];
      else if (rt < 0.8) {
        H = mix(pouch, below, (rt - 0.5) / 0.3);
        carry = ['mag', H, 1];
      } else if (rt < 0.9) {
        H = mix(below, seat, (rt - 0.8) / 0.1);
        carry = ['mag', H, 0];
      } else H = mix(seat, grip, (rt - 0.9) / 0.1);
      hands[1] = H;
    }
  } else if (p.rackT > 0) {
    // charging handle, slide or bolt
    const k = 1 - p.rackT / 0.32,
      C = RLRACK[gid] || [
        [4, -2.5],
        [-3, -2.5],
      ],
      a0 = G2W(C[0][0], C[0][1]),
      a1 = G2W(C[1][0], C[1][1]);
    hands[1] =
      k < 0.3
        ? mix(hands[1], a0, k / 0.3)
        : k < 0.55
          ? mix(a0, a1, (k - 0.3) / 0.25)
          : mix(a1, hands[1], (k - 0.55) / 0.45);
  } else if (p.pumpT > 0 && p.pumpT < 0.24) {
    const k = Math.sin((1 - p.pumpT / 0.24) * Math.PI);
    hands[1] = G2W(pose.hands[1][0] - 10 * k, pose.hands[1][1]);
  }
  if (tk >= 0 && !(p.reload > 0)) {
    // the throw: the free hand comes off the gun, back past the shoulder, and through the way it is thrown
    const shx = lx + bc - bs * 14.5,
      shy = ly + bs + bc * 14.5,
      tc = Math.cos(p.throwA),
      ts = Math.sin(p.throwA),
      back = [shx - tc * 13 - bs * 4, shy - ts * 13 + bc * 4],
      out = [shx + tc * 27, shy + ts * 27],
      grip = hands[1];
    hands[1] =
      tk < 0.24
        ? mix(grip, back, tk / 0.24)
        : tk < 0.48
          ? mix(back, out, ((tk - 0.24) / 0.24) ** 1.7)
          : mix(out, grip, (tk - 0.48) / 0.52);
  }
  p.__th = hands[1]; // where the free hand is (the tests read it)
  setH(25);
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1,
      shx = lx + bc * 1 - bs * side * 14.5,
      shy = ly + bs * 1 + bc * side * 14.5,
      [hx, hy] = hands[i];
    const [ex, ey] = ik2(shx, shy, hx, hy, 18, 20, side);
    lineQ(
      shx,
      shy,
      ex,
      ey,
      9.6,
      st.sleeve[0] * ot[0],
      st.sleeve[1] * ot[1],
      st.sleeve[2] * ot[2],
      1,
      1,
      1,
      1,
      fl,
      R.h_upper
    );
    quad(
      R.h_elbow,
      ex,
      ey,
      Math.atan2(ey - shy, ex - shx),
      1.12,
      1.12,
      st.sleeve[0] * 0.9 * ot[0],
      st.sleeve[1] * 0.9 * ot[1],
      st.sleeve[2] * 0.9 * ot[2],
      1,
      0,
      0,
      0,
      fl
    );
    lineQ(
      ex,
      ey,
      hx,
      hy,
      7,
      st.sleeve[0] * 0.92 * ot[0],
      st.sleeve[1] * 0.92 * ot[1],
      st.sleeve[2] * 0.92 * ot[2],
      1,
      1,
      1,
      1,
      fl,
      R.h_fore
    );
  }
  const bs2 = look === 1 ? 1.06 : 1;
  setH(24);
  quad(
    R['hb' + look],
    lx,
    ly,
    ba,
    (1 - rp * 0.08) * breathe * bs2,
    (1 - rp * 0.1) * breathe * bs2,
    ot[0],
    ot[1],
    ot[2],
    1,
    1,
    1,
    1,
    fl
  );
  if (p.stains)
    for (const st2 of p.stains)
      quad(
        R.drop,
        lx + st2.u * bc - st2.v * bs,
        ly + st2.u * bs + st2.v * bc,
        st2.r,
        st2.s * 1.5,
        st2.s,
        st2.c || 0.4,
        0.03,
        0.03,
        st2.a || 0.9,
        0,
        0,
        0,
        0
      ); // blood that builds up on you through the night
  {
    const ax = lx - bc * 7,
      ay = ly - bs * 7;
    p.sc = p.sc || [
      { x: ax, y: ay },
      { x: ax, y: ay },
    ];
    const flut = Math.sin(GS.time * 11 + p.x * 0.01) * (1.5 + amp * 3);
    let px2 = ax,
      py2 = ay;
    for (let i = 0; i < 2; i++) {
      const q = p.sc[i],
        tx2 = px2 - bc * 6 - bs * flut * (i + 1) * 0.3,
        ty2 = py2 - bs * 6 + bc * flut * (i + 1) * 0.3;
      q.x += (tx2 - q.x) * 0.3;
      q.y += (ty2 - q.y) * 0.3;
      const dl = Math.hypot(q.x - px2, q.y - py2) || 1;
      if (dl > 7) {
        q.x = px2 + ((q.x - px2) / dl) * 7;
        q.y = py2 + ((q.y - py2) / dl) * 7;
      }
      setH(23 - i * 2);
      lineQ(px2, py2, q.x, q.y, 3.8 - i * 1, 0.3 * ot[0], 0.08, 0.06, 1, 0, 0, 0, fl, R.pixel);
      px2 = q.x;
      py2 = q.y;
    }
  }
  const magSc = gid === 'lmg' ? 1.7 : pis ? 1.05 : 1.35;
  if (carry && !carry[2]) {
    setH(25.6);
    if (carry[0] === 'mag')
      quad(R.mag, carry[1][0], carry[1][1], ga + Math.PI / 2, magSc, magSc, 1, 1, 1, 1, 0, 0, 0, fl);
    else quad(R.shell, carry[1][0], carry[1][1], ga, 1.5, 1.5, 1, 1, 1, 1, 0, 0, 0, fl);
  }
  // seen from above the hands wrap the grip and handguard from below: draw them under the gun so fingers show at its edges; only a hand racking the charging handle or slide sits on top
  const handOver = p.rackT > 0 && !(p.reload > 0);
  setH(25.8);
  hands.forEach(([hx, hy], i) => {
    if (!(handOver && i === 1)) quad(R[st.hand], hx, hy, ga, 0.9, 0.9, 1, 1, 1, 1, 1, 1, 1, fl);
  });
  setH(26);
  const gsc = pis ? 0.86 : 1;
  quad(R[GUNS[gid].reg], gx, gy, ga, gsc, gsc, ot[0], ot[1], ot[2], 1, E1, E1, E1, fl);
  if (handOver) {
    setH(27);
    quad(R[st.hand], hands[1][0], hands[1][1], ga, 0.9, 0.9, 1, 1, 1, 1, 1, 1, 1, fl);
  }
  if (carry && carry[2]) {
    setH(27.5);
    const cx = carry[1][0] + gc * 3.2,
      cy = carry[1][1] + gs * 3.2;
    if (carry[0] === 'mag') quad(R.mag, cx, cy, ga + 0.3, magSc, magSc, 1, 1, 1, 1, 0, 0, 0, fl);
    else quad(R.shell, cx, cy, ga, 1.5, 1.5, 1, 1, 1, 1, 0, 0, 0, fl);
  }
  const ha = ba + angDiff(ba, p.aimA) * 0.6 + (p.rk || 0) * 0.32 + tw * 0.6 + (hk ? Math.sin(T * 31) * 0.05 * hk : 0),
    hf = 2 + rp * 3 + low * 1.5, // the head goes forward in a roll, and droops when you are badly hurt
    hsc = 0.9 * (1 - rp * 0.06);
  setH(32);
  quad(R['hh' + look], lx + bc * hf + jx * 0.5, ly + bs * hf - 1 + jy * 0.5, ha, hsc, hsc, 1, 1, 1, 1, 1, 1, 1, fl);
  if (!GS.SHMODE && !dn && GS.state !== 'menu') {
    const sx = lx - bs * 8.5 - bc * 1.5,
      sy = ly + bc * 8.5 - bs * 1.5,
      g = 0.85 + 0.15 * Math.sin(GS.time * 2 + (p.x % 7)),
      c = p.npc ? [0.14, 0.65, 0.24] : CHEM.c;
    setH(31);
    quad(R.glow, sx, sy, 0, 0.2, 0.2, 0, 0, 0, 1, c[0] * g, c[1] * g, c[2] * g, 0);
    quad(R.pixel, sx, sy, ba, 0.62, 0.34, 0.4, 1, 0.5, 1, c[0] * 3.6 * g, c[1] * 3.6 * g, c[2] * 3.6 * g, 0);
  } // a chemlight taped to the shoulder: the living, at a glance, in the dark. Your people's green; yours blue, and it
  // lights the ground round you (render.js)
  GS.gA = 1;
}

/* ---------- The dead ---------- */
