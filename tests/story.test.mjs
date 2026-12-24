/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Who Patient Zero is: said at the last dawn but one, whole, by Hale or (if she's lost) by Reyes from her file; the
// countdown to the last night waits for it; then his entrance, his card and his death know him. Not in boss practice.
import { openGame, check } from './lib/harness.mjs';

export const name = 'story: who Patient Zero is, said before the last night starts';
const fr = `update(1/60); tickWorld(1/60); updateCamera(1/60); updateHud(); if (GS.state==='levelup') { GS.state='play'; $('levelup').hidden=true; } GS.P.hp = S.maxHp;`;
const run1 =
  alive => `(() => { initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; GS.RUN.haleOk = ${alive}; GS.RUN.journey = false;
  GS.RUN.voice = 'Reyes'; GS.wave = 14; GS.nightDone = false; GS.nightLive = true; GS.enemies.length = 0; GS.queue = []; GS.crates.length = 0; GS.radioQ.length = 0; GS.radioT = -1; GS.obj = null; GS.RUN.jobPend = null;
  $('hint').classList.remove('show'); nightCleared(); GS.interT = 6; const said = []; let last = null, over = -1, t = 0;
  for (; t < 60 * 60 && GS.wave === 14; t++) { ${fr} if (GS.state !== 'play') GS.state = 'play'; if (GS.radioCur !== last) { last = GS.radioCur; if (last) said.push([last.who, last.t, t / 60]); } if (over < 0 && said.length && !storyOn()) over = t / 60; }
  const went = t / 60, w = GS.wave, more = []; let card = '';
  for (let i = 0; i < 60 * 25; i++) { ${fr} if (GS.radioCur !== last) { last = GS.radioCur; if (last) more.push([last.who, last.t]); } if (GS.CINE && GS.CINE.sub) card = GS.CINE.sub; }
  const kill = PATIENT.kill(); return { said, over, went, w, more, card: card || bossSub('pz'), kill }; })()`;
export async function run(b) {
  const out = [];
  for (const alive of [true, false]) {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    const r = await ev(run1(alive));
    await pg.close();
    const who = alive ? 'Hale' : 'Reyes',
      tell = r.said.find(s => /Daniel/.test(s[1]));
    check(tell && tell[0] === who, `${who} should tell of Daniel: ${JSON.stringify(r.said)}`);
    check(r.w === 15 && r.went >= r.over && r.over > 0, `the night came before the story was told: ${r.went.toFixed(1)} s, told by ${r.over.toFixed(1)} s`); // prettier-ignore
    check(
      r.more.some(m => m[0] === who && /lungs/.test(m[1])),
      `his entrance: ${JSON.stringify(r.more)}`
    );
    check(/Daniel Hale/.test(r.card), `his card: ${r.card}`);
    check(!!r.kill === alive, 'only Hale can say goodbye to him');
    check(!errs.length, 'page errors: ' + errs.join(' | '));
    out.push(`${who}: told by ${r.over.toFixed(0)} s, the night at ${r.went.toFixed(0)} s`);
  }
  return out.join('; ');
}
