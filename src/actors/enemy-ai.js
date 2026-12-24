/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { thaw } from '../game/truckpark.js';
import { riverBetween } from '../game/drawbridge.js';
import { BLOW, SWIPE } from './enemy-shape.js';
import { shutDoorAcross } from '../game/doors.js';
import { heroSay } from '../audio/barks.js';
import { GK, bodyParts, strideLen } from '../core/scale.js';
import { PILE, pileAt } from '../world/piles.js';
import { seenFrom } from '../world/lights.js';
import { GS } from '../core/gs.js';
import { TAU, angDiff, orNum, clamp, d2, damp, lerp, rand, randi } from '../core/util.js';
import { saveMeta } from '../core/settings.js';
import { viewH, viewW } from '../render/sprites.js';
import { R } from '../render/atlas.js';
import { MH, MW, TILE, WH, WW, cars, ttype } from '../world/map.js';
import { GIANT_STOP, collide, fenceAt, flow, flowBig, gblk, los, steer, walkLine } from '../world/nav.js';
import { updateLegs } from './legs.js';
import { sfx } from '../audio/sfx.js';
import { cam } from '../game/state.js';
import { showStreak } from '../ui/callouts.js';
import { ET, makeEnemy } from './enemies.js';
import { spawnNear } from '../game/waves.js';
import {
  HUMAN,
  bleed,
  bloodOf,
  chips,
  decal,
  distort,
  dust,
  floatText,
  part,
  pool,
  shake,
  sparks,
} from '../render/effects.js';
import { SHIELD_TURN, hurtPlayer, killEnemy, releaseGrab, shieldUp, tripOver } from '../game/combat.js';
import { bigHit, toWorld } from './projectiles.js';
import { updateQueen } from './queen.js';
import { BILE, BLOOD } from '../render/draw-enemies.js';
import { downAt, downEl, lyMove, lyState, lyThud } from '../render/draw-bodies.js';
import { breakTile, corpseMass, ragKick } from '../world/physics.js';
import { burnTick, carAt, damageCar } from '../world/fire.js';
import { poundCar, screamAt } from '../game/noise.js';
import { tip } from '../audio/radio.js';
import { budTarget, objTarget } from '../game/objective-update.js';
import { lastFew, specialTick } from './specials.js';
import { dirPace, dirRelax } from '../game/director.js';
import { feedSight, feedTick, stopFeed } from './feeding.js';
import { idleFace, idleTick, pinTick } from './idle.js';
// a giant that has stopped getting anywhere while it walks, pressed into a building or caught inside one, is walked out
// to the nearest open street it can move on from (a tile clear of buildings that its own path map can reach)
function giantWedge(e, dt) {
  e.wgT = (e.wgT || 0) + dt;
  if (e.wgT < 1) return;
  e.wgT = 0;
  const moved = Math.hypot(e.x - (e.wgX ?? e.x + 99), e.y - (e.wgY ?? e.y + 99));
  e.wgX = e.x;
  e.wgY = e.y;
  const cx = Math.floor(e.x / TILE),
    cy = Math.floor(e.y / TILE),
    i = cy * MW + cx,
    bad = gblk[i] || flowBig[i] >= 65535;
  const far = !GS.P || Math.hypot(GS.P.x - e.x, GS.P.y - e.y) > e.r * (e.sc || 1) * 2.2 + 60 * GK; // not just standing over you, fighting
  e.wgN = (e.st === 'move' || !e.st) && (bad || (moved < 18 * GK && far)) && !(e.stunT > 0) ? (e.wgN || 0) + 1 : 0;
  if (e.wgN < (bad ? 2 : 3)) return;
  e.wgN = 0;
  for (let r = 1; r <= 9; r++)
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || x < 3 || y < 3 || x >= MW - 3 || y >= MH - 3)
          continue;
        const j = y * MW + x;
        if (gblk[j] || flowBig[j] >= 65535) continue;
        e.unw = { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, t: 2.5 + r * 0.3 };
        return;
      }
}
// what the dead see: a wide cone ahead of them, and anything right at their back
export const SIGHT = { half: 1.92, behind: 60 * GK };
// one of the dead going for the siege house, while there is still a siege: once it's over (won or lost) they are
// just the night's dead again, and any that can't reach you come round nearer like the rest (a siege-bound straggler
// used to wander the map for good, and the last lurkers lay waiting on it, so the night never ended)
// (nor one that's been stuck out there, getting no nearer the house: that one comes round too)
export const sieging = e => !!e.sg && !!GS.obj && GS.obj.type === 'siege' && !GS.obj.done && !((e.sgT || 0) > 12);
// one of them pounding on a door or a board: where it means to be
export const pounding = e => GS.time - (e.boardT ?? -9) < 2;
// one that can't or won't come (stuck behind something, lost in a corner, milling where its horde gathered): it climbs
// back out of the dark just out of sight of you, and comes for you this time, not back to whatever noise it stood at
// how fast a body on its feet can come round, radians a second: a hound's quick, the big ones slow; a runner's quicker
// than a walker
const turnRate = e =>
  e.type === 'hound'
    ? 7
    : e.big || e.type === 'beetle' || e.brute
      ? 1.7
      : e.type === 'hopper' || e.kind === 'spore'
        ? 2.4
        : e.run || e.st === 'sprint'
          ? 5.2
          : e.crawl
            ? 2.2
            : 3.4;

