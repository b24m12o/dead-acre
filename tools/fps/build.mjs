/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The frame rate test: a page of its own, never part of the game, that plays the shipped game by itself through every
// night and says how fast it ran. Writes build/fps (index.html, dist/, assets/). To run it again after a fix:
//   npm run build && node tools/web/stage.mjs && node tools/fps/build.mjs
// then publish build/fps over the test's page. After a change to how the nights play, node tools/fps/find.mjs first
// (it finds each night's busiest moment again).
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT, bundle, rd, strip } from '../lib/source.mjs';

const OUT = join(ROOT, 'build/fps'),
  NOTICE = '/*! The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. A measuring page, not the game. */\n',
  MINUTES = 4; // what the page says it takes
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'dist'), { recursive: true });
const git = c => execSync('git ' + c, { cwd: ROOT, encoding: 'utf8' }).trim(),
  build = { sha: git('rev-parse --short HEAD'), at: new Date().toISOString().slice(0, 16) };
// put together as the shipped game is (tools/build.mjs): the same code, squeezed the same way
const game = (await bundle({ entry: 'tools/fps/entry.js', lean: true, minify: true })).trim(),
  markup = strip(rd('src/markup.html')),
  boot =
    `(function(){var s=document.currentScript,b=s&&s.src?s.src.replace(/[^\\/?#]*([?#].*)?$/,''):'';window.__DA_BASE=b;window.__DA_AT={};` +
    `var M=${JSON.stringify(markup)};function go(){if(go.d)return;go.d=1;document.body.insertAdjacentHTML('afterbegin',M);run();}` +
    `var l=document.createElement('link');l.rel='stylesheet';l.href=b+'style.css';l.onload=l.onerror=go;document.head.appendChild(l);setTimeout(go,8000);` +
    `function run(){${game}}})();`;
writeFileSync(join(OUT, 'dist/game.js'), NOTICE + boot + '\n');
writeFileSync(join(OUT, 'dist/before.js'), NOTICE + strip(rd('tools/fps/before.js')) + '\n');
writeFileSync(
  join(OUT, 'index.html'),
  rd('tools/fps/index.html').replace('@MIN@', MINUTES).replace('@BUILD@', JSON.stringify(build))
);
cpSync(join(ROOT, 'dist/style.css'), join(OUT, 'dist/style.css'));
cpSync(join(ROOT, 'build/web/game/assets'), join(OUT, 'assets'), { recursive: true });
console.log(`build/fps: the frame rate test, of the game at ${build.sha}`);
