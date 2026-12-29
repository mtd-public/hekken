// Everything but the announcer is synthesised live: effects, barks and a four-track step sequencer.
import { VOICE } from './voice.js';
const mtof = (m) => 440 * 2 ** ((m - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a);

// --- songs: 16 steps per bar. bass/lead digits are scale degrees; '.' rests, '-' ties --------
const SCALE = { minor: [0, 2, 3, 5, 7, 8, 10], insen: [0, 1, 5, 7, 10], dorian: [0, 2, 3, 5, 7, 9, 10], major: [0, 2, 4, 5, 7, 9, 11], phryg: [0, 1, 3, 5, 7, 8, 10] };
const SONGS = {
  menu: { bpm: 104, root: 38, scale: 'phryg', chords: [0, 0, 1, 0, 5, 4, 1, 0], kick: 'x.....x.x.......', snare: '........x.......', hat: '..x...x...x...x.', taiko: 'x..x..x...x.x...', bass: '0.....0.0...0.0.', leadA: '4---..3-1---....', leadB: '0---..1-3-4-3-1-', lead: 'horn', pad: 1 },
  select: { bpm: 126, root: 40, scale: 'dorian', chords: [0, 3, 0, 3, 5, 3, 0, 4], kick: 'x...x...x...x...', snare: '....x.......x..x', hat: '..x...x...x...x.', bass: '0.00..0.0.00.3.4', leadA: '4..4..3.2..0....', leadB: '4..5..4.3.2.0.2.', lead: 'stab', pad: 1 },
  garden: { bpm: 132, root: 40, scale: 'minor', chords: [0, 0, 5, 6, 0, 0, 3, 4], kick: 'x..x..x...x.x...', snare: '....x..x....x...', hat: 'x.xxx.xxx.xxx.xx', taiko: 'x.......x..x....', bass: '0.00.0.00.0.0.33', leadA: '4..3.4..7..6.4.3', leadB: '0..2.3..4-..3.2.', lead: 'koto', pad: 1 },
  tub: { bpm: 138, root: 41, scale: 'major', chords: [0, 5, 3, 4, 0, 5, 1, 4], kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xx', bass: '0.0.4.0.0.0.4.2.', leadA: '2.4.7.4.6.4.2.4.', leadB: '7..6..4.5..4..2.', lead: 'marimba', pad: 1 },
  office: { bpm: 144, root: 38, scale: 'phryg', chords: [0, 0, 1, 0, 0, 0, 5, 1], kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: '0070.0070.0701.3', leadA: '7...7.6...4...3.', leadB: '0.7.0.8.0.7.4.3.', lead: 'acid', pad: 1 },
  vet: { bpm: 116, root: 40, scale: 'minor', chords: [0, 0, 5, 4, 0, 3, 5, 4], kick: 'x.....x...x.....', snare: '....x.......x..x', hat: 'x.x.x.xxx.x.x.x.', bass: '0..0..2.4..4.2..', leadA: '7..4..7.6.4.2...', leadB: '..4.4.2.0..2.4.6', lead: 'marimba', pad: 1 },
  show: { bpm: 122, root: 43, scale: 'major', chords: [0, 3, 4, 0, 5, 1, 4, 4], kick: 'x...x...x...x...', snare: '..x...x...x.x.xx', hat: '..x...x...x...x.', taiko: 'x.......x.......', bass: '0...4...0...4.2.', leadA: '4--.4.5.4--.2...', leadB: '7--.6.5.4.3.2.1.', lead: 'horn', pad: 1 },
  park: { bpm: 128, root: 45, scale: 'dorian', chords: [0, 0, 3, 3, 0, 6, 3, 4], kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'xxx.xxx.xxx.xxx.', taiko: '..........x..x..', bass: '0..0..4.0..0..3.', leadA: '4.2.0.2.4..5..4.', leadB: '7.6.4..2.4..2.0.', lead: 'koto', pad: 1 },
  store: { bpm: 134, root: 41, scale: 'major', chords: [0, 5, 1, 4, 2, 5, 1, 4], kick: 'x..x....x..x....', snare: '...x..x....x..x.', hat: 'x.xxx.xxx.xxx.xx', bass: '0..4..0.0..4..2.', leadA: '6..4..6.8..6..4.', leadB: '..4.6.7.9..7.6.4', lead: 'marimba', pad: 1 },
  win: { bpm: 120, root: 43, scale: 'major', chords: [0, 3, 4, 0], kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', bass: '0...0...0...0...', leadA: '4.4.4.7-..4.7---', leadB: '7-6-5-4-2-3-4---', lead: 'horn', pad: 1 },
};

export class Audio {
  constructor(opt) { this.opt = opt; this.ctx = null; this.song = null; this.want = null; this.last = {}; }
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { this.ctx = new C({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.ctx, g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.18; comp.connect(c.destination);
    this.master = g(1, comp); this.sfx = g(1, this.master); this.mus = g(1, this.master); this.vox = g(1, this.master); this.duck = g(1, this.mus);
    // arcade-hall slapback
    const d = c.createDelay(0.5), fb = g(0.24, d), wet = g(0.2, this.master); d.delayTime.value = 0.115; d.connect(fb); d.connect(wet); this.send = d;
    const L = c.sampleRate, buf = c.createBuffer(1, L, L), x = buf.getChannelData(0); for (let i = 0; i < L; i++) x[i] = Math.random() * 2 - 1; this.noiseB = buf;
    this.volumes(); if (c.state !== 'running') c.resume().catch(() => {});
    fetch(new URL('../audio/voice.mp3', import.meta.url)).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => { const p = c.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(no); })).then((b) => { this.voiceB = b; if (this.pendV) { this.say(this.pendV); this.pendV = null; } }).catch(() => {});
    if (this.want) { const w = this.want; this.want = null; this.music(w); }
    this.timer = setInterval(() => this.schedule(), 60);
  }
  volumes() { if (!this.ctx) return; const o = this.opt; this.sfx.gain.value = o.sfx / 10; this.mus.gain.value = (o.music / 10) * 0.55; this.vox.gain.value = (o.voice / 10) * 1.25; }
  suspend(v) { if (!this.ctx) return; if (v) this.ctx.suspend().catch(() => {}); else this.ctx.resume().catch(() => {}); }
  // --- voice ---
  say(k, rate = 1, at = 0) {
    if (!this.ctx) return 0; const v = VOICE[k]; if (!v) return 0; if (!this.voiceB) { this.pendV = k; return v[1]; }
    const s = this.ctx.createBufferSource(); s.buffer = this.voiceB; s.playbackRate.value = rate; s.connect(this.vox); s.start(this.ctx.currentTime + at, v[0], v[1] + 0.12);
    if (!k.startsWith('bark') && !k.startsWith('ow')) { const g = this.duck.gain, t = this.ctx.currentTime + at; g.cancelScheduledValues(t); g.setTargetAtTime(0.45, t, 0.03); g.setTargetAtTime(1, t + v[1], 0.25); }
    return v[1] / rate;
  }
  // --- synth helpers ---
  out(pan = 0, to = this.sfx, wet = 0.5) { const c = this.ctx, g = c.createGain(); if (c.createStereoPanner && pan) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(to); } else g.connect(to); if (wet) { const w = c.createGain(); w.gain.value = wet * (to === this.sfx ? this.opt.sfx / 10 : 1); g.connect(w); w.connect(this.send); } return g; }
  tone(o, { f = 440, f1 = f, t = 0.2, v = 0.3, type = 'square', at = 0, a = 0.003, lp }) { const c = this.ctx, T = c.currentTime + at, s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f, T); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), T + t); g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime(v, T + a); g.gain.exponentialRampToValueAtTime(0.0008, T + t); if (lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; s.connect(q); q.connect(g); } else s.connect(g); g.connect(o); s.start(T); s.stop(T + t + 0.02); }
  noise(o, { f = 1000, f1 = f, q = 1, t = 0.2, v = 0.4, type = 'bandpass', at = 0, a = 0.002 }) { const c = this.ctx, T = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseB; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, T); b.frequency.exponentialRampToValueAtTime(Math.max(30, f1), T + t); g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime(v, T + a); g.gain.exponentialRampToValueAtTime(0.0008, T + t); s.connect(b); b.connect(g); g.connect(o); s.start(T, Math.random() * 0.8); s.stop(T + t + 0.02); }
  throttle(k, ms) { const n = performance.now(); if (n - (this.last[k] || 0) < ms) return true; this.last[k] = n; return false; }
  hit(big, pan = 0) {
    if (!this.ctx || this.throttle('hit', 25)) return; const o = this.out(pan), r = rnd(0.92, 1.08);
    this.noise(o, { f: 2600 * r, f1: 500, t: big ? 0.13 : 0.07, v: big ? 0.9 : 0.6, q: 0.8 }); this.tone(o, { f: (big ? 190 : 260) * r, f1: 45, t: big ? 0.24 : 0.12, v: big ? 0.9 : 0.55, type: 'sine' }); this.noise(o, { f: 5200, f1: 2400, t: 0.035, v: 0.5, type: 'highpass' });
    if (big) { this.tone(o, { f: 95 * r, f1: 34, t: 0.34, v: 0.8, type: 'triangle' }); this.noise(o, { f: 900, f1: 120, t: 0.26, v: 0.5, q: 0.6, at: 0.02 }); }
    if (big === 2) { this.tone(o, { f: 60, f1: 26, t: 0.7, v: 1, type: 'sine' }); this.noise(o, { f: 500, f1: 60, t: 0.6, v: 0.6, type: 'lowpass', at: 0.03 }); }
  }
  whoosh(big, pan = 0) { if (!this.ctx) return; this.noise(this.out(pan, this.sfx, 0.15), { f: big ? 500 : 900, f1: big ? 1900 : 2600, q: 1.6, t: big ? 0.2 : 0.12, v: big ? 0.28 : 0.18, a: 0.04 }); }
  bark(p, pan = 0, big = 0) {
    if (!this.ctx || this.throttle('bark' + p, 220)) return; if (p === 1.6) { this.say('bark' + (1 + ((Math.random() * 4) | 0)), rnd(0.95, 1.08)); return; }
    const o = this.out(pan), c = this.ctx, one = (at, k) => { const T = c.currentTime + at, d = 0.15 / Math.sqrt(p), s = c.createOscillator(), g = c.createGain(), w = c.createWaveShaper(); const curve = new Float32Array(65); for (let i = 0; i < 65; i++) curve[i] = Math.tanh((i / 32 - 1) * 3.2); w.curve = curve; s.type = 'sawtooth'; const f = 330 * p * k; s.frequency.setValueAtTime(f * 0.7, T); s.frequency.linearRampToValueAtTime(f * 1.25, T + d * 0.25); s.frequency.exponentialRampToValueAtTime(f * 0.45, T + d); g.gain.setValueAtTime(0.0001, T); g.gain.linearRampToValueAtTime(0.5, T + 0.012); g.gain.exponentialRampToValueAtTime(0.001, T + d); s.connect(w);
      for (const [q, F0, F1, v] of [[4, 520, 380, 1], [5, 1250, 800, 0.75], [6, 2500, 1900, 0.35]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(F0 * Math.sqrt(p) * 0.8, T); b.frequency.linearRampToValueAtTime(F0 * Math.sqrt(p) * 1.3, T + d * 0.3); b.frequency.exponentialRampToValueAtTime(F1 * Math.sqrt(p), T + d); const vg = c.createGain(); vg.gain.value = v; w.connect(b); b.connect(vg); vg.connect(g); } g.connect(o); s.start(T); s.stop(T + d + 0.02); this.noise(o, { f: 1500 * Math.sqrt(p), f1: 700, t: d * 0.7, v: 0.22, q: 1.4, at }); };
    one(0, rnd(0.92, 1.08)); if (big || Math.random() < 0.3) one(0.17 / Math.sqrt(p), rnd(0.85, 1));
  }
  // scenery that makes a noise: kennels, crowds, geese. v is loudness by distance
  critter(kind, p = 1, pan = 0, v = 1) {
    if (!this.ctx || this.throttle('cr' + kind + p.toFixed(2), kind === 'bark' ? 170 : 90) || v < 0.03) return; const o = this.out(pan, this.sfx, 0.8); o.gain.value = v * 0.5; const T = (x) => this.tone(o, x), N = (x) => this.noise(o, x), q = Math.sqrt(p);
    switch (kind) {
      case 'bark': { const f = 330 * p * rnd(0.93, 1.07), d = 0.14 / q; T({ f: f * 1.2, f1: f * 0.5, t: d, v: 0.5, type: 'sawtooth', lp: 1900 * q, a: 0.012 }); T({ f: f * 1.21, f1: f * 0.52, t: d * 0.9, v: 0.35, type: 'square', lp: 1200 * q, a: 0.012 }); N({ f: 1300 * q, f1: 600, t: d * 0.8, v: 0.35, q: 1.2 }); break; }
      case 'meow': T({ f: 520 * p, f1: 820 * p, t: 0.22, v: 0.22, type: 'sawtooth', lp: 2200, a: 0.05 }); T({ f: 820 * p, f1: 430 * p, t: 0.42, v: 0.24, type: 'sawtooth', lp: 1900, a: 0.03, at: 0.17 }); break;
      case 'hiss': N({ f: 5200, f1: 3400, t: 0.55, v: 0.4, q: 0.7, a: 0.05 }); break;
      case 'whine': T({ f: 760 * p, f1: 1080 * p, t: 0.3, v: 0.14, type: 'triangle', a: 0.06 }); T({ f: 1080 * p, f1: 600 * p, t: 0.34, v: 0.14, type: 'triangle', a: 0.03, at: 0.26 }); break;
      case 'rattle': for (let i = 0; i < 5; i++) { T({ f: rnd(1500, 3800), t: 0.07, v: 0.1, type: 'triangle', at: i * rnd(0.025, 0.05) }); N({ f: rnd(2400, 5200), t: 0.04, v: 0.22, q: 5, at: i * 0.04 }); } T({ f: 170, f1: 90, t: 0.14, v: 0.3, type: 'triangle' }); break;
      case 'clap': for (let i = 0; i < 26; i++) N({ f: rnd(1100, 2300), t: 0.03, v: rnd(0.08, 0.2), q: 1.4, at: rnd(0, 1.5) }); break;
      case 'cheer': N({ f: 900, f1: 1500, t: 1.6, v: 0.3, q: 0.8, a: 0.25 }); N({ f: 2100, f1: 2600, t: 1.4, v: 0.14, q: 1.2, a: 0.3 }); for (let i = 0; i < 4; i++) T({ f: rnd(300, 520), f1: rnd(420, 700), t: 0.7, v: 0.05, type: 'sawtooth', lp: 1500, a: 0.15, at: rnd(0, 0.4) }); break;
      case 'gasp': N({ f: 700, f1: 2400, t: 0.5, v: 0.3, q: 0.9, a: 0.2 }); break;
      case 'shutter': N({ f: 4200, t: 0.02, v: 0.4, q: 2 }); N({ f: 2600, t: 0.03, v: 0.3, q: 2, at: 0.06 }); break;
      case 'honk': for (const k of [0, 0.24]) { T({ f: 330 * p, f1: 290 * p, t: 0.17, v: 0.22, type: 'sawtooth', lp: 1500, a: 0.02, at: k }); T({ f: 495 * p, f1: 440 * p, t: 0.15, v: 0.12, type: 'square', lp: 1300, a: 0.02, at: k }); } break;
      case 'ding': T({ f: 1318 * p, t: 0.9, v: 0.2, type: 'sine' }); T({ f: 1047 * p, t: 1.1, v: 0.2, type: 'sine', at: 0.32 }); break;
      case 'beep': T({ f: 1900 * p, t: 0.09, v: 0.2, type: 'square', lp: 4200 }); break;
      case 'crash': N({ f: 2600, f1: 500, t: 0.4, v: 0.5, q: 0.5 }); for (let i = 0; i < 9; i++) N({ f: rnd(700, 4200), t: 0.06, v: rnd(0.15, 0.4), q: 3, at: rnd(0.02, 0.6) }); T({ f: 150, f1: 50, t: 0.35, v: 0.5, type: 'triangle' }); break;
      case 'rustle': for (let i = 0; i < 5; i++) N({ f: rnd(3200, 6200), t: 0.08, v: 0.14, q: 1, at: i * 0.05 }); break;
    }
  }
  yelp(p, pan = 0) { if (!this.ctx || this.throttle('yelp' + p, 260)) return; if (p === 1.6) { this.say('ow' + (1 + ((Math.random() * 4) | 0)), rnd(0.95, 1.1)); return; } const o = this.out(pan), f = 620 * p * rnd(0.9, 1.1); this.tone(o, { f: f * 1.7, f1: f * 0.8, t: 0.2, v: 0.16, type: 'sawtooth', lp: 2600 }); this.tone(o, { f: f * 1.72, f1: f * 0.8, t: 0.18, v: 0.14, type: 'triangle' }); }
  play(k, pan = 0, vol = 1) {
    if (!this.ctx) return; const o = this.out(pan); o.gain.value = vol; const T = (x) => this.tone(o, x), N = (x) => this.noise(o, x);
    switch (k) {
      case 'block': N({ f: 1800, f1: 700, t: 0.08, v: 0.4, q: 2 }); T({ f: 420, f1: 190, t: 0.09, v: 0.3, type: 'triangle' }); break;
      case 'step': N({ f: 340, f1: 160, t: 0.06, v: 0.4, type: 'lowpass' }); break; case 'jump': T({ f: 220, f1: 520, t: 0.14, v: 0.12, type: 'triangle' }); N({ f: 600, f1: 1500, t: 0.12, v: 0.12 }); break;
      case 'thud': T({ f: 120, f1: 36, t: 0.3, v: 0.9, type: 'sine' }); N({ f: 420, f1: 80, t: 0.22, v: 0.6, type: 'lowpass' }); break;
      case 'wall': N({ f: 3200, f1: 300, t: 0.3, v: 0.7, q: 0.5 }); T({ f: 140, f1: 40, t: 0.35, v: 0.8, type: 'triangle' }); for (let i = 0; i < 5; i++) N({ f: rnd(2000, 5000), t: 0.04, v: 0.25, q: 6, at: 0.06 + i * 0.05 }); break;
      case 'poof': N({ f: 700, f1: 2400, t: 0.25, v: 0.35, q: 0.7 }); T({ f: 300, f1: 900, t: 0.18, v: 0.14, type: 'sine' }); break;
      case 'bass': T({ f: 110, f1: 24, t: 1, v: 1.1, type: 'sine' }); T({ f: 55, f1: 30, t: 0.8, v: 0.5, type: 'sawtooth', lp: 180 }); N({ f: 200, f1: 50, t: 0.5, v: 0.5, type: 'lowpass' }); break;
      case 'ice': for (let i = 0; i < 6; i++) T({ f: 1400 + i * 340, f1: 1100 + i * 300, t: 0.3, v: 0.05, type: 'triangle', at: i * 0.025 }); N({ f: 6000, f1: 3000, t: 0.4, v: 0.14, type: 'highpass' }); break;
      case 'freeze': for (let i = 0; i < 8; i++) T({ f: rnd(1800, 4200), t: 0.35, v: 0.05, type: 'sine', at: i * 0.03 }); T({ f: 900, f1: 180, t: 0.4, v: 0.18, type: 'triangle' }); break;
      case 'shatter': for (let i = 0; i < 9; i++) T({ f: rnd(2200, 6000), t: rnd(0.06, 0.2), v: 0.06, type: 'triangle', at: rnd(0, 0.14) }); N({ f: 5000, f1: 2200, t: 0.22, v: 0.3, type: 'highpass' }); break;
      case 'zip': T({ f: 300, f1: 2400, t: 0.22, v: 0.14, type: 'sawtooth', lp: 3000 }); N({ f: 2200, f1: 4400, t: 0.22, v: 0.16, q: 3 }); break;
      case 'squeak': T({ f: 900, f1: 1700, t: 0.08, v: 0.2, type: 'triangle' }); T({ f: 1700, f1: 700, t: 0.12, v: 0.2, type: 'triangle', at: 0.08 }); break;
      case 'fizzle': N({ f: 1200, f1: 300, t: 0.2, v: 0.2 }); break; case 'grab': N({ f: 700, f1: 300, t: 0.1, v: 0.4 }); T({ f: 160, f1: 90, t: 0.12, v: 0.3, type: 'square', lp: 600 }); break;
      case 'undo': for (let i = 0; i < 6; i++) T({ f: 1200 - i * 150, t: 0.09, v: 0.12, type: 'square', at: i * 0.045, lp: 3000 }); break; case 'error': T({ f: 190, t: 0.13, v: 0.2, lp: 1500 }); T({ f: 150, t: 0.24, v: 0.2, at: 0.14, lp: 1500 }); break;
      case 'launch': T({ f: 260, f1: 1100, t: 0.32, v: 0.12, type: 'triangle' }); break; case 'splash': N({ f: 900, f1: 260, t: 0.9, v: 0.9, type: 'lowpass' }); N({ f: 3600, f1: 1200, t: 0.7, v: 0.35, q: 0.6, at: 0.04 }); for (let i = 0; i < 7; i++) T({ f: rnd(400, 900), f1: rnd(900, 1600), t: 0.09, v: 0.08, type: 'sine', at: 0.3 + i * 0.08 }); break;
      case 'move': T({ f: 660, f1: 700, t: 0.05, v: 0.13, type: 'square', lp: 3200 }); break; case 'ok': T({ f: 520, t: 0.07, v: 0.16, lp: 3500 }); T({ f: 1040, t: 0.2, v: 0.16, at: 0.06, lp: 3500 }); N({ f: 3000, f1: 800, t: 0.16, v: 0.14 }); break; case 'back': T({ f: 480, f1: 240, t: 0.12, v: 0.15, lp: 2500 }); break;
      case 'lock': T({ f: 130, f1: 60, t: 0.35, v: 0.6, type: 'triangle' }); N({ f: 2600, f1: 300, t: 0.3, v: 0.5, q: 0.7 }); T({ f: 780, t: 0.3, v: 0.12, at: 0.03, lp: 4000 }); break;
      case 'tick': T({ f: 1250, t: 0.05, v: 0.2, type: 'square', lp: 4000 }); break; case 'gong': for (const [f, v] of [[98, 0.5], [147, 0.25], [233, 0.2], [311, 0.12], [466, 0.07]]) T({ f, f1: f * 0.985, t: 2.4, v, type: 'sine' }); N({ f: 1800, f1: 400, t: 0.7, v: 0.2 }); break;
      // specials, EX and Ultimates
      case 'ex': T({ f: 330, f1: 1320, t: 0.22, v: 0.16, type: 'sawtooth', lp: 3600 }); T({ f: 1760, t: 0.3, v: 0.1, type: 'triangle', at: 0.08 }); N({ f: 1200, f1: 6000, t: 0.25, v: 0.25, q: 0.8 }); break;
      case 'full': [0, 4, 7, 12].forEach((s, i) => T({ f: 660 * 2 ** (s / 12), t: 0.24, v: 0.12, type: 'square', lp: 4200, at: i * 0.055 })); break;
      case 'super': T({ f: 1900, f1: 60, t: 0.7, v: 0.3, type: 'sawtooth', lp: 3000 }); T({ f: 70, f1: 30, t: 1.1, v: 1, type: 'sine' }); N({ f: 7000, f1: 400, t: 0.8, v: 0.45, q: 0.6 }); for (let i = 0; i < 6; i++) T({ f: 1200 + i * 410, t: 0.5, v: 0.05, type: 'triangle', at: 0.05 + i * 0.03 }); break;
      case 'armor': T({ f: 880, f1: 860, t: 0.35, v: 0.2, type: 'triangle' }); T({ f: 1370, f1: 1340, t: 0.25, v: 0.12, type: 'triangle' }); N({ f: 3000, f1: 900, t: 0.08, v: 0.5, q: 1 }); break;
      case 'fire': N({ f: 300, f1: 1500, t: 0.5, v: 0.5, q: 0.7, a: 0.05 }); N({ f: 180, f1: 90, t: 0.5, v: 0.6, type: 'lowpass' }); break;
      case 'splat': N({ f: 900, f1: 220, t: 0.16, v: 0.6, q: 1.2 }); T({ f: 260, f1: 90, t: 0.14, v: 0.3, type: 'sine' }); N({ f: 2400, f1: 700, t: 0.09, v: 0.25, q: 2, at: 0.05 }); break;
      case 'hork': for (let i = 0; i < 3; i++) { T({ f: 150 + i * 12, f1: 95, t: 0.1, v: 0.35, type: 'sawtooth', lp: 700, a: 0.02, at: i * 0.12 }); N({ f: 700, f1: 380, t: 0.09, v: 0.35, q: 2, at: i * 0.12 }); } break;
      case 'slash': N({ f: 5200, f1: 1500, t: 0.16, v: 0.45, q: 1.6, a: 0.01 }); T({ f: 2600, f1: 1900, t: 0.12, v: 0.07, type: 'triangle' }); break;
      case 'sheath': T({ f: 1500, f1: 3400, t: 0.4, v: 0.1, type: 'triangle', a: 0.03 }); N({ f: 4200, f1: 7000, t: 0.36, v: 0.2, q: 3, a: 0.04 }); break;
      case 'tele': T({ f: 1300, f1: 140, t: 0.22, v: 0.2, type: 'sine' }); N({ f: 3000, f1: 500, t: 0.2, v: 0.25, q: 0.8 }); break;
      case 'thunder': N({ f: 5000, f1: 200, t: 0.18, v: 1, q: 0.4 }); N({ f: 260, f1: 50, t: 1.5, v: 1, type: 'lowpass', at: 0.05 }); for (let i = 0; i < 5; i++) N({ f: rnd(120, 420), f1: 60, t: 0.4, v: 0.5, type: 'lowpass', at: 0.2 + i * rnd(0.12, 0.2) }); break;
      case 'zap': for (let i = 0; i < 7; i++) T({ f: rnd(300, 2400), f1: rnd(100, 900), t: 0.05, v: 0.16, type: 'sawtooth', lp: 5000, at: i * 0.03 }); N({ f: 4600, f1: 2400, t: 0.24, v: 0.3, q: 0.8 }); break;
      case 'whistle': T({ f: 2100, f1: 420, t: 0.62, v: 0.14, type: 'sine', a: 0.04 }); T({ f: 2130, f1: 425, t: 0.62, v: 0.07, type: 'triangle', a: 0.04 }); break;
      case 'whistleup': T({ f: 420, f1: 2300, t: 0.55, v: 0.14, type: 'sine', a: 0.03 }); N({ f: 900, f1: 3200, t: 0.4, v: 0.14, q: 1.5 }); break;
      case 'engine': for (let i = 0; i < 9; i++) T({ f: 62 + i * 5, f1: 48 + i * 4, t: 0.1, v: 0.45, type: 'sawtooth', lp: 420, at: i * 0.075 }); N({ f: 260, f1: 200, t: 0.8, v: 0.25, type: 'lowpass', a: 0.06 }); break;
      case 'vroom': T({ f: 70, f1: 210, t: 0.8, v: 0.5, type: 'sawtooth', lp: 900, a: 0.05 }); T({ f: 71.5, f1: 216, t: 0.8, v: 0.3, type: 'square', lp: 600, a: 0.05 }); N({ f: 400, f1: 1300, t: 0.7, v: 0.25, q: 0.7, a: 0.08 }); break;
      case 'crash': N({ f: 3400, f1: 180, t: 0.6, v: 0.9, q: 0.4 }); T({ f: 120, f1: 32, t: 0.6, v: 1, type: 'triangle' }); for (let i = 0; i < 9; i++) N({ f: rnd(900, 5000), t: 0.05, v: rnd(0.15, 0.4), q: 5, at: rnd(0.05, 0.6) }); break;
      case 'pop': T({ f: 420, f1: 1500, t: 0.06, v: 0.35, type: 'sine' }); N({ f: 1800, f1: 600, t: 0.05, v: 0.5, q: 0.8 }); break;
      case 'rumble': N({ f: 90, f1: 60, t: 1.4, v: 0.9, type: 'lowpass', a: 0.2 }); T({ f: 38, f1: 30, t: 1.3, v: 0.6, type: 'sine', a: 0.15 }); break;
      case 'rise': T({ f: 55, f1: 440, t: 1.6, v: 0.16, type: 'sawtooth', lp: 1500, a: 0.3 }); N({ f: 300, f1: 5000, t: 1.6, v: 0.2, q: 1.2, a: 0.8 }); break;
      case 'vacuum': T({ f: 180, f1: 330, t: 1, v: 0.16, type: 'sawtooth', lp: 1300, a: 0.2 }); N({ f: 700, f1: 1500, t: 1, v: 0.4, q: 0.6, a: 0.2 }); break;
      case 'gulp': T({ f: 180, f1: 420, t: 0.09, v: 0.4, type: 'sine' }); T({ f: 320, f1: 110, t: 0.13, v: 0.4, type: 'sine', at: 0.08 }); break;
      case 'yawn': T({ f: 170, f1: 330, t: 0.4, v: 0.16, type: 'sawtooth', lp: 900, a: 0.15 }); T({ f: 330, f1: 120, t: 0.6, v: 0.16, type: 'sawtooth', lp: 700, a: 0.05, at: 0.36 }); break;
      case 'inflate': N({ f: 700, f1: 2300, t: 0.26, v: 0.3, q: 2, a: 0.08 }); T({ f: 190, f1: 330, t: 0.26, v: 0.1, type: 'triangle', a: 0.05 }); break;
      case 'deflate': T({ f: 620, f1: 130, t: 0.9, v: 0.14, type: 'sawtooth', lp: 1200, a: 0.02 }); N({ f: 2600, f1: 500, t: 0.9, v: 0.3, q: 1.4 }); break;
      case 'snore': N({ f: 220, f1: 420, t: 0.45, v: 0.5, q: 2, a: 0.2 }); T({ f: 62, f1: 78, t: 0.42, v: 0.25, type: 'sawtooth', lp: 420, a: 0.15 }); T({ f: 900, f1: 700, t: 0.3, v: 0.05, type: 'sine', a: 0.1, at: 0.5 }); break;
      case 'jumpbig': T({ f: 120, f1: 760, t: 0.34, v: 0.3, type: 'triangle' }); N({ f: 400, f1: 2400, t: 0.3, v: 0.3, q: 0.9 }); break;
      case 'key': N({ f: 3600, t: 0.02, v: 0.35, q: 3 }); T({ f: 720, f1: 520, t: 0.03, v: 0.12, type: 'square', lp: 2600 }); break;
      case 'clap': N({ f: 2400, f1: 900, t: 0.09, v: 1, q: 0.6 }); T({ f: 520, f1: 260, t: 0.1, v: 0.6, type: 'triangle' }); T({ f: 90, f1: 40, t: 0.3, v: 0.7, type: 'sine' }); break;
      case 'geyser': N({ f: 700, f1: 1800, t: 1.3, v: 0.8, q: 0.5, a: 0.08 }); N({ f: 240, f1: 120, t: 1.2, v: 0.7, type: 'lowpass' }); break;
      case 'siren': for (const k of [0, 0.44]) { T({ f: 620, f1: 980, t: 0.24, v: 0.12, type: 'square', lp: 1900, a: 0.03, at: k }); T({ f: 980, f1: 620, t: 0.24, v: 0.12, type: 'square', lp: 1900, a: 0.02, at: k + 0.21 }); } break;
      case 'stretch': T({ f: 170, f1: 620, t: 0.5, v: 0.2, type: 'sawtooth', lp: 1500, a: 0.04 }); T({ f: 176, f1: 660, t: 0.5, v: 0.12, type: 'triangle', a: 0.04 }); break;
      case 'tremble': for (let i = 0; i < 12; i++) T({ f: i % 2 ? 340 : 290, t: 0.045, v: 0.14, type: 'triangle', at: i * 0.045 }); break;
      case 'tap': N({ f: 1500, f1: 600, t: 0.04, v: 0.5, q: 1.5 }); T({ f: 300, f1: 190, t: 0.06, v: 0.3, type: 'triangle' }); break;
      case 'rage': T({ f: 110, f1: 330, t: 0.5, v: 0.25, type: 'sawtooth', lp: 1400 }); break;
    }
  }
  // --- music ---
  music(k) { if (!this.ctx) { this.want = k; return; } if (this.song === k) return; this.song = k; this.step = 0; this.nextT = this.ctx.currentTime + 0.12; }
  schedule() {
    const c = this.ctx; if (!c || !this.song || c.state !== 'running') return; const S = SONGS[this.song]; if (!S) return; const sp = 60 / S.bpm / 4;
    if (this.nextT < c.currentTime - 0.4) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.22) { if (this.opt.music > 0) this.playStep(S, this.step, this.nextT - c.currentTime, sp); this.nextT += sp; this.step++; }
  }
  note(S, deg, oct = 0) { const sc = SCALE[S.scale], n = sc.length; return S.root + sc[((deg % n) + n) % n] + 12 * Math.floor(deg / n) + 12 * oct; }
  playStep(S, step, at, sp) {
    const i = step % 16, bar = Math.floor(step / 16), sec = Math.floor(bar / 8) % 4, ch = S.chords[bar % S.chords.length], o = this.duck, on = (p) => p && p[i] === 'x', intro = bar < 2 && S !== SONGS.win;
    const T = (x) => this.tone(o, { ...x, at: at + (x.at || 0) }), N = (x) => this.noise(o, { ...x, at: at + (x.at || 0) }); const fill = bar % 8 === 7 && i >= 12;
    if (on(S.kick)) { T({ f: 150, f1: 42, t: 0.2, v: 0.85, type: 'sine' }); N({ f: 3000, f1: 800, t: 0.02, v: 0.2 }); }
    if (on(S.snare) || fill) { N({ f: 2200, f1: 1400, t: 0.14, v: fill ? 0.3 : 0.42, q: 0.6 }); T({ f: 210, f1: 140, t: 0.09, v: 0.26, type: 'triangle' }); }
    if (on(S.hat) && !intro) N({ f: 8000, t: i % 4 === 2 ? 0.07 : 0.03, v: 0.11, type: 'highpass' });
    if (on(S.taiko)) { T({ f: 105, f1: 58, t: 0.34, v: 0.5, type: 'sine' }); N({ f: 420, f1: 180, t: 0.08, v: 0.25, type: 'lowpass' }); }
    const b = S.bass[i]; if (b !== '.' && b !== '-') { const f = mtof(this.note(S, ch + +b, 0)); T({ f, f1: f, t: sp * 1.7, v: 0.32, type: 'sawtooth', lp: S === SONGS.office ? 500 + 900 * (0.5 + 0.5 * Math.sin(step * 0.11)) : 620 }); T({ f: f / 2, t: sp * 1.7, v: 0.3, type: 'sine' }); }
    if (S.pad && i === 0) for (const d of [0, 2, 4]) for (const dt of [0.996, 1.004]) T({ f: mtof(this.note(S, ch + d, 2)) * dt, t: sp * 15, v: 0.035, type: 'sawtooth', lp: 1300, a: 0.12 });
    if (!intro || S === SONGS.menu) { const L = sec % 2 ? S.leadB : S.leadA, k = L[i]; if (k !== '.' && k !== '-' && !(sec === 3 && bar % 2)) { let len = 1; while (L[i + len] === '-') len++; const f = mtof(this.note(S, ch + +k, 2));
      if (S.lead === 'koto') { T({ f, f1: f * 0.997, t: 0.42, v: 0.2, type: 'triangle' }); T({ f: f * 2, f1: f * 1.99, t: 0.12, v: 0.1, type: 'square', lp: 4200 }); } else if (S.lead === 'marimba') { T({ f, t: 0.26, v: 0.24, type: 'sine' }); T({ f: f * 4, t: 0.06, v: 0.1, type: 'sine' }); } else if (S.lead === 'acid') { T({ f: f / 2, t: sp * 1.4, v: 0.13, type: 'square', lp: 900 + 1500 * Math.random() }); }
      else if (S.lead === 'stab') for (const d of [0, 2, 4]) T({ f: mtof(this.note(S, ch + +k + d, 1)), t: sp * 1.5, v: 0.07, type: 'sawtooth', lp: 2600 }); else for (const dt of [0.995, 1, 1.006]) T({ f: (f / 2) * dt, t: sp * len * 1.1 + 0.1, v: 0.09, type: 'sawtooth', lp: 1700, a: 0.03 }); } }
  }
}
