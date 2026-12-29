// CPU vs CPU round robin. node tests/balance.mjs [seeds] [level]
import { Match } from '../js/sim.js'; import { CPU } from '../js/ai.js'; import { ROSTER, STAGES } from '../js/data.js';
const seeds = +process.argv[2] || 6, lv = +(process.argv[3] ?? 3), win = {}, how = {}, used = {}; let stuck = 0, rounds = 0, frames = 0, n = 0, bad = 0;
for (const a of ROSTER) for (const b of ROSTER) for (const s of STAGES) for (let k = 1; k <= seeds; k++) {
  const m = new Match({ p1: a.id, p2: b.id, stage: s.id, seed: k * 7919 + n * 31 + 1 }), c = [new CPU(0, lv), new CPU(1, lv)]; n++; let i = 0;
  for (; i < 60 * 60 * 6 && m.phase !== 'done'; i++) { m.step(c[0].think(m), c[1].think(m)); for (const e of m.ev) { if (e.t === 'ko') { rounds++; how[e.how] = (how[e.how] || 0) + 1; } if (e.t === 'special') used[e.name] = (used[e.name] || 0) + 1; if (e.t === 'finisher') how[e.kind] = (how[e.kind] || 0) + 1; } m.ev.length = 0; if (m.phase === 'fight') frames++; for (const f of m.f) if (!Number.isFinite(f.x + f.y + f.z + f.yaw + f.hp)) bad++; }
  if (m.phase !== 'done') { stuck++; console.log('STUCK', a.id, b.id, s.id, m.phase, m.f.map((f) => f.state)); }
  if (a.id !== b.id) for (const [f, id] of [[0, a.id], [1, b.id]]) { win[id] ||= [0, 0]; win[id][1]++; if (m.f[f].wins > m.f[1 - f].wins) win[id][0]++; }
}
console.log({ matches: n, stuck, bad, avgRoundSec: +(frames / rounds / 60).toFixed(1) }); console.log(Object.fromEntries(Object.entries(win).map(([k, [w, t]]) => [k, `${((w / t) * 100).toFixed(0)}%`]))); console.log(how); console.log(used);
process.exitCode = stuck || bad ? 1 : 0;
