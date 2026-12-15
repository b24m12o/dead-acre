/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// A building's dawn: the last dawn at some places you leave on foot, before the road out is marked (route.js: a
// stop's inside; the building is world/buildings.js). Its street door has been locked since the first night, so the
// dead shut in with it are still in there, one room's worth behind each door, standing about in the dark or lying
// among the bodies. They keep to their rooms till they see or hear you (a shut door between: they don't see you; a
// gunshot: the whole building does).
// Each building has something to get out of it, and a small knot of things in the way, all of them things you can
// see and pick up or stand at. Main Street's pharmacy: the convoy's driver is out of insulin, and the insulin is in
// the stockroom, behind a steel roller shutter that runs on the power, and the power is out: the breaker cabinet in
// the back room has blown its fuse. The spare fuses are in the manager's office, and the office is locked; the
// pharmacist, still in her white coat on the shop floor, has the keys (they jingle; or shoot the office door in).
// Each step is marked and named on the objective line. The power brings the store's alarm back on with it, and the
// shutter's motor is slow: you hold the shop while it grinds up and the alarm calls the street's dead in, then duck
// under it for the insulin.
// Rooms still count off as you clear them ('Office clear'), but what ends it is getting what you came for: the road
// out is marked then.
import { reachPt, solidPt } from '../world/nav.js';
import { finishObjective } from './objective-flow.js';
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { TAU, d2, pick, rand } from '../core/util.js';
import { MW, TILE, cars, grid } from '../world/map.js';
import { INSIDE } from '../world/buildings.js';
import { makeEnemy } from '../actors/enemies.js';
import { makeLurker } from './combat.js';
import { dropAmmo } from './state.js';
import { RADIO, radio } from '../audio/radio.js';
import { sfx } from '../audio/sfx.js';
import { chips, floatText, sparks } from '../render/effects.js';
import { showStreak } from '../ui/callouts.js';
import { STOPS, stopAt } from './route.js';
import { startFlare } from './gadgets.js';
import { makeNoise } from './noise.js';
import { freeSpot, makeSurvivor } from '../actors/backups.js';
import { tickBoards } from './boards.js';
import { breakTile } from '../world/physics.js';

