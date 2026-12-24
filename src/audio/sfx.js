/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GS } from '../core/gs.js';
import { clamp, rand, randi } from '../core/util.js';
import { AC, DRYS, RLD, SBV, duck, noise, playR, playS, spat, thr, thrNear, throat, tone } from './audio.js';
import { alarmNote } from '../game/noise.js';
// handling (a magazine, a bolt, a pump, a shell thumbed in) 12-15 dB under the gun it belongs to: the recorded takes
// came in as loud as the shots
export const HANDLING = 0.24;
// each gun's reload: [when, as a share of the reload, sound, only after an empty mag, volume, rate]
export const RSTEP = {
  pistol: [
    [0.02, 'magOutP'],
    [0.58, 'magInP', 0, 0.66],
    [0.82, 'slideP', 1],
  ],
  rev: [
    [0, 'revOpen', 0, 0.7],
    [0.14, 'revEject', 0, 0.75],
    [0.3, 'ftink', 0, 0.2, 1.1],
    [0.36, 'ftink', 0, 0.16, 0.95],
    [0.44, 'revLoad', 0, 0.75],
    [0.86, 'revClose', 0, 0.75],
  ],
  smg: [
    [0.02, 'magOutS'],
    [0.6, 'magInS', 0, 0.66],
    [0.84, 'boltS', 1],
  ],
  rifle: [
    [0.02, 'magOutR'],
    [0.6, 'magInR', 0, 0.66],
    [0.84, 'rack', 1],
  ],
  auto: [
    [0.02, 'magOutR', 0, 0.62, 0.9],
    [0.6, 'magInR', 0, 0.7, 0.88],
    [0.84, 'rack', 1, 0.62, 0.92],
  ],
  lmg: [
    [0.04, 'magOutK'],
    [0.56, 'magInK', 0, 0.68],
    [0.82, 'rackK', 1, 0.66],
  ],
  hunter: [
    [0.02, 'magOutH'],
    [0.58, 'magInH', 0, 0.66],
    [0.82, 'bolt', 1, 0.6],
  ],
  launcher: [
    [0, 'lchOpen', 0, 0.72],
    [0.12, 'lchEject', 0, 0.7],
    [0.36, 'lchLoad', 0, 0.7],
    [0.56, 'lchLoad', 0, 0.7, 0.94],
    [0.72, 'lchWind', 0, 0.55],
    [0.9, 'lchClose', 0, 0.8],
  ],
};
export const sfx = {
  // a crow's caw, once or twice or three times: a harsh, nasal "kraa", falling at its end (life.js)
  caw(x, y, n = 1 + randi(0, 2)) {
    if (!thr('caw', 700)) return;
    const b = spat(x, y),
      f = rand(560, 720);
    for (let i = 0; i < n; i++) {
      const d = i * rand(0.3, 0.42),
        ff = f * rand(0.96, 1.04);
      tone(ff, 0.24, 'sawtooth', 0.05, 0.8, d, 2100, b);
      tone(ff * 2.02, 0.2, 'square', 0.014, 0.78, d, 3200, b);
      noise(0.2, 0.035, 1500, 950, 'bandpass', d, b); // its rasp
    }
  },
  // a flock going up all at once: a flurry of wingbeats, hard at first and thinning as they climb away, and a caw
  flush(x, y, n = 4) {
    if (!thr('flush', 400)) return;
    const b = spat(x, y);
    for (let i = 0; i < n * 7; i++) {
      const d = (i / (n * 7)) * 1.1 + rand(0, 0.06);
      noise(0.055, 0.07 * (1 - d / 1.3), rand(700, 1100), 380, 'bandpass', d, b);
    }
    if (Math.random() < 0.7) {
      const f = rand(560, 700);
      tone(f, 0.22, 'sawtooth', 0.045, 0.8, 0.12, 2100, b);
      noise(0.18, 0.03, 1500, 950, 'bandpass', 0.12, b);
    }
  },
  // a rat, bolting: a couple of thin squeaks and its claws on the street
  squeak(x, y) {
    if (!thr('squeak', 500)) return;
    const b = spat(x, y);
    for (let i = 0; i < 1 + randi(0, 2); i++)
      tone(rand(3400, 4300), 0.07, 'sine', 0.018, 1.18, i * rand(0.09, 0.14), 0, b);
    for (let i = 0; i < 5; i++) noise(0.02, 0.025, rand(3000, 4500), 2400, 'highpass', 0.05 + i * 0.045, b);
  },
  // a broken lamp shorting as it flickers: a dry electric crackle up at its head
  crackle(x, y) {
    if (!thr('crackle', 250)) return;
    const b = spat(x, y);
    noise(0.04, 0.13, 2400, 1500, 'highpass', 0, b); // the snap as it shorts
    for (let i = 0; i < 3 + randi(0, 3); i++)
      noise(0.03, 0.08, rand(3500, 7000), 2500, 'highpass', 0.03 + i * rand(0.02, 0.05), b);
    noise(0.3, 0.03, 3200, 2200, 'bandpass', 0.02, b); // a sizzle under the ticks
    tone(118, 0.22, 'sawtooth', 0.025, 1, 0, 900, b);
  },
  // a foot coming down in standing water: the slap and the spray (k: how hard, walking to running)
  splash(x, y, k = 0.6) {
    if (!thr('splash' + Math.round(x / 40), 140)) return;
    const b = spat(x, y);
    noise(0.06, (0.03 + 0.03 * k) * 2, 900, 400, 'bandpass', 0, b); // (heard under the calm: it was 28 dB down)
    noise(0.16, (0.02 + 0.025 * k) * 2, rand(2200, 3200), 1500, 'bandpass', 0.02, b);
  },
  // someone going into the river: the smack of the water, the body of it closing over, the drops coming back down
  plunge(x, y) {
    if (!thr('plunge', 70)) return;
    const b = spat(x, y);
    noise(0.09, 0.2, 1500, 500, 'bandpass', 0, b);
    noise(0.5, 0.17, 620, 160, 'lowpass', 0.03, b);
    noise(0.6, 0.05, 3400, 1500, 'highpass', 0.12, b);
    tone(rand(70, 95), 0.3, 'sine', 0.12, 0.6, 0.02, 0, b);
  },
  // the motel's pool: the current in it (a hard mains buzz, spitting), the breaker going, and fire put out
  poolLive(x, y, dur) {
    const b = spat(x, y);
    tone(100, dur, 'sawtooth', 0.11, 1, 0, 1500, b);
    tone(200, dur, 'square', 0.03, 1.01, 0, 2400, b);
    for (let t = 0; t < dur; t += rand(0.05, 0.2))
      noise(rand(0.02, 0.07), rand(0.06, 0.16), rand(3500, 8000), 2200, 'bandpass', t, b);
  },
  breaker(x, y) {
    const b = spat(x, y);
    noise(0.04, 0.3, 2600, 500, 'bandpass', 0, b);
    tone(62, 0.35, 'sine', 0.2, 0.5, 0, 0, b);
    tone(100, 0.5, 'sawtooth', 0.05, 0.3, 0.02, 700, b);
  },
  // the fire hose (game/hose.js): the valve going over; the jet, a stretch of it at a time, lapped over the last; k: its force
  hydrant(x, y) {
    const b = spat(x, y);
    tone(210, 0.09, 'triangle', 0.12, 0.7, 0, 0, b);
    noise(0.28, 0.2, 700, 2600, 'bandpass', 0, b);
  },
  hoseJet(x, y, k = 1) {
    const b = spat(x, y);
    noise(0.62, 0.15 * k, 2100, 1900, 'bandpass', 0, b);
    noise(0.62, 0.09 * k, 5600, 5000, 'highpass', 0, b);
    noise(0.62, 0.14 * k, 260, 240, 'lowpass', 0, b);
  },
  hiss(x, y) {
    if (!thr('hiss', 120)) return;
    noise(0.8, 0.11, 6500, 2200, 'highpass', 0, spat(x, y));
  },
  // the quarry's blasting box: the handle ratcheting up, and rammed home, the crack of its spark
  plungerUp(x, y) {
    const b = spat(x, y);
    for (let i = 0; i < 9; i++) {
      noise(0.018, 0.07, 2600 + i * 120, 1700, 'bandpass', i * 0.085, b);
      tone(620 + i * 26, 0.03, 'square', 0.012, 0.9, i * 0.085, 0, b);
    }
  },
  plunger(x, y) {
    const b = spat(x, y);
    noise(0.12, 0.22, 900, 240, 'bandpass', 0, b);
    tone(118, 0.16, 'sine', 0.2, 0.6, 0.02, 0, b);
    noise(0.05, 0.16, 7000, 3500, 'highpass', 0.05, b);
  },
  // rock let go by a blast deep in it: a dull double thud you feel, the crack of it, then tons of stone coming down and
  // settling, piece after piece
  rockfall(x, y) {
    const b = spat(x, y);
    for (const t of [0, 0.07]) {
      tone(58, 0.9, 'sine', 0.42, 0.42, t, 0, b);
      noise(0.5, 0.34, 420, 70, 'lowpass', t, b);
      noise(0.07, 0.26, 3400, 1100, 'bandpass', t, b);
    }
    noise(1.9, 0.34, 620, 130, 'lowpass', 0.22, b);
    noise(1.2, 0.12, 1700, 500, 'bandpass', 0.26, b);
    for (let i = 0; i < 16; i++) {
      const t = 0.3 + i * 0.085 + rand(0, 0.09) + i * i * 0.004,
        k = 1 - i / 18;
      noise(0.05, 0.16 * k, rand(500, 1300), 260, 'bandpass', t, b);
      tone(rand(70, 130), 0.1, 'sine', 0.14 * k, 0.6, t, 0, b);
    }
  },
  // the drawbridge: its horn (two flat notes, a ship's), the motors taking its weight, and tons of steel letting go or
  // coming home
  spanHorn(x, y) {
    const b = spat(x, y);
    for (const t of [0, 1.15])
      for (const [f, v] of [
        [146, 0.1],
        [184, 0.075],
        [293, 0.03],
      ])
        tone(f, 0.95, 'sawtooth', v, 0.985, t, 620, b);
  },
  spanMotor(x, y, dur) {
    const b = spat(x, y);
    tone(41, dur, 'sawtooth', 0.09, 1.12, 0, 210, b);
    tone(83, dur, 'square', 0.028, 1.1, 0, 420, b);
    noise(dur, 0.06, 340, 420, 'bandpass', 0, b);
    for (let t = 0.1; t < dur; t += 0.17) noise(0.03, 0.045, 1900, 1300, 'bandpass', t, b); // the pawl on the rack
  },
  spanClunk(x, y) {
    const b = spat(x, y);
    tone(52, 0.6, 'sine', 0.3, 0.55, 0, 0, b);
    noise(0.22, 0.2, 480, 110, 'lowpass', 0, b);
    for (const [f, t] of [
      [311, 0],
      [467, 0.02],
      [742, 0.03],
    ])
      tone(f, 0.8, 'triangle', 0.035, 0.99, t, 0, b);
  },
  // a dog somewhere a long way off, barking at something: two or three rough barks, then a pause and maybe another
  // run; the distance takes the top off it and blurs it
  farDog(x, y) {
    const b = spat(x, y),
      runs = 1 + randi(0, 2);
    let t = 0;
    const f0 = rand(330, 460);
    for (let r = 0; r < runs; r++) {
      for (let i = 0, n = 2 + randi(0, 2); i < n; i++) {
        tone(f0 * rand(0.95, 1.05), 0.13, 'sawtooth', 0.04, 0.72, t, 900, b);
        noise(0.12, 0.03, 700, 350, 'bandpass', t, b);
        t += rand(0.28, 0.42);
      }
      t += rand(0.9, 1.8);
    }
  },
  // a pane giving under the blows: a sharp tick and a thin splintering
  glassCrack(x, y) {
    if (!thr('glassCrack', 150)) return;
    const b = spat(x, y);
    noise(0.03, 0.1, 5200, 3000, 'highpass', 0, b);
    noise(0.18, 0.03, rand(3800, 5200), 2600, 'bandpass', 0.02, b);
  },
  // a shop's alarm bell: the hammer on the gong, twenty strokes a second, two notes of it ringing (dur: this stretch of
  // it; the bell's ringing is kept up by whoever rings it, a stretch at a time)
  bellRing(x, y, dur) {
    const b = spat(x, y);
    if (!b) return;
    for (let t = 0; t < dur; t += 0.05) {
      tone(2150, 0.045, 'triangle', 0.095, 0.995, t, 0, b); // (a lure: it carries, as a shop's alarm bell does)
      tone(3020, 0.035, 'sine', 0.038, 0.995, t, 0, b);
    }
  },
  // fists on a shop's window: the dull thump of the flat of them on plate glass, and the pane shivering in its frame
  glassBang(x, y) {
    if (!thr('glassBang', 200)) return;
    const b = spat(x, y);
    noise(0.1, 0.7, 260, 90, 'lowpass', 0, b);
    noise(0.22, 0.12, rand(2400, 3400), 1800, 'bandpass', 0.01, b);
    tone(rand(1700, 2300), 0.18, 'sine', 0.038, 0.98, 0.01, 0, b);
  },
  // one of the dead at a body: a wet tear, and a smack or two of chewing, low and close
  feed(x, y) {
    if (!thr('feed', 900)) return;
    const b = spat(x, y);
    noise(0.22, 0.06, 1800, 500, 'bandpass', 0, b); // the tear
    for (let i = 0; i < 2 + randi(0, 2); i++)
      noise(0.07, 0.05, rand(380, 650), 240, 'bandpass', 0.25 + i * rand(0.16, 0.24), b);
  },
  // a few wingbeats as a bird comes down and brakes
  flaps(x, y) {
    if (!thr('flaps', 300)) return;
    const b = spat(x, y);
    for (let i = 0; i < 4; i++) noise(0.05, 0.035, rand(700, 1000), 380, 'bandpass', i * 0.09 + rand(0, 0.02), b);
  },
  chitter(x, y, dur = 0.5) {
    if (!thr('chitter', 200)) return;
    const b = spat(x, y);
    let t = 0,
      g = 0.04;
    while (t < dur) {
      tone(rand(2200, 3000), 0.012, 'square', 0.02, 1, t, 0, b);
      t += g;
      g = Math.max(0.014, g * 0.9);
    }
    noise(0.05, 0.05, 5000, 3000, 'highpass', 0, b);
  }, // insect clicks speeding up: the Abomination is about to jump
  signClang(x, y) {
    if (!thr('clang', 120)) return;
    if (playR('fclang', 0.24, x, y, 0.9)) return;
    const b = spat(x, y);
    tone(620, 0.25, 'triangle', 0.06, 0.98, 0, 0, b);
    tone(1480, 0.4, 'sine', 0.025, 1, 0, 0, b);
    noise(0.04, 0.06, 6000, 3000, 'highpass', 0, b);
  }, // steel sign on asphalt
  // the truck stop (game/truckpark.js): a chain shot off, its links running out over steel
  chainOff(x, y) {
    if (!thr('chainOff', 120)) return;
    const b = spat(x, y);
    noise(0.05, 0.3, 5200, 2600, 'highpass', 0, b);
    tone(1840, 0.16, 'triangle', 0.06, 0.9, 0, 0, b);
    for (let i = 0; i < 11; i++) {
      const d = 0.06 + i * 0.034 + rand(0, 0.02);
      noise(0.03, 0.12 * (1 - i / 14), rand(2600, 4600), 1800, 'bandpass', d, b);
      tone(rand(1500, 2900), 0.05, 'triangle', 0.018, 0.97, d, 0, b);
    }
  },
  // ice, on the dead out of the trailers: a round in it, one of them going to pieces, and the creak of one moving
  iceHit(x, y) {
    const b = spat(x, y);
    noise(0.04, 0.12, rand(4200, 6000), 2600, 'bandpass', 0, b);
    tone(rand(2100, 2900), 0.05, 'triangle', 0.03, 0.8, 0, 0, b);
  },
  iceBreak(x, y) {
    if (!thr('iceBreak', 45)) return;
    const b = spat(x, y);
    playR('fglass', 0.2, x, y, rand(0.62, 0.78));
    noise(0.09, 0.3, 1500, 420, 'lowpass', 0, b);
    for (let i = 0; i < 7; i++) {
      const d = 0.05 + i * 0.05 + rand(0, 0.05);
      noise(0.03, 0.09 * (1 - i / 9), rand(3000, 6400), 2600, 'bandpass', d, b);
      tone(rand(1700, 3600), 0.06, 'sine', 0.02, 0.9, d, 0, b);
    }
  },
  iceCreak(x, y) {
    const b = spat(x, y);
    for (let i = 0; i < 4; i++) noise(0.03, 0.07, rand(1500, 2800), 1200, 'bandpass', i * rand(0.04, 0.09), b);
  },
  // fuel running out of a holed tank onto the road
  pour(x, y, k = 1) {
    if (!thr('pour', 420)) return;
    const b = spat(x, y);
    noise(0.55, 0.05 * k + 0.02, rand(900, 1300), 600, 'bandpass', 0, b);
    for (let i = 0; i < 3; i++) tone(rand(420, 780), 0.05, 'sine', 0.012 * k, 1.3, i * 0.16 + rand(0, 0.08), 0, b);
  },
  // a load of logs, shot at: the wood taking it, and the chain creaking
  logCreak(x, y) {
    if (!thr('logCreak', 260)) return;
    const b = spat(x, y);
    tone(rand(150, 180), 0.4, 'sawtooth', 0.045, 1.25, 0.03, 700, b);
    tone(rand(230, 270), 0.28, 'sawtooth', 0.03, 0.8, 0.12, 900, b);
  },
  // the Guard's heavy gun (game/guardpost.js): the crack of a rifle and a door slammed under it
  heavyGun() {
    playS('lmg', 0.5, rand(0.7, 0.75), 0, 0.03);
    tone(rand(66, 74), 0.17, 'sine', 0.34, 0.5);
    noise(0.09, 0.26, 900, 180, 'lowpass');
    noise(0.03, 0.05, 5200, 3000, 'highpass', 0.05); // (the belt's links)
  },
  // a belt into it: the cover up; the rounds laid in; the cover down and the handle hauled back and let go
  beltIn(k) {
    if (k === 0) {
      tone(760, 0.05, 'triangle', 0.05, 0.8);
      noise(0.05, 0.14, 3200, 1600, 'bandpass', 0.03);
    } else if (k === 1)
      for (let i = 0; i < 7; i++) {
        const d = i * 0.045 + rand(0, 0.02);
        tone(rand(2300, 3100), 0.04, 'triangle', 0.018, 0.96, d);
        noise(0.025, 0.07, 4200, 2600, 'bandpass', d);
      }
    else {
      noise(0.06, 0.24, 1900, 700, 'bandpass');
      tone(420, 0.06, 'triangle', 0.07, 0.7);
      noise(0.05, 0.18, 2600, 1300, 'bandpass', 0.2);
      noise(0.06, 0.26, 2100, 800, 'bandpass', 0.34);
      tone(300, 0.07, 'triangle', 0.08, 0.7, 0.34);
    }
  },
  // an oxygen bottle (game/oxygen.js): its valve gone, and what's in it coming out, for that long; and steel off a wall
  oxyJet(x, y, len) {
    const b = spat(x, y);
    noise(0.05, 0.4, 3000, 900, 'bandpass', 0, b);
    tone(2400, 0.09, 'square', 0.05, 0.5, 0, 0, b);
    noise(len, 0.24, 5200, 1700, 'highpass', 0.02, b);
    noise(len * 0.9, 0.2, 900, 420, 'bandpass', 0.02, b);
  },
  oxyClang(x, y, k = 1) {
    if (!thr('oxyClang', 70)) return;
    const b = spat(x, y),
      f = rand(0.92, 1.08);
    tone(430 * f, 0.5, 'triangle', 0.13 * k, 0.99, 0, 0, b);
    tone(1130 * f, 0.36, 'sine', 0.07 * k, 0.995, 0, 0, b);
    tone(2210 * f, 0.2, 'sine', 0.035 * k, 1, 0, 0, b);
    noise(0.03, 0.18 * k, 3800, 1600, 'bandpass', 0, b);
  },
  // a foot on a mine
  mineClick(x, y) {
    if (!thr('mineClick', 60)) return;
    const b = spat(x, y);
    tone(1900, 0.03, 'square', 0.07, 0.7, 0, 0, b);
    noise(0.025, 0.2, 3600, 2200, 'bandpass', 0, b);
    tone(1300, 0.03, 'square', 0.05, 0.7, 0.05, 0, b);
  },
  // a refrigerated trailer's motor, heard a second or so at a time while you're by it: a small diesel, idling
  motor(x, y) {
    if (!thr('reefer', 900)) return;
    const b = spat(x, y);
    tone(46, 1.25, 'sawtooth', 0.05, 1, 0, 170, b);
    tone(69.5, 1.25, 'triangle', 0.034, 1, 0, 260, b);
    noise(1.25, 0.03, 420, 380, 'bandpass', 0, b);
  },
  // and running dry: it hunts, coughs, and the body of it shudders to a stop
  motorDies(x, y) {
    if (!thr('motorDies', 250)) return;
    const b = spat(x, y);
    tone(48, 1.1, 'sawtooth', 0.09, 0.8, 0, 220, b);
    for (const [d, f] of [
      [1.05, 42],
      [1.4, 37],
      [1.86, 31],
    ]) {
      tone(f, 0.2, 'sawtooth', 0.11, 0.6, d, 260, b);
      noise(0.12, 0.14, 700, 160, 'lowpass', d, b);
    }
    noise(0.7, 0.05, 2600, 700, 'highpass', 2.05, b); // the air going out of it
  },
  // a fist on the inside of a steel box
  boxBang(x, y) {
    if (!thr('boxBang', 90)) return;
    const b = spat(x, y),
      n = randi(1, 3);
    for (let i = 0; i < n; i++) {
      const d = i * rand(0.2, 0.32);
      noise(0.13, 0.4, 330, 90, 'lowpass', d, b);
      tone(rand(88, 104), 0.28, 'triangle', 0.09, 0.86, d, 420, b);
    }
  },
  // a load of logs going: the wood shifting, then the long low roll of it over asphalt
  logs(x, y) {
    if (!thr('logs', 900)) return;
    const b = spat(x, y);
    noise(0.5, 0.2, 900, 300, 'bandpass', 0.02, b);
    noise(3.6, 0.42, 190, 70, 'lowpass', 0.25, b);
    noise(2.6, 0.1, 620, 240, 'bandpass', 0.4, b);
    tone(38, 2.8, 'sine', 0.14, 0.8, 0.3, 0, b);
  },
  // one of them landing, or knocking against another (k: how hard)
  logDown(x, y, k = 1) {
    if (!thr('logDown', 45)) return;
    const b = spat(x, y);
    tone(rand(66, 84), 0.26, 'sine', 0.2 * k, 0.6, 0, 0, b);
    noise(0.09, 0.26 * k, rand(520, 760), 220, 'bandpass', 0, b);
    tone(rand(290, 390), 0.07, 'triangle', 0.05 * k, 0.8, 0.004, 0, b);
  },
  tyre(x, y) {
    const b = spat(x, y);
    noise(0.5, 0.08, 320, 120, 'lowpass', 0, b);
    tone(70, 0.2, 'sine', 0.08, 0.7, 0, 0, b);
  },
  bell(x, y) {
    if (!thr('bell', 600)) return;
    const b = spat(x, y);
    tone(196, 2.4, 'sine', 0.05, 1, 0, 0, b);
    tone(541, 1.6, 'sine', 0.025, 1, 0, 0, b);
    tone(1058, 0.9, 'sine', 0.012, 1, 0, 0, b);
    noise(0.05, 0.05, 2500, 1500, 'bandpass', 0, b);
  }, // a cemetery bell: the Gravekeeper raises the spade
  dirt(x, y) {
    const b = spat(x, y);
    noise(0.35, 0.16, 900, 250, 'bandpass', 0, b);
    noise(0.2, 0.08, 3000, 1200, 'highpass', 0.04, b);
  },
  lampPop(x, y) {
    if (!thr('lpop', 90)) return;
    playR('fglass', 0.18, x, y, 1.1);
    const b = spat(x, y);
    tone(110, 0.3, 'sawtooth', 0.02, 0.5, 0, 500, b);
    noise(0.07, 0.07, 5000, 2500, 'highpass', 0, b);
    tone(60, 0.25, 'sine', 0.05, 0.6, 0.02, 0, b);
  }, // a streetlight dies: buzz, pop, thunk
  siren(x, y, n = 2, far) {
    if (!AC) return;
    const b = spat(x, y),
      v = far ? 0.018 : 0.032;
    for (let i = 0; i < n; i++) {
      alarmNote(470, 1080, 1.15, 'sawtooth', v, b, i * 2.3);
      alarmNote(1080, 470, 1.15, 'sawtooth', v, b, i * 2.3 + 1.15);
      alarmNote(476, 1092, 1.15, 'triangle', v * 0.6, b, i * 2.3);
      alarmNote(1092, 476, 1.15, 'triangle', v * 0.6, b, i * 2.3 + 1.15);
    }
  }, // a wailing siren
  creak(x, y) {
    const b = spat(x, y);
    tone(180, 0.9, 'sawtooth', 0.025, 0.7, 0, 700, b);
    tone(240, 0.7, 'sawtooth', 0.015, 0.8, 0.25, 900, b);
    noise(0.5, 0.05, 400, 150, 'lowpass', 0.6, b);
  }, // a crypt door dragging open
  breath(x, y, hard) {
    if (!thr('breath', 300)) return;
    const b = spat(x, y);
    noise(0.3, hard ? 0.07 : 0.04, 3000, 2000, 'highpass', 0, b);
    noise(0.45, hard ? 0.08 : 0.05, 1200, 600, 'bandpass', 0.32, b);
  }, // air through a mask
  axeRing(x, y) {
    const b = spat(x, y);
    tone(1850, 0.5, 'sine', 0.03, 1, 0, 0, b);
    tone(2760, 0.3, 'sine', 0.015, 1, 0, 0, b);
    noise(0.6, 0.06, 300, 1100, 'bandpass', 0, b);
  },
  radio(x, y) {
    const b = spat(x, y);
    noise(0.22, 0.08, 2200, 1700, 'bandpass', 0, b);
    tone(1000, 0.04, 'sine', 0.03, 1, 0.24, 0, b);
    for (let i = 0; i < 3; i++) tone(rand(300, 500), 0.07, 'sawtooth', 0.02, 1, 0.34 + i * 0.09, 1200, b);
  },
  flareLight(x, y) {
    const b = spat(x, y);
    noise(0.3, 0.1, 4000, 2500, 'highpass', 0, b);
    noise(0.9, 0.035, 6000, 3000, 'highpass', 0.28, b);
  },
  poleWhoosh(x, y) {
    const b = spat(x, y);
    noise(0.65, 0.08, 600, 2500, 'bandpass', 0, b);
    tone(2400, 0.08, 'sine', 0.015, 1.15, 0.05, 0, b);
  },
  grunt(x, y, hard) {
    if (!thr('grunt', 250)) return;
    const b = spat(x, y);
    noise(hard ? 0.45 : 0.3, hard ? 0.16 : 0.09, 520, 160, 'bandpass', 0, b);
    tone(rand(66, 86), hard ? 0.42 : 0.26, 'sawtooth', hard ? 0.05 : 0.03, 0.7, 0, 380, b);
  }, // a heavy breath out: the boss is open
  windup(x, y) {
    if (!thr('windup', 300)) return;
    const b = spat(x, y);
    tone(55, 0.7, 'sawtooth', 0.06, 1.75, 0, 900, b);
    noise(0.65, 0.07, 300, 1200, 'bandpass', 0, b);
  },
  molotov() {
    if (!thr('molo', 120)) return;
    noise(0.12, 0.25, 7000, 3000, 'highpass');
    [2600, 3400, 4100].forEach((f, i) => tone(f * rand(0.95, 1.05), 0.12, 'sine', 0.03, 1, i * 0.02));
    noise(0.9, 0.22, 300, 1600, 'bandpass', 0.04);
  },
  supp() {
    if (playS('supp', 0.7, 1, 0, 0.12)) return;
    if (!thr('supp', 35)) return;
    noise(0.07, 0.4, 1100, 380, 'bandpass');
    noise(0.025, 0.16, 5200, 2400, 'highpass');
    tone(rand(70, 86), 0.09, 'sine', 0.26, 0.5);
    tone(rand(1700, 2000), 0.014, 'square', 0.03, 0.5);
    noise(0.03, 0.12, 3200, 1800, 'bandpass', 0.03);
  }, // a suppressed shot: a cough and the slide
  smg() {
    if (playS('smg', 0.45, 1.05, 0, 0.2)) return;
    if (!thr('smg', 30)) return;
    noise(0.05, 0.16, 3800, 900, 'bandpass');
    noise(0.015, 0.12, 8000, 4500, 'highpass');
    tone(rand(140, 165), 0.05, 'square', 0.04, 0.5, 0, 1200);
    tone(85, 0.06, 'sine', 0.1, 0.6);
  },
  autoshot() {
    if (playS('auto', 0.65, 1.05, 0, 0.3)) return;
    if (!thr('autoshot', 90)) return;
    noise(0.34, 0.36, 2200, 100);
    noise(0.05, 0.22, 6000, 2500, 'highpass');
    tone(66, 0.25, 'sine', 0.26, 0.45);
    tone(140, 0.14, 'sawtooth', 0.05, 0.4, 0, 700);
  },
  hunter() {
    if (playS('hunter', 0.85, 1, 0, 0.45) && (playS('bolt', 0.5 * HANDLING, SBV.bolt ? 1 : 1.15, 0.42, 0.1), true))
      return;
    if (!thr('hunter', 200)) return;
    noise(0.12, 0.4, 4000, 700, 'bandpass');
    noise(0.03, 0.3, 9000, 5000, 'highpass');
    tone(55, 0.45, 'sine', 0.32, 0.4);
    tone(160, 0.12, 'sawtooth', 0.07, 0.4, 0, 1200);
    noise(1.1, 0.09, 1600, 150, 'lowpass', 0.04);
    noise(0.05, 0.1, 3200, 1600, 'bandpass', 0.42);
    noise(0.05, 0.12, 4600, 2400, 'bandpass', 0.56);
    tone(1000, 0.03, 'square', 0.02, 0.6, 0.56);
  },
  lmg() {
    if (playS('lmg', 0.5, 0.93, 0, 0.25)) return;
    if (!thr('lmg', 35)) return;
    noise(0.08, 0.26, 2600, 500, 'bandpass');
    noise(0.02, 0.16, 7000, 4000, 'highpass');
    tone(rand(90, 110), 0.09, 'sawtooth', 0.05, 0.5, 0, 800);
    tone(58, 0.12, 'sine', 0.22, 0.55);
  },
  pistol() {
    const rev = GS.P && GS.P.gun === 'pistol' && GS.RUN && GS.RUN.hero === 'grenadier'; // the revolver: a deeper, rounder bark
    if (
      rev ? playS('revolver', 0.78, 1, 0, 0.32) || playS('pistol', 0.8, 0.8, 0, 0.3) : playS('pistol', 0.68, 1, 0, 0.3)
    )
      return; // the Gunslinger's .38: its own recorded bark
    if (!thr('pistol', 60)) return;
    noise(0.09, 0.22, 4200, 900, 'bandpass');
    noise(0.025, 0.2, 7000, 4000, 'highpass');
    tone(rand(150, 175), 0.08, 'square', 0.06, 0.45, 0, 1400);
    tone(95, 0.1, 'sine', 0.16, 0.5);
    noise(0.35, 0.05, 1500, 300, 'lowpass', 0.03);
  },
  rifle() {
    if (playS('rifle', 0.58, 1, 0, 0.25)) return;
    if (!thr('rifle', 40)) return;
    noise(0.07, 0.24, 3200, 600, 'bandpass');
    noise(0.02, 0.18, 8000, 4000, 'highpass');
    tone(rand(105, 125), 0.08, 'sawtooth', 0.05, 0.5, 0, 900);
    tone(70, 0.11, 'sine', 0.2, 0.55);
    noise(0.3, 0.05, 1200, 250, 'lowpass', 0.02);
  },
  lever() {
    if (SBV.lever && playS('lever', 0.8, 1, 0, 0.4)) {
      playS('leverAct', 0.6 * HANDLING, 1, 0.36, 0.08);
      return;
    }
    if (playS('hunter', 0.7, 1.15, 0, 0.4) && (playS('pump', 0.45 * HANDLING, 1.4, 0.3, 0.08), true)) return;
    if (!thr('lever', 200)) return;
    noise(0.1, 0.36, 3600, 700, 'bandpass');
    tone(110, 0.2, 'sine', 0.14, 0.6);
    noise(0.05, 0.1, 3000, 1500, 'bandpass', 0.3);
  }, // a .30-30 crack, then the lever racks
  launcher() {
    if (playS('launcher', 0.5, 1, 0, 0.35)) return; // a dry 40 mm pop, and the action's click
    if (!thr('launcher', 120)) return;
    noise(0.2, 0.24, 900, 160, 'lowpass');
    tone(150, 0.18, 'sine', 0.14, 0.45);
    noise(0.05, 0.08, 2600, 1400, 'bandpass', 0.06);
  }, // the hollow thoomp of a 40 mm round leaving the tube
  shotgun() {
    if (playS('shotgun', 0.75, 1, 0, 0.35) && (playS('pump', 0.55 * HANDLING * 1.4, 1, 0.32, 0.1), true)) return; // (a pump-action's rack is part of its shot: a little more)
    if (!thr('shotgun', 120)) return;
    noise(0.42, 0.42, 2200, 90);
    noise(0.05, 0.25, 6000, 2500, 'highpass');
    tone(62, 0.3, 'sine', 0.3, 0.45);
    tone(130, 0.18, 'sawtooth', 0.06, 0.4, 0, 700);
    noise(0.7, 0.07, 900, 120, 'lowpass', 0.05);
    noise(0.05, 0.1, 3000, 1500, 'bandpass', 0.32);
    noise(0.04, 0.12, 4500, 2500, 'bandpass', 0.44);
    tone(900, 0.03, 'square', 0.02, 0.6, 0.44);
  },
  dry() {
    if (playS(DRYS[GS.P && GS.P.gun] || 'dryP', 0.6, 1, 0, 0) || playS('dry', 0.6, 1, 0, 0)) return;
    if (!thr('dry', 200)) return;
    noise(0.02, 0.1, 6000, 4000, 'highpass');
    tone(2400, 0.02, 'square', 0.02);
  },
  magOut() {
    const r = RLD[GS.P && GS.P.gun];
    if (r && SBV[r[0]] && playS(r[0], 0.6, 1, 0, 0.05)) return;
    if (playS(GS.P && (GS.P.gun === 'pistol' || GS.P.gun === 'smg') ? 'magOutP' : 'magOutR', 0.6, 1, 0, 0.05)) return;
    noise(0.04, 0.09, 3500, 2000, 'bandpass');
    tone(700, 0.03, 'square', 0.02, 0.7);
  },
  magIn() {
    const r = RLD[GS.P && GS.P.gun];
    if (r && SBV[r[1]] && playS(r[1], 0.65, 1, 0, 0.05)) {
      playS(r[2], 0.6, 1, 0.16, 0.05);
      return;
    }
    if (
      playS(GS.P && GS.P.gun === 'pistol' ? 'magInP' : 'magInR', 0.65, 1.2, 0, 0.05) &&
      (GS.P && GS.P.gun !== 'pistol' ? playS('rack', 0.6 * HANDLING, 1, 0.12, 0.05) : true)
    )
      return;
    noise(0.05, 0.12, 2600, 1500, 'bandpass');
    tone(500, 0.04, 'square', 0.03, 0.8);
    noise(0.04, 0.12, 4500, 2500, 'bandpass', 0.14);
    tone(1100, 0.02, 'square', 0.02, 0.6, 0.14);
  },
  // a reload as a run of the gun's own handling sounds, spread over the reload: the magazine out, the fresh one in,
  // and the slide or bolt only when the gun ran dry (with a round still chambered there's nothing to rack)
  reloadStart(p, g, empty, rev) {
    const S0 = RSTEP[rev ? 'rev' : g];
    p.rl = S0 ? { g, i: 0, steps: S0.filter(s => !s[2] || empty) } : null;
    if (!p.rl) this.magOut();
    else this.reloadTick(p, 0);
  },
  reloadTick(p, k) {
    const r = p.rl;
    if (!r || r.g !== p.gun) return;
    while (r.i < r.steps.length && r.steps[r.i][0] <= k) {
      const [, key, , vol = 0.62, rate = 1] = r.steps[r.i++];
      if (!playS(key, vol * HANDLING, rate, 0, 0.06)) {
        if (/^magOut|^revOpen|^lchOpen/.test(key)) this.magOut();
        else if (/^magIn|^revClose|^lchClose/.test(key)) this.magIn();
      } // before the full sound set has arrived: the built-in clicks
    }
  },
  reloadEnd(p) {
    if (p.rl) this.reloadTick(p, 1);
    else this.magIn();
    p.rl = null;
  },
  shell() {
    if (GS.P && GS.P.gun === 'lever' && playS('shellL', 0.34 * HANDLING, rand(0.92, 1.04), 0, 0.03)) return; // a round thumbed into the gate: soft, and never twice the same
    if (playS('shell', 0.55 * HANDLING * 0.8, 1.1, 0, 0.05)) return;
    noise(0.04, 0.08, 2800, 1800, 'bandpass');
    tone(rand(600, 700), 0.03, 'triangle', 0.025, 0.8);
  },
  pump() {
    if (playS('pump', 0.6 * HANDLING * 1.4, 1, 0, 0.08)) return;
    noise(0.05, 0.12, 3000, 1500, 'bandpass');
    noise(0.05, 0.14, 4500, 2500, 'bandpass', 0.11);
    tone(900, 0.03, 'square', 0.02, 0.6, 0.11);
  },
  swap() {
    noise(0.06, 0.06, 1800, 900, 'bandpass');
    tone(1200, 0.025, 'square', 0.015, 0.8, 0.07);
  },
  ammo() {
    noise(0.08, 0.1, 2400, 1200, 'bandpass');
    tone(880, 0.05, 'square', 0.02, 1, 0.03);
    tone(1320, 0.05, 'square', 0.02, 1, 0.08);
  },
  groan(x, y) {
    if (!thrNear('groan', 900, x, y)) return;
    if (playR('zgroan', 0.09, x, y)) return;
    const b = spat(x, y);
    tone(rand(80, 125), rand(0.6, 0.9), 'sawtooth', 0.022, rand(0.6, 0.85), 0, 420, b);
    noise(0.5, 0.025, 380, 140, 'bandpass', 0, b);
  },
  growl(x, y) {
    if (!thrNear('growl', 300, x, y)) return;
    if (playR('zgrowl', 0.14, x, y)) return;
    const b = spat(x, y);
    tone(rand(100, 140), 0.32, 'sawtooth', 0.035, 0.7, 0, 650, b);
    noise(0.3, 0.05, 700, 200, 'bandpass', 0, b);
  },
  wet(x, y) {
    if (!thr('wet', 75)) return;
    const b = spat(x, y);
    noise(0.09, 0.05, 1300, 220, 'bandpass', 0, b);
    tone(rand(170, 240), 0.07, 'sine', 0.025, 0.5, 0, 0, b);
  },
  gib(x, y) {
    if (!thr('gib', 90)) return;
    const b = spat(x, y);
    noise(0.35, 0.2, 1000, 80, 'lowpass', 0, b);
    tone(rand(65, 95), 0.25, 'sine', 0.12, 0.4, 0, 0, b);
  },
  fall(x, y) {
    if (!thr('fall', 70)) return;
    const b = spat(x, y),
      d = rand(0.18, 0.3);
    if (playR('fbody', 0.14, x, y, 1, d)) return;
    noise(0.18, 0.12, 600, 120, 'lowpass', d, b);
    tone(rand(62, 78), 0.16, 'sine', 0.1, 0.6, d, 0, b);
  }, // a body hitting the ground
  retch(x, y) {
    if (!thr('retch', 300)) return;
    if (playR('zretch', 0.11, x, y)) return;
    const b = spat(x, y);
    noise(0.45, 0.09, 700, 150, 'bandpass', 0, b);
    tone(150, 0.4, 'sawtooth', 0.025, 1.4, 0, 600, b);
  },
  inhale(x, y) {
    if (!thr('inhale', 300)) return;
    if (playR('zinhale', 0.12, x, y)) return;
    noise(0.4, 0.05, 2400, 800, 'bandpass', 0, spat(x, y));
  },
  scream(x, y) {
    if (!thrNear('scream', 250, x, y)) return;
    if (playR('zscream', 0.21, x, y)) return;
    const b = spat(x, y);
    tone(rand(680, 860), 0.5, 'sawtooth', 0.03, 1.25, 0, 2600, b);
    noise(0.4, 0.07, 3200, 1200, 'bandpass', 0, b);
  },
  // the hits and the wet sounds after them: dry and in the middle for your own rounds, from where it happened, farther
  // the quieter, for everyone else's (a buddy's hit across the street was as loud as yours)
  hit(x, y) {
    if (!thr('hit', 45)) return;
    if (playR('fhit', 0.075, x, y, rand(0.9, 1.15))) return;
    const b = spat(x, y);
    noise(0.05, 0.08, rand(700, 1400), 400, 'bandpass', 0, b);
    tone(rand(80, 100), 0.06, 'sine', 0.05, 0.6, 0, 0, b);
  }, // wet, not clicky; the centre moves so no two hits match
  // one of your rounds went in: a short dry tick, under the gunfire, not over it (lower and fuller when it went down)
  // (short and bright enough to cut through the gunfire without being loud; a kill keeps its own turn, so a hit and
  // the kill in the same moment both click)
  confirm(kill) {
    if (!thr(kill ? 'confirmK' : 'confirm', 40)) return;
    noise(0.022, kill ? 0.14 : 0.1, kill ? 3000 : 4600, 2200, 'bandpass');
    tone(kill ? 1000 : 1800, 0.028, 'sine', kill ? 0.085 : 0.05, 0.7);
    if (kill) tone(520, 0.05, 'sine', 0.05, 0.6, 0.012);
  },
  // the generator's own alarm while the dead are at it (objective-update.js): two short notes off a cheap buzzer, heard
  // wherever you are, from the side it's on
  genAlarm(x, y, bad) {
    const b = spat(x, y),
      f = bad ? 1240 : 980;
    for (const t of [0, 0.16]) {
      tone(f, 0.1, 'square', 0.022, 1, t, 2600, b);
      tone(f, 0.1, 'square', 0.008, 1, t, 2200);
    }
  },
  // a round into the world, from where it struck: a car's panel or a fence's wire rings, wood thocks, brick and
  // concrete crack and spit grit
  impact(x, y, kind) {
    if (!thr('impact', 35)) return;
    const b = spat(x, y);
    if (kind === 'metal') {
      noise(0.03, 0.09, rand(3000, 4200), 1800, 'bandpass', 0, b);
      tone(rand(1400, 2100), 0.09, 'triangle', 0.03, 0.97, 0, 0, b);
      tone(rand(380, 520), 0.07, 'sine', 0.035, 0.8, 0, 0, b);
    } else if (kind === 'wood') {
      noise(0.05, 0.1, 900, 400, 'bandpass', 0, b);
      tone(rand(240, 320), 0.06, 'triangle', 0.04, 0.7, 0, 0, b);
    } else {
      noise(0.04, 0.12, rand(1800, 2600), 900, 'bandpass', 0, b);
      noise(0.09, 0.05, 4200, 2600, 'highpass', 0.015, b); // the grit after it
    }
  },
  tink(x, y) {
    if (!thr('tink', 70)) return;
    if (playR('ftink', 0.23, x, y, rand(0.95, 1.2))) return;
    const b = spat(x, y);
    tone(rand(2300, 2900), 0.12, 'sine', 0.03, 1, 0, 0, b);
    tone(rand(4200, 5200), 0.06, 'sine', 0.015, 1, 0, 0, b);
  }, // a round glancing off armour plate
  crit(x, y) {
    if (!thr('crit', 60)) return;
    const b = spat(x, y);
    noise(0.03, 0.06, rand(2400, 3200), 1600, 'bandpass', 0, b); // bone giving way: a short dry crack
    noise(0.07, 0.05, 700, 160, 'lowpass', 0.006, b); // and the wet under it
    tone(rand(120, 160), 0.06, 'sine', 0.035, 0.5, 0, 0, b);
  }, // a good hit: heard as a crack of bone under the gunfire, not a game's beep
  squelch(x, y) {
    if (!thr('squelch', 400)) return;
    const b = spat(x, y);
    noise(0.12, 0.045, 2600, 1500, 'bandpass', 0, b);
    noise(0.05, 0.03, 3200, 2200, 'bandpass', 0.18, b);
  },
  crunch(x, y) {
    if (!thr('crunch', 50)) return;
    const b = spat(x, y);
    noise(0.16, 0.16, 2400, 300, 'bandpass', 0, b);
    tone(rand(160, 220), 0.12, 'triangle', 0.05, 0.4, 0, 0, b);
  },
  splat(x, y) {
    if (!thr('splat', 60)) return;
    const b = spat(x, y);
    noise(0.2, 0.16, 800, 100, 'lowpass', 0, b);
    tone(rand(110, 160), 0.18, 'sine', 0.08, 0.4, 0, 0, b);
  },
  boing() {
    if (!thr('boing', 110)) return;
    tone(rand(180, 220), 0.18, 'sine', 0.05, 2.2);
  },
  buzz() {
    if (!thr('buzz', 350)) return;
    tone(160, 0.25, 'sawtooth', 0.018, 1.05, 0, 900);
  },
  pop() {
    if (!thr('pop', 70)) return;
    tone(rand(500, 600), 0.08, 'sine', 0.05, 0.5);
  },
  // a blast, k its size (1 a grenade; a car about 1.8, the tanker 2.2): louder, lower and longer the bigger it is,
  // well over the guns, and the music ducks under it (it used to be one size, no louder than a pistol shot in a fight)
  boom(x, y, k = 1) {
    if (!thr('boom', 70)) return;
    const b = spat(x, y),
      kk = clamp(k, 0.6, 2.4);
    noise(0.8 + 0.35 * kk, 1.1 * kk, 1800, 50, 'lowpass', 0, b);
    noise(0.16, 0.9 * kk, 3200, 700, 'bandpass', 0, b); // the crack at the front of it
    noise(0.5 + 0.2 * kk, 0.35 * kk, 900, 260, 'bandpass', 0.03, b); // the shove of air: the part you hear as loud
    noise(0.7, 0.12 * kk, 5200, 2400, 'highpass', 0.12, b); // and what it throws, coming down
    tone(75, 0.6 + 0.25 * kk, 'sine', 0.42 * kk, 0.35, 0, 0, b);
    tone(42, 1 + 0.4 * kk, 'sine', 0.36 * kk, 0.5, 0.02, 0, b); // the body: what you feel more than hear
    duck(clamp(0.45 - 0.08 * kk, 0.22, 0.45), 0.2 + 0.25 * kk, 0.6);
  },
  gem() {
    if (!thr('gem', 45)) return;
    tone([1318, 1568, 1760, 2093][randi(0, 3)], 0.08, 'sine', 0.035, 1.02);
  },
  heal() {
    noise(0.16, 0.08, 2600, 900, 'bandpass');
    noise(0.12, 0.06, 1800, 700, 'bandpass', 0.12);
    tone(180, 0.12, 'sine', 0.05, 0.8, 0.05);
  }, // tape torn off a dressing
  level() {
    noise(0.2, 0.05, 2400, 600, 'bandpass'); // the cards slide in: a soft swish and a low tap, nothing musical, so it
    tone(150, 0.14, 'sine', 0.05, 0.6, 0.02); // never lands off the beat or out of key over the band
  },
  hurt() {
    noise(0.25, 0.28, 1200, 120);
    tone(140, 0.25, 'square', 0.05, 0.5, 0, 900);
    duck();
  },
  dash() {
    noise(0.22, 0.14, 600, 4800, 'bandpass');
  },
  step() {
    if (!thr('step', 160)) return;
    if (playR('fstep', 0.09, undefined, undefined, rand(0.9, 1.1))) return;
    noise(0.05, 0.06, 900, 300, 'bandpass');
  },
  // a door (doors.js): the latch and the swing, the thud as it shuts, the frame giving way
  doorOpen(x, y) {
    if (!thr('dopen', 160)) return;
    const b = spat(x, y);
    noise(0.03, 0.05, 2600, 1200, 'bandpass', 0, b);
    tone(190, 0.16, 'triangle', 0.02, 1.25, 0.02, 700, b);
  },
  doorShut(x, y) {
    if (!thr('dshut', 160)) return;
    const b = spat(x, y);
    noise(0.07, 0.12, 420, 140, 'lowpass', 0, b);
    tone(92, 0.09, 'sine', 0.05, 0.7, 0, 0, b);
    noise(0.02, 0.04, 3000, 1500, 'bandpass', 0.05, b);
  },
  doorBreak(x, y) {
    if (!thr('dbreak', 120)) return;
    const b = spat(x, y);
    if (!playR('fbody', 0.2, x, y, 0.8)) noise(0.22, 0.22, 700, 150, 'lowpass', 0, b);
    noise(0.16, 0.12, 2400, 900, 'bandpass', 0.02, b);
    for (let i = 0; i < 3; i++) noise(0.03, 0.06, 1800 + i * 500, 800, 'bandpass', 0.06 + i * 0.05, b);
  },
  roar(x, y, bt = x === undefined ? null : (GS.curBoss && GS.curBoss.btype) || (GS.boss && GS.boss.btype)) {
    if (!thr('roar', 400)) return;
    const b = spat(x, y),
      k = rand(0.9, 1.1),
      mut = !!(GS.curBoss && GS.curBoss.mut);
    duck(0.32, 1.5, 0.8); // each boss has its own voice, and the music holds back while it roars
    // and a real throat under it: a recorded take, slowed until it is the size of the thing (asset pack only)
    if (x !== undefined) {
      if (bt === 'roadkill') playR('zgrowl', 0.2, x, y, 0.42);
      else if (bt === 'grave') playR('zgroan', 0.2, x, y, 0.55);
      else if (bt === 'chief') playR('zgrowl', 0.2, x, y, 0.72);
      else if (bt === 'pz') {
        playR('zscream', 0.24, x, y, mut ? 0.52 : 0.7);
        if (mut) playR('zscream', 0.15, x, y, 0.86, 0.17);
      } else if (bt) {
        playR('zretch', 0.2, x, y, 0.5);
        playR('zgrowl', 0.2, x, y, 0.6, 0.15);
      }
    }
    if (bt === 'roadkill') {
      // the stag that's in there somewhere: a bellow out of the chest, and over it, breaking through, a bugle that climbs
      // and holds and falls off, with the air whistling round it
      throat(b, {
        f: [
          [0, 62 * k],
          [0.25, 92 * k],
          [0.9, 84 * k],
          [1.45, 48 * k],
        ],
        a: [
          [0, 0],
          [0.09, 1],
          [0.8, 0.85],
          [1.45, 0],
        ],
        rough: 0.85,
        rate: 24,
        form: [
          [230, 1.6, 1.5],
          [560, 2.6, 1.1],
          [1150, 4, 0.5],
        ],
        vol: 0.25,
      });
      for (const [m, v] of [
        [1, 0.075],
        [2, 0.03],
        [3.01, 0.012],
      ])
        throat(b, {
          type: 'triangle',
          f: [
            [0, 270 * k * m],
            [0.2, 470 * k * m],
            [0.36, 610 * k * m],
            [0.44, 980 * k * m], // (it breaks up into the high note, as a stag's does)
            [0.62, 1090 * k * m],
            [0.9, 1160 * k * m],
            [1.12, 1080 * k * m],
            [1.3, 760 * k * m],
            [1.6, 300 * k * m],
          ],
          a: [
            [0, 0],
            [0.3, 0.35],
            [0.5, 1],
            [1.2, 0.9],
            [1.55, 0],
          ],
          vib: 9 * m,
          delay: 0.16,
          vol: v,
        });
      noise(1.2, 0.07, 1300, 2400, 'bandpass', 0.3, b);
      return;
    }
    if (bt === 'grave') {
      tone(96 * k, 1.8, 'sine', 0.1, 0.7, 0, 0, b);
      tone(144 * k, 1.6, 'triangle', 0.04, 0.72, 0.05, 600, b);
      noise(1.6, 0.12, 700, 300, 'bandpass', 0, b);
      return;
    } // a hollow moan through a cracked chest
    if (bt === 'chief') {
      noise(0.9, 0.22, 1100, 500, 'bandpass', 0, b);
      tone(110 * k, 0.9, 'square', 0.05, 0.75, 0, 650, b);
      noise(0.5, 0.1, 5000, 3000, 'highpass', 0.85, b);
      noise(1.5, 0.15, 240, 520, 'lowpass', 0.05, b);
      for (let i = 0; i < 9; i++) noise(0.02, 0.07, rand(1800, 4200), 1500, 'highpass', 0.1 + i * rand(0.08, 0.15), b);
      return;
    } // a shout trapped in the mask, then the regulator hisses; and the fire on him flares up with it
    if (bt === 'pz') {
      if (mut) {
        // six arms, and more than one voice in there by now: a man's, a woman's and something high, never together
        for (const [f0, d, v, fm] of [
          [
            118,
            0,
            0.38,
            [
              [620, 5, 1.4],
              [1150, 7, 0.9],
              [2600, 8, 0.35],
            ],
          ],
          [
            236,
            0.13,
            0.24,
            [
              [780, 6, 1.3],
              [1420, 8, 0.9],
              [2900, 8, 0.45],
            ],
          ],
          [
            447,
            0.29,
            0.13,
            [
              [950, 6, 1.2],
              [1900, 7, 0.9],
              [3300, 8, 0.6],
            ],
          ],
        ])
          throat(b, {
            f: [
              [0, f0 * 0.8 * k],
              [0.22, f0 * 1.35 * k],
              [0.8, f0 * 1.2],
              [1.5, f0 * 0.62],
            ],
            a: [
              [0, 0],
              [0.12, 1],
              [0.95, 0.8],
              [1.6, 0],
            ],
            rough: 0.55,
            rate: 31 + d * 40,
            vib: f0 * 0.03,
            form: fm,
            delay: d,
            vol: v,
          });
        noise(1.4, 0.09, 1900, 500, 'bandpass', 0.1, b);
        return;
      }
      tone(330 * k, 1.1, 'sawtooth', 0.06, 0.55, 0, 1800, b);
      tone(495 * k, 0.9, 'sawtooth', 0.03, 0.5, 0.03, 2200, b);
      noise(1.0, 0.16, 2600, 700, 'bandpass', 0, b);
      return;
    } // almost a human scream
    noise(1.1, 0.3, 380 * k, 60, 'lowpass', 0, b);
    tone(70 * k, 1.1, 'sawtooth', 0.09, 0.6, 0, 500, b);
    if (bt === 'abom') noise(0.7, 0.08, 1900, 900, 'bandpass', 0.1, b);
  },
  // the beast, between moves: two hard breaths out of its nose and the chest behind them, now and then a click of teeth
  snort(x, y) {
    const b = spat(x, y);
    for (const [t, v] of [
      [0, 1],
      [0.24, 0.7],
    ]) {
      noise(0.17, 0.17 * v, 900, 380, 'bandpass', t, b);
      noise(0.12, 0.05 * v, 3600, 1600, 'highpass', t, b);
      throat(b, {
        f: [
          [0, 74],
          [0.2, 52],
        ],
        a: [
          [0, 0],
          [0.02, 1],
          [0.2, 0],
        ],
        rough: 0.8,
        rate: 22,
        form: [
          [210, 2, 1.4],
          [480, 3, 0.7],
        ],
        vol: 0.17 * v,
        delay: t,
      });
    }
    if (Math.random() < 0.4) for (let i = 0; i < 3; i++) noise(0.02, 0.06, 1700, 900, 'bandpass', 0.62 + i * 0.075, b);
  },
  // its antlers catching something, or a round finding them: bone, not iron
  antler(x, y) {
    const b = spat(x, y);
    for (const [f, d, t] of [
      [540, 0.07, 0],
      [910, 0.05, 0.004],
      [1480, 0.03, 0.008],
    ])
      tone(f * rand(0.94, 1.06), d, 'triangle', 0.075, 0.8, t, 0, b);
    noise(0.03, 0.12, 2100, 900, 'bandpass', 0, b);
  },
  // Patient Zero at the last: hands coming down on the road, flat and wet, one after another
  hands(x, y, v = 1) {
    const b = spat(x, y),
      n = randi(2, 3);
    for (let i = 0; i < n; i++) {
      const t = i * rand(0.05, 0.09);
      noise(0.05, 0.13 * v, rand(1000, 1700), 420, 'bandpass', t, b);
      tone(rand(100, 135), 0.07, 'sine', 0.085 * v, 0.6, t, 0, b);
      noise(0.05, 0.03 * v, 3300, 1600, 'highpass', t + 0.01, b);
    }
  },
  // the Chief, still alight: the low breath of the fire on him, and what's in it cracking
  burning(x, y, k = 1) {
    const b = spat(x, y);
    noise(1.1, 0.075 * k, 190, 420, 'lowpass', 0, b);
    for (let i = 0, n = randi(3, 7); i < n; i++)
      noise(rand(0.01, 0.025), rand(0.04, 0.1) * k, rand(1500, 4500), 1200, 'highpass', rand(0, 1), b);
  },
  bossArmor(x, y, bt) {
    if (!thr('barm', 80)) return;
    const b = spat(x, y); // what the armour is made of, by ear
    if (bt === 'roadkill') return Math.random() < 0.55 ? sfx.antler(x, y) : sfx.signClang(x, y);
    if (bt === 'chief') {
      tone(2200, 0.22, 'sine', 0.025, 1, 0, 0, b);
      tone(3300, 0.12, 'sine', 0.012, 1, 0, 0, b);
      noise(0.03, 0.05, 6000, 3000, 'highpass', 0, b);
      return;
    } // rounds pinging off the helmet
    if (bt === 'grave') {
      tone(170, 0.08, 'triangle', 0.06, 0.6, 0, 0, b);
      noise(0.05, 0.08, 900, 300, 'lowpass', 0, b);
      return;
    } // into thick oilskin
    if (bt === 'pz') {
      tone(120, 0.1, 'sine', 0.07, 0.5, 0, 0, b);
      noise(0.06, 0.05, 500, 200, 'lowpass', 0, b);
      return;
    } // swollen flesh soaking it up
    tone(760, 0.05, 'triangle', 0.05, 0.6, 0, 0, b);
    noise(0.035, 0.07, 3200, 1500, 'bandpass', 0, b);
  }, // chitin
  monitor(x, y) {
    const b = spat(x, y);
    tone(988, 0.09, 'sine', 0.035, 1, 0, 0, b);
  }, // Patient Zero's heart monitor, still clipped to it
  flatline(x, y) {
    if (!AC) return;
    alarmNote(988, 988, 2.8, 'sine', 0.03, spat(x, y));
  },
  pass(x, y, n = 1) {
    const b = spat(x, y);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < 3; i++) tone(2900 + i * 260, 0.12, 'square', 0.016, 1, j * 0.5 + i * 0.13, 4200, b);
  }, // the PASS alarm on a firefighter's harness: it shrieks when the wearer stops moving
  chain(x, y) {
    const b = spat(x, y);
    tone(rand(2600, 3200), 0.06, 'triangle', 0.012, 1, 0, 0, b);
    tone(rand(1800, 2200), 0.05, 'triangle', 0.008, 1, 0.05, 0, b);
  }, // the lantern swinging on its chain
  // the special infected's tells: each its own sound, so you hear what is coming before you see it
  scrabble(x, y) {
    const b = spat(x, y),
      n = randi(4, 6);
    for (let i = 0; i < n; i++) noise(0.025, 0.05, rand(2600, 4200), 1800, 'highpass', i * rand(0.035, 0.06), b);
  }, // the climber: claws on brick, quick and dry
  wheeze(x, y) {
    const b = spat(x, y);
    noise(0.75, 0.05, 520, 900, 'bandpass', 0, b);
    noise(0.9, 0.045, 880, 420, 'bandpass', 0.8, b);
    tone(rand(70, 85), 0.5, 'sine', 0.018, 0.85, 0.85, 0, b);
  }, // the spore: a slow, wet breath in and out
  scrape(x, y) {
    const b = spat(x, y);
    noise(0.55, 0.06, 360, 160, 'lowpass', 0, b);
    noise(0.4, 0.03, 900, 500, 'bandpass', 0.08, b);
    tone(rand(2300, 2600), 0.12, 'triangle', 0.02, 0.98, 0.58, 0, b);
    tone(rand(3500, 3800), 0.07, 'sine', 0.01, 1, 0.6, 0, b);
  }, // the dragger: something heavy hauled along the road, then one clink of metal
  rattle(x, y) {
    const b = spat(x, y),
      n = randi(7, 11);
    let t = 0;
    for (let i = 0; i < n; i++) {
      noise(0.014, 0.06, rand(1100, 1700), 900, 'bandpass', t, b);
      t += 0.078 - i * 0.004;
    }
    tone(rand(95, 110), 0.3, 'sine', 0.012, 0.9, 0.7, 0, b);
  }, // the listener: a dry rattle in the throat, head cocked
  rumble(x, y) {
    const b = spat(x, y);
    tone(48, 0.7, 'sawtooth', 0.05, 1.3, 0, 260, b);
    noise(0.6, 0.06, 250, 90, 'lowpass', 0, b);
  }, // idling like an old diesel
  gurgle(x, y) {
    const b = spat(x, y);
    noise(0.4, 0.06, 320, 120, 'lowpass', 0, b);
    tone(62, 0.4, 'sine', 0.04, 0.7, 0, 0, b);
  }, // wet breathing through too many mouths
  zap() {
    if (!thr('zap', 60)) return;
    noise(0.1, 0.1, 9000, 3500, 'highpass');
  },
  pulse() {},
  flashbang() {
    noise(0.25, 0.5, 6000, 900, 'highpass');
    noise(0.5, 0.3, 1600, 80);
    tone(80, 0.3, 'sine', 0.25, 0.5);
    tone(3400, 1.4, 'sine', 0.02, 0.98, 0.05);
  },
  dart() {
    if (!thr('dart', 90)) return;
    noise(0.2, 0.06, 3000, 900, 'bandpass');
  },
  spit(x, y) {
    if (!thr('spit', 80)) return;
    if (playR('zspit', 0.16, x, y)) return;
    const b = spat(x, y);
    tone(420, 0.12, 'sine', 0.045, 0.5, 0, 0, b);
    noise(0.1, 0.04, 1600, 500, 'bandpass', 0, b);
  },
  dig(x, y) {
    if (!thr('dig', 140)) return;
    noise(0.3, 0.1, 500, 120, 'lowpass', 0, spat(x, y));
  },
  blast() {
    if (!thr('blast', 120)) return;
    noise(0.18, 0.14, 1800, 300);
    tone(rand(150, 180), 0.14, 'triangle', 0.08, 0.45);
    noise(0.04, 0.05, 6000, 2000, 'highpass');
  },
  thump(x, y) {
    if (!thr('thump', 120)) return;
    const b = spat(x, y);
    tone(110, 0.16, 'sine', 0.16, 0.5, 0, 0, b);
    noise(0.1, 0.05, 900, 200, 'lowpass', 0, b);
  },
  // going through someone's car: things shifted about, a glovebox, coins
  rummage(x, y) {
    if (!thrNear('rummage', 500, x, y)) return;
    const b = spat(x, y);
    noise(0.16, 0.05, 2600, 700, 'bandpass', 0, b);
    noise(0.09, 0.04, 1500, 400, 'bandpass', 0.14, b);
    if (Math.random() < 0.4) tone(1900, 0.05, 'triangle', 0.012, 0.7, 0.22, 0, b);
  },
  boom2(x, y) {
    if (!thr('boom2', 60)) return;
    const b = spat(x, y);
    noise(0.45, 0.25, 1400, 60, 'lowpass', 0, b);
    tone(90, 0.35, 'sine', 0.16, 0.4, 0, 0, b);
  },
  streak() {
    noise(0.12, 0.035, 3000, 1200, 'bandpass');
  },
  crate(x, y) {
    const b = spat(x, y);
    noise(0.22, 0.2, 400, 100, 'lowpass', 0, b);
    tone(65, 0.2, 'sine', 0.15, 0.7, 0, 0, b);
    noise(0.05, 0.08, 800, 600, 'bandpass', 0.015, b);
  }, // a wooden thud, not a boing
  elite() {
    noise(0.06, 0.06, 1800, 900, 'bandpass');
    tone(110, 0.2, 'sine', 0.07, 0.7, 0.01); // a combo or a challenge: a tap and a low thump, no chord over the band
  },
  beat(k) {
    const v = 0.05 + 0.05 * k;
    tone(58, 0.11, 'sine', v, 0.6);
    tone(52, 0.13, 'sine', v * 0.8, 0.6, 0.17);
  }, // a heartbeat under the mix when you are close to dying
  clear() {
    noise(0.5, 0.03, 600, 2400, 'bandpass');
    tone(62, 0.5, 'sine', 0.06, 0.85, 0.02);
  }, // the last one down: a breath of air and a low thump, nothing in a key, so the band's ending is the only chord
  ting() {
    if (!thr('ting', 50)) return;
    tone(rand(2200, 2800), 0.12, 'sine', 0.03, 1.02);
  },
  shatter() {
    [1568, 2093, 2637, 3136].forEach((f, i) => tone(f * rand(0.98, 1.02), 0.5, 'sine', 0.05, 1, i * 0.03));
    noise(0.5, 0.25, 9000, 1500, 'highpass');
    tone(110, 0.4, 'sine', 0.2, 0.5);
    duck();
  },
};
// soundtrack: down-tuned horror metal in E minor; layers follow the action (menu, calm, fight, boss)
