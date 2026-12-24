/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { pouchDrop } from './pockets.js';
import { BOX, CRATE, GK } from '../core/scale.js';
import { boonDrop, gearK } from './boons.js';
import { remainsFull } from '../render/remains.js';
import { stationCatch } from './station.js';
import { dinerBlast, dinerDoor } from './moments.js';
import { boxCut } from '../world/lights.js';
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { TAU, angDiff, clamp, d2, rand, randi, pick } from '../core/util.js';
import { opt, saveMeta } from '../core/settings.js';
import { GUNS, HERO_TRAIT } from './arsenal.js';
import { DIFF } from '../core/profile.js';
import { R } from '../render/atlas.js';
import { MH, MW, TILE, WH, WW, cars, crystals, grid, houses, isWall, ttype } from '../world/map.js';
import { query, blockPt, firstSolid, inCarPt, reachPt } from '../world/nav.js';
import { MUS, noise, playS, spat, thr, tone } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { S, ammoNeed, dropAmmo, giveGun } from './state.js';
import { offerGuns, offerKits, offerUpgrades } from './upgrades.js';
import { KITS } from './kits.js';
import { showStreak } from '../ui/callouts.js';
import { ET, TRAIT, makeEnemy } from '../actors/enemies.js';
import {
  HUMAN,
  bleed,
  bloodOf,
  chips,
  decal,
  distort,
  dust,
  flashLight,
  floatText,
  gib,
  glowBurst,
  mist,
  part,
  pool,
  ring,
  shake,
  sparks,
  splatterScreen,
} from '../render/effects.js';
import { gameOver } from '../ui/screens.js';
import { hitSign, signKnocked, toWorld } from '../actors/projectiles.js';
import { STAGGERABLE, breakLantern, interruptBoss, slabHit, tankHit } from '../actors/bosses.js';
import { BLOOD, ZSKIN } from '../render/draw-enemies.js';
import { blow } from '../render/draw-player.js';
import { DOWN_T, downAt, lyAngle, pantsOf, supOK } from '../render/draw-bodies.js';
import { scorchWalls, wallHit } from '../world/wear.js';
import { WINDX, blastWorld } from '../world/physics.js';
import { shockStreet } from '../world/shock.js';
import { poolBox } from './pool.js';
import { garageRap } from './journey.js';
import { spanRap } from './drawbridge.js';
import { COLD, brittle, parkBlast, shatter } from './truckpark.js';
import { guardBlast, guardKeep } from './guardpost.js';
import { oxyBlast } from './oxygen.js';
import { stoneBlast } from './headstones.js';
import { chuteGeom } from '../render/draw-props.js';
import { isBlock } from '../render/blocks.js';
import { carAt, damageCar, firePool, fireball, flame, hitCar, ignite, smoke } from '../world/fire.js';
import { makeNoise } from './noise.js';
import { INF } from './districts.js';
import { bump, checkChal, stat, statMax } from './challenges.js';
import { tip } from '../audio/radio.js';
import { bossDown, bossName } from './boss-flow.js';
import { hordeBlast, hordeKilled } from './horde.js';
import { TRAP, giveTraps, trapKitShow } from './traps.js';
import { dropCarried, sporeBurst } from '../actors/specials.js';
import { turnedDown } from '../actors/turned.js';
import { PIT } from '../actors/grave-pits.js';
import { bark, heroSay, nearestUp } from '../audio/barks.js';
GS.HITB = null; // the player's bullet being resolved right now (gun family for boss armour)
const CHOKE_W = { hunter: 4, lever: 3, pistol: 1.6 }; // so every gun can choke Patient Zero in a 1.3 s inhale
const BOSS_DEF = {
  // grounded counters: what the armour is, what gets through it
  abom: { front: 0.55, back: 1.6, fire: 1.5, crack: 160 }, // chitin plates in front; buckshot up close cracks them; soft belly behind; it burns
  roadkill: { front: 0.5, back: 1.6, ap: 0.75 }, // the STOP sign stops pistol rounds and buckshot; rifle rounds punch through it
  grave: { front: 0.6, back: 1.4 }, // the spade held across the body guards the front: get round to the lantern side or behind
  chief: { front: 0.45, back: 1.6, rifle: 0.8, buck: 0.35, torn: 0.75 }, // turnout gear in front; rifles cut through better; the air tank behind
  pz: { front: 1, back: 1.3, inhale: 1.5 }, // nothing to stop a bullet: hit it hardest while it breathes in
};
function bossDefense(e, dmg, src, hx, hy) {
  // returns { dmg, armor, crit }
  const D = BOSS_DEF[e.btype] || BOSS_DEF.abom,
    bt = e.btype,
    b = GS.HITB,
    fam = b ? b.fam : null,
    gun = !(
      src === 'boom' ||
      src === 'pulse' ||
      src === 'crystal' ||
      src === 'fire' ||
      src === 'arc' ||
      src === 'frag' ||
      src === 'shell'
    );
  if (src === 'shell') dmg *= 0.6; // big as it is, a 40 mm round only scorches a boss
  const df = Math.abs(angDiff(e.a, Math.atan2(hy - e.y, hx - e.x))),
    back = df > 1.75,
    front = df < 1.0,
    open = e.recT > 0 || e.stunT > 0 || e.st === 'roar' || e.st === 'pit';
  // the headstone roped to the Gravekeeper's back takes what's fired at it, until it breaks (bosses.js slabHit)
  const slab = bt === 'grave' && !e.slabGone && gun && back;
  let armor = false,
    crit = false,
    tag = null;
  if (src === 'fire' && D.fire) dmg *= D.fire;
  if (src === 'fire' && bt === 'grave' && !e.lant) {
    dmg *= 2;
    tag = tag || ['He burns well', '#ffb070'];
  } // the lantern oil on its coat
  if (e.st === 'pit') {
    dmg *= PIT.dmg;
    tag = tag || ['Stuck', '#ffcf3a'];
  } // down in an open grave to the chest, he can't turn a hit (actors/grave-pits.js)
  if (open) {
    dmg *= 1.3;
    if (gun && back && !slab) {
      dmg *= 1.5;
      crit = true;
      tag = ['Weak spot', '#ffcf3a'];
      if (thr('bkhit', 90)) {
        const sb = spat(hx, hy);
        tone(95, 0.12, 'sine', 0.07, 0.55, 0, 0, sb);
        noise(0.07, 0.07, 700, 200, 'lowpass', 0, sb);
      }
    } // a heavier, wetter hit you can hear
    if (e.stunT > 0 && bt === 'roadkill') dmg *= 1.15;
  } // an opening: armour is down, and its back is wide open
  else if (gun) {
    let fr = D.front;
    if (bt === 'chief' && e.tankGone) fr = D.torn;
    if (bt === 'roadkill' && !e.sign) fr = 1;
    if (bt === 'abom' && fam === 'shotgun' && GS.P && d2(GS.P.x, GS.P.y, e.x, e.y) < (D.crack + e.r) ** 2) {
      fr = 0.9;
      if (front) tag = ['The shotgun breaks its armour', '#ffd08a'];
    }
    if (
      (bt === 'roadkill' && e.sign && b && b.ap) ||
      (bt === 'roadkill' && e.sign && b && (b.gun === 'hunter' || b.gun === 'lever'))
    ) {
      fr = D.ap;
      if (front) tag = ['The rifle goes through', '#ffd08a'];
    }
    if (bt === 'chief' && fam === 'shotgun') fr = Math.min(fr, D.buck); // buckshot just bounces off the turnout coat
    if (bt === 'chief' && fam === 'rifle') {
      fr = Math.max(fr, D.rifle);
      if (front) tag = ['The rifle goes through', '#ffd08a'];
    }
    if (front && fr < 1 && bt === 'roadkill' && e.sign) {
      e.signWear = (e.signWear || 0) + dmg * (1 - fr);
      if (e.signWear > e.maxHp * 0.06) {
        e.signWear = 0;
        signKnocked(e);
      }
    } // enough rounds into the sign and it is torn out of its antlers
    if (front && fr < 1) {
      dmg *= fr;
      armor = fr < 0.7;
      if (armor)
        tag =
          bt === 'grave' ? ['The spade stops it · shoot his back', '#9aa4ae'] : ['Armour · shoot its back', '#9aa4ae'];
    } else if (back && !slab) {
      dmg *= D.back;
      crit = true;
      tag = ['Weak spot', '#ffcf3a'];
    }
  }
  if (bt === 'pz' && e.st === 'inhale' && gun) {
    dmg *= D.inhale;
    crit = true;
    tag = ['Weak spot', '#ffcf3a'];
  }
  if (slab) {
    slabHit(e, dmg, hx, hy);
    if (!e.slabGone) {
      dmg *= 0.5;
      armor = true;
      tag = ['The stone stops it · keep shooting', '#9aa4ae'];
    }
  }
  if (bt === 'chief' && !e.tankGone && gun && back) {
    dmg *= 1.25;
    tankHit(e, dmg, hx, hy);
  } // the air pack on its back
  if (tag && (b || src === 'fire') && thr('btag' + tag[0], armor ? 3200 : 1600)) {
    floatText(e.x, e.y - (e.z || 0) - e.r - 34 * GK, tag[0], tag[1], 15);
    GS.texts[GS.texts.length - 1].nf = true;
    GS.texts[GS.texts.length - 1].life = 1.1;
  } // tells you what is working (above the boss, never faded by the cursor)
  return { dmg, armor, crit };
}
export const SHIELD_TURN = 2.1; // how fast a riot cop can swing its shield round to you (rad/s): circle faster than that and you are behind it
export function makeLurker(x, y) {
  // a body in the road that isn't dead: it lies among the others and waits for your feet
  const e = makeEnemy('skitter', x, y);
  e.lurk = 'lie';
  e.emerge = 1;
  e.run = false;
  e.dT = DOWN_T;
  e.down = downAt(e, 0.9);
  e.fallA = rand(0, TAU);
  e.sup = supOK(e) && Math.random() < 0.6;
  e.splay = rand(0.2, 1);
  e.apose = randi(0, 3);
  e.lyG = 1;
  e.hp *= 1.3;
  e.maxHp = e.hp;
  e.aw = 0;
  return e;
}
export function releaseGrab(push = 1) {
  const e = GS.P && GS.P.held;
  if (!GS.P) return;
  GS.P.held = null;
  if (e && !e.dead) {
    e.lurk = null;
    e.aw = 9;
    if (e.dT) e.down = Math.min(e.down, downAt(e, 0.95));
    const dx = e.x - GS.P.x,
      dy = e.y - GS.P.y,
      dl = Math.hypot(dx, dy) || 1;
    e.kx += (dx / dl) * 160 * GK * push;
    e.ky += (dy / dl) * 160 * GK * push;
  }
}
export const SIGHT = () => (GS.ev === 'fog' ? 330 : GS.ev === 'blackout' ? 420 : 640) * GK; // how far the dead can see you: fog and a dead grid hide you, so you can slip past or pick your moment
export function shieldUp(e) {
  return e.shield && !(e.stag > 0) && !(e.down > 0) && e.st !== 'bash';
}
export function makeShield(e) {
  e.v = e.hv = 3;
  e.run = false;
  e.pose = 0;
  e.limp = 0;
  e.shield = { hp: (230 * e.maxHp) / ET.skitter.hp / DIFF().hp, max: 0 };
  e.shield.max = e.shield.hp;
  e.hp *= 1.6;
  e.maxHp = e.hp;
  e.sp *= 0.82;
  return e;
}
function breakShield(e, kx, ky) {
  const sh = e.shield;
  if (!sh) return;
  e.shield = null;
  const [sx, sy] = toWorld(e, 26, 0);
  sfx.crunch(sx, sy);
  chips(sx, sy, 14, [0.55, 0.6, 0.65], 3, 300);
  sparks(sx, sy, [1, 0.9, 0.7], 10, 300);
  const kl = Math.hypot(kx, ky) || 1;
  decal(R.riotflat, sx + (kx / kl) * 30, sy + (ky / kl) * 30, 0.62, [1, 1, 1, 1], [0, 0, 0], 60);
  e.stag = Math.max(e.stag || 0, 0.6);
  if (thr('shieldDown', 900)) floatText(e.x, e.y - 40, 'Shield broken', '#ffd08a', 15);
}
// a round in the leg: it limps from now on, slower (a runner is down to a hobble), and leaves a trail of blood
// a walker's feet go from under it (a pile of bodies, a body thrown into it): down on its face, then up again
export function tripOver(e, a = Math.atan2(e.vy, e.vx)) {
  if (e.crawl || e.half || e.down > 0 || !(e.hp > 0) || !HUMAN[e.type] || e.type === 'beetle') return false;
  e.dT = DOWN_T * rand(0.95, 1.25);
  e.down = e.dT;
  e.fallA = lyAngle(e.x, e.y, a + rand(-0.3, 0.3), 100);
  e.sup = false;
  e.splay = rand(0.4, 1);
  e.apose = randi(0, 3);
  e.lyG = 0;
  return true;
}
function legWound(e, slow) {
  if (e.legW) return;
  e.legW = true;
  e.limp = 1;
  if (e.run) e.run = false;
  e.sp *= slow;
  e.drip = 6;
  e.stag = Math.max(e.stag || 0, 0.45);
}
export function hurtEnemy(e, dmg, crit, kx, ky, kb = 1, src = 'bolt', hx, hy) {
  if (e.dead || e.under) return; // (under: the Gravekeeper, down in his hill)
  if (hx === undefined || hy === undefined) {
    const kl = Math.hypot(kx, ky) || 1;
    hx = e.x - (kx / kl) * (e.r || 14 * GK);
    hy = e.y - (ky / kl) * (e.r || 14 * GK);
  } // no hit point given: it came from the side the push came from, never 'due east'
  if (e.type === 'flower' && e.st === 'closed') dmg *= 0.45;
  if (e.type === 'beetle' && e.st === 'stun') dmg *= 2;
  if (e.fireproof && src === 'fire') dmg *= 0.15; // turnout gear
  if (e.cold > 0 && src !== 'fire' && brittle(e)) {
    dmg *= COLD.hurt;
    chips(e.x, e.y - 18, 2, [0.8, 0.92, 1.05], 3, 150);
    if (thr('iceHit', 60)) sfx.iceHit(e.x, e.y);
  } // frozen, out of a refrigerated trailer: it cracks (truckpark.js)
  if (e.trait === 'armored') {
    kb *= 0.25;
    if (src === 'bolt' || src === 'buddy') {
      dmg *= GS.HITB && (GS.HITB.ap || GS.HITB.heavy) ? 0.88 : 0.7;
      if (GS.HITB) {
        GS.HITB.pierce = 0;
        GS.HITB.bounce = 0;
      }
      if (thr('armTing', 90)) {
        sparks(e.x, e.y - 20, [1, 0.9, 0.7], 2, 200);
        sfx.tink(e.x, e.y);
      }
    }
  }
  if (e.shield) {
    // a riot cop: rounds from in front stop in the shield; blasts and fire go round it; a flashbang or a fall drops it
    if (
      shieldUp(e) &&
      (src === 'bolt' || src === 'buddy' || src === 'frag') &&
      Math.abs(angDiff(e.a, Math.atan2(-ky, -kx))) < 1.2
    ) {
      e.shield.hp -= dmg * (GS.HITB && GS.HITB.heavy ? 2 : GS.HITB && GS.HITB.ap ? 1.5 : src === 'frag' ? 0.5 : 1);
      if (GS.HITB) {
        GS.HITB.pierce = 0;
        GS.HITB.bounce = 0;
      }
      const [sx, sy] = toWorld(e, 26, 0);
      sparks(sx, sy, [1, 0.92, 0.7], 3, 240);
      if (thr('shieldTing', 70)) playS('dry', 0.12, 2.2 + rand(0, 0.4), 0, 0.1);
      e.aw = Math.max(e.aw || 0, 8);
      const kl = Math.hypot(kx, ky) || 1;
      e.kx += (kx / kl) * 30 * GK * kb;
      e.ky += (ky / kl) * 30 * GK * kb;
      e.wob = 0.4;
      if (!(GS.meta.tips && GS.meta.tips.shield)) {
        GS.meta.tips = GS.meta.tips || {};
        GS.meta.tips.shield = 1;
        saveMeta();
        showStreak('Riot shield', 'Shots stop in the shield · get behind it, or use a blast');
      }
      if (e.shield.hp <= 0) breakShield(e, kx, ky);
      return;
    }
    if (src === 'boom' || src === 'shell') {
      e.shield.hp -= dmg * 0.6;
      if (e.shield.hp <= 0) breakShield(e, kx, ky);
    }
  }
  let armor = false;
  if (e.type === 'queen') {
    const r = bossDefense(e, dmg, src, hx, hy);
    dmg = r.dmg;
    armor = r.armor;
    if (r.crit) crit = true;
  } // each boss has its own armour and its own weakness (BOSS_DEF)
  if (e.type === 'queen' && e.btype === 'pz' && e.st === 'inhale') {
    e.inhDmg =
      (e.inhDmg || 0) +
      (src === 'bolt'
        ? GS.HITB && GS.HITB.fam === 'shotgun'
          ? 0.6
          : CHOKE_W[GS.HITB && GS.HITB.gun] || 1
        : src === 'shell'
          ? 4
          : src === 'boom'
            ? 3
            : src === 'buddy'
              ? 0.5
              : 0);
    if (e.inhDmg >= 8) {
      // eight good hits while it breathes in choke it
      interruptBoss(e);
      e.st = 'move';
      e.stunT = Math.max(e.stunT || 0, 2);
      e.busyT = Math.max(e.busyT || 0, 2.4);
      sfx.grunt(e.x, e.y, true);
      showStreak('Scream stopped', 'You shot it while it took a breath');
    }
  } // shoot it while it breathes in and it chokes
  if (e.type === 'queen' && e.btype === 'grave' && e.lant && (src === 'bolt' || src === 'buddy')) {
    const [lx, ly] = toWorld(e, -4, -39, e.sc || 1),
      la = Math.atan2(ly - e.y, lx - e.x),
      ha = Math.atan2(hy - e.y, hx - e.x);
    if (Math.abs(angDiff(la, ha)) < 0.5) {
      e.lantHits = (e.lantHits || 0) + dmg / 28; // damage-based: a heavy round smashes it, buckshot chips at it
      sparks(lx, ly, [1, 0.8, 0.4], 4, 160);
      if (thr('lanttink', 70)) tone(rand(2600, 3200), 0.06, 'sine', 0.02, 0.98);
      if (e.lantHits >= 6) breakLantern(e);
    }
  } // the lantern at its hip
  if (e.type === 'queen') {
    const kl = Math.hypot(kx, ky) || 1;
    const hk = clamp(dmg / (e.maxHp * 0.012), 0.25, 2.2); // how hard: buckshot nudges it, a rifle round or a blast rocks it
    e.rvx = (e.rvx || 0) + (kx / kl) * 46 * GK * hk;
    e.rvy = (e.rvy || 0) + (ky / kl) * 46 * GK * hk; // a hit rocks the upper body back on its legs (a spring: queen.js)
    e.twv = (e.twv || 0) + Math.sign(Math.sin(angDiff(e.a, Math.atan2(-ky, -kx))) || 1) * 1.4 * hk; // and twists it, round the side that was hit
    e.stg = (e.stg || 0) + dmg;
    if (e.stg > e.maxHp * 0.05 && GS.time > (e.stgCd || 0) && !(e.stunT > 0) && !(e.spinT > 0) && STAGGERABLE[e.st]) {
      e.stg = 0;
      e.stgCd = GS.time + 8;
      interruptBoss(e);
      e.st = 'move';
      e.stunT = Math.max(e.stunT || 0, 0.8);
      e.busyT = Math.max(e.busyT || 0, 1.2);
      sfx.grunt(e.x, e.y, true);
      if ((e.stgN = (e.stgN || 0) + 1) < 4) showStreak('It is stunned', 'Shoot now'); // (you know it after that)
    }
  }
  if (
    S.ambush &&
    e.type !== 'queen' &&
    !e.big &&
    src === 'bolt' &&
    !(GS.HITB && GS.HITB.noAmb) &&
    (!(e.aw > 0) || GS.time - (e.wokeT ?? -9) < 0.4 || (e.dazedT || 0) > GS.time || e.down > 0 || e.stunT > 0)
  ) {
    dmg *= 1.8;
    if (thr('ambush', 400)) floatText(hx, hy - 24, 'Ambush', '#ffd08a', 14);
  } // caught before it turned: a gunshot takes a moment to register
  if (GS.RUN && GS.RUN.metrics && GS.state === 'play')
    GS.RUN.metrics.damageDealt += Math.min(Math.max(0, e.hp), Math.max(0, dmg));
  if (e.type !== 'queen' && e.type !== 'egg') {
    const fl2 = Math.hypot(kx, ky) || 1;
    e.flT = 0.16;
    e.fdx = kx / fl2;
    e.fdy = ky / fl2;
    e.flS = Math.random() < 0.5 ? -1 : 1;
    e.hitAcc = (e.hitAcc || 0) + Math.max(0, dmg) / Math.max(1, e.maxHp); // (how hard: the 3D figure reels by it, flinch.js)
  } // the body snaps away from the hit
  e.hp -= dmg;
  e.flash = 0.08;
  if (e.type !== 'queen') {
    e.squash = 0.18;
    e.wob = 1;
  } // a boss doesn't squash or shiver when it's hit: it's too heavy for that (it flinches, below)
  e.aw = Math.max(e.aw || 0, 8);
  e.lure = null;
  e.heardT = GS.time; // hurt: it wants you now, whatever is ringing
  if (src !== 'fire' && HUMAN[e.type] && e.type !== 'mini') {
    if (
      e.type === 'skitter' &&
      !e.crawl &&
      !e.run &&
      e.hp > 0 &&
      e.hp < e.maxHp * 0.7 &&
      Math.random() <
        (src === 'boom' ? 0.45 : clamp((dmg - 10) / 60, 0.03, 0.35) + (e.hp < e.maxHp * 0.55 ? 0.12 : 0)) *
          (heavyHit(e, src) ? 1.6 : 1)
    ) {
      // blasts and heavy rounds take legs: the walker keeps coming on its hands
      e.crawl = true;
      e.sup = false;
      e.down = 0;
      e.fallA = e.a;
      e.lyG = 0;
      e.cfall = 0.32;
      const a = e.a + Math.PI;
      gib(
        e.x + Math.cos(a) * 18 * GK,
        e.y + Math.sin(a) * 18 * GK,
        R.g_leg,
        pantsOf(e) || ZSKIN[e.sk || 0],
        bloodOf(e),
        160,
        Math.cos(a),
        Math.sin(a)
      );
      bleed(e.x, e.y, 14, Math.cos(a), Math.sin(a), 8, bloodOf(e), 200);
      sfx.gib(e.x, e.y);
    } else if (
      e.type === 'skitter' &&
      e.run &&
      !e.crawl &&
      !(e.down > 0) &&
      e.hp > 0 &&
      e.vx * e.vx + e.vy * e.vy > (120 * GK) ** 2 &&
      dmg >= e.maxHp * 0.2 &&
      Math.random() < 0.5
    ) {
      // shot mid-stride, a runner's legs go out from under it: it pitches forward onto its face and skids on
      const va = Math.atan2(e.vy, e.vx);
      e.dT = DOWN_T * rand(1.05, 1.4);
      e.down = e.dT;
      e.fallA = lyAngle(e.x, e.y, va + rand(-0.3, 0.3), 100);
      e.sup = false;
      e.splay = rand(0.5, 1);
      e.apose = randi(0, 3);
      e.lyG = 0;
      e.kx += e.vx * 0.7;
      e.ky += e.vy * 0.7;
      kb *= 0.3; // its own speed carries it, not the round
      if (e.trait !== 'runner' && Math.random() < 0.5) legWound(e, 0.4);
    } else if (
      !e.crawl &&
      !(e.down > 0) &&
      e.hp > 0 &&
      e.type !== 'beetle' &&
      e.type !== 'egg' &&
      (kb >= 2.3 || dmg >= e.maxHp * 0.4) &&
      Math.random() < 0.55
    ) {
      e.dT = DOWN_T * rand(0.92, 1.3);
      e.down = e.dT;
      e.fallA = lyAngle(e.x, e.y, Math.atan2(ky, kx) + rand(-0.4, 0.4), 100);
      e.sup = supOK(e) && Math.random() < 0.75; // knocked back away from you: mostly onto its back, face up, so it sits up and gets up already facing you; now and then it twists and lands face down
      e.splay = rand(0.2, 1);
      e.apose = randi(0, 3);
      e.lyG = 0;
    } else {
      const hk = clamp(dmg / e.maxHp, 0, 1);
      e.stag = e.type === 'beetle' ? (dmg > e.maxHp * 0.12 ? 0.25 : 0) : 0.12 + hk * 0.5;
      if (e.type !== 'beetle' && hk > 0.22 && Math.random() < 0.3) {
        e.stag = 0.5;
        const sa = Math.atan2(ky, kx) + (Math.random() < 0.5 ? 1.4 : -1.4);
        e.kx += Math.cos(sa) * 70 * GK;
        e.ky += Math.sin(sa) * 70 * GK;
      }
      if (
        e.type === 'skitter' &&
        !e.legW &&
        !e.crawl &&
        e.trait !== 'runner' &&
        e.hp > 0 &&
        Math.random() < clamp((dmg / e.maxHp) * 0.45, 0, 0.3)
      )
        legWound(e, e.run ? 0.42 : 0.8);
    } // heavier rounds rock them longer; a hard hit can send one stumbling sideways; one in the leg leaves it limping
    {
      const kl0 = Math.hypot(kx, ky) || 1,
        tq = ((hx - e.x) * ky - (hy - e.y) * kx) / kl0;
      if (e.type !== 'beetle' && Math.abs(tq) > 2)
        e.a += clamp((tq / (e.r || 14)) * Math.min(1, dmg / (e.maxHp * 0.25)) * 0.55, -0.6, 0.6);
    } // a hit off-centre twists the body round
    e.wounds = e.wounds || [];
    if (e.wounds.length < 3 && Math.random() < 0.3) {
      const c0 = Math.cos(e.a),
        s0 = Math.sin(e.a),
        dx = hx - e.x,
        dy = hy - e.y;
      e.wounds.push({
        x: clamp((dx * c0 + dy * s0) * 0.5, -6, 6),
        y: clamp(-dx * s0 + dy * c0, -10, 10),
        r: rand(0, TAU),
      });
    }
  }
  const kl = Math.hypot(kx, ky) || 1,
    mass =
      e.type === 'egg'
        ? 0
        : e.type === 'queen'
          ? 0.03
          : e.type === 'beetle'
            ? 0.25
            : e.type === 'hopper'
              ? 0.4
              : e.type === 'flower'
                ? 0.5
                : 1;
  e.kx += (kx / kl) * 170 * GK * kb * mass;
  e.ky += (ky / kl) * 170 * GK * kb * mass;
  // (every hit, while you've asked for them: the hits on one add up in its one number. It showed only crits and 60+,
  // so with the starting guns the option looked like it did nothing)
  if (opt.dmgNums && src !== 'fire') {
    const tt = GS.texts.find(t => t.eid === e.id && t.life > 0.35);
    if (tt) {
      tt.dv += dmg;
      tt.txt = Math.round(tt.dv);
      tt.life = 0.7;
      if (crit) {
        tt.col = '#ffcf3a';
        tt.size = 22;
      }
    } else {
      floatText(
        hx + rand(-6, 6),
        hy - e.r - 4 - e.z,
        Math.round(dmg),
        src === 'fire' ? '#ffa860' : armor ? '#9aa4ae' : crit ? '#ffcf3a' : '#ffffff',
        src === 'fire' ? 12 : armor ? 13 : crit ? 22 : 15
      );
      const t = GS.texts[GS.texts.length - 1];
      t.eid = e.id;
      t.dv = dmg;
    }
  } // hits landing together add up in one number instead of a pile
  const own = !!GS.HITB, // (one of your rounds: heard as yours, in the middle)
    sx = own ? undefined : e.x,
    sy = own ? undefined : e.y;
  crit ? sfx.crit(sx, sy) : sfx.hit(sx, sy);
  const col = bloodOf(e);
  if (armor) {
    if (e.type === 'queen') sfx.bossArmor(hx, hy, e.btype);
    sparks(hx, hy - 10, [1, 0.8, 0.5], 3, 240, Math.atan2(-ky, -kx), 0.9);
    bleed(hx, hy, 16, -kx, -ky, 1, col, 120);
  } else {
    // from where the round was seen to strike it, when it was one of yours (actors/player-weapons.js): a head shot
    // sprays from the head, one in the legs low; and a brief dark mist there that reads at a glance
    const P = e.hitP,
      bx = P ? P[0] : hx,
      by = P ? P[1] : hy,
      bz = P ? P[2] : 14 + e.z;
    bleed(bx, by, bz, kx, ky, crit ? 6 : 3, col, 300);
    bleed(bx, by, bz, -kx, -ky, 1, col, 110);
    if (P) mist(bx, by - bz * GK, kx, ky, col, crit || dmg > 30 ? 1.4 : 1);
    sfx.squelch(sx, sy);
    if (dmg > 12 && Math.random() < 0.3) gib(hx, hy, R['g_meat' + randi(0, 1)], [1, 1, 1], col, 180, kx / kl, ky / kl);
    if (
      HUMAN[e.type] &&
      e.type !== 'mini' &&
      e.hp > 0 &&
      e.hp < e.maxHp * 0.8 &&
      Math.random() < clamp((dmg - 6) / 45, 0.05, 0.6) * (crit ? 1.6 : 1) * (heavyHit(e, src) ? 1.8 : 1)
    ) {
      const ly = -(hx - e.x) * Math.sin(e.a) + (hy - e.y) * Math.cos(e.a),
        i = Math.abs(ly) < 3 ? (Math.random() < 0.5 ? 0 : 1) : ly > 0 ? 1 : 0; // the arm on the side the round hit
      if (!e.lost[i]) {
        e.lost[i] = true;
        const [ax, ay] = toWorld(e, 2, (i ? 1 : -1) * 13);
        gib(ax, ay, R.g_arm, ZSKIN[e.sk || 0], col, 220, kx / kl, ky / kl);
        bleed(ax, ay, 18, kx, ky, 8, col, 260);
        pool(ax, ay, 0.3, col);
      }
    }
  }
  if (src === 'bolt' && S.arc && Math.random() < (S.evo.tempest ? 1 : 0.08 + S.arc * 0.06)) {
    ignite(e, S.evo.tempest ? 5 : 2.5);
    if (Math.random() < 0.4) flame(hx, hy, 2, 4, 0.8);
  }
  if (e.hp <= 0) killEnemy(e, dmg, src, kx / kl, ky / kl, crit);
}
// the shove: the gun butt, your shoulder behind it. It throws the dead back and puts the ordinary ones on the
// ground; brutes, a riot shield from the front, armour and bosses only rock. Six damage: it kills only the nearly dead
export function shoveEnemy(e, kx, ky) {
  if (e.dead || !(e.emerge >= 1) || e.fly || e.type === 'egg') return false;
  const kl = Math.hypot(kx, ky) || 1,
    ux = kx / kl,
    uy = ky / kl,
    boss = e.type === 'queen' || e.big,
    brute = e.type === 'beetle',
    front = !!e.shield && shieldUp(e) && Math.abs(angDiff(e.a, Math.atan2(-uy, -ux))) < 1.2,
    armd = e.trait === 'armored',
    mass = boss ? 0.05 : brute ? 0.25 : e.type === 'hopper' ? 0.4 : e.type === 'flower' ? 0.5 : 1,
    push = SHOVE_KB * (armd ? 0.25 : 1) * (front ? 0.35 : 1);
  e.kx += ux * 170 * GK * push * mass;
  e.ky += uy * 170 * GK * push * mass;
  e.aw = Math.max(e.aw || 0, 8);
  e.heardT = GS.time;
  e.flash = 0.05;
  e.wob = 1;
  if (!boss) {
    e.flT = 0.16;
    e.fdx = ux;
    e.fdy = uy;
    e.flS = Math.random() < 0.5 ? -1 : 1;
    e.hitAcc = (e.hitAcc || 0) + 0.45 * (front ? 0.35 : 1) * mass; // (a shove reels it as a fair hit does)
  }
  if (e === (GS.P && GS.P.held)) releaseGrab(1.4);
  if (!boss && !brute && !front && !armd && HUMAN[e.type] && !e.crawl && !e.half && !(e.down > 0)) {
    e.dT = DOWN_T * rand(0.9, 1.15);
    e.down = e.dT;
    e.fallA = lyAngle(e.x, e.y, Math.atan2(uy, ux) + rand(-0.4, 0.4), 100);
    e.sup = supOK(e) && Math.random() < 0.75;
    e.splay = rand(0.2, 1);
    e.apose = randi(0, 3);
    e.lyG = 0;
  } // knocked flat on its back, away from you
  else if (e.type !== 'queen') e.stag = Math.max(e.stag || 0, brute || front ? 0.25 : 0.45);
  const sd = SHOVE_DMG * (GS.RUN && GS.RUN.hero === 'breacher' ? HERO_TRAIT.riot.dmg : 1); // the Deputy's lands like a riot line
  e.hp -= sd;
  if (GS.RUN && GS.RUN.metrics && GS.state === 'play') GS.RUN.metrics.damageDealt += sd;
  if (e.hp <= 0) killEnemy(e, sd, 'shove', ux, uy);
  return true;
}
// a quiet kill: one shove finishes a walker that has not noticed you (from behind, or busy with a noise), or one that
// is down. No shot, no sound that carries. Not the big ones, the armoured, or one behind a shield.
export const quietTarget = e =>
  !e.dead &&
  e.emerge >= 1 &&
  HUMAN[e.type] &&
  e.type !== 'beetle' &&
  !e.big &&
  !e.shield &&
  e.trait !== 'armored' &&
  !e.lurk &&
  (e.down > 0 || e.unaw === true);
