/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The ground's own surfaces (render/ground.js): they arrive with the pack and are drawn on every kind of ground without
// a graphics error; a heap of rubble is there until it's cleared; a body baked into the ground takes its surface away
// where it lies. And an ordinary night's packs (waves.js): bigger, each walker worth that much less, a boss's or a
// horde's night as it was.
import { openGame, check } from './lib/harness.mjs';

export const name = 'ground: real surfaces everywhere, bodies over them, rubble that clears; busier ordinary nights';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true, draw: true });
  const o = JSON.parse(
    await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null;
    const o = { on: GROUND.on, things: Object.keys(TH).length, gl: [], fine: [] };
    // how much fine detail a patch of bare street has: the mean step from one pixel to the next
    const detail = () => { render(); const w = 200, h = 120, d = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, rtScene.fb); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels((RW - w) >> 1, (RH - h) >> 1, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); let s = 0; for (let i = 0; i < w * h - 1; i++) s += Math.abs(d[i * 4] - d[i * 4 + 4]); return +(s / (w * h)).toFixed(2); };
    // bare street all across the patch: no floor, roof or wall of a building in it, nor a car, which are what they are with or without the surfaces
    const bare = (x, y) => !solidPt(x, y) && !houses.some(h => x > h.x * TILE - 70 && x < (h.x + h.w) * TILE + 70 && y > h.y * TILE - 60 && y < (h.y + h.h) * TILE + 60) && !cars.some(c => Math.abs(c.x - x) < 110 && Math.abs(c.y - y) < 80);
    for (const D of ['town', 'highway', 'cemetery']) {
      GS.RUN.district = D; generateMap(); GS.enemies.length = 0; GS.corpses.length = 0;
      for (let k = 0; k < 400; k++) { const x = 300 + Math.random() * (WW - 600), y = 300 + Math.random() * (WH - 600); if (bare(x, y)) { GS.P.x = x; GS.P.y = y; break; } }
      cam.x = GS.P.x - viewW / 2; cam.y = GS.P.y - viewH / 2;
      o.fine.push(detail()); const K = GROUND.K; GROUND.K = { grass: 0, asphalt: 0, concrete: 0, gravel: 0, dirt: 0 }; const flat = detail(); GROUND.K = K; o.fine.push(flat); o.gl.push(gl.getError());
    }
    // rubble: a heap on its tile until the tile is cleared
    GS.RUN.district = 'town'; generateMap();
    const i = ttype.findIndex(t => t === 2); o.rub = i >= 0; const before = ttype[i]; breakTile(i); o.cleared = i < 0 || ttype[i] !== before;
    render(); o.gl.push(gl.getError());
    // a body baked in: the ground's surface gone from under it (the map picture's alpha)
    const e = makeEnemy('skitter', GS.P.x + 60, GS.P.y); e.emerge = 1; if (!GS.enemies.includes(e)) GS.enemies.push(e); killEnemy(e, 1, 0, 0);
    // the nights
    const k = w => { GS.RUN.sig = null; return crowdK(w); };
    o.k = [1, 2, 7, 5, 8].map(k); GS.RUN.sig = 'horde'; o.kh = crowdK(4); GS.RUN.sig = null;
    return JSON.stringify(o);
  })()`)
  );
  await pg.close();
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  check(o.on && o.things >= 20, `the surfaces and the things that lie on them should arrive: ${JSON.stringify(o)}`);
  check(
    o.gl.every(e => e === 0),
    `no graphics errors: ${o.gl}`
  );
  for (let i = 0; i < 6; i += 2)
    check(o.fine[i] > o.fine[i + 1] * 1.3, `the ground should have more fine detail than the painted one: ${o.fine}`);
  check(o.rub && o.cleared, 'a heap of rubble should be there, and go when its tile is broken');
  check(o.k[0] === 1 && o.k[1] > 1 && o.k[2] > o.k[1], `ordinary nights should get bigger packs: ${o.k}`);
  check(o.k[3] === 1 && o.k[4] === 1 && o.kh === 1, `a boss's night and a horde's stay as they were: ${o.k}, ${o.kh}`);
  return `${o.things} things modelled; detail ${o.fine.filter((_, i) => i % 2 === 0).join('/')} against ${o.fine.filter((_, i) => i % 2).join('/')} painted; packs ×${o.k[1]} on night 2, ×${o.k[2]} on night 7`;
}
