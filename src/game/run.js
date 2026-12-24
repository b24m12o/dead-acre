/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { buildDoors } from './doors.js';
import { PEOPLE } from '../core/scale.js';
import { resetAmbience } from '../audio/ambience.js';
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { TAU, rand } from '../core/util.js';
import { viewH, viewW, zoomK } from '../render/sprites.js';
import { WH, WW, barrelSpots, cars, generateMap, lamps } from '../world/map.js';
import { MUS } from '../audio/audio.js';
import { S, armGuns, cam, resetStats } from './state.js';
import { resetWear } from '../world/wear.js';
import { HUDF } from '../ui/hud.js';
import { stopHeli } from './evac.js';
import { resetGadgets } from './gadgets.js';
import { endHorde } from './horde.js';
import { stationReset } from './station.js';
import { momentsReset } from './moments.js';
import { spanReset } from './drawbridge.js';
import { poolReset } from './pool.js';
import { parkReset } from './truckpark.js';
import { faceReset } from './quarryshot.js';
import { guardReset } from './guardpost.js';
import { oxyReset } from './oxygen.js';
import { hoseReset } from './hose.js';
import { resetTraps } from './traps.js';
import { resetSpecials } from '../actors/specials.js';
let mapCache = { fresh: false, d: '' };
export function newRun(forMenu = false) {
  if (!forMenu) zoomK(1); // (any run, practice too: the title's close camera off before the run's camera is placed)
  if (!forMenu && GS.meta.heroRefund) delete GS.meta.heroRefund; // (the refund note has been seen)
  GS.fxTr = [];
  GS.noiseRings = [];
  GS.loudSaid = false;
  GS.alarmSaid = false;
  {
    HUDF.gun = null;
    HUDF.own = 0;
    HUDF.ownSet = [];
    HUDF.prev = null;
    HUDF.got = {};
    HUDF.newGun = null;
    HUDF.swapT = 0;
    HUDF.a = {};
    HUDF.radarA = 0.62;
    HUDF.t = 0;
  }
  GS.radioQ = [];
  GS.radioPh = 'dawn';
  GS.radioT = -1;
  {
    const el = $('radio');
    if (el) el.classList.remove('show');
  }
  resetStats();
  {
    const D0 = (GS.RUN && GS.RUN.district) || 'town',
      L0 = (GS.RUN && (GS.RUN.journey || GS.RUN.hm) && GS.RUN.layout) || ''; // as map.js reads it
    if (!forMenu && mapCache.fresh && mapCache.d === D0 && mapCache.l === L0) {
      mapCache.fresh = false;
      resetWear();
      for (const c of cars) c.alarm = 0;
    } // the menu's backdrop becomes the run's map, so Play doesn't bake a second one
    else {
      generateMap();
      mapCache = { fresh: forMenu, d: D0, l: L0 };
    }
  }
  GS.streakT = 0;
  GS.streakCur = null;
  GS.streakQ = [];
  {
    for (const id of ['streak', 'banner', 'ticker']) {
      const el = $(id);
      if (el) el.classList.remove('show');
    }
  } // a new run starts with a clean screen
  for (const L of lamps) {
    L.off = 0;
    L.on = 0;
    L.shot = false;
    if (L.bflick) L.broken = L.bflick = false;
  }
  GS.FOGB = GS.FOGBT = 0;
  stationReset(); // the gas station, burnt out if it went up earlier this run
  GS.bossDue = false;
  cam.peek = null;
  MUS.cutT = 0;
  MUS.ride = MUS.jump = false;
  MUS.floorT = 0;
  GS.P = {
    x: WW / 2,
    y: WH / 2 + 40,
    vx: 0,
    vy: 0,
    r: 16 * PEOPLE, // life size (core/scale.js)
    hp: S.maxHp,
    moveA: -Math.PI / 2,
    bodyA: -Math.PI / 2,
    aimA: -Math.PI / 2,
    stride: 0,
    strideAmp: 0,
    fireCd: 0,
    dashCd: 0,
    dashT: 0,
    dashA: 0,
    inv: 0,
    recoil: 0,
    dartT: 2.5,
    pulseT: 4,
    abT: 4,
    hurt: 0,
    scarf: [],
    ant: { x: 0, y: 0, vx: 0, vy: 0 },
  };
  for (let i = 0; i < 8; i++) GS.P.scarf.push({ x: GS.P.x, y: GS.P.y + i * 5, px: GS.P.x, py: GS.P.y + i * 5 });
  armGuns(GS.P);
  GS.P.ant.x = GS.P.x;
  GS.P.ant.y = GS.P.y;
  GS.firePools = [];
  GS.emerg = [];
  GS.lying = [];
  GS.inside = null;
  GS.molos = [];
  GS.wrecks = [];
  GS.bangs = [];
  resetGadgets();
  endHorde();
  resetTraps();
  buildDoors(); // a door in each doorway of every house still standing (doors.js)
  spanReset(); // Mill River's drawbridge (drawbridge.js)
  poolReset(); // the Starlite's pool, and its sign (pool.js)
  parkReset(); // Route 9's truck stop: its trailers and its loads of logs (truckpark.js)
  guardReset(); // the Guard's gun, belts and mines at Mill River (guardpost.js)
  oxyReset(); // St. Mary's oxygen bottles (oxygen.js)
  faceReset(); // the quarry's last shot (quarryshot.js)
  hoseReset(); // the fire station's hose (hose.js)
  momentsReset(); // the diner, the school bell, the canopy's lights (moments.js)
  resetSpecials();
  resetAmbience();
  GS.whiteFlash = 0;
  GS.enemies = [];
  GS.corpses = [];
  GS.pbullets = [];
  GS.ebullets = [];
  GS.arcs = [];
  GS.darts = [];
  GS.buddies = [];
  GS.fallen = [];
  GS.restAt = null;
  GS.leftGuns = [];
  GS.pickups = [];
  GS.boonDrops = []; // what the dead in uniform dropped (boons.js)
  GS.boonT = -99;
  GS.parts = [];
  GS.decals = [];
  GS.arcs = [];
  GS.flashes = [];
  GS.dwaves = [];
  GS.texts = [];
  GS.ghosts = [];
  GS.later = [];
  GS.dlights = [];
  GS.rings = [];
  GS.heldPicks = null; // level-up cards put off with Later
  GS.lvSnooze = false;
  GS.lvReady = 0;
  GS.lastKillT = -99;
  GS.pools = [];
  GS.mortars = [];
  GS.gasClouds = [];
  GS.freshGraves = [];
  GS.pits = [];
  GS.warns = [];
  GS.screenBlood = [];
  GS.barrels = barrelSpots.map(b => ({ x: b.x, y: b.y, r: 14, hp: 20, dead: false }));
  GS.butterflies = [];
  GS.pollen = [];
  GS.clouds = Array.from({ length: 6 }, () => ({ x: rand(0, WW), y: rand(0, WH), s: rand(2.4, 4), r: rand(0, TAU) }));
  GS.wave = 0;
  GS.queue = [];
  GS.spawnT = 0;
  GS.interT = 1.5;
  GS.score = 0;
  GS.kills = 0;
  GS.level = 1;
  GS.xp = 0;
  GS.xpNeed = need(1);
  GS.combo = 0;
  GS.comboT = 0;
  GS.trauma = 0;
  GS.shakeLoad = 0;
  GS.hitstop = 0;
  GS.chroma = 0;
  GS.nid = 1;
  GS.boss = null;
  GS.flowTile = -1;
  cam.x = GS.P.x - viewW / 2;
  cam.y = GS.P.y - viewH / 2;
  cam.vx = cam.vy = cam.lx = cam.ly = 0;
  GS.crates = [];
  GS.chutesDown = [];
  GS.hitDirs = [];
  GS.slowmo = 0;
  GS.runSeeds = 0;
  GS.streakT = 0;
  GS.obj = null;
  GS.ev = null;
  GS.evac = null;
  GS.truck = GS.roadOut = GS.blockade = null; // no way on from the last run carries into this one
  GS.sewerPend = 0;
  GS.shook = GS.burst = GS.risen = GS.tombs = null; // (headstones shaken and gone over, graves opened: ways-up.js)
  GS.nightDone = false;
  GS.nightLive = false;
  GS.lightning = 0;
  GS.lightT = 4;
  stopHeli();
  $('won').hidden = true;
  GS.streakQ = [];
  GS.streakCur = null;
}
// about one level a night once the first few are in: fewer cards, each worth more (a run ends around level 16)
export const need = l => Math.floor(4 + l * 6 + l * l * 1.5 + l ** 3 * 0.15);

/* ---------- Upgrades ---------- */
