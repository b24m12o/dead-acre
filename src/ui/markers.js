/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GK } from '../core/scale.js';
import { BOONS, boonDrops } from '../game/boons.js';
import { placeLights } from '../world/places.js';
import { GS } from '../core/gs.js';
import { TAU, clamp, d2 } from '../core/util.js';
import { hordeMasses } from '../game/horde.js';
import { TS } from '../core/settings.js';
import { ui } from '../render/gl.js';
import { VH, VW, ZOOM, addLight, lineQ, quad, viewH, viewW } from '../render/sprites.js';
import { R, rr } from '../render/atlas.js';
import { cam } from '../game/state.js';
import { hudRects, inRect, safeLabel } from './hud.js';
import { budTag } from '../actors/backups.js';
import { BOX_SEARCH } from '../game/objectives.js';
import { drawRainUI } from '../world/weather.js';
import { cars } from '../world/map.js';
import { HOT, SEARCH } from '../game/evac.js';
import { FINAL_NIGHT } from '../game/districts.js';
import { rigTarget } from '../game/traps.js';
import { siegePrompt } from '../game/siege.js';
import { kn } from '../core/binds.js';
import { mouse } from '../core/input.js';
import { ROAD_OUT, riding, roadOutLive, truckCans, wayOut } from '../game/journey.js';
import { carBlastR } from '../world/fire.js';
export function drawObjectiveGlow() {
  if (GS.evac && !GS.evac.ride) {
    const pu = (0.6 + Math.sin(GS.time * 6) * 0.3) * (GS.evac.t >= GS.evac.land ? 0.16 : 1); // once it is down, the ring fades so the chopper itself reads
    quad(
      R.ring,
      GS.evac.x,
      GS.evac.y,
      GS.time * 0.5,
      80 / 58,
      80 / 58,
      0,
      0,
      0,
      0.8,
      0.18 * pu,
      0.6 * pu,
      0.26 * pu,
      0
    );
    if (GS.evac.hold > 0) quad(R.glow, GS.evac.x, GS.evac.y, 0, 1.2, 1.2, 0, 0, 0, 0.35, 0.08, 0.35, 0.12, 0);
    quad(R.glow, GS.evac.x + 40, GS.evac.y + 30, 0, 0.4 + Math.random() * 0.1, 0.4, 0, 0, 0, 1, 1.5, 0.25, 0.18, 0);
  }
  if (GS.obj && GS.obj.type === 'fuel')
    for (const c of GS.obj.cans) if (!c.got) quad(R.glow, c.x, c.y, 0, 0.6, 0.6, 0, 0, 0, 1, 0.6, 0.4, 0.1, 0);
  for (const c of truckCans()) quad(R.glow, c.x, c.y, 0, 0.6, 0.6, 0, 0, 0, 1, 0.6, 0.4, 0.1, 0);
  if (roadOutLive()) {
    // the road out: a stretch of road marked out in pale light, its edges dashed, and chevrons running east along it
    // (the way you go); walk into it and you're on your way (journey.js inRoadOut)
    const O = GS.roadOut,
      w = ROAD_OUT.w * GK,
      h = ROAD_OUT.h * GK,
      pu = 0.75 + 0.25 * Math.sin(GS.time * 3),
      x0 = O.x - w,
      x1 = O.x + w,
      y0 = O.y - h,
      y1 = O.y + h,
      C = [0.85, 0.9, 0.62];
    lineQ(x0, O.y, x1, O.y, h * 2, 0, 0, 0, 0.1, C[0] * 0.12 * pu, C[1] * 0.12 * pu, C[2] * 0.12 * pu, 0, R.pixel); // (the stretch itself, lit faintly)
    const dash = (ax, ay, bx, by) => {
      const L = Math.hypot(bx - ax, by - ay),
        n = Math.max(1, Math.round(L / 22)),
        sh = (GS.time * 0.6) % 1;
      for (let i = 0; i < n; i++) {
        const f0 = (i + sh * 0.5) / n,
          f1 = Math.min(1, f0 + 0.55 / n);
        lineQ(
          ax + (bx - ax) * f0,
          ay + (by - ay) * f0,
          ax + (bx - ax) * f1,
          ay + (by - ay) * f1,
          3,
          0,
          0,
          0,
          0.6,
          C[0] * 1.3 * pu,
          C[1] * 1.3 * pu,
          C[2] * 1.3 * pu,
          0,
          R.pixel
        );
      }
    };
    dash(x0, y0, x1, y0);
    dash(x1, y0, x1, y1);
    dash(x1, y1, x0, y1);
    dash(x0, y1, x0, y0);
    if (O.east)
      for (let k = 0; k < 3; k++) {
        const f = (GS.time * 0.5 + k / 3) % 1,
          cx = x0 + 18 + (w * 2 - 50) * f,
          a = Math.sin(f * Math.PI) * pu,
          s = h * 0.45;
        lineQ(
          cx - s * 0.5,
          O.y - s,
          cx,
          O.y,
          6,
          0,
          0,
          0,
          0.5 * a,
          C[0] * 1.8 * a,
          C[1] * 1.8 * a,
          C[2] * 1.8 * a,
          0,
          R.pixel
        );
        lineQ(
          cx - s * 0.5,
          O.y + s,
          cx,
          O.y,
          6,
          0,
          0,
          0,
          0.5 * a,
          C[0] * 1.8 * a,
          C[1] * 1.8 * a,
          C[2] * 1.8 * a,
          0,
          R.pixel
        );
      } // (east: the way the road goes on)
  }
  if (GS.obj && GS.obj.type === 'box' && !GS.obj.done && GS.obj.batt > 0) {
    const bx = GS.obj.piles.find(q => q.box);
    if (bx && d2(bx.x, bx.y, GS.P.x, GS.P.y) < 200 * 200 && (GS.time * 1.6) % 1 < 0.12)
      quad(R.glow, bx.x, bx.y - 4, 0, 0.16, 0.16, 0, 0, 0, 1, 1.2 * GS.obj.batt, 0.1, 0.05, 0);
  } // a pinprick of red in the wreckage, only up close
  if (GS.evac)
    for (const t of GS.evac.tr) {
      const f = 1 - t.t / 0.07,
        f0 = Math.max(0, f - 0.45),
        dx = t.x1 - t.x0,
        dy = t.y1 - t.y0;
      if (t.big) {
        lineQ(t.x0 + dx * f0, t.y0 + dy * f0, t.x0 + dx * f, t.y0 + dy * f, 3.4, 0, 0, 0, 1, 3.4, 2.1, 0.8, 0, R.pixel);
        lineQ(
          t.x0 + dx * f0,
          t.y0 + dy * f0,
          t.x0 + dx * f,
          t.y0 + dy * f,
          12,
          0,
          0,
          0,
          0.5,
          0.9,
          0.5,
          0.15,
          0,
          R.glow
        );
      } else
        lineQ(
          t.x0 + dx * f0,
          t.y0 + dy * f0,
          t.x0 + dx * f,
          t.y0 + dy * f,
          1.4,
          0,
          0,
          0,
          0.6,
          1.8,
          1.2,
          0.5,
          0,
          R.pixel
        );
      if (f > 0.9) quad(R.glow, t.x1, t.y1, 0, t.big ? 0.28 : 0.16, t.big ? 0.28 : 0.16, 0, 0, 0, 1, 1.4, 0.9, 0.4, 0);
    } // door-gun tracers: every fourth round a bright one
  if (GS.fxTr && GS.fxTr.length) {
    for (const t of GS.fxTr) {
      if (t.t <= 0) continue;
      const f = 1 - Math.max(0, t.t) / 0.07,
        f0 = Math.max(0, f - 0.45),
        dx = t.x1 - t.x0,
        dy = t.y1 - t.y0;
      lineQ(t.x0 + dx * f0, t.y0 + dy * f0, t.x0 + dx * f, t.y0 + dy * f, 1.6, 0, 0, 0, 0.8, 2.4, 1.6, 0.7, 0, R.pixel);
    }
  } // the survivors' pistol shots
}
export function objectiveLights() {
  placeLights(); // the place's own lights: the motel's neon, the quarry's floods, the hospital's emergency lamp
  for (const k of boonDrops()) addLight(k.x, k.y - 6, 120, 0.5, 0.42, 0.3); // a warm glow where it lies, so you see it at night
  if (GS.obj && GS.obj.type === 'gen' && GS.obj.hp > 0) addLight(GS.obj.x, GS.obj.y - 30, 200, 0.4, 0.36, 0.28);
  if (GS.obj && GS.obj.type === 'siege' && GS.obj.inside > 0) addLight(GS.obj.cx, GS.obj.cy, 190, 0.5, 0.36, 0.2); // a lantern on the floor in there
  if (GS.obj && GS.obj.type === 'rescue' && GS.obj.s.hp > 0 && !GS.obj.joined)
    addLight(
      GS.obj.s.x + Math.cos(GS.obj.s.aimA) * 8,
      GS.obj.s.y + Math.sin(GS.obj.s.aimA) * 8,
      420,
      0.6,
      0.6,
      0.5,
      GS.obj.s.aimA,
      0.86
    );
  if (GS.evac) {
    const landed = GS.evac.t >= GS.evac.land;
    const e = GS.evac;
    if (!e.ride) addLight(e.x + 40, e.y + 30, 200, 0.95, 0.17, 0.1); // the flare: a red glow on the tarmac, not a blob
    if (landed && !e.ride) addLight(e.hx, e.hy, 300, 0.85, 0.88, 0.92);
    else {
      addLight(e.hx, e.hy, 260, 0.3, 0.31, 0.33); // (the glow of it on the ground under it)
      if (e.slx !== undefined) {
        const lo = clamp(1 - e.z / 520, 0.55, 1); // (a little wider and dimmer from higher up)
        addLight(e.slx, e.sly, (SEARCH.r / lo) * GK, 1.25 * lo, 1.28 * lo, 1.35 * lo);
        addLight(e.slx, e.sly, ((SEARCH.r * 0.5) / lo) * GK, 0.7 * lo, 0.72 * lo, 0.78 * lo);
      } // the searchlight: a hard white pool where it points
    }
  }
}
export function markerList() {
  const m = [];
  for (const k of boonDrops())
    m.push({ x: k.x, y: k.y, col: BOONS[k.id].col, label: BOONS[k.id].name.toUpperCase(), low: true }); // a game changer on the ground, while it lasts
  if (GS.evac && !GS.evac.ride) {
    const n = GS.evac.crowd || 0;
    m.push({
      x: GS.evac.x,
      y: GS.evac.y,
      col: n >= HOT.n ? '#ff7a5a' : n ? '#ffd27a' : '#8ef0a0',
      label: n ? `EVAC · ${n} IN THE RING` : 'EVAC',
    }); // coming in, how many of the dead are in the landing zone: the pilot won't set down with HOT.n
  }
  if (GS.evac && GS.evac.ride)
    for (const g of GS.evac.ride.groups)
      if (g.on && !g.done) m.push({ x: g.x, y: g.y, col: '#bff4ff', label: 'SURVIVORS' }); // under attack below you
  for (const b of GS.buddies)
    if (
      b.down > 0 &&
      (Math.abs(b.x - cam.x - viewW / 2) > viewW / 2 - 20 || Math.abs(b.y - cam.y - viewH / 2) > viewH / 2 - 20)
    )
      m.push({ x: b.x, y: b.y, col: '#ff6a5a', label: `${(b.nm || 'BACKUP').toUpperCase()} ${Math.ceil(b.down)} S` }); // off screen and bleeding out: which way
  if (GS.RUN.sg && GS.RUN.sg.horde && GS.time < GS.RUN.sg.horde.t && GS.nightLive && !GS.nightDone)
    m.push({ x: GS.RUN.sg.horde.x, y: GS.RUN.sg.horde.y, col: '#ff8a6a', label: 'HORDE' });
  {
    const W = wayOut();
    for (const c of truckCans()) m.push({ x: c.x, y: c.y, col: '#ffb070', label: 'FUEL', low: true }); // every can still out there
    if (W && !W.can && !W.hide) m.push({ x: W.x, y: W.y, col: '#d8e4a8', label: W.label });
  } // the way on to the next place: the fuel for the truck, the garage, the truck, or the road out
  if (GS.RUN.lz && !GS.evac && !GS.RUN.hm && GS.wave >= FINAL_NIGHT - 1)
    m.push({ x: GS.RUN.lz[0], y: GS.RUN.lz[1], col: '#8ef0a0', label: 'LANDING ZONE' }); // named at the last dawn
  if (GS.horde && !GS.horde.done)
    for (const c of cars) if (c.tanker && !c.dead) m.push({ x: c.x, y: c.y, col: '#ff9a4a', label: 'FUEL TANKER' }); // tonight it's a weapon
  if (GS.horde && !GS.horde.done && GS.horde.startT <= 0 && !GS.horde.alert && GS.horde.spawned)
    for (const g of hordeMasses()) m.push({ x: g.sx, y: g.sy, col: '#ff5a48', label: 'HORDE' }); // where each mass is while it roams
  if (GS.obj && !GS.obj.done) {
    if (GS.obj.type === 'gen') m.push({ x: GS.obj.x, y: GS.obj.y, col: '#ffe08a', label: 'GENERATOR' });
    if (GS.obj.type === 'siege' && !GS.obj.sealed) {
      const d = GS.obj.bars.find(b => b.door);
      if (d) m.push({ x: d.x + d.nx * 30, y: d.y + d.ny * 30, col: '#ffd08a', label: 'GET INSIDE' });
    } // the way in, until you're in
    if (GS.obj.type === 'rescue' && !GS.obj.joined && !GS.obj.inside)
      m.push({ x: GS.obj.s.x, y: GS.obj.s.y, col: '#bff4ff', label: 'SURVIVOR' }); // (one inside a building: its own steps mark the way, game/inside.js)
    if (GS.obj.type === 'fuel')
      for (const c of GS.obj.cans)
        if (!c.got) {
          m.push({
            x: c.x,
            y: c.y,
            col: c.reg === 'medkit' ? '#8ef0a0' : '#ffb070',
            label: c.label || 'FUEL',
            low: true,
          });
        }
    if (GS.obj.type === 'hunt')
      for (const e of GS.enemies)
        if (e.mark && !e.dead)
          m.push({
            x: e.x,
            y: e.y,
            col: '#ff9a7a',
            label: e.emerge >= 1 ? `MARKED ${Math.max(0, Math.ceil(e.markT ?? 50))} s` : 'MARKED',
          });
  }
  return m;
}
/* off-screen indicators: one frame inset from the screen edge, kept clear of HUD panels; arrows pointing the same way merge into one with a count */
const IND = [];
function edgeSpot(a) {
  const cx = VW / 2,
    cy = VH / 2,
    x0 = 30,
    x1 = VW - 30,
    y0 = 30,
    y1 = VH - 38,
    c = Math.cos(a),
    s = Math.sin(a);
  const k = Math.min(
    c > 1e-6 ? (x1 - cx) / c : c < -1e-6 ? (x0 - cx) / c : 1e9,
    s > 1e-6 ? (y1 - cy) / s : s < -1e-6 ? (y0 - cy) / s : 1e9
  );
  let x = cx + c * k,
    y = cy + s * k;
  const rects = hudRects();
  for (let it = 0; it < 4; it++) {
    let mv = false;
    for (const q of rects)
      if (inRect(x, y, q, 16)) {
        y = y > cy ? q.t - 22 : q.b + 22;
        mv = true;
      }
    if (!mv) break;
  }
  return [x, y];
}
export function pushInd(o) {
  const [x, y] = edgeSpot(o.a);
  o.x = x;
  o.y = y;
  o.n = 1;
  for (const q of IND)
    if (q.grp === o.grp && Math.abs(q.x - x) < 34 && Math.abs(q.y - y) < 34) {
      q.n++;
      if (o.dist < q.dist) q.dist = o.dist;
      q.lab = q.lab || o.lab;
      q.pulse = q.pulse || o.pulse;
      return;
    }
  for (let it = 0; it < 4; it++) {
    const q = IND.find(q => Math.abs(q.x - o.x) < 26 && Math.abs(q.y - o.y) < 26);
    if (!q) break;
    const side = Math.abs(o.y - VH / 2) > (Math.abs(o.x - VW / 2) * VH) / VW;
    if (side) o.x += o.x >= q.x ? 30 : -30;
    else o.y += o.y >= q.y ? 30 : -30;
  }
  {
    const rects = hudRects();
    for (let it = 0; it < 4; it++) {
      let mv = false;
      for (const q of rects)
        if (inRect(o.x, o.y, q, 16)) {
          o.y = o.y > VH / 2 ? q.t - 22 : q.b + 22;
          mv = true;
        }
      if (!mv) break;
    }
  } // nudged apart, then kept off the HUD again
  IND.push(o);
}
export function drawInd() {
  const used = [],
    rects = hudRects(),
    dark = 'rgba(20,24,29,0.85)';
  IND.sort(
    (p, q) =>
      (p.kind === 'marker' ? 0 : p.grp === 'boss' ? 1 : p.kind === 'crate' ? 2 : 3) -
      (q.kind === 'marker' ? 0 : q.grp === 'boss' ? 1 : q.kind === 'crate' ? 2 : 3)
  );
  for (const o of IND) {
    ui.save();
    ui.translate(o.x, o.y);
    ui.rotate(o.a);
    ui.fillStyle = o.col;
    ui.strokeStyle = dark;
    ui.lineWidth = 3;
    ui.lineJoin = 'round';
    if (o.kind === 'enemy') {
      const pu = o.pulse ? 1 + Math.sin(GS.time * 7) * 0.15 : 1;
      ui.scale(pu, pu);
      ui.beginPath();
      ui.moveTo(15, 0);
      ui.lineTo(-8, -10);
      ui.lineTo(-3, 0);
      ui.lineTo(-8, 10);
      ui.closePath();
      ui.stroke();
      ui.fill();
    } else if (o.kind === 'crate') {
      ui.fillRect(-7, -7, 14, 14);
      ui.strokeRect(-7, -7, 14, 14);
      ui.beginPath();
      ui.moveTo(18, 0);
      ui.lineTo(9, -6);
      ui.lineTo(9, 6);
      ui.closePath();
      ui.stroke();
      ui.fill();
    } else {
      ui.beginPath();
      ui.arc(0, 0, 7, 0, TAU);
      ui.stroke();
      ui.fill();
      ui.beginPath();
      ui.moveTo(18, 0);
      ui.lineTo(9, -6);
      ui.lineTo(9, 6);
      ui.closePath();
      ui.stroke();
      ui.fill();
    }
    ui.restore();
    if (!o.lab && o.n < 2) continue;
    const txt = [o.name, o.n > 1 ? `×${o.n}` : '', o.lab ? o.dist + ' m' : '']
      .filter(Boolean)
      .join(o.name ? ' ' : ' · ');
    ui.font = `600 ${(o.name ? 10 : 11) * TS()}px "JetBrains Mono", monospace`;
    ui.textAlign = 'center';
    const w = ui.measureText(txt).width;
    let tx = o.x - Math.cos(o.a) * (16 + w / 2),
      ty = o.y - Math.sin(o.a) * 22 + 4;
    tx = clamp(tx, w / 2 + 6, VW - w / 2 - 6);
    for (let it = 0; it < 3; it++) {
      const q = rects.find(q => tx + w / 2 > q.l - 6 && tx - w / 2 < q.r + 6 && ty > q.t - 6 && ty - 10 < q.b + 6);
      if (!q) break;
      ty = o.y > VH / 2 ? q.t - 10 : q.b + 16;
    }
    if (used.some(([ux, uy, uw]) => Math.abs(ux - tx) < (uw + w) / 2 + 4 && Math.abs(uy - ty) < 14)) continue;
    used.push([tx, ty, w]);
    ui.lineWidth = 3;
    ui.strokeStyle = dark;
    ui.strokeText(txt, tx, ty);
    ui.fillStyle = o.kind === 'enemy' && o.grp !== 'boss' ? '#fff' : o.col;
    ui.fillText(txt, tx, ty);
  }
  IND.length = 0;
}
// the wreck search is on: tonight's job, not done or failed, and still night (the dawn ends it, prompts and all)
const boxLive = () => GS.obj && GS.obj.type === 'box' && !GS.obj.done && GS.nightLive && !GS.nightDone;
function boxPill(toS) {
  if (!boxLive() || !GS.obj.cur || GS.obj.still) return null;
  const k = TS(),
    [bx, by] = toS(GS.obj.cur.x, GS.obj.cur.y),
    lb = 'Stand still to search';
  ui.font = `600 ${11 * k}px "JetBrains Mono", monospace`;
  const w = ui.measureText(lb).width + 16 * k;
  return { lb, x: bx - w / 2, y: by + 24 * GK * ZOOM + 6 * k, w, h: 20 * k };
} /* the prompt's box, shared so the pile icons can step out of its way */
export function drawMarkersUI(toS) {
  if (GS.state === 'play')
    for (const c of cars) {
      if (!c.fire || c.dead) continue;
      const R0 = carBlastR(c) * ZOOM,
        x = (c.x - cam.x) * ZOOM,
        y = (c.y - cam.y) * ZOOM;
      if (x < -R0 || y < -R0 || x > VW + R0 || y > VH + R0) continue;
      const left = clamp(c.hp / (c.max * 0.3), 0, 1), // 1 as it catches, 0 as it goes up
        p = 0.5 + 0.5 * Math.sin(GS.time * (5 + 9 * (1 - left))),
        k = TS();
      ui.lineWidth = 2 * k;
      ui.strokeStyle = `rgba(255,120,70,${0.32 + 0.4 * p * (1.2 - left)})`;
      ui.setLineDash([10 * k, 8 * k]);
      ui.lineDashOffset = -GS.time * 18 * k;
      ui.beginPath();
      ui.arc(x, y, R0, 0, TAU);
      ui.stroke();
      ui.setLineDash([]);
      ui.lineDashOffset = 0;
    } // a burning car: how far its blast will reach, faint at first, pulsing quicker as it gets close to going up
  {
    const c = rigTarget();
    if (c) {
      const [x, y] = toS(c.x, c.y),
        k = TS(),
        R0 = 30 * k + 2 * k * Math.sin(GS.time * 5);
      ui.lineWidth = 2 * k;
      ui.strokeStyle = 'rgba(255,138,106,0.85)';
      ui.setLineDash([6 * k, 5 * k]);
      ui.beginPath();
      ui.arc(x, y, R0, 0, Math.PI * 2);
      ui.stroke();
      ui.setLineDash([]);
      const lb = `${kn('trap')} · Rig this car`;
      ui.font = `600 ${11 * k}px "JetBrains Mono", monospace`;
      ui.textAlign = 'center';
      ui.textBaseline = 'middle';
      const w = ui.measureText(lb).width + 14 * k;
      ui.fillStyle = 'rgba(20,24,29,0.75)';
      ui.fillRect(x - w / 2, y - R0 - 24 * k, w, 18 * k);
      ui.fillStyle = '#ffb49a';
      ui.fillText(lb, x, y - R0 - 15 * k);
    }
  } // the car rig picked and a car in reach: which car it goes on, and the key
  {
    const W = wayOut();
    if (W && W.board > 0 && GS.state === 'play') {
      const k = TS(),
        x = (W.x - cam.x) * ZOOM,
        y = (W.y - cam.y) * ZOOM,
        R0 = 74 * GK * ZOOM;
      ui.lineWidth = 5 * k;
      ui.strokeStyle = 'rgba(20,24,29,0.7)';
      ui.beginPath();
      ui.arc(x, y, R0, 0, TAU);
      ui.stroke();
      ui.strokeStyle = '#d8e4a8';
      ui.beginPath();
      ui.arc(x, y, R0, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(W.board, 0, 1));
      ui.stroke();
    }
  } // climbing aboard: how far along
  {
    const A = GS.inside && GS.inside.act;
    if (A && A.f > 0.02 && GS.state === 'play') {
      const k = TS(),
        x = (A.x - cam.x) * ZOOM,
        y = (A.y - 16 - cam.y) * ZOOM,
        R0 = 30 * GK * ZOOM;
      ui.lineWidth = 4 * k;
      ui.strokeStyle = 'rgba(20,24,29,0.7)';
      ui.beginPath();
      ui.arc(x, y, R0, 0, TAU);
      ui.stroke();
      ui.strokeStyle = A.k === 'pry' ? '#ffb07a' : '#d8e4a8';
      ui.beginPath();
      ui.arc(x, y, R0, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(A.f, 0, 1));
      ui.stroke();
    }
  } // at a building's breaker cabinet, alarm panel or shutter (game/inside.js): how far along
  const gunR = GS.evac && GS.evac.ride ? GS.evac.ride : riding() ? GS.truck.ride : null;
  if (gunR && GS.state === 'play') {
    const r = gunR,
      k = TS(),
      x = mouse.x,
      y = mouse.y,
      R0 = 27 * k,
      h = clamp(r.over > 0 ? 1 : r.heat, 0, 1);
    ui.lineWidth = 3 * k;
    ui.strokeStyle = 'rgba(20,24,29,0.5)';
    ui.beginPath();
    ui.arc(x, y, R0, 0, TAU);
    ui.stroke();
    ui.strokeStyle =
      r.over > 0
        ? Math.sin(GS.time * 20) > 0
          ? '#ff5a3a'
          : '#ffb07a'
        : h > 0.75
          ? '#ff6a2a'
          : h > 0.45
            ? '#ff9a3a'
            : '#f0b44a';
    ui.lineWidth = 3 * k;
    ui.beginPath();
    ui.arc(x, y, R0, -Math.PI / 2, -Math.PI / 2 + TAU * h);
    ui.stroke();
  } // the gun's heat, as a ring round the sights: it fills as the barrel heats, and flashes when it locks up
  if (GS.obj && GS.obj.type === 'siege' && !GS.obj.done) {
    const k = TS();
    for (const b of GS.obj.bars) {
      if (b.hp >= b.max && !b.broken) continue;
      const [x, y] = toS(b.x, b.y - 26),
        f = b.hp / b.max;
      if (x < 0 || y < 0 || x > VW || y > VH) continue;
      ui.fillStyle = 'rgba(20,24,29,0.8)';
      ui.fillRect(x - 17 * k, y, 34 * k, 5 * k);
      ui.fillStyle = b.broken ? '#ff5a4a' : f > 0.6 ? '#c8e6a0' : f > 0.3 ? '#ffc04a' : '#ff7a4a';
      ui.fillRect(x - 16 * k, y + 1 * k, 32 * k * Math.max(0.04, f), 3 * k);
    } // each battered board: how much is left of it
    for (const s of GS.obj.civ) {
      if (!(s.hp < s.max)) continue;
      const [x, y] = toS(s.x, s.y + 26),
        f = Math.max(0, s.hp / s.max);
      if (x < 0 || y < 0 || x > VW || y > VH) continue;
      ui.fillStyle = 'rgba(20,24,29,0.8)';
      ui.fillRect(x - 15 * k, y, 30 * k, 5 * k);
      ui.fillStyle = f > 0.5 ? '#8ef0b8' : f > 0.25 ? '#ffc04a' : '#ff5a4a';
      ui.fillRect(x - 14 * k, y + 1 * k, 28 * k * f, 3 * k);
    } // the survivors you're holding it for: a bar once they're hurt
    const dr = !GS.obj.sealed && GS.obj.bars.find(b => b.door);
    if (dr) {
      const [x, y] = toS(dr.x, dr.y),
        R0 = (24 + 2 * Math.sin(GS.time * 5)) * k;
      ui.lineWidth = 2 * k;
      ui.strokeStyle = 'rgba(255,208,138,0.9)';
      ui.setLineDash([5 * k, 4 * k]);
      ui.beginPath();
      ui.arc(x, y, R0, 0, Math.PI * 2);
      ui.stroke();
      ui.setLineDash([]);
      ui.font = `600 ${11 * k}px "JetBrains Mono", monospace`;
      ui.textAlign = 'center';
      ui.textBaseline = 'middle';
      const lb = 'Get inside',
        w = ui.measureText(lb).width + 14 * k,
        ly = y + (dr.ny >= 0 ? R0 + 14 * k : -R0 - 14 * k);
      ui.fillStyle = 'rgba(20,24,29,0.78)';
      rr(ui, x - w / 2, ly - 9 * k, w, 18 * k, 9 * k);
      ui.fill();
      ui.fillStyle = '#ffd08a';
      ui.fillText(lb, x, ly);
    } // the door: a ring on it till you're through, and what it's for
    const pr = siegePrompt();
    if (pr) {
      const [x, y] = toS(pr.b.x, pr.b.y + 30);
      ui.font = `600 ${11 * k}px "JetBrains Mono", monospace`;
      ui.textAlign = 'center';
      ui.textBaseline = 'middle';
      const w = ui.measureText(pr.label).width + 16 * k;
      ui.fillStyle = 'rgba(20,24,29,0.78)';
      rr(ui, x - w / 2, y, w, 20 * k, 10 * k);
      ui.fill();
      ui.fillStyle = pr.b.fix > 0 ? '#c8e6a0' : '#f2ead8';
      ui.fillText(pr.label, x, y + 10 * k);
    } // by a board that needs you: what to do
  }
  if (boxLive() && d2(GS.obj.crash.x, GS.obj.crash.y, GS.P.x, GS.P.y) < 420 * 420) {
    const k = TS();
    ui.save();
    const pl = boxPill(toS),
      hit = (x, y) =>
        pl && x > pl.x - 14 * k && x < pl.x + pl.w + 14 * k && y > pl.y - 14 * k && y < pl.y + pl.h + 14 * k;
    for (const q of GS.obj.piles) {
      const [bx, by] = toS(q.x, q.y);
      if (q.done) {
        ui.globalAlpha = 0.5;
        ui.strokeStyle = '#cfd6d9';
        ui.lineWidth = 2 * k;
        ui.beginPath();
        ui.moveTo(bx - 5 * k, by - 30 * GK * ZOOM);
        ui.lineTo(bx - 1 * k, by - 30 * GK * ZOOM + 4 * k);
        ui.lineTo(bx + 6 * k, by - 30 * GK * ZOOM - 4 * k);
        if (!hit(bx, by - 30 * GK * ZOOM)) ui.stroke();
        continue;
      }
      if (q === GS.obj.cur && q.prog > 0 && GS.obj.still) continue;
      const pu = 0.55 + 0.25 * Math.sin(GS.time * 3 + q.v);
      ui.globalAlpha = pu;
      ui.setLineDash([4 * k, 4 * k]);
      ui.lineWidth = 2 * k;
      ui.strokeStyle = '#ffd08a';
      ui.beginPath();
      ui.arc(bx, by, 24 * GK * ZOOM, 0, TAU);
      ui.stroke();
      ui.setLineDash([]);
      const ix = bx,
        iy = by - 24 * GK * ZOOM - 12 * k,
        ir = 5 * k;
      if (hit(ix, iy)) continue;
      ui.globalAlpha = 0.9;
      ui.fillStyle = 'rgba(14,16,20,0.75)';
      ui.beginPath();
      ui.arc(ix, iy, 10 * k, 0, TAU);
      ui.fill();
      ui.strokeStyle = '#ffd08a';
      ui.lineWidth = 2 * k;
      ui.beginPath();
      ui.arc(ix - 1.5 * k, iy - 1.5 * k, ir, 0, TAU);
      ui.moveTo(ix + 2 * k, iy + 2 * k);
      ui.lineTo(ix + 6 * k, iy + 6 * k);
      ui.stroke();
    }
    ui.restore();
  } /* every unsearched pile near the wreck gets the same dashed ring and magnifier, so you know they can be searched but not which one holds the box; searched ones get a grey tick */
  {
    const pl = boxPill(toS);
    if (pl) {
      const k = TS();
      ui.save();
      ui.font = `600 ${11 * k}px "JetBrains Mono", monospace`;
      ui.textAlign = 'center';
      ui.textBaseline = 'middle';
      rr(ui, pl.x, pl.y, pl.w, pl.h, pl.h / 2);
      ui.fillStyle = 'rgba(14,16,20,0.85)';
      ui.fill();
      ui.fillStyle = '#ffd08a';
      ui.fillText(pl.lb, pl.x + pl.w / 2, pl.y + pl.h / 2);
      ui.restore();
    }
  } /* on a pile but moving: say what to do, under the pile and clear of you */
  if (boxLive() && GS.obj.cur && GS.obj.cur.prog > 0) {
    const q = GS.obj.cur,
      [bx, by] = toS(q.x, q.y),
      r = 22 * GK * ZOOM;
    ui.save();
    ui.lineWidth = 5;
    ui.strokeStyle = 'rgba(20,24,29,0.7)';
    ui.beginPath();
    ui.arc(bx, by, r, 0, TAU);
    ui.stroke();
    ui.lineWidth = 3;
    ui.strokeStyle = '#ffd08a';
    ui.beginPath();
    ui.arc(bx, by, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, q.prog / BOX_SEARCH));
    ui.stroke();
    ui.restore();
  } // searching a pile: how long to hold still
  for (const mk of markerList()) {
    const [bx, by] = toS(mk.x, mk.y);
    ui.font = `600 ${11 * TS()}px "JetBrains Mono", monospace`;
    ui.textAlign = 'center';
    ui.lineWidth = 3;
    ui.strokeStyle = 'rgba(20,24,29,0.85)';
    if (bx > 0 && by > 0 && bx < VW && by < VH) {
      // (over the head, not on it: a figure stands about 23 units tall, the label sat at 14 and hid the face)
      const [lx2, ly2] = safeLabel(mk.label, bx, by - (mk.low ? 30 : 80) * GK * ZOOM); // (a thing lying on the ground: just over it)
      ui.strokeText(mk.label, lx2, ly2);
      ui.fillStyle = mk.col;
      ui.fillText(mk.label, lx2, ly2);
      continue;
    }
    pushInd({
      a: Math.atan2(by - VH / 2, bx - VW / 2),
      kind: 'marker',
      grp: 'mk:' + mk.label,
      col: mk.col,
      dist: Math.round(Math.hypot(mk.x - GS.P.x, mk.y - GS.P.y) / 10),
      lab: true,
      name: mk.label,
    });
  }
  if (GS.obj && GS.obj.type === 'gen' && GS.obj.hp > 0 && !GS.obj.done) {
    const [bx, by] = toS(GS.obj.x, GS.obj.y);
    if (bx > 0 && by > 0 && bx < VW && by < VH) {
      ui.fillStyle = 'rgba(20,24,29,0.8)';
      ui.fillRect(bx - 30, by + 26 * GK * ZOOM, 60, 6);
      ui.fillStyle = GS.obj.hp / GS.obj.max > 0.6 ? '#8ef0a0' : GS.obj.hp / GS.obj.max > 0.3 ? '#ffc04a' : '#ff5a4a';
      ui.fillRect(bx - 29, by + 26 * GK * ZOOM + 1, (58 * GS.obj.hp) / GS.obj.max, 4);
    }
  }
  const talk = GS.P && GS.P.say ? [GS.P, ...GS.buddies] : GS.buddies.slice(),
    drv = GS.truck && GS.truck.driver;
  if (drv && drv.say && !drv.in) talk.push(drv); // the driver in the garage talks too
  // what they just said, over their head for a moment (and what you did, over yours). Two people side by side talking
  // at once: the one who spoke first keeps its place, the later line sits above it rather than printed over it
  ui.font = `italic 600 ${12 * TS()}px "JetBrains Mono", monospace`;
  ui.textAlign = 'center';
  ui.lineWidth = 3;
  ui.strokeStyle = 'rgba(20,24,29,0.85)';
  const lh = 16 * TS(),
    placed = [];
  for (const s of talk
    .filter(s => s.say && GS.time >= s.say.t && GS.time < s.say.end)
    .sort((a, b) => a.say.t - b.say.t)) {
    const [qx, qy] = toS(s.x, s.y);
    if (!(qx > 0 && qy > 0 && qx < VW && qy < VH)) continue;
    const t = s.say.txt,
      hw = ui.measureText(t).width / 2 + 8,
      x = clamp(qx, hw, VW - hw); // never cut off at the screen's edge
    let y = qy - 88 * GK * ZOOM; // (above the head: it sat across it, and across you when they stood by you)
    for (let k = 0; k < 6 && placed.some(q => Math.abs(q.x - x) < q.hw + hw && Math.abs(q.y - y) < lh); k++)
      y = Math.min(...placed.filter(q => Math.abs(q.x - x) < q.hw + hw && Math.abs(q.y - y) < lh).map(q => q.y)) - lh;
    placed.push({ x, y, hw });
    ui.globalAlpha = clamp((s.say.end - GS.time) / 0.4, 0, 1) * clamp((GS.time - s.say.t) / 0.12, 0, 1);
    ui.fillStyle = 'rgba(20,24,29,0.55)'; // a dark backing, so it reads over whatever is behind it
    ui.fillRect(x - hw + 2, y - lh * 0.8, hw * 2 - 4, lh * 1.05);
    ui.strokeText(t, x, y);
    ui.fillStyle = '#e8eef0';
    ui.fillText(t, x, y);
    ui.globalAlpha = 1;
  }
  for (const s of talk) {
    if (s === GS.P || s.driver) continue;
    if (!(s.hp < s.max) && !(s.down > 0)) continue;
    const [bx, by] = toS(s.x, s.y);
    if (bx < 0 || by < 0 || bx > VW || by > VH) continue; // your people: a bar only once they are hurt; down, a bleed-out ring
    if (s.down > 0) {
      const r = 15 * GK * ZOOM;
      ui.lineWidth = 3;
      ui.strokeStyle = 'rgba(20,24,29,0.8)';
      ui.beginPath();
      ui.arc(bx, by - 4 * GK * ZOOM, r, 0, TAU);
      ui.stroke();
      ui.strokeStyle = Math.sin(GS.time * 8) > 0 ? '#ff5a4a' : '#c23a2e';
      ui.beginPath();
      ui.arc(bx, by - 4 * GK * ZOOM, r, -Math.PI / 2, -Math.PI / 2 + (TAU * s.down) / (s.downMax || 12));
      ui.stroke();
      budTag(s, bx, by + 22 * GK * ZOOM);
      if (s.rev > 0) {
        ui.strokeStyle = '#8ef0b8';
        ui.lineWidth = 4;
        ui.beginPath();
        ui.arc(bx, by - 4 * GK * ZOOM, r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, s.rev / 1));
        ui.stroke();
      }
      continue;
    }
    ui.fillStyle = 'rgba(20,24,29,0.8)';
    ui.fillRect(bx - 18, by + 26 * GK * ZOOM, 36, 5);
    ui.fillStyle = s.hp / s.max >= 0.5 ? '#8ef0b8' : '#ffc04a';
    ui.fillRect(bx - 17, by + 26 * GK * ZOOM + 1, (34 * s.hp) / s.max, 3);
    budTag(s, bx, by + 26 * GK * ZOOM + 15);
  }
  if (GS.obj && GS.obj.type === 'rescue' && GS.obj.s.hp > 0 && GS.obj.s.hp < GS.obj.s.max && !GS.obj.done) {
    const [bx, by] = toS(GS.obj.s.x, GS.obj.s.y);
    if (bx > 0 && by > 0 && bx < VW && by < VH) {
      ui.fillStyle = 'rgba(20,24,29,0.8)';
      ui.fillRect(bx - 22, by + 26 * GK * ZOOM, 44, 5);
      ui.fillStyle = '#8ef0b8';
      ui.fillRect(bx - 21, by + 26 * GK * ZOOM + 1, (42 * GS.obj.s.hp) / GS.obj.s.max, 3);
    }
  }
  if (GS.evac && GS.evac.t >= GS.evac.land && !GS.evac.leave && !GS.evac.ride) {
    const [bx, by] = toS(GS.evac.x, GS.evac.y),
      f = clamp(GS.evac.hold / 2.5, 0, 1),
      r = 86 * GK * ZOOM;
    ui.save();
    ui.lineWidth = 6;
    ui.strokeStyle = 'rgba(20,24,29,0.6)';
    ui.beginPath();
    ui.arc(bx, by, r, 0, TAU);
    ui.stroke();
    ui.lineWidth = 4;
    ui.strokeStyle = '#8ef0a0';
    ui.beginPath();
    ui.arc(bx, by, r, -Math.PI / 2, -Math.PI / 2 + TAU * f);
    ui.stroke();
    if (f > 0) {
      ui.font = `700 ${12 * TS()}px "JetBrains Mono", monospace`;
      ui.textAlign = 'center';
      ui.lineWidth = 3;
      ui.strokeStyle = 'rgba(20,24,29,0.85)';
      const t = `HOLD ${Math.max(0, 2.5 - GS.evac.hold).toFixed(1)} s`;
      ui.strokeText(t, bx, by - r - 10);
      ui.fillStyle = '#8ef0a0';
      ui.fillText(t, bx, by - r - 10);
    }
    ui.restore();
  }
  drawRainUI();
}
/* ---------- menu: districts + infection ---------- */
