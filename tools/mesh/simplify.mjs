/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Fewer triangles for a rigid thing (a gun, a car, a lamp post), the same look: a surface cut on a grid has as many on
// a flat side as round a bolt. Corners are drawn together, each onto a neighbour, the cheapest first, for as long as
// the shape stays within `err` of what it was (its own units), what it is and its colour stay put, and nothing folds
// over. (Garland and Heckbert's quadrics, each corner kept where it was or gone: so what's left keeps its normal,
// colour and shade.)
export function simplify({ pos, nrm, ao, reg, col, part, idx }, err) {
  const nv = pos.length / 3,
    Q = new Float64Array(nv * 10),
    tris = [];
  for (let i = 0; i < idx.length; i += 3) tris.push([idx[i], idx[i + 1], idx[i + 2]]);
  const P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]],
    cross = (a, b, c) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    },
    at = Array.from({ length: nv }, () => new Set()),
    alive = new Uint8Array(tris.length).fill(1),
    gone = new Uint8Array(nv),
    ver = new Uint32Array(nv);
  const plane = (n, d, w, i) => {
    const [a, b, c] = n,
      q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
    for (let k = 0; k < 10; k++) Q[i * 10 + k] += q[k] * w;
  };
  tris.forEach((t, k) => {
    const n = cross(...t.map(P)),
      l = Math.hypot(...n);
    for (const i of t) at[i].add(k);
    if (l < 1e-9) return;
    const u = n.map(x => x / l),
      p = P(t[0]),
      d = -(u[0] * p[0] + u[1] * p[1] + u[2] * p[2]);
    for (const i of t) plane(u, d, 1, i);
  });
  // an edge with one face (or more than two) is the rim of an open piece: its corners stay
  const ec = new Map(),
    ek = (a, b) => (a < b ? a * nv + b : b * nv + a);
  for (const t of tris)
    for (let k = 0; k < 3; k++) ec.set(ek(t[k], t[(k + 1) % 3]), (ec.get(ek(t[k], t[(k + 1) % 3])) || 0) + 1);
  const rim = new Uint8Array(nv);
  for (const [k, c] of ec) if (c !== 2) rim[Math.floor(k / nv)] = rim[k % nv] = 1;
  const rgb = i => [((col[i] >> 11) & 31) / 31, ((col[i] >> 5) & 63) / 63, (col[i] & 31) / 31];
  // so do the corners along the edge of what's painted on it (a label, a letter, the line of a window)
  for (const t of tris)
    for (let k = 0; k < 3; k++) {
      const a = t[k],
        b = t[(k + 1) % 3];
      if (rim[a] && rim[b]) continue;
      let far = reg[a] !== reg[b];
      if (!far && reg[a] === 99) {
        const p = rgb(a),
          q = rgb(b);
        far = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.2;
      }
      if (far) rim[a] = rim[b] = 1;
    }
  const E2 = err * err;
  // what it costs to draw corner a onto corner b
  const cost = (a, b) => {
    if (rim[a] || reg[a] !== reg[b] || part[a] !== part[b]) return Infinity;
    const [x, y, z] = P(b),
      o = a * 10,
      q =
        Q[o] * x * x +
        2 * Q[o + 1] * x * y +
        2 * Q[o + 2] * x * z +
        2 * Q[o + 3] * x +
        Q[o + 4] * y * y +
        2 * Q[o + 5] * y * z +
        2 * Q[o + 6] * y +
        Q[o + 7] * z * z +
        2 * Q[o + 8] * z +
        Q[o + 9];
    let c = Math.max(0, q);
    const dn = 1 - (nrm[a * 3] * nrm[b * 3] + nrm[a * 3 + 1] * nrm[b * 3 + 1] + nrm[a * 3 + 2] * nrm[b * 3 + 2]);
    c += dn * E2 * 5 + ((ao[a] - ao[b]) * err * 3) ** 2;
    if (reg[a] === 99) {
      const p = rgb(a),
        r = rgb(b);
      c += ((p[0] - r[0]) ** 2 + (p[1] - r[1]) ** 2 + (p[2] - r[2]) ** 2) * E2 * 45;
    }
    return c;
  };
  // a heap of [cost, a, b, version of a, version of b]
  const H = [],
    push = e => {
      let i = H.push(e) - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (H[p][0] <= e[0]) break;
        H[i] = H[p];
        i = p;
      }
      H[i] = e;
    },
    pop = () => {
      const top = H[0],
        e = H.pop();
      if (H.length) {
        let i = 0;
        for (;;) {
          let c = i * 2 + 1;
          if (c >= H.length) break;
          if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++;
          if (H[c][0] >= e[0]) break;
          H[i] = H[c];
          i = c;
        }
        H[i] = e;
      }
      return top;
    };
  const near = a => {
      const s = new Set();
      for (const k of at[a]) for (const i of tris[k]) if (i !== a) s.add(i);
      return s;
    },
    offer = a => {
      for (const b of near(a)) {
        const c = cost(a, b);
        if (c < E2) push([c, a, b, ver[a], ver[b]]);
      }
    };
  for (let i = 0; i < nv; i++) offer(i);
  while (H.length) {
    const [, a, b, va, vb] = pop();
    if (gone[a] || gone[b] || ver[a] !== va || ver[b] !== vb) continue;
    const na = near(a),
      nb = near(b);
    let shared = 0;
    for (const i of na) if (nb.has(i)) shared++;
    if (shared !== 2) continue; // (it would pinch the surface)
    let ok = true;
    for (const k of at[a]) {
      const t = tris[k];
      if (t.includes(b)) continue;
      const n0 = cross(...t.map(P)),
        n1 = cross(...t.map(i => P(i === a ? b : i))),
        l0 = Math.hypot(...n0),
        l1 = Math.hypot(...n1);
      if (l1 < 1e-7 || (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2]) / (l0 * l1 + 1e-12) < 0.5) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    for (const k of [...at[a]]) {
      const t = tris[k];
      if (t.includes(b)) {
        alive[k] = 0;
        for (const i of t) at[i].delete(k);
      } else {
        t[t.indexOf(a)] = b;
        at[b].add(k);
      }
    }
    at[a].clear();
    gone[a] = 1;
    for (let k = 0; k < 10; k++) Q[b * 10 + k] += Q[a * 10 + k];
    ver[b]++;
    offer(b);
    for (const i of near(b)) {
      const c = cost(i, b);
      if (c < E2) push([c, i, b, ver[i], ver[b]]);
    }
  }
  const map = new Int32Array(nv).fill(-1),
    keep = [],
    out = [];
  tris.forEach((t, k) => {
    if (!alive[k]) return;
    for (const i of t) {
      if (map[i] < 0) map[i] = keep.push(i) - 1;
      out.push(map[i]);
    }
  });
  const pick = (A, n) => {
    const B = new A.constructor(keep.length * n);
    keep.forEach((i, j) => {
      for (let k = 0; k < n; k++) B[j * n + k] = A[i * n + k];
    });
    return B;
  };
  return {
    pos: pick(pos, 3),
    nrm: pick(nrm, 3),
    ao: pick(ao, 1),
    reg: pick(reg, 1),
    col: pick(col, 1),
    part: pick(part, 1),
    keep,
    idx: new Uint32Array(out),
  };
}
