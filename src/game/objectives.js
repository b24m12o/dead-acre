/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { parkSpot } from './truckpark.js';
import { guardSpot } from './guardpost.js';
import { oxySpot } from './oxygen.js';
import { levelUpOpened } from '../core/input.js';
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { pick } from '../core/util.js';
import { renderPicks } from './upgrades.js';
import { hideCallouts, showStreak } from '../ui/callouts.js';
import { bossNight, lastNight } from './waves.js';
import { updateHint } from '../ui/settings-ui.js';
import { cars } from '../world/map.js';
import { TRAITS, freeSpot, makeSurvivor, rollBud } from '../actors/backups.js';
import { RADIO, radio, radioKey } from '../audio/radio.js';
import { OBJ_NAME } from './objective-flow.js';
import { planHorde, smallHorde } from './horde.js';
import { giveTraps, trapKitStreak } from './traps.js';
import { planSiege, siegeHouse } from './siege.js';
import { BOSS_HORDE_J, HILL_J, HORDE_J } from './route.js';
// every ordinary night from the second on has its own signature, known at dawn: weather, a horde, car alarms, a dog
// pack, brutes. The first ones bring in one new threat each; later ones are dealt from a deck, never the same twice
// running. Job and boss nights have their own story instead
export const SIG = {
  pack: 'Dog pack',
  brute: 'Brutes',
  horde: 'A horde is coming',
  alarm: 'Car alarms',
  storm: 'A storm is coming',
  fog: 'Fog is coming',
  blackout: 'No street lights',
  blood: 'Blood moon',
  siege: 'Survivors under siege',
};
const SIG_EV = { storm: 1, fog: 1, blackout: 1, blood: 1 };
export function planSig(w) {
  if (GS.RUN.hm) return 'horde'; // Horde Mode: every wave is one
  if (bossNight(w) || lastNight(w) || w < 2 || GS.RUN.tut || GS.RUN.practice || jobNight(w)) return null;
  const used = GS.RUN.sigUsed || [];
  const J = GS.RUN.journey;
  if (J && HORDE_J[w]) return 'horde'; // the campaign's hordes are where the story puts them (route.js)
  if (w <= 3) {
    const early = ['pack', 'brute', 'fog', 'storm', 'alarm'].filter(
      s => !used.includes(s) && !(s === 'alarm' && !cars.some(c => c.hasAlarm && !c.alarmUsed && !c.dead))
    );
    return pick(early.length ? early : ['pack', 'brute']);
  } // the first nights are never the same two: something that teaches, drawn at random
  if (w === 4) return 'horde';
  const deck = Object.keys(SIG).filter(
    s =>
      !(J && s === 'horde' && (w < 6 || bossNight(w + 1) || HORDE_J[w - 1] || HORDE_J[w + 1])) && // later on the road a horde can come on any night, not only where the story puts one
      !used.slice(-3).includes(s) &&
      !(s === 'alarm' && !cars.some(c => c.hasAlarm && !c.alarmUsed && !c.dead)) &&
      !(J && s === 'siege' && w === HILL_J) && // (the hill's night is its graves': ways-up.js)
      !(s === 'siege' && ((used.includes('siege') && used.lastIndexOf('siege') > used.length - 5) || !siegeHouse()))
  );
  return pick(deck.length ? deck : J ? ['storm'] : ['horde', 'storm']);
}
// what comes with the second night's small horde: drawn, so no two runs open the same (a storm, a dog pack, a brute in
// the thick of it, or nothing but the horde)
export const smallTwist = () => pick(['storm', 'pack', 'brute', 'none']);
export function nightSetup() {
  GS.RUN.askDue = false;
  GS.obj = null;
  GS.ev = null;
  GS.nightHit = false;
  GS.nf = null; // (the night's facts: actors/bonds.js)
  GS.vigil = null;
  GS.nightDone = false;
  const boss = bossNight(GS.wave),
    last = lastNight(GS.wave);
  if (last) GS.ev = 'blood';
  else if (boss) GS.ev = Math.random() < 0.5 ? 'storm' : null;
  const sig = GS.RUN.nextSig && GS.RUN.nextSig.w === GS.wave ? GS.RUN.nextSig.s : planSig(GS.wave);
  GS.RUN.sig = sig;
  GS.RUN.nextSig = null;
  if (sig) GS.RUN.sigUsed = (GS.RUN.sigUsed || []).concat(sig);
  if (!boss && !last && sig && SIG_EV[sig]) GS.ev = sig;
  else if (!boss && !last && !sig && GS.wave >= 4 && Math.random() < 0.32)
    GS.ev = pick(['blood', 'fog', 'storm', 'blackout']);
  if (GS.RUN.district === 'cemetery' && !GS.ev && !sig && Math.random() < 0.25) GS.ev = 'fog';
  if (GS.ev && GS.ev === GS.RUN.lastEv && !last && !sig) GS.ev = null;
  GS.RUN.lastEv = GS.ev; // never the same weather two nights running
  GS.RUN.wet = GS.ev === 'storm' ? 1 : (GS.RUN.wet || 0) * 0.5; // after a storm the puddles linger a night or two
  if (GS.ev === 'blood') {
    const extra = Math.round(GS.queue.length * 0.35);
    for (let i = 0; i < extra; i++) GS.queue.push(pick(['skitter', 'skitter', 'hound', 'mini']));
  }
  if (sig === 'horde') {
    GS.queue = GS.RUN.hm ? [] : GS.queue.filter((_, i) => i % 10 < (smallHorde(GS.wave) ? 5 : 3));
    planHorde();
    if (smallHorde(GS.wave)) {
      const tw = smallTwist();
      if (tw === 'storm') {
        GS.ev = GS.RUN.lastEv = 'storm';
        GS.RUN.wet = 1;
      } else if (tw !== 'none') GS.queue.splice(GS.queue.length >> 1, 0, tw === 'pack' ? 'hound' : 'beetle');
    }
    if (GS.RUN.hm && GS.wave === 1) {
      const kit = { mine: 3, drum: 2, noise: 1, rig: 1 };
      giveTraps(kit);
      GS.later.push({ t: 3, fn: () => trapKitStreak(kit) });
    }
  } // tonight is the horde's: a thin trickle of the usual dead, then the mass
  if (boss && GS.RUN.journey && BOSS_HORDE_J[GS.wave] && !GS.horde) {
    planHorde();
    GS.horde.n = Math.round(GS.horde.n * BOSS_HORDE_J[GS.wave]);
    GS.horde.startT = 34;
  } // the boss brings its own: a smaller horde rises half a minute into the night
  if (sig === 'siege' && !planSiege()) GS.RUN.sig = null; // no house fit to hold after all: an ordinary night
  for (const g of [sig])
    if (g === 'pack' || g === 'brute') {
      const t = g === 'pack' ? 'hound' : 'beetle',
        n = 2 + Math.floor(GS.wave / 4), // a hound entry is a pack of three
        at = Math.round(GS.queue.length * (g === sig ? 0.3 : 0.15));
      GS.queue.splice(at, 0, ...Array(n).fill(t));
    } // the pack runs together; the brutes come in a knot (the way you came can bring one of its own, earlier)
  const J = GS.RUN.job;
  GS.RUN.job = null;
  GS.RUN.jobPend = false;
  GS.RUN.low = false; // tonight's work is the job you took at dawn; most nights have none
  if (J && !boss && !last && J.t !== 'fuel') {
    // (a run saved on the dawn of the cut fuel job: that night simply has none)
    if (J.t === 'low') {
      GS.RUN.low = true;
      GS.queue = GS.queue.filter((_, i) => i % 5 !== 4);
    } else {
      makeObj(J.t);
      if (GS.obj) {
        GS.obj.rw = J.rw;
        if (GS.obj.s && J.rw && J.rw.nm) {
          GS.obj.s.bud = J.rw;
          const T = TRAITS[J.rw.tr];
          if (T && T.hero) {
            GS.obj.s.look = T.look; // the one you go out for is him, as he'll be at your side
            GS.obj.s.tint = null;
          }
        }
      }
    }
  }
}
function makeObj(type) {
  if (FAVOURS.includes(type)) {
    makeObj({ hale: 'rescue', relay: 'gen' }[type]);
    GS.obj.job = type;
    GS.obj.fav = true;
    GS.obj.title = JOBS[type].name;
    return;
  }
  if (type === 'gen') {
    const [x, y] = parkSpot('gen') || guardSpot('gen') || oxySpot('gen') || freeSpot(170, 320);
    GS.obj = { type, x, y, hp: 500 + GS.wave * 70, max: 500 + GS.wave * 70 };
  } else if (type === 'rescue') {
    const [x, y] = parkSpot('rescue') || oxySpot('rescue') || freeSpot(550, 900);
    GS.obj = { type, s: makeSurvivor(x, y), state: 'wait' };
  }
}
export const objKey = () => GS.obj.job || GS.obj.type,
  objName = () => GS.obj.title || OBJ_NAME[GS.obj.type];
