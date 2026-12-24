/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Which tests a change can touch (run.mjs --changed). tests/lib/touch.json says which of the game's functions each test
// runs once the game is up, recorded by `npm run test:map`; a change is traced from its lines to the functions they are
// in, and from those to the tests. A table of numbers, or a function newer than the record, counts as every function
// that names it. What only runs while the game loads, the styles and the assets have a few tests of their own.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../tools/lib/source.mjs';

const FILE = join(ROOT, 'tests/lib/touch.json'),
  testFile = t => join(ROOT, `tests/${t}.test.mjs`),
  record = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : { tests: [], fns: {} });
// the tests a mask from the record stands for
const ranBy = (rec, mask) => {
  const m = [...mask].reduce((a, c) => a * 36n + BigInt(parseInt(c, 36)), 0n);
  return rec.tests.filter((_, i) => (m >> BigInt(i)) & 1n);
};
const LOADING = ['startup', 'looks', 'ground', 'menus'],
  PAGE = ['startup', 'hud', 'menus', 'screens', 'title', 'summary', 'countymap', 'readouts'],
  ASSETS = ['startup', 'looks', 'ground', 'masonry', 'radio', 'music', 'boss3d', 'bodies'];

// the top-level things a file declares, by line: [name, is it a function]. The source is formatted (prettier), and so is
// esbuild's bundle: what starts at the margin is top level
const DECL = /^(?:export )?(?:default )?(?:(async )?function\*? ?|const |let |var |class )([\w$]+)/;
function decls(text, indent = '') {
  const at = [];
  let cur = null,
    inInit = false;
  for (const l of text.split('\n')) {
    if (l.startsWith(indent) && l[indent.length] !== ' ') {
      const m = DECL.exec(l.slice(indent.length));
      if (m) cur = [m[2], /^(export )?(default )?(async )?(function|class)|=>|= function/.test(l.slice(indent.length))];
      inInit = !!m && /^init\d*$/.test(m[2]);
    } else if (inInit) {
      const m = /^ {2}([\w$]+) = /.exec(l.slice(indent.length)); // (a file's init() gives its names what they stand for)
      if (m) cur = [m[1], /=> |=>$|= function/.test(l)];
    }
    at.push(cur);
  }
  return at;
}

// --- the record ---
// where each function of the test bundle came from: its place in the text to [file, top-level name]
export function bundleIndex(game) {
  const at = decls(game, '  '),
    starts = [],
    src = new Map();
  let file = null,
    o = 0;
  game.split('\n').forEach((l, i) => {
    const m = /^ {2}\/\/ (src\/.*\.js)$/.exec(l);
    if (m) {
      file = m[1];
      src.set(file, new Set(decls(readFileSync(join(ROOT, file), 'utf8')).map(d => d && d[0])));
    }
    // esbuild numbers a name two files share (init23): back to what its own file calls it
    let n = at[i] && at[i][0];
    if (n && file && !src.get(file).has(n)) n = n.replace(/\d+$/, '');
    starts.push([o, file, n]);
    o += l.length + 1;
  });
  return offset => {
    let a = 0,
      b = starts.length - 1;
    while (a < b) {
      const m = (a + b + 1) >> 1;
      if (starts[m][0] <= offset) a = m;
      else b = m - 1;
    }
    return starts[a].slice(1);
  };
}
// ran: test to a set of 'file name'. (A run of only some tests puts theirs in and leaves the others as they were)
export function writeTouch(ran) {
  const old = record(),
    tests = [...new Set([...old.tests.filter(t => existsSync(testFile(t))), ...ran.keys()])].sort(),
    fns = {},
    put = (f, n, t) => {
      fns[f] ??= {};
      fns[f][n] = (fns[f][n] || 0n) | (1n << BigInt(tests.indexOf(t)));
    };
  for (const f in old.fns)
    for (const n in old.fns[f])
      for (const t of ranBy(old, old.fns[f][n])) if (!ran.has(t) && tests.includes(t)) put(f, n, t);
  for (const [t, set] of ran) for (const k of set) put(...k.split(' '), t);
  const lines = Object.keys(fns)
    .sort()
    .map(f => {
      const o = Object.fromEntries(Object.keys(fns[f]).sort().map(n => [n, fns[f][n].toString(36)])); // prettier-ignore
      return `  ${JSON.stringify(f)}: ${JSON.stringify(o)}`;
    });
  writeFileSync(FILE, `{"tests": ${JSON.stringify(tests)},\n "fns": {\n${lines.join(',\n')}\n}}\n`);
}

