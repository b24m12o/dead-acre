/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
/* global window */
// Plays every scene of the frame rate test through without drawing it, finds where each is at its busiest, and writes
// that to moments.js. Build build/fps first (tools/fps/build.mjs), and again after.
//   node tools/fps/find.mjs [--only n4,n10] [--print]
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { browser, serve } from '../../tests/lib/harness.mjs';
import { ROOT } from '../lib/source.mjs';
import { MOMENTS } from './moments.js';
import { SCENES } from './list.js';

const oi = process.argv.indexOf('--only'),
  only = oi > 0 ? process.argv[oi + 1].split(',') : null,
  SECS = 120, // of the game, into each scene
  WIN = 15; // half seconds: what the test shows of it, settling and measuring
const srv = await serve(join(ROOT, 'build/fps'), 0),
  url = `http://127.0.0.1:${srv.address().port}/index.html`,
  found = { ...MOMENTS },
  todo = SCENES.map(s => s.id).filter(id => !only || only.includes(id)),
  avg = (w, i) => Math.round(w.reduce((s, x) => s + x[i], 0) / w.length);
async function worker() {
  const b = await browser(); // (a browser each: pages in one share a process for drawing)
  try {
    const pg = await b.newPage({ viewport: { width: 1600, height: 850 } });
    pg.setDefaultTimeout(600000);
    pg.on('pageerror', e => console.log('page error:', String(e.stack || e).slice(0, 400)));
    await pg.goto(url);
    await pg.waitForFunction(() => window.FPS && window.FPS.ready, null, { timeout: 300000 });
    for (let id; (id = todo.shift()); ) {
      const t0 = Date.now();
      let o;
      try {
        o = await pg.evaluate(([i, s]) => window.FPS.scan(i, s), [id, SECS]);
      } catch (e) {
        console.log(id, 'FAILED', String(e).slice(0, 500));
        process.exitCode = 1;
        continue;
      }
      let best = 0,
        bl = -1;
      for (let k = o[0][5] ? 30 : 0; k + WIN <= o.length; k++) {
        // (a boss there from the start: not his entrance, which stops the fight, but the fight)
        const l = o.slice(k, k + WIN).reduce((s, x) => s + x[0], 0) / WIN;
        if (l > bl) {
          bl = l;
          best = k;
        }
      }
      // (o[k] is at (k + 1) / 2 s; how busy it is as the window opens is what the test looks for on its way there)
      found[id] = { at: (best + 1) / 2, load: Math.round(o[best][0]) };
      const w = o.slice(best, best + WIN);
      console.log(
        `${id.padEnd(5)}busiest from ${found[id].at} s: on screen ${avg(w, 1)}, in all ${avg(w, 2)}, bodies ${avg(w, 3)}${w[0][5] ? ', boss' : ''}; ${o.length / 2} s played in ${((Date.now() - t0) / 1000).toFixed(1)} s`
      );
      if (process.argv.includes('--print'))
        console.log(
          '    ',
          o
            .filter((_, i) => i % 8 === 7)
            .map(x => x.slice(1, 4).join('/'))
            .join(' ')
        );
    }
  } finally {
    await b.close();
  }
}
await Promise.all([1, 2, 3].map(worker));
srv.close();
writeFileSync(
  join(ROOT, 'tools/fps/moments.js'),
  `/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Written by tools/fps/find.mjs: when each scene is at its busiest (seconds in), and how busy that is (scenes.js load).
export const MOMENTS = {
${SCENES.map(s => [s.id, found[s.id]])
  .filter(e => e[1])
  .map(([k, v]) => `  ${k}: { at: ${v.at}, load: ${v.load} },`)
  .join('\n')}
};
`
);
