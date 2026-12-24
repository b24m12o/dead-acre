/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The asset pack. dist/game.js keeps its heavy pieces out of the script: the 3D pictures, the radio voices, the
// recorded sounds and the band's instruments come from assets/ next to it, listed in pack.json, and each part of the
// game takes over its piece as it arrives. The one-file version has them all built in (window.__DA_DATA). If the
// pack can't be reached the game still starts, with painted characters, synth sounds and a radio of clicks and static.
import { GS } from './gs.js';
import { SBV, gunHD } from '../audio/audio.js';
import { MSN, loadMusic } from '../audio/music.js';
import { BAKE } from '../render/bake.js';
import { meshArrived } from '../render/fig3d.js';

// what arrived: the pack's version, the 3D pictures (bake), and which of the sound sets came in
export const PACK = {
  v: null,
  bake: window.__DA_DATA ? window.__DA_DATA.bake : undefined,
  ground: window.__DA_DATA ? window.__DA_DATA.ground : undefined, // the ground's surfaces (render/ground.js)
  gun: false,
  mus: false,
  vox: false,
  vox2: false,
  err: '',
  parts: {}, // each download: { size, got, done } (done whether it arrived or failed), for the loading bars
};
const GEAR = ['mesh', 'gun', 'vox', 'mus'];
// how what a night needs is coming along (the 3D figures, the guns, your voice and the radio's, the band): bytes in, bytes
// in all, and whether any is still on its way
export function gearProgress() {
  let got = 0,
    size = 0,
    pend = false;
  for (const k of GEAR) {
    const q = PACK.parts[k];
    if (!q) continue;
    got += Math.min(q.got, q.size);
    size += q.size;
    if (!q.done) pend = true;
  }
  return { got, size, pend };
}
// where assets/ is: next to dist/game.js, which records its own address in window.__DA_BASE. Empty in the one-file version
const ASSET_URL = window.__DA_BASE ? window.__DA_BASE.replace(/dist\/$/, 'assets/') : '';
// a heavy file at the commit that first had it (tools/at.mjs), when the game is served from jsDelivr by commit: the
// same bytes every release since, at an address the CDN and the browser already hold. Anything else: next to the game
const AT = window.__DA_AT || {},
  BY_SHA = /(cdn\.jsdelivr\.net\/gh\/[^/@]+\/[^/@]+@)([0-9a-f]{40})\//;
export const assetUrl = (f, base = ASSET_URL, at = AT) =>
  at[f] && BY_SHA.test(base) ? base.replace(BY_SHA, `$1${at[f]}/`) + f : base + f;
