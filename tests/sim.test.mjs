// Headless checks of the fight engine: node --test tests/
import test from 'node:test'; import assert from 'node:assert/strict';
import { Match } from '../js/sim.js'; import { CPU } from '../js/ai.js'; import { ROSTER, STAGES, BTN, BASE, KENNEL, BAR, METER } from '../js/data.js'; import { ULTS, track, SELF, RIVAL } from '../js/ults.js'; import { judge } from '../js/judge.js'; import { TASKS, GOAL, freed } from '../js/unlock.js'; import { A, POSE_LEN, strikeFrame } from '../js/pose.js';
const N = { rel: true, f: 0, v: 0, b: 0 }, inp = (o) => ({ ...N, ...o });
const start = (p1 = 'kazoomi', p2 = 'pawl', stage = 'garden', o = {}) => { const m = new Match({ p1, p2, stage, ...o }); while (m.phase !== 'fight') m.step(N, N); return m; };
const place = (m, d) => { m.f[0].x = -d / 2; m.f[1].x = d / 2; m.f[0].z = m.f[1].z = 0; };
const press = (m, b, o = {}, hold = N, n = 60) => { for (let i = 0; i < n; i++) { m.step(i < 2 ? inp({ ...o, b }) : inp({ v: o.v && i < 4 ? o.v : 0 }), typeof hold === 'function' ? hold(i) : hold); } };

