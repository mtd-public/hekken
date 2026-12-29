// Roster and frame data. Frames are 1/60 s, distances in metres (centre to centre).
// EX and UL are either their own button or a pair: HECK! + GUARD, HECK! + GRAB
export const BTN = { LP: 1, RP: 2, LK: 4, RK: 8, SP: 16, TH: 32, GU: 64, SS: 128, EX: 256, UL: 512 };
export const BAR = 100, METER = 300; // one EX special costs a bar, the Ultimate EX all three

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
    hp: 165, speed: 1.05, power: 1.05, reach: 1, weight: 1, color: '#e07a22', bark: 1.05,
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
    ex: {
      SP: { name: 'EX ELECTRIC GOD BOY FIST', anim: 'electric2', startup: 11, dmg: 20, blk: 4, hits: [{ at: 23, dur: 4, dmg: 15, level: 'm', kd: 'launch', reach: 1.5 }] },
      fSP: { name: 'EX HECKIN TORNADO', anim: 'tornado', active: 40, step: 2.4, stepTo: 52, dmg: 7, multi: 8, kdLast: 'launch', blk: -12, inv: [1, 10] },
      dSP: { name: 'EX DEVIL SQUIRREL DEATH STARE', startup: 14, active: 27, dmg: 13, multi: 9, kd: null, kdLast: 'knock', blk: -4 },
    },
    exHelp: ['Two hits, faster. Safe if blocked.', 'Spins through attacks and launches at the end.', 'Quicker beam that burns three times.'],
    ult: { name: 'MISHIBA FAMILY TRADITION', help: 'Finally, a sofa tall enough.' },
  },
  {
    id: 'pawl', name: 'PAWL PHOENIX', short: 'PAWL', say: 'pawl', breed: 'Standard Poodle', style: 'Integrated Grooming Arts', stance: 'karate', win: 'win_pawl', tall: 1.08,
    hp: 160, speed: 0.95, power: 1.05, reach: 1.05, weight: 1, color: '#d42a20', bark: 1.2,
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
    ex: {
      SP: { name: 'EX SUPERNOVA SWATTER', startup: 26, dmg: 52, armor: 2, blk: -7, step: 1.5 },
      fSP: { name: 'EX INDUSTRIAL LEAF BLOWER', anim: 'leafblower3', dmg: 12, rec: 48, inv: [1, 10], hits: [{ at: 31, dur: 3, level: 'm', dmg: 15, kd: null, reach: 1.5 }, { at: 43, dur: 4, level: 'm', dmg: 17, kd: 'launch', reach: 1.65 }] },
      dSP: { name: 'EX KNOCK KNOCK', startup: 11, dmg: 30, step: 1.4, inv: [1, 13] },
    },
    exHelp: ['Shrugs off two hits on the way in.', 'Three hits. The last one launches.', 'Goes straight through attacks.'],
    ult: { name: 'A SIDECAR NAMED DESIRE', help: 'Nobody has asked who drives the motorcycle.' },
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
    ex: {
      SP: { name: 'EX BRRRRRRRK!!', anim: 'bark2', startup: 15, rec: 36, dmg: 10, shots: 2, gap: 10 },
      fSP: { name: 'EX BLACK ICE', startup: 11, dmg: 20, kd: 'launch', step: 3.2, inv: [1, 22], blk: -12 },
      dSP: { name: 'EX DOUBLE BASS DROP', anim: 'bassdrop2', rec: 40, dmg: 16, reach: 2.6, hits: [{ at: 38, dur: 4, dmg: 16, level: 'm', kd: 'launch', reach: 3 }] },
    },
    exHelp: ['Two barks in a row.', 'Slides under and through attacks, then launches.', 'Two ground waves. The second one is bigger.'],
    ult: { name: 'ABSOLUTE ZERO BASS', help: 'The neighbours have called the police.' },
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
    ex: {
      SP: { name: 'EX FETCH OVER HERE!!', startup: 11, level: 'm', dmg: 16, pace: 1.35 },
      fSP: { name: 'EX BEHIND YOU AGAIN, HOOMAN', anim: 'teleport2', startup: 20, tele: 13, inv: [5, 18], dmg: 13, kd: 'launch', rec: 34, hits: [{ at: 35, dur: 4, dmg: 15, level: 'm', kd: 'knock', reach: 1.5 }] },
      dSP: { name: 'EX FOOT-LONG HOT DOG', startup: 12, active: 30, dmg: 7, multi: 6, reach: 2.8, blk: -2 },
    },
    exHelp: ['Faster leash. Ducking will not save them.', 'Teleports, launches, then swats again.', 'Longer flame, more bites. Nearly safe.'],
    ult: { name: 'NATURE ABHORS A VACUUM', help: 'So does Scorgion.' },
  },
  {
    id: 'woof', name: 'WOOF HAWKFIELD', short: 'WOOF', say: 'woof', breed: 'English Bulldog', style: 'Pro Wrestling (Heavy Breathing)', stance: 'wrestler', win: 'win_woof', tall: 0.58,
    hp: 183, speed: 0.84, power: 1.03, reach: 1, weight: 1.3, color: '#3358d0', bark: 0.6,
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
    ex: {
      SP: { name: 'EX BEST BOY LARIAT', anim: 'lariat2', active: 27, multi: 13, dmg: 17, kd: null, kdLast: 'knock', step: 1.9, stepTo: 46, armor: 2 },
      fSP: { name: 'EX LONG WALKIES!', startup: 8, reach: 1.42, step: 0.8, inv: [1, 9], grabK: 1.3 },
      dSP: { name: 'EX BELLY RUB OF JUDGEMENT', startup: 30, dmg: 38, inv: [5, 28], fx: 'quake', hits: [{ at: 37, dur: 5, level: 'l', dmg: 9, width: 3, reach: 2.6, kd: 'trip' }] },
    },
    exHelp: ['Two spins. Shrugs off two hits.', 'Quicker, longer grab. A much longer walk.', 'The floor hits you too.'],
    ult: { name: 'THE BIG NAP', help: 'He needs somewhere soft to lie down. You will do.', level: 't', reach: 1.5, step: 1.9, unb: 1 },
  },
  {
    id: 'swe', name: 'SOFTWARE ENGINEER REPLACED BY AI', short: 'ENGINEER', say: 'swe', breed: 'Dog (self-reported)', style: 'Agile (allegedly)', stance: 'hunch', win: 'win_swe', tall: 0.85,
    hp: 166, speed: 1, power: 1.02, reach: 1.02, weight: 1, color: '#8a93a3', bark: 1.6,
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
    ex: {
      SP: { name: 'EX ALL HANDS DUCK MEETING', anim: 'duck3', startup: 14, rec: 37, dmg: 11, shots: 3, gap: 8 },
      fSP: { name: 'EX SUDO GIT PUSH --FORCE', startup: 15, dmg: 29, reach: 1.5, inv: [1, 13] },
      dSP: { name: 'EX RESTORE FROM BACKUP', startup: 6, undo: 2 },
    },
    exHelp: ['Three ducks. No agenda.', 'Has root access. Goes through attacks.', 'Bigger refund, no cooldown.'],
    ult: { name: 'STACK OVERFLOW', help: 'Closed as duplicate. Closed on top of you.' },
  },
  // --- the kennel six: locked until somebody signs the adoption papers ---
  {
    id: 'beagle', name: 'JOHNNY CAGED', short: 'CAGED', say: 'caged', breed: 'Beagle', style: 'Stage Combat (Method)', stance: 'star', win: 'win_caged', tall: 0.74,
    hp: 160, speed: 1.06, power: 1.02, reach: 1, weight: 1, color: '#d8a62a', bark: 1.15,
    bio: 'Action star. Does his own stunts, but not his own walks. Currently between projects, in kennel three.',
    quotes: ['That was take one. I only do take one.', 'My people will call your vet.', 'No autographs. Fine, one autograph. Fine, everybody.'],
    ending: ['Johnny Caged breaks out of the kennel.', 'The escape becomes a film trilogy.', 'The sequels go straight to squeaky toy.'],
    moves: { cross: v('cross', { next: { RK: 'roundhouse', RP: 'heavy' } }), heavy: v('heavy', { startup: 13 }) }, map: {}, throw: 'slam',
    specials: {
      SP: mv('shadowkick', 16, 10, 25, 'm', 22, 1.25, { name: 'SHADOW ZOOM KICK', kd: 'knock', blk: -13, step: 2.9, big: 1, fx: 'shadow' }),
      fSP: mv('photo', 17, 1, 28, 'h', 14, 0, { name: 'SIGNED HEADSHOT', proj: 'photo' }),
      dSP: mv('splits', 16, 4, 28, 'l', 17, 1.2, { name: 'BISCUIT TIN CHECK', kd: 'crumple', blk: -14, step: 0.4, crouch: 1, big: 1 }),
    },
    specialHelp: ['Crosses the screen before the credits.', 'Throws a glossy photo of himself. High: duck it.', 'Drops into the splits. Hits exactly where you think.'],
    ex: {
      SP: { name: "EX DIRECTOR'S CUT KICK", anim: 'shadowkick2', startup: 12, dmg: 14, kd: null, adv: 18, inv: [1, 14], rec: 32, hits: [{ at: 28, dur: 5, dmg: 18, kd: 'knock', reach: 1.6 }] },
      fSP: { name: 'EX PRESS KIT', anim: 'photo3', startup: 13, rec: 38, dmg: 10, shots: 3, gap: 8 },
      dSP: { name: 'EX SHARED UNIVERSE BISCUIT CHECK', startup: 12, dmg: 27, inv: [1, 9] },
    },
    exHelp: ['Two kicks. Goes through attacks.', 'Three photos. All of his good side.', 'Faster, harder, still the same place.'],
    ult: { name: "THAT'S A WRAP", help: 'Three takes and a very large clapperboard.' },
  },
  {
    id: 'dalmatian', name: 'MARSHALL PAW', short: 'MARSHALL', say: 'marshall', breed: 'Dalmatian', style: 'Jeet Kune Dog', stance: 'dragon', win: 'win_law', tall: 0.97,
    hp: 152, speed: 1.1, power: 0.95, reach: 1.04, weight: 1, color: '#1f9a58', bark: 1.1,
    bio: 'Retired from the fire station to follow the way of the water bowl. Talks with his paws. Cannot stop talking.',
    quotes: ['Be water bowl, my friend.', 'A hundred and one hits. I counted the spots.', 'Boards do not hit back. Vacuums do.'],
    ending: ['Marshall opens a restaurant.', 'The menu is whatever falls on the floor.', 'Five stars. The critics are also dogs.'],
    moves: { jab: v('jab', { startup: 8 }), jab2: v('jab2', { next: { RP: 'cross', LK: 'frontkick', LP: 'hook' } }), cross: v('cross', { next: { RK: 'roundhouse' } }) }, map: {}, throw: 'shoulder',
    specials: {
      SP: mv('flipkick', 14, 6, 29, 'm', 22, 1.15, { name: 'SPOT REMOVER', kd: 'launch', blk: -15, step: 0.5, big: 1, inv: [6, 14] }),
      fSP: mv('chucks', 13, 26, 20, 'm', 5, 1.3, { name: 'BONE-CHUCKS', multi: 5, kdLast: 'knock', step: 1.3, stepTo: 36, blk: -8, fx: 'chucks' }),
      dSP: mv('sweep', 17, 5, 22, 'l', 17, 1.55, { name: 'DRAGON TAIL WAG', kd: 'trip', blk: -14, width: 1.2, crouch: 1, foot: 'R', big: 1 }),
    },
    specialHelp: ['Somersault kick. Launches.', 'Two bones on a chain. Many small regrets.', 'Low, wide and very happy to see you.'],
    ex: {
      SP: { name: 'EX DOUBLE SPOT REMOVER', anim: 'flipkick2', startup: 10, dmg: 17, inv: [1, 14], rec: 38, hits: [{ at: 25, dur: 5, dmg: 16, kd: 'launch', reach: 1.5 }] },
      fSP: { name: 'EX BONE-CHUCK CYCLONE', startup: 10, active: 35, dmg: 6, step: 2.2, stepTo: 42, kdLast: 'launch', blk: -2 },
      dSP: { name: 'EX DRAGON TAIL HURRICANE', anim: 'sweep2', startup: 13, dmg: 13, inv: [1, 8], rec: 34, hits: [{ at: 28, dur: 5, dmg: 16, level: 'm', kd: 'launch', reach: 1.7 }] },
    },
    exHelp: ['Two flips. Beats anything in the air.', 'Longer, faster, ends in a launch.', 'Trips them, then sends them up.'],
    ult: { name: '101 HITS', help: 'He will count all of them. Then he calls his old job.', step: 3 },
  },
  {
    id: 'golden', name: 'LIU FANG', short: 'LIU FANG', say: 'liufang', breed: 'Golden Retriever', style: 'Shaolin Fetch', stance: 'flame', win: 'win_liu', tall: 0.9,
    hp: 171, speed: 1.0, power: 1.06, reach: 1.02, weight: 1.08, color: '#e8461e', bark: 0.95,
    bio: 'Chosen one. Loves everyone, including you, including right now while kicking you. Has the ball. Will not drop the ball.',
    quotes: ['You may have the ball. Briefly.', 'I have never met a stranger.', 'That was for the fate of the realm. Is anybody eating that?'],
    ending: ['Liu Fang saves every realm.', 'He is offered eternal life or infinite wisdom.', 'He picks the ball.'],
    moves: { frontkick: v('frontkick', { next: { RK: 'backkick' } }), cross: v('cross', { next: { LK: 'sidekick', RK: 'sweep' } }) }, map: {}, throw: 'slam',
    specials: {
      SP: mv('duck', 17, 1, 29, 'h', 17, 0, { name: 'HOT FETCH', proj: 'fire', big: 1 }),
      fSP: mv('bicycle', 17, 30, 22, 'm', 5, 1.3, { name: 'BICYCLE KIBBLE', multi: 6, kdLast: 'knock', step: 3.2, stepTo: 44, blk: -16, fx: 'embers' }),
      dSP: mv('bowl', 19, 1, 26, 'l', 13, 0, { name: 'ROLLING FETCH', proj: 'roll', kd: 'trip' }),
    },
    specialHelp: ['Flaming tennis ball. High: duck it.', 'Pedals across the arena, face first. Theirs.', 'Burning ball along the floor. Jump or block low.'],
    ex: {
      SP: { name: 'EX DOUBLES TENNIS', anim: 'fetch2', startup: 13, rec: 34, dmg: 14, shots: 2, gap: 10 },
      fSP: { name: 'EX TOUR DE KIBBLE', startup: 12, dmg: 7, kdLast: 'launch', step: 3.8, blk: -8, inv: [1, 14] },
      dSP: { name: 'EX BOWLING FOR ANKLES', startup: 13, dmg: 21, kd: 'launch', pace: 1.8 },
    },
    exHelp: ['Two flaming balls.', 'Goes through attacks and launches at the finish line.', 'Very fast. Strike.'],
    ult: { name: 'METEOR FETCH', help: 'He threw it an hour ago.' },
  },
  {
    id: 'dachshund', name: 'LEI WULOOONG', short: 'WULOOONG', say: 'wulong', breed: 'Dachshund', style: 'Drunken Sausage Fist', stance: 'drunk', win: 'win_lei', tall: 0.52,
    hp: 157, speed: 0.98, power: 0.93, reach: 1.1, weight: 0.95, color: '#7a4ad8', bark: 1.3,
    bio: 'Super police. The front half has been on the force for nine years. The back half joined last spring.',
    quotes: ['You have the right to remain, sit, and stay.', 'I would have been here sooner, but the rest of me is still arriving.', 'Crime does not pay. Neither does the force.'],
    ending: ['Lei Wulooong closes his longest case.', 'It is about as long as he is.', 'They give him a desk. He sleeps under both ends.'],
    moves: { jab: v('jab', { reach: 1.12, step: 0.36 }), cross: v('cross', { step: 0.45, next: { LK: 'lowkick', RP: 'headbutt' } }), hook: v('hook', { next: { RP: 'overhead' } }) }, map: { bRP: 'headbutt' }, throw: 'shoulder',
    specials: {
      SP: mv('longpunch', 19, 4, 27, 'h', 18, 3.1, { name: 'LOOONG ARM OF THE LAW', kd: 'knock', blk: -9, far: 1, width: 0.4, big: 1, fx: 'stretch' }),
      fSP: mv('logroll', 15, 22, 20, 'l', 14, 1.1, { name: 'DRUNKEN ROLL OVER', kd: 'trip', step: 2.5, stepTo: 37, blk: -17, crouch: 1, width: 0.8 }),
      dSP: mv('playdead', 27, 5, 24, 'm', 22, 1.25, { name: 'PLAY DEAD', kd: 'launch', blk: -10, crouch: 1, step: 0.9, big: 1, inv: [7, 23] }),
    },
    specialHelp: ['Reaches three metres without moving his feet. High: duck it.', 'Rolls at them sideways. Block low!', 'Everything misses him. Then he gets better.'],
    ex: {
      SP: { name: 'EX REALLY LOOONG ARM', startup: 15, dmg: 16, reach: 4.6, level: 'm', kd: null, pull: 1 },
      fSP: { name: 'EX BARREL ROLL OVER', startup: 11, active: 30, dmg: 9, multi: 10, kd: null, kdLast: 'launch', step: 3.2, stepTo: 41, blk: -8, inv: [1, 14] },
      dSP: { name: 'EX AWARD-WINNING PLAY DEAD', startup: 23, dmg: 34, step: 1.5, inv: [2, 24] },
    },
    exHelp: ['Grabs from almost anywhere and reels them in.', 'Rolls through attacks. Hits three times.', 'Untouchable almost at once. Hits far harder.'],
    ult: { name: 'THE LOOONG GOODBYE', help: 'You are surrounded. By one dog.', step: 1.6, reach: 1.9 },
  },
  {
    id: 'chihuahua', name: 'YAPPIMITSU', short: 'YAPPIMITSU', say: 'yappimitsu', breed: 'Chihuahua', style: 'Manji Purse Ninjutsu', stance: 'ronin', win: 'win_yap', tall: 0.54, size: 0.75,
    hp: 152, speed: 1.2, power: 1.03, reach: 0.96, weight: 0.74, color: '#9a5ae0', bark: 2.05,
    bio: 'Leader of the Manji Clan, which travels by handbag. Five pounds of honour in a sweater his grandmother knitted.',
    quotes: ['I AM NOT SHAKING FROM FEAR. I AM SHAKING FROM POWER.', 'Come back! I have not bitten the other ankle!', 'Honour weighs five pounds.'],
    ending: ['Yappimitsu steals from the rich.', 'He gives to the poor. He also bites the poor.', 'He goes home by handbag, undefeated.'],
    moves: { jab: v('jab', { startup: 8, rec: 12, step: 0.4 }), jab2: v('jab2', { step: 0.42, next: { RP: 'cross', LP: 'hook', LK: 'frontkick' } }), cross: v('cross', { step: 0.46 }), heavy: v('heavy', { step: 0.7 }), hook: v('hook', { step: 0.55, next: { RP: 'uppercut' } }), uppercut: v('uppercut', { step: 0.5 }), lowkick: v('lowkick', { step: 0.45 }), frontkick: v('frontkick', { step: 0.5 }) }, map: { bLK: 'lowkick' }, throw: 'swing',
    specials: {
      SP: mv('slash', 27, 4, 32, 'm', 26, 1.45, { name: 'UNBLOCKABLE TOOTHPICK', unb: 1, kd: 'knock', step: 0.9, big: 2, fx: 'pick' }),
      fSP: mv('helicopter', 20, 18, 22, 'm', 8, 1.15, { name: 'HELICOPTER EARS', multi: 6, kdLast: 'knock', step: 2.5, stepTo: 38, blk: -12, width: 0.8, inv: [5, 15] }),
      dSP: mv('tremble', 12, 42, 14, 'x', 0, 0, { name: 'RIGHTEOUS TREMBLING', heal: 12, fx: 'tremble' }),
    },
    specialHelp: ['Slow, and it cannot be blocked. Sidestep!', 'Flies over lows and lands on faces.', 'Trembles himself healthy. Do not let him.'],
    ex: {
      SP: { name: 'EX UNBLOCKABLE COCKTAIL SKEWER', anim: 'slash2', startup: 20, dmg: 20, kd: null, adv: 16, step: 1.3, rec: 36, hits: [{ at: 33, dur: 4, dmg: 18, kd: 'launch', reach: 1.7 }] },
      fSP: { name: 'EX ATTACK HELICOPTER EARS', startup: 16, active: 26, dmg: 8, step: 3.1, stepTo: 42, kdLast: 'launch', blk: -5, inv: [1, 20] },
      dSP: { name: 'EX RIGHTEOUS EARTHQUAKE', active: 32, heal: 27 },
    },
    exHelp: ['Two cuts. Still cannot be blocked.', 'Longer flight. Nothing hits him on the way up.', 'Shakes back far more health, sooner.'],
    ult: { name: 'TEN THOUSAND TOOTHPICKS', help: 'You are already fluff.', step: 3.1 },
  },
  {
    id: 'cat', name: 'KITTANA', short: 'KITTANA', say: 'kittana', breed: 'Cat (uninvited)', style: 'Ten Thousand Years of Spite', stance: 'feline', win: 'win_cat', tall: 0.6, size: 0.94, feline: 1,
    hp: 148, speed: 1.16, power: 0.97, reach: 1, weight: 0.86, color: '#2f7ae8', bark: 1,
    bio: 'Princess of the top shelf. Entered a dog tournament because the door was closed. Now that it is open, she is staying in the doorway.',
    quotes: ['I am not a dog. I read the rules. There are no rules.', 'You may now fill the bowl. It is half full. Fill it.', 'I was asleep for most of that.'],
    ending: ['The tournament crowns its first cat.', 'She looks at the trophy for a long time.', 'Then she pushes it off the table.'],
    moves: { jab: v('jab', { startup: 8 }), jab2: v('jab2', { next: { LP: 'hook', RP: 'cross' } }), cross: v('cross', { next: { RP: 'overhead', RK: 'sweep' } }) }, map: {}, throw: 'shoulder',
    specials: {
      SP: mv('hairball', 21, 1, 26, 'm', 13, 0, { name: 'HAIRBALL OF SHAME', proj: 'hair', adv: 14 }),
      fSP: mv('pounce', 17, 10, 23, 'm', 20, 1.2, { name: '3 A.M. POUNCE', kd: 'knock', step: 2.5, blk: -11, big: 1, inv: [5, 14] }),
      dSP: mv('knead', 13, 26, 19, 'm', 5, 1.2, { name: 'KNEADING BISCUITS', multi: 5, kdLast: 'launch', step: 0.9, stepTo: 36, blk: -9 }),
    },
    specialHelp: ['Lobbed, slow, and impossible to forget.', 'Wiggles, then arrives. Leaps over lows.', 'Six claws of affection. Launches.'],
    ex: {
      SP: { name: 'EX HAIRBALL TRILOGY', anim: 'hairball3', startup: 15, rec: 42, dmg: 9, shots: 3, gap: 9 },
      fSP: { name: 'EX 4 A.M. POUNCE, TWICE', anim: 'pounce2', startup: 13, dmg: 15, kd: 'launch', inv: [1, 16], rec: 32, hits: [{ at: 29, dur: 5, dmg: 16, kd: 'knock', reach: 1.6 }] },
      dSP: { name: 'EX ARTISAN SOURDOUGH', startup: 9, active: 36, dmg: 5, multi: 4, blk: -1 },
    },
    exHelp: ['Three of them. On the good rug.', 'Two leaps. Nothing touches her on the first.', 'Nine claws, faster, nearly safe.'],
    ult: { name: 'GRAVITY CHECK', help: 'She is looking right at you while she does it.' },
  },
];
export const byId = (id) => ROSTER.find((r) => r.id === id);
export const KENNEL = ['beagle', 'dalmatian', 'golden', 'dachshund', 'chihuahua', 'cat']; // unlockable
for (const c of ROSTER) {
  c.table = { ...BASE, ...c.moves }; for (const k in c.specials) { c.table[k] = c.specials[k]; c.table['x' + k] = { ...c.specials[k], ...c.ex[k], ex: 1 }; }
  c.table.UL = mv('ultrush', 7, 13, 34, 'm', 58, 1.3, { step: 2.6, stepTo: 19, width: 0.95, blk: -26, big: 2, inv: [1, 11], ...c.ult, ult: 1 });
  c.keys = { ...MAP, ...c.map }; for (const k in c.table) c.table[k] = { ...c.table[k], id: k };
}

