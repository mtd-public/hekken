// The fight itself. No rendering, no DOM: runs the same in a browser and in node tests.
import { BTN, THROWS, byId, STAGES } from './data.js';

export const DT = 1 / 60;
const G = 14, BUF = 9;
// Fighters stand on four legs: the origin is under the front paws, the body trails 0.7 m behind it.
const TAIL = 0.65, MID = 0.4;
const { LP, RP, LK, RK, SP, TH, GU, SS } = BTN;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const ease = { out: (t) => 1 - (1 - t) ** 3, in: (t) => t * t, io: (t) => t * t * (3 - 2 * t) };
const NEUTRAL = new Set(['idle', 'walk', 'crouch', 'run']);
const HURT = new Set(['hit', 'air', 'block', 'down', 'crumple', 'frozen', 'spin', 'wall', 'thrown', 'pulled']);
const SCALE = [1, 0.85, 0.7, 0.55, 0.45, 0.38, 0.32, 0.28];

export class Fighter {
  constructor(idx, id) {
    this.i = idx; this.ch = byId(id); this.id = id; this.maxHp = this.ch.hp; this.wins = 0; this.in = { f: 0, v: 0, b: 0 };
    this.r = 0.47; this.reset(0, 0, 0);
  }
  reset(x, z, yaw) {
    Object.assign(this, { x, y: 0, z, vx: 0, vy: 0, vz: 0, yaw, hp: this.maxHp, state: 'idle', f: 0, move: null, hitIdx: 0, mf: 0, stun: 0, stunLen: 0, air: 0, combo: 0, comboDmg: 0, kd: '', guardLow: false, hitKind: 'mid', invul: 0, cool: 0, walk: 0, side: 0, flip: 0, thr: null, wallUsed: 0, rage: false, dead: false, puppy: 0, gone: false, sub: '', frozenT: 0, stats: this.stats || { hits: 0, thrown: 0, dmg: 0 } });
    this.press = {}; this.prev = { f: 0, v: 0, b: 0 }; this.tapF = -99; this.tapB = -99; this.vT = 0; this.queue = null; this.hist = []; this.ssDir = 1;
  }
  get fx() { return Math.cos(this.yaw); } get fz() { return Math.sin(this.yaw); }
  get grounded() { return this.y <= 0.001; }
  get neutral() { return NEUTRAL.has(this.state); }
  get hurt() { return HURT.has(this.state); }
  get cx() { return this.x - this.fx * MID; } get cz() { return this.z - this.fz * MID; } // middle of the body
  set(state, sub = '') { this.state = state; this.f = 0; this.sub = sub; if (state !== 'attack') { this.move = null; this.queue = null; } }
}

export class Match {
  constructor({ p1, p2, stage = 'garden', rounds = 2, time = 60, seed = 1, mode = 'versus', finish = true }) {
    this.f = [new Fighter(0, p1), new Fighter(1, p2)];
    this.stage = STAGES.find((s) => s.id === stage); this.need = rounds; this.timeMax = time; this.mode = mode; this.finish = finish;
    this.seed = seed >>> 0 || 1; this.ev = []; this.t = 0; this.round = 0; this.camA = Math.PI / 2; this.proj = []; this.hitstop = 0; this.over = false; this.winner = -1;
    this.startRound();
  }
  rnd() { let s = this.seed; s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; this.seed = s >>> 0; return this.seed / 4294967296; }
  emit(t, o = {}) { this.ev.push({ t, ...o }); }
  startRound() {
    this.round++; this.proj = []; this.hitstop = 0; this.time = this.timeMax; this.tick60 = 0; this.camA = Math.PI / 2;
    this.f[0].reset(-1.45, 0, 0); this.f[1].reset(1.45, 0, Math.PI);
    this.phase = 'ready'; this.pf = 0; this.result = null; this.emit('round', { n: this.round, final: this.f[0].wins === this.need - 1 && this.f[1].wins === this.need - 1 });
  }
  setPhase(p) { this.phase = p; this.pf = 0; this.emit('phase', { p }); }
  opp(f) { return this.f[1 - f.i]; }
  dist() { const [a, b] = this.f; return Math.hypot(a.x - b.x, a.z - b.z); }

  // offset from (x, z) to the closest point of o's body
  toBody(x, z, o) { const u = clamp((o.x - x) * o.fx + (o.z - z) * o.fz, 0, TAIL); return [o.x - o.fx * u - x, o.z - o.fz * u - z]; }
  gap(f) { const [x, z] = this.toBody(f.x, f.z, this.opp(f)); return Math.hypot(x, z); }

