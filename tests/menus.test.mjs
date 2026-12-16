/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The title's and the setup's menus are lists: the arrow keys walk them (wrapping round, skipping a locked line),
// one line lit at a time, and each line says what's behind it.
import { openGame, check } from './lib/harness.mjs';

export const name = 'menus: the title and the setup as lists, walked with the arrows, each line saying what it holds';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  await ev(
    `(() => { GS.meta.stats = GS.meta.stats || {}; GS.meta.stats.hordes = 0; menuInit(); showMenuRec(); $('survBtn').focus(); return 1; })()`
  );
  const walk = async (n, k) => {
    const seen = [];
    for (let i = 0; i < n; i++) {
      await pg.keyboard.press(k);
      seen.push(await ev('document.activeElement.id'));
    }
    return seen;
  };
  const down = await walk(4, 'ArrowDown');
  const up = await walk(1, 'ArrowUp');
  const t = await ev(
    `(() => ({ newSub: $('newSub').textContent, hmSub: $('hmSub').textContent, hmOff: $('hmBtn').disabled }))()`
  );
  await ev(`(() => { GS.meta.tutDone = true; $('survBtn').click(); return 1; })()`);
  await pg.waitForTimeout(100);
  const sdown = await walk(4, 'ArrowDown');
  const s = await ev(
    `(() => ({ eye: $('survEye').hidden, start: $('startBtn').querySelector('b').textContent, sub: $('startSub').textContent, kit: $('kitSum').textContent, rules: $('rulesSum').textContent }))()`
  );
  await pg.close();
  check(
    down.join() === 'chalBtn,settingsBtn,survBtn,chalBtn',
    `down the title, past the locked Horde Mode, round again: ${down}`
  );
  check(up.join() === 'survBtn', `and back up: ${up}`);
  check(
    /night 1 of 15/.test(t.newSub) && t.hmOff && /wipe out a horde/.test(t.hmSub),
    `each line says what's behind it: ${JSON.stringify(t)}`
  );
  check(sdown.join() === 'survBack,kitBtn,rulesBtn,startBtn', `the setup's list from Hold the line: ${sdown}`);
  check(
    s.eye && s.start === 'Hold the line' && /Night 1 of 15/.test(s.sub) && s.kit && s.rules,
    `the setup says what you take: ${JSON.stringify(s)}`
  );
  check(!errs.length, errs.join('; '));
  return `title ${down.join(' > ')}; setup ${sdown.join(' > ')}`;
}
