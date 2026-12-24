/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What you read at a glance: the frame-rate counter stands clear over the gun's panel, a reload runs round the sights
// (a piece a shell for a pump), a card's painted end says what kind it is, and the aim preview in Settings has one of
// the game's own dead walking through it.
import { openGame, check } from './lib/harness.mjs';

export const name = 'readouts: frame rate, reload ring, card colours, the aim preview';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true, draw: true });
  await pg.setViewportSize({ width: 1280, height: 720 });
  const o = JSON.parse(
    await ev(`(() => {
    const out = {}, now0 = performance.now, raf0 = requestAnimationFrame; let T = 5000, q = null;
    resize(); GS.meta.tutDone = true;
    // the preview, on a clock of its own: an empty street, then someone crossing it
    performance.now = () => T; requestAnimationFrame = f => { q = f; return 1; };
    localStorage.setItem('rr_settab', 'display'); openSettings('menu');
    const step = () => { const f = q; q = null; f && f(T); }, cv = $('chPrev'), px = () => cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    for (let i = 0; i < 30; i++) step();
    const at = ms => { T = 5000 + ms; step(); return px(); }, diff = (a, c) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]) > 60) n++; return n / (a.length / 4); };
    const clock = GS.time, crowd = GS.enemies.length, a = at(1100), c = at(1500), e = at(1900); out.walk = [diff(a, c), diff(c, e)]; out.clock = GS.time === clock && GS.enemies.length === crowd;
    $('settings').hidden = true; step(); performance.now = now0; requestAnimationFrame = raf0;
    // a run, the counter on
    initAudio(); begin(); resize(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play'; GS.queue = []; GS.meta.hud.fps = true;
    const go = n => { for (let i = 0; i < n; i++) { update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); } };
    go(30); updateHud(); HUDF.t = 0; updateHud(); render(); drawUI();
    const R = hudRects(), f = R.find(r => r.id === 'fps'), g = R.find(r => r.id === 'gunPlate'); out.fps = !!f && !!g && f.b <= g.t && f.r <= VW;
    const ink = r => { const k = uic.width / VW, d = ui.getImageData(r.l * k, r.t * k, (r.r - r.l) * k, (r.b - r.t) * k).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 120) n++; return n; };
    out.fpsInk = f ? ink(f) : 0;
    // the ring: how much of it is filled, early and late
    const amber = () => { mouse.seen = true; mouse.x = 700; mouse.y = 300; render(); drawUI(); const k = uic.width / VW, w = 90 * k, d = ui.getImageData(700 * k - w / 2, 300 * k - w / 2, w, w).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] > 230 && d[i + 2] < 170 && d[i + 1] > 180) n++; return n; };
    out.ring = {};
    for (const [gun, left] of [['rifle', 3], ['shotgun', 1]]) { giveGun(gun); equip(gun, true); go(40); GS.P.mag[gun] = left; startReload(); go(12); const a0 = amber(); go(60); out.ring[gun] = [a0, amber(), GS.P.reload > 0]; GS.P.reload = 0; }
    // the cards
    const kind = u => { GS.picks = [u]; renderPicks(); return document.querySelector('#cards .card').dataset.kind; }, up = i => UP.find(u => u.id === i);
    out.kinds = [kind(up('reload')), kind(up('hull')), kind(up('scav')), kind(up('dugin')), kind(Object.assign({ evo: true, cat: 'Combo', max: 1 }, EVOS[0]))].join();
    return JSON.stringify(out);
  })()`)
  );
  check(o.walk[0] > 0.04 && o.walk[1] > 0.04, `nobody walks through the aim preview: ${JSON.stringify(o.walk)}`);
  check(o.clock, 'the aim preview left its mark on the game');
  check(o.fps && o.fpsInk > 40, `the frame-rate counter is hidden: ${o.fps}, ${o.fpsInk}`);
  for (const g of ['rifle', 'shotgun'])
    check(
      o.ring[g][2] && o.ring[g][1] > o.ring[g][0] * 1.5 && o.ring[g][0] > 5,
      `no reload ring filling for the ${g}: ${o.ring[g]}`
    );
  check(o.kinds === 'gun,body,gear,hero,combo', `card kinds: ${o.kinds}`);
  check(!errs.length, errs.slice(0, 2).join(' | '));
  return `ring ${JSON.stringify(o.ring)}; cards ${o.kinds}`;
}