  // raw: screen-relative {x, y, b}; or {rel:true, f, v, b} from the CPU
  step(raw1, raw2) {
    this.t++; this.pf++;
    const [a, b] = this.f;
    this.updateCam();
    const live = this.phase === 'fight' || this.phase === 'finish';
    this.readInput(a, live ? raw1 : null); this.readInput(b, live ? raw2 : null);
    if (this.hitstop > 0) { this.hitstop--; this.flow(); return; }
    for (const f of this.f) this.tickFighter(f);
    for (const f of this.f) this.integrate(f);
    this.pushApart(); for (const f of this.f) this.bounds(f);
    // simultaneous attacks trade fairly: collect first, then apply
    const pend = []; for (const f of this.f) { const h = this.checkAttack(f); if (h) pend.push([f, h]); }
    for (const [f, h] of pend) this.connect(f, this.opp(f), h);
    this.tickProj();
    this.flow();
  }
  updateCam() {
    const [a, b] = this.f; const d = this.dist(); if (d < 0.25) return;
    const th = Math.atan2(b.z - a.z, b.x - a.x);
    const c1 = wrap(th + Math.PI / 2 - this.camA), c2 = wrap(th - Math.PI / 2 - this.camA);
    const df = Math.abs(c1) <= Math.abs(c2) ? c1 : c2; this.camA = wrap(this.camA + clamp(df * 0.12, -0.07, 0.07));
  }
  readInput(f, raw) {
    const o = f.in; f.prev = { f: o.f, v: o.v, b: o.b };
    if (!raw) { o.f = o.v = o.b = 0; return; }
    if (raw.rel) { o.f = raw.f; o.v = raw.v; }
    else {
      const rx = Math.sin(this.camA), rz = -Math.cos(this.camA), dot = f.fx * rx + f.fz * rz;
      if (Math.abs(dot) > 0.2 || !f.sgn) f.sgn = dot >= 0 ? 1 : -1;
      o.f = raw.x * f.sgn; o.v = raw.y;
    }
    o.b = raw.b;
    const e = o.b & ~f.prev.b;
    for (const k of [LP, RP, LK, RK, SP, TH, SS]) if (e & k) f.press[k] = { t: this.t, f: o.f, v: o.v };
    if (o.f === 1 && f.prev.f !== 1) { f.dashReq = this.t - f.tapF < 15 ? this.t : -99; f.tapF = this.t; }
    if (o.f === -1 && f.prev.f !== -1) { f.bdashReq = this.t - f.tapB < 15 ? this.t : -99; f.tapB = this.t; }
    if (o.v !== 0 && o.v === f.prev.v) f.vT++; else { if (o.v === 0 && f.prev.v !== 0 && f.vT < 8) f.ssReq = { t: this.t, d: f.prev.v }; f.vT = o.v ? 1 : 0; }
    if (e & SS) f.ssReq = { t: this.t, d: o.v < 0 ? -1 : 1 };
  }
  buffered(f, keys, win = BUF) {
    let best = null;
    for (const k of keys) { const p = f.press[k]; if (p && this.t - p.t <= win && (!best || p.t > best.p.t)) best = { k, p }; }
    return best;
  }
  face(f, rate = 1) { const o = this.opp(f), d = wrap(Math.atan2(o.z - f.z, o.x - f.x) - f.yaw); f.yaw = wrap(f.yaw + clamp(d, -rate, rate)); }

