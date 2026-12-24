/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Every boss's entrance, from a few spots on its own campaign map: it never just appears in the open (it comes on from
// off the screen, or out of something you see it come out of: the street it tears open, a crypt's door, the
// hospital's), and once it's out it is in the middle of the shot and in plain sight: no roof, wall or tree over it
// (what it changes on the screen, against the same frame with those faded right down). And it walks there: it is never
// moved in a jump.
import { openGame, check } from './lib/harness.mjs';

export const name = 'entrances: every boss comes on where you can see it';
const SETUP = {
  abom: ['clinic', 'town', 1, 5, 'hole'],
  chief: ['motel', 'highway', 3, 8, 'door'],
  roadkill: ['bridge', 'highway', 5, 10, 'off'],
  grave: ['hill', 'cemetery', 6, 13, 'door'],
  pz: ['hospital', 'cemetery', 7, 15, 'door'],
};
const N = 4;
// (each boss in two halves: without a graphics card one can take ten minutes)
export const parts = Object.keys(SETUP).flatMap(k => [`${k} 1`, `${k} 2`]);
export async function run(b, half) {
  const [part, h] = half ? half.split(' ') : [];
  const { pg, errs, ev } = await openGame(b, { noFrames: true, draw: true });
  await pg.setViewportSize({ width: 960, height: 540 });
  for (let i = 0; i < 60 && !(await ev('fig3dOn() && !!FIG.models')); i++) await pg.waitForTimeout(250);
  // drawn at half the size, every pixel read: what share of it shows comes to the same, for a quarter of the drawing
  await ev(`(() => {
    GS.rsCap = 0.5; resize();
    window.__px = () => { const W = glc.width, H = glc.height, a = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
    window.__diff = (a, b) => { const W = glc.width, H = glc.height; let n = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 36) n++; }
      return n; };
    window.__vis = q => {
      const all = GS.enemies.slice(), wo = all.filter(e => e !== q);
      const shot = () => { render(); const A = __px(); GS.enemies = wo; render(); const B = __px(); GS.enemies = all; return __diff(A, B); };
      const real = shot(), fh = houses.map(o => o.fade), ft = trees.map(t => t.fade), fr = roofs.map(r => r.fade);
      houses.forEach(o => (o.fade = 0)); trees.forEach(t => (t.fade = 0)); roofs.forEach(r => (r.fade = 0));
      const open = shot();
      houses.forEach((o, i) => (o.fade = fh[i])); trees.forEach((t, i) => (t.fade = ft[i])); roofs.forEach((r, i) => (r.fade = fr[i]));
      return open ? real / open : 0;
    };
    return 1; })()`);
  const bad = [];
  let n = 0,
    crypts = 0;
  for (const [bt, [id, d, stop, night, how]] of Object.entries(SETUP).filter(([k]) => !part || k === part))
    for (let k = h === '2' ? N / 2 : 0; k < (h === '1' ? N / 2 : N); k++) {
      const r = await ev(`(() => {
        initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = {};
        // (begin() lays out and paints a town that newRun() then throws away for the boss's own map: from the second on
        // that one isn't painted, which was half of all the drawing here)
        const paint = ${n} ? ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'generateMipmap'] : [];
        for (const f of paint) gl[f] = () => {};
        begin();
        for (const f of paint) delete gl[f];
        GS.RUN.tut = null;
        GS.RUN.journey = true; GS.RUN.layout = '${id}'; GS.RUN.district = '${d}'; GS.RUN.stop = ${stop}; newRun(); GS.state = 'play'; __god();
        GS.enemies.length = 0; GS.queue = []; GS.wave = ${night}; GS.nightLive = true; GS.nightDone = false; GS.interT = 99; GS.later.length = 0;
        let seed = ${k * 7919 + 17}; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        // (near where it has its own way on, if it has one: the hospital's door, a crypt's; else anywhere)
        const near = '${bt}' === 'pz' ? [[29.5 * TILE, 22.8 * TILE]] : '${bt}' === 'grave' ? houses.filter(o => o.style === 'crypt').map(o => [(o.x + o.w / 2) * TILE, (o.y + o.h) * TILE]) : null;
        for (let i = 0; i < 4000; i++) { const x = (6 + rr() * (MW - 12)) * TILE, y = (6 + rr() * (MH - 12)) * TILE;
          if (near && i < 3000 && !near.some(([a, c]) => { const dd = Math.hypot(x - a, y - c); return dd > 330 * GK && dd < 700 * GK; })) continue;
          if (freeAround(x, y, 30) && reachPt(x, y) && !blockPt(x, y)) { GS.P.x = x; GS.P.y = y; break; } }
        let q = null, jump = 0;
        const st = n => { for (let i = 0; i < n; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } const was = q ? [q.x, q.y] : null; update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); GS.P.hp = S.maxHp; if (q && GS.state === 'cine') jump = Math.max(jump, Math.hypot(q.x - was[0], q.y - was[1])); } };
        st(30); GS.enemies.length = 0; GS.queue = []; CINE.dug = false;
        bossEntrance('${bt}');
        for (let i = 0; i < 60 * 6 && !q; i++) { st(1); q = GS.enemies.find(e => e.type === 'queen'); }
        if (!q) return { err: 'no boss' };
        const o = { dug: !!CINE.dug };
        // out of a crypt: out of its door (the gap in the middle of its south wall), not out of a wall
        const cr = houses.find(c => c.style === 'crypt' && Math.abs(q.x - (c.x + c.w / 2) * TILE) < (c.w / 2 + 2) * TILE && Math.abs(q.y - (c.y + c.h / 2) * TILE) < (c.h / 2 + 2) * TILE);
        if ('${bt}' === 'grave' && cr && CINE.via === 'crypt') o.crypt = Math.floor(q.x / TILE) === cr.x + (cr.w >> 1) && Math.floor(q.y / TILE) === cr.y + cr.h - 1 ? 'door' : 'wall';
        const sx = (q.x - cam.x) * ZOOM / innerWidth, sy = (q.y - cam.y) * ZOOM / innerHeight;
        o.bornOn = sx > 0 && sx < 1 && sy > 0 && sy < 1.15; // (its head drawn up the screen from its feet)
        const rv = CINE.cardAt - 0.55, end = CINE.end;
        for (const [m, key] of [[rv + 1, 'a'], [end - 0.25, 'b']]) {
          for (let i = 0; i < 60 * 12 && GS.state === 'cine' && CINE.t < m; i++) st(1);
          if (GS.state !== 'cine') return Object.assign(o, { err: 'the scene ended early' });
          // (dust and flashes differ from one frame to the next and can throw a reading off; what really hides it reads low each time)
          let v = 0; for (let i = 0; i < 4 && v < 0.8; i++) v = Math.max(v, __vis(q));
          o['k' + key] = +v.toFixed(2);
          o['at' + key] = [+((q.x - cam.x) * ZOOM / innerWidth).toFixed(2), +((q.y - cam.y) * ZOOM / innerHeight).toFixed(2)];
        }
        o.jump = +jump.toFixed(1);
        return o; })()`);
      n++;
      const why = [];
      if (r.err) why.push(r.err);
      if (r.dug) why.push('it clawed up out of the ground: no way in for it');
      if (how === 'off' && r.bornOn) why.push('it appeared on the screen');
      if (r.crypt === 'wall') why.push('it came out of a crypt where it has no door');
      if (r.crypt) crypts++;
      // (walking, a few px a frame; the Gravekeeper, wider than his crypt's door, was shoved about in it and thrown clear)
      if (r.jump > 7) why.push(`it jumped ${r.jump} px in a frame`);
      for (const key of ['a', 'b']) {
        const k2 = r['k' + key],
          at = r['at' + key];
        if (k2 !== undefined && k2 < 0.8)
          why.push(`only ${Math.round(k2 * 100)}% of it in sight (${key === 'a' ? 'just out' : 'at the end'})`);
        if (at && (at[0] < 0.12 || at[0] > 0.88 || at[1] < 0.2 || at[1] > 0.95))
          why.push(`at the side of the shot (${at.join(', ')}, ${key === 'a' ? 'just out' : 'at the end'})`);
      }
      if (why.length) bad.push(`${bt} #${k}: ${why.join('; ')}`);
    }
  await pg.close();
  check(!bad.length, `of ${n} entrances: ` + bad.join(' | '));
  if (!part || part === 'grave') check(crypts > 0, 'the Gravekeeper never came out of a crypt');
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `${part || ''} ${n} entrances${crypts ? ` (${crypts} out of a crypt)` : ''}, each in sight and in the shot`;
}
