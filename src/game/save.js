/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The run is saved at every dawn, so a closed tab, a crash or a graphics reset costs a night at most, never the
// run. Continue on the menu picks it up at that dawn: your character, guns, ammo, gear, kits, level, people and the
// nights ahead as they were. The streets are laid out fresh. Eaten, the save stays: Retry on the end screen picks the
// run up at the dawn before the night you lost. A run quit, or the evac made, takes its save with it; a new run
// replaces it; boss practice and training are never saved.
import { GS } from '../core/gs.js';
import { store } from '../core/settings.js';
import { LV, S, equip } from './state.js';
import { EVOS, UP } from './upgrades.js';
import { TRAITS, makeSurvivor, budSetup, spotNear } from '../actors/backups.js';
import { PEOPLE8, personOf } from '../actors/people.js';
import { TAU, rand } from '../core/util.js';

const KEY = 'rr_run',
  V = 1;
export function saveRun() {
  if (!GS.RUN || GS.RUN.practice || GS.RUN.tut || !GS.P || GS.state === 'over' || GS.state === 'won') return;
  const d = runData();
  try {
    store.set(KEY, JSON.stringify(d));
  } catch (e) {}
}
// the run as the save holds it: also what goes on the truck to the next place (see journey.js)
export function runData() {
  const P = GS.P,
    RUN = {
      ...GS.RUN,
      sg: null,
      job: GS.RUN.job && GS.RUN.job.fam ? GS.RUN.job : null,
      jobPend: false,
      askDue: false, // (a question pending is asked again on Continue, not left blocking Enter: resumeDawn)
      askNow: null,
      chase: null, // (the ride's own: a run comes back at a dawn, never on the road: chase.js)
      tut: null,
      lvHold: 0,
      metrics: { ...GS.RUN.metrics },
    }; // lvHold is a time on this session's clock
  const d = {
    v: V,
    at: Date.now(),
    RUN,
    S,
    LV,
    P: {
      hp: P.hp,
      owned: P.owned.filter(g => g !== P.temp), // a dropped drum gun is the night's, not yours to keep (boons.js)
      mag: P.mag,
      ammo: P.ammo,
      gun: P.gun === P.temp ? P.lastGun : P.gun,
      lastGun: P.lastGun,
    },
    wave: GS.wave,
    level: GS.level,
    xp: GS.xp,
    xpNeed: GS.xpNeed,
    score: GS.score,
    kills: GS.kills,
    rerolls: GS.rerolls,
    held: GS.heldPicks ? GS.heldPicks.map(u => u.id) : null, // level-up cards put off with Later come back as they were
    runSeeds: GS.runSeeds,
    bud: GS.buddies.map(b => ({
      nm: b.nm,
      tr: b.tr,
      look: b.look,
      tint: b.tint,
      hp: b.hp,
      max: b.max,
      vo: b.vo,
      dk: b.dk,
      owe: b.owe,
      wound: b.wound,
    })),
  };
  return d;
}
export function savedRun() {
  try {
    const d = JSON.parse(store.get(KEY) || 'null');
    return d && d.v === V && d.RUN && d.P && d.wave > 0 && !(d.RUN.endless && !d.RUN.hm) ? d : null; // a run that went on past the last night (Endless nights, since removed) can't be continued
  } catch (e) {
    return null;
  }
}
export function clearSave() {
  if (GS.RUN && GS.RUN.practice) return; // a practice fight never touches the real run's save
  try {
    localStorage.removeItem(KEY);
  } catch (e) {}
}
// after newRun() has set up a fresh run with the saved character and district: put the saved run back into it
export function restoreRun(d) {
  Object.assign(S, d.S);
  for (const k of Object.keys(LV)) delete LV[k];
  Object.assign(LV, d.LV);
  const P = GS.P;
  P.owned = d.P.owned.slice();
  P.mag = { ...d.P.mag };
  P.ammo = { ...d.P.ammo };
  P.hp = Math.min(S.maxHp, d.P.hp);
  equip(P.owned.includes(d.P.gun) ? d.P.gun : 'pistol', true);
  P.lastGun = d.P.lastGun;
  GS.wave = d.wave;
  GS.level = d.level;
  GS.xp = d.xp;
  GS.xpNeed = d.xpNeed;
  GS.score = d.score;
  GS.kills = d.kills;
  GS.rerolls = d.rerolls;
  GS.heldPicks = d.held
    ? d.held.map(id => UP.find(u => u.id === id) || EVOS.find(u => u.id === id)).filter(Boolean)
    : null;
  GS.runSeeds = d.runSeeds;
  for (const s of d.bud || []) {
    const b = Object.assign(makeSurvivor(...spotNear(P)), {
      a: rand(0, TAU),
      cd: 0,
      aim: 0,
      look: s.look,
      tint: s.tint,
    });
    // (a run saved before there were eight of them: someone of the same job, by one of their names)
    const nm =
      TRAITS[s.tr]?.hero || personOf(s)
        ? s.nm
        : Object.keys(PEOPLE8).find(n => PEOPLE8[n].tr === s.tr && !(d.RUN.lost || []).includes(n)) || s.nm;
    budSetup(b, { nm, tr: s.tr });
    b.max = Math.max(b.max, s.max || 0);
    b.hp = Math.min(b.max, s.hp > 0 ? s.hp : b.max * 0.5); // one carried aboard down comes round on the road, not fresh
    if (typeof s.vo === 'string' && !personOf(b)) b.vo = s.vo; // the same voice they had
    b.wound = !!s.wound; // hurt in the cab on the way (cab.js)
    b.owe = !!s.owe; // you got them up once, and they haven't forgotten (backups.js payBack)
    if (s.dk > 1) b.dk = s.dk; // the marksman's own rifle, if they went back for it (threads.js)
    GS.buddies.push(b);
  }
}
