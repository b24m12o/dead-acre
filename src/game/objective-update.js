/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GS } from '../core/gs.js';
import { GEN, GK } from '../core/scale.js';
import { siegeTarget, tickSiege } from './siege.js';
import { angDiff, d2, damp, lerp, randi } from '../core/util.js';
import { viewH, viewW } from '../render/sprites.js';
import { R } from '../render/atlas.js';
import { collide, los, query, solidPt } from '../world/nav.js';
import { playS } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { cam } from './state.js';
import { makeEnemy } from '../actors/enemies.js';
import { spawnPoint } from './waves.js';
import { smoke } from '../world/fire.js';
import { bleed, floatText, gib, pool, sparks } from '../render/effects.js';
import { showStreak } from '../ui/callouts.js';
import { explode } from './combat.js';
import { BLOOD } from '../render/draw-enemies.js';
import { blow } from '../render/draw-player.js';
import { buddySlot } from '../actors/backups.js';
import { finishObjective } from './objective-flow.js';
export function budTarget(e, pd2) {
  // a survivor standing nearer than you is the one they go for: your people draw some of the night off you, and need you
  // for it. (One of yours that has turned comes for you)
  if (
    !GS.buddies.length ||
    e.type === 'queen' ||
    e.big ||
    e.fly ||
    e.type === 'wasp' ||
    e.type === 'flower' ||
    e.lure ||
    e.was ||
    e.rout > 0
  )
    return null;
  if (GS.time > (e.bNext || 0)) {
    e.bNext = GS.time + 0.5 + Math.random() * 0.3;
    e.bud = null;
    // (from the third night some have picked one of your people out, and go past you to get to them)
    if (e.forBud === undefined) e.forBud = Math.random() < 0.5;
    const after = e.forBud && GS.wave >= 3;
    let bd = ((after ? 760 : 340) * GK) ** 2;
    for (const s of GS.buddies) {
      if (s.down > 0 || !(s.hp > 0)) continue;
      const dd = d2(e.x, e.y, s.x, s.y);
      if (dd < bd && dd < pd2 * (after ? 2.2 : 0.62)) {
        bd = dd;
        e.bud = s;
      }
    }
  }
  return e.bud && !(e.bud.down > 0) && e.bud.hp > 0 && GS.buddies.includes(e.bud) ? e.bud : null;
}
export function objTarget(e) {
  if (!GS.obj || GS.obj.done || e.big || e.type === 'wasp' || e.type === 'flower') return null;
  if (GS.obj.type === 'siege') return siegeTarget(e);
  if (GS.obj.type === 'gen') {
    const dg = d2(e.x, e.y, GS.obj.x, GS.obj.y);
    if (dg < (300 * GK) ** 2 && dg < d2(e.x, e.y, GS.P.x, GS.P.y) * 1.1) return GS.obj;
  }
  if (GS.obj.type === 'rescue' && GS.obj.s.hp > 0) {
    const ds = d2(e.x, e.y, GS.obj.s.x, GS.obj.s.y);
    if (ds < (420 * GK) ** 2 && ds < d2(e.x, e.y, GS.P.x, GS.P.y)) return GS.obj.s;
  }
  return null;
}
export function objHold(dt) {
  // the last zombie down doesn't end the night while you are still out for the cans or the survivor: a short grace, with stragglers
  if (
    !GS.obj ||
    GS.obj.done ||
    GS.nightDone ||
    !GS.nightLive ||
    GS.obj.type === 'gen' ||
    GS.obj.type === 'siege' ||
    (GS.obj.type === 'rescue' && GS.obj.state === 'follow')
  )
    return false;
  GS.obj.grace = (GS.obj.grace ?? 25) - dt;
  if (GS.obj.grace <= 0) return false;
  GS.obj.hold = true;
  if (Math.random() < dt * 0.5) {
    const [x, y] = spawnPoint(460);
    makeEnemy('skitter', x, y);
  }
  return true;
}
// the generator, being broken: it sounds its alarm for as long as something is at it, and if you're away from it you're
// told, and pointed back (markers.js, hud.js). It used to go from sound to gone in a quarter of a minute off screen
// without a word
const GEN_WARN = 14, // seconds between one telling and the next
  GEN_LAST = 24; // however many are at it, it lasts this long from whole: on night 9 it went seven seconds after the alarm
