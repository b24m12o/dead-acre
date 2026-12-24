/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Shared test plumbing: a browser that renders WebGL in software, a small local web server, and a copy
// of the one-file build with test hooks in it.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, renameSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { chromium } from 'playwright';
import { ROOT, bundle } from '../../tools/lib/source.mjs';

export { ROOT };
export const browser = () =>
  chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined, // a machine whose browser download is blocked can point at its own
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
export function check(ok, msg) {
  if (!ok) throw new Error(msg);
}

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.avif': 'image/avif',
  '.bin': 'application/octet-stream',
};
// serves a folder with open cross-origin access, like the CDN does (on any free port: srv.address().port)
export function serve(dir, port = 0) {
  const srv = createServer((req, res) => {
    const p = join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(dir) || !existsSync(p) || !statSync(p).isFile()) {
      res.writeHead(404, { 'Access-Control-Allow-Origin': '*' });
      return res.end();
    }
    res.writeHead(200, {
      'Content-Type': TYPES[extname(p)] || 'application/octet-stream',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(readFileSync(p));
  });
  return new Promise(ok => srv.listen(port, '127.0.0.1', () => ok(srv)));
}

// the one-file build, with the game bundled from tests/lib/entry.js so tests can reach inside it. Made once, and put in
// place whole: written straight over the old one, it pulled the page out from under any other run still loading it,
// which then sat at a loading screen that never ended
let page = null;
export const testPage = () => (page ??= makePage());
async function makePage() {
  const html = readFileSync(join(ROOT, 'build/the-first-dead.html'), 'utf8');
  const k = html.lastIndexOf('<script>\n');
  check(k > 0, 'build/the-first-dead.html not found or not built: run the build first');
  const game = await bundle({ entry: 'tests/lib/entry.js' }),
    to = join(ROOT, 'build/test.html'),
    tmp = `${to}.${process.pid}`;
  writeFileSync(tmp, html.slice(0, k) + '<script>\n' + game + '</script>\n');
  renameSync(tmp, to);
  return to;
}
// The test runner (run.mjs) hands each test a browser with a seed on it (b.seed): the game's chance is drawn from it, so
// a run that fails can be run again just as it was. The tools that open the game have none, and play as players do
const hash = s => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const SEEDED = `{ let s = 1; window.__seed = n => { s = n >>> 0; };
  Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }`;
// A game stepped by hand has its own clock too, once it's up: it goes by the game's time, not by how quick the machine is
// (the game asks it how long since it last grunted, or tried a door; on the real clock, two runs from one seed part
// ways at the first grunt). A test that times the machine itself asks __now()
const CLOCK = `{ const real = performance.now.bind(performance); let t = 1e6, g = 0; window.__now = real;
  window.__clock = time => { window.__clock = null; performance.now = () => { const n = time(); if (n > g) t += (n - g) * 1000; g = n; return (t += 0.02); };
    window.__later = ms => (t += ms); }; }`;
// Nothing is put on the screen: every call up to the drawing itself is made, but the software graphics card, which
// takes most of a test's time, isn't asked to fill in the pixels or handed the pictures to do it with, nor the browser to put the page together (it is
// see-through: everything on it still has its place and its words). Reading them back would then prove nothing, so a
// test that does (read()) is stopped and told to ask for them (draw: true)
const UNDRAWN = `new MutationObserver((_, o) => {
    if (!document.head) return;
    o.disconnect();
    document.head.append(Object.assign(document.createElement('style'), { textContent: 'html { opacity: 0 !important; }' }));
  }).observe(document, { childList: true, subtree: true });
  { const G = WebGL2RenderingContext.prototype;
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'generateMipmap']) G[k] = function () {};
  for (const k of ['texImage2D', 'texSubImage2D']) { const up = G[k]; G[k] = function (...a) { if (!(a[a.length - 1] instanceof HTMLElement)) up.apply(this, a); }; }
  const rd = G.readPixels; G.readPixels = function (...a) {
    if (/eval at/.test((new Error().stack.split('\\n')[2]))) throw new Error('this test reads pixels: open the game with draw: true');
    return rd.apply(this, a); }; }`;
// The buildings' walls and roofs are painted without the fine grain in their brick and plaster (render/masonry.js: noise
// upon noise, a sine for every step of it). Painting them was nearly all of the time a map took on GitHub's machines, 14
// seconds for each, and is under 2 without it. All else is as it is; a test of the walls has them in full (walls: true)
const SMOOTH = `{ const P = WebGL2RenderingContext.prototype, src = P.shaderSource, even = f => new RegExp('float ' + f + '\\\\(vec2 p\\\\)\\\\{.*');
  P.shaderSource = function (sh, s) {
    if (s.includes('vec3 brickCol(')) {
      const to = ['vn', 'fb'].reduce((t, f) => t.replace(even(f), 'float ' + f + '(vec2 p){ return 0.5; }'), s);
      if (to.split('return 0.5;').length !== 3) throw new Error('the walls no longer have the noise this takes out of them (tests/lib/harness.mjs)');
      s = to;
    }
    return src.call(this, sh, s); }; }`;
// opens the game at its menu; ev(code) runs code inside the game's own scope.
// noFrames: the game's own frames don't run, the test steps it by hand. Under the runner such a game isn't drawn
// either, unless the test asks for it (draw: true) because it looks at the picture. draw: false with its frames
// running: they come as they would on a player's machine, not as slowly as software can draw them
export async function openGame(b, { noFrames = false, draw = !noFrames, walls = false } = {}) {
  const pg = await b.newPage({ viewport: { width: 1132, height: 692 } }),
    errs = [],
    seeded = b.seed !== undefined;
  pg.setDefaultTimeout(3600000);
  pg.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
  if (noFrames) await pg.addInitScript('window.requestAnimationFrame = () => 0;');
  if (seeded) await pg.addInitScript(SEEDED);
  if (seeded && noFrames) await pg.addInitScript(CLOCK);
  if (seeded && !draw && !(noFrames && b.draw)) await pg.addInitScript(UNDRAWN);
  if (seeded && !walls && !b.draw) await pg.addInitScript(SMOOTH);
  await pg.goto('file://' + (await testPage()));
  await pg.waitForSelector('#menu:not([hidden])', { timeout: 600000 });
  // each step draws its chance afresh from the seed and its own code: how long the page took to load, or how often it
  // was asked if it was ready, changes nothing after it
  const nth = new Map();
  const ev = code => {
    if (!seeded) return pg.evaluate(c => globalThis.__eval(c), code);
    const n = nth.get(code) || 0;
    nth.set(code, n + 1);
    return pg.evaluate(
      ([c, s]) => (globalThis.__seed(s), globalThis.__later?.(1000), globalThis.__eval(c)),
      [code, hash(`${b.seed} ${n} ${code}`)]
    );
  };
  await ev(readFileSync(join(ROOT, 'tests/lib/hooks.js'), 'utf8') + ';1');
  if (seeded && noFrames) await ev('__clock(() => GS.time || 0), 1');
  if (b.cover) await record(b, pg);
  return { pg, errs, ev };
}
// which of the game's functions run from here till the page is shut (run.mjs --map): each as its place in the bundle,
// handed to b.cover. What only ran while the game loaded is not among them
async function record(b, pg) {
  const cdp = await pg.context().newCDPSession(pg),
    close = pg.close.bind(pg);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
  await cdp.send('Profiler.takePreciseCoverage'); // (counts from nought)
  pg.close = async () => {
    const { result } = await cdp.send('Profiler.takePreciseCoverage'),
      game = result.reduce((a, s) => (end(s) > end(a) ? s : a)); // (the page's great script, of them all)
    for (const f of game.functions) if (f.functionName !== '' || f.ranges[0].startOffset) for (const r of f.ranges) if (r.count) b.cover(r.startOffset); // prettier-ignore
    return close();
  };
}
const end = s => Math.max(0, ...s.functions.map(f => f.ranges[0].endOffset));
