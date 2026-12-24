/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The frame rate test, part 3: the button, the measuring and the result. Each scene is played ahead behind a cover, then
// runs for a moment to settle, and then its frames are timed: how far apart they come, how long the game's own code
// takes over each, and (where the browser tells) how long the graphics card does. The picture is held at full sharpness:
// in the game it eases off by itself on a slow machine, which would hide what a fix has to find.
import { GS } from '../../src/core/gs.js';
import { $ as $id } from '../../src/core/errors.js';
import { gearProgress } from '../../src/core/assets.js';
import { gl } from '../../src/render/gl.js';
import { resize } from '../../src/render/sprites.js';
import { fig3dOn } from '../../src/render/fig3d.js';
import { SBV, initAudio } from '../../src/audio/audio.js';
import { setMuted } from '../../src/audio/music.js';
import { SCENES } from './list.js';
import { ahead, count, keepUp, load, play, rigged, setUp, step } from './scenes.js';

const F = window.FPS,
  BUILD = window.FPS_BUILD || {},
  SETTLE = 1500,
  MEASURE = 6000,
  q = s => document.querySelector('#fps ' + s),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  // (not setTimeout: it is slowed to 4 ms a call, and there are thousands)
  breath = () =>
    new Promise(r => {
      const c = new MessageChannel();
      c.port1.onmessage = r;
      c.port2.postMessage(0);
    });

// ---- the frames
const M = { on: false, last: 0, ft: [], cpu: [], gpu: [], pend: [], seen: 0, all: 0, down: 0, n: 0, peak: 0 };
let tq = null;
function tap(cb, ts) {
  const n0 = GS.frameN;
  rigged(keepUp);
  rigged(play);
  let qu = null;
  if (tq && M.on && M.pend.length < 12) {
    qu = gl.createQuery();
    gl.beginQuery(tq.TIME_ELAPSED_EXT, qu);
  }
  const t0 = F.now();
  rigged(cb, ts);
  const t1 = F.now();
  if (qu) gl.endQuery(tq.TIME_ELAPSED_EXT);
  if (GS.frameN === n0) {
    if (qu) gl.deleteQuery(qu); // (one of the screen's refreshes the game let pass)
    return;
  }
  if (qu) M.pend.push(qu);
  if (M.last) M.ft.push(ts - M.last);
  M.last = ts;
  M.cpu.push(t1 - t0);
  if (M.on && M.cpu.length % 6 === 1) {
    const c = count();
    M.seen += c.seen;
    M.all += c.all;
    M.down += c.down;
    M.peak = Math.max(M.peak, c.seen);
    M.n++;
  }
  drain();
}
function drain() {
  while (M.pend.length && gl.getQueryParameter(M.pend[0], gl.QUERY_RESULT_AVAILABLE)) {
    const r = gl.getQueryParameter(M.pend[0], gl.QUERY_RESULT);
    if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) M.gpu.push(r / 1e6);
    gl.deleteQuery(M.pend.shift());
  }
}
function clear(on) {
  M.on = on;
  M.last = 0;
  for (const k of ['ft', 'cpu', 'gpu']) M[k] = [];
  for (const k of ['seen', 'all', 'down', 'n', 'peak']) M[k] = 0;
}
const r1 = x => Math.round(x * 10) / 10;
function stat(a) {
  if (!a.length) return null;
  const s = a.slice().sort((x, y) => x - y),
    at = p => s[Math.min(s.length - 1, Math.floor(s.length * p))];
  return {
    avg: r1(a.reduce((x, y) => x + y, 0) / a.length),
    p50: r1(at(0.5)),
    p95: r1(at(0.95)),
    p99: r1(at(0.99)),
    max: r1(s[s.length - 1]),
  };
}

// the sounds are unpacked in the background once the page may make one: in before the first scene, not during it
async function sounds() {
  initAudio();
  const n = () => Object.values(SBV).reduce((s, v) => s + v.length, 0);
  for (let was = -1, k = 0; k < 20 && was !== n(); k++) {
    was = n();
    await wait(500);
  }
}

