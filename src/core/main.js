/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { cinePad } from '../game/cine.js';
import { savedRun } from '../game/save.js';
import { breathe, loadStep, loadedAway, watchGear } from '../ui/loading.js';
import { fitOverlays } from '../ui/fit.js';
import { GS } from './gs.js';
import { $, fatalStopped } from './errors.js';
import { opt, saveMeta } from './settings.js';
import { setTilt } from './scale.js';
import { gl, glc } from '../render/gl.js';
import { BAKE, bakePrep } from '../render/bake.js';
import { assetsPrep } from './assets.js';
import { groundPrep } from '../render/ground.js';
import { resize, zoomK } from '../render/sprites.js';
import { atlA, atlE, atlN, genNormals } from '../render/atlas.js';
import { paintAtlas } from '../render/atlas-paint.js';
import { texMapA } from '../world/map.js';
import { texFromCanvas } from '../world/nav.js';
import { setMuted } from '../audio/music.js';
import { AC, initAudio, wakeAudio } from '../audio/audio.js';
import { WHEEL, wheelTick } from '../game/state.js';
import { syncOpts, updateHint } from '../ui/settings-ui.js';
import { setPause, showMenuRec } from '../ui/screens.js';
import { runLater } from './later.js';
import { update } from './update.js';
import { updateCamera } from '../render/camera.js';
import { PREG } from '../render/draw-props.js';
import { render } from '../render/render.js';
import { updateHud } from '../ui/hud.js';
import { tickWorld } from '../world/tick.js';
import { rollOut } from '../game/journey.js';
import { menuInit, menuListKeys, menuQuiet, menuUpdate } from '../ui/menu.js';
import { padTick } from './gamepad.js';
let last = performance.now(),
  perfAcc = 0,
  perfN = 0,
  perfOwn = 0,
  slow = 0,
  rsWait = 20000, // how long the picture stays softened before it's tried sharper again
  rsUpT = -1e9, // when it last was
  rsTry = null, // softened a step for a frame rate only a little short: what it was, to see that it helped
  rsNoT = -1e9; // when that last turned out no help
