/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { restoreRun, runData, saveRun } from './save.js';
import { kitOffer } from './kits.js';
import { MUS } from '../audio/audio.js';
import { GS } from '../core/gs.js';
import { pick } from '../core/util.js';
import { saveMeta } from '../core/settings.js';
import { WEAPON_NIGHTS, gunOpen, nextGuns } from './arsenal.js';
import { HELIPAD, lamps } from '../world/map.js';
import { sfx } from '../audio/sfx.js';
import { S } from './state.js';
import { showStreak } from '../ui/callouts.js';
import { banner, bossNight } from './waves.js';
import { floatText } from '../render/effects.js';
import { chaseStop } from './chase.js';
import { dropCrate } from './combat.js';
import { DISTRICTS, FINAL_NIGHT } from './districts.js';
import { bump, checkChal, statMax } from './challenges.js';
import { budMax, getUp } from '../actors/backups.js';
import { SIG, jobNight, openJobs, planSig } from './objectives.js';
import { RADIO, STORY, radio, radioPhase, storyArrive, storyDawn, tip } from '../audio/radio.js';
import { finishObjective } from './objective-flow.js';
import { practiceReport } from './practice.js';
import { endHorde, smallHorde } from './horde.js';
import { anyTraps, giveTraps, trapKitShow } from './traps.js';
import { freeSpot } from '../actors/backups.js';
import { bark, heroSay } from '../audio/barks.js';
import {
  callTruck,
  truckPlan,
  clearJourney,
  fade,
  leaveAfter,
  markRoadOut,
  nextName,
  placeArrival,
  roadOutLive,
  stopNow,
  truckLive,
} from './journey.js';
import { dawnTalk, mournDawn } from './threads.js';
import { beginVigil } from '../actors/habits.js';
import { anyLying } from '../actors/turned.js';
import { BOSS_HORDE_J, STOPS } from './route.js';
import { newRun } from './run.js';
import { $ } from '../core/errors.js';
function dawnDrops() {
  // dawn has a job now: the convoy drops what the next night needs while it is quiet, and the night waits a little while it sits unopened
  const nx = GS.wave + 1;
  const wcase = GS.RUN.hm ? nx % 2 === 0 : WEAPON_NIGHTS[nx]; // Horde Mode: a case every other wave
  if (wcase && GS.RUN.lgun && gunOpen(GS.RUN.lgun, nx)) {
    const g = GS.RUN.lgun;
    GS.later.push({
      t: 1.6,
      fn: () => {
        if (GS.state !== 'play') return;
        const c = dropCrate(g, null, null, 'Your loadout gun, off the convoy');
        if (c) {
          c.dawn = true;
          c.lgun = true;
        }
      },
    });
    return;
  } // the loadout's heavy gun: its night has come, and it takes this dawn's weapon case
  const again = wcase && GS.RUN.lcaseW === nx, // this dawn was already the loadout's: a Continue mid-dawn drops the same
    owed = again || (wcase && GS.RUN.lcase && nextGuns().length);
  if (owed) {
    // a gun loadout took the place of the first weapon case. That case would have left one gun on the truck, so
    // this one does too (the second of the pair: your character's own gun stays in the pool). You end the run with as
    // many guns as anyone else, and the dawn still drops something: a supply crate with a little scrap on top
    if (!again) {
      GS.RUN.lcase = false;
      GS.RUN.lcaseW = nx;
      const gs = nextGuns();
      if (gs.length > 1) GS.RUN.declined = (GS.RUN.declined || []).concat(gs[1]);
    }
    GS.later.push({
      t: 1.6,
      fn: () => {
        if (GS.state !== 'play') return;
        const c = dropCrate(
          null,
          null,
          null,
          'In place of the weapon case your loadout gun took · ammo, gear and scrap'
        );
        if (c) {
          c.dawn = true;
          c.spare = true;
        }
      },
    });
  }
  if (wcase && !owed && nextGuns().length && !(nx === 2 && GS.RUN.tutCase))
    GS.later.push({
      t: 1.6,
      fn: () => {
        const gs = nextGuns(1);
        if (GS.state === 'play' && gs.length) {
          const c = dropCrate(gs[0], gs[1], null, undefined);
          if (c) {
            c.dawn = true;
            c.both = gs.length > 1; // (both yours: no choosing)
          }
        }
      },
    });
  if (wcase && !owed && !nextGuns().length && !bossNight(nx))
    GS.later.push({
      t: 1.6,
      fn: () => {
        if (GS.state !== 'play') return;
        const ks = kitOffer();
        if (ks.length) {
          const c = dropCrate(null, null, ks);
          if (c) c.dawn = true;
        } else if (!GS.crates.some(c => !c.gun && !c.spare && !c.open)) {
          const c = dropCrate();
          if (c) {
            c.dawn = true;
            showStreak('Supply drop', 'You have every weapon part · ammo and gear instead');
          }
        }
      },
    }); // the guns have run out: the case brings kits for the ones you carry
  const skip = GS.RUN.noCrate && !bossNight(nx);
  GS.RUN.noCrate = false; // a failed job: the convoy keeps tonight's crate
  if ((nx % 2 === 0 || bossNight(nx)) && !skip)
    GS.later.push({
      t: WEAPON_NIGHTS[nx] ? 4.2 : 3.2,
      fn: () => {
        if (GS.state === 'play' && !GS.crates.some(c => !c.gun && !c.spare && !c.open)) {
          // a boss's own reward crate counts as tonight's supply
          const c = dropCrate();
          if (c) {
            c.dawn = true;
            if (bossNight(nx)) showStreak('Supply drop', 'Ammo and free gear · something big comes tonight');
          }
        }
      },
    });
}
// a dawn with something in it: a supply drop not yet opened, something one of the dead dropped, a trap kit to lay
// before a horde or the last night, the first look round a new place. Otherwise there's nothing to wait for, and the
// countdown comes down to a few seconds (update.js)
export const DAWN_IDLE = 6;
export const dawnBusy = () =>
  GS.crates.some(c => !c.open) ||
  (GS.boonDrops || []).length > 0 ||
  !!GS.vigil ||
  (anyLying() && GS.interT > 1) || // one of yours to put down, or leave
  (!!GS.RUN.trapDawn && GS.RUN.trapDawn === GS.wave && anyTraps()) ||
  (GS.RUN.arrW === GS.wave && GS.time - (GS.RUN.arrT ?? -99) < 15);
