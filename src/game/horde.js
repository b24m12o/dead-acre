/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The horde: on a horde night one huge pack of the dead comes in off the edge of the map as a single moving mass and
// drifts through the streets toward wherever you are, at a walk. You can see it coming on the radar and pick where to
// meet it. The moment it has you (it sees you up close, or you fire into it), the whole mass turns and runs you down,
// and it doesn't let go. It flows like water: one shared route for all of it, spreading into the side streets when
// the main one clogs. Kill every last one and the convoy drops supplies.
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { $ } from '../core/errors.js';
import { TAU, clamp, d2, pick, rand, angDiff } from '../core/util.js';
import { LAYOUT, MH, MW, TILE, WH, WW, grid } from '../world/map.js';
import { dijk, flow } from '../world/nav.js';
import { MUS } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { radio } from '../audio/radio.js';
import { makeElite, makeEnemy } from '../actors/enemies.js';
import { flashLight, shake } from '../render/effects.js';
import { dropCrate } from './combat.js';
import { bump } from './challenges.js';
import { bark, heroSay } from '../audio/barks.js';
import { HORDE_J } from './route.js';
import { spawnRing } from './waves.js';

GS.horde = null;
// the small one of the campaign's second night: this many (0: tonight's isn't it)
export const smallHorde = w => (GS.RUN && GS.RUN.journey && !GS.RUN.hm && HORDE_J[w] > 1 ? HORDE_J[w] : 0);
export const hordeSize = w =>
  smallHorde(w)
    ? smallHorde(w)
    : GS.RUN && GS.RUN.hm
      ? Math.min(400, 130 + 34 * w) // Horde Mode: bigger every wave, to a cap the frame rate can carry
      : Math.round(w <= 4 ? 200 : w <= 8 ? 250 : w <= 12 ? 300 : 340);
