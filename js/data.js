// Roster and frame data. Frames are 1/60 s, distances in metres (centre to centre).
export const BTN = { LP: 1, RP: 2, LK: 4, RK: 8, SP: 16, TH: 32, GU: 64, SS: 128 };

const mv = (anim, startup, active, rec, level, dmg, reach, o = {}) => ({ anim, startup, active, rec, level, dmg, reach, adv: 3, blk: -5, push: 0.7, step: 0, width: 0.42, ...o });

export const BASE = {
  jab: mv('jab', 9, 2, 13, 'h', 6, 1.05, { adv: 7, blk: 1, push: 0.35, step: 0.28, sc: 1, next: { LP: 'jab2', RP: 'cross' } }),
  jab2: mv('jab2', 8, 2, 14, 'h', 6, 1.08, { adv: 7, blk: 0, push: 0.35, step: 0.3, sc: 1, next: { RP: 'cross', LK: 'frontkick' } }),
  cross: mv('cross', 10, 2, 17, 'h', 10, 1.15, { adv: 5, blk: -3, step: 0.32, sc: 1 }),
  heavy: mv('heavy', 14, 3, 20, 'm', 16, 1.2, { adv: 4, blk: -7, step: 0.5, push: 1.1, sc: 1, big: 1 }),
  overhead: mv('overhead', 18, 3, 22, 'm', 21, 1.2, { adv: 6, blk: -9, step: 0.85, push: 1.2, ch: 'crumple', big: 1 }),
  uppercut: mv('uppercut', 15, 3, 27, 'm', 14, 1.08, { kd: 'launch', blk: -14, step: 0.35, cr: [3, 11], big: 1 }),
  lowjab: mv('lowjab', 10, 2, 13, 'l', 5, 1.1, { adv: 4, blk: -4, push: 0.3, crouch: 1, step: 0.18 }),
  frontkick: mv('frontkick', 14, 3, 18, 'm', 13, 1.18, { adv: 3, blk: -6, push: 1.1, step: 0.36, sc: 1 }),
  sidekick: mv('sidekick', 17, 3, 22, 'm', 18, 1.55, { adv: 4, blk: -8, step: 0.4, push: 2.6, ch: 'knock', big: 1, foot: 'L' }),
  roundhouse: mv('roundhouse', 15, 4, 24, 'h', 22, 1.5, { kd: 'knock', blk: -7, width: 1.1, big: 1, foot: 'R' }),
  lowkick: mv('lowkick', 15, 2, 18, 'l', 9, 1.15, { adv: 1, blk: -11, push: 0.3, step: 0.3 }),
  sweep: mv('sweep', 20, 4, 26, 'l', 15, 1.45, { kd: 'trip', blk: -16, width: 1.1, crouch: 1, foot: 'R' }),
  backkick: mv('backkick', 22, 3, 24, 'm', 26, 1.6, { kd: 'knock', blk: -10, step: 0.35, big: 1, foot: 'L' }),
  hook: mv('hook', 11, 3, 17, 'h', 11, 1.0, { adv: 6, blk: 0, width: 0.9, step: 0.38, sc: 1 }),
  headbutt: mv('headbutt', 17, 3, 22, 'm', 19, 1.02, { adv: 8, blk: -8, step: 0.6, ch: 'crumple', big: 1 }),
  airkick: mv('airkick', 7, 18, 6, 'm', 14, 1.15, { kd: 'knock', air: 1, blk: -2 }),
  airpunch: mv('airpunch', 6, 18, 6, 'm', 11, 1.1, { adv: 8, air: 1, blk: 2 }),
  flykick: mv('flykick', 13, 9, 22, 'm', 20, 1.2, { kd: 'knock', blk: -5, step: 1.7, big: 1 }),
  tackle: mv('tackle', 11, 9, 22, 'm', 16, 1.0, { kd: 'trip', blk: -9, step: 1.5, big: 1 }),
  stomp: mv('stomp', 18, 3, 20, 'o', 11, 1.2, { width: 0.7, step: 0.4, big: 1 }),
};
// Direction+button -> move
export const MAP = {
  LP: 'jab', RP: 'heavy', LK: 'frontkick', RK: 'roundhouse',
  fRP: 'overhead', fLK: 'sidekick', fLP: 'jab', fRK: 'roundhouse',
  bLP: 'hook', bRP: 'headbutt', bLK: 'sidekick', bRK: 'backkick',
  dLP: 'lowjab', dRP: 'uppercut', dLK: 'lowkick', dRK: 'sweep',
  jP: 'airpunch', jK: 'airkick', rP: 'tackle', rK: 'flykick', oRP: 'stomp', oRK: 'stomp',
};
const v = (name, o) => ({ ...BASE[name], ...o });

