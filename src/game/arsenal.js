/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { GS } from '../core/gs.js';
import { GK } from '../core/scale.js';
export const HEROES = {
  ranger: {
    name: 'Soldier',
    weapon: 'rifles',
    spec: 'rifle',
    desc: 'Guardsman cut off from the convoy. Every rifle hits 20% harder. Steady aim: stand still for half a second, and every shot hits 20% harder and goes through one more zombie.',
    hp: 100,
    speed: 260,
    cost: 0,
    dot: '#6a7448',
  },
  breacher: {
    name: 'Deputy',
    weapon: 'shotguns',
    spec: 'shotgun',
    desc: "Precinct 9's last deputy, the toughest of the three. Shotguns fire an extra pellet and hit 20% harder. Riot training: the shove comes back 40% sooner and hits three times as hard.",
    hp: 135,
    speed: 245,
    cost: 250,
    dot: '#3a5a8a',
  },
  grenadier: {
    name: 'Gunslinger',
    weapon: 'revolver & SMG',
    spec: 'pistol',
    desc: 'Drifter who rode in on Route 9 with a six-shot revolver, the fastest of the three. Revolver and SMG fire faster, hit 25% harder and pierce. A roll reloads them.',
    hp: 95,
    speed: 278,
    cost: 400,
    dot: '#c0392b',
  },
};
// what each of the three does that the others can't (beyond the guns they favour and the abilities they carry):
// the Soldier braces, the Deputy shoves like a riot line, the Gunslinger reloads on the roll
export const HERO_TRAIT = {
  brace: { time: 0.5, still: 45 * GK, dmg: 1.2, pierce: 1, spread: 0.6 }, // Soldier: seconds standing still (under `still` px/s) to brace
  riot: { cd: 0.6, dmg: 3 }, // Deputy: the shove's cooldown and damage, times these
  rollLoad: true, // Gunslinger: a roll reloads the revolver and SMG
};
export const GUNS = {
  pistol: {
    name: 'Pistol',
    reg: 'h_pistol',
    fam: 'pistol',
    ammo: null,
    dmg: 15,
    rate: 4.2,
    spread: 0.025,
    speed: 1150,
    life: 0.6,
    muzzle: 40,
    kick: 4,
    mag: 12,
    reload: 1.0,
    snd: 'pistol',
    shell: 0.8,
  },
  shotgun: {
    name: 'Pump Shotgun',
    reg: 'h_shotgun',
    fam: 'shotgun',
    ammo: 'shells',
    dmg: 16, // (buckshot is for when they're on you: up close it beats every rifle, past a few metres it does nothing)
    rate: 1.35,
    pellets: 8,
    spread: 0.36,
    speed: 900,
    life: 0.48,
    muzzle: 64,
    kick: 11,
    mag: 6,
    reload: 0.42,
    perShell: true,
    pierce: 1, // through the first body into the one behind
    fall: 0.65,
    give: 24,
    snd: 'shotgun',
    shell: 1.5,
  },
  smg: {
    name: 'SMG',
    reg: 'h_smg',
    fam: 'pistol',
    ammo: 'light',
    dmg: 10, // (the gun to run with: on the move the assault rifle has nothing over it)
    rate: 13,
    spread: 0.09,
    speed: 1050,
    life: 0.5,
    muzzle: 46,
    kick: 3,
    mag: 32,
    reload: 1.3,
    give: 160,
    snd: 'smg',
    shell: 0.8,
  },
  rifle: {
    name: 'Assault Rifle',
    reg: 'h_gun',
    fam: 'rifle',
    ammo: 'rifle',
    dmg: 13,
    rate: 8.5,
    spread: 0.045,
    speed: 1200,
    life: 0.7,
    muzzle: 66,
    kick: 5,
    mag: 30,
    reload: 1.6,
    pierce: 0, // through bodies only when braced: stand still, and each round goes through two
    fall: 0.55,
    give: 120,
    snd: 'rifle',
    shell: 1,
  },
  auto: {
    name: 'Auto Shotgun',
    reg: 'h_auto',
    fam: 'shotgun',
    ammo: 'shells',
    dmg: 9, // (more than the pump a second, as it should: it was no better)
    rate: 3.2,
    pellets: 6,
    spread: 0.46,
    speed: 900,
    life: 0.48,
    muzzle: 62,
    kick: 9,
    mag: 10,
    reload: 2.0,
    pierce: 1,
    fall: 0.65,
    give: 30,
    snd: 'autoshot',
    shell: 1.5,
  },
  hunter: {
    name: 'Hunting Rifle',
    reg: 'h_hunter',
    fam: 'rifle',
    ammo: 'heavy',
    dmg: 85,
    rate: 1.15,
    spread: 0.004,
    speed: 1800,
    life: 0.9,
    muzzle: 80,
    kick: 13,
    mag: 5,
    reload: 2.1,
    pierce: 4,
    fall: 0.8,
    give: 40,
    snd: 'hunter',
    shell: 1.2,
  },
  lmg: {
    name: 'Machine Gun',
    reg: 'h_lmg',
    fam: 'rifle',
    ammo: 'rifle',
    dmg: 12,
    rate: 11,
    spread: 0.07,
    speed: 1250,
    life: 0.75,
    muzzle: 80,
    kick: 5,
    mag: 100,
    reload: 3.6,
    pierce: 1,
    fall: 0.6,
    give: 200,
    snd: 'lmg',
    shell: 1.1,
  },
  lever: {
    name: 'Lever-Action',
    reg: 'h_lever',
    fam: 'rifle',
    ammo: 'heavy',
    dmg: 60,
    rate: 2,
    spread: 0.008,
    speed: 1600,
    life: 0.85,
    muzzle: 74,
    kick: 9,
    mag: 7,
    reload: 0.5,
    perShell: true,
    pierce: 3,
    fall: 0.75,
    give: 35,
    snd: 'lever',
    shell: 1.1,
  },
  launcher: {
    name: 'Grenade Launcher',
    reg: 'h_launcher',
    fam: 'explosive',
    ammo: 'gren',
    dmg: 90,
    rate: 1.4,
    spread: 0.02,
    speed: 950,
    life: 1,
    muzzle: 56,
    kick: 10,
    mag: 6,
    reload: 3,
    give: 12,
    snd: 'launcher',
    shell: 0,
    lob: true,
  },
};
// made at the old size of things, brought to life size (core/scale.js): how fast the rounds fly (their reach with
// them), where they leave the barrel, how far it kicks
for (const g of Object.values(GUNS)) {
  g.speed *= GK;
  g.muzzle *= GK;
  g.kick *= GK;
}
export const GUN_ORDER = ['pistol', 'shotgun', 'smg', 'rifle', 'auto', 'hunter', 'lever', 'lmg', 'launcher'];
export const AMMO_MAX = { light: 480, shells: 120, rifle: 400, heavy: 60, gren: 18 },
  AMMO_BOX = { light: 48, shells: 10, rifle: 40, heavy: 7, gren: 2 };