export const STAGES = [
  { id: 'garden', name: 'MISHIBA GARDEN', rule: 'infinite', tagline: 'Endless arena. No walls, no mercy, no leash law.', music: 'garden' },
  { id: 'tub', name: 'THE TUB', rule: 'ringout', half: 4.4, tagline: 'Ring out! Knock them in for BATH TIME.', music: 'tub' },
  { id: 'office', name: 'OPEN-PLAN OFFICE (VACATED)', rule: 'walls', half: 4.9, tagline: 'Walled arena. Splat them on the cubicles.', music: 'office' },
  { id: 'vet', name: 'OVERNIGHT AT THE VET', rule: 'walls', half: 4.9, tagline: 'Walled arena. The kennels have opinions, and all of them are loud.', music: 'vet' },
  { id: 'show', name: 'BEST IN SHOW', rule: 'ringout', half: 4.6, pit: -0.3, out: 'IN THE FLOWERS!', tagline: 'Ring out! Three judges score every match out of 10.', music: 'show' },
  { id: 'park', name: 'DOG PARK IN FALL', rule: 'infinite', tagline: 'Endless arena. So many leaves. So many smells.', music: 'park' },
  { id: 'store', name: 'AISLE 9: PET FOOD', rule: 'walls', half: 4.6, tagline: 'Walled arena. You break it, you eat it.', music: 'store' },
];
