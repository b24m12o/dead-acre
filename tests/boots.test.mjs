/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// You and your people stand on your feet: standing still, each boot's sole is flat on the street, heel, ball and toe
// (they once stood on their toes, the heels off the ground and the boots bent up at the front), and the pistol put away
// is in the holster on the thigh, not beside it.
import { openGame, check } from './lib/harness.mjs';

export const name = 'boots: he stands with both soles flat on the street; the pistol put away is in its holster';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  for (let i = 0; i < 120 && !(await ev('fig3dOn() && !!FIG.models && !!FIG.models.hero')); i++)
    await pg.waitForTimeout(500);
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; GS.meta.hero = 'ranger'; begin(); GS.RUN.tut = null; GS.RUN.jobN = []; GS.state = 'play';
    GS.queue = []; for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0; GS.nightLive = false; GS.interT = 999;
    const P = GS.P, MM = FIG.models.hero, r = MM.rest, TWn = NB * 3 + 8, out = {};
    giveGun('rifle'); switchGun('rifle'); keys.clear(); P.vx = P.vy = 0;
    for (let f = 0; f < 120; f++) {
      cam.x = P.x - viewW / 2; cam.y = P.y - viewH / 2; mouse.x = (viewW * ZOOM) / 2 + 300; mouse.y = (viewH * ZOOM) / 2;
      P.hp = S.maxHp; update(1 / 60); tickWorld(1 / 60); fig3dFrame(); drawRanger(P);
    }
    // (a point of a bone, x forward and y to his right of the skeleton's middle, on the sole: how high it is)
    const at = (b, x) => { const q = P._r3 * TWn * 4 + b * 12 + 8; return DATA[q] * x + DATA[q + 1] * r[b][1] + DATA[q + 3]; };
    out.soles = [16, 20].flatMap(b => [at(b, -2), at(b, 3), at(b + 1, 6)]).map(z => +z.toFixed(2));
    // where the pistol's grip is against his right thigh, in the model's units
    const q = P._r3 * TWn * 4 + 14 * 12, A = awayAt(P, DATA, P._r3 * TWn * 4, 'pistol'), d = [DATA[q + 3], DATA[q + 7], DATA[q + 11]].map((x, i) => A.at[i] - x), k2 = (MM.scale * FIGK) ** 2;
    out.grip = [0, 1, 2].map(j => +((DATA[q + j] * d[0] + DATA[q + 4 + j] * d[1] + DATA[q + 8 + j] * d[2]) / k2).toFixed(2));
    return out;
  })()`);
  await pg.close();
  check(
    o.soles.every(z => Math.abs(z) < 0.5),
    `standing, his boots should be flat on the street: heel, ball and toe of each are ${o.soles} off it`
  );
  // (the holster's middle: tools/mesh/living.mjs, lholst)
  check(
    Math.abs(o.grip[0] + 1.9) < 0.6 && Math.abs(o.grip[1] - 7.9) < 0.3,
    `the pistol should be put away in the holster: its grip is at ${o.grip} of his thigh`
  );
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `soles ${Math.min(...o.soles)} to ${Math.max(...o.soles)} off the street`;
}
