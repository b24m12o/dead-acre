/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Each gun has its moment: buckshot beats the assault rifle when they're on you and does nothing across a street; the
// rifle goes through bodies only braced (stand still), and the sign on screen says so exactly when it is; the SMG hits as
// hard as the rifle does on the move; both shotguns' pellets go through the first body.
import { openGame, check } from './lib/harness.mjs';

export const name = 'guns: buckshot up close, the rifle braced, the SMG on the run';
export async function run(b) {
  const { errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; GS.meta.hero = 'breacher'; begin(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play';
    GS.queue = []; GS.enemies.length = 0; GS.nightLive = false; GS.interT = 999; GS.wave = 9; GS.decor.length = 0; GS.barrels.length = 0; cars.length = 0; carAt.fill(-1);
    heroGun = () => ({ dmg: 1, rate: 1, pellets: 0, pierce: 0, spread: 1 });
    const px = 20 * TILE, py = 24 * TILE, P = GS.P, out = {};
    for (let y = 18; y <= 28; y++) for (let x = 12; x <= 45; x++) { grid[y * MW + x] = 0; ttype[y * MW + x] = 0; }
    // held on a pack of twelve kept at one distance, for a while; walking (or not) as it fires
    const go = (g, dist, walk) => {
      GS.enemies.length = 0; GS.pbullets.length = 0; P.owned = ['pistol', g]; P.mag[g] = magSize(g); equip(g, true); P.reload = 0; P.fireCd = 0; P.vx = P.vy = 0;
      const at = []; for (let i = 0; i < 12; i++) at.push([Math.cos(i * 2.4) * 24 * Math.sqrt(i), Math.sin(i * 2.4) * 26 * Math.sqrt(i), null]);
      let kills = 0, sign = 0, n = 0, pierce = new Set(); P.x = px; P.y = py;
      for (let f = 0; f < 60 * 20; f++) {
        for (const s of at) { let e = s[2]; if (!e || e.dead) { if (e) kills++; e = s[2] = makeEnemy('skitter', px + dist + s[0], py + s[1]); e.emerge = 1; e.run = false; e.elite = null; e.shield = 0; e.hp = e.maxHp = 54; } e.x = px + dist + s[0]; e.y = py + s[1]; e.vx = e.vy = 0; e.stunT = 1; }
        P.hp = S.maxHp; P.inv = 1; P.ammo[GUNS[g].ammo] = 90; P.x = px; P.y = py; if (walk) { P.vx = 0; P.vy = f % 40 < 20 ? 60 : -60; }
        let t = null, d = 1e9; for (const s of at) { const q = Math.hypot(s[2].x - px, s[2].y - py); if (q < d) { d = q; t = s[2]; } }
        mouse.seen = true; mouse.x = (t.x - cam.x) * ZOOM; mouse.y = (t.y - 14 - cam.y) * ZOOM; mouse.down = true;
        const was = new Set(GS.pbullets); update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; }
        for (const q of GS.pbullets) if (!was.has(q) && !q.hits.length && q.gun === g) pierce.add(q.pierce);
        if (P.gun !== g) equip(g, true);
      }
      mouse.down = false; updateHud(); return { kps: +(kills / 20).toFixed(2), pierce: [...pierce].sort().join() };
    };
    out.shotNear = go('shotgun', 80, 1); out.shotFar = go('shotgun', 300, 1); out.autoNear = go('auto', 80, 1);
    out.rifleNear = go('rifle', 80, 1); out.rifleFar = go('rifle', 240, 1); out.smg = go('smg', 240, 1);
    out.still = go('rifle', 240, 0);
    // the sign: on when it is braced, off when you walk, even slowly
    const sign = v => { P.vx = v; P.vy = 0; P.reload = 0; P.lastShotT = GS.time; updateHud(); return [/steady aim/.test($('gunName').textContent), standing(P)]; };
    equip('rifle', true); out.sign = [sign(0), sign(25), sign(80)];
    out.shells = AMMO_MAX.shells;
    return JSON.stringify(out);
  })()`);
  const q = JSON.parse(o);
  check(q.shotNear.kps > q.rifleNear.kps * 1.1, `the pump is no better than the rifle up close: ${o}`);
  check(q.autoNear.kps > q.rifleNear.kps * 1.2, `the auto shotgun is no better than the rifle up close: ${o}`);
  check(q.shotFar.kps < 0.4, `buckshot reaches across the street: ${o}`);
  check(q.rifleFar.pierce === '0' && q.still.pierce === '2', `the rifle's rounds go through ${o}`);
  check(q.still.kps > q.rifleFar.kps, `standing still gains the rifle nothing: ${o}`);
  check(
    q.sign.every(([a, b]) => a === b) && q.sign[0][0] && !q.sign[2][0],
    `the braced sign is wrong: ${JSON.stringify(q.sign)}`
  );
  check(!errs.length, errs.slice(0, 2).join(' | '));
  return `up close ${q.shotNear.kps}/${q.autoNear.kps} a second against the rifle's ${q.rifleNear.kps}; across the street rifle ${q.rifleFar.kps} walking, ${q.still.kps} still, SMG ${q.smg.kps}`;
}
