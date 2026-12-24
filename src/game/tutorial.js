/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { rand } from '../core/util.js';
import { saveMeta } from '../core/settings.js';
import { nextGuns } from './arsenal.js';
import { sfx } from '../audio/sfx.js';
import { magSize } from './state.js';
import { showStreak, ticker } from '../ui/callouts.js';
import { dirReset } from './director.js';
import { makeEnemy } from '../actors/enemies.js';
import { dust } from '../render/effects.js';
import { dropCrate } from './combat.js';
import { updateHint } from '../ui/settings-ui.js';
import { radio } from '../audio/radio.js';
import { freeAround } from './boss-flow.js';
import { reachPt } from '../world/nav.js';
import { AB } from './abilities.js';
import { ENTER, keysIn, moveKeys, padOn } from '../core/binds.js';
// the training is the first fight, not a list to work through: the dead are coming before you've read the first line,
// and each thing is taught as you need it. A gun run low is what teaches reloading (LOW), not a step that waits for it;
// swapping is said once you have two (tutEnd). (Named as they are on a gamepad while one is in use)
const TUT = [
  {
    k: 'fight',
    kbm: () =>
      padOn()
        ? 'Move with the left stick · aim with the right · hold RT to fire'
        : `Move with ${moveKeys()} · aim with the mouse · hold left click to fire`,
  },
  {
    k: 'roll',
    kbm: () =>
      keysIn(
        `Runners are coming · press {roll}${padOn() ? '' : ' or right-click'} to roll through them, not into a wall`
      ),
  },
  { k: 'case', kbm: 'A weapon case is landing · walk onto it to take the gun' },
  {
    k: 'ability',
    kbm: () => keysIn(`Now many at once · press {ability} to use your special skill · ${AB().name}`),
  },
];
const LOW = () => keysIn('Running low · press {reload} to reload');
export function tutWanted() {
  return (
    !GS.RUN.practice &&
    !GS.RUN.endless &&
    GS.wave === 1 &&
    (GS.meta.tutForce || (!GS.meta.tutDone && ((GS.meta.stats && GS.meta.stats.maxNight) || 0) < 2))
  );
}
export function tutStart() {
  GS.RUN.tut = { i: -1, q: GS.queue, list: [], t: 0 };
  GS.queue = [];
}
// n of them round you (or all from one side: run, or pack), in sight as they come up out of the ground
function tutSpawn(n, run, d0 = 270, pack = false) {
  const T = GS.RUN.tut;
  for (let k = 0; k < n; k++)
    GS.later.push({
      t: k * (run || pack ? 0.15 : 0.8),
      fn: () => {
        if (!GS.RUN.tut || GS.state !== 'play') return;
        let x = GS.P.x,
          y = GS.P.y;
        // (off to your left or right: the screen's wide, and they'd come up out of sight above or below)
        const base = T.side ?? (T.side = (Math.random() < 0.5 ? 0 : Math.PI) + rand(-0.35, 0.35));
        for (let j = 0; j < 24; j++) {
          const a = base + (run || pack ? rand(-0.35, 0.35) : rand(-0.8, 0.8)),
            r = d0 + rand(-20, 40);
          x = GS.P.x + Math.cos(a) * r;
          y = GS.P.y + Math.sin(a) * r;
          if (freeAround(x, y, 18) && reachPt(x, y)) break; // (and not shut in the diner)
        }
        const e = makeEnemy('skitter', x, y);
        e.aw = 9;
        if (run) {
          e.run = true;
          e.sp *= 2.05;
        } else e.sp *= 0.8;
        T.list.push(e);
        dust(x, y, 7, 50, 1, 1);
        sfx.dig(x, y);
      },
    });
}
function tutNext() {
  const T = GS.RUN.tut;
  if (!T) return;
  T.i++;
  T.t = 0;
  T.side = undefined;
  T.list = [];
  if (T.i >= TUT.length) return tutEnd(false);
  const st = TUT[T.i].k;
  if (st === 'fight') tutSpawn(4, false, 215);
  if (st === 'roll') {
    T.r0 = (GS.RUN.metrics && GS.RUN.metrics.rolls) || 0;
    tutSpawn(3, true, 300);
  }
  if (st === 'case') {
    const gs = nextGuns();
    if (gs.length) {
      dropCrate(gs[0], gs[1]);
      GS.RUN.tutCase = true;
      tutSpawn(3, false, 250); // (something to try it on)
    } else return tutNext();
  }
  if (st === 'ability') {
    T.ab0 = (GS.RUN.metrics && GS.RUN.metrics.abilities) || 0;
    T.abOk = true;
    GS.P.abT = 0;
    tutSpawn(11, false, 250, true); // a crowd to use it on
  }
  tutHint();
}
export function tutHint() {
  const T = GS.RUN.tut;
  if (!T || T.i < 0 || T.i >= TUT.length) return;
  const h = $('hint');
  const k = T.low ? LOW : TUT[T.i].kbm;
  h.innerHTML = `<b>Training ${T.i + 1}/${TUT.length}</b>${typeof k === 'function' ? k() : k} · ${ENTER()} skips`;
  h.classList.add('show', 'tut');
  clearTimeout(GS.hintTO);
}
export function tutEnd(skipped) {
  const T = GS.RUN.tut;
  if (!T) return;
  GS.RUN.tut = null;
  GS.meta.tutDone = true;
  GS.meta.tutForce = false;
  saveMeta();
  GS.queue = T.q.concat(GS.queue);
  GS.spawnT = 1.4;
  dirReset(); // (the night starts here: nothing the training did to you counts)
  if (GS.P && GS.P.owned.length > 1 && !skipped)
    GS.later.push({
      t: 9,
      fn: () =>
        GS.state === 'play' &&
        ticker(
          keysIn(
            padOn()
              ? 'Swap guns with RB · tap {wheel} for the last one, hold it for the wheel'
              : 'Swap guns with 1–9 or the mouse wheel · tap {wheel} for the last one'
          )
        ),
    });
  $('hint').classList.remove('show', 'tut');
  updateHint();
  showStreak(skipped ? 'Training skipped' : 'Training done', 'Night 1 starts now · stay alive till dawn');
  radio(
    skipped
      ? 'Copy, nine. You know the drill. Hold till dawn.'
      : 'That is the drill, nine. The rest of them heard the shooting. Hold till dawn.'
  );
}
export function tutTick(dt) {
  const T = GS.RUN.tut;
  if (!T) return;
  if (T.i < 0) {
    T.t += dt;
    if (T.t > 0.8) tutNext();
    return;
  } // (the convoy's call comes in over the first of them: radio.js)
  T.t += dt;
  if (!$('hint').classList.contains('show')) tutHint();
  const st = TUT[T.i].k,
    alive = T.list.filter(e => !e.dead).length,
    spawned = T.list.length;
  // the gun run low, the first time: how to reload, for as long as it takes
  {
    const g = GS.P.gun,
      low = !T.rl && GS.P.mag[g] <= magSize(g) * 0.34 && !(GS.P.reload > 0);
    if (GS.P.reload > 0) T.rl = true;
    if (low !== !!T.low) {
      T.low = low;
      tutHint();
    }
  }
  if (st === 'fight') {
    if ((spawned >= 4 && !alive) || T.t > 40) tutNext();
  } else if (st === 'roll') {
    const rolled = ((GS.RUN.metrics && GS.RUN.metrics.rolls) || 0) > T.r0;
    if (rolled && spawned >= 3 && !alive) tutNext();
    else if (!rolled && spawned >= 3 && !alive && (T.again || 0) < 1) {
      T.again = (T.again || 0) + 1;
      T.list = [];
      tutSpawn(3, true, 300);
    } // they're down but you never rolled: more runners, so there is something to roll through
    else if (T.t > 55 || (spawned >= 3 && !alive)) tutNext();
  } else if (st === 'case') {
    if (GS.P.owned.length > 1 || T.t > 45) tutNext();
  } else if (st === 'ability') {
    if (((GS.RUN.metrics && GS.RUN.metrics.abilities) || 0) > T.ab0 || T.t > 25) tutNext();
  }
}
// ---- a night comes in surges: two lulls where the street goes quiet, and on some nights the last surge is a set piece