// ---- Channel 9 jobs: on a few dawns (never before a boss) the convoy offers work for the coming night. Take one for its pay, or lie low.
// Two kinds, each a different way to fight the night: hold one spot, or go out for someone and bring them back. The
// convoy's own two (Hale, the relay) aren't offered: they're the story, and the radio just gives you them
const JOB_RW = { crate: 'Supply drop', scrap: '+50 scrap', reroll: '+2 rerolls' };
const JOBS = {
  gen: {
    name: 'Defend the generator',
    desc: 'Stay near it all night and keep the dead off it. If it breaks, the street lamps go out.',
    risk: 'Stay in one place',
  },
  rescue: {
    name: 'Rescue the survivor',
    desc: 'Go to them, then keep them alive till dawn.',
    risk: 'Bring them with you',
  },
  hale: {
    name: 'Bring in Dr. Hale',
    desc: 'The convoy doctor is alone near you. Go to her and keep her alive till dawn.',
    risk: 'Bring her with you',
  },
  relay: {
    name: 'Defend the radio generator',
    desc: 'The radio runs on one generator. Keep the dead off it, or the pilot cannot find you.',
    risk: 'Stay in one place',
  },
  low: { name: 'Stay hidden', desc: 'No job tonight. 20% fewer zombies come.', risk: 'Easier night' },
};
export const FAVOURS = ['hale', 'relay']; // the convoy's own asks: a rescue and a hold, with its story
export const jobNight = w =>
  !GS.RUN.hm &&
  !GS.RUN.practice &&
  !GS.RUN.tut &&
  !bossNight(w) &&
  !lastNight(w) &&
  (GS.RUN.endless ? w % 5 === 2 : (GS.RUN.jobN || []).includes(w));