export function comeRound(e, r0 = 420, r1 = 560) {
  if (riverBetween(e.x, GS.P.x)) return; // (cut off by the drawbridge: it waits at the water like the rest)
  if (e.hunt && GS.time - (e.roundT ?? -99) < 15) return; // (brought round a moment ago and on its way: let it come)
  e.roundT = GS.time;
  const [sx, sy] = spawnNear(r0, r1);
  e.hunt = true; // (and it keeps coming: it doesn't lose you and wander off again)
  if (e.lurk === 'lie') {
    e.lurk = null;
    e.down = Math.min(e.down || 0, downAt(e, 0.95));
  } // (a lurker brought round has given up its act)
  e.offN = 0;
  e.x = sx;
  e.y = sy;
  e.vx = e.vy = e.kx = e.ky = 0;
  e.emerge = 0;
  e.aw = 9;
  e.lure = null;
  e.dormant = false;
  if (e.st !== 'move') {
    e.st = 'move';
    e.stT = 0.6;
  }
  e.noProg = 0;
  e.sgT = 0;
  e.lastPD = 1e9;
}
export function updateEnemy(e, dt, p) {
  if (e.dead) return;
  e.flash = Math.max(0, e.flash - dt);
  e.squash = Math.max(0, e.squash - dt);
  e.wob = Math.max(0, e.wob - dt * 4);
  if (e.emerge < 1) {
    e.emerge = Math.min(1, e.emerge + dt * (e.emRate || (e.type === 'queen' ? 0.7 : 2.2)));
    if (Math.random() < dt * 20) dust(e.x, e.y, 1, 30, 0.6, 0.6);
  }
  if (!GS.queue.length && GS.enemies.length <= 3 && e.type !== 'flower' && e.type !== 'queen' && !e.big)
    e.sp = Math.max(e.sp, ET[e.type].sp * GK * 1.25); // the last stragglers hurry; a boss keeps its own pace
  e.losT -= dt;
  if (e.losT <= 0) {
    e.losT = 0.25;
    e.los = e.fly || e.big ? true : los(e.x, e.y, p.x, p.y);
    if (e.room && e.los && shutDoorAcross(e.x, e.y, p.x, p.y)) e.los = false; // in a building's room: not through its shut door (game/inside.js)
    // going the long way round something it sees you through (a chain-link fence, the river): till the way straight at
    // you is clear, or it'd turn back to the fence after a second or two, again and again
    if (e.longT > GS.time || (!e.fly && !e.big && fenceAt(e.x, e.y))) {
      if (walkLine(e.x, e.y, p.x, p.y)) e.longT = 0;
      else {
        if (!(e.longT > GS.time)) e.longT = GS.time + 60; // (up against the wire)
        e.flowT = GS.time + 0.5;
      }
    }
  }
  // awareness: they see you, hear you, or get hit; otherwise they amble
  const pd2 = d2(e.x, e.y, p.x, p.y),
    allAw = e.big || e.fly || e.type === 'wasp' || e.type === 'flower' || !!GS.evac || e.hunt || (lastFew() && !e.room); // (a building's dead keep to their rooms till they see or hear you)
  const sr = seenFrom(); // further when you stand in lamplight (lights.js)
  // they see what is in front of them: behind one that hasn't noticed you, you can come almost within arm's reach
  const sees =
    e.los &&
    e.kind !== 'blind' &&
    (pd2 < SIGHT.behind * SIGHT.behind ||
      e.aw > 0 ||
      Math.abs(angDiff(e.a, Math.atan2(p.y - e.y, p.x - e.x))) < SIGHT.half);
  if (sees && pd2 < (sr * feedSight(e)) ** 2) {
    if (!(e.aw > 0)) e.wokeT = GS.time;
    e.aw = Math.max(e.aw || 0, 4);
  }
  e.aw = (e.aw || 0) - dt;
  if (e.hunt) e.aw = Math.max(e.aw, 3); // brought round for you (comeRound): it doesn't lose you, nor a horde's route take it back
  if (!(e.aw > 0) && !e.lure && e.kind !== 'blind' && !e.feed && !e.idle) {
    e.idleT = (e.idleT || 0) + dt;
    if (e.idleT > 22) {
      e.idleT = 0;
      e.aw = 6;
    }
  } else e.idleT = 0; // nothing stays lost for long: sooner or later they find your scent
  if (e.kind && specialTick(e, dt, p)) return; // the special infected move themselves (see actors/specials.js)
  let lure = e.lure;
  if (lure && (lure.dead || !(lure.alarm > 0))) lure = e.lure = null;
  if (lure && sees && pd2 < ((lure.flare ? 110 : 200) * GK) ** 2) {
    lure = e.lure = null;
    e.aw = 4;
  }
  if (e.trait) {
    if (!e.tipped && e.los && pd2 < (450 * GK) ** 2 && GS.state === 'play') {
      e.tipped = 1;
      tip('el_' + e.trait);
    }
  }
  const aware = allAw || e.aw > 0;
  e.unaw = !aware; // for a quiet kill (combat.js): it has not noticed you
  const ot = objTarget(e) || budTarget(e, pd2);
  // unaware, with nothing else to go for: a body to feed on (feeding.js); aware, it gets up off it
  let fd = null;
  if (e.feed && (aware || lure || ot || e.down > 0 || e.crawl || e.kind)) stopFeed(e);
  else if (!aware && !lure && !ot && !(e.down > 0)) fd = feedTick(e, dt);
  // or, away from you, something of its own for a while: swaying where it stands, beating on a window, going round
  // in circles (idle.js)
  if (e.idle && (aware || lure || ot || e.down > 0 || e.feed)) e.idle = null;
  else if (!fd && !aware && !lure && !ot && !(e.down > 0)) fd = idleTick(e, dt, p);
  if (ot) {
    e.loT = (e.loT || 0) - dt;
    if (e.loT <= 0) {
      e.loT = 0.3;
      e.losO = los(e.x, e.y, ot.x, ot.y);
    }
  }
  const [ux, uy, dist] = ot
      ? e.losO
        ? steer(e, ot.x, ot.y, null, true)
        : steer(e, ot.x, ot.y, ot.flow || flow)
      : lure
        ? steer(e, lure.x, lure.y, lure.flow)
        : Array.isArray(fd)
          ? steer(e, fd[0], fd[1], null, true)
          : steer(e, p.x, p.y),
    em = e.emerge >= 1;
  const M = moveKind(e, dt, p, pd2, allAw, sees, lure, aware, ot, fd, ux, uy, dist, em);
  if (M.gone) return;
  let tvx = M.tvx,
    tvy = M.tvy,
    face = M.face,
    rate = M.rate;
  if (!aware && !lure && !ot && e.st !== 'leap' && e.st !== 'charge') {
    const w = Math.sin(GS.time * 0.5 + e.id * 1.7) * 0.6,
      c = Math.cos(w),
      sn = Math.sin(w),
      nx = tvx * c - tvy * sn,
      ny = tvx * sn + tvy * c;
    tvx = nx * 0.7;
    tvy = ny * 0.7;
  } // shambling, not hunting
  if (fd === 'eat' || idleFace(fd) !== undefined || e.riseT > 0) {
    if (e.riseT > 0) e.riseT -= dt;
    tvx = tvy = 0;
    if (fd === 'eat') face = e.feedA;
    else if (idleFace(fd) !== undefined) face = idleFace(fd);
  } // on its knees at a body, feeding; or getting up off them; or standing where it is, at a window or swaying
  if (e.cold > 0) {
    const k = thaw(e, dt);
    tvx *= k;
    tvy *= k;
  } // out of a refrigerated trailer, still half frozen (truckpark.js)
  if (e.slowT > 0) {
    e.slowT -= dt;
    tvx *= 0.45;
    tvy *= 0.45;
    if (Math.random() < dt * 8)
      part({
        k: 0,
        x: e.x + rand(-e.r, e.r),
        y: e.y - e.z + rand(-e.r, e.r),
        vx: 0,
        vy: -30,
        life: 0.5,
        max: 0.5,
        size: 0.3,
        c: [0.5, 0.85, 1],
        drag: 1,
      });
  }
  if (e.wakeT > 0) {
    e.wakeT -= dt;
    tvx *= 0.1;
    tvy *= 0.1;
  }
  if (e.frenzy > 0) {
    e.frenzy -= dt;
    tvx *= 1.35;
    tvy *= 1.35;
  }
  if (e.lunge > 0) e.lunge -= dt;
  if (e.crawl) {
    if (e.cfall > 0) {
      e.cfall -= dt;
      tvx = tvy = 0;
      lyMove(e, lyState(e).g);
      if (e.cfall <= 0) lyThud(e);
    } else e.fallA = e.a;
    tvx *= 0.36;
    tvy *= 0.36;
    if (Math.random() < dt * 3)
      decal(
        R['splat' + randi(0, 3)],
        e.x - Math.cos(e.a) * 16 * GK,
        e.y - Math.sin(e.a) * 16 * GK,
        rand(0.12, 0.2),
        [BLOOD[0] * 0.8, BLOOD[1], BLOOD[2], 0.7],
        [0, 0, 0],
        25
      );
  }
  if (e.wbT > 0) e.wbT -= dt;
  if (e.down > 0) {
    const pe = downEl(e);
    e.down -= dt;
    tvx = tvy = 0;
    rate = 10;
    if (e.down > 0) {
      lyMove(e, lyState(e).g);
      if (pe < 0.3 && downEl(e) >= 0.3) lyThud(e);
      const el2 = downEl(e);
      if (el2 > 0.95 && e.fallA !== undefined) {
        if (el2 < 1.26) {
          e.a = e.fallA + (e.sup ? Math.PI : 0);
          e.hl = el2 < 1.12 ? e.a : e.hl;
        } else {
          const tg = Math.atan2(p.y - e.y, p.x - e.x);
          e.a += clamp(angDiff(e.a, tg), -2.2 * dt, 2.2 * dt);
        }
      } // up on its knees it starts to turn toward you, the head first, before it is even standing
    } else {
      e.lyG = 0;
      e.stag = Math.max(e.stag || 0, 0.45);
      e.wbT = 0.75;
    } // back up, facing the way its head lay, then a few unsteady steps
  } else if (e.stag > 0) {
    e.stag -= dt;
    tvx *= 0.2;
    tvy *= 0.2;
  }
  if (e.drip > 0) {
    e.drip -= dt;
    e.dripT = (e.dripT || 0) - dt * Math.min(1, Math.hypot(e.vx, e.vy) / (40 * GK));
    if (e.dripT <= 0) {
      e.dripT = rand(0.22, 0.45);
      pool(e.x + rand(-5, 5) * GK, e.y + rand(-5, 5) * GK, rand(0.07, 0.13), bloodOf(e), 25);
    }
  } // a leg wound leaves a trail
  if (HUMAN[e.type] && e.type !== 'beetle' && !e.crawl && !e.fly && !(e.down > 0) && !(e.z > 2) && (tvx || tvy)) {
    const n = pileAt(e.x, e.y);
    if (n) {
      const k = PILE.dead[Math.min(3, n)];
      tvx *= k;
      tvy *= k;
      if (n >= 3 && !e.lurk && e.vx * e.vx + e.vy * e.vy > (45 * GK) ** 2 && Math.random() < PILE.trip * dt)
        tripOver(e);
    }
  } // wading through the dead (piles.js): slower, and over three or more a walker can go down
  if (e.wbT > 0 && !(e.down > 0) && (tvx || tvy)) {
    const al = Math.cos(angDiff(e.a, Math.atan2(tvy, tvx)));
    tvx *= clamp(al, 0.15, 1);
    tvy *= clamp(al, 0.15, 1);
  } // just up, it turns to face you before it really walks
  if (e.burn > 0 && e.type !== 'queen') {
    const w = Math.sin(GS.time * 9 + e.id) * 0.6,
      c = Math.cos(w),
      s2 = Math.sin(w);
    const nx = tvx * c - tvy * s2,
      ny = tvx * s2 + tvy * c;
    tvx = nx * 1.3;
    tvy = ny * 1.3;
  }
  if ((tvx || tvy) && !e.big && !sieging(e) && e.type !== 'queen' && e.type !== 'egg' && !e.lure) {
    const k = dirPace(e, pd2);
    tvx *= k;
    tvy *= k;
  } // the director's pace for the far crowd (director.js)
  // a body on the move can't turn on the spot: its heading comes round at its own rate (a hound's quick, a brute's
  // slow), and it slows into a sharp turn rather than reversing in a stride. Standing, it can turn where it is
  if (
    (tvx || tvy) &&
    rate &&
    em &&
    !e.lure &&
    !(e.down > 0) &&
    e.type !== 'queen' &&
    e.type !== 'wasp' &&
    e.type !== 'egg'
  ) {
    const ts = Math.hypot(tvx, tvy),
      cs = Math.hypot(e.vx, e.vy),
      want = Math.atan2(tvy, tvx);
    if (cs > 14 * GK) {
      const cur = orNum(e.mh, Math.atan2(e.vy, e.vx)),
        wMax = turnRate(e),
        d = angDiff(cur, want),
        nh = cur + clamp(d, -wMax * dt, wMax * dt),
        slow = Math.max(0.35, Math.cos(Math.min(Math.abs(d), Math.PI / 2)));
      e.mh = nh;
      tvx = Math.cos(nh) * ts * slow;
      tvy = Math.sin(nh) * ts * slow;
    } else e.mh = want;
  }
  if (rate) {
    const k = damp(rate, dt);
    e.vx += (tvx - e.vx) * k;
    e.vy += (tvy - e.vy) * k;
  }
  if (!em) {
    e.vx *= 0.2;
    e.vy *= 0.2;
  }
  const fa =
    Math.hypot(e.vx, e.vy) > 15 * GK &&
    e.type !== 'wasp' &&
    e.type !== 'queen' &&
    e.type !== 'flower' &&
    e.st !== 'rear' &&
    e.st !== 'crouch'
      ? Math.atan2(e.vy, e.vx)
      : face;
  if (e.shield && shieldUp(e) && e.emerge >= 1) e.a += clamp(angDiff(e.a, face), -SHIELD_TURN * dt, SHIELD_TURN * dt);
  else if (e.type === 'queen' && !(e.down > 0)) {
    // a boss is heavy: it winds up into a turn and slows out of it, and a turn has a top speed, lower when it's spent or
    // mid-swing, higher in a charge. That's when you get round its back
    const slow =
        e.recT > 0 ||
        e.stunT > 0 ||
        e.turnT > 0 ||
        e.st === 'chop' ||
        e.st === 'gslam' ||
        e.st === 'roar' ||
        e.st === 'pswing' ||
        e.st === 'inhale' ||
        e.st === 'brace',
      fast = e.st === 'charge' || e.st === 'leap' || e.st === 'rush' || e.st === 'sprint',
      wMax = fast ? 4.5 : slow ? 0.6 : 1.9,
      want = clamp(angDiff(e.a, fa) * 3, -wMax, wMax);
    e.av = (e.av || 0) + (want - (e.av || 0)) * damp(fast ? 9 : 3.5, dt);
    e.a += e.av * dt;
  } else if (!(e.down > 0))
    e.a +=
      angDiff(e.a, fa) *
      damp(
        e.stag > 0 || e.wbT > 0
          ? 2.6
          : e.type === 'queen'
            ? e.st === 'charge' || e.st === 'leap' || e.st === 'rush'
              ? 8
              : e.recT > 0 ||
                  e.stunT > 0 ||
                  e.turnT > 0 ||
                  e.st === 'chop' ||
                  e.st === 'gslam' ||
                  e.st === 'roar' ||
                  e.st === 'pswing' ||
                  e.st === 'inhale' ||
                  e.st === 'brace'
                ? 0.45
                : 1.15
            : 10,
        dt
      ); // a boss that's recovering turns slowly: that's when you get round its back
  if (e.type !== 'queen' && !(e.down > 0) && !(e.shield && shieldUp(e))) {
    // ... and no faster than a body can come round (the change above, held to it)
    const wF = turnRate(e) * 1.6 * dt,
      pa = orNum(e.__pa, e.a),
      dd = angDiff(pa, e.a);
    if (Math.abs(dd) > wF) e.a = pa + Math.sign(dd) * wF;
  }
  e.__pa = e.a;
  if (HUMAN[e.type] && !(e.down > 0 && downEl(e) < 1.12)) {
    const tg = aware || e.down > 0 ? Math.atan2(p.y - e.y, p.x - e.x) : e.a + Math.sin(GS.time * 0.7 + e.id) * 0.7;
    e.hl = orNum(e.hl, e.a) + angDiff(orNum(e.hl, e.a), tg) * damp(e.down > 0 ? 4 : 7, dt);
  }
  if (e.flT > 0) e.flT -= dt;
  const ox0 = e.x,
    oy0 = e.y;
  {
    const kl = Math.hypot(e.kx, e.ky),
      km = (e.type === 'queen' ? 2000 : 900) * GK;
    if (kl > km) {
      e.kx *= km / kl;
      e.ky *= km / kl;
    }
  } // a blast shoves hard, but never fast enough to tunnel through a wall
  if (e.big && e.unw) {
    const dx = e.unw.x - e.x,
      dy = e.unw.y - e.y,
      d = Math.hypot(dx, dy) || 1,
      sp = Math.max(90, (ET[e.type].sp || 84) * 1.2) * GK;
    e.vx = (dx / d) * sp;
    e.vy = (dy / d) * sp;
    e.kx = e.ky = 0;
    e.a += angDiff(e.a, Math.atan2(dy, dx)) * Math.min(1, dt * 6);
    if ((e.unw.t -= dt) <= 0 || d < 14 * GK) e.unw = null;
  } // wedged in a building: it shoulders its way back out to open street, then the fight goes on
  e.x += (e.vx + e.kx) * dt;
  e.y += (e.vy + e.ky) * dt;
  const kd = Math.pow(0.015, dt);
  e.kx *= kd;
  e.ky *= kd;
  let hitWall = false;
  if (!e.fly && !e.big && e.st !== 'jump') {
    hitWall = collide(e);
    e.x = clamp(e.x, 2.5 * TILE, WW - 2.5 * TILE);
    e.y = clamp(e.y, 2.5 * TILE, WH - 2.5 * TILE);
  } else {
    const out = e.cine && e.cine.door && e.cine.t > 0; // (coming out of a crypt's door, narrower than he is: its sides
    // used to shove him left and right every frame, then throw him clear of it all at once)
    if (e.big && !e.fly && e.st !== 'jump' && !e.unw && !out) hitWall = collide(e, 30, GIANT_STOP); // a giant shoulders through fences and hedges, but not through a building
    if (e.big && !e.fly && !e.unw && !out && gblk) giantWedge(e, dt);
    e.x = clamp(e.x, 3 * TILE + e.r * (e.big ? 0.6 : 0), WW - 3 * TILE - e.r * (e.big ? 0.6 : 0));
    e.y = clamp(e.y, 3 * TILE + e.r * (e.big ? 0.6 : 0), WH - 3 * TILE - e.r * (e.big ? 0.6 : 0));
  }
  if (em && !e.dormant && e.type !== 'queen' && e.type !== 'egg' && !(e.down > 0)) {
    e.progT = (e.progT || 0) + dt;
    if (e.progT >= 1) {
      e.progT = 0;
      const d = Math.sqrt(pd2);
      if (e.sg && GS.obj && GS.obj.type === 'siege') {
        // bound for the siege house: seconds it's been no nearer to it, and not at it (wedged across the map: a siege
        // night with one of those never ended, since all of them counted as busy with the house)
        const h = Math.hypot(e.x - GS.obj.cx, e.y - GS.obj.cy);
        e.sgT = h > 260 && h > (e.lastHD ?? 1e9) - 12 ? (e.sgT || 0) + 1 : 0;
        e.lastHD = h;
      }
      const busy = sieging(e) || pounding(e); // at the siege house, or at a door
      e.noProg =
        !busy && !dirRelax() && (d > 260 * GK || !e.los) && d > (e.lastPD ?? 1e9) - 25 ? (e.noProg || 0) + 1 : 0; // far off, or near but walled off from you (two were left 240 px away behind a wall all night)
      e.lastPD = d;
      // one of the last few, out of sight and not coming: nobody hunts the last of them round the map
      const seen =
        e.x > cam.x - 60 * GK &&
        e.x < cam.x + viewW + 60 * GK &&
        e.y > cam.y - 60 * GK &&
        e.y < cam.y + viewH + 60 * GK;
      e.offN = !busy && !seen && !e.lurk && lastFew() && GS.nightLive && !GS.nightDone ? (e.offN || 0) + 1 : 0;
      if ((e.noProg >= 12 || e.offN >= 3) && !GS.queue.length && GS.nightLive) {
        // stuck where it can't reach you once the night's last wave is out, or one of the last few hanging back out of
        // sight: it comes round again just out of sight of you, however many are left
        comeRound(e);
      }
    }
  } // the last stragglers that can't find a way to you (stuck behind something, lost in a corner) climb back out of the dark nearer you, so a night always ends
  if (!e.fly && !e.big && e.st === 'move' && em) {
    const pace = Math.hypot(tvx, tvy),
      want = pace * dt,
      // coming straight at you, only what brings it nearer counts: sliding to and fro along a car's side gets it nowhere
      moved = e.los && pace ? ((e.x - ox0) * tvx + (e.y - oy0) * tvy) / pace : Math.hypot(e.x - ox0, e.y - oy0);
    if (GS.time - (e.boardT ?? -9) < 0.3)
      e.stk = 0; // pounding on a board: held there on purpose (boards.js)
    else if (pace > 6 && moved < want * 0.25) e.stk = (e.stk || 0) + dt;
    else e.stk = Math.max(0, (e.stk || 0) - dt);
    if (e.stk > 0.5 && e.los) {
      e.flowT = GS.time + Math.max(1.2, 60 / pace); // (long enough to get round a car, on its hands too)
      e.longT = GS.time + 60;
      e.stk = 0;
    } // can see you but can't get through: take the long way round for a while
    if (e.stk > 0.5) {
      const a = Math.atan2(tvy, tvx) + (Math.random() < 0.5 ? 1.6 : -1.6);
      const k = Math.min(220 * GK, pace * 2.5); // (one on its hands only shifts itself over)
      e.kx += Math.cos(a) * k;
      e.ky += Math.sin(a) * k;
      e.stk = 0;
    }
  }
  if (
    (e.type === 'beetle' || e.type === 'queen') &&
    (e.st === 'charge' || (e.type === 'queen' && e.st === 'leap' && (e.z || 0) < 30 * GK))
  ) {
    const ca = Math.atan2(e.vy, e.vx),
      tx = Math.floor((e.x + Math.cos(ca) * (e.r * 0.8 + 8)) / TILE),
      ty = Math.floor((e.y + Math.sin(ca) * (e.r * 0.8 + 8)) / TILE);
    if (tx > 2 && ty > 2 && tx < MW - 3 && ty < MH - 3 && ttype[ty * MW + tx] === 9) {
      breakTile(ty * MW + tx);
      shake(0.15);
    }
  } // a charge goes straight through chain-link
  if ((e.type === 'beetle' || e.type === 'queen') && Math.hypot(e.vx, e.vy) > 140 * GK) {
    const sp = Math.hypot(e.vx, e.vy),
      ux2 = e.vx / sp,
      uy2 = e.vy / sp;
    for (const c of GS.corpses) {
      if (d2(c.x, c.y, e.x, e.y) > (e.r + 16 * GK) ** 2) continue;
      const m = corpseMass(c);
      if (m < Infinity) ragKick(c, ux2, uy2, Math.min(420 * GK, sp * 0.8) / m, sp > 400 * GK);
    }
  } // bodies in its path get kicked aside
  if (e.type === 'beetle' && e.st === 'charge' && hitWall) {
    {
      const tx = Math.floor((e.x + e.lx * (e.r + 10 * GK)) / TILE),
        ty = Math.floor((e.y + e.ly * (e.r + 10 * GK)) / TILE),
        i = ty * MW + tx;
      if (tx >= 0 && ty >= 0 && tx < MW && ty < MH && ttype[i] === 6) {
        const car = cars[carAt[i]];
        if (car && !car.dead) {
          car.jvx = (car.jvx || 0) + e.lx * 90;
          car.jvy = (car.jvy || 0) + e.ly * 90;
          car.jva = (car.jva || 0) + rand(-0.12, 0.12);
          damageCar(car, 40);
          chips(e.x + e.lx * e.r, e.y + e.ly * e.r, 8, [0.75, 0.85, 0.9], 3, 260);
        }
      }
    }
    e.st = 'stun';
    e.stT = 1.4;
    shake(0.25);
    sparks(e.x + e.lx * e.r, e.y + e.ly * e.r, [1, 0.9, 0.5], 18, 340);
    dust(e.x, e.y, 6, 50);
    distort(e.x, e.y, 0.015, 0.6, 0.4);
    sfx.crunch(e.x, e.y);
  }
  if (e.legs) updateLegs(e, dt);
  burnTick(e, dt);
  e.stride =
    (e.stride || 0) +
    ((Math.hypot(e.vx, e.vy) * dt) / strideLen(e)) * (e.type === 'skitter' && !e.run ? e.cad || 1 : 1); // its own cadence
  if (
    e.type === 'skitter' &&
    !e.run &&
    !e.crawl &&
    !(e.down > 0) &&
    !(e.stag > 0) &&
    !(e.wbT > 0) &&
    e.emerge >= 1 &&
    e.vx * e.vx + e.vy * e.vy > (30 * GK) ** 2 &&
    Math.random() < dt * 0.06
  ) {
    const sa = Math.atan2(e.vy, e.vx) + (Math.random() < 0.5 ? 1.5 : -1.5);
    e.kx += Math.cos(sa) * 55 * GK;
    e.ky += Math.sin(sa) * 55 * GK;
    e.wbT = 0.4;
  } // now and then a foot goes wrong: a sideways step, a lurch to keep its feet
  if (e.crawl && !e.dead && e.vx * e.vx + e.vy * e.vy > (15 * GK) ** 2 && Math.random() < dt * 2.2)
    pool(e.x + rand(-6, 6) * GK, e.y + rand(-6, 6) * GK, rand(0.08, 0.15), bloodOf(e), 25); // a crawler drags a smear behind it
  if (e.hp < e.maxHp * 0.5 && Math.random() < dt * 2.5)
    bleed(e.x, e.y, 12, rand(-1, 1), rand(-1, 1), 1, bloodOf(e), 30, 0.8);
  if (e.type === 'queen' && em && !(e.z > 12) && !e.under) for (const o of [p, ...GS.buddies]) offBoss(e, o, dt);
  if (em && e.type !== 'flower' && e.dmg > 0 && e.z < 12 && !(e.down > 0) && !e.under) {
    const rr2 = e.r + p.r;
    // (body to body, not one inside the other: pushed in from behind, or come in too fast to stop, it's eased back out)
    if (stays(e)) {
      const dx = e.x - p.x,
        dy = e.y - p.y,
        dl = Math.hypot(dx, dy) || 1,
        inn = rr2 * 0.94 - dl;
      if (inn > 0) {
        const k = (inn * damp(14, dt)) / dl;
        e.x += dx * k;
        e.y += dy * k;
      }
    }
    // (at arm's reach it swipes, draws back and swipes again, and always as you're open to be hit: one swipe ran into the
    // next without a stop)
    if (
      !(e.lunge > 0) &&
      d2(e.x, e.y, p.x, p.y) < (rr2 + 22 * GK) ** 2 &&
      (!(GS.time < e.swipeT) || (p.inv > 0 && p.inv < (e.type === 'beetle' ? 0.32 : 0.2)))
    ) {
      e.lunge = e.type === 'beetle' ? BLOW : SWIPE;
      e.swS = -(e.swS || 1); // (a brute's one arm, then its other)
      e.swipeT = GS.time + rand(0.65, 0.95);
    }
    if (d2(e.x, e.y, p.x, p.y) < rr2 * rr2) {
      if (e.st === 'bash') {
        const dx = p.x - e.x,
          dy = p.y - e.y,
          dl = Math.hypot(dx, dy) || 1;
        p.vx += (dx / dl) * 520 * GK;
        p.vy += (dy / dl) * 520 * GK;
        e.st = 'move';
        e.stT = 1.6;
      }
      const hit = hurtPlayer(
        e.dmg *
          (e.st === 'charge' ? 1.5 * bigHit(e) : e.shield ? 1.3 : 1) *
          (e.lost && e.lost[0] && e.lost[1] ? 0.5 : e.lost && (e.lost[0] || e.lost[1]) ? 0.8 : 1),
        e.x,
        e.y,
        undefined,
        e.type === 'queen' && (e.st === 'move' || e.st === 'roar') // a boss walking into you: a bump, not an attack
      );
      const st = stays(e);
      if (hit && st) e.landT = GS.time;
      if (e.type !== 'queen' && (hit || !st)) {
        // (one that stays by you gives a half step at most: thrown back off you, it bobbed in and out like a ball)
        const dx = e.x - p.x,
          dy = e.y - p.y,
          dl = Math.hypot(dx, dy) || 1,
          k = (st ? 90 : 300) * GK;
        e.kx += (dx / dl) * k;
        e.ky += (dy / dl) * k;
      }
      if ((e.st === 'leap' && e.type !== 'queen') || e.st === 'charge') {
        e.st = 'move';
        e.stT = 1.2;
        // (run into you, it stops against you: it carried on through, and came out on your other side)
        if (st && !(p.dashT > 0)) {
          e.vx *= 0.1;
          e.vy *= 0.1;
        }
      }
      if (e.hr === 'in') hrOut(e, p); // the elite runner: one swipe, then back into the dark
    }
  }
}