export function quietKill(e, ux, uy) {
  const down = e.down > 0;
  e.hp = 0;
  e.flash = 0.05;
  sfx.crunch(e.x, e.y);
  if (down) sfx.squelch(e.x, e.y);
  killEnemy(e, SHOVE_DMG, 'shove', ux, uy);
  if (GS.RUN && GS.RUN.metrics && GS.state === 'play') GS.RUN.metrics.quiet = (GS.RUN.metrics.quiet || 0) + 1;
  return down ? 'down' : 'quiet';
}
export const SHOVE_KB = 2.6,
  SHOVE_DMG = 6;
function gibAll(e, dx, dy, col) {
  const ex = e.x,
    ey = e.y,
    big = e.type === 'beetle' ? 1.6 : 1,
    sp = 280 * GK * big;
  if (HUMAN[e.type]) {
    if (!e.headless) gib(ex, ey, R.g_head, [1, 1, 1], col, sp, dx, dy);
    for (let i = 0; i < 2; i++) if (!e.lost || !e.lost[i]) gib(ex, ey, R.g_arm, [1, 1, 1], col, sp, dx, dy, 0.85);
    if (e.type !== 'mini') {
      const pc = pantsOf(e) || [0.24, 0.27, 0.34];
      for (let i = 0; i < 2; i++) gib(ex, ey, R.g_leg, pc, col, sp, dx, dy, 0.85);
    }
  }
  const nm = Math.round((opt.gore ? 5 : 3) * big);
  for (let i = 0; i < nm; i++) gib(ex, ey, R['g_meat' + randi(0, 1)], [1, 1, 1], col, sp, dx, dy);
  for (let i = 0; i < (opt.gore ? 3 : 1); i++) gib(ex, ey, R.g_bone, [1, 1, 1], col, sp, dx, dy);
  bleed(ex, ey, 18, dx, dy, 26 * big, col, 380, 1.2);
  pool(ex, ey, Math.min(2.2, (e.r / 13) * rand(1, 1.3)), col);
  pool(ex + dx * 30, ey + dy * 30, Math.min(1.4, e.r / 18), col);
  sfx.gib(ex, ey);
}
// a heavy round that kills: the game catches its breath for a few frames (the hunting rifle most, buckshot only up
// close, a head taken off by anything); the light guns that kill in a stream don't stop it. One at most every 0.18 s,
// so a load of buckshot that drops three counts once; never with screen shake off
export const KILL_STOP = { hunter: 0.045, lever: 0.035, smg: 0, lmg: 0, auto: 0, rifle: 0, shotgun: 0 };
GS.killStopT = -1;
function killStop(e, src) {
  if ((src !== 'bolt' && src !== 'boom') || !opt.shake) return;
  const g = src === 'bolt' && GS.HITB ? GS.HITB.gun : '';
  let t = src === 'boom' ? 0.04 : (KILL_STOP[g] ?? 0.012); // a single shot's kill lands, a hair; the heavy ones more (the fast guns' none: they'd stutter)
  if (e.elite) t = Math.max(t, 0.075);
  else if (e.type === 'beetle') t = Math.max(t, 0.06);
  if (g === 'shotgun' && GS.P && d2(e.x, e.y, GS.P.x, GS.P.y) < (160 * GK) ** 2) t = Math.max(t, 0.03);
  if (e.headless) t = Math.max(t, 0.025);
  if (!t || (GS.time >= GS.killStopT && GS.time - GS.killStopT < 0.18)) return;
  GS.killStopT = GS.time;
  GS.hitstop = Math.max(GS.hitstop, t);
}
// a heavy hit: buckshot up close, or a hunting rifle's round. It takes more off them (heads, arms, legs)
const heavyHit = (e, src) => {
  if (src !== 'bolt' || !GS.HITB || !GS.P) return false;
  const g = GS.HITB.gun;
  return (
    g === 'hunter' ||
    g === 'lever' ||
    ((g === 'shotgun' || g === 'auto') && d2(e.x, e.y, GS.P.x, GS.P.y) < (160 * GK) ** 2)
  );
};
// into the river, and that's that
export function drowned(e) {
  killEnemy(e, 0, 'river');
  e.keep = 0;
  e.dying = 99;
}
export function killEnemy(e, dmg = 0, src = '', dx = 0, dy = 0, crit = false) {
  if (GS.P && opt.gore && e.type !== 'queen' && d2(e.x, e.y, GS.P.x, GS.P.y) < (70 * GK) ** 2) {
    GS.P.stains = GS.P.stains || [];
    for (let i = 0; i < (src === 'boom' ? 3 : 1); i++) {
      GS.P.stains.push({ u: rand(4, 10), v: rand(-11, 11), r: rand(0, TAU), s: rand(0.35, 0.75), c: 0.5, a: 0.85 });
      if (GS.P.stains.length > 22) GS.P.stains.shift();
    }
  } // close kills spatter you
  if (GS.P && GS.P.held === e) GS.P.held = null;
  if (e.shield) {
    const [sx, sy] = toWorld(e, 26, 0);
    decal(R.riotflat, sx, sy, 0.62, [1, 1, 1, 1], [0, 0, 0], 60);
    e.shield = null;
  } // the shield goes down with it
  e.dead = true;
  e.dying = 0;
  e.dieDir = Math.random() < 0.5 ? -1 : 1;
  GS.kills++;
  GS.lastKillT = GS.time; // the level-up cards wait until the killing has stopped for a few seconds
  hordeKilled(e, src);
  if (e.kind === 'spore') sporeBurst(e);
  else if (e.kind === 'drag') dropCarried(e);
  GS.combo++;
  GS.comboT = 2.4;
  if (GS.RUN && GS.RUN.metrics) GS.RUN.metrics.peakCombo = Math.max(GS.RUN.metrics.peakCombo, GS.combo);
  bump('kills');
  statMax('bestChain', GS.combo);
  if (src === 'bolt' && GS.P && GS.P.gun) bump(GUNS[GS.P.gun].fam);
  if (src === 'fire') bump('fire');
  if (GS.trapBlast) bump('trapKills'); // killed in the blast of a mine, a gas drum or a rigged car you set
  if (e.type === 'queen') {
    bump('bosses');
    MUS.win = true;
  }
  if (stat('kills') % 50 === 0) checkChal();
  const STREAKS = { 20: 'Killing spree', 40: 'Rampage', 75: 'Butcher', 120: 'Corpse collector', 200: 'Massacre' };
  if (STREAKS[GS.combo]) {
    showStreak(STREAKS[GS.combo], `${GS.combo} kills in a row`);
    sfx.streak();
    heroSay('streak', 0.5);
  }
  if (e.was) turnedDown(e); // one of your own people, put down (turned.js)
  boonDrop(e); // now and then, what one in uniform carried (boons.js)
  pouchDrop(e); // and what anyone had in their pockets, for the run (pockets.js)
  if (e.elite) {
    GS.runSeeds += 15;
    GS.slowmo = Math.max(GS.slowmo, 0.25);
    showStreak('Elite down', e.trait ? `${TRAIT[e.trait].name} · +15 scrap` : '+15 scrap');
    sfx.elite();
    GS.xp += 9;
    if (ammoNeed() > 0.6) dropAmmo(e.x, e.y, 1.5, 80);
    if ((!INF(4) || Math.random() < 0.5) && GS.P && GS.P.hp < S.maxHp * 0.9)
      GS.pickups.push({ k: 'hp', v: 25, x: e.x, y: e.y, vx: rand(-60, 60), vy: rand(-60, 60), t: 0 });
    glowBurst(e.x, e.y, [1, 0.85, 0.3], 30, 320, 0.8, 0.7);
  }
  const mult = 1 + Math.min(4, Math.floor(GS.combo / 10) * 0.5),
    pts = Math.round(e.score * mult * (1 + GS.wave * 0.1));
  GS.score += pts;
  if (GS.nightLive && !GS.nightDone && pts > 0)
    floatText(
      e.x,
      e.y - 26,
      `+${pts}`,
      mult >= 3 ? '#ff9a5a' : mult > 1 ? '#ffd27a' : 'rgba(242,234,216,0.8)',
      mult > 1 ? 12 : 10
    ); // what it was worth, off the body
  if (src === 'river') return void (GS.xp += e.xp); // gone under (drawbridge.js): no body, no blood, nothing it carried
  if (S.leech) GS.P.hp = Math.min(S.maxHp, GS.P.hp + S.leech);
  const big = e.type === 'queen',
    ex = e.x,
    ey = e.y - e.z,
    col = bloodOf(e);
  if (!dx && !dy) {
    const a = Math.atan2(e.y - GS.P.y, e.x - GS.P.x);
    dx = Math.cos(a);
    dy = Math.sin(a);
  }
  if (e.type === 'egg') {
    e.keep = 0;
    e.dying = 99;
    bleed(ex, ey, 18, dx, dy, 16, col, 260, 1.1);
    pool(e.x, e.y, 0.9, col, 40);
    decal(R.ab_egg, e.x, e.y, 1.35, [0.42, 0.46, 0.3, 0.85], [0, 0, 0], 120);
    for (let i = 0; i < 6; i++)
      part({
        k: 2,
        x: e.x + rand(-8, 8),
        y: e.y + rand(-8, 8),
        vx: rand(-40, 40),
        vy: rand(-40, 40),
        life: rand(0.5, 0.9),
        max: 0.9,
        size: rand(0.5, 0.8),
        grow: 1.4,
        drag: 2.5,
        rot: rand(0, TAU),
        vr: rand(-1, 1),
        c: [0.45, 0.55, 0.2],
      });
    sfx.wet(e.x, e.y);
    GS.xp += e.xp;
    return;
  } // a sac bursts where it sits: no tumbling body, just the split membrane and the bile
  // blown apart: a blast, or buckshot from within a few metres. A single round, however heavy, throws the body down
  // whole (the heavy-kill path below may take the head or an arm): a hunting-rifle shot used to burst a walker into
  // thirty pieces until the night it had the health to take it
  const B = GS.HITB,
    round = src === 'bolt' || src === 'buddy',
    blownBuck = B && B.pellet && B.ox !== undefined && Math.hypot(B.x - B.ox, B.y - B.oy) < 60 * GK;
  const overkill =
    !big &&
    !e.was && // (one of your own: whole)
    (e.type === 'hopper' ||
      (src !== 'boom' && dmg > e.maxHp * 0.75 && (!round || blownBuck)) ||
      (src === 'boom' && e.r < 26 && Math.random() < 0.4) ||
      (src === 'crystal' && Math.random() < 0.5));
  let fallK = 0;
  if (e.cold > 0 && brittle(e) && !big) {
    shatter(e, dx, dy);
    return void (GS.xp += e.xp);
  } // (frozen: to pieces, and no blood)
  if (overkill) {
    gibAll(e, dx, dy, col);
    killStop(e, src);
  } else {
    // the dead lie where they fell, and stay: once a body is still, after a few seconds it's painted into the ground
    // (remains.js), looking as it did. Kept as a body (a figure drawn and simulated every frame) only that long: a
    // horde's worth of bodies kept a minute or more each was what slowed a long night down
    e.keep = big ? 20 : 9;
    e.tilt = rand(-0.4, 0.4);
    if ((e.down > 0 || e.crawl || e.half) && (e.lyG || 0) > 0.5) {
      e.dying = 0.45;
      e.lyG = 1;
      if (e.crawl || e.half) {
        e.fallA = e.a;
        e.apose = 0;
      }
    } else {
      const spd = Math.hypot(e.vx || 0, e.vy || 0),
        towards = spd > 110 * GK && ((e.vx || 0) * dx + (e.vy || 0) * dy) / spd < 0.3;
      fallK =
        e.type !== 'skitter' || src === 'boom'
          ? 0
          : towards && Math.random() < 0.7
            ? 2
            : (crit || dmg < e.maxHp * 0.35) && Math.random() < 0.45
              ? 1
              : 0;
      e.fallA = lyAngle(
        e.x,
        e.y,
        fallK === 2
          ? Math.atan2(e.vy, e.vx) + rand(-0.3, 0.3)
          : fallK === 1
            ? e.a + rand(-1.3, 1.3)
            : Math.atan2(dy, dx) + rand(-0.4, 0.4),
        100 * (e.type === 'beetle' ? 1.9 : 1)
      ); // three ways down: thrown back by the round; folding where it stands (a head shot, or a last light hit), forward or to a side; or, killed mid-charge, carried on by its own speed onto its face
      e.splay = rand(0.2, 1);
      e.apose = randi(0, 3);
      e.lyG = 0;
      e.sup = fallK === 2 ? false : fallK === 1 ? supOK(e) && Math.random() < 0.3 : supOK(e) && Math.random() < 0.65;
    }
    if (e.crawl || e.half) e.sup = false;
    e.down = 0; // a body already on the ground just stays there
    {
      const ul = Math.hypot(dx, dy) || 1,
        ux = dx / ul,
        uy = dy / ul,
        buck =
          src === 'bolt' &&
          GS.HITB &&
          GS.HITB.gun === 'shotgun' &&
          GS.P &&
          d2(e.x, e.y, GS.P.x, GS.P.y) < (160 * GK) ** 2, // buckshot up close throws the body, whichever pellet was the last
        imp =
          (src === 'boom' ? 480 : buck ? 440 : 120 + Math.min(360, dmg * 4)) *
          GK *
          rand(0.8, 1.2) *
          (e.type === 'beetle' ? 0.35 : big ? 0 : 1) *
          (fallK ? 0.25 : 1),
        carry = fallK === 2 ? 0.95 : 0.3;
      e.rvx = ux * imp + (e.vx || 0) * carry;
      e.rvy = uy * imp + (e.vy || 0) * carry;
      e.rw = (rand(-1, 1) * imp) / (90 * GK);
      e.limbs = null;
      e.lr = null;
      e.kx = e.ky = 0;
      e.vz = src === 'boom' || imp > 330 * GK ? imp * 0.45 : 0;
    }
    GS.corpses.push(e);
    {
      const cap = GS.horde && !GS.horde.done ? 70 : 50;
      if (GS.corpses.length > cap && (!remainsFull() || GS.corpses.length > cap + 80)) GS.corpses.shift(); // over-full: the oldest is painted into the ground; only with nothing drawing does one just go
    }
    if (!big) sfx.fall(e.x, e.y);
    const hv = heavyHit(e, src);
    if (HUMAN[e.type] && e.type !== 'mini' && Math.random() < (crit ? (hv ? 0.95 : 0.55) : hv ? 0.22 : 0)) {
      e.headless = true;
      bump('heads');
      const [hx, hy] = toWorld(e, 4, 0);
      gib(hx, hy, R.g_head, [1, 1, 1], col, 240, dx, dy);
      bleed(hx, hy, 24, dx, dy, 14, col, 300);
      sfx.gib(hx, hy);
    }
    if (hv && HUMAN[e.type] && e.lost && e.type !== 'mini' && Math.random() < 0.4) {
      const i = Math.random() < 0.5 ? 0 : 1;
      if (!e.lost[i]) {
        e.lost[i] = true;
        const [ax, ay] = toWorld(e, 2, (i ? 1 : -1) * 13);
        gib(ax, ay, R.g_arm, ZSKIN[e.sk || 0], col, 260, dx, dy);
        bleed(ax, ay, 18, dx, dy, 10, col, 300);
      }
    } // a heavy hit takes an arm with it as it throws the body
    killStop(e, src);
    bleed(ex, ey, 14, dx, dy, big ? 44 : 16, col, big ? 440 : 340, big ? 1.6 : 1.1);
    if (Math.random() < 0.25) gib(ex, ey, R['g_meat' + randi(0, 1)], [1, 1, 1], col, 200, dx, dy);
    if (big)
      GS.later.push({
        t: 0.5,
        fn: () =>
          pool(
            e.x + Math.cos(e.fallA) * 8,
            e.y + Math.sin(e.fallA) * 8,
            Math.min(2.6, (e.r / 12) * rand(1, 1.4) * (big ? 2.2 : 1)),
            col,
            60
          ),
      });
  }
  splatterScreen(e.x, e.y, overkill ? 4 : 2);
  flashLight(ex, ey, e.r * 4, [0.5, 0.08, 0.05], 0.15);
  if (GS.HITB) sfx.splat();
  else sfx.splat(e.x, e.y);
  if (e.type === 'hopper') {
    ring(ex, ey, 8, 100, 0.45, [0.42, 0.4, 0.26], 0.5);
    for (let k = 0; k < 10; k++)
      part({
        k: 2,
        x: ex + rand(-20, 20),
        y: ey + rand(-20, 20),
        vx: rand(-60, 60),
        vy: rand(-60, 60),
        life: rand(1.2, 2),
        max: 2,
        size: rand(0.8, 1.3),
        grow: 1.8,
        drag: 1.6,
        rot: rand(0, TAU),
        vr: rand(-1, 1),
        c: [0.42, 0.4, 0.26],
        wind: 0.8,
      });
    distort(ex, ey, 0.03, 0.8, 0.45);
    shake(0.25);
    GS.pools.push({
      x: e.x,
      y: e.y,
      r: 64 * GK,
      life: 6,
      max: 6,
      dmg: 7 * (1 + 0.04 * GS.wave),
      rot: rand(0, TAU),
      v: randi(0, 3),
    });
    if (GS.state === 'play' && d2(e.x, e.y, GS.P.x, GS.P.y) < (100 * GK + GS.P.r) ** 2)
      hurtPlayer(16 * (1 + 0.04 * GS.wave), e.x, e.y, 'a bloater');
    query(e.x, e.y, 110 * GK, o => {
      if (!o.dead && o !== e && d2(e.x, e.y, o.x, o.y) < (100 * GK) ** 2)
        hurtEnemy(o, 30, false, o.x - e.x, o.y - e.y, 2, 'boom');
    });
    for (const s of [-1, 1]) {
      const m = makeEnemy('mini', e.x + s * 16 * GK, e.y + rand(-8, 8) * GK);
      m.emerge = 0.6;
      m.kx = s * 160 * GK;
    }
  }
  GS.xp += src === 'truck' ? 0 : e.cvy && GS.P.ride ? e.xp * 0.5 : e.xp; // the bumper's kills are the driver's; your gun's pay half on a ride
  const ac =
    (big ? 3 : e.type === 'beetle' ? 0.4 : e.type === 'hopper' || e.type === 'wasp' ? 0.14 : 0.08) *
    (INF(7) && !big ? 0.65 : 1) *
    (S.scav ? 1.3 : 1);
  const ac2 = big ? ac : ac * 1.25 * ammoNeed() * (GS.wave <= 4 ? 1.25 : GS.wave >= 10 ? 0.8 : GS.wave >= 6 ? 1.2 : 1); // a little more early, before the drops can keep up with a new gun, and on the crowded nights of Route 9 and the quarry (waves.js crowdK); a little less late, when every calibre is stocked
  const lost = e.cvy && GS.P.ride; // shot from the back of a moving truck: whatever it drops stays on the road behind
  for (let i = 0; i < (lost ? 0 : Math.floor(ac2) + (Math.random() < ac2 % 1 ? 1 : 0)); i++) dropAmmo(e.x, e.y, 1, 90); // fewer drops while you are well stocked
  const hc =
    (big
      ? 1
      : (e.type === 'beetle' ? 0.2 : e.type === 'flower' || e.type === 'hopper' ? 0.15 : 0.025) *
        clamp(0.35 + 1.1 * (1 - GS.P.hp / S.maxHp), 0.35, 1.2)) *
    (INF(4) && !big ? 0.5 : 1) *
    (e.horde ? (GS.RUN.hm ? 0.3 : 0.5) : 1); // a horde is hundreds of kills: it can't be hundreds of medkits too // like ammo: fewer medkits while you are healthy, more when you are hurt
  if (!lost && Math.random() < hc)
    GS.pickups.push({ k: 'hp', v: 25, x: e.x, y: e.y, vx: rand(-60, 60), vy: rand(-60, 60), t: 0 });
  if (e.type === 'beetle' || big) {
    shake(big ? 0.8 : 0.3);
    GS.hitstop = Math.max(GS.hitstop, big ? 0.3 : 0.05);
    distort(ex, ey, big ? 0.026 : 0.02, big ? 1.1 : 0.6, big ? 0.8 : 0.45); // a boss's last breath ripples the air; stronger, it read as a target painted on its back
  } else shake(overkill ? 0.1 : 0.05);
  if (big) {
    GS.boss = GS.enemies.find(o => o !== e && !o.dead && o.type === 'queen') || null;
    if (!GS.boss) $('bossBox').hidden = true; // on Ground Zero two can come: the bar stays while either lives
    GS.slowmo = 1.4;
    if (GS.RUN.practice) for (const z of GS.enemies) if (!z.dead && z.type !== 'queen') killEnemy(z, 999, 'boom');
    bossDown(e, !GS.boss);
    if (!GS.boss) {
      for (const b of GS.ebullets) glowBurst(b.x, b.y, [0.5, 0.9, 0.15], 3, 80, 0.3, 0.4);
      GS.ebullets.length = 0;
      GS.mortars.length = 0;
      GS.warns.length = 0;
    }
    for (let i = 0; i < 7; i++)
      GS.later.push({
        t: i * 0.14,
        fn: () => {
          const x = e.x + rand(-70, 70) * GK,
            y = e.y + rand(-70, 70) * GK;
          bleed(x, y, 30, rand(-1, 1), rand(-1, 1), 20, BLOOD, 420, 1.4);
          for (let k = 0; k < 4; k++) gib(x, y, R['g_meat' + randi(0, 1)], [1, 1, 1], BLOOD, 380);
          gib(x, y, R.g_bone, [1, 1, 1], BLOOD, 380);
          pool(x, y, 1.6, BLOOD, 70);
          sfx.gib(x, y);
          shake(0.2);
        },
      });
  }
}
const FOE_NAME = {
  skitter: 'a walker',
  mini: 'a crawler',
  hopper: 'a bloater',
  wasp: 'a spitter',
  flower: 'a screamer',
  beetle: 'a brute',
  hound: 'a dog',
  egg: 'a hatchling',
};
export const BOSS_THE = {
  abom: 'the Abomination',
  roadkill: 'Roadkill',
  grave: 'the Gravekeeper',
  chief: 'the Fire Chief',
  pz: 'Patient Zero',
};
export function bossOf(e) {
  return BOSS_THE[e.btype] || bossName();
}
const aOr = w => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w; // an armored, a bloated
let killerE = null; // and which of them it was
function killerAt(sx, sy) {
  // who most likely did it: the nearest of the dead to where the hit came from
  killerE = null;
  if (sx === undefined) return 'the dead';
  let best = null,
    bd = (140 * GK) ** 2;
  for (const e of GS.enemies) {
    if (e.dead) continue;
    const dd = d2(e.x, e.y, sx, sy) - (e.type === 'queen' ? (60 * GK) ** 2 : 0);
    if (dd < bd) {
      bd = dd;
      best = e;
    }
  }
  killerE = best || (GS.boss && !GS.boss.dead ? GS.boss : null);
  if (best)
    return best.type === 'queen'
      ? bossOf(best)
      : best.type === 'skitter' && best.run
        ? 'a runner'
        : (best.trait && TRAIT[best.trait] ? aOr(TRAIT[best.trait].name.toLowerCase()) : FOE_NAME[best.type]) ||
          'the dead';
  return GS.boss && !GS.boss.dead ? bossOf(GS.boss) : 'the dead';
}
// a boss's attacks (the slam, the charge, the chop, the bile) hit this much harder than they used to; walking into it
// (bump) hurts what it always did
export const BOSS_ATK = 1.35;
export function hurtPlayer(dmg, sx, sy, why, bump = false) {
  if (GS.P.inv > 0 || GS.state !== 'play') return false;
  if (!(gearK(why) > 0)) return false; // in turnout gear fire and blasts don't touch you (boons.js)
  killerE = null;
  GS.P.lastBy = why || killerAt(sx, sy);
  const bossHit =
    !bump && (why ? !!GS.boss && !GS.boss.dead && why === bossOf(GS.boss) : !!killerE && killerE.type === 'queen');
  dmg *= DIFF().dmg * gearK(why) * (bossHit ? BOSS_ATK : 1);
  if (GS.boss && !GS.boss.dead) GS.boss.took = (GS.boss.took || 0) + dmg; // what its fight cost you: its crate is graded on it
  if (GS.RUN && GS.RUN.metrics) GS.RUN.metrics.damageTaken += Math.max(0, dmg);
  GS.nightHit = true;
  if (sx !== undefined) {
    GS.hitDirs.push({ a: Math.atan2(sy - GS.P.y, sx - GS.P.x), life: 0.8 });
    if (GS.hitDirs.length > 6) GS.hitDirs.shift();
  }
  if (sx !== undefined) blow(GS.P, sx, sy, 22, clamp(0.75 + dmg / 45, 0.8, 1.5));
  else {
    GS.P.stains = GS.P.stains || [];
    if (GS.P.stains.length < 22)
      GS.P.stains.push({ u: rand(-9, 9), v: rand(-11, 11), r: rand(0, TAU), s: rand(0.9, 1.6) });
  }
  GS.P.hp -= dmg;
  if (GS.P.hp > 0) {
    if (GS.P.hp < S.maxHp * 0.3) heroSay('low', 0.3);
    else if (dmg >= 10) heroSay('hurt', 0.1);
  } // you say so (hero-lines.js)
  if (S.wind && GS.P.hp < S.maxHp * 0.25 && GS.RUN.windN !== GS.wave) {
    GS.RUN.windN = GS.wave;
    GS.P.hp = Math.max(GS.P.hp, 30);
    GS.P.inv = 1.6;
    showStreak('Second wind', 'You should be dead · once a night you get back up');
    flashLight(GS.P.x, GS.P.y, 180, [0.6, 1.4, 0.8], 0.4);
    sfx.level();
  } // once a night, the hit that should have finished you doesn't
  GS.press = (GS.press || 0) + dmg / S.maxHp; // how hard the night is pressing you: the spawns read it
  if (GS.P.hp > 0 && GS.P.hp < S.maxHp * 0.35) tip('hurt');
  if (GS.RUN.practice) GS.RUN.taken = (GS.RUN.taken || 0) + dmg;
  GS.P.inv = 0.9;
  GS.P.hurt = 0.18;
  shake(0.35);
  GS.hitstop = Math.max(GS.hitstop, 0.05);
  GS.chroma = 0.008;
  sfx.hurt();
  sparks(GS.P.x, GS.P.y, [1, 0.6, 0.4], 12, 340);
  floatText(GS.P.x, GS.P.y - 34, '-' + Math.round(dmg), '#ff3d5a', 20);
  GS.combo = 0;
  if (sx !== undefined) {
    const a = Math.atan2(GS.P.y - sy, GS.P.x - sx);
    GS.P.vx += Math.cos(a) * 380 * GK;
    GS.P.vy += Math.sin(a) * 380 * GK;
  }
  if (GS.P.hp <= 0) gameOver();
  return true; // (hurt: for whoever says so, fire.js)
}
/* what a round does when it meets something solid: chain-link barely stops anything, rifle rounds go through car bodies,
   and a shallow hit on concrete or steel skips off with a whine. Returns true when the round flies on. */
