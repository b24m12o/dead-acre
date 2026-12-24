/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { levelUpOpened } from '../core/input.js';
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { TAU, rand } from '../core/util.js';
import { GUNS, GUN_DESC } from './arsenal.js';
import { sfx } from '../audio/sfx.js';
import { LV, S, addAmmo, giveGun, magSize } from './state.js';
import { KITS, kitPicks } from './kits.js';
import { hideCallouts, showStreak } from '../ui/callouts.js';
import { AB } from './abilities.js';
import { updateHint } from '../ui/settings-ui.js';
import { HLOOK } from '../render/draw-player.js';
import { NPC_TINTS, TRAITS, anyoneLeft, budSetup, makeSurvivor, rollBud, spotNear } from '../actors/backups.js';
import { FAVOURS } from './objectives.js';
import { chalDone, setGearLocks, statMax } from './challenges.js';
import { PERK_ICONS, perkIcon } from '../ui/perk-icons.js';
import { icon as gunIcon, iconId } from '../ui/icons.js';
import { need } from './run.js';
import { bark } from '../audio/barks.js';
const DMG_STEP = [1.38, 1.3, 1.22, 1.17],
  RATE_STEP = [1.25, 1.2, 1.15, 1.11]; // each rank of these two adds a little less than the last: strong early, no runaway late