function jobPay(t, rw) {
  return (t === 'low' ? '' : `+${t === 'gen' || t === 'relay' ? 25 : 30} scrap, ammo · `) + jobPay0(t, rw);
}
function jobPay0(t, rw) {
  if (FAVOURS.includes(t))
    return t === 'hale'
      ? !teamFull()
        ? 'She joins as your medic'
        : 'Your team is full, so she goes with the convoy · +15 max health'
      : JOB_RW[rw];
  if (t === 'rescue')
    return !teamFull()
      ? `${rw ? rw.nm + ', ' + TRAITS[rw.tr].name.toLowerCase() + ',' : 'They'} joins your team · +15 max health`.replace(
          'They joins',
          'They join'
        )
      : 'Your team is full, so they go to the convoy · +15 max health, +15 scrap';
  if (t === 'low') return 'Full heal at dawn · +1 reroll';
  return JOB_RW[rw];
}
export const teamFull = () => GS.buddies.length >= 3;
export function openJobs() {
  if (!GS.RUN.jobPend) return;
  if (GS.state !== 'play') {
    if (GS.state === 'levelup' || GS.state === 'pause') GS.later.push({ t: 0.4, fn: openJobs });
    return;
  }
  const fi0 = GS.RUN.endless ? -1 : (GS.RUN.jobN || []).indexOf(GS.wave + 1);
  {
    const ft = FAVOURS[fi0];
    if (ft) {
      const rw = ft === 'hale' ? { nm: 'Dr. Hale', tr: 'medic' } : pick(['crate', 'scrap', 'reroll']);
      GS.RUN.job = { t: ft, rw };
      GS.RUN.jobPend = false;
      GS.RUN.lastJob = ft;
      radio(RADIO.favour[ft](), null, 2, { keep: true }); // (about tonight: still said if you start it straight away)
      showStreak(JOBS[ft].name, jobPay(ft, rw), true);
      return;
    } // the convoy's own ask: no menu, it's what tonight is (and what it pays, said once)
  }
  // (a full team has no room for one more: no rescue then, till you lose someone)
  const pool = teamFull() ? ['gen'] : ['gen', 'rescue'],
    rws = ['crate', 'scrap', 'reroll'];
  for (let i = rws.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [rws[i], rws[j]] = [rws[j], rws[i]];
  }
  const mk = (t, rw) => ({
    id: 'job_' + t,
    job: t,
    rw,
    cat: t === 'low' ? 'No job' : FAVOURS.includes(t) ? `${GS.RUN.voice || 'Reyes'} asks` : 'Job',
    risk: JOBS[t].risk,
    name: JOBS[t].name,
    desc: JOBS[t].desc,
    pay: jobPay(t, rw),
    max: 1,
    apply() {
      GS.RUN.job = { t, rw };
      GS.RUN.jobPend = false;
      if (t !== 'low') GS.RUN.lastJob = t;
      radio(t === 'low' ? RADIO.jobLow : RADIO.jobOk);
    },
  });
  GS.picks = [];
  while (GS.picks.length < 2 && pool.length) {
    const t = pool.splice((Math.random() * pool.length) | 0, 1)[0];
    GS.picks.push(mk(t, t === 'rescue' ? rollBud(GS.wave + 1) : rws.pop()));
  }
  GS.picks.push(mk('low', null));
  GS.pickSource = 'job';
  renderPicks();
  $('rerollBtn').hidden = true;
  updateHint();
  $('luEye').textContent = `Channel 9 · night ${GS.wave + 1}`;
  $('luTitle').textContent = 'Pick a job for tonight';
  hideCallouts();
  GS.state = 'levelup';
  levelUpOpened();
  $('levelup').hidden = false;
  radioKey();
  GS.luOpenT = performance.now() + 650;
  $('levelup').classList.add('arming');
  setTimeout(() => $('levelup').classList.remove('arming'), 650);
}
