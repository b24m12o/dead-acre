/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { clamp, pick, randi } from '../core/util.js';
import { opt, store } from '../core/settings.js';
import {
  AC,
  MUS,
  MUSK,
  dlyIn,
  master,
  musBus,
  musGate,
  noise,
  quietUntil,
  radBus,
  revIn,
  sfxBus,
  stopAllRun,
} from './audio.js';
import { syncOpts } from '../ui/settings-ui.js';
export const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const TEMPO = { none: 70, menu: 70, title: 56, calm: 84, fight: 160, boss: 172 };
const BOSS_TEMPO = { abom: 1, roadkill: 1.1, grave: 0.74, chief: 0.94, pz: 0.88 }; // each boss gets its own take on the boss theme: Roadkill gallops, the Gravekeeper drags
// each kind of ground has its own fight song (below) at its own pace, and a night with a signature plays it its own way
const DIST_TEMPO = { highway: 1.05, cemetery: 0.88 };
const SONG_TEMPO = { pit: 0.94, finale: 1.07 }; // the places with a song of their own (route.js), at its own pace
export const NIGHT_ARR = {
  fog: {
    tempo: 0.92,
    drums: { rock: 'half', drive: 'half', std: 'half', open: 'half', gallop: 'std', thrash: 'std' },
    lead: 'bells', // the band held back, bells where the guitars would sing
    gtr: 0.8,
  },
  blackout: { tempo: 0.94, all: 'heart', lead: null, gtr: 0.85 }, // a heartbeat under the riff, nobody out front
  blood: { tempo: 1.06, key: 1, drums: { rock: 'drive', std: 'gallop', half: 'std' }, lead: 'solo', always: true }, // faster, a step up, a solo every time round
  siege: { tempo: 0.96, drums: { rock: 'march', std: 'march', drive: 'march' } }, // a march while they beat on the boards
  horde: { tempo: 1.03 },
};
// How hard the band plays, bar by bar, in a fight. 0: it waits (a quiet street: the bass alone under a slow kick, the
// celli ticking, no guitars). 1: the fight. 2: the thick of it (the second guitar, the leads, the whole orchestra, and
// the song goes on to its next big part). It climbs at once, on the next bar, on a fill; it comes down only once it has
// been quieter a few bars, on a last chord left ringing. By the threat round you (MUS.heat, world/tick.js)
export const GEAR = { up: [0.24, 0.6], dn: [0.13, 0.4], hold: 4 };
const BIG = new Set(['drive', 'thrash', 'open', 'gallop']); // the parts of a song that are its big ones
const heatNow = () => (MUS.ride ? 1 : Math.max(MUS.heat || 0, GS.time < (MUS.floorT || 0) ? MUS.floor || 0 : 0)); // (a surge just called, or the ride out: it's on already)
function gearFor(g, heat, bars) {
  let n = g;
  while (n < 2 && heat > GEAR.up[n]) n++;
  if (n === g && g > 0 && heat < GEAR.dn[g - 1] && bars >= GEAR.hold) n--;
  return n;
}
function tickGear(st, t) {
  const s = st & 15;
  if (s === 8) MUS.gearN = gearFor(MUS.gear, heatNow(), MUS.gearB || 0); // decided half a bar ahead: time for a fill
  if (s) return;
  MUS.gearB = (MUS.gearB || 0) + 1;
  const g = MUS.gear,
    n = MUS.gearN ?? g;
  if (n === g) return;
  MUS.gear = n;
  MUS.gearB = 0;
  if (n > g) {
    if (n === 2) MUS.fresh = true;
    else mCrash(t, 0.1); // (in on a crash)
    if (MS) mBoom(t, 0.2 + 0.12 * n, n === 2);
  } else if (!n && MUS.sec) {
    mGtr(MUS.sec.key, t, (60 / tempoOf('fight')) * 3.6, false, 0.6); // the last chord, left ringing
    mCrash(t, 0.07);
  }
  if (n === 2 || g === 2) {
    MUS.seek = n;
    if (n === 2) MUS.step = 0; // straight into the big part; out of it at the part's own end
  }
}
const arrOf = L => (L === 'fight' && !MUS.ride && MUS.sig && NIGHT_ARR[MUS.sig]) || null;
function tempoOf(L) {
  if (L === 'fight')
    return (
      TEMPO.fight * ((!MUS.ride && (SONG_TEMPO[MUS.song] || DIST_TEMPO[MUS.dist])) || 1) * ((arrOf(L) || {}).tempo || 1)
    );
  if (L !== 'boss') return TEMPO[L];
  return TEMPO.boss * (BOSS_TEMPO[MUS.bt] || 1) * (1 + 0.04 * (MUS.bph || 0));
}
/* ---- the recorded band (tools/music/build.py): a real guitar through a modelled amp, a bass, a rock kit, strings,
   piano and glockenspiel, all CC0. They arrive with the asset pack; until then (or without it) the synth band plays ---- */
let MS = null, // name -> { b: buffer, o: where its attack starts, lp: [loop start, end] }
  MSP = null, // pitched instruments: prefix -> sorted notes
  msDone = false;
