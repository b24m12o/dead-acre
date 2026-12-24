/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The ruined houses are built (render/masonry.js): every tile of their walls has its picture, a wall's thickness and
// not a tile's, tall enough to stand behind; doorways have frames where there are doors; a wall blown out is gone and
// the ones beside it stand; the sheet fits the card; the same place is built the same twice. The ones with their roofs on
// (render/houses.js) are whole: every wall and every roof has its picture, every room is a kind of building it can be, a
// lit window is one that's there, each place has its name up, and a roof lifts off the room you're in and no other
import { openGame, check } from './lib/harness.mjs';

export const name = 'masonry: the ruins stand as walls and the rest have their roofs, on every map';
export async function run(b) {
  const { errs, pg, ev } = await openGame(b, { noFrames: true, draw: true, walls: true });
  for (let i = 0; i < 80 && !(await ev('GROUND.on')); i++) await pg.waitForTimeout(250);
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god(); const out = { places: [] };
    const wait = () => { GS.luOpenT = 0; };
    // (it's the last place's pictures that are read back: at the others every call to paint them is still made, for
    // nothing: no corners to draw)
    const nil = { drawArrays: 2, drawElements: 1, drawArraysInstanced: 2, drawElementsInstanced: 1 };
    for (const f in nil) { const was = gl[f].bind(gl); gl[f] = (...a) => { a[nil[f]] = 0; was(...a); }; }
    for (let q = 0; q < STOPS.length; q++) {
      if (q === STOPS.length - 1) for (const f in nil) delete gl[f];
      if (q) { GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); wait(); }
      const p = { id: STOPS[q].id, walls: 0, pics: 0, low: 0, odd: 0, frames: doorFrames().length, up: 0, bare: 0, roofs: 0, noroof: 0, dim: 0, words: 0, sheets: [WALLS.h, ROOFS.h || 0] }; out.places.push(p);
      for (const h of houses) { if (!h.roof) continue; p.roofs++; const f = MAS.roof.get(h); if (!f || !(f.w >= h.w * TILE - 42 && f.h >= h.h * TILE - 42)) p.noroof++; if (signsOf(h).length) p.words++; for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) { const i = y * MW + x; if (ttype[i] !== 5) continue; p.up++; if (!MAS.at.get(i)) p.bare++; } }
      for (const w of windows) if (roofedAt(w.i % MW, (w.i / MW) | 0) && !MAS.win.get(w.i)) p.dim++;
      if (p.id === 'clinic') { const [a, b] = houses.filter(o => kindOf(o) === 'clinic'); GS.P.x = (a.x + a.w / 2) * TILE; GS.P.y = (a.y + a.h / 2) * TILE; updateCamera(9); GS.camX = GS.P.x - viewW / 2; GS.camY = GS.P.y - viewH / 2; for (let k = 0; k < 24; k++) render(); out.lift = [a.fade, b.fade]; }
      for (const h of houses) { if (h.roof) continue; for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) { const i = y * MW + x; if (ttype[i] !== 5 || !(x === h.x || y === h.y || x === h.x + h.w - 1 || y === h.y + h.h - 1)) continue; p.walls++; const r = MAS.at.get(i); if (!r) continue; p.pics++; if (!(MAS.h.get(i) >= 5)) p.low++; if (!(r.u0 >= 0 && r.v0 >= 0 && r.u1 <= 1.0001 && r.v1 <= 1.0001 && r.w < 90 && r.h < 110)) p.odd++; } }
    }
    // the colours of it are there: read a wall's picture back
    const fb = gl.createFramebuffer(), px = new Uint8Array(4), seen = new Set(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, WALLS.a, 0);
    let solid = 0, n = 0; const W = 2048; gl.bindTexture(gl.TEXTURE_2D, WALLS.a);
    for (const [i, r] of MAS.at) { if (!r.side) continue; n++; const T = r.h / (r.v1 - r.v0), H = Math.round((T / ((r.u1 - r.u0) * W / r.w) ) ), sx = (r.u1 - r.u0) * W / r.w, tall = Math.round(r.h * sx / (r.v1 - r.v0)); void H; const x = (i % MW) * TILE + (r.side[0] ? 6 : r.side[1] ? TILE - 6 : 20), y = ((i / MW) | 0) * TILE + (r.side[2] ? 6 : r.side[3] ? TILE - 6 : 20), z = 6; gl.readPixels(Math.round(r.u0 * W + (x - r.cx + r.w / 2) * sx), Math.round(r.v0 * tall + (y - z * 0.45 - r.cy + r.h / 2) * sx), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (px[3] > 250 && px[0] + px[1] + px[2] > 24) solid++; }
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
  for (const p of o.places) {
    check(p.roofs > 0 && !p.noroof && !p.bare && !p.dim, `${p.id}: every building whole (${JSON.stringify(p)})`);
    check(
      p.sheets.every(h => h <= 4096),
      `${p.id}: the sheets fit (${p.sheets})`
    );
  }
  for (const id of ['clinic', 'gas', 'motel', 'quarry', 'bridge', 'hospital'])
    check((o.places.find(p => p.id === id) || {}).words > 0, `${id} has its name up`);
  check(o.lift && o.lift[0] < 0.2 && o.lift[1] > 0.9, `the roof lifts off your room only (${o.lift})`);
  check(o.solid[1] > 10 && o.solid[0] / o.solid[1] > 0.95, `solid where a wall stands (${o.solid})`);
  check(o.same && o.gl === 0 && o.gone, `built the same twice, no trouble on the card (${o.same}, ${o.gl}, ${o.gone})`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${ruins.map(p => `${p.id} ${p.walls}`).join(', ')} tiles of ruined wall; ${o.places.reduce((t, p) => t + p.roofs, 0)} roofs on; ${o.places.reduce((t, p) => t + p.frames, 0)} door frames`;
}
