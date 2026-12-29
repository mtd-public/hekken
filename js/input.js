// Gamepads, touch and keyboard, merged into one {x, y, b} per player plus menu events.
import { BTN } from './data.js';
const { LP, RP, LK, RK, SP, TH, GU, SS, EX, UL } = BTN;
export const ACTIONS = [['LP', LP, 'Left paw'], ['RP', RP, 'Right paw'], ['LK', LK, 'Left kick'], ['RK', RK, 'Right kick'], ['SP', SP, 'HECK! special'], ['TH', TH, 'Grab'], ['GU', GU, 'Guard'], ['SS', SS, 'Sidestep'], ['EX', EX, 'EX special'], ['UL', UL, 'Ultimate EX']];
// W3C "standard" layout: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Back, 9 Start, 12-15 d-pad
export const PAD_DEFAULT = { LP: 2, RP: 3, LK: 0, RK: 1, SP: 5, TH: 4, GU: 7, SS: 6, EX: 10, UL: 11, PAUSE: 9, BACK: 8 };
const K1 = { KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', KeyU: LP, KeyI: RP, KeyJ: LK, KeyK: RK, KeyL: SP, KeyO: TH, Space: GU, KeyE: SS, KeyH: EX, KeyY: UL };
const K2 = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', Numpad4: LP, Numpad5: RP, Numpad1: LK, Numpad2: RK, Numpad6: SP, Numpad3: TH, Numpad0: GU, NumpadDecimal: SS, Numpad9: EX, NumpadAdd: UL, Comma: LP, Period: RP, Slash: SP, Semicolon: EX, Quote: UL };
// what is printed on the key, and every key bound to one action: feeds Options > Keyboard controls
const cap = (c) => ({ ArrowLeft: '◄', ArrowRight: '►', ArrowUp: '▲', ArrowDown: '▼', NumpadDecimal: 'Num .', NumpadAdd: 'Num +', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", Escape: 'Esc' })[c] || c.replace(/^Key/, '').replace(/^Numpad/, 'Num ');
export const keysFor = (pl, what) => { const m = [K1, K2, NAV][pl]; return Object.keys(m).filter((k) => m[k] === what).map(cap); };
const NAV = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Enter: 'ok', Space: 'ok', KeyU: 'ok', KeyJ: 'ok', Escape: 'back', Backspace: 'back', KeyP: 'start' };

export class Input {
  constructor(opt) {
    this.opt = opt; this.keys = new Set(); this.nav = []; this.two = false; this.padPrev = {}; this.rep = {}; this.last = 'none'; this.touch = { x: 0, y: 0, b: 0 }; this.hit = new Set(); this.tap = 0; this.seen = false; this.capture = null; this.onDevice = () => {};
    addEventListener('keydown', (e) => { if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.code; if (K1[k] || K2[k] || NAV[k]) e.preventDefault(); if (!e.repeat) { this.keys.add(k); this.hit.add(k); } if (NAV[k]) this.nav.push({ k: NAV[k], p: K2[k] !== undefined && this.two ? 1 : 0, src: 'key', code: k }); this.device('key'); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.flush(true); this.touch.b = 0; this.touch.x = this.touch.y = 0; });
    addEventListener('gamepadconnected', (e) => { this.onPad && this.onPad(e.gamepad, true); }); addEventListener('gamepaddisconnected', (e) => { this.onPad && this.onPad(e.gamepad, false); });
  }
  device(d) { if (this.last !== d) { this.last = d; this.onDevice(d); } }
  pads() { let l = []; try { l = navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch { /* blocked by a permissions policy */ } return l.filter((p) => p && p.connected !== false && p.buttons.length > 3); }
  mapFor(p) { return { ...PAD_DEFAULT, ...(this.opt.pads[p.id] || {}) }; }
  static down(b) { return !!b && (b.pressed || b.value > 0.45); }
  readPad(p) {
    const m = this.mapFor(p), dn = (i) => Input.down(p.buttons[i]), D = 0.45; let x = 0, y = 0, b = 0;
    if (p.mapping === 'standard' || p.buttons.length >= 16) { if (dn(14)) x = -1; if (dn(15)) x = 1; if (dn(12)) y = 1; if (dn(13)) y = -1; }
    else if (p.axes.length >= 10) { // hat switch reported as one axis, 8 positions from -1 (up) clockwise
      const h = p.axes[9]; if (h >= -1.05 && h <= 1.05) { const i = Math.round(((h + 1) * 7) / 2); y = [1, 1, 0, -1, -1, -1, 0, 1][i]; x = [0, 1, 1, 1, 0, -1, -1, -1][i]; }
    } else if (p.axes.length >= 8) { x = Math.sign(Math.round(p.axes[6])); y = -Math.sign(Math.round(p.axes[7])); }
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0; if (!x && Math.abs(ax) > D) x = Math.sign(ax); if (!y && Math.abs(ay) > D + 0.1) y = -Math.sign(ay);
    for (const [k, bit] of ACTIONS) if (dn(m[k])) b |= bit;
    return { x, y, b, start: dn(m.PAUSE), back: dn(m.BACK), raw: p.buttons.map(Input.down) };
  }
  // call once per animation frame
  poll() {
    const ps = this.pads(); this.padState = ps.map((p) => ({ id: p.id, p, ...this.readPad(p) }));
    this.padState.forEach((s, i) => {
      const prev = this.padPrev[s.p.index] || { x: 0, y: 0, b: 0, raw: [] }, pl = this.two && ps.length > 1 ? i : 0;
      if (this.capture) { const n = s.raw.findIndex((v, j) => v && !prev.raw[j]); if (n >= 0) { const c = this.capture; c(s, n); } this.padPrev[s.p.index] = s; return; }
      if (s.raw.some((v, j) => v && !prev.raw[j]) || (s.x && s.x !== prev.x) || (s.y && s.y !== prev.y)) this.device('pad');
      const now = performance.now(), key = s.p.index;
      for (const [ax, neg, pos] of [['x', 'left', 'right'], ['y', 'down', 'up']]) { const v = s[ax], id = key + ax; if (v && v !== prev[ax]) { this.nav.push({ k: v > 0 ? pos : neg, p: pl, src: 'pad' }); this.rep[id] = now + 380; } else if (v && now > this.rep[id]) { this.nav.push({ k: v > 0 ? pos : neg, p: pl, src: 'pad' }); this.rep[id] = now + 120; } }
      const e = (i2) => s.raw[i2] && !prev.raw[i2]; if (e(0)) this.nav.push({ k: 'ok', p: pl, src: 'pad' }); if (e(1)) this.nav.push({ k: 'back', p: pl, src: 'pad' }); if (s.start && !prev.start) this.nav.push({ k: 'start', p: pl, src: 'pad' }); if (e(3)) this.nav.push({ k: 'alt', p: pl, src: 'pad' });
      this.padPrev[key] = s;
    });
  }
  takeNav() { const n = this.nav; this.nav = []; return n; }
  // A tap shorter than one frame still counts: it is remembered until the fight has read it once
  flush(all) { if (all || this.seen) { this.hit.clear(); this.tap = 0; this.seen = false; } }
  kb(map) { let x = 0, y = 0, b = 0; for (const k in map) { if (!this.keys.has(k) && !this.hit.has(k)) continue; const m = map[k]; if (m === 'l') x--; else if (m === 'r') x++; else if (m === 'u') y++; else if (m === 'd') y--; else b |= m; } return { x, y, b }; }
  // Who holds what. One player: every device drives P1.
  // Two players: 2 pads = P1/P2. 1 pad = P1, and P2 gets the touchscreen or the arrow keys.
  read(pl) {
    const src = [], ps = this.padState || [], touch = this.tap ? { ...this.touch, b: this.touch.b | this.tap } : this.touch; this.seen = true;
    if (!this.two) { if (pl === 0) { src.push(this.kb(K1), this.kb(K2), touch); ps.forEach((s) => src.push(s)); } }
    else if (pl === 0) { src.push(this.kb(K1)); if (ps[0]) src.push(ps[0]); else src.push(touch); }
    else { src.push(this.kb(K2)); if (ps[1]) src.push(ps[1]); else if (ps[0]) src.push(touch); }
    const o = { x: 0, y: 0, b: 0 }; for (const s of src) { if (!o.x) o.x = Math.sign(s.x); if (!o.y) o.y = Math.sign(s.y); o.b |= s.b; } return o;
  }
  rumble(pl, mag, ms) {
    if (!this.opt.rumble) return; const ps = this.padState || [], s = this.two ? ps[pl] : pl === 0 ? ps[0] : null;
    if (s && this.last === 'pad') { const v = s.p.vibrationActuator; try { if (v && v.playEffect) { const q = v.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, mag), weakMagnitude: Math.min(1, mag * 0.7) }); if (q && q.catch) q.catch(() => {}); } } catch { /* pad without motors */ } }
    else if (this.last === 'touch' && pl === 0 && navigator.vibrate && mag > 0.3) { try { navigator.vibrate(Math.round(ms * 0.2)); } catch { /* not allowed */ } }
  }
}

