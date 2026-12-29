// Who sits in the kennels at the vet, and what it takes to let them out. No DOM, no storage.
import { KENNEL } from './data.js';
export const GOAL = 21; // marks out of 30 that impress a Dalmatian
// r: { won, stage, marks (0 if not judged), ult (a round won by Ultimate EX), arcade (ladder finished) }
export const TASKS = {
  beagle: ['Win a match at the vet.', (r) => r.won && r.stage === 'vet'],
  dalmatian: [`Score ${GOAL} or more at the dog show.`, (r) => r.marks >= GOAL],
  golden: ['Win a match in the dog park.', (r) => r.won && r.stage === 'park'],
  dachshund: ['Win a match in the pet food aisle.', (r) => r.won && r.stage === 'store'],
  chihuahua: ['Win a round with an Ultimate EX.', (r) => !!r.ult],
  cat: ['Let the other five out. She will do the rest.', () => false],
};
// ids to set free after a match, in kennel order; got: ids already free
export function freed(got, r) {
  const out = KENNEL.filter((id) => !got.includes(id) && TASKS[id][1](r)), has = (id) => got.includes(id) || out.includes(id);
  if (r.arcade) { const n = KENNEL.find((id) => !has(id)); if (n) out.push(n); } // champions may take one home
  if (!has('cat') && KENNEL.every((id) => id === 'cat' || has(id))) out.push('cat');
  return out;
}