// ---- one scene, start to finish; null if the tab was hidden on the way (it is then done again)
let stop = false;
async function scene(sc) {
  await shown();
  F.hid = false;
  F.hold = true;
  cover(sc);
  await wait(60);
  const t0 = F.now();
  F.sim = F.now() + F.off;
  const st = { n: 0 };
  try {
    setUp(sc);
    await breath();
    while (!ahead(sc, st, 30)) {
      if (stop) return null;
      await breath();
    }
  } finally {
    F.off = F.sim - F.now();
    F.sim = null;
  }
  const aheadMs = Math.round(F.now() - t0);
  if (GS.rsCap !== GS.RS_MAX) {
    GS.rsCap = GS.RS_MAX;
    resize();
  }
  clear(false);
  F.hold = false;
  for (const cb of F.held.splice(0)) window.requestAnimationFrame(cb);
  await wait(200);
  cover(null);
  await wait(SETTLE - 200);
  const settle = stat(M.ft);
  clear(true);
  const m0 = F.now();
  while (F.now() - m0 < MEASURE && !stop && !F.hid) await wait(100);
  M.on = false;
  if (F.hid || stop) return null;
  const f = stat(M.ft),
    n = Math.max(1, M.n);
  if (!f) throw new Error('no frames were drawn');
  await wait(60);
  drain();
  return {
    id: sc.id,
    fps: r1(1000 / f.avg),
    low: r1(1000 / f.p99),
    frames: M.ft.length,
    ft: f,
    over25: M.ft.filter(x => x > 25).length,
    over50: M.ft.filter(x => x > 50).length,
    cpu: stat(M.cpu),
    gpu: stat(M.gpu),
    seen: Math.round(M.seen / n),
    peak: M.peak,
    all: Math.round(M.all / n),
    down: Math.round(M.down / n),
    at: r1(st.n / 60),
    settleMax: settle && settle.max,
    aheadMs,
  };
}
async function shown() {
  while (document.hidden) await wait(200);
}

// ---- what it runs on
function card() {
  const x = gl.getExtension('WEBGL_debug_renderer_info'),
    raw = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || 'not given');
  const m = /^ANGLE \((.*)\)$/.exec(raw),
    s = (m ? m[1].split(', ')[1] || m[1] : raw)
      .replace(/ANGLE Metal Renderer: /, '')
      .replace(/\s*(\(0x[0-9a-f]+\)|Direct3D\d+.*|vs_\d.*|OpenGL Engine|\/PCIe.*)/gi, '')
      .trim();
  return { raw, name: s, soft: /swiftshader|llvmpipe|softpipe|basic render|software/i.test(raw) };
}
function browser() {
  const u = navigator.userAgent,
    m =
      /(Edg|OPR|Firefox)\/(\d+)/.exec(u) ||
      /(Chrome)\/(\d+)/.exec(u) ||
      /Version\/(\d+)[\d.]* .*(Safari)/.exec(u) ||
      [];
  const nm = { Edg: 'Edge', OPR: 'Opera' },
    [a, b] = /^\d/.test(m[1] || '') ? [m[2], m[1]] : [m[1], m[2]];
  return a ? `${nm[a] || a} ${b}` : 'not recognised';
}
// how often the screen itself refreshes, from the gaps between its refreshes
async function refresh() {
  const g = [];
  let last = 0;
  await new Promise(done => {
    const f = ts => {
      if (last) g.push(ts - last);
      last = ts;
      if (g.length < 40) F.raf(f);
      else done();
    };
    F.raf(f);
    setTimeout(done, 3000);
  });
  g.sort((a, b) => a - b);
  return g.length ? Math.round(1000 / g[g.length >> 1]) : 0;
}

// ---- the result kept with the page, where Claude can read it
let db = null;
const R = { scenes: [] };
async function save(done) {
  if (!db) return false;
  try {
    const d = JSON.parse(JSON.stringify({ ...R, done }));
    return await Promise.race([
      db
        .doc('results/' + R.id)
        .set(d)
        .then(() => true),
      wait(8000).then(() => false),
    ]);
  } catch (e) {
    console.warn('frame rate test: not saved', e);
    return false;
  }
}