export const UP = [
  {
    id: 'dmg',
    short: () => `+${Math.round((DMG_STEP[LV.dmg || 0] - 1) * 100)}% damage with every gun`,
    have: () =>
      `+${Math.round((DMG_STEP.slice(0, LV.dmg || 0).reduce((a, k) => a * k, 1) - 1) * 100)}% damage with every gun.`,
    cat: 'Gun mod',
    name: 'Hollow Points',
    desc: () => `+${Math.round((DMG_STEP[LV.dmg || 0] - 1) * 100)}% damage.`,
    max: 4,
    apply() {
      S.dmg *= DMG_STEP[(LV.dmg || 1) - 1];
    },
  },
  {
    id: 'rate',
    short: () => `Every gun fires ${Math.round((RATE_STEP[LV.rate || 0] - 1) * 100)}% faster`,
    have: () =>
      `Every gun fires ${Math.round((RATE_STEP.slice(0, LV.rate || 0).reduce((a, k) => a * k, 1) - 1) * 100)}% faster.`,
    cat: 'Gun mod',
    name: 'Light Trigger',
    desc: () => `+${Math.round((RATE_STEP[LV.rate || 0] - 1) * 100)}% fire rate.`,
    max: 4,
    apply() {
      S.rate *= RATE_STEP[(LV.rate || 1) - 1];
    },
  },
  {
    id: 'multi',
    short: 'Each trigger pull fires one more round',
    cat: 'Gun mod',
    name: 'Burst Fire',
    desc: 'Every trigger pull fires one more round right behind the first (40%, then 30%, then 25% damage). Shotguns load two more pellets.',
    max: 3,
    apply() {
      S.shots++;
    },
  },
  {
    id: 'pierce',
    short: 'Each round goes through one more zombie',
    cat: 'Gun mod',
    name: 'AP Rounds',
    desc: 'Shots punch through one more body.',
    max: 3,
    apply() {
      S.pierce++;
    },
  },
  {
    id: 'bounce',
    short: 'Rounds bounce off to hit another zombie',
    cat: 'Gun mod',
    name: 'Ricochet',
    desc: 'A round that stops in a zombie or hits a wall glances off toward the next zombie nearby. One more ricochet per level.',
    max: 3,
    apply() {
      S.bounce++;
    },
  },
  {
    id: 'frag',
    short: 'Hits also wound the zombies next to your target',
    cat: 'Gun mod',
    name: 'Frangible Rounds',
    desc: 'Rounds break apart on impact and wound the zombies next to your target.',
    max: 3,
    apply() {
      S.frag++;
    },
  },
  {
    id: 'crit',
    short: '+10% crit chance; crits do 2.5× damage',
    cat: 'Gun mod',
    name: 'Red Dot Sight',
    desc: '+10% critical chance. Crits hit for 2.5×.',
    max: 4,
    apply() {
      S.crit += 0.1;
    },
  },
  {
    id: 'arc',
    short: 'Your hits can set zombies on fire',
    cat: 'Gun mod',
    name: 'Incendiary Rounds',
    desc: 'Hits can set zombies on fire. Burning zombies spread it.',
    max: 3,
    apply() {
      S.arc++;
    },
  },
  {
    id: 'choke',
    short: 'Shotgun: tighter spread, reaches 25% further',
    cat: 'Gun mod',
    name: 'Tight Choke',
    desc: 'Shotgun: tighter spread and 25% more range.',
    max: 3,
    only: ['shotgun', 'auto'],
    apply() {
      S.spreadK *= 0.78;
      S.rangeK *= 1.25;
    },
  },
  {
    id: 'ambush',
    short: "+80% damage to zombies that haven't seen you",
    cat: 'Gun mod',
    name: 'Ambush',
    desc: '+80% damage to zombies that have not noticed you yet, are dazed or are down.',
    max: 1,
    apply() {
      S.ambush = 1;
    },
  },
  {
    id: 'reload',
    short: () => (LV.reload === 2 ? 'Reloads take half as long' : 'Reload 30% faster'),
    have: () => `Reloads ${['', '30% faster', '69% faster', 'take 30% of the time'][LV.reload || 0]}.`,
    cat: 'Gun mod',
    name: 'Fast Hands',
    desc: () => (LV.reload === 2 ? 'Reloads take half as long again.' : 'Reload 30% faster.'),
    max: 3,
    apply() {
      S.reloadK *= LV.reload === 3 ? 2 : 1.3; // the third rank: a speed loader, half the time again
    },
  },
  {
    id: 'mags',
    short: '35% bigger magazines, 25% more ammo carried',
    cat: 'Gun mod',
    name: 'Extended Mags',
    desc: '+35% magazine size, +25% ammo carried, and a box of ammo now.',
    max: 3,
    apply() {
      S.magK *= 1.35;
      S.ammoK *= 1.25;
      addAmmo(1);
    },
  },

  {
    id: 'buddy',
    short: 'A survivor joins you and fights beside you',
    cat: 'Gear',
    name: 'Backup',
    desc: 'A survivor joins you and covers you. Each one is a medic, marksman, scavenger or ex-cop.',
    max: 3,
    apply() {
      S.buddy++;
      const r = GS.RUN.nextBud || rollBud();
      GS.RUN.nextBud = null;
      const [bx, by] = spotNear(GS.P); // beside you, never inside the barricade you're standing by
      const b = Object.assign(makeSurvivor(bx, by), {
        a: rand(0, TAU),
        cd: 0,
        aim: 0,
        look: [0, 1, 2].filter(l => l !== (HLOOK[GS.RUN.hero] || 0))[GS.buddies.length % 2],
        tint: NPC_TINTS[GS.buddies.length % NPC_TINTS.length],
      });
      budSetup(b, r);
      GS.buddies.push(b);
      showStreak(`${r.nm} joins you`, `${TRAITS[r.tr].name} · ${TRAITS[r.tr].desc}`);
      GS.later.push({ t: 0.9, fn: () => bark(b, 'join') });
    },
  },
  {
    id: 'hull',
    short: '+25 max health, and heals you 40 now',
    cat: 'Body',
    name: 'Plate Carrier',
    desc: '+25 max health and heal 40 now.',
    have: () => `+${25 * (LV.hull || 0)} max health.`,
    max: 5,
    apply() {
      S.maxHp += 25;
      GS.P.hp = Math.min(S.maxHp, GS.P.hp + 40);
    },
  },
  {
    id: 'regen',
    short: 'Heals you 1.5 health every second',
    cat: 'Body',
    name: 'Field Medkit',
    desc: 'Heal 1.5 health every second.',
    max: 4,
    apply() {
      S.regen += 1.5;
    },
  },
  {
    id: 'leech',
    short: 'Every kill heals you 1 health',
    cat: 'Body',
    name: 'Adrenaline',
    desc: 'Each kill heals 1 health.',
    max: 3,
    apply() {
      S.leech++;
    },
  },
  {
    id: 'speed',
    short: 'You move 10% faster',
    cat: 'Body',
    name: 'Running Shoes',
    desc: '+10% move speed.',
    max: 4,
    apply() {
      S.speed *= 1.1;
    },
  },
  {
    id: 'abcd',
    short: () => `${AB().name} is ready again 25% sooner`,
    cat: 'Skill',
    get name() {
      return AB().cdName;
    },
    desc: () => `${AB().name} recharges 25% faster.`,
    max: 2,
    apply() {
      S.abCd *= 0.75;
    },
  },
  {
    id: 'abpow',
    short: () => AB().upShort,
    cat: 'Skill',
    get name() {
      return AB().upName;
    },
    desc: () => AB().up,
    max: 2,
    apply() {
      S.abLv++;
    },
  },
  {
    id: 'dash',
    short: 'Your roll is ready again 25% sooner',
    cat: 'Body',
    name: 'Cardio',
    desc: 'Dodge roll recharges 25% faster.',
    max: 3,
    apply() {
      S.dashCd *= 0.75;
    },
  },
  // the Field Manual: gear that only turns up in runs once a challenge has taught it to you (the challenges say which)
  {
    id: 'wind',
    short: 'Once a night, a hit that would nearly kill you leaves you on 30 health',
    cat: 'Body',
    name: 'Second Wind',
    lock: 'flawless3',
    desc: 'Once a night, the hit that would put you under a quarter of your health leaves you on 30 instead, untouchable for a moment.',
    max: 1,
    apply() {
      S.wind = 1;
    },
  },
  {
    id: 'scav',
    short: 'Zombies drop 30% more ammo',
    cat: 'Gear',
    name: 'Scavenger',
    lock: 'rescue5',
    desc: 'The dead drop 30% more ammo, and every box you pick up brings a few rounds for the gun in your hands.',
    max: 1,
    apply() {
      S.scav = 1;
    },
  },
  // ---- each of the three has two picks of their own, building on what only they can do (arsenal.js HERO_TRAIT) ----
  {
    id: 'dugin',
    hero: 'ranger',
    short: () =>
      LV.dugin ? 'Braced shots hit 10% harder again' : 'Brace twice as fast, and braced shots hit 10% harder',
    cat: 'Soldier',
    name: 'Dug In',
    desc: () =>
      LV.dugin
        ? 'Braced (standing still), every shot hits a further 10% harder.'
        : 'You are braced a quarter of a second after you stop, not half, and every braced shot hits 10% harder.',
    have: () => `Braced shots hit +${20 + 10 * (LV.dugin || 0)}% in all.`,
    max: 3,
    apply() {},
  },
  // Ruiz and Boone's own: offered only while that one is at your side (actors/backups.js)
  {
    id: 'riotline',
    buddy: 'deputy',
    short: "Ruiz's riot shove comes back sooner and reaches further",
    cat: 'Deputy',
    name: 'Riot Line',
    desc: 'Ruiz shoves again 30% sooner, reaches 25% further, and throws back one of them on him alone.',
    have: () =>
      `Ruiz's shove: every ${(3.5 * 0.7 ** (LV.riotline || 0)).toFixed(1)} s, +${25 * (LV.riotline || 0)}% reach.`,
    max: 2,
    apply() {},
  },
  {
    id: 'grit',
    buddy: 'deputy',
    short: 'Each zombie Ruiz shoves gives you both back health',
    cat: 'Deputy',
    name: 'Grit',
    desc: 'Every zombie Ruiz shoves gives him back 6 health and you 2.',
    have: () => `Each zombie Ruiz shoves: +${6 * (LV.grit || 0)} for him, +${2 * (LV.grit || 0)} for you.`,
    max: 2,
    apply() {},
  },
  {
    id: 'rollhot',
    buddy: 'slinger',
    short: 'Boone fans the hammer 20% faster',
    cat: 'Gunslinger',
    name: 'Fan the Hammer',
    desc: 'Boone fires his revolver 20% faster, and reloads it 30% quicker.',
    have: () => `Boone fires +${20 * (LV.rollhot || 0)}% faster.`,
    max: 2,
    apply() {},
  },
  {
    id: 'sleight',
    buddy: 'slinger',
    short: "Boone's rounds go through one more and hit 20% harder",
    cat: 'Gunslinger',
    name: 'Through and Through',
    desc: "Boone's rounds go through one more of them, and hit 20% harder.",
    max: 1,
    apply() {},
  },
];
export const EVOS = [
  // the guns' own combos: a gun from a case plus the gear that suits it
  {
    id: 'dtap',
    short: 'The first shot after every reload fires twice',
    name: 'Double Tap',
    need: { crit: 2, rate: 1 },
    when: () => GS.P && GS.P.owned.some(g => g !== 'pistol'), // once there's more than the pistol to put it in
    desc: 'The first shot from a fresh magazine is two: a second round follows right behind the first. Any gun.',
    apply() {
      S.evo.dtap = 1;
    },
  },
  {
    id: 'hose',
    short: 'SMG: 30% bigger magazines, rounds bounce once more',
    name: 'Bullet Hose',
    need: { gun_smg: 1, bounce: 1 },
    desc: 'SMG magazines hold 30% more and every round ricochets once more.',
    apply() {
      S.evo.hose = 1;
      if (GS.P && GS.P.owned.includes('smg')) GS.P.mag.smg = magSize('smg');
    },
  },
  {
    id: 'marks',
    short: 'Assault rifle stays steady on the move, +15% crit chance',
    name: 'Marksman',
    need: { gun_rifle: 1, pierce: 2 },
    desc: 'The assault rifle is always braced, even on the move, and gets +15% critical chance.',
    apply() {
      S.evo.marks = 1;
    },
  },
  {
    id: 'oneshot',
    short: "Hunting rifle always crits zombies that haven't seen you",
    name: 'One Shot',
    need: { gun_hunter: 1, ambush: 1 },
    desc: "Hunting rifle rounds always crit on the dead that haven't seen you, are dazed or are down.",
    apply() {
      S.evo.oneshot = 1;
    },
  },
  {
    id: 'cowboy',
    short: 'The lever-action reloads twice as fast',
    name: 'Cowboy Reload',
    need: { gun_lever: 1, reload: 2 },
    desc: 'The lever-action loads twice as fast.',
    apply() {
      S.evo.cowboy = 1;
    },
  },
  {
    id: 'walkfire',
    short: "Machine gun: you don't slow down while firing, 15% faster",
    name: 'Walking Fire',
    need: { gun_lmg: 1, mags: 2 },
    desc: 'The machine gun no longer slows you while it fires, and fires 15% faster.',
    apply() {
      S.evo.walkfire = 1;
    },
  },
  {
    id: 'airburst',
    short: 'Grenade blasts are 40% wider',
    name: 'Airburst',
    need: { gun_launcher: 1, frag: 1 },
    desc: 'Grenades burst 40% wider.',
    apply() {
      S.evo.airburst = 1;
    },
  },
  {
    id: 'tempest',
    short: 'Every hit sets zombies on fire, and it burns twice as long',
    name: "Dragon's Breath",
    lock: 'boss1',
    need: { arc: 2, frag: 2 },
    desc: 'Every hit sets zombies on fire, and the fire burns twice as long.',
    apply() {
      S.evo.tempest = 1;
    },
  },
  {
    id: 'swarm',
    short: 'Your backup fires twice as fast',
    name: 'Fire Team',
    need: { buddy: 2, reload: 2 },
    desc: 'Your backup fires twice as fast: drilled, and never caught reloading.',
    apply() {
      S.buddyCd = 0.27;
    },
  },
  {
    id: 'storm',
    short: 'Shotguns do 20% more damage and knock zombies far back',
    name: 'Buck and Ball',
    need: { choke: 2, multi: 2 },
    desc: 'Shotguns hit 20% harder and knock zombies much further.',
    apply() {
      S.dmg *= 1.2;
      S.evo.kb = 1;
    },
  },
];
GS.picks = [];
// the guns a card for one gun is worth offering for: the one in your hands, and the one you've fired most of late
// (surges.js halves the count every night). A shotgun from the first case that rides in the wheel isn't one
export function yourGuns() {
  const P = GS.P;
  if (!P) return [S.weapon];
  const F = (GS.RUN && GS.RUN.fired) || {},
    top = P.owned.filter(g => g !== P.temp && F[g] > 0).sort((a, b) => F[b] - F[a])[0];
  return [P.gun === P.temp ? P.lastGun : P.gun, top].filter(Boolean);
}
// a combo that could come now: taught, its gun one of yours, and anything else it waits on
const evoOpen = (v, mine) =>
  (!v.lock || chalDone(v.lock)) &&
  (!v.when || v.when()) &&
  Object.keys(v.need).every(k => !k.startsWith('gun_') || mine.includes(k.slice(4)));
