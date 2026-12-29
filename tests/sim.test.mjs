// Headless checks of the fight engine: node --test tests/
import test from 'node:test'; import assert from 'node:assert/strict';
import { Match } from '../js/sim.js'; import { CPU } from '../js/ai.js'; import { ROSTER, STAGES, BTN, BASE } from '../js/data.js'; import { A, POSE_LEN, strikeFrame } from '../js/pose.js';
const N = { rel: true, f: 0, v: 0, b: 0 }, inp = (o) => ({ ...N, ...o });
const start = (p1 = 'kazoomi', p2 = 'pawl', stage = 'garden', o = {}) => { const m = new Match({ p1, p2, stage, ...o }); while (m.phase !== 'fight') m.step(N, N); return m; };
const place = (m, d) => { m.f[0].x = -d / 2; m.f[1].x = d / 2; m.f[0].z = m.f[1].z = 0; };
const press = (m, b, o = {}, hold = N, n = 60) => { for (let i = 0; i < n; i++) { m.step(i < 2 ? inp({ ...o, b }) : inp({ v: o.v && i < 4 ? o.v : 0 }), typeof hold === 'function' ? hold(i) : hold); } };

test('roster: five dogs, one engineer, three stages', () => {
  assert.equal(ROSTER.length, 6); assert.equal(STAGES.length, 3);
  assert.equal(ROSTER.filter((r) => r.id !== 'swe').length, 5);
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
  m = start('scorpooch'); place(m, 3.5); press(m, BTN.SP, {}, N, 60); assert.ok(m.dist() < 1.4, `dist ${m.dist()}`);
  m = start('kazoomi', 'swe'); place(m, 1); press(m, BTN.RP, {}, N, 60); const hp = m.f[1].hp; for (let i = 0; i < 40; i++) m.step(N, i < 2 ? inp({ b: BTN.SP, v: -1 }) : N); assert.ok(m.f[1].hp > hp);
});
test('every special can actually land from some range', () => {
  for (const c of ROSTER) for (const k of Object.keys(c.specials)) { if (c.specials[k].undo) continue; let ok = false; for (const d of [0.9, 1.4, 2, 2.6, 3.4]) { const m = start(c.id, 'pawl'); place(m, d); press(m, BTN.SP, k[0] === 'f' ? { f: 1 } : k[0] === 'd' ? { v: -1 } : {}, N, 170); if (m.f[1].hp < m.f[1].maxHp) ok = true; } assert.ok(ok, `${c.id} ${k}`); }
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