// where the arsenal grows: a weapon case lands at the start of these nights (the boss drops the auto shotgun)
export const WEAPON_NIGHTS = { 2: 1, 4: 1, 7: 1, 9: 1, 12: 1 }; // spread over the run: something new to look forward to until night 12
// each weapon case holds two guns and you take one; the other stays in the convoy's pool for the next case
export const GUN_PATH = ['shotgun', 'smg', 'rifle', 'hunter', 'lever', 'lmg']; // each case offers two of these and the one you leave is gone, so three cases cover them all and each pick counts
export const GUN_DESC = {
  lever:
    "Seven .30-30 rounds, loaded one at a time. Hits hard, goes through three bodies and Roadkill's sign. Uses heavy ammo.",
  launcher: 'Six 40 mm grenades lobbed over cars and headstones to where you aim. Blows a crowd apart. Uses grenades.',
  shotgun:
    'For when they are on you. Eight pellets a shell, each through one body into the next. Weak past a few metres. A close blast knocks a zombie flat. Uses shells.',
  smg: 'The one to run with. Thirteen rounds a second from a 32-round mag: light hits, easy to control on the move. Uses light ammo.',
  rifle:
    'Accurate at any range. Stand still to brace it: tighter, and every round goes through two bodies. On the move it stops in the first. Uses rifle ammo.',
  hunter: 'Five heavy rounds. Each one drops most of the dead and goes through four of them. Slow to cycle.',
  lmg: 'A 100-round belt and a long reload. Holds a street on its own, but you walk slowly while it fires. Uses rifle ammo.',
  auto: 'A semi-auto shotgun: ten shells as fast as you can pull, each pellet through one body into the next. Pushes them back, rarely knocks one down. Uses shells.',
};
// when each gun can first come your way: the light ones early, the ones that hold a street on their own late, so the
// run grows into its firepower (a weapon case only holds guns whose night has come; a loadout's gun waits for it too)
export const GUN_FROM = { shotgun: 2, smg: 2, rifle: 4, lever: 4, hunter: 7, auto: 7, lmg: 9, launcher: 9 };
export const gunOpen = (g, w = GS.wave + 1) => w >= (GUN_FROM[g] || 1);
// the guns the weapon cases bring, one to a case, in this order: each the gun for the nights it comes before (the
// shotgun for the first crowds, the SMG as they thicken, the rifle for the big ones, the hunting rifle through whole
// lines of them, the LMG to hold a street at the end). A gun you already have (a loadout's) is skipped: the next one
// comes. No choosing between two any more
export const GUN_LADDER = ['shotgun', 'smg', 'rifle', 'hunter', 'lmg'];
export function nextGuns(n = 1) {
  if (!GS.P) return [];
  return GUN_LADDER.filter(q => !GS.P.owned.includes(q) && q !== GS.RUN.lgun).slice(0, n); // (two: the checkpoint's codes)
}
export const PERKS = [
  { id: 'hp', name: 'Kevlar Inserts', desc: '+10 max health.', max: 5, cost: l => 60 + l * 60 },
  { id: 'dmg', name: 'Hand-loaded Ammo', desc: '+6% damage for every weapon.', max: 5, cost: l => 80 + l * 70 },
  { id: 'reroll', name: 'Scavenger Instinct', desc: '+1 gear reroll per run.', max: 3, cost: l => 110 + l * 110 },
  { id: 'magnet', name: 'Deep Pockets', desc: '+15% ammo carried and pickup range.', max: 3, cost: l => 70 + l * 60 },
  { id: 'start', name: 'Go Bag', desc: 'Start every run with a free gear pick.', max: 1, cost: () => 300 },
  {
    id: 'laser',
    name: 'Laser Sight',
    desc: '+6% critical chance on every gun and a laser to aim with.',
    max: 1,
    cost: () => 220,
    req: 'k1000',
  },
  { id: 'comp', name: 'Compensator', desc: 'Every gun spreads 30% less.', max: 1, cost: () => 250, req: 'pistol300' },
  {
    id: 'drum',
    name: 'Drum Magazines',
    desc: '+25% magazine size on every gun.',
    max: 1,
    cost: () => 250,
    req: 'shotgun300',
  },
  {
    id: 'ap',
    name: 'Steel-Core Ammo',
    desc: 'Every shot goes through one more zombie.',
    max: 1,
    cost: () => 350,
    req: 'rifle300',
  },
  { id: 'medic', name: 'Trauma Training', desc: 'Medkits heal 50% more.', max: 1, cost: () => 200, req: 'obj10' },
  { id: 'vault', name: 'Stash Box', desc: '+15% scrap earned per run.', max: 3, cost: l => 150 + l * 150 },
];
