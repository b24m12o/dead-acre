/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The level-up cards: fewer, and each worth more. A run ends around level 16. A card for one gun (Tight Choke, a gun's
// combo) is only offered for the gun in your hands or the one you've fired most of late, never for one riding in the
// wheel. Fast Hands' third rank is the speed loader; Double Tap makes the first shot from a fresh magazine two, any gun;
// the cut cards are gone.
import { openGame, check } from './lib/harness.mjs';

export const name = 'cards: fewer level-ups, gun cards for the gun you use, Fast Hands and Double Tap';
export async function run(b) {
  const { errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    const out = {};
    initAudio(); GS.meta.tutDone = true; GS.meta.hero = 'ranger'; begin(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play';
    GS.queue = []; for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0; GS.nightLive = false; GS.interT = 999;
    const P = GS.P, fr = n => { for (let i = 0; i < n; i++) { update(1 / 60); tickWorld(1 / 60); if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } } };
    let x = 0; for (let l = 1; l < 16; l++) x += need(l); out.xp16 = x;
    const ids = [...UP, ...EVOS].map(u => u.id);
    out.cut = ['quiet', 'magnet', 'setfeet', 'inferno', 'overclock', 'speedload'].filter(i => ids.includes(i));
    out.maxDmg = UP.find(u => u.id === 'dmg').max;
    // a shotgun in the wheel, the rifle in your hands and the only one fired: no Tight Choke
    giveGun('shotgun'); equip('rifle', true); GS.RUN.fired = { rifle: 40 };
    const has = id => upgradePool().some(u => u.id === id);
    out.chokeIdle = has('choke');
    GS.RUN.fired = { rifle: 40, shotgun: 90 }; out.chokeMost = has('choke');
    GS.RUN.fired = { rifle: 40 }; equip('shotgun', true); out.chokeHands = has('choke');
    // Fast Hands: 1.3, 1.3, then twice as fast again
    const k0 = S.reloadK; for (let i = 0; i < 3; i++) { LV.reload = (LV.reload || 0) + 1; UP.find(u => u.id === 'reload').apply(); }
    out.reload = +(S.reloadK / k0).toFixed(2);
    // Double Tap, with the rifle: the first shot after a reload is two rounds for one off the mag, the next is one
    equip('rifle', true); S.evo.dtap = 1; P.mag.rifle = magSize('rifle'); P.reload = 0; P.tap = 1;
    const shoot = () => { const m = P.mag.rifle, t = GS.RUN.metrics.triggers; P.fireCd = 0; firePlayer(P.x + 300, P.y, P, 0); fr(12); return [m - P.mag.rifle, GS.RUN.metrics.triggers - t]; };
    out.first = shoot(); out.second = shoot();
    P.mag.rifle = 0; P.ammo.rifle = 99; startReload(); fr(400); out.again = shoot();
    return JSON.stringify(out);
  })()`);
  const r = JSON.parse(o);
  check(r.xp16 > 4000 && r.xp16 < 5200, `level 16 should take about a run's experience (4,600): ${r.xp16}`);
  check(!r.cut.length, `the cut cards should be gone: ${r.cut}`);
  check(r.maxDmg === 4, `Hollow Points should have 4 ranks: ${r.maxDmg}`);
  check(!r.chokeIdle, 'Tight Choke should not be offered for a shotgun riding in the wheel');
  check(
    r.chokeMost && r.chokeHands,
    `but should be for the gun fired most, or in your hands: ${r.chokeMost} ${r.chokeHands}`
  );
  check(Math.abs(r.reload - 3.38) < 0.02, `Fast Hands three times should reload ×3.38: ×${r.reload}`);
  check(r.first[0] === 1 && r.first[1] === 2, `Double Tap: two rounds for one off the mag: ${r.first}`);
  check(r.second[0] === 1 && r.second[1] === 1, `then one: ${r.second}`);
  check(r.again[1] === 2, `and two again after a reload: ${r.again}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `level 16 at ${r.xp16} xp; Double Tap ${r.first[1]} then ${r.second[1]}; Fast Hands ×${r.reload}`;
}
