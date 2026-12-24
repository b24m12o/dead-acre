/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How the 3D models travel (assets/mesh.*.bin): the same numbers the graphics card gets, set out so they pack small.
// Each model's corners one property at a time (all the x, then all the y...), each as its difference from the corner
// before, low bytes apart from high ones; its triangles as how far back each corner was last seen. Nothing is rounded or
// left out: unpackMesh gives back the 16 bytes a corner and the 16-bit triangles fig3d.js reads, byte for byte, at 7 MB
// to download instead of 13. tools/mesh/meshpack.mjs packs them. No imports here: the tool reads this file too.
// buf: [header length, header (JSON, v 2), the streams, model after model in the header's order]
export function unpackMesh(buf) {
  const dv = new DataView(buf),
    hl = dv.getUint32(0, true),
    head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  if (head.v !== 2) return buf; // (as they were before)
  const models = Object.values(head.models);
  let size = 0;
  for (const m of models) {
    m.vo = size;
    m.io = size + m.nv * 16;
    size = (m.io + m.ni * 2 + 3) & ~3;
  }
  head.v = 1;
  let hj = JSON.stringify(head);
  hj += ' '.repeat((4 - ((4 + hj.length) % 4)) % 4); // (its text is plain ASCII: a character is a byte)
  const out = new ArrayBuffer(4 + hj.length + size),
    u8 = new Uint8Array(out),
    base = 4 + hj.length,
    src = new Uint8Array(buf);
  new DataView(out).setUint32(0, hj.length, true);
  u8.set(new TextEncoder().encode(hj), 4);
  let p = 4 + hl;
  for (const { vo, io, nv, ni } of models) {
    const v = base + vo,
      s16 = new Int16Array(out, v, nv * 8),
      ix = new Uint16Array(out, base + io, ni);
    for (let k = 0; k < 3; k++) {
      let x = 0;
      for (let i = 0; i < nv; i++) {
        const d = src[p + i] | (src[p + nv + i] << 8);
        x += (d >>> 1) ^ -(d & 1);
        s16[i * 8 + k] = x;
      }
      p += nv * 2;
    }
    for (let k = 6; k < 16; k++) {
      let x = 0;
      for (let i = 0, o = v + k; i < nv; i++, o += 16) u8[o] = x = (x + src[p + i]) & 255;
      p += nv;
    }
    let top = 0;
    for (let i = 0; i < ni; i++) {
      const d = src[p + i] | (src[p + ni + i] << 8);
      ix[i] = top - d;
      if (!d) top++;
    }
    p += ni * 2;
  }
  return out;
}