// someone on their way to joining you: a rescue taken on for tonight, or under way
const bringing = () => {
  const j = GS.RUN && GS.RUN.job && GS.RUN.job.t,
    o = GS.obj;
  return j === 'rescue' || j === 'hale' || !!(o && o.type === 'rescue' && !o.done);
};
export function upgradePool() {
  const w = S.weapon,
    pool = UP.filter(
      u =>
        (!u.lock || chalDone(u.lock)) &&
        (LV[u.id] || 0) < u.max &&
        !(u.hero && !(GS.RUN && GS.RUN.hero === u.hero)) && // the hero's own picks (below): nobody else is offered them
        !(u.buddy && !GS.buddies.some(b => b.tr === u.buddy && b.hp > 0)) && // Ruiz's and Boone's, while they're with you
        !(u.id === 'buddy' && (GS.buddies.length + (bringing() ? 1 : 0) >= 3 || !anyoneLeft())) && // the last place is taken, or about to be; or there's nobody left out there to come
        !(u.not && u.not.includes(w)) &&
        !(u.only && !yourGuns().some(g => u.only.includes(g)))
    );
  return pool;
}
function rollPicks() {
  const pool = upgradePool();
  GS.picks = [];
  const mine = yourGuns(),
    evo = EVOS.find(v => !LV[v.id] && evoOpen(v, mine) && Object.entries(v.need).every(([k, n]) => (LV[k] || 0) >= n));
  if (evo) GS.picks.push(Object.assign({ evo: true, cat: 'Combo', max: 1 }, evo));
  const wt = u => {
    let w = 1;
    const lv = LV[u.id] || 0;
    if (lv > 0) w *= 1.5; // you started down this road
    if (
      EVOS.some(
        v =>
          !LV[v.id] &&
          evoOpen(v, mine) &&
          v.need[u.id] &&
          lv < v.need[u.id] &&
          Object.entries(v.need).some(([k, m]) => k !== u.id && (LV[k] || 0) > 0)
      )
    )
      w *= 1.7; // half a combo already in hand
    if (u.id === 'buddy' && !GS.buddies.length && GS.wave >= 4) w *= 1.3;
    return w;
  };
  while (GS.picks.length < 3 && pool.length) {
    const tot = pool.reduce((a, u) => a + wt(u), 0);
    let r = Math.random() * tot,
      k = 0;
    for (; k < pool.length - 1; k++) {
      r -= wt(pool[k]);
      if (r <= 0) break;
    }
    GS.picks.push(pool.splice(k, 1)[0]);
  }
}
// a pick's icon, as a fresh canvas (the drawn ones are cached and shared, and a canvas can only sit in one place)
export function pickIcon(u, s) {
  const col = u.evo ? '#ffd87a' : '#f2ead8',
    g = u.gun || (u.kit && KITS[u.kit] && KITS[u.kit].gun);
  let src = null;
  if (u.id === 'abcd' || u.id === 'abpow') src = perkIcon(AB().ico, s, col, u.id === 'abcd' ? 'cd' : 'up');
  else if (PERK_ICONS.includes(u.id)) src = perkIcon(u.id, s, col);
  else if (g) src = gunIcon(iconId(g), s * 2.2, s * 0.88, col);
  if (!src) return null;
  const cv = document.createElement('canvas');
  cv.width = src.width;
  cv.height = src.height;
  cv.getContext('2d').drawImage(src, 0, 0);
  cv.style.width = src.width / Math.min(2, window.devicePixelRatio || 1) + 'px';
  cv.style.height = src.height / Math.min(2, window.devicePixelRatio || 1) + 'px';
  return cv;
}
const txt = v => (typeof v === 'function' ? v() : v);
// what kind of card it is, for the painted end of its tag (style.css): something for your guns, for your body, kit and
// skills, or your hero's own
const cardKind = u =>
  u.evo
    ? 'combo'
    : u.gun || u.kit || u.cat === 'Gun mod'
      ? 'gun'
      : u.cat === 'Body'
        ? 'body'
        : u.hero
          ? 'hero'
          : 'gear';
