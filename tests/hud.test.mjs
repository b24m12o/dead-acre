/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The HUD holds still: the chain counter coming and going beside the score never moves the map under it.
import { openGame, check } from './lib/harness.mjs';

export const name = 'hud: the map stays put, held keys leave the cards be, a survivor joins from a few steps';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play';
    const at = c => { GS.combo = c; GS.comboT = 2; updateHud(); HUDF.t = 0; hudRects(); const r = radarBox(); return [r.x0, r.y0, Math.round($('scoreTxt').getBoundingClientRect().top)]; };
    return { off: at(0), on: at(14), big: at(123), off2: at(0) };
  })()`);
  // walking on D when the cards come up: the held key (and its repeats) leave the focus where it is; a fresh press moves it
  await pg.keyboard.down('d');
  const f = await ev(
    `(() => { GS.P.hp = S.maxHp; offerUpgrades(); const cs = [...document.querySelectorAll('#cards .card')]; return { n: cs.length, at: cs.indexOf(document.activeElement) }; })()`
  );
  for (let i = 0; i < 4; i++) await pg.keyboard.down('d'); // the key's own repeats
  const f1 = await ev(`[...document.querySelectorAll('#cards .card')].indexOf(document.activeElement)`);
  await pg.keyboard.up('d');
  await pg.keyboard.press('d');
  const f2 = await ev(`[...document.querySelectorAll('#cards .card')].indexOf(document.activeElement)`);
  // a survivor waiting 120 px off, in sight, falls in without being touched
  const r =
    await ev(`(() => { if (GS.state === 'levelup') choose(0); GS.state = 'play'; GS.obj = null; makeObj('rescue'); const s = GS.obj.s, P = GS.P;
    s.x = P.x + 120 * GK; s.y = P.y; let ok = false; if (!los(P.x, P.y, s.x, s.y)) { s.x = P.x - 120 * GK; } GS.obj.done = false;
    for (let i = 0; i < 20; i++) { s.x = P.x + Math.sign(s.x - P.x) * 120 * GK; s.y = P.y; updateObjective(1 / 60); }
    return { st: GS.obj.state, d: Math.round(Math.hypot(s.x - P.x, s.y - P.y)), reach: RESCUE_REACH }; })()`);
  await pg.close();
  const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  check(
    same(o.off, o.on) && same(o.on, o.big) && same(o.big, o.off2),
    `the map or the score moved with the chain: ${JSON.stringify(o)}`
  );
  check(f.n === 3 && f1 === f.at, `a key held when the cards came up should not move their focus: ${f.at} → ${f1}`);
  check(f2 !== f1, `a fresh press should still walk the cards: ${f1} → ${f2}`);
  check(r.st === 'follow', `a survivor ${r.d} px off and in sight should fall in: ${r.st}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `map at ${o.off[0]}, ${o.off[1]} with and without a chain; held D leaves the cards; survivor joins at ${r.d} px`;
}