// a picture from the pack, on its way
export const picture = src => {
  const p = new Promise((ok, no) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => ok(im);
    im.onerror = no;
    im.src = src;
    setTimeout(no, 60000);
  });
  p.catch(() => {}); // (whoever waits for it hears of it)
  return p;
};
// a download that counts its bytes as they come in (from the commit that first had it; failing that, next to the game)
async function get(f, how, ms, part) {
  const c = new AbortController(),
    t = setTimeout(() => c.abort(), ms);
  try {
    let r = null;
    if (assetUrl(f) !== ASSET_URL + f)
      try {
        r = await fetch(assetUrl(f), { signal: c.signal, mode: 'cors' });
        if (!r.ok) r = null;
      } catch (e) {
        if (c.signal.aborted) throw e;
        r = null;
      }
    if (!r) r = await fetch(ASSET_URL + f, { signal: c.signal, mode: 'cors' });
    if (!r.ok) throw new Error(f + ' ' + r.status);
    if (how === 'json' || !part || !r.body || !r.body.getReader) return await r[how]();
    const rd = r.body.getReader(),
      chunks = [];
    let n = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      chunks.push(value);
      n += value.length;
      part.got = n;
    }
    const out = new Uint8Array(n);
    let o = 0;
    for (const ch of chunks) {
      out.set(ch, o);
      o += ch.length;
    }
    return out.buffer;
  } finally {
    clearTimeout(t);
    if (part) part.done = true;
  }
}
// the meshes come gzipped (tools/mesh/build.mjs): unzipped here, as the browser can
const unzip = async b => {
  const h = new Uint8Array(b, 0, 2);
  if (h[0] !== 0x1f || h[1] !== 0x8b) return b;
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
};
const listSize = (list, io = 1) => list.reduce((m, e) => Math.max(m, e[io] + e[io + 1]), 0); // io: where each entry keeps its offset (its length follows)
export async function assetsPrep(step) {
  if (!ASSET_URL) return;
  step('Bringing in the convoy’s gear…', 0.03);
  try {
    const j = await get('pack.json', 'json', 12000);
    PACK.v = j.v;
    // the 3D art and the ground first, on their own, so the menu comes up as soon as it can; the rest follows behind
    const ground = [];
    if (j.ground) {
      PACK.ground = { pos: j.ground.pos, px: j.ground.px };
      for (const k of ['m', 'h', 't', 'n']) ground.push((PACK.ground[k] = picture(assetUrl(j.ground[k]))));
    }
    const A = (PACK.parts.artA = { size: j.bake.an || 732000, got: 0, done: false }),
      H = (PACK.parts.artH = { size: j.bake.hn || 122000, got: 0, done: false }),
      tick = setInterval(() => {
        const g = Math.min(A.got, A.size) + Math.min(H.got, H.size),
          n = A.size + H.size;
        step(
          `Bringing in the 3D art · ${(g / 1048576).toFixed(1)} of ${(n / 1048576).toFixed(1)} MB`,
          0.05 + 0.7 * (g / n)
        );
      }, 120);
    let a = assetUrl(j.bake.a),
      h = assetUrl(j.bake.h);
    try {
      const [ab, hb] = await Promise.all([
        get(j.bake.a, 'arrayBuffer', 60000, A),
        get(j.bake.h, 'arrayBuffer', 60000, H),
      ]);
      a = URL.createObjectURL(new Blob([ab], { type: 'image/avif' }));
      h = URL.createObjectURL(new Blob([hb], { type: 'image/avif' }));
    } catch (e) {
      console.warn('The First Dead: the 3D art came in slowly; trying it directly', e);
    } finally {
      clearInterval(tick);
    }
    PACK.bake = { key: j.bake.key, hs: j.bake.hs, pos: j.bake.pos, a, h };
    // what a night needs comes in once those are down (it doesn't hold up the menu): Start waits for it (ui/loading.js)
    const calm = Promise.allSettled(ground),
      later = [];
    if (j.mesh) {
      const q = (PACK.parts.mesh = { size: j.mesh.n || 7400000, got: 0, done: false });
      later.push(
        calm
          .then(() => get(j.mesh.file, 'arrayBuffer', 300000, q)) // big (the cars at their full detail): it has its time
          .then(b => {
            q.done = false; // (down, but not on the graphics card yet)
            return unzip(b);
          })
          .then(meshArrived)
          .catch(e => console.warn('The First Dead: no 3D figures this time, the pictures stand in', e))
          .finally(() => (q.done = true))
      ); // the 3D figures' meshes
    }
    const sound = (k, ms, take, why, after = calm) => {
      if (!j[k]) return;
      const q = (PACK.parts[k] = { size: listSize(j[k].list, k.startsWith('vox') ? 3 : 1), got: 0, done: false });
      later.push(
        after
          .then(() => get(j[k].file, 'arrayBuffer', ms, q))
          .then(take)
          .catch(e => console.warn('The First Dead: ' + why, e))
      );
    };
    const voices = k => vb => {
      GS.VOX = GS.VOX.concat(j[k].list.map(([id, t, d, o, n, w]) => [id, t, d, vb.slice(o, o + n), w || 'R']));
      PACK[k] = true;
    };
    sound(
      'gun',
      120000,
      gb => {
        GS.GUNHD = j.gun.list.map(([n, o, l]) => [n, gb.slice(o, o + l)]);
        PACK.gun = true;
        gunHD();
      },
      'full-quality gun sounds unavailable, using the built-in ones'
    ); // the recorded gun set, swapped in as it arrives
    sound('vox', 150000, voices('vox'), 'no radio voices this time'); // your voice and Reyes on the radio; until they are in, the radio is clicks and static
    sound(
      'mus',
      180000,
      mb => {
        GS.MUSHD = j.mus.list.map(([n, o, l, ...x]) => [n, mb.slice(o, o + l), ...x]);
        PACK.mus = true;
        loadMusic();
      },
      'the recorded band is unavailable, playing the synth one'
    );
    // the voices nobody hears in the first minutes (your people, Dr. Hale, and Hawk, who comes on the radio on night 11),
    // behind everything else: nothing waits for them
    sound(
      'vox2',
      200000,
      voices('vox2'),
      'some of the voices are missing this time',
      Promise.allSettled(later.slice())
    );
  } catch (e) {
    PACK.err = String((e && e.message) || e);
    console.warn('The First Dead: the asset pack could not be reached, playing with the built-in basics', e);
  }
}

// runs once, in order with every other part's init, when the game starts (see src/index.js)
export function init() {
  if (window.__DA_DATA && window.__DA_DATA.mesh) {
    const b = atob(window.__DA_DATA.mesh),
      u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    unzip(u.buffer).then(meshArrived);
  } // the one-file version: the 3D figures' meshes are built in
  // type DA_STATUS() in the browser console to see where the art and sounds came from
  window.DA_STATUS = () => ({
    pack: ASSET_URL ? PACK.v || 'unreachable: ' + PACK.err : 'built in',
    art:
      BAKE.diag && BAKE.diag.on ? BAKE.diag.n + ' parts' : 'painted (' + ((BAKE.diag && BAKE.diag.why) || 'none') + ')',
    voices: GS.VOX.length,
    guns: Object.keys(SBV).length,
    band: MSN(),
    download: Object.fromEntries(
      Object.entries(PACK.parts).map(([k, q]) => [k, `${q.got}/${q.size}${q.done ? ' done' : ''}`])
    ),
  });
}
