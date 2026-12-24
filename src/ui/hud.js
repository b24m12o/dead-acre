/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { boonHud } from '../game/boons.js';
import { SIG } from '../game/objectives.js';
import { TS } from '../core/settings.js';
import { GS } from '../core/gs.js';
import { gunPic, modelPic, picWidth } from './gunpics.js';
import { lvBank, lvRest, lvWait } from '../game/upgrades.js';
import { $ } from '../core/errors.js';
import { clamp } from '../core/util.js';
import { GUNS } from '../game/arsenal.js';
import { ui } from '../render/gl.js';
import { VH, VW, ZOOM } from '../render/sprites.js';
import { S, hasAmmo, magSize, standing } from '../game/state.js';
import { placeStreak } from './callouts.js';
import { underBoss } from '../game/waves.js';
import { AB, abCd, shoveCd } from '../game/abilities.js';
import { FINAL_NIGHT } from '../game/districts.js';
import { GARAGE } from '../world/map.js';
import { TRAITS } from '../actors/backups.js';
import { EV_NAME, storyWait } from '../audio/radio.js';
import { objText } from '../game/objective-flow.js';
import { genHot } from '../game/objective-update.js';
import { CARDS, ENTER, kn } from '../core/binds.js';
import { mouse } from '../core/input.js';
const hc = {};
export const setT = (id, v) => {
  if (hc[id] !== v) {
    hc[id] = v;
    $(id).textContent = v;
  }
};
export const setB = (id, f) => {
  const v = clamp(f, 0, 1).toFixed(3);
  if (hc[id] !== v) {
    hc[id] = v;
    $(id).style.transform = `scaleX(${v})`;
  }
};
/* HUD layout: panel rects (refreshed a few times a second) drive the fade-when-covered, the radar spot and where edge arrows may sit */
export const HUDF = {
  t: 0,
  rects: [],
  els: null,
  a: {},
  radarA: 0.62,
  last: 0,
  gun: null,
  own: 0,
  ownSet: [],
  prev: null,
  got: {},
  newGun: null,
  swapT: 0,
};
export function radarBox() {
  const S0 = VW < 900 || VH < 640 ? 100 : VH < 820 ? 112 : 128,
    sp = HUDF.score;
  return { S0, x0: VW - S0 - 14, y0: Math.max(40, sp ? Math.round(sp.b + 10) : 44) };
}
export function hudRects() {
  const now = performance.now();
  if (now - HUDF.t < 200 && HUDF.rects.length) return HUDF.rects;
  HUDF.t = now;
  if (!HUDF.els)
    HUDF.els = ['gauge', 'gunPlate', 'wavePlate', 'scorePlate', 'bossBox', 'radio', 'lv', 'hint'].map(id => $(id)); // the level label and the controls line at the bottom count too
  {
    // with big HUD text the gauge runs into the night's plate in the middle: the plate steps right, clear of it
    const g = $('gauge'),
      w = $('wavePlate');
    if (g && w && !g.hidden && !w.hidden) {
      const k = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tsh')) || 1,
        sh = parseFloat(w.dataset.sh || '0'),
        over = g.getBoundingClientRect().right + 10 - (w.getBoundingClientRect().left - sh * k),
        want = over > 0 ? Math.ceil(over / k) : 0;
      if (want !== sh) {
        w.dataset.sh = String(want);
        w.style.transform = want ? `translateX(${want}px)` : '';
      }
    }
  }
  const out = [];
  for (const el of HUDF.els) {
    if (el.hidden || ((el.id === 'radio' || el.id === 'hint') && !el.classList.contains('show'))) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2) continue;
    const o = { id: el.id, l: r.left, t: r.top, r: r.right, b: r.bottom };
    out.push(o);
    if (el.id === 'scorePlate') HUDF.score = o;
  }
  const rb = radarBox();
  out.push({ id: 'radar', l: rb.x0 - 6, t: rb.y0 - 6, r: rb.x0 + rb.S0 + 6, b: rb.y0 + rb.S0 + 6 });
  const gp = out.find(q => q.id === 'gunPlate');
  if (GS.meta.hud.fps && gp && gp.t > VH / 2)
    out.push({ id: 'fps', l: gp.r - 150 * TS(), t: gp.t - 24 * TS(), r: gp.r, b: gp.t }); // (the frame-rate readout sits on it: draw-ui.js)
  HUDF.rects = out;
  return out;
}
export function safeLabel(txt, x, y) {
  // a label above something in the world: kept inside the screen and nudged off the HUD panels, never cut off or hidden under them
  const w = ui.measureText(txt).width,
    m = 8;
  x = clamp(x, w / 2 + m, VW - w / 2 - m);
  y = clamp(y, 14, VH - 10);
  for (let it = 0; it < 3; it++) {
    let mv = false;
    for (const q of hudRects()) {
      if (x + w / 2 > q.l - 6 && x - w / 2 < q.r + 6 && y > q.t - 10 && y < q.b + 12) {
        y = q.b + 16;
        mv = true;
      }
    }
    if (!mv) break;
  }
  return [x, y];
}
export const inRect = (x, y, q, pad) => x > q.l - pad && x < q.r + pad && y > q.t - pad && y < q.b + pad;
function hudFade() {
  const now = performance.now() / 1000,
    dt = Math.min(0.1, now - (HUDF.last || now));
  HUDF.last = now;
  const rects = hudRects(),
    op = (GS.meta.hud && GS.meta.hud.op) || 1,
    pts = [[(GS.P.x - GS.camX) * ZOOM, (GS.P.y - GS.camY) * ZOOM]];
  for (const e of GS.enemies)
    if (!e.dead && e.emerge >= 1 && !e.dormant && (e.los || e.big)) {
      // only what you could see from where you stand: a panel never gives away a zombie behind a wall
      const x = (e.x - GS.camX) * ZOOM,
        y = (e.y - (e.z || 0) - GS.camY) * ZOOM;
      if (x > -20 && y > -20 && x < VW + 20 && y < VH + 20) pts.push([x, y]);
    }
  for (const c of GS.crates) if (c.landed) pts.push([(c.x - GS.camX) * ZOOM, (c.y - GS.camY) * ZOOM]);
  for (const q of rects) {
    // and well out of the way of the crosshair: what you're aiming at under a panel was hidden (the gauge only went
    // to 0.8 for anything)
    const aimUnder = mouse.seen && GS.state === 'play' && inRect(mouse.x, mouse.y, q, 18),
      hid = pts.some(([x, y]) => inRect(x, y, q, 22)),
      hw = q.id === 'wavePlate' && GS.horde && !GS.horde.done && GS.horde.startT > 0, // the horde countdown stays readable
      tgt = aimUnder ? 0.35 : hid ? (q.id === 'gauge' || q.id === 'gunPlate' || hw ? 0.8 : 0.5) : 1, // so do your guns and health
      cur = HUDF.a[q.id] ?? 1,
      v = cur + (tgt - cur) * Math.min(1, dt * (hid || aimUnder ? 9 : 4));
    HUDF.a[q.id] = v;
    if (q.id === 'radar' || q.id === 'fps') continue; // (drawn, not on the page)
    const el = $(q.id),
      fv = (v * op).toFixed(2);
    if (el.dataset.hf !== fv) {
      el.dataset.hf = fv;
      el.style.setProperty('--hf', fv);
    }
  }
  const important =
    (!GS.queue.length && GS.enemies.length > 0 && GS.enemies.length <= 5) ||
    GS.crates.some(c => c.landed) ||
    (GS.boss && !GS.boss.dead) ||
    !!GS.evac;
  const rt = important ? 1 : 0.62;
  HUDF.radarA += (rt - HUDF.radarA) * Math.min(1, dt * 3);
}
// the gun itself over its name, as it is (gunpics.js)
function panelPic(id, of) {
  if (hc.gunPic === id) return;
  const pic = of(id),
    cv = $('gunPic');
  cv.hidden = !pic;
  hc.gunPic = pic ? id : null;
  if (!pic) return;
  const c = cv.getContext('2d'),
    w = picWidth(pic, 424),
    k = Math.min(1, 104 / ((w * pic.h) / pic.w)); // (never taller than its strip)
  c.clearRect(0, 0, 440, 110);
  c.shadowColor = 'rgba(0,0,0,0.8)';
  c.shadowBlur = 8;
  c.shadowOffsetY = 4;
  c.drawImage(pic.img, 4, 55 - (w * k * pic.h) / pic.w / 2, w * k, (w * k * pic.h) / pic.w);
}
function gunPanel() {
  // Compact never expands on its own: pickups and swaps show inside the compact panel
  const full = GS.meta.hud && GS.meta.hud.size === 'full',
    now = performance.now() / 1000;
  const g = $('gunPlate');
  if (g.classList.contains('open') !== full) {
    g.classList.toggle('open', full);
    HUDF.t = 0;
  }
  const fresh = new Set();
  if (HUDF.own && GS.P.owned.length > HUDF.own) {
    for (const q of GS.P.owned)
      if (!HUDF.ownSet.includes(q)) {
        HUDF.newGun = { g: q, until: now + 2.4 };
        if (GUNS[q].ammo) fresh.add(GUNS[q].ammo);
      }
  }
  HUDF.own = GS.P.owned.length;
  HUDF.ownSet = GS.P.owned.slice();
  const prev = HUDF.prev || {},
    got = HUDF.got || (HUDF.got = {});
  for (const t in GS.P.ammo) {
    if (prev[t] !== undefined && GS.P.ammo[t] > prev[t] && !fresh.has(t)) {
      got[t] = { n: GS.P.ammo[t] - prev[t] + (got[t] && now < got[t].until ? got[t].n : 0), until: now + 1.4 };
    }
    prev[t] = GS.P.ammo[t];
  }
  HUDF.prev = prev;
  if (HUDF.gun !== GS.P.gun) {
    if (HUDF.gun !== null) HUDF.swapT = now + 0.5;
    HUDF.gun = GS.P.gun;
  }
  {
    const heli = GS.evac && GS.evac.ride,
      T = heli || (GS.P.ride === 'truck' && GS.truck && GS.truck.ride),
      g2 = $('gunPlate');
    g2.classList.toggle('riding', !!T);
    $('gauge').classList.toggle('riding', !!T);
    if (T) {
      setT('gunName', T.over > 0 ? 'Too hot' : heli ? 'Door gun' : 'Truck gun');
      $('gunName').classList.toggle('rl', T.over > 0);
      if (hc.gunAmmo !== 'ride') {
        hc.gunAmmo = 'ride';
        $('gunAmmo').className = 'ga';
        $('gunAmmo').innerHTML = '<b>∞</b>';
      }
      return;
    } // on the truck's gun: your own gun and your ability wait until you're down off it
    const K = GS.guard && GS.guard.on ? GS.guard : null;
    if (K) {
      panelPic('st_hmg', modelPic);
      setT('gunName', K.load > 0 ? 'Loading…' : 'Heavy gun');
      $('gunName').classList.toggle('rl', K.load > 0);
      const k = 'hmg' + K.rounds + '|' + K.carry;
      if (hc.gunAmmo !== k) {
        hc.gunAmmo = k;
        $('gunAmmo').className = 'ga' + (!K.rounds && !K.carry ? ' out' : K.rounds <= 12 ? ' low' : '');
        $('gunAmmo').innerHTML = `<b>${K.rounds}</b> / ${K.carry} ${K.carry === 1 ? 'belt' : 'belts'}`;
      }
      return;
    } // at the Guard's gun: what's in it, and the belts you have with you
  }
  const G = GUNS[GS.P.gun],
    mag = GS.P.mag[GS.P.gun],
    res = G.ammo ? GS.P.ammo[G.ammo] : null,
    rl = GS.P.reload > 0,
    pl = G.ammo && got[G.ammo] && now < got[G.ammo].until ? got[G.ammo].n : 0;
  setT(
    'gunName',
    rl
      ? 'Reloading…'
      : G.name +
          (GS.P.gun === 'rifle' && (standing(GS.P) || S.evo.marks) && GS.time - (GS.P.lastShotT || -9) < 1.2
            ? ' · steady aim'
            : GS.P.gun === 'lmg' && GS.time - (GS.P.lastShotT || -9) < 0.22
              ? ' · slowed'
              : '')
  );
  $('gunName').classList.toggle('rl', rl);
  $('gunCur').classList.toggle('sw', now < (HUDF.swapT || 0));
  panelPic(GS.P.gun, gunPic);
  const ak = rl + '|' + mag + '|' + res + '|' + pl;
  if (hc.gunAmmo !== ak) {
    hc.gunAmmo = ak;
    const ga = $('gunAmmo');
    ga.className =
      'ga' + (rl ? ' rl' : !mag && !res ? ' out' : mag <= Math.ceil(magSize(GS.P.gun) * 0.2) ? ' low' : '');
    ga.innerHTML =
      `<b>${mag}</b> / ${res === null ? '∞' : res === 0 && mag > 0 ? '<s class="lastmag">last mag</s>' : res}` +
      (pl ? `<i class="plus">+${pl}</i>` : '');
  }
  const fl = q => {
      const t = GUNS[q].ammo;
      return t && got[t] && now < got[t].until;
    },
    nw = q => HUDF.newGun && HUDF.newGun.g === q && now < HUDF.newGun.until;
  const ck = GS.P.owned.map(q => q + (hasAmmo(q) ? 1 : 0) + (fl(q) ? 'g' : '') + (nw(q) ? 'n' : '')).join() + GS.P.gun;
  if (hc.chips !== ck) {
    hc.chips = ck;
    $('gunChips').innerHTML = GS.P.owned
      .map(
        (q, i) =>
          `<span class="${GS.P.gun === q ? 'on' : ''}${hasAmmo(q) ? '' : ' empty'}${fl(q) ? ' got' : ''}${nw(q) ? ' new' : ''}" title="${GUNS[q].name}">${i + 1}</span>`
      )
      .join('');
  }
}
const told = () => !!GS.RUN.nextSig && GS.RUN.nextSig.s === 'horde';
export function updateHud() {
  if (GS.streakT > 0 && GS.streakCur) placeStreak();
  hudFade();
  gunPanel();
  {
    const bb = $('bossBox');
    if (!bb.hidden) {
      const wb = hudRects().find(q => q.id === 'wavePlate');
      if (wb) {
        const t = Math.round(wb.b + 6) + 'px';
        if (bb.style.top !== t) {
          bb.style.top = t;
          HUDF.t = 0;
        }
      }
    }
  }
  const r = Math.max(0, GS.P.hp) / S.maxHp;
  setB('hpFill', r);
  $('hpBar').classList.toggle('low', r < 0.3);
  setT('hpTxt', `${Math.ceil(Math.max(0, GS.P.hp))} / ${Math.round(S.maxHp)}`);
  setT('waveTxt', GS.RUN.hm ? `Horde ${Math.max(1, GS.wave)}` : `Night ${Math.max(1, GS.wave)} / ${FINAL_NIGHT}`);
  setT('objTxt', objText());
  if (hc.objHot !== genHot()) {
    hc.objHot = genHot();
    $('objTxt').classList.toggle('hot', hc.objHot);
  } // the job's generator, with something at it
  const left = GS.queue.length + GS.enemies.length,
    sg = GS.RUN.sg,
    quiet = sg && sg.lull > 0 && GS.enemies.filter(e => !e.dead && !e.dormant).length <= 3;
  // the dawn countdown has its own line: the seconds big, Enter as a key, and what's coming on a line of its own
  const dawnCd =
    !!GS.wave &&
    !(GS.evac && !GS.evac.leave) &&
    !(GS.RUN.jobPend && GS.nightDone) &&
    !(GS.P && GS.P.ride === 'truck') &&
    !(GS.RUN.moveOut && GS.nightDone) &&
    GS.nightDone &&
    !left &&
    GS.interT > 0 &&
    !(GS.crates.some(c => c.dawn && !c.open) && GS.interT <= 4.05 && (GS.RUN.dawnX || 0) < 14) &&
    !(storyWait() && GS.interT <= 4.05);
  if (hc.dawnCd !== dawnCd) {
    hc.dawnCd = dawnCd;
    $('dawnLine').hidden = !dawnCd;
    $('waveSub').hidden = dawnCd;
  }
  if (dawnCd) {
    const sec = Math.ceil(GS.interT);
    setT('dawnN', `Night ${GS.wave + 1} in`);
    if (hc.dawnS !== sec) {
      const el = $('dawnS');
      el.textContent = sec;
      el.classList.remove('tick');
      void el.offsetWidth;
      el.classList.add('tick'); // each second lands
      el.classList.toggle('soon', sec <= 3);
      hc.dawnS = sec;
    }
    setT(
      'dawnWhat',
      told() ? SIG[GS.RUN.nextSig.s] : '' // what tomorrow holds stays a surprise, but a horde (you're given traps to lay for it)
    );
  }
  setT(
    'waveSub',
    !GS.wave
      ? 'Get ready'
      : GS.evac && !GS.evac.leave
        ? GS.evac.ride
          ? 'Flying home'
          : 'Go to the helicopter'
        : GS.RUN.jobPend && GS.nightDone
          ? 'The convoy is calling…'
          : GS.P && GS.P.ride === 'truck'
            ? 'You are on the gun · hold click to fire'
            : GS.RUN.moveOut && GS.nightDone
              ? GS.RUN.moveOut === 'foot'
                ? GS.roadOut
                  ? 'Walk to the marker on the road'
                  : 'Time to move on'
                : GS.truck && GS.truck.parked && !GS.truck.gone
                  ? 'Get in at the back of the truck'
                  : GS.truck && GS.truck.dry && !GS.truck.gone
                    ? !GS.truck.garage.open
                      ? `Go to the garage · fuel ${GS.truck.fuel} / ${GS.truck.cans.length}`
                      : GS.truck.fuel < GS.truck.cans.length
                        ? `Find fuel for the truck · ${GS.truck.fuel} / ${GS.truck.cans.length}`
                        : GS.truck.pourer
                          ? `${GS.truck.pourer.nm} is filling the tank · keep the dead away`
                          : GS.truck.pourBy
                            ? `${GS.truck.pourBy.nm} goes to fill the tank · keep the dead away`
                            : 'Stand by the truck to fill the tank'
                    : GS.truck && GS.truck.garage && !GS.truck.gone
                      ? 'The truck is starting'
                      : !GS.truck && GARAGE && !GARAGE.open
                        ? 'There is a truck in a garage here'
                        : 'A truck is on its way'
              : GS.nightDone && !left && GS.interT > 0
                ? GS.crates.some(c => c.dawn && !c.open) && GS.interT <= 4.05 && (GS.RUN.dawnX || 0) < 14
                  ? `Open the supply crate · ${ENTER()} starts night ${GS.wave + 1}`
                  : storyWait() && GS.interT <= 4.05
                    ? `Listen to the radio · ${ENTER()} starts night ${GS.wave + 1}`
                    : `Night ${GS.wave + 1} in ${Math.ceil(GS.interT)}${told() ? ' · ' + SIG[GS.RUN.nextSig.s] : ''} · ${ENTER()} to start now`
                : GS.horde && !GS.horde.done && !GS.horde.finale && GS.horde.startT > 1 && GS.nightLive
                  ? `Horde in ${Math.ceil(GS.horde.startT)} s · ${ENTER()} to start it now`
                  : quiet
                    ? 'Quiet for now'
                    : GS.RUN.tut
                      ? 'Training'
                      : left
                        ? `${left} ${left === 1 ? 'zombie' : 'zombies'} left`
                        : GS.obj && !GS.obj.done
                          ? 'Finish the job before dawn'
                          : 'Almost dawn'
  );
  {
    const w = GS.ev && !GS.nightDone && !GS.evac ? GS.ev : null;
    if (hc.wx !== w) {
      hc.wx = w;
      const t = $('wxTag');
      t.hidden = !w;
      if (w) {
        t.textContent = EV_NAME[w];
        t.className = 'wx ' + w;
      }
      HUDF.t = 0;
    }
  } // the weather, as a small tag
  setT('scoreTxt', GS.score.toLocaleString());
  {
    // the chain, big: how many in a row, the score multiplier it's worth, and a bar running down to when it breaks
    const c = GS.combo,
      el = $('chain'),
      on = c >= 3;
    if (hc.cOn !== on) {
      hc.cOn = on;
      el.classList.toggle('on', on);
      hc.cN = -1;
    }
    if (on) {
      if (hc.cN !== c) {
        hc.cN = c;
        const mult = 1 + Math.min(4, Math.floor(c / 10) * 0.5);
        el.innerHTML = `<b>${c}</b><span>in a row</span><em class="${mult > 1 ? 'up' : ''}">score ×${mult.toFixed(1)}</em><i></i>`;
        el.classList.remove('bump');
        void el.offsetWidth;
        el.classList.add('bump');
      }
      el.style.setProperty('--ct', Math.max(0, Math.min(1, GS.comboT / 2.4)).toFixed(3));
    }
  }
  {
    const gk = GS.P.owned.map(g => g + GS.P.mag[g]).join() + JSON.stringify(GS.P.ammo) + GS.P.gun + (GS.P.reload > 0);
    if (hc.guns !== gk) {
      hc.guns = gk;
      $('gunRow').innerHTML = GS.P.owned
        .map((g, i) => {
          const G = GUNS[g];
          return `<span class="${GS.P.gun === g ? 'on' : ''}${hasAmmo(g) ? '' : ' empty'}"><b>${i + 1}</b>${G.name}<em class="${GS.P.reload > 0 && GS.P.gun === g ? 'rl' : ''}">${GS.P.mag[g] + ' / ' + (G.ammo ? GS.P.ammo[G.ammo] : '∞')}</em></span>`;
        })
        .join('');
    }
  }
  {
    const k = GS.buddies
      .map(b => b.nm + b.tr + (b.down > 0 ? 'd' + Math.ceil(b.down) : Math.round((b.hp / b.max) * 20)))
      .join();
    if (hc.squad !== k) {
      hc.squad = k;
      $('squad').innerHTML = GS.buddies
        .map(b => {
          const f = b.down > 0 ? b.down / (b.downMax || 12) : b.hp / b.max;
          return `<div class="sq${b.down > 0 ? ' dn' : f < 0.5 ? ' hurt' : ''}"><span><b>${b.nm || 'Backup'}</b> · ${b.down > 0 ? `down ${Math.ceil(b.down)} s` : TRAITS[b.tr] ? TRAITS[b.tr].name : ''}</span><div class="thin"><i style="transform:scaleX(${clamp(f, 0, 1).toFixed(2)})"></i></div></div>`;
        })
        .join('');
      HUDF.t = 0;
    }
  } // your people, by name
  setT('lv', `Level ${GS.level}`);
  {
    const bank = GS.xp >= GS.xpNeed && GS.state !== 'levelup' && !(GS.evac && GS.evac.ride) ? lvBank() : 0,
      lr = $('lvReady');
    setB('xpFill', bank ? lvRest() : GS.xp / GS.xpNeed); // past a banked level the bar keeps filling toward the next
    if (lr.hidden !== !bank) {
      lr.hidden = !bank;
      $('xpBar').classList.toggle('full', !!bank);
    }
    if (bank)
      setT(
        'lvReady',
        lvWait()
          ? `${bank > 1 ? bank + ' cards' : 'Cards'} at dawn · ${CARDS()} now`
          : bank > 1
            ? `${bank} level-ups · ${CARDS()}`
            : `Level up · ${CARDS()}`
      ); // in the fight they wait for dawn
  } // banked level-ups wait here until you open them, or a lull does
  setB('dashFill', 1 - GS.P.dashCd / S.dashCd);
  setB('shoveFill', 1 - (GS.P.shoveCd || 0) / shoveCd());
  $('dashBar').parentNode.classList.toggle('ready', !(GS.P.dashCd > 0)); // (ready: its name lit, and no bar to read)
  $('shoveBar').parentNode.classList.toggle('ready', !(GS.P.shoveCd > 0));
  {
    const sol = GS.RUN.hero === 'ranger' && !GS.P.ride,
      br = $('braceRow');
    if (br.hidden === sol) br.hidden = !sol;
    if (sol) {
      setB('braceFill', GS.P.brace || 0);
      br.classList.toggle('ready', GS.P.brace >= 1);
    }
  } // the Soldier's brace: fills while he stands still, gold when every shot counts for more
  boonHud(); // a bar for each game changer that's running (game/boons.js)
  {
    const sl = 'Shove · ' + kn('shove'),
      rl = 'Roll · ' + kn('roll');
    if (hc.shL !== sl) {
      hc.shL = sl;
      $('shoveLbl').textContent = sl;
    }
    if (hc.rlL !== rl) {
      hc.rlL = rl;
      $('rollLbl').textContent = rl;
    } // (the roll names its key too, as the others do)
  } // the label follows the key, if you rebind it
  setB('abFill', 1 - (GS.P.abT || 0) / abCd());
  {
    const rd = !(GS.P.abT > 0),
      lt = rd ? AB().name + ' · ' + kn('ability') : `${AB().name} · ${Math.ceil(GS.P.abT)} s`;
    if (hc.abL !== lt) {
      hc.abL = lt;
      $('abLbl').textContent = lt;
    }
    if (hc.abRd !== rd) {
      hc.abRd = rd;
      const r = $('abRow');
      r.classList.toggle('ready', rd);
      r.classList.remove('pulse');
      if (rd) {
        void r.offsetWidth;
        r.classList.add('pulse');
      }
    }
  }
  if (GS.boss && !GS.boss.dead) {
    setB('bossFill', GS.boss.hp / GS.boss.maxHp);
    setB('bossStg', (GS.boss.stg || 0) / (GS.boss.maxHp * 0.05));
    const ct = GS.boss.btype === 'chief' && !GS.boss.tankGone;
    if (hc.tankOn !== ct) {
      hc.tankOn = ct;
      $('tankWrap').hidden = $('tankLbl').hidden = !ct;
    }
    if (ct) setB('bossTank', GS.boss.tank / (GS.boss.maxHp * 0.1));
    const ht = ''; // (no how-to under its bar: the fight is to be read, not told)
    if ($('banner').classList.contains('show')) underBoss($('banner'));
    if (hc.bhint !== ht) {
      hc.bhint = ht;
      $('bossHint').textContent = ht;
    }
  }
}