// On-screen controls: floating stick on the left, a paw print on the right.
export class TouchPad {
  constructor(root, input) {
    this.in = input; this.root = root; this.ptr = new Map(); this.base = root.querySelector('.stick'); this.nub = root.querySelector('.nub'); this.btns = [...root.querySelectorAll('[data-b]')].map((el) => ({ el, bit: BTN[el.dataset.b] }));
    const opt = { passive: false }; const on = (t, f) => root.addEventListener(t, f, opt);
    on('pointerdown', (e) => { e.preventDefault(); try { root.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } input.device('touch'); const left = e.clientX < innerWidth * 0.42; this.ptr.set(e.pointerId, { left, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }); if (left) { this.base.style.left = e.clientX + 'px'; this.base.style.top = e.clientY + 'px'; this.base.classList.add('on'); } else this.geom(); this.calc(); });
    on('pointermove', (e) => { const p = this.ptr.get(e.pointerId); if (!p) return; e.preventDefault(); p.x = e.clientX; p.y = e.clientY; if (p.left) { const R = 62, dx = p.x - p.x0, dy = p.y - p.y0, l = Math.hypot(dx, dy); if (l > R * 1.35) { const k = (l - R * 1.35) / l; p.x0 += dx * k; p.y0 += dy * k; this.base.style.left = p.x0 + 'px'; this.base.style.top = p.y0 + 'px'; } } this.calc(); });
    const up = (e) => { if (!this.ptr.delete(e.pointerId)) return; this.calc(); }; on('pointerup', up); on('pointercancel', up); on('lostpointercapture', up); for (const t of ['touchstart', 'touchmove', 'contextmenu']) on(t, (e) => e.preventDefault());
  }
  geom() { for (const b of this.btns) { const r = b.el.getBoundingClientRect(); b.x = r.left + r.width / 2; b.y = r.top + r.height / 2; b.r = Math.max(r.width, r.height) / 2; } }
  calc() {
    let x = 0, y = 0, b = 0, stick = false;
    for (const p of this.ptr.values()) {
      if (p.left) { stick = true; const dx = p.x - p.x0, dy = p.y - p.y0, l = Math.hypot(dx, dy); if (l > 16) { const a = Math.atan2(-dy, dx), s = Math.round(a / (Math.PI / 4)); x = [1, 1, 0, -1, -1, -1, 0, 1][(s + 8) % 8]; y = [0, 1, 1, 1, 0, -1, -1, -1][(s + 8) % 8]; } const k = Math.min(1, 44 / (l || 1)); this.nub.style.transform = `translate(${dx * k}px, ${dy * k}px)`; }
      else { let best = null, bd = 1e9; for (const q of this.btns) { const d = Math.hypot(p.x - q.x, p.y - q.y) / q.r; if (d < bd) { bd = d; best = q; } } if (best && bd < 1.45) b |= best.bit; }
    }
    if (!stick) { this.base.classList.remove('on'); this.nub.style.transform = ''; this.base.style.left = this.base.style.top = ''; }
    Object.assign(this.in.touch, { x, y, b }); this.in.tap |= b; for (const q of this.btns) q.el.classList.toggle('dn', !!(b & q.bit));
  }
  release() { this.ptr.clear(); this.calc(); }
}