export const MSN = () => (MS ? Object.keys(MS).length : 0);
export function loadMusic() {
  if (!AC || !GS.MUSHD || msDone) return;
  msDone = true;
  const ms = {},
    list = GS.MUSHD;
  let left = list.length;
  for (const [nm, data, ...x] of list) {
    const b = typeof data === 'string' ? Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer : data.slice(0);
    AC.decodeAudioData(b)
      .then(buf => {
        // find the attack: the decoder may add a little silence of its own in front
        let pk = 0,
          i = 0;
        const n = Math.min(buf.length, Math.floor(buf.sampleRate * 0.2)),
          chs = [...Array(buf.numberOfChannels).keys()].map(c => buf.getChannelData(c));
        for (const d of chs) for (let k = 0; k < buf.length; k++) pk = Math.max(pk, Math.abs(d[k]));
        const th = pk * 0.03;
        if (!x.length) for (; i < n; i++) if (chs.some(d => Math.abs(d[i]) > th)) break;
        ms[nm] = { b: buf, o: x.length ? 0 : Math.max(0, i / buf.sampleRate - 0.004), lp: x.length ? x : null };
      })
      .catch(() => {})
      .finally(() => {
        if (--left) return;
        MSP = {};
        for (const nm in ms) {
          const m = /^(go|gp|l|b|p|n|e|vc|vd|vv|vt|br)(\d+)$/.exec(nm);
          if (m) (MSP[m[1]] = MSP[m[1]] || []).push(+m[2]);
        }
        for (const k in MSP) MSP[k].sort((a, b) => a - b);
        if (ms.go40 && ms.k0 && ms.s0) MS = ms; // the band plays only once its core is in
      });
  }
}
const take = k => {
  const v = [];
  for (let i = 0; MS[k + i]; i++) v.push(k + i);
  return v.length ? v[randi(0, v.length - 1)] : null;
}; // one of a drum's takes, so no two hits sound the same
function nearest(pre, m) {
  const v = MSP[pre];
  if (!v) return null;
  let best = v[0];
  for (const k of v) if (Math.abs(k - m) < Math.abs(best - m)) best = k;
  return best;
}
// plays a sample at time t. dur: hold for that long, then release over rel (0: let it ring out). Returns its gain
function sp(
  nm,
  t,
  vol,
  { rate = 1, dur = 0, rel = 0.08, rev = 0, dly = 0, att = 0, loop = false, det = 0, off = 0, bend = 0 } = {}
) {
  const s = MS[nm];
  if (!s) return null;
  const src = AC.createBufferSource(),
    g = AC.createGain();
  src.buffer = s.b;
  src.playbackRate.value = rate;
  if (loop && s.lp) {
    src.loop = true;
    src.loopStart = s.lp[0];
    src.loopEnd = s.lp[1];
  }
  if (att) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + att);
  } else g.gain.setValueAtTime(vol, t);
  let end = t + (s.b.duration - s.o - off) / rate;
  if (dur) {
    const h = Math.max(t + att + 0.005, t + dur);
    g.gain.setValueAtTime(vol, h);
    g.gain.exponentialRampToValueAtTime(0.0001, h + rel);
    end = loop ? h + rel : Math.min(end, h + rel);
  }
  if (det) {
    const lfo = AC.createOscillator(),
      lg = AC.createGain();
    lfo.frequency.value = 5.4;
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(det, t + Math.min(0.5, dur * 0.6)); // the vibrato comes in once the note has spoken
    lfo.connect(lg);
    lg.connect(src.detune);
    lfo.start(t);
    lfo.stop(end + 0.05);
  }
  if (bend) {
    src.detune.setValueAtTime(-100 * bend, t);
    src.detune.setValueAtTime(-100 * bend, t + 0.03);
    src.detune.linearRampToValueAtTime(0, t + 0.03 + 0.07 * bend);
  } // the string pushed up a step: it speaks flat and rises to the note
  src.connect(g);
  g.connect(musBus);
  for (const [bus, k] of [
    [revIn, rev],
    [dlyIn, dly],
  ])
    if (k) {
      const r = AC.createGain();
      r.gain.value = k;
      g.connect(r);
      r.connect(bus);
    }
  src.start(t, s.o + off);
  src.stop(end + 0.05);
  return g;
}
// Quitting a run from the pause: the mix was frozen mid-flight (a bar of music, a pad, the beds, a scream's tail), and
// the next click on the menu would wake it up to play out. So every sound the run started is stopped where it stands (the
// radio mid-sentence too), the echo and reverb tails get a quiet moment to die, and the next run's music starts from the top.
export function cutRun() {
  if (!AC || !master) return;
  const t = AC.currentTime,
    g = master.gain,
    v = GS.muted ? 0 : GS.meta.vol.master;
  stopAllRun();
  if (musGate) {
    musGate.gain.cancelScheduledValues(t);
    musGate.gain.setValueAtTime(0, t);
  }
  g.cancelScheduledValues(t);
  g.setValueAtTime(0, t); // already at nothing when paused (see sleepAudio): this only holds it there
  g.setValueAtTime(0, t + 1.2);
  g.linearRampToValueAtTime(v, t + 2);
  quietUntil(t + 2);
  MUS.level = 'none'; // the next run's music opens the gate again from its first beat, with no ending or sting from this one
  MUS.win = MUS.clear = MUS.sting = false;
}
// a pitched sample: the nearest recorded note, played faster or slower to land on m
function spN(pre, m, t, vol, o = {}) {
  const k = nearest(pre, m);
  return k == null ? null : sp(pre + k, t, vol, { ...o, rate: Math.pow(2, (m - k) / 12) });
}
const hum = () => (Math.random() - 0.5) * 0.006; // a drummer is never quite on the grid
let gtrIn = null;
function ensureGtr() {
  if (gtrIn) return;
  gtrIn = AC.createGain();
  gtrIn.gain.value = 1;
  const hp = AC.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 70;
  const ws = AC.createWaveShaper(),
    n = 1024,
    cv = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    cv[i] = Math.tanh(x * 26) * 0.9;
  }
  ws.curve = cv;
  ws.oversample = '2x';
  const cab = AC.createBiquadFilter();
  cab.type = 'lowpass';
  cab.frequency.value = 3600;
  cab.Q.value = 0.8;
  const mid = AC.createBiquadFilter();
  mid.type = 'peaking';
  mid.frequency.value = 750;
  mid.gain.value = -5;
  mid.Q.value = 1;
  const post = AC.createGain();
  post.gain.value = 0.16;
  gtrIn.connect(hp);
  hp.connect(ws);
  ws.connect(cab);
  cab.connect(mid);
  mid.connect(post);
  post.connect(musBus);
  const send = AC.createGain();
  send.gain.value = 0.25;
  post.connect(send);
  send.connect(revIn);
}
export function mGtr(fret, t, dur, palm, vol = 1, bDur = 0) {
  if (MS) {
    const root = 40 + fret;
    if (palm) spN('gp', root, t, 0.34 * vol, { dur: Math.min(dur, 0.4), rel: 0.05 });
    else spN('go', root, t, 0.3 * vol, { dur, rel: 0.12, rev: 0.12 });
    spN('b', root - 12, t, 0.3 * vol, { dur: bDur || (palm ? dur * 0.9 : dur), rel: palm ? 0.04 : 0.1 }); // the bass locks to the guitar
    return;
  }
  ensureGtr();
  const root = 40 + fret,
    g = AC.createGain(),
    f = AC.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(palm ? 900 : 5000, t);
  if (!palm) f.frequency.exponentialRampToValueAtTime(2200, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.5 * vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(palm ? 0.02 : 0.15, t + dur);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.06);
  f.connect(g);
  g.connect(gtrIn);
  for (const [iv, det] of palm
    ? [
        [0, -6],
        [7, 5],
      ]
    : [
        [0, -8],
        [0, 8],
        [7, 4],
        [12, -4],
      ]) {
    const o = AC.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = mtof(root + iv);
    o.detune.value = det;
    o.connect(f);
    o.start(t);
    o.stop(t + dur + 0.1);
  }
  // bass doubles the root an octave down
  const b = AC.createOscillator(),
    bf = AC.createBiquadFilter(),
    bg = AC.createGain();
  b.type = 'sawtooth';
  b.frequency.value = mtof(root - 12);
  bf.type = 'lowpass';
  bf.frequency.value = palm ? 380 : 520;
  vEnv(bg, t, 0.004, 0.16 * vol, 0.05, 0.7, 0.05, t + dur);
  b.connect(bf);
  bf.connect(bg);
  bg.connect(musBus);
  b.start(t);
  b.stop(t + dur + 0.2);
}
function vEnv(g, t, a, peak, d, sus, rel, end) {
  if (end < t + a + 0.01) end = t + a + 0.01;
  const dEnd = Math.min(t + a + d, end - 0.005);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.linearRampToValueAtTime(peak * sus, dEnd);
  g.gain.setValueAtTime(peak * sus, end);
  g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
}
function mPad(notes, t, dur, vol) {
  if (MS) {
    for (const m of notes) spN('p', m, t, vol * 5.4, { dur, att: 1.6, rel: 1.8, rev: 0.45, loop: true });
    return;
  } // a string section, swelling in and out
  for (const m of notes)
    for (const det of [-9, 9]) {
      const o = AC.createOscillator(),
        f = AC.createBiquadFilter(),
        g = AC.createGain();
      o.type = 'sawtooth';
      o.frequency.value = mtof(m);
      o.detune.value = det;
      f.type = 'lowpass';
      f.frequency.setValueAtTime(300, t);
      f.frequency.linearRampToValueAtTime(900, t + dur * 0.5);
      f.frequency.linearRampToValueAtTime(350, t + dur);
      vEnv(g, t, 1.2, vol, 0.3, 0.85, 1.4, t + dur);
      o.connect(f);
      f.connect(g);
      g.connect(musBus);
      g.connect(revIn);
      o.start(t);
      o.stop(t + dur + 1.6);
    }
}
function mBell(m, t, vol) {
  if (MS) {
    if (m >= 76) spN('e', m, t, vol * 4.2, { rev: 0.4, dly: 0.5 });
    else spN('n', m, t, vol * 4.6, { rev: 0.45, dly: 0.4 });
    return;
  } // a glockenspiel, or the top of the piano below its range
  const o = AC.createOscillator(),
    o2 = AC.createOscillator(),
    g = AC.createGain();
  o.type = 'sine';
  o2.type = 'sine';
  o.frequency.value = mtof(m);
  o2.frequency.value = mtof(m) * 2.76;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
  o.connect(g);
  o2.connect(g);
  g.connect(musBus);
  g.connect(revIn);
  g.connect(dlyIn);
  o.start(t);
  o2.start(t);
  o.stop(t + 2.3);
  o2.stop(t + 2.3);
}
function mKick(t, vol) {
  if (MS) {
    sp(take(vol > 0.5 ? 'k' : 'kq'), t + hum() * 0.5, vol * 1.05 * (0.94 + Math.random() * 0.12));
    return;
  }
  const o = AC.createOscillator(),
    g = AC.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(170, t);
  o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  o.connect(g);
  g.connect(musBus);
  o.start(t);
  o.stop(t + 0.3);
  noise(0.012, vol * 0.5, 4000, 2000, 'highpass', 0, musBus, t);
}
function mSnare(t, vol) {
  if (MS) {
    sp(take(vol >= 0.38 ? 's' : vol >= 0.26 ? 'sc' : 'scq'), t + hum(), vol * 1.25 * (0.92 + Math.random() * 0.16), {
      rev: 0.16,
    });
    return;
  } // the backbeat is a rimshot; fills and ghost notes are softer hits on the head
  noise(0.2, vol, 2200, 900, 'bandpass', 0, musBus, t);
  noise(0.25, vol * 0.5, 5000, 3000, 'highpass', 0, revIn, t);
  const o = AC.createOscillator(),
    g = AC.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(200, t);
  o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
  g.gain.setValueAtTime(vol * 0.8, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  o.connect(g);
  g.connect(musBus);
  g.connect(revIn);
  o.start(t);
  o.stop(t + 0.14);
}
function mHat(t, vol, open) {
  if (MS) {
    sp(
      take(open ? 'ho' : vol > 0.06 ? 'h' : 'hq'),
      t + hum(),
      vol * (open ? 3.4 : 4.4) * (0.85 + Math.random() * 0.3),
      {
        dur: open ? 0.5 : 0,
        rel: 0.2,
      }
    );
    return;
  }
  noise(open ? 0.16 : 0.035, vol, 9000, 7000, 'highpass', 0, musBus, t);
}
function mCrash(t, vol) {
  if (MS) {
    sp(take('c'), t, vol * 3.6, { rev: 0.2 });
    return;
  }
  noise(1.6, vol, 7000, 3500, 'highpass', 0, musBus, t);
  noise(1.6, vol * 0.6, 6000, 3000, 'highpass', 0, revIn, t);
}
// ---- the orchestra (with the sampled band only): the action-score layers over the band, the way shooters score a
// fight: spiccato strings driving underneath, brass 'braams' and big drums on the downbeats, a swell into each wave,
// and a stinger when the street goes quiet or a boss goes down ----
const keyRoot = K => ((K % 12) + 12) % 12; // E = 0
const ACC = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]; // the strings' accents: 3 + 3 + 2, twice a bar
function mSpic(m, t, vol, hi) {
  spN(hi ? 'vv' : Math.random() < 0.5 ? 'vc' : 'vd', m, t + hum() * 0.4, vol * (0.88 + Math.random() * 0.24), {
    rev: 0.2,
  });
}
function mBoom(t, vol, low = true) {
  sp(low ? 'ti0' : 'ti1', t, vol, { rev: 0.3 });
  sp(take('bd'), t, vol * 0.8, { rev: 0.25 });
} // a timpani and the concert bass drum together: the big orchestral hit
function mBraam(K, t, vol) {
  spN('br', 28 + keyRoot(K), t, vol, { rev: 0.35 });
  mBoom(t, vol * 0.8);
}
function mRiser(tEnd, vol) {
  const s = MS.rz0;
  if (!s) return;
  const now = AC.currentTime + 0.02,
    t0 = tEnd - (s.b.duration - s.o - 0.45);
  sp('rz0', Math.max(now, t0), vol, { off: Math.max(0, now - t0), rev: 0.3 });
  const tr = Math.max(now, tEnd - 3.2);
  sp('tr0', tr, vol * 0.8, { att: tEnd - tr, dur: tEnd - tr, rel: 0.04 });
  const q = 60 / TEMPO.fight / 4; // sixteenths at the fight's tempo
  for (let i = 0; i < 16; i++) {
    const tt = tEnd - (16 - i) * q;
    if (tt < now) continue;
    if (i < 12) mSnare(tt, 0.1 + i * 0.022);
    else mTom(tt, 0.5 + (i - 12) * 0.08, i >= 14);
  }
} // a cymbal swell and a timpani roll timed to break on tEnd (started part-way in when there is not time for all of it),
// and the drummer's build: a snare roll getting louder, then down the toms into the first hit
function mTrem(m, t, dur, vol) {
  spN('vt', m, t, vol, { dur, att: dur * 0.45, rel: 1.6, loop: true, rev: 0.45 });
}
function mHeart(t, vol) {
  sp(take('k'), t, vol, { rate: 0.5 });
  sp(take('k'), t + 0.27, vol * 0.65, { rate: 0.5 });
} // lub-dub
function playSting(K, t, spb) {
  if (MS) mBraam(K, t, 0.4); // the brass hits with the stab
  for (const [d, f] of [
    [0, 0],
    [3, 0],
    [6, 1],
  ]) {
    const tt = t + spb * d;
    mGtr(f + K, tt, spb * (d === 6 ? 8 : 2.6), false, 0.55);
    mGtr(f + K + 12, tt, spb * (d === 6 ? 8 : 2.6), false, 0.22);
    mKick(tt, 0.66);
    mSnare(tt, 0.42);
    mCrash(tt, d ? 0.06 : 0.1);
  } // three hits, the band together: dun, dun, DUN
}
function rockEnd(t, big, K = 0) {
  // in the key the band was in, so the ending never jumps somewhere else
  const q = 60 / TEMPO.fight / 4,
    r = ((K % 12) + 12) % 12;
  mGtr(r, t, q * 22, false, 0.75);
  mGtr(r + 12, t, q * 22, false, 0.35);
  mKick(t, 0.75);
  mCrash(t, 0.14);
  for (let i = 2; i < 18; i++) {
    const tt = t + i * q;
    if (i % 2 === 0 || i > 11) (i < 10 ? mSnare : mTom)(tt, 0.14 + i * 0.02, i > 14);
  } // the roll over the ringing chord
  const tf = t + 20 * q;
  mGtr(r, tf, q * (big ? 16 : 10), false, 0.8);
  mGtr(r + 12, tf, q * 10, false, 0.4);
  mKick(tf, 0.8);
  mSnare(tf, 0.5);
  mCrash(tf, 0.16);
}
function mStinger(win, t, K) {
  rockEnd(t, win, K);
  if (win) sp('gg0', t + (20 * 60) / TEMPO.fight / 4, 0.36, { rev: 0.5 }); // a boss goes down: the gong under the last hit
}
export function startMusic() {
  if (!AC || MUS.timer) return;
  MUS.nextT = AC.currentTime + 0.15;
  MUS.timer = setInterval(scheduleMusic, 25);
}
function scheduleMusic() {
  if (!AC) return;
  if (AC.currentTime > MUS.nextT + 1) MUS.nextT = AC.currentTime + 0.05;
  for (let guard = 0; MUS.nextT < AC.currentTime + 0.14 && guard < 12; guard++) {
    // capped: a slow device must never get stuck catching up
    if (AC.currentTime > MUS.nextT + 0.5) MUS.nextT = AC.currentTime + 0.05;
    const bossIn = MUS.want === 'boss' && MUS.step % 4 === 0,
      calmOut = MUS.level === 'calm' && MUS.step % 8 === 0;
    if (
      MUS.want !== MUS.level &&
      (MUS.step % 16 === 0 ||
        bossIn ||
        calmOut ||
        MUS.level === 'none' ||
        MUS.want === 'none' ||
        (MUS.want === 'menu' && (MUS.win || GS.state === 'over')) || // the run is over: no waiting for the bar
        (MUS.riseEnd && MUS.nextT >= MUS.riseEnd - 0.03))
    ) {
      const from = MUS.level,
        to = MUS.want,
        live = from === 'fight' || from === 'boss',
        end =
          MS &&
          ((from === 'boss' && MUS.win) ||
            (from === 'fight' && to === 'calm') || // the street cleared (or a lull): an ending, never a bare cut to calm
            (live && to === 'menu' && MUS.win)); // a boss down, the street cleared, or the chopper out: the big ending
      let wait = 0;
      if (MS) {
        if (end) {
          mStinger(from === 'boss' || to === 'menu' || MUS.clear, MUS.nextT, MUS.sec ? MUS.sec.key : 0); // the big one with the gong only when it's over
          wait = 2.45; // the next music starts once the ending's last chord has rung, from its own first beat
        } else if (live && to === 'menu' && GS.state === 'over') mBoom(MUS.nextT, 0.5, true); // you're down: one low hit, and the band stops
        MUS.braam = !MUS.sting && ((to === 'fight' && (from === 'calm' || from === 'none')) || to === 'boss'); // the first downbeat lands with a braam (a sting brings its own)
      }
      if (to !== 'fight' && to !== 'boss') MUS.sting = false; // a stab left over from a fight never plays in the quiet
      MUS.win = MUS.clear = false;
      MUS.riseEnd = 0;
      MUS.step = 0;
      MUS.loop = 0;
      MUS.sec = null;
      if (MUS.want === 'boss') {
        MUS.bph = 0;
        MUS.phJump = null;
      }
      if (musGate) {
        const g = musGate.gain,
          t0 = Math.max(AC.currentTime, MUS.nextT);
        g.cancelScheduledValues(t0);
        if (MUS.want === 'none') g.setTargetAtTime(0, t0 + (end ? 3.2 : 0), from === 'title' ? 0.5 : 0.03);
        // an ending rings out before the stop; the title theme, out of the menu into a run, fades rather than cuts
        else {
          // (a fight's band plays loud by arrangement, 6 dB over the calm: it sits under your guns, not over them)
          const lv = MUS.want === 'boss' ? 0.4 : MUS.want === 'fight' ? 0.45 : MUS.want === 'title' ? 0.85 : 1;
          if (MUS.level === 'none')
            g.setTargetAtTime(lv, t0, 0.02); // (the title's opens on its own riser)
          else g.setTargetAtTime(lv, t0, 0.4);
        } // the boss song sits a little under the fight so your guns stay on top
      } // a stop is a real stop: pads and ringing chords are cut too
      MUS.tIntro = MUS.want === 'title' && from !== 'title'; // the title theme, coming in: its first bars are the entrance
      MUS.level = MUS.want;
      MUS.fresh = true;
      if (wait) {
        MUS.nextT += wait;
        continue;
      } // nothing more is scheduled until then
    } else if (MUS.level === 'fight' && MUS.jump && MUS.step % 16 === 0) {
      MUS.jump = false;
      MUS.step = 0;
      MUS.sec = null;
      MUS.fresh = MUS.sting = true;
    } else if (MUS.level === 'boss' && MUS.phJump != null && MUS.step % 16 === 0) {
      const n = (SONGS['boss_' + MUS.bt] || SONGS.boss).length * 2;
      MUS.pos.boss = Math.floor(MUS.pos.boss / n) * n + MUS.phJump * 4;
      MUS.bph = MUS.phJump;
      MUS.phJump = null;
      MUS.step = 0;
      MUS.sec = null;
      MUS.fresh = MUS.sting = true;
    }
    if (MUS.level === 'fight') {
      if (MUS.gear === undefined || MUS.gear === null) MUS.gear = gearFor(0, heatNow(), 0);
      tickGear(MUS.step, MUS.nextT);
    } else MUS.gear = null;
    playStep(MUS.step, MUS.nextT);
    const spb = 60 / tempoOf(MUS.level) / 4;
    MUS.nextT += spb;
    if (MUS.delay && MUS.spb !== spb) {
      MUS.spb = spb;
      MUS.delay.delayTime.cancelScheduledValues(AC.currentTime);
      MUS.delay.delayTime.setTargetAtTime(spb * 3, AC.currentTime, 0.2);
    } // only when the tempo actually changes
    MUS.step = (MUS.step + 1) % 64;
    if (MUS.step === 0) MUS.loop++;
  }
  if (!MS) return;
  if (
    MUS.level === 'calm' &&
    MUS.want === 'calm' &&
    (MUS.preT ?? 99) < 3.5 &&
    !MUS.riseEnd &&
    MUS.nextT < AC.currentTime + 0.3 && // not while an ending is still ringing out
    AC.currentTime > (MUS.riseLast || 0) + 5
  ) {
    MUS.riseLast = AC.currentTime + MUS.preT;
    const cs = 60 / tempoOf('calm') / 4,
      at = AC.currentTime + MUS.preT + 0.2;
    MUS.riseEnd = MUS.nextT + Math.max(1, Math.ceil((at - MUS.nextT) / cs)) * cs; // on a step of the calm band: the switch happens exactly there
    mRiser(MUS.riseEnd, 0.65);
  } // the last seconds before a wave swell into it, and the band comes in on the break
  if (MUS.riseEnd && AC.currentTime > MUS.riseEnd + 2) MUS.riseEnd = 0;
  if ((MUS.low || 0) > 0.05 && MUS.level !== 'none' && MUS.level !== 'menu') {
    if (!(MUS.hbT > AC.currentTime)) MUS.hbT = AC.currentTime + 0.05;
    while (MUS.hbT < AC.currentTime + 0.14) {
      mHeart(MUS.hbT, 0.3 + 0.35 * MUS.low);
      MUS.hbT += 60 / (76 + 44 * MUS.low);
    }
  } // badly hurt, you hear your heart over the music (which is muffled: see tick.js)
}
// ---- the soundtrack: songs built from sections, each section 4 bars of 16ths ----
// riff tokens: pN palm-muted chug on fret N, oN open power chord, . rest (open chords ring through rests)
const RF = s => {
  const a = s
    .trim()
    .split(/\s+/)
    .map(t => (t === '.' ? '' : t));
  while (a.length < 64) a.push('');
  return a;
};
let RIFFS;
// songs: [riff, drums, key shift, lead?] — played in order, then loop with fresh solos
let SONGS;
let SCALE; // E natural minor with a phrygian lean below
let scaleNote;
// the note a diatonic third below m in E minor: what a second guitar plays under a lead line
function third(m) {
  const pc = (((m - 64) % 12) + 12) % 12;
  let i = SCALE.indexOf(pc);
  if (i < 0) return m - 3; // off the scale: a minor third
  const j = i - 2,
    oct = j < 0 ? -12 : 0;
  return m - pc + SCALE[(j + 7) % 7] + oct;
}
function makeLead(kind) {
  // 64 steps of midi (0 = rest, -1 = hold)
  const L = new Array(64).fill(0);
  if (kind === 'hook') {
    const mot = [
      [0, 4],
      [2, 2],
      [3, 2],
      [4, 4],
      [3, 2],
      [2, 2],
    ];
    const offs = [0, 0, 2, -1];
    for (let b = 0; b < 4; b++) {
      let st = b * 16;
      for (const [d, len] of mot) {
        if (st >= (b + 1) * 16) break;
        L[st] = scaleNote(d + offs[b]);
        for (let k = 1; k < len; k++) L[st + k] = -1;
        st += len;
      }
    }
  } else if (kind === 'solo' || kind === 'boss') {
    // A composed solo, not a random walk: E minor pentatonic (the rock and metal scale: nothing in it can clash with
    // the chugging E under it), built like a guitarist builds one. Bar 1 states a short motif, bar 2 answers it a
    // step higher, bar 3 repeats it and reaches further, bar 4 tears down a fast run and lands on a long held note,
    // the root or the fifth, with vibrato. Every held note sits on a chord tone; the quick ones pass between.
    const PENT = [0, 3, 5, 7, 10],
      pn = d => 64 + 12 * Math.floor(d / 5) + PENT[((d % 5) + 5) % 5], // degree 0 = E4, 5 = E5, 10 = E6
      boss = kind === 'boss',
      RH = boss
        ? [
            [2, 2, 1, 1, 2, 8],
            [1, 1, 1, 1, 2, 2, 8],
            [2, 1, 1, 4, 8],
            [3, 3, 2, 8],
          ]
        : [
            [4, 2, 2, 8],
            [2, 2, 2, 2, 8],
            [3, 3, 2, 8],
            [2, 2, 4, 8],
            [1, 1, 2, 4, 8],
          ],
      rh = pick(RH), // one rhythm for the motif: it's the rhythm that makes it a phrase you can follow
      start = boss ? randi(4, 6) : randi(2, 4), // the middle of the neck: singing, never shrill
      steps = rh.slice(0, -1).map(() => pick([-1, -1, 1, 1, -2, 2, 0])),
      motif = (lo, bar, shift, lift) => {
        let st = bar * 16,
          d = start + shift;
        for (let i = 0; i < rh.length; i++) {
          const last = i === rh.length - 1;
          if (last) d = Math.random() < 0.35 ? 3 : clamp(Math.round((d + lift) / 5) * 5, 0, 5); // the held note: the root (E), or the fifth (B)
          L[st] = pn(clamp(d, lo, boss ? 8 : 7));
          for (let k = 1; k < rh[i] && st + k < (bar + 1) * 16; k++) L[st + k] = -1;
          st += rh[i];
          if (!last) d += steps[i];
        }
      };
    motif(2, 0, 0, 0);
    motif(2, 1, Math.random() < 0.5 ? 1 : 2, 0); // the answer, a step up
    motif(2, 2, 0, 2); // again, reaching
    // the last bar: a run down the scale in sixteenths, then the long note it lands on
    const top = boss ? 8 : 7,
      run = boss ? 8 : 7;
    const up = Math.random() < 0.45; // down the scale to the root, or up it to the high root
    for (let i = 0; i < run; i++) L[48 + i] = pn(up ? i : top - i);
    L[48 + run] = pn(up ? 5 : 0); // up the scale to the high root, or down it home to the low one
    for (let k = 48 + run + 1; k < 64; k++) L[k] = -1;
  } else if (kind === 'rock') {
    // a hard-rock solo, the way it's played: licks from the blues scale (minor pentatonic plus the flat fifth), the
    // long notes bent up a whole step into pitch, a fast repeating lick, and a climb that lands on a bent high root
    const BL = [0, 3, 5, 6, 7, 10],
      bn = d => 64 + 12 * Math.floor(d / 6) + BL[((d % 6) + 6) % 6], // 0 = E4, 6 = E5, 12 = E6
      B = (L.bend = new Array(64).fill(0)),
      LK = [
        [
          [4, 2],
          [4, 6, 2],
          [3, 2],
          [2, 2],
          [0, 4],
        ], // bend the fifth, fall to the root
        [
          [6, 3],
          [6, 3, 2],
          [5, 2],
          [4, 4],
          [2, 4],
        ], // call
        [
          [8, 1],
          [7, 1],
          [6, 1],
          [8, 1],
          [7, 1],
          [6, 1],
          [8, 1],
          [7, 1],
          [6, 1],
          [8, 1],
          [7, 1],
          [6, 1],
          [6, 4],
        ], // the repeating lick
        [
          [5, 2],
          [6, 2],
          [6, 4, 2],
          [5, 2],
          [4, 2],
          [2, 4],
        ], // push to the high root
        [
          [2, 2],
          [4, 2],
          [5, 2],
          [4, 2],
          [2, 2],
          [0, 6, 2],
        ], // answer, low
      ],
      END = [
        [
          [0, 1],
          [1, 1],
          [2, 1],
          [3, 1],
          [4, 1],
          [5, 1],
          [4, 1],
          [5, 1],
          [6, 8, 2],
        ], // climb to a bent high root
        [
          [8, 1],
          [7, 1],
          [6, 1],
          [5, 1],
          [4, 1],
          [3, 1],
          [2, 1],
          [1, 1],
          [0, 8, 2],
        ], // tear down to a bent low root
      ],
      bars = [pick(LK), pick(LK), pick(LK), pick(END)];
    if (bars[1] === bars[0]) bars[1] = LK[(LK.indexOf(bars[0]) + 2) % LK.length];
    bars.forEach((lk, b) => {
      let st = b * 16;
      for (const [d, len, bd = 0] of lk) {
        if (st >= (b + 1) * 16) break;
        L[st] = bn(d);
        B[st] = bd;
        for (let k = 1; k < len && st + k < (b + 1) * 16; k++) L[st + k] = -1;
        st += len;
      }
    });
  } else if (kind === 'arp') {
    const ch = [
      [0, 2, 4, 7],
      [5, 7, 9, 12],
      [3, 5, 7, 10],
      [1, 3, 5, 8],
    ];
    for (let st = 0; st < 64; st += 2) {
      const c = ch[st >> 4];
      L[st] = scaleNote(c[(st >> 1) % 4], 52);
    }
  } else if (kind === 'bells') {
    for (const [st, d] of [
      [8, 4],
      [24, 2],
      [40, 4],
      [56, 0],
    ])
      L[st] = scaleNote(d, 64); // a fixed falling phrase, the same each time: a tune, not stray notes
  } else if (kind === 'siren') {
    for (let b = 0; b < 4; b++) {
      L[b * 16] = scaleNote(4, 64);
      for (let i = 1; i < 8; i++) L[b * 16 + i] = -1;
      L[b * 16 + 8] = scaleNote(b % 2 ? 6 : 7, 64);
      for (let i = 9; i < 16; i++) L[b * 16 + i] = -1;
    }
  } // two held notes, rising and falling like a fire siren
  else if (kind === 'build') {
    for (let st = 32; st < 64; st += 2) L[st] = scaleNote(Math.floor((st - 32) / 4), 64);
  }
  return L;
}
function mTom(t, vol, low) {
  if (MS) sp(take(low ? 'tl' : 't'), t + hum(), vol, { rev: 0.2 });
  else mSnare(t, vol * 0.6);
}
function mLead2(m, t, dur, vol, bend = 0) {
  if (MS) {
    spN('l', m, t, vol * 2.6, { dur, rel: 0.12, rev: 0.22, dly: 0.18, det: dur > 0.25 ? 16 : 0, bend });
    return;
  } // the lead guitar, singing: vibrato on the held notes
  // sustained, vibrato-ed lead through the amp
  ensureGtr();
  const o = AC.createOscillator(),
    o2 = AC.createOscillator(),
    g = AC.createGain(),
    lfo = AC.createOscillator(),
    lg = AC.createGain();
  o.type = 'sawtooth';
  o2.type = 'square';
  o.frequency.value = mtof(m);
  o2.frequency.value = mtof(m) * 1.0015;
  lfo.frequency.value = 5.6;
  lg.gain.value = dur > 0.25 ? 7 : 0;
  lfo.connect(lg);
  lg.connect(o.detune);
  lg.connect(o2.detune);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.setValueAtTime(vol * 0.8, t + dur * 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
  o.connect(g);
  o2.connect(g);
  g.connect(gtrIn);
  for (const x of [o, o2, lfo]) {
    x.start(t);
    x.stop(t + dur + 0.12);
  }
}
function mPluck(m, t, vol) {
  if (MS) {
    spN('n', m, t, vol * 4.4, { rev: 0.45, dly: 0.35 });
    return;
  } // a piano, far off down the street
  const o = AC.createOscillator(),
    f = AC.createBiquadFilter(),
    g = AC.createGain();
  o.type = 'triangle';
  o.frequency.value = mtof(m);
  f.type = 'lowpass';
  f.frequency.setValueAtTime(2400, t);
  f.frequency.exponentialRampToValueAtTime(500, t + 0.6);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  o.connect(f);
  f.connect(g);
  g.connect(musBus);
  g.connect(revIn);
  g.connect(dlyIn);
  o.start(t);
  o.stop(t + 1.5);
}
function nextSection(L) {
  const P =
      L === 'fight' && MUS.ride
        ? 'ride'
        : L === 'fight' && SONGS['fight_' + MUS.song]
          ? 'fight_' + MUS.song
          : L === 'fight' && SONGS['fight_' + MUS.dist]
            ? 'fight_' + MUS.dist
            : L,
    song = (L === 'boss' && SONGS['boss_' + MUS.bt]) || SONGS[P];
  if (!song) {
    MUS.sec = null;
    return;
  }
  // every part plays twice (the repeat gets its lead line), and each pass through the song shifts key
  MUS.pos[P] = MUS.pos[P] || 0;
  const n = song.length * 2;
  if (MUS.seek != null && L === 'fight') {
    // the fight has just got thick, or eased off: on to the song's next big part, or its next plain one
    const big = MUS.seek === 2;
    for (let j = 0, p = (MUS.pos[P] + 1) & ~1; j < song.length; j++, p += 2)
      if (BIG.has(song[p % n >> 1][1]) === big) {
        MUS.pos[P] = p;
        break;
      }
  }
  MUS.seek = null;
  const k = MUS.pos[P] % n,
    cyc = Math.floor(MUS.pos[P] / n),
    i = k >> 1,
    rep = k & 1;
  MUS.pos[P]++;
  let [riff, drums, key, lead] = song[i];
  if (!rep && lead && lead !== 'bells' && lead !== 'arp' && L !== 'boss') lead = null;
  if (rep && !lead && L === 'fight' && Math.random() < 0.4) lead = Math.random() < 0.6 ? 'rock' : 'solo';
  key += [0, 2, -2, 3][cyc % 4];
  const A = arrOf(L);
  if (A) {
    if (drums !== 'none' && drums !== 'stop') drums = A.all || (A.drums && A.drums[drums]) || drums;
    if (A.key) key += A.key;
    if (A.lead === null) lead = null;
    else if (A.lead && (lead || (rep && A.always))) lead = A.lead;
  } // tonight's own way of playing it (NIGHT_ARR)
  MUS.sec = {
    L,
    riff: RIFFS[riff],
    drums,
    key,
    first: k === 0,
    rock: riff[0] === 'r' || riff[0] === 'h',
    gtr: (A && A.gtr) || 1,
  };
  MUS.lead = lead ? makeLead(lead) : null;
  MUS.leadKind = lead;
}
// the band waiting (gear 0): the riff's bones on the bass, a slow kick like steps, a hat now and then, the celli
// ticking under it; once a part, a high string shivers in
function playWait(st, t, spb, tok, K) {
  const s = st & 15,
    up = (MUS.gearN ?? 0) > 0 && s >= 12; // about to come in: the sticks roll it up
  if (tok) MUS.root = +tok.slice(1);
  const f = (MUS.root || 0) + K;
  if (s === 0 || s === 6 || (s === 10 && st >> 4 === 3)) {
    if (MS) spN('b', 28 + f, t, s ? 0.13 : 0.19, { dur: spb * (s ? 3 : 5), rel: 0.12 });
    else mGtr(f, t, spb * 3, true, 0.35);
  }
  if (s === 0 || s === 3) mKick(t, s ? 0.15 : 0.27);
  if (s === 8) mHat(t, 0.05, true);
  if (MS) {
    let r = 40 + f;
    while (r > 52) r -= 12;
    while (r < 40) r += 12;
    if (s % 2 === 0) mSpic(r, t, ACC[s] ? 0.13 : 0.06);
    if (st === 0 && MUS.loop % 2 === 0) mTrem(64 + keyRoot(K) + [7, 0, 3][(MUS.loop >> 1) % 3], t, spb * 44, 0.035);
  }
  if (up) mSnare(t, 0.12 + (s - 12) * 0.05);
  if (st === 0 && MUS.braam) {
    MUS.braam = false;
    if (MS) mBraam(K, t, 0.5);
  }
}
function playStep(st, t) {
  const L = MUS.level,
    s = st & 15,
    bar = st >> 4,
    spb = 60 / tempoOf(L) / 4;
  if (L === 'none') return;
  if (L === 'title') {
    // the title screen: the night before it starts. It comes in as you tune in: the recorded riser and tremolo strings
    // swelling for two and a half seconds, then the brass hit and a timpani (the entrance; then Reyes on the air).
    // After it, strings held low under four slow chords (D minor, B flat, G minor, A), a piano a long way off rolling
    // each chord and picking out a few notes over it, now and then a thud far away that could be a door or guns
    const c = MUS.loop % 4,
      R = [38, 34, 43, 45][c],
      third = c === 1 || c === 3 ? 4 : 3,
      intro = MUS.tIntro && MUS.loop === 0,
      HIT = 10; // (the entrance's hit, on this step of the first bar)
    if (intro) {
      if (st === 0 && MS) mRiser(t + spb * HIT, 0.32);
      if (st === HIT) {
        if (MS) mBraam(2, t, 0.34);
        else mKick(t, 0.5);
        mPad([R - 12, R, R + 7, R + 12 + third], t, spb * (64 - HIT) * 0.98, 0.03);
        for (const [k, m] of [R + 12, R + 19, R + 24].entries()) mPluck(m, t + 0.6 + k * 0.16, 0.03);
      }
      if (st === 63) MUS.tIntro = false;
      return;
    }
    if (st === 0) {
      mPad([R - 12, R, R + 7, R + 12 + third], t, spb * 64 * 0.98, 0.026); // (the low strings an octave under: the weight)
      for (const [k, m] of [R + 12, R + 19, R + 24 + third].entries()) mPluck(m, t + k * 0.18, 0.022); // rolled, slow
    }
    if (st === 0 && MS && c % 2 === 0) mTrem(R + 24 + third, t, spb * 60, 0.045); // (the recorded strings, a quiet tremolo on the third)
    const MEL = [
      { 16: 74, 22: 72, 32: 69, 48: 65 },
      { 16: 74, 28: 70, 40: 65 },
      { 16: 70, 22: 67, 36: 62, 52: 67 },
      { 16: 73, 32: 69, 44: 64 },
    ][c];
    if (MEL[st]) mPluck(MEL[st] - (MUS.loop % 8 >= 4 ? 12 : 0), t, 0.026); // (an octave down every other pass)
    if (st === 36 && MUS.loop % 2 === 1) mKick(t, 0.08); // far off
    if (st === 60 && c === 3) mBell(81, t, 0.022);
    return;
  }
  if (L === 'menu') {
    if (st === 0)
      mPad(
        [28, 40, 47, 52].map(n => n + [0, 0, 5, 3][MUS.loop % 4]),
        t,
        spb * 64 * 0.98,
        0.03
      );
    if (s === 0 || s === 3) mKick(t, s ? 0.25 : 0.38);
    const bells = [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 76, 0, 0, 0, 0, 0, 0, 0, 79, 0, 0, 0, 0, 0, 78, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 75, 0, 0, 0, 0, 0, 0, 0, 71, 0, 0, 0, 0, 0, 0, 0,
    ];
    if (bells[st] && MUS.loop % 2 === 1) mBell(bells[st] + [0, 0, 5, 3][MUS.loop % 4], t, 0.05);
    if (MUS.loop % 2 === 0 && s === 0) {
      const f = [0, 1, 0, 6][bar] + [0, 0, 5, 3][MUS.loop % 4];
      if (MS)
        for (const [iv, d] of [
          [0, 0],
          [7, 0.03],
          [12, 0.06],
          [15, 0.09],
        ])
          mPluck(52 + f + iv, t + d, 0.03);
      else mGtr(f, t, spb * 15, false, 0.35);
    } // a slow piano chord a bar: the quiet before
    return;
  }
  if (st === 0 || !MUS.sec || MUS.sec.L !== L) nextSection(L);
  if (s === 0 && MUS.sting && (L === 'fight' || L === 'boss')) {
    MUS.sting = false;
    playSting(MUS.sec.key, t, spb);
    MUS.stingAt = t;
    return;
  } // a surge, the horde, a boss's new game: on the next bar, the band stops dead for three hits
  if (MUS.stingAt && t > MUS.stingAt && t < MUS.stingAt + spb * 13.5) return; // and nothing else plays between them
  const S2 = MUS.sec,
    riff = S2.riff,
    tok = riff[st],
    K = S2.key,
    g = L === 'fight' ? (MUS.gear ?? gearFor(0, heatNow(), 0)) : 2,
    D = S2.drums;
  if (L === 'fight' && !g) return playWait(st, t, spb, tok, K);
  if (tok) {
    let n = 1;
    while (n < 16 && st + n < 64 && !riff[st + n]) n++;
    const palm = tok[0] === 'p';
    mGtr(
      +tok.slice(1) + K,
      t,
      palm ? spb * 0.85 : spb * n * 0.97,
      palm,
      (L === 'calm' ? 0.75 : S2.rock ? 1.15 : 1) * (S2.gtr || 1),
      S2.rock && !palm && D !== 'stop' ? spb * 1.7 : 0
    ); // in hard rock the bass takes the chord as eighths (below) instead of holding it
    if (L === 'fight' && g === 2) mGtr(+tok.slice(1) + K + 12, t, palm ? spb * 0.8 : spb * n * 0.95, palm, 0.3);
    MUS.rRoot = +tok.slice(1);
  } // the thick of it (or a hard-rock chorus): a second guitar an octave up joins in
  else if (MS && S2.rock && s % 2 === 0 && D !== 'stop' && MUS.rRoot != null)
    spN('b', 28 + MUS.rRoot + K, t, 0.27, { dur: spb * 1.7, rel: 0.05 }); // under a ringing chord the bass keeps driving eighths
  if (MUS.lead && (g === 2 || MUS.leadKind === 'bells' || MUS.leadKind === 'build')) {
    const m = MUS.lead[st];
    if (m > 0) {
      let n = 1;
      while (st + n < 64 && MUS.lead[st + n] === -1) n++;
      const k2 = MUS.leadKind;
      if (k2 === 'arp') mPluck(m + K, t, 0.06);
      else if (k2 === 'bells') mBell(m + K, t, 0.05);
      else if (k2 === 'rock') mLead2(m + K, t, spb * n * 0.95, 0.1, MUS.lead.bend[st]);
      // one guitar, out front, bending
      else {
        mLead2(m + K, t, spb * n * 0.95, k2 === 'build' ? 0.07 : 0.085);
        if (k2 === 'solo' || k2 === 'boss' || k2 === 'hook') mLead2(third(m) + K, t + 0.008, spb * n * 0.95, 0.05);
      } // twin guitars: the melody, and a second guitar a third under it
    }
  }
  if (st === 0 && D !== 'none' && (S2.first || MUS.fresh || D === 'open' || D === 'blast' || Math.random() < 0.5)) {
    mCrash(t, L === 'calm' ? 0.07 : 0.13);
    MUS.fresh = false;
  }
  const fill =
    ((bar === 3 || MUS.want !== L) && s >= 12 && D !== 'none' && D !== 'calm') ||
    (S2.rock && bar === 1 && s >= 14 && D !== 'stop') || // hard rock: a quick fill halfway too
    (L === 'fight' && s >= 12 && (MUS.gearN ?? 0) > g); // and one into the thick of it
  switch (D) {
    case 'std':
      if ((tok && tok[0] === 'p') || s === 0 || s === 8) mKick(t, 0.6);
      if (s === 4 || s === 12) mSnare(t, 0.4);
      if (s % 2 === 0) mHat(t, 0.07, s === 14);
      break;
    case 'gallop':
      if (s % 4 !== 1) mKick(t, s % 4 ? 0.45 : 0.62);
      if (s === 4 || s === 12) mSnare(t, 0.42);
      if (s % 4 === 0) mHat(t, 0.08, s === 12);
      break;
    case 'thrash':
      if (s % 2 === 0) mKick(t, 0.55);
      if (s % 4 === 2) mSnare(t, 0.36);
      mHat(t, 0.05);
      break;
    case 'open':
      if (s === 0 || s === 6 || s === 10) mKick(t, 0.62);
      if (s === 4 || s === 12) mSnare(t, 0.45);
      if (s % 2 === 0) mHat(t, 0.08, true);
      break;
    case 'half':
      if (tok && tok[0] === 'p') mKick(t, 0.66);
      if (s === 8) mSnare(t, 0.5);
      if (s % 4 === 0) mHat(t, 0.06, true);
      if (s === 0 && bar === 0 && st !== 0) mCrash(t, 0.1);
      break;
    case 'boss':
      mKick(t, s % 2 ? 0.45 : 0.6);
      if (s === 4 || s === 12) mSnare(t, 0.45);
      if (s % 2 === 0) mHat(t, 0.06);
      break;
    case 'blast':
      mKick(t, 0.5);
      if (s % 2 === 1) mSnare(t, 0.32);
      if (s % 4 === 0) mCrash(t, 0.03);
      break;
    case 'doom':
      if (s === 0 || s === 3) mKick(t, 0.7);
      if (s === 8) mSnare(t, 0.55);
      if (s % 4 === 0) mHat(t, 0.05, true);
      break;
    case 'heart':
      if (s === 0 || s === 3 || s === 8 || s === 11) mKick(t, s % 8 ? 0.42 : 0.7);
      if (s === 12) mSnare(t, 0.3);
      if (s % 4 === 2) mHat(t, 0.04);
      break; // lub-dub
    case 'march':
      if (s % 4 === 0) mKick(t, 0.62);
      if (s === 4 || s === 12 || s === 14 || s === 15) mSnare(t, s > 12 ? 0.28 : 0.45);
      if (s % 2 === 0) mHat(t, 0.06);
      break;
    case 'rock':
      if (s === 0 || s === 8 || s === 10) mKick(t, s === 10 ? 0.5 : 0.64);
      if (s === 4 || s === 12) mSnare(t, 0.44);
      if (s % 2 === 0) mHat(t, s % 4 ? 0.06 : 0.085, s === 14 && bar === 3);
      break; // the hard-rock beat: kick on one and three, the backbeat cracking on two and four, eighths on the hats
    case 'drive':
      if (s % 4 === 0 || s === 10) mKick(t, 0.64);
      if (s === 4 || s === 12) mSnare(t, 0.47);
      if (s % 2 === 0) mHat(t, 0.08, s % 4 === 2);
      if ((s === 8 && bar % 2 === 1) || (s === 0 && (MUS.heat || 0) > 0.5)) mCrash(t, 0.09);
      break; // the chorus: four on the floor under it, the hats opened up
    case 'pound':
      if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) mKick(t, s === 0 || s === 8 ? 0.66 : 0.5);
      if (s === 4 || s === 12) mSnare(t, 0.46);
      if (s % 4 === 0) mHat(t, 0.07, s === 8);
      if (MS && s === 6 && bar % 2 === 1) mTom(t, 0.4, true);
      break; // the pit: the kick in threes against the backbeat, a floor tom on the off bar
    case 'stop':
      if (tok && tok[0] === 'o') {
        mKick(t, 0.7);
        mSnare(t, 0.4);
        if (s === 0) mCrash(t, 0.1);
      } // stop-time: the whole band on the hits, silence between
      else if (s % 4 === 0) mHat(t, 0.05);
      break;
    case 'calm':
      if (s === 0 || s === 10) mKick(t, 0.5);
      if (s === 8) mSnare(t, 0.3);
      if (s % 4 === 0) mHat(t, 0.05, s === 12);
      break;
  }
  if (MS && (L === 'fight' || L === 'boss') && D !== 'none') {
    if (tok) MUS.root = +tok.slice(1); // the strings follow the guitar's chord
    let r = 40 + (MUS.root || 0) + K;
    while (r > 52) r -= 12;
    while (r < 40) r += 12;
    const h = L === 'boss' ? 0.75 + 0.12 * (MUS.bph || 0) : MUS.heat || 0,
      a = ACC[s];
    if (st === 0 && MUS.braam) {
      MUS.braam = false;
      mBraam(K, t, 0.55);
    } else if (L === 'boss' && st === 0 && (D === 'doom' || D === 'blast') && S2.first) mBraam(K, t, 0.45);
    if (!(S2.rock && g < 2)) {
      // (a hard-rock part, short of the thick of it: the band on its own)
      if (h > 0.3 || L === 'boss') mSpic(a ? r + 12 : r, t, (a ? 0.3 : 0.17) * (0.7 + 0.45 * h));
      if (((L === 'fight' && g === 2) || (L === 'boss' && MUS.bph >= 1)) && s % 2 === 0)
        mSpic(r + [24, 31, 36, 31][(s >> 1) & 3], t, a ? 0.2 : 0.12, true);
      if (s === 0 && (bar === 0 || bar === 2) && h > 0.6) mBoom(t, 0.26 + 0.2 * h, bar === 0);
    } // more of the orchestra the closer the dead: celli, then violins over them, then big drums on the bar
  }
  if (fill) {
    const v = 0.22 + (s - 12) * 0.06;
    if (MS && bar === 3 && MUS.loop % 2 === 1 && s < 15) mTom(t, 0.5 + v, s > 13);
    else mSnare(t, v);
  } // every other turnaround rolls round the toms
  if (L === 'fight' && g === 2 && (MUS.heat || 0) > 0.82 && s % 2 === 1 && D !== 'blast' && D !== 'none')
    mHat(t, 0.035); // and the hats double up
  if (MS && L === 'calm' && st === 0 && Math.random() < 0.45)
    mTrem(64 + keyRoot(K) + [0, 7, 12][MUS.loop % 3], t, spb * 40, 0.03); // now and then high strings shiver in on the bar, and fade
  if (L === 'calm' && st === 0)
    mPad(
      [40, 47, 52].map(n => n + K),
      t,
      spb * 64 * 0.98,
      0.025
    );
  if (L === 'boss' && st === 0)
    mPad(
      [28, 35, 40].map(n => n + K),
      t,
      spb * 64 * 0.98,
      0.03
    );
}
export function applyVol() {
  if (!AC) return;
  master.gain.setTargetAtTime(GS.muted ? 0 : GS.meta.vol.master, AC.currentTime, 0.05);
  sfxBus.gain.setTargetAtTime(GS.meta.vol.sfx, AC.currentTime, 0.05);
  if (radBus) radBus.gain.setTargetAtTime(GS.meta.vol.sfx, AC.currentTime, 0.05);
  musBus.gain.setTargetAtTime(opt.music ? GS.meta.vol.music * MUSK : 0, AC.currentTime, 0.1);
}
export function setMuted(m) {
  GS.muted = m;
  store.set('rr_muted', m ? '1' : '0');
  applyVol();
  {
    const mc = $('muteChip');
    if (mc) mc.hidden = !m;
  }
  syncOpts();
}
export function setMusic(on) {
  opt.music = on;
  store.set('rr_music', on ? '1' : '0');
  applyVol();
  syncOpts();
}