// --- the question ---
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
const show = (ref, f) => {
  try {
    return git('show', `${ref}:${f}`);
  } catch (e) {
    return '';
  }
};
export function touched(ref, ALL) {
  const rec = record(),
    base = git('merge-base', ref, 'HEAD').trim(),
    diff = git('diff', '-U0', '--no-color', '--no-renames', base, '--', '.', ':!dist', ':!index.html'),
    fresh = git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean),
    tests = new Set(),
    why = [];
  const add = (what, list) => {
    const l = [...list].filter(t => ALL.includes(t));
    for (const t of l) tests.add(t);
    why.push(`  ${what}: ${l.length > 12 ? l.length + ' tests' : l.join(' ') || 'none'}`);
  };
  let texts = null;
  const word = n => new RegExp(`(?<![\\w$])${n.replace('$', '\\$')}(?![\\w$])`);
  // the files that can name a thing of file f: its own, and those that import it from there
  const reach = (f, n) => {
    texts ??= git('ls-files', '--cached', '--others', '--exclude-standard', 'src').split('\n').filter(q => q.endsWith('.js') && existsSync(join(ROOT, q))).map(q => [q, readFileSync(join(ROOT, q), 'utf8')]); // prettier-ignore
    const from = f.split('/').pop().replace('.', '\\.'),
      imp = new RegExp(`import \\{([^}]*)\\} from '[^']*/${from}'`, 'g');
    return texts.filter(([q, t]) => q === f || [...t.matchAll(imp)].some(m => word(n).test(m[1])));
  };
  // the tests that run anything that names it
  const naming = (f, n) => {
    const out = new Set(),
      re = word(n);
    for (const [q, t] of reach(f, n)) {
      const at = decls(t);
      t.split('\n').forEach((l, i) => {
        if (at[i] && re.test(l) && rec.fns[q]?.[at[i][0]]) for (const k of ranBy(rec, rec.fns[q][at[i][0]])) out.add(k);
      });
    }
    return out;
  };
  const byText = n => ALL.filter(t => word(n).test(readFileSync(testFile(t), 'utf8')));

  const files = new Map(fresh.map(f => [f, []]));
  let f = null;
  for (const l of diff.split('\n')) {
    let m;
    if ((m = /^diff --git a\/(.*) b\/\1$/.exec(l))) files.set((f = m[1]), []);
    else if ((m = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(l)))
      files.get(f).push([+m[1], +(m[2] ?? 1), +m[3], +(m[4] ?? 1)]);
  }
  for (const [f, hunks] of files) {
    let m;
    if ((m = /^tests\/(\w+)\.test\.mjs$/.exec(f))) add(f, [m[1]]);
    else if (/^tests\/lib\/(touched\.mjs|touch\.json|times\.json)$/.test(f)) continue;
    else if (/^tests\/lib\//.test(f) || f === 'tools/lib/source.mjs') add(f, ALL);
    else if (f === 'tools/build.mjs' || f === 'src/index.js') add(f, LOADING);
    else if (/^(css\/|src\/.*\.html$)/.test(f)) add(f, PAGE);
    else if (/^assets\//.test(f)) add(f, ASSETS);
    else if (/^src\/.*\.js$/.test(f)) {
      const now = existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f), 'utf8') : '',
        was = show(base, f),
        names = new Map();
      for (const [text, a, b] of [
        [was, 0, 1],
        [now, 2, 3],
      ]) {
        // prettier-ignore
        const at = decls(text),
          lines = text.split('\n');
        const spans = files.get(f).length ? hunks.map(h => [h[a], h[b]]) : [[1, lines.length]]; // (a new file: all of it)
        for (const [from, n] of spans)
          for (let i = from - 1; i < from - 1 + n; i++) {
            const d = at[i];
            if (!d || !lines[i].trim() || /^\s*\/\//.test(lines[i]) || /^import /.test(lines[i])) continue;
            names.set(d[0], names.get(d[0]) || d[1]);
            if (!d[1]) for (const q of lines[i].matchAll(/^ {0,4}(\w+)(?= =|,$|;$)/g)) names.set(q[1], false); // (let a = 1, b = 2)
          }
      }
      for (const [n, fn] of names) {
        const mask = fn && rec.fns[f]?.[n],
          list = new Set([
            ...(mask ? ranBy(rec, mask) : naming(f, n)),
            ...(!mask || reach(f, n).length > 1 ? byText(n) : []),
          ]);
        add(`${f} ${n}`, list.size ? list : LOADING);
      }
    }
  }
  return { tests, why: `Changed since ${ref} (${base.slice(0, 7)}):\n${why.join('\n') || '  nothing'}\n` };
}