// ---- the page
const left = i => {
  const per = R.scenes.length ? (F.now() - R.t0) / R.scenes.length : 13000,
    s = Math.round(((SCENES.length - i) * per) / 1000);
  return s > 80 ? `about ${Math.round(s / 60)} min left` : s > 45 ? 'about a minute left' : 'under a minute left';
};
function cover(sc) {
  const c = q('.cover');
  c.hidden = !sc;
  if (!sc) return;
  const i = SCENES.indexOf(sc);
  q('.cover b').textContent = sc.name;
  q('.cover span').textContent = sc.what;
  q('.cover small').textContent = `${i + 1} of ${SCENES.length}, ${left(i)}. Keep this tab in view.`;
  q('.strip span').textContent = `${sc.name}: ${sc.what} (${i + 1} of ${SCENES.length})`;
}
const cell = (tr, txt, cls) => {
  const d = document.createElement('td');
  if (cls) d.className = cls;
  d.textContent = txt;
  tr.append(d);
  return d;
};
const SLOW = 50; // under this many a second on average, it shows
function verdict() {
  const L = R.scenes,
    slow = L.filter(s => s.fps < SLOW),
    jerk = L.filter(s => s.fps >= SLOW && s.low < 30),
    w = L.slice().sort((a, b) => a.fps - b.fps)[0],
    nm = s => SCENES.find(c => c.id === s.id).name;
  if (!w) return ['Nothing was measured', ''];
  if (R.soft)
    return [
      'Your browser isn’t using the graphics card',
      'It draws on the processor instead. Turn on “graphics acceleration” in the browser’s settings, restart it, and run this again.',
    ];
  if (slow.length)
    return [
      `Slow in ${slow.length} of ${L.length} moments`,
      `The worst is ${nm(w)} at ${Math.round(w.fps)} frames a second. ${blame(slow)}`,
    ];
  if (jerk.length)
    return [
      `Fast enough, with hitches in ${jerk.length} of ${L.length} moments`,
      `It averages ${Math.round(w.fps)} or more everywhere, but some single frames take far too long.`,
    ];
  return ['Smooth everywhere', `The lowest average is ${Math.round(w.fps)} frames a second, in ${nm(w)}.`];
}
function blame(L) {
  const c = L.filter(s => s.cpu.avg > 14).length,
    known = L.every(s => s.gpu),
    g = known ? L.filter(s => s.gpu.avg > 14).length : L.length - c;
  return c > g
    ? 'The processor is what holds it back.'
    : g > c
      ? `${known ? 'The' : 'Most likely the'} graphics card is what holds it back.`
      : 'Both the processor and the graphics card are at their limit.';
}
async function finish() {
  const [h, p] = verdict(),
    done = R.scenes.length === SCENES.length;
  const kept = await save(done);
  q('.done h1').textContent = h;
  q('.done .say').textContent = stop
    ? `${p} You stopped it after ${R.scenes.length} of ${SCENES.length}; reload the page for a full run.`.trim()
    : p;
  q('.done .kept').textContent = kept
    ? 'Saved. Tell Claude it’s done; no screenshot needed.'
    : 'This couldn’t be saved. Take a screenshot of this page, or copy the numbers, and send that to Claude.';
  const facts = [
    ['Graphics card', R.card],
    ['Browser', R.browser],
    ['Picture', `${R.draw[0]} × ${R.draw[1]}`],
    ['Screen', R.hz ? `${R.hz} Hz` : 'not known'],
  ];
  const dl = q('.facts');
  dl.replaceChildren(
    ...facts.map(([a, b]) => {
      const d = document.createElement('div'),
        t = document.createElement('dt'),
        v = document.createElement('dd');
      t.textContent = a;
      v.textContent = b;
      d.append(t, v);
      return d;
    })
  );
  q('tbody').replaceChildren(
    ...R.scenes.map(s => {
      const sc = SCENES.find(c => c.id === s.id),
        tr = document.createElement('tr');
      cell(tr, sc.name, 'nm');
      cell(tr, sc.what, 'wh');
      const b = cell(tr, '', 'bar'),
        i = document.createElement('i'),
        n = document.createElement('b');
      i.style.width = `${Math.min(100, (s.fps / 60) * 100)}%`;
      n.textContent = Math.round(s.fps);
      b.append(i, n);
      if (s.fps < SLOW) tr.className = 'slow';
      cell(tr, Math.round(s.low), s.low < 30 ? 'bad' : '');
      cell(tr, `${Math.round(s.ft.max)}`, s.ft.max > 50 ? 'bad' : '');
      cell(tr, s.seen);
      cell(tr, s.cpu ? s.cpu.avg.toFixed(1) : '');
      cell(tr, s.gpu ? s.gpu.avg.toFixed(1) : '?');
      return tr;
    })
  );
  q('.cover').hidden = q('.strip').hidden = true;
  q('.done').hidden = false;
}
async function run() {
  q('.start').hidden = true;
  q('.strip').hidden = false;
  const c = card();
  R.id = new Date().toISOString().replace(/[:.]/g, '-');
  Object.assign(R, {
    build: BUILD.sha || '',
    built: BUILD.at || '',
    card: c.name,
    cardRaw: c.raw,
    soft: c.soft,
    browser: browser(),
    ua: navigator.userAgent,
    cores: navigator.hardwareConcurrency || 0,
    win: [innerWidth, innerHeight],
    dpr: devicePixelRatio,
    timer: !!tq,
    hz: await refresh(),
    scenes: [],
    t0: F.now(),
  });
  GS.meta.hud.cap = 59.999; // 60, as the game is set at first; the hair under it keeps the game from easing its picture off
  setMuted(true); // (every sound is still made: the work is the same)
  await sounds();
  R.t0 = F.now();
  F.tap = tap;
  F.running = true;
  R.failed = [];
  for (const sc of SCENES) {
    if (F.only && !F.only.includes(sc.id)) continue;
    for (let k = 0; k < 4 && !stop; k++) {
      try {
        const r = await scene(sc);
        if (!r) continue;
        R.scenes.push(r);
        break;
      } catch (e) {
        console.warn('frame rate test:', sc.id, e);
        R.failed.push({ id: sc.id, why: String((e && e.stack) || e).slice(0, 600) });
        break; // (one that won't start doesn't cost you the rest)
      }
    }
    if (stop) break;
    R.draw = [$id('gl').width, $id('gl').height];
    save(false);
  }
  F.running = false;
  F.hold = true; // (nothing more to draw)
  R.draw = R.draw || [$id('gl').width, $id('gl').height];
  R.took = Math.round((F.now() - R.t0) / 1000);
  await finish();
  F.done = R;
}

