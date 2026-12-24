/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { chaseOn } from './chase.js';
import { GS } from '../core/gs.js';
import { sfx } from '../audio/sfx.js';
import { LV, S, addAmmo } from './state.js';
import { UP, renderMods } from './upgrades.js';
import { dropStreak, showStreak } from '../ui/callouts.js';
import { dropCrate } from './combat.js';
import { bump } from './challenges.js';
import { objKey, objName } from './objectives.js';
import { RADIO, radio } from '../audio/radio.js';
import { siegeText } from './siege.js';
import { rideKills } from './evac-ride.js';
import { TRAITS, getUp, rollBud } from '../actors/backups.js';
export const OBJ_TIP = {
  hale: 'Go to Dr. Hale, then keep her alive till dawn. She joins your team as a medic',
  relay: 'Stay near the generator till dawn and kill what comes for it',
  gen: 'Stay near it till dawn and kill what comes for it. If it breaks, the street lamps go out',
  siege: 'Keep the dead out of the house till dawn. Stand still by broken boards to fix them',
  rescue: 'Go to them, then keep them alive till dawn. They join your team',
};
export const OBJ_NAME = {
  gen: 'Defend the generator',
  rescue: 'Rescue the survivor',
  siege: 'Hold the house',
};
export function objText() {
  if (chaseOn()) {
    const T = GS.truck,
      k = Math.round((100 * Math.max(0, T.hp)) / (T.max || 1));
    if (GS.RUN.chase.done) return GS.P.ride ? `Truck ${k}% · on to the bridge` : 'Get back in the truck'; // (it's dead)
    return T.stall ? 'The truck has stopped · kill Roadkill' : `Truck ${k}% · keep Roadkill away from it`;
  } // (the run for the bridge: chase.js)
  if (GS.evac && GS.evac.leave) return '';
  if (GS.evac && GS.evac.ride)
    return `Shoot from the helicopter · ${rideKills(GS.evac)} kills${GS.evac.ride.saved + GS.evac.ride.lost ? ` · ${GS.evac.ride.saved} people saved` : ''}`;
  if (GS.evac) {
    if (GS.evac.t < GS.evac.land)
      return `The helicopter lands in ${Math.ceil(GS.evac.land - GS.evac.t)} s · keep the ring clear`;
    const crew = GS.RUN.aboard.length + GS.buddies.length,
      dn = GS.buddies.find(b => b.down > 0),
      ab = crew
        ? ` · ${GS.RUN.aboard.length} of ${crew} of your people are in` + (dn ? ` · ${dn.nm || 'one'} is down` : '')
        : '';
    return (
      (GS.evac.waiting
        ? `Waiting for ${GS.evac.waiting}`
        : GS.evac.hold > 0
          ? `Getting in · ${Math.max(0, 2.5 - GS.evac.hold).toFixed(1)} s`
          : 'Get in the helicopter') + ab
    );
  }
  if (!GS.obj) return GS.RUN.low && GS.nightLive && !GS.nightDone ? 'Staying hidden · fewer zombies tonight' : '';
  const pre = ''; // the weather has its own tag beside the night number now
  if (GS.obj.done) return pre + (GS.obj.failed ? 'Job failed' : 'Job done');
  if (GS.obj.type === 'siege') return siegeText(GS.obj);
  if (GS.obj.type === 'gen')
    return pre + `${GS.obj.title || 'Defend the generator'} · ${Math.ceil((GS.obj.hp / GS.obj.max) * 100)}%`;
  const dawnIn = GS.obj.hold && GS.obj.grace > 0 ? ` · ${Math.ceil(GS.obj.grace)} s left` : '';
  if (GS.obj.type === 'rescue')
    return (
      pre +
      (GS.obj.state === 'wait'
        ? `Rescue ${GS.obj.s.bud ? GS.obj.s.bud.nm : 'the survivor'} · ${Math.round(Math.hypot(GS.obj.s.x - GS.P.x, GS.obj.s.y - GS.P.y) / 10)} m`
        : `Keep ${GS.obj.s.bud ? GS.obj.s.bud.nm : 'the survivor'} alive · ${Math.ceil((GS.obj.s.hp / GS.obj.s.max) * 100)}%`) +
      dawnIn
    );
  return pre + `${GS.obj.name || 'Fuel cans'} · ${GS.obj.got} / ${GS.obj.need}` + dawnIn;
}
export function finishObjective(ok, why) {
  if (!GS.obj || GS.obj.done) return;
  GS.obj.done = true;
  GS.obj.failed = !ok;
  if (GS.obj.job === 'relay') GS.RUN.relayOk = ok; // the pilot's way in depends on it
  if (GS.RUN && GS.RUN.metrics) {
    if (ok) GS.RUN.metrics.objectives++;
    else GS.RUN.metrics.objectivesFailed++;
  }
  if (ok) {
    let sc = GS.obj.type === 'gen' ? 25 : 30,
      extra = '';
    bump('objs');
    addAmmo(1.5);
    if (GS.obj.rw === 'scrap') sc += 50;
    else if (GS.obj.rw === 'reroll') {
      GS.rerolls += 2;
      extra += ' · +2 rerolls';
    } else if (GS.obj.rw === 'crate') {
      extra += ' · a supply drop is coming';
      GS.later.push({
        t: 2.2,
        fn: () => {
          if (GS.state === 'play') {
            const c = dropCrate();
            if (c && GS.nightDone) c.dawn = true;
          }
        },
      });
    } // the job's pay on top
    if (GS.obj.fav) {
      GS.RUN.favours = (GS.RUN.favours || 0) + 1;
      // (nothing to say on screen: the convoy comes through better at the end for it, radio.js storyEnd)
      if (GS.obj.job === 'hale') GS.RUN.haleOk = true;
    }
    GS.runSeeds += sc;
    if (GS.obj.type === 'rescue') {
      bump('rescues');
      S.maxHp += 15;
      GS.P.hp = Math.min(S.maxHp, GS.P.hp + 40);
      extra += ' · +15 max health';
      // the survivor you kept alive joins your backup (3 at most); a downed one is patched up by the newcomer
      for (const b of GS.buddies)
        if (b.down > 0) {
          getUp(b);
          b.hp = b.max * 0.5;
          b.inv = 1.2;
        } // the survivor helps your downed people up first
      if (GS.buddies.length < 3 && GS.obj.s.hp > 0) {
        if ((LV.buddy || 0) < 3) LV.buddy = (LV.buddy || 0) + 1;
        GS.RUN.nextBud = GS.obj.s.bud || null;
        UP.find(u => u.id === 'buddy').apply();
        const b = GS.buddies[GS.buddies.length - 1];
        b.x = GS.obj.s.x;
        b.y = GS.obj.s.y;
        if (!b.hv) {
          b.look = GS.obj.s.look;
          b.tint = GS.obj.s.tint;
        }
        b.bodyA = GS.obj.s.bodyA;
        GS.obj.joined = true;
        renderMods();
        dropStreak(/joins you$/); // the job's own line says it, with the name
        extra += ` · ${b.nm}, ${TRAITS[b.tr].name.toLowerCase()}, joins your team`;
      } else {
        GS.runSeeds += 15;
        sc += 15;
        extra +=
          GS.obj.job === 'hale'
            ? ' · your team is full, so she goes with the convoy'
            : ' · your team is full, so they go to the convoy';
        for (const b of GS.buddies) b.hp = b.max;
      } // and patch up your people on the way
    }
    if (GS.obj.type === 'siege') {
      const n = GS.obj.inside;
      bump('sieges');
      if (n >= GS.obj.n0) bump('siegeAll'); // not one of them lost
      sc += 8 * n;
      GS.runSeeds += 8 * n;
      GS.xp += 10 * n;
      extra = ` · ${n} of ${GS.obj.n0} made it${extra}`;
      if (GS.buddies.length < 3) {
        const s = GS.obj.civ.shift(); // the one who stays to fight leaves the group
        if ((LV.buddy || 0) < 3) LV.buddy = (LV.buddy || 0) + 1;
        GS.RUN.nextBud = rollBud();
        UP.find(u => u.id === 'buddy').apply();
        const b = GS.buddies[GS.buddies.length - 1];
        if (s) {
          b.x = s.x;
          b.y = s.y;
          if (!b.hv) {
            b.look = s.look;
            b.tint = s.tint;
          }
        }
        renderMods();
        dropStreak(/joins you$/);
        extra += ` · ${b.nm}, ${TRAITS[b.tr].name.toLowerCase()}, stays to fight`;
      } else extra += ' · they go to the convoy';
      GS.obj.civ = []; // the rest go off to the convoy
    } // the ones you kept alive: scrap and thanks, and one who stays to fight
    radio(
      (!GS.obj.joined && RADIO.okFull[objKey()]) ||
        (GS.RUN.voice === 'Hawk' && RADIO.okHawk[objKey()]) ||
        RADIO.ok[objKey()],
      null,
      2
    );
    showStreak('Job done', `${objName()} · +${sc} scrap${extra}`);
    sfx.elite();
  } else {
    GS.RUN.noCrate = true;
    showStreak('Job failed', (why || objName()) + ' · no supply drop at dawn');
    sfx.hurt();
    radio((GS.RUN.voice === 'Hawk' && RADIO.failHawk[objKey()]) || RADIO.fail[objKey()], null, 2);
  }
}
