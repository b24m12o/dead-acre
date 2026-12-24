/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The dead go round what they see you through but can't walk through. One right up against a chain-link fence used to
// take the far side of it for its next step, and push at the wire for as long as you stood there; one on its hands
// never noticed it was stuck at all.
import { openGame, check } from './lib/harness.mjs';

export const name = 'fence: the dead that see you through a fence go round it, on their feet and on their hands';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play';
    GS.nightLive = false; GS.interT = 999; GS.enemies.length = 0;
    const P = GS.P, spots = [], out = { walk: [], crawl: [] };
    // you one side of a fence, it the other, in sight of each other, and a way round between you
    for (let t = 0; t < 60000 && spots.length < 5; t++) {
      const ex = rand(6, MW - 6) * TILE, ey = rand(6, MH - 6) * TILE, a = Math.random() * TAU, nx = Math.cos(a), ny = Math.sin(a);
      const px = ex + nx * 150, py = ey + ny * 150;
      if (px < 200 || py < 200 || px > WW - 200 || py > WH - 200 || blockPt(ex, ey) || blockPt(px, py) || !los(ex, ey, px, py)) continue;
      let fence = false;
      for (let d = 10; d < 140 && !fence; d += 5) {
        const x = Math.floor((ex + nx * d) / TILE), y = Math.floor((ey + ny * d) / TILE), sx = Math.round(-ny * 1.4), sy = Math.round(nx * 1.4);
        fence = [0, 1, -1].every(k => isWall(x + sx * k, y + sy * k) && ttype[(y + sy * k) * MW + x + sx * k] === 9);
      }
      if (!fence) continue;
      GS.flowTile = -1; buildFlow(px, py);
      if (reachPt(ex, ey)) spots.push([ex, ey, px, py]);
    }
    for (const kind of ['walk', 'crawl']) for (const [ex, ey, px, py] of spots) {
      GS.enemies.length = 0;
      const e = makeEnemy('skitter', ex, ey); e.kind = undefined; e.emerge = 1; e.run = false; e.sp = 43; e.crawl = kind === 'crawl';
      let i = 0;
      for (; i < 60 * 60 && Math.hypot(e.x - px, e.y - py) > 40; i++) {
        GS.spawnT = 1e9; GS.queue.length = 0; GS.queue.push('skitter'); // (not the last of the night: those are brought round)
        P.hp = S.maxHp; P.x = px; P.y = py; e.aw = 9; e.hp = 50;
        update(1 / 60); GS.enemies = GS.enemies.filter(q => q === e);
      }
      out[kind].push(Math.round(i / 60));
    }
    return out;
  })()`);
  await pg.close();
  check(o.walk.length >= 3, `too few places by a fence to try it: ${JSON.stringify(o)}`);
  check(
    o.walk.every(t => t < 20),
    `on its feet it should be round the fence in seconds: ${JSON.stringify(o)}`
  );
  check(
    o.crawl.every(t => t < 50),
    `on its hands it should get round the fence too: ${JSON.stringify(o)}`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `round it after ${o.walk.join(', ')} s on their feet, ${o.crawl.join(', ')} s on their hands`;
}
