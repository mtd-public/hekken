// CPU vs CPU round robin, spread over the cores. node tests/balance.mjs [seeds] [level] [stages, comma separated]
import { Worker, isMainThread, workerData, parentPort } from 'worker_threads'; import os from 'os';
import { Match } from '../js/sim.js'; import { CPU } from '../js/ai.js'; import { ROSTER, STAGES } from '../js/data.js';
function play({ seeds, lv, part, of, stages }) {
  const out = { win: {}, how: {}, used: {}, n: 0, stuck: 0, bad: 0, rounds: 0, frames: 0, ult: {}, ex: {}, notes: [], marks: [] }, inc = (o, k, v = 1) => { o[k] = (o[k] || 0) + v; }; let n = 0;
  for (const a of ROSTER) for (const b of ROSTER) for (const s of stages) for (let k = 1; k <= seeds; k++) {
    if (n++ % of !== part) continue; const m = new Match({ p1: a.id, p2: b.id, stage: s, seed: k * 7919 + n * 31 + 1 }), c = [new CPU(0, lv), new CPU(1, lv)]; out.n++;
    for (let i = 0; i < 60 * 60 * 6 && m.phase !== 'done'; i++) { m.step(c[0].think(m), c[1].think(m)); for (const e of m.ev) { if (e.t === 'ko') { out.rounds++; inc(out.how, e.how); } if (e.t === 'special') inc(out.used, e.name); if (e.t === 'finisher') inc(out.how, e.kind); } m.ev.length = 0; if (m.phase === 'fight') out.frames++; for (const f of m.f) if (!Number.isFinite(f.x + f.y + f.z + f.yaw + f.hp + f.ex)) out.bad++; }
    if (m.phase !== 'done') { out.stuck++; out.notes.push(['STUCK', a.id, b.id, s, m.phase, ...m.f.map((f) => f.state)].join(' ')); }
    for (const f of m.f) { inc(out.ult, f.id, f.stats.ult); inc(out.ex, f.id, f.stats.ex); out.marks.push([f.id, m.f[1 - f.i].id, m.f[f.i].wins > m.f[1 - f.i].wins, f.stats]); }
    if (a.id !== b.id) for (const [f, id] of [[0, a.id], [1, b.id]]) { out.win[id] ||= [0, 0]; out.win[id][1]++; if (m.f[f].wins > m.f[1 - f].wins) out.win[id][0]++; }
  }
  return out;
}
export async function robin(seeds, lv, stages = STAGES.map((s) => s.id)) {
  const of = Math.max(1, Math.min(8, os.cpus().length)), all = await Promise.all(Array.from({ length: of }, (_, part) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { hekken: 1, seeds, lv, part, of, stages } }); w.on('message', ok); w.on('error', no); })));
  const T = all[0], add = (x, y) => { for (const k in y) if (Array.isArray(y[k])) { x[k] ||= [0, 0]; x[k][0] += y[k][0]; x[k][1] += y[k][1]; } else x[k] = (x[k] || 0) + y[k]; };
  for (const o of all.slice(1)) { for (const k of ['win', 'how', 'used', 'ult', 'ex']) add(T[k], o[k]); for (const k of ['n', 'stuck', 'bad', 'rounds', 'frames']) T[k] += o[k]; T.notes.push(...o.notes); T.marks.push(...o.marks); } return T;
}
if (!isMainThread && workerData && workerData.hekken) parentPort.postMessage(play(workerData));
else if (isMainThread && process.argv[1] === new URL(import.meta.url).pathname) {
  const T = await robin(+process.argv[2] || 2, +(process.argv[3] ?? 3), process.argv[4] ? process.argv[4].split(',') : undefined), per = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +(v / (T.n * 2 / ROSTER.length)).toFixed(2)]));
  T.notes.forEach((x) => console.log(x)); console.log({ matches: T.n, stuck: T.stuck, bad: T.bad, avgRoundSec: +(T.frames / T.rounds / 60).toFixed(1) });
  console.log('win rate', Object.fromEntries(Object.entries(T.win).map(([k, [w, t]]) => [k, `${((w / t) * 100).toFixed(0)}%`]))); console.log(T.how); console.log('Ultimate EX per match', per(T.ult)); console.log('EX per match', per(T.ex)); if (process.argv[5]) console.log(T.used); process.exitCode = T.stuck || T.bad ? 1 : 0;
}