// Throws: victim keys [frame, x, y, flip, orbit] in the attacker's frame
export const THROWS = {
  shoulder: { anim: 'thrShoulder', len: 70, hit: 34, dmg: 26, turn: 1, over: 1, name: 'OVER THE SHOULDER BITER', vk: [[0, 0.95, 0, 0, 0], [6, 0.8, 0, 0, 0], [14, 0.62, 0.08, -0.25, 0, 'io'], [25, -0.35, 1.05, 1.7, 0, 'io'], [34, -1.62, 0, Math.PI, 0, 'in']] },
  slam: { anim: 'thrSlam', len: 78, hit: 46, dmg: 28, roll: 1, name: 'BODY SLAMMIES', vk: [[0, 0.95, 0, 0, 0], [8, 0.7, 0.05, 0.4, 0], [18, -0.6, 0.76, 2.6, 0, 'io'], [30, -0.6, 0.6, 3, 0, 'io'], [38, -0.4, 1.3, 3, 0], [46, 0.55, 0, 3, 0, 'in']] },
  swing: { anim: 'thrSwing', len: 140, hit: 106, dmg: 42, fling: 1, roll: 1, name: 'WALKIES!', vk: [[0, 0.95, 0, 0, 0], [16, 0.72, 0.1, 0, 0], [106, 0.76, 0.42, 0.5, Math.PI * 8, 'in'], [140, 0.76, 0.42, 0.5, Math.PI * 8]] },
};

