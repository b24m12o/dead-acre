/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The dawn after: what your people say about the night there was. One of them lost, another says so, in their own voice
// (bark-lines.js, THREAD_LINES.mourn). Otherwise the truest thing about it (you nearly died; you got one of them back up,
// and they say it themselves; a boss dead; nobody touched), or nothing much, in their own words.
import { GS } from '../core/gs.js';
import { pick } from '../core/util.js';
import { bark, budSay, onAir } from '../audio/barks.js';
import { personOf } from '../actors/people.js';
import { night } from '../actors/bonds.js';
import { bossNight } from '../game/waves.js';
import { FINAL_NIGHT } from './districts.js';
import { THREAD_LINES } from '../audio/bark-lines.js';

export function mournDawn() {
  const lost = GS.RUN.lostW === GS.wave && (GS.RUN.lost || []).length;
  if (!lost) return;
  const s = GS.buddies.find(b => !(b.down > 0));
  if (GS.RUN.mournW === GS.wave) return; // (said already, over them: turned.js)
  if (s) GS.later.push({ t: 5.5, fn: () => GS.nightDone && budSay(s, pick(THREAD_LINES.mourn)) });
}

export function dawnKind(s) {
  const N = night(),
    up = N.up && GS.buddies.includes(N.up) && !(N.up.down > 0) ? N.up : null;
  if (N.low < 0.2) return [s, 'dawnLow'];
  if (up) return [up, 'dawnUp'];
  if (bossNight(GS.wave)) return [s, 'dawnBoss'];
  if (!GS.nightHit && !N.hurt && GS.wave > 1) return [s, 'dawnClean'];
  return Math.random() < 0.6 ? [s, 'idle'] : null;
}
// the dawn Hale tells you who's in that hospital (radio.js, DANIEL): two of your people have something of their own to
// say to it, one after the other, once the channel's quiet. Whoever they are, they lived in this county too
export function danielTalk() {
  const w = GS.wave,
    who = GS.buddies.filter(b => !(b.down > 0) && personOf(b)?.say.daniel);
  for (let i = who.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [who[i], who[j]] = [who[j], who[i]];
  }
  const go = (i, n) => ({
    t: n ? 0.8 : i ? 4.5 : 6,
    fn: () => {
      if (GS.wave !== w || !GS.nightDone || GS.state === 'over') return;
      if (onAir() || GS.state !== 'play') return void (n < 60 && GS.later.push(go(i, n + 1)));
      if (GS.buddies.includes(who[i])) bark(who[i], 'daniel');
      if (i + 1 < Math.min(2, who.length)) GS.later.push(go(i + 1, 0));
    },
  });
  if (who.length) GS.later.push(go(0, 0));
  return who.length > 0;
}
export function dawnTalk(s) {
  if (GS.RUN.lostW === GS.wave && (GS.RUN.lost || []).length) return; // (mournDawn's)
  if (GS.wave === FINAL_NIGHT - 1 && !GS.RUN.endless && !GS.RUN.practice && danielTalk()) return;
  const L = dawnKind(s),
    w = GS.wave;
  if (!L) return;
  // when Channel 9 is off the air: it has the morning's news first
  const go = n => ({
    t: n ? 1 : 4.5,
    fn: () => {
      if (GS.wave !== w || !GS.nightDone || GS.state === 'over' || !GS.buddies.includes(L[0])) return;
      if (onAir() || GS.state !== 'play') n < 25 && GS.later.push(go(n + 1));
      else bark(L[0], L[1]);
    },
  });
  GS.later.push(go(0));
}
