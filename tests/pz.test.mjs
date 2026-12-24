/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Patient Zero's own fight: at its first turn the power goes (the lights round you out, red emergency lights left);
// at its last it changes in a scene of its own (the IV pole left lying in the road, a body of its own: no pole), and
// changed it throws itself at you.
import { openGame, check } from './lib/harness.mjs';

export const name = 'pz: the power cut, the change, the pounce, and Daniel at rest';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; GS.meta.bossSeen = { pz: 1 }; begin(); GS.RUN.tut = null;
    GS.RUN.journey = true; GS.RUN.layout = 'hospital'; GS.RUN.district = 'cemetery'; GS.RUN.stop = 7; newRun(); GS.state = 'play'; __god();
    const st = n => { for (let i = 0; i < n; i++) { if (GS.state === 'levelup') { GS.luOpenT = 0; choose(0); } update(1 / 60); tickWorld(1 / 60); updateCamera(1 / 60); GS.P.hp = S.maxHp; GS.queue = []; } };
    GS.wave = 14; GS.queue = []; GS.enemies.length = 0; GS.interT = 99; startWave();
    for (let i = 0; i < 2000 && (!GS.boss || GS.state === 'cine'); i++) st(1);
    const q = GS.boss; if (!q || q.btype !== 'pz') return { err: 'no Patient Zero: ' + (q && q.btype) };
    const out = {}, lit = () => lamps.filter(L => !L.down && !L.off && Math.hypot(L.bx - GS.P.x, L.by - GS.P.y) < 1600).length;
    out.lit0 = lit();
    q.hp = q.maxHp * 0.6; st(60 * 5);
    out.lit1 = lit(); out.emerg = lamps.filter(L => L.emerg).length + (GS.emerg || []).length;
    q.hp = q.maxHp * 0.3; st(2);
    out.scene = GS.state === 'cine' && CINE.key === 'pzchange';
    for (let i = 0; i < 600 && GS.state === 'cine'; i++) st(1);
    out.mut = !!q.mut; out.pole = (GS.lying || []).some(l => l.m === 'ivpole');
    out.model = giantKey(q);
    out.pounce = false;
    for (let i = 0; i < 60 * 15 && !out.pounce; i++) { if (Math.hypot(q.x - GS.P.x, q.y - GS.P.y) < 160 * GK) { GS.P.x = q.x + 300 * GK; } st(1); if (q.st === 'crouch') out.pounce = true; }
    // down: every one of them stops and turns to him, his sister says goodbye, and only then do they go
    GS.RUN.haleOk = true;
    const near = []; for (let i = 0; i < 12; i++) { const z = makeEnemy('skitter', GS.P.x + Math.cos(i) * 170, GS.P.y + Math.sin(i) * 120); z.emerge = 1; z.aw = 9; near.push(z); }
    if (GS.state === 'cine') { CINE.age = 1; cineSkip(); } q.z = 0; q.st = 'move'; killEnemy(q, 99, 'bolt', 1, 0); st(60);
    const up = near.filter(z => !z.dead);
    out.hush = up.length > 5 && up.every(z => z.hush > 0 && Math.hypot(z.vx, z.vy) < 60);
    for (let i = 0; i < 60 * 4 && GS.state !== 'cine'; i++) st(1);
    out.rest = GS.state === 'cine' && CINE.key === 'pzrests'; st(140);
    out.turned = up.filter(z => !z.dead && Math.abs(angDiff(z.a, Math.atan2(q.y - z.y, q.x - z.x))) < 0.4).length / up.length;
    out.bye = (GS.radioCur && GS.radioCur.t || '') + GS.radioQ.map(r => r.t).join();
    for (let i = 0; i < 900 && GS.state === 'cine'; i++) st(1); st(5);
    out.go = up.filter(z => !z.dead).every(z => !(z.hush > 0) && z.rout > 0);
    for (let i = 0; i < 60 * 9 && !GS.evac; i++) st(1); out.evac = !!GS.evac;
    return out; })()`);
  await pg.close();
  check(!o.err, o.err);
  check(
    o.lit0 > 0 && o.lit1 === 0 && o.emerg > 0,
    `the power should go at its first turn: lamps lit near you ${o.lit0} → ${o.lit1}, ${o.emerg} emergency lights`
  );
  check(o.scene, 'its last turn should be a scene: it changes');
  check(
    o.mut && o.pole && o.model === 'pz2',
    `changed: ${o.mut}, the pole left lying: ${o.pole}, its body: ${o.model}`
  );
  check(o.pounce, 'changed, it should throw itself at you');
  check(
    o.hush && o.rest && o.turned > 0.8 && o.go,
    'Daniel down, they should stop, turn to him, then go: ' + JSON.stringify(o)
  );
  check(/You can rest now, Daniel/.test(o.bye), 'his sister should say goodbye: ' + o.bye);
  check(o.evac, 'and then the chopper comes');
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `the power out (${o.lit0} lamps), ${o.emerg} emergency lights; it changes in a scene, the pole left lying; it pounces; down, they stand and turn to him`;
}
