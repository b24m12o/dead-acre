/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { insideShove } from './inside.js';
import { roofStop } from '../world/roofs.js';
import { GK } from '../core/scale.js';
import { heroSay } from '../audio/barks.js';
import { GS } from '../core/gs.js';
import { TAU, angDiff, clamp, d2, rand } from '../core/util.js';
import { GUNS, HEROES, HERO_TRAIT } from './arsenal.js';
import { ZOOM } from '../render/sprites.js';
import { thrown } from '../render/draw-player.js';
import { R } from '../render/atlas.js';
import { los, query } from '../world/nav.js';
import { noise, playS, spat, thr } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { S, cam, magSize } from './state.js';
import { dust, floatText, shake } from '../render/effects.js';
import { explode, quietKill, quietTarget, releaseGrab, shoveEnemy } from './combat.js';
import { showStreak } from '../ui/callouts.js';
import { saveMeta } from '../core/settings.js';
import { chalDone } from './challenges.js';
import { mouse, moveInput } from '../core/input.js';
import { makeNoise } from './noise.js';
export const AB_DEF = {
  ranger: {
    name: 'Mortar strike',
    ico: 'mortar', // its icon on the skill picks (src/ui/perk-icons.js)
    upShort: 'Mortar strike: 2 more rounds, 20% more damage',
    cd: 26,
    desc: 'Calls three mortar rounds onto the cursor. They land after a second and a half.',
    up: 'Mortar strike fires 2 more rounds and hits 20% harder.',
    cdName: 'Field Radio', // the two ability upgrades, named for what each hero would actually carry
    upName: 'Heavier Load',
  },
  breacher: {
    name: 'Flashbang',
    ico: 'flashbang', // its icon on the skill picks (src/ui/perk-icons.js)
    upShort: 'Flashbang: 25% wider, stuns 1 s longer',
    cd: 20,
    desc: 'Throws a big flashbang at the cursor. Everything near it is stunned for 2.5 s.',
    up: 'Flashbang reaches 25% wider and stuns 1 s longer.',
    cdName: 'Bandolier', // spare bangs on the belt
    upName: 'Nine-Banger', // the multi-blast stun grenade police teams use
  },
  grenadier: {
    name: 'Fan the hammer',
    ico: 'fan', // its icon on the skill picks (src/ui/perk-icons.js)
    upShort: 'Fan the hammer: 3 more shots',
    cd: 16,
    desc: 'Six fast revolver shots at everything in front of you, no ammo used.',
    up: 'Fan the hammer fires 3 more shots.',
    cdName: 'Quick Draw',
    upName: 'Two-Gun Rig', // a second revolver on the other hip
  },
};
// each character's second ability, bought in your kit (the setup screen) once you have lived to night 5, and picked there
export const AB_B = {
  ranger: {
    name: 'Claymore',
    ico: 'claymore', // its icon on the skill picks (src/ui/perk-icons.js)
    upShort: 'Claymores: 25% wider blast, carry one more',
    cd: 16,
    desc: 'Plants a claymore at your feet, facing your aim. It blows when the dead walk into its front.',
    up: 'Claymores blast 25% wider and you can keep one more set.',
    cdName: 'Spare Charges',
    upName: 'Shaped Charges',
  },
  breacher: {
    name: 'Road flare',
    ico: 'flare', // its icon on the skill picks (src/ui/perk-icons.js)
    upShort: 'Flares burn 4 s longer and pull from further',
    cd: 22,
    desc: 'Throws a road flare. For 8 s every zombie that sees it goes to it, and any that crowd it catch fire.',
    up: 'Flares burn 4 s longer and draw them from further off.',
    cdName: 'Flare Box',
    upName: 'Highway Flares',
  },
  grenadier: {
    name: 'Dynamite',
    ico: 'dynamite', // its icon on the skill picks (src/ui/perk-icons.js)
    upShort: 'Dynamite: 25% wider blast, 20% more damage',
    cd: 18,
    desc: 'Lobs a lit bundle of dynamite at the cursor. It goes off a second later, wide and hard.',
    up: 'Dynamite blasts 25% wider and hits 20% harder.',
    cdName: 'Short Fuses',
    upName: 'Bigger Bundles',
  },
};
// the six E abilities the Soldier can take (the Deputy's and the Gunslinger's came to him with them): whose it was
// and whether it was their second (how it's thrown, below), and the challenge that opens it. The flashbang is yours
// from the start; the mortar strike, the best of them, comes late: five bosses down
export const ABILITIES = {
  flash: { h: 'breacher', b: false },
  flare: { h: 'breacher', b: true, req: 'trap50' },
  dyn: { h: 'grenadier', b: true, req: 'cars50' },
  claymore: { h: 'ranger', b: true, req: 'shotgun300' },
  rapid: {
    h: 'grenadier',
    b: false,
    req: 'heads250',
    name: 'Rapid fire',
    desc: 'Six fast shots from the hip at everything in front of you, no ammo used.',
    upShort: 'Rapid fire: 3 more shots',
    up: 'Rapid fire fires 3 more shots.',
    upName: 'Hair Trigger',
  },
  mortar: { h: 'ranger', b: false, req: 'boss5' },
};
export const AB_IDS = Object.keys(ABILITIES);
export const abDef = id => {
  const A = ABILITIES[id] || ABILITIES.flash,
    D = (A.b ? AB_B : AB_DEF)[A.h];
  return A.name ? { ...D, name: A.name, desc: A.desc, upShort: A.upShort, up: A.up, upName: A.upName } : D;
};
// open: its challenge done (or the claymore, bought back when it was the Soldier's second)
export const abOpen = id => {
  const A = ABILITIES[id];
  return !!A && (!A.req || chalDone(A.req) || (id === 'claymore' && !!(GS.meta.abOwn && GS.meta.abOwn.ranger)));
};
export const abPicked = () => (GS.meta.ab && abOpen(GS.meta.ab) ? GS.meta.ab : 'flash');
export const AB = () => abDef((GS.RUN && GS.RUN.ab) || abPicked()),
  abCd = () => AB().cd * S.abCd;
