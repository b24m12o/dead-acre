/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { CHIEF, chiefBreach, chiefLevel, chiefLineEnd, chiefRestock, shutOut } from './chief-moves.js';
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { cam } from '../game/state.js';
import { viewH, viewW } from '../render/sprites.js';
import { TAU, angDiff, clamp, d2, rand, randi } from '../core/util.js';
import { MH, MW, TILE, WH, WW } from '../world/map.js';
import { flowBig, gblk } from '../world/nav.js';
import { MUS, noise, spat, thr, tone } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { showStreak } from '../ui/callouts.js';
import { makeEnemy } from './enemies.js';
import { banner } from '../game/waves.js';
import { chips, dust, glowBurst, part, ring, shake } from '../render/effects.js';
import { crushCrystals, hurtPlayer } from '../game/combat.js';
import { toWorld } from './projectiles.js';
import {
  ABOM,
  GRAVE,
  WIND_ST,
  bossAbom,
  bossCharge,
  bossChief,
  bossChop,
  bossGrave,
  bossLeap,
  bossPz,
  bossRoadkill,
  bossRoadkillChase,
  chasePace,
  bossSprint,
  bossVoice,
  bossWarn,
  graveCrack,
  hitsP,
  interruptBoss,
  pzScream,
  runUp,
} from './bosses.js';
import { BILE } from '../render/draw-enemies.js';
import { NOISE, makeNoise, screamAt } from '../game/noise.js';
import { arenaPhase, bossName } from '../game/boss-flow.js';
import { chaseTarget } from '../game/chase.js';
import { JETW } from '../game/hose.js';
import { pitStep, tickDelve, tickPit } from './grave-pits.js';
const REAR_LOCK = 0.2; // a charge: its line is settled this long before it goes
const FOOT_DUST = [0.42, 0.39, 0.35];
export function updateQueen(e, dt, ux, uy, dist) {
  GS.curBoss = e;
  bossVoice(e, dt);
  if (e.st !== e.cueSt) {
    e.cueSt = e.st;
    if (WIND_ST.has(e.st)) {
      e.cueT = e.cueMax = clamp(e.stT || 0.4, 0.3, 0.6);
      e.cueA = Math.atan2(GS.P.y - e.y, GS.P.x - e.x);
    }
  }
  e.cueT = Math.max(0, (e.cueT || 0) - dt); // the tell: as a move begins its head snaps to you and its eyes catch the light
  crushCrystals(e.x, e.y, e.r * 0.8);
  const hpr = e.hp / e.maxHp,
    ph = hpr > 0.66 ? 0 : hpr > 0.33 ? 1 : 2,
    G = e.giant,
    bt = e.btype;
  if (ph !== e.ph) {
    if (e.ph >= 0) {
      banner(ph === 1 ? `${bossName()} is hurt` : `${bossName()} is frenzied`, '', true); // (no how-to in the fight)
      sfx.roar(e.x, e.y);
      shake(0.4);
      if (e.st !== 'pit' && e.st !== 'delve') {
        interruptBoss(e);
        e.st = 'roar';
        e.stT = 1.5;
        e.busyT = 1.5;
      } // (down in an open grave it stays there: grave-pits.js)
      e.summonT = Math.max(e.summonT, 2);
      for (const b of GS.ebullets)
        if (!b.owner || b.owner === e) {
          b.life = 0;
          glowBurst(b.x, b.y, b.c || BILE, 2, 60, 0.2, 0.3);
        }
      for (let k = Math.max(1, e.ph + 1); k <= ph; k++) arenaPhase(e, k, k < ph);
      MUS.phJump = ph;
    }
    e.ph = ph;
  } // a stinger, and the band moves on to a harder part
  const spMul = [1, 1.12, 1.3][ph];
  e.face = Math.atan2(GS.P.y - e.y, GS.P.x - e.x);
  e.clawT = Math.max(0, e.clawT - dt);
  const cw = e.clawW || 0.75;
  e.claw = e.clawT > cw - 0.55 ? 0 : e.clawT > 0 ? Math.min(1, (cw - 0.55 - e.clawT) / 0.12 + 0.02) : 0; // wind-up (arm back), then the swing
  e.busyT = Math.max(0, (e.busyT || 0) - dt);
  e.recT = Math.max(0, (e.recT || 0) - dt);
  if (e.recT > 0 && e.recT < 0.35 && !e.huff) {
    e.huff = 1;
    const b = spat(e.x, e.y);
    noise(0.3, 0.09, 520, 140, 'lowpass', 0, b);
    tone(70, 0.25, 'sine', 0.05, 0.7, 0, 0, b);
  } else if (!(e.recT > 0)) e.huff = 0; // a heavy breath out: it is about to turn back on you
  {
    // the flinch: the upper body thrown back and twisted by a hit, on its hips, and swinging back past upright a little
    // before it settles (a spring, not a snap); the legs stay where they are (draw-enemies.js)
    const k = 150,
      c = 13;
    e.rvx = (e.rvx || 0) + (-(e.rcx || 0) * k - (e.rvx || 0) * c) * dt;
    e.rvy = (e.rvy || 0) + (-(e.rcy || 0) * k - (e.rvy || 0) * c) * dt;
    e.rcx = clamp((e.rcx || 0) + e.rvx * dt, -10, 10);
    e.rcy = clamp((e.rcy || 0) + e.rvy * dt, -10, 10);
    e.twv = (e.twv || 0) + (-(e.tw || 0) * 110 - (e.twv || 0) * 11) * dt;
    e.tw = clamp((e.tw || 0) + e.twv * dt, -0.24, 0.24);
  }
  // the Abomination's tail, up over its back to hose and down again (here, every frame: asked only while it wasn't busy, it
  // never came up, and the acid came out of a tail lying on the street behind it)
  if (bt === 'abom')
    e.hoseR =
      (e.hoseR || 0) +
      ((e.st === 'act' && (e.act === 'hosewind' || e.act === 'hose') ? 1 : 0) - (e.hoseR || 0)) * Math.min(1, dt * 7);
  if (e.st !== e.stWas) {
    e.stWas = e.st;
    e.stAge = 0;
  } else e.stAge = (e.stAge || 0) + dt; // how long it's been at what it's doing: a charge builds up to speed
  e.wind = e.clawT > (e.clawW || 0.75) - 0.55 ? ((e.clawW || 0.75) - e.clawT) / 0.55 : 0;
  e.stg = Math.max(0, (e.stg || 0) - dt * e.maxHp * 0.008);
  e.turnT = Math.max(0, (e.turnT || 0) - dt);
  if (e.recT > 0.25 && !e.recWas) sfx.grunt(e.x, e.y);
  e.recWas = e.recT > 0.25; // an opening: it sags and catches its breath
  e.tvx = e.tvy = 0;
  if (e.chase && !(e.stunT > 0) && !(e.emerge < 1)) {
    const X = chaseTarget(e);
    if (X) chasePace(e, X, false);
  } // on the road it keeps running with the truck whatever else it's doing (chase.js); the turn below sets its own pace
  if (G) {
    const sp = Math.hypot(e.vx, e.vy),
      sd = Math.floor((e.stride || 0) * 2);
    if (sp > 30 * GK && sd !== e.stepI) {
      e.stepI = sd;
      const d = Math.hypot(GS.P.x - e.x, GS.P.y - e.y);
      if (d < 520 * GK) shake(0.03 * (1 - d / (520 * GK)) * (bt === 'roadkill' ? 1.4 : 1));
      {
        const fa = e.a ?? 0,
          side = sd & 1 ? 1 : -1,
          off = e.r * 1.05;
        dust(
          e.x - Math.sin(fa) * side * off - Math.cos(fa) * 10 * GK,
          e.y + Math.cos(fa) * side * off - Math.sin(fa) * 10 * GK,
          2,
          30,
          0.8,
          0.6,
          FOOT_DUST
        );
      } // kicked up beside the foot, not over the body: the street's own grey-brown (white dust glowed pink under
      // Engine 4's red strobe)
      if (e.mut) {
        if (thr('gstep', 100)) sfx.hands(e.x, e.y, 1.2 * clamp(1 - d / 900, 0.2, 1)); // (six hands on the road)
      } else if (bt === 'roadkill' && thr('ghoof', 120)) {
        const b = spat(e.x, e.y),
          v = 0.07 * clamp(1 - d / 700, 0, 1); // hooves: the beat of them quicker as it runs
        for (let i = 0; i < (sp > 95 ? 3 : 2); i++)
          noise(0.045, v * rand(0.7, 1.1), rand(900, 1500), 380, 'bandpass', i * (sp > 95 ? 0.07 : 0.16), b);
        noise(0.12, v * 1.6, 200, 60, 'lowpass', 0, b);
      } else if (thr('gstep', 160)) noise(0.14, 0.12 * clamp(1 - d / 900, 0, 1), 180, 50, 'lowpass', 0, spat(e.x, e.y));
    }
  } // weight: every footfall
  if (e.rev < 1) e.rev = Math.min(1, e.rev + dt / (e.revT || 0.8)); // out of the dark into the light (draw-enemies.js)
  if (GS.state === 'cine') {
    // its entrance: it does what the scene says (comes out, walks a few steps, stands and roars), nothing more
    const c = e.cine;
    if (c && c.t > 0) {
      c.t -= dt;
      if (c.path) {
        const w = c.path[c.i],
          dx = w[0] - e.x,
          dy = w[1] - e.y,
          d = Math.hypot(dx, dy);
        if (d < Math.max(5, c.sp * dt * 1.5)) {
          if (++c.i >= c.path.length) c.t = 0;
        } else {
          c.vx = (dx / d) * c.sp;
          c.vy = (dy / d) * c.sp;
        }
      } // (along a way round things, point by point: boss-flow.js flowWay)
      e.tvx = c.vx;
      e.tvy = c.vy;
      e.face = e.a = Math.atan2(c.vy, c.vx);
      if (e.st === 'roar' && c.t > 0) e.st = 'move';
      if (c.fn) c.fn(e, dt);
      if (c.t <= 0 && c.turn) e.face = e.a = Math.atan2(GS.P.y - e.y, GS.P.x - e.x); // (out, it turns on you)
      if (c.t <= 0 && c.roar) {
        e.st = 'roar';
        e.stT = e.busyT = c.roar;
        sfx.roar(e.x, e.y, bt);
        shake(0.35);
      }
    } else if (e.st === 'roar') {
      e.stT -= dt;
      if (e.stT <= 0) e.st = 'move';
    }
    return;
  }
  if (e.spinT > 0) {
    e.spinT -= dt;
    e.stunT -= dt;
    const k = Math.min(1, e.spinT);
    e.a += dt * 7 * k;
    e.face = e.a;
    const va = e.a + Math.PI * 0.9;
    e.tvx = Math.cos(va) * 240 * GK * k;
    e.tvy = Math.sin(va) * 240 * GK * k; // the venting tank throws it around
    if (Math.random() < 0.7) {
      const bx = e.x - Math.cos(e.a) * 40 * GK,
        by = e.y - Math.sin(e.a) * 40 * GK;
      part({
        k: 2,
        x: bx,
        y: by,
        vx: -Math.cos(e.a) * 220 + rand(-30, 30),
        vy: -Math.sin(e.a) * 220 + rand(-30, 30),
        life: rand(0.5, 0.9),
        max: 0.9,
        size: rand(0.5, 0.9),
        grow: 2.2,
        drag: 2,
        rot: rand(0, TAU),
        vr: rand(-2, 2),
        c: [0.82, 0.82, 0.8],
      });
    }
    if (GS.state === 'play' && hitsP(e.x, e.y, e.r * 0.9) && thr('spinhit', 600)) hurtPlayer(e.dmg * 0.6, e.x, e.y);
    if (e.spinT <= 0) {
      e.stunT = Math.max(e.stunT, 0.9);
    }
    return;
  }
  if (e.stunT > 0) {
    e.stunT -= dt;
    e.vx *= 0.8;
    e.vy *= 0.8;
    if (e.stunT <= 0) e.recT = 0.6;
    return;
  } // reeling: armour down
  if (e.st === 'roar') {
    e.stT -= dt;
    if (e.stT <= 0) {
      e.st = 'move';
      e.recT = 0;
    }
    return;
  }
  // ---- the charge (Abomination from phase 2, Roadkill always): rear up, a lane on the ground shows the line, then it comes
  if (e.st === 'rear') {
    if (Math.random() < 0.5)
      dust(e.x - e.lx * e.r * 0.8 + rand(-14, 14), e.y - e.ly * e.r * 0.8 + rand(-14, 14), 1, 50, 1, 0.6); // pawing the ground before it goes
    e.stT -= dt;
    // it watches you the whole time it paws the ground, and turns to where you're heading; the last moment before it
    // goes it has made up its mind. The way it's facing then is the way it comes: change yours, or roll. (It used to
    // swing round to a new line as it set off, with nothing to show it)
    if (!e.bait && GS.state === 'play' && e.stT > REAR_LOCK) {
      const pv = Math.hypot(GS.P.vx, GS.P.vy),
        vk = pv > 260 * GK ? (260 * GK) / pv : 1,
        t = clamp(Math.hypot(GS.P.x - e.x, GS.P.y - e.y) / (760 * GK), 0.1, 0.45) + REAR_LOCK,
        a = Math.atan2(GS.P.y + GS.P.vy * vk * t - e.y, GS.P.x + GS.P.vx * vk * t - e.x),
        b = Math.atan2(e.ly, e.lx) + clamp(angDiff(Math.atan2(e.ly, e.lx), a), -9 * dt, 9 * dt);
      e.lx = Math.cos(b);
      e.ly = Math.sin(b);
    } else if (e.bait && !e.bait.dead && e.chase) {
      const a = Math.atan2(e.bait.y - e.y, e.bait.x - e.x);
      e.lx = Math.cos(a);
      e.ly = Math.sin(a);
    } // (on the road it's running as it paws: it keeps the car in its eye)
    e.face = Math.atan2(e.ly, e.lx);
    if (e.stT <= 0) {
      e.st = 'charge';
      e.stT =
        e.bait && !e.bait.dead ? clamp(Math.hypot(e.bait.x - e.x, e.bait.y - e.y) / (760 * GK) + 0.25, 0.6, 2.2) : 0.95; // (far enough to reach the car it's after)
      sfx.roar(e.x, e.y);
    }
    return;
  }
  if (e.st === 'charge') return bossCharge(G, bt, dt, e, ph);
  // ---- Abomination's leap
  if (e.st === 'crouch') {
    e.stT -= dt;
    e.face = Math.atan2(e.ty - e.y, e.tx - e.x);
    if (e.stT <= 0) {
      e.st = 'leap';
      e.stT = e.ldur;
      e.sx = e.x;
      e.sy = e.y;
      sfx.roar(e.x, e.y);
      dust(e.x, e.y, 12, 120, 1.6, 1);
    }
    return;
  }
  if (e.st === 'leap') return bossLeap(dist, dt, e, ph);
  // ---- the Gravekeeper's grave slam: the spade goes up, then down; the ground splits toward you and the dead climb out along the crack
  if (e.st === 'gslam') {
    e.stT -= dt;
    e.face = e.ga;
    if (e.stT <= 0) {
      e.st = 'move';
      e.recT = 1.3;
      graveCrack(e, e.ga, ph, true);
      if (e.gfan) {
        e.gfan = false;
        graveCrack(e, e.ga - 0.42, ph, false);
        graveCrack(e, e.ga + 0.42, ph, false);
      }
      if (ph >= 1 && !e.gs2 && GS.state === 'play') {
        e.gs2 = true;
        e.recT = 0;
        e.ga = Math.atan2(GS.P.y - e.y, GS.P.x - e.x);
        e.st = 'gslam';
        e.stT = 0.55;
        e.busyT = 0.55 + 1.3;
        e.clawW = 0.55;
        e.clawT = 0.55;
        bossWarn({ lane: true, x: e.x, y: e.y, a: e.ga, len: 300, w: 46, dur: 0.55, k: 'dead' });
        sfx.bell(e.x, e.y);
      } else e.gs2 = false; // hurt, it wrenches the spade free and brings it down again where you went
    }
    return;
  }
  // ---- Patient Zero: the scream (a long breath in first) and the IV-pole swing
  if (e.st === 'inhale') {
    e.stT -= dt;
    if (Math.random() < 0.3)
      part({
        k: 2,
        x: e.x + Math.cos(e.a) * 40 * GK,
        y: e.y + Math.sin(e.a) * 40 * GK,
        vx: -Math.cos(e.a) * 40,
        vy: -Math.sin(e.a) * 40,
        life: 0.5,
        max: 0.5,
        size: 0.4,
        grow: 0.5,
        drag: 1,
        c: [0.5, 0.52, 0.5],
      });
    if (e.stT <= 0) {
      e.st = 'move';
      e.recT = bt === 'pz' ? 1.4 : 1.0;
      if (bt === 'pz') pzScream(e, ph);
      else {
        screamAt(e);
        makeNoise(e.x, e.y, 1600, false, false);
        sfx.roar(e.x, e.y);
      }
      shake(0.35);
    }
    return;
  }
  // ---- the Fire Chief's overhead chop: the axe goes back over the helmet, then down along a line; it sticks in the ground for a moment
  if (e.st === 'brace') {
    e.stT -= dt;
    if (e.ra !== undefined) e.face = e.ra; // squared up to the line it showed
    if (Math.random() < 0.4) dust(e.x - Math.cos(e.face) * 40, e.y - Math.sin(e.face) * 40, 1, 40, 1, 0.6);
    if (e.stT <= 0) {
      const a = e.ra ?? Math.atan2(GS.P.y - e.y, GS.P.x - e.x); // down the line it showed
      e.lx = Math.cos(a);
      e.ly = Math.sin(a);
      e.st = 'rush';
      e.stT = e.line ? e.line / (600 * GK) + 0.12 : 0.55; // (down his fire lines, all the way to you: chief-moves.js)
      sfx.roar(e.x, e.y);
    }
    return;
  }
  if (e.st === 'rush') {
    e.stT -= dt;
    e.face = Math.atan2(e.ly, e.lx);
    e.tvx = e.vx = e.lx * 600 * GK * runUp(e);
    e.tvy = e.vy = e.ly * 600 * GK * runUp(e);
    if (Math.random() < 0.6) dust(e.x, e.y, 1, 40, 1.2, 0.7);
    if (GS.state === 'play' && hitsP(e.x + e.lx * 30 * GK, e.y + e.ly * 30 * GK, e.r * 0.9) && !e.rushHit) {
      e.rushHit = true;
      hurtPlayer(e.dmg * 0.9, e.x, e.y);
      GS.P.vx += e.lx * 520 * GK;
      GS.P.vy += e.ly * 520 * GK;
      shake(0.3);
      sfx.crunch(GS.P.x, GS.P.y);
    }
    const edge =
      (e.x < 3 * TILE + e.r && e.lx < 0) ||
      (e.x > WW - 3 * TILE - e.r && e.lx > 0) ||
      (e.y < 3 * TILE + e.r && e.ly < 0) ||
      (e.y > WH - 3 * TILE - e.r && e.ly > 0);
    if (e.stT <= 0 || edge || (e.line && chiefLevel(e))) {
      e.st = 'move';
      e.rushHit = false;
      e.recT = 0.7;
      e.turnT = 0.9;
      if (e.line) {
        e.line = 0;
        chiefLineEnd(e); // down the fire line to you (chief-moves.js)
      }
      e.vx *= 0.3;
      e.vy *= 0.3;
    }
    return;
  } // it overshoots and has to turn round: a window
  if (e.st === 'chop') return bossChop(dt, e, ph);
  if (e.st === 'pswing') {
    e.stT -= dt;
    e.spin = (e.spin || 0) + dt * (e.stT < 0.35 ? 18 : 2);
    if (e.stT <= 0) {
      const R0 = e.ps2 ? 175 : 135;
      e.st = 'move';
      e.recT = 1.0;
      e.spin = 0;
      if (hitsP(e.x, e.y, R0 * GK)) hurtPlayer(e.dmg * 1.15, e.x, e.y);
      ring(e.x, e.y, 12, R0, 0.3, [1.4, 1.4, 1.2], 0.7);
      sfx.crunch(e.x, e.y);
      shake(0.3);
      if (bt === 'pz' && ph >= 1 && !e.ps2 && GS.state === 'play') {
        e.ps2 = true;
        e.recT = 0;
        e.st = 'pswing';
        e.stT = 0.5;
        e.busyT = 0.5 + 1.4;
        bossWarn({ x: e.x, y: e.y, r: 175, dur: 0.5, k: 'slam', follow: e });
        sfx.poleWhoosh(e.x, e.y);
      } else e.ps2 = false;
    }
    return;
  } // hurt, it steps into a second, wider swing: don't walk back in after the first
  if (e.st === 'sprint') return bossSprint(dt, e, ph);
  if (e.dv && e.st !== 'delve') {
    e.dv = null;
    e.under = false;
    e.z = 0;
  } // (broken off some way: never left down there)
  if (e.st === 'delve') return tickDelve(e, dt, ph); // under the hill (grave-pits.js)
  if (e.st === 'pit') return tickPit(e, dt); // in an open grave (grave-pits.js)
  if (e.st === 'act') {
    e.stT -= dt;
    if (e.actFace !== undefined) e.face = e.actFace;
    if (e.actTick) e.actTick(dt);
    if (e.stT <= 0) {
      const f = e.actFn;
      e.st = 'move';
      e.actFn = e.actTick = null;
      e.actFace = undefined;
      if (e.actRec) e.recT = Math.max(e.recT, e.actRec);
      if (f) f();
    }
    return;
  }
  if (bt === 'grave' && pitStep(e, ph)) return; // round an open grave, or blind, into it
  // the Gravekeeper with its lantern smashed: blind, it goes for the last gunshot it heard
  if (bt === 'grave' && e.blindT > 0) {
    e.blindT -= dt;
    const heard = GS.time - NOISE.t < 2.5 && d2(NOISE.x, NOISE.y, e.x, e.y) < (NOISE.r || 900 * GK) ** 2;
    if (heard) {
      e.hx2 = NOISE.x;
      e.hy2 = NOISE.y;
    }
    if (e.blindT <= 0) showStreak('He found you', 'His lantern is broken, but he knows where you are now');
    else if (dist > 130 * GK) {
      const tx = e.hx2 ?? e.x,
        ty = e.hy2 ?? e.y,
        a = Math.atan2(ty - e.y, tx - e.x),
        d = Math.hypot(tx - e.x, ty - e.y);
      if (d > 40 * GK) {
        e.face = a;
        e.tvx = Math.cos(a) * e.sp * 1.2;
        e.tvy = Math.sin(a) * e.sp * 1.2;
      } else e.face += dt * 0.8;
      if (Math.random() < dt * 0.8) sfx.grunt(e.x, e.y);
      return;
    }
  }
  // ---- walking and choosing the next move
  if (
    bt === 'pz' &&
    ph >= 1 &&
    Math.hypot(e.vx, e.vy) > 20 * GK &&
    (e.trailT = (e.trailT || 0) - dt) <= 0 &&
    GS.pools.length < 40
  ) {
    e.trailT = 0.5;
    GS.pools.push({
      x: e.x - Math.cos(e.a) * 30 * GK,
      y: e.y - Math.sin(e.a) * 30 * GK,
      r: 28 * GK,
      life: 4.5,
      max: 4.5,
      dmg: 5 * (1 + 0.04 * GS.wave),
      rot: rand(0, TAU),
      v: randi(0, 3),
    });
  } // it bleeds infection where it walks: the room to move shrinks
  if (bt === 'grave' && ph >= 1)
    for (const fg of GS.freshGraves)
      if (!fg.used && d2(fg.x, fg.y, GS.P.x, GS.P.y) < (30 * GK) ** 2) {
        fg.used = true;
        const z = makeEnemy('mini', fg.x, fg.y);
        z.emerge = 0.4;
        z.aw = 9;
        hurtPlayer(8 * (1 + 0.04 * GS.wave), fg.x, fg.y, 'the Gravekeeper');
        GS.P.daze = Math.max(GS.P.daze || 0, 0.6);
        dust(fg.x, fg.y, 8, 80, 1.2, 1);
        chips(fg.x, fg.y, 6, [0.4, 0.3, 0.2], 4, 200);
        sfx.dig(fg.x, fg.y);
      } // a hand out of a fresh grave
  const br = bt === 'chief' ? chiefBreach(e, dt) || chiefRestock(e, dt, dist) : e.chase ? null : shutOut(e, dt); // the Fire Chief: straight at the wall you're behind, and through it; out of flares, back to his engine for more
  if (br) [ux, uy] = br;
  const round = e.gLos === false && !br; // on its way round a building
  const k = br || round ? 1 : dist > 240 * GK ? 1 : dist < 150 * GK ? -0.35 : 0.25,
    slow =
      (e.recT > 0 ? 0.25 : 1) *
      (GS.time - (e.hoseT ?? -9) < 0.12 ? JETW.wade : 1) * // (into the hose)
      (bt === 'abom' && dist > ABOM.far * GK
        ? ABOM.farSp
        : bt === 'grave' && dist > GRAVE.far * GK
          ? GRAVE.farSp
          : bt === 'chief' && dist > CHIEF.far * GK
            ? CHIEF.farSp
            : 1); // (kept off, it scuttles, he strides)
  // (it keeps to the way, however near you are across the wall, and where you can't see it, it doesn't dawdle)
  const side = br || round ? 0 : 0.3,
    hurry =
      round &&
      (e.x < cam.x - 60 * GK || e.x > cam.x + viewW + 60 * GK || e.y < cam.y - 60 * GK || e.y > cam.y + viewH + 60 * GK)
        ? 2
        : 1;
  if (hurry > 1) longWay(e, dt);
  else e.farT = 0;
  e.tvx = (ux * k - uy * side) * e.sp * spMul * slow * hurry;
  e.tvy = (uy * k + ux * side) * e.sp * spMul * slow * hurry;
  if (e.emerge < 1) return;
  // close-range swing: no circle on the ground; the arm (or spade, or sign) is drawn back first
  const sweep = bt === 'grave' || bt === 'chief',
    reach = (bt === 'grave' ? 165 : bt === 'roadkill' || bt === 'chief' ? 150 : bt === 'pz' && e.mut ? 175 : 130) * GK, // (changed, Patient Zero's arms reach to its knees)
    swingR = (bt === 'grave' ? 150 : bt === 'chief' ? 140 : 95) * GK;
  e.stuckT = Math.max(0, (e.stuckT || 0) - dt);
  if (dist < reach + 30 * GK && e.clawT <= 0 && e.recT <= 0 && GS.time > (e.swingCd || 0)) {
    e.clawW = 0.85;
    e.clawT = 0.85;
    e.swingCd = GS.time + (sweep ? 1.6 : 1.1);
    const lockA = e.face,
      tok = (e.atk = (e.atk || 0) + 1);
    sfx.grunt(e.x, e.y);
    GS.later.push({
      t: 0.55,
      fn: () => {
        if (e.dead || e.atk !== tok || e.stunT > 0 || GS.state !== 'play') return;
        if (sweep) {
          const d = Math.hypot(GS.P.x - e.x, GS.P.y - e.y),
            da = Math.abs(angDiff(lockA, Math.atan2(GS.P.y - e.y, GS.P.x - e.x)));
          ring(e.x + Math.cos(lockA) * 80 * GK, e.y + Math.sin(lockA) * 80 * GK, 10, 120, 0.25, [1.2, 1.0, 0.7], 0.7);
          if (d < (bt === 'grave' ? 130 * GK : swingR) + 40 * GK + GS.P.r * 0.3 && da < 0.9)
            hurtPlayer(e.dmg * (bt === 'grave' ? 0.9 : 1.1), e.x, e.y);
        } else {
          const [cx, cy] = toWorld(e, bt === 'roadkill' ? 120 : 130, 0);
          ring(cx, cy, 10, 90, 0.25, [2.2, 0.5, 0.4], 0.9);
          if (hitsP(cx, cy, swingR)) hurtPlayer(e.dmg * 1.1, e.x, e.y);
        }
        sfx.crunch(e.x, e.y);
        shake(0.2);
      },
    });
  }
  if (e.busyT > 0) return;
  if (e.chase) return bossRoadkillChase(dt, e, ph); // on the road after the truck (chase.js)
  // bosses only start a big move when nothing else big is going on; each one leaves an opening afterwards
  e.leapT -= dt;
  e.mortT -= dt;
  e.summonT -= dt;
  e.chargeT -= dt;
  e.scrT = (e.scrT ?? 5) - dt;
  e.swT = (e.swT ?? 3) - dt;
  e.tailT -= dt;
  e.k2T = (e.k2T ?? 7) - dt;
  const lead = (t, spread = 0) => {
    const a = rand(0, TAU),
      d = spread ? rand(0, spread) : 0,
      pv = Math.hypot(GS.P.vx, GS.P.vy),
      vk = pv > 260 * GK ? (260 * GK) / pv : 1;
    return [
      clamp(GS.P.x + GS.P.vx * vk * t + Math.cos(a) * d, 3 * TILE + 20 * GK, WW - 3 * TILE - 20 * GK),
      clamp(GS.P.y + GS.P.vy * vk * t + Math.sin(a) * d, 3 * TILE + 20 * GK, WH - 3 * TILE - 20 * GK),
    ];
  };
  // ================= ABOMINATION: the acid hose, lamp-smashing leaps, egg pods =================
  if (bt === 'abom') return bossAbom(dist, dt, e, lead, ph);
  // ================= ROADKILL: hunts whatever screams, rolls tyres, throws its sign =================
  if (bt === 'roadkill') return bossRoadkill(dist, dt, e, lead, ph, spMul);
  // ================= GRAVEKEEPER: the lantern, the spade, the graves =================
  if (bt === 'grave') return bossGrave(dist, dt, e, lead, ph);
  // ================= FIRE CHIEF: the rush, the axe, the flares and extinguishers, the crew on the radio =================
  if (bt === 'chief') return bossChief(dist, dt, e, lead, ph);
  // ================= PATIENT ZERO: the scream you hide from, thrown bodies, the pole, the infection it leaves =================
  if (bt === 'pz') return bossPz(dist, dt, e, lead, ph);
}

