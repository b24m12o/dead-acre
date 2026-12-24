/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// How things are drawn: every gun on the weapon wheel has its picture made from its own model, all in one piece and
// inside its frame; every piece of street furniture, and what the survivors wear on their heads, has its model; and a
// street full of all of it, knocked over and torn apart, comes out with nothing blown out to white or black.
import { check, openGame } from './lib/harness.mjs';

export const name = 'looks: gun pictures, street furniture, headgear, no broken pixels';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true, draw: true });
  for (let i = 0; i < 120 && !(await ev('fig3dOn() && !!FIG.models')); i++) await pg.waitForTimeout(250);
  const o = JSON.parse(
    await ev(`(() => { const out = {};
    GS.meta.tutDone = true; begin(); GS.queue = []; __god(); for (let i = 0; i < 20; i++) { update(1/60); tickWorld(1/60); } GS.enemies.length = 0;
    out.guns = WHEEL_SLOTS.filter(g => GUNS[g]).map(g => { const p = gunPic(g); if (!p) return [g, 0, 1];
      const c = document.createElement('canvas'); c.width = p.w; c.height = p.h; const x = c.getContext('2d'); x.drawImage(p.img, 0, 0); const d = x.getImageData(0, 0, p.w, p.h).data;
      let n = 0, edge = 0; for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) if (d[(j * p.w + i) * 4 + 3] > 40) { n++; if (!i || !j || i === p.w - 1 || j === p.h - 1) edge++; }
      return [g, +(n / (p.w * p.h)).toFixed(3), edge]; });
    out.miss = ['hydrant','bin','drum','burn','mailbox','news','bench','cone','tyre','dump','cart','coffin','tl0','tl1','shelter','gen','lamp','lamphead','stop'].filter(n => !pick3dOn('st_' + n)).concat(['helm','brim','cap','beanie','long'].filter(k => !FIG.models['hero+' + k]));
    // the lot in one street: standing, and down
    const P = GS.P; let i = 0; for (const k of ['hydrant','mailbox','trash','news','cone','cart','bench','tire','coffin','stop','tlight','bus']) for (const down of [false, true]) { GS.decor.push({ kind: k, tx: 0, ty: 0, x: P.x - 220 + (i % 8) * 60, y: P.y - 110 + (i / 8 | 0) * 70, a: k === 'tlight' ? 0 : i * 0.4, down, fa: i, ph: 0 }); i++; }
    for (let j = 0; j < 10; j++) { const e = makeEnemy(['skitter','beetle','hopper','hound','mini'][j % 5], P.x - 180 + j * 40, P.y + 100); e.emerge = 1; e.sv = 1; if (j > 6) e.half = true; }
    render(); render();
    const g = gl, w = 480, h = 270, px = new Uint8Array(w * h * 4); g.bindFramebuffer(g.FRAMEBUFFER, null); render(); g.readPixels((g.drawingBufferWidth - w) / 2 | 0, (g.drawingBufferHeight - h) / 2 | 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px);
    let white = 0, black = 0; for (let k = 0; k < px.length; k += 4) { const s = px[k] + px[k + 1] + px[k + 2]; if (s > 750) white++; if (s === 0) black++; }
    out.white = white / (w * h); out.black = black / (w * h); out.err = g.getError();
    return JSON.stringify(out); })()`)
  );
  check(!errs.length, 'errors: ' + errs.slice(0, 2).join(' | '));
  for (const [g, n, e] of o.guns)
    check(n > 0.12 && n < 0.9 && !e, `the ${g}'s picture: ${n} of its frame filled, ${e} pixels cut off at its edge`);
  check(!o.miss.length, 'no model for: ' + o.miss.join(', '));
  check(o.white < 0.03, `blown out to white: ${(o.white * 100).toFixed(1)}% of the view`);
  check(o.black < 0.05, `gone to black: ${(o.black * 100).toFixed(1)}% of the view`);
  check(o.err === 0, 'WebGL error ' + o.err);
  await pg.close();
  return `${o.guns.length} guns pictured from their models; ${(o.white * 100).toFixed(2)}% white, ${(o.black * 100).toFixed(2)}% black with everything on the street`;
}
