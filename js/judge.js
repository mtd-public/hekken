// The judges' marks: fight statistics in, three scores out of 10 and three remarks out. No graphics, no luck.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const PANEL = [
  { id: 'barkworth', name: 'LADY BARKWORTH', trim: '#3a4ab8', likes: 'effort, flair and everybody' },
  { id: 'reginald', name: 'SIR REGINALD', trim: '#b01c2c', likes: 'accuracy, guarding and rule 14b' },
  { id: 'purr', name: 'COUNTESS PURR', trim: '#6a3a9a', likes: 'variety, Ultimates and cats' },
];
const RANKS = [[28, 'BEST IN SHOW'], [24, 'BEST OF BREED'], [19, 'GOOD DOG'], [13, 'NEEDS TRAINING'], [0, 'BAD DOG']];
// s: a fighter's stats; won: did they win the match; id, foe: who fought whom
export function judge(s, { won, id = '', foe = '' } = {}) {
  const used = Object.values(s.used), swings = used.reduce((a, b) => a + b, 0) || 1, most = Math.max(0, ...used) / swings, R = Math.max(1, s.rounds);
  // each of these is 0 (dreadful) to 1 (cannot be improved); an even win sits near a half
  const care = clamp(s.left / R / 0.75), clean = clamp((s.dmg / (s.dmg + s.taken || 1) - 0.3) / 0.55), aim = clamp((s.hits / swings - 0.25) / 0.75), guard = clamp((s.blocks + s.escapes * 2) / (R * 5)), quick = clamp(1.5 - s.secs / (R * 25));
  const show = 0.45 * clamp((s.best - 1) / 9) + 0.3 * clamp((used.length - 5) / 10) + 0.25 * clamp((s.ex + s.ult * 2) / 4), w = won ? 1 : 0, p = s.perfect ? 1 : 0;
  const L = 4.2 + 1.6 * w + 1.8 * show + 1.2 * clean + 1.4 * care + 0.8 * p, G = 1.6 + 1.9 * w + 1.9 * aim + 1.6 * guard + 1.6 * clean + 1.6 * care - (most > 0.5 && swings > 12 ? 1.2 : 0), C = 1.3 * w - 0.3 + 3.8 * show + (s.ult ? 1 : 0) + 1.5 * clean + 1.1 * quick + 1.2 * care + p;
  const cat = id === 'cat', marks = [L, G, cat ? 10 : C - (foe === 'cat' && won ? 1.5 : 0)].map((x) => clamp(Math.round(x), 1, 10)), total = marks[0] + marks[1] + marks[2];
  const lines = [
    id === 'swe' ? 'What an unusual breed. Lovely manners.' : !won ? (marks[0] < 7 ? 'You tried your best, poppet.' : 'So brave! Biscuits for everybody.') : s.perfect ? 'Not a scratch! Who is a clever darling?' : s.ult ? 'I gasped. I actually gasped!' : care < 0.3 ? 'Such a brave little soldier!' : 'Oh, that tail! That spirit!',
    s.perfect && won ? 'Flawless. I have put down my pen.' : most > 0.5 && swings > 12 ? 'One trick, repeated, is not a routine.' : id === 'swe' ? 'That is a man. The rule book is silent on this.' : guard > 0.7 ? 'Splendid guarding. Page forty-one.' : aim > 0.7 ? 'Accurate. Upright. Practically Edwardian.' : !won ? 'The rules are clear. One must win.' : aim < 0.3 ? 'A great deal of swinging. Very little hitting.' : 'Sound work. Straight back, tidy paws.',
    cat ? 'Finally. A professional.' : foe === 'cat' && won ? 'You struck a cat. I saw it.' : !won ? 'I would have preferred a nap.' : s.ult ? 'Vulgar. Excessive. Do it again.' : s.perfect ? 'Not a hair out of place. Suspicious.' : show > 0.75 ? 'Almost feline. Almost.' : show < 0.45 ? 'I have seen livelier rugs.' : 'Adequate. For a dog.',
  ];
  return { marks: PANEL.map((p, i) => ({ ...p, score: marks[i], line: lines[i] })), total, rank: RANKS.find(([n]) => total >= n)[1] };
}
