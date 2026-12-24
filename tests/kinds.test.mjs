/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The kinds that ask their own thing: the moth drifts at you blind in the dark, rears and charges once your light is
// on it, and gives up when the light leaves it; the elite runner darts in, swipes, falls back out of your light and
// comes again, never faster than you; every walker elite brings a trait; and the middle surge of a night is a
// pairing, its wall from one side and its flankers round the other.
import { openGame, check } from './lib/harness.mjs';

export const name = 'kinds: the moth and your light, the elite runner hits and runs, the pairing surge';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play'; GS.dir = null; __god();
    const P = GS.P, out = {};
    const clear = () => { for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0; GS.queue.length = 0; };
    // open ground round you
    let spot = null; for (let t = 0; t < 60000 && !spot; t++) { const x = 700 + Math.random() * (WW - 1400), y = 700 + Math.random() * (WH - 1400); let ok = true;
      for (let dx = -220; dx <= 220 && ok; dx += 20) for (let dy = -220; dy <= 220 && ok; dy += 20) if (blockPt(x + dx, y + dy)) ok = false; if (ok) spot = [x, y]; }
    spot = spot || [P.x, P.y];
    const aimAt = (x, y) => { cam.x = P.x - viewW / 2; cam.y = P.y - viewH / 2; mouse.x = (x - cam.x) * ZOOM; mouse.y = (y - cam.y) * ZOOM; mouse.seen = true; };
    const step = (n, aim) => { for (let i = 0; i < n; i++) { P.x = spot[0]; P.y = spot[1]; P.vx = P.vy = 0; aim(); update(1 / 60); tickWorld(1 / 60);
      if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } GS.state = 'play'; P.hp = S.maxHp; } };
    // the moth: 220 px off to your right, the light pointed left, away from it
    clear(); GS.wave = 9; P.x = spot[0]; P.y = spot[1];
    const m = makeSpecial('moth', spot[0] + 210, spot[1]); if (!GS.enemies.includes(m)) GS.enemies.push(m); m.emerge = 1; m.hp = m.maxHp = 1e6;
    const dM = () => Math.hypot(m.x - P.x, m.y - P.y);
    out.d0 = Math.round(dM()); let rushed = false;
    step(120, () => aimAt(P.x - 300, P.y)); out.darkD = Math.round(dM()); out.darkSt = m.mst || 'dark'; rushed = rushed || m.mst === 'rush';
    out.darkRush = rushed;
    // the light on it
    let t = -1; for (let i = 0; i < 60 && t < 0; i++) { step(1, () => aimAt(m.x, m.y)); if (m.mst === 'rush') t = i / 60; }
    out.rushT = t; m.x = spot[0] + 210; m.y = spot[1]; let v = 0; for (let i = 0; i < 40; i++) { step(1, () => aimAt(m.x, m.y)); v = Math.max(v, Math.hypot(m.vx, m.vy)); } out.rushV = Math.round(v); out.rushSt = m.mst; out.speed = Math.round(S.speed);
    // the light off it again: it gives up
    m.x = spot[0] + 210; m.y = spot[1]; step(110, () => aimAt(P.x - 300, P.y)); out.after = m.mst || 'dark';
    // the elite runner, 300 px off: it comes in, swipes and goes, more than once, and never outpaces you
    clear(); const r = makeEnemy('skitter', spot[0], spot[1] - 220); r.emerge = 1; makeElite(r); setTrait(r, 'runner'); r.hp = r.maxHp = 1e6; r.aw = 9;
    out.rTrait = r.trait; out.rSp = Math.round(r.sp); let outs = 0, prev = r.hr, minD = 1e9, maxAfter = 0;
    for (let i = 0; i < 60 * 9; i++) { step(1, () => aimAt(P.x, P.y - 300)); if (r.hr === 'out' && prev !== 'out') outs++; prev = r.hr;
      const d = Math.hypot(r.x - P.x, r.y - P.y); minD = Math.min(minD, d); if (outs && r.hr === 'out') maxAfter = Math.max(maxAfter, d); }
    out.outs = outs; out.minD = Math.round(minD); out.backTo = Math.round(maxAfter);
    // every walker elite has a trait
    clear(); let plain = 0; for (let i = 0; i < 40; i++) { const e = makeEnemy('skitter', spot[0], spot[1]); makeElite(e); if (!e.trait) plain++; e.dead = true; }
    out.plain = plain; clear();
    // the pairing: night 7's middle surge opens with its walls, its flankers right after
    GS.wave = 6; GS.RUN.nextSig = { w: 7, s: null }; startWave(); const sg = GS.RUN.sg, seg = GS.queue.slice(sg.cuts[0], sg.cuts[1]);
    out.pair = !!sg.pair; out.segHead = seg.slice(0, 10);
    out.wallsFirst = ['beetle', 'shield'].includes(seg[0]);
    out.flankIn = seg.slice(0, 12).some(t => ['hound', 'climb', 'runpack'].includes(t));
    out.qLen = GS.queue.length; out.m = sg.m;
    return out;
  })()`);
  await pg.close();
  check(
    !o.darkRush && o.darkD < o.d0 - 20,
    `in the dark the moth should drift toward you, blind: ${o.d0} → ${o.darkD} px, ${o.darkSt}`
  );
  check(o.rushT > 0 && o.rushT < 0.8, `with the light on it, it should rear and charge within a beat: ${o.rushT} s`);
  check(
    o.rushV > o.speed * 0.6 && o.rushV < o.speed,
    `its charge should be near your pace, never over: ${o.rushV} px/s, you ${o.speed}`
  );
  check(o.after === 'dark', `with the light off it a while, it should give up the charge: ${o.after}`);
  check(
    o.rTrait === 'runner' && o.rSp < o.speed,
    `the elite runner should be under your pace: ${o.rSp} px/s, you ${o.speed}`
  );
  check(o.outs >= 2, `the elite runner should hit and fall back more than once in 9 s: ${o.outs}`);
  check(o.backTo > 80, `after a swipe it should fall well back: ${o.backTo} px`);
  check(o.plain === 0, `every walker elite should bring a trait: ${o.plain} of 40 plain`);
  check(
    o.pair && o.wallsFirst && o.flankIn,
    `the middle surge should open with its wall, flankers right after: ${JSON.stringify(o.segHead)}`
  );
  check(o.qLen === o.m, `the pairing only rearranges the night: ${o.qLen} of ${o.m}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `moth charges ${o.rushT.toFixed(2)} s after the light finds it at ${o.rushV} px/s; elite runner in and out ${o.outs}× in 9 s; pairing opens ${o.segHead.slice(0, 3).join(', ')}`;
}
