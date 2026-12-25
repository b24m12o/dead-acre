/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Runs the tests, several at once. `npm test` runs the quick ones; `npm run test:campaign` the long campaign; or name
// tests: node tests/run.mjs startup bosses
//   --changed [ref]  only the tests that what you changed since ref (origin/main) can touch (lib/touched.mjs)
//   --jobs N         how many at once (one for each processor, unless said)
//   --seed N         the chance the tests draw from (1): the same seed plays out the same way every time
//   --seeds A-B      each test once with every seed from A to B: how a test that fails now and then is caught
//   --shard I/N      only the Ith of N equal shares, for a run spread over several machines
//   --draw           draw every picture, even for the tests that don't look (they must come to the same)
//   --map            record what each test runs of the game, for --changed, and how long it takes (npm run test:map)
//   --list           say what would run, and stop
// A test can say how it runs: `parts` (a list: each is run on its own, as run(b, part), so a long one is shared out),
// `alone` (it times the real clock, so it runs after the rest with the machine to itself), `long` (only when named).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { ROOT, browser, testPage } from './lib/harness.mjs';
import { bundleIndex, touched, writeTouch } from './lib/touched.mjs';

const ALL = [
  'startup',
  'hud',
  'countymap',
  'menus',
  'screens',
  'jobs',
  'radiotime',
  'radiofit',
  'story',
  'moments',
  'clear',
  'clues',
  'drawbridge',
  'guardpost',
  'oxygen',
  'hose',
  'pool',
  'truckpark',
  'quarryshot',
  'restock',
  'headstones',
  'wards',
  'rooms',
  'fuel',
  'shootdown',
  'wreck',
  'kinds',
  'trapkit',
  'names',
  'radio',
  'bosses',
  'places',
  'ride',
  'cab',
  'evac',
  'trigger',
  'blast',
  'shock',
  'setpieces',
  'impact',
  'shove',
  'siege',
  'crowd',
  'world',
  'remains',
  'quiet',
  'music',
  'heroes',
  'cards',
  'guns',
  'handling',
  'closein',
  'readouts',
  'bossmoves',
  'nightfeel',
  'follow',
  'crew',
  'edge',
  'masonry',
  'rideblock',
  'ground',
  'looks',
  'moves',
  'opening',
  'companions',
  'bonds',
  'turned',
  'revive',
  'pacing',
  'title',
  'kit',
  'gamepad',
  'voice',
  'doors',
  'lighting',
  'characters',
  'anim',
  'quit',
  'director',
  'stall',
  'pace',
  'entrance',
  'entrances',
  'chief',
  'cornered',
  'grave',
  'solid',
  'mend',
  'pz',
  'hang',
  'boss3d',
  'bodies',
  'hafts',
  'boons',
  'pockets',
  'flow',
  'fence',
  'talk',
  'gait',
  'boots',
  'marks',
  'roof',
  'feed',
  'crows',
  'tracks',
  'idle',
  'glass',
  'summary',
  'campaign',
  'variants',
  'skills',
];
const names = [],
  opt = {};
for (let a = process.argv.slice(2), i = 0; i < a.length; i++) {
  const k = /^--(\w+)$/.exec(a[i])?.[1];
  if (!k) names.push(a[i]);
  else if (['list', 'draw', 'map'].includes(k)) opt[k] = true;
  else if (k === 'changed')
    opt.changed = a[i + 1] && !a[i + 1].startsWith('--') && !ALL.includes(a[i + 1]) ? a[++i] : 'origin/main';
  else if (['jobs', 'seed', 'seeds', 'shard'].includes(k) && a[i + 1]) opt[k] = a[++i];
  else throw new Error('unknown option ' + a[i]);
}
for (const n of names) if (!ALL.includes(n)) throw new Error('no test called ' + n);
const mods = new Map();
for (const n of ALL) mods.set(n, await import(`./${n}.test.mjs`));
let pick = names.length ? ALL.filter(n => names.includes(n)) : ALL.filter(n => !mods.get(n).long);
if (opt.changed) {
  const t = touched(opt.changed, ALL);
  console.log(t.why);
  pick = pick.filter(n => t.tests.has(n));
}

// what each took last time here, so the longest start first and none is left running on its own at the end
const TIMES = join(ROOT, 'build/test-times.json'),
  KEPT = join(ROOT, 'tests/lib/times.json'), // (and on a machine that has never run them: as they were at the last --map)
  json = f => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}),
  took = { ...json(KEPT), ...json(TIMES) };
const [s0, s1] = (opt.seeds || opt.seed || '1').split('-').map(Number);
let jobs = [];
for (let seed = s0; seed <= (s1 || s0); seed++)
  for (const n of pick)
    for (const part of mods.get(n).parts || [null]) {
      const id = part === null ? n : `${n}:${part}`;
      jobs.push({ n, part, seed, id, alone: !!mods.get(n).alone, w: took[id] ?? mods.get(n).secs ?? 5 });
    }