// what each thing is called when you pick it up
export const ITEM_NAME = {
  key: 'Keys',
  fuse: 'Fuse',
  cutters: 'Bolt cutters',
  insulin: 'Insulin',
  master: 'Master key',
  diesel: 'Diesel',
};
// each building's rooms: who's in them, where they'd have been when it locked (in the building's own tiles from its
// corner: [how, x, y, chance]; how: stand, lying (playing dead), keys (the one carrying them)), what's left on the
// shelves (meds, ammo: anywhere clear on the floor), the building's own things and just where ([kind, x, y]), and what
// it's called on the way past. The pharmacy: the pharmacist behind her dispensing counter, a cashier behind the
// checkout, two down the aisles, one lying in the broken glass inside the door; the staff who ran into the stockroom
// and pulled its shutter down after them, at the shutter still; the manager slumped at his desk; one at the alley
// door. The insulin by the fridge it fell out of, the fuse by the desk, the bolt cutters by the alley door
export const INSIDES = {
  pharmacy: {
    name: 'The pharmacy',
    goal: 'insulin',
    rooms: {
      shop: {
        name: 'Shop floor',
        dead: [
          ['keys', 1.6, 4.4],
          ['stand', 9.1, 5.4],
          ['stand', 5.5, 5.6],
          ['stand', 4.6, 6.7, 0.6],
          ['lying', 6.6, 7.5],
        ],
      },
      stock: {
        name: 'Stockroom',
        dead: [
          ['stand', 2.4, 2.4],
          ['stand', 1.6, 2.5],
          ['stand', 3.4, 2.4, 0.5],
        ],
        meds: 2,
        items: [['insulin', 1.5, 2.3]],
      },
      office: { name: 'Office', dead: [['lying', 5.7, 2.4]], meds: 1, items: [['fuse', 6.7, 2.4]] },
      back: {
        name: 'Back room',
        dead: [
          ['stand', 9.4, 1.6],
          ['lying', 8.4, 2.5],
        ],
        ammo: 1,
      },
    },
    start: 'inPharm',
    done: 'inPharmDone',
    sub: 'The insulin is behind the stockroom shutter',
    keyItem: 'key',
  },
  // The Starlite Motel: someone has been knocking on a wall since the first night, three and three, from one of the
  // eight rooms. The rooms are locked and the master key is on the night clerk, lying behind the front desk in his
  // vest. What's in each room is dealt out new each time (motelRooms): the knocker, guests still in their beds, ones
  // on their feet, a nest of them, and rooms with nothing in them but what was left on the dresser. Every position in
  // a room's own tiles (local)
  motel: {
    name: 'The Starlite Motel',
    goal: 'survivor',
    local: true,
    rooms: {
      office: {
        name: 'Office',
        dead: [
          ['keyslying', 2.1, 1.9],
          ['stand', 4.3, 2.2, 0.6],
          ['stand', 3.4, 6.0, 0.5],
        ],
        meds: 1,
      },
    },
    start: 'inMotel',
    done: 'inMotelDone',
    sub: 'The master key is on the night clerk',
    keyItem: 'master',
  },
  // Mill River's bridge tender's house: the Guard left a radio set in it that reaches County Hospital, and a call
  // ahead means the evac pilot comes straight in. The set needs the generator; the generator's dry, and the tanker
  // jack-knifed on the bridge is full of diesel. The generator brings every one of them on both banks to the house,
  // and the call takes a while to get through: they break the boards over its windows, and you nail them back. The
  // bait shop's transistor radio, turned up, pulls a crowd away first, if you think of it
  tender: {
    name: 'The tender’s house',
    goal: 'call',
    local: true,
    rooms: {
      radio: {
        name: 'Radio room',
        dead: [
          ['lying', 2.6, 2.4],
          ['stand', 3.0, 3.6, 0.6],
        ],
      },
      gen: {
        name: 'Generator room',
        dead: [
          ['stand', 2.2, 3.2],
          ['stand', 3.0, 2.4, 0.5],
        ],
        ammo: 1,
      },
    },
    start: 'inBridge',
    done: 'inBridgeDone',
    sub: 'Get the radio on the air',
  },
};
// what's behind each motel room's door this time: one knocker, and the rest dealt from the guests that never left
function motelRooms(B) {
  const deal = ['survivor', 'guest', 'guest', 'standing', 'standing', 'nest', 'empty', 'empty'].sort(
      () => Math.random() - 0.5
    ),
    kinds = {
      survivor: { dead: [] },
      guest: { dead: [['lying', 1.6, 3.3]], meds: 1 },
      standing: {
        dead: [
          ['stand', 2.5, 3.0],
          ['stand', 1.7, 3.8, 0.5],
        ],
      },
      nest: {
        dead: [
          ['stand', 2.0, 3.0],
          ['stand', 3.0, 3.6],
          ['lying', 1.5, 3.9],
        ],
        ammo: 1,
      },
      empty: { dead: [], meds: Math.random() < 0.5 ? 1 : 0, ammo: 1 },
    };
  for (let i = 0; i < 8; i++) B.rooms['r' + (i + 1)] = { name: 'Room ' + (i + 1), what: deal[i], ...kinds[deal[i]] };
  return deal.indexOf('survivor');
}
// how long you stand at a thing to do it (s); how many shoves pry the shutter up (each one a clang, and how far it
// carries, before GK, as noise.js takes it: the whole building); how near you stand to a fixture, to the shutter, and
// walk over a thing to pick it up (px); how long the alarm rings, and the dead it calls from the street: a knot every
// gap s, of so many
export const FIX = {
  siphon: 4,
  fill: 2,
  tune: 1,
  call: 30,
  genNoise: 2,
  genR: 1500,
  genGap: 6,
  lure: 40,
  fuse: 1.4,
  cut: 1.2,
  pryShoves: 5,
  pryR: 900,
  crunchR: 300,
  reach: 34,
  reachShut: 52,
  grab: 24,
  ring: 40,
  gap: 4.5,
  knot: [2, 4],
  // the pharmacy's shutter on the power: how long its motor takes to get it all the way up (s; you can duck under it
  // once it's past its seal, doors.js: 0.45), the alarm the while and after it (s), and the dead it calls meanwhile
  raise: 30,
  pharmRing: 45,
  pharmGap: 3.6,
};

// this dawn is a building's: the last at a stop that has one, and it isn't done yet
export function insideDue() {
  const S = STOPS[stopAt(GS.wave)];
  return !!(
    S &&
    S.inside &&
    INSIDE &&
    INSIDE.id === S.inside &&
    !(GS.inside && GS.inside.id === S.inside && GS.inside.done)
  );
}
const room = id => INSIDE.rooms.find(o => o.id === id);
const inRect = (r, x, y, m = 0) =>
  x > r.x * TILE + m && x < (r.x + r.w) * TILE - m && y > r.y * TILE + m && y < (r.y + r.h) * TILE - m;
export const inBuilding = (x, y) => !!INSIDE && INSIDE.rooms.some(r => inRect(r, x, y));
// a spot on a room's floor, clear of its walls
function floorSpot(r) {
  for (let k = 0; k < 40; k++) {
    const tx = r.x + 1 + Math.floor(Math.random() * (r.w - 2)),
      ty = r.y + 1 + Math.floor(Math.random() * (r.h - 2));
    if (!grid[ty * MW + tx]) return [(tx + 0.2 + Math.random() * 0.6) * TILE, (ty + 0.2 + Math.random() * 0.6) * TILE];
  } // (not in the furniture)
  return [(r.x + r.w / 2) * TILE, (r.y + r.h / 2) * TILE];
}
// a spot in the building's own tiles (INSIDES), to the map
const atB = (lx, ly) => [(INSIDE.x + lx) * TILE, (INSIDE.y + ly) * TILE];
// a spot against a room's back (top) wall, in front of a stretch of wall (not a doorway): where a cabinet stands or a
// panel hangs, its face toward you. The column nearest tile x near, if given
function wallSpot(r, near) {
  const cols = [];
  for (let tx = r.x + 1; tx < r.x + r.w - 1; tx++) if (grid[r.y * MW + tx] && !grid[(r.y + 1) * MW + tx]) cols.push(tx);
  if (!cols.length) return [(r.x + r.w / 2) * TILE, (r.y + 1) * TILE + 6];
  const tx =
    near === undefined
      ? pick(cols)
      : cols.reduce((a, c) => (Math.abs(c + 0.5 - near) < Math.abs(a + 0.5 - near) ? c : a));
  return [(tx + 0.5) * TILE, (r.y + 1) * TILE + 6];
}
// just in at the street door
function frontStep() {
  const F = INSIDE.front,
    fx = F.reduce((a, [x]) => a + x, 0) / F.length,
    fy = F[0][1];
  return [(fx + 0.5) * TILE, (fy + 0.5 - INSIDE.out[1] * 1.4) * TILE];
}