// the long way round, out of sight: a building the length of the hospital takes half a minute to walk round, and the way
// round it turns about each time you step in or out of a door, so it could walk to and fro behind it all night. After a
// moment of that it comes on from nearer, still out of your sight and with some way to come
const LONG = { way: 34, near: [14, 26], t: 2.5 }; // (the giants' map counts two to a tile)
function longWay(e, dt) {
  const at = Math.floor(e.y / TILE) * MW + Math.floor(e.x / TILE);
  e.farT = e.st === 'move' && !e.chase && !(e.stunT > 0) && flowBig[at] >= LONG.way ? (e.farT || 0) + dt : 0;
  if (e.farT < LONG.t) return;
  e.farT = 0;
  let best = -1,
    bd = 1e9;
  for (let y = 4; y < MH - 4; y++)
    for (let x = 4; x < MW - 4; x++) {
      const i = y * MW + x;
      if (gblk[i] || flowBig[i] < LONG.near[0] || flowBig[i] > LONG.near[1]) continue;
      const X = (x + 0.5) * TILE,
        Y = (y + 0.5) * TILE,
        m = 70;
      if (X > cam.x - m && X < cam.x + viewW + m && Y > cam.y - m && Y < cam.y + viewH + m + 40) continue;
      const d = d2(X, Y, e.x, e.y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
  if (best < 0) return; // (nowhere near that you can't see: it walks)
  e.x = ((best % MW) + 0.5) * TILE;
  e.y = (((best / MW) | 0) + 0.5) * TILE;
  e.vx = e.vy = 0;
  e.unw = null;
}