export function renderPicks() {
  const box = $('cards');
  box.innerHTML = '';
  box.classList.toggle('two', GS.picks.length <= 2); // the weapon case shows its pair centred
  GS.picks.forEach((u, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'card' + (u.evo ? ' evo' : '');
    b.id = 'card' + i;
    if (!u.job) b.dataset.kind = cardKind(u);
    const lv = LV[u.id] || 0;
    const ds = txt(u.short) || txt(u.desc), // the one line; the full text is on hover and in the Pause screen
      cb = EVOS.find(v => !LV[v.id] && v.need[u.id] && (LV[u.id] || 0) < v.need[u.id] && evoOpen(v, yourGuns())); // say which combo this card builds toward
    if (u.job) {
      b.className = 'card job' + (u.job === 'low' ? ' low' : '') + (FAVOURS.includes(u.job) ? ' fav' : '');
      b.innerHTML = `<span class="k"><span>${i + 1} · ${u.cat}</span><em>${u.risk}</em></span><span class="nm">${u.name}</span><span class="ds">${u.desc}</span><span class="need pay">Pays · ${u.pay}</span>`;
    } else
      b.innerHTML = `<span class="k"><span>${i + 1} · ${u.cat}</span><em>${u.evo ? 'Ready' : lv ? `Rank ${lv + 1}/${u.max}` : 'New'}</em></span><span class="hd"><i class="ico"></i><span class="nm">${u.name}</span></span>${
        u.evo
          ? `<span class="need">${Object.keys(u.need)
              .map(k => (k.startsWith('gun_') ? GUNS[k.slice(4)] : UP.find(x => x.id === k) || { name: k }).name)
              .join(' + ')}</span>`
          : ''
      }<span class="ds">${ds}</span>${!u.evo && cb ? `<span class="need combo"><i class="ci"></i>Combo part · ${cb.name}</span>` : ''}${u.gun ? '' : `<span class="pips">${Array.from({ length: u.max }, (_, k) => `<i class="${k < lv ? 'on' : k === lv && !u.evo ? 'next' : u.evo ? 'on' : ''}"></i>`).join('')}</span>`}`;
    if (!u.job) {
      const ic = pickIcon(u, u.gun || u.kit ? 30 : 52),
        slot = b.querySelector('.ico');
      if (ic) slot.appendChild(ic);
      else slot.remove();
      const ci = b.querySelector('.ci');
      if (ci) {
        const c2 = pickIcon(Object.assign({ evo: true }, cb), 16);
        if (c2) ci.appendChild(c2);
      } // the combo it builds toward, in gold
      if (u.short) b.title = txt(u.desc);
    }
    b.style.setProperty('--tilt', `${[-1.4, 0.5, 1.3][i % 3] + rand(-0.4, 0.4)}deg`); // dealt by hand: never quite square
    b.addEventListener('click', () => choose(i));
    b.addEventListener('mouseenter', () => {
      markSel();
      if (!$('levelup').classList.contains('arming')) b.focus({ preventScroll: true }); // one card lifted at a time: the one you point at is the one Enter takes
    });
    box.appendChild(b);
  });
  const lu = $('levelup');
  clearTimeout(closeT);
  lu.classList.remove('picked');
  lu.classList.remove('deal');
  void lu.offsetWidth;
  lu.classList.add('deal'); // dealt in, one by one (style.css)
  $('rerollBtn').textContent = `Reroll · ${GS.rerolls} left`;
  $('rerollBtn').hidden = GS.rerolls <= 0;
  $('laterBtn').hidden = GS.pickSource !== 'level';
  updateHint();
  markSel();
}
// how many level-ups are banked
export function lvBank() {
  let x = GS.xp,
    nd = GS.xpNeed,
    n = 0;
  while (x >= nd && n < 9) {
    x -= nd;
    n++;
    nd = need(GS.level + n);
  }
  return n;
}
// how far the bar is toward the level after the banked ones
export function lvRest() {
  let x = GS.xp,
    nd = GS.xpNeed,
    n = 0;
  while (x >= nd && n < 9) {
    x -= nd;
    n++;
    nd = need(GS.level + n);
  }
  return Math.min(1, x / nd);
}
// while the night is being fought, the cards wait for dawn: no card ever stops a fight on its own (Tab still opens them
// if you want them now). Not in boss practice, which has no dawn
// (the first of all is an exception: it comes up in the first lull of the first night, so you learn what they are early)
export const lvWait = () =>
  !!GS.nightLive && !GS.nightDone && !GS.RUN.practice && !(GS.wave === 1 && GS.level === 1 && !GS.RUN.hm);
