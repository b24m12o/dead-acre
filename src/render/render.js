/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { BARREL, BOSS, CRATE, GK, PEOPLE, TILT, WCASE, figK } from '../core/scale.js';
import { boonBlink } from '../game/boons.js';
import { GS } from '../core/gs.js';
import { angDiff, clamp, d2, lerp, rand } from '../core/util.js';
import { opt } from '../core/settings.js';
import { gl, hasCBF } from './gl.js';
import { PICK_K, pickZ, pickup3D } from './pickups3d.js';
import {
  P_COMP,
  P_DOWN,
  P_FINAL,
  P_LIGHT,
  P_LSH,
  P_SHADOW,
  P_SPRITE,
  P_UP,
  RH,
  RW,
  VH,
  VW,
  addLampLight,
  addLight,
  bloomRTs,
  bset,
  emptyVAO,
  flush,
  gfxPreset,
  lVAO,
  lVBO,
  ldata,
  lineQ,
  quad,
  rtComp,
  rtFlash,
  rtLampSh,
  rtLight,
  rtScene,
  rtShadow,
  scaleAbout,
  scaled,
  setH,
  viewH,
  viewW,
} from './sprites.js';
import { R } from './atlas.js';
import {
  MAPREG,
  MH,
  MW,
  TILE,
  WH,
  WW,
  cars,
  crystals,
  fires,
  grassCells,
  lamps,
  roofs,
  texMapA,
  texMapE,
  texMapN,
  trees,
} from '../world/map.js';
import { S, cam } from '../game/state.js';
import { HUMAN } from './effects.js';
import { WCOL } from '../actors/bosses.js';
import { shakeOff } from './camera.js';
import { CHEM, NIGHT, lampHot, lampK } from './draw-player.js';
import { BILE, GIANT } from './draw-enemies.js';
import { bakeRemains, bodyAO } from './remains.js';
import { drawMoths } from '../world/life.js';
import { atmosLights, drawAsh, drawAshGlow, shaftGlow } from '../world/wear.js';
import { fuelGround } from '../world/fuel.js';
import { parkGround, parkRoofs } from '../game/truckpark.js';
import { faceGround } from '../game/quarryshot.js';
import { lampShadowPass } from './lampshadows.js';
import {
  beastLamp,
  FIG,
  MAG_C,
  drawPick3D,
  drawSign3D,
  drawTyre3D,
  fig3dFrame,
  figFlush,
  is3D,
  pick3dOn,
  pickTurn,
} from './fig3d.js';
import { occTex } from './lampocc.js';
import { WINDX, hazeCollect, hazeSrc } from '../world/physics.js';
import {
  chuteGeom,
  drawCasters,
  drawChutes,
  drawFlatHatches,
  drawFlatPits,
  drawHeli,
  heliCrew,
  heliRotor,
} from './draw-props.js';
import { drawUI } from '../ui/draw-ui.js';
import { buildVisGPU, visH, visTex, visW } from './visgpu.js';
import { drawRoof } from './masonry.js';
import { LAMPV, POLE_H, decorLights, drawHouseRoofs, roofShadows, streetLampHead } from './decor.js';
import { drumLit, fireBeds } from '../world/fire.js';
import { shockLean, shocking } from '../world/shock.js';
import { drawPuddles } from '../world/weather.js';
import { WXV, drawFog } from '../world/weather.js';
import { drawObjectiveGlow, objectiveLights } from '../ui/markers.js';
import { GROUND, drawGround, drawRubble, drawTree, drawTuft, thingsOn } from './ground.js';
import { journeyLights } from '../game/journey.js';
import { gunLamp } from '../game/guardpost.js';
import { chiefOut } from '../game/hose.js';
import { victims } from '../actors/feeding.js';
import { roundLift } from '../actors/player-weapons.js';
// the flashlight is a light in a hand, not a fixed cone: it bobs with your stride, jolts with every shot and,
// now and then, flickers as if the contacts were bad (not with Reduce flashes on)
function beamA() {
  const P = GS.P,
    walk = Math.sin((P.stride || 0) * Math.PI * 2) * 0.035 * (P.strideAmp || 0),
    since = GS.time - (P.lastShotT ?? -9);
  if (since < 0.02 && P.kickAt !== P.lastShotT) {
    P.kickAt = P.lastShotT;
    P.kickD = Math.random() < 0.5 ? -1 : 1;
  }
  const kick =
    since < 0.25 ? Math.exp(-since * 22) * 0.07 * (P.kickD || 1) * Math.min(1.6, 0.6 + (P.recoil || 0) / 10) : 0;
  return P.aimA + walk + kick;
}
function beamK() {
  const dt = Math.min(0.1, Math.max(0, GS.time - (GS.flkL ?? GS.time)));
  GS.flkL = GS.time;
  if (opt.flash || GS.state !== 'play') return 1;
  if (!(GS.flkT > 0)) {
    GS.flkN = (GS.flkN ?? 22 + Math.random() * 30) - dt;
    if (GS.flkN <= 0) {
      GS.flkN = 22 + Math.random() * 35;
      GS.flkT = 0.35 + Math.random() * 0.3;
    }
    return 1;
  }
  GS.flkT -= dt;
  return Math.sin(GS.flkT * 70) > 0.2 ? 1 : 0.45 + Math.random() * 0.2;
}
export const FLASH = { k: 1.35 };
// pickups, drawn this much over life size, and the colour of each kind's glint (the rim round it, the light under it)
export { PICK_K };
const PICK_GLINT = { ammo: [1, 0.72, 0.28], hp: [0.42, 1, 0.5], pouch: [0.85, 0.74, 0.5], boon: [1, 0.86, 0.35] };
export const YOU_AO = { a: 0.34 };
// which one is you, in a crowd of the living: a thin green ring on the street round your feet, its tick where you aim.
// Faint, with a little glow of its own for the night; not while you ride the truck, are down, or a boss comes on
// (about a metre and a half across: wide enough that you stand in it, the camera's tilt standing you up out of its middle)
export const YOU_RING = { r: 36 * PEOPLE, up: 8, c: [0.3, 1, 0.36], a: 0.6, glow: 0.42 };
export function youRing(p, f = 1) {
  if (p.dead || p.hp <= 0 || GS.state === 'cine' || p.ride || p._lad || p._climbZ > 0) return; // (down off the truck in the chase, on foot: you. Up its ladder he's off the ground the ring lies on)
  const Y = YOU_RING,
    s = Y.r / 26,
    thick = GS.ev === 'fog' || GS.ev === 'storm' ? 1.5 : 1, // (fog and rain flatten everyone: the ring speaks up)
    k = Y.glow * f * thick;
  quad(
    R.you_ring,
    p.x,
    p.y - Y.up,
    p.aimA,
    s,
    s,
    Y.c[0],
    Y.c[1],
    Y.c[2],
    Math.min(1, Y.a * f * thick),
    Y.c[0] * k,
    Y.c[1] * k,
    Y.c[2] * k,
    0
  );
}
// an emergency light's pulse (0..1): slow, each a little out of step with the next, coming up when it came on
const emergPulse = (t0, x) =>
  Math.min(1, (GS.time - t0) * 2) * (0.35 + 0.65 * Math.max(0, Math.sin(GS.time * 2.4 + x * 0.013)) ** 2);
