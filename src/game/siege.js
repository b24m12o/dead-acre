/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// Siege: a night signature. Survivors are holed up in one of the ruined houses, every gap in its walls boarded over,
// and tonight the dead come for them. Your place is in there with them: one boarded gap is the door, and you (only you)
// can climb in through it. Once you're inside they bar it behind you, and you hold the house from within till dawn:
// shoot over the walls, and stand still beside a battered board to nail it back. Every zombie comes for the house; one
// that breaks a board climbs through and goes for the survivors. Anyone left at dawn pays you, and one joins your backup.
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
import { d2, pick, rand } from '../core/util.js';
import { MH, MW, TILE, grid, houses } from '../world/map.js';
import { dijk, flow, los } from '../world/nav.js';
import { sfx } from '../audio/sfx.js';
import { playR } from '../audio/audio.js';
import { hurtEnemy } from './combat.js';
import { chips, floatText, shake } from '../render/effects.js';
import { showStreak } from '../ui/callouts.js';
import { makeSurvivor } from '../actors/backups.js';
import { finishObjective } from './objective-flow.js';
import { BAR_R, boardAt, tickBoards } from './boards.js';

const isWallT = (tx, ty) => tx < 0 || ty < 0 || tx >= MW || ty >= MH || !!grid[ty * MW + tx];
// the gaps in a ruined house's walls, and the floor inside
function houseShape(h) {
  const gaps = [],
    floor = [];
  for (let k = 0; k < h.w; k++)
    for (const [ty, side] of [
      [h.y, 0],
      [h.y + h.h - 1, 2],
    ])
      if (!isWallT(h.x + k, ty)) gaps.push([h.x + k, ty, side]);
  for (let j = 1; j < h.h - 1; j++)
    for (const [tx, side] of [
      [h.x, 3],
      [h.x + h.w - 1, 1],
    ])
      if (!isWallT(tx, h.y + j)) gaps.push([tx, h.y + j, side]);
  for (let j = 1; j < h.h - 1; j++)
    for (let k = 1; k < h.w - 1; k++) if (!isWallT(h.x + k, h.y + j)) floor.push([h.x + k, h.y + j]);
  return { gaps, floor };
}
// a house fit to hold: an open ruin (no roof, not burning, not the gas station), with a few gaps to board, room inside, and a street to it
export function siegeHouse() {
  if (!houses || !GS.P) return null;
  let best = null;
  for (const h of houses) {
    if (h.style || h.roof || h.burning) continue; // a roofless ruin: you can see in, and fight over the walls
    const { gaps, floor } = houseShape(h);
    if (gaps.length < 3 || gaps.length > 9 || floor.length < 4) continue;
    if (!gaps.some(([tx, ty]) => flow[ty * MW + tx] < 65535)) continue;
    const cx = (h.x + h.w / 2) * TILE,
      cy = (h.y + h.h / 2) * TILE,
      d = Math.hypot(cx - GS.P.x, cy - GS.P.y),
      score = (h.big ? -1e6 : 0) + Math.abs(d - 650) - floor.length * 90; // the big ruin, built for it // the biggest there is (room to step back from a spore cloud), not across the map
    if (!best || score < best.score) best = { h, gaps, floor, cx, cy, score };
  }
  return best;
}
export function planSiege() {
  const S0 = siegeHouse();
  if (!S0) return false;
  const { h, gaps, floor, cx, cy } = S0,
    max = 300 + 25 * GS.wave,
    N = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];
  const bars = gaps.map(([tx, ty, side]) => ({
    x: (tx + 0.5) * TILE,
    y: (ty + 0.5) * TILE,
    side,
    nx: N[side][0],
    ny: N[side][1],
    hp: max,
    max,
    broken: false,
    hitT: 0,
  }));
  {
    let door = null,
      bd = 1e9;
    for (const b of bars) {
      const v = flow[Math.floor((b.y + b.ny * TILE) / TILE) * MW + Math.floor((b.x + b.nx * TILE) / TILE)];
      if (v < bd) {
        bd = v;
        door = b;
      }
    }
    (door || bars[0]).door = true;
  } // the door: the gap you can reach soonest
  const spots = floor.slice().sort(() => Math.random() - 0.5),
    civ = [];
  for (let i = 0; i < Math.min(4, spots.length); i++) {
    const [tx, ty] = spots[i],
      s = makeSurvivor((tx + 0.5) * TILE + rand(-8, 8), (ty + 0.5) * TILE + rand(-8, 8));
    s.gun = 'pistol';
    s.hp = s.max = 70 + 6 * GS.wave;
    civ.push(s);
  }
  const fl = new Uint16Array(MW * MH);
  dijk(
    fl,
    floor.map(([tx, ty]) => ty * MW + tx),
    false
  ); // the way in, from anywhere: through whichever gap is nearest, boarded or not
  GS.obj = {
    type: 'siege',
    h,
    cx,
    cy,
    bars,
    civ,
    n0: civ.length,
    inside: civ.length,
    core: { x: cx, y: cy, flow: fl },
    x0: (h.x + 1) * TILE,
    y0: (h.y + 1) * TILE,
    x1: (h.x + h.w - 1) * TILE,
    y1: (h.y + h.h - 1) * TILE,
  };
  GS.queue = GS.queue.map(t => (t === 'spore' ? 'skitter' : t)); // no spores tonight: a cloud of them in a boarded room is a death trap
  GS.queue.push(...Array(Math.round(GS.queue.length * 0.2)).fill('skitter')); // a few more of them tonight: they have a house to get into
  GS.later.push({
    t: 2.5,
    fn: () =>
      GS.obj &&
      GS.obj.type === 'siege' &&
      showStreak(
        'Siege',
        `${civ.length} survivors are boarded up in a ruin · get inside through the marked door`,
        true
      ),
  });
  return true;
}
const inHouse = (o, x, y) => x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1;
// who goes for the house: most of the night's dead, unless you are right in front of them
export function siegeTarget(e) {
  const o = GS.obj;
  if (e.fly || e.horde) return null;
  if (o.sealed)
    e.sg = true; // you are in there with them: the whole night comes for the house
  else if (e.sg === undefined) e.sg = Math.random() < 0.5;
  if (!e.sg) return null;
  const P = GS.P;
  if (P && e.los && d2(e.x, e.y, P.x, P.y) < (150 * GK) ** 2) return null; // you, close and in sight, come first
  if (o.finale && !e._fr) {
    e._fr = true;
    if (!e.run && Math.random() < 0.7) {
      e.run = true;
      e.sp *= 1.6;
    }
  } // the last of the night: they come running
  if (!o.finale && d2(e.x, e.y, o.cx, o.cy) > (1400 * GK) ** 2) return null; // (at the end, from wherever they are)
  if (e.sgIn && inHouse(o, e.x, e.y) && o.civ.length) {
    let best = o.civ[0],
      bd = 1e12;
    for (const s of o.civ) {
      const dd = d2(e.x, e.y, s.x, s.y);
      if (dd < bd) {
        bd = dd;
        best = s;
      }
    }
    return best;
  } // through the gap: straight for the nearest of them
  return o.core;
}
// how fast the night's dead arrive while you hold the house: a rush (a crowd at once), else a steady quick stream
export const siegeK = () => {
  const o = GS.obj;
  if (!o || o.type !== 'siege' || o.done || !o.sealed) return 1;
  return o.rushT > 0 ? 0.12 : 0.5;
};
export function tickSiege(dt) {
  const o = GS.obj;
  if (!o || o.type !== 'siege') return;
  for (const s of o.civ) {
    s.hurt = Math.max(0, (s.hurt || 0) - dt);
    s.hitT = Math.max(0, (s.hitT || 0) - dt);
  } // the flash of a hit fades, night or day
  if (o.done) return;
  const P = GS.P;
  if (!o.sealed && P && inHouse(o, P.x, P.y)) {
    o.sealed = true;
    o.rushT = 6;
    o.nextRush = 20;
    GS.queue.push(...Array(Math.round(GS.queue.length * 0.35) + 6).fill('skitter')); // the hammering carries: more of them come
    sfx.dig(P.x, P.y);
    showStreak(
      'Door barred',
      'Hold the house till dawn · shoot over the walls · stand still by a battered board to nail it back',
      true
    );
  } // you're in: they bar the door behind you, and nobody leaves till dawn
  if (o.sealed) {
    o.rushT = Math.max(0, (o.rushT || 0) - dt);
    o.nextRush -= dt;
    if (o.nextRush <= 0 && GS.queue.length) {
      o.nextRush = 20;
      o.rushT = 4;
      floatText(o.cx, o.cy - 60, 'More of them', '#ff9a6a', 14);
      sfx.groan(o.cx + rand(-300, 300), o.cy + rand(-300, 300));
    } // every so often they come in a rush, not one at a time
    // the end of the night: when it's down to its last few, everything left out there comes at the house at once, a
    // horde from every side, running (not a long wait at a window for the last stragglers to wander in)
    if (!o.finale && GS.nightLive && !GS.nightDone && !GS.queue.length) {
      let alive = 0;
      for (const e of GS.enemies) if (!e.dead && !e.fly) alive++;
      if (alive <= 6) {
        o.finale = true;
        GS.queue.push(...Array(14 + 2 * Math.min(8, GS.wave)).fill('skitter'));
        o.rushT = 8;
        showStreak('The rest of them', 'Everything left out there is coming for the house · hold it', true);
        for (let k = 0; k < 3; k++) sfx.groan(o.cx + rand(-360, 360), o.cy + rand(-360, 360));
        shake(0.15);
      }
    }
  }
  // the boards: the dead pound on them, and you nail them back
  for (const b of o.bars) {
    if (P && (o.sealed || (!b.broken && !b.door))) {
      const rr = BAR_R + (P.r || 14),
        dd = d2(P.x, P.y, b.x, b.y);
      if (dd < rr * rr) {
        if (o.sealed) {
          const dx = P.x - b.x,
            dy = P.y - b.y,
            al = dx * b.nx + dy * b.ny,
            px = dx - al * b.nx,
            py = dy - al * b.ny,
            pl = Math.hypot(px, py);
          if (pl < rr) {
            const inn = -Math.sqrt(rr * rr - pl * pl);
            if (al > inn) {
              P.x = b.x + px + b.nx * inn;
              P.y = b.y + py + b.ny * inn;
            }
          }
        } // barred in: a board only ever pushes you back inside, never out of the house; and one that's broken is a hole the
        // dead climb in by, not a way out (you stepped out through it, nailed it up behind you and were locked out)
        else if (dd > 0.01) {
          const d = Math.sqrt(dd);
          P.x += ((P.x - b.x) / d) * (rr - d);
          P.y += ((P.y - b.y) / d) * (rr - d);
        }
      }
    } // you can't get through the boards either: only by the door, and only until it's barred
  }
  tickBoards(o.bars, dt, {
    nail: true,
    pound: e => e.sg,
    onBreak: b => {
      if (!o.brokeSaid) {
        o.brokeSaid = true;
        showStreak('A board gave way', 'Stand still beside it to nail it back up · or shoot what climbs through', true);
      } else floatText(b.x, b.y - 30, 'Board down', '#ff9a6a', 13);
    },
  }); // the dead pound on them, and you nail them back (boards.js)
  // inside: the ones that get onto the floor go for the survivors, and it takes them a few seconds each
  for (const e of GS.enemies) {
    if (e.dead || e.fly || !inHouse(o, e.x, e.y)) continue;
    if (!(e.emerge >= 1) && !e.sgIn) {
      const b = pick(o.bars);
      e.x = b.x + b.nx * TILE;
      e.y = b.y + b.ny * TILE; // the clear step outside a window (kept free when the map was made)
      continue;
    } // it came up out of the floor of the house itself: it surfaces outside instead
    if (!e.sgIn) {
      e.sgIn = true;
      if (!o.inSaid) {
        o.inSaid = true;
        showStreak('They’re inside', 'Get in there and kill it before it reaches them', true);
      }
    }
    for (const s of o.civ) {
      if (d2(e.x, e.y, s.x, s.y) > (e.r + s.r + 8) ** 2 || !(e.dmg > 0)) continue;
      s.hp -= e.dmg * dt * 1.1;
      if (!(s.hitT > 0)) {
        s.hitT = 0.45;
        s.hurt = 0.1;
      } // a flash for each blow, not a steady glare
      if (Math.random() < dt * 4) chips(s.x, s.y, 2, [0.5, 0.05, 0.04], 3, 120);
      break;
    }
  }
  for (const s of o.civ.slice())
    if (s.hp <= 0) {
      o.civ.splice(o.civ.indexOf(s), 1);
      o.inside = o.civ.length;
      chips(s.x, s.y, 14, [0.5, 0.05, 0.04], 4, 200);
      sfx.growl(s.x, s.y);
      shake(0.08);
      floatText(
        s.x,
        s.y - 34,
        o.inside ? `They got one · ${o.inside} left inside` : 'They got the last one',
        '#ff6a5a',
        16
      );
      if (!o.inside) {
        o.lost = true;
        finishObjective(false, 'They got inside. Nobody left');
        return;
      }
    }
  // the ones inside: a pistol each, and they use it on anything they can see coming for them; otherwise they watch
  // the nearest board under attack
  if (!GS.fxTr) GS.fxTr = [];
  for (const s of o.civ) {
    s.recoil = Math.max(0, (s.recoil || 0) - dt * 40 * GK);
    s.cd = (s.cd ?? rand(0, 0.6)) - dt;
    if (s.cd <= 0) {
      s.cd = rand(0.55, 0.8);
      let tg = null,
        td = (240 * GK) ** 2;
      for (const z of GS.enemies) {
        if (z.dead || !(z.emerge >= 1) || z.fly) continue;
        const dd = d2(z.x, z.y, s.x, s.y);
        if (dd < td && los(s.x, s.y, z.x, z.y)) {
          td = dd;
          tg = z;
        }
      }
      if (tg) {
        s.bodyA = s.aimA = s.moveA = Math.atan2(tg.y - s.y, tg.x - s.x);
        s.recoil = 4;
        GS.fxTr.push({
          x0: s.x + Math.cos(s.aimA) * 16 * GK,
          y0: s.y + Math.sin(s.aimA) * 16 * GK,
          x1: tg.x,
          y1: tg.y,
          t: 0.07,
        });
        playR('pistol', 0.2, s.x, s.y, 1);
        hurtEnemy(tg, 10 + GS.wave, false, tg.x - s.x, tg.y - s.y, 0.6, 'buddy');
        continue;
      }
    }
    if (s.cd < 0.4 && s.cd > 0) continue; // just fired: still on target
    let best = null,
      bd = 1e12;
    for (const b of o.bars)
      if (b.hitT > 0 || b.broken) {
        const dd = d2(s.x, s.y, b.x, b.y);
        if (dd < bd) {
          bd = dd;
          best = b;
        }
      }
    const ta = best ? Math.atan2(best.y - s.y, best.x - s.x) : s.bodyA;
    s.bodyA += Math.atan2(Math.sin(ta - s.bodyA), Math.cos(ta - s.bodyA)) * Math.min(1, dt * 3);
    s.aimA = s.moveA = s.bodyA;
  }
}
// the prompt, by a board that needs you
export function siegePrompt() {
  const o = GS.obj,
    N = o && o.type === 'siege' && !o.done && boardAt(o.bars);
  if (!N) return null;
  const { b, jam } = N;
  return {
    b,
    jam,
    label: jam ? 'Clear the gap first' : b.fix > 0 ? 'Nailing it back up' : 'Stand still to board it up',
    f: b.fix > 0 ? b.hp / b.max : 0,
  };
}
export const siegeText = o =>
  o.sealed
    ? `Hold the house · ${o.inside} inside · ${o.bars.filter(b => !b.broken).length} / ${o.bars.length} boarded`
    : `Get inside the house · ${o.inside} survivors waiting`;