// never in the chopper, at a boss's entrance or in the tutorial's scripted bits
export const lvCan = () =>
  GS.state === 'play' &&
  GS.xp >= GS.xpNeed &&
  !(GS.P && GS.P.ride) &&
  !(GS.evac && GS.evac.ride) &&
  !GS.bossDue &&
  !(GS.RUN.practice && (!GS.boss || GS.boss.dead));
export function openLevel() {
  if (!lvCan()) return false;
  offerUpgrades('level');
  return true;
}
// a level is only spent when a card is taken
export function spendLevel() {
  GS.xp -= GS.xpNeed;
  GS.level++;
  GS.xpNeed = need(GS.level);
  GS.lvReady = 0;
  statMax('maxLevel', GS.level);
}
export function offerUpgrades(source = 'level') {
  const fits = u =>
    (u.evo ? !LV[u.id] : (LV[u.id] || 0) < u.max) && // a held card that's maxed out since (a Siege survivor, say) can't come back
    !(u.buddy && !GS.buddies.some(b => b.tr === u.buddy && b.hp > 0)); // nor Ruiz's or Boone's, once they're gone
  if (source === 'level' && GS.heldPicks && GS.heldPicks.length && GS.heldPicks.every(fits)) GS.picks = GS.heldPicks;
  else rollPicks(); // cards put off with Later come back the same: no free reroll
  if (source === 'level') GS.heldPicks = null; // a supply crate or the Go Bag leaves them where they are
  if (!GS.picks.length) {
    if (source === 'level') spendLevel();
    GS.P.hp = S.maxHp;
    S.dmg *= 1.1;
    return;
  }
  GS.pickSource = source;
  renderPicks();
  const bank = source === 'level' ? lvBank() : 0;
  $('luEye').textContent =
    source === 'boss'
      ? `Boss crate · pick ${GS.cratePicksN - GS.cratePicks + 1} of ${GS.cratePicksN}`
      : source === 'crate'
        ? 'Supply crate · free gear'
        : source === 'route'
          ? 'Army checkpoint · free gear'
          : source === 'start'
            ? 'Go bag'
            : `Level ${GS.level + 1}${bank > 1 ? ` · ${bank - 1} more after this` : ''}`;
  $('luTitle').textContent =
    source === 'crate' || source === 'boss'
      ? 'Crate unpacked'
      : source === 'route'
        ? 'Their kit, your pick'
        : 'Pick your gear';
  hideCallouts();
  GS.state = 'levelup';
  levelUpOpened();
  $('levelup').hidden = false;
  sfx.level();
  GS.luOpenT = performance.now() + 650;
  $('levelup').classList.add('arming');
  setTimeout(() => {
    $('levelup').classList.remove('arming');
    // the first card in focus, so Enter or Space takes it without an arrow press first (nothing was)
    const c = document.querySelector('#cards .card');
    if (GS.state === 'levelup' && c && !document.activeElement?.closest?.('#levelup')) c.focus({ preventScroll: true });
  }, 650); // a beat before anything counts, so a key or button held in the fight can't pick for you
}
GS.luOpenT = 0;
export function offerGuns(gs) {
  // the weapon case: two guns on the pick screen, take one
  const fav = { ranger: 'rifle', breacher: 'shotgun', grenadier: 'smg' }[GS.RUN.hero];
  GS.picks = gs.map(g => ({
    id: 'gun_' + g,
    gun: g,
    cat:
      (g === fav ? 'Your speciality · ' : '') +
      (GUNS[g].ammo
        ? { shells: 'Shells', light: 'Light ammo', rifle: 'Rifle ammo', heavy: 'Heavy ammo', gren: 'Grenades' }[
            GUNS[g].ammo
          ]
        : 'Gun'),
    name: GUNS[g].name,
    desc: (GUN_DESC[g] || '').replace(/ Uses [a-z ]+\.$/, ''),
    max: 1,
    apply() {
      giveGun(g);
      GS.RUN.declined = (GS.RUN.declined || []).concat(gs.filter(x => x !== g));
    },
  }));
  GS.pickSource = 'weapon';
  renderPicks();
  $('rerollBtn').hidden = true;
  $('laterBtn').hidden = true;
  updateHint();
  $('luEye').textContent = gs.length > 1 ? 'Weapon case · the other goes back for good' : 'Weapon case';
  $('luTitle').textContent = 'Take one gun';
  hideCallouts();
  GS.state = 'levelup';
  levelUpOpened();
  $('levelup').hidden = false;
  sfx.pump();
  GS.luOpenT = performance.now() + 650;
  $('levelup').classList.add('arming');
  setTimeout(() => $('levelup').classList.remove('arming'), 650);
}
export function offerKits(ids) {
  // a kit case: parts and loads for two of the guns you carry, take one
  GS.picks = kitPicks(ids, g => {
    if (GS.P && GS.P.owned.includes(g)) GS.P.mag[g] = Math.max(GS.P.mag[g] || 0, magSize(g));
    sfx.pump();
  });
  GS.pickSource = 'weapon';
  renderPicks();
  $('rerollBtn').hidden = true;
  $('laterBtn').hidden = true;
  updateHint();
  $('luEye').textContent = 'Weapon case · gun kits';
  $('luTitle').textContent = 'Fit one';
  hideCallouts();
  GS.state = 'levelup';
  levelUpOpened();
  $('levelup').hidden = false;
  sfx.pump();
  GS.luOpenT = performance.now() + 650;
  $('levelup').classList.add('arming');
  setTimeout(() => $('levelup').classList.remove('arming'), 650);
}
// Tab or the Later button: the cards go back in the bank, as they were, and come up again when you press Tab or the
// next fight is over
export function pickLater() {
  if (GS.state !== 'levelup' || GS.pickSource !== 'level' || performance.now() < GS.luOpenT) return;
  GS.heldPicks = GS.picks.slice();
  GS.lvSnooze = true;
  $('levelup').hidden = true;
  GS.state = 'play'; // no grace time on the way out: you opened the cards yourself
}
export function doReroll() {
  if (
    GS.state !== 'levelup' ||
    GS.rerolls <= 0 ||
    performance.now() < GS.luOpenT ||
    GS.pickSource === 'weapon' ||
    GS.pickSource === 'job'
  )
    return;
  GS.rerolls--;
  rollPicks();
  renderPicks();
  sfx.ting();
}
function markSel() {
  GS.picks.forEach((_, i) => {
    const c = $('card' + i);
    if (c) c.classList.remove('sel');
  });
}
export function choose(i) {
  if (GS.state !== 'levelup' || !GS.picks[i] || performance.now() < GS.luOpenT) return;
  const u = GS.picks[i],
    lvl = GS.pickSource === 'level';
  if (lvl) spendLevel();
  if (!u.job) LV[u.id] = (LV[u.id] || 0) + 1;
  u.apply();
  closeCards(i);
  GS.state = 'play';
  GS.P.inv = Math.max(GS.P.inv, 0.6);
  renderMods();
  if (u.evo) {
    showStreak(u.name, 'Combo ready');
    sfx.elite();
  }
  if (lvl && lvCan())
    openLevel(); // more banked: the next set straight away, one stop for all of them
  else if (GS.pickSource === 'boss' && --GS.cratePicks > 0) offerUpgrades('boss'); // a boss's crate: the next pick straight away
}
// the cards go in a fifth of a second: the one you took lifts and brightens as the rest drop away and all fade. The
// game is already going underneath (nothing waits on this), and a next set of banked cards cuts it short
let closeT = 0;
function closeCards(i) {
  const lu = $('levelup'),
    c = $('card' + i);
  clearTimeout(closeT);
  if (!c || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    lu.hidden = true;
    return;
  }
  lu.classList.add('picked');
  c.classList.add('took');
  closeT = setTimeout(() => {
    lu.classList.remove('picked');
    if (GS.state !== 'levelup') lu.hidden = true;
  }, 220);
}
export function renderMods() {
  // the Pause screen: every pick so far, its icon, its rank and the full text of what it does
  const box = $('mods'),
    list = [...EVOS.filter(u => LV[u.id]).map(u => Object.assign({ evo: true }, u)), ...UP.filter(u => LV[u.id])];
  box.innerHTML = '';
  if (!list.length) {
    box.innerHTML = '<span class="none">Nothing picked up yet</span>';
    return;
  }
  for (const u of list) {
    const r = document.createElement('div');
    r.className = 'mod' + (u.evo ? ' evo' : '');
    r.innerHTML = `<i></i><b>${u.name}${u.evo || u.max <= 1 ? '' : ` <em>${LV[u.id]}/${u.max}</em>`}</b><span>${txt(u.have) || txt(u.desc)}</span>`; // what you have now, not the next rank
    const ic = pickIcon(u, 30);
    if (ic) r.firstChild.appendChild(ic);
    box.appendChild(r);
  }
}
setGearLocks(id => [...UP, ...EVOS].filter(u => u.lock === id).map(u => u.name)); // the challenge cards show the gear they teach
