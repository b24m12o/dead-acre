/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
import { inFight, ticker } from '../ui/callouts.js';
import { GS } from '../core/gs.js';
import { $ } from '../core/errors.js';
import { rand } from '../core/util.js';
import { saveMeta } from '../core/settings.js';
import { AC, musDuck, noiseBuf, radBus, sfxBus, sfxDuck, thr } from './audio.js';
import { TRAIT } from '../actors/enemies.js';
import { hushBarks } from './barks.js';
import { keyText } from '../core/binds.js';
export const EV_NAME = { blood: 'Blood moon', fog: 'Fog', blackout: 'Blackout', storm: 'Storm' };
const atSign = () =>
  ((GS.RUN && GS.RUN.district) || 'town') === 'town'; /* the painted HELP is only at the town crossroads */
export const RADIO = {
  // Channel 9: the convoy talking to whoever is still out there
  get n1() {
    return atSign()
      ? 'Convoy to anyone on nine. Our spotter saw HELP painted on the crossroads in town. We roll out in fifteen nights. Stay alive till then.'
      : 'Convoy to anyone on nine. We roll out in fifteen nights. Stay alive till then.';
  },
  night: [
    'Nine, convoy. Quiet on our end. Keep your head down.',
    'They are coming up out of the drains again. Watch your corners.',
    'Count your rounds before you count the dead.',
    'We can hear the shooting from here. Give them hell.',
    'Patrol saw a big group heading your way. Hold tight.',
    'Still here, nine. So are you. Keep it that way.',
    'Lights out on our side. If you can hear this, you are doing better than most.',
    'Wind is carrying the smell of them our way. That means they are between us. Stay sharp.',
    'Somebody out there is still shooting besides you, nine. Good. Let them hear you too.',
    'Do not chase them into the dark. Let them come to your guns.',
    'Doc says nobody sleeps tonight. I say nobody was going to. Hold on, nine.',
    'They get bolder past midnight. Keep a wall at your back.',
  ],
  boss: 'Something big is moving through your district. Do not let it pin you.',
  // the way you came here (routes.js): what it gave you is yours already; this is the word on what followed you in
  via: {
    road: 'You kept to the main road. Smart. You are ahead of them tonight, nine. Use the head start.',
    pharmacy:
      'You are patched up, but the sick ones followed you out of that pharmacy. Watch for the bloated ones, and do not breathe the spores.',
    gunshop: 'That shooting at the gun shop carried, nine. A dog pack is on your trail, and runners behind it.',
    hideout: 'The crowd from round that farmhouse is still walking. They will reach you about the middle of the night.',
    checkpoint: 'The checkpoint could not hold its own dead. They followed you: big ones, and police in armor.',
    wrecks: 'Not everything in that pile-up was lying still. Look under the cars tonight, nine.',
    bridge: 'You came in along the tracks, and you did not come alone. They are right behind you. Backs together.',
    tanker: 'Everyone for miles saw that tanker burn. The moon is red tonight, and more of them are coming.',
    bus: 'About that coach in the ditch. Somebody in it may still be breathing. Get to them before the dead do.',
    river: 'Fog came up the river behind you. You will not see far tonight. Listen for them.',
    chapel:
      'The ones from that chapel are still filing in behind you, nine. Some lie down in the grass and wait. Watch where you step in the fog.',
    yard: 'Those graves by the shed were dug from the inside. Big ones are coming up the hill after you.',
  },
  get last() {
    return atSign()
      ? 'Last night, nine. Hawk has your painted sign marked on his map. Make it to sunrise and the helicopter comes for you.'
      : 'Last night, nine. Make it to sunrise and the helicopter comes for you.';
  },
  ev: {
    storm: 'Storm front rolling in. The rain covers your shots, but every flash shows you to the whole street.',
    fog: 'Fog is coming off the river. Listen before you look.',
    blackout: 'Grid is down across your sector. Trust your flashlight.',
    blood: 'Moon is red tonight. They get restless when it is like this.',
  },
  obj: {
    hale: 'Hale is near you, nine, and she is alone. Get to her. Please.',
    relay: 'That generator is the only thing keeping this channel alive. Stay by it.',
    gen: 'There is a generator near you. The dead will break it. Stay by it, and the lights stay on.',
    rescue: 'Somebody near you is calling for help. Go to them, and keep them alive till dawn.',
  },
  // what the first three places have of their own (game/moments.js)
  place: {
    diner:
      'Nine, see that diner on your street? The dead are locked inside. Shoot the car out front till it blows, and stand well back. The fire will get them all.',
    bell: 'That is the school bell, nine. It rings on a timer, and the dead walk to the sound. Shoot the bell to stop it. Shoot it again and it calls them back.',
    oxy: 'The green bottles at the clinic are oxygen, nine. Shoot one and it flies off like a rocket and knocks the dead down. It goes the way your shot pushes it, so do not stand in front of it.',
    canopy:
      'The lights are back on at the gas station, nine. The dead walk to the light and stand by the pumps. Get far away, then shoot a pump. The power box by the shop turns the lights off.',
    cold: 'Those white trailers are full of the dead, nine. Shoot the chain off now, and they come out frozen and slow. Wait, and the cooling stops. Then they come out fast.',
    thaw: 'Nine, the cooling just died on some of those trailers. The dead in there are warming up. Open them now, while they are still slow.',
    shot: 'Nine, the quarry men left charges in the rock, on both sides of the ramp. The box with the handle sets them off. Wait till the dead are on the ramp, then stand at the box.',
    tanker:
      'There is a fuel truck near you, nine. Let the dead crowd around it, then shoot it. Get far back before it goes up.',
    hose: 'The fire hose at the burned out station still has water, nine. Stand at it and pick it up. It pushes the dead back, and it puts out fire.',
    pool: 'That old sign over the pool still has power, nine. Get the dead into the water, then shoot the box under the sign. It falls in and kills them all. Do not stand in the water.',
  },
  // which of the lines above (night) still fit: 'Doc' is Hale, so not while she's missing, on your team or dead; and
  // Hawk, on his own while the convoy is off the air (nights 11 and 12), doesn't speak for it
  nightNow: () => {
    const hawk = GS.RUN.voice === 'Hawk',
      doc = !hawk && (GS.RUN.endless || GS.wave < 6 || haleOut());
    return RADIO.night.filter(
      l => (doc || !l.startsWith('Doc ')) && !(hawk && /convoy|\bour\b|from here|between us|^Patrol/.test(l))
    );
  },
  ok: {
    hale: 'Hale is safe with you? I could kiss you, nine.',
    relay: 'Relay held all night. Hawk will come in on your signal now.',
    gen: 'Lights held all night. Nice work, nine.',
    rescue: 'Good. They are with you now. Look after each other.',
    siege: 'That house stood because you stood in the door. We will take them from here, nine.',
  },
  // the same, your team already full: they go to the convoy, not with you (objective-flow.js)
  okFull: {
    hale: 'Hale made it to the trucks. I could kiss you, nine.',
    rescue: 'Good. We have them on the trucks now. One more who made it, nine.',
  },
  fail: {
    hale: 'We lost Hale. God.',
    relay: 'Relay is down to battery. Hawk will have to come in slow.',
    gen: 'We lost your generator. You are in the dark.',
    rescue: 'We lost the civilian. Nothing more you could have done.',
    siege: 'We lost everyone in that house. Nothing more you could have done.',
  },
  placeHawk: {
    span: 'Nine, that bridge can open. Stand at the box on the little house, and the middle goes up. Everything on it falls in the river.',
    guard:
      'Nine, the Guard left a heavy gun by the road, behind the sandbags. Stand at it to use it, and bring it ammo belts. There are mines on both banks, so read the signs.',
  }, // (his, on the nights he has the channel)
  okHawk: {
    relay: 'Relay held all night. I will come in on your signal now.',
  },
  failHawk: {
    relay: 'Relay is down to battery. I will have to come in slow.',
  },
  jobOk: 'Copy that, nine. The job is yours. You get paid at dawn.',
  // the convoy's own asks, at their dawns: no menu, the radio gives you the night (objectives.js openJobs)
  favour: {
    hale: () =>
      GS.buddies.length >= 3
        ? 'Nine, our doctor, Hale, is alone a few streets from you. Your team is full, so just keep her alive till dawn. We will pick her up.'
        : 'Nine, our doctor, Hale, is alone a few streets from you. Go and get her tonight, and keep her alive till dawn.',
    relay: () =>
      GS.RUN.voice === 'Hawk'
        ? 'Nine, Hawk. The generator for the bridge radio is near you. Keep the dead off it till sunrise, or I cannot find you.'
        : 'Nine, the generator for our radio is near you. Keep the dead off it till sunrise, or the pilot cannot find you.',
  },
  jobLow: 'Understood. Keep your head down tonight, nine.',
  dawn: [
    'Sun is up, nine. Breathe while you can.',
    'Dawn. Reload, patch up, check the crates.',
    'You made it through. Same time tomorrow.',
    'Another night down. We are still on the air.',
    "The school buses got out of St. Mary's that first morning, nine. Every one of them. Hold on to that.",
    'Half the county was told to make for St. Mary’s. The other half was told to stay home. Nobody knows who got it right.',
  ],
  evac: 'The helicopter is on its way, nine. Stay by the landing zone and keep shooting.',
  evacGun: 'Nine, the gunner can see you. Stay close to the smoke and he will help you.',
  evacDown: 'Coming in to land. Keep that landing zone clear!',
  evacHot: 'Too many of them down there, I cannot land. I will come round again. Clear it for me!',
  evacHot2: 'Still too many. One more time round, then I land on top of them.',
  inPharm:
    'Nine, before you head out. Our driver is diabetic, and he is out of insulin. The pharmacy on Main keeps it in the stockroom, behind an electric shutter, and the power in there is out. The pharmacist had the keys to everything. Look for the white coat.',
  inFuse: 'That is a blown breaker. It needs a new fuse. Stores keep the spares in the manager office.',
  inShut: 'That shutter is electric, nine. Get the power back on. The breaker box is in the back room.',
  inOffice: 'Locked. The pharmacist would have had the keys on her. Look for the white coat.',
  inCutters:
    'Bolt cutters. That alarm box on the shop wall comes back with the power. Cut its wire before you throw the breaker.',
  inAlarm: 'That is the store alarm! Everything on Main heard that. Hold that shop till the shutter is up, nine.',
  inMotel:
    'Nine, one more thing before you go. Somebody has been knocking on a wall at the Starlite since the first night. Three and three, steady. One of the rooms. They are alive in there. The night clerk had the master key.',
  inMotelDone: 'You found them? Good. Bring them along, nine. Road out is marked.',
  inMotelLost: 'They stopped knocking. I am sorry, nine. Road out is marked.',
  evacCalled: 'Hawk here. Got your call from Mill River, nine. I am coming straight in, whatever is down there.',
  inBridge:
    'Nine. The Guard left a radio set in the bridge tender house, and it reaches County. If we call ahead, the pilot comes straight in for us. The generator out back is dry. That tanker on the bridge is full of diesel.',
  inSetDead: 'Set is dead without the generator, nine. Diesel first.',
  inGen: 'That generator is loud. Everything on both banks heard it. Get on that radio and keep the windows up.',
  inCall1: 'County, County, this is the convoy on Route 9 at Mill River. Do you read? Over.',
  inCall2: 'They are answering, nine! Static, but they are answering. Keep the set on, almost there.',
  inBridgeDone:
    'County has us. The bird will come straight in at the hospital, no circling. Good work, nine. Road out is marked.',
  inPharmDone: 'You got it? Tell me you got it. Okay. Road east, nine, and thank you.',
  loud: 'Nine, that gunfire carries for blocks. Everything out there knows where you are now.',
  alarm: 'Car alarm on your street. The noise pulls the dead to it. Use that.',
};
GS.radioQ = [];
GS.radioT = -1;
// what Hale has kept back, told a piece at a time: she says she's after medicine (6) and comes back with one patient's
// file (7); an ambulance went up to County the first night (12); and before the last night she says who was in it (14).
// He is the last boss, and what she knows about him is how to beat him (PATIENT, boss-flow.js). If she's lost, Reyes
// reads it out of the file
const AMBULANCE = [
  'Hawk',
  "I flew crews out of County that first night. One ambulance came up from St. Mary's, one man in the back. By morning nobody there picked up the phone.",
];
const DANIEL = [
  'Reyes',
  () =>
    haleAlive()
      ? 'Last night tomorrow, nine. Hale asked for the channel. Hear her out.'
      : 'Last night tomorrow, nine. I read the file Hale went back for. The first patient was her brother, Daniel. He hit a deer on the quarry road. It got up again, and it bit him. She sent him up to County herself.',
  [
    'Hale',
    () =>
      haleAlive()
        ? 'Nine, this is Hale. The first patient was my brother, Daniel. He hit a deer on the quarry road. It got up again, and it bit him. I did not know what it was, so I sent him up to County. I signed the paper. He is still in there.'
        : '',
  ],
];
// what's said of what's left on the ground of it (world/clues.js), after you've said what you see: his car on the quarry
// road (nights 9 and 10, before anyone has told you), and the ambulance at County
export const CLUE_LINES = {
  deer: () =>
    haleAlive()
      ? ['Hale', 'I know that car, nine. Do not ask me about it. Not now.']
      : [
          'Reyes',
          "A blue wagon? One like it was outside St. Mary's the night this started. Whoever drove it walked in bleeding.",
        ],
  amb: () =>
    haleAlive()
      ? ['Hale', 'That is our ambulance. I closed those doors on him myself.']
      : ['Reyes', 'That is the one from her file, nine. So he got there.'],
};
// Patient Zero, once you know who he is: as he comes out, and as he falls. [who, line], a function of who is left to say it
export const PATIENT = {
  pre: () =>
    haleAlive()
      ? [
          'Hale',
          'That is Daniel. His lungs went first, nine. When he draws a breath, shoot, and he cannot scream. Please, do not leave him like that.',
        ]
      : [
          'Reyes',
          'That is Daniel Hale. Her file says his lungs went first. When he draws a breath, shoot, and he cannot scream.',
        ],
  kill: () => (haleAlive() ? ['Hale', 'Thank you, nine. You can rest now, Daniel.'] : null),
};
export const STORY = {
  // Channel 9 over fifteen nights: the convoy you are holding the relay for, and the people on it
  1: [
    'Reyes',
    'Nine, this is Corporal Reyes on the convoy radio. You made it through one. Most did not. Keep this channel open.',
  ],
  2: ['Reyes', 'Reyes. The bridge road is gone, so the trucks go round by the quarry. Slower, but we are moving.'],
  3: ['Reyes', 'Forty-one civilians on the trucks now. Every night you hold that relay, we can still hear the Guard.'],
  4: [
    'Reyes',
    'Our doctor, Hale, says the bite takes about an hour. She writes everything down. Somebody has to know how this started.',
  ],
  5: ['Reyes', 'Whatever that thing was, the dead are thinner on our side tonight. Thank you, nine.'],
  6: [
    'Reyes',
    'Hale went to the clinic in town for supplies, she said. We are not short of supplies. She has not come back. I am trying her on every channel.',
  ],
  7: [
    'Reyes',
    () =>
      haleAlive() && GS.buddies.some(b => b.nm === 'Dr. Hale')
        ? 'Look after Hale, nine. She is the only doctor for fifty miles. And ask her whose file that is, the one she went back for. She will not tell me.'
        : haleAlive()
          ? "Hale is on the trucks with us. No medicine in her bag, nine. Just one patient file from St. Mary's, and she will not say whose."
          : "We found Hale's van. No medicine in it. Just one patient file from St. Mary's, with the name torn off.",
  ],
  8: [
    'Reyes',
    'The Guard says the helicopter is real. Seven more nights. I have never wanted to believe anything more.',
  ],
  9: ['Reyes', 'Fuel is low. If the trucks stop at the quarry, they stop for good.'],
  10: ['Reyes', 'Nine... the quarry... they came up out of the... [static]'],
  11: [
    'Hawk',
    () =>
      atSign()
        ? 'Nine, this is Hawk, the pilot. Reyes is off the air. I flew over your sign at the crossroads today, so I know you are there. Four more nights.'
        : 'Nine, this is Hawk, the pilot. Reyes is off the air. I still have your relay on my board. Four more nights.',
  ],
  12: ['Hawk', 'Nothing from the convoy. I will look for their lights on the way in. You just hold.', AMBULANCE],
  13: ['Reyes', 'Nine? Reyes. We lost two trucks at the quarry, but we are across. Hold on. Please.'],
  14: DANIEL,
};
// the campaign tells the same story on the road: what changes is where you are when it happens. A dawn line here
// replaces the one-place line for that night; a third entry is a second voice on the same dawn. The leaving dawns
// say where to go next
export const STORY_J = {
  2: [
    'Reyes',
    "You cannot hold that street another night, nine. St. Mary's clinic is east of you, past the crossroads. Go now, before dark.",
  ],
  3: [
    'Reyes',
    'Forty-one civilians on the trucks now. Every one of the dead that comes to you is one that does not come to us.',
  ],
  4: [
    'Reyes',
    'Hale says the bite takes about an hour. She writes everything down. Somebody has to know how this started.',
  ],
  5: [
    'Reyes',
    'Nine, there is nothing left to hold in that town. There is a truck in a garage on the west side, but it has no fuel. Find fuel for it and get out of there.',
  ],
  6: [
    'Reyes',
    () =>
      (GS.RUN.jobN || [])[0] === 6 // (you went out for her last night, whatever came of it: hangar.js)
        ? 'Hale took the van out for medicine, she said. We are not short of medicine, nine. I do not know what she was doing out there.'
        : 'Hale took the van out for medicine, she said. We are not short of medicine, nine. Her last call came from round your pumps. I am trying her on every channel.',
  ],
  7: [
    'Reyes',
    STORY[7][1],
    ['Reyes', 'The Starlite Motel is up the road. The trucks stopped there for water. Walk it, nine.'],
  ],
  8: ['Reyes', STORY[8][1], ['Reyes', 'We are down in the quarry, waiting on fuel. Follow the haul road east.']],
  9: [
    'Reyes',
    'We leave tonight, nine. There is a truck in a garage by the pit, but it has no fuel. Find fuel for it and drive to the Mill River bridge. We will be right behind you.',
  ],
  // (night 10 is the ride there, so this is said as you get to the bridge: night-flow.js arrive)
  10: [
    'Reyes',
    STORY[10][1],
    ['Hawk', 'Nine, this is Hawk, the pilot. Reyes is off the air. I lost the convoy at the quarry.'],
  ],
  11: ['Hawk', 'Nothing from the convoy. I will look for their lights on the way in. You just hold.'],
  12: [
    ...AMBULANCE,
    [
      'Hawk',
      'The road climbs from the bridge to Hollow Hill. The hospital is over the top of it. Walk up before dark.',
    ],
  ],
  14: [
    ...DANIEL,
    [
      'Reyes',
      'There is a truck in a garage on the hill, but it has no fuel. Find fuel for it and drive up to the hospital, nine.',
    ],
  ],
};
// the first dawn at each stop on the road, by its place in route.js
export const ARRIVE = {
  1: [
    'Reyes',
    "That is St. Mary's. Our doctor, Hale, worked there before all this. She is here on the trucks with me. She says the first patient came in through those doors.",
  ],
  2: [
    'Reyes',
    'Reyes. Good, you are out. We are on Route 9, a few miles south. Hold the road behind us. Whatever gets past you catches the trucks.',
  ],
  3: ['Reyes', 'Careful at the Starlite. Something big came out of the fire station across the road last night.'],
  4: ['Reyes', 'You see us down there? Stay up on the rim and keep them off the trucks.'],
  5: [
    'Hawk',
    'That bridge is the only way over the river for thirty miles. If the convoy is alive, they will come to it. Hold it.',
  ],
  6: ['Hawk', 'Hawk. I see you on the hill. Three more nights, then I put down at the hospital.'],
  7: ['Hawk', 'County Hospital. The helipad is on the lawn past the east wing. Tonight, nine. Hold till I come down.'],
};
export function storyArrive(stop) {
  const a = ARRIVE[stop];
  if (a && !GS.RUN.practice) GS.later.push({ t: 2.2, fn: () => radio(a[1], a[0], 2, { story: true }) });
}
const haleAlive = () => GS.RUN.haleOk && !(GS.RUN.lost || []).includes('Dr. Hale');
const haleOut = () => haleAlive() && !GS.buddies.some(b => b.nm === 'Dr. Hale'); // aboard, or safe with the convoy; not left behind
export function storyDawn(w) {
  if (GS.RUN.endless || GS.RUN.practice) return;
  const S9 = (GS.RUN.journey && STORY_J[w]) || STORY[w];
  if (!S9) return;
  for (const [who, line] of [S9, ...S9.slice(2)]) {
    const t = typeof line === 'function' ? line() : line;
    if (t) radio(t, who, 2, { story: true });
  }
  if (w === 10 || w === 11) GS.RUN.voice = 'Hawk';
  if (w === 13) GS.RUN.voice = 'Reyes';
}
// a dawn waits for the story: is any of it on the air, or still to be said?
export const storyOn = () => GS.radioQ.some(q => q.story) || (GS.radioT > 0 && !!GS.radioCur && !!GS.radioCur.story);
// the dawn's own wait for it: not for ever, should the radio be held up by something else
const TELL_MAX = 35;
export const storyWait = (dt = 0) => storyOn() && (GS.RUN.tellT = (GS.RUN.tellT || 0) + dt) < TELL_MAX;
export function storyEnd() {
  const f = GS.RUN.favours || 0,
    crew = (GS.RUN.aboard || []).length; // the last transmission, as the bird lifts off
  if (f >= 2)
    return [
      'Reyes',
      `Nine, it is Reyes. We are over the river, every truck we had left.${haleOut() ? ' Hale made it. She is writing it all down, and her brother goes on the first page.' : ''} Hawk says you are aboard.${crew ? ' Bring your people home.' : ''} Get some sleep.`,
    ];
  if (f >= 1)
    return [
      'Reyes',
      `We are across, most of us. Not everyone. ${GS.RUN.relayOk ? 'You kept that relay alive long enough.' : 'You went out for our doctor when nobody else could.'}${crew ? ' Bring your people home.' : ''} Get some sleep, nine.`,
    ];
  return ['Hawk', 'Convoy has gone quiet, nine. It is just us now. Strap in. We are going home.'];
}
// Channel 9 voices for every line: [id, the exact words on screen, seconds, mp3, speaker R/H, or L for Hale]. Everyday lines exist in both voices, since Hawk takes the channel on nights 11 and 12; lines are matched piece by piece, longest first
// the radio voices: built into the one-file version, or loaded from assets/
GS.VOX = (window.__DA_DATA && window.__DA_DATA.vox) || [];
let radioCurve = null;
const RADIO_VOL = 0.26, // (over the music it ducks, not under it: it sat 10 dB down)
  VOX_IN = 0.75,
  voxBuf = {};