// for tools/fps/find.mjs: how busy a scene is, every half second for `secs`
F.scan = async (id, secs) => {
  await sounds();
  F.hold = true;
  F.running = true;
  F.sim = F.now() + F.off;
  setMuted(true);
  setUp(SCENES.find(s => s.id === id));
  const o = [];
  for (let i = 0; i < secs * 60; i++) {
    step();
    if (i % 30 === 29) {
      const c = count();
      o.push([+load(c).toFixed(1), c.seen, c.all, c.down, GS.state, GS.boss && !GS.boss.dead ? 1 : 0]);
    }
    if (GS.state === 'travel' || GS.state === 'over' || GS.state === 'won' || (GS.nightDone && !GS.P.ride)) break;
  }
  F.off = F.sim - F.now();
  F.sim = null;
  return o;
};

// ---- ready when the game is: its menu is up and everything it plays with has come in
(async () => {
  const b = q('.go');
  for (;;) {
    const p = gearProgress();
    if (GS.glDead || !gl) {
      q('.why').textContent = 'This browser can’t draw the game (no WebGL2), so there is nothing to measure.';
      return;
    }
    if (GS.booted && !p.pend && fig3dOn()) break;
    b.textContent = GS.booted && p.size ? `Loading ${Math.floor((p.got / p.size) * 100)}%` : 'Loading';
    await wait(200);
  }
  tq = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (card().soft)
    q('.why').textContent =
      'Your browser isn’t using the graphics card. Turn on “graphics acceleration” in its settings and restart it before you run this.';
  b.disabled = false;
  b.textContent = 'Start the test';
  b.addEventListener('click', () => run(), { once: true });
  q('.stop').addEventListener('click', () => (stop = true));
  q('.copy').addEventListener('click', async e => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(R));
      e.target.textContent = 'Copied';
    } catch {
      e.target.textContent = 'Couldn’t copy';
    }
  });
  F.ready = true;
  if (window.claude && window.claude.use) db = await window.claude.use('db');
})();