// one of the ordinary dead on its feet, or a brute: by you, it stays by you
const stays = e => (e.type === 'skitter' || e.type === 'beetle') && !e.shield && !e.hr && !e.crawl && !(e.down > 0);
// a boss is solid: walked into, it stops you (you slide off round it), and walking into you it moves you out of its way.
// You could stand inside it. Its body, not all that can be struck of it: at arm's length of that it hurts you already.
// Rolling takes you past it, between its legs: a roll that ends in it, you're eased out
const SOLID = 0.6;
function offBoss(e, o, dt) {
  if (o.dashT > 0 || o.ride || o.held || o.down || o.hp <= 0) return;
  let on = false;
  for (const [x, y, r] of bodyParts(e)) {
    const dx = o.x - x,
      dy = o.y - y,
      d = Math.hypot(dx, dy),
      inn = r * SOLID + o.r - d;
    if (!(inn > 0) || d < 0.01) continue;
    const ux = dx / d,
      uy = dy / d,
      k = inn * damp(16, dt),
      into = (o.vx || 0) * ux + (o.vy || 0) * uy;
    o.x += ux * k;
    o.y += uy * k;
    if (into < 0) {
      o.vx -= ux * into;
      o.vy -= uy * into;
    } // (no running on the spot against it)
    on = true;
  }
  if (on) collide(o); // (nor through a wall behind you)
}
// how much of its pace it comes on at, dist from you: none at arm's reach, nor for a moment once its blow has landed
// (your chance to get clear)
const comeOn = (e, dist, rr) => (GS.time - e.landT < 0.4 ? 0 : clamp((dist - rr * 0.92) / (rr * 0.4), 0, 1));
// the elite runner's swipe landed: it turns and goes, away from you and off to the side your light isn't on
function hrOut(e, p) {
  const ax = Math.cos(p.aimA || 0),
    ay = Math.sin(p.aimA || 0),
    dx = e.x - p.x,
    dy = e.y - p.y,
    side = ax * dy - ay * dx >= 0 ? 1 : -1, // which side of your aim it is on: it keeps going that way, out of the cone
    a = Math.atan2(dy, dx) + side * rand(0.6, 0.9);
  e.hr = 'out';
  e.hrT = rand(1, 1.5);
  e.lx = Math.cos(a);
  e.ly = Math.sin(a);
  e.st = 'move';
}
// the dead's own moves, by kind (updateEnemy): where each wants to go (tvx, tvy), which way it faces and how quickly it
// turns. A function of its own because updateEnemy whole was too long for the engine to compile: V8 leaves a function
// past about 60 KB of bytecode to its interpreter, where every number worked out is a fresh object on the heap. In a
// horde that was over a hundred MB a second, and the collector's pauses to clear it were the stutters. MV: what it
// hands back (one object, kept: nothing new each call); gone: it's dead (a bloater that burst)
const MV = { tvx: 0, tvy: 0, face: 0, rate: 6, gone: false };
function moveKind(e, dt, p, pd2, allAw, sees, lure, aware, ot, fd, ux, uy, dist, em) {
  let tvx = 0,
    tvy = 0,
    face = Math.atan2(uy, ux),
    rate = 6;
  MV.gone = false;
  if (e.hush > 0) {
    // Daniel is down, and for a moment nothing is telling them what to do (boss-flow.js danielRests)
    e.hush -= dt;
    e.run = e.charging = false;
    e.aw = 0;
    face = Math.atan2(GS.hushAt[1] - e.y, GS.hushAt[0] - e.x);
    rate = 2.4;
  } else if (e.rout > 0 && em && e.type !== 'flower') {
    e.rout -= dt;
    const fa = Math.atan2(e.y - p.y, e.x - p.x) + Math.sin(GS.time * 1.7 + e.id) * 0.5;
    tvx = Math.cos(fa) * e.sp * 1.15;
    tvy = Math.sin(fa) * e.sp * 1.15;
    face = fa;
    rate = 5;
    if (
      (pd2 > (560 * GK) ** 2 && Math.abs(e.x - cam.x - viewW / 2) > viewW * 0.5 + 60) ||
      (pd2 > (560 * GK) ** 2 && Math.abs(e.y - cam.y - viewH / 2) > viewH * 0.5 + 60)
    )
      e.dead = true;
  } // the boss fell: the horde breaks and scatters, and what runs out of sight is gone for the night
  else if (lure && !ot) {
    if (dist < (lure.truck ? 98 : lure.horde ? 120 : 78) * GK) {
      face = Math.atan2(lure.y - e.y, lure.x - e.x);
      if (em && !lure.flare && !lure.horde) poundCar(e, lure, dt);
    } else {
      const k = lure.horde ? (e.run ? 0.36 : 0.75) : 1.1; // a roaming horde walks; it only runs once it has you
      tvx = ux * e.sp * k;
      tvy = uy * e.sp * k;
    }
    rate = 5;
  } else
    switch (e.type) {
      case 'skitter': {
        e.stT -= dt;
        if (e.pin && pinTick(e, dt, p)) {
          // pinned under a car (idle.js): it claws where it lies; you right by it, it has your ankle, and holds on
          tvx = tvy = 0;
          rate = 10;
          if (e.lurk === 'pin') {
            e.regrab = Math.max(0, (e.regrab || 0) - dt);
            // (you in reach of its hands: out in front of it, where they claw, not behind it under the car)
            const fx = Math.cos(e.a),
              fy = Math.sin(e.a),
              fwd = (p.x - e.x) * fx + (p.y - e.y) * fy,
              lat = Math.abs((p.x - e.x) * -fy + (p.y - e.y) * fx);
            if (
              fwd > 8 &&
              fwd < 46 &&
              lat < 20 &&
              !(e.regrab > 0) &&
              !(p.dashT > 0) &&
              !p.held &&
              GS.state === 'play' &&
              em
            ) {
              // (its arms out ahead of it: it reaches further than one lying in the road, past where you'd bump it)
              e.lurk = 'grab';
              e.grip = 1;
              e.gT = 0;
              e.tickT = 0.5;
              p.held = e;
              heroSay('grab', 0.2);
              hurtPlayer(5 + GS.wave * 0.5, e.x, e.y, 'a lurker');
              sfx.growl(e.x, e.y);
              shake(0.12);
              showStreak('Grabbed', 'Dodge to break free', true);
            }
          } else if (e.lurk === 'grab') {
            if (p.held !== e || GS.state !== 'play') {
              e.lurk = 'pin';
              e.regrab = 1.5; // (you rolled free: a moment to get clear)
              if (p.held === e) p.held = null;
            } else {
              e.gT += dt;
              e.tickT -= dt;
              if (e.tickT <= 0) {
                e.tickT = 0.5;
                hurtPlayer(4 + GS.wave * 0.35, e.x, e.y, 'a lurker');
              }
              p.vx += (e.x - p.x) * 3 * dt;
              p.vy += (e.y - p.y) * 3 * dt;
              if (e.gT > 3) releaseGrab(0.5);
            }
          }
          break;
        }
        if (e.lurk) {
          // playing dead: it breathes (a puff of breath in the cold is the only tell), then takes your ankle as you pass
          tvx = tvy = 0;
          rate = 10;
          e.down = downAt(e, 0.9) + dt;
          const dP = Math.sqrt(pd2);
          e.puffT = (e.puffT ?? rand(1.5, 4)) - dt;
          if (e.puffT <= 0 && e.__lhx !== undefined) {
            e.puffT = rand(2.6, 4.6);
            for (let i = 0; i < 3; i++)
              part({
                k: 2,
                x: e.__lhx + rand(-2, 2),
                y: e.__lhy + rand(-2, 2),
                vx: rand(-8, 8),
                vy: rand(-14, -6),
                life: 1.4,
                max: 1.4,
                size: 0.16,
                grow: 1.6,
                drag: 1.2,
                c: [0.72, 0.74, 0.78],
                rot: rand(0, TAU),
                vr: rand(-1, 1),
                wind: 1,
              });
          }
          if (e.lurk === 'lie') {
            e.aw = 0;
            if (
              e.hp < e.maxHp ||
              (!GS.queue.length && !GS.enemies.some(o => o !== e && !o.dead && !o.lurk)) ||
              (lastFew() && dP > 640 * GK)
            ) {
              e.lurk = null;
              e.aw = 9;
              e.down = Math.min(e.down, downAt(e, 0.95));
              sfx.groan(e.x, e.y);
            } // shot, the last one left, or one of the last few and far from you (the night would wait on a body nobody can see): it gives up the act and gets up
            else if (dP < 48 * GK && !(p.dashT > 0) && !p.held && GS.state === 'play' && em) {
              e.lurk = 'grab';
              e.grip = 1;
              e.gT = 0;
              e.tickT = 0.5;
              p.held = e;
              heroSay('grab', 0.2);
              hurtPlayer(5 + GS.wave * 0.5, e.x, e.y, 'a lurker');
              sfx.growl(e.x, e.y);
              shake(0.12);
              if (!(GS.meta.tips && GS.meta.tips.lurk)) {
                GS.meta.tips = GS.meta.tips || {};
                GS.meta.tips.lurk = 1;
                saveMeta();
              }
              showStreak('Grabbed', 'Dodge to break free', true);
            }
          } else if (e.lurk === 'grab') {
            if (p.held !== e || GS.state !== 'play') {
              e.lurk = null;
              e.down = Math.min(e.down, downAt(e, 0.95));
              if (p.held === e) p.held = null;
            } else {
              e.gT += dt;
              e.tickT -= dt;
              if (e.tickT <= 0) {
                e.tickT = 0.5;
                hurtPlayer(4 + GS.wave * 0.35, e.x, e.y, 'a lurker');
              }
              const dx = e.x - p.x,
                dy = e.y - p.y;
              p.vx += dx * 3 * dt;
              p.vy += dy * 3 * dt;
              if (e.gT > 3) releaseGrab(0.5);
            }
          }
          break;
        }
        if (e.shield || e.st === 'bashW' || e.st === 'bash') {
          // riot cop: a slow, steady advance behind the shield, then a shove
          if (e.st === 'bashW') {
            face = Math.atan2(p.y - e.y, p.x - e.x);
            if (e.stT <= 0) {
              e.st = 'bash';
              e.stT = 0.24;
              e.lx = Math.cos(e.a);
              e.ly = Math.sin(e.a);
            }
          } else if (e.st === 'bash') {
            tvx = e.lx * 360 * GK;
            tvy = e.ly * 360 * GK;
            face = e.a;
            if (e.stT <= 0) {
              e.st = 'move';
              e.stT = rand(1.4, 2.2);
            }
          } else {
            const lurch = 0.8 + Math.abs(Math.sin((e.stride || 0) * Math.PI)) * 0.25;
            tvx = ux * e.sp * lurch;
            tvy = uy * e.sp * lurch;
            face = e.los ? Math.atan2(p.y - e.y, p.x - e.x) : Math.atan2(uy, ux);
            if (em && e.los && dist < 78 * GK && e.stT <= 0 && e.shield && !ot) {
              // the shove is for you: at a generator or a wall it just leans in (it used to shove at the air beside one all night)
              e.st = 'bashW';
              e.stT = 0.42;
              sfx.groan(e.x, e.y);
            }
            if (Math.random() < dt * 0.05) sfx.groan(e.x, e.y);
          }
          rate = e.st === 'bash' ? 0 : 4;
          if (e.st === 'bash') {
            e.vx = tvx;
            e.vy = tvy;
          }
          break;
        }
        if (e.hr && aware && !ot && !(e.down > 0)) {
          // the elite runner, hit and run: straight in, a swipe, then off at an angle out of your light, a beat
          // circling in the dark, and in again. Its way in is a straight line: that's when you hit it
          e.hrT -= dt;
          if (e.hr === 'in') {
            tvx = ux * e.sp;
            tvy = uy * e.sp;
            if (dist > 700 * GK) e.hrT = 0;
          } else if (e.hr === 'out') {
            tvx = e.lx * e.sp * 0.9;
            tvy = e.ly * e.sp * 0.9;
            face = Math.atan2(e.ly, e.lx);
            if (e.hrT <= 0 || dist > 380 * GK) {
              e.hr = 'wait';
              e.hrT = rand(0.5, 1.1);
              e.hs = Math.random() < 0.5 ? 1 : -1;
            }
          } else {
            tvx = -uy * e.hs * e.sp * 0.55 + ux * e.sp * 0.1;
            tvy = ux * e.hs * e.sp * 0.55 + uy * e.sp * 0.1; // circling, edging in
            face = Math.atan2(uy, ux);
            if (e.hrT <= 0) e.hr = 'in';
          }
          rate = 9;
          break;
        }
        let near = 1;
        if (e.st === 'leap') {
          tvx = e.lx * 400 * GK;
          tvy = e.ly * 400 * GK;
          face = Math.atan2(e.ly, e.lx);
          if (e.stT <= 0) {
            e.st = 'move';
            e.stT = rand(1.2, 1.8);
          }
        } else if (e.st === 'crouch') {
          face = Math.atan2(p.y - e.y, p.x - e.x);
          if (e.stT <= 0) {
            e.st = 'leap';
            e.stT = 0.22;
            e.lx = Math.cos(face);
            e.ly = Math.sin(face);
            if (Math.random() < 0.5) sfx.groan(e.x, e.y);
          }
        } else {
          // (by you it comes straight in and stops at arm's reach: weaving, and too heavy to stop, it went round and round you)
          const on = stays(e) && aware && e.los && em && !ot && !fd && !lure, // (it's you it's coming for, not a body or a window)
            rr = e.r + p.r,
            by = on ? clamp((dist - rr) / (70 * GK), 0, 1) : 1,
            halt = on ? comeOn(e, dist, rr) : 1,
            w = Math.sin(GS.time * (e.run ? 3 : 1.1) + e.id) * (e.run ? 0.3 : 0.45) * by,
            c = Math.cos(w),
            s = Math.sin(w),
            lurch = e.run
              ? 1
              : e.limp
                ? 0.3 + Math.pow(Math.abs(Math.sin((e.stride || 0) * Math.PI)), 2) * 1.45
                : 0.6 + Math.abs(Math.sin((e.stride || 0) * Math.PI)) * 0.6;
          tvx = (ux * c - uy * s) * e.sp * lurch * halt;
          tvy = (ux * s + uy * c) * e.sp * lurch * halt;
          near = by;
          // (not at a body it's going to feed on, or a window: it threw itself clean over it, came back, and did it again)
          if (em && !fd && e.los && dist < (e.run ? 120 : 64) * GK && dist > rr * 1.25 && e.stT <= 0) {
            e.st = 'crouch';
            e.stT = e.run ? 0.28 : 0.3;
          } /* runners get a readable beat before the lunge too */
          if (Math.random() < dt * 0.06) sfx.groan(e.x, e.y);
        }
        rate = lerp(10, e.run ? 7 : 3, near);
        break;
      }
      case 'hopper': {
        if (e.st === 'swell') {
          e.swell = Math.min(1, (e.swell || 0) + dt / 0.85);
          tvx = tvy = 0;
          if (Math.random() < dt * 20) bleed(e.x, e.y, 20, rand(-1, 1), rand(-1, 1), 1, BILE, 80);
          if (e.swell >= 1) {
            killEnemy(e, 0, 'self');
            {
              MV.gone = true;
              return MV;
            }
          }
        } else {
          tvx = ux * e.sp;
          tvy = uy * e.sp;
          if (em && dist < 84 * GK && e.los) {
            e.st = 'swell';
            e.swell = 0;
            sfx.groan(e.x, e.y);
            sfx.wet(e.x, e.y);
          }
        }
        rate = 3;
        break;
      }
      case 'mini': {
        const pull = 0.45 + Math.max(0, Math.sin((e.stride || 0) * TAU)) * 1.1;
        tvx = ux * e.sp * pull;
        tvy = uy * e.sp * pull;
        rate = 4;
        break;
      }
      case 'egg': {
        tvx = tvy = 0;
        rate = 10;
        e.hatch = (e.hatch ?? 6) - dt;
        face = e.a;
        if (e.hatch < 1.2 && Math.random() < dt * 10) bleed(e.x, e.y, 6, rand(-1, 1), rand(-1, 1), 1, BILE, 60, 0.6); // the sac swells, splits, and something long climbs out
        if (e.hatch <= 0) {
          e.dead = true;
          bleed(e.x, e.y, 10, 0, 0, 14, BILE, 200);
          pool(e.x, e.y, 0.8, BILE, 40);
          sfx.wet(e.x, e.y);
          for (let i = 0; i < 2; i++) {
            const c = makeEnemy('mini', e.x + rand(-10, 10) * GK, e.y + rand(-10, 10) * GK);
            c.emerge = 0.6;
            c.aw = 9;
          }
        } // the sac splits and two infected crawlers spill out
        break;
      }
      case 'hound': {
        e.stT -= dt;
        if (e.st === 'leap') {
          tvx = e.lx * 540 * GK;
          tvy = e.ly * 540 * GK;
          face = Math.atan2(e.ly, e.lx);
          if (e.stT <= 0) {
            e.st = 'move';
            e.stT = rand(0.9, 1.5);
          }
        } else if (e.st === 'crouch') {
          face = Math.atan2(p.y - e.y, p.x - e.x);
          if (e.stT <= 0) {
            e.st = 'leap';
            e.stT = 0.3;
            e.lx = Math.cos(face);
            e.ly = Math.sin(face);
            sfx.growl(e.x, e.y);
          }
        } else {
          const w = dist > 220 * GK ? Math.sin(GS.time * 2.4 + e.id * 2.1) * 0.75 : 0.1,
            c = Math.cos(w),
            s = Math.sin(w);
          tvx = (ux * c - uy * s) * e.sp;
          tvy = (ux * s + uy * c) * e.sp;
          if (em && e.los && dist < 175 * GK && e.stT <= 0) {
            e.st = 'crouch';
            e.stT = 0.32;
          }
        }
        rate = e.st === 'leap' ? 0 : 7;
        if (e.st === 'leap') {
          e.vx = tvx;
          e.vy = tvy;
        }
        break;
      }
      case 'wasp': {
        // with no sight of you it comes looking (along the way round) instead of pacing behind a wall it can't spit through
        const k = !e.los ? (dist > 90 * GK ? 1 : 0) : dist > 320 * GK ? 1 : dist < 200 * GK ? -0.8 : 0,
          side = (Math.sin(GS.time * 0.7 + e.id * 1.7) > 0 ? 1 : -1) * (e.los ? 0.5 : 0.15);
        tvx = (ux * k - uy * side) * e.sp;
        tvy = (uy * k + ux * side) * e.sp;
        face = Math.atan2(p.y - e.y, p.x - e.x);
        e.fireT -= dt;
        if (em && e.fireT <= 0 && dist < 540 * GK && e.los) {
          if (!e.charging) {
            e.charging = 0.6;
            sfx.retch(e.x, e.y);
          }
          e.charging -= dt;
          tvx *= 0.1;
          tvy *= 0.1;
          if (e.charging <= 0) {
            e.charging = 0;
            e.fireT = Math.max(1.8, 3 - GS.wave * 0.05);
            const [mx2, my2] = toWorld(e, 12, 0);
            for (const o of [-0.16, 0, 0.16]) {
              const a = face + o + rand(-0.04, 0.04),
                sp = (o ? 300 : 340) * GK;
              GS.ebullets.push({
                k: 'acid',
                x: mx2,
                y: my2,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                r: (o ? 5.5 : 7.5) * GK, // a gob of spit, not a cannonball (core/scale.js)
                dmg: 8 * (1 + 0.05 * GS.wave),
                life: 2.2,
                c: BILE,
                pool: !o,
              });
            }
            sfx.spit(e.x, e.y);
            bleed(mx2, my2, 20, Math.cos(face), Math.sin(face), 4, BILE, 160);
          }
        }
        rate = 4;
        break;
      }
      case 'flower': {
        e.stT -= dt;
        if (e.st === 'closed') {
          e.open = Math.max(0, e.open - dt * 3);
          if (dist > 220 * GK) {
            tvx = ux * e.sp * 1.4;
            tvy = uy * e.sp * 1.4;
          }
          if (em && e.stT <= 0 && dist < 620 * GK) {
            e.st = 'opening';
            e.stT = 0.45;
            sfx.inhale(e.x, e.y);
          }
        } else if (e.st === 'opening') {
          e.open = Math.min(1, e.open + dt / 0.45);
          if (e.stag > 0 || e.down > 0) {
            e.st = 'closing';
            e.stT = 0.4;
            floatText(e.x, e.y - 44, 'Scream stopped', '#ffd27a', 14);
          } // hit it while it draws breath and the scream dies in its throat
          if (e.stT <= 0) {
            e.st = 'open';
            e.stT = 1.8;
            e.shots = 0;
            e.fireT = 0;
          }
        } else if (e.st === 'open') {
          e.open = 1;
          e.fireT -= dt;
          if (e.fireT <= 0 && e.shots < 1) {
            e.shots++;
            e.fireT = 0.9;
            screamAt(e);
          }
          if (e.stT <= 0) {
            e.st = 'closing';
            e.stT = 0.4;
          }
        } else {
          e.open = Math.max(0, e.open - dt / 0.4);
          if (e.stT <= 0) {
            e.st = 'closed';
            e.stT = rand(1.8, 2.6);
          }
        }
        face = Math.atan2(p.y - e.y, p.x - e.x);
        rate = 3;
        break;
      }
      case 'beetle': {
        e.stT -= dt;
        e.anim += dt;
        if (e.st === 'rear') {
          face = Math.atan2(p.y - e.y, p.x - e.x);
          if (e.stT <= 0) {
            e.st = 'charge';
            e.stT = 0.9;
            e.lx = Math.cos(face);
            e.ly = Math.sin(face);
            shake(0.1);
            sfx.growl(e.x, e.y);
          }
        } else if (e.st === 'charge') {
          tvx = e.lx * 560 * GK;
          tvy = e.ly * 560 * GK;
          // (three or four strides' push to get all that weight going, not at full tilt from the first frame)
          e.vx += (tvx - e.vx) * damp(16, dt);
          e.vy += (tvy - e.vy) * damp(16, dt);
          face = Math.atan2(e.ly, e.lx);
          if (Math.random() < 0.5) dust(e.x, e.y, 1, 20, 0.6, 0.6);
          if (e.stT <= 0) {
            e.st = 'move';
            e.stT = rand(2.5, 4);
          }
        } else if (e.st === 'stun') {
          face = e.a;
          if (e.stT <= 0) {
            e.st = 'move';
            e.stT = rand(2, 3);
          }
        } else {
          const on = aware && e.los && em && !ot && !fd && !lure ? comeOn(e, dist, e.r + p.r) : 1;
          tvx = ux * e.sp * on;
          tvy = uy * e.sp * on;
          if (em && e.los && dist < 420 * GK && dist > 100 * GK && e.stT <= 0) {
            e.st = 'rear';
            e.stT = 0.7;
          }
        }
        rate = e.st === 'charge' ? 0 : 5;
        break;
      }
      case 'queen':
        e.anim += dt;
        updateQueen(e, dt, ux, uy, dist);
        tvx = e.tvx;
        tvy = e.tvy;
        face = e.face;
        rate = 3;
        break;
    }
  MV.tvx = tvx;
  MV.tvy = tvy;
  MV.face = face;
  MV.rate = rate;
  return MV;
}