function voxFor(line, who) {
  const w = { Hawk: 'H', Hale: 'L' }[who] || 'R';
  let r = line.trim();
  const ids = [];
  while (r.length) {
    if (r.startsWith('[static]')) {
      ids.push('#');
      r = r.slice(8).trim();
      continue;
    }
    let f = null;
    for (const v of GS.VOX) if ((v[4] || 'R') === w && r.startsWith(v[1]) && (!f || v[1].length > f[1].length)) f = v;
    if (!f) return null;
    ids.push(f[0]);
    r = r.slice(f[1].length).trim();
  }
  return ids;
} /* the clips that say exactly this line in this speaker's voice (longest piece first), or null */
function voxDur(ids) {
  return ids ? ids.reduce((a, id) => a + (id === '#' ? 1.1 : GS.VOX.find(v => v[0] === id)[2] + 0.12), 0.2) : 0;
}
function voxLoad(id) {
  if (!voxBuf[id]) {
    const v = GS.VOX.find(q => q[0] === id),
      b = typeof v[3] === 'string' ? Uint8Array.from(atob(v[3]), c => c.charCodeAt(0)).buffer : v[3].slice(0);
    voxBuf[id] = AC.decodeAudioData(b).catch(() => null);
  }
  return voxBuf[id];
}
function radioChain(hawk, life, k = 1) {
  /* the channel: a cheap handset speaker's narrow band, driven a little too hard */
  if (!radioCurve) {
    radioCurve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = i / 127.5 - 1;
      radioCurve[i] = Math.tanh(x * 2.4) / Math.tanh(2.4);
    }
  }
  const inp = AC.createGain(),
    ws = AC.createWaveShaper(),
    hp = AC.createBiquadFilter(),
    lp = AC.createBiquadFilter(),
    pk = AC.createBiquadFilter(),
    out = AC.createGain();
  ws.curve = radioCurve;
  hp.type = 'highpass';
  hp.frequency.value = hawk ? 300 : 400;
  hp.Q.value = 0.9;
  lp.type = 'lowpass';
  lp.frequency.value = hawk ? 2600 : 3300;
  lp.Q.value = 0.9;
  pk.type = 'peaking';
  pk.frequency.value = 1700;
  pk.gain.value = 4;
  pk.Q.value = 1;
  inp.connect(ws);
  ws.connect(hp);
  hp.connect(lp);
  lp.connect(pk);
  pk.connect(out);
  out.gain.value = RADIO_VOL * k;
  out.connect(radBus && radBus.context === AC ? radBus : sfxBus);
  ON_AIR.add(out);
  setTimeout(
    () => {
      ON_AIR.delete(out);
      try {
        out.disconnect();
      } catch (e) {}
    },
    (life + 1) * 1000
  );
  return inp;
}
// whatever is on the air, faded off it: the title's Channel 9 when you leave the title for the setup or a run, so Reyes
// doesn't talk on over the next screen
const ON_AIR = new Set();
export function offAir(fade = 0.2) {
  if (!AC) return;
  const t = AC.currentTime;
  for (const o of ON_AIR) {
    o.gain.cancelScheduledValues(t);
    o.gain.setValueAtTime(o.gain.value, t);
    o.gain.linearRampToValueAtTime(0, t + fade);
  }
  ON_AIR.clear();
}
export async function radioVoice(line, who) {
  /* Channel 9 on air: the key-up click, the words (real voices for the story, Reyes and Hawk), the carrier hiss under them, then the release. Everyday chatter is just the click and a breath of static, the text carries it. A line that ends in static really does break up */
  if (!AC || !noiseBuf || !sfxBus) return;
  const hawk = who === 'Hawk',
    ids = voxFor(line, who);
  let bufs = null;
  if (ids) {
    bufs = await Promise.all(ids.map(id => (id === '#' ? null : voxLoad(id))));
    if (bufs.some((b, k) => !b && ids[k] !== '#')) bufs = null;
  }
  const total = bufs ? voxDur(ids) : 0.32,
    t0 = AC.currentTime + 0.03,
    C = radioChain(hawk, total + 3, bufs ? 1.5 : 1);
  const hiss = (t, d, v, f = 2600, q = 0.6) => {
    const sr = AC.createBufferSource();
    sr.buffer = noiseBuf;
    sr.loop = true;
    const fl = AC.createBiquadFilter();
    fl.type = 'bandpass';
    fl.frequency.value = f;
    fl.Q.value = q;
    const g = AC.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.008);
    g.gain.setValueAtTime(v, t + Math.max(0.01, d - 0.03));
    g.gain.linearRampToValueAtTime(0.0001, t + d);
    sr.connect(fl);
    fl.connect(g);
    g.connect(C);
    sr.start(t, rand(0, 1));
    sr.stop(t + d + 0.05);
    return g;
  };
  hiss(t0, 0.004, 1.2, 3500, 0.3);
  hiss(t0 + 0.005, 0.14, 0.55, 2200, 0.4); /* key up */
  let t = t0 + 0.16,
    cut = false;
  const bedEnd = t0 + 0.12 + total;
  if (bufs)
    ids.forEach((id, k) => {
      if (id === '#') {
        cut = true;
        hiss(t, 1.1, 0.9, 1900, 0.3);
        for (let i = 0; i < 14; i++) hiss(t + rand(0, 1), rand(0.01, 0.04), 1.3, rand(1500, 4000), 0.6);
        t += 1.1;
        return;
      }
      const src = AC.createBufferSource(),
        g = AC.createGain();
      src.buffer = bufs[k];
      g.gain.value = VOX_IN;
      src.connect(g);
      g.connect(C);
      src.start(t);
      t += bufs[k].duration + 0.12;
    }); /* the words, one clip after another; static tears the line apart where it says so */
  const bedD = Math.max(0.2, (cut ? t - 1.1 : t) - t0 - 0.1);
  hiss(t0 + 0.1, bedD, bufs ? (hawk ? 0.035 : 0.025) : 0.05, 2400, 0.5); /* the open carrier under the voice */
  if (hawk && bufs) {
    const g = hiss(t0 + 0.1, bedD, 0.08, 520, 1.2),
      o = AC.createOscillator(),
      lg = AC.createGain();
    o.type = 'square';
    o.frequency.value = 17;
    lg.gain.value = 0.07;
    o.connect(lg);
    lg.connect(g.gain);
    o.start(t0);
    o.stop(t0 + bedD + 0.2);
  } /* rotor wash chopping through Hawk's mic */
  const tE = Math.max(t, bedEnd - 0.1);
  if (!cut) {
    hiss(tE, 0.004, 1.1, 3500, 0.3);
    hiss(tE + 0.005, 0.16, 0.5, 2600, 0.5);
    if (hawk) {
      const o = AC.createOscillator(),
        g = AC.createGain();
      o.type = 'sine';
      o.frequency.value = 1250;
      g.gain.setValueAtTime(0.0001, tE + 0.2);
      g.gain.linearRampToValueAtTime(0.3, tE + 0.205);
      g.gain.setValueAtTime(0.3, tE + 0.27);
      g.gain.linearRampToValueAtTime(0.0001, tE + 0.28);
      o.connect(g);
      g.connect(C);
      o.start(tE + 0.2);
      o.stop(tE + 0.3);
    }
  } /* release: the closing kssh, and a pilot's roger beep */
  radioDuck(t0, tE + 0.3); /* the music and the street lean back while someone is talking */
}
export const RD_MUS = 0.3,
  RD_SFX = 0.6;
