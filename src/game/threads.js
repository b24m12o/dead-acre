/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The dawn after one of your people is lost in the night: another of them says so, in their own voice
// (bark-lines.js, THREAD_LINES.mourn).
import { GS } from '../core/gs.js';
import { pick } from '../core/util.js';
import { budSay } from '../audio/barks.js';
import { THREAD_LINES } from '../audio/bark-lines.js';

export function mournDawn() {
  const lost = GS.RUN.lostW === GS.wave && (GS.RUN.lost || []).length;
  if (!lost) return;
  const s = GS.buddies.find(b => !(b.down > 0));
  if (s) GS.later.push({ t: 5.5, fn: () => GS.nightDone && budSay(s, pick(THREAD_LINES.mourn)) });
}