export function startInside(onDone) {
  const I = INSIDE,
    B = INSIDES[I.id],
    knock = I.id === 'motel' ? motelRooms(B) : -1;
  GS.inside = {
    id: I.id,
    done: false,
    onDone,
    rooms: I.rooms.map(r => ({ id: r.id, seen: false, clear: false })),
    have: {},
    loose: [],
    power: false,
    cut: false,
    ring: 0,
    knotT: 0,
    act: null,
    told: {},
    shutter: GS.doors.find(b => b.inside && b.steel) || null,
    box: I.id === 'pharmacy' ? wallSpot(room('back')) : null,
    alarm: I.id === 'pharmacy' ? wallSpot(room('shop'), I.front[0][0] + 1) : [0, 0],
    glass: [],
    thT: 2,
    crT: 0,
    knock: knock >= 0 ? 'r' + (knock + 1) : null,
    knT: 3,
  };
  // the street door's glass, smashed in long ago: in on the floor inside it
  if (I.id === 'pharmacy')
    for (let i = 0; i < 26; i++) {
      const [x, y] = atB(5 + rand(0.1, 1.9), 8 - rand(0.2, 1.3));
      GS.inside.glass.push({ x, y, a: rand(0, TAU), s: rand(0.45, 1.1) });
    }
  // the tender's house: its windows knocked out and boarded; the tanker on the bridge to siphon; the bait shop's radio
  if (I.id === 'tender') {
    const G = GS.inside,
      NN = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ],
      max = 160 + 12 * GS.wave;
    G.bars = I.windows.map(([tx, ty, side]) => {
      breakTile(ty * MW + tx, true);
      return {
        x: (tx + 0.5) * TILE,
        y: (ty + 0.5) * TILE,
        side,
        nx: NN[side][0],
        ny: NN[side][1],
        hp: max,
        max,
        broken: false,
        hitT: 0,
      };
    });
    // the truck jack-knifed on the bridge, and a spot of clear road beside its tank you can get to
    const mx = (I.x - 6) * TILE,
      tk =
        cars.find(c => c.truck && !c.dead) ||
        cars.filter(c => !c.dead).sort((a, b) => d2(a.x, a.y, mx, 30 * TILE) - d2(b.x, b.y, mx, 30 * TILE))[0];
    G.tank = tk ? [tk.x, tk.y] : [mx, 30 * TILE];
    for (let r = 50; r <= 110 && tk; r += 10) {
      const hit = [0, 1, 2, 3, 4, 5, 6, 7]
        .map(i => tk.a + Math.PI / 2 + (i * Math.PI) / 4)
        .map(a => [tk.x + Math.cos(a) * r, tk.y + Math.sin(a) * r])
        .find(([x, y]) => !solidPt(x, y) && reachPt(x, y));
      if (hit) {
        G.tank = hit;
        break;
      }
    }
    G.radioAt = [44.5 * TILE, 19.4 * TILE];
    G.callF = 0;
  }
  // the knocker: crouched between the bed and the door, waiting; one of yours once you get to them (a rescue's
  // survivor, objective-update.js: they follow you, and finding them is a rescue done: they join your backup)
  if (GS.inside.knock) {
    const r = room(GS.inside.knock);
    GS.obj = { type: 'rescue', s: makeSurvivor((r.x + 2.5) * TILE, (r.y + 2.9) * TILE), state: 'wait', inside: true };
  }
  for (const b of GS.doors)
    if (b.inside && !b.steel && !b.key && b.locked) Object.assign(b, { locked: false, hp: 45, max: 45 }); // the street door: the convoy's crowbar, before you got there
  for (const r of I.rooms) {
    const R = B.rooms[r.id];
    if (!R) continue;
    for (const [how, lx, ly, ch] of R.dead) {
      if (ch !== undefined && Math.random() > ch) continue;
      const [x, y] = B.local
          ? [(r.x + lx + rand(-0.12, 0.12)) * TILE, (r.y + ly + rand(-0.12, 0.12)) * TILE]
          : atB(lx + rand(-0.12, 0.12), ly + rand(-0.12, 0.12)),
        e =
          how === 'lying' || how === 'keyslying'
            ? makeLurker(x, y)
            : makeEnemy(how === 'keys' ? 'skitter' : pick(['skitter', 'skitter', 'skitter', 'mini']), x, y);
      e.emerge = 1;
      e.room = r.id;
      e.run = false;
      e.aw = 0;
      if (!e.lurk) e.a = rand(0, TAU);
      if (how === 'keys' || how === 'keyslying') {
        e.keys = true;
        if (how === 'keys') e.v = e.hv = 4; // the pharmacist: in her white coat still
      }
    }
  }
  radio(RADIO[B.start], null, 2);
  showStreak(B.name, B.sub, true);
}

