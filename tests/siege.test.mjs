/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// The siege night's boards: the dead that reach a boarded window stop there and pound on it, it gives in the end
// and they climb through; you nail a battered board back by standing still beside it; you can't walk through one.
import { openGame, check } from './lib/harness.mjs';

export const name = 'siege: the boards hold, give, and nail back';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.state = 'play'; GS.RUN.jobN = [];
    GS.wave = 5; GS.RUN.nextSig = { w: 6, s: 'siege' };
    const P = GS.P, out = {};
    startWave();
    const O = GS.obj;
    if (!O || O.type !== 'siege') return { err: 'no siege: ' + (O && O.type) };
    GS.queue = []; for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0;
    const fr = n => { for (let i = 0; i < n; i++) { update(1 / 60); tickWorld(1 / 60); P.hp = S.maxHp; for (const s of O.civ) s.hp = s.max; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } } };
    const bar = O.bars.find(x => !x.door), far = O.bars.find(x => x !== bar && !x.door) || bar;
    P.x = far.x - far.nx * 60; P.y = far.y - far.ny * 60; // inside, by another window, still
    const zs = [0, 1, 2].map(k => { const e = makeEnemy('skitter', bar.x + bar.nx * (60 + k * 30), bar.y + bar.ny * (60 + k * 30)); e.emerge = 1; e.sg = true; e.hp = e.maxHp = 2000; e.aw = 9; e.dmg = 9; return e; });
    const hp0 = bar.hp;
    fr(60 * 4);
    out.inside4 = zs.filter(e => inHouse(O, e.x, e.y)).length;
    out.pounded = hp0 - bar.hp;
    bar.hp = 1;
    for (let i = 0; i < 12 * 60 && !zs.some(e => e.sgIn || inHouse(O, e.x, e.y)); i++) fr(1);
    out.broke = bar.broken;
    out.zs = zs.map(e => [Math.round((e.x - bar.x) * bar.nx + (e.y - bar.y) * bar.ny), Math.round((e.x - bar.x) * -bar.ny + (e.y - bar.y) * bar.nx), e.st, e.sgIn ? 1 : 0]);
    out.through = zs.some(e => e.sgIn || inHouse(O, e.x, e.y));
    for (const e of zs) e.dead = true; GS.enemies.length = 0;
    // nailing back: stand still beside it
    P.x = bar.x - bar.nx * 40 * GK; P.y = bar.y - bar.ny * 40 * GK; P.vx = P.vy = 0;
    // one far off, held where it is, keeps the night (and the siege) going: with none left the night would end
    const keep = makeEnemy('skitter', P.x > WW / 2 ? 4 * TILE : WW - 4 * TILE, P.y > WH / 2 ? 4 * TILE : WH - 4 * TILE), kx0 = keep.x, ky0 = keep.y;
    keep.emerge = 1; keep.hp = keep.maxHp = 1e6; keep.dmg = 0; keep.aw = 0; keep.sg = false;
    const hold = () => { keep.x = kx0; keep.y = ky0; keep.vx = keep.vy = 0; keep.noProg = 0; };
    for (let i = 0; i < 60 * 3; i++) { hold(); fr(1); }
    out.fixed = !bar.broken && bar.hp > bar.max * 0.35;
    // you can't walk out through a board
    P.x = bar.x - bar.nx * 40 * GK; P.y = bar.y - bar.ny * 40 * GK;
    const kx = bar.nx, ky = bar.ny;
    for (let i = 0; i < 90; i++) { keys.add(kx > 0 ? 'd' : kx < 0 ? 'a' : ky > 0 ? 's' : 'w'); hold(); fr(1); }
    keys.clear();
    out.out = (P.x - bar.x) * bar.nx + (P.y - bar.y) * bar.ny > 10;
    // (nobody else tonight while each is tried: the last of a siege all come at once)
    O.finale = true; const only = f => { GS.queue = []; GS.enemies = GS.enemies.filter(e => e === keep || e === f); };
    // nor through one that's broken; and not while it's down either
    const dirs = b => (b.nx > 0 ? 'd' : b.nx < 0 ? 'a' : b.ny > 0 ? 's' : 'w');
    const by = b => { P.x = b.x - b.nx * 45; P.y = b.y - b.ny * 45; P.vx = P.vy = 0; };
    by(bar); bar.hp = 0; bar.broken = true; keys.add(dirs(bar));
    let most = -99; for (let i = 0; i < 90; i++) { hold(); bar.hp = 0; bar.broken = true; fr(1); most = Math.max(most, (P.x - bar.x) * bar.nx + (P.y - bar.y) * bar.ny); }
    keys.clear(); out.hole = Math.round(most);
    // every board can be nailed back from as near as it lets you, the door you came in by too: broken, or only battered
    out.each = O.bars.map(b => { const r = []; for (const down of [true, false]) { by(b); keys.add(dirs(b)); for (let i = 0; i < 40; i++) { only(); hold(); fr(1); } keys.clear(); b.broken = down; b.hp = down ? 0 : b.max * 0.5; for (let i = 0; i < 60 * 3; i++) { only(); hold(); fr(1); } r.push(!b.broken && b.hp > b.max * 0.95); } b.hp = b.max; return (b.door ? 'door ' : '') + r.join('/'); });
    // one in the gap: it says so, and it's no go; one waiting outside doesn't stop you
    const one = u => { P.x = bar.x - bar.nx * 32; P.y = bar.y - bar.ny * 32; P.vx = P.vy = 0; bar.broken = true; bar.hp = 0; bar.fix = 0; const e = makeEnemy('skitter', bar.x + bar.nx * u, bar.y + bar.ny * u); e.emerge = 1; e.hp = e.maxHp = 1e6; e.dmg = 0; GS.enemies.push(e); const x = e.x, y = e.y; let lab = ''; for (let i = 0; i < 60 * 2; i++) { only(e); hold(); e.x = x; e.y = y; e.vx = e.vy = 0; fr(1); if (i === 5) lab = (siegePrompt() || {}).label; } const ok = !bar.broken; e.dead = true; GS.enemies.splice(GS.enemies.indexOf(e), 1); return [lab, ok]; };
    out.gap = one(0); out.wait = one(26);
    keep.dead = true;
    return out;
  })()`);
  await pg.close();
  check(!o.err, o.err);
  check(o.inside4 === 0, `in the first 4 s the board should hold them all outside: ${o.inside4} got in`);
  check(o.pounded > 8, `the board should take a beating: it lost ${Math.round(o.pounded)} hp in 4 s`);
  check(
    o.broke && o.through,
    `a board at its last should give and let them through: broke ${o.broke}, through ${o.through}, the three at ${JSON.stringify(o.zs)}`
  );
  check(o.fixed, 'standing still beside a broken board should nail it back up');
  check(!o.out, 'you should not walk out through a board');
  check(o.hole < 0, `you get out through a broken one: ${o.hole}`);
  check(
    o.each.every(q => q.replace('door ', '') === 'true/true') && o.each.some(q => q.startsWith('door')),
    `not every board can be nailed back: ${o.each}`
  );
  check(o.gap[0] === 'Kill the one in the gap first' && !o.gap[1], `one of them in the gap: ${o.gap}`);
  check(o.wait[0] !== 'Kill the one in the gap first' && o.wait[1], `one of them waiting outside: ${o.wait}`);
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  return `held 4 s (−${Math.round(o.pounded)} hp), gave, nailed back, no walking through`;
}
