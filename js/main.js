// Boot, menus and match flow.
import { judge } from './judge.js';
import { Screen, LOOKS } from './render.js';
import { Director } from './view.js';
import { Match } from './sim.js';
import { CPU } from './ai.js';
import { Input, TouchPad, ACTIONS, PAD_DEFAULT, keysFor } from './input.js';
import { Audio } from './audio.js';
import { ROSTER, STAGES, KENNEL, BAR, METER, byId, BTN } from './data.js';
import { TASKS, freed } from './unlock.js';
import { prepStage, stageReady } from './arenas.js';
import { Lobby } from './lobby.js';
import { loadModels, model } from './models.js';
import { LOGO } from './logo.js';
import { pwa, initPWA, install } from './pwa.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; };
const pick = (a) => a[(Math.random() * a.length) | 0];
const BONE = '<svg viewBox="0 0 40 20"><path d="M10 6.5h20a5 5 0 1 1 5.5 3.5 5 5 0 1 1-5.500 3.500H10A5 5 0 1 1 4.500 10 5 5 0 1 1 10 6.500z"/></svg>';
const PAW = '<svg viewBox="0 0 100 100"><ellipse cx="50" cy="67" rx="25" ry="20"/><ellipse cx="17" cy="45" rx="10" ry="14" transform="rotate(-24 17 45)"/><ellipse cx="38" cy="26" rx="10.5" ry="15" transform="rotate(-7 38 26)"/><ellipse cx="62" cy="26" rx="10.5" ry="15" transform="rotate(7 62 26)"/><ellipse cx="83" cy="45" rx="10" ry="14" transform="rotate(24 83 45)"/></svg>';
const LEVELS = ['PUPPY', 'GOOD BOY', 'GUARD DOG', 'ALPHA', 'VACUUM CLEANER'];

// --- saved settings -----------------------------------------------------------
const DEF = { level: 1, rounds: 2, time: 60, look: 'ps2', music: 6, sfx: 8, voice: 9, rumble: true, touch: 'auto', tsize: 1, pads: {}, free: [], all: false };
let opt = { ...DEF }; try { opt = { ...DEF, ...JSON.parse(localStorage.getItem('hekken') || '{}') }; } catch { /* private mode */ }
const save = () => { try { localStorage.setItem('hekken', JSON.stringify(opt)); } catch { /* private mode */ } };

const screen = new Screen($('#gl')), audio = new Audio(opt), input = new Input(opt), pad = new TouchPad($('#touch'), input);
const mute = new Proxy({}, { get: () => () => {} }), open = (id) => !KENNEL.includes(id) || opt.all || opt.free.includes(id);
const dir = new Director(screen, mute); let lobby = null;
const faces = Object.fromEntries(ROSTER.map((r) => [r.id, { face: `art/face-${r.id}.webp`, bust: `art/full-${r.id}.webp` }])), stagePics = Object.fromEntries(STAGES.map((s) => [s.id, `art/stage-${s.id}.webp`]));
const G = { state: 'boot', mode: 'arcade', match: null, cpu: [null, null], paused: false, p1: 'kazoomi', p2: 'swe', stage: 'garden', ladder: [], step: 0, dummy: 'STAND' };
window.HEKKEN = { G, input, opt, dir, pwa, get lobby() { return lobby; } }; // handy for tests and the curious