test('roster: ten dogs, one engineer, one cat; seven stages, dog show right after the vet', () => {
  assert.equal(ROSTER.length, 12); assert.equal(STAGES.length, 7); assert.deepEqual(ROSTER.filter((r) => r.id === 'swe' || r.feline).map((r) => r.id), ['swe', 'cat']);
  assert.equal(new Set(ROSTER.map((r) => r.breed)).size, 12); assert.deepEqual(ROSTER.slice(6).map((r) => r.id), KENNEL); const s = STAGES.map((x) => x.id); assert.equal(s.indexOf('show'), s.indexOf('vet') + 1);
  assert.equal(ROSTER.find((r) => r.id === 'swe').name, 'SOFTWARE ENGINEER REPLACED BY AI');
});
test('every move points at a real animation and every string at a real move', () => {
  for (const c of ROSTER) { for (const k in c.table) { const m = c.table[k]; assert.ok(A[m.anim], `${c.id}.${k} anim ${m.anim}`); assert.ok(strikeFrame(m.anim) > 0); for (const n of Object.values(m.next || {})) assert.ok(c.table[n], `${c.id}.${k} -> ${n}`); } for (const k in c.keys) assert.ok(c.table[c.keys[k]], `${c.id} key ${k}`); }
  assert.ok(POSE_LEN > 30); assert.ok(BASE.jab);
});
test('jab hits standing, whiffs on crouch', () => {
  let m = start(); place(m, 1); press(m, BTN.LP); assert.ok(m.f[1].hp < m.f[1].maxHp);
  m = start(); place(m, 1); press(m, BTN.LP, {}, inp({ v: -1 })); assert.equal(m.f[1].hp, m.f[1].maxHp);
});
test('block rules: high/mid stand, low crouch', () => {
  const run = (b, o, g) => { const m = start(); place(m, 1); press(m, b, o, inp({ b: BTN.GU, ...g })); return m.f[1].maxHp - m.f[1].hp; };
  assert.equal(run(BTN.RP, {}, {}), 0); assert.ok(run(BTN.RP, {}, { v: -1 }) > 0);
  assert.ok(run(BTN.LK, { v: -1 }, {}) > 0); assert.equal(run(BTN.LK, { v: -1 }, { v: -1 }), 0);
});
test('launcher sends the victim airborne', () => { const m = start(); place(m, 1); let top = 0; for (let i = 0; i < 70; i++) { m.step(i < 2 ? inp({ b: BTN.RP, v: -1 }) : N, N); top = Math.max(top, m.f[1].y); } assert.ok(top > 0.9, `apex ${top}`); });
test('sidestep beats a straight attack', () => {
  const m = start(); place(m, 1.35); for (let i = 0; i < 50; i++) m.step(i >= 6 && i < 8 ? inp({ b: BTN.RP, f: 1 }) : N, i === 6 ? inp({ b: BTN.SS, v: 1 }) : N);
  assert.equal(m.f[1].hp, m.f[1].maxHp);
});
test('throw connects, can be broken, and whiffs on crouch', () => {
  let m = start(); place(m, 0.9); press(m, BTN.TH, {}, N, 120); assert.ok(m.f[1].hp < m.f[1].maxHp);
  m = start(); place(m, 0.9); press(m, BTN.TH, {}, (i) => (i >= 14 && i % 4 < 2 ? inp({ b: BTN.TH }) : N), 120); assert.equal(m.f[1].hp, m.f[1].maxHp);
  m = start(); place(m, 0.9); press(m, BTN.TH, {}, inp({ v: -1 }), 120); assert.equal(m.f[1].hp, m.f[1].maxHp);
});
test('ice freezes, leash pulls, ctrl+z refunds health', () => {
  let m = start('subwoofer'); place(m, 3); let fr = false; for (let i = 0; i < 90; i++) { m.step(i < 2 ? inp({ b: BTN.SP }) : N, N); fr ||= m.f[1].state === 'frozen'; } assert.ok(fr);
  m = start('scorgion'); place(m, 3.5); press(m, BTN.SP, {}, N, 60); assert.ok(m.dist() < 1.4, `dist ${m.dist()}`);
  m = start('kazoomi', 'swe'); place(m, 1); press(m, BTN.RP, {}, N, 60); const hp = m.f[1].hp; for (let i = 0; i < 40; i++) m.step(N, i < 2 ? inp({ b: BTN.SP, v: -1 }) : N); assert.ok(m.f[1].hp > hp);
});
test('every special can actually land from some range', () => {
  for (const c of ROSTER) for (const k of Object.keys(c.specials)) { if (c.specials[k].undo || c.specials[k].heal) continue; let ok = false; for (const d of [0.9, 1.4, 2, 2.6, 3.4]) { const m = start(c.id, 'pawl'); place(m, d); press(m, BTN.SP, k[0] === 'f' ? { f: 1 } : k[0] === 'd' ? { v: -1 } : {}, N, 170); if (m.f[1].hp < m.f[1].maxHp) ok = true; } assert.ok(ok, `${c.id} ${k}`); }
});
// --- the meter ------------------------------------------------------------------
const DIRS = { SP: {}, fSP: { f: 1 }, dSP: { v: -1 } };
test('every fighter has normal specials, EX versions of them, and one Ultimate EX', () => {
  for (const c of ROSTER) {
    for (const k in DIRS) { assert.ok(c.table[k].name, `${c.id} ${k}`); assert.ok(!c.table[k].ex); const x = c.table['x' + k]; assert.ok(x.ex && /^EX /.test(x.name) && x.name !== c.table[k].name, `${c.id} x${k}`); assert.ok(A[x.anim], `${c.id} x${k} anim`); }
    assert.equal(c.specialHelp.length, 3); assert.equal(c.exHelp.length, 3); assert.ok(c.table.UL.ult && c.ult.name && c.ult.help && ULTS[c.id], c.id); assert.ok(ULTS[c.id].hits.length >= 2 && ULTS[c.id].len > 150);
  }
});
test('Ultimate EX scenes: nobody shrinks, tips over or turns before it is time', () => {
  for (const id in ULTS) {
    const U = ULTS[id], first = U.hits[0][0], p0 = track(U.v, 0, RIVAL), a0 = track(U.a, 0, SELF);
    const lean = id === 'dachshund' ? 54 : first - 26; // the coils tip their rival back early, on purpose
    for (let t = 0; t <= first - 26; t++) { const p = track(U.v, t, RIVAL); assert.ok(p.sy === 1 && p.s === 1 && (t > lean || Math.abs(p.flip - p0.flip) < 0.05), `${id} rival at ${t}`); }
    // a value may move for as long as it likes, but never from the first frame because someone forgot to hold it
    for (const [list, base] of [[U.a, SELF], [U.v, RIVAL]]) for (const k of ['yaw', 'flip', 'sy', 's']) { const own = list.filter(([, o]) => k in o); if (own.length && own[0][0] > 30 && own[0][2] !== 'cut' && own[0][1][k] !== base[k]) assert.fail(`${id}: ${k} drifts from 0 to ${own[0][0]}`); }
    assert.equal(a0.yaw, 0, id);
  }
  for (let t = 0; t <= ULTS.pawl.len; t++) assert.ok([0, Math.PI].includes(track(ULTS.pawl.a, t, SELF).yaw) || t === 76 || t === 77, 'the motorbike points where it drives');
});
test('EX costs one bar, does nothing extra without it, and lands from some range', () => {
  for (const c of ROSTER) for (const k in DIRS) {
    const m = start(c.id, 'pawl'); place(m, 2); m.f[0].ex = 150; m.ev.length = 0; m.step(inp({ ...DIRS[k], b: BTN.EX }), N); m.step(inp({ ...DIRS[k], b: BTN.EX }), N); assert.equal(m.f[0].ex, 150 - BAR, c.id + k); assert.equal(m.f[0].move.id, 'x' + k); assert.ok(m.ev.some((e) => e.t === 'special' && e.ex));
    const p = start(c.id, 'pawl'); place(p, 2); p.f[0].ex = 60; p.ev.length = 0; p.step(inp({ ...DIRS[k], b: BTN.EX }), N); p.step(N, N); assert.equal(p.f[0].ex, 60); assert.equal(p.f[0].move.id, k, 'falls back to the normal one'); assert.ok(p.ev.some((e) => e.t === 'noex'));
    if (c.table['x' + k].undo || c.table['x' + k].heal) continue; let ok = false; for (const d of [0.9, 1.4, 2, 2.6, 3.4]) { const q = start(c.id, 'pawl'); place(q, d); q.f[0].ex = 100; press(q, BTN.EX, DIRS[k], N, 170); if (q.f[1].hp < q.f[1].maxHp) ok = true; } assert.ok(ok, `${c.id} x${k} never lands`);
  }
});
test('Ultimate EX needs the full meter, empties it, and hurts more than any other move', () => {
  for (const c of ROSTER) {
    let m = start(c.id, 'pawl'); place(m, 1.6); m.f[0].ex = METER - 1; press(m, BTN.UL, {}, N, 6); assert.notEqual(m.f[0].move?.id, 'UL'); assert.equal(m.f[0].ex, METER - 1);
    m = start(c.id, 'pawl'); place(m, 1.6); m.f[0].ex = METER; let sup = 0, cine = 0; for (let i = 0; i < 420; i++) { m.ev.length = 0; m.step(i < 2 ? inp({ b: BTN.UL }) : N, N); sup ||= m.ev.some((e) => e.t === 'super'); cine ||= !!m.cine; } const lost = m.f[1].maxHp - m.f[1].hp; assert.ok(sup && cine, c.id + ' scene'); assert.ok(m.f[0].ex < BAR, c.id + ' meter spent'); assert.ok(lost >= 44 && lost <= 75, `${c.id} ultimate ${lost}`); assert.equal(m.cine, null); assert.ok(m.f.every((f) => f.y >= 0 && Number.isFinite(f.x + f.z + f.yaw)));
  }
});
test('two buttons do the same: HECK! + GUARD is EX, HECK! + GRAB is Ultimate EX, even a few frames apart', () => {
  for (const gap of [0, 3]) for (const [b, id, ex] of [[BTN.GU, 'xSP', 100], [BTN.TH, 'UL', METER]]) { const m = start(); place(m, 1.5); m.f[0].ex = ex; let seen = null; for (let i = 0; i < 16; i++) { m.step(i < gap ? inp({ b: BTN.SP }) : i < gap + 4 ? inp({ b: BTN.SP | b }) : N, N); if (m.f[0].move) seen = m.f[0].move.id; } assert.equal(seen, id, `gap ${gap}`); }
});
test('a blocked Ultimate EX does not start the scene, except the one that cannot be blocked', () => {
  for (const c of ROSTER) { const m = start(c.id, 'pawl'); place(m, 1.4); m.f[0].ex = METER; let cine = false; for (let i = 0; i < 90; i++) { m.step(i < 2 ? inp({ b: BTN.UL }) : N, inp({ b: BTN.GU })); cine ||= !!m.cine; } assert.equal(cine, !!c.table.UL.unb, c.id); }
});
test('Ultimate EX finishes a dizzy fighter', () => {
  for (const c of ROSTER) { const m = start(c.id, 'woof'); m.f[0].wins = 1; m.f[1].hp = 1; place(m, 1); let how = null; for (let i = 0; i < 1400 && m.phase !== 'done'; i++) { m.ev.length = 0; if (m.phase === 'finish') m.f[0].ex = Math.max(m.f[0].ex, m.f[0].move ? 0 : METER); m.step(m.phase === 'fight' ? inp({ b: i % 20 < 2 ? BTN.RP : 0 }) : m.phase === 'finish' && i % 12 < 2 ? inp({ b: BTN.UL }) : N, N); const e = m.ev.find((x) => x.t === 'ko'); if (e) how = e.how; } assert.equal(how, 'ULTIMATE', c.id); assert.equal(m.phase, 'done'); }
});
test('the meter fills from fighting, survives between rounds and never overflows', () => {
  const m = start(), c = [new CPU(0, 3), new CPU(1, 3)]; let top = 0, prev = null; for (let i = 0; i < 9000 && m.phase !== 'done'; i++) { m.ev.length = 0; m.step(c[0].think(m), c[1].think(m)); for (const f of m.f) { assert.ok(f.ex >= 0 && f.ex <= METER); top = Math.max(top, f.ex); } if (m.ev.some((e) => e.t === 'round')) assert.deepEqual(m.f.map((f) => f.ex), prev); prev = m.f.map((f) => f.ex); } assert.ok(top > BAR);
});
// --- dog show and kennels ---------------------------------------------------------
test('BEST IN SHOW: falling out of the ring lands in the flowers, not through the floor', () => {
  const m = start('kazoomi', 'pawl', 'show'); m.f[0].x = 3.2; m.f[1].x = 4.35; let pit = 0, low = 0; for (let i = 0; i < 260 && m.phase !== 'win'; i++) { m.ev.length = 0; m.step(m.phase === 'fight' && i % 30 < 2 ? inp({ b: BTN.RK }) : N, N); pit += m.ev.filter((e) => e.t === 'pit').length; low = Math.min(low, m.f[1].y); } assert.equal(m.result.how, 'RING OUT'); assert.equal(pit, 1); assert.equal(low, -0.3); const far = Math.max(Math.abs(m.f[1].cx), Math.abs(m.f[1].cz)) - m.stage.half; assert.ok(far > 0.4 && far < 0.95, `landed ${far} outside the ring`);
});
test('judges: whole marks from 1 to 10, better fights score better, the cat always gets a 10 from the Countess', () => {
  const S = (o = {}) => ({ hits: 0, dmg: 0, taken: 0, best: 0, ex: 0, ult: 0, blocks: 0, escapes: 0, perfect: 0, rounds: 2, left: 0, secs: 60, used: {}, ...o }), all = { jab: 5, cross: 4, heavy: 3, SP: 2, fSP: 2, dSP: 2, xSP: 1, UL: 1, sweep: 3, uppercut: 4, lowkick: 3, roundhouse: 2, frontkick: 2, hook: 1, backkick: 1 };
  const bad = judge(S({ taken: 320, used: { jab: 30 }, hits: 2, dmg: 10 }), { won: false, id: 'pawl', foe: 'woof' }), mid = judge(S({ hits: 22, dmg: 300, taken: 210, best: 5, ex: 1, ult: 1, blocks: 4, left: 0.7, used: all }), { won: true, id: 'pawl', foe: 'woof' }), top = judge(S({ hits: 34, dmg: 330, taken: 0, best: 11, ex: 3, ult: 1, blocks: 10, left: 2, perfect: 2, secs: 36, used: all }), { won: true, id: 'pawl', foe: 'woof' });
  for (const v of [bad, mid, top]) { assert.equal(v.marks.length, 3); for (const q of v.marks) { assert.ok(Number.isInteger(q.score) && q.score >= 1 && q.score <= 10); assert.ok(q.line.length > 5); } assert.equal(v.total, v.marks.reduce((a, q) => a + q.score, 0)); }
  assert.ok(bad.total < 11 && mid.total > 17 && mid.total < 26 && top.total === 30, [bad.total, mid.total, top.total].join()); assert.equal(top.rank, 'BEST IN SHOW'); assert.equal(judge(S(), { won: false, id: 'cat' }).marks[2].score, 10);
});
test('kennels: each task frees its own fighter, the cat leaves last, arcade frees one', () => {
  assert.deepEqual(Object.keys(TASKS), KENNEL); assert.deepEqual(freed([], { won: true, stage: 'vet' }), ['beagle']); assert.deepEqual(freed([], { won: false, stage: 'vet' }), []); assert.deepEqual(freed([], { won: false, stage: 'show', marks: GOAL }), ['dalmatian']); assert.deepEqual(freed([], { won: true, stage: 'show', marks: GOAL - 1 }), []);
  assert.deepEqual(freed([], { won: true, stage: 'park' }), ['golden']); assert.deepEqual(freed([], { won: true, stage: 'store' }), ['dachshund']); assert.deepEqual(freed([], { won: true, stage: 'tub', ult: true }), ['chihuahua']); assert.deepEqual(freed(['beagle'], { won: true, stage: 'vet' }), []);
  assert.deepEqual(freed(KENNEL.slice(0, 4), { ult: true }), ['chihuahua', 'cat']); assert.deepEqual(freed(['beagle'], { arcade: true }), ['dalmatian']); assert.deepEqual(freed(KENNEL, { arcade: true, won: true, stage: 'vet', ult: true }), []);
});
test('ring out on THE TUB only when hit', () => {
  const m = start('kazoomi', 'pawl', 'tub'); m.f[0].x = 3; m.f[1].x = 4.2; for (let i = 0; i < 40; i++) m.step(N, inp({ f: -1 })); assert.equal(m.phase, 'fight');
  for (let i = 0; i < 60 && m.phase === 'fight'; i++) m.step(i % 30 < 2 ? inp({ b: BTN.RK }) : N, N); assert.equal(m.result?.how, 'RING OUT');
});
test('walls stop everyone and splat', () => {
  const m = start('kazoomi', 'pawl', 'office'); m.f[0].x = 2.6; m.f[1].x = 3.7; let wall = false; for (let i = 0; i < 90; i++) { m.step(i < 2 ? inp({ b: BTN.RK }) : N, N); wall ||= m.f[1].state === 'wall'; } assert.ok(wall); assert.ok(Math.abs(m.f[1].x) <= 4.9);
});
test('finisher turns the loser into a puppy', () => {
  const m = start(); m.f[0].wins = 1; m.f[1].hp = 1; place(m, 1); let seen = null; for (let i = 0; i < 900 && m.phase !== 'done'; i++) { m.ev.length = 0; m.step(m.phase === 'fight' ? inp({ b: i % 20 < 2 ? BTN.RP : 0 }) : m.phase === 'finish' && i % 10 < 2 ? inp({ b: BTN.SP }) : N, N); const e = m.ev.find((x) => x.t === 'finisher'); if (e) seen = e.kind; } assert.equal(seen, 'PUPPALITY'); assert.equal(m.phase, 'done'); assert.equal(m.f[0].wins, 2);
});
test('same seed, same fight (deterministic)', () => {
  const run = () => { const m = new Match({ p1: 'swe', p2: 'woof', stage: 'office', seed: 42 }), a = new CPU(0, 3), b = new CPU(1, 3); for (let i = 0; i < 2500; i++) { m.ev.length = 0; m.step(a.think(m), b.think(m)); } return [m.f[0].x, m.f[0].hp, m.f[1].z, m.f[1].hp, m.round].join(); };
  assert.equal(run(), run());
});