function radioDuck(t0, t1) {
  if (!musDuck || !sfxDuck || musDuck.context !== AC) return;
  GS.radDuckEnd = Math.max(GS.radDuckEnd, t1);
  for (const [n, lv] of [
    [musDuck, RD_MUS],
    [sfxDuck, RD_SFX],
  ]) {
    n.gain.cancelScheduledValues(t0);
    n.gain.setTargetAtTime(lv, t0, 0.12);
    n.gain.setTargetAtTime(1, GS.radDuckEnd, 0.45);
  }
} /* music down to about 40%, gunfire and the dead to about 60%, until the voice is done */
export function radioKey() {
  if (!AC || !noiseBuf || !sfxBus || !thr('rkey', 300)) return;
  const C = radioChain(false, 1),
    t = AC.currentTime + 0.01,
    sr = AC.createBufferSource(),
    fl = AC.createBiquadFilter(),
    g = AC.createGain();
  sr.buffer = noiseBuf;
  fl.type = 'bandpass';
  fl.frequency.value = 2300;
  fl.Q.value = 0.4;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.6, t + 0.006);
  g.gain.linearRampToValueAtTime(0.0001, t + 0.16);
  sr.connect(fl);
  fl.connect(g);
  g.connect(C);
  sr.start(t, rand(0, 1));
  sr.stop(t + 0.2);
} /* just the click and burst of a handset keying up */
// opt: { story } a line of the run's story (held over to the next dawn, never said into a fight it isn't about);
// { keep } about the coming night, so it's still worth saying once the night has begun
export function radio(line, who, pri = 1, opt = null) {
  if (!line) return;
  if (inFight() && pri < 2 && GS.time - (GS.nightT0 ?? -99) > 8) return; // once a night is under way the radio keeps quiet, but for the story and the bosses
  GS.radioQ.push({
    t: line,
    who: who || (GS.RUN && GS.RUN.voice) || 'Reyes',
    pri,
    at: GS.time,
    ph: GS.radioPh || 'dawn',
    ...opt,
  });
  while (GS.radioQ.length > 4) {
    let k = 0;
    for (let i = 1; i < GS.radioQ.length; i++) if ((GS.radioQ[i].pri ?? 1) < (GS.radioQ[k].pri ?? 1)) k = i;
    GS.radioQ.splice(k, 1);
  }
} // a full queue drops its least important line, never the story // every line has a voice: Corporal Reyes on the convoy radio, or Hawk the pilot while she is off the air
let TIPS;
const KEYED_TIP = /\b(Press|Tap|Hold) [A-Z]\w*\b/;
export function tip(id) {
  const T = TIPS[id];
  if (!T || GS.RUN.practice || !GS.meta || GS.state !== 'play') return; // never spent on the menu's background scene
  if (GS.boss && !GS.boss.dead) return; // nor in a boss fight: no reading while it's on (and it keeps for later)
  GS.meta.tips = GS.meta.tips || {};
  if (GS.meta.tips['t_' + id]) return;
  GS.meta.tips['t_' + id] = true;
  saveMeta();
  if (T[1] && ((GS.meta.stats && GS.meta.stats.maxNight) || 0) >= 4) return;
  // in a fight, read at the bottom edge rather than said; and with a gamepad in hand, any tip that names a key is read
  // too, its key put as your pad's button (keyText): Reyes' recording says the keyboard's
  if (inFight() || (GS.pad && GS.pad.on && KEYED_TIP.test(T[0]))) ticker(keyText(T[0]));
  else radio(T[0], null, 0);
}
// the radio talks about now: when the dawn ends and the night begins (or the night ends), what was waiting to be said
// about the one before goes. A line of the story keeps for the next dawn; a line about the night ahead (keep) goes
// on into it; and at dawn, what came in the last few seconds of the night (the boss going down, the job done) stays.
// Without this a long dawn line held up the queue and the boss's warning was said a quarter of a minute into its fight
export function radioPhase(ph) {
  if (GS.radioPh === ph) return;
  GS.radioPh = ph;
  if (GS.RUN && GS.RUN.tut) return; // (the training talks you through in its own order: tutorial.js waits on it)
  const held = (GS.RUN && (GS.RUN.radioHeld = GS.RUN.radioHeld || [])) || [];
  GS.radioQ = GS.radioQ.filter(q => {
    if (q.ph === ph || q.keep) return true;
    if (q.story && ph === 'night') {
      held.push({ ...q, ph: 'dawn' });
      return false;
    }
    return ph === 'dawn' && q.pri >= 2 && GS.time - q.at < 8;
  });
  if (ph === 'dawn' && held.length) {
    GS.radioQ.unshift(...held.splice(0).map(q => ({ ...q, at: GS.time })));
    while (GS.radioQ.length > 4) GS.radioQ.pop();
  } // last dawn's story, before this one's
}
// said now, cutting off whatever is on the air: a boss's warning, so it comes before the thing it warns of. These may
// be said through the boss's entrance (the rest of the radio waits for the play to resume)
export function radioCut(lines, who) {
  lines = [].concat(lines);
  const cur = GS.radioCur;
  if (cur && cur.story && GS.radioT > 1 && GS.RUN)
    (GS.RUN.radioHeld = GS.RUN.radioHeld || []).push({ ...cur, ph: 'dawn' }); // (a story line cut off: said again, whole, next dawn)
  offAir(0.15);
  GS.radioQ = GS.radioQ.filter(q => q.pri >= 2 && q.ph === GS.radioPh);
  GS.radioQ.unshift(
    ...lines.map(l => ({
      t: Array.isArray(l) ? l[1] : l, // (a line, or [who, line])
      who: (Array.isArray(l) && l[0]) || who || (GS.RUN && GS.RUN.voice) || 'Reyes',
      pri: 3,
      at: GS.time,
      ph: GS.radioPh || 'night',
      cine: true,
    }))
  );
  GS.radioT = -1;
  const el = $('radio');
  if (el) el.classList.remove('show');
}
export function radioTick(dt) {
  const el = $('radio');
  if (!el) return;
  if (GS.radioT > 0) {
    GS.radioT -= dt;
    if (GS.radioT <= 0) el.classList.remove('show');
    return;
  }
  if (
    !GS.radioQ.length ||
    !(GS.state === 'play' || (GS.state === 'cine' && GS.radioQ[0].cine)) ||
    ($('hint').classList.contains('show') && !(GS.RUN && GS.RUN.tut)) // (the training's line is up all through it)
  )
    return;
  if (GS.radioT > -0.7) {
    GS.radioT -= dt;
    return;
  }
  while (GS.radioQ.length && GS.radioQ[0].pri === 0 && GS.time - GS.radioQ[0].at > 20) GS.radioQ.shift();
  if (!GS.radioQ.length) return; // a tip that waited too long is no longer about anything
  const q = (GS.radioCur = GS.radioQ.shift()),
    l = typeof q === 'string' ? q : q.t,
    who = typeof q === 'string' ? '' : q.who;
  el.innerHTML = `<b>CH 9${who ? ' · ' + who.toUpperCase() : ''}</b>“${keyText(l)}”`; // (the keys you have: binds.js)
  const hb = GS.RUN && GS.RUN.tut && $('hint').classList.contains('show') ? $('hint').getBoundingClientRect() : null;
  el.style.bottom = hb && hb.height ? Math.round(innerHeight - hb.top + 8) + 'px' : ''; // (over the training's line, not across it)
  el.classList.add('show');
  GS.radioT = Math.max(3.4 + l.length * 0.035, voxDur(voxFor(l, who)) + 1.2);
  hushBarks(); // your people stop talking when the radio comes on
  radioVoice(l, who);
}

