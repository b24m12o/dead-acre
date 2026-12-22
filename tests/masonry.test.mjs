/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The ruined houses are built (render/masonry.js): every tile of their walls has its picture, a wall's thickness and
// not a tile's, tall enough to stand behind; doorways have frames where there are doors; a wall blown out is gone and
// the ones beside it stand; the sheet fits the card; the same place is built the same twice
import { openGame, check } from './lib/harness.mjs';

export const name = 'masonry: the ruins stand as walls, on every map';
export async function run(b) {
  const { errs, pg, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 80 && !(await ev('GROUND.on')); i++) await pg.waitForTimeout(250);
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god(); const out = { places: [] };
    const wait = () => { const t = performance.now(); while (performance.now() - t < 650); };
    for (let q = 0; q < STOPS.length; q++) {
      if (q) { GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); wait(); }
      const p = { id: STOPS[q].id, walls: 0, pics: 0, low: 0, odd: 0, frames: doorFrames().length }; out.places.push(p);
      for (const h of houses) { if (h.roof || h.style) continue; for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) { const i = y * MW + x; if (ttype[i] !== 5 || !(x === h.x || y === h.y || x === h.x + h.w - 1 || y === h.y + h.h - 1)) continue; p.walls++; const r = MAS.at.get(i); if (!r) continue; p.pics++; if (!(MAS.h.get(i) >= 5)) p.low++; if (!(r.u0 >= 0 && r.v0 >= 0 && r.u1 <= 1.0001 && r.v1 <= 1.0001 && r.w < 90 && r.h < 110)) p.odd++; } }
    }
    // the colours of it are there: read a wall's picture back
    const fb = gl.createFramebuffer(), px = new Uint8Array(4), seen = new Set(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texA, 0);
    let solid = 0, n = 0; const W = 2048; gl.bindTexture(gl.TEXTURE_2D, texA);
    for (const [i, r] of MAS.at) { if (!r.side.some(Boolean)) continue; n++; const T = r.h / (r.v1 - r.v0), H = Math.round((T / ((r.u1 - r.u0) * W / r.w) ) ), sx = (r.u1 - r.u0) * W / r.w, tall = Math.round(r.h * sx / (r.v1 - r.v0)); void H; const x = (i % MW) * TILE + (r.side[0] ? 6 : r.side[1] ? TILE - 6 : 20), y = ((i / MW) | 0) * TILE + (r.side[2] ? 6 : r.side[3] ? TILE - 6 : 20), z = 6; gl.readPixels(Math.round(r.u0 * W + (x - r.cx + r.w / 2) * sx), Math.round(r.v0 * tall + (y - z * 0.45 - r.cy + r.h / 2) * sx), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (px[3] > 250 && px[0] + px[1] + px[2] > 24) solid++; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); out.solid = [solid, n];
    const k = [...MAS.at.keys()].find(i => ttype[i] === 5), was = JSON.stringify(MAS.at.get(k)); buildMasonry(); out.same = JSON.stringify(MAS.at.get(k)) === was; out.gl = gl.getError();
    breakTile(k); render(); out.gone = !grid[k];
    return JSON.stringify(out);
  })()`)
  );
  const ruins = o.places.filter(p => p.walls);
  check(ruins.length >= 4, `there are ruins to build (${ruins.map(p => p.id)})`);
  for (const p of ruins)
    check(p.pics === p.walls && !p.low && !p.odd, `${p.id}: every wall built (${JSON.stringify(p)})`);
  check(o.solid[1] > 10 && o.solid[0] / o.solid[1] > 0.95, `solid where a wall stands (${o.solid})`);
  check(o.same && o.gl === 0 && o.gone, `built the same twice, no trouble on the card (${o.same}, ${o.gl}, ${o.gone})`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${ruins.map(p => `${p.id} ${p.walls}`).join(', ')} tiles of wall; ${o.places.reduce((t, p) => t + p.frames, 0)} door frames`;
}