export function nightCleared() {
  if (!GS.nightDone) MUS.clear = true; // the soundtrack marks it, once: not again for every straggler shot at dawn
  if (GS.RUN.practice) {
    if (!GS.nightDone) {
      GS.nightDone = true;
      practiceReport(true);
    }
    return;
  }
  if (GS.nightDone) return;
  GS.nightDone = true;
  radioPhase('dawn');
  GS.RUN.lvHold = Math.max(GS.RUN.lvHold || 0, GS.time + 2); // the night's cards (held through the fight) come up a beat after it's cleared
  {
    const up = GS.buddies.filter(b => !(b.down > 0));
    const lost = GS.RUN.lostW === GS.wave; // (one of you died tonight: nobody has a quip about it)
    if (!lost && (!up.length || Math.random() < 0.4)) GS.later.push({ t: 1.2, fn: () => heroSay('clear') }); // alone, or first to say it
    if (up.length) {
      const a = pick(up),
        b = pick(up);
      if (!lost) GS.later.push({ t: 1.4, fn: () => bark(a, 'clear') });
      dawnTalk(b); // and after it, something about the night it was
    }
  } // your people say it first, and then someone has something to say about it
  GS.later.push({ t: 1.6, fn: beginVigil }); // (one of you lost: the others go to them)
  endHorde();
  if (GS.wave > 0 && !bossNight(GS.wave)) sfx.clear();
  if (GS.P && GS.P.stains)
    for (const st of GS.P.stains) {
      st.c = 0.24;
      st.a = 0.8;
    } // by dawn the night's blood has dried dark
  if (GS.obj && !GS.obj.done) {
    if (GS.obj.type === 'rescue')
      finishObjective(GS.obj.state === 'follow' && GS.obj.s.hp > 0, 'You did not get to them in time');
    else if (GS.obj.type === 'siege') finishObjective(GS.obj.inside > 0, 'The dead got in. Nobody is left');
    else finishObjective(GS.obj.hp > 0);
  }
  if (GS.RUN.low && GS.wave > 0) {
    GS.P.hp = S.maxHp;
    GS.rerolls++;
    GS.later.push({ t: 2.6, fn: () => showStreak('You stayed hidden', 'Full health · +1 reroll') });
  }
  if (!GS.nightHit && GS.wave > 0) {
    bump('flawless');
    showStreak('Perfect night', 'Nothing hit you');
  }
  if (GS.RUN.hm) statMax('hmBest', GS.wave);
  else statMax('maxNight', GS.wave);
  checkChal();
  saveMeta();
  if (GS.RUN.endless || GS.wave < FINAL_NIGHT) {
    GS.interT = 11;
    // (after a boss: where there's a story to tell, that alone. What the radio had to say about the boss it has just said,
    // as it fell; said again at dawn, with the story and where to go next after it, it talked for over half a minute)
    const story = STORY[GS.wave] && !GS.RUN.endless;
    if (GS.RUN.bossDawn && !story) radio(GS.RUN.bossDawn);
    if (story) storyDawn(GS.wave);
    else if (!GS.RUN.bossDawn) radio(pick(RADIO.dawn), null, 0);
    GS.RUN.bossDawn = null;
    for (const b of GS.buddies) {
      if (b.down > 0) {
        getUp(b);
        b.hp = b.max * 0.5;
        floatText(b.x, b.y - 40, 'Back on their feet', '#8ef0b8', 14);
      }
      b.wound = false; // (hurt on the last ride: over it)
      b.max = Math.max(b.max, budMax(b));
    } // at dawn the downed are patched up, and your people toughen with every night
    mournDawn(); // and one of yours lost in the night: someone says so
    GS.FOGBT = 0;
    for (const L of lamps) {
      if (L.bflick) L.broken = L.bflick = false;
      if (L.off) {
        L.off = 0;
        L.on = GS.time;
      }
    }
    if (!leaveAfter(GS.wave)) tip('dawn'); // no 'press Enter' when the only way on is the truck
    banner(
      GS.RUN.hm ? 'Wave cleared' : 'Dawn',
      GS.RUN.hm
        ? `Horde ${GS.wave} is dead · set your traps for the next one`
        : leaveAfter(GS.wave)
          ? chaseStop()
            ? `Night ${GS.wave} survived · get the truck running: tonight you drive to ${nextName()}` // (and the night is the ride: chase.js)
            : `Night ${GS.wave} survived · ${leaveAfter(GS.wave) === 'truck' ? (truckPlan() === 'garage' ? 'a truck in a garage here can take you' : 'a truck is coming to take you') : 'time to move on'} to ${nextName()}`
          : `Night ${GS.wave} survived · ${FINAL_NIGHT - GS.wave} to go`
    );
    GS.RUN.dawnX = GS.RUN.tellT = 0;
    if (leaveAfter(GS.wave)) legDawn(leaveAfter(GS.wave));
    else planDawn();
    saveRun(); // a dawn is a checkpoint: a closed tab costs a night at most
  }
}
// a trap kit comes down on a parachute where you can see it, with a word on the radio: you go and open it, and what
// was in it lands in your belt with the keys on screen (combat.js, the crates). Never just slipped into your pack
export const KIT_LINE = 'Kit coming down by you, nine. Mines, drums, the lot. Get them set before dark.';
function dropKit(kit, t) {
  GS.RUN.kitDue = { w: GS.wave, kit }; // (owed until it's in your belt: a save taken before then drops it again)
  GS.later.push({
    t,
    fn: () => {
      if (!GS.nightDone) return kitIn(kit); // (the night came first: straight into your belt, shown)
      if (GS.state !== 'play') return dropKit(kit, 0.4);
      const c = dropCrate(
        null,
        null,
        null,
        'Mines, gas drums and a noise maker · open the crate, then set them up before dark',
        null,
        'Trap kit'
      );
      if (!c) return kitIn(kit);
      c.trapKit = kit;
      c.dawn = true;
      radio(KIT_LINE, null, 2);
    },
  });
}
function kitIn(kit) {
  GS.RUN.kitDue = null;
  giveTraps(kit);
  trapKitShow(kit);
}
// what the next night holds, known at dawn: its signature, a trap kit before a horde, the landing zone before the
// last night, the convoy's drops and any job on offer
function planDawn() {
  {
    const s = planSig(GS.wave + 1);
    GS.RUN.nextSig = s ? { w: GS.wave + 1, s } : null;
    if (s === 'horde')
      GS.later.push({
        t: 3.2,
        fn: () =>
          GS.nightDone &&
          showStreak(`Night ${GS.wave + 1}`, smallHorde(GS.wave + 1) ? 'A small horde is coming' : SIG[s]),
      }); // the rest of what tomorrow holds is its own surprise
    if (!GS.RUN.hm && GS.wave + 1 === FINAL_NIGHT) {
      GS.RUN.lz = HELIPAD ? HELIPAD.slice() : freeSpot(260, 520);
      const kit = { mine: 3, drum: 3, noise: 1, rig: 2 };
      dropKit(kit, 13);
      GS.RUN.trapDawn = GS.wave; // a long dawn to lay them: it lasts while there are traps to lay
      GS.interT = 30;
      GS.later.push({
        t: 6.5,
        fn: () =>
          GS.nightDone &&
          showStreak(
            'The helicopter comes after this night',
            'All the dead will come too · the landing zone is marked · set your traps around it',
            true
          ),
      });
    } // the last dawn: where the helicopter will land, and everything the convoy can spare to hold it
    if (GS.RUN.journey && BOSS_HORDE_J[GS.wave + 1]) {
      const kit = { mine: 3, drum: 2, noise: 1, rig: 1 };
      dropKit(kit, 6);
      GS.RUN.trapDawn = GS.wave; // a long dawn to lay them: it lasts while there are traps to lay
      GS.interT = 25;
      GS.later.push({
        t: 3.2,
        fn: () =>
          GS.nightDone &&
          showStreak(`Night ${GS.wave + 1}`, 'A boss comes tonight, with a horde · set your traps', true),
      });
    } // a boss and a horde on the same night: the kit, and a long dawn to lay it
    if (s === 'horde') {
      const small = smallHorde(GS.wave + 1),
        kit = small
          ? { mine: 2, drum: 2 }
          : { mine: 3, drum: 2, noise: 1, rig: 1 + (GS.wave >= 8 || GS.RUN.hm ? 1 : 0) };
      dropKit(kit, 5);
      GS.RUN.trapDawn = GS.wave; // a long dawn to lay them: it lasts while there are traps to lay
      GS.interT = GS.RUN.hm ? 15 : small ? 20 : 25; // a long dawn to lay the traps (Enter still starts the night); in Horde Mode every wave is a horde, so a shorter one
    } // a horde tonight: the convoy drops a trap kit, and the day is yours to set them
  } // what tonight holds is known at dawn
  dawnDrops();
  if (jobNight(GS.wave + 1)) {
    GS.RUN.jobPend = true;
    GS.later.push({ t: 2.4, fn: openJobs });
  }
}
// the last dawn at a stop: there is no next night here. The dawn holds while you make your way on: the road out
// gets marked, or a truck comes for you
function legDawn(how) {
  GS.RUN.moveOut = how;
  GS.interT = 0;
  GS.later.push({
    t: 3.5,
    fn: () => {
      if (!GS.nightDone || GS.RUN.moveOut !== how || truckLive() || roadOutLive()) return;
      if (how === 'truck') callTruck();
      else markRoadOut();
    },
  });
}
// on your way: a fade to black while the next place is laid out, and you're there, its name on the screen; where
// the road crosses into new country the way in is taken for you (one of those that belong there, routes.js) and
// the banner says what it gave you. No card, nothing to choose. The whole run is carried over
let travelHow = null;
export function leaveStop(how) {
  GS.state = 'travel';
  if (MUS.level === 'fight') MUS.clear = true; // the ride's fight ends on the band's own ending, not a cut
  $('hud').hidden = true;
  for (const b of GS.buddies) b.say = null;
  if (GS.P) GS.P.say = null;
  travelHow = how;
  fade(true);
  setTimeout(travelStep, 480); // the fade, then the new place behind it
}
export function travelStep() {
  const how = travelHow;
  if (!how) return;
  travelHow = null;
  try {
    moveOn();
  } catch (e) {
    console.warn('The First Dead: moving on failed', e);
    let again = false;
    try {
      again = sessionStorage.getItem('da_moveFail') === '1';
      sessionStorage.setItem('da_moveFail', '1');
    } catch {
      again = true;
    }
    if (!again) {
      location.reload(); // never play on in a half-built place: the dawn save brings you back to where you left
      return;
    } // a second failure in a row: don't loop reloading, play on in the place as it is
  }
  try {
    sessionStorage.removeItem('da_moveFail');
  } catch {
    /* no storage: nothing to clear */
  }
  void how;
  if (GS.P && GS.P.ride === 'truck') {
    GS.P.ride = false;
    GS.P.inv = 1;
    if (GS.truck) GS.truck.gone = true;
  } // (only if moving on failed and you play on where you were: off the truck, mortal again)
  fade(false);
  arrive();
}
function moveOn() {
  const d = runData(),
    stop = stopNow() + 1,
    S = STOPS[stop];
  d.RUN.stop = stop;
  d.RUN.district = S.map;
  d.RUN.layout = S.id;
  d.RUN.moveOut = false;
  GS.RUN = { ...d.RUN, resumed: true };
  clearJourney();
  newRun();
  restoreRun(d);
  placeArrival();
  statMax('reached', DISTRICTS[S.map].camp);
  statMax('reachedStop', stop); // it opens for Horde Mode
  saveMeta();
}
function arrive(note = '') {
  ['pause', 'levelup'].forEach(id => ($(id).hidden = true));
  $('hud').hidden = false;
  GS.state = 'play';
  GS.nightLive = false;
  GS.nightDone = true;
  GS.interT = 15; // time to get the lie of the new place
  GS.RUN.arrT = GS.time;
  GS.RUN.dawnX = GS.RUN.tellT = 0;
  GS.RUN.arrW = GS.wave; // this dawn is an arrival: a Continue from it keeps the long look round
  GS.RUN.lvHold = GS.time + 5; // the place's name and the radio first, then any cards banked on the way
  const S = STOPS[stopNow()];
  banner(
    S.name,
    `${S.area} · night ${GS.wave + 1} tonight${note ? ' · ' + note : ` · ${FINAL_NIGHT - GS.wave} to go`}`,
    false,
    note ? 4.5 : 2.2
  );
  if (GS.RUN.chaseLoot) {
    const L = GS.RUN.chaseLoot;
    GS.RUN.chaseLoot = null;
    GS.later.push({
      t: 3.4,
      fn: () => {
        if (GS.state !== 'play') return;
        if (L.picks) {
          const cr = dropCrate(
            undefined,
            undefined,
            undefined,
            `The boss’s crate · ammo and ${L.picks} free gear ${L.picks > 1 ? 'cards' : 'card'}`
          );
          if (cr) cr.bossPicks = L.picks;
        }
        if (L.rw) GS.later.push({ t: 0.8, fn: () => GS.state === 'play' && dropCrate(L.rw) });
      },
    });
  } // the crate of the thing that chased the truck, and any gun with it: the convoy drops them here
  // the night before was the ride here (chase.js), so its dawn is this one: what the radio has to say about it is said now
  if (STOPS[stopNow() - 1]?.chase) storyDawn(GS.wave);
  storyArrive(stopNow());
  planDawn();
  saveRun(); // the new place is the checkpoint now
}
// Continue: the saved run comes back at the dawn it was saved at, the night's drops and the dawn job on their way again
export function resumeDawn() {
  GS.nightLive = false;
  GS.nightDone = true;
  GS.interT = GS.RUN.journey && GS.RUN.arrW === GS.wave ? 15 : 11;
  GS.RUN.arrT = GS.time;
  GS.RUN.dawnX = GS.RUN.tellT = 0;
  banner(
    GS.RUN.hm ? 'Wave cleared' : 'Dawn',
    GS.RUN.hm
      ? `Horde ${GS.wave} is down · back on the air`
      : GS.RUN.moveOut
        ? `Night ${GS.wave} survived · on to ${nextName()}`
        : `Night ${GS.wave} survived · ${FINAL_NIGHT - GS.wave} to go`
  );
  if (GS.RUN.moveOut) {
    if (GS.RUN.moveOut === true) GS.RUN.moveOut = 'truck'; // a save from before there were two ways on
    legDawn(GS.RUN.moveOut);
    return;
  } // saved while you were on your way: the truck comes again, or the road out is marked again
  if (GS.RUN.kitDue && GS.RUN.kitDue.w === GS.wave) dropKit(GS.RUN.kitDue.kit, 3); // saved before the kit was opened
  const kept = GS.RUN.nextSig && GS.RUN.nextSig.w === GS.wave + 1 ? GS.RUN.nextSig.s : null,
    s = kept || planSig(GS.wave + 1); // tomorrow was already announced: it stays what it was
  GS.RUN.nextSig = s ? { w: GS.wave + 1, s } : null;
  if (s === 'horde') {
    GS.interT = GS.RUN.hm ? 15 : 25; // the kit came with the save
    GS.RUN.trapDawn = GS.wave;
  }
  if (GS.RUN.journey && BOSS_HORDE_J[GS.wave + 1]) {
    GS.interT = 25;
    GS.RUN.trapDawn = GS.wave;
    GS.later.push({
      t: 3.2,
      fn: () =>
        GS.nightDone && showStreak(`Night ${GS.wave + 1}`, 'A boss comes tonight, with a horde · set your traps', true),
    });
  } // the long dawn before the boss and its horde (the kit came with the save)
  if (!GS.RUN.hm && GS.wave + 1 === FINAL_NIGHT) {
    GS.RUN.lz = HELIPAD ? HELIPAD.slice() : freeSpot(260, 520); // the map is laid out afresh on a resume: a new landing zone on it
    GS.interT = 30;
    GS.RUN.trapDawn = GS.wave;
    GS.later.push({
      t: 4,
      fn: () =>
        GS.nightDone &&
        showStreak(
          'The helicopter comes after this night',
          'All the dead will come too · the landing zone is marked · set your traps around it',
          true
        ),
    });
  } // the last dawn, resumed: the time to lay the kit, and where to lay it
  dawnDrops();
  if (jobNight(GS.wave + 1)) {
    GS.RUN.jobPend = true;
    GS.later.push({ t: 2.4, fn: openJobs });
  }
}
// ---- boss encounters: the arrival, the radio story, the arena turning with each phase, and the kill as a checkpoint