export function render() {
  fig3dFrame(); // a fresh row of the bone texture for each 3D figure this frame
  const [sx, sy] = shakeOff();
  GS.camX = cam.x + sx;
  GS.camY = cam.y + sy;
  bakeRemains(); // old bodies and dried blood go into the ground picture before the frame is drawn
  // shadow pass: real silhouettes projected along the sun direction
  gl.bindFramebuffer(gl.FRAMEBUFFER, rtShadow.fb);
  gl.viewport(0, 0, rtShadow.w, rtShadow.h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendEquation(gl.MAX);
  gl.blendFunc(gl.ONE, gl.ONE);
  GS.curProg = P_SHADOW;
  gl.useProgram(P_SHADOW.p);
  gl.uniform4f(P_SHADOW.u.uCam, GS.camX, GS.camY, viewW, viewH);
  gl.uniform1i(P_SHADOW.u.uAlb, 0);
  GS.bTexA = GS.bTexE = GS.bTexN = null;
  GS.qn = 0;
  bset(GS.texAtlA, GS.texAtlE, GS.texAtlN, false);
  GS.SHMODE = true;
  GS.SHS = 0.2;
  setH(0); // cloud shadows: a soft drift over the moonlight, not dirty smudges
  if (GS.ev !== 'fog' && GS.ev !== 'storm')
    for (const c of GS.clouds) quad(R.cloud, c.x, c.y, c.r, c.s, c.s * 0.7, 1, 1, 1, 1, 0, 0, 0, 0); // fog and storm cloud cast no hard shadows
  GS.SHS = 0.5;
  for (const L of lamps) {
    if (L.down) continue;
    const lh = L.lantern ? 30 : POLE_H;
    setH(lh);
    lineQ(L.bx, L.by, L.hx, L.hy, L.lantern ? 3 : 2, 1, 1, 1, 1, 0, 0, 0, 0, R.pixel);
    if (L.lantern) quad(R.lantern, L.hx, L.hy, L.a, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0);
    else {
      const c = Math.cos(L.a),
        s = Math.sin(L.a);
      lineQ(L.hx - c * 7.5, L.hy - s * 7.5, L.hx + c * 7.5, L.hy + s * 7.5, 7.2, 1, 1, 1, 1, 0, 0, 0, 0); // the head's shadow: the housing's shape
    }
  }
  GS.SHS = 0.7;
  roofShadows();
  for (const r of roofs) {
    setH(95);
    quad(R[r.reg], r.x, r.y, 0, r.s, r.s, 1, 1, 1, 1, 0, 0, 0, 0);
  }
  if (GROUND.on) {
    drawRubble(true);
    bset(GS.texAtlA, GS.texAtlE, GS.texAtlN, false);
  }
  GS.SHS = 0.62;
  for (const t of trees) {
    setH(GROUND.on ? 45 : 70);
    if (GROUND.on) {
      drawTree(t, 'shadow');
      continue;
    }
    quad(
      R['canopy' + t.v],
      t.x,
      t.y,
      t.rot + Math.sin(GS.time * 0.8 + t.sway) * 0.03,
      t.s,
      t.s,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      0
    );
  }
  GS.SHS = 0.7;
  drawCasters();
  flush();
  parkRoofs(); // (the truck stop's trailers)
  GS.SHMODE = false;
  setH(0);
  // the street lamps' shadows: the shapes of whoever stands under them, thrown away from each lamp (lampshadows.js)
  gl.bindFramebuffer(gl.FRAMEBUFFER, rtLampSh.fb);
  gl.viewport(0, 0, rtLampSh.w, rtLampSh.h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  GS.lampSh = lampShadowPass();
  flush();
  GS.SHMODE = false;
  setH(0);
  // flashlight shadow pass
  gl.bindFramebuffer(gl.FRAMEBUFFER, rtFlash.fb);
  gl.viewport(0, 0, rtFlash.w, rtFlash.h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  if (GS.P && GS.state !== 'over' && GS.state !== 'menu') {
    GS.FLX = GS.P.x + Math.cos(GS.P.aimA) * 8 * GK;
    GS.FLY = GS.P.y + Math.sin(GS.P.aimA) * 8 * GK;
  }
  // (aboard the truck or the chopper your torch isn't lit, see below: no shadows from it to draw)
  if (GS.P && !GS.P.ride && GS.state !== 'over' && GS.state !== 'menu') {
    GS.SHMODE = 2;
    GS.NOHERO = true;
    GS.SHS = 0.85;
    for (const t of trees) {
      setH(55);
      if (GROUND.on) continue; // (a torch's beam goes under the branches)
      quad(R['canopy' + t.v], t.x, t.y, t.rot, t.s, t.s, 1, 1, 1, 0.8, 0, 0, 0, 0);
    }
    drawCasters();
    flush();
    GS.SHMODE = false;
    GS.NOHERO = false;
    setH(0);
  }
  gl.blendEquation(gl.FUNC_ADD);
  // scene pass: albedo + emissive + normals
  gl.bindFramebuffer(gl.FRAMEBUFFER, rtScene.fb);
  gl.viewport(0, 0, RW, RH);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  GS.curProg = P_SPRITE;
  gl.useProgram(P_SPRITE.p);
  gl.uniform4f(P_SPRITE.u.uCam, GS.camX, GS.camY, viewW, viewH);
  gl.uniform1i(P_SPRITE.u.uAlb, 0);
  gl.uniform1i(P_SPRITE.u.uEmi, 1);
  gl.uniform1i(P_SPRITE.u.uNrm, 2);
  GS.bTexA = GS.bTexE = GS.bTexN = null;
  GS.qn = 0;
  if (drawGround()) {
    // the surfaces it's made of, with the painted town over them (ground.js); then the sprites' own program again
    gl.useProgram(P_SPRITE.p);
    GS.bTexA = GS.bTexE = GS.bTexN = null;
  } else {
    bset(texMapA, texMapE, texMapN, false);
    quad(MAPREG, WW / 2, WH / 2, 0, 1, 1, 1, 1, 1, 1, 1.2, 1.2, 1.2, 0);
    flush();
  }
  bset(GS.texAtlA, GS.texAtlE, GS.texAtlN, false);
  drawPuddles();
  const near = (x, y, r) => x > GS.camX - r && x < GS.camX + viewW + r && y > GS.camY - r && y < GS.camY + viewH + r;
  parkGround(near); // (the truck stop's frost)
  faceGround(near); // (the wire to the quarry's charges)
  fuelGround(near); // (and what the tanker has lost)
  for (const d of GS.decals) {
    const f = Math.min(1, d.life / 5),
      g = d.life / d.max;
    quad(
      d.reg,
      d.x,
      d.y,
      d.rot,
      d.s,
      d.s,
      d.tint[0],
      d.tint[1],
      d.tint[2],
      d.tint[3] * f,
      d.emit[0] * g,
      d.emit[1] * g,
      d.emit[2] * g,
      0
    );
  }
  {
    // contact shadows: soft occlusion where bodies meet the ground
    const ao = (x, y, r, al, a = 0, ex = 1) => quad(R.blob, x, y, a, (r * ex) / 15, r / 15, 0, 0, 0, al, 0, 0, 0, 0);
    drawFlatPits(); // (the Gravekeeper's open graves)
    drawFlatHatches(); // (the manholes, flat in the road: under the ring and the shadows, not over them)
    if (GS.P && GS.state !== 'menu') {
      ao(GS.P.x - 0.5, GS.P.y + 1, 19 * PEOPLE * 1.2, 0.42, GS.P.bodyA, 1.15); // (the size of you: core/scale.js)
      ao(GS.P.x - 0.25, GS.P.y + 0.5, 12 * PEOPLE * 1.2, YOU_AO.a, GS.P.bodyA, 1.1); // a darker core right under you: you stand out on a lit road
      youRing(GS.P);
    }
    for (const b of GS.buddies) ao(b.x - 0.5, b.y + 1, 18 * PEOPLE * 1.2, 0.4, b.bodyA, 1.15);
    for (const b of GS.fallen || []) ao(b.x - 0.5, b.y + 1, 22 * PEOPLE * 1.2, 0.3, b.bodyA, 1.6);
    for (const b of victims) ao(b.x - 0.5, b.y + 1, 22 * PEOPLE * 1.2, 0.3, b.bodyA, 1.6);
    for (const e of GS.enemies)
      if (!e.dead && !e.fly && (e.z || 0) < 10)
        ao(
          e.x - 1,
          e.y + 2,
          e.r * (e.type === 'beetle' ? 1.1 : 1.3),
          0.38 * Math.min(1, e.emerge) * (0.3 + 0.7 * (e.sv ?? 1)),
          e.a + Math.PI / 2,
          0.85
        );
    for (const c of GS.crates)
      if (!c.landed) {
        const k = clamp(c.z / 640, 0, 1),
          g = chuteGeom(c),
          ck = c.gun ? WCASE : CRATE; // drawn at life size, about the load (draw-props.js)
        ao(c.x + (c.sx || 0) * ck, c.y, (16 + k * 26) * ck, 0.55 - k * 0.35);
        if ((c.dep || 0) > 0.3)
          ao(c.x + (g.cx - c.x) * ck, c.y + 6, (c.gun ? 62 : 52) * (1 + k * 0.4) * ck, 0.2 - k * 0.1);
      }
    for (const e of GS.corpses)
      if (HUMAN[e.type] && !(e.z > 2)) bodyAO(e, 0.26 * clamp(((e.keep || 0.55) - e.dying) / 1.5, 0, 1)); // a long soft shadow under the whole body
  }
  for (const pl of GS.pools) {
    const f = Math.min(1, pl.life / 0.8, (pl.max - pl.life) / 0.25 + 0.2),
      pu = 0.8 + Math.sin(GS.time * 5 + pl.x) * 0.2;
    quad(
      R['splat' + pl.v],
      pl.x,
      pl.y,
      pl.rot,
      (pl.r / 30) * f,
      (pl.r / 30) * f,
      BILE[0] * 0.8,
      BILE[1] * 0.75,
      BILE[2] * 0.6,
      0.85 * f,
      0.03 * pu,
      0.04 * pu,
      0.01 * pu,
      0
    );
  }
  const G3 = GROUND.on;
  if (G3) thingsOn();
  const hit = shocking(); // (a blast's front going over the grass: shock.js)
  const tx0 = Math.max(0, Math.floor(GS.camX / TILE) - 1),
    tx1 = Math.min(MW - 1, Math.floor((GS.camX + viewW) / TILE) + 1),
    ty0 = Math.max(0, Math.floor(GS.camY / TILE) - 1),
    ty1 = Math.min(MH - 1, Math.floor((GS.camY + viewH) / TILE) + 1);
  for (let ty = ty0; ty <= ty1; ty++)
    for (let tx = tx0; tx <= tx1; tx++)
      for (const g of grassCells[ty * MW + tx]) {
        const dx = g.x - GS.P.x,
          dy = g.y - GS.P.y,
          dd = dx * dx + dy * dy;
        let push = 0,
          pa = 0;
        if (dd < 46 * 46) {
          push = (1 - Math.sqrt(dd) / 46) * 0.9;
          pa = Math.atan2(dy, dx);
        }
        g.bend += (push - g.bend) * 0.2;
        const wind = Math.sin(GS.time * 1.7 + g.x * 0.012 + g.y * 0.008) * 0.14 + Math.sin(GS.time * 3.1 + g.ph) * 0.04;
        if (G3) {
          const c = g.c,
            fk = g.burn > 0 ? 0.7 + Math.sin(GS.time * 19 + g.ph * 7) * 0.3 : 0,
            lean = wind * 1.2 + Math.cos(pa) * g.bend * 0.7 + (hit ? shockLean(g.x, g.y) * 1.5 : 0);
          if (fk) drawTuft(g, lean * 2, g.bend, 0.25, 0.12, 0.06, fk);
          else if (g.burnt) drawTuft(g, lean * 0.3, 0.9, 0.14, 0.12, 0.11);
          else drawTuft(g, lean, g.bend, c, c, c * 0.97);
        } else if (g.burn > 0) {
          const fk = 0.7 + Math.sin(GS.time * 19 + g.ph * 7) * 0.3;
          quad(
            R['grass' + g.v],
            g.x,
            g.y,
            g.r + wind * 3,
            g.s * 0.9,
            g.s * 0.9,
            0.25,
            0.12,
            0.06,
            1,
            1.8 * fk,
            0.7 * fk,
            0.15 * fk,
            0
          );
        } else if (g.burnt)
          quad(R['grass' + g.v], g.x, g.y, g.r, g.s * 0.7, g.s * 0.55, 0.12, 0.11, 0.1, 0.9, 0, 0, 0, 0);
        else
          quad(
            R['grass' + g.v],
            g.x + Math.cos(pa) * g.bend * 4,
            g.y + Math.sin(pa) * g.bend * 4,
            g.r + wind,
            g.s * (1 - g.bend * 0.25),
            g.s,
            1,
            1,
            1,
            1,
            0,
            0,
            0,
            0
          );
      }
  if (G3) {
    drawRubble(false);
    bset(GS.texAtlA, GS.texAtlE, GS.texAtlN, false);
  }
  // things to pick up, a little over life size (PICK_K): lying on the street with a shadow under them, not hovering,
  // and round each a thin rim in its own colour that breathes slowly, so you can find it and tell what it is at a
  // glance: brass for rounds, green for a medkit, khaki for a dead one's pouch, gold for what the ones in uniform drop
  const pick = (reg, k, sc, glint, al = 1, boon = false) => {
    if (!reg) return;
    if (pickup3D(k, boon)) {
      // in 3D (pickups3d.js, drawn with the street's things): here only the soft dark under it, smaller and fainter as it goes up
      const z = pickZ(k),
        f = 1 / (1 + z / (8 * GK));
      scaleAbout(k.x, k.y, GK * PICK_K);
      quad(
        R.blob,
        k.x + 1,
        k.y + 1.5,
        0,
        ((sc * 22) / 15) * f,
        ((sc * 13) / 15) * f,
        0,
        0,
        0,
        0.55 * al * f,
        0,
        0,
        0,
        0
      );
      scaleAbout(0, 0, 1);
      return;
    }
    const hot = lampHot(k.x, k.y),
      dm = 1 / (1 + 3.2 * hot), // right under a lamp the light pool is several times brighter than the street: dim the paint there so the kit keeps its colour
      pu = 0.55 + 0.45 * Math.sin(k.t * 2.6 + k.x * 0.05) ** 2,
      y = k.y - 3;
    scaleAbout(k.x, k.y, GK * PICK_K);
    quad(R.blob, k.x + 1.5, k.y + 2, 0, (sc * 22) / 15, (sc * 13) / 15, 0, 0, 0, 0.5 * al, 0, 0, 0, 0); // its shadow
    quad(reg, k.x, y, 0, sc * 1.12, sc * 1.12, 0.06, 0.06, 0.06, 0.7 * al, 0, 0, 0, 0); // a dark edge: it reads as a solid thing on the street
    quad(reg, k.x, y, 0, sc, sc, dm, dm, dm, al, glint[0] * 0.2 * pu, glint[1] * 0.2 * pu, glint[2] * 0.2 * pu, 0);
    scaleAbout(0, 0, 1);
  };
  for (const k of GS.pickups)
    if (k.k === 'pouch') pick(R.pouch || R.medkit, k, 1.2, PICK_GLINT.pouch);
    else if (k.k === 'ammo') pick(R['ammo_' + k.at] || R.ammo, k, k.at ? 1.25 : 1, PICK_GLINT.ammo);
    else pick(R.medkit, k, 1.2, PICK_GLINT.hp);
  for (const k of GS.boonDrops || []) pick(R['bn_' + k.id] || R.medkit, k, 1.3, PICK_GLINT.boon, boonBlink(k), true); // (game/boons.js: it flickers in its last seconds)
  for (const q of GS.parts)
    if (q.k >= 3 && q.k !== 10 && q.k !== 11 && q.k !== 13) {
      if (q.m3d) {
        // an empty magazine (game/state.js): falling, tipping onto its side, lying there; fading as it goes
        if (pick3dOn(q.m3d)) {
          const age = q.max - q.life,
            th =
              Math.min(Math.PI / 2, age * 7) +
              (q.z > 0.5 ? 0 : Math.sin(Math.min(1, age * 3) * 9) * 0.06 * Math.max(0, 1 - age)),
            s = q.ms || FIG.figk * (FIG.models[q.m3d].scale || 1); // (at the gun's own size, turned about its own middle)
          drawPick3D(
            q,
            q.m3d,
            pickTurn(q.rot, q.rot, th),
            q.x,
            q.y,
            Math.max(0, q.z) + 0.6,
            s,
            s,
            Math.min(1, q.life),
            99,
            MAG_C[q.m3d]
          );
          figFlush();
        } else
          quad(
            R.pixel,
            q.x,
            q.y - q.z,
            q.rot,
            4.5 * q.size,
            1.8 * q.size,
            0.09,
            0.09,
            0.08,
            Math.min(1, q.life),
            0,
            0,
            0,
            0
          );
        continue;
      }
      const f = Math.min(1, q.life * 2),
        c = q.k === 3 || q.k === 8 ? q.c : q.tc || [1, 1, 1],
        tint = q.k === 3 ? 0.85 : 1;
      if (q.k === 8) {
        const sp = Math.hypot(q.vx, q.vy);
        quad(
          R.drop,
          q.x,
          q.y - q.z,
          Math.atan2(q.vy - q.vz * 0.5, q.vx),
          q.size * (1 + Math.min(1.6, sp / 260)),
          q.size,
          c[0],
          c[1],
          c[2],
          f,
          0,
          0,
          0,
          0
        );
        continue;
      }
      quad(
        q.reg || GS.PARTREG[q.k],
        q.x,
        q.y - q.z,
        q.rot,
        q.size,
        q.size,
        c[0] * tint,
        c[1] * tint,
        c[2] * tint,
        f,
        0,
        0,
        0,
        0
      );
    }
  drawFog(0.8);
  drawCasters();
  for (const q of GS.parts)
    if (q.k === 2) {
      const t = 1 - q.life / q.max,
        a = Math.min(1, (q.life / q.max) * 2) * 0.7,
        sc = q.size * (0.6 + t * q.grow * 1.5);
      const tc = q.c || [1, 1, 1];
      const em = (q.em || 0) * a; // spores glow faintly sick, so you can see the cloud in the dark and keep out of it
      quad(R.dust, q.x, q.y, q.rot, sc, sc, tc[0], tc[1], tc[2], q.c ? a * 0.9 : a, em, em, em * 0.45, 0);
    }
  if (GS.boss && !GS.boss.dead && GS.boss.signAt && !(GS.boss.st === 'act' && GS.boss.act === 'pull')) {
    const sa = GS.boss.signAt,
      hk = 0.5 + 0.4 * clamp((sa.hp ?? 1) / (sa.max || 1), 0, 1);
    if (drawSign3D('stuck', sa.x, sa.y, sa.a)) figFlush();
    else {
      setH(3);
      scaled(sa.x, sa.y, BOSS, quad, R.rk_sign, sa.x, sa.y, sa.a, 1.05, 1.05, hk, hk, hk, 1, 0.2, 0.2, 0.2, 0);
    }
  } // the STOP sign stuck in the road, waiting for it to come back (being pulled out: in its fists, fig3d.js)
  for (const b of GS.ebullets) {
    const pu = 1 + Math.sin(GS.time * 18 + b.x) * 0.08;
    if (b.k === 'tire') {
      if (drawTyre3D(b)) {
        figFlush();
        continue;
      }
      if (!(b.flat > 0)) {
        setH(14);
        const a = Math.atan2(b.vy, b.vx);
        scaled(
          b.x,
          b.y,
          BOSS,
          quad,
          R['tire_up' + (Math.floor(b.spin * 1.3) & 1)],
          b.x,
          b.y - 13,
          a,
          1.05,
          1.05 * (1 + Math.abs(b.lean) * 2.2),
          1.1,
          1.1,
          1.1,
          1,
          0.12,
          0.12,
          0.12,
          0
        );
      } else {
        const k = Math.min(1, b.flat / 0.35),
          w = Math.sin(b.flat * 34) * 0.35 * (1 - k);
        setH(14 * (1 - k) + 2);
        if (k < 1)
          scaled(
            b.x,
            b.y,
            BOSS,
            quad,
            R['tire_up0'],
            b.x,
            b.y - 13 * (1 - k),
            b.fa + w,
            1.05,
            1.05 * (1 + k * 1.9),
            1.1,
            1.1,
            1.1,
            1 - k,
            0.12,
            0.12,
            0.12,
            0
          );
        scaled(
          b.x,
          b.y,
          BOSS,
          quad,
          R.p_tire,
          b.x,
          b.y,
          b.fa + w,
          1.9,
          1.9 * (0.35 + 0.65 * k),
          1.1,
          1.1,
          1.1,
          k,
          0.1,
          0.1,
          0.1,
          0
        );
      }
      continue;
    } // upright and rolling; then it tips, wobbling down like a dropped coin, and lies flat
    if (b.k === 'sign' && drawSign3D('fly', b.x, b.y, b.a || 0, b.spin || 0)) {
      figFlush();
      continue;
    }
    if (b.k === 'sign') {
      setH(20);
      scaled(b.x, b.y, BOSS, quad, R.rk_sign, b.x, b.y - 14, b.spin, 1.05, 1.05, 1, 1, 1, 1, 0.3, 0.3, 0.3, 0);
      continue;
    }
    if (b.k === 'sonic')
      quad(
        R.sonic,
        b.x,
        b.y,
        GS.time * 4,
        (0.55 + (4 - b.life) * 0.12) * pu,
        (0.55 + (4 - b.life) * 0.12) * pu,
        1,
        1,
        1,
        1,
        2,
        2,
        2,
        0
      );
    else if (b.k === 'acid' && b.hose) {
      // one gout of the stream it hoses: they run together, thick here and thin there, wet along the top
      const a = Math.atan2(b.vy, b.vx),
        w = 0.8 + 0.3 * Math.sin(b.dmg * 7 + b.life * 9);
      quad(R.blob, b.x, b.y, a, 0.8, 0.34 * w, 0, 0, 0, 0.8, 0, 0, 0, 0);
      quad(R.drop, b.x, b.y, a + 0.12 * Math.sin(b.life * 31), 3.1, 1.05 * w, 0.5, 0.46, 0.1, 1, 0, 0, 0, 0);
      quad(R.glow, b.x, b.y, a, 0.22, 0.09 * w, 0, 0, 0, 0, 0.17, 0.16, 0.02, 0);
    } else if (b.k === 'acid')
      quad(R.acid, b.x, b.y, GS.time * 5, (b.r / 7.5) * pu, (b.r / 7.5) * pu, 1, 1, 1, 1, 1.6, 1.6, 1.6, 0);
    else if (b.k === 'rock')
      quad(
        R.rockchip,
        b.x,
        b.y,
        GS.time * 9 + b.x * 0.1,
        b.r / 3.6,
        b.r / 3.6,
        b.c[0] * 1.3,
        b.c[1] * 1.3,
        b.c[2] * 1.3,
        1,
        0,
        0,
        0,
        0
      );
    else quad(R.spore, b.x, b.y, GS.time * 3, (b.r / 7.5) * pu, (b.r / 7.5) * pu, 1, 1, 1, 1, 2, 2, 2, 0);
  }
  for (const t of trees) {
    const cx = t.x,
      cy = t.y - 40 * t.s,
      R1 = 100 * t.s;
    let near = GS.P && d2(cx, cy, GS.P.x, GS.P.y) < R1 * R1,
      dead = false;
    if (!near && GS.P && d2(cx, cy, GS.P.x, GS.P.y) < 700 * 700) {
      const R2 = 100 * t.s; // (the whole spread of it: under its edge the dead were still lost in the branches)
      dead = GS.enemies.some(e => !e.dead && e.emerge >= 1 && d2(cx, cy, e.x, e.y) < R2 * R2);
      near = dead || GS.buddies.some(b => d2(cx, cy, b.x, b.y) < R2 * R2);
    } // the whole canopy, and anything hiding under it near you, not just its trunk
    t.fade += ((near ? (dead ? 0.2 : 0.3) * (GROUND.on ? 1.6 : 1) : 0.98) - t.fade) * 0.15; // (its thin branches hide less than the painted ones did)
    if (GROUND.on) {
      drawTree(t, 'crown');
      continue;
    }
    quad(
      R['canopy' + t.v],
      t.x,
      t.y - 40 * t.s,
      t.rot + Math.sin(GS.time * 0.8 + t.sway) * 0.03,
      t.s,
      t.s,
      1,
      1,
      1,
      t.fade,
      0,
      0,
      0,
      0
    );
  }
  drawHouseRoofs();
  for (const L of lamps) {
    if (L.down) continue;
    const k = lampK(L),
      lh = LAMPV(L);
    if (L.emerg && GS.time > L.emerg) {
      const p = emergPulse(L.emerg, L.bx);
      quad(R.glow, L.hx, L.hy - lh, 0, 0.42, 0.42, 0, 0, 0, 1, 1.8 * p, 0.12 * p, 0.06 * p, 0);
    } // the power's out: an emergency light, a slow red pulse (game/boss-flow.js pzPowerOut)
    if (!L.lantern) {
      streetLampHead(L, lh, k);
      continue;
    }
    lineQ(L.bx, L.by - lh, L.hx, L.hy - lh, 3, 0.18, 0.18, 0.2, 1, 0, 0, 0, 0, R.pixel);
    quad(R.lantern, L.hx, L.hy - lh, L.a, 1, 1, 1, 1, 1, 1, 2.4 * k, 2.2 * k, 1.8 * k, 0);
  }
  drawAsh();
  drawFog(0.3);
  for (const r of roofs) {
    const under =
      GS.P &&
      Math.abs(GS.P.x - r.x) < R[r.reg].w * 0.5 * r.s + 10 &&
      Math.abs(GS.P.y - r.y + 40) < R[r.reg].h * 0.5 * r.s + 30;
    r.fade += ((under ? 0.3 : 1) - r.fade) * 0.12;
    GS.gA = r.fade;
    const built = drawRoof(r, 1.3); // (houses.js)
    GS.gA = 1;
    if (!built)
      quad(R[r.reg], r.x, r.y - 56, 0, r.s, r.s, 1, 1, 1, r.fade, 1.6 * r.fade, 1.6 * r.fade, 1.6 * r.fade, 0);
  }
  if (GS.evac && GS.evac.z >= 20) {
    const e = GS.evac;
    setH(e.z + 60);
    drawHeli(e);
    heliCrew(e);
    heliRotor(e);
  } // airborne: above the roofs (canopies too) and the tree crowns
  drawChutes(); // canopies are the highest thing in the sky: above lamps and roofs
  flush();
  // additive glow pass
  bset(GS.texAtlA, GS.texAtlE, GS.texAtlN, true);
  drawObjectiveGlow();
  shaftGlow();
  drawAshGlow();
  for (const L of lamps) {
    const k = lampK(L);
    if (k > 0.05)
      quad(
        R.glow,
        L.hx,
        L.hy - LAMPV(L),
        0,
        L.lantern ? 0.7 : 1.2,
        L.lantern ? 0.7 : 1.2,
        0,
        0,
        0,
        1,
        0.55 * k,
        0.38 * k,
        0.18 * k,
        0
      );
    if (
      k > 0.3 &&
      !L.lantern &&
      Math.abs(L.hx - GS.camX - viewW / 2) < viewW &&
      Math.abs(L.hy - GS.camY - viewH / 2) < viewH
    )
      drawMoths(L, LAMPV(L), k); // (life.js)
  }
  if (GS.ev === 'storm')
    for (const L of lamps) {
      // rain in the lamplight: under each lit lamp the drops show, falling through its cone
      const k = lampK(L);
      if (
        k < 0.3 ||
        Math.abs(L.hx - GS.camX - viewW / 2) > viewW * 0.5 + 140 ||
        Math.abs(L.hy - GS.camY - viewH / 2) > viewH * 0.5 + 140
      )
        continue;
      const by = L.hy - LAMPV(L),
        n = L.lantern ? 14 : 28,
        R0 = L.lantern ? 80 : 125;
      for (let i = 0; i < n; i++) {
        const a = ((i * 0.618 + L.ph) % 1) * Math.PI * 6.2,
          r = 18 + ((i * 37 + Math.floor(L.ph * 9)) % (R0 - 20)),
          t = (GS.time * 9 + i * 0.37 + L.ph) % 1, // as fast as the rain everywhere else (weather.js): it only shows here
          x = L.hx + Math.cos(a) * r * 0.9,
          y = by + 16 + Math.sin(a) * r * 0.5 + t * 90,
          f = (1 - r / R0) * k * (1 - Math.abs(t - 0.5) * 1.5);
        if (f > 0.02) lineQ(x, y, x - 4.5, y + 18, 1.1, 0, 0, 0, 1, 0.8 * f, 0.68 * f, 0.46 * f, 0, R.pixel);
      }
    }
  for (const f of fires) {
    const fk = (0.75 + Math.sin(GS.time * 17 + f.ph) * 0.15 + Math.sin(GS.time * 7.3 + f.ph) * 0.1) * drumLit(f);
    if (fk <= 0) continue;
    quad(R.glow, f.x, f.y - 26 * BARREL, 0, 0.5 * fk, 0.62 * fk, 0, 0, 0, 1, 0.55 * fk, 0.25 * fk, 0.07, 0); // over a drum's mouth
  }
  for (const w of GS.warns) {
    // a steady outline that fills in as the moment nears, and brightens only in the last instant
    const t = clamp(w.t / w.dur, 0, 1),
      late = w.dur - w.t < 0.15 ? 1.6 : 1,
      C = WCOL[w.k] || WCOL.slam,
      x = w.follow ? w.follow.x : w.x,
      y = w.follow ? w.follow.y : w.y;
    if (w.lane) continue; // (a move down a line isn't drawn on the ground: the body shows it, the wind-up and the turn)
    quad(R.ring, x, y, 0, w.r / 58, w.r / 58, 0, 0, 0, 0.6, C[0] * 0.6 * late, C[1] * 0.6 * late, C[2] * 0.6 * late, 0);
    if (w.k !== 'friend')
      quad(
        R.glow,
        x,
        y,
        0,
        (w.r / 32) * t,
        (w.r / 32) * t,
        0,
        0,
        0,
        0.35 + 0.25 * t,
        C[0] * 0.4 * late,
        C[1] * 0.4 * late,
        C[2] * 0.4 * late,
        0
      );
  }
  for (const m of GS.mortars)
    if (m.flare) {
      // a road flare tumbling: the light is at its lit end, white-hot, with a small red halo (not a red ball)
      const hx = m.x + Math.cos(GS.time * 9) * 4,
        hy = m.y - m.z + Math.sin(GS.time * 9) * 4,
        fl = 0.85 + Math.random() * 0.3;
      quad(R.glow, hx, hy, 0, 0.32 * fl, 0.32 * fl, 0, 0, 0, 0.8, 0.55, 0.07, 0.04, 0);
      quad(R.glow, hx, hy, 0, 0.12 * fl, 0.12 * fl, 0, 0, 0, 1, 1.6, 1.15, 0.8, 0);
    } else if (!m.rock && !m.slab) quad(R.glow, m.x, m.y - m.z, 0, 0.6, 0.6, 0, 0, 0, 1, 0.35, 0.7, 0.08, 0);
  // a shorted electrical box's current: a jagged white-blue line from the box to each of the dead it caught, flickering
  // out in under half a second
  for (const z of GS.arcs) {
    const age = GS.time - z.t0;
    if (age < 0 || age > 0.45 || Math.sin(GS.time * 90 + z.t0 * 7) < -0.6) continue;
    const k = 1 - age / 0.45,
      tx = z.e.x,
      ty = z.e.y - 14 * PEOPLE,
      dx = tx - z.x,
      dy = ty - z.y,
      L = Math.hypot(dx, dy) || 1,
      n = Math.max(3, Math.round(L / 9));
    let px = z.x,
      py = z.y;
    for (let i = 1; i <= n; i++) {
      const f = i / n,
        j = i < n ? (Math.random() - 0.5) * 9 * GK * Math.sin(f * Math.PI) * 2 : 0,
        qx = z.x + dx * f - (dy / L) * j,
        qy = z.y + dy * f + (dx / L) * j;
      lineQ(px, py, qx, qy, 0.9, 0.7, 0.8, 1, 1, 1.8 * k, 2.2 * k, 3 * k, 0, R.pixel);
      px = qx;
      py = qy;
    }
  }
  if (GS.arcs.length && GS.arcs.every(z => GS.time - z.t0 > 0.45)) GS.arcs.length = 0;
  for (const b of GS.pbullets) {
    if (b.shell) {
      if (b.t >= 0) quad(R.glow, b.x, b.y - b.z, 0, 0.3 * GK, 0.3 * GK, 0, 0, 0, 1, 1.2, 0.6, 0.2, 0);
      continue;
    }
    if (b.mz && d2(b.x, b.y, b.sx, b.sy) < b.mz * b.mz) continue; // the round is only seen once it has left the barrel
    const a = Math.atan2(b.vy, b.vx),
      sc = (b.small ? 0.65 : b.pellet ? 0.55 : b.heavy ? 1.6 : 1) * GK, // a round's streak, at life size (core/scale.js)
      gc = S.evo.gold && !b.small ? [2.8, 2.2, 0.8] : b.pellet ? [2.4, 1.6, 0.7] : [2.8, 1.7, 0.6];
    if (b.tr === undefined) b.tr = S.evo.gold || Math.random() < (b.pellet ? 0.12 : b.small ? 0.2 : 0.3);
    const tk = b.tr || b.pellet ? 1 : 0.32; // (a shotgun's pellets all show, short and alike: you see the spread)
    // beside the aim line, out of the muzzle, closing on it to meet the crosshair point
    const [ox, oy] = roundLift(b, b.x, b.y), // (actors/player-weapons.js: the same picture it strikes by)
      bx = b.x + ox,
      by = b.y + oy;
    // a hair-thin streak, the head hot white and the trail cooling to orange behind it: a tracer long and bright, the
    // rounds between it short and faint; never trailing back past the muzzle it just left
    const k0 = sc / GK,
      L = Math.min((b.pellet ? 11 : b.tr ? 30 : 17) * k0, Math.hypot(b.x - (b.sx ?? b.x), b.y - (b.sy ?? b.y)) + 3),
      T = b.pellet ? 1.0 : (b.tr ? 1.7 : 1.15) * (b.heavy ? 1.3 : 1),
      br = b.pellet ? 0.62 : b.tr ? 1 : 0.42; // (a shotgun's pellets all show, short and alike: you see the spread)
    if (b.tr && !b.pellet)
      quad(R.glow, bx, by, 0, 0.12 * sc, 0.12 * sc, 0, 0, 0, 1, gc[0] * 0.2, gc[1] * 0.2, gc[2] * 0.2, 0);
    if (L > 1)
      quad(
        R.tracer,
        bx - Math.cos(a) * (L * 0.47),
        by - Math.sin(a) * (L * 0.47),
        a,
        L / 48,
        T / 6,
        0,
        0,
        0,
        1,
        gc[0] * 0.95 * br * (b.pellet ? 1 : tk),
        gc[1] * 0.88 * br * (b.pellet ? 1 : tk),
        gc[2] * 0.78 * br * (b.pellet ? 1 : tk),
        0
      );
  }
  // where a pictured one's head is: drawEnemy draws it scaled about where it stands (scale.js), and noted the head
  // before that scaling
  const headAt = e => {
    const K = figK(e),
      py = e.y - (e.z || 0);
    return [e.x + (e.__hx - e.x) * K, py + (e.__hy - py) * K, K];
  };
  // Eyes are authored into head atlas textures so face details share the sprite
  // transform, scale, shadows and shading. Keep only the restrained elite marker here.
  for (const e of GS.enemies)
    if (!e.dead && !e.dormant && e.elite && (e.sv ?? 1) >= 0.55 && !(e.down > 0) && e.__ht === GS.time && !is3D(e)) {
      const v = e.sv ?? 1,
        a = e.__ha ?? e.a,
        [hx, hy, K] = headAt(e),
        k = (e.sc || 1) * 1.2 * (e.__hk || 1) * K,
        bl =
          Math.sin(GS.time * 0.9 + e.id * 1.7) > 0.96
            ? 0.15
            : 1; /* no ring on the ground: its eyes catch the light like an animal's, two hard amber points you can pick out in the dark, and they blink now and then */
      for (const sd of [-1, 1]) {
        const ex = hx + (Math.cos(a) * 5.2 - Math.sin(a) * sd * 2.3) * k,
          ey = hy + (Math.sin(a) * 5.2 + Math.cos(a) * sd * 2.3) * k;
        quad(R.glow, ex, ey, 0, 0.16 * k, 0.16 * k, 0, 0, 0, 1, 0.5 * v * bl, 0.2 * v * bl, 0.03 * v * bl, 0);
        quad(R.pixel, ex, ey, 0, 0.36 * k, 0.36 * k, 0, 0, 0, 1, 3.2 * v * bl, 1.7 * v * bl, 0.4 * v * bl, 0);
      }
    }
  if (GS.P && GS.state !== 'menu')
    for (const e of GS.enemies) {
      if (e.dead || e.dormant || e.elite || !(e.__ht === GS.time) || e.down > 0 || e.type === 'queen' || is3D(e))
        continue; // the 3D ones' eyes shine in their own shader
      const dx = e.x - GS.P.x,
        dy = e.y - GS.P.y,
        d = Math.hypot(dx, dy);
      if (d > 560 * GK || d < 40 * GK) continue;
      const da = Math.atan2(dy, dx),
        off = Math.abs(angDiff(GS.P.aimA, da)),
        face = Math.abs(angDiff(e.__ha ?? e.a, da + Math.PI));
      if (off > 0.42 || face > 0.9) continue;
      const [hx, hy, K] = headAt(e),
        k = (e.sc || 1) * 1.2 * (e.__hk || 1) * K,
        v = (1 - off / 0.42) * (1 - face / 0.9) * (1 - d / (560 * GK)) * (e.sv ?? 1),
        a = e.__ha ?? e.a;
      for (const sd of [-1, 1]) {
        const ex = hx + (Math.cos(a) * 5.2 - Math.sin(a) * sd * 2.3) * k,
          ey = hy + (Math.sin(a) * 5.2 + Math.cos(a) * sd * 2.3) * k;
        quad(R.pixel, ex, ey, 0, 0.3 * k, 0.3 * k, 0, 0, 0, 1, 1.6 * v, 1.5 * v, 1.2 * v, 0);
      }
    } // caught full in the flashlight, the eyes of the ones looking at you throw it back
  for (const c of GS.crates)
    if (c.landed) {
      const pu = 0.6 + Math.sin(GS.time * 4) * 0.25,
        ck = c.gun ? WCASE : CRATE;
      quad(
        R.glow,
        c.x,
        c.y,
        0,
        1.2 * pu * ck,
        1.2 * pu * ck,
        0,
        0,
        0,
        1,
        c.gun ? 0.5 : 0.32,
        c.gun ? 0.36 : 0.22,
        0.08,
        0
      );
      if (c.flare > 0) {
        const fk = Math.min(1, c.flare / 1.5) * (0.75 + Math.random() * 0.25);
        quad(R.glow, c.x + 20 * ck, c.y + 12 * ck, 0, 0.16, 0.16, 0, 0, 0, 1, 3 * fk, 1.1 * fk, 0.8 * fk, 0);
        quad(R.glow, c.x + 20 * ck, c.y + 12 * ck, 0, 0.6, 0.6, 0, 0, 0, 1, 0.7 * fk, 0.12 * fk, 0.08 * fk, 0);
      }
    }
  for (const b of GS.ebullets)
    if (b.k !== 'tire' && b.k !== 'sign' && b.k !== 'rock')
      quad(R.glow, b.x, b.y, 0, 0.32, 0.32, 0, 0, 0, 1, b.c[0] * 0.18, b.c[1] * 0.18, b.c[2] * 0.18, 0);
  for (const g of GS.bangs)
    if (g.t >= g.dur && Math.sin(GS.time * 50) > 0) quad(R.glow, g.x, g.y, 0, 0.25, 0.25, 0, 0, 0, 1, 2.4, 2.2, 1.6, 0);
  for (const m of GS.darts)
    if (m.t >= m.dur && Math.sin(GS.time * 40) > 0) quad(R.glow, m.x, m.y, 0, 0.3, 0.3, 0, 0, 0, 1, 2.6, 0.3, 0.2, 0);
  for (const q of GS.parts)
    if (q.k === 11)
      quad(R.glow, q.x, q.y - q.z, 0, q.size, q.size, 0, 0, 0, Math.min(1, q.life * 2), 0.45, 0.55, 0.65, 0);
  for (const q of GS.parts)
    if (q.k === 13) {
      // a billow of the fireball: a lumpy puff (the smoke texture) burning from white-yellow through orange to dull
      // red, then cooling into the soot it is made of, so the fire turns into its own smoke instead of blinking out
      const f = q.life / q.max,
        t = 1 - f,
        sc = q.size * (0.5 + t * 1.5),
        h = clamp((f - 0.15) / 0.85, 0, 1),
        // heat to colour: yellow-white, orange, dull red, then nothing but soot
        u = h > 0.8 ? (h - 0.8) / 0.2 : h > 0.45 ? (h - 0.45) / 0.35 : h / 0.45,
        // the billows overlap a dozen deep, so each one is dim on its own; together they make the blaze
        er = (h > 0.8 ? lerp(1.0, 1.1, u) : h > 0.45 ? lerp(0.62, 1.0, u) : lerp(0, 0.62, u)) * 0.3,
        eg = (h > 0.8 ? lerp(0.34, 0.6, u) : h > 0.45 ? lerp(0.1, 0.34, u) : lerp(0, 0.1, u)) * 0.27,
        eb = (h > 0.8 ? lerp(0.05, 0.22, u) : h > 0.45 ? lerp(0.01, 0.05, u) : lerp(0, 0.01, u)) * 0.24,
        al = Math.min(1, t * 14) * Math.min(1, f * 2.2) * (0.62 + 0.3 * h),
        so = 0.015 + 0.11 * (1 - h) * (1 - h); // black while it burns (the colour is all its own light), grey soot once cool
      quad(R.dust, q.x, q.y, q.rot, sc * 0.62, sc * 0.58, so, so * 0.95, so * 0.9, al, er, eg, eb, 0);
      if (h > 0.6)
        quad(R.glow, q.x, q.y, 0, sc * 0.4, sc * 0.4, 0, 0, 0, al * (h - 0.6), er * 0.4, eg * 0.4, eb * 0.3, 0);
    }
  fireBeds();
  for (const q of GS.parts)
    if (q.k === 10) {
      const f = q.life / q.max,
        sc = q.size * (0.7 + (1 - f) * 0.7),
        lean = Math.atan2(q.vy, q.vx + WINDX * 0.6) + Math.PI / 2,
        fl = 1 + Math.sin(GS.time * 23 + q.x) * 0.12,
        al = Math.min(1, f * 2.2) * Math.min(1, (1 - f) * 8 + 0.2);
      const wob = Math.sin(GS.time * 13 + q.x * 0.7) * 0.14,
        sw = 1 + Math.sin(GS.time * 17 + q.y) * 0.1; // each tongue sways and breathes on its own
      quad(
        R.ftongue,
        q.x,
        q.y - sc * 7,
        lean + wob,
        sc * 1.6 * sw,
        sc * 1.8 * fl,
        0,
        0,
        0,
        al * 0.5,
        0.95 * f + 0.22,
        0.24 * f + 0.04,
        0.03,
        0
      ); // the outer flame: broad and dull red, cooling to smoke-red as it rises
      quad(
        R.ftongue,
        q.x,
        q.y - sc * 6,
        lean + wob * 0.6,
        sc * 1.05,
        sc * 1.35 * fl,
        0,
        0,
        0,
        al * 0.7,
        1.35,
        0.55 + 0.25 * f,
        0.1,
        0
      ); // the body: orange
      if (f > 0.3)
        quad(
          R.ftongue,
          q.x,
          q.y - sc * 4.5,
          lean + wob * 0.3,
          sc * 0.55,
          sc * 0.8 * fl,
          0,
          0,
          0,
          al * 0.9,
          1.7,
          1.25 + 0.2 * f,
          0.55,
          0
        );
    } // the hot core: small, yellow-white, low down
  for (const g of GS.grassFire) {
    if (g.fs === undefined) {
      g.fs = rand(0.6, 1.35);
      g.fl = rand(-0.35, 0.35);
    }
    const fk = 0.75 + Math.sin(GS.time * 19 + g.ph * 5) * 0.25,
      h = Math.min(1, g.burn / 1.2),
      sc = g.fs * h; // each tuft burns at its own size and lean
    if (g.fs > 1.05) quad(R.glow, g.x, g.y - 2, 0, 0.5 * sc, 0.35 * sc, 0, 0, 0, 0.6, 0.5 * fk, 0.2 * fk, 0.04, 0);
    quad(
      R.ftongue,
      g.x + Math.sin(GS.time * 7 + g.ph) * 1.5,
      g.y - 7 * sc,
      Math.sin(GS.time * (4 + g.fs * 2) + g.ph) * 0.22 + g.fl + WINDX * 0.012,
      0.38 * sc,
      0.5 * sc * fk,
      0,
      0,
      0,
      1,
      1.4,
      0.55 + g.fs * 0.08,
      0.12,
      0
    );
  }
  for (const q of GS.parts) {
    if (q.k === 0) {
      const f = q.life / q.max;
      quad(
        R.glow,
        q.x,
        q.y,
        0,
        q.size * (0.4 + f * 0.6),
        q.size * (0.4 + f * 0.6),
        0,
        0,
        0,
        f,
        q.c[0] * 2,
        q.c[1] * 2,
        q.c[2] * 2,
        0
      );
    } else if (q.k === 1) {
      const f = q.life / q.max,
        sp = Math.hypot(q.vx, q.vy);
      quad(
        R.spark,
        q.x,
        q.y,
        Math.atan2(q.vy, q.vx),
        Math.min(2, sp / 180) * q.size,
        q.size,
        0,
        0,
        0,
        Math.min(1, f * 2),
        q.c[0] * 2.6,
        q.c[1] * 2.6,
        q.c[2] * 2.6,
        0
      );
    }
  }
  for (const f of GS.flashes) {
    if (f.reg)
      quad(f.reg, f.x, f.y - (f.h || 0) * TILT, f.rot, f.fs * GK, f.fs * GK, 0, 0, 0, f.life / f.max, 3.6, 2.3, 0.9, 0);
    else
      quad(
        R.muzzle,
        f.x,
        f.y,
        f.rot,
        (f.big ? 1.7 : 1.1) * GK,
        (f.big ? 1.5 : 1.1) * GK,
        0,
        0,
        0,
        f.life / f.max,
        3.4,
        2.1,
        0.8,
        0
      );
  }
  for (const r of GS.rings) {
    const t = 1 - r.life / r.max,
      k = 1 - (1 - t) * (1 - t),
      sc = lerp(r.r0, r.r1, k) / 58;
    quad(R.ring, r.x, r.y, 0, sc, sc, 0, 0, 0, (r.life / r.max) * r.w, r.c[0], r.c[1], r.c[2], 0);
  }
  for (const c of crystals) {
    if (!c.alive || Math.sin(GS.time * 5 + c.x) < 0.3) continue;
    quad(R.glow, c.x + 14, c.y - 18, 0, 0.25, 0.25, 0, 0, 0, 1, 0.3, 0.7, 0.9, 0);
  }
  for (const p of GS.pollen) {
    const tw = 0.5 + Math.sin(GS.time * 2 + p.ph) * 0.5;
    quad(R.glow, p.x, p.y, 0, p.s * 0.8, p.s * 0.8, 0, 0, 0, tw, 1.1, 0.5, 0.15, 0);
  }
  flush();
  // point lights (accents)
  GS.ln = 0;
  GS.lnL = 0;
  for (const l of GS.dlights) {
    const f = l.life / l.max;
    addLight(l.x, l.y, l.r * (0.6 + 0.4 * f), l.col[0] * f, l.col[1] * f, l.col[2] * f);
  }
  for (const L of lamps) {
    const k = lampK(L);
    if (k > 0.05) {
      if (L.lantern) addLampLight(L.hx, L.hy, 210, 1.0 * k, 0.66 * k, 0.32 * k, L.occ || 0);
      else addLampLight(L.hx, L.hy, 330, 1.05 * k, 0.8 * k, 0.5 * k, L.occ || 0);
    }
  }
  for (const r of roofs) if (GS.ev !== 'blackout') addLight(r.x, r.y, 380, 0.9, 0.92, 0.95);
  objectiveLights();
  journeyLights();
  if (GS.menuLight && GS.state === 'menu') {
    const L = GS.menuLight;
    addLight(L.x, L.y, L.r, 0.82 * L.k, 0.9 * L.k, 1.05 * L.k);
  } // the chopper's searchlight crossing the street behind the title (ui/menu.js)
  decorLights();
  atmosLights();
  for (const f of fires) {
    const fk = (0.8 + Math.sin(GS.time * 17 + f.ph) * 0.12 + Math.sin(GS.time * 7.3 + f.ph) * 0.08) * drumLit(f);
    if (fk <= 0) continue;
    addLight(f.x, f.y, 300 * fk, 1.25 * fk, 0.6 * fk, 0.2 * fk);
  }
  // the Guard's gun, and the truck's, have a searchlight on them: a long narrow beam down the barrel, as far as the gun
  // is any use
  if (GS.P && GS.state !== 'over' && GS.P.hmg && GS.P.hmg.k > 0) {
    const K = GS.P.hmg,
      hg = K.k,
      [lx, ly] = gunLamp(K);
    addLight(lx, ly, 1050, 4.4 * hg, 4.2 * hg, 3.6 * hg, K.a, 0.955);
  }
  if (GS.P && GS.state !== 'over' && !GS.P.ride) {
    // (aboard the chopper, its searchlight is your light: markers.js)
    GS.FLX = GS.P.x + Math.cos(GS.P.aimA) * 8 * GK;
    GS.FLY = GS.P.y + Math.sin(GS.P.aimA) * 8 * GK;
    const own = 1 - (GS.P._onGun || 0), // (up on the truck, taking its gun: your own light goes out)
      bk = beamK() * own,
      ba = beamA();
    // the torch: 16 m of street in a spill as wide as a street lamp's light is bright, and in the middle of it a hot
    // core, so the beam reads as yours against the lamps and the moon. FLASH.k: how bright (render tests)
    addLight(GS.FLX, GS.FLY, 620 * GK * 1.3, 1.05 * FLASH.k * bk, 1.0 * FLASH.k * bk, 0.84 * FLASH.k * bk, ba, 0.86);
    addLight(GS.FLX, GS.FLY, 620 * GK * 1.05, 0.7 * FLASH.k * bk, 0.68 * FLASH.k * bk, 0.6 * FLASH.k * bk, ba, 0.95);
    addLight(
      GS.P.x,
      GS.P.y,
      260 * GK,
      (GS.ev === 'fog' || GS.ev === 'blackout' ? 0.38 : 0.22) * own,
      (GS.ev === 'fog' || GS.ev === 'blackout' ? 0.37 : 0.21) * own,
      (GS.ev === 'fog' || GS.ev === 'blackout' ? 0.35 : 0.2) * own
    ); // (the glow you carry round you: low, so the beam is what lights the way)
    const cl = CHEM.k * own * (0.94 + 0.06 * Math.sin(GS.time * 1.7)); // your chemlight (draw-player.js): a small cold-blue pool of light round you, no lamp's colour nor your people's green, so you are the one you find first in a crowd
    addLight(GS.P.x, GS.P.y - 6 * PEOPLE, CHEM.r, CHEM.c[0] * cl, CHEM.c[1] * cl, CHEM.c[2] * cl);
  }
  for (const e of GS.enemies)
    if (e.type === 'queen') {
      if (e.giant && e.cueT > 0 && e.dying === undefined) {
        const G = GIANT[e.btype] || GIANT.roadkill,
          k = Math.sin(clamp(1 - e.cueT / e.cueMax, 0, 1) * Math.PI);
        addLight(e.x + Math.cos(e.a) * G.hx, e.y + Math.sin(e.a) * G.hx - 30, 120, 0.5 * k, 0.44 * k, 0.34 * k);
      }
      if (!e.giant) {
        const k = e.cueT > 0 && e.dying === undefined ? clamp(1 - e.cueT / e.cueMax, 0, 1) : 0,
          kk = Math.min(1, k * 1.4) * (0.85 + 0.15 * Math.sin(GS.time * 40));
        if (!e.dead && e.dying === undefined) {
          // its bile, lit from inside: you see where it is in the dark (more of it as it climbs out: that's a scene)
          const g = (e.clip3d ? 1.7 : 1) * (1 - kk);
          addLight(e.x, e.y, 250, 0.3 * g, 0.3 * g, 0.13 * g);
        }
        if (kk > 0) addLight(e.x, e.y, 190 + 70 * k, 0.24 * kk, 0.7 * kk, 0.09 * kk); // the Abomination's tell: its sacs light up bile-green from inside as a move winds up
      } else if (e.btype === 'grave' && e.dying === undefined && e.lant) {
        const fk = 0.85 + Math.sin(GS.time * 9 + e.id) * 0.1,
          a = e.a;
        addLight(e.x + Math.sin(a) * 39, e.y - Math.cos(a) * 39, 210, 0.62 * fk, 0.34 * fk, 0.1 * fk);
      } else if (e.btype === 'roadkill') {
        // the headlamp in its shoulder: a beam down the road before it, and you see that first
        const k = beastLamp(e),
          [lx, ly] = e._lamp || [e.x, e.y];
        if (k > 0.05) {
          addLight(lx, ly, 460, 1.0 * k, 0.93 * k, 0.74 * k, e._ax ? e._ax.yaw : e.a, 0.86);
          addLight(lx, ly, 90, 0.5 * k, 0.46 * k, 0.36 * k);
        }
      } else if (e.btype === 'chief' && e.dying === undefined) {
        addLight(e.x + Math.cos(e.a) * 110, e.y + Math.sin(e.a) * 110, 170, 0.5, 0.46, 0.36);
        if (e._burn && !chiefOut(e)) {
          const k = 0.8 + 0.2 * Math.sin(GS.time * 21) * Math.sin(GS.time * 7);
          addLight(e._burn[0][0], e._burn[0][1], 120 + 20 * (e.ph || 0), 0.95 * k, 0.42 * k, 0.1 * k);
        } // (his shoulder, alight)
        if (e.ph >= 1 && !chiefOut(e)) {
          const fk = 0.75 + Math.sin(GS.time * 11 + e.id) * 0.15 + Math.sin(GS.time * 4.3) * 0.1;
          addLight(e.x, e.y, 150 + 60 * e.ph, 0.45 * fk, 0.2 * fk, 0.05 * fk);
        }
      } // the helmet lamp throws a beam ahead of it; hurt, its coat smoulders
      else if (e.btype === 'pz' && e.dying === undefined) {
        const k = 0.65 + 0.35 * (e.hbP || 0);
        addLight(e.x, e.y, 250, 0.13 * k, 0.32 * k, 0.17 * k);
      }
    } // a sick green glow that pulses with the monitor
  for (const L of lamps)
    if (L.emerg && !L.down && GS.time > L.emerg) {
      const p = emergPulse(L.emerg, L.bx);
      addLight(L.hx, L.hy, 230, 0.75 * p, 0.05 * p, 0.03 * p);
    }
  for (const q of GS.emerg || [])
    if (GS.time > q.t) {
      const p = emergPulse(q.t, q.x);
      addLight(q.x, q.y, 200, 0.8 * p, 0.05 * p, 0.03 * p);
    } // (and over the hospital's doors)
  for (const fp of GS.firePools) {
    const k = Math.min(1, fp.life / 1.5) * (0.85 + Math.sin(GS.time * 19 + fp.x) * 0.15);
    addLight(fp.x, fp.y, fp.r * 3, 0.85 * k, 0.38 * k, 0.1 * k);
  }
  {
    let nb = 0;
    for (const e of GS.enemies)
      if (e.burn > 0 && nb < 12 && (e.sv ?? 1) > 0.3) {
        nb++;
        addLight(e.x, e.y, 140, 0.55, 0.24, 0.06);
      }
  }
  for (const c of cars) if (c.fire && !c.dead) addLight(c.x, c.y - 20, 280, 1.05, 0.46, 0.12);
  // a pickup's glint: a small faint light in its own colour on the ground under it, slowly breathing (the colour a
  // sprite can't give itself: render.js pick), so you find it in the dark and know what it is: brass for rounds,
  // green for a medkit, khaki for a pouch, gold for what the ones in uniform drop. Only the ones near you
  {
    const glint = (k, c, al = 1) => {
      if (d2(k.x, k.y, GS.P.x, GS.P.y) > (720 * GK) ** 2) return;
      const pu = (0.55 + 0.45 * Math.sin(k.t * 2.6 + k.x * 0.05) ** 2) * al;
      addLight(k.x, k.y, 64 * GK * PICK_K, c[0] * pu, c[1] * pu, c[2] * pu);
    };
    for (const k of GS.pickups) glint(k, PICK_GLINT[k.k] || PICK_GLINT.pouch);
    for (const k of GS.boonDrops || []) glint(k, PICK_GLINT.boon, boonBlink(k));
  }
  for (const c of GS.crates)
    if (c.flare > 0) {
      const fk =
        Math.min(1, c.flare / 1.5) * (0.8 + Math.sin(GS.time * 23 + c.x) * 0.12 + Math.sin(GS.time * 9.1) * 0.08);
      addLight(c.x + 20 * CRATE, c.y + 12 * CRATE, 230, 1.15 * fk, 0.26 * fk, 0.16 * fk);
    }
  const visNeed = !!(GS.P && GS.state !== 'menu' && GS.state !== 'over');
  if (visNeed) buildVisGPU(GS.P.x, GS.P.y); // what you can see from where you stand: walls stop the beam and your sight
  gl.bindFramebuffer(gl.FRAMEBUFFER, rtLight.fb);
  gl.viewport(0, 0, rtLight.w, rtLight.h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.useProgram(P_LIGHT.p);
  gl.uniform4f(P_LIGHT.u.uCam, GS.camX, GS.camY, viewW, viewH);
  gl.uniform1i(P_LIGHT.u.uNrm, 0);
  gl.uniform2f(P_LIGHT.u.uRes, rtLight.w, rtLight.h);
  GS.WETV += ((GS.ev === 'storm' ? 1 : 0.42 + 0.58 * ((GS.RUN && GS.RUN.wet) || 0)) - GS.WETV) * 0.02; // still wet the night after a storm
  gl.uniform1f(P_LIGHT.u.uWet, GS.WETV);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, rtScene.texs[2]);
  gl.uniform1i(P_LIGHT.u.uFsh, 1);
  gl.uniform2f(P_LIGHT.u.uFL, GS.FLX, GS.FLY);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, rtFlash.texs[0]);
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, visTex || rtFlash.texs[0]);
  gl.uniform1i(P_LIGHT.u.uVisM, 3);
  gl.uniform1f(P_LIGHT.u.uFlOcc, visNeed && visTex ? 1 : 0);
  {
    const ot = occTex(); // where each lamp's light meets a wall
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, ot || rtFlash.texs[0]);
    gl.uniform1i(P_LIGHT.u.uOcc, 4);
    gl.uniform1f(P_LIGHT.u.uOccOn, ot ? 1 : 0);
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindVertexArray(lVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, lVBO);
  // the lamps first; their shadows taken out of them; then every other light, which the shadows don't touch
  if (GS.lnL) {
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, ldata, 0, GS.lnL * 8);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, GS.lnL);
    gl.bindVertexArray(emptyVAO);
    gl.useProgram(P_LSH.p);
    // (the shadows darken the light on the ground, not the wet street's sheen: that's the lamp seen in the water, and
    // cut by every body in a crowd round you it came up as long bands of light across the street in the rain)
    gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE);
    gl.bindTexture(gl.TEXTURE_2D, rtLampSh.texs[0]);
    gl.uniform1i(P_LSH.u.uSrc, 0);
    gl.uniform2f(P_LSH.u.uTexel, 1.4 / rtLampSh.w, 1.4 / rtLampSh.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(P_LIGHT.p);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindTexture(gl.TEXTURE_2D, rtScene.texs[2]);
    gl.bindVertexArray(lVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, lVBO);
  }
  if (GS.ln > GS.lnL) {
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, ldata, GS.lnL * 8, (GS.ln - GS.lnL) * 8);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, GS.ln - GS.lnL);
  }
  gl.bindVertexArray(emptyVAO);
  gl.disable(gl.BLEND);
  // composite: sun + sky + shadows + specular
  gl.bindFramebuffer(gl.FRAMEBUFFER, rtComp.fb);
  gl.viewport(0, 0, RW, RH);
  gl.useProgram(P_COMP.p);
  ['uAlb', 'uEmi', 'uLight', 'uNrm', 'uShadow'].forEach((n, i) => gl.uniform1i(P_COMP.u[n], i));
  gl.uniform3f(P_COMP.u.uSun, NIGHT.sun[0], NIGHT.sun[1], NIGHT.sun[2]);
  gl.uniform3f(P_COMP.u.uSky, NIGHT.sky[0], NIGHT.sky[1], NIGHT.sky[2]);
  const Lv = [-0.48, -0.56, 0.68],
    ll = Math.hypot(...Lv);
  gl.uniform3f(P_COMP.u.uL, Lv[0] / ll, Lv[1] / ll, Lv[2] / ll);
  gl.uniform1f(P_COMP.u.uCav, gfxPreset().cav);
  [rtScene.texs[0], rtScene.texs[1], rtLight.texs[0], rtScene.texs[2], rtShadow.texs[0]].forEach((t, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
  });
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // bloom
  gl.useProgram(P_DOWN.p);
  gl.uniform1i(P_DOWN.u.uSrc, 0);
  gl.activeTexture(gl.TEXTURE0);
  let src = rtComp,
    sw = RW,
    sh = RH;
  bloomRTs.forEach((rt, i) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb);
    gl.viewport(0, 0, rt.w, rt.h);
    gl.bindTexture(gl.TEXTURE_2D, src.texs[0]);
    gl.uniform2f(P_DOWN.u.uTexel, 1 / sw, 1 / sh);
    gl.uniform1f(P_DOWN.u.uThresh, i === 0 ? (hasCBF ? 1.08 : 0.85) : -1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    src = rt;
    sw = rt.w;
    sh = rt.h;
  });
  gl.useProgram(P_UP.p);
  gl.uniform1i(P_UP.u.uSrc, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  for (let i = bloomRTs.length - 1; i > 0; i--) {
    const from = bloomRTs[i],
      to = bloomRTs[i - 1];
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb);
    gl.viewport(0, 0, to.w, to.h);
    gl.bindTexture(gl.TEXTURE_2D, from.texs[0]);
    gl.uniform2f(P_UP.u.uTexel, 1 / from.w, 1 / from.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.disable(gl.BLEND);
  // final
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, RW, RH);
  gl.useProgram(P_FINAL.p);
  gl.uniform1i(P_FINAL.u.uScene, 0);
  gl.uniform1i(P_FINAL.u.uBloom, 1);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, rtComp.texs[0]);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, bloomRTs.length ? bloomRTs[0].texs[0] : rtComp.texs[0]);
  const wv = new Float32Array(32);
  let wn = 0;
  for (const w of GS.dwaves) {
    if (wn >= 8) break;
    const t = w.t / w.life;
    wv[wn * 4] = (w.x - GS.camX) / viewW;
    wv[wn * 4 + 1] = 1 - (w.y - GS.camY) / viewH;
    wv[wn * 4 + 2] = t * w.sp * (viewW / 1400);
    wv[wn * 4 + 3] = w.s * (1 - t) * (opt.shake ? 1 : 0.4);
    wn++;
  }
  gl.uniform4fv(P_FINAL.u.uWaves, wv);
  gl.uniform1i(P_FINAL.u.uWaveN, wn);
  hazeCollect();
  const hv = new Float32Array(24);
  hazeSrc.forEach((h, i) => {
    hv[i * 4] = (h[0] - GS.camX) / viewW;
    hv[i * 4 + 1] = 1 - (h[1] - GS.camY) / viewH;
    hv[i * 4 + 2] = h[2] / viewH;
    hv[i * 4 + 3] = h[3];
  });
  gl.uniform4fv(P_FINAL.u.uHaze, hv);
  gl.uniform1i(P_FINAL.u.uHazeN, hazeSrc.length);
  gl.uniform1f(P_FINAL.u.uAspect, VW / VH);
  gl.uniform1f(P_FINAL.u.uChroma, GS.chroma);
  const hpR = GS.state === 'play' ? GS.P.hp / S.maxHp : 1;
  {
    const want = (GS.state === 'play' || GS.state === 'pause' || GS.state === 'levelup') && opt.los && GS.P ? 1 : 0,
      rdt = Math.min(0.1, (performance.now() - (render.lt || performance.now())) / 1000);
    render.lt = performance.now();
    GS.visOn += (want - GS.visOn) * Math.min(1, (want ? 2.5 : 6) * rdt);
    if (GS.visOn <= 0.01) GS.visOn = want ? GS.visOn : 0;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, visTex || rtComp.texs[0]);
    gl.uniform1i(P_FINAL.u.uVis, 2);
    gl.uniform2f(P_FINAL.u.uVisTx, 9 / visW, 9 / visH);
    gl.uniform1f(P_FINAL.u.uVisOn, visTex && visNeed && GS.visOn > 0.01 ? GS.visOn : 0);
    gl.useProgram(P_FINAL.p);
  }
  gl.uniform1f(P_FINAL.u.uHurt, clamp((0.3 - hpR) * 1.2, 0, 0.3) + GS.P.hurt * 1.2);
  gl.uniform1f(P_FINAL.u.uBloomK, gfxPreset().bloom);
  gl.uniform1f(P_FINAL.u.uTime, GS.time);
  gl.uniform1f(P_FINAL.u.uGrain, opt.grain ? 0.045 : 0);
  gl.uniform2f(P_FINAL.u.uTexel, 1 / RW, 1 / RH);
  gl.uniform1f(P_FINAL.u.uSharpen, gfxPreset().sharpen);
  gl.uniform4f(P_FINAL.u.uWx, WXV[0], WXV[1], WXV[2], WXV[3]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  drawUI();
}