  tickFighter(f) {
    f.f++; if (f.invul > 0) f.invul--; if (f.cool > 0) f.cool--;
    f.hist.push([f.x, f.z, f.hp]); if (f.hist.length > 130) f.hist.shift();
    const inp = f.in, o = this.opp(f), sp = f.ch.speed;
    switch (f.state) {
      case 'idle': case 'walk': case 'crouch': case 'run': this.neutralTick(f, inp, o, sp); break;
      case 'dash': f.vx = f.fx * 5.4 * sp; f.vz = f.fz * 5.4 * sp;
        if (this.tryAct(f, 'run')) break;
        if (f.f > 14) { if (inp.f > 0) f.set('run'); else f.set('idle'); } break;
      case 'backdash': { const k = f.f < 12 ? 4.6 : 0; f.vx = -f.fx * k * sp; f.vz = -f.fz * k * sp; if (f.f > 20) f.set('idle'); break; }
      case 'side': {
        const k = f.f < 15 ? 4.3 * sp : 0, lx = -f.fz * f.ssDir, lz = f.fx * f.ssDir; f.vx = lx * k; f.vz = lz * k;
        if (f.f > 5) this.face(f, 0.09);
        if (f.f > 9 && this.tryAct(f, '')) break;
        if (f.f > 18) f.set('idle'); break;
      }
      case 'prejump': f.vx *= 0.5; f.vz *= 0.5; if (f.f >= 4) { f.set('jump'); f.vy = 5.3; f.y = 0.02; const k = inp.f || f.jf; f.vx = f.fx * k * 2.7; f.vz = f.fz * k * 2.7; this.emit('jump', { i: f.i }); } break;
      case 'jump': { this.face(f, 0.05); const p = this.buffered(f, [LP, RP, LK, RK, SP]); if (p && f.y > 0.15) { f.press = {}; this.startMove(f, f.ch.keys[p.k <= RP ? 'jP' : 'jK']); } break; }
      case 'attack': this.attackTick(f, o); break;
      case 'block': f.vx *= 0.82; f.vz *= 0.82; if (f.f >= f.stun) f.set(f.guardLow ? 'crouch' : 'idle'); break;
      case 'hit': f.vx *= 0.84; f.vz *= 0.84; if (f.f >= f.stun) this.recover(f); break;
      case 'spin': case 'crumple': f.vx *= 0.84; f.vz *= 0.84; if (f.f >= f.stun) { f.set('down'); f.flip = -Math.PI / 2; } break;
      case 'frozen': f.vx = f.vz = 0; if (f.f >= f.stun) { this.emit('thaw', { i: f.i }); this.recover(f); } break;
      case 'pulled': {
        const d = this.dist(), k = 9; if (d > 1.02 && f.f < 45) { f.vx = f.fx * k; f.vz = f.fz * k; } else { f.vx = f.vz = 0; f.set('hit'); f.hitKind = 'stun'; f.stun = 34; this.endCombo(f, false); } break;
      }
      case 'air': f.flip = Math.max(-1.75, f.flip - 0.045); if (f.kd === 'trip') f.flip = Math.max(-1.6, f.flip - 0.1); break;
      case 'wall': f.vx = f.vz = 0; f.y = 0; if (f.f >= f.stun) { f.set('down'); f.flip = -Math.PI / 2; } break;
      case 'down': f.vx *= 0.8; f.vz *= 0.8; if (f.dead) break;
        if (f.f > 22 && (inp.f || inp.v || inp.b || f.f > 48)) { f.set('getup'); f.getF = inp.f; f.getV = inp.v; f.invul = 26; this.endCombo(f, true); } break;
      case 'getup': { const k = f.f < 16 ? (f.getF || 0) * 2.6 : 0; f.vx = f.fx * k; f.vz = f.fz * k; if (f.getV) { const s = this.awaySign(f) * f.getV; f.vx += -f.fz * s * 2.6 * (f.f < 16); f.vz += f.fx * s * 2.6 * (f.f < 16); } this.face(f, 0.12); if (f.f >= 24) { f.set('idle'); } break; }
      case 'throwing': this.throwTick(f, o); break;
      case 'thrown': case 'gone': break;
      case 'break': f.vx *= 0.86; f.vz *= 0.86; if (f.f > 22) f.set('idle'); break;
      case 'dizzy': f.vx *= 0.7; f.vz *= 0.7; break;
      case 'win': f.vx = f.vz = 0; break;
      case 'puppy': f.vx = f.vz = 0; break;
    }
  }
  recover(f) { f.set('idle'); this.endCombo(f, true); }
  endCombo(f, clear) { if (clear) { if (f.combo > 1) this.emit('comboEnd', { i: 1 - f.i, n: f.combo, d: Math.round(f.comboDmg) }); f.combo = 0; f.comboDmg = 0; f.air = 0; f.wallUsed = 0; } }
  awaySign(f) { // which lateral side points away from the camera (into the screen)
    const cx = Math.cos(this.camA), cz = Math.sin(this.camA); return (-f.fz) * -cx + f.fx * -cz >= 0 ? 1 : -1;
  }
  neutralTick(f, inp, o, sp) {
    f.y = 0; f.vy = 0;
    if (this.phase === 'finish' && f.dead) { f.set('dizzy'); return; }
    this.face(f, 0.22);
    if (this.tryAct(f, f.state === 'run' ? 'run' : '')) return;
    if (f.ssReq && this.t - f.ssReq.t < 5) { f.ssDir = this.awaySign(f) * f.ssReq.d; f.ssReq = null; f.set('side'); this.emit('step', { i: f.i, side: 1 }); return; }
    if (f.bdashReq === this.t) { f.set('backdash'); this.emit('step', { i: f.i, side: 1 }); return; }
    if (f.dashReq === this.t && f.state !== 'run') { f.set('dash'); this.emit('step', { i: f.i, side: 1 }); return; }
    if (inp.v > 0 && f.vT >= 7) { f.set('prejump'); f.jf = inp.f; return; }
    const guard = inp.b & GU;
    if (inp.v < 0) { if (f.state !== 'crouch') { f.set('crouch'); } f.vx = f.vz = 0; return; }
    if (f.state === 'run') { if (inp.f > 0) { f.vx = f.fx * 5 * sp; f.vz = f.fz * 5 * sp; f.walk += 0.36; if (f.f % 11 === 0) this.emit('step', { i: f.i }); return; } f.set('idle'); }
    const k = guard ? 0 : inp.f > 0 ? 2.1 : inp.f < 0 ? -1.6 : 0;
    if (k) { if (f.state !== 'walk') f.set('walk'); f.walk += k * 0.085; if (f.f % 20 === 10) this.emit('step', { i: f.i }); } else if (f.state !== 'idle') f.set('idle');
    f.vx = f.fx * k * sp; f.vz = f.fz * k * sp;
  }
  tryAct(f, ctx) {
    const o = this.opp(f), p = this.buffered(f, [LP, RP, LK, RK, SP, TH]); if (!p) return false;
    if (this.phase === 'finish' && !f.dead && p.k === SP && this.dist() < 2.6) { f.press = {}; this.finisher(f); return true; }
    f.press = {}; const { k } = p, d = p.p, name = { [LP]: 'LP', [RP]: 'RP', [LK]: 'LK', [RK]: 'RK', [SP]: 'SP' }[k];
    this.face(f, 1);
    if (k === TH) { this.startGrab(f, f.ch.throw); return true; }
    if (k !== SP && ctx === 'run') { this.startMove(f, f.ch.keys[k <= RP ? 'rP' : 'rK']); return true; }
    if (k !== SP && (o.state === 'down') && this.dist() < 1.7 && (k === RP || k === RK)) { this.startMove(f, f.ch.keys['o' + name]); return true; }
    const dir = d.v < 0 || f.state === 'crouch' ? 'd' : d.f > 0 ? 'f' : d.f < 0 ? 'b' : '';
    if (k === SP) { const m = f.ch.specials[dir === 'b' ? 'dSP' : dir + 'SP'] ? (dir === 'b' ? 'dSP' : dir + 'SP') : 'SP'; this.startMove(f, m); return true; }
    this.startMove(f, f.ch.keys[dir + name] || f.ch.keys[name]); return true;
  }
  startGrab(f, type) { f.set('attack'); f.move = { id: 'grab', anim: 'grabTry', startup: 11, active: 2, rec: 27, level: 't', grab: type, dmg: 0, reach: 1.12, width: 0.5, step: 0.4, blk: 0, adv: 0, push: 0 }; f.mf = 0; f.hitIdx = 0; f.connected = false; this.emit('swing', { i: f.i, big: 0 }); }
  startMove(f, id) {
    const m = f.ch.table[id]; if (!m) return; const air = f.state === 'jump';
    f.set('attack'); f.move = m; f.mf = 0; f.hitIdx = 0; f.connected = false; f.nextHit = m.startup; f.airAtk = air; if (!air) { f.vx = f.vz = 0; }
    if (m.name) this.emit('special', { i: f.i, name: m.name, fx: m.fx, id });
  }
  attackTick(f, o) {
    const m = f.move; f.mf++; const t = f.mf, total = m.startup + m.active + m.rec;
    // LP+LK pressed together becomes a throw
    if (t <= 4 && !f.airAtk && (m.id === 'jab' || m.id === 'frontkick' || m.id === 'lowjab' || m.id === 'lowkick') && (f.in.b & LP) && (f.in.b & LK)) { f.press = {}; this.startGrab(f, f.ch.throw); return; }
    if (t === Math.max(1, m.startup - 4)) this.emit('swing', { i: f.i, big: m.big || 0, bark: m.big || m.name ? 1 : 0 });
    if (!f.airAtk) {
      if (t < m.startup * 0.42 || (m.tele && t <= m.tele + 2)) this.face(f, o.state === 'side' && !m.tele ? 0.02 : 0.16);
      const s0 = Math.floor(m.startup * 0.35), s1 = m.stepTo || m.startup, d = this.gap(f);
      const k = t > s0 && t <= s1 && d > (m.otg || m.level === 'o' ? 0.55 : Math.max(0.94, m.reach * 0.8)) ? (m.step || 0) / ((s1 - s0) * DT) : 0; f.vx = f.fx * k; f.vz = f.fz * k;
    }
    if (m.inv && t === m.inv[0]) f.invul = m.inv[1] - m.inv[0];
    if (m.tele && t === 10) this.emit('poof', { x: f.x, z: f.z, i: f.i });
    if (m.tele && t === m.tele) { const dx = o.x - f.x, dz = o.z - f.z, l = Math.hypot(dx, dz) || 1; f.x = o.x + (dx / l) * 1.35; f.z = o.z + (dz / l) * 1.35; this.clampSelf(f); this.face(f, 9); f.sgn = 0; this.emit('poof', { x: f.x, z: f.z, i: f.i }); }
    if (m.proj && t === m.startup) this.spawn(f, m);
    if (m.undo && t === m.startup) {
      if (f.cool > 0) this.emit('undo', { i: f.i, ok: false });
      else { const h = f.hist[0]; this.emit('poof', { x: f.x, z: f.z, i: f.i }); f.x = h[0]; f.z = h[1]; this.clampSelf(f); const heal = clamp(h[2] - f.hp, 0, 26); f.hp += heal; f.cool = 600; this.face(f, 9); this.emit('undo', { i: f.i, ok: true, heal, x: f.x, z: f.z }); }
    }
    if (m.fx === 'wave' && t === m.startup) this.emit('wave', { x: f.x, z: f.z, i: f.i });
    // strings and special cancels
    if (f.connected || t > m.startup) {
      const p = this.buffered(f, [LP, RP, LK, RK, SP], 14);
      if (p && !f.queue && p.p.t > this.t - t) {
        const nm = { [LP]: 'LP', [RP]: 'RP', [LK]: 'LK', [RK]: 'RK' }[p.k];
        if (nm && m.next && m.next[nm]) f.queue = m.next[nm];
        else if (p.k === SP && m.sc && f.connected) f.queue = p.p.v < 0 ? 'dSP' : p.p.f > 0 ? 'fSP' : p.p.f < 0 ? 'dSP' : 'SP';
        if (f.queue) f.press = {};
      }
      if (f.queue && t >= m.startup + m.active + 2) { const q = f.queue; f.queue = null; this.face(f, 0.5); const air = f.airAtk; f.airAtk = false; if (!air) { this.startMove(f, q); return; } }
    }
    if (f.airAtk) return; // landing ends it
    if (t >= total) f.set(f.in.v < 0 ? 'crouch' : 'idle');
  }
  // --- hit detection -------------------------------------------------------
  checkAttack(f) {
    if (f.state !== 'attack') return null; const m = f.move, t = f.mf, o = this.opp(f);
    if (m.proj || m.undo) return null;
    let h = null;
    if (m.multi) { if (t >= f.nextHit && t < m.startup + m.active) h = { ...m, last: f.nextHit + m.multi >= m.startup + m.active }; }
    else if (t >= m.startup && t < m.startup + m.active && f.hitIdx === 0) h = m;
    if (m.hits) m.hits.forEach((x, i) => { if (t >= x.at && t < x.at + x.dur && f.hitIdx <= i + 1 && f.hitIdx !== i + 2) h = { ...m, ...x, idx: i + 2 }; });
    if (!h) return null;
    if (o.invul > 0 || o.state === 'thrown' || o.state === 'gone' || o.state === 'puppy' || o.state === 'getup') return null;
    if (this.phase !== 'fight' && this.phase !== 'finish') return null;
    // geometry: forward reach + lateral width in the attacker's frame
    const [dx, dz] = this.toBody(f.x, f.z, o), fw = dx * f.fx + dz * f.fz, lat = Math.abs(-dx * f.fz + dz * f.fx), d = Math.hypot(dx, dz);
    const reach = h.far ? h.reach : h.reach * f.ch.reach;
    if (h.width >= 3 ? d > reach : (fw < -0.2 && h.width < 1) || d > reach || lat > h.width + 0.14) return null;
    const low = o.state === 'crouch' || (o.state === 'block' && o.guardLow) || (o.state === 'attack' && (o.move.crouch || (o.move.cr && o.mf >= o.move.cr[0] && o.mf <= o.move.cr[1])));
    if (o.state === 'down') { if (h.level === 'o' || h.otg || (h.level === 'l' && f.move.id !== 'zoom' && o.f < 14 && !o.otgHit)) return h; return null; }
    if (h.level === 'o') return d < 1.1 ? { ...h, level: 'm' } : null;
    if (h.level === 't') { if (o.state === 'air' || o.state === 'jump' || o.state === 'prejump' || !o.grounded || low || o.state === 'hit' || o.state === 'block' || o.state === 'frozen' || o.state === 'break' || o.state === 'wall' || o.state === 'crumple' || o.airAtk && o.state === 'attack') return null; return h; }
    if (o.state === 'air') { if (o.air >= 7 || (h.level === 'l' && o.y > 0.55) || o.y > 1.05) return null; return h; }
    if (o.y > 0.25) { if (h.level === 'l') return null; return h; }
    if (h.level === 'h' && low) return null;
    return h;
  }
  blocks(o, level) {
    const n = o.neutral || o.state === 'block'; if (!n || !o.grounded || o.state === 'run') return false;
    const g = o.in.b & GU || o.in.f < 0; if (!g) return false;
    const low = o.in.v < 0 || (o.state === 'block' && o.guardLow && o.in.v < 0);
    return level === 'l' ? low : level === 'm' ? !low : true;
  }
  connect(f, o, h, src) {
    const fromProj = !!src;
    if (!fromProj) { if (h.multi) f.nextHit = f.mf + h.multi; f.hitIdx = h.idx || Math.max(1, f.hitIdx); }
    if (h.level === 't') return this.grab(f, o, h.grab);
    const [bx, bz] = this.toBody(f.x, f.z, o), bl = Math.hypot(bx, bz) || 1, bk = Math.max(0, bl - 0.24) / bl, px = src ? src.x : f.x + bx * bk, pz = src ? src.z : f.z + bz * bk, py = src ? src.y : o.state === 'down' ? 0.2 : o.y + (h.level === 'h' ? o.ch.tall * 0.95 : h.level === 'l' ? 0.14 : o.ch.tall * 0.68);
    let dirx = o.x - (src ? src.x - src.vx * 0.05 : f.x), dirz = o.z - (src ? src.z - src.vz * 0.05 : f.z); const l = Math.hypot(dirx, dirz) || 1; dirx /= l; dirz /= l;
    const rest = fromProj ? 14 : h.startup + h.active + h.rec - f.mf;
    if (!fromProj) f.connected = true;
    if (o.state !== 'dizzy' && this.blocks(o, h.level)) {
      const low = o.in.v < 0; o.set('block'); o.guardLow = low; o.stun = Math.max(9, (fromProj ? 20 : rest + h.blk)); o.vx = dirx * (1.2 + h.push * 0.8); o.vz = dirz * (1.2 + h.push * 0.8);
      const chip = h.name ? Math.max(1, Math.round(h.dmg * 0.08)) : 0; if (chip && o.hp > chip) o.hp -= chip;
      this.hitstop = Math.max(this.hitstop, h.big ? 7 : 4); if (!fromProj) { f.vx -= dirx * 0.4; f.vz -= dirz * 0.4; } this.emit('block', { x: px, y: py, z: pz, i: o.i, big: h.big || 0 }); return;
    }
    const counter = o.state === 'attack' && o.mf < o.move.startup + o.move.active && o.state !== 'dizzy';
    const wasAir = o.state === 'air' || o.y > 0.25, wasDown = o.state === 'down';
    if (!o.hurt || o.state === 'block') { o.combo = 0; o.comboDmg = 0; }
    o.combo++;
    let dmg = h.dmg * f.ch.power * (f.rage ? 1.15 : 1) * (counter ? 1.2 : 1) * SCALE[Math.min(o.combo - 1, 7)] * (wasDown ? 0.8 : 1); dmg = Math.max(1, Math.round(dmg));
    o.comboDmg += dmg; o.hp -= dmg; f.stats.hits++; f.stats.dmg += dmg;
    this.hitstop = Math.max(this.hitstop, h.big === 2 ? 14 : h.big ? 9 : 5);
    let kd = h.kd || (h.last ? h.kdLast : null) || (counter ? h.ch : null);
    this.emit('hit', { x: px, y: py, z: pz, i: o.i, dmg, big: h.big || 0, counter, combo: o.combo, level: h.level, fx: h.fx, kd, dx: dirx, dz: dirz });
    if (this.phase === 'finish') { this.finishKO(o, f, dirx, dirz); return; }
    if (this.mode === 'training' && o.hp < 1) o.hp = 1;
    const dead = o.hp <= 0; if (dead) { o.hp = 0; }
    if (dead && !wasDown && !kd) kd = 'knock';
    const push = h.push / (o.ch.weight || 1);
    if (!h.keepYaw && !wasAir && !wasDown) o.yaw = Math.atan2(-dirz, -dirx);
    if (h.freeze && !dead && !wasAir) { if (o.wasFrozen && this.t - o.wasFrozen < 200) kd = 'knock'; else { o.wasFrozen = this.t; o.set('frozen'); o.stun = 74; o.vx = o.vz = 0; this.emit('freeze', { i: o.i }); return; } }
    if (h.pull && !dead && !wasAir) { o.set('pulled'); f.set('attack'); f.move = { id: 'pull', anim: 'spearPull', startup: 1, active: 0, rec: 34, step: 0, proj: 1 }; f.mf = 1; return; }
    if (wasDown) { o.set('down'); o.f = 4; o.otgHit = true; o.vx = dirx; o.vz = dirz; if (dead) this.ko(o, f); return; }
    if (wasAir && !kd) kd = 'juggle';
    if (kd) {
      const already = o.state === 'air';
      if (kd === 'crumple' && !wasAir && !dead) { o.set('crumple'); o.stun = 52; o.vx = dirx * push; o.vz = dirz * push; return; }
      o.set('air'); o.kd = kd; o.otgHit = false; if (already || wasAir) o.air++;
      const w = o.ch.weight || 1, big = dead ? 1.25 : 1;
      if (already || kd === 'juggle') { o.vy = Math.max(1.4, (kd === 'launch' ? 4.1 : 3.5) - o.air * 0.42) / Math.sqrt(w); o.vx = dirx * (kd === 'knock' ? 3 + push * 0.7 : 1.5); o.vz = dirz * (kd === 'knock' ? 3 + push * 0.7 : 1.5); o.flip = Math.min(o.flip, -0.6); }
      else if (kd === 'launch') { o.vy = 5.7 / Math.sqrt(w); o.vx = dirx * 0.75; o.vz = dirz * 0.75; o.flip = -0.25; this.emit('launch', { i: o.i }); }
      else if (kd === 'trip') { o.vy = 2.2; o.vx = dirx * 0.7; o.vz = dirz * 0.7; o.flip = -0.5; }
      else { o.vy = 3.1 * big / Math.sqrt(w); o.vx = dirx * (2.6 + push) * big; o.vz = dirz * (2.6 + push) * big; o.flip = -0.4; }
      o.y = Math.max(o.y, 0.03); if (dead) this.ko(o, f); return;
    }
    o.set('hit'); o.hitKind = h.level === 'h' ? 'high' : h.level === 'l' ? 'low' : 'mid'; o.stun = Math.max(12, rest + h.adv + (counter ? 6 : 0)); o.vx = dirx * push * 3.2; o.vz = dirz * push * 3.2;
  }
  // --- throws --------------------------------------------------------------
  grab(f, o, type) {
    f.set('throwing'); f.thr = THROWS[type]; o.thrRoll = !!THROWS[type].roll; f.thrT = type; o.set('thrown'); o.thr = null; o.brk = type === 'swing' ? 0 : 13; f.vx = f.vz = o.vx = o.vz = 0; this.face(f, 9); o.combo = 0; o.comboDmg = 0; this.emit('grab', { i: f.i });
  }
  throwTick(f, o) {
    const T = f.thr, t = f.f; if (t <= o.brk && (o.press[TH] && this.t - o.press[TH].t < 8 || (o.in.b & LP && o.in.b & LK))) {
      for (const [q, s] of [[f, -1], [o, 1]]) { q.set('break'); q.vx = f.fx * s * 3.4; q.vz = f.fz * s * 3.4; q.y = 0; q.flip = 0; } o.press = {}; this.emit('throwBreak', { x: (f.x + o.x) / 2, z: (f.z + o.z) / 2 }); return;
    }
    const ks = T.vk; let a = ks[0], b = ks[0]; for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) { a = ks[i - 1]; b = ks[i]; break; } else a = b = ks[i];
    const u = b[0] > a[0] ? (ease[b[5]] || ((x) => x))((t - a[0]) / (b[0] - a[0])) : 1, L = (k) => a[k] + (b[k] - a[k]) * u;
    if (t <= T.hit) {
      const orb = L(4), ang = f.yaw + orb, x = L(1); o.x = f.x + Math.cos(ang) * x; o.z = f.z + Math.sin(ang) * x; o.y = L(2); o.flip = L(3); o.yaw = wrap(ang + Math.PI); f.orb = orb;
      if (T.fling && t > 40 && t % 9 === 0) this.emit('swing', { i: f.i, big: 1 });
    }
    if (t === T.hit) {
      const dmg = Math.round(T.dmg * f.ch.power * (f.rage ? 1.15 : 1)); o.hp = Math.max(this.mode === 'training' ? 1 : 0, o.hp - dmg); o.combo = 1; o.comboDmg = dmg; f.stats.thrown++; f.stats.dmg += dmg; this.hitstop = 10;
      const dead = o.hp <= 0 || this.phase === 'finish';
      this.emit('hit', { x: o.x, y: 0.3, z: o.z, i: o.i, dmg, big: 2, throw: 1, combo: 1, level: 'm', dx: f.fx, dz: f.fz });
      if (T.fling) { const a2 = f.yaw; o.set('air'); o.kd = 'fling'; o.vx = Math.cos(a2) * 7; o.vz = Math.sin(a2) * 7; o.vy = 3.2; o.air = 5; this.emit('launch', { i: o.i }); }
      else {
        o.set('down'); o.y = 0; o.flip = -Math.PI / 2; o.yaw = wrap(f.yaw + (f.orb || 0) + Math.PI);
        if (T.over) { o.x += f.fx * MID * 2; o.z += f.fz * MID * 2; o.yaw = f.yaw; o.overSnap = 1; } // half a somersault = upside down and facing the other way
      }
      if (dead) { if (this.phase === 'finish') { o.dead = true; this.endRound(f.i, 'KO', true); } else this.ko(o, f); }
    }
    if (t >= T.len) { if (T.turn) { f.yaw = wrap(f.yaw + Math.PI); f.yawSnap = Math.PI; } f.set('idle'); f.orb = 0; }
  }
  // --- projectiles ---------------------------------------------------------
  spawn(f, m) {
    if (this.proj.some((p) => p.i === f.i)) { this.emit('fizzle', { i: f.i }); return; }
    const base = { i: f.i, type: m.proj, x: f.x + f.fx * 0.6, z: f.z + f.fz * 0.6, y: f.ch.tall * 0.85, dx: f.fx, dz: f.fz, t: 0, vy: 0, m };
    if (m.proj === 'ice') Object.assign(base, { sp: 7.2, life: 70, rad: 0.42, hit: { ...m, freeze: 1, adv: 0, blk: 0, push: 0.4 } });
    if (m.proj === 'leash') Object.assign(base, { sp: 12.5, life: 27, rad: 0.36, hit: { ...m, pull: 1, push: 0, fx: 'leash' } });
    if (m.proj === 'duck') Object.assign(base, { sp: 4.6, life: 120, rad: 0.42, vy: 1.9, hit: { ...m, adv: 8, push: 1.3, big: 1 } });
    base.vx = base.dx * base.sp; base.vz = base.dz * base.sp; this.proj.push(base); this.emit('proj', { i: f.i, type: m.proj });
  }
  tickProj() {
    for (const p of this.proj) {
      p.t++; p.x += p.vx * DT; p.z += p.vz * DT;
      if (p.type === 'duck') { p.vy -= 9 * DT; p.y += p.vy * DT; if (p.y < 0.2) { p.y = 0.2; p.vy = 3.1; this.emit('squeak', { x: p.x, z: p.z }); } }
      const o = this.f[1 - p.i], f = this.f[p.i];
      if (p.t > p.life || (this.stage.half && Math.max(Math.abs(p.x), Math.abs(p.z)) > this.stage.half + 1.5)) p.dead = true;
      if (p.type === 'leash' && f.state !== 'attack') p.dead = true;
      if (p.dead || (this.phase !== 'fight' && this.phase !== 'finish')) continue;
      if (Math.hypot(...this.toBody(p.x, p.z, o)) < p.rad + 0.24 && !(o.invul > 0) && !['down', 'thrown', 'getup', 'puppy', 'gone'].includes(o.state)) {
        const low = o.state === 'crouch' || (o.state === 'block' && o.guardLow) || (o.state === 'attack' && o.move.crouch);
        if ((p.hit.level === 'h' && low) || o.y > p.y + 0.35 || (o.state === 'air' && o.air >= 7)) continue;
        p.dead = true; this.emit('projHit', { type: p.type, x: p.x, y: p.y, z: p.z }); this.connect(f, o, p.hit, p);
      }
    }
    const [a, b] = this.proj; if (a && b && !a.dead && !b.dead && a.i !== b.i && Math.hypot(a.x - b.x, a.z - b.z) < 0.6) { a.dead = b.dead = true; this.emit('projHit', { type: 'clash', x: a.x, y: a.y, z: a.z }); }
    if (this.proj.some((p) => p.dead)) this.proj = this.proj.filter((p) => !p.dead);
  }
  // --- physics -------------------------------------------------------------
  integrate(f) {
    if (f.state === 'thrown' || f.state === 'throwing' || f.gone && f.y < -4) return;
    f.x += f.vx * DT; f.z += f.vz * DT;
    if (f.state === 'jump' || f.state === 'air' || (f.state === 'attack' && f.airAtk) || f.gone) {
      f.y += f.vy * DT; f.vy -= G * DT * (f.gone ? 0.8 : 1);
      if (f.y <= 0 && !f.gone) {
        f.y = 0; f.vy = 0;
        if (f.state === 'air') { const hard = f.kd !== 'trip'; f.set('down'); f.flip = -Math.PI / 2; f.vx *= 0.5; f.vz *= 0.5; f.otgHit = false; this.emit('thud', { x: f.x, z: f.z, i: f.i, hard }); }
        else { f.set('idle'); f.airAtk = false; f.vx = f.vz = 0; this.emit('land', { x: f.x, z: f.z, i: f.i }); }
      }
    }
  }
  pushApart() {
    const [a, b] = this.f; if (a.gone || b.gone) return;
    for (const f of this.f) if (['thrown', 'throwing', 'down', 'air', 'puppy'].includes(f.state)) { if (!(f.state === 'air' && f.y < 0.8)) return; }
    if (Math.abs(a.y - b.y) > 0.75) return;
    // deepest overlap between the two bodies (front, middle, rear)
    let best = 0, nx = 0, nz = 0;
    for (const p of [0, 0.33, TAIL]) for (const q of [0, 0.33, TAIL]) {
      let dx = b.x - b.fx * q - a.x + a.fx * p, dz = b.z - b.fz * q - a.z + a.fz * p, d = Math.hypot(dx, dz); const o = (p ? 0.27 : a.r) + (q ? 0.27 : b.r) - d; if (o <= best) continue;
      if (d < 1e-3) { dx = Math.cos(a.yaw); dz = Math.sin(a.yaw); d = 1; } best = o; nx = dx / d; nz = dz / d;
    }
    if (best) { a.x -= nx * best / 2; a.z -= nz * best / 2; b.x += nx * best / 2; b.z += nz * best / 2; }
  }
  // arenas are square; keep the middle of the body inside so neither end hangs through a wall
  clampSelf(f) { const h = this.stage.half; if (!h) return; const m = this.stage.rule === 'walls' ? h - 0.5 : h - 0.3; f.x += clamp(f.cx, -m, m) - f.cx; f.z += clamp(f.cz, -m, m) - f.cz; }
  bounds(f) {
    const h = this.stage.half; if (!h || f.gone) return;
    if (this.stage.rule === 'ringout') {
      const far = Math.max(Math.abs(f.cx), Math.abs(f.cz)); if (far <= h - 0.3) return; // front or back paws over the edge
      if (far > h && (f.state === 'air' || f.state === 'hit' || (f.state === 'down' && f.f < 20)) && (this.phase === 'fight' || this.phase === 'finish' || this.phase === 'ko') && this.mode !== 'training') {
        f.gone = true; if (f.state !== 'air') { f.set('air'); f.flip = -0.6; f.vy = 1.2; } if (Math.hypot(f.vx, f.vz) < 2.4) { f.vx += (f.cx / far) * 2.2; f.vz += (f.cz / far) * 2.2; }
        f.hp = 0; f.dead = true; this.emit('ringout', { i: f.i }); if (this.phase !== 'ko') this.endRound(1 - f.i, 'RING OUT', this.phase === 'finish');
      } else if (far > h - 0.3 && !['air', 'hit'].includes(f.state)) this.clampSelf(f);
      return;
    }
    const m = h - 0.5, hx = Math.abs(f.cx) > m, hz = Math.abs(f.cz) > m; if (!hx && !hz) return;
    const v = hx ? Math.abs(f.vx) * (Math.sign(f.vx) === Math.sign(f.cx)) : Math.abs(f.vz) * (Math.sign(f.vz) === Math.sign(f.cz));
    const sx = Math.sign(f.cx), sz = Math.sign(f.cz); this.clampSelf(f);
    if (f.state === 'air' && v > 2.4 && !f.wallUsed && !f.dead) {
      f.wallUsed = 1; const dmg = 7; f.hp = Math.max(1, f.hp - dmg); f.comboDmg += dmg; f.set('wall'); f.stun = 40; f.y = 0; f.yaw = hx ? (sx > 0 ? Math.PI : 0) : (sz > 0 ? -Math.PI / 2 : Math.PI / 2); this.clampSelf(f); f.flip = 0; f.vx = f.vz = 0; this.hitstop = 8; this.emit('wall', { x: f.cx + (hx ? sx * 0.4 : 0), y: 0.6, z: f.cz + (hx ? 0 : sz * 0.4), i: f.i });
    } else if (f.state === 'air' && v > 2.4) this.emit('thud', { x: f.x, z: f.z, i: f.i, hard: 1 });
  }
  // --- round flow ----------------------------------------------------------
  ko(o, f) {
    if (this.phase !== 'fight') return; o.hp = 0;
    if (f.hp <= 0 && f.dead) { this.endRound(-1, 'DOUBLE KO'); return; }
    if (this.finish && f.wins === this.need - 1) { o.dead = true; this.setPhase('tofinish'); this.emit('lastHit', { i: o.i }); return; }
    o.dead = true; this.endRound(f.i, f.hp === f.maxHp ? 'PERFECT' : 'KO');
  }
  finishKO(o, f, dx, dz) { o.dead = true; o.set('air'); o.kd = 'knock'; o.vy = 5; o.vx = dx * 4; o.vz = dz * 4; o.y = 0.05; o.flip = -0.5; this.endRound(f.i, 'KO', true); }
  finisher(f) {
    const o = this.opp(f); this.face(f, 9); f.set('win', 'finisher'); f.vx = f.vz = 0; o.vx = o.vz = 0; o.set('puppy'); o.puppy = 1; o.y = 0; o.flip = 0; o.dead = true; o.yaw = Math.atan2(f.z - o.z, f.x - o.x);
    this.emit('finisher', { i: f.i, kind: f.id === 'swe' ? 'REDUNDANCY' : o.id === 'swe' ? 'INTERNALITY' : 'PUPPALITY' }); this.endRound(f.i, 'FINISH', true, 260);
  }
  endRound(w, how, fin = false, hold = 0) {
    if (this.result) return; this.result = { w, how, fin }; if (w >= 0) this.f[w].wins++; else { for (const f of this.f) if (f.wins < this.need - 1) f.wins++; }
    this.setPhase('ko'); this.hold = hold; this.emit('ko', { w, how, fin });
    if (this.f[0].wins >= this.need || this.f[1].wins >= this.need) this.over = true;
  }
  flow() {
    const [a, b] = this.f;
    for (const f of this.f) { const r = f.hp > 0 && f.hp <= f.maxHp * 0.25 && this.phase === 'fight'; if (r && !f.rage) this.emit('rage', { i: f.i }); f.rage = r; }
    switch (this.phase) {
      case 'ready': if (this.pf === 96) this.emit('fightcall'); if (this.pf >= 116) this.setPhase('fight'); break;
      case 'fight':
        if (a.hp <= 0 && b.hp <= 0 && !this.result) { a.dead = b.dead = true; this.endRound(-1, 'DOUBLE KO'); break; }
        if (this.timeMax && this.mode !== 'training' && ++this.tick60 >= 60) { this.tick60 = 0; this.time--; if (this.time <= 10 && this.time > 0) this.emit('tick', { n: this.time }); if (this.time <= 0) { const ra = a.hp / a.maxHp, rb = b.hp / b.maxHp; this.endRound(ra === rb ? -1 : ra > rb ? 0 : 1, 'TIME UP'); } }
        if (this.mode === 'training') for (const f of this.f) if (!f.hurt && f.hp < f.maxHp && ++f.regen > 40) f.hp = Math.min(f.maxHp, f.hp + 2); else if (f.hurt) f.regen = 0;
        break;
      case 'tofinish': { // loser wobbles back to their feet, then: FINISH THEM
        const o = a.dead ? a : b; if (o.gone) break; if (['down', 'idle', 'walk', 'hit', 'crumple', 'spin', 'crouch'].includes(o.state) && o.grounded && o.f > (o.state === 'down' ? 24 : 6)) { o.set('dizzy'); o.flip = 0; }
        if ((o.state === 'dizzy' && o.f > 16) || this.pf > 260) { if (o.state !== 'dizzy') o.set('dizzy'); o.y = 0; o.flip = 0; this.setPhase('finish'); this.emit('finishcall'); } break;
      }
      case 'finish': if (this.pf > 420) { const o = a.dead ? a : b; o.set('crumple'); o.stun = 30; this.endRound(1 - o.i, 'KO', true); } break;
      case 'ko': {
        if (this.pf > 40 && this.pf < 999) for (const f of this.f) if (!f.dead && f.neutral) { f.vx = f.vz = 0; }
        if (this.pf >= (this.hold || 170)) this.setPhase('win'); break;
      }
      case 'win': if (this.pf === 1) { const w = this.result.w; if (w >= 0) { const f = this.f[w]; if (f.state !== 'win') f.set('win'); this.emit('winpose', { i: w }); } } if (this.pf > 190) { if (this.over) this.setPhase('done'); else this.startRound(); } break;
    }
  }
}
