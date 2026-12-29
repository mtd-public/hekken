// Every arena by id. The first three live in stages.js, the later ones in files of their own.
import { CORE } from './stages.js';
import { wedges } from './kit.js';
import { loadModels, loadArt, model, art } from './models.js';
import { Vet } from './stage-vet.js';
import { Show } from './stage-show.js';
import { Park } from './stage-park.js';
import { Store } from './stage-store.js';

const ALL = { ...CORE, vet: Vet, show: Show, park: Park, store: Store };
// who: ids of the two fighters, for scenery that knows them
export const makeStage = (id, who = []) => { const s = new ALL[id](who); wedges(s.g); return s; };
// sculpts an arena needs besides the two fighters
export const stageModels = (id) => ALL[id].models || [];
export const stageReady = (id) => stageModels(id).every(model) && (ALL[id].art || []).every(art);
// everything to download before makeStage
export const prepStage = (id, onStep) => Promise.all([loadModels(stageModels(id), onStep), loadArt(ALL[id].art || [])]);
