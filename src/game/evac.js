/* Dead Acre · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { clearSave } from './save.js';
import { GK } from '../core/scale.js';
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { TAU, angDiff, clamp, d2, damp, lerp, pick, rand, randi } from '../core/util.js';
import { saveMeta, store } from '../core/settings.js';
import { DIFF } from '../core/profile.js';
import { MW, TILE, lamps } from '../world/map.js';
import { AC, MUS, duck, noise, noiseBuf, playS, sfxBus, spat, tone } from '../audio/audio.js';
import { sfx } from '../audio/sfx.js';
import { viewW } from '../render/sprites.js';
import { rec } from './state.js';
import { makeEnemy } from '../actors/enemies.js';
import { banner, spawnPoint } from './waves.js';
import { dust, part, shake, sparks } from '../render/effects.js';
import { hurtEnemy } from './combat.js';
import { PK } from '../ui/hangar.js';
import { renderRunReport } from '../ui/screens.js';
import { renderSummary } from '../ui/summary.js';
import { WINDX } from '../world/physics.js';
import { DISTRICTS, INFECTION, twistK } from './districts.js';
import { bump, chalRunSummary, checkChal, statMax } from './challenges.js';
import { TRAITS, freeSpot } from '../actors/backups.js';
import { RADIO, radio, radioVoice, storyEnd } from '../audio/radio.js';
import { bossLogHtml } from './boss-flow.js';
import { planHorde } from './horde.js';
import { flow, los, solidPt } from '../world/nav.js';
import { rideKills, rideTick, startRide } from './evac-ride.js';
import { lvBank } from './upgrades.js';
export function startEvac() {
  const lz = GS.RUN.lz,
    lzOk = lz && !solidPt(lz[0], lz[1]) && flow[Math.floor(lz[1] / TILE) * MW + Math.floor(lz[0] / TILE)] < 65535,
    [x, y] = lzOk ? lz : freeSpot(420, 700); // the landing zone the convoy named at dawn
  if (!GS.RUN.practice) planHorde(true);
  GS.evac = {
    x,
    y,
    t: 0,
    land: (GS.RUN.relayOk === true ? 30 : GS.RUN.relayOk === false ? 44 : 36) - (GS.RUN.called ? 6 : 0), // (and sooner for the call from the bridge)
    hold: 0,
    spawnT: 1.5,
    hx: x + 900,
    hy: y - 700,
    z: 300,
    ha: 2.48,
    leave: 0,
    gunT: 2,
    burst: 0,
    tr: [],
    said: 0,
    th0: Math.atan2(-700, 900),
  };
  for (const L of lamps) {
    if (L.bflick) L.broken = L.bflick = false;
    if (L.off) {
      L.off = 0;
      L.on = GS.time;
    }
  }
  GS.FOGBT = 0;
  banner('Evac inbound', 'Hold the landing zone until the bird is down', false);
  sfx.roar();
  startHeli();
  radio(RADIO.evac);
  if (GS.RUN.called)
    radio(RADIO.evacCalled, 'Hawk'); // the call from the bridge (game/inside.js)
  else if (GS.RUN.relayOk !== undefined)
    radio(
      GS.RUN.relayOk
        ? 'Hawk here. Relay is strong, I am coming straight in on your signal.'
        : 'Hawk here. No relay, I am flying blind. Give me time, nine.',
      'Hawk'
    );
}
const EVAC_ORB = 340,
  EVAC_IN = 6,
  EVAC_DOWN = 7;
// a hot landing zone: the pilot won't set down into a crowd. Coming down, with HOT.n of the dead in the ring, the
// chopper pulls up and goes round again (a lap: HOT.lap s more), climbing back out over HOT.up s; twice at most, then
// it lands on whatever is in it. The searchlight (SEARCH) is the pilot's: it swings to what the gunner is shooting,
// else sweeps the ground round the landing zone; aboard, it goes where you aim
export const HOT = { r: 95, n: 8, max: 2, lap: 13, up: 4 };
export const SEARCH = { r: 150, slew: 2.2, aim: 5 };
export const lzCrowd = e => {
  let n = 0;
  for (const z of GS.enemies)
    if (
      !z.dead &&
      z.dying === undefined &&
      z.type !== 'queen' &&
      z.emerge >= 1 &&
      d2(z.x, z.y, e.x, e.y) < (HOT.r * GK) ** 2
    )
      n++;
  return n;
};
function evacTarget(e) {
  // the door gunner covers the landing zone, and you if you are near it
  let best = null,
    bd = 1e12;
  for (const z of GS.enemies) {
    if (z.dead || z.type === 'queen' || z.emerge < 0.6 || z.dying !== undefined) continue;
    const dl = d2(z.x, z.y, e.x, e.y);
    if (dl > (520 * GK) ** 2) continue;
    if (e.t >= e.land && !los(e.x, e.y, z.x, z.y)) continue; // on the ground the gunner can't shoot through a wall
    const dp = d2(z.x, z.y, GS.P.x, GS.P.y),
      sc = Math.min(dl, dp * 0.6);
    if (sc < bd) {
      bd = sc;
      best = z;
    }
  }
  return best;
}
export function updateEvac(dt) {
  const e = GS.evac;
  e.t += dt;
  for (const t of e.tr) t.t -= dt;
  if (e.tr.length && e.tr[0].t <= 0) e.tr = e.tr.filter(t => t.t > 0);
  if (e.ride) {
    if (GS.state === 'play' && rideTick(e, dt)) winRun();
    return;
  } // aboard: the ride out (see evac-ride.js)
  if (e.leave > 0) {
    e.leave += dt;
    e.z = Math.min(400, e.z + dt * 140);
    e.hx += dt * 420;
    e.hy -= dt * 260;
    e.ha = Math.atan2(-260, 420);
    if (e.leave > 4) {
      GS.evac = null;
      stopHeli();
    }
    return;
  }
  // the flight: in from the edge of the map, a slow orbit over the landing zone while the gunner works, then a spiral down onto the smoke
  const px = e.hx,
    py = e.hy,
    wOrb = 0.32,
    th = e.th0 + Math.max(0, e.t - EVAC_IN) * wOrb,
    tDown = e.land - EVAC_DOWN;
  if (e.t < EVAC_IN) {
    const k = e.t / EVAC_IN,
      kk = 1 - (1 - k) ** 2,
      ox = e.x + Math.cos(e.th0) * EVAC_ORB,
      oy = e.y + Math.sin(e.th0) * EVAC_ORB;
    e.hx = lerp(e.x + 900, ox, kk);
    e.hy = lerp(e.y - 700, oy, kk);
    e.z = lerp(300, 240, kk);
  } else if (e.t < tDown) {
    e.hx = e.x + Math.cos(th) * EVAC_ORB;
    e.hy = e.y + Math.sin(th) * EVAC_ORB;
    e.z = 240 + Math.sin(e.t * 0.7) * 8;
  } else {
    const k = Math.min(1, (e.t - tDown) / EVAC_DOWN),
      kk = k * k * (3 - 2 * k),
      r = EVAC_ORB * (1 - kk);
    e.hx = e.x + Math.cos(th) * r;
    e.hy = e.y + Math.sin(th) * r;
    e.z = 240 * (1 - kk);
  }
  if (e.ga) {
    const k = clamp((e.t - e.ga.t) / HOT.up, 0, 1),
      kk = k * k * (3 - 2 * k),
      r = lerp(e.ga.r, Math.hypot(e.hx - e.x, e.hy - e.y), kk);
    e.hx = e.x + Math.cos(th) * r;
    e.hy = e.y + Math.sin(th) * r;
    e.z = lerp(e.ga.z, e.z, kk);
  } // pulling up and out of a hot landing zone, back to the orbit
  if (
    GS.state === 'play' &&
    e.t > tDown &&
    e.t < e.land - 1 &&
    e.z > 30 &&
    (e.ga?.n || 0) < HOT.max &&
    !GS.RUN.called && // (the call from the bridge: he comes straight in, game/inside.js)
    !GS.RUN.practice
  ) {
    e.crowd = lzCrowd(e);
    if (e.crowd >= HOT.n) {
      const n = (e.ga?.n || 0) + 1;
      e.ga = { t: e.t, r: Math.hypot(e.hx - e.x, e.hy - e.y), z: e.z, n };
      e.land += HOT.lap + (e.t - tDown); // (the descent starts over, a lap on)
      e.said = 1; // (and it says it's coming in again when it does)
      radio(n === 1 ? RADIO.evacHot : RADIO.evacHot2, 'Hawk');
      banner('Wave off', `The landing zone is hot · clear the ring for the next pass`, false);
      sfx.roar();
    }
  } else e.crowd = e.t > tDown - 6 && e.t < e.land ? lzCrowd(e) : 0; // (counted from a little before it comes in, for the ring's label)
  {
    let tx, ty, k;
    if (e.tg && !e.tg.dead && e.tg.dying === undefined && e.burst) {
      tx = e.tg.x;
      ty = e.tg.y;
      k = SEARCH.slew * 1.6;
    } else {
      tx = e.x + Math.cos(e.t * 0.55) * 150 + Math.cos(e.t * 1.3) * 40;
      ty = e.y + Math.sin(e.t * 0.8) * 110;
      k = SEARCH.slew;
    }
    if (e.slx === undefined) {
      e.slx = tx;
      e.sly = ty;
    }
    e.slx += (tx - e.slx) * damp(k, dt);
    e.sly += (ty - e.sly) * damp(k, dt);
  } // the searchlight
  if (e.t < e.land) {
    const mx = e.hx - px,
      my = e.hy - py;
    if (mx * mx + my * my > 0.01) e.ha += angDiff(e.ha, Math.atan2(my, mx)) * damp(3, dt);
  }
  if (e.z < 140 && Math.random() < dt * 30 * (1 - e.z / 140)) {
    const a = rand(0, TAU),
      r = rand(30, 90);
    part({
      k: 2,
      x: e.x + Math.cos(a) * r,
      y: e.y + Math.sin(a) * r,
      vx: Math.cos(a) * rand(120, 220),
      vy: Math.sin(a) * rand(120, 220),
      life: rand(0.8, 1.4),
      max: 1.4,
      size: rand(0.6, 1),
      grow: 1.6,
      drag: 1.6,
      rot: rand(0, TAU),
      vr: rand(-2, 2),
      c: [0.42, 0.42, 0.4],
    });
  } // rotor wash
  if (e.t < e.land && Math.random() < dt * 9)
    part({
      k: 2,
      x: e.x + 40,
      y: e.y + 26,
      vx: WINDX * 1.6 + rand(-8, 8),
      vy: rand(-26, -12),
      life: rand(2, 3.2),
      max: 3.2,
      size: rand(0.6, 1),
      grow: 2,
      drag: 0.5,
      rot: rand(0, TAU),
      vr: rand(-1, 1),
      c: [0.6, 0.27, 0.25],
      wind: 1,
    }); // the flare's red smoke marks the landing zone
  if (GS.state !== 'play') return;
  // radio and pressure: the rotors are the loudest thing in the county
  if (e.said < 1 && e.t > 10) {
    e.said = 1;
    radio(RADIO.evacGun);
  }
  if (e.said < 2 && e.t > tDown) {
    e.said = 2;
    radio(RADIO.evacDown);
    banner('Coming in to land', 'Keep the landing zone clear', false);
  }
  e.spawnT -= GS.horde && GS.horde.finale && !GS.horde.done ? dt * 0.25 : dt; // the horde is the pressure now; only a few stragglers besides
  if (e.spawnT <= 0 && GS.enemies.length < 70) {
    const k = clamp(e.t / e.land, 0, 1);
    e.spawnT = lerp(0.8, 0.3, k);
    const pool =
      k < 0.33
        ? ['skitter', 'skitter', 'skitter', 'hound']
        : k < 0.66
          ? ['skitter', 'skitter', 'hound', 'mini', 'beetle']
          : ['skitter', 'skitter', 'hound', 'hound', 'mini', 'beetle', 'beetle'];
    const t = pick(pool),
      [sx, sy] = spawnPoint(380, false),
      n = t === 'skitter' ? randi(1, 2 + Math.round(k * 2)) : 1;
    for (let i = 0; i < n; i++) {
      const z = makeEnemy(t, sx + rand(-14, 14) * GK, sy + rand(-14, 14) * GK);
      if (t === 'skitter' && Math.random() < 0.4 + k * 0.3) {
        z.run = true;
        z.sp *= 2.05;
      }
    }
    dust(sx, sy, 5, 50, 1, 1);
  }
  // the door gunner: short bursts from the open side door while the bird circles, a breath off while it touches down,
  // then again from the ground, covering you across the last few yards until you're aboard
  if (e.t > EVAC_IN && (e.t < e.land - 1.5 || e.t > e.land + 0.6)) {
    e.gunT -= dt;
    if (e.gunT <= 0 && !e.burst) {
      const tg = evacTarget(e);
      if (tg) {
        e.burst = 4;
        e.bT = 0;
        e.tg = tg;
      } else e.gunT = 0.4;
    }
    if (e.burst) {
      e.bT -= dt;
      if (e.bT <= 0) {
        e.bT = 0.08;
        e.burst--;
        const tg = e.tg;
        if (!e.burst) e.gunT = rand(0.8, 1.1);
        if (tg && !tg.dead) {
          const gx = e.hx - Math.sin(e.ha) * 18,
            gy = e.hy - e.z * 0.35 + Math.cos(e.ha) * 18,
            hit = Math.random() < 0.72,
            tx = tg.x + (hit ? rand(-6, 6) : rand(-40, 40)) * GK,
            ty = tg.y + (hit ? rand(-6, 6) : rand(-40, 40)) * GK;
          e.tr.push({ x0: gx, y0: gy, x1: tx, y1: ty, t: 0.07 });
          if (!playS('lmg_m', 0.2, 0.95, 0, 0.5)) noise(0.05, 0.06, 2400, 600, 'bandpass', 0, spat(e.hx, e.hy));
          if (hit) hurtEnemy(tg, 34 + GS.wave, false, tx - gx, ty - gy, 1.2, 'gunner');
          else {
            dust(tx, ty, 2, 50, 0.6, 0.5);
            sparks(tx, ty, [1, 0.8, 0.5], 2, 140);
          }
        }
      }
    }
  }
  if (e.t >= e.land) {
    if (!e.down) {
      e.down = true;
      banner('Wheels down', 'Chopper down · get in', false);
      shake(0.15);
    }
    const pd = d2(GS.P.x, GS.P.y, e.x, e.y);
    if (pd < (80 * GK) ** 2) {
      e.hold += dt;
      e.outT = 0;
      const late = GS.buddies.find(b => !(b.down > 0) && d2(b.x, b.y, e.x, e.y) < (500 * GK) ** 2);
      if (late && e.hold >= 2.4 && (e.waitT = (e.waitT || 0) + dt) < 8) e.hold = 2.4; // the pilot holds for a teammate on the way
      e.waiting = late && e.hold >= 2.4 && e.waitT < 8 ? late.nm : null;
      if (e.hold >= 2.5) GS.RUN.practice ? winRun() : startRide(e);
    } else if ((e.outT = (e.outT || 0) + dt) > 1.2 || pd > (150 * GK) ** 2) e.hold = Math.max(0, e.hold - dt * 0.6); // shoved just outside by the horde, the count waits a moment for you to step back in; walk away and it runs down
  }
}
let heliNodes = null;
function startHeli() {
  if (!AC || heliNodes) return;
  // the rotors: a low roar and the blades' slap over it, beating at 17 a second. The beat is a share of the sound at
  // any distance (it used to be a fixed wobble on top of a level that went to almost nothing far off, so far away it
  // was all flutter), the slap opens up as it comes in, and it sits where it is, left or right of you
  const src = AC.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = AC.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 420;
  const slap = AC.createBiquadFilter();
  slap.type = 'bandpass';
  slap.frequency.value = 950;
  slap.Q.value = 1.4;
  const slapG = AC.createGain();
  slapG.gain.value = 0;
  const beat = AC.createGain();
  beat.gain.value = 0.62;
  const lfo = AC.createOscillator(),
    lg = AC.createGain();
  lfo.frequency.value = 17;
  lg.gain.value = 0.38;
  lfo.connect(lg);
  lg.connect(beat.gain);
  const lvl = AC.createGain();
  lvl.gain.value = 0;
  const pan = AC.createStereoPanner ? AC.createStereoPanner() : null;
  src.connect(f);
  f.connect(beat);
  src.connect(slap);
  slap.connect(slapG);
  slapG.connect(beat);
  beat.connect(lvl);
  if (pan) {
    lvl.connect(pan);
    pan.connect(sfxBus);
  } else lvl.connect(sfxBus);
  src.start();
  lfo.start();
  heliNodes = { src, lfo, lvl, f, slapG, pan };
}
export function heliVolume() {
  if (!heliNodes || !GS.evac) return;
  const dx = GS.evac.hx - GS.P.x,
    d = Math.hypot(dx, GS.evac.hy - GS.P.y),
    near = clamp(1 - d / 1500, 0, 1),
    t = AC.currentTime,
    H = heliNodes;
  // the loudest thing in the county close by, a mutter at the edge of hearing far off
  H.lvl.gain.setTargetAtTime(0.03 + near ** 1.6 * 1.7, t, 0.2);
  H.f.frequency.setTargetAtTime(360 + 700 * near, t, 0.3);
  H.slapG.gain.setTargetAtTime(near ** 2 * 0.55, t, 0.3);
  if (H.pan) H.pan.pan.setTargetAtTime(clamp(dx / (viewW * 0.6), -0.85, 0.85), t, 0.2);
  if (near > 0.75) duck(0.5, 0.4, 0.8); // (and the music gives way to it as it comes down)
}
export function stopHeli() {
  if (!heliNodes) return;
  try {
    heliNodes.src.stop();
    heliNodes.lfo.stop();
  } catch (e) {}
  heliNodes = null;
}
function winRun() {
  if (GS.state !== 'play') return;

  GS.state = 'won';
  clearSave(); // the evac made: the run is done
  GS.evac.hold = 2.5;
  sfx.level();
  GS.slowmo = 0.6;
  MUS.win = true; // the band plays its big ending on the next beat, in its own key (music.js)
  tone(41, 1.8, 'sine', 0.22, 0.7);
  noise(1.4, 0.08, 900, 120, 'lowpass'); /* wheels up: one last chord from the band */
  const inf = GS.RUN.inf || 0;
  bump('evacs');
  GS.meta.evacDist = GS.meta.evacDist || {};
  GS.meta.evacDist[GS.RUN.district] = true;
  statMax('bestInf', inf);
  if (inf >= (GS.meta.infMax || 0)) GS.meta.infMax = Math.min(10, inf + 1);
  const out = GS.RUN.aboard.slice(),
    left = GS.buddies.slice();
  GS.runSeeds += 40 * out.length;
  const rk = rideKills(GS.evac),
    rs = GS.evac && GS.evac.ride ? GS.evac.ride.saved : 0,
    rl = GS.evac && GS.evac.ride ? GS.evac.ride.lost : 0;
  GS.runSeeds += 25 * rs; // the ones you covered from the door: the convoy picks them up
  const unspent = lvBank();
  GS.runSeeds += 15 * unspent; // levels you never got to spend: there's no next night for them, so they pay in scrap
  if (rs && !rl) bump('rideAll');
  if (out.length >= 2 && !left.length && !(GS.RUN.lost || []).length) bump('evacAll'); // everyone who came along the road, out with you
  for (let i = 0; i < out.length; i++) bump('saved'); // every one you bring out pays
  $('wCrew').innerHTML =
    out.length || left.length
      ? (out.length
          ? `Made it out with you: <b>${out.map(b => `${b.nm} (${TRAITS[b.tr].name.toLowerCase()})`).join(', ')}</b> · +${40 * out.length} scrap.`
          : 'Nobody else made it aboard.') +
        (left.length ? ` Left behind: ${left.map(b => b.nm).join(', ')}.` : '') +
        ((GS.RUN.lost || []).length ? ` Lost on the way: ${GS.RUN.lost.join(', ')}.` : '')
      : (GS.RUN.lost || []).length
        ? `Lost on the way: ${GS.RUN.lost.join(', ')}.`
        : '';
  if (GS.evac && GS.evac.ride)
    $('wCrew').innerHTML +=
      ` From the door gun: <b>${rk} kills</b>` +
      (GS.evac.ride.crewKills ? ` · your people in the cabin got <b>${GS.evac.ride.crewKills}</b>` : '') +
      (rs + rl ? ` · <b>${rs} of ${rs + rl}</b> survivors saved${rs ? ` · +${25 * rs} scrap` : ''}` : '') +
      '.';
  if (unspent)
    $('wCrew').innerHTML += ` Unspent level${unspent > 1 ? 's' : ''}: <b>${unspent}</b> · +${15 * unspent} scrap.`;
  $('wCrew').hidden = !$('wCrew').innerHTML;
  {
    const [who, t] = storyEnd();
    $('wRadio').innerHTML = `<b>CH 9 · ${who.toUpperCase()} · LAST TRANSMISSION</b>“${t}”`;
    setTimeout(() => {
      if (GS.state === 'won') radioVoice(t, who);
    }, 1100);
  } /* and you hear it, over the win screen */
  const earned = Math.round(
    (GS.kills * 0.5 + GS.wave * 10 + GS.runSeeds + 200 + inf * 60) *
      (1 + 0.15 * (PK().vault || 0)) *
      (GS.RUN.clean ? 1.25 : 1) *
      DIFF().seeds *
      (1 + 0.12 * inf) *
      twistK()
  );
  GS.meta.seeds += earned;
  statMax('maxLevel', GS.level);
  checkChal(true);
  saveMeta();
  const nb = GS.score > rec.score;
  if (nb) {
    rec.score = GS.score;
    store.set('rr_best', GS.score);
  }
  $('wScore').textContent = GS.score.toLocaleString();
  $('wKills').textContent = GS.kills;
  $('wLevel').textContent = GS.level;
  $('wInf').textContent = inf ? inf : 'Clean';
  $('wSeeds').innerHTML = `+${earned.toLocaleString()} scrap · <b>${GS.meta.seeds.toLocaleString()}</b> banked`;
  renderRunReport('wBreakdown');
  renderSummary('wSum', true);
  $('wUnlock').innerHTML =
    bossLogHtml() +
    chalRunSummary() +
    ' ' +
    (inf + 1 <= 10 && GS.meta.infMax === inf + 1
      ? `Infection ${inf + 1} unlocked: <b>${INFECTION[inf + 1].name}</b>. ${INFECTION[inf + 1].desc}`
      : '');
  $('wTitle').textContent = `You made it out of ${DISTRICTS[GS.RUN.district].name}`;
  $('bossBox').hidden = true;
  setTimeout(() => {
    if (GS.state === 'won') {
      $('won').hidden = false;
      $('wonMenuBtn').focus({ preventScroll: true });
    }
  }, 1400);
}
/* ---------- weather and events ---------- */
