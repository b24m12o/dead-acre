/* The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE. */
// What your backups say out loud, and in which voices. tools/voices/barks.py reads this file and records every line
// in every voice into the voice bundle, so a line here must match its recording word for word: change one, run the
// tool again. Each of the eight has one of the four (actors/people.js), and
// their own words for some of these too: those are recorded in their voice only.
export const BARK_VOICES = { M: ['am_fenrir', 'am_puck'], F: ['af_bella', 'af_sarah'] };
// what the others say the morning after one of you is lost (threads.js). Never a name: the same clip for whoever says it
export const THREAD_LINES = {
  mourn: [
    "They'd want us to keep moving.",
    'I keep looking for them out there.',
    'We should have stayed closer. All of us.',
  ],
};
// (joining, being hurt, being helped up and a quiet moment aren't here: each of the eight has their own words for those)
export const BARK_LINES = {
  contact: ['Contact!', 'Here they come.', 'Movement, out there!', "Eyes up, they're coming."],
  big: ['Big one!', 'Big one, coming in!', 'Watch the big one!'],
  elite: ['Look at that one.', "That one's different. Careful.", 'Watch that one!'],
  reload: ['Reloading!', "Cover me, I'm reloading!", 'Reloading, hold them off!'],
  kill: ['Got him.', "He's down.", 'Stay down.', 'Scratch one.'],
  down: ["I'm down! I need help!", 'Help me up!', "Over here! I can't get up!"],
  behind: ['Behind you!', 'On your six!', 'Watch your back!'],
  clear: ['Clear.', "That's the last of them.", 'Quiet. For now.', "We're still breathing.", 'Is that all you got?'],
  car: ["Car's gonna blow!", 'Get clear of that car!'],
  hear: ['You hear that?', "Something big's coming.", 'Here we go again.'],
  horde: [
    'Oh, shit.',
    'Oh no. No, no, no.',
    "That's... a lot of them.",
    'Aaaaaaaaaaaaaaah!',
    "We're gonna need more bullets.",
    'Nope. Nope. Nope.',
  ],
  panic: ["Get 'em off me!", 'Too close! Too close!', 'Back off!'],
  boom: ['Ha! Did you see that?', 'Boom!', "Now that's a barbecue."],
  boss: [
    'What the hell is that?',
    "Oh, that's not good.",
    'Nobody said anything about that!',
    'Is it supposed to be that big?',
  ],
  found: ['Found some rounds.', 'Here, take this.'],
  // after a night, about the night it was (threads.js dawnTalk)
  dawnLow: [
    "I thought we'd lost you back there.",
    "You scared me tonight. Don't do that again.",
    'That was too close. Look at you.',
  ],
  dawnUp: ["I'd be dead if you hadn't come back for me.", "You came back for me. I won't forget it."],
  dawnClean: ['Not a scratch on any of us. How?', "That went well. I don't trust it."],
  dawnBoss: ['We killed that. We actually killed that.', 'I never want to see anything that big again.'],
  chopper: ["That's our ride!", "Chopper's here! Go, go!"],
};
