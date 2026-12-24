/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Packs the 3D models for the download (src/render/meshpack.js unpacks them, byte for byte). First each model's triangles
// are put in the order a graphics card likes best (each new one reusing the corners just worked out: the same picture
// for about half the work per corner), and its corners in the order the triangles first ask for them.
import { gunzipSync, gzipSync } from 'node:zlib';
import { unpackMesh } from '../../src/render/meshpack.js';

// corners worked out per triangle, with the last n remembered: 3 the worst there is, about 0.6 the best
export function missRate(ix, n = 16) {
  const q = [];
  let miss = 0;
  for (const v of ix)
    if (!q.includes(v)) {
      miss++;
      q.push(v);
      if (q.length > n) q.shift();
    }
  return miss / (ix.length / 3);
}
// the triangles reordered (Forsyth's way: always the one whose corners score best, for being fresh in memory and for
// having few triangles left)
export function cacheOrder(ix, nv) {
  const N = 32,
    nt = ix.length / 3,
    left = new Int32Array(nv),
    start = new Int32Array(nv + 1);
  for (const v of ix) start[v + 1]++;
  for (let i = 0; i < nv; i++) start[i + 1] += start[i];
  const at = start.slice(),
    adj = new Int32Array(ix.length);
  for (let i = 0; i < ix.length; i++) adj[at[ix[i]]++] = (i / 3) | 0;
  for (let i = 0; i < nv; i++) left[i] = start[i + 1] - start[i];
  const pos = new Int32Array(nv).fill(-1),
    score = v =>
      left[v] ? (pos[v] < 0 ? 0 : pos[v] < 3 ? 0.75 : ((N - pos[v]) / (N - 3)) ** 1.5) + 2 / Math.sqrt(left[v]) : 0,
    vs = Float64Array.from({ length: nv }, (_, i) => score(i)),
    ts = t => vs[ix[t * 3]] + vs[ix[t * 3 + 1]] + vs[ix[t * 3 + 2]],
    done = new Uint8Array(nt),
    out = new Uint16Array(ix.length);
  let cache = [],
    scan = 0,
    best = -1;
  for (let n = 0; n < nt; n++) {
    if (best < 0) {
      while (done[scan]) scan++;
      best = scan;
    }
    const tri = [ix[best * 3], ix[best * 3 + 1], ix[best * 3 + 2]];
    out.set(tri, n * 3);
    done[best] = 1;
    for (const v of tri) left[v]--;
    const old = cache;
    cache = [...tri.filter((v, i) => tri.indexOf(v) === i), ...old.filter(v => !tri.includes(v))];
    for (const v of cache.splice(N)) {
      pos[v] = -1;
      vs[v] = score(v);
    }
    cache.forEach((v, i) => {
      pos[v] = i;
      vs[v] = score(v);
    });
    let bs = -1;
    best = -1;
    for (const v of cache)
      for (let i = start[v]; i < start[v + 1]; i++) {
        const t = adj[i];
        if (done[t]) continue;
        const s = ts(t);
        if (s > bs) {
          bs = s;
          best = t;
        }
      }
  }
  return out;
}
const zig = d => ((d << 1) ^ (d >> 31)) & 0xffff;
const s16 = d => (d << 16) >> 16;
// models: { name: { ...its header entry, vb (16 bytes a corner), ix (Uint16Array) } }
export function packMeshes(models) {
  const head = { v: 2, models: {} },
    parts = [];
  for (const [name, { vb, ix: ix0, ...m }] of Object.entries(models)) {
    const nv = vb.length / 16,
      ix1 = m.ord ? ix0 : cacheOrder(ix0, nv),
      map = new Int32Array(nv).fill(-1),
      ord = [],
      ix = new Uint16Array(ix1.length);
    ix1.forEach((v, i) => {
      if (map[v] < 0) map[v] = ord.push(v) - 1;
      ix[i] = map[v];
    });
    for (let v = 0; v < nv; v++) if (map[v] < 0) ord.push(v);
    for (let k = 0; k < 3; k++) {
      const b = Buffer.alloc(nv * 2);
      let p = 0;
      ord.forEach((v, i) => {
        const x = vb.readInt16LE(v * 16 + k * 2),
          d = zig(s16(x - p));
        p = x;
        b[i] = d & 255;
        b[nv + i] = d >> 8;
      });
      parts.push(b);
    }
    for (let k = 6; k < 16; k++) {
      const b = Buffer.alloc(nv);
      let p = 0;
      ord.forEach((v, i) => {
        b[i] = (vb[v * 16 + k] - p) & 255;
        p = vb[v * 16 + k];
      });
      parts.push(b);
    }
    const t = Buffer.alloc(ix.length * 2);
    let top = 0;
    ix.forEach((v, i) => {
      const d = top - v;
      if (!d) top++;
      t[i] = d & 255;
      t[ix.length + i] = d >> 8;
    });
    parts.push(t);
    const { vo: _v, io: _i, ...keep } = m;
    head.models[name] = { ...keep, nv, ni: ix.length, ord: 1 };
  }
  const hj = Buffer.from(JSON.stringify(head)),
    hl = Buffer.alloc(4);
  hl.writeUInt32LE(hj.length);
  return gzipSync(Buffer.concat([hl, hj, ...parts]), { level: 9 });
}
// the other way: { name: { ...entry, vb, ix } }, from the file (packed either way)
export function readMeshes(file) {
  const raw = gunzipSync(file),
    o = Buffer.from(unpackMesh(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))),
    hl = o.readUInt32LE(0),
    h = JSON.parse(o.subarray(4, 4 + hl).toString()),
    b = 4 + hl,
    out = {};
  for (const [n, m] of Object.entries(h.models)) {
    const at = o.byteOffset + b + m.io;
    out[n] = {
      ...m,
      vb: o.subarray(b + m.vo, b + m.vo + m.nv * 16),
      ix: new Uint16Array(o.buffer.slice(at, at + m.ni * 2)),
    };
  }
  return out;
}