// under a roof a throw only leaves by a doorway (roofs.js): against the wall it drops there, and you are told why
const underRoof = (tx, ty) => {
  const st = roofStop(GS.P.x, GS.P.y, tx, ty);
  if (st && thr('roofway', 1500)) floatText(GS.P.x, GS.P.y - 44, 'The roof is in the way', '#cfd6d9', 13);
  return st || [tx, ty];
};
const lob = (a, dl, max, extra) => {
  thrown(GS.P, a);
  const d = Math.min(dl, max * GK),
    [tx, ty] = underRoof(GS.P.x + Math.cos(a) * d, GS.P.y + Math.sin(a) * d);
  GS.bangs.push(
    Object.assign(
      {
        x0: GS.P.x,
        y0: GS.P.y,
        x: GS.P.x,
        y: GS.P.y,
        tx,
        ty,
        t: 0,
        dur: clamp(d / (520 * GK), 0.25, 0.6),
        z: 0,
        spin: rand(0, TAU),
      },
      extra
    )
  );
  sfx.swap();
};
export function useAbility() {
  if (GS.state !== 'play' || !GS.P || GS.P.hp <= 0 || (GS.RUN.tut && !GS.RUN.tut.abOk)) return; // in training only once it is taught
  if (GS.P.abT > 0) {
    if (thr('abno', 500)) {
      sfx.dry();
      floatText(GS.P.x, GS.P.y - 44, `${AB().name} in ${Math.ceil(GS.P.abT)} s`, '#cfd6d9', 13);
    }
    return;
  }
  const cwx = cam.x + mouse.x / ZOOM,
    cwy = cam.y + mouse.y / ZOOM,
    a = Math.atan2(cwy - GS.P.y, cwx - GS.P.x),
    dl = Math.hypot(cwx - GS.P.x, cwy - GS.P.y),
    AA = ABILITIES[GS.RUN.ab] || ABILITIES.flash,
    h = AA.h; // (thrown as its old owner threw it)
  if (AA.b) {
    if (h === 'ranger') {
      GS.mines = GS.mines || [];
      while (GS.mines.length >= 2 + S.abLv) GS.mines.shift();
      GS.mines.push({ x: GS.P.x + Math.cos(a) * 20 * GK, y: GS.P.y + Math.sin(a) * 20 * GK, a, arm: 0.7 });
      sfx.swap();
      floatText(GS.P.x, GS.P.y - 44, 'Claymore set', '#cfe0b0', 14);
    } else if (h === 'breacher') lob(a, dl, 460, { fuse: 0, flare: true });
    else lob(a, dl, 400, { fuse: 1.1, dyn: true });
    GS.P.abT = abCd();
    if (GS.RUN.metrics) GS.RUN.metrics.abilities = (GS.RUN.metrics.abilities || 0) + 1;
    return;
  }
  if (h === 'breacher') {
    const d = Math.min(dl, 420 * GK),
      [tx, ty] = underRoof(GS.P.x + Math.cos(a) * d, GS.P.y + Math.sin(a) * d);
    thrown(GS.P, a);
    GS.bangs.push({
      x0: GS.P.x,
      y0: GS.P.y,
      x: GS.P.x,
      y: GS.P.y,
      tx,
      ty,
      t: 0,
      dur: clamp(d / (520 * GK), 0.25, 0.6),
      z: 0,
      spin: rand(0, TAU),
      fuse: 0.35,
      big: true,
    });
    sfx.swap();
  } else if (h === 'grenadier') {
    const n = 6 + 3 * S.abLv;
    for (let i = 0; i < n; i++) GS.later.push({ t: i * 0.065, fn: () => fanShot(a) });
  } else {
    const d = Math.min(dl, 560 * GK),
      tx = GS.P.x + Math.cos(a) * d,
      ty = GS.P.y + Math.sin(a) * d,
      n = 3 + 2 * S.abLv;
    sfx.radio(GS.P.x, GS.P.y);
    floatText(GS.P.x, GS.P.y - 44, 'Fire mission', '#bff4ff', 15);
    GS.warns.push({ t: 0, k: 'friend', x: tx, y: ty, r: 130 * GK, dur: 1.5 + (n - 1) * 0.42, owner: null });
    for (let i = 0; i < n; i++) {
      const ox = i ? rand(-35, 35) * GK : 0,
        oy = i ? rand(-35, 35) * GK : 0;
      GS.later.push({
        t: 1.5 + i * 0.42 - 0.6,
        fn: () => {
          if (GS.state === 'play') noise(0.6, 0.05, 2600, 700, 'bandpass', 0, spat(tx + ox, ty + oy));
        },
      });
      GS.later.push({
        t: 1.5 + i * 0.42,
        fn: () => {
          if (GS.state !== 'play') return;
          explode(tx + ox, ty + oy, 95, (60 + 12 * GS.wave) * (1 + 0.2 * S.abLv) * (0.5 + 0.5 * S.dmg), false);
        },
      });
    }
  } // a whistle, then the round
  GS.P.abT = abCd();
  if (GS.RUN.metrics) GS.RUN.metrics.abilities = (GS.RUN.metrics.abilities || 0) + 1;
}
function fanShot(a0) {
  // from the hip: each shot snaps to the next zombie in front of you
  if (GS.state !== 'play' || !GS.P) return;
  let tg = null,
    bd = 1e12;
  const used = (GS.P.__fan = GS.P.__fan && GS.time - GS.P.__fanT < 1 ? GS.P.__fan : []);
  GS.P.__fanT = GS.time;
  query(GS.P.x, GS.P.y, 520 * GK, e => {
    if (e.dead || e.emerge < 1) return;
    const ea = Math.atan2(e.y - GS.P.y, e.x - GS.P.x);
    if (Math.abs(angDiff(a0, ea)) > 0.62) return;
    const dd = d2(GS.P.x, GS.P.y, e.x, e.y) * (used.includes(e.id) ? 4 : 1);
    if (dd < bd && los(GS.P.x, GS.P.y, e.x, e.y)) {
      bd = dd;
      tg = e;
    }
  });
  const a = tg ? Math.atan2(tg.y - GS.P.y, tg.x - GS.P.x) + rand(-0.03, 0.03) : a0 + rand(-0.25, 0.25);
  if (tg) used.push(tg.id);
  const G = GUNS.pistol,
    c = Math.cos(a),
    sn = Math.sin(a),
    dm = G.dmg * S.dmg * 1.25 * 2.2;
  GS.pbullets.push({
    x: GS.P.x + c * 14 * GK,
    y: GS.P.y + sn * 14 * GK,
    sx: GS.P.x + c * 14 * GK,
    sy: GS.P.y + sn * 14 * GK,
    mz: G.muzzle - 14 * GK,
    vx: c * G.speed,
    vy: sn * G.speed,
    life: G.life + G.muzzle / G.speed,
    dmg: dm,
    pierce: 1 + S.pierce,
    fall: 0.85,
    ap: 0,
    fam: 'pistol',
    gun: 'pistol',
    bounce: S.bounce,
    hits: [],
    kb: 1.3,
    noAmb: true,
  });
  GS.flashes.push({
    x: GS.P.x + c * (GUNS[GS.P.gun].muzzle || 40),
    y: GS.P.y + sn * (GUNS[GS.P.gun].muzzle || 40),
    rot: a,
    life: 0.05,
    max: 0.05,
    reg: R.mf_pistol,
    fs: 1,
  });
  playS('pistol', 0.5, rand(0.95, 1.1), 0, 0.15);
  GS.P.recoil = 5;
  GS.P.aimA = a;
  shake(0.03);
  makeNoise(GS.P.x, GS.P.y, 700);
}
// the shove (V): a cone in front of you, a short reach, a little over a second between shoves. It works mid-reload
// without spoiling it, holds your fire a moment, and makes no more noise than a grunt. Not mid-roll, not on the
// truck or in the chopper. Returns how many it caught
export const SHOVE = { cd: 1.2, reach: 78 * GK, half: (70 * Math.PI) / 180, hold: 0.25, land: 0.2 }; // land: the foot out (the kick's recording at its pace)
export const shoveCd = () => SHOVE.cd * (GS.RUN && GS.RUN.hero === 'breacher' ? HERO_TRAIT.riot.cd : 1); // the Deputy's comes back sooner
// the Gunslinger's roll: the revolver or the SMG in his hands comes out of it loaded
function rollLoad(P) {
  if (!HERO_TRAIT.rollLoad || !GS.RUN || GS.RUN.hero !== 'grenadier') return;
  const g = P.gun,
    G = GUNS[g],
    n = magSize(g);
  if (!G || G.fam !== HEROES.grenadier.spec || P.mag[g] >= n) return;
  const take = G.ammo ? Math.min(n - P.mag[g], P.ammo[G.ammo] || 0) : n - P.mag[g];
  if (take <= 0) return;
  P.mag[g] += take;
  if (G.ammo) P.ammo[G.ammo] -= take;
  P.reload = 0;
  GS.later.push({ t: 0.16, fn: () => GS.P === P && GS.state === 'play' && sfx.reloadEnd(P) }); // as he comes up out of it
  if (GS.RUN.metrics) GS.RUN.metrics.rollLoads = (GS.RUN.metrics.rollLoads || 0) + 1;
}
// the shove is a kick (fig3d.js KICK): pressed, the knee comes up and you tear free of a grab at once; the foot lands
// when it's out (SHOVE.land later), on whatever is in front of you then. Returns how many are in its reach as you
// press (the landing says how many it caught: landShove)
const inShove = (P, a) => {
  const hit = [];
  for (const e of GS.enemies) {
    if (e.dead) continue;
    const dx = e.x - P.x,
      dy = e.y - P.y,
      d = Math.hypot(dx, dy);
    if (
      d > SHOVE.reach + (e.r || 14 * GK) ||
      (d > 24 * GK && Math.abs(angDiff(a, Math.atan2(dy, dx))) > SHOVE.half) // (one right on you is caught whichever side it's on)
    )
      continue;
    hit.push([e, dx || Math.cos(a), dy || Math.sin(a), d]);
  }
  return hit;
};
export function tryShove() {
  const P = GS.P;
  if (GS.state !== 'play' || !P || P.ride || !(P.hp > 0) || P.dashT > 0 || (P.shoveCd || 0) > 0) return -1;
  if (P.held) releaseGrab(1.4); // a shove tears you free of a grab
  P.shoveCd = shoveCd();
  P.shoveT = SHOVE.hold;
  P.kickT0 = GS.time; // (the kick: fig3d.js)
  P.kickA = P.aimA;
  P.kickPend = SHOVE.land;
  sfx.grunt(P.x, P.y);
  return inShove(P, P.aimA).length;
}
// the foot lands (update.js, SHOVE.land after the press): the nearest one that never saw it coming, or one that is
// down, is finished; the rest are thrown back
export function landShove() {
  const P = GS.P;
  if (!P || !(P.kickPend > 0)) return 0;
  P.kickPend = 0;
  if (GS.state !== 'play' || !(P.hp > 0)) return 0;
  const a = P.kickA ?? P.aimA,
    hit = inShove(P, a);
  insideShove(P, a); // into a building's shutter: the hard way up (game/inside.js)
  let n = 0,
    fin = null,
    fd = 1e9;
  for (const [e, , , d] of hit)
    if (quietTarget(e) && d < fd) {
      fd = d;
      fin = e;
    }
  for (const [e, dx, dy] of hit) {
    if (e === fin) {
      const l = Math.hypot(dx, dy) || 1,
        how = quietKill(e, dx / l, dy / l);
      n++;
      if (how === 'quiet') {
        floatText(e.x, e.y - 30, 'Quiet kill', '#cfd6d9', 13);
        heroSay('quiet', 0.35);
      }
      if (!(GS.meta.tips && GS.meta.tips.quiet)) {
        GS.meta.tips = GS.meta.tips || {};
        GS.meta.tips.quiet = 1;
        saveMeta();
        showStreak('Quiet kill', 'A shove finishes one that hasn’t noticed you, or one that is down', true);
      }
    } else if (shoveEnemy(e, dx, dy)) n++;
  }
  sfx.thump(P.x, P.y);
  shake(n ? 0.14 : 0.06);
  for (const k of [-0.6, 0, 0.6])
    dust(P.x + Math.cos(a + k) * SHOVE.reach * 0.8, P.y + Math.sin(a + k) * SHOVE.reach * 0.8, 2, 30, 0.6, 0.5);
  if (GS.RUN && GS.RUN.metrics) GS.RUN.metrics.shoves = (GS.RUN.metrics.shoves || 0) + 1;
  return n;
}
export function tryDash() {
  if (GS.state === 'play' && GS.P.held) {
    if (GS.P.dashCd > 0) {
      GS.P.held.grip -= 0.34;
      sfx.grunt && sfx.grunt(GS.P.x, GS.P.y);
      if (GS.P.held.grip > 0) return;
      releaseGrab();
      return;
    }
    releaseGrab();
  } // a roll tears the ankle free; on cooldown, keep kicking
  if (GS.state !== 'play' || GS.P.dashCd > 0) return;
  let [mx, my] = moveInput();
  if (!mx && !my) {
    mx = Math.cos(GS.P.bodyA);
    my = Math.sin(GS.P.bodyA);
  }
  const l = Math.hypot(mx, my) || 1;
  GS.P.dashA = Math.atan2(my, mx);
  GS.P.vx = (mx / l) * 1050 * GK;
  GS.P.vy = (my / l) * 1050 * GK;
  GS.P.dashT = 0.17;
  GS.P.dashCd = S.dashCd;
  GS.P.inv = Math.max(GS.P.inv, 0.3);
  if (GS.RUN && GS.RUN.metrics) GS.RUN.metrics.rolls++;
  rollLoad(GS.P);
  sfx.dash();
  shake(0.08);
  dust(GS.P.x, GS.P.y, 6, 50, 0.8, 0.8);
}