export const insideLive = () => !!(GS.inside && !GS.inside.done);

// the next step (journey.js's wayOut: the marker, and tests/bot's goal), in order. The motel's and the tender's are
// hidden from the markers (you listen for the knocking; the radio tells the tender's); the pharmacy's are marked
export function insideGoal() {
  if (!insideLive() || !INSIDE) return null;
  const G = GS.inside,
    P = GS.P,
    at = (x, y, why, stop = FIX.grab - 8) => ({ x, y, why, hide: true, stop }); // (stop: near enough to pick it up or work it, not one exact spot: a body lying on that spot would keep a bot off it for good)
  if (!inBuilding(P.x, P.y) && !G.told.inside) {
    const [fx, fy] = frontStep();
    return { x: fx, y: fy, why: 'door', hide: false };
  }
  const item = k => G.loose.find(o => o.k === k),
    mid = id => {
      const r = room(id);
      return [(r.x + r.w / 2) * TILE, (r.y + r.h / 2) * TILE];
    };
  if (G.id === 'tender') {
    // the diesel off the tanker, into the generator, then the radio (a bot leaves the bait shop's radio be)
    if (G.genOn) return at(INSIDE.console[0], INSIDE.console[1], 'console', 14);
    if (G.have.diesel) return at(INSIDE.gen[0], INSIDE.gen[1], 'generator', 14);
    return at(G.tank[0], G.tank[1], 'tanker', FIX.reach - 8);
  }
  if (G.id === 'motel') {
    // marked, each step: the clerk (the master key on him), the key, the knocking room's door, then them
    const show = (g, label) => Object.assign(g, { hide: false, label });
    if (!G.have.master) {
      const k = item('master');
      if (k) return show(at(k.x, k.y, 'key'), 'MASTER KEY');
      const cl = GS.enemies.find(e => !e.dead && e.keys);
      return show(cl ? at(cl.x, cl.y, 'clerk') : at(...mid('office'), 'office', 30), 'NIGHT CLERK');
    }
    const s = GS.obj && GS.obj.inside ? GS.obj.s : null,
      r = room(G.knock),
      d = GS.doors.find(b => b.inside && b.room === G.knock);
    if (d && !inRect(r, P.x, P.y, -4))
      return show(at(d.x + (d.nx || 0) * 26, d.y + (d.ny || 0) * 26, 'door', 18), 'KNOCKING');
    return show(s ? at(s.x, s.y + 6, 'knocker', 20) : at(...mid(G.knock), 'room', 30), 'SURVIVOR');
  }
  // the pharmacy, step by step, each marked: the pharmacist (her keys), the office (the fuse), the breaker cabinet,
  // the shop to hold while the shutter grinds up, the insulin
  const show = (g, label) => Object.assign(g, { hide: false, label });
  const sh = G.shutter;
  if (sh && G.power && sh.lift < 0.45) return show(at(sh.x, sh.y + 70, 'hold', 60), 'HOLD THE SHOP');
  if (sh && sh.lift >= 0.45) {
    const it = item('insulin');
    return show(it ? at(it.x, it.y, 'insulin') : at(...mid('stock'), 'stock', 30), 'INSULIN');
  }
  if (G.have.fuse) return show(at(G.box[0], G.box[1] + 14, 'fusebox', FIX.reach - 8), 'BREAKER BOX');
  const od = GS.doors.find(b => b.inside && b.key);
  if (!od || !od.locked || od.broken || G.have.key) {
    const it = item('fuse');
    return show(it ? at(it.x, it.y, 'fuse') : at(...mid('office'), 'office', 30), 'FUSE');
  }
  const k = item('key');
  if (k) return show(at(k.x, k.y, 'key'), 'KEYS');
  const ph = GS.enemies.find(e => !e.dead && e.keys);
  if (ph) return show(at(ph.x, ph.y, 'pharmacist'), 'PHARMACIST');
  return show(at(...mid('shop'), 'shop', 30), 'PHARMACY');
}

// what you have, for the objective line (objective-flow.js)
const PH_STEP = {
  pharmacist: 'the pharmacist has the keys · the white coat',
  key: 'pick up the keys',
  office: "the spare fuse · the manager's office",
  fuse: "the spare fuse · the manager's office",
  fusebox: 'stand at the breaker box · the back room',
  hold: 'hold the shop · the shutter is going up',
  insulin: 'under the shutter · get the insulin',
  stock: 'under the shutter · get the insulin',
  shop: 'find the pharmacist',
  door: 'in at the street door',
};
export function insideText() {
  const G = GS.inside,
    B = INSIDES[G.id];
  if (G.id === 'motel') {
    const g = insideGoal(),
      n = G.knock ? G.knock.replace('r', 'room ') : 'a room';
    return `${B.name} · ${
      {
        clerk: 'the night clerk has the master key · the office',
        office: 'the night clerk has the master key · the office',
        key: 'pick up the master key',
        door: `someone is knocking in ${n}`,
        knocker: `someone is knocking in ${n}`,
        room: `someone is knocking in ${n}`,
      }[g && g.why] || 'find who is knocking'
    }`;
  }
  if (G.id === 'pharmacy') {
    const g = insideGoal();
    return `${B.name} · ${(g && PH_STEP[g.why]) || 'get the insulin'}` + (G.ring > 0 ? ' · the alarm is ringing' : '');
  }
  const h = Object.keys(ITEM_NAME).filter(k => G.have[k] && k !== B.goal);
  return (
    `${B.name} · ${ITEM_NAME[B.goal] ? 'get the ' + ITEM_NAME[B.goal].toLowerCase() : B.sub.toLowerCase()}` +
    (h.length ? ' · ' + h.map(k => ITEM_NAME[k].toLowerCase()).join(', ') : '') +
    (G.ring > 0 ? ' · the alarm is ringing' : '')
  );
}

