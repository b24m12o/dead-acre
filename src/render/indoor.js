/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Where it's indoors: a small picture of the map, two texels a tile, white under the roofs of the building with a
// dawn of its own (world/buildings.js) and black everywhere else. The composite (render/post.js) takes the moon and
// the sky's fill out where it's white, so inside you see by the lamps, the fires and your own flashlight; filtered,
// it fades off over half a tile past the walls, like the shade of the eaves. Each room only as its roof lifts
// (render/decor.js): a roof still on is lit by the sky like any other.
import { gl } from './gl.js';
import { MH, MW } from '../world/map.js';
import { INSIDE } from '../world/buildings.js';

const K = 2;
let tex = null,
  made = undefined;
export function indoorTex() {
  if (!tex) {
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  let dirty = made !== INSIDE;
  if (INSIDE)
    for (const r of INSIDE.rooms) {
      const v = Math.round(255 * (1 - Math.min(1, r.house.fade ?? 1)));
      if (Math.abs(v - (r.dk ?? -99)) > 2) {
        r.dk = v;
        dirty = true;
      }
    }
  if (dirty) {
    made = INSIDE;
    const w = MW * K,
      h = MH * K,
      px = new Uint8Array(w * h);
    if (INSIDE)
      for (const r of INSIDE.rooms)
        for (let j = r.y * K; j < (r.y + r.h) * K; j++)
          for (let i = r.x * K; i < (r.x + r.w) * K; i++) px[j * w + i] = Math.max(px[j * w + i], r.dk);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, px);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }
  return tex;
}
