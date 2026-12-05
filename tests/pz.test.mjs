/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Patient Zero's own fight: at its first turn the power goes (the lights round you out, red emergency lights left);
// at its last it changes in a scene of its own (the IV pole left lying in the road, a body of its own: no pole), and
// changed it throws itself at you.
import { openGame, check } from './lib/harness.mjs';

export const name = 'pz: the power cut, the change, the pounce';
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
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `the power out (${o.lit0} lamps), ${o.emerg} emergency lights; it changes in a scene, the pole left lying; it pounces`;
}
