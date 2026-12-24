/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { cineTick } from '../game/cine.js';
import { GK, gaitOfSpeed } from '../core/scale.js';
import { DAWN_IDLE, dawnBusy } from '../game/night-flow.js';
import { takePouch } from '../game/pockets.js';
import { BOON, boonOn, tickBoons } from '../game/boons.js';
import { shutDoorAcross, tickDoors } from '../game/doors.js';
import { heroSay } from '../audio/barks.js';
import { pileSlow } from '../world/piles.js';
import { showStreak } from '../ui/callouts.js';
import { kn } from './binds.js';
import { tickMoments } from '../game/moments.js';
import { tickSpan } from '../game/drawbridge.js';
import { poolSlow, tickPool } from '../game/pool.js';
import { tickFuel } from '../world/fuel.js';
import { tickPark } from '../game/truckpark.js';
import { rockSlow, tickFace } from '../game/quarryshot.js';
import { tickOxygen } from '../game/oxygen.js';
import { hoseFire, hoseSlow, onHose, tickHose } from '../game/hose.js';
import { gunAim, gunFire, gunStep, onGun, tickGuard } from '../game/guardpost.js';
import { tickStation } from '../game/station.js';
import { saveMeta } from './settings.js';
import { GS } from './gs.js';
import { throwing } from '../render/draw-player.js';
import { $ } from './errors.js';
import { TAU, angDiff, clamp, d2, damp, keepIf, lerp, rand, randi } from './util.js';
import { GUNS } from '../game/arsenal.js';
import { ZOOM, viewH, viewW } from '../render/sprites.js';
import { R } from '../render/atlas.js';
import { MW, TILE, WH, WW, isWall } from '../world/map.js';
import { blockPt, N8, buildFlow, collide, flow, los, rebuildHash, solidPt } from '../world/nav.js';
import { mendAll } from '../world/mend.js';
import { SBV, noise, playS, spat, thr } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import {
  S,
  WHEEL,
  addAmmo,
  addAmmoType,
  ammoRoomFor,
  ammoRoomK,
  cam,
  gd,
  magSize,
  reloadTime,
  braceTick,
} from '../game/state.js';
import { lvCan, lvWait, openLevel } from '../game/upgrades.js';
import { asRunner, makeElite, makeEnemy } from '../actors/enemies.js';
import { siegeK } from '../game/siege.js';
import { bossNight, crowdK, sinceBoss, spawnPoint, spawnRing } from '../game/waves.js';
import { chips, decal, dust, floatText, glowBurst, part, pool, ring } from '../render/effects.js';
import { bossOf, explode, hurtPlayer, makeLurker, makeShield, updateCrates } from '../game/combat.js';
import { mouse, moveInput } from './input.js';
import { PK } from '../ui/hangar.js';
import { rope, runLater } from './later.js';
import { comeRound, pounding, sieging, updateEnemy } from '../actors/enemy-ai.js';
import { AIMON, aimPoint, firePlayer, updateBang, updateMortar, updatePBullet } from '../actors/player-weapons.js';
import { bossProj } from '../actors/projectiles.js';
import { BILE } from '../render/draw-enemies.js';
import { alarmTick } from '../game/noise.js';
import { FINAL_NIGHT, INF } from '../game/districts.js';
import {
  budBoard,
  budLook,
  budPerk,
  buddyHurt,
  buddyShoot,
  buddySlot,
  regroupSpot,
  spotNear,
  rescueFollower,
} from '../actors/backups.js';
import { doTask, giveTasks } from '../actors/posts.js';
import { payBack, tendYou } from '../actors/bonds.js';
import { tickTurned } from '../actors/turned.js';
import { radioTick, storyWait } from '../audio/radio.js';
import { nightCleared } from '../game/night-flow.js';
import { tutTick } from '../game/tutorial.js';
import { BREATH_MAX, hordeSpot, pairSpot, startWave, surgeLull, surgeRate } from '../game/surges.js';
import { aheadSpot, dirHold, dirRate, dirTick } from '../game/director.js';
import { objHold, updateObjective } from '../game/objective-update.js';
import { heliVolume, startEvac, updateEvac } from '../game/evac.js';
import { tickGadgets } from '../game/gadgets.js';
import { hordeLive, tickHorde } from '../game/horde.js';
import { tickTraps } from '../game/traps.js';
import { tickSpores } from '../actors/specials.js';
import { SPECIAL, makeSpecial } from '../actors/specials.js';
import { tickJourney } from '../game/journey.js';
import { leaveStop } from '../game/night-flow.js';
import { hatchFor, openHatch, tickHatches } from '../world/sewers.js';
import { cameUp, wayUp } from '../game/ways-up.js';
import { graveShut, tickStones } from '../game/headstones.js';
import { makePinned } from '../actors/idle.js';
import { landShove } from '../game/abilities.js';
// Bodies shove each other apart, the lighter giving way. A fine grid of its own (cells as wide as two walkers) in flat
// arrays: a horde of 400 packed round you is ~30 neighbours each to check, not ~120 through a callback
const SEP = 40 * GK,
  SEP_R = 20 * GK; // walkers up to this size use the 3 × 3 cells round them; anything bigger searches further
let sepHead = null,
  sepNext = new Int32Array(512),
  sepW = 0,
  sepH = 0;