jobs.sort((a, b) => b.w - a.w);
if (opt.shard) {
  // each to the share with the least to do so far
  const [i, n] = opt.shard.split('/').map(Number),
    sum = Array(n).fill(0);
  jobs = jobs.filter(j => {
    const k = sum.indexOf(Math.min(...sum));
    sum[k] += j.w;
    return k === i - 1;
  });
}
if (opt.list) {
  console.log([...new Set(jobs.map(j => j.n))].join(' ') || 'nothing to run');
  process.exit(0);
}

const LIMIT = 15 * 60000, // a test that hangs is stopped, and the rest go on
  start = Date.now(),
  secs = t => Math.round((Date.now() - t) / 1000),
  done = new Map(); // test and seed: what its parts came to
const page = jobs.length ? await testPage() : null; // (made once, before anything opens it)
const ran = new Map(); // (--map) test to the functions it ran
let whose = null;
if (opt.map) {
  const html = readFileSync(page, 'utf8');
  whose = bundleIndex(html.slice(html.lastIndexOf('<script>\n') + 9));
  for (const j of jobs) ran.set(j.n, new Set());
}
async function runJob(b, j) {
  const m = mods.get(j.n),
    t0 = Date.now();
  let clock;
  const late = new Promise((_, no) => (clock = setTimeout(() => no(new Error('still going after 15 minutes')), LIMIT)));
  try {
    j.note = await Promise.race([m.run(b, j.part ?? undefined), late]);
  } catch (e) {
    j.err = e.message || String(e);
  }
  clearTimeout(clock);
  j.ms = Date.now() - t0;
  if (!j.err) took[j.id] = Math.round(j.ms / 100) / 10;
  const key = j.n + ' ' + j.seed,
    of = jobs.filter(k => k.n === j.n && k.seed === j.seed),
    got = done.get(key) || [];
  done.set(key, [...got, j]);
  if (got.length + 1 < of.length) return;
  const s = Math.round(of.reduce((a, k) => a + k.ms, 0) / 1000),
    bad = of.filter(k => k.err),
    seed = s1 ? `  seed ${j.seed}` : '';
  if (bad.length)
    console.log(
      `  FAIL  ${m.name}  (${s} s)${seed}\n` +
        bad.map(k => `        ${k.part ? k.part + ': ' : ''}${k.err}`).join('\n') +
        `\n        again: node tests/run.mjs ${j.n} --seed ${j.seed}`
    );
  else
    console.log(
      `  pass  ${m.name}  (${s} s)${seed}  ${of
        .map(k => k.note)
        .filter(Boolean)
        .join('; ')}`
    );
}
// stopped from outside (Ctrl+C, a time limit): Playwright only closes its browsers then, and the run would go on with new ones
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'])
  process.once(sig, () => {
    jobs.length = 0;
    console.log('\nstopped');
    setTimeout(() => process.exit(130), 1500);
  });
async function worker(list) {
  let b = null;
  while (list.length && jobs.length) {
    const j = list.shift();
    b ??= await browser();
    b.seed = j.seed;
    b.draw = !!opt.draw;
    if (opt.map)
      b.cover = at => {
        const [f, n] = whose(at - 1); // (a line in: the script starts at the end of its tag)
        if (f && n) ran.get(j.n).add(`${f} ${n}`);
      };
    await runJob(b, j);
    // whatever it left open goes with it, and a browser that went down, or has a test still stuck in it, is replaced
    try {
      if (j.err) throw 0;
      for (const c of b.contexts()) {
        for (const p of c.pages()) await p.close(); // (each says what it ran)
        await c.close();
      }
    } catch (e) {
      await b.close().catch(() => {});
      b = null;
    }
  }
  if (b) await b.close();
}
const N = Math.max(1, +opt.jobs || Math.min(8, availableParallelism())),
  many = jobs.filter(j => !j.alone);
await Promise.all(Array.from({ length: Math.min(N, many.length) }, () => worker(many)));
await worker(jobs.filter(j => j.alone));
mkdirSync(join(ROOT, 'build'), { recursive: true });
writeFileSync(TIMES, JSON.stringify(took, null, 1) + '\n');
if (opt.map) {
  writeTouch(ran);
  const now = jobs.filter(j => !j.err).map(j => [j.id, took[j.id]]);
  writeFileSync(KEPT, JSON.stringify(Object.fromEntries(now.sort()), null, 1) + '\n');
}
const all = [...done.values()],
  failed = all.filter(g => g.some(j => j.err)).length;
console.log(
  `\n${failed ? `${failed} of ${all.length} failed` : `all ${all.length} passed`}  (${secs(start)} s, ${N} at once)`
);
process.exit(failed ? 1 : 0);