// --- small UI toolkit ---------------------------------------------------------
let cur = null, items = [], idx = 0, onBack = null;
const shade = (c) => { $('#shade').className = c || ''; };
function show(id) { $$('.scr').forEach((s) => { s.hidden = s.id !== id; }); cur = id; items = []; onBack = null; }
function list(host, defs, start = 0) {
  host.replaceChildren(); items = defs.filter(Boolean).map((d, i) => { const b = el('button', 'it'); b.type = 'button'; const draw = () => { b.innerHTML = `<span>${d.label}</span>` + (d.val ? `<span class="val">${d.val()}</span>` : d.note ? `<small>${d.note}</small>` : ''); }; draw(); const it = { b, d, draw, ok: () => { if (d.change) { d.change(1); draw(); audio.play('move'); } else { audio.play(d.back ? 'back' : 'ok'); d.go(); } }, lr: (v) => { if (d.change) { d.change(v); draw(); audio.play('move'); } } }; b.addEventListener('click', () => { focus(i); it.ok(); }); b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') focus(i, true); }); host.append(b); return it; });
  focus(Math.min(start, items.length - 1), true);
}
function focus(i, quiet) { if (!items.length) return; const n = items.length; const ch = i !== idx; idx = ((i % n) + n) % n; items.forEach((it, k) => it.b.classList.toggle('on', k === idx)); const d = items[idx].d; if (cur === 's-menu') $('#menudesc').textContent = d.desc || ''; items[idx].b.scrollIntoView({ block: 'nearest' }); if (ch && !quiet) audio.play('move'); }
function listNav(k) { const P = $('#pbody'), room = cur !== 's-panel' || P.hidden ? 0 : k === 'down' ? P.scrollHeight - P.clientHeight - P.scrollTop > 2 : k === 'up' ? P.scrollTop > 2 : 0; if (room) { P.scrollBy(0, k === 'down' ? 90 : -90); return; } // long text scrolls first
  if (k === 'up') focus(idx - 1); else if (k === 'down') focus(idx + 1); else if (k === 'left') items[idx] && items[idx].lr(-1); else if (k === 'right') items[idx] && items[idx].lr(1); else if (k === 'ok') items[idx] && items[idx].ok(); else if ((k === 'back' || k === 'start') && onBack) { audio.play('back'); onBack(); } }
function panel(title, body, defs, back, start) { show('s-panel'); $('#phead').textContent = title; $('#pbody').replaceChildren(); if (body) { if (typeof body === 'string') $('#pbody').innerHTML = body; else $('#pbody').append(body); } $('#pbody').hidden = !body; list($('#plist'), defs, start); onBack = back; }

let annT = 0; function say(html, { fire = 0, md = 0, ms = 1100 } = {}) { const a = $('#ann'); a.className = md ? 'md' : ''; a.replaceChildren(el('b', fire ? 'fire' : '', html)); clearTimeout(annT); annT = setTimeout(() => a.replaceChildren(), ms); }
const nm = (c) => (c.name.length > 20 ? 'long' : '');

// --- title & menu -------------------------------------------------------------
function demo() { const R = ROSTER.filter((r) => open(r.id) && model(r.id)), a = pick(R).id; let b = pick(R).id; if (a === b) b = a === 'swe' ? 'kazoomi' : 'swe'; startMatch({ p1: a, p2: b, stage: pick(STAGES.filter((s) => stageReady(s.id))).id, demo: true }); }
function title() { G.state = 'title'; $('#hud').hidden = true; show('s-title'); shade('on'); touchUI(); demo(); audio.music('menu'); }
function menu(start = 0) {
  G.state = 'menu'; G.mode = null; input.two = false; $('#hud').hidden = true; if (!G.match || !G.match.demo) demo(); show('s-menu'); shade('left'); touchUI(); audio.music('menu');
  list($('#menulist'), [
    { label: 'Arcade', desc: 'Seven fights in seven places, then an ending. The engineer waits at the top of the ladder.', go: () => select('arcade') },
    { label: 'Versus CPU', desc: 'Pick both fighters and the arena.', go: () => select('cpu') },
    { label: 'Versus friend', desc: 'Two gamepads, or one gamepad plus the touchscreen, or a shared keyboard.', go: () => select('two') },
    { label: 'Training', desc: 'Infinite health and a very patient opponent.', go: () => select('training') },
    { label: 'Move list', desc: 'Every trick they know, EX and Ultimate included.', go: () => moves(() => menu(4), G.p1) },
    { label: 'Options', desc: 'Difficulty, rounds, graphics, sound, gamepad setup.', go: () => options(() => menu(5)) },
    !pwa.standalone() && !pwa.installed && { label: 'Install', note: pwa.ready ? 'plays offline' : '', desc: 'Put Hekken on your home screen and play with no internet.', go: installScreen },
  ], start); onBack = title;
}
function installScreen() {
  const b = () => menu(6);
  if (pwa.prompt) { install().then(() => menu(0)); return; }
  const how = !pwa.supported ? '<p>This copy is running inside another page or without HTTPS, so the browser will not let it install.</p><p>Open Hekken from its own web address (see the README) and this button will work.</p>' : pwa.ios() ? '<h2>iPad and iPhone</h2><p>1. Open this page in Safari.</p><p>2. Tap the Share button.</p><p>3. Choose <b>Add to Home Screen</b>, then <b>Add</b>.</p><p>4. Start Hekken once from the new icon while you are online. After that it works in flight mode.</p>' : '<h2>Android tablet, Chrome or Edge</h2><p>1. Open the browser menu (three dots).</p><p>2. Choose <b>Install app</b> or <b>Add to Home screen</b>.</p><p>3. Start Hekken from the new icon. It works with no internet.</p>';
  panel('Install', how + `<p class="offline">${pwa.ready ? 'All game files are already saved on this device.' : ''}</p>`, [{ label: 'Back', back: 1, go: b }], b);
}
const cyc = (a, v, d) => a[(a.indexOf(v) + d + a.length) % a.length];
function options(back, start = 0) {
  const num = (k) => ({ val: () => (opt[k] ? '▮'.repeat(opt[k] / 2) + (opt[k] % 2 ? '▯' : '') : 'off'), change: (d) => { opt[k] = Math.max(0, Math.min(10, opt[k] + d)); audio.volumes(); save(); if (k === 'voice') audio.say('goodboy'); } });
  panel('Options', null, [
    { label: 'CPU skill', val: () => LEVELS[opt.level], change: (d) => { opt.level = (opt.level + d + 5) % 5; save(); } },
    { label: 'Locked fighters', val: () => (opt.all ? 'all let out' : `${KENNEL.filter(open).length} of 6 free`), change: () => { opt.all = !opt.all; save(); } },
    { label: 'Rounds to win', val: () => opt.rounds, change: (d) => { opt.rounds = cyc([1, 2, 3], opt.rounds, d); save(); } },
    { label: 'Round time', val: () => opt.time || 'no limit', change: (d) => { opt.time = cyc([40, 60, 99, 0], opt.time, d); save(); } },
    { label: 'Graphics', val: () => LOOKS[opt.look].label, change: (d) => { opt.look = cyc(Object.keys(LOOKS), opt.look, d); screen.lean = false; screen.setLook(opt.look); save(); } },
    { label: 'Music', ...num('music') }, { label: 'Effects', ...num('sfx') }, { label: 'Announcer', ...num('voice') },
    { label: 'Rumble', val: () => (opt.rumble ? 'on' : 'off'), change: () => { opt.rumble = !opt.rumble; save(); input.rumble(0, 1, 200); } },
    { label: 'Touch controls', val: () => opt.touch, change: (d) => { opt.touch = cyc(['auto', 'on', 'off'], opt.touch, d); save(); touchUI(); } },
    { label: 'Touch size', val: () => ({ 0.85: 'small', 1: 'medium', 1.2: 'large' })[opt.tsize], change: (d) => { opt.tsize = cyc([0.85, 1, 1.2], opt.tsize, d); save(); touchUI(); } },
    { label: 'Keyboard controls', go: () => keyList(() => options(back, 11)) },
    { label: 'Gamepad setup', go: () => padSetup(() => options(back, 12)) },
    document.documentElement.requestFullscreen && !pwa.standalone() && { label: 'Full screen', go: () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); } },
    { label: 'Done', back: 1, go: back },
  ], back, start);
}
function keyList(back) {
  const caps = (a) => a.map((k) => `<span class="k d">${k}</span>`).join(''), row = (n, ...c) => `<b>${n}</b>` + c.map((x) => `<kbd>${caps(x)}</kbd>`).join('');
  const move = (pl) => ['u', 'l', 'd', 'r'].flatMap((d) => keysFor(pl, d));
  panel('Keyboard controls', `<div class="keys"><i></i><i>Player 1</i><i>Player 2</i>${row('Move', move(0), move(1))}${ACTIONS.map(([, bit, n]) => row(n, keysFor(0, bit), keysFor(1, bit))).join('')}</div>
    <div class="keys two">${row('Pause', [...keysFor(2, 'start'), 'Esc'])}${row('Menus: choose, go back', ['Enter', 'Esc'])}</div><p>Playing alone, you can use either set. Tap up or down to sidestep, hold away from the other fighter to block.</p><p>EX also works as HECK! + Guard, Ultimate EX as HECK! + Grab.</p>`, [{ label: 'Done', back: 1, go: back }], back);
}
let padLoop = null;
function padSetup(back) {
  const body = el('div'); body.innerHTML = '<p id="padname"></p><div class="padview" id="padview"></div><p id="padmap"></p><p id="padask"></p>'; const steps = [...ACTIONS.map((a) => [a[0], a[2]]), ['PAUSE', 'Pause']]; const names = (i) => ['A / ✕', 'B / ○', 'X / □', 'Y / △', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right', 'Home'][i] || 'button ' + i;
  const done = () => { input.capture = null; padLoop = null; back(); };
  const remap = () => { const s = input.padState[0]; if (!s) { audio.play('error'); return; } const id = s.id, m = {}; let k = 0; const ask = () => { $('#padask').innerHTML = `Press the button for <b>${steps[k][1]}</b> (${k + 1} of ${steps.length})`; }; ask(); input.capture = (q, n) => { if (q.id !== id) return; m[steps[k][0]] = n; k++; audio.play('move'); if (k < steps.length) ask(); else { opt.pads[id] = m; save(); $('#padask').innerHTML = 'Saved for this gamepad.'; audio.play('ok'); setTimeout(() => { input.capture = null; }, 250); } }; };
  panel('Gamepad setup', body, [{ label: 'Change buttons', go: remap }, { label: 'Use standard buttons', go: () => { const s = input.padState[0]; if (s) { delete opt.pads[s.id]; save(); $('#padask').textContent = 'Standard buttons restored.'; } } }, { label: 'Done', back: 1, go: done }], done);
  padLoop = () => { const s = input.padState && input.padState[0]; $('#padname').textContent = s ? `Connected: ${s.id.replace(/\(.*$/, '').trim() || 'gamepad'}${input.padState.length > 1 ? ` and ${input.padState.length - 1} more` : ''}` : 'No gamepad yet. Pair it in the tablet’s Bluetooth settings, then press any button on it.'; const v = $('#padview'); if (!s) { v.replaceChildren(); $('#padmap').textContent = ''; return; } if (v.children.length !== s.raw.length) v.replaceChildren(...s.raw.map((_, i) => el('i', '', String(i)))); s.raw.forEach((b, i) => v.children[i].classList.toggle('on', b)); const m = input.mapFor(s.p); $('#padmap').textContent = ACTIONS.map((a) => `${a[2]}: ${names(m[a[0]])}`).join('  ·  ') + `  ·  Pause: ${names(m.PAUSE)}. EX also works as HECK! + Guard, Ultimate EX as HECK! + Grab.`; };
}
// --- move list ----------------------------------------------------------------
const key = (s) => s.split(' ').map((t) => ({ F: '<span class="k d">►</span>', B: '<span class="k d">◄</span>', D: '<span class="k d">▼</span>', U: '<span class="k d">▲</span>' })[t] || (/^[LR]P$/.test(t) ? `<span class="k p">${t}</span>` : /^[LR]K$/.test(t) ? `<span class="k f">${t}</span>` : t === 'HECK' ? '<span class="k s">HECK</span>' : t === 'EX' ? '<span class="k x">EX</span>' : t === 'ULT' ? '<span class="k x">ULTIMATE</span>' : /^(GRAB|GUARD)$/.test(t) ? `<span class="k">${t}</span>` : ` ${t} `)).join('');
const nice = { jab: 'Paw jab', jab2: 'Paw jab', cross: 'Long paw', heavy: 'Body blow', overhead: 'Overhead bonk', uppercut: 'Launcher', lowjab: 'Low jab', frontkick: 'Two-paw shove', sidekick: 'Mule kick', roundhouse: 'High mule kick', lowkick: 'Ankle swipe', sweep: 'Hind-leg sweep', backkick: 'Double-barrel mule kick', hook: 'Chomp', headbutt: 'Headbutt', typing: 'Furious typing', keyboard: 'Mechanical keyboard' };
function moveHTML(id) {
  const c = byId(id), row = (n, k, t = '') => `<div class="mv"><b>${n}</b>${t ? `<span>${t}</span>` : ''}<kbd>${key(k)}</kbd></div>`, sp = c.specials; const strings = []; const walk = (m, k, d) => { const n = c.table[m].next || {}; let leaf = true; for (const b in n) { leaf = false; if (d < 4) walk(n[b], k + ' ' + b, d + 1); } if (leaf && d > 1) strings.push([k, nice[m] || m]); }; walk(c.keys.LP, 'LP', 1); if (c.table[c.keys.LK].next) walk(c.keys.LK, 'LK', 1);
  return `<p>${c.breed}. ${c.style}. ${c.bio}</p><h2>HECK! moves</h2>` + [['SP', 'HECK'], ['fSP', 'F HECK'], ['dSP', 'D HECK']].map(([k, n], i) => row(sp[k].name, n, c.specialHelp[i])).join('') + `<h2>EX moves: one bar of meter</h2>` + [['SP', 'EX'], ['fSP', 'F EX'], ['dSP', 'D EX']].map(([k, n], i) => row(c.ex[k].name, n, c.exHelp[i])).join('') + '<h2>Ultimate EX: a full meter</h2>' + row(c.ult.name, 'ULT', c.ult.help + ' Also ends a fight when they are dizzy.') + '<p>No EX button within reach? HECK! + GUARD is EX, HECK! + GRAB is Ultimate EX. Hitting, getting hit and blocking fill the meter.</p><h2>Strings</h2>' + strings.map(([k, n]) => row('Ends in ' + n.toLowerCase(), k)).join('') + row('Cancel into a HECK! move', 'LP HECK', 'After a paw jab, long paw, body blow, chomp or shove connects') +
    '<h2>Everybody knows</h2>' + row(nice[c.keys.dRP], 'D RP', 'Pops them up. Keep hitting') + row(nice[c.keys.fRP], 'F RP') + row(nice[c.keys.bRP], 'B RP') + row(nice[c.keys.fLK], 'F LK', 'Pushes far. Good near edges and walls') + row(nice[c.keys.RK], 'RK', 'Tracks sidesteps. Can be ducked') + row(nice[c.keys.dRK], 'D RK', 'Must be blocked crouching') + row(nice[c.keys.bRK], 'B RK') + row(nice[c.keys.bLP], 'B LP') + row('Grab', 'GRAB', 'Also LP + LK together. Press GRAB to escape one') + row('Hit them while they are down', 'RP or RK') +
    '<h2>Moving</h2>' + row('Guard', 'B or GUARD', 'Hold down as well to guard low') + row('Dash, then run', 'F F') + row('Hop back', 'B B') + row('Sidestep', 'U or D', 'Tap. Hold up to jump, hold down to crouch') + '<p>On the last round, press HECK! close to a dizzy loser for a finisher.</p>';
}
function moves(back, id = 'kazoomi') { const w = el('div'), tabs = el('div', 'tabs'), body = el('div'); w.append(tabs, body); let i = ROSTER.findIndex((r) => r.id === id); const draw = () => { tabs.replaceChildren(...ROSTER.map((r, k) => { const b = el('button', k === i ? 'on' : '', r.short); b.onclick = () => { i = k; draw(); }; return b; })); body.innerHTML = moveHTML(ROSTER[i].id); $('#pbody').scrollTop = 0; }; panel('Move list', w, [{ label: 'Next fighter', note: '◄ ►', go: () => { i = (i + 1) % ROSTER.length; draw(); } }, { label: 'Back', back: 1, go: back }], back, 1); draw(); items[0].lr = items[1].lr = (v) => { i = (i + v + ROSTER.length) % ROSTER.length; draw(); }; }

// --- character select ---------------------------------------------------------
const SEL = { c: [0, 5], lock: [false, false], phase: 0 };
function select(mode) {
  G.state = 'select'; G.mode = mode; input.two = mode === 'two'; stopMatch(); if (!lobby) lobby = new Lobby(screen); show('s-select'); shade(''); touchUI(); audio.music('select'); audio.say('select');
  $('#selhead').textContent = mode === 'two' ? 'Select your puppies' : 'Select your puppy'; SEL.lock = [false, false]; SEL.phase = 0; if (!open(G.p1)) G.p1 = 'kazoomi'; if (!open(G.p2)) G.p2 = 'swe'; SEL.c = [ROSTER.findIndex((r) => r.id === G.p1), ROSTER.findIndex((r) => r.id === G.p2)];
  $('#grid').replaceChildren(...ROSTER.map((r, i) => { const b = el('button', open(r.id) ? 'cell' : 'cell shut'); b.type = 'button'; b.dataset.n = open(r.id) ? r.short : 'Locked'; b.dataset.p2 = mode === 'two' ? '2P' : 'CPU'; b.style.backgroundImage = `url(${faces[r.id].face})`; b.addEventListener('click', () => { const p = SEL.lock[0] ? 1 : 0; if (p === 1 && SEL.phase !== 1 && mode !== 'two') return; if (SEL.c[p] === i || matchMedia('(hover:hover)').matches) { SEL.c[p] = i; drawSel(); lock(p); } else { SEL.c[p] = i; audio.play('move'); drawSel(); } }); return b; }));
  drawSel();
}
const show2 = () => G.mode === 'two' || SEL.phase >= 1;
function drawSel() {
  $('#selhint').textContent = input.last === 'touch' || (input.last === 'none' && matchMedia('(pointer:coarse)').matches) ? 'Tap once to look, tap again to pick' : '';
  [...$('#grid').children].forEach((b, i) => { b.classList.toggle('c1', SEL.c[0] === i); b.classList.toggle('c2', show2() && SEL.c[1] === i); b.classList.toggle('lock1', SEL.lock[0] && SEL.c[0] === i); });
  [0, 1].forEach((p) => { const box = $('.i' + (p + 1)); if (p && !show2()) { lobby.set(1, null); box.innerHTML = ''; return; } const r = ROSTER[SEL.c[p]], shut = !open(r.id); if (model(r.id)) lobby.set(p, r.id, shut); else { lobby.set(p, null); loadModels([r.id]).then(() => { if (G.state === 'select') drawSel(); }, () => {}); } if (shut) { box.innerHTML = `<b>LOCKED</b><em>In a kennel at the vet</em><p class="task">${TASKS[r.id][0]}</p><p>Winning Arcade also lets one out.</p>`; return; } if (SEL.lock[p]) lobby.cheer(p); else lobby.relax(p); const bar = (n, v) => `<div class="st"><i>${n}</i><u style="--w:${Math.round(v * 100)}%"></u></div>`;
    box.innerHTML = `<b class="${nm(r)}">${r.name}</b><em>${r.breed}</em>${bar('Power', (r.power - 0.72) / 0.5)}${bar('Speed', (r.speed - 0.7) / 0.52)}${bar('Tough', (r.hp - 118) / 64)}${bar('Dog', r.id === 'swe' ? 0.06 : r.feline ? 0 : 1)}<p>${r.bio}</p>`; });
}
function lock(p) {
  if (SEL.lock[p]) return; const r = ROSTER[SEL.c[p]]; if (!open(r.id)) { audio.play('error'); const t = $(`.i${p + 1} .task`); if (t) { t.classList.remove('no'); void t.offsetWidth; t.classList.add('no'); } return; } if (!model(r.id)) return; SEL.lock[p] = true; if (p) G.p2 = r.id; else G.p1 = r.id; audio.play('lock'); audio.say(r.say); drawSel();
  const wait = r.id === 'swe' ? 2300 : 1100;
  if (G.mode === 'arcade') { later(wait, startArcade); return; } if (G.mode === 'two') { if (SEL.lock[0] && SEL.lock[1]) later(wait, stageSelect); return; }
  if (p === 0) { SEL.phase = 1; if (SEL.c[1] === SEL.c[0]) do SEL.c[1] = (SEL.c[1] + 1) % ROSTER.length; while (!open(ROSTER[SEL.c[1]].id)); $('#selhead').textContent = G.mode === 'training' ? 'Select a sparring partner' : 'Select an opponent'; drawSel(); } else later(wait, stageSelect);
}
let laterT = 0; function later(ms, f) { clearTimeout(laterT); const s = G.state; laterT = setTimeout(() => { if (G.state === s) f(); }, ms); }
function selNav(e) {
  let p = G.mode === 'two' ? e.p : SEL.phase; if (G.mode === 'two' && e.src === 'key' && !input.padState.length && e.code && /^(Enter)$/.test(e.code)) p = SEL.lock[0] ? 1 : 0;
  if (e.k === 'back') { clearTimeout(laterT); if (SEL.phase === 1 && SEL.lock[0] && !SEL.lock[1] && G.mode !== 'two') { SEL.phase = 0; SEL.lock[0] = false; $('#selhead').textContent = 'Select your puppy'; drawSel(); audio.play('back'); } else if (G.mode === 'two' && SEL.lock[p]) { SEL.lock[p] = false; drawSel(); audio.play('back'); } else { audio.play('back'); menu(); } return; }
  if (SEL.lock[p]) return; const W = getComputedStyle($('#grid')).gridTemplateColumns.split(' ').length, c = SEL.c[p], col = c % W, row = (c / W) | 0; let n = c; if (e.k === 'left') n = row * W + ((col + W - 1) % W); if (e.k === 'right') n = row * W + ((col + 1) % W); const rows = Math.ceil(ROSTER.length / W); if (e.k === 'up') n = ((row + rows - 1) % rows) * W + col; if (e.k === 'down') n = ((row + 1) % rows) * W + col; if (n !== c) { SEL.c[p] = n; audio.play('move'); drawSel(); } if (e.k === 'ok' || e.k === 'start') lock(p);
}
function stageSelect() {
  G.state = 'stage'; show('s-stage'); shade('deep'); audio.say('stage'); const host = $('#stages'); let si = Math.max(0, STAGES.findIndex((s) => s.id === G.stage));
  const all = [...STAGES, { id: '', name: 'ANYWHERE', tagline: 'Let the leash decide.' }], N = all.length;
  const cards = all.map((s, i) => { const b = el('button', 'stg', s.id ? `<img alt="" src="${stagePics[s.id]}"><b>${s.name}</b>` : `<i>${PAW}</i><b>${s.name}</b>`); b.type = 'button'; b.addEventListener('click', () => { si = i; draw(); go(); }); return b; }); host.replaceChildren(...cards); const draw = () => { cards.forEach((c, i) => c.classList.toggle('on', i === si)); $('#stgtag').textContent = all[si].tagline; cards[si].scrollIntoView({ block: 'nearest' }); if (all[si].id) prepStage(all[si].id).catch(() => {}); }; draw();
  const go = () => { G.stage = all[si].id || pick(STAGES).id; audio.play('lock'); versus(); }; G.stageNav = (k) => { const W = getComputedStyle(host).gridTemplateColumns.split(' ').length, d = { left: -1, right: 1, up: -W, down: W }[k]; if (d) { si = (si + d + N) % N; draw(); audio.play('move'); } if (k === 'ok' || k === 'start') go(); if (k === 'back') { audio.play('back'); select(G.mode); } };
}
// --- arcade -------------------------------------------------------------------
const WALK = ['tub', 'park', 'vet', 'show', 'store', 'garden', 'office'];
function startArcade() { const last = G.p1 === 'swe' ? 'kazoomi' : 'swe'; const o = ROSTER.map((r) => r.id).filter((r) => r !== G.p1 && r !== last && model(r)); for (let i = o.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [o[i], o[j]] = [o[j], o[i]]; } G.ladder = [...o.slice(0, WALK.length - 1), last]; G.step = 0; nextArcade(); }
function nextArcade() { G.p2 = G.ladder[G.step]; G.stage = WALK[G.step]; if (G.p1 === 'swe') G.stage = { garden: 'office', office: 'garden' }[G.stage] || G.stage; versus(); } // everybody fights the boss at home
function versus() {
  G.state = 'vs'; const a = byId(G.p1), b = byId(G.p2), st = STAGES.find((s) => s.id === G.stage); show('s-vs'); shade(''); touchUI(); for (const [q, c] of [['.vs.a', a], ['.vs.b', b]]) { const n = $(q); n.querySelector('img').src = faces[c.id].bust; const t = n.querySelector('b'); t.textContent = c.name; t.className = nm(c); n.querySelector('span').textContent = c.style; }
  $('#vsstage').textContent = (G.mode === 'arcade' ? `Fight ${G.step + 1} of ${WALK.length}  ·  ` : '') + st.name; audio.play('gong'); audio.music(st.music); wake(); stopMatch(); const t0 = performance.now(), prep = Promise.all([loadModels([G.p1, G.p2]), prepStage(G.stage)]);
  // build the arena behind the VS screen, then open the curtain
  later(420, () => prep.then(() => { if (G.state !== 'vs') return; buildMatch({ p1: G.p1, p2: G.p2, stage: G.stage }); later(Math.max(60, 2100 - performance.now() + t0), beginMatch); }, () => { if (G.state === 'vs') panel('Not downloaded yet', '<p>This place or fighter is not on the device yet, and there is no connection. Try again when you are online.</p>', [{ label: 'Main menu', back: 1, go: () => menu() }], () => menu()); }));
}
// --- match --------------------------------------------------------------------
let fps = 0, acc = 0, lastT = 0;
function stopMatch() { if (dir.scene) dir.unload(); G.match = null; $('#hud').hidden = true; $('#ann').replaceChildren(); }
function buildMatch({ p1, p2, stage, demo: isDemo }) {
  const m = new Match({ p1, p2, stage, rounds: opt.rounds, time: opt.time, seed: (Math.random() * 1e9) | 0, mode: isDemo ? 'demo' : G.mode }); m.demo = !!isDemo; dir.audio = isDemo ? mute : audio; dir.load(m); dir.onEvent = isDemo ? null : onEvent; dir.rumble = isDemo ? () => {} : (i, a, ms) => { if (!G.cpu[i]) input.rumble(i, a, ms); }; G.match = m; G.paused = false; G.marks = null; m.didReplay = 0;
  const lv = G.mode === 'arcade' ? Math.min(4, opt.level + [0, 0, 0, 0, 1, 1, 1][G.step]) : opt.level; G.cpu = isDemo ? [new CPU(0, 3), new CPU(1, 3)] : [null, G.mode === 'two' ? null : new CPU(1, lv)];
}
function startMatch(o) { buildMatch(o); if (!o.demo) beginMatch(); }
function beginMatch() {
  const m = G.match; G.state = 'fight'; G.ultKO = false; show(null); shade(''); pad.release(); $('#hud').hidden = false; $$('.side').forEach((s, i) => { const c = m.f[i].ch, n = s.querySelector('.nm'); n.textContent = c.name; n.className = 'nm ' + nm(c); s.querySelector('.bones').innerHTML = BONE.repeat(m.need); }); $('#rep').hidden = true; hud(true); touchUI(); tip(); for (const e of m.ev) onEvent(e); m.ev.length = 0;
}
let H = {}; function hud(force) {
  const m = G.match; if (!m || m.demo) return; if (force) H = {}; $$('.side').forEach((s, i) => { const f = m.f[i], w = Math.max(0, (f.hp / f.maxHp) * 100).toFixed(1); if (H['h' + i] !== w) { H['h' + i] = w; s.querySelector('.hp').style.width = s.querySelector('.lag').style.width = w + '%'; s.classList.toggle('low', +w <= 25 && +w > 0); } if (H['w' + i] !== f.wins) { H['w' + i] = f.wins; [...s.querySelectorAll('.bones svg')].forEach((b, k) => b.classList.toggle('w', k < f.wins)); } });
  m.f.forEach((f, i) => { const x = Math.floor(f.ex); if (H['x' + i] === x) return; H['x' + i] = x; const e = $$('.exm')[i], full = f.ex >= METER; [...e.querySelectorAll('i')].forEach((q, k) => { const v = Math.max(0, Math.min(1, f.ex / BAR - k)); q.style.setProperty('--v', v.toFixed(2)); q.classList.toggle('on', v >= 1); }); e.classList.toggle('full', full); if (i === (G.mode === 'two' && (input.padState || []).length === 1 ? 1 : 0)) { const c = $('#touch').classList; c.toggle('hasex', f.ex >= BAR); c.toggle('hasult', full); } });
  const t = m.timeMax && m.mode !== 'training' ? String(m.time).padStart(2, '0') : '∞'; if (H.t !== t) { H.t = t; $('#clock').textContent = t; $('.clock').classList.toggle('hot', m.time <= 10 && m.timeMax > 0 && m.mode !== 'training'); }
}
const timers = {}; const flash = (q, html, ms) => { const e = $(q); e.innerHTML = html; e.classList.add('on'); clearTimeout(timers[q]); timers[q] = setTimeout(() => e.classList.remove('on'), ms); };
const PRAISE = ['', '', 'Good', 'Good boy', 'Very good boy', 'Best boy', 'Best boy ever'];
function onEvent(e) {
  const m = G.match; switch (e.t) {
    case 'round': $('#rep').hidden = true; say(e.final && m.round > 1 ? 'FINAL ROUND' : 'ROUND ' + e.n, { md: 1, ms: 1250 }); audio.say(e.final && m.round > 1 ? 'final' : 'r' + Math.min(3, e.n)); m.repDone = false; break;
    case 'fightcall': say('FIGHT!', { fire: 1, ms: 700 }); audio.say('fight'); break;
    case 'hit': if (e.combo > 1) { const o = m.f[e.i]; flash('.combo.p' + (2 - e.i), `<b>${e.combo}</b> HITS<small>${PRAISE[Math.min(6, e.combo)]}! ${Math.round(o.comboDmg)} damage</small>`, 1300); } else if (e.counter) flash('.combo.p' + (2 - e.i), '<small>COUNTER!</small>', 800); if (e.throw) flash('.call.p' + (2 - e.i), m.f[1 - e.i].thr ? m.f[1 - e.i].thr.name : 'GRAB', 1300); break;
    case 'comboEnd': if (e.n >= 5) audio.say('goodboy'); break;
    case 'super': say(e.name, { fire: 1, md: 1, ms: 1500 }); audio.say('ult'); break;
    case 'exfull': flash('.call.p' + (e.i + 1), 'ULTIMATE EX READY', 1500); break;
    case 'noex': if (!G.cpu[e.i]) flash('.call.p' + (e.i + 1), e.need > 1 ? 'Ultimate EX needs a full meter' : 'EX needs one bar', 900); break;
    case 'special': if (e.ult) break; if (e.ex) audio.say('ex'); flash('.call.p' + (e.i + 1), e.name, 1300); if (e.id === 'SP' && m.f[e.i].id === 'scorgion') audio.say('fetch'); break;
    case 'undo': if (!e.ok) flash('.call.p' + (e.i + 1), 'MERGE CONFLICT (cooling down)', 1200); else if (e.heal) flash('.call.p' + (e.i + 1), `CTRL+Z  +${Math.round(e.heal)}`, 1300); break;
    case 'throwBreak': say('ESCAPED', { md: 1, ms: 600 }); break; case 'rage': audio.play('rage'); break; case 'tick': audio.play('tick'); break;
    case 'finishcall': say('FINISH THEM!', { fire: 1, md: 1, ms: 1900 }); audio.say('finish'); $('#tip').textContent = G.cpu[0] ? '' : e.i === 0 ? '' : 'Get close and press HECK!'; break;
    case 'finisher': audio.music('win'); later(900, () => { say(e.kind, { fire: 1, md: 1, ms: 2300 }); audio.say(e.kind.toLowerCase()); }); break;
    case 'ko': $('#tip').textContent = ''; if (e.how === 'ULTIMATE' && e.w >= 0 && !G.cpu[e.w]) G.ultKO = true; if (e.how === 'FINISH') break; { const T = { KO: ['K.O.', 'ko'], PERFECT: ['K.O.', 'ko'], 'RING OUT': [m.stage.out || 'BATH TIME!', m.stage.out ? 'ringout2' : 'ringout'], ULTIMATE: ['ULTIMATE K.O.', 'ultko'], 'TIME UP': ['TIME UP', 'time'], 'DOUBLE KO': ['DOUBLE K.O.', 'dko'] }[e.how]; say(T[0], { fire: 1, md: T[0].length > 5, ms: 1500 }); audio.say(T[1]); if (e.how === 'PERFECT') later(1600, () => { say('PERFECT!<small>such good boy</small>', { md: 1, ms: 1500 }); audio.say('perfect'); }); } break;
    case 'winpose': { const w = m.f[e.i]; if (m.over) { audio.music('win'); say(`${w.ch.short}<small>WINS</small>`, { md: 1, ms: 2700 }); const d = audio.say(w.ch.say); audio.say('wins', 1, d + 0.05); } break; }
    case 'phase': if (e.p === 'done') { if (m.stage.id === 'show' && m.mode !== 'training') verdict(); else matchOver(); } break;
  }
}
function tip() { const t = $('#tip'); if (m0() !== 'training' && G.step === 0 && !G.tipped) { G.tipped = 1; t.textContent = input.last === 'touch' ? 'Tap the stick up or down to sidestep. Hold back or GUARD to block.' : 'Tap up or down to sidestep. Hold back to block.'; setTimeout(() => { if (t.textContent.startsWith('Tap')) t.textContent = ''; }, 7000); } else t.textContent = G.mode === 'training' ? 'Training. Pause for the dummy menu and move list.' : ''; }
const m0 = () => G.mode;
function dummyInput(m) { const o = { rel: true, f: 0, v: 0, b: 0 }; if (G.dummy === 'CROUCH') o.v = -1; if (G.dummy === 'GUARD') { const a = m.f[0]; o.b = BTN.GU; o.v = a.state === 'attack' && a.move.level === 'l' ? -1 : 0; } if (G.dummy === 'JUMP') o.v = 1; return o; }
let slowC = 0;
// --- dog show: three signs, one total ------------------------------------------
const marksHTML = (v, n = 3) => v.marks.map((q, i) => `<div class="mk${i < n ? ' on' : ''}"><b>${i < n ? q.score : ''}</b><span>${q.name}</span></div>`).join('');
function verdict() {
  const m = G.match, who = G.mode === 'two' ? (m.f[0].wins > m.f[1].wins ? 0 : 1) : 0, f = m.f[who], o = m.f[1 - who], v = G.marks = judge(f.stats, { won: f.wins > o.wins, id: f.id, foe: o.id }); v.who = who; v.name = f.ch.short;
  if (!dir.startVerdict(v, who)) { G.marks = null; matchOver(); return; } G.state = 'verdict'; $('#hud').hidden = true; $('#ann').replaceChildren(); $('#rep').hidden = true; touchUI(); audio.music('show'); const b = $('#verdict'), t = b.querySelector('.vt'), j = b.querySelector('.vj'), z = b.querySelector('.vz'); b.hidden = false; j.className = 'vj'; z.className = 'vz'; t.className = 'vt on'; t.textContent = 'The judges have decided'; audio.say('judges');
  dir.stage.cue = (k, n) => {
    if (k === 'mark') { const q = v.marks[n]; t.className = 'vt'; j.className = 'vj on'; j.innerHTML = `<b>${q.name}</b><q>${q.line}</q>`; audio.play(q.score >= 8 ? 'ok' : q.score >= 5 ? 'lock' : 'error'); audio.say('abc'[n] + q.score, 1, 0.12); }
    if (k === 'total') { t.className = 'vt'; j.className = 'vj'; z.className = 'vz on'; z.innerHTML = `<div class="marks">${marksHTML(v)}</div><p><b>${v.total}<small>/30</small></b> ${v.rank}</p>`; audio.play('gong'); audio.say({ 'BEST IN SHOW': 'best', 'BEST OF BREED': 'breed', 'GOOD DOG': 'gooddog', 'NEEDS TRAINING': 'training' }[v.rank] || 'baddog', 1, 0.5); }
  };
}
function fightTick() {
  const m = G.match; if (!m) return; if (G.state === 'verdict') { if (!dir.tickVerdict()) { dir.vd = null; $('#verdict').hidden = true; matchOver(); } return; } if (dir.replay) { if (!dir.tickReplay()) { $('#rep').hidden = true; dir.snap = true; } return; }
  if (dir.slowT > 0) { dir.slowT--; if (++slowC % 3) { dir.finishTick(0.34); return; } }
  if (!m.demo && m.phase === 'ko' && m.pf > 105 && !m.repDone && m.result && !m.result.fin && /^(KO|PERFECT)$/.test(m.result.how) && m.result.w >= 0) { m.repDone = true; if (dir.startReplay()) { $('#rep').hidden = false; return; } }
  const a = G.cpu[0] ? G.cpu[0].think(m) : input.read(0), b = m.mode === 'training' && G.dummy !== 'CPU' ? dummyInput(m) : G.cpu[1] ? G.cpu[1].think(m) : input.read(1);
  m.step(a, b); dir.tick(); m.ev.length = 0; if (m.demo && m.phase === 'done') demo(); else hud();
}
function pause() {
  if (G.state !== 'fight' || G.paused) return; G.paused = true; pad.release(); audio.play('ok'); shade('deep'); $('#pause').hidden = true; $('#touch').hidden = true; const res = () => { G.paused = false; show(null); shade(''); touchUI(); };
  panel('Paused', null, [{ label: 'Resume', go: res }, { label: 'Move list', go: () => moves(() => { G.paused = false; pause(); }, G.p1) }, G.mode === 'training' && { label: 'Dummy', val: () => G.dummy, change: (d) => { G.dummy = cyc(['STAND', 'CROUCH', 'GUARD', 'JUMP', 'CPU'], G.dummy, d); } }, { label: 'Options', go: () => options(() => { G.paused = false; pause(); }) }, { label: 'Change fighters', go: () => select(G.mode) }, { label: 'Main menu', go: () => { stopMatch(); menu(); } }], res);
}
// --- letting them out -----------------------------------------------------------
function release(r, next) {
  const out = opt.all ? [] : freed(opt.free, r); if (!out.length) { next(); return; } opt.free = [...opt.free, ...out]; save(); const card = () => {
    const c = byId(out.shift()); G.state = 'unlock'; $('#ann').replaceChildren(); $('#hud').hidden = true; touchUI(); show('s-quote'); shade(''); $('#qmarks').hidden = true; $('#qimg').src = faces[c.id].bust; $('#qname').textContent = 'NEW FIGHTER'; $('#qtext').textContent = `${c.name} is out of the kennel.\n${c.breed}. ${c.style}.`; audio.play('gong'); const d = audio.say(c.feline ? 'unlockcat' : 'unlock'); audio.say(c.say, 1, d + 0.15); if (c.feline) audio.critter('meow'); else audio.bark(c.bark, 0, 1); list($('#qlist'), [{ label: c.feline ? 'Fine' : 'Good dog', go: () => (out.length ? card() : next()) }]);
  }; card();
}
function matchOver() {
  const m = G.match, won = G.mode === 'two' || m.f[0].wins > m.f[1].wins; if (m.mode === 'training') { quote(); return; }
  release({ won, stage: m.stage.id, marks: G.marks ? G.marks.total : 0, ult: G.ultKO }, quote);
}
function quote() {
  const m = G.match, w = m.f[0].wins > m.f[1].wins ? 0 : 1, c = m.f[w].ch, l = m.f[1 - w].ch; G.state = 'quote'; $('#ann').replaceChildren(); $('#hud').hidden = true; touchUI(); show('s-quote'); shade(''); $('#qimg').src = faces[c.id].bust; $('#qname').textContent = c.name; $('#qtext').textContent = `“${pick(c.quotes)}”`; const jv = G.marks, qm = $('#qmarks'); qm.hidden = !jv; if (jv) qm.innerHTML = `<p>${jv.name}: <b>${jv.total}<small>/30</small></b> ${jv.rank}</p><div class="marks">${marksHTML(jv)}</div>`;
  const again = { label: 'Rematch', go: versus }, sel = { label: 'Change fighters', go: () => select(G.mode) }, men = { label: 'Main menu', go: () => { stopMatch(); menu(); } };
  if (G.mode === 'arcade') {
    if (w === 0) { if (G.step >= WALK.length - 1) { list($('#qlist'), [{ label: 'See ending', go: ending }]); } else list($('#qlist'), [{ label: 'Next fight', note: `${G.step + 1} of ${WALK.length} won`, go: () => { G.step++; nextArcade(); } }]); }
    else { let n = 9; audio.say('continue'); list($('#qlist'), [{ label: 'Continue', note: '9', go: () => { clearInterval(G.cd); versus(); } }, { label: 'Give up', go: over }]); clearInterval(G.cd); G.cd = setInterval(() => { if (G.state !== 'quote') { clearInterval(G.cd); return; } n--; if (n < 0) { clearInterval(G.cd); over(); return; } items[0].d.note = String(n); items[0].draw(); audio.play('tick'); }, 1000); }
  } else list($('#qlist'), [again, sel, men]);
  onBack = null; void l;
}
function over() { clearInterval(G.cd); stopMatch(); G.state = 'over'; show(null); shade('deep'); say('GAME OVER', { md: 1, ms: 2600 }); audio.say('over'); later(2800, () => menu()); }
function ending() { const c = byId(G.p1); G.state = 'ending'; stopMatch(); show('s-quote'); $('#qimg').src = faces[c.id].bust; $('#qname').textContent = c.name; $('#qtext').textContent = c.ending.join('\n'); $('#qmarks').hidden = true; audio.music('win'); audio.say('champion'); list($('#qlist'), [{ label: 'The end', go: () => release({ arcade: true }, title) }]); }

// --- glue ---------------------------------------------------------------------
function touchUI() { const f = G.state === 'fight' && !G.paused, coarse = matchMedia('(pointer:coarse)').matches; const need = opt.touch === 'on' || (opt.touch === 'auto' && (input.last === 'touch' || (input.last === 'none' && coarse) || (G.mode === 'two' && (input.padState || []).length === 1 && coarse))); $('#touch').hidden = !(f && need); $('#pause').hidden = !f; $('#touch').style.setProperty('--tsize', opt.tsize); screen.lift = f && need && innerHeight > innerWidth ? 0.13 : 0; screen.resize(); }
input.onDevice = () => { if (G.state === 'fight') touchUI(); };
input.onPad = (p, on) => { toast(on ? 'Gamepad connected' : 'Gamepad disconnected'); if (!on && G.state === 'fight') pause(); };
function toast(t) { const b = $('#tip'); if (G.state === 'fight') { b.textContent = t; setTimeout(() => { if (b.textContent === t) b.textContent = ''; }, 2200); } }
let lockW = null; async function wake() { try { if (navigator.wakeLock && !lockW) { lockW = await navigator.wakeLock.request('screen'); lockW.addEventListener('release', () => { lockW = null; }); } } catch { lockW = null; } }
document.addEventListener('visibilitychange', () => { audio.suspend(document.hidden); if (document.hidden) { if (G.state === 'fight') pause(); } else if (G.state === 'fight') wake(); });
for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, () => audio.unlock(), { passive: true });
$('#pause').addEventListener('click', pause); $('#s-title').addEventListener('click', () => { if (G.state === 'title') { audio.unlock(); audio.play('lock'); audio.say('title'); menu(); } });
addEventListener('resize', () => { touchUI(); }); addEventListener('orientationchange', () => setTimeout(touchUI, 200)); addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('gesturestart', (e) => e.preventDefault());
$('#verdict').addEventListener('pointerdown', () => dir.skipVerdict()); $('#touch').addEventListener('pointerdown', () => { if (dir.replay) dir.replay.i = 1e9; });
pwa.listeners.push(() => { $$('.legal .offline').forEach((e) => { e.textContent = pwa.ready ? 'Saved for offline play.' : ''; }); if (G.state === 'menu' && cur === 's-menu') menu(idx); });