// what's left on a room's shelves, put out when you first step in (it would show through the roof before)
function shelves(r, R) {
  if (!R) return;
  for (let i = 0; i < (R.meds || 0); i++) {
    const [x, y] = floorSpot(r);
    GS.pickups.push({ k: 'hp', v: 25, x, y, vx: 0, vy: 0, t: 0 });
  }
  for (let i = 0; i < (R.ammo || 0); i++) dropAmmo(...floorSpot(r), 1, 0);
  for (const [k, lx, ly] of R.items || []) {
    const [x, y] = INSIDES[INSIDE.id].local ? [(r.x + lx) * TILE, (r.y + ly) * TILE] : atB(lx, ly);
    GS.inside.loose.push({ k, x, y, a: rand(0, TAU), E: {} });
  }
}
// the dead one with the keys goes down: they fall out of her coat
export function insideKill(e) {
  if (!e.keys || !GS.inside) return;
  e.keys = false;
  GS.inside.loose.push({
    k: INSIDES[GS.inside.id].keyItem,
    x: e.x + rand(-10, 10),
    y: e.y + rand(-10, 10),
    a: rand(0, TAU),
    E: {},
  });
  sfx.rattle(e.x, e.y);
}
// one of your rounds against a locked door of the building: it takes the damage (the loud way into the office);
// the shutter only sparks. True if the round stops there
export function shotDoor(x0, y0, x1, y1, dmg) {
  if (!insideLive()) return false;
  for (const b of GS.doors) {
    if (!b.inside || b.broken || !(b.steel ? b.lift < 0.3 : b.locked)) continue;
    const s0 = (x0 - b.x) * b.nx + (y0 - b.y) * b.ny,
      s1 = (x1 - b.x) * b.nx + (y1 - b.y) * b.ny;
    if (s0 > 0 === s1 > 0) continue;
    const k = s0 / (s0 - s1),
      cx = x0 + (x1 - x0) * k,
      cy = y0 + (y1 - y0) * k;
    if (Math.abs(-(cx - b.x) * b.ny + (cy - b.y) * b.nx) > (b.w * TILE) / 2 + 4) continue;
    if (b.steel) {
      sparks(cx, cy, [1, 0.85, 0.5], 4, 200);
      sfx.tink();
      return true;
    }
    b.hp -= dmg;
    b.hitT = 0.2;
    chips(cx, cy, 4, [0.36, 0.25, 0.15], 3, 180);
    if (b.hp <= 0) {
      b.broken = true;
      b.locked = false;
      chips(b.x, b.y, 14, [0.36, 0.25, 0.15], 4, 240);
      sfx.doorBreak(b.x, b.y);
    }
    return true;
  }
  return false;
}

// a shove (abilities.js's landShove) into the shutter while it's down and the power's off: the hard way up. Facing it,
// near enough; each one a clang the whole building hears, and so many of them get it up far enough to get under, and
// set the alarm off
export function insideShove(P, a) {
  if (!insideLive()) return;
  const G = GS.inside,
    sh = G.shutter;
  if (!sh || G.id === 'pharmacy' || sh.lift >= 0.3 || G.power || sh.liftTo) return; // (the pharmacy's goes up on its power)
  const dx = sh.x - P.x,
    dy = sh.y - P.y;
  if (dx * dx + dy * dy > (FIX.reachShut + 10) ** 2) return;
  if (Math.cos(Math.atan2(dy, dx) - a) < 0.35) return;
  G.pry = (G.pry || 0) + 1 / FIX.pryShoves;
  sparks(sh.x - dx * 0.3, sh.y - dy * 0.3, [1, 0.85, 0.5], 5, 200);
  sfx.doorBreak(sh.x, sh.y);
  makeNoise(sh.x, sh.y, FIX.pryR, false);
  if (G.pry >= 0.999) {
    sh.liftTo = 0.55; // up far enough to get under
    trip();
  }
}

// the alarm: the bell on the shop wall, ringing till it's cut or runs down, and the street's dead coming to it
function trip() {
  const G = GS.inside;
  if (G.cut || G.ring > 0) return;
  G.ring = G.id === 'pharmacy' ? FIX.pharmRing : FIX.ring;
  G.knotT = 1.5;
  startFlare(G.alarm[0], G.alarm[1], false, true);
  for (const e of GS.enemies) if (!e.dead && e.room) e.aw = 9; // the whole building hears it
  radio(RADIO.inAlarm, null, 2);
}
function knot() {
  const [x, y] = freeSpot(520, 820, true),
    n = FIX.knot[0] + Math.floor(Math.random() * (FIX.knot[1] - FIX.knot[0] + 1));
  for (let i = 0; i < n; i++) {
    const e = makeEnemy(Math.random() < 0.2 ? 'hound' : 'skitter', x + rand(-30, 30) * GK, y + rand(-30, 30) * GK);
    e.emerge = 1;
    e.aw = 6;
  }
}

