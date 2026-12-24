/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The radio talks about now. A boss's warning is said the moment its night starts, over whatever was on, and before
// the boss is in; what the dawn still had to say isn't said into the fight (a story line keeps for the next dawn).
import { openGame, check } from './lib/harness.mjs';

export const name = 'radio on time: the boss warning before the boss, nothing from the dawn said into the night';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; clearTimeout(GS.hintTO); $('hint').classList.remove('show');
    GS.RUN.stop = stopAt(5); GS.wave = 4; GS.queue = []; GS.enemies.length = 0; GS.nightLive = true; GS.nightDone = false;
    const dt = 1 / 30; let t = 0, last = '', said = [], bossAt = null;
    const step = () => {
      if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; }
      if (GS.state === 'play') { update(dt); tickWorld(dt); updateCamera(dt); updateHud(); }
      else if (GS.state === 'cine') { update(dt); tickWorld(dt); updateCamera(dt); }
      GS.P.hp = S.maxHp; t += dt;
      const el = $('radio'), txt = el.classList.contains('show') ? el.textContent : '';
      if (txt && txt !== last) said.push([+t.toFixed(1), txt]);
      last = txt;
      if (bossAt === null && GS.boss) bossAt = t;
    };
    nightCleared();
    const story = GS.radioQ.find(q => q.story);
    for (let i = 0; i < 6 * 30; i++) step();
    const enter = t; GS.interT = 0;
    for (let i = 0; i < 30 * 30; i++) step();
    const warn = said.find(s => /streetlights are dying/.test(s[1]));
    const r = { enter, bossAt, warnAt: warn && warn[0], dawnInNight: said.filter(s => s[0] > enter && /Sun is up|Press Enter/.test(s[1])).length,
      story: story && story.t.slice(0, 40), held: (GS.RUN.radioHeld || []).map(q => q.t.slice(0, 40)) };
    // the next dawn says it, first
    GS.queue = []; GS.enemies.length = 0; if (GS.boss) GS.boss = null; nightCleared();
    r.next = GS.radioQ.length && GS.radioQ[0].t.slice(0, 40);
    return r;
  })()`);
  await pg.close();
  check(
    o.warnAt !== undefined && o.warnAt - o.enter < 0.5 && o.warnAt < o.bossAt,
    `the warning as the night starts, before the boss: said at ${o.warnAt}, night at ${o.enter}, boss in at ${o.bossAt}`
  );
  check(!o.dawnInNight, `${o.dawnInNight} dawn lines said into the night`);
  check(
    o.story && o.held.includes(o.story) && o.next === o.story,
    `the dawn's story line cut off is said at the next dawn: ${JSON.stringify(o)}`
  );
  check(!errs.length, errs.join('; '));
  return `warning ${(o.warnAt - o.enter).toFixed(1)} s into the night, boss in at ${(o.bossAt - o.enter).toFixed(1)} s; the cut story line said next dawn`;
}
