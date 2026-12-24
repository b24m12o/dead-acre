/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Daniel's way to County (world/clues.js): his car on the quarry road and the ambulance outside the hospital, there every
// time; said once, only with nothing about, by you and then by Hale, or Reyes if she's lost. And the dawn you're told who
// he is, two of your people have something to say to it (threads.js danielTalk).
import { openGame, check } from './lib/harness.mjs';

export const name = 'clues: his car, the ambulance, what is said of them, and by your people';
const go =
  id => `initAudio(); GS.meta.tutDone = true; begin(false); __god(); GS.RUN.journey = true; { const q = STOPS.findIndex(s => s.id === '${id}');
  GS.RUN.stop = q; GS.RUN.layout = '${id}'; GS.RUN.district = STOPS[q].map; newRun(); } GS.RUN.tut = null; GS.state = 'play'; $('hint').classList.remove('show'); GS.enemies.length = 0; GS.queue = []; GS.radioQ.length = 0; GS.radioT = -1; GS.nightDone = true; GS.interT = 99;`;
const step = (n, at) =>
  `for (let i = 0; i < ${n}; i++) { GS.P.x = ${at[0]} * TILE; GS.P.y = ${at[1]} * TILE; GS.interT = 99; update(1/60); tickWorld(1/60); GS.P.hp = S.maxHp; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } if (GS.radioCur && !heard.includes(GS.radioCur.who + ': ' + GS.radioCur.t)) heard.push(GS.radioCur.who + ': ' + GS.radioCur.t); }`;
export const parts = ['quarry', 'hospital', 'told'];
export async function run(b, part) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const out = [];
  for (const [id, find, at, kind] of [
    ['quarry', 'c.deer', [13, 30], 'deer'],
    ['hospital', 'c.open', [28.6, 27.5], 'amb'],
  ].filter(c => !part || c[0] === part))
    for (const alive of [true, false]) {
      const r =
        await ev(`(async () => { const heard = []; let there = 0; for (let k = 0; k < 6; k++) { ${go(id)} const c = cars.find(c => ${find}); if (c && !c.police && !c.tanker && !c.burnt) there++; }
        GS.RUN.told = {}; GS.RUN.haleOk = ${alive}; GS.buddies.length = 0;
        const e = makeEnemy('skitter', (${at[0]} + 3) * TILE, ${at[1]} * TILE); ${step(30, at)} const early = !!GS.RUN.told.${kind}; GS.enemies.length = 0;
        ${step(60, at)} const said = GS.P.say && GS.P.say.txt; ${step(900, at)} return { there, early, said, heard, tankers: cars.filter(c => c.amb && c.tanker).length }; })()`);
      const L = `${id}, ${alive ? 'Hale there' : 'Hale lost'}: ${JSON.stringify(r)}`;
      check(r.there === 6, `it should be there every time, as it is: ${L}`);
      check(!r.early, `nobody looks at it with one of the dead on them: ${L}`);
      check(r.said && (await ev(`HERO_LINES[GS.RUN.hero].${kind}.includes(${JSON.stringify(r.said)})`)), `you should say what you see: ${L}`); // prettier-ignore
      check(
        r.heard.some(t => t.startsWith(alive ? 'Hale: ' : 'Reyes: ')),
        `and then the radio: ${L}`
      );
      check(!r.tankers, `no ambulance is a fuel tanker: ${L}`);
      if (alive) out.push(`${id}: "${r.said}"`);
    }
  if (!part || part === 'told') {
    const d =
      await ev(`(() => { const heard = []; ${go('hill')} GS.RUN.haleOk = true; GS.wave = 14; GS.buddies.length = 0; GS.nightDone = true;
    for (const nm of ['Priya', 'Wes', 'Marcus']) { const p = PEOPLE8[nm]; GS.buddies.push({ nm, vo: p.vo, x: GS.P.x + 30, y: GS.P.y, down: 0, hp: 50, max: 50 }); }
    const said = new Set(); const keep = GS.buddies.slice(); danielTalk();
    for (let i = 0; i < 60 * 30; i++) { GS.interT = 99; GS.time += 1 / 60; for (const l of GS.later.slice()) if ((l.t -= 1 / 60) <= 0) { GS.later.splice(GS.later.indexOf(l), 1); l.fn(); } for (const s of keep) if (s.say) said.add(s.nm + ': ' + s.say.txt); }
    return [...said]; })()`);
    check(d.length === 2, `two of your people should have something to say to it: ${JSON.stringify(d)}`);
    out.push(d[0]);
  }
  await pg.close();
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return out.join('; ');
}