function nav() {
  const evs = input.takeNav(); if (!evs.length) return; if (evs.some((e) => e.src === 'pad')) audio.unlock();
  for (const e of evs) {
    if (G.state === 'verdict') { if (['ok', 'start', 'alt', 'back'].includes(e.k)) dir.skipVerdict(); continue; }
    if (G.state === 'title') { if (['ok', 'start', 'alt', 'back'].includes(e.k)) { audio.unlock(); audio.play('lock'); audio.say('title'); menu(); break; } continue; }
    if (G.state === 'fight' && !G.paused) { if (e.k === 'start' || (e.src === 'key' && e.code === 'Escape')) pause(); else if (dir.replay && e.k === 'ok') dir.replay.i = 1e9; continue; }
    if (G.state === 'select' && cur === 's-select') { selNav(e); continue; } if (G.state === 'stage') { G.stageNav(e.k); continue; } if (G.state === 'vs') { if (e.k === 'ok' && performance.now() - (G.vsAt || 0) > 0) continue; continue; }
    if (cur === 's-panel' && $('#pbody').scrollHeight > $('#pbody').clientHeight + 4 && (e.k === 'up' || e.k === 'down') && $('#phead').textContent === 'Move list') { $('#pbody').scrollBy(0, e.k === 'up' ? -110 : 110); continue; }
    if (items.length) listNav(e.k);
  }
}
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (t - lastT) / 1000 || 0); lastT = t; fps += (1 / Math.max(dt, 0.001) - fps) * 0.05; input.poll(); nav(); if (G.state !== 'fight' || G.paused) input.flush(true); if (padLoop && $('#phead').textContent === 'Gamepad setup' && cur === 's-panel') padLoop();
  if (G.state === 'select' || G.state === 'stage') { lobby.tick(dt); lobby.render(); return; }
  if (!dir.scene || G.state === 'vs' || G.state === 'quote' || G.state === 'unlock') return; if (!G.paused) { acc += dt; let n = 0; while (acc >= 1 / 60 && n < 5) { fightTick(); acc -= 1 / 60; n++; if (!dir.scene) return; } if (n === 5) acc = 0; input.flush(); }
  dir.render(); pace(dt);
}
// slow device? First drop floor reflections, then resolution. The player's own setting is left alone.
let slow = 0; function pace(dt) { if (G.paused || dt > 0.09) return; slow = Math.max(0, slow + (dt > 0.0235 ? 1 : -1.5)); if (slow < 75) return; slow = 0; if (screen.mir && !screen.lean) screen.lean = true; else if (screen.look.lines > 540 && !screen.look.dither) screen.setLook('lite'); }
G.fps = () => fps;
async function boot() {
  screen.setLook(opt.look); $$('.logo').forEach((l, i) => { l.innerHTML = LOGO.replaceAll('hk-', 'hk' + i + '-'); }); initPWA();
  let got = 0; $('#startmsg').textContent = 'Waking the dogs'; const first = ROSTER.map((r) => r.id).filter((id) => !KENNEL.includes(id) || opt.free.includes(id)); await loadModels(first, () => { $('#startmsg').textContent = `Waking the dogs ${++got}/${first.length}`; }); try { await document.fonts.load('italic 900 20px Kanit'); await document.fonts.load('500 20px Teko'); } catch { /* fallback fonts are fine */ }
  $('#startmsg').textContent = 'Tap or press any button'; title(); requestAnimationFrame(frame); document.title = 'HEKKEN: King of Iron Paw'; document.body.dataset.ready = '1'; // the rest wake up while you read the menu
  for (const id of KENNEL) await loadModels([id]).catch(() => {}); for (const s of STAGES) await prepStage(s.id).catch(() => {}); document.body.dataset.all = '1';
}
boot().catch((e) => { console.error(e); $('#startmsg').textContent = /models\//.test(e.message) || e instanceof TypeError ? 'Some game files did not download. Check the connection and reload.' : 'This browser could not start WebGL 2. Try Chrome, Edge or Safari 15 or newer.'; $('#s-title').hidden = false; });
void PAD_DEFAULT;