export const genHot = () => !!GS.obj && GS.obj.type === 'gen' && !GS.obj.done && GS.time - (GS.obj.hitT ?? -9) < 0.8;
const offView = (x, y) =>
  Math.abs(x - cam.x - viewW / 2) > viewW / 2 - 20 || Math.abs(y - cam.y - viewH / 2) > viewH / 2 - 20;
function genWarn(dt) {
  const O = GS.obj,
    f = O.hp / O.max;
  if (f < 0.6 && Math.random() < dt * (f < 0.3 ? 7 : 3)) smoke(O.x, O.y - 12, 1, 14, true); // it shows how bad it is
  if (!genHot()) return;
  if (GS.time > (O.beepT || 0)) {
    O.beepT = GS.time + (f < 0.3 ? 0.7 : 1.3);
    sfx.genAlarm(O.x, O.y, f < 0.3);
  }
  if (GS.time > (O.warnT || 0) && offView(O.x, O.y)) {
    O.warnT = GS.time + GEN_WARN;
    showStreak('Generator under attack', 'Go back and shoot them off it', true, () => !O.done);
  }
}
// one of your rounds into it: it stops there and rings off the steel, and does it no harm
export function genShot(b, dt) {
  if (!GS.obj || GS.obj.type !== 'gen' || GS.obj.hp <= 0 || GS.obj.done) return false;
  const O = GS.obj,
    x0 = b.x - b.vx * dt,
    y0 = b.y - b.vy * dt,
    dx = b.x - x0,
    dy = b.y - y0,
    k = Math.max(0, Math.min(1, ((O.x - x0) * dx + (O.y - 4 - y0) * dy) / (dx * dx + dy * dy || 1))),
    x = x0 + dx * k,
    y = y0 + dy * k;
  if (d2(x, y, O.x, O.y - 4) > (22 * GEN) ** 2) return false;
  sparks(x, y, [1, 0.85, 0.5], 7, 320, Math.atan2(-b.vy, -b.vx), 0.9);
  sfx.impact(x, y, 'metal');
  return true;
}
export const RESCUE_REACH = 150; // how close you come for a survivor to see it's you and fall in: a few steps, not a touch (in sight, never through a wall)
export function updateObjective(dt) {
  if (
    GS.obj &&
    GS.obj.done &&
    GS.obj.type === 'rescue' &&
    !GS.obj.joined &&
    GS.obj.s.hp > 0 &&
    GS.obj.failed === false
  ) {
    const s = GS.obj.s,
      a = Math.atan2(s.y - GS.P.y, s.x - GS.P.x),
      ox = s.x,
      oy = s.y;
    s.x += Math.cos(a) * 170 * GK * dt;
    s.y += Math.sin(a) * 170 * GK * dt;
    collide(s);
    const v = Math.hypot(s.x - ox, s.y - oy) / Math.max(dt, 1e-4);
    if (v > 20) s.moveA += angDiff(s.moveA, Math.atan2(s.y - oy, s.x - ox)) * damp(10, dt);
    s.strideAmp = lerp(s.strideAmp, Math.min(1, v / 250), damp(10, dt));
    s.stride += (v * dt) / 76;
    s.aimA = s.bodyA = s.moveA;
    s.walkT = (s.walkT || 0) + dt;
    const off =
      Math.abs(s.x - cam.x - viewW / 2) > viewW / 2 + 40 || Math.abs(s.y - cam.y - viewH / 2) > viewH / 2 + 60;
    if (off && (s.walkT > 3 || d2(s.x, s.y, GS.P.x, GS.P.y) > (600 * GK) ** 2)) GS.obj.joined = true;
    else if (s.walkT > 20) GS.obj.joined = true;
    return;
  } // a full team: they walk off toward the convoy instead of freezing in place
  if (!GS.obj || GS.obj.done) return;
  if (GS.obj.hold && GS.enemies.length && !GS.queue.length) GS.obj.grace -= dt; // the grace runs down while you fight the stragglers too
  if (GS.obj.type === 'siege') tickSiege(dt);
  else if (GS.obj.type === 'gen') {
    const hp0 = GS.obj.hp;
    for (const o of [GS.P, ...GS.enemies]) {
      if (o.dead) continue;
      const rr2 = 24 * GEN + (o.cr || o.r), // the generator's footprint, at life size (core/scale.js)
        dd = d2(o.x, o.y, GS.obj.x, GS.obj.y);
      if (dd < (rr2 + 4) * (rr2 + 4) && dd > 0.01) {
        if (dd < rr2 * rr2) {
          const d = Math.sqrt(dd);
          o.x += ((o.x - GS.obj.x) / d) * (rr2 - d);
          o.y += ((o.y - GS.obj.y) / d) * (rr2 - d);
        } // pushed off it; still at it, just behind, until it walks back in
        if (o !== GS.P && o.dmg > 0) {
          GS.obj.hp -= o.dmg * dt * 1.1;
          GS.obj.hitT = GS.time;
          if (Math.random() < dt * 6) sparks(GS.obj.x, GS.obj.y - 10, [1, 0.8, 0.4], 2, 160);
        }
      }
    }
    GS.obj.hp = Math.max(GS.obj.hp, hp0 - (GS.obj.max / GEN_LAST) * dt);
    genWarn(dt);
    if (GS.obj.hp <= 0) {
      explode(GS.obj.x, GS.obj.y, 90, 0, false);
      GS.obj.hp = 0;
      GS.ev = 'blackout';
      finishObjective(false, 'The generator broke. The street lamps went out');
    }
  } else if (GS.obj.type === 'rescue') {
    const s = GS.obj.s;
    s.inv = Math.max(0, s.inv - dt);
    s.recoil = Math.max(0, s.recoil - dt * 40 * GK);
    s.hurt = Math.max(0, s.hurt - dt);
    if (
      GS.obj.state === 'wait' &&
      d2(s.x, s.y, GS.P.x, GS.P.y) < (RESCUE_REACH * GK) ** 2 &&
      los(GS.P.x, GS.P.y, s.x, s.y)
    ) {
      GS.obj.state = 'follow';
      floatText(s.x, s.y - 40, "I'm with you. Go!", '#bff4ff', 17);
      sfx.heal();
    }
    let tx = s.x,
      ty = s.y;
    if (GS.obj.state === 'follow') {
      const fa = GS.P.formA ?? GS.P.bodyA,
        still = Math.hypot(GS.P.vx, GS.P.vy) < 40 * GK && d2(s.x, s.y, GS.P.x, GS.P.y) < (110 * GK) ** 2,
        taken = GS.buddies.length ? GS.P.__slots || [] : [];
      let sl = s.slot; // a spot of their own round you, like your backup's, and never one a backup already holds
      if (
        !sl ||
        Math.hypot(GS.P.x - sl.px, GS.P.y - sl.py) > (still ? 30 * GK : 0) ||
        solidPt(sl.x, sl.y) ||
        taken.some(q => !q.rs && d2(q[0], q[1], sl.x, sl.y) < (44 * GK) ** 2)
      ) {
        const b = buddySlot(
          GS.P,
          s,
          GS.buddies.length,
          taken.filter(q => !q.rs)
        );
        sl = s.slot = b
          ? { x: b[0], y: b[1], px: GS.P.x, py: GS.P.y }
          : { x: GS.P.x - Math.cos(fa) * 64 * GK, y: GS.P.y - Math.sin(fa) * 64 * GK, px: GS.P.x, py: GS.P.y };
      }
      if (!still && d2(s.x, s.y, sl.x, sl.y) > (22 * GK) ** 2) {
        tx = sl.x;
        ty = sl.y;
      }
    } // behind you as you walk; when you stop, they stop: no circling round you while you aim
    const dx = tx - s.x,
      dy = ty - s.y,
      dl = Math.hypot(dx, dy),
      sp = dl > 4 ? Math.min(250, dl * 4) : 0;
    s.vx += ((dl ? dx / dl : 0) * sp - s.vx) * damp(10, dt);
    s.vy += ((dl ? dy / dl : 0) * sp - s.vy) * damp(10, dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    {
      const ex = s.x - GS.P.x,
        ey = s.y - GS.P.y,
        el = Math.hypot(ex, ey) || 1;
      if (el < 36 * GK) {
        s.x = GS.P.x + (ex / el) * 36 * GK;
        s.y = GS.P.y + (ey / el) * 36 * GK;
      } // (the same distance both ways: it tested the old size and put them at the new, a third as far)
      // and not through each other: two of them on their way to their places walked into one another
      for (const o of GS.buddies) {
        if (o === s || o.gone || o.down > 0) continue;
        const qx = s.x - o.x,
          qy = s.y - o.y,
          q = Math.hypot(qx, qy) || 0.01,
          md = ((s.r || 6) + (o.r || 6)) * 1.3;
        if (q < md) {
          const k = (md - q) / 2;
          s.x += (qx / q) * k;
          s.y += (qy / q) * k;
          o.x -= (qx / q) * k;
          o.y -= (qy / q) * k;
        }
      }
    }
    collide(s); /* never inside you */
    const spd = Math.hypot(s.vx, s.vy);
    if (spd > 20 * GK) s.moveA += angDiff(s.moveA, Math.atan2(s.vy, s.vx)) * damp(10, dt);
    s.strideAmp = lerp(s.strideAmp, Math.min(1, spd / 250), damp(10, dt));
    s.stride += (spd * dt) / 76;
    let tgt = null,
      bd = (380 * GK) ** 2;
    query(s.x, s.y, 380 * GK, e => {
      if (e.dead || e.emerge < 1) return;
      const dd = d2(s.x, s.y, e.x, e.y);
      if (dd < bd && los(s.x, s.y, e.x, e.y)) {
        bd = dd;
        tgt = e;
      }
    });
    if (tgt) {
      s.aimA += angDiff(s.aimA, Math.atan2(tgt.y - s.y, tgt.x - s.x)) * damp(12, dt);
      s.cd -= dt;
      if (s.cd <= 0 && Math.abs(angDiff(s.aimA, Math.atan2(tgt.y - s.y, tgt.x - s.x))) < 0.2) {
        s.cd = 0.5;
        const c = Math.cos(s.aimA),
          sn = Math.sin(s.aimA);
        GS.pbullets.push({
          x: s.x + c * 34 * GK,
          y: s.y + sn * 34 * GK,
          vx: c * 1100 * GK,
          vy: sn * 1100 * GK,
          life: 0.5,
          dmg: 13 + GS.wave,
          pierce: 0,
          bounce: 0,
          hits: [],
          small: true,
        });
        s.recoil = 4;
        GS.flashes.push({ x: s.x + c * 36, y: s.y + sn * 36, rot: s.aimA, life: 0.05, max: 0.05 });
        playS('pistol_m', 0.28, 1.05, 0, 0.2);
      }
    } else if (spd > 30) s.aimA += angDiff(s.aimA, s.moveA) * damp(6, dt);
    s.bodyA += angDiff(s.bodyA, s.aimA) * damp(8, dt);
    if (s.inv <= 0)
      for (const e of GS.enemies)
        if (!e.dead && e.dmg > 0 && e.z < 12 && d2(e.x, e.y, s.x, s.y) < (e.r + s.r) ** 2) {
          s.hp -= e.dmg * 0.8;
          s.inv = 0.6;
          s.hurt = 0.15;
          blow(s, e.x, e.y, 12);
          bleed(s.x, s.y, 16, s.x - e.x, s.y - e.y, 5, BLOOD, 200);
          break;
        }
    if (s.hp <= 0) {
      s.hp = 0;
      bleed(s.x, s.y, 16, 0, 0, 30, BLOOD, 340, 1.3);
      for (let i = 0; i < 6; i++) gib(s.x, s.y, R['g_meat' + randi(0, 1)], [1, 1, 1], BLOOD, 260);
      pool(s.x, s.y, 1.3, BLOOD);
      sfx.gib(s.x, s.y);
      finishObjective(false, `${s.bud ? s.bud.nm : 'The survivor'} is dead`);
    }
  }
}
/* ---------- evac ---------- */