export function tickInside(dt) {
  if (!insideLive() || !INSIDE || !GS.P) return;
  const P = GS.P,
    G = GS.inside,
    B = INSIDES[INSIDE.id];
  if (inBuilding(P.x, P.y)) G.told.inside = true;
  for (const s of G.rooms) {
    const r = room(s.id);
    if (!s.seen && inRect(r, P.x, P.y, 12)) {
      s.seen = true;
      shelves(r, B.rooms[s.id]);
    }
    let n = 0;
    for (const e of GS.enemies) if (!e.dead && e.room && inRect(r, e.x, e.y)) n++;
    if (!s.clear && s.seen && !n) {
      s.clear = true;
      const name = B.rooms[s.id] ? B.rooms[s.id].name : s.id;
      if (!s.said) floatText((r.x + r.w / 2) * TILE, (r.y + r.h / 2) * TILE - 20 * GK, name + ' clear', '#cfe7c4', 16);
      s.said = true; // (said once: one pressed in a doorway, in two rooms at once, would say it over and over)
    } else if (s.clear && n) s.clear = false; // one of them wandered back in
  }
  // the motel's knocker: three knocks on the wall now and then, carried as far as a knock carries; at their door, a
  // voice through it. Got to (they follow you): a rescue done, and one of yours. Dead first: it's over, the hard way
  if (G.knock) {
    const o = GS.obj,
      s = o && o.type === 'rescue' && o.inside ? o.s : null;
    if (s && o.state === 'wait' && s.hp > 0) {
      if ((G.knT -= dt) <= 0) {
        G.knT = rand(3.2, 5.2);
        if (d2(s.x, s.y, P.x, P.y) < 900 ** 2)
          for (let k = 0; k < 3; k++) GS.later.push({ t: k * 0.24, fn: () => sfx.thump(s.x, s.y - 34) });
      }
      const r = room(G.knock),
        dx = (r.x + 2.5) * TILE,
        dy = (r.y + r.h) * TILE;
      if (!G.told.voice && d2(dx, dy, P.x, P.y) < 90 ** 2) {
        G.told.voice = true;
        floatText(dx, dy - 44, 'Hello? Is somebody out there?', '#bff4ff', 14);
      }
    }
    if (s && (o.state === 'follow' || s.hp <= 0) && !G.done) {
      const ok = s.hp > 0;
      G.done = true;
      finishObjective(ok, 'They didn’t make it');
      radio(RADIO[ok ? B.done : 'inMotelLost'], null, 2);
      showStreak(ok ? 'Found them' : 'Too late', 'Now the road out', true);
      const f = G.onDone;
      GS.later.push({ t: 2.5, fn: () => f && f() });
      return;
    }
  }
  if (G.id === 'tender') {
    tickTender(dt, P, G, B);
    return;
  } // (the rest is the pharmacy's)
  // the staff shut in the stockroom, at its shutter while it's down: a fist or a shoulder on the steel now and then,
  // the shutter rattling in its runners; when it goes up they come straight out at whoever's there
  const sh0 = G.shutter;
  if (sh0) {
    sh0.hitT = Math.max(0, (sh0.hitT || 0) - dt);
    const shut = GS.enemies.filter(e => !e.dead && e.room === 'stock' && !e.lurk);
    if (sh0.lift < 0.3 && shut.length && (G.thT -= dt) <= 0) {
      G.thT = rand(1.3, 3.6);
      if (d2(sh0.x, sh0.y, P.x, P.y) < 560 ** 2) {
        sfx.thump(sh0.x, sh0.y);
        if (Math.random() < 0.35) sfx.signClang(sh0.x, sh0.y);
        if (Math.random() < 0.3) sfx.groan(sh0.x, sh0.y);
        sh0.hitT = 0.22;
      }
    }
    if (sh0.lift > 0.15 && !G.out) {
      G.out = true;
      for (const e of shut) e.aw = 9;
    }
  }
  // the broken glass inside the street door: it crunches under you, and what's near hears it
  if (
    (G.crT -= dt) <= 0 &&
    Math.hypot(P.vx || 0, P.vy || 0) > 30 &&
    G.glass.some(o => d2(o.x, o.y, P.x, P.y) < 13 * 13)
  ) {
    G.crT = 0.32;
    sfx.glassCrack(P.x, P.y);
    makeNoise(P.x, P.y, FIX.crunchR, false);
  }
  // the keys on the pharmacist jingle as she moves
  for (const e of GS.enemies)
    if (!e.dead && e.keys && (e.jT = (e.jT || 0) - dt) <= 0 && Math.hypot(e.vx, e.vy) > 8) {
      e.jT = rand(0.7, 1.4);
      if (d2(e.x, e.y, P.x, P.y) < (420 * GK) ** 2) sfx.rattle(e.x, e.y);
    }
  // picking things up: walk onto them
  for (let i = G.loose.length - 1; i >= 0; i--) {
    const o = G.loose[i];
    if (d2(o.x, o.y, P.x, P.y) > FIX.grab ** 2) continue;
    G.loose.splice(i, 1);
    G.have[o.k] = true;
    floatText(o.x, o.y - 24, ITEM_NAME[o.k], '#ffe6a8', 16);
    sfx.ammo();
    if (o.k === 'cutters' && !G.cut && !G.power) radio(RADIO.inCutters, null, 2); // what they're for
    if (o.k === B.goal) {
      G.done = true;
      G.act = null;
      radio(RADIO[B.done], null, 2);
      showStreak(ITEM_NAME[o.k], 'Now the road out', true);
      const f = G.onDone;
      GS.later.push({ t: 2.5, fn: () => f && f() });
      return;
    }
  }
  // standing at things: the breaker cabinet, the alarm panel, the shutter
  const sh = G.shutter,
    near = (x, y, r = FIX.reach) => d2(x, y, P.x, P.y) < r * r;
  let act = null;
  if (G.box && !G.power && near(G.box[0], G.box[1] + 14)) {
    if (G.have.fuse) act = { k: 'fuse', x: G.box[0], y: G.box[1], dur: FIX.fuse };
    else if (!G.told.box) {
      G.told.box = true;
      sparks(G.box[0], G.box[1] - 30, [1, 0.8, 0.4], 8, 220);
      sfx.zap();
      radio(RADIO.inFuse, null, 2);
    } // blown: it spits at you, and the convoy knows what that means
  }
  if (!act && !G.cut && G.have.cutters && near(G.alarm[0], G.alarm[1] + 14))
    act = { k: 'cut', x: G.alarm[0], y: G.alarm[1], dur: FIX.cut };
  if (!act && sh && sh.lift < 0.3 && !G.power && !sh.liftTo && near(sh.x, sh.y, FIX.reachShut)) {
    if (!G.told.shut) {
      G.told.shut = true;
      radio(RADIO.inShut, null, 2);
    }
  }
  {
    const od = GS.doors.find(b => b.inside && b.key);
    if (od && od.locked && !od.broken && !G.told.office && near(od.x, od.y, 44)) {
      G.told.office = true;
      sfx.rattle(od.x, od.y);
      radio(RADIO.inOffice, null, 2);
    } // the office door won't give: whose keys
  }
  if (!act && sh && G.power && sh.lift < 0.45)
    act = { k: 'raise', x: sh.x, y: sh.y - 10, f: sh.lift / 0.45, show: true }; // the shutter grinding up: how far till you can get under it
  if (act && !act.show && G.act && G.act.k === act.k) act.f = G.act.f;
  if (act && !act.show) {
    act.f = (act.f || 0) + dt / act.dur;
    if (act.f >= 1) {
      if (act.k === 'fuse') {
        G.power = true;
        G.powT = 0;
        G.have.fuse = false;
        sfx.zap();
        if (sh) sh.liftTo = 1;
        trip();
      } else if (act.k === 'cut') {
        G.cut = true;
        G.ring = 0;
        G.have.cutters = false;
        for (const f of GS.flares) if (f.bell && d2(f.x, f.y, G.alarm[0], G.alarm[1]) < 40 * 40) f.alarm = 0;
        sfx.crunch(G.alarm[0], G.alarm[1]);
        floatText(G.alarm[0], G.alarm[1] - 40, 'Alarm cut', '#cfe7c4', 14);
      }
      act = null;
    }
  }
  G.act = act;
  if (G.power) G.powT += dt;
  if (sh && sh.liftTo !== undefined && sh.lift < sh.liftTo) {
    const was = sh.lift;
    sh.lift = Math.min(sh.liftTo, sh.lift + dt / (G.power ? FIX.raise : 1.2));
    if (Math.floor(was * 6) !== Math.floor(sh.lift * 6)) sfx.rattle(sh.x, sh.y);
  }
  if (G.ring > 0) {
    G.ring -= dt;
    if ((G.knotT -= dt) <= 0) {
      G.knotT = G.id === 'pharmacy' ? FIX.pharmGap : FIX.gap;
      knot();
    }
    for (const f of GS.flares)
      if (f.bell && d2(f.x, f.y, G.alarm[0], G.alarm[1]) < 40 * 40) f.alarm = Math.max(f.alarm, 3); // it rings on
  }
}

