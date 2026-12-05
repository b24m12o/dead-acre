/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A building's dawn (game/inside.js): Main Street's pharmacy stands locked through its nights, with nobody in it.
// Its last dawn unlocks it with the dead shut in its rooms. They keep to their rooms and don't see you through a
// shut door. You clear it room by room, and the road out is marked once every room is clear.
import { openGame, check } from './lib/harness.mjs';

export const name = 'inside: the pharmacy, locked till its dawn, cleared room by room';
export async function run(b) {
  const { pg, errs, ev } = await openGame(b, { noFrames: true });
  const o = await ev(`(() => {
    const out = {};
    initAudio(); GS.meta.tutDone = true; begin(); GS.RUN.tut = null; GS.RUN.jobN = [];
    const I = INSIDE; if (!I) return { err: 'no pharmacy on Main Street' };
    const P = GS.P, fr = n => { for (let i = 0; i < n; i++) { update(1 / 60); tickWorld(1 / 60); P.hp = S.maxHp; if (GS.state === 'levelup') { GS.state = 'play'; $('levelup').hidden = true; } } };
    const room = id => I.rooms.find(r => r.id === id), mid = r => [(r.x + r.w / 2) * TILE, (r.y + r.h / 2) * TILE];
    const front = GS.doors.find(d => d.inside && d.locked);
    out.doors = GS.doors.filter(d => d.inside).length;
    out.locked = !!front;
    // through its nights: locked, however close you stand
    GS.queue = []; for (const e of GS.enemies) e.dead = true; GS.enemies.length = 0;
    if (front) { P.x = front.x + front.nx * 40; P.y = front.y + front.ny * 40; fr(40); out.stayedShut = front.open < 0.05; }
    // its dawn: the last at Main Street
    GS.wave = 2; GS.nightLive = true; GS.nightDone = false; GS.queue = []; nightCleared();
    for (let i = 0; i < 60 * 6 && !GS.inside; i++) { fr(1); GS.queue = []; }
    if (!GS.inside) return Object.assign(out, { err: 'the dawn never opened the pharmacy' });
    out.unlocked = !GS.doors.some(d => d.inside && d.locked);
    const dead = () => GS.enemies.filter(e => !e.dead && e.room);
    out.n = dead().length;
    out.inRooms = dead().every(e => { const r = room(e.room); return e.x > r.x * TILE && e.x < (r.x + r.w) * TILE && e.y > r.y * TILE && e.y < (r.y + r.h) * TILE; });
    out.road0 = !!GS.roadOut;
    // one in the stockroom, you on the shop floor just past its shut door: it doesn't see you
    const st = room('stock'), sd = GS.doors.find(d => { const tx = Math.floor(d.x / TILE), ty = Math.floor(d.y / TILE); return d.inside && tx >= st.x && tx < st.x + st.w && (ty === st.y || ty === st.y + st.h - 1); });
    if (sd) {
      const z = dead().find(e => e.room === 'stock' && !e.lurk) || dead().find(e => e.room === 'stock');
      const inS = (x, y) => x > st.x * TILE && x < (st.x + st.w) * TILE && y > st.y * TILE && y < (st.y + st.h) * TILE;
      const sgn = inS(sd.x + sd.nx * 60, sd.y + sd.ny * 60) ? -1 : 1; // the way out of the stockroom
      if (z) { z.x = sd.x - sgn * sd.nx * 70; z.y = sd.y - sgn * sd.ny * 70; z.vx = z.vy = 0; z.aw = 0; P.x = sd.x + sgn * sd.nx * 140; P.y = sd.y + sgn * sd.ny * 140; z.losT = 0; fr(2);
        out.doorShut = sd.open < 0.3; out.seesThrough = !!z.los; out.awareThrough = z.aw > 0; }
    }
    // room by room: walk into each, and whatever of theirs is in it goes down
    for (const id of ['shop', 'stock', 'office', 'back']) {
      const r = room(id); [P.x, P.y] = mid(r);
      for (const e of dead()) if (e.room === id || (e.x > r.x * TILE && e.x < (r.x + r.w) * TILE && e.y > r.y * TILE && e.y < (r.y + r.h) * TILE)) { e.hp = 0; killEnemy(e, 0, 'test'); }
      fr(20);
    }
    for (const e of dead()) { e.hp = 0; killEnemy(e, 0, 'test'); } // any that wandered off
    for (const id of ['shop', 'stock', 'office', 'back']) { [P.x, P.y] = mid(room(id)); fr(10); }
    out.rooms = GS.inside.rooms.map(r => r.id + (r.clear ? '+' : '-')).join(' ');
    out.done = GS.inside.done;
    fr(60 * 4);
    out.road = !!GS.roadOut;
    out.meds = GS.pickups.filter(k => k.k === 'hp').length;
    return out; })()`);
  await pg.close();
  check(!o.err, (o.err || '') + ' ' + JSON.stringify(o));
  check(o.doors >= 5, `the pharmacy's doors: ${o.doors}`);
  check(o.locked && o.stayedShut, `its street door should stay locked through its nights: ${JSON.stringify(o)}`);
  check(o.unlocked, 'its dawn should unlock it');
  check(o.n >= 7 && o.inRooms, `the dead shut in its rooms: ${o.n}, all in their rooms ${o.inRooms}`);
  check(!o.road0, 'the road out is marked only once it is clear');
  check(
    o.doorShut === undefined || (!o.seesThrough && !o.awareThrough),
    `one of them saw you through a shut door: ${JSON.stringify(o)}`
  );
  check(o.done && o.road, `cleared room by room, then the road out: ${o.rooms}, done ${o.done}, road ${o.road}`);
  check(!errs.length, 'page errors: ' + errs.slice(0, 3).join(' | '));
  return `${o.doors} doors, locked till its dawn; ${o.n} dead in its rooms${o.doorShut === undefined ? '' : ', blind through a shut door'}; ${o.rooms}, then the road out`;
}