// runs once, in order with every other part's init, when the game starts (see src/index.js)
export function init() {
  RIFFS = {
    // fight
    f_main: RF(
      `p0 p0 p0 p0 p0 p0 o3 . p0 p0 p0 p0 o5 . o3 .  p0 p0 p0 p0 p0 p0 o3 . p0 p0 p0 p0 o6 . o5 .  p0 p0 o7 . p0 p0 o6 . p0 p0 o5 . p0 o3 o1 .  o0 . . . . . . . p0 p0 p0 p0 o1 . o3 .`
    ),
    f_gallop: RF(
      `p0 . p0 p0 p0 . p0 p0 o5 . o3 . p0 . p0 p0  p0 . p0 p0 p0 . p0 p0 o6 . o5 . o3 . o1 .  p0 . p0 p0 p0 . p0 p0 o5 . o3 . p0 . p0 p0  o8 . . . o7 . . . o6 . o5 . o3 . o1 .`
    ),
    f_thrash: RF(
      `p0 p0 p0 p0 o1 o1 p0 p0 o3 o3 p0 p0 o2 o2 o1 .  p0 p0 p0 p0 o1 o1 p0 p0 o5 o5 p0 p0 o3 o3 o1 .  p0 p0 p0 p0 o1 o1 p0 p0 o3 o3 p0 p0 o2 o2 o1 .  o6 o6 o5 o5 o3 o3 o1 o1 o0 . . . p0 p0 p0 p0`
    ),
    f_chorus: RF(
      `o0 . . . . . . . o5 . . . . . . .  o3 . . . . . . . o6 . . . o7 . . .  o0 . . . . . . . o5 . . . . . . .  o8 . . . . . o7 . . . o5 . o3 . o1 .`
    ),
    f_break: RF(
      `p0 . . p0 . . p0 . p0 . . . o1 . . .  p0 . . p0 . . p0 . p0 . . . o6 . o5 .  p0 . . p0 . . p0 . p0 . . . o1 . . .  p0 p0 . p0 p0 . p0 p0 o7 . . . o8 . . .`
    ),
    f_solo: RF(
      `p0 p0 p0 p0 p0 p0 p0 p0 o5 . . . o3 . . .  p0 p0 p0 p0 p0 p0 p0 p0 o6 . . . o5 . . .  p0 p0 p0 p0 p0 p0 p0 p0 o8 . . . o7 . . .  p0 p0 p0 p0 o5 . o6 . o7 . o8 . o10 . . .`
    ),
    // hard rock: straight eighths, open power chords, the blues in it
    r_drive: RF(
      `o0 . . . p0 . p0 . p0 . p0 . o10 . o5 .  o0 . . . p0 . p0 . p0 . p0 . o3 . o5 .  o0 . . . p0 . p0 . p0 . p0 . o10 . o5 .  o7 . . . o7 . o5 . o5 . o3 . o3 . o2 .`
    ),
    r_stomp: RF(
      `o0 . . . . . o3 . o5 . . . . . o3 .  o0 . . . . . o3 . o10 . . . o5 . . .  o0 . . . . . o3 . o5 . . . . . o3 .  o7 . . . . . . . o7 . o7 . o7 . o7 .`
    ),
    r_stop: RF(
      `o0 . . . . . o0 . . . . . . . . .  o3 . . . . . o3 . . . . . o5 . o6 .  o0 . . . . . o0 . . . . . . . . .  o10 . . . o10 . . . o7 . o7 . o5 . o3 .`
    ),
    r_run: RF(
      `p0 p0 p0 p0 o3 . p0 p0 o5 . p0 p0 o6 . o5 .  p0 p0 p0 p0 o3 . p0 p0 o5 . p0 p0 o3 . o0 .  p0 p0 p0 p0 o3 . p0 p0 o5 . p0 p0 o6 . o5 .  o10 . o10 . o7 . o7 . o5 . o5 . o3 . o2 .`
    ),
    // the highway: road rock, eighths on the low string and big open chords
    h_cruise: RF(
      `p0 . p0 . o0 . p0 . p0 . p0 . o3 . o5 .  p0 . p0 . o0 . p0 . p0 . p0 . o10 . o7 .  p0 . p0 . o0 . p0 . p0 . p0 . o3 . o5 .  o5 . . . o5 . o3 . o3 . . . o0 . o2 .`
    ),
    h_gallop: RF(
      `p0 . p0 p0 p0 . p0 p0 o5 . p0 p0 o3 . p0 p0  p0 . p0 p0 p0 . p0 p0 o7 . p0 p0 o5 . o3 .  p0 . p0 p0 p0 . p0 p0 o5 . p0 p0 o3 . p0 p0  o10 . . . o7 . . . o5 . o5 . o3 . o5 .`
    ),
    h_open: RF(
      `o0 . . . . . o0 . . . o0 . . . . .  o8 . . . . . o8 . . . o8 . . . . .  o10 . . . . . o10 . . . o10 . . . . .  o5 . . . . . o5 . o7 . . . o7 . o10 .`
    ),
    h_break: RF(
      `o0 . . . . . . . o0 . o0 . . . . .  o3 . . . . . . . o5 . o5 . . . . .  o0 . . . . . . . o0 . o0 . . . . .  o7 . o7 . . . o5 . o5 . . . o3 . o2 .`
    ),
    h_run: RF(
      `p0 p0 o7 . p0 p0 o5 . p0 p0 o3 . p0 p0 o5 .  p0 p0 o7 . p0 p0 o10 . p0 p0 o7 . p0 p0 o5 .  p0 p0 o7 . p0 p0 o5 . p0 p0 o3 . p0 p0 o5 .  o12 . o10 . o7 . o5 . o3 . o5 . o7 . . .`
    ),
    // the cemetery: slow and heavy, the flat second in it, bells over the top
    g_toll: RF(
      `o0 . . . . . . . o0 . . . . . o1 .  o0 . . . . . . . o8 . . . . . o7 .  o0 . . . . . . . o0 . . . . . o1 .  o5 . . . . . . . o3 . . . o1 . . .`
    ),
    g_creep: RF(
      `p0 . p0 . p1 . p0 . p0 . p0 . p3 . p1 .  p0 . p0 . p1 . p0 . p0 . p0 . o8 . o7 .  p0 . p0 . p1 . p0 . p0 . p0 . p3 . p1 .  o5 . . . o3 . . . o1 . . . o0 . . .`
    ),
    g_rise: RF(
      `o0 . . . o0 . . . o3 . . . o3 . . .  o5 . . . o5 . . . o7 . . . o7 . . .  o8 . . . o8 . . . o7 . . . o7 . . .  o5 . . . o3 . . . o1 . . . o0 . . .`
    ),
    g_march: RF(
      `o0 . . o0 o0 . . . o0 . . o0 o0 . . .  o1 . . o1 o1 . . . o0 . . . . . . .  o0 . . o0 o0 . . . o0 . . o0 o0 . . .  o8 . . . o7 . . . o5 . . . o7 . . .`
    ),
    g_rage: RF(
      `p0 p0 p0 . p0 p0 p0 . o1 . p0 p0 o3 . p0 p0  p0 p0 p0 . p0 p0 p0 . o8 . p0 p0 o7 . p0 p0  p0 p0 p0 . p0 p0 p0 . o1 . p0 p0 o3 . p0 p0  o5 . o5 . o3 . o3 . o1 . o1 . o0 . . .`
    ),
    // the quarry and the bridge: the pit. Down a step, in threes against the four (3 + 3 + 2), the flat second
    // grinding like the crusher, and over the river big open chords climbing out of it
    q_grind: RF(
      `p0 . . p0 . . p0 . o1 . . . p0 p0 o1 .  p0 . . p0 . . p0 . o5 . . . o3 . o1 .  p0 . . p0 . . p0 . o1 . . . p0 p0 o1 .  p0 . . p0 . . p0 . o7 . o6 . o5 . o1 .`
    ),
    q_lurch: RF(
      `o0 . . . . . . . . . o1 . . . . .  o0 . . . . . . . o6 . . . o5 . . .  o0 . . . . . . . . . o1 . . . . .  o3 . . . o1 . . . p0 p0 p0 p0 p0 p0 p0 p0`
    ),
    q_hammer: RF(
      `p0 p0 p0 o0 p0 p0 o0 p0 p0 p0 p0 o0 p0 p0 o1 p0  p0 p0 p0 o0 p0 p0 o0 p0 p0 p0 p0 o5 p0 p0 o3 p0  p0 p0 p0 o0 p0 p0 o0 p0 p0 p0 p0 o0 p0 p0 o1 p0  o6 . . o5 . . o3 . . o1 . . o0 . . .`
    ),
    q_rise: RF(
      `o0 . . o0 . . o3 . o5 . . o5 . . o3 .  o8 . . o8 . . o7 . o5 . . o5 . . o3 .  o0 . . o0 . . o3 . o5 . . o5 . . o7 .  o8 . . . . . o10 . . . . . o12 . . .`
    ),
    // the hospital, the last night: the heart monitor, then the long climb (i, VI, VII, III) with the whole band and
    // the orchestra under it, going up a key as it goes round
    z_pulse: RF(
      `p0 . . p0 . . . . p0 . . p0 . . . .  p0 . . p0 . . . . p0 . . p0 . . . .  p8 . . p8 . . . . p8 . . p8 . . . .  p0 . . p0 . . . . o8 . . . o10 . . .`
    ),
    z_surge: RF(
      `p0 . p0 p0 p0 . p0 p0 p0 . p0 p0 o0 . . .  p8 . p8 p8 p8 . p8 p8 p10 . p10 p10 o10 . . .  p0 . p0 p0 p0 . p0 p0 p0 . p0 p0 o0 . . .  p3 . p3 p3 p3 . p3 p3 o5 . . . o10 . . .`
    ),
    z_anthem: RF(
      `o0 . . . . . . . . . . . o0 . . .  o8 . . . . . . . . . . . o8 . . .  o10 . . . . . . . . . . . o10 . . .  o3 . . . . . . . o10 . . . o12 . . .`
    ),
    z_climb: RF(
      `p0 p0 o3 . p0 p0 o5 . p0 p0 o7 . p0 p0 o8 .  p0 p0 o10 . p0 p0 o8 . p0 p0 o7 . p0 p0 o5 .  p0 p0 o3 . p0 p0 o5 . p0 p0 o7 . p0 p0 o8 .  o8 . . . o10 . . . o12 . . . o12 . . .`
    ),
    // boss
    b_main: RF(
      `p0 p0 p0 p0 p1 p1 p1 p1 p0 p0 p0 p0 p4 p4 p3 p3  p0 p0 p0 p0 p1 p1 p1 p1 p0 p0 p0 p0 p6 p6 p5 p5  o0 . . . o1 . . . o6 . . . o5 . . .  o0 . . . o1 . . . o3 . o4 . o6 . o7 .`
    ),
    b_doom: RF(
      `o0 . . . . . . . . . . . o1 . . .  o0 . . . . . . . o6 . . . o5 . . .  o0 . . . . . . . . . . . o1 . . .  o3 . . . o4 . . . o6 . . . o7 . . .`
    ),
    b_gallop: RF(
      `p0 . p0 p0 o1 . p0 p0 p0 . p0 p0 o3 . o1 .  p0 . p0 p0 o1 . p0 p0 p0 . p0 p0 o6 . o5 .  p0 . p0 p0 o1 . p0 p0 p0 . p0 p0 o3 . o1 .  o8 . o7 . o6 . o5 . o3 . o1 . o0 . . .`
    ),
    b_dirge: RF(
      `o0 . . . . . . . . . . . . . . .  o1 . . . . . . . o0 . . . . . . .  o0 . . . . . . . . . . . o5 . . .  o4 . . . o3 . . . o1 . . . o0 . . .`
    ),
    b_march: RF(
      `p0 . p0 . p0 . p0 . o3 . . . o1 . . .  p0 . p0 . p0 . p0 . o5 . . . o3 . . .  p0 . p0 . p0 . p0 . o6 . . . o5 . . .  o7 . o6 . o5 . o3 . o1 . . . p0 p0 p0 p0`
    ),
    b_pulse: RF(
      `p0 . p0 . . . . . . . . . o1 . . .  p0 . p0 . . . . . . . . . o6 . . .  p0 . p0 . . . . . . . . . o1 . o0 .  p0 . p0 . . . . . o6 . . . o5 . o1 .`
    ),
    b_blast: RF(
      `p0 p0 p0 p0 p0 p0 p0 p0 p1 p1 p1 p1 p1 p1 p1 p1  p0 p0 p0 p0 p0 p0 p0 p0 p6 p6 p6 p6 p5 p5 p5 p5  p0 p0 p0 p0 p0 p0 p0 p0 p1 p1 p1 p1 p1 p1 p1 p1  p3 p3 p3 p3 p4 p4 p4 p4 p6 p6 p6 p6 p7 p7 p7 p7`
    ),
    // calm / dread between waves
    c_low: RF(
      `o0 . . . . . . . o1 . . . o0 . . .  o3 . . . . . . . o1 . . . . . . .  o0 . . . . . . . o6 . . . o5 . . .  o3 . . . . . . . o1 . . . p0 p0 p0 p0`
    ),
    c_still: RF(
      `o0 . . . . . . . . . . . . . . .  . . . . . . . . . . . . . . . .  o5 . . . . . . . . . . . . . . .  o3 . . . . . . . o1 . . . . . . .`
    ),
    none: RF(``),
  };
  SONGS = {
    fight: [
      ['r_drive', 'rock', 0],
      ['r_drive', 'rock', 0, 'rock'],
      ['r_stomp', 'drive', 0, 'hook'],
      ['f_main', 'std', 0, 'hook'],
      ['r_stop', 'stop', 0],
      ['r_run', 'drive', 0, 'rock'],
      ['r_stomp', 'drive', 5, 'hook'],
      ['f_gallop', 'gallop', 0],
      ['f_thrash', 'thrash', 0],
      ['f_chorus', 'open', 0, 'hook'],
      ['r_stop', 'stop', 5],
      ['r_run', 'drive', 5, 'rock'],
      ['f_break', 'half', 0, 'build'],
      ['f_solo', 'std', 0, 'rock'],
      ['r_stomp', 'drive', 0, 'hook'],
      ['r_drive', 'rock', -2, 'rock'],
    ],
    fight_highway: [
      ['h_cruise', 'rock', 0],
      ['h_cruise', 'drive', 0, 'rock'],
      ['h_gallop', 'gallop', 0, 'hook'],
      ['h_open', 'open', 0, 'hook'],
      ['h_break', 'stop', 0],
      ['h_run', 'drive', 0, 'rock'],
      ['h_gallop', 'gallop', 5, 'hook'],
      ['f_thrash', 'thrash', 0],
      ['h_open', 'open', 5, 'solo'],
      ['h_break', 'stop', 5],
      ['h_run', 'drive', 5, 'rock'],
      ['f_break', 'half', 0, 'build'],
      ['h_cruise', 'drive', -2, 'solo'],
      ['h_open', 'open', 0, 'hook'],
    ],
    fight_cemetery: [
      ['g_toll', 'doom', 0, 'bells'],
      ['g_creep', 'half', 0],
      ['g_march', 'march', 0, 'hook'],
      ['g_rise', 'open', 0, 'hook'],
      ['g_creep', 'std', 0, 'build'],
      ['g_rage', 'gallop', 0],
      ['g_rise', 'open', 5, 'solo'],
      ['g_toll', 'doom', -2, 'bells'],
      ['g_rage', 'thrash', 0, 'solo'],
      ['g_march', 'march', 0, 'hook'],
      ['f_break', 'half', 0, 'build'],
      ['g_rise', 'drive', 0, 'hook'],
    ],
    fight_pit: [
      ['q_lurch', 'doom', -2],
      ['q_grind', 'pound', -2],
      ['q_grind', 'pound', -2, 'rock'],
      ['q_hammer', 'thrash', -2],
      ['q_rise', 'open', -2, 'hook'],
      ['q_lurch', 'half', -2, 'build'],
      ['q_grind', 'pound', 3, 'hook'],
      ['q_hammer', 'drive', 3, 'rock'],
      ['q_rise', 'open', 3, 'solo'],
      ['q_hammer', 'thrash', -2, 'solo'],
      ['q_rise', 'open', -2, 'hook'],
    ],
    fight_finale: [
      ['z_pulse', 'heart', 0],
      ['z_pulse', 'heart', 0, 'bells'],
      ['z_surge', 'gallop', 0],
      ['z_surge', 'gallop', 0, 'hook'],
      ['z_anthem', 'open', 0, 'solo'],
      ['z_climb', 'drive', 0, 'build'],
      ['z_surge', 'thrash', 2, 'hook'],
      ['z_anthem', 'open', 2, 'solo'],
      ['z_pulse', 'half', 2, 'bells'],
      ['z_climb', 'drive', 3, 'rock'],
      ['z_anthem', 'drive', 3, 'hook'],
    ],
    ride: [
      ['r_stomp', 'drive', 0, 'hook'],
      ['r_run', 'drive', 0, 'rock'],
      ['f_solo', 'std', 0, 'rock'],
      ['r_stomp', 'drive', 5, 'rock'],
    ],
    boss: [
      ['b_doom', 'doom', 0],
      ['b_main', 'boss', 0],
      ['b_main', 'boss', 0, 'boss'],
      ['b_blast', 'blast', 0],
      ['b_blast', 'blast', 1],
      ['b_doom', 'doom', 0, 'boss'],
      ['b_main', 'boss', 3, 'boss'],
      ['b_blast', 'blast', 0, 'solo'],
    ],
    boss_roadkill: [
      ['b_gallop', 'gallop', 0],
      ['b_gallop', 'gallop', 0, 'boss'],
      ['b_blast', 'blast', 0],
      ['b_main', 'boss', 2, 'boss'],
      ['b_gallop', 'thrash', 2, 'solo'],
      ['b_blast', 'blast', 3, 'solo'],
    ],
    boss_grave: [
      ['b_dirge', 'doom', 0, 'bells'],
      ['b_doom', 'doom', 0, 'bells'],
      ['b_dirge', 'half', -2, 'bells'],
      ['b_main', 'boss', 0, 'boss'],
      ['b_doom', 'doom', -2, 'boss'],
      ['b_blast', 'blast', 0, 'bells'],
    ],
    boss_chief: [
      ['b_march', 'march', 0],
      ['b_march', 'march', 0, 'siren'],
      ['b_main', 'boss', 0, 'boss'],
      ['b_blast', 'blast', 0],
      ['b_march', 'thrash', 3, 'siren'],
      ['b_blast', 'blast', 3, 'solo'],
    ],
    boss_pz: [
      ['b_pulse', 'heart', 1],
      ['b_pulse', 'heart', 1, 'boss'],
      ['b_doom', 'doom', 1, 'boss'],
      ['b_blast', 'blast', 1],
      ['b_pulse', 'blast', 1, 'solo'],
      ['b_main', 'boss', 6, 'boss'],
    ],
    calm: [
      ['c_still', 'none', 0, 'bells'],
      ['c_low', 'calm', 0],
      ['c_still', 'none', 5, 'arp'],
      ['c_low', 'calm', 0, 'arp'],
      ['c_still', 'none', 3, 'bells'],
      ['c_low', 'calm', -2, 'arp'],
    ],
  };
  MUS.pos = { fight: 0, boss: 0, calm: 0, ride: 0 };
  GS.musDbg = { RIFFS, SONGS }; // for the tests
  MUS.sec = null;
  MUS.lead = null;
  SCALE = [0, 2, 3, 5, 7, 8, 10];
  scaleNote = (deg, base = 64) => base + SCALE[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
}
