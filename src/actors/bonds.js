/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What you and your people are to each other, by what they do. You badly hurt with the dead near: the nearest calls
// out, they close in round you and shoot what's on you first (backups.js buddyShoot, buddySlot). One you got back on
// their feet hasn't forgotten it: once a night, when one of the dead has hold of you, they come and put it on its back.
// And the night's facts, kept for what they say about it after (game/threads.js dawnTalk).
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { angDiff, d2, damp } from '../core/util.js';
import { S } from '../game/state.js';
import { collide, los, query } from '../world/nav.js';
import { dust, floatText } from '../render/effects.js';
import { shoveEnemy } from '../game/combat.js';
import { sfx } from '../audio/sfx.js';
import { bark } from '../audio/barks.js';

export const BOND = {
  low: 0.3, // you, under this share of your health: they see it
  ok: 0.5, // over this again, they ease off
  hot: 300 * GK, // the dead this near, or it isn't trouble
  owe: 230 * GK, // how near one who owes you must be to come
  wait: 0.45, // seconds it has hold of you before they set off: you may get free by yourself
};
// tonight so far: how low you got (a share), who you got up, whether any of you was hurt, whether you've been paid back
export const night = () => GS.nf || (GS.nf = { low: 1, up: null, hurt: false, paid: false });
const standing = () => GS.buddies.filter(b => !(b.down > 0) && b.hp > 0);

// once a frame, before they're given anything to do
export function tendYou(p, dt) {
  const N = night(),
    share = p.hp / S.maxHp;
  if (GS.nightLive && !GS.nightDone && p.hp > 0) N.low = Math.min(N.low, share);
  let hot = false;
  if (share < BOND.ok && p.hp > 0 && !p.ride)
    query(p.x, p.y, BOND.hot, e => {
      if (!e.dead && e.emerge >= 1 && e.dmg > 0 && !e.dormant && d2(e.x, e.y, p.x, p.y) < BOND.hot ** 2) hot = true;
    });
  p.hotT = hot ? 3 : Math.max(0, (p.hotT || 0) - dt); // (a moment's gap in them isn't the end of it)
  if (!p.trouble && hot && share < BOND.low) {
    p.trouble = true;
    const s = standing().sort((a, b) => d2(a.x, a.y, p.x, p.y) - d2(b.x, b.y, p.x, p.y))[0];
    if (s) GS.later.push({ t: 0.7, fn: () => p.trouble && bark(s, 'low') });
  } else if (p.trouble && (share > BOND.ok || !(p.hotT > 0) || !(p.hp > 0) || p.ride)) p.trouble = false;
  // one has hold of you: who owes you, and is near enough to come
  const e = p.held;
  p.heldT = e && !e.dead ? (p.heldT || 0) + dt : 0;
  if (e && !e.dead && !e.big && p.heldT > BOND.wait && !N.paid && !GS.buddies.some(b => b.rush)) {
    const s = standing()
      .filter(b => b.owe && d2(b.x, b.y, e.x, e.y) < BOND.owe ** 2 && los(b.x, b.y, e.x, e.y))
      .sort((a, b) => d2(a.x, a.y, e.x, e.y) - d2(b.x, b.y, e.x, e.y))[0];
    if (s) s.rush = { e, t: 1.8 };
  }
}
// the one coming to get it off you, this frame: true while they are
export function payBack(s, p, dt) {
  const R = s.rush;
  if (!R) return false;
  const e = R.e;
  if (e.dead || p.held !== e || (R.t -= dt) <= 0) {
    s.rush = null;
    return false;
  }
  const dx = e.x - s.x,
    dy = e.y - s.y,
    d = Math.hypot(dx, dy) || 1,
    ox = s.x,
    oy = s.y;
  if (d > 30 * GK + (e.r || 6)) {
    const v = S.speed * 1.7;
    s.x += (dx / d) * Math.min(v * dt, d);
    s.y += (dy / d) * Math.min(v * dt, d);
    collide(s);
  } else {
    s.rush = null;
    night().paid = true;
    s.shoveT = 0.25;
    s.kickT0 = GS.time; // (a kick out at it: fig3d.js)
    // off to the side you aren't on
    const ax = e.x - p.x,
      ay = e.y - p.y,
      al = Math.hypot(ax, ay) || 1;
    shoveEnemy(e, ax / al + dx / d, ay / al + dy / d);
    sfx.thump(s.x, s.y);
    dust(s.x, s.y, 3, 30, 0.6, 0.5);
    floatText(s.x, s.y - 40, `${s.nm} got it off you`, '#8ef0b8', 15);
    bark(s, 'owed');
  }
  s.cvx = dt > 0 ? (s.x - ox) / dt : 0;
  s.cvy = dt > 0 ? (s.y - oy) / dt : 0;
  const a = Math.atan2(dy, dx);
  s.moveA = a;
  s.aim += angDiff(s.aim, a) * damp(16, dt);
  s.aimA = s.aim;
  s.bodyA += angDiff(s.bodyA, s.aim) * damp(12, dt);
  s.strideAmp = 1;
  s.stride += (Math.hypot(s.x - ox, s.y - oy) * 1) / (76 * GK);
  s.slot = s.task = null;
  return true;
}