export const ROSTER = [
  {
    id: 'kazoomi', name: 'KAZOOMI MISHIBA', short: 'KAZOOMI', say: 'kazoomi', breed: 'Shiba Inu', style: 'Mishiba-style Karate', stance: 'tekken', win: 'win_kaz', tall: 0.8,
    hp: 163, speed: 1.05, power: 1.04, reach: 1, weight: 1, color: '#e07a22', bark: 1.05,
    bio: 'Heir to the Mishiba Zaibatsu treat fortune. Was thrown off a sofa by his father. Remembers.',
    quotes: ['You fight like you still sleep in the crate.', 'My father threw me off a sofa. You only threw me a stick.', 'The zoomies chose me.'],
    ending: ['Kazoomi seizes the Mishiba Zaibatsu.', 'He throws his father off the same sofa.', 'Then he sits in the warm spot.'],
    moves: { cross: v('cross', { next: { RK: 'roundhouse', LK: 'lowkick' } }) }, map: { bRP: 'headbutt' }, throw: 'shoulder',
    specials: {
      SP: mv('electric', 13, 4, 32, 'h', 24, 1.12, { name: 'ELECTRIC ZOOMIE GOOD BOY FIST', kd: 'launch', blk: 2, step: 0.95, big: 1, fx: 'electric' }),
      fSP: mv('zoomies', 16, 26, 26, 'l', 8, 1.3, { name: 'HECKIN SPINNIES', step: 1.7, stepTo: 40, width: 1.1, multi: 10, kdLast: 'trip', blk: -18, crouch: 1, foot: 'L', fx: 'spin' }),
      dSP: mv('laser', 20, 16, 22, 'm', 18, 7, { name: 'DEVIL SQUIRREL STARE', kd: 'knock', blk: -8, width: 0.3, fx: 'laser', far: 1 }),
    },
    specialHelp: ['Launches. Safe if blocked.', 'Spinning low trips. Block low!', 'Full-screen eye beam. Sidestep it.'],
  },
  {
    id: 'pawl', name: 'PAWL PHOENIX', short: 'PAWL', say: 'pawl', breed: 'Standard Poodle', style: 'Integrated Grooming Arts', stance: 'karate', win: 'win_pawl', tall: 1.08,
    hp: 163, speed: 0.95, power: 1.07, reach: 1.05, weight: 1, color: '#d42a20', bark: 1.2,
    bio: 'Undefeated in his own telling. Drives a motorcycle sidecar. Nobody has asked who drives the motorcycle.',
    quotes: ["I'm the toughest dog in the universe! Ask my groomer!", 'This haircut cost more than your vet bills.', 'Next time, bring a ladder.'],
    ending: ['Pawl is named Best in Universe.', 'The trophy will not fit in the sidecar.', 'Pawl rides home in the trophy.'],
    moves: { cross: v('cross', { next: { RP: 'heavy', RK: 'sweep' } }), heavy: v('heavy', { dmg: 18 }) }, map: {}, throw: 'shoulder',
    specials: {
      SP: mv('deathfist', 32, 3, 32, 'm', 46, 1.35, { name: 'PHOENIX SWATTER', kd: 'knock', blk: -13, step: 1.15, push: 5, big: 2, fx: 'fire' }),
      fSP: mv('leafblower', 17, 3, 38, 'l', 12, 1.45, { name: 'FALLING LEAF BLOWER', adv: 14, blk: -15, step: 0.9, stepTo: 34, width: 1, foot: 'R', big: 1, hits: [{ at: 33, dur: 3, level: 'm', dmg: 20, kd: 'knock', reach: 1.35 }] }),
      dSP: mv('topknock', 14, 6, 24, 'm', 24, 1.2, { name: 'TOP KNOCK', kd: 'launch', blk: -9, step: 1.05, big: 1 }),
    },
    specialHelp: ['Very slow. Half a life bar.', 'Low hind-leg sweep into a haymaker paw.', 'Charging headbutt. Launches. Beats jumpers.'],
  },
  {
    id: 'subwoofer', name: 'SUB-WOOFER', short: 'SUB-WOOFER', say: 'subwoofer', breed: 'Siberian Husky', style: 'Lin Kuei-nine', stance: 'ninja', win: 'win_sub', tall: 0.8,
    hp: 176, speed: 1.02, power: 1.08, reach: 1.02, weight: 1.05, color: '#2a7de0', bark: 0.72,
    bio: 'Cryomancer. Audiophile. Argues with sirens and wins. The neighbours have filed eleven complaints.',
    quotes: ['Feel the bass. Fear the bass.', 'I was cold before it was cool.', 'AWOOOOOOOOO. That is all.'],
    ending: ['Sub-Woofer returns to the frozen north.', 'He howls once, at 20 hertz.', 'An avalanche files a noise complaint.'],
    moves: { jab2: v('jab2', { next: { LK: 'frontkick', RP: 'cross' } }), frontkick: v('frontkick', { next: { RK: 'backkick' } }) }, map: {}, throw: 'slam',
    specials: {
      SP: mv('bark', 20, 1, 30, 'm', 8, 0, { name: 'BRRRK!', proj: 'ice', fx: 'bark' }),
      fSP: mv('slide', 14, 20, 24, 'l', 14, 1.1, { name: "SLIP 'N' SLIDE", kd: 'trip', step: 2.6, stepTo: 32, blk: -20, crouch: 1, fx: 'ice' }),
      dSP: mv('bassdrop', 22, 4, 30, 'l', 18, 2.1, { name: 'BASS DROP', kd: 'launch', blk: -12, width: 3, big: 2, fx: 'wave' }),
    },
    specialHelp: ['Freezing bark. Free hit if it lands.', 'Long low slide. Risky.', 'Ground wave. Jump it.'],
  },
  {
    id: 'scorgion', name: 'SCORGION', short: 'SCORGION', say: 'scorgion', breed: 'Pembroke Welsh Corgi', style: 'Low-Clearance Ninjutsu', stance: 'low', win: 'win_scorp', tall: 0.64,
    hp: 162, speed: 1.14, power: 1.08, reach: 1.0, weight: 0.9, color: '#f0b414', bark: 1.35,
    bio: 'Back from the Netherrealm for revenge on the vacuum cleaner. Half the leg, twice the grudge.',
    quotes: ['GET OVER HERE. Please. I cannot do stairs.', 'Vengeance is mine. So is that ball.', 'You have been out-lowed.'],
    ending: ['Scorgion finds the vacuum that wronged him.', 'He drags it to the Netherrealm by the cord.', 'The Netherrealm is now very clean.'],
    moves: { jab: v('jab', { startup: 8, rec: 12 }), cross: v('cross', { startup: 9, next: { LP: 'hook', LK: 'lowkick' } }), hook: v('hook', { next: { RP: 'overhead' } }) }, map: {}, throw: 'shoulder',
    specials: {
      SP: mv('spear', 15, 1, 32, 'h', 10, 0, { name: 'FETCH OVER HERE!', proj: 'leash', fx: 'leash' }),
      fSP: mv('teleport', 24, 4, 22, 'm', 16, 1.2, { name: 'BEHIND YOU, HOOMAN', kd: 'knock', blk: -9, step: 0.9, tele: 17, inv: [9, 19], big: 1, fx: 'smoke' }),
      dSP: mv('hotdog', 16, 24, 16, 'm', 8, 1.95, { name: 'HOT DOG', multi: 8, kdLast: 'knock', blk: -9, width: 0.5, fx: 'flame', adv: 6 }),
    },
    specialHelp: ['Leash pull, then hit them. High: duck it.', 'Teleports behind you and swats your rump.', 'Close-range fire breath.'],
  },
  {
    id: 'woof', name: 'WOOF HAWKFIELD', short: 'WOOF', say: 'woof', breed: 'English Bulldog', style: 'Pro Wrestling (Heavy Breathing)', stance: 'wrestler', win: 'win_woof', tall: 0.58,
    hp: 178, speed: 0.84, power: 1.0, reach: 1, weight: 1.3, color: '#3358d0', bark: 0.6,
    bio: 'Champion of the Virtua Kibble Federation. Sleeps nineteen hours a day. This is hour twenty.',
    quotes: ['*snort* ... *wheeze* ... Champion.', "Who's a good boy? The one still standing.", 'Belly rubs are in the contract.'],
    ending: ['Woof retains the championship belt.', 'He lies down on it.', 'He has not moved since. Ratings are excellent.'],
    moves: { jab: v('jab', { startup: 10 }), cross: v('cross', { next: { RP: 'headbutt' } }), headbutt: v('headbutt', { dmg: 21, reach: 1.05 }) }, map: { fRP: 'headbutt', bRP: 'overhead' }, throw: 'slam',
    specials: {
      SP: mv('lariat', 22, 13, 24, 'h', 28, 1.25, { name: 'GOOD BOY LARIAT', kd: 'knock', blk: -4, step: 1.3, stepTo: 34, width: 1.2, big: 2, push: 3.4 }),
      fSP: mv('grabTry', 13, 3, 32, 't', 0, 1.15, { name: 'WALKIES!', grab: 'swing', step: 0.5 }),
      dSP: mv('bellyflop', 34, 5, 40, 'm', 34, 1.35, { name: 'BELLY RUB OF DOOM', kd: 'trip', blk: -14, step: 1.6, stepTo: 33, width: 0.8, big: 2, otg: 1, inv: [13, 24] }),
    },
    specialHelp: ['Spinning paws. Catches sidesteps. Duck it.', 'Unblockable giant swing. Jump or duck!', 'Leaps over lows. Hits grounded dogs.'],
  },
  {
    id: 'swe', name: 'SOFTWARE ENGINEER REPLACED BY AI', short: 'ENGINEER', say: 'swe', breed: 'Dog (self-reported)', style: 'Agile (allegedly)', stance: 'hunch', win: 'win_swe', tall: 0.85,
    hp: 152, speed: 1, power: 0.93, reach: 1.02, weight: 1, color: '#8a93a3', bark: 1.6,
    bio: 'Ten years of React. Zero years of being a dog. Heard that dogs still have job security. Please do not check his LinkedIn.',
    quotes: ['Woof. I mean: bark. I mean: is this role remote?', 'I am a normal dog and I have opinions about tabs.', 'It worked on my machine. *pant pant*', 'Will fetch for health insurance.'],
    ending: ['The judges check his paws. They are hands.', 'He is adopted anyway. There is a couch.', 'On Monday the AI is replaced by a cat.'],
    moves: { jab: v('jab', { next: { LP: 'typing', RP: 'cross' } }), typing: mv('flurry', 6, 20, 16, 'h', 4, 1.12, { multi: 6, adv: 8, blk: -5, step: 0.5, stepTo: 24, push: 0.25, sc: 1, next: { RP: 'keyboard' } }), keyboard: mv('keyboard', 17, 3, 20, 'm', 22, 1.25, { adv: 6, blk: -8, step: 0.6, big: 1, ch: 'crumple', kbd: 1 }) }, map: { fRP: 'keyboard', bRP: 'keyboard' }, throw: 'slam',
    specials: {
      SP: mv('duck', 18, 1, 26, 'm', 16, 0, { name: 'RUBBER DUCK DEBUGGING', proj: 'duck', fx: 'duck' }),
      fSP: mv('push', 20, 4, 32, 'm', 20, 1.3, { name: 'GIT PUSH --FORCE', kd: 'knock', blk: -9, step: 1.5, push: 6, big: 2 }),
      dSP: mv('undo', 8, 1, 20, 'x', 0, 0, { name: 'CTRL+Z', undo: 1, inv: [4, 16], fx: 'undo' }),
    },
    specialHelp: ['Bouncing duck. Squeaks.', 'Shoves the target very far.', 'Rewinds you 2 seconds and refunds some health. 10 s cooldown.'],
  },
];
export const byId = (id) => ROSTER.find((r) => r.id === id);
for (const c of ROSTER) { c.table = { ...BASE, ...c.moves }; for (const k in c.specials) c.table[k] = c.specials[k]; c.keys = { ...MAP, ...c.map }; for (const k in c.table) c.table[k] = { ...c.table[k], id: k }; }

export const STAGES = [
  { id: 'garden', name: 'MISHIBA GARDEN', rule: 'infinite', tagline: 'Endless arena. No walls, no mercy, no leash law.', music: 'garden' },
  { id: 'tub', name: 'THE TUB', rule: 'ringout', half: 4.4, tagline: 'Ring out! Knock them in for BATH TIME.', music: 'tub' },
  { id: 'office', name: 'OPEN-PLAN OFFICE (VACATED)', rule: 'walls', half: 4.9, tagline: 'Walled arena. Splat them on the cubicles.', music: 'office' },
];