// the tender's house, each frame: the boards over its windows (the dead pound them, you nail them back); standing at
// the tanker (the diesel), the generator (fuel it: it runs, loud, and brings them), the bait shop's radio (a lure),
// the radio set (the call, while the generator runs: it keeps where it got to if you step away to a window). True
// when it's done
function tickTender(dt, P, G, B) {
  tickBoards(G.bars, dt, { rate: 0.5 });
  const near = (x, y, r) => d2(x, y, P.x, P.y) < r * r;
  let act = null;
  if (!G.have.diesel && !G.genOn && near(G.tank[0], G.tank[1], FIX.reach + 6))
    act = { k: 'siphon', x: G.tank[0], y: G.tank[1], dur: FIX.siphon };
  else if (G.have.diesel && !G.genOn && near(INSIDE.gen[0], INSIDE.gen[1], FIX.reach))
    act = { k: 'fill', x: INSIDE.gen[0], y: INSIDE.gen[1] - 20, dur: FIX.fill };
  else if (!G.lured && near(G.radioAt[0], G.radioAt[1], FIX.reach))
    act = { k: 'tune', x: G.radioAt[0], y: G.radioAt[1], dur: FIX.tune };
  else if (near(INSIDE.console[0], INSIDE.console[1], FIX.reach)) {
    if (G.genOn)
      act = { k: 'call', x: INSIDE.console[0], y: INSIDE.console[1] - 20, f: G.callF, dur: FIX.call, keep: true };
    else if (!G.told.dead) {
      G.told.dead = true;
      sfx.radio(P.x, P.y);
      radio(RADIO.inSetDead, null, 2);
    } // no power: the set's dead
  }
  if (act && !act.keep && G.act && G.act.k === act.k) act.f = G.act.f;
  if (act) {
    act.f = (act.f || 0) + dt / act.dur;
    if (act.k === 'siphon' && Math.random() < dt * 3) sfx.gurgle(act.x, act.y);
    if (act.k === 'call') {
      G.callF = act.f;
      if (!G.told.call1) {
        G.told.call1 = true;
        radio(RADIO.inCall1, null, 2);
      } else if (act.f > 0.5 && !G.told.call2) {
        G.told.call2 = true;
        radio(RADIO.inCall2, null, 2);
      }
      if (Math.random() < dt * 0.8) sfx.radio(act.x, act.y);
    }
    if (act.f >= 1) {
      if (act.k === 'siphon') {
        G.have.diesel = true;
        floatText(P.x, P.y - 30, ITEM_NAME.diesel, '#ffe6a8', 16);
        sfx.ammo();
      } else if (act.k === 'fill') {
        G.have.diesel = false;
        G.genOn = true;
        G.genT = 0;
        G.knotT = 3;
        sfx.rumble(INSIDE.gen[0], INSIDE.gen[1]);
        radio(RADIO.inGen, null, 2);
      } else if (act.k === 'tune') {
        G.lured = true;
        startFlare(G.radioAt[0], G.radioAt[1], true, false);
        const f = GS.flares[GS.flares.length - 1];
        if (f) f.alarm = Math.max(f.alarm || 0, FIX.lure); // (a radio plays on longer than a clock ticks)
        sfx.radio(G.radioAt[0], G.radioAt[1]);
        floatText(G.radioAt[0], G.radioAt[1] - 30, 'Turned up', '#cfe7c4', 14);
      } else if (act.k === 'call') {
        G.done = true;
        G.genOn = false;
        GS.RUN.called = true; // evac.js: the pilot comes straight in, and doesn't go round
        radio(RADIO[B.done], null, 2);
        showStreak('County heard you', 'Now the road out', true);
        const f = G.onDone;
        GS.later.push({ t: 2.5, fn: () => f && f() });
        G.act = null;
        return true;
      }
      act = null;
    }
  }
  G.act = act;
  // the generator: running, loud; every one of them on both banks hears it, and more come over the bridge
  if (G.genOn) {
    G.genT += dt;
    if (Math.floor((G.genT - dt) / 0.65) !== Math.floor(G.genT / 0.65)) sfx.rumble(INSIDE.gen[0], INSIDE.gen[1]);
    if (Math.floor((G.genT - dt) / FIX.genNoise) !== Math.floor(G.genT / FIX.genNoise))
      makeNoise(INSIDE.gen[0], INSIDE.gen[1], FIX.genR, false);
    if ((G.knotT -= dt) <= 0) {
      G.knotT = FIX.genGap;
      knot();
    }
  }
  return false;
}

