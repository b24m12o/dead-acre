/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GS } from './gs.js';
import { $ } from './errors.js';
import { opt } from './settings.js';
import { boundKey } from './binds.js';
import { glc } from '../render/gl.js';
import { AC, initAudio, sleepAudio, wakeAudio } from '../audio/audio.js';
import { setMusic, setMuted } from '../audio/music.js';
import { WHEEL, cycleGun, startReload, switchGun, wheelRelease } from '../game/state.js';
import { choose, doReroll, openLevel, pickLater } from '../game/upgrades.js';
import { tryDash, tryShove, useAbility } from '../game/abilities.js';
import { setPause } from '../ui/screens.js';
import { tutEnd } from '../game/tutorial.js';
import { cycleTrap, trapDown } from '../game/traps.js';
import { callHorde } from '../game/horde.js';

/* =====================================================================
   Input
   ===================================================================== */
export const keys = new Set(),
  mouse = { x: 0, y: 0, down: false, seen: false };
// physical key positions, so WASD works on any keyboard layout (Russian, AZERTY, etc.)
const CODEMAP = {
  KeyW: 'w',
  KeyA: 'a',
  KeyS: 's',
  KeyD: 'd',
  KeyP: 'p',
  KeyM: 'm',
  KeyN: 'n',
  KeyR: 'r',
  Digit1: '1',
  Digit2: '2',
  Digit3: '3',
  Digit4: '4',
  Digit5: '5',
  Digit6: '6',
  Digit7: '7',
  Digit8: '8',
  Digit9: '9',
  KeyQ: 'q',
  Numpad1: '1',
  Numpad2: '2',
  Numpad3: '3',
  Numpad4: '4',
  Numpad5: '5',
  Numpad6: '6',
  Numpad7: '7',
  Numpad8: '8',
  Numpad9: '9',
  Space: ' ',
  ShiftLeft: 'shift',
  ShiftRight: 'shift',
  Escape: 'escape',
  Enter: 'enter',
  NumpadEnter: 'enter',
  ArrowUp: 'arrowup',
  ArrowDown: 'arrowdown',
  ArrowLeft: 'arrowleft',
  ArrowRight: 'arrowright',
};
// a key bound in Settings › Controls stands for its action's letter; a default key whose action moved does nothing
const keyOf = e => {
  const b = boundKey(e.code);
  if (b !== null) return b || 'free:' + e.code;
  return (
    CODEMAP[e.code] || (/^Key[A-Z]$/.test(e.code || '') ? e.code.slice(3).toLowerCase() : (e.key || '').toLowerCase())
  );
};
// the keys held down at the moment the level-up cards appear (levelUpOpened): they don't move the cards' focus
export const LU_HELD = new Set();
export function levelUpOpened() {
  LU_HELD.clear();
  for (const k of keys) LU_HELD.add(k);
}
export function moveInput() {
  let x = 0,
    y = 0;
  if (keys.has('w') || keys.has('arrowup')) y -= 1;
  if (keys.has('s') || keys.has('arrowdown')) y += 1;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (GS.pad && GS.pad.on) {
    x += GS.pad.mx;
    y += GS.pad.my;
  } // a gamepad's left stick (gamepad.js): as far as it is pushed
  const l = Math.hypot(x, y);
  if (l > 1) {
    x /= l;
    y /= l;
  }
  return [x, y];
}
// ---- E: each character's own ability, on a long cooldown