export function passSolid(b, dt) {
  const tx = Math.floor(b.x / TILE),
    ty = Math.floor(b.y / TILE);
  if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return false;
  const ti = ty * MW + tx,
    t = ttype[ti],
    key = t === 6 ? 'c' + carAt[ti] : ti;
  if (b.passK === key) return true;
  // a railing is waist high: a round goes over it at the height it flies, clean, unless it was what you aimed at
  // (it used to stop one round in twelve at random, and throw sparks off one in three it let by)
  if (t === 9) {
    const at = b.ax !== undefined && Math.floor(b.ax / TILE) === tx && Math.abs(b.ay / TILE - (ty + 0.5)) < 1.2;
    if (!at || Math.random() < 0.5) {
      b.passK = key;
      return true;
    }
  }
  if (t === 6 && !b.pellet && (b.heavy || (b.ap > 0 && Math.random() < 0.45))) {
    b.passK = key;
    impact(b.x - b.vx * 0.012, b.y - b.vy * 0.012, b);
    b.dmg *= 0.5;
    b.kb = (b.kb || 1) * 0.6;
    return true;
  }
  if (b.pellet || b.ric || b.small || !(t === 1 || t === 5 || t === 6 || t === 9)) return false;
  const px = b.x - b.vx * dt,
    py = b.y - b.vy * dt,
    sp = Math.hypot(b.vx, b.vy) || 1;
  let nx, ny;
  const hz = isWall(tx - 1, ty) || isWall(tx + 1, ty),
    vt = isWall(tx, ty - 1) || isWall(tx, ty + 1),
    cx0 = (tx + 0.5) * TILE,
    cy0 = (ty + 0.5) * TILE;
  if ((t === 1 || t === 5 || t === 9) && hz !== vt) {
    if (hz) {
      nx = 0;
      ny = py > cy0 ? 1 : -1;
    } else {
      nx = px > cx0 ? 1 : -1;
      ny = 0;
    }
  } // a straight run of wall: its face is flat
  else {
    const cx = (tx + 0.5) * TILE,
      cy = (ty + 0.5) * TILE,
      l = Math.hypot(b.x - cx, b.y - cy) || 1;
    nx = (b.x - cx) / l;
    ny = (b.y - cy) / l;
  }
  const vn = b.vx * nx + b.vy * ny,
    cosI = Math.abs(vn) / sp;
  if (cosI > 0.45 || Math.random() > 0.6) return false;
  impact(b.x - b.vx * 0.012, b.y - b.vy * 0.012, b);
  b.x = px;
  b.y = py;
  b.vx = (b.vx - 2 * vn * nx) * 0.72;
  b.vy = (b.vy - 2 * vn * ny) * 0.72;
  b.dmg *= 0.5;
  b.ric = 1;
  b.life = Math.min(b.life, 0.3);
  b.pierce = 0;
  sparks(px, py, [1, 0.9, 0.6], 6, 380, Math.atan2(b.vy, b.vx), 0.5);
  if (GS.P && thr('ric', 90)) {
    const v = clamp(1 - Math.hypot(px - GS.P.x, py - GS.P.y) / (900 * GK), 0, 1);
    if (v > 0) tone(rand(1900, 2700), 0.24, 'sine', 0.03 * v, 0.42, 0, 4200);
  }
  return true;
}
export function impact(x, y, b) {
  const tx = Math.floor((x + b.vx * 0.02) / TILE),
    ty = Math.floor((y + b.vy * 0.02) / TILE),
    t = tx >= 0 && ty >= 0 && tx < MW && ty < MH ? ttype[ty * MW + tx] : 1,
    back = Math.atan2(-b.vy, -b.vx);
  const wall = tx >= 0 && ty >= 0 && tx < MW && ty < MH && isBlock(t),
    rap = wall && (garageRap(ty * MW + tx) || spanRap(x, y)); // (the truck's garage, its steel door down; the bridge's box)
  if (wall) wallHit(ty * MW + tx, x, y);
  if (dinerDoor(tx, ty, x, y, b)) return; // the diner's chained door
  // and what it sounds like where it went in: sheet steel, a wooden post, brick (it was silent, a car the gun's own
  // dry click)
  sfx.impact(x, y, t === 6 || t === 9 || t === 4 || rap ? 'metal' : t === 3 ? 'wood' : 'wall');
  if (t === 6) {
    sparks(x, y, [1, 0.85, 0.5], 7, 320, back, 0.9);
    hitCar(tx, ty, b.dmg, x, y);
  } else if (t === 9 || t === 4 || rap) sparks(x, y, [1, 0.9, 0.6], 6, 300, back, 0.9);
  else if (t === 3) {
    chips(x, y, 2, [0.4, 0.3, 0.2], 3, 160);
  } else {
    dust(x, y, 2, 30, 0.45, 0.5);
    chips(x, y, 2, null, 4, 180);
    sparks(x, y, [1, 0.8, 0.6], 2, 160, back, 0.7);
  }
}
// core: for the blasts the world throws at you (cars, the tanker, barrels), the share of R0 that is the fireball you
// see: inside it the full damage, then less and less out to a fifth at the very edge (a tenth and a half for you), so
// a step back from the fire is a step back from death. 0: the old flat blast, kept for your own grenades and gadgets
// R0 at the old size of things: the effects scale themselves, the blast's reach (Rg) is brought to life size
// a wall or a car between a blast and someone takes most of it: a fifth gets round (over, through a window). Traced
// from them to it; a car or a tanker going up isn't cover from itself
export function cover(x, y, tx, ty) {
  const W = firstSolid(tx, ty, x, y, 10, true);
  if (!W) return 1;
  return inCarPt(x, y) && inCarPt(W.x, W.y, 2) && Math.hypot(W.x - x, W.y - y) < 75 ? 1 : 0.2;
}
export function explode(x, y, R0, dmg, hurtsPlayer = true, core = 0) {
  const Rg = R0 * GK,
    fall = (px, py, edge) => {
      if (!core) return 1;
      const d = Math.hypot(px - x, py - y),
        c0 = Rg * core;
      return d <= c0 ? 1 : 1 - (1 - edge) * clamp((d - c0) / (Rg - c0), 0, 1);
    };
  {
    const k0 = GS.kills;
    GS.later.push({
      t: 0.9,
      fn: () => {
        if (GS.kills - k0 >= 3) {
          const b = nearestUp(x, y, 650 * GK);
          if (b) bark(b, 'boom');
        }
      },
    });
  } // a blast that takes a bunch of them gets a cheer
  dinerBlast(x, y, Rg);
  makeNoise(x, y, 1300);
  scorchWalls(x, y, Rg);
  const dig = dmg > 0 && !core;
  shockStreet(x, y, Rg, dig);
  blastWorld(x, y, Rg, dmg);
  if (GS.boss && GS.boss.signAt && d2(x, y, GS.boss.signAt.x, GS.boss.signAt.y) < (Rg + 20 * GK) ** 2)
    hitSign(GS.boss, dmg);
  sfx.boom(x, y, Math.sqrt(R0 / 120)); // (a grenade 1, a car about 1.6, the tanker 2.2)
  {
    const pd = GS.P ? Math.hypot(x - GS.P.x, y - GS.P.y) : 0;
    shake(0.4 * clamp(1.25 - pd / (600 * GK), 0.2, 1));
  }
  distort(x, y, 0.022, 0.9, 0.55);
  flashLight(x, y, R0 * 2.6, [1.8, 1.05, 0.42], 0.32); // a blast across the street rumbles; one at your feet jolts
  // layers: a white-hot core for a tenth of a second, a rolling orange fireball, burning debris, then dark smoke that rolls out after the fire
  glowBurst(x, y, [0.45, 0.38, 0.26], 3, R0 * 0.6, 0.09, 0.9);
  fireball(x, y, R0);
  sparks(x, y, [1, 0.78, 0.35], 16, R0 * 5);
  for (let i = 0; i < 9; i++) {
    const a = rand(0, TAU),
      v = rand(R0 * 2, R0 * 4.5);
    part({
      k: 0,
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: rand(0.6, 1.2),
      max: 1.2,
      size: rand(0.08, 0.16),
      c: [1, 0.5, 0.15],
      drag: 1.6,
    });
  } // burning bits
  dust(x, y, 10, R0 * 1.4, 1.8, 1.6, [0.3, 0.27, 0.24]); // thrown-up dirt and grit, not a pale cloud
  if (core) chips(x, y, 14, null, 4, 420); // (one that digs throws up what it dug: shock.js)
  GS.later.push({ t: 0.45, fn: () => smoke(x, y, 9, R0, true) }); // the fireball cools into its own soot first
  if (!dig) decal(R.scorch, x, y, R0 / 50, [1, 1, 1, 0.9], [0, 0, 0], 40); // (round a hole it dug, the soot is under it: shock.js)
  ring(x, y, 10, R0 * 1.3, 0.22, [0.5, 0.42, 0.32], 0.22); // the shock front: a faint, quick ripple, the distortion does the rest
  if (dmg > 0) {
    const k0 = GS.kills;
    query(x, y, Rg + 70 * GK, e => {
      if (!e.dead && d2(x, y, e.x, e.y) < (Rg + e.r) ** 2)
        hurtEnemy(e, dmg * fall(e.x, e.y, 0.2) * cover(x, y, e.x, e.y), false, e.x - x, e.y - y, 2.5, 'boom');
    });
    const n = GS.kills - k0;
    if (n >= 6) floatText(x, y - 50 * GK, `${n} in one blast`, '#ffcf7a', 16 + Math.min(10, n / 3));
    hordeBlast(n);
    if (hurtsPlayer && d2(x, y, GS.P.x, GS.P.y) < (Rg + GS.P.r) ** 2)
      hurtPlayer(dmg * 0.3 * fall(GS.P.x, GS.P.y, 0.15) * cover(x, y, GS.P.x, GS.P.y), x, y, 'an explosion');
  }
  for (const b of GS.barrels)
    if (!b.dead && d2(x, y, b.x, b.y) < (Rg + 10 * GK) ** 2) {
      b.hp = 0;
      GS.later.push({ t: 0.1, fn: () => blowBarrel(b) });
    }
  if (dmg > 0)
    for (const c of cars)
      if (!c.dead && d2(x, y, c.x, c.y) < (Rg + 50) ** 2) damageCar(c, dmg * 1.5 * fall(c.x, c.y, 0.2) + 40);
  if (dmg > 0) {
    parkBlast(x, y, Rg);
    guardBlast(x, y, Rg);
    oxyBlast(x, y, Rg);
    stoneBlast(x, y, Rg);
  }
  for (const c of crystals)
    if (c.alive && d2(x, y, c.x, c.y) < (Rg + 18 * GK) ** 2) {
      const cc = c;
      GS.later.push({ t: 0.08, fn: () => hitCrystal(cc, 999, cc.x - x, cc.y - y) });
    }
}
function crystalCol(c) {
  return [1, 0.8, 0.4];
}
export function hitCrystal(c, dmg, kx, ky) {
  if (!c.alive || c.grow < 1) return;
  if (c.pool) {
    c.flash = 0.08;
    sparks(c.x, c.y - 8, crystalCol(c), 4, 220, Math.atan2(-ky, -kx), 1);
    sfx.ting();
    return poolBox(c, dmg);
  } // the Starlite's: it doesn't break, it shorts (pool.js)
  c.hp -= dmg;
  c.flash = 0.08;
  const col = crystalCol(c);
  sparks(c.x, c.y - 8, col, 5, 260, Math.atan2(-ky, -kx), 1);
  chips(c.x, c.y - 6, 2, null, 4, 180);
  sfx.ting();
  if (c.hp <= 0) shatterCrystal(c);
}
function shatterCrystal(c) {
  c.alive = false;
  const i = c.ty * MW + c.tx;
  grid[i] = 0;
  ttype[i] = 0;
  GS.flowTile = -1;
  const col = crystalCol(c),
    R0 = 150;
  sfx.boom(c.x, c.y, 1.2);
  sfx.zap();
  shake(0.3);
  distort(c.x, c.y, 0.035, 0.9, 0.5);
  if (c.hue === 2) {
    GS.later.push({
      t: 0.05,
      fn: () => {
        explode(c.x, c.y, 140, 80 + GS.wave * 10, true, 0.5);
        firePool(c.x, c.y, 90, 8);
        stationCatch(c); // the gas station's tanks catch (station.js)
      },
    });
  } else boxCut(c.x, c.y); // an electrical box: the lamps on its block go out (lights.js)
  glowBurst(c.x, c.y - 6, col, 4, 160, 0.35, 0.25);
  chips(c.x, c.y, 18, col, 3, 380);
  sparks(c.x, c.y, [col[0] + 0.3, col[1] + 0.3, 1], 30, 520);
  smoke(c.x, c.y, 6, 60, true);
  ring(c.x, c.y, 10, R0, 0.3, [col[0] * 1.4, col[1] * 1.4, col[2] * 1.6], 0.35); // the box blows: a spray of sparks and a puff of smoke, not a glowing wheel
  flashLight(c.x, c.y, R0 * 2.2, [col[0] * 2, col[1] * 2, col[2] * 2.2], 0.4);
  decal(R.scorch, c.x, c.y, 1, [1, 1, 1, 0.9], [0, 0, 0], 40);
  if (GS.state === 'play') {
    let caught = 0;
    query(c.x, c.y, (R0 + 40) * GK, e => {
      if (!e.dead && d2(c.x, c.y, e.x, e.y) < (R0 * GK + e.r) ** 2) {
        hurtEnemy(e, 40 + GS.wave * 6, false, e.x - c.x, e.y - c.y, 3, 'crystal');
        e.slowT = 2.5;
        if (c.hue !== 2) GS.arcs.push({ x: c.x, y: c.y - 30 * BOX, e, t0: GS.time + Math.random() * 0.12 }); // the current jumps to it
        caught++;
      }
    });
    for (const b of GS.ebullets) if (d2(c.x, c.y, b.x, b.y) < R0 * R0) b.life = 0;
    GS.xp += Math.min(6, caught); // experience only for the dead it caught, a point each (their kills pay as usual): an empty street teaches you nothing
    if (Math.random() < 0.35 * ammoNeed()) dropAmmo(c.x, c.y, 1, 60);
    if (Math.random() < 0.3)
      GS.pickups.push({ k: 'hp', v: 20, x: c.x, y: c.y, vx: rand(-60, 60), vy: rand(-60, 60), t: 0 });
    floatText(c.x, c.y - 30, c.hue === 2 ? 'The pump blows up' : 'Power box broken', '#ffe08a', 18);
  }
}
export function dropCrate(gun, alt, kits, note, alt2, title) {
  if (kits) {
    gun = KITS[kits[0]].gun;
    alt = KITS[kits[1] || kits[0]].gun;
  } // a kit case looks like a weapon case
  for (let k = 0; k < 40; k++) {
    const a = rand(0, TAU),
      d = (gun ? rand(170, 320) : rand(240, 480)) * GK,
      x = clamp(GS.P.x + Math.cos(a) * d, 4 * TILE, WW - 4 * TILE),
      y = clamp(GS.P.y + Math.sin(a) * d, 4 * TILE, WH - 4 * TILE);
    if (blockPt(x, y) || blockPt(x + 20, y) || blockPt(x - 20, y) || blockPt(x, y + 20) || blockPt(x, y - 20)) continue;
    if ((!reachPt(x, y) || guardKeep(x, y)) && k < 36) continue; // never among the Guard's mines, nor in a yard you can't get into
    if (
      houses.some(
        o =>
          o.roof &&
          x > o.x * TILE - 30 &&
          x < (o.x + o.w) * TILE + 30 &&
          y > o.y * TILE - 30 &&
          y < (o.y + o.h) * TILE + 30
      )
    )
      continue; // a parachute comes down in the open: never through a roof, nor onto one's edge
    const cr = { x, y, z: 640, landed: false, t: 0, gun, alt, alt2: alt2 || null, kit: kits };
    GS.crates.push(cr);
    const live = () => GS.crates.includes(cr) && !cr.open;
    if (kits)
      showStreak(
        'Weapon drop',
        `A case is landing near you · walk to it · ${kits.map(k => KITS[k].name).join(' or ')}`,
        undefined,
        live
      );
    else if (gun && alt)
      showStreak(
        'Weapon drop',
        `A case is landing near you · walk to it · ${GUNS[gun].name}${alt2 ? `, ${GUNS[alt2].name}` : ''} and ${GUNS[alt].name}`,
        undefined,
        live
      );
    else if (gun) {
      const nm = GUNS[gun].name,
        low = /^[A-Z]{2,}/.test(nm) ? nm : nm.toLowerCase();
      showStreak(
        'Weapon drop',
        `${/^[aeiou]|^SMG/i.test(low) ? 'An' : 'A'} ${low} is landing near you · walk to it`,
        undefined,
        live
      );
    } else
      showStreak(title || 'Supply drop', note || 'Ammo and free gear · walk to it', title ? true : undefined, live);
    sfx.streak();
    return cr;
  }
}
export function updateCrates(dt) {
  for (const c of GS.crates) {
    c.t += dt;
    if (!c.landed) {
      // out of the aircraft: a short free fall, the canopy snaps open, the drop slows to a steady descent and the load swings on its lines like a pendulum
      c.ph = c.ph ?? rand(0, TAU);
      c.rot = (c.rot ?? rand(0, TAU)) + dt * 0.12;
      c.vz = c.vz ?? -330;
      c.thx = c.thx ?? rand(-0.2, 0.2);
      c.thy = c.thy ?? 0;
      c.wx = c.wx ?? 0;
      c.wy = c.wy ?? 0;
      const dep = clamp((c.t - 0.35) / 0.55, 0, 1),
        was = c.dep || 0;
      c.dep = dep;
      if (dep > 0 && was === 0) {
        c.wx += (Math.random() < 0.5 ? -1 : 1) * rand(0.7, 1.1);
        c.wy += rand(-0.5, 0.5);
        if (GS.P) {
          const v = clamp(1 - Math.hypot(c.x - GS.P.x, c.y - GS.P.y) / 1000, 0, 1);
          if (v > 0) noise(0.35, 0.09 * v, 1400, 260, 'bandpass');
        }
      } // the snatch as the canopy fills
      c.vz += (-140 - c.vz) * Math.min(1, dt * 3.2 * dep);
      c.z += c.vz * dt;
      const gust = Math.sin(c.t * 1.2 + c.ph) * 0.24 + Math.sin(c.t * 2.1 + c.ph * 3) * 0.12; // gusts near the swing's own rhythm keep it rocking
      c.wx += (-1.6 * Math.sin(c.thx) - 0.3 * c.wx + gust * dep) * dt;
      c.thx += c.wx * dt;
      c.wy += (-1.9 * Math.sin(c.thy) - 0.5 * c.wy + gust * 0.4 * dep) * dt;
      c.thy += c.wy * dt;
      c.sx = Math.sin(c.thx) * 34 * dep;
      c.sy = Math.sin(c.thy) * 14 * dep;
      const nx = c.x + WINDX * 0.55 * dep * dt;
      if (nx < WW - 4 * TILE && !blockPt(nx + 24, c.y) && !blockPt(nx + 24, c.y + 18) && !blockPt(nx + 24, c.y - 18))
        c.x = nx; // the wind carries it a little
      if (c.z <= 0) {
        const g = chuteGeom(c),
          lx = c.x + c.sx,
          ly = c.y + c.sy * 0.5;
        if (!blockPt(lx, ly) && !blockPt(lx + 18, ly) && !blockPt(lx - 18, ly)) {
          c.x = lx;
          c.y = ly;
        }
        if (c.gun) tip('wcase');
        else tip('supply');
        c.z = 0;
        c.landed = true;
        c.vz = 70;
        c.vx = c.wx * 34 * 0.9 + WINDX * 0.6;
        c.vy = c.wy * 14 * 0.6;
        c.ang = clamp(c.thx * 0.8 + rand(-0.12, 0.12), -0.35, 0.35);
        c.squash = 1;
        c.sx = c.sy = 0;
        dust(c.x, c.y, 12, 80, 1.2, 1);
        ring(c.x, c.y, 8, 60, 0.35, [1.6, 1.4, 1], 0.7);
        sfx.crate(c.x, c.y);
        shake(0.08);
        c.flare = 9;
        makeNoise(c.x, c.y, 560); // a road flare strapped to the crate pops on landing: you can find it, and so can they
        chips(c.x, c.y, 5, [0.55, 0.5, 0.42], 4, 160);
        for (const e of GS.enemies)
          if (!e.dead && e.type !== 'queen' && d2(e.x, e.y, c.x, c.y) < (e.r + 20 * CRATE) ** 2) {
            hurtEnemy(e, 60 + GS.wave * 4, false, e.x - c.x, e.y - c.y, 2.5, 'boom');
            if (!e.dead && HUMAN[e.type] && e.type !== 'beetle') {
              e.down = 1.15;
              e.fallA = Math.atan2(e.y - c.y, e.x - c.x);
              e.splay = 1;
            }
          } // nothing survives a crate on the head
        if (GS.P && d2(GS.P.x, GS.P.y, c.x, c.y) < (GS.P.r + 20 * CRATE) ** 2) {
          const dx = GS.P.x - c.x,
            dy = GS.P.y - c.y,
            dl = Math.hypot(dx, dy) || 1;
          GS.P.vx += (dx / dl) * 420 * GK; // (a shove like any other hit: it was four times one)
          GS.P.vy += (dy / dl) * 420 * GK;
          hurtPlayer(8, c.x, c.y, 'a falling supply crate');
        }
        GS.chutesDown.push({
          x: g.cx,
          y: c.y + 4,
          z: c.y - g.cy,
          cx: c.x,
          cy: c.y,
          crate: c,
          t: 0,
          life: 10,
          s: c.gun ? 1.2 : 1,
          rot: c.rot,
          a: rand(-0.35, 0.35),
          dx: 34 + WINDX,
        });
        GS.later.push({
          t: 0.5,
          fn: () => {
            if (!GS.P) return;
            const v = clamp(1 - Math.hypot(c.x - GS.P.x, c.y - GS.P.y) / 900, 0, 1);
            if (v > 0) noise(0.6, 0.07 * v, 700, 160, 'lowpass');
          },
        });
      }
    } else if (c.vz || c.z > 0 || Math.abs(c.vx || 0) + Math.abs(c.vy || 0) > 1) {
      // after touchdown: a short hop, a scrape along the ground, then it sits where it stopped
      c.vz -= 900 * dt;
      c.z += c.vz * dt;
      if (c.z <= 0) {
        c.z = 0;
        if (c.vz < -60) {
          c.vz = -c.vz * 0.28;
          dust(c.x, c.y, 3, 40, 0.8, 0.7);
          if (thr('crate2', 120)) playS('dry', 0.12, 0.6, 0, 0);
        } else c.vz = 0;
      }
      const ox = c.x,
        oy = c.y;
      c.x += (c.vx || 0) * dt;
      c.y += (c.vy || 0) * dt;
      if (blockPt(c.x + Math.sign(c.vx || 0) * 18, c.y) || blockPt(c.x, c.y + Math.sign(c.vy || 0) * 16)) {
        c.x = ox;
        c.y = oy;
        c.vx = (c.vx || 0) * -0.2;
        c.vy = (c.vy || 0) * -0.2;
      }
      const f = Math.exp(-(c.z > 0 ? 0.5 : 6) * dt);
      c.vx *= f;
      c.vy *= f;
      if (c.z === 0 && Math.random() < 0.3 && Math.abs(c.vx) > 20)
        dust(c.x - Math.sign(c.vx) * 14, c.y + 6, 1, 20, 0.5, 0.5);
      c.ang += (c.vx || 0) * 0.0015 * dt * 60 * (c.z === 0 ? 1 : 0.2);
      if (Math.abs(c.vx) < 2 && Math.abs(c.vy) < 2 && !c.vz) c.vx = c.vy = 0;
    } else if (
      GS.state === 'play' &&
      !GS.P.ride &&
      !c.vz &&
      c.z === 0 &&
      d2(c.x, c.y, GS.P.x, GS.P.y) < (40 * GK) ** 2 &&
      c.kit
    ) {
      c.open = true;
      const ks = c.kit.filter(id => !(GS.RUN.kits || []).includes(id)),
        go = () => {
          if (GS.state === 'play') {
            if (ks.length > 1) offerKits(ks);
            else if (ks.length) {
              GS.RUN.kits = (GS.RUN.kits || []).concat(ks[0]);
              showStreak(KITS[ks[0]].name, GUNS[KITS[ks[0]].gun].name + ' · new part fitted');
            }
          } else if (GS.state === 'levelup' || GS.state === 'pause') GS.later.push({ t: 0.1, fn: go });
        };
      GS.later.push({ t: 0.15, fn: go });
      glowBurst(c.x, c.y, [1, 0.8, 0.3], 22, 240, 0.5, 0.6);
      chips(c.x, c.y, 10, [0.45, 0.5, 0.3], 3, 260);
    } else if (
      GS.state === 'play' &&
      !GS.P.ride &&
      !c.vz &&
      c.z === 0 &&
      d2(c.x, c.y, GS.P.x, GS.P.y) < (40 * GK) ** 2 &&
      c.gun
    ) {
      c.open = true;
      if (c.both) {
        for (const g of [c.gun, c.alt]) if (g && !GS.P.owned.includes(g)) giveGun(g); // the checkpoint's codes: both
      } else if (c.alt && !GS.P.owned.includes(c.alt) && !GS.P.owned.includes(c.gun)) {
        const gs = [c.gun, c.alt, c.alt2].filter(Boolean); // a third with the checkpoint's radio codes
        const go = () => {
          if (GS.state === 'play') {
            const left = gs.filter(g => !GS.P.owned.includes(g));
            if (left.length > 1) offerGuns(left);
            else left.forEach(giveGun);
          } else if (GS.state === 'levelup' || GS.state === 'pause') GS.later.push({ t: 0.1, fn: go });
          else
            gs.filter(g => !GS.P.owned.includes(g))
              .slice(0, 1)
              .forEach(giveGun);
        };
        GS.later.push({ t: 0.15, fn: go }); // a level-up card on the same tick waits its turn: the case is never lost
      } else {
        giveGun(c.alt && GS.P.owned.includes(c.gun) ? c.alt : c.gun);
        if (c.lgun) GS.RUN.lgun = null; // the loadout's gun, in your hands at last
      }
      glowBurst(c.x, c.y, [1, 0.8, 0.3], 22, 240, 0.5, 0.6);
      chips(c.x, c.y, 10, [0.45, 0.5, 0.3], 3, 260);
    } else if (
      GS.state === 'play' &&
      !GS.P.ride &&
      !c.vz &&
      c.z === 0 &&
      d2(c.x, c.y, GS.P.x, GS.P.y) < (40 * GK) ** 2
    ) {
      c.open = true;
      for (const t of new Set(GS.P.owned.map(g => GUNS[g].ammo).filter(Boolean)))
        GS.pickups.push({ k: 'ammo', at: t, v: 1.35, x: c.x, y: c.y, vx: rand(-140, 140), vy: rand(-140, 140), t: 0 }); // a box for every kind of round you carry: about what the crate used to add invisibly
      glowBurst(c.x, c.y, [1, 0.7, 0.3], 18, 220, 0.5, 0.5);
      chips(c.x, c.y, 10, [0.85, 0.7, 0.45], 3, 260);
      if (c.trapKit) {
        GS.RUN.kitDue = null;
        giveTraps(c.trapKit);
        trapKitShow(c.trapKit);
        Object.entries(c.trapKit).forEach(([t, n], i) =>
          GS.later.push({
            t: 0.12 + i * 0.3,
            fn: () => floatText(c.x, c.y - 30 - i * 4, `+${n} ${TRAP[t].short.toLowerCase()}`, '#e8c46a', 16),
          })
        );
        sfx.streak();
        continue;
      } // the trap kit: into your belt, with what came and how to use it on screen (traps.js)
      if (GS.wave >= 2 && !GS.RUN.practice) {
        const t = pick(['mine', 'mine', 'drum', 'noise']);
        giveTraps({ [t]: 1 });
        floatText(c.x, c.y - 30, `+1 ${TRAP[t].name.toLowerCase()}`, '#e8c46a', 15);
      } // a supply crate carries a trap or two from the second night on
      if (c.spare) {
        GS.runSeeds += 40;
        floatText(c.x, c.y - 48, '+40 scrap', '#ffd08a', 15);
      } // the crate a gun loadout's weapon case became
      if (c.bossPicks) {
        GS.cratePicks = GS.cratePicksN = c.bossPicks;
        floatText(c.x, c.y - 66, `${c.bossPicks} picks`, '#ffd08a', 17);
      } // a boss's crate: as many picks as the kill earned
      const go = () => {
        if (GS.state === 'play') offerUpgrades(c.bossPicks ? 'boss' : 'crate');
        else if (GS.state === 'levelup' || GS.state === 'pause') GS.later.push({ t: 0.1, fn: go });
      };
      GS.later.push({ t: 0.15, fn: go });
    } /* the ammo spills out where you can see it, and the free pick waits behind any card already on screen instead of vanishing */
  }
  for (const c of GS.crates) {
    if (c.squash > 0) c.squash = Math.max(0, c.squash - dt * 5);
    if (c.flare > 0) {
      c.flare -= dt;
      const fx = c.x + 20 * CRATE,
        fy = c.y + 12 * CRATE; // the flare strapped to its corner (the box at life size: core/scale.js)
      if (Math.random() < dt * 14)
        part({
          k: 2,
          x: fx,
          y: fy - 4,
          vx: WINDX * 1.4 + rand(-6, 6),
          vy: rand(-22, -10),
          life: rand(1.4, 2.4),
          max: 2.4,
          size: rand(0.35, 0.6),
          grow: 1.8,
          drag: 0.6,
          rot: rand(0, TAU),
          vr: rand(-1, 1),
          c: [0.62, 0.22, 0.2],
          wind: 1,
        });
      if (Math.random() < dt * 10)
        part({
          k: 0,
          x: fx,
          y: fy,
          vx: rand(-30, 30),
          vy: rand(-50, -10),
          life: 0.4,
          max: 0.4,
          size: 0.08,
          drag: 2,
          c: [1, 0.45, 0.3],
        });
    }
  }
  GS.crates = GS.crates.filter(c => !c.open);
  for (const h of GS.chutesDown) {
    h.t += dt;
    if (h.t > 1) h.life -= dt;
  }
  GS.chutesDown = GS.chutesDown.filter(h => h.life > 0);
}
export function crushCrystals(x, y, r) {
  for (const c of crystals) if (c.alive && !c.pool && d2(x, y, c.x, c.y) < (r + 10) ** 2) shatterCrystal(c);
}
export function blowBarrel(b) {
  if (b.dead) return;
  b.dead = true;
  tip('barrel');
  GS.trapBlast = !!b.gas; // the gas drums are yours: you set them
  explode(b.x, b.y, b.gas ? 120 : 105, (70 + GS.wave * 6) * (b.gas ? 1.2 : 1), true, b.gas ? 0 : 0.5); // your gas drum is a trap: the full blast
  GS.trapBlast = false;
  if (b.gas) {
    firePool(b.x, b.y, 115, 11);
    for (let i = 0; i < 4; i++) {
      const a = rand(0, TAU),
        d = rand(70, 120);
      GS.later.push({ t: 0.08 + i * 0.05, fn: () => firePool(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, 55, 9) });
    }
  } // a gas drum: the fuel goes everywhere, burning
}