// runs once, in order with every other part's init, when the game starts (see src/index.js)
export function init() {
  TIPS = {
    // the convoy talks you through each thing the first time it happens, once per profile; basics are skipped for players who already reached night 4
    ammo: ['Each gun needs its own ammo. The label on the box says which gun it is for.', 1],
    // (no weapon-case tip: the case says what's in it as it lands, and there's no choosing to explain now)
    supply: ['Supply crate down. Ammo and gear inside, no gun. Grab it while it is quiet.', 1],
    elite: [
      'The bigger one with the yellow eyes is an elite. It hits harder and takes more to kill. Keep your distance.',
      1,
    ],
    dry: ['That gun is empty. The dead drop more ammo. Tap Q to go back to it once you have some.', 1],
    hurt: ['You are hurt, nine. The dead drop green med kits. Back off and find one.', 1],
    dawn: ['Sun is up. Open the supply crate and get ready for tonight. Press Enter when you want to start.', 0],
    wheel: ['Three guns now. Hold Q for the gun wheel, tap Q for the last one you used.', 0],
    barrel: ['Those barrels blow up. Wait until the dead are close to one, then shoot it.', 1],
    el_runner: [TRAIT.runner.tip, 0],
    el_armored: [TRAIT.armored.tip, 0],
    ability: [
      'Nine, you have a special skill. Press E to use it. The bar under your roll shows when it is ready again.',
      0,
    ],
    boss: ['Every one of those big ones has a weak spot and an opening after it swings. Watch, then punish.', 0],
  };
}
