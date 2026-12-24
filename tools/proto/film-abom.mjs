/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A test tool, not part of the game: films the Abomination doing one thing at a time (its entrance, walking, each of
// its attacks, reeling, dying), through the test build's own renderer, close up (--zoom) or from the game's own camera.
//   node tools/proto/film-abom.mjs OUTDIR [--only walk,hose] [--fps 12] [--zoom 2.5] [--sheet] [--size 960x720]
// Each part's frames go to OUTDIR/<part>/fNNNN.jpg; --sheet puts them on one sheet each instead (needs ffmpeg).
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { browser, openGame } from '../../tests/lib/harness.mjs';
const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const OUT = process.argv[2],
  FPS = +arg('--fps', 12),
  ZOOM = +arg('--zoom', 0),
  SHEET = process.argv.includes('--sheet'),
  ONLY = arg('--only', null),
  [W, H] = arg('--size', '960x720').split('x').map(Number);
// what it does: seconds, how far off you are (d), whether it's hurt enough for all it can do (hurt), how it starts, and
// what's done each step (e: it)
const still =
    'e.leapT = e.vlT = e.lobT = e.tailT = e.chargeT = e.k2T = 99; e.clawT = Math.min(e.clawT, 0); e.swingCd = GS.time + 9;',
  SCENES = {
    entrance: { secs: 7 },
    idle: { secs: 2, step: still + ' e.busyT = 1; e.sp = 0;' },
    walk: { secs: 4, d: 230, step: still + ' e.busyT = 0;' },
    turn: {
      secs: 4,
      d: 170,
      step:
        still +
        ' e.busyT = 0; const q = GS.__q = (GS.__q || 0) + 0.02; P.x = e.x + Math.cos(q) * 170; P.y = e.y + Math.sin(q) * 170;',
    },
    claw: {
      secs: 1.6,
      d: 62,
      step: still.replace('e.clawT = Math.min(e.clawT, 0); e.swingCd = GS.time + 9;', ''),
      start: 'e.swingCd = 0; e.busyT = 0;',
    },
    volley: {
      secs: 2,
      d: 170,
      step: 'e.leapT = e.lobT = e.tailT = e.chargeT = e.k2T = 99; e.swingCd = GS.time + 9;',
      start: 'e.vlT = 0; e.busyT = 0;',
    },
    hose: {
      secs: 3,
      d: 150,
      step: 'e.leapT = e.lobT = e.vlT = e.chargeT = e.k2T = 99; e.swingCd = GS.time + 9;',
      hurt: 1,
      start: 'e.tailT = 0; e.busyT = 0;',
    },
    leap: {
      secs: 2.6,
      d: 240,
      step: 'e.tailT = e.lobT = e.vlT = e.chargeT = e.k2T = 99; e.swingCd = GS.time + 9;',
      start: 'e.leapT = 0; e.busyT = 0;',
    },
    charge: {
      secs: 2.4,
      d: 260,
      step: 'e.tailT = e.lobT = e.vlT = e.leapT = e.k2T = 99; e.swingCd = GS.time + 9;',
      hurt: 1,
      start: 'e.chargeT = 0; e.busyT = 0; e.los = true;',
    },
    lay: {
      secs: 1.6,
      d: 200,
      step: 'e.tailT = e.lobT = e.vlT = e.leapT = e.chargeT = 99; e.swingCd = GS.time + 9;',
      hurt: 1,
      start: 'e.k2T = 0; e.busyT = 0;',
    },
    reel: { secs: 2, d: 150, step: still, start: 'e.stunT = 2;' },
    limp: { secs: 2.5, d: 220, step: still + ' e.busyT = 0; e.tailLimp = 3;' },
    die: { secs: 3, d: 150, start: "e.hp = 1; hurtEnemy(e, 50, false, 1, 0.3, 1, 'bolt', e.x, e.y);" },
  };
const b = await browser();
try {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  await pg.setViewportSize({ width: W, height: H });
  await pg.addStyleTag({ content: 'body > *:not(#gl){visibility:hidden!important} #gl{visibility:visible!important}' });
  for (let i = 0; i < 80 && !(await ev("typeof boss3dOn === 'function' ? boss3dOn() : abom3dOn()")); i++)
    await pg.waitForTimeout(250);
  await ev(`(() => { initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = {}; startPractice('abom'); GS.rsCap = GS.RS_MAX; resize(); __god();
    window.__sim = (n, f) => { for (let i = 0; i < n; i++) { const e = GS.boss || CINE.boss, P = GS.P; if (f && e) f(e, P);
        P.hp = S.maxHp; if (e && GS.state !== 'cine') P.aimA = Math.atan2(e.y - P.y, e.x - P.x);
        for (const x of GS.enemies) if (x !== e && x.type !== 'egg') x.dead = true; GS.queue.length = 0;
        update(1 / 60); tickWorld(1 / 60); if (GS.state === 'cine') updateCamera(1 / 60); }
      const e = GS.boss || CINE.boss || window.__e; if (e) { window.__e = e; const near = ${ZOOM ? 1 : 0}; if (near && ZK !== ${ZOOM || 1}) { ZK = ${ZOOM || 1}; resize(); } if (GS.state !== 'cine' || near) { const k = near ? 0 : 0.4;
        cam.x = e.x + (GS.P.x - e.x) * k - viewW / 2; cam.y = e.y + (GS.P.y - e.y) * k - 10 - (e.z || 0) * 0.3 - viewH / 2; } } };
    for (let i = 0; i < 400 && GS.state !== 'cine'; i++) __sim(1);
    return 1; })()`);
  let first = true;
  for (const [name, q] of Object.entries(SCENES)) {
    if (ONLY && !ONLY.split(',').includes(name)) continue;
    const dir = join(OUT, name);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    if (name !== 'entrance') {
      if (first || (await ev("GS.state === 'cine'")))
        await ev("for (let i = 0; i < 700 && GS.state === 'cine'; i++) { cineSkip(); __sim(1); } 1");
      await ev(`(() => { const e = GS.boss, P = GS.P; if (window.__ox === undefined) { window.__ox = e.x; window.__oy = e.y; } e.x = __ox; e.y = __oy; e.p3 = null; e.sp0 = e.sp0 || e.sp; e.sp = e.sp0; e.st = 'move'; e.act = null; e.z = 0; e.stunT = e.recT = e.tailLimp = 0; e.ph = 0; e.a = e.face = 2.2; e.vx = e.vy = 0; GS.ebullets.length = GS.pools.length = GS.mortars.length = 0;
        P.x = e.x + Math.cos(e.a) * ${q.d || 170}; P.y = e.y + Math.sin(e.a) * ${q.d || 170}; e.busyT = 1; __sim(30, (e, P) => { ${still} e.busyT = 1; e.sp = 0; }); if (${q.hurt || 0}) { e.hp = e.maxHp * 0.55; __sim(150, (e, P) => { ${still} e.busyT = 1; e.sp = 0; }); } e.sp = e.sp0; ${q.start || ''} return 1; })()`);
    }
    first = false;
    const n = Math.round(q.secs * FPS);
    for (let i = 0; i < n; i++) {
      const url = await ev(
        `(() => { __sim(${60 / FPS}, (e, P) => { ${q.step || ''} }); render(); return document.getElementById('gl').toDataURL('image/jpeg', 0.9); })()`
      );
      writeFileSync(join(dir, `f${String(i).padStart(4, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
    }
    if (SHEET)
      execFileSync('ffmpeg', [
        '-y',
        '-loglevel',
        'error',
        '-i',
        join(dir, 'f%04d.jpg'),
        '-vf',
        `scale=500:-1,tile=4x${Math.ceil(n / 4)}`,
        '-frames:v',
        '1',
        join(OUT, name + '.jpg'),
      ]);
  }
  if (errs.length) console.log('page errors:', errs.join(' | ').slice(0, 1500));
} finally {
  await b.close();
}