// runs once, in order with every other part's init, when the game starts (see src/index.js)
export function init() {
  addEventListener('keydown', e => {
    if (GS.rebinding) return; // Settings › Controls is waiting for a key
    const target = e.target;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName || ''))) return;
    const k = keyOf(e);
    if (e.isTrusted && GS.pad && GS.pad.on) GS.pad.kick = true; // a real key: the gamepad lets go (its own Esc and Enter are not real keys)
    initAudio();
    const onBtn =
      (GS.state === 'over' || GS.state === 'won') &&
      document.activeElement &&
      document.activeElement.tagName === 'BUTTON'; // (on the end screens a focused button takes Space and the arrows)
    if (
      (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) || e.code === 'Space') &&
      GS.state !== 'menu' &&
      !onBtn
    )
      e.preventDefault(); // Space is the shove now: it must not scroll the page either
    if (k === 'tab' && (GS.state === 'play' || GS.state === 'levelup')) e.preventDefault(); // Tab is the level-up key in a run
    if (GS.state === 'play' && document.activeElement && document.activeElement !== document.body)
      document.activeElement.blur();
    keys.add(k);
    if (GS.state === 'play' && GS.P && GS.P.ride) {
      if (k === 'escape' || k === 'p') setPause(true);
    } // in the chopper's door: the door gun is all you have
    else if (GS.state === 'play') {
      if (k === ' ' || k === 'shift') tryDash();
      if (k === 'escape' || k === 'p') setPause(true);
      if (/^[1-9]$/.test(k)) switchGun(GS.P.owned[+k - 1]);
      if (k === 'enter' && !e.repeat && GS.RUN.tut) tutEnd(true);
      if (k === 'enter' && !e.repeat && GS.nightDone && GS.RUN.askDue && GS.RUN.askNow) GS.RUN.askNow(); // a question coming this dawn: hear it now (then Enter again starts the night)
      if (
        k === 'enter' &&
        !e.repeat &&
        GS.nightDone &&
        !GS.RUN.jobPend &&
        !GS.RUN.askDue &&
        !GS.RUN.moveOut &&
        !GS.evac &&
        !GS.queue.length &&
        !GS.enemies.length &&
        GS.interT > 0.6
      ) {
        GS.interT = 0.6;
        GS.RUN.dawnX = 99;
      } // the number is the gun's place in your row, as the HUD shows it
      if (k === 'enter' && !e.repeat) callHorde(); // the kit is down (or you'd rather lay it in the fight): bring it on
      if (k === 'tab' && !e.repeat) openLevel();
      if (k === 'q' && !e.repeat) {
        WHEEL.downT = performance.now();
        WHEEL.held = 'kbm';
      }
      if (k === 'r') startReload();
      if (k === 'e' && !e.repeat) useAbility();
      if (k === 'f' && !e.repeat) trapDown();
      if (k === 'g' && !e.repeat) cycleTrap();
      if (k === 'v' && !e.repeat) tryShove();
    } else if (GS.state === 'pause' && k === 'escape' && !$('settings').hidden) $('settingsBack').click();
    else if (GS.state === 'pause' && (k === 'escape' || k === 'p')) setPause(false);
    else if (GS.state === 'levelup' && !e.repeat && ['1', '2', '3'].includes(k)) choose(+k - 1);
    else if (GS.state === 'levelup' && !e.repeat && k === 'r') doReroll();
    else if (GS.state === 'levelup' && !e.repeat && (k === 'tab' || (k === 'escape' && !$('laterBtn').hidden)))
      pickLater(); // (Escape backs out of the cards as it does everywhere else, when there's a later to back out to)
    else if (
      GS.state === 'levelup' &&
      ['arrowleft', 'arrowright', 'a', 'd'].includes(k) &&
      !e.repeat &&
      !LU_HELD.has(k)
    ) {
      const cs = [...document.querySelectorAll('#cards .card')],
        i = cs.indexOf(document.activeElement),
        n = i < 0 ? 0 : (i + (k === 'arrowleft' || k === 'a' ? cs.length - 1 : 1)) % cs.length;
      if (cs[n]) cs[n].focus();
      e.preventDefault();
    } // the arrow keys walk the cards, a press at a time; Enter or Space takes the one in focus. A key already down
    // when the cards came up (you were walking on D) never walks them: it has to be let go and pressed again
    else if (k === 'escape' && (GS.state === 'over' || GS.state === 'won') && $('chal') && !$('chal').hidden)
      $('chalBack').click(); // the challenges, opened from the end of a run: back to it
    else if (
      (GS.state === 'over' || GS.state === 'won') &&
      !e.repeat &&
      (k === 'enter' || k === 'escape') &&
      !$(GS.state).hidden &&
      !(document.activeElement && document.activeElement.tagName === 'BUTTON' && k === 'enter')
    ) {
      $(
        GS.state === 'over' ? (k === 'enter' ? 'againBtn' : 'toMenuBtn') : k === 'enter' ? 'wonMenuBtn' : 'wonHomeBtn'
      ).click();
    } else if (k === 'escape' && GS.state === 'menu') {
      for (const [id, b] of [
        ['practice', 'practiceBack'],
        ['settings', 'settingsBack'],
        ['chal', 'chalBack'],
        ['survSetup', 'survBack'],
      ])
        if ($(id) && !$(id).hidden) {
          $(b).click();
          break;
        }
    }
    if (k === 'm') setMuted(!GS.muted);
    if (k === 'n') setMusic(!opt.music);
  });
  addEventListener('keyup', e => {
    LU_HELD.delete(keyOf(e));
    keys.delete(keyOf(e));
    keys.delete((e.key || '').toLowerCase());
    if (keyOf(e) === 'q' && WHEEL.held === 'kbm') wheelRelease();
  });
  glc.addEventListener('mousemove', e => {
    if (GS.pad && GS.pad.on) {
      if (Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) < 3) return; // a nudge of the desk doesn't take the crosshair off the pad
      GS.pad.kick = true;
    }
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.seen = true;
  });
  glc.addEventListener('mousedown', e => {
    initAudio();
    if (GS.pad && GS.pad.on) GS.pad.kick = true;
    if (e.button === 0) mouse.down = true;
    if (e.button === 2 && !(GS.P && GS.P.ride)) tryDash();
  });
  addEventListener('mouseup', e => {
    if (e.button === 0) mouse.down = false;
  });
  glc.addEventListener('contextmenu', e => e.preventDefault());
  glc.addEventListener(
    'wheel',
    e => {
      if (GS.state === 'play') {
        e.preventDefault();
        if (!GS.P.ride && (!GS.P.wheelT || performance.now() - GS.P.wheelT > 160)) {
          GS.P.wheelT = performance.now();
          cycleGun(e.deltaY > 0 ? 1 : -1);
        }
      }
    },
    { passive: false }
  );
  addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
    if (GS.state === 'play') setPause(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (GS.state === 'play') setPause(true);
      sleepAudio();
    } else if (AC && AC.state === 'suspended' && GS.state !== 'pause') wakeAudio();
  });
}