const DIRS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
const dirName = a => DIRS[Math.round((((a % TAU) + TAU) % TAU) / (TAU / 8)) % 8];
// where it comes in: open ground near the map's edge that connects to you, as far from you as the map allows
function entry(away) {
  const P = GS.P;
  let best = null,
    bd = -1;
  for (let k = 0; k < 160; k++) {
    const side = k % 4,
      u = rand(0.1, 0.9),
      tx = side === 0 ? 3 : side === 1 ? MW - 4 : Math.floor(u * MW),
      ty = side === 2 ? 3 : side === 3 ? MH - 4 : Math.floor(u * MH),
      i = ty * MW + tx;
    if (grid[i] || !(flow[i] < 65535)) continue;
    const x = (tx + 0.5) * TILE,
      y = (ty + 0.5) * TILE,
      d =
        d2(x, y, P.x, P.y) *
        rand(0.8, 1) *
        (away && Math.abs(angDiff(Math.atan2(y - P.y, x - P.x), away)) < 1.6 ? 0.05 : 1); // a second column comes from another side
    if (d > bd) {
      bd = d;
      best = [x, y];
    }
  }
  return best || [clamp(P.x + 1400 * GK, 4 * TILE, WW - 4 * TILE), clamp(P.y, 4 * TILE, WH - 4 * TILE)];
}
// the point it is walking to, and the shared route there (crowd-aware, so it fans out round a clog)
const newLure = () => ({ x: 0, y: 0, alarm: 1e9, horde: true, flow: new Uint16Array(MW * MH) });
function aim(H, x, y, L = H.lure) {
  const tx = clamp(Math.floor(x / TILE), 1, MW - 2),
    ty = clamp(Math.floor(y / TILE), 1, MH - 2),
    seeds = [];
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) if (!grid[(ty + j) * MW + tx + i]) seeds.push((ty + j) * MW + tx + i);
  if (!seeds.length) return;
  L.x = (tx + 0.5) * TILE;
  L.y = (ty + 0.5) * TILE;
  dijk(L.flow, seeds, true);
}
// roaming, it doesn't walk straight onto you: its route runs past you, a block or so to one side, closer each time
function pass(H) {
  const a = Math.atan2(H.y - GS.P.y, H.x - GS.P.x) + (H.side * Math.PI) / 2,
    off = Math.max(120, 420 - H.roamT * 4);
  aim(H, GS.P.x + Math.cos(a) * off, GS.P.y + Math.sin(a) * off);
}
// finale: the last night's evac. The rotors are the loudest thing in the county, and every one of the dead comes
// for the landing zone at once, from two sides, running: no roaming, no gathering, just the flood
export function planHorde(finale = false) {
  const n = Math.round(finale ? Math.min(400, 340 + 12 * (GS.RUN.inf || 0)) : hordeSize(GS.wave));
  GS.horde = {
    n,
    finale,
    small: !finale && !!smallHorde(GS.wave),
    spawned: 0,
    killed: 0,
    alert: false,
    startT: finale ? 6 : GS.RUN.hm ? (GS.wave === 1 ? 25 : 4) : smallHorde(GS.wave) ? 9 : 14, // the first wave of Horde Mode gives you time to lay the kit; after that the next one is already on its way
    roamT: 0,
    reT: 0,
    growlT: 2,
    done: false,
    x: 0,
    y: 0,
  };
  GS.horde.lure = newLure();
}
function arrive(H) {
  H.arriveT = GS.time;
  {
    const up = GS.buddies.filter(b => !(b.down > 0));
    if (up.length) bark(pick(up), 'hear', 1.2); // far off yet: they hear it before anyone sees it
  }
  // (the small one comes from down the street, not in off the map's edge: it's on you while you're still talking about it)
  const [x, y] = H.small ? spawnRing(1050 / GK, 1350 / GK) : entry();
  H.x = x;
  H.y = y;
  H.a = Math.atan2(y - GS.P.y, x - GS.P.x);
  H.ents = [[x, y]];
  if (H.finale || (GS.RUN.hm ? GS.wave >= 5 : GS.wave >= 11)) {
    const e2 = entry(H.a);
    H.ents.push(e2);
    H.a2 = Math.atan2(e2[1] - GS.P.y, e2[0] - GS.P.x);
  } // late hordes split: two masses from two sides, meeting on you
  if (LAYOUT === 'bridge') {
    const ends = [
        [3.5 * TILE, 30.5 * TILE],
        [(MW - 3.5) * TILE, 30.5 * TILE],
      ].filter(P => Math.hypot(P[0] - GS.P.x, P[1] - GS.P.y) > 700 * GK), // never on top of you: an end you're holding is out
      W = ends[0] || [GS.P.x < WW / 2 ? (MW - 3.5) * TILE : 3.5 * TILE, 30.5 * TILE],
      E = ends[1] || W;
    H.ents = ends.length > 1 ? [W, E] : [W]; // holding one end: they all come from the other
    [H.x, H.y] = W;
    H.a = Math.atan2(W[1] - GS.P.y, W[0] - GS.P.x);
    H.a2 = Math.atan2(E[1] - GS.P.y, E[0] - GS.P.x);
    H.bridge = ends.length > 1;
  } // at Mill River they come along Route 9 from both ends, and the bridge is the only way over the water
  H.gather = H.ents.map(([ex, ey]) => {
    const L = newLure();
    aim(H, ex, ey, L);
    return L;
  }); // it masses at the edge of the map first, then moves off all together
  H.side = Math.random() < 0.5 ? -1 : 1;
  if (H.finale) {
    H.alert = H.moving = true;
    showStreak(
      'Every one of them',
      `${H.n} of the dead heard the rotors · from the ${dirName(H.a)} and the ${dirName(H.a2)} · hold the landing zone`,
      true
    );
    radio('Nine, big group breaking through on your ' + dirName(H.a) + ' side. Find a choke point.');
    sfx.rumble(GS.P.x + Math.cos(H.a) * 500, GS.P.y + Math.sin(H.a) * 500);
    shake(0.18);
    MUS.sting = true;
    MUS.floor = 0.95;
    MUS.floorT = GS.time + 60;
    hordeBox(true);
    return;
  } // the finale doesn't roam: it comes straight in, running
  showStreak(
    H.bridge ? 'Both ends of the bridge' : H.small ? 'A small horde' : 'Horde',
    H.bridge
      ? `${H.n} of them on Route 9, from the west and the east · the bridge is the only way over the river`
      : `${H.n} of them, coming in from the ${dirName(H.a)}${H.ents.length > 1 ? ` and the ${dirName(H.a2)}` : ''} · watch the radar and pick your ground`,
    true
  );
  radio('Nine, big group breaking through on your ' + dirName(H.a) + ' side. Find a choke point.'); // a line Reyes has voiced
  sfx.rumble(GS.P.x + Math.cos(H.a) * 500, GS.P.y + Math.sin(H.a) * 500);
  shake(0.1);
  MUS.floor = 0.6;
  MUS.floorT = GS.time + 14;
  hordeBox(true);
}
function alertAll(H) {
  if (!H.alert) heroSay('horde', 0.6);
  H.alert = true;
  for (const e of GS.enemies)
    if (e.horde && !e.dead) {
      if (e.lure && e.lure.horde) e.lure = null;
      e.aw = Math.max(e.aw || 0, 6);
      sprint(e);
    }
  showStreak('It has you', 'The whole horde is coming · keep moving, pick a choke point', true);
  MUS.sting = true;
  MUS.floor = 0.9;
  MUS.floorT = GS.time + 30;
  sfx.rumble(H.x, H.y);
}
function member(H) {
  const gi = H.spawned % H.ents.length,
    [ex, ey] = H.ents[gi],
    x = ex + rand(-40, 40) * GK,
    y = ey + rand(-40, 40) * GK,
    brute = (GS.RUN.hm ? GS.wave >= 3 : GS.wave >= 8) && H.spawned % 40 === 20, // later hordes carry brutes in them
    e = makeEnemy(brute ? 'beetle' : 'skitter', x, y);
  e.gi = gi; // which mass it walked in with: it gathers with them
  if (!brute && GS.wave >= 5 && Math.random() < 0.04) makeElite(e);
  if (brute) {
    e.emerge = 1;
    e.horde = true;
    if (H.alert) e.aw = 6;
    else e.lure = H.moving ? H.lure : H.gather[gi];
    return e;
  }
  e.emerge = 1;
  e.horde = true;
  e.hp *= GS.RUN.hm ? 0.8 + 0.05 * GS.wave : H.small ? 0.7 : 0.8;
  e.maxHp = e.hp;
  e.dmg *= GS.RUN.hm ? 1 + 0.05 * GS.wave : 0.9; // one of a horde goes down a little easier than a lone one: it is the mass that kills you
  if (H.alert) {
    e.aw = 6;
    sprint(e);
  } else e.lure = H.moving ? H.lure : H.gather[gi];
  return e;
}
// once it has you, every one of them sprints: the horde arrives as one wall, not a straggling line
// (the small one's come half of them running, half at a quick walk: it strings out, and you can fight it in pieces)
function sprint(e) {
  if (GS.horde && GS.horde.small && !e.run && (e.id || 0) % 2) {
    e.sp *= rand(1.35, 1.6);
    return;
  }
  if (!e.run) {
    e.run = true;
    e.sp *= 2.05;
  }
  e.sp *= rand(0.95, 1.08) * (GS.RUN.hm ? 1 + 0.015 * GS.wave : 1);
}
const CHAIN_GAP = 2.5; // seconds between kills before the chain breaks
const CHAIN_CALL = { 25: 'Twenty-five', 50: 'Fifty', 100: 'A hundred', 150: 'A hundred and fifty', 200: 'Two hundred' };
export function hordeKilled(e, src) {
  const H = GS.horde;
  if (!H || !e.horde) return;
  H.killed++;
  // how it went: fire, the wire, blasts, and the kill chain while the mass is on you
  if (src === 'fire') H.fire = (H.fire || 0) + 1;
  else if (src === 'wire') H.wire = (H.wire || 0) + 1;
  else if (src === 'boom' || src === 'shell' || src === 'frag') H.boom = (H.boom || 0) + 1;
  H.chain = GS.time - (H.lastK ?? -9) < CHAIN_GAP ? (H.chain || 0) + 1 : 1;
  H.lastK = GS.time;
  H.best = Math.max(H.best || 0, H.chain);
  if (CHAIN_CALL[H.chain]) {
    showStreak(`${H.chain} chain`, `${CHAIN_CALL[H.chain]} without a breath · keep it going`);
    sfx.streak && sfx.streak();
  }
  GS.score += Math.min(50, H.chain) * 2; // the chain pays: every kill in it is worth more
  if (H.killed >= H.n && !H.done) {
    H.done = true;
    bump('hordes');
    statMaxH('hordeBest', H.best);
    const pay = Math.round(H.n / 4),
      secs = Math.round(GS.time - (H.arriveT || GS.time)),
      bits = [
        `${H.n} killed in ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`,
        H.fire ? `${H.fire} by fire` : '',
        H.wire ? `${H.wire} on the wire` : '',
        H.boom ? `${H.boom} in blasts` : '',
        H.blast >= 5 ? `biggest blast ${H.blast}` : '',
        `best chain ${H.best}`,
        `+${pay} scrap`,
      ].filter(Boolean);
    GS.runSeeds += pay;
    // the last one falls in slow motion
    GS.slowmo = 1.6;
    GS.hitstop = Math.max(GS.hitstop, 0.12);
    flashLight(e.x, e.y, 260, [1.4, 1.1, 0.8], 0.6);
    shake(0.25);
    if (H.finale) {
      GS.runSeeds += pay; // the last stand pays double
      GS.later.push({ t: 0.9, fn: () => showStreak('Not one of them left', bits.join(' · '), true) });
    } else {
      GS.later.push({ t: 0.9, fn: () => showStreak('Horde down', bits.join(' · '), true) });
      GS.later.push({
        t: 1.2,
        fn: () => radio('Supply crate down. Ammo and gear inside, no gun. Grab it while it is quiet.'),
      });
      GS.later.push({ t: 1.4, fn: () => dropCrate() });
    }
    hordeBox(false);
  }
}
// biggest single blast tonight (explode tells us after each one)
export function hordeBlast(n) {
  if (GS.horde && !GS.horde.done) GS.horde.blast = Math.max(GS.horde.blast || 0, n);
}
function statMaxH(k, v) {
  GS.meta.stats = GS.meta.stats || {};
  GS.meta.stats[k] = Math.max(GS.meta.stats[k] || 0, v);
}
// Enter while the horde is still on its way: no more waiting, it walks in now (lay the traps in the fight, or not at all)
export function callHorde() {
  const H = GS.horde;
  if (!H || H.done || H.finale || !(H.startT > 1) || !GS.nightLive || GS.nightDone || GS.state !== 'play') return false;
  H.startT = 0.8;
  return true;
}
// it's still out there: the night can't end until it is dead
export const hordeLive = () => !!(GS.horde && !GS.horde.done);
export function tickHorde(dt) {
  const H = GS.horde;
  if (!H || H.done || GS.state !== 'play') return;
  if (H.startT > 0) {
    H.startT -= dt;
    if (H.startT <= 0) arrive(H);
    return;
  }
  // it walks in off the edge as a column, two dozen a second, packed close
  if (H.spawned < H.n) {
    H.acc = (H.acc || 0) + dt * 40;
    while (H.acc >= 1 && H.spawned < H.n) {
      H.acc--;
      H.spawned++;
      member(H);
    }
  } else if (!H.moving) {
    H.moving = true;
    for (const e of GS.enemies) if (e.horde && !e.dead && e.lure && e.lure.horde) e.lure = H.lure;
    pass(H);
    H.reT = 10;
    sfx.rumble(H.x, H.y);
  } // all of it is here: it moves off
  let m = 0;
  const G = H.ents.map(() => ({ x: 0, y: 0, n: 0, pts: [] }));
  for (const e of GS.enemies)
    if (e.horde && !e.dead) {
      m++;
      if (!(e.aw > 0) || !H.moving) G[Math.min(G.length - 1, e.gi || 0)].pts.push(e); // the ones still with their mass: a few peeled off after you don't drag the marker
      if (H.alert) e.aw = Math.max(e.aw || 0, 3);
      else if (!e.lure && !(e.aw > 0))
        e.lure = H.moving ? H.lure : H.gather[e.gi || 0]; // a clock rang out and stopped: back on the route
      else if (!(e.lure && e.lure.horde) && e.aw > 0) H.woke = (H.woke || 0) + 1; // a shot or a glimpse of you pulled this one off the route
    }
  if (!m && H.spawned >= H.n && H.moving) {
    H.done = true;
    return;
  } // every one of it gone, not all by your hand (one that ran off when its boss fell, one gone back underground): over
  massAt(H, G, dt); // where each mass is now: the middle of its main body
  if (!H.alert && H.moving) {
    H.roamT += dt;
    H.reT -= dt;
    if (H.lure.heard) {
      const h = H.lure.heard;
      H.lure.heard = null;
      if (H.reT < 7) {
        H.reT = 10;
        aim(H, h.x + rand(-90, 90) * GK, h.y + rand(-90, 90) * GK);
      }
    } // a shot it hears: the whole mass turns toward it, still at a walk
    if (H.reT <= 0) {
      H.reT = 10;
      pass(H);
    } // it follows the scent: every ten seconds the route bends toward where you are now, to pass you close by
    if (H.roamT > (H.small ? 5 : GS.RUN.hm ? 12 : 80)) alertAll(H); // in Horde Mode it doesn't search long: it comes
    H.growlT -= dt;
    if (H.growlT <= 0 && m) {
      H.growlT = rand(1.2, 2.4);
      const e = pick(GS.enemies.filter(e => e.horde && !e.dead));
      if (e) sfx.groan(e.x, e.y);
    } // you hear it before you see it
  }
  if (!H.alert && (H.woke || 0) >= 3) alertAll(H); // three of them have you: it all comes
  H.woke = 0;
  hordeBox(true);
}
// The middle of each mass, from the bulk of it: the mean, then again over the ones near that mean, so stragglers and
// the odd one cut off down a side street don't pull it about. The point the marker shows is eased toward it, so the label
// glides with the mass instead of jittering as zombies fall, spawn and shuffle. Two masses are two markers until they meet.
function massAt(H, G, dt) {
  const prev = H.grp || [];
  H.grp = G.map((g, i) => {
    const P = g.pts;
    if (!P.length) return { n: 0, x: 0, y: 0 };
    let x = 0,
      y = 0;
    for (const e of P) {
      x += e.x;
      y += e.y;
    }
    x /= P.length;
    y /= P.length;
    for (let it = 0; it < 2; it++) {
      const r = it ? 260 : 420;
      let sx = 0,
        sy = 0,
        k = 0;
      for (const e of P)
        if (d2(e.x, e.y, x, y) < r * r) {
          sx += e.x;
          sy += e.y;
          k++;
        }
      if (k >= Math.max(3, P.length * 0.25)) {
        x = sx / k;
        y = sy / k;
      }
    }
    const o = prev[i];
    if (o && o.n) {
      const f = Math.min(1, dt * 1.6);
      return { n: P.length, x, y, sx: o.sx + (x - o.sx) * f, sy: o.sy + (y - o.sy) * f };
    }
    return { n: P.length, x, y, sx: x, sy: y };
  });
  let big = null;
  for (const g of H.grp) if (g.n && (!big || g.n > big.n)) big = g;
  if (big) {
    H.x = big.x;
    H.y = big.y;
  } // the route and the rumble go by the bigger mass
  if (
    H.grp.length > 1 &&
    H.grp[0].n &&
    H.grp[1].n &&
    d2(H.grp[0].sx, H.grp[0].sy, H.grp[1].sx, H.grp[1].sy) < (380 * GK) ** 2
  ) {
    const [a, b] = H.grp,
      n = a.n + b.n;
    a.sx = (a.sx * a.n + b.sx * b.n) / n;
    a.sy = (a.sy * a.n + b.sy * b.n) / n;
    a.n = n;
    b.n = 0;
  } // met up: one mass, one marker
}
// where to put a HORDE marker: each mass big enough to matter
export function hordeMasses() {
  const H = GS.horde;
  if (!H || !H.grp) return [];
  const tot = H.grp.reduce((a, g) => a + (g.n || 0), 0);
  return H.grp.filter(g => g.n >= Math.max(6, tot * 0.15));
}
export function endHorde() {
  GS.horde = null;
  hordeBox(false);
}
// the counter under the night plate
function hordeBox(on) {
  const el = $('hordeBox');
  if (!el) return;
  const H = GS.horde;
  if (!on || !H || H.startT > 0 || (GS.evac && GS.evac.ride)) {
    el.hidden = true; // (on the ride out the count means nothing: you're leaving them)
    return;
  }
  el.hidden = false;
  const left = H.n - H.killed,
    live = H.chain > 1 && GS.time - H.lastK < CHAIN_GAP,
    t = `${left} left` + (live ? ` · chain ${H.chain}` : '');
  if (el.dataset.t !== t) {
    el.dataset.t = t;
    $('hordeN').textContent = t;
    $('hordeFill').style.transform = `scaleX(${left / H.n})`;
  }
  el.classList.toggle('alert', H.alert);
}