export let FPSV = 60;
// how often a frame is drawn: in play, the cap you set (60 by default: a 120 Hz laptop screen would otherwise have
// the GPU draw every frame twice as often, for little you can see); the menu behind its panel at 30; a still screen
// (paused, the cards, the end of a run) at 20, as nothing on it moves but the odd flicker
let nextT = 0;
function frameGap() {
  const st = WHEEL.open ? 'play' : GS.state,
    cap = (GS.meta && GS.meta.hud && GS.meta.hud.cap) ?? 60,
    play = cap ? 1000 / cap : 0;
  if (st === 'play' || st === 'cine') return play;
  if (st === 'over' && $('over').hidden) return play; // (the moment you go down, before the panel: the world still moves)
  if (st === 'menu') return Math.max(play, 1000 / 30);
  // (20 is the 0.05 s step the frame's time is held to: what runs on the end screens keeps time; with a gamepad in
  // hand, 30, as its buttons are read once a frame and a quick tap could fall between two at 20)
  return GS.pad && GS.pad.on ? Math.max(play, 1000 / 30) : 1000 / 20;
}
function frame(now) {
  if (fatalStopped || GS.glDead) return;
  {
    const gap = frameGap();
    if (gap) {
      if (now < nextT - 1.5) {
        requestAnimationFrame(frame); // not yet: this one of the screen's refreshes is skipped
        return;
      }
      nextT = now - nextT > gap ? now + gap : nextT + gap; // (on the beat, without drifting; late, a fresh start)
    } else nextT = now;
  }
  GS.inFrame = true;
  const t0 = performance.now();
  GS.frameN = (GS.frameN || 0) + 1;
  const raw = (now - last) / 1000;
  last = now;
  const dt = Math.min(0.05, raw);
  if (raw > 0 && raw < 1) FPSV += (1 / raw - FPSV) * 0.05;
  if (GS.mipDirty && now - GS.mipT > 500) {
    GS.mipDirty = false;
    GS.mipT = now;
    gl.bindTexture(gl.TEXTURE_2D, texMapA);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  {
    const ds = WHEEL.open ? 'wheel' : GS.state;
    if (document.body.dataset.st !== ds) document.body.dataset.st = ds;
  } // CSS hides the banner and callouts behind pause, cards and end screens
  padTick(dt);
  wheelTick();
  if (GS.P && GS.P.ride && GS.state === 'play') GS.hitstop = GS.slowmo = 0; // the ride out never freezes or slows: the door gun's kills would stutter the flight
  const sdt = WHEEL.open ? dt * 0.1 : GS.slowmo > 0 ? dt * 0.3 : dt;
  if (GS.slowmo > 0 && !WHEEL.open) GS.slowmo -= dt;
  if (GS.state !== 'menu') {
    zoomK(1); // (only the title screen is closer in)
    menuQuiet(); // (and its searchlight and far-off rotors are its own)
  }
  if (GS.state === 'play') {
    if (GS.hitstop > 0) GS.hitstop -= dt;
    else {
      const n = Math.min(3, Math.ceil(sdt / 0.0084));
      GS.subN = n;
      for (let i = 0; i < n && GS.state === 'play'; i++) {
        GS.subI = i;
        update(sdt / n);
      } /* at most three steps a frame: a slow machine doesn't do more work each frame the slower it gets */
      GS.subN = 1;
      GS.subI = 0;
    }
    tickWorld(sdt);
    updateCamera(dt);
    if (GS.state === 'play') updateHud();
  } else if (GS.state === 'cine') {
    cinePad();
    update(dt);
    tickWorld(dt);
    updateCamera(dt);
  } else if (GS.state === 'menu') {
    menuUpdate(dt); // (the title screen's camera is closer in: zoomK, back to 1 for anything else)
    tickWorld(dt);
  } else if (GS.state === 'travel') {
    rollOut(dt); // (off the truck at the next place: it rolls on under the fade)
    tickWorld(0);
  } else if (GS.state === 'over') {
    GS.time += sdt;
    runLater(sdt);
    tickWorld(sdt);
  } else tickWorld(0);
  if (GS.state === 'play' && raw < 0.1 && frameGap() <= 1000 / 60) {
    // (only in play, and only at 60 or more: a frame rate capped below that is not a slow GPU)
    perfAcc += raw;
    perfN++;
    if (perfN >= 90) {
      const avg = perfAcc / perfN,
        own = perfOwn / perfN; // (the game's own part of it, before the card draws)
      perfAcc = perfOwn = 0;
      perfN = 0; // a hitch (tab switch, GC) is not a slow GPU: frames over 100 ms don't count
      // well short of smooth, the picture softens a step at a time; a little short of it (45 or 50), and by the card's
      // doing, not the game's own, a step or two: a shade softer and steady reads better than sharp and uneven
      const bad = avg > 1 / 42,
        low = bad ? 0.7 : Math.min(1, GS.RS_MAX);
      if (rsTry && ++rsTry.n >= 2) {
        // (no smoother for it: a 50 Hz screen, or something else holding it back. As sharp as before, then, for two minutes)
        if (!bad && avg > rsTry.avg * 0.96 && GS.rsCap < rsTry.cap) {
          GS.rsCap = Math.min(GS.RS_MAX, rsTry.cap);
          rsNoT = now;
          slow = 0;
          resize();
        }
        rsTry = null;
      } else if ((bad || (avg > 1 / 54 && own < avg * 0.75 && now - rsNoT > 120000)) && GS.rsCap > low) {
        GS.rsUp = 0;
        if (++slow >= 2) {
          rsTry = bad ? null : { avg, cap: GS.rsCap, n: 0 };
          GS.rsCap = Math.max(low, GS.rsCap - 0.25);
          slow = 0;
          // (gone up again and too much for it after all: longer before the next try, so it doesn't keep changing)
          rsWait = now - rsUpT < 30000 ? Math.min(160000, rsWait * 2) : 20000;
          GS.rsDropT = now;
          resize();
        }
      } else {
        slow = 0;
        if (avg < 1 / 56 && GS.rsCap < GS.RS_MAX && now - GS.rsDropT > rsWait) {
          if (++GS.rsUp >= 3) {
            GS.rsUp = 0;
            GS.rsCap = Math.min(GS.RS_MAX, GS.rsCap + 0.25);
            rsUpT = now;
            resize();
          }
        } else GS.rsUp = 0;
      }
    }
  } // and it comes back up once there is headroom again
  if (!window.__nr) {
    render();
  }
  if (perfN) perfOwn += (performance.now() - t0) / 1000;
  GS.inFrame = false;
  requestAnimationFrame(frame);
}
async function boot() {
  setTilt(opt.tilt); // the camera's tilt, as last set (Settings: Camera)
  glc.addEventListener('webglcontextlost', ev => {
    // the GPU driver reset or ran out of memory: say so plainly instead of leaving a black screen
    ev.preventDefault();
    if (GS.state === 'play') setPause(true);
    GS.glDead = true;
    saveMeta();
    for (const o of document.querySelectorAll('.overlay')) if (o.id !== 'glLost') o.hidden = true;
    $('loading').hidden = true; // nothing else stays on screen under the message
    if (!$('glLost')) {
      const d = document.createElement('div');
      d.className = 'overlay';
      d.id = 'glLost';
      d.style.zIndex = 99;
      d.innerHTML =
        '<div class="panel"><h2>The screen went dark</h2><p class="lede">Your browser reset the graphics card, so the game can\'t draw any more. Reload the page to keep playing. Your scrap, unlocks and settings are saved' +
        (savedRun()
          ? ', and so is this run as it was at the last dawn: press Continue on the menu.'
          : '; the current run is lost.') +
        '</p><div class="btns"><button class="btn" type="button" id="glReload">Reload</button></div></div>';
      document.body.appendChild(d);
      $('glReload').addEventListener('click', () => location.reload());
    }
  });
  try {
    await assetsPrep(loadStep);
    loadStep('Unpacking the 3D art…', 0.78);
    await breathe();
    await bakePrep();
    await groundPrep();
  } catch (err) {
    BAKE.ok = false;
    BAKE.diag.why = 'setup error';
    console.warn('The First Dead: 3D setup failed', err);
  }
  loadStep('Painting the town…', 0.88);
  await breathe();
  paintAtlas();
  GS.PARTREG = PREG();
  {
    const D = BAKE.diag;
    let gpu = '';
    try {
      const x = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '';
    } catch (e) {}
    D.gpu = gpu;
    console.info('The First Dead characters:', JSON.stringify(D), 'bad groups:', JSON.stringify(BAKE.bad));
  }
  GS.texAtlA = texFromCanvas(atlA, true);
  GS.texAtlE = texFromCanvas(atlE, true);
  {
    const fc = document.createElement('canvas');
    fc.width = fc.height = 1;
    const fx = fc.getContext('2d');
    fx.fillStyle = 'rgb(128,128,0)';
    fx.fillRect(0, 0, 1, 1);
    GS.texAtlN = texFromCanvas(fc, false);
  } // flat until the relief is ready
  genNormals(() => {
    const old = GS.texAtlN;
    GS.texAtlN = texFromCanvas(atlN, true);
    gl.deleteTexture(old);
    atlN.width = 1;
  });
  atlA.width = atlE.width = 1;
  resize();
  addEventListener('resize', () => {
    clearTimeout(GS.rzT);
    GS.rzT = setTimeout(resize, 150);
  });
  setMuted(GS.muted);
  syncOpts();
  updateHint();
  showMenuRec();
  menuInit();
  loadStep('Ready', 1);
  await breathe(); // the bar reaches the end before the menu takes over
  $('menu').hidden = !!$('glLost'); // a reset during loading keeps its message up alone
  watchGear();
  GS.booted = true;
  requestAnimationFrame(t => {
    last = t;
    requestAnimationFrame(frame);
  });
  menuListKeys();
  enterGate();
  loadedAway();
}
// a page can't make a sound, or take the keys, until it's clicked or a key is pressed: the browser's rule, on every
// website this runs on (the desktop app has no such rule). So the game doesn't come up silent and deaf: the title's
// night is already going behind its name, and one click anywhere (or a key) tunes in: the sound comes on, the game
// has the keyboard, and the menu comes up over the same street. Already clicked while it loaded, or a test driving
// the page: straight to the menu
function enterGate() {
  const first = () => {
    const b = ['contBtn', 'survBtn'].map($).find(x => x && !x.hidden);
    if (b) b.focus({ preventScroll: true });
  };
  if ((AC && AC.state === 'running') || navigator.webdriver || $('glLost')) return first();
  const menu = $('menu');
  menu.classList.add('gate');
  GS.titleGate = true;
  $('tGate').hidden = false;
  const done = e => {
    if (e && e.type === 'keydown' && ['Tab', 'Shift', 'Alt', 'Control', 'Meta'].includes(e.key)) return;
    if (e) {
      e.preventDefault();
      e.stopPropagation(); // (the touch that tuned in does nothing else: no menu line taken by it)
    }
    removeEventListener('pointerdown', done, true);
    removeEventListener('keydown', done, true);
    initAudio();
    wakeAudio();
    try {
      window.focus();
    } catch (er) {}
    $('tGate').hidden = true;
    menu.classList.remove('gate');
    GS.titleGate = false;
    first();
  };
  addEventListener('pointerdown', done, true);
  addEventListener('keydown', done, true);
}
let fontsReady;
// touch-only phones and tablets get a notice instead of the game: it needs a keyboard and mouse
// (Samsung phones report their touchscreen as a fine pointer, so pointer media queries alone can't be trusted: check for a phone or tablet directly)
let UA, TOUCH_ONLY;
function start() {
  if (!TOUCH_ONLY) {
    boot();
    return;
  }
  $('loading').hidden = true;
  $('deskOnly').hidden = false;
  let go = false,
    touched = -1e9,
    mx = null,
    md = 0;
  const launch = () => {
    if (go) return;
    go = true;
    $('deskOnly').hidden = true;
    $('loading').hidden = false;
    setTimeout(boot, 30);
  };
  // a real mouse (a tablet in desktop mode, say) also unlocks it: only mouse-type pointer moves, and never after a touch
  addEventListener(
    'touchstart',
    () => {
      touched = performance.now();
    },
    { passive: true, capture: true }
  );
  addEventListener('pointermove', e => {
    if (performance.now() - touched < 700 || e.pointerType !== 'mouse') return;
    if (mx) md += Math.hypot(e.clientX - mx[0], e.clientY - mx[1]);
    mx = [e.clientX, e.clientY];
    if (md > 120) launch();
  });
}

// runs once, in order with every other part's init, when the game starts (see src/index.js)
export function init() {
  fitOverlays(); // (the loading screen is up already)
  {
    let fq = 0;
    const fitSoon = () => {
      if (fq) return;
      fq = requestAnimationFrame(() => {
        fq = 0;
        fitOverlays();
      });
    };
    addEventListener('resize', fitSoon);
    // (Channel 9 typing on the title screen changes nothing that needs fitting again: its box holds its height)
    const mo = new MutationObserver(ms => {
      if (ms.some(m => m.target.id !== 'ch9t')) fitSoon();
    });
    for (const o of document.querySelectorAll('.overlay'))
      mo.observe(o, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true });
  }
  fontsReady =
    document.fonts && document.fonts.load
      ? Promise.race([
          Promise.all(
            [
              'italic 800 34px Kanit',
              'italic 700 20px Kanit',
              '900 20px Kanit',
              '400 14px Barlow',
              '600 14px Barlow',
              '400 12px "JetBrains Mono"',
              '600 12px "JetBrains Mono"',
            ].map(f => document.fonts.load(f).catch(() => 0))
          ),
          new Promise(r => setTimeout(r, 1500)),
        ])
      : Promise.resolve();
  UA = navigator.userAgent || '';
  TOUCH_ONLY = !!(
    (navigator.userAgentData && navigator.userAgentData.mobile) ||
    /Android|iPhone|iPad|iPod|Mobi|Silk|Kindle|Opera Mini|IEMobile/i.test(UA) ||
    (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1) ||
    (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches)
  );
  fontsReady.then(
    () => setTimeout(start, 30),
    () => setTimeout(start, 30)
  );
}
