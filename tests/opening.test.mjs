/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The first ten minutes: a new player has one of the dead in sight within seconds, is taught by fighting (the four
// lines of the training, reloading when the gun runs low), and goes straight on into a first night with a crowd in it.
// The first cards come up on that night; the second night is a small horde, with a kit to meet it. Someone who knows
// the game gets the first gun without the training.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openGame, check, ROOT } from './lib/harness.mjs';

export const name = 'opening: into the fight in seconds, a full first night, a small horde on the second';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const bot = readFileSync(join(ROOT, 'tests/bot/bot.js'), 'utf8') + ';0';
  await ev(
    `(() => { initAudio(); GS.meta.tutDone = false; GS.meta.stats = {}; GS.meta.tips = {}; GS.meta.district = 'town'; GS.meta.hero = 'ranger'; begin(false); return 1; })()`
  );
  await ev(bot);
  const o = await ev(`(() => { const o = { steps: [] }; window.__noAb = 1; let t = 0, tut = false, k0 = 0;
    const step = play => { if (GS.state === 'levelup') { if (GS.pickSource === 'level' && o.card === undefined) o.card = GS.nightDone ? 'dawn' : 'night ' + GS.wave; GS.luOpenT = 0; choose(0); return; }
      if (play) __bot2(); else { mouse.down = false; __pad.lx = __pad.ly = 0; __kmApply(); } GS.P.hp = S.maxHp; update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); t += 1 / 60; };
    const seen = () => GS.enemies.some(e => !e.dead && e.emerge > 0.5 && e.x > cam.x && e.x < cam.x + viewW && e.y > cam.y && e.y < cam.y + viewH);
    while (t < 150 && !(tut && !GS.RUN.tut)) { const T = GS.RUN.tut; if (T) { tut = true; const k = T.i < 0 ? '' : $('hint').textContent.slice(0, 12); if (k && !o.steps.includes(k)) o.steps.push(k); if (T.low) { o.low = true; } if (T.i === 3 && T.t > 2) { GS.P.abT = 0; useAbility(); } if (T.i === 1 && T.t > 2 && !o.rolled) { o.rolled = 1; GS.P.dashCd = 0; tryDash(); } }
      step(!T || T.t > 1.5); if (o.seen === undefined && seen()) o.seen = +t.toFixed(1); }
    o.trained = +t.toFixed(1); o.guns = GS.P.owned.length; k0 = GS.kills; const t1 = t;
    while (t < t1 + 240 && !GS.nightDone) step(true);
    o.n1 = { kills: GS.kills - k0, secs: Math.round(t - t1), done: GS.nightDone };
    const t2 = t; let kit = false; while (t < t2 + 60 && GS.wave < 2) { step(true); if (GS.RUN.kitDue || Object.values(GS.RUN.traps || {}).some(n => n > 0)) kit = true; }
    o.dawn = Math.round(t - t2); o.kit = kit; o.h = GS.horde && { n: GS.horde.n, small: GS.horde.small };
    const t3 = t; while (t < t3 + 60 && GS.horde && !GS.horde.alert) step(true); o.alert = Math.round(t - t3);
    let near = 0; const t4 = t; while (t < t4 + 25 && !near) { step(true); near = GS.enemies.some(e => e.horde && !e.dead && Math.hypot(e.x - GS.P.x, e.y - GS.P.y) < 320) ? 1 : 0; } o.near = near ? Math.round(t - t4) : -1;
    return o; })()`);
  // someone who's played: no training, the first gun a few seconds in, once
  const v =
    await ev(`(() => { GS.meta.tutDone = true; GS.meta.stats = { maxNight: 6 }; begin(false); GS.state = 'play'; let n = 0, t = 0; const seen = new Set();
    while (t < 14) { GS.enemies.length = 0; GS.P.hp = S.maxHp; update(1 / 60); tickWorld(1 / 60); t += 1 / 60; for (const c of GS.crates) if (c.gun && !seen.has(c)) { seen.add(c); n++; } }
    return { tut: !!GS.RUN.tut, n, due: !!GS.RUN.tutCase }; })()`);
  await pg.close();
  check(o.seen !== undefined && o.seen < 4.5, `one of the dead should be in sight within seconds: ${o.seen}`);
  check(o.steps.length === 4 && o.trained < 75, `four steps, and quick: ${JSON.stringify(o)}`);
  check(o.guns >= 2, `the training should leave you with a second gun: ${o.guns}`);
  check(o.n1.done && o.n1.kills >= 36, `the first night should have a crowd in it, and end: ${JSON.stringify(o.n1)}`);
  check(o.card === 'night 1', `the first cards should come up on the first night: ${o.card}`);
  check(
    o.kit && o.h && o.h.small && o.h.n === 60,
    `a small horde on the second night, with a kit: ${JSON.stringify(o)}`
  );
  check(o.alert <= 25 && o.near >= 0, `it should be on you soon: awake after ${o.alert} s, by you ${o.near} s on`);
  check(
    !v.tut && v.n === 1 && v.due,
    `someone who has played gets the first gun on the first night: ${JSON.stringify(v)}`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `in sight at ${o.seen} s, trained at ${o.trained} s; night 1 ${o.n1.kills} kills in ${o.n1.secs} s; horde of ${o.h.n} awake ${o.alert} s into night 2, by you ${o.near} s on`;
}