const sepW8 = e => (e.type === 'queen' || e.type === 'flower' || e.type === 'egg' ? 0 : 1 / (e.r * e.r));
function separate(L) {
  if (!sepHead || sepW !== Math.ceil(WW / SEP)) {
    sepW = Math.ceil(WW / SEP);
    sepH = Math.ceil(WH / SEP);
    sepHead = new Int32Array(sepW * sepH);
  }
  if (sepNext.length < L.length) sepNext = new Int32Array(L.length * 2);
  sepHead.fill(-1);
  let rMax = 0;
  for (let i = 0; i < L.length; i++) {
    const e = L[i];
    if (e.dead || e.st === 'jump') continue;
    const c = clamp(Math.floor(e.y / SEP), 0, sepH - 1) * sepW + clamp(Math.floor(e.x / SEP), 0, sepW - 1);
    sepNext[i] = sepHead[c];
    sepHead[c] = i;
    if (e.r > rMax) rMax = e.r;
  }
  for (let i = 0; i < L.length; i++) {
    const a = L[i];
    if (a.dead || a.st === 'jump') continue;
    const reach = a.r + (a.r > SEP_R ? rMax : Math.min(rMax, SEP_R)),
      n = Math.ceil(reach / SEP),
      cx = clamp(Math.floor(a.x / SEP), 0, sepW - 1),
      cy = clamp(Math.floor(a.y / SEP), 0, sepH - 1),
      wa = sepW8(a),
      af = !!a.fly,
      aBig = a.r > SEP_R;
    for (let y = Math.max(0, cy - n); y <= Math.min(sepH - 1, cy + n); y++)
      for (let x = Math.max(0, cx - n); x <= Math.min(sepW - 1, cx + n); x++)
        for (let j = sepHead[y * sepW + x]; j >= 0; j = sepNext[j]) {
          const b = L[j];
          // each pair once: by index, except that a big body always takes a pair with a small one (whose search can't reach it)
          if (j === i || af !== !!b.fly) continue;
          if (aBig === b.r > SEP_R ? j < i : !aBig) continue;
          const rr = a.r + b.r,
            dx = a.x - b.x,
            dy = a.y - b.y,
            dd = dx * dx + dy * dy;
          if (dd >= rr * rr || dd <= 0.01) continue;
          const wb = sepW8(b),
            tot = wa + wb;
          if (!tot) continue;
          const d = Math.sqrt(dd),
            k = (rr - d) / d / tot;
          a.x += dx * k * wa;
          a.y += dy * k * wa;
          b.x -= dx * k * wb;
          b.y -= dy * k * wb;
        }
  }
}
// your footsteps (a step every gap, the last n kept), and how near you must be for your people to follow them
const FOOT = { gap: 24 * GK, n: 100, near: 1300 * GK }; // (about 1,000 px of trail, followed from up to a screen away)
// the newest of your footsteps one of your people can see from where it stands (and isn't standing on): its next step
function footStep(s, p) {
  const T = p.trail || [];
  for (let i = T.length - 1; i >= 0; i--) {
    const c = T[i];
    if (Math.hypot(c.x - s.x, c.y - s.y) < 10 * GK) return null; // (it's at the newest it can see: nothing newer in sight)
    if (clearWay(s, c.x, c.y)) return c;
  }
  return null;
}
// a clear way straight there as wide as one of your people, not just a line of sight past a wreck's corner
function clearWay(s, x, y) {
  const dx = x - s.x,
    dy = y - s.y,
    dl = Math.hypot(dx, dy) || 1,
    ox = (-dy / dl) * s.r,
    oy = (dx / dl) * s.r;
  return los(s.x, s.y, x, y) && los(s.x + ox, s.y + oy, x + ox, y + oy) && los(s.x - ox, s.y - oy, x - ox, y - oy);
}
export function update(dt) {
  if (GS.state === 'cine') return cineTick(dt); // a boss's entrance: everything holds still but it
  if (GS.fxTr && GS.fxTr.length) {
    for (const t of GS.fxTr) t.t -= dt;
    GS.fxTr = GS.fxTr.filter(t => t.t > 0);
  } // the survivors' pistol tracers fade wherever they were fired
  radioTick(dt);
  GS.time += dt;
  GS.press = (GS.press || 0) * Math.pow(0.5, dt / 8); // the pressure fades with an 8 s half-life
  runLater(dt);
  if (GS.state !== 'play') return;
  if (GS.RUN && GS.RUN.metrics) GS.RUN.metrics.elapsed += dt;
  const p = GS.P;
  p.inv = Math.max(0, p.inv - dt);
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.shoveCd = Math.max(0, (p.shoveCd || 0) - dt);
  if (p.kickPend > 0 && (p.kickPend -= dt) <= 0) landShove(true); // the kick's foot lands (abilities.js)
  p.shoveT = Math.max(0, (p.shoveT || 0) - dt);
  if (!(GS.meta.tips && GS.meta.tips.shove) && GS.state === 'play' && !GS.RUN.tut && !p.ride && p.hp > 0) {
    let n = 0;
    for (const e of GS.enemies)
      if (!e.dead && e.emerge >= 1 && d2(e.x, e.y, p.x, p.y) < (70 * GK) ** 2 && ++n >= 3) break;
    if (n >= 3) {
      GS.meta.tips = GS.meta.tips || {};
      GS.meta.tips.shove = 1;
      saveMeta();
      showStreak('Surrounded', `${kn('shove')} shoves them back`, true);
    }
  } // the first time they close round you: the answer
  if (p.abT > 0) {
    p.abT -= dt;
    if (p.abT <= 0) {
      p.abT = 0;
      sfx.ting();
    }
  }
  p.fireCd -= dt;
  p.hurt = Math.max(0, p.hurt - dt);
  if (p.daze > 0) {
    p.daze -= dt;
    GS.chroma = Math.max(GS.chroma, 0.004 * Math.min(1, p.daze));
  }
  if (S.regen) p.hp = Math.min(S.maxHp, p.hp + S.regen * dt);
  {
    const lowK = clamp((0.32 - p.hp / S.maxHp) / 0.32, 0, 1);
    if (lowK > 0 && p.hp > 0) {
      p.beatT = (p.beatT ?? 0) - dt;
      if (p.beatT <= 0) {
        p.beatT = lerp(1.05, 0.62, lowK);
        sfx.beat(lowK);
      }
    } else p.beatT = 0;
  }
  GS.comboT -= dt;
  if (GS.comboT <= 0) GS.combo = 0;
  if (GS.bannerT > -1) {
    const was = GS.bannerT;
    GS.bannerT -= dt;
    if (was > 0 && GS.bannerT <= 0) $('banner').classList.remove('show');
  } // keeps counting below 0 so callouts wait for the fade-out
  const [mx, my] = moveInput();
  if (p.dashT > 0) {
    p.dashT -= dt;
    if (Math.random() < dt * 40)
      dust(p.x - Math.cos(p.dashA) * 10 * GK, p.y - Math.sin(p.dashA) * 10 * GK, 1, 30, 0.7, 0.6);
    if (p.dashT <= 0) {
      p.vx *= 0.4;
      p.vy *= 0.4;
    }
  } else {
    const dz2 =
        (p.held ? 0.06 : p.daze > 0 ? 0.55 : 1) *
        (1 - 0.38 * (p.spore || 0)) *
        pileSlow(p.x, p.y, true) *
        poolSlow(p) *
        rockSlow(p) *
        hoseSlow(p) *
        (p.gun === 'lmg' && !S.evo.walkfire && GS.time - (p.lastShotT || -9) < 0.22 ? 0.6 : 1) *
        (boonOn('adren') ? BOON.speed : 1),
      // facing one way and going another you're slower, as anyone is: full pace within 45° of the way you face,
      // three quarters going sideways, 60% backing off (a backpedal or a sidestep is quick short steps, not a run)
      off = mx || my ? Math.abs(angDiff(p.bodyA, Math.atan2(my, mx))) : 0,
      dz3 =
        dz2 *
        (off <= Math.PI / 4
          ? 1
          : off <= Math.PI / 2
            ? 1 - (0.25 * (off - Math.PI / 4)) / (Math.PI / 4)
            : 0.75 - (0.15 * (off - Math.PI / 2)) / (Math.PI / 2)),
      [tvx, tvy] = onGun(p) ? gunStep(p) : [mx * S.speed * dz3, my * S.speed * dz3], // (at the Guard's gun: round with it)
      dvx = tvx - p.vx,
      dvy = tvy - p.vy,
      dl = Math.hypot(dvx, dvy),
      // a body has weight: up to speed in about a fifth of a second, down from it in a sixth, a turn about carries it
      // on a moment; quick enough to dodge with
      acc = S.speed * (mx || my ? 5.5 : 6.5) * dt;
    if (dl <= acc) {
      p.vx = tvx;
      p.vy = tvy;
    } else {
      p.vx += (dvx / dl) * acc;
      p.vy += (dvy / dl) * acc;
    }
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  collide(p);
  const spd = Math.hypot(p.vx, p.vy);
  if (spd > 20 * GK) p.moveA += angDiff(p.moveA, Math.atan2(p.vy, p.vx)) * damp(12, dt);
  p.strideAmp = lerp(p.strideAmp, Math.min(1, spd / S.speed), damp(10, dt));
  const ps = p.stride;
  {
    // the stride's beat from the speed (scale.js): a footstep with each half
    const { f } = gaitOfSpeed(spd, S.speed),
      mk = clamp(spd / (0.18 * S.speed), 0, 1);
    p.stride += mk > 0.04 ? dt * f : 0;
  }
  // the legs keep their own heading: walking, the way you go (backing off, the way you face, stepping backward);
  // standing, where they were, until the body has turned too far over them, and then they step round after it
  if (p.legA === undefined) p.legA = p.bodyA;
  if (spd > 20 * GK) {
    const back = Math.abs(angDiff(p.bodyA, p.moveA)) > 1.95;
    p.legA += angDiff(p.legA, back ? p.moveA + Math.PI : p.moveA) * damp(12, dt);
    p.turnStep = 0;
  } else {
    const off = angDiff(p.legA, p.bodyA);
    if (Math.abs(off) > 1.05) p.turnStep = 1;
    if (p.turnStep) {
      p.legA += off * damp(9, dt);
      p.stride += dt * 2.4; // short steps on the spot
      if (Math.abs(off) < 0.12) p.turnStep = 0;
    }
  }
  p.turnAmp = lerp(p.turnAmp || 0, p.turnStep ? 0.45 : 0, damp(14, dt));
  if (spd > 60 * GK && Math.floor(ps * 2) !== Math.floor(p.stride * 2)) {
    sfx.step();
    if (Math.random() < 0.5) dust(p.x - Math.cos(p.moveA) * 8 * GK, p.y - Math.sin(p.moveA) * 8 * GK, 1, 12, 0.35, 0.5);
  }
  p.recoil = Math.max(0, p.recoil - dt * 40 * GK);
  p.heat = Math.max(
    0,
    (p.heat || 0) - dt * 1.2
  ); /* sustained fire heats the barrel and the spread blooms; tapping stays tight */
  alarmTick(dt);
  let firing = false,
    target = p.aimA;
  const [cwx, cwy] = aimPoint(p, cam.x + mouse.x / ZOOM, cam.y + mouse.y / ZOOM); // (player-weapons.js)
  // (on one of the dead you turn to it however close: one clawing at your side, inside the reach you'd otherwise hold
  // your aim through, gets shot)
  if ((AIMON.e && d2(cwx, cwy, p.x, p.y) > 1) || d2(cwx, cwy, p.x, p.y) > (40 * GK) ** 2)
    target = Math.atan2(cwy - p.y, cwx - p.x);
  firing = mouse.down && !throwing(p) && !p.pour && !p.busy; // (a full throw has the body: the gun waits for it, a third of a second; so does a can of fuel being poured, and the climb into the truck)
  if (WHEEL.open) {
    target = p.aimA;
    firing = false;
  } // the wheel is up: the mouse picks a gun, it doesn't aim or shoot
  if (onGun(p)) p.aimA = gunAim(WHEEL.open ? NaN : cwx, cwy, dt);
  else if (p.ride !== 'truck') p.aimA += angDiff(p.aimA, target) * damp(20, dt); // (on the truck's gun: tickRide)
  p.bodyA += angDiff(p.bodyA, p.aimA) * damp(9, dt);
  if (p.swap > 0) p.swap -= dt;
  p.rk = lerp(p.rk || 0, p.reload > 0 ? 1 : p.rackT > 0 ? 0.4 : 0, damp(12, dt));
  braceTick(p, dt);
  if (p.rackT > 0) p.rackT -= dt;
  if (p.pumpT > 0) p.pumpT -= dt;
  if (p.reload > 0) {
    const g = p.gun,
      G = GUNS[g],
      n = magSize(g);
    p.reload -= dt * S.reloadK * (boonOn('adren') ? BOON.reload : 1);
    if (!G.perShell) sfx.reloadTick(p, 1 - Math.max(0, p.reload) / (p.reloadMax || 1)); // the handling sounds, in step with the reload
    if (p.reload <= 0) {
      if (G.perShell) {
        if (p.mag[g] < n && p.ammo[G.ammo] > 0) {
          p.mag[g]++;
          p.ammo[G.ammo]--;
          sfx.shell();
        }
        if (p.mag[g] < n && p.ammo[G.ammo] > 0) p.reload = reloadTime(g);
        else {
          p.reload = 0;
          if (g === 'lever' && SBV.leverAct) playS('leverAct', 0.6, 1, 0, 0.08);
          else sfx.pump();
          p.pumpT = 0.24;
          p.tap = 1; // a fresh magazine (Double Tap)
        }
      } else {
        const take = G.ammo ? Math.min(n - p.mag[g], p.ammo[G.ammo]) : n - p.mag[g];
        p.mag[g] += take;
        if (G.ammo) p.ammo[G.ammo] -= take;
        p.reload = 0;
        sfx.reloadEnd(p);
        p.rackT = 0.32;
        p.tap = 1; // a fresh magazine (Double Tap)
      }
    }
  }
  if (!firing) p.trigFresh = true; // a fresh pull of the trigger can cut a shell-by-shell reload short; holding it down can't
  if (onGun(p)) gunFire(p, firing, cwx, cwy, dt);
  else if (onHose(p)) hoseFire(p, firing, cwx, cwy, dt);
  else if (
    firing &&
    !p.ride &&
    p.fireCd <= 0 &&
    p.swap <= 0 &&
    !(p.shoveT > 0) &&
    !(p.reload > 0 && (!GUNS[p.gun].perShell || !p.trigFresh))
  )
    firePlayer(cwx, cwy, p, target);
  rope(p, dt, p.x - Math.cos(p.bodyA) * 9, p.y - Math.sin(p.bodyA) * 9);
  for (const g of GS.bangs) updateBang(g, dt, p);
  keepIf(GS.bangs, g => !g.done);
  tickGadgets(dt);
  tickHorde(dt);
  tickTraps(dt);
  tickBoons(dt);
  tickDoors(dt);
  tickMoments(dt);
  tickSpan(dt);
  tickPool(dt); // the motel's pool
  tickFuel(dt); // the fuel tanker
  tickPark(dt); // the gas station's truck stop
  tickFace(dt); // the quarry's last shot
  tickGuard(dt); // the Guard's post at Mill River
  tickOxygen(dt); // St. Mary's oxygen
  tickStones(dt); // the hill's headstones, going over
  tickHose(dt); // the fire station's hose
  tickStation(dt); // the gas station's tanks, once a pump has blown
  tickHatches(dt);
  tickSpores(dt);
  // formation trails the way you walk, not the way you aim, and holds still while you stand
  const pspd = Math.hypot(p.vx, p.vy);
  if (p.formA === undefined) p.formA = p.moveA;
  if (pspd > 60 * GK) p.formA += angDiff(p.formA, p.moveA) * damp(2.5, dt);
  const setOff = pspd > 60 * GK && (p.spdWas || 0) <= 60 * GK; // you just started walking: each of your people takes a moment to react
  {
    const T = (p.trail = p.trail || []),
      L = T[T.length - 1];
    if (!L || Math.hypot(p.x - L.x, p.y - L.y) > FOOT.gap) {
      T.push({ x: p.x, y: p.y });
      if (T.length > FOOT.n) T.shift();
    }
  } // your footsteps, the last few dozen: where your people can follow you through a gap the map's tiles call shut
  p.spdWas = pspd;
  {
    p.__slots = [];
    const rs = rescueFollower();
    if (rs && rs.slot) p.__slots.push(Object.assign([rs.slot.x, rs.slot.y], { rs: 1 }));
  } // the spots your people hold, rebuilt once a frame
  p.stillT = pspd < 20 ? (p.stillT || 0) + dt : 0;
  tendYou(p, dt); // (you in trouble, and who owes you: actors/bonds.js)
  giveTasks(p); // (what there is to do, and who does it: actors/posts.js)
  GS.buddies.slice().forEach((s, i) => {
    // a copy: one may bleed out and leave mid-loop
    if (buddyHurt(s, p, dt)) return; // down: it sits where it fell and keeps shooting
    budPerk(s, dt, Math.hypot(p.x - s.x, p.y - s.y));
    if (GS.evac && GS.evac.t >= GS.evac.land - 3 && !GS.evac.leave && !GS.evac.ride && budBoard(s, dt)) return; // wheels down: they run for the door
    if (payBack(s, p, dt) || doTask(s, p, dt)) return;
    // each survivor holds a spot round you: open ground you can see, out of your line of fire, clear of the others; kept while you stand still, so nobody shuffles about
    const taken = p.__slots;
    let sl = s.slot;
    const wide = p.stillT > 1.6 && !s.tgt && !p.trouble;
    const bad =
      !sl ||
      (wide && !sl.wide) ||
      !!p.trouble !== !!sl.tr ||
      Math.hypot(p.x - sl.px, p.y - sl.py) > (pspd > 60 * GK ? 0 : 30 * GK) ||
      solidPt(sl.x, sl.y) ||
      (s.coneT = sl && Math.abs(angDiff(p.aimA, Math.atan2(sl.y - p.y, sl.x - p.x))) < 0.4 ? (s.coneT || 0) + dt : 0) >
        0.35 ||
      (s.stuckT || 0) > 0.8 ||
      taken.some(q => d2(q[0], q[1], sl.x, sl.y) < (40 * GK) ** 2);
    if (bad) {
      const stuck = (s.stuckT || 0) > 0.8 && sl;
      if (stuck) {
        s.avoid = { x: sl.x, y: sl.y, t: GS.time + 3 };
        s.fails = (s.fails || 0) + 1;
      } else s.fails = 0;
      const b = s.fails >= 2 ? null : buddySlot(p, s, i, taken, wide);
      sl = s.slot = b
        ? { x: b[0], y: b[1], px: p.x, py: p.y, wide, tr: p.trouble }
        : { x: s.x, y: s.y, px: p.x, py: p.y, wide, tr: p.trouble };
      if (!b) s.fails = 0;
      s.stuckT = 0;
      s.pgD = undefined;
    } // can't get to any spot: it simply stands where it is
    if (pspd < 20 && Math.hypot(sl.x - s.x, sl.y - s.y) < 22 * GK) {
      s.idleT = (s.idleT ?? rand(3, 8)) - dt;
      if (s.idleT <= 0) {
        s.idleT = rand(5, 11);
        const a = rand(0, TAU),
          r = rand(14, 30) * GK,
          nx = sl.x + Math.cos(a) * r,
          ny = sl.y + Math.sin(a) * r;
        if (
          !solidPt(nx, ny) &&
          !solidPt(nx + 13 * GK, ny) &&
          !solidPt(nx - 13 * GK, ny) &&
          !solidPt(nx, ny + 13 * GK) &&
          !solidPt(nx, ny - 13 * GK) &&
          Math.hypot(nx - p.x, ny - p.y) > 44 * GK &&
          Math.abs(angDiff(p.aimA, Math.atan2(ny - p.y, nx - p.x))) > 0.6 &&
          !taken.some(q => d2(q[0], q[1], nx, ny) < (44 * GK) ** 2) &&
          los(p.x, p.y, nx, ny)
        ) {
          sl.x = nx;
          sl.y = ny;
        }
      }
    } else s.idleT = undefined; // standing about, nobody stays rooted to one spot: a step this way or that every few seconds
    if (setOff) s.react = rand(0.12, 0.45);
    s.react = Math.max(0, (s.react || 0) - dt);
    taken.push([sl.x, sl.y]);
    const tx = sl.x,
      ty = sl.y;
    const ox = s.x,
      oy = s.y;
    const dx = tx - s.x,
      dy = ty - s.y,
      dd = Math.hypot(dx, dy),
      pd = Math.hypot(p.x - s.x, p.y - s.y);
    let dvx = 0,
      dvy = 0;
    if (dd > 22 * GK && !(s.react > 0 && dd < 160 * GK)) {
      let ux = dx / dd,
        uy = dy / dd;
      const shut = !clearWay(s, tx, ty), // (no way as wide as they are straight to their spot)
        foot = pd > 110 * GK && pd < FOOT.near && (s.flowT > 0 || shut) ? footStep(s, p) : null;
      if (foot) {
        const gx = foot.x - s.x,
          gy = foot.y - s.y,
          g = Math.hypot(gx, gy) || 1;
        ux = gx / g;
        uy = gy / g;
      } // you're near but out of their sight: they follow your footsteps, the way you went (squeezed past a wreck's end,
      // say, where the map's tiles call it shut and the flow field would take them the long way back round)
      else if (pd > 110 * GK && (s.flowT > 0 || shut)) {
        const cx = Math.floor(s.x / TILE), // the flow field leads to you, so it only helps from further out
          cy = Math.floor(s.y / TILE);
        let best = flow[cy * MW + cx],
          bx = cx,
          by = cy; // no clear line: walk the player's flow field round the obstacle
        for (const [ox2, oy2] of N8) {
          const nx = cx + ox2,
            ny = cy + oy2;
          if (isWall(nx, ny) || (ox2 && oy2 && (isWall(cx + ox2, cy) || isWall(cx, cy + oy2)))) continue;
          const v = flow[ny * MW + nx] + (ox2 && oy2 ? 0.8 : 0);
          if (v < best) {
            best = v;
            bx = nx;
            by = ny;
          }
        }
        if (bx !== cx || by !== cy) {
          const gx = (bx + 0.5) * TILE - s.x,
            gy = (by + 0.5) * TILE - s.y,
            g = Math.hypot(gx, gy) || 1;
          ux = gx / g;
          uy = gy / g;
        }
      }
      {
        const qx = p.x - s.x,
          qy = p.y - s.y,
          along = qx * ux + qy * uy,
          side = qx * uy - qy * ux;
        if (along > 0 && along < dd && Math.abs(side) < 40 * GK) {
          const sg = side >= 0 ? 1 : -1,
            nx = ux - uy * sg * 1.3,
            ny = uy + ux * sg * 1.3,
            nl = Math.hypot(nx, ny);
          ux = nx / nl;
          uy = ny / nl;
        }
      } // you are in the way: go round you, not into you
      const v = Math.min(Math.max(S.speed * (p.trouble ? 1.4 : 1.15), pspd * 1.1), dd * 5);
      dvx = ux * v;
      dvy = uy * v;
      if (pspd > 60 * GK) {
        const fx = p.vx / pspd,
          fy = p.vy / pspd,
          ax = s.x - p.x,
          ay = s.y - p.y,
          ahead = ax * fx + ay * fy,
          side = ax * fy - ay * fx;
        if (ahead > 10 * GK) {
          const back = dvx * fx + dvy * fy;
          if (back < 0) {
            dvx -= back * fx;
            dvy -= back * fy;
          }
          if (Math.abs(side) < 46 * GK) {
            const sg = side >= 0 ? 1 : -1;
            dvx += fy * sg * 150 * GK;
            dvy -= fx * sg * 150 * GK;
          }
        }
      } // you turned round and they are in front of you now: they step out of your way and let you pass, then fall in behind, instead of running back through you
      s.wantV = v;
    } else s.wantV = 0;
    const acc = damp(dvx * s.cvx + dvy * s.cvy < 0 ? 12 : 8, dt);
    s.cvx = (s.cvx || 0) + (dvx - (s.cvx || 0)) * acc;
    s.cvy = (s.cvy || 0) + (dvy - (s.cvy || 0)) * acc;
    s.x += s.cvx * dt;
    s.y += s.cvy * dt; // they speed up and slow down like someone on foot, not from a standstill to a run in one frame
    s.flowT = (s.flowT || 0) - dt;
    s.chkT = (s.chkT || 0) - dt;
    if (s.chkT <= 0) {
      s.chkT = 0.5;
      const closed = (s.lastPd ?? pd) - pd;
      s.lastPd = pd;
      if (dd > 60 * GK && closed < 15) {
        s.flowT = 1.5;
      }
      if (pd > 280 * GK && closed < 30) s.lostT = (s.lostT || 0) + 0.5;
      else s.lostT = 0;
      s.stuckT = dd > 50 * GK && closed < 8 && pd <= 280 * GK && !s.ride ? (s.stuckT || 0) + 0.5 : 0; // near, wanting to come, going nowhere: walled in
    }
    const onScr =
      s.x > cam.x - 30 * GK && s.x < cam.x + viewW + 30 * GK && s.y > cam.y - 50 * GK && s.y < cam.y + viewH + 30 * GK;
    if (s.stuckT >= 4) {
      const [nx, ny] = spotNear(p);
      s.x = nx;
      s.y = ny;
      s.stuckT = 0;
      s.lastPd = Math.hypot(p.x - s.x, p.y - s.y);
      s.flowT = 0;
    } // stuck in something just by you (a barricade it was dropped in, say): out beside you
    if (pd > 950 * GK || (s.lostT >= 2 && !onScr) || s.lostT >= 4) {
      const sp = regroupSpot(p, i);
      if (sp) {
        s.x = sp[0];
        s.y = sp[1];
        s.lostT = 0;
        s.lastPd = Math.hypot(p.x - s.x, p.y - s.y);
        s.flowT = 0;
      }
    }
    for (const o of rescueFollower() ? GS.buddies.concat(rescueFollower()) : GS.buddies)
      if (o !== s) {
        const ex = s.x - o.x,
          ey = s.y - o.y,
          el = Math.hypot(ex, ey);
        if (el < 42 * GK && el > 0.01) {
          s.x += (ex / el) * (42 * GK - el) * 0.5;
          s.y += (ey / el) * (42 * GK - el) * 0.5;
        }
      }
    {
      let ex = s.x - p.x,
        ey = s.y - p.y,
        el = Math.hypot(ex, ey);
      if (el < 0.01) {
        const a2 = p.formA + Math.PI + i;
        ex = Math.cos(a2);
        ey = Math.sin(a2);
        el = 1;
      }
      if (el < 34 * GK) {
        s.x = p.x + (ex / el) * 34 * GK;
        s.y = p.y + (ey / el) * 34 * GK;
      }
    } // a survivor never stands inside you: always at least a shoulder's width away
    collide(s);
    {
      const nd = Math.hypot(tx - s.x, ty - s.y);
      s.pgT = (s.pgT || 0) + dt;
      if (s.pgT >= 0.4) {
        const gain = (s.pgD ?? nd) - nd;
        s.stuckT = (s.wantV || 0) > 30 * GK && gain < 18 * GK ? (s.stuckT || 0) + s.pgT : 0;
        s.pgT = 0;
        s.pgD = nd;
      }
    } // over a short window, walking but getting no closer: give up on that spot
    const vx = (s.x - ox) / Math.max(dt, 1e-4),
      vy = (s.y - oy) / Math.max(dt, 1e-4),
      spd = Math.hypot(vx, vy);
    if (spd > 20 * GK) s.moveA += angDiff(s.moveA, Math.atan2(vy, vx)) * damp(10, dt);
    s.strideAmp = lerp(s.strideAmp, Math.min(1, spd / (250 * GK)), damp(10, dt));
    s.stride += (spd * dt) / (76 * GK);
    s.aimA = s.aim;
    s.bodyA += angDiff(s.bodyA, s.aim) * damp(8, dt);
    s.recoil = Math.max(0, s.recoil - dt * 40 * GK);
    buddyShoot(s, dt, 1);
    budLook(s, p, dt, spd);
  });
  tickTurned(dt); // (those who bled out: actors/turned.js)
  // a night never hangs, or peters out: none of its last few in sight for 6 s (3, for the last three), nothing more to come, and they all come round just out
  // of sight of you and come for you (a horde's last ones milling where they gathered, one stuck in a yard); but one
  // breaking a door down is coming already, and whisked away it never got through
  if (GS.nightLive && !GS.nightDone && !GS.queue.length && !GS.evac && !GS.RUN.tut && !(GS.boss && !GS.boss.dead)) {
    let n = 0,
      seen = false;
    for (const e of GS.enemies) {
      if (e.dead || e.type === 'flower') continue;
      n++;
      if (
        e.x > cam.x - 80 * GK &&
        e.x < cam.x + viewW + 80 * GK &&
        e.y > cam.y - 80 * GK &&
        e.y < cam.y + viewH + 80 * GK
      )
        seen = true;
    }
    GS.blankT = n && n <= 12 && !seen ? (GS.blankT || 0) + dt : 0;
    if (GS.blankT >= (n <= 3 ? 3 : 6)) {
      GS.blankT = 0;
      for (const e of GS.enemies)
        if (!e.dead && e.type !== 'flower' && !sieging(e) && !pounding(e)) comeRound(e, 420, 620);
      if (GS.horde && !GS.horde.done) GS.horde.alert = true;
    }
    // and however many are left: nothing has died for a while with nothing more to come (they are off wandering, or
    // feeding, or lying in wait, far off): the ones out of sight come round and come for you
    if (GS.kills !== GS.killsAt) {
      GS.killsAt = GS.kills;
      GS.dryT = 0;
    } else GS.dryT = (GS.dryT || 0) + dt;
    if (GS.dryT >= 25 && n && !(GS.horde && !GS.horde.done) && !GS.RUN.chase) {
      GS.dryT = 0;
      for (const e of GS.enemies)
        if (
          !e.dead &&
          e.type !== 'flower' &&
          e.type !== 'queen' &&
          !e.big &&
          !sieging(e) &&
          !(
            e.x > cam.x - 80 * GK &&
            e.x < cam.x + viewW + 80 * GK &&
            e.y > cam.y - 80 * GK &&
            e.y < cam.y + viewH + 80 * GK
          )
        )
          comeRound(e, 420, 620);
    }
  } else {
    GS.blankT = 0;
    GS.dryT = 0;
    GS.killsAt = GS.kills;
  }
  const SG = GS.RUN.sg;
  dirTick(dt, SG); // the director: how hard the night is on you, and so when the rest come (director.js)
  if (GS.burstT > 0) GS.burstT -= dt; // a boss turning: its lot comes now, all together (arenaPhase)
  if (GS.queue.length && SG && SG.lull > 0 && !(GS.burstT > 0))
    surgeLull(SG, dt); // between surges: finish off what is out, then a breath before the next lot
  else if (GS.queue.length && (GS.burstT > 0 || !dirHold(SG))) {
    GS.spawnT -= dt;
    if (GS.burstT > 0) GS.spawnT = Math.min(GS.spawnT, 0.18);
    if (GS.spawnT <= 0 && sewerPack(SG)) GS.spawnT = 1.4;
    if (GS.spawnT <= 0) {
      GS.spawnT =
        Math.max(0.22, 1.0 - GS.wave * 0.05) *
        (1 - 0.07 * sinceBoss(GS.wave)) *
        (SG && SG.horde ? 0.7 : 1) *
        (1 + clamp((GS.press || 0) - 0.25, 0, 0.6)) *
        ((GS.press || 0) < 0.03 ? 0.88 : 1) *
        (bossNight(GS.wave) ? 1.7 : 1) *
        dirRate() *
        surgeRate(SG) *
        siegeK(); // (a surge builds: surges.js)
      // spawns quicken toward each boss; a surge comes faster, a horde faster still. They ease off while you are being hurt and press on while you are not, and a boss's company arrives in its own time
      const t0 = GS.queue.shift(),
        runp = t0 === 'runpack', // (a pairing's runners: surges.js)
        t = runp ? 'skitter' : t0;
      const edge = false,
        [sx, sy] =
          SG && SG.horde && t !== 'queen'
            ? hordeSpot(SG.horde)
            : t === 'queen' || edge
              ? spawnPoint(520, edge)
              : pairSpot(SG, t0) || aheadSpot() || spawnRing(); // just out of sight, so they are on you in seconds (backing off with nothing near: where you're heading, director.js)
      if (SG) {
        SG.n++;
        if (SG.i < SG.cuts.length && (SG.m || 0) - GS.queue.length >= SG.cuts[SG.i] && GS.queue.length) {
          SG.i++;
          SG.lull = BREATH_MAX;
          SG.quiet = 0;
        }
      }
      const pack = runp
          ? randi(2, 3)
          : t === 'skitter'
            ? randi(3, 4 + Math.min(3, GS.wave >> 2))
            : t === 'hound'
              ? 3
              : 1, // specials come alone
        more = t === 'skitter' && !runp ? Math.round(pack * crowdK(GS.wave)) - pack : 0, // (an ordinary night's packs: waves.js)
        sprd = 16 * GK * (more ? 1.7 : 1);
      // the way up that belongs to this place, if this pack takes it: over the quarry's edge, out of the graves (ways-up.js)
      const up = t === 'skitter' ? wayUp(SG, pack + more, runp) : null;
      const make = (i, sx, sy) => {
        const ne = SPECIAL[t]
          ? makeSpecial(t, sx, sy)
          : t === 'lurker'
            ? (() => {
                // a third of them pinned under a car instead, where there's a car for it (actors/idle.js)
                const pe = Math.random() < 0.35 && makePinned(GS.P);
                if (pe) return pe;
                const [lx, ly] = spawnPoint(300, false);
                return makeLurker(lx, ly);
              })()
            : t === 'shield'
              ? makeShield(makeEnemy('skitter', sx, sy))
              : makeEnemy(t, sx + (i ? rand(-sprd, sprd) : 0), sy + (i ? rand(-sprd, sprd) : 0));
        if (t === 'skitter' && !runp) ne.xp *= pack / (pack + more);
        if (
          GS.wave >= 3 &&
          t !== 'queen' &&
          t !== 'flower' &&
          !ne.kind &&
          Math.random() <
            (0.03 + GS.wave * 0.005 + 0.012 * sinceBoss(GS.wave)) *
              (bossNight(GS.wave) ? 0.4 : 1) * // on a boss's night the elites leave it the stage
              (INF(3) ? 2 : 1)
        )
          makeElite(ne);
        if (runp && !ne.run && !ne.elite) asRunner(ne);
        return ne;
      };
      for (let i = 0; i < pack + more; i++) {
        if (i && i < pack && GS.queue[0] === 'skitter') GS.queue.shift();
        if (!up) {
          make(i, sx, sy);
          continue;
        }
        const q = up[i];
        GS.sewerPend = (GS.sewerPend || 0) + 1; // (still to come up: the night isn't over while any are)
        const rise = () => {
          if (GS.state === 'levelup' || GS.state === 'pause') return GS.later.push({ t: 0.3, fn: rise }); // after the cards
          GS.sewerPend = Math.max(0, GS.sewerPend - 1);
          if (GS.state !== 'play' || !GS.nightLive || GS.nightDone) return;
          if (graveShut(q.s.i)) return make(0, ...spawnPoint()); // (its stone's over it: out of the dark, like the rest)
          const e = make(0, q.x, q.y);
          cameUp(e, q);
        };
        GS.later.push({ t: q.t, fn: rise });
      }
      if (!up && !edge && t !== 'lurker') {
        dust(sx, sy, 7, 50, 1, 1);
        chips(sx, sy, 6, null, 4, 140);
        sfx.dig(sx, sy);
        ring(sx, sy, 6, 40, 0.4, [0.6, 0.5, 0.4], 0.5);
        decal(R.hole, sx, sy, t === 'queen' ? 3 : t === 'beetle' ? 1.5 : 1, [1, 1, 1, 0.9], [0, 0, 0], 14);
      }
    }
  } else if (
    !GS.queue.length && // (the director holding the rest back isn't the night being over: director.js)
    !GS.enemies.length &&
    !(GS.sewerPend > 0) &&
    !GS.evac &&
    !GS.bossDue &&
    !GS.RUN.chase &&
    !GS.RUN.tut &&
    !hordeLive() &&
    !objHold(dt)
  ) {
    if (GS.wave > 0 && GS.nightLive) nightCleared();
    const waitDrop =
      GS.nightDone &&
      GS.interT < 4 &&
      ((GS.crates.some(c => c.dawn && !c.open) && (GS.RUN.dawnX = (GS.RUN.dawnX || 0) + dt) < 14) || storyWait(dt));
    if (GS.nightDone && !GS.RUN.moveOut && !dawnBusy()) GS.interT = Math.min(GS.interT, DAWN_IDLE); // nothing left to do at dawn: no long wait for nothing
    if (!waitDrop && !GS.RUN.moveOut) GS.interT -= dt; // the countdown holds at 4 while the dawn drop sits unopened, for up to 14 s more, and while the radio is telling the story (a while at most: radio.js); it doesn't run at all while the truck waits to take you on
    if (GS.interT <= 0 && !GS.RUN.moveOut) {
      GS.interT = 2.6;
      if (!GS.RUN.endless && GS.wave >= FINAL_NIGHT) startEvac();
      else startWave();
    }
  }
  updateObjective(dt);
  tickJourney(dt, leaveStop);
  if (GS.evac) updateEvac(dt);
  if (GS.RUN.tut) tutTick(dt);
  heliVolume();
  // the dead think and move once a frame; you, your rounds and your grenades take the finer steps (see main.js)
  const aiStep = !(GS.subI < (GS.subN || 1) - 1),
    aiDt = dt * (GS.subN || 1);
  if (aiStep) {
    mendAll();
    buildFlow(p.x, p.y);
    rebuildHash();
    GS.aiTick = (GS.aiTick || 0) + 1;
    const vcx = cam.x + viewW / 2,
      vcy = cam.y + viewH / 2,
      fx = viewW / 2 + 260 * GK,
      fy = viewH / 2 + 260 * GK;
    for (const e of GS.enemies) {
      if (
        !e.big &&
        !e.dead &&
        Math.abs(e.kx || 0) + Math.abs(e.ky || 0) < 40 * GK &&
        (Math.abs(e.x - vcx) > fx || Math.abs(e.y - vcy) > fy)
      ) {
        if ((e.id + GS.aiTick) & 1) continue;
        updateEnemy(e, aiDt * 2, p);
      } else updateEnemy(e, aiDt, p);
    } // well off the screen, a zombie thinks every other frame (for twice as long): nobody sees it, and a horde is half off-screen
    separate(GS.enemies);
  }
  for (const b of GS.barrels) {
    if (b.dead) continue;
    for (let oi = -1; oi < GS.enemies.length; oi++) {
      const o = oi < 0 ? p : GS.enemies[oi];
      if (o.dead || o.fly || o.st === 'jump') continue;
      const rr2 = b.r + o.r,
        dd = d2(o.x, o.y, b.x, b.y);
      if (dd < rr2 * rr2 && dd > 0.01) {
        const d = Math.sqrt(dd);
        if (o.big) {
          // a giant doesn't stop for a drum: it's shouldered out of the way, where there's room
          const nx = b.x - ((o.x - b.x) / d) * (rr2 - d),
            ny = b.y - ((o.y - b.y) / d) * (rr2 - d);
          if (!blockPt(nx, ny)) {
            b.x = nx;
            b.y = ny;
          }
          continue;
        }
        o.x += ((o.x - b.x) / d) * (rr2 - d);
        o.y += ((o.y - b.y) / d) * (rr2 - d);
      }
    }
  }
  for (const b of GS.pbullets) updatePBullet(b, dt);
  for (const m of GS.darts) {
    if (m.t < 0) {
      m.t += dt;
      continue;
    }
    if (m.t < m.dur) {
      m.t += dt;
      const k = Math.min(1, m.t / m.dur);
      m.x = lerp(m.x0, m.tx, k);
      m.y = lerp(m.y0, m.ty, k);
      m.z = Math.sin(k * Math.PI) * (30 + m.dur * 110) * GK;
      m.spin += dt * 14;
      if (k >= 1) {
        m.z = 0;
        sfx.ting();
      }
      continue;
    }
    m.fuse -= dt;
    if (m.fuse <= 0) {
      m.life = 0;
      explode(m.x, m.y, 80, gd() * 2.6, false);
    }
  }
  for (const b of GS.ebullets) {
    if (b.k === 'tire' || b.k === 'sign') {
      bossProj(b, dt, p);
      continue;
    }
    const ox = b.x,
      oy = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.ghost) b.ghost -= dt;
    const dr = !(b.ghost > 0) && GS.doors.length ? shutDoorAcross(ox, oy, b.x, b.y) : null;
    if (dr) {
      b.x = ox;
      b.y = oy;
      dr.hitT = Math.max(dr.hitT || 0, 0.15);
    } // a shut door takes it: spit splashes on the wood, a rock thuds into it (doors.js)
    if (b.life <= 0 || dr || (!(b.ghost > 0) && solidPt(b.x, b.y))) {
      if (b.k === 'rock') {
        chips(b.x, b.y, 3, b.c, 4, 160);
        dust(b.x, b.y, 1, 20, 0.5, 0.5);
        b.life = 0;
        continue;
      }
      glowBurst(b.x, b.y, b.c, 3, 80, 0.25, 0.35);
      if (b.k === 'acid') {
        pool(b.x, b.y, 0.35, BILE, 12);
        if (b.pool)
          GS.pools.push({
            x: b.x,
            y: b.y,
            r: 60 * GK, // a puddle of the Abomination's bile, a couple of metres across
            life: 3.5,
            max: 3.5,
            dmg: 6 * (1 + 0.04 * GS.wave),
            rot: rand(0, TAU),
            v: randi(0, 3),
          });
      }
      b.life = 0;
      continue;
    }
    if (d2(b.x, b.y, p.x, p.y) < (b.r + p.r - 3 * GK) ** 2 && p.inv <= 0) {
      hurtPlayer(
        b.dmg,
        b.x,
        b.y,
        b.owner && b.owner.type === 'queen' ? bossOf(b.owner) : b.hose ? 'the Abomination' : 'spitter acid'
      );
      b.life = 0;
    }
  }
  const ammoRoom = ammoRoomK(),
    hpRoom = S.maxHp - p.hp; // only pull what you have real room for; the rest waits on the ground
  let hpWait = 0; // at most four medkits wait for you on the ground; any more run out as usual
  const claim = {}; // what the pickups already on their way to you will fill: the rest stay where they lie
  for (const k of GS.pickups) {
    k.t += dt;
    const dd = Math.sqrt(d2(k.x, k.y, p.x, p.y)),
      ck = k.k === 'hp' || k.k === 'pouch' ? k.k : k.at || '*',
      cl = claim[ck] || 0;
    const full =
      k.k === 'pouch'
        ? false // always worth having
        : k.k === 'hp'
          ? hpRoom - cl < Math.min(12, k.v * 0.5)
          : (k.at ? ammoRoomFor(k) : ammoRoom) - cl < 0.35 * (k.v || 1);
    if (!full && !p.ride && ((dd < S.magnet && k.t > 0.25) || k.pull)) claim[ck] = cl + (k.v || 1);
    if (full) {
      if (k.pull) k.vx = k.vy = 0; // it was on its way and there's no room after all: it stops where it is, not flung past you
      k.pull = false;
      if (GS.pickups.length < 25 && (k.k !== 'hp' || ++hpWait <= 4)) k.hold = (k.hold || 0) + dt;
    } /* full: leave it for later instead of wasting it, and don't let it run out while it waits */
    if (!full && !p.ride && ((dd < S.magnet && k.t > 0.25) || k.pull)) {
      k.pull = true;
      const s = (650 + k.t * 250) * GK,
        ux = (p.x - k.x) / (dd || 1),
        uy = (p.y - k.y) / (dd || 1);
      k.vx += (ux * s - k.vx) * damp(9, dt);
      k.vy += (uy * s - k.vy) * damp(9, dt);
    } else {
      const f = Math.pow(0.03, dt);
      k.vx *= f;
      k.vy *= f;
      const o = { x: k.x, y: k.y, r: 6, vx: k.vx, vy: k.vy };
      collide(o);
      k.x = o.x;
      k.y = o.y;
      k.vx = o.vx;
      k.vy = o.vy;
    }
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    if (!k.pull && solidPt(k.x, k.y)) {
      out: for (let r = 10 * GK; r <= 90 * GK; r += 10 * GK)
        for (let a = 0; a < 8; a++) {
          const x = k.x + Math.cos((a * Math.PI) / 4) * r,
            y = k.y + Math.sin((a * Math.PI) / 4) * r;
          if (!solidPt(x, y)) {
            k.x = x;
            k.y = y;
            k.vx = k.vy = 0;
            break out;
          }
        }
    } // thrown into a wall: it comes out on the nearest open ground, where you can get to it
    if (!full && dd < p.r + 10 * GK) {
      k.got = true;
      if (k.k === 'ammo') {
        if (k.at) addAmmoType(k.at, k.v);
        else addAmmo(k.v);
      } else if (k.k === 'pouch') takePouch(k);
      else {
        const hv = Math.round(k.v * (PK().medic ? 1.5 : 1));
        if (p.hp < S.maxHp * 0.5) heroSay('heal', 0.3);
        p.hp = Math.min(S.maxHp, p.hp + hv);
        sfx.heal();
        floatText(p.x, p.y - 34, `+${hv} health`, '#8ef0b8', 18);
        glowBurst(p.x, p.y, [0.4, 1, 0.7], 14, 160, 0.5, 0.5);
      }
    }
  }
  updateCrates(dt);
  for (const c of GS.gasClouds) {
    c.life -= dt;
    if (Math.random() < dt * 9) {
      const a = rand(0, TAU),
        r = rand(0, c.r * 0.8);
      part({
        k: 2,
        x: c.x + Math.cos(a) * r,
        y: c.y + Math.sin(a) * r,
        vx: rand(-20, 20),
        vy: rand(-20, 20),
        life: rand(1, 1.8),
        max: 1.8,
        size: rand(0.9, 1.4),
        grow: 1.6,
        drag: 1.2,
        rot: rand(0, TAU),
        vr: rand(-1, 1),
        c: [0.86, 0.86, 0.84],
      });
    }
    if (GS.state === 'play' && c.life > 0.4 && d2(c.x, c.y, p.x, p.y) < c.r * c.r) {
      p.daze = Math.max(p.daze || 0, 0.45);
      if (!GS.RUN.choked) {
        GS.RUN.choked = true;
        floatText(p.x, p.y - 46, 'You can’t breathe · get out of the powder', '#e8e4d8', 15);
      }
      if (thr('cough', 900)) {
        const b = spat(p.x, p.y);
        noise(0.18, 0.08, 900, 400, 'bandpass', 0, b);
        noise(0.14, 0.06, 800, 350, 'bandpass', 0.22, b);
      }
    }
  } // the powder cloud: you choke and slow down inside it
  keepIf(GS.gasClouds, c => c.life > 0);
  for (const m of GS.mortars) updateMortar(m, dt, p);
  keepIf(GS.mortars, m => !m.done);
  for (const w of GS.warns) w.t += dt;
  keepIf(GS.warns, w => w.t < w.dur);
  for (const pl of GS.pools) {
    pl.life -= dt;
    if (pl.life > 0.4 && d2(pl.x, pl.y, p.x, p.y) < (pl.r * 0.8) ** 2 && p.inv <= 0)
      hurtPlayer(pl.dmg, undefined, undefined, 'a pool of bile');
  }
  keepIf(GS.pools, pl => pl.life > 0);
  for (const g of GS.ghosts) g.life -= dt;
  keepIf(GS.pbullets, b => b.life > 0);
  keepIf(GS.darts, m => m.life > 0);
  keepIf(GS.ebullets, b => b.life > 0);
  GS.enemies = GS.enemies.filter(e => !e.dead);
  GS.pickups = GS.pickups.filter(k => !k.got && k.t - (k.hold || 0) < 40);
  keepIf(GS.ghosts, g => g.life > 0);
  // a level-up is banked, never thrown over a fight: a ring and a chip by the level bar say it's there, Tab opens the
  // cards whenever you like, and on their own they only come up in a real lull: nothing awake within reach and no
  // kill for a few seconds, so the blast you just set off plays out in full. "Later" puts them back until the next
  // fight is over
  if (GS.xp >= GS.xpNeed && GS.state === 'play' && !(GS.evac && GS.evac.ride) && !p.ride) {
    if (!GS.lvReady) {
      GS.lvReady = GS.time;
      GS.lvCalm = GS.time;
      floatText(p.x, p.y - 34, 'Level up', '#ffd27a', 15); // a word that drifts up and fades: nothing on the ground that reads as a target
      sfx.ting();
      if (!GS.RUN.lvTold) {
        GS.RUN.lvTold = 1;
        showStreak(
          'Level up',
          lvWait()
            ? 'You choose your gear at dawn · or press Tab now'
            : 'Tab to choose now · or wait for a quiet moment',
          false,
          () => lvCan()
        ); // not after it's spent
      }
    }
    const killing = GS.time - (GS.lastKillT || -99) < 3; // the last kill's blast and gibs get three seconds to play out
    let near = killing;
    if (!near)
      for (const e of GS.enemies)
        if (!e.dead && !e.dormant && e.aw > 0 && d2(e.x, e.y, p.x, p.y) < (520 * GK) ** 2) {
          near = true;
          break;
        }
    if (near) GS.lvSnooze = false; // a new fight: once it's over, the cards may come up on their own again
    if (near && !killing) GS.lvCalm = GS.time;
    if (
      !killing &&
      GS.time - GS.lvCalm > 1.5 &&
      !GS.lvSnooze &&
      !GS.RUN.tut &&
      !lvWait() &&
      lvCan() &&
      GS.time > (GS.RUN.lvHold || 0)
    )
      openLevel(); // at dawn (or between Horde Mode's waves), once it's quiet: all the night's cards in one stop
  } else GS.lvReady = 0;
}
// now and then a pack of walkers comes up out of a sewer hatch near you instead of out of the dark: the lid scrapes
// aside in plain sight and they drag themselves out, one after another (sewers.js)
function sewerPack(SG) {
  if (
    GS.queue.length < 2 || // never the night's last: the night would clear before they came up
    GS.queue[0] !== 'skitter' ||
    (SG && SG.horde) ||
    GS.RUN.tut ||
    GS.wave < 2 ||
    GS.evac ||
    Math.random() > 0.16
  )
    return false;
  const h = hatchFor(GS.P.x, GS.P.y);
  if (!h) return false;
  GS.queue.shift();
  if (SG) SG.n++;
  openHatch(h, randi(2, 3 + Math.min(2, GS.wave >> 2)), sewerCrawler, hatchSound);
  return true;
}
function hatchSound(h) {
  sfx.creak(h.x, h.y);
  GS.later.push({ t: 0.45, fn: () => sfx.signClang(h.x, h.y) }); // the iron lid shoved off, and dropped on the road
  dust(h.x, h.y, 5, 40, 1, 1);
}
function sewerCrawler(h) {
  const a = rand(0, TAU),
    z = makeEnemy('skitter', h.x + Math.cos(a) * 4, h.y + Math.sin(a) * 4);
  z.emerge = 0; // up over the rim
  z.aw = 6;
  z.a = Math.atan2(GS.P.y - z.y, GS.P.x - z.x);
  z.crawl = true; // the sewer took its legs: it comes on its hands
  z.sup = false;
  z.down = 0;
  z.fallA = z.a;
  z.lyG = 0;
  z.cfall = 0;
  z.sp *= 1.9; // a crawler, but a quick one: they drag themselves at you near a walker's pace
  z.hp = z.maxHp = z.maxHp * 0.75;
  if (Math.random() < 0.5) sfx.groan(z.x, z.y);
  decal(R.splat0, h.x, h.y, 0.3, [0.16, 0.18, 0.12, 0.6], [0, 0, 0], 40); // sewer muck on the asphalt
}
