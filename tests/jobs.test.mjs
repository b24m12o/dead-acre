/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The convoy's jobs: on its own two dawns (Hale, the relay) there's no menu, the radio gives you the night and it's
// set; on the other job dawns you pick: hold the generator, rescue someone, or lie low. No fuel run.
import { openGame, check } from './lib/harness.mjs';

export const name = "jobs: the convoy's favours just happen, the other job dawns offer generator, rescue or lie low";
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
    const at = (w, v) => { GS.state = 'play'; $('levelup').hidden = true; GS.RUN.voice = v; GS.wave = w - 1; GS.RUN.job = null; GS.RUN.jobPend = true; GS.radioQ = []; openJobs();
      return { state: GS.state, job: GS.RUN.job && GS.RUN.job.t, pend: GS.RUN.jobPend, picks: GS.state === 'levelup' ? GS.picks.map(p => p.job) : [], said: GS.radioQ.map(r => r.t), voiced: GS.radioQ.every(r => GS.VOX.some(x => x[1] === r.t)) }; };
    const [nHale, nRelay, n1, n9] = GS.RUN.jobN; // (the favours first: route.js JOBS_J)
    const r = { hale: at(nHale, 'Reyes'), relay: at(nRelay, 'Hawk'), first: at(n1, 'Reyes'), third: at(n9, 'Reyes') };
    // and the hale night itself: she's the rescue, with her name
    GS.state = 'play'; $('levelup').hidden = true; GS.wave = nHale - 1; GS.RUN.job = null; GS.RUN.jobPend = true; openJobs();
    GS.wave = nHale; GS.queue = ['skitter']; nightSetup(); r.obj = GS.obj && { type: GS.obj.type, job: GS.obj.job, nm: GS.obj.s && GS.obj.s.bud && GS.obj.s.bud.nm };
    return r;
  })()`);
  await pg.close();
  for (const k of ['hale', 'relay'])
    check(
      o[k].state === 'play' && o[k].job === k && !o[k].pend && o[k].said.length && o[k].voiced,
      `${k}: no menu, the night is set and said: ${JSON.stringify(o[k])}`
    );
  for (const k of ['first', 'third'])
    check(
      o[k].state === 'levelup' && o[k].picks.slice().sort().join() === 'gen,low,rescue',
      `${k} job dawn: generator, rescue or lie low: ${JSON.stringify(o[k])}`
    );
  check(
    o.obj && o.obj.job === 'hale' && o.obj.type === 'rescue' && o.obj.nm === 'Dr. Hale',
    `Hale's night: she's the one to bring in: ${JSON.stringify(o.obj)}`
  );
  check(!errs.length, errs.join('; '));
  return `favours set by radio; job dawns offer ${o.first.picks.join(', ')}`;
}
