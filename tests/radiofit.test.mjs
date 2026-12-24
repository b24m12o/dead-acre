/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What the radio says fits how the run stands: nobody new is asked for when your team is full, Hale isn't looked for
// once she's found or lost, and the pilot has the channel from the moment the convoy goes quiet.
import { openGame, check } from './lib/harness.mjs';

export const name = 'radio fits: a full team, Hale found or lost, the convoy going quiet on the ride to the bridge';
const SETUP = `
  const said = (secs) => { const out = []; let last = GS.radioCur;
    for (let i = 0; i < secs * 30; i++) {
      if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; }
      if (GS.state === 'travel') travelStep();
      $('hint').classList.remove('show'); GS.P.hp = S.maxHp; GS.interT = Math.max(GS.interT, 8);
      update(1 / 30); tickWorld(1 / 30); updateHud();
      if (GS.radioCur !== last) { last = GS.radioCur; if (last) out.push(last.who + ': ' + last.t); }
    }
    return out; };
  const team = n => { while (GS.buddies.length < n) UP.find(u => u.id === 'buddy').apply(); };
  const hush = () => { GS.radioQ = []; GS.radioT = -1; GS.radioCur = null; GS.later.length = 0; GS.crates.length = 0; };
  const start = () => { initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; hush(); };`;
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => { ${SETUP}
    const r = {};
    // the second dawn with a full team, and the way to St. Mary's
    start(); team(3); GS.wave = 2; GS.queue = []; GS.enemies.length = 0; GS.nightLive = true; GS.nightDone = false; nightCleared();
    r.dawn2 = said(12); leaveStop('foot'); r.mary = said(14);
    // after the ride from the quarry: what happened to the convoy, and the pilot takes over
    hush(); GS.RUN.stop = 4; GS.wave = 10; GS.RUN.chase = {}; endChase(); leaveStop('truck'); r.bridge = said(34); r.voice = GS.RUN.voice;
    // Hale's own night, the sixth or the seventh, brought in, or lost, or brought in to a full team
    const line = w => { const e = STORY_J[w], t = e[1]; return typeof t === 'function' ? t() : t; };
    r.hale = {};
    for (const n of [6, 7]) for (const how of ['found', 'full', 'lost']) {
      GS.RUN.jobN = [n, 12, 3, 9]; GS.RUN.haleOk = how !== 'lost'; const keep = GS.buddies;
      GS.buddies = how === 'found' ? [{ nm: 'Dr. Hale' }] : how === 'full' ? [{}, {}, {}] : [];
      r.hale[n + how] = { ask: RADIO.favour.hale(), six: line(6), seven: line(7) }; GS.buddies = keep;
    }
    // the job done with a full team: they go to the convoy
    GS.RUN.voice = 'Reyes'; r.done = {};
    for (const k of ['hale', 'rescue']) for (const n of [3, 2]) {
      hush(); GS.buddies = GS.buddies.slice(0, n); team(n); GS.RUN.haleOk = false;
      GS.obj = { type: 'rescue', job: k === 'hale' ? k : undefined, fav: k === 'hale', state: 'follow', s: Object.assign(makeSurvivor(GS.P.x, GS.P.y), { hp: 50 }) };
      finishObjective(true); r.done[k + n] = GS.radioQ.map(q => q.t).join(' ');
    }
    // everyday chatter: nothing of the convoy's in Hawk's mouth, nothing about the doctor while she's missing or dead
    GS.obj = null; GS.RUN.haleOk = false; GS.wave = 11; GS.RUN.voice = 'Hawk'; r.hawk = RADIO.nightNow();
    GS.wave = 9; GS.RUN.voice = 'Reyes'; r.noDoc = RADIO.nightNow(); GS.wave = 3; r.doc = RADIO.nightNow();
    return r; })()`);
  await pg.close();
  const all = a => a.join(' | ');
  check(o.dawn2.length && !/Hale/.test(all(o.dawn2)), `the second dawn sends you on, and names nobody to fetch: ${all(o.dawn2)}`); // prettier-ignore
  check(/on the trucks with me/.test(all(o.mary)), `Hale is safe with the convoy when she's first named: ${all(o.mary)}`); // prettier-ignore
  check(
    /\[static\]/.test(o.bridge[0]) && /^Hawk: .*lost the convoy/.test(o.bridge[1]) && o.voice === 'Hawk',
    `the convoy goes quiet and the pilot takes over: ${all(o.bridge)}, voice ${o.voice}`
  );
  for (const [k, v] of Object.entries(o.hale)) {
    check(/team is full/.test(v.ask) === /full/.test(k), `${k}: asked for: ${v.ask}`);
    check(/trying her/.test(v.six) === k.startsWith('7'), `${k}: looked for only before her night: ${v.six}`);
    check(!/No word/.test(v.seven), `${k}: ${v.seven}`);
  }
  check(/trucks/.test(o.done.hale3) && /with you/.test(o.done.hale2), `Hale brought in: ${JSON.stringify(o.done)}`);
  check(/trucks/.test(o.done.rescue3) && /with you/.test(o.done.rescue2), `a rescue: ${JSON.stringify(o.done)}`);
  check(
    o.hawk.length >= 4 && !/convoy|\bour\b|Doc/i.test(all(o.hawk)),
    `Hawk doesn't speak for the convoy: ${all(o.hawk)}`
  );
  check(
    !/Doc /.test(all(o.noDoc)) && /Doc /.test(all(o.doc)),
    'the doctor is only quoted while she is with the convoy'
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `full team asked for nobody; Hale's ${Object.keys(o.hale).length} ways agree; Hawk on the channel at the bridge`;
}
