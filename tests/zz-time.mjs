/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// run a snippet file in a game per seed: node x.mjs file seeds
import { readFileSync } from 'node:fs'; import { browser, openGame } from './lib/harness.mjs';
const [,, f, seeds = '1'] = process.argv, code = readFileSync(f, 'utf8'), b = await browser(); 
await Promise.all([0, 1].map(async k => { const b = await browser(); for (const s of seeds.split(',').filter((_, i) => i % 2 === k)) { b.seed = +s; const { pg, ev, errs } = await openGame(b, { noFrames: true, draw: !!process.env.DRAW }); pg.on('console', c => c.text().startsWith('T ') && console.log(new Date().toISOString().slice(14, 23), c.text())); if (process.env.WAIT) await pg.waitForTimeout(+process.env.WAIT); try { console.log('seed', s, JSON.stringify(await ev(code)), errs.join()); } catch (e) { console.log('seed', s, e.message.slice(0, 500)); } await pg.close(); } await b.close(); })); await b.close();