// the lights of it: once the power's on, the strip lights in every room (stuttering on); the alarm panel's red lamp
// blinking while its wire is whole; the blown cabinet's spit now and then
export function insideLights(addLight) {
  if (!GS.inside || !INSIDE || GS.inside.id !== INSIDE.id || INSIDE.id !== 'pharmacy') return;
  const G = GS.inside;
  if (G.power) {
    const t = G.powT || 9,
      on = t > 1.4 || Math.sin(t * 37) * Math.sin(t * 13) > 0.2;
    if (on)
      for (const r of INSIDE.rooms)
        addLight((r.x + r.w / 2) * TILE, (r.y + r.h / 2) * TILE, Math.max(r.w, r.h) * TILE * 0.62, 0.42, 0.48, 0.46);
  }
  if (!G.cut && !G.done && Math.sin(GS.time * (G.ring > 0 ? 14 : 3)) > 0.3)
    addLight(G.alarm[0], G.alarm[1] - 18, 44, 0.9, 0.06, 0.05);
  if (!G.power && !G.done && Math.sin(GS.time * 23) * Math.sin(GS.time * 7.3) > 0.85)
    addLight(G.box[0], G.box[1] - 24, 60, 0.9, 0.75, 0.45);
}

// what to draw of it (draw-props.js): what's lying about, the cabinet, the alarm panel, the shutter
export const insideProps = () => (GS.inside && INSIDE && GS.inside.id === INSIDE.id ? GS.inside : null);
