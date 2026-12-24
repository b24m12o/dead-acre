/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A boss comes round a building to you: you stand still against a wall, it starts on the other side of the building,
// and it's on you, or has hit you, before long, on every boss's own ground (they used to rub along the walls, and now
// and then one stood behind a building for good, so the night never ended)
import { openGame, check } from './lib/harness.mjs';

export const name = 'cornered: a boss finds its way round a building to you';
export async function run(b) {
  const said = [];
  for (const [stop, night] of [
    ['clinic', 5],
    ['motel', 8],
    ['hill', 13],
    ['hospital', 15],
  ]) {
    const { pg, errs, ev } = await openGame(b, { noFrames: true });
    const o = JSON.parse(
      await ev(`(() => {
      initAudio(); GS.meta.tutDone = true; begin(false); GS.RUN.tut = null; __god();
      const q = STOPS.findIndex(s => s.id === '${stop}'); GS.RUN.stop = q - 1; GS.wave = STOPS[q - 1].to; leaveStop('foot'); travelStep(); const t = performance.now(); while (performance.now() - t < 650);
      GS.wave = ${night} - 1; startWave();
      const fr = () => { GS.P.hp = S.maxHp; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } if (GS.state === 'cine') cineSkip(); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); };
      for (let i = 0; i < 60 * 30 && !(GS.boss && !GS.boss.dead && GS.state === 'play' && GS.boss.emerge >= 1); i++) fr();
      const B = GS.boss; if (!B) return JSON.stringify({ err: 'no boss' });
      for (let i = 0; i < 60; i++) fr();
      const spots = [], late = [], ts = [];
      for (let k = 0; k < 4000 && spots.length < 8; k++) {
        const x = randi(3, MW - 4), y = randi(3, MH - 4);
        if (grid[y * MW + x] || !reachPt((x + 0.5) * TILE, (y + 0.5) * TILE)) continue;
        const d = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(([i, j]) => ttype[(y + j) * MW + x + i] === 5); if (!d) continue;
        for (let s = 4; s < 14; s++) { const X = x + d[0] * s, Y = y + d[1] * s; if (X < 4 || Y < 4 || X > MW - 5 || Y > MH - 5) break; if (!gblk[Y * MW + X] && flowBig[Y * MW + X] < 65535) { spots.push([x, y, X, Y].map(v => (v + 0.5) * TILE)); break; } }
      }
      for (const [px, py, bx, by] of spots) {
        Object.assign(B, { x: bx, y: by, vx: 0, vy: 0, st: 'move', stT: 1, unw: null, wgT: 0, ph: -1 }); GS.flowTile = -1;
        let T = 0, at = -1;
        for (; T < 60 * 40 && at < 0; T++) {
          if (T % 30 === 0) { GS.enemies = GS.enemies.filter(e => e === B); B.hp = B.maxHp * 0.9; }
          GS.P.x = px; GS.P.y = py; GS.P.vx = GS.P.vy = 0; GS.P.inv = 0; GS.queue = []; fr();
          if (GS.P.hp < S.maxHp || Math.hypot(B.x - px, B.y - py) < 130) at = T / 60;
        }
        if (at < 0) late.push([px, py, bx, by, Math.round(B.x), Math.round(B.y), B.st]); else ts.push(at);
      }
      // you going in and out of the hospital's lobby, whose way round turns about each time: it still gets to you
      let lobby = 0;
      if (GS.RUN.layout === 'hospital') {
        Object.assign(B, { x: 33.5 * TILE, y: 6.5 * TILE, vx: 0, vy: 0, st: 'move', stT: 1, unw: null }); lobby = -1;
        for (let T = 0; T < 60 * 60 && lobby < 0; T++) {
          if (T % 30 === 0) { GS.enemies = GS.enemies.filter(e => e === B); B.hp = B.maxHp * 0.9; }
          const inn = Math.floor(T / 600) % 2 === 0; GS.P.x = 29.5 * TILE; GS.P.y = (inn ? 19 : 10.5) * TILE; GS.P.vx = GS.P.vy = 0; GS.P.inv = 0; GS.queue = []; fr();
          if (GS.P.hp < S.maxHp || Math.hypot(B.x - GS.P.x, B.y - GS.P.y) < 170) lobby = T / 60;
        }
      }
      // shut in a small room it's too big for the door of: it comes through the wall
      let shut = 0;
      if (GS.RUN.layout === 'hospital') {
        shut = -1; Object.assign(B, { x: 20.5 * TILE, y: 6 * TILE, vx: 0, vy: 0, st: 'move', stT: 1, unw: null, busyT: 0 });
        for (let T = 0; T < 60 * 60 && shut < 0; T++) {
          if (T % 30 === 0) { GS.enemies = GS.enemies.filter(e => e === B); B.hp = B.maxHp * 0.9; }
          GS.P.x = 15.5 * TILE; GS.P.y = 14.5 * TILE; GS.P.vx = GS.P.vy = 0; GS.P.inv = 0; GS.queue = []; fr();
          if (T > 60 && (GS.P.hp < S.maxHp || Math.hypot(B.x - GS.P.x, B.y - GS.P.y) < 110)) shut = T / 60;
        }
      }
      ts.sort((a, b) => a - b);
      return JSON.stringify({ bt: B.btype, n: spots.length, late, mid: ts[ts.length >> 1], lobby, shut }); })()`)
    );
    await pg.close();
    check(!o.err, `${stop}: ${o.err}`);
    check(o.n >= 5, `${stop}: only ${o.n} places by a building to try`);
    check(!o.late.length, `${stop}: the ${o.bt} never got to you: ${JSON.stringify(o.late)}`);
    check(o.shut >= 0, `${stop}: the ${o.bt} never got into the ward you were in`);
    check(o.lobby >= 0, `${stop}: the ${o.bt} walked to and fro behind the building`);
    check(!errs.length, 'page errors: ' + errs.join(' | '));
    said.push(`${o.bt} ${o.mid.toFixed(1)} s${o.shut ? ` (into a shut ward in ${o.shut.toFixed(0)} s)` : ''}`);
  }
  return `round a building to you from ${said.join(', ')} (half of them sooner)`;
}
