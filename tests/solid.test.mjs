/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The street's fixed things are solid (world/physics.js): walking straight at a hydrant, a mailbox, a bench, a traffic
// light's pole, a stop sign's pole or a street lamp's, you're kept off it; the light things (a trash can, a cone) you
// shove along instead.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openGame, check, ROOT } from './lib/harness.mjs';

const BOT = readFileSync(join(ROOT, 'tests/bot/bot.js'), 'utf8') + ';0'; // (its stick: __pad, __kmApply)
export const name = 'solid: the street things you walk into stop you';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  await ev(BOT);
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.district = 'town'; newRun(); GS.state = 'play'; GS.RUN.tut = null; __god(); resize();
    const P = GS.P, fr = n => { for (let i = 0; i < n; i++) { update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); P.hp = S.maxHp; GS.queue = []; for (const e of GS.enemies) e.dead = true; } };
    const out = {}, seen = new Set(), want = ['hydrant', 'mailbox', 'bench', 'tlight', 'stop'];
    const list = GS.decor.filter(d => want.includes(d.kind) && !d.down && !seen.has(d.kind) && seen.add(d.kind)).map(d => [d.kind, d.x, d.y]).concat(lamps.slice(0, 1).map(L => ['lamp', L.bx, L.by]));
    for (const [k, x, y] of list) { let best = 1e9;
      for (const t of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const sx = x + Math.cos(t) * 50, sy = y + Math.sin(t) * 50; if (solidPt(sx, sy)) continue; P.x = sx; P.y = sy; P.vx = P.vy = 0; fr(3);
        for (let i = 0; i < 80; i++) { const dx = x - P.x, dy = y - P.y, L = Math.hypot(dx, dy) || 1; __pad.lx = dx / L; __pad.ly = dy / L; __kmApply(); fr(1); best = Math.min(best, Math.hypot(P.x - x, P.y - y)); } }
      __pad.lx = __pad.ly = 0; __kmApply(); if (best < 1e9) out[k] = +best.toFixed(1); }
    out.r = P.r; return out; })()`);
  await pg.close();
  const kinds = Object.keys(o).filter(k => k !== 'r');
  check(kinds.length >= 5, `the town should have most of them to try: ${JSON.stringify(o)}`);
  const through = kinds.filter(k => o[k] < o.r);
  check(
    !through.length,
    `walking straight at them, you shouldn't get into them: ${through.join(', ')} (${JSON.stringify(o)})`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return kinds.map(k => `${k} ${o[k]}`).join(', ') + ' px off at the nearest';
}
