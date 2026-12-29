// The fight itself. No rendering, no DOM: runs the same in a browser and in node tests.
import { BTN, BAR, METER, THROWS, byId, STAGES } from './data.js';
import { ULTS, track, SELF, RIVAL } from './ults.js';

export const DT = 1 / 60;
const G = 14, BUF = 9, SUPER = 20; // SUPER: frames the world holds its breath when an Ultimate EX starts
// Fighters stand on four legs: the origin is under the front paws, the body trails 0.7 m behind it.
const TAIL = 0.65, MID = 0.4;
const { LP, RP, LK, RK, SP, TH, GU, SS, EX, UL } = BTN;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const ease = { out: (t) => 1 - (1 - t) ** 3, in: (t) => t * t, io: (t) => t * t * (3 - 2 * t) };
const NEUTRAL = new Set(['idle', 'walk', 'crouch', 'run']);
const HURT = new Set(['hit', 'air', 'block', 'down', 'crumple', 'frozen', 'spin', 'wall', 'thrown', 'pulled']);
const SCALE = [1, 0.85, 0.7, 0.55, 0.45, 0.38, 0.32, 0.28];

export class Fighter {
  constructor(idx, id) {
    this.i = idx; this.ch = byId(id); this.id = id; this.maxHp = this.ch.hp; this.wins = 0; this.in = { f: 0, v: 0, b: 0 };
    this.sz = this.ch.size || 1; this.r = 0.47 * (0.4 + 0.6 * this.sz); this.ex = BAR;
    this.stats = { hits: 0, thrown: 0, dmg: 0, taken: 0, best: 0, ex: 0, ult: 0, blocks: 0, escapes: 0, perfect: 0, rounds: 0, left: 0, secs: 0, used: {} }; this.reset(0, 0, 0);
  }
  reset(x, z, yaw) {
    Object.assign(this, { x, y: 0, z, vx: 0, vy: 0, vz: 0, yaw, hp: this.maxHp, state: 'idle', f: 0, move: null, hitIdx: 0, mf: 0, stun: 0, stunLen: 0, air: 0, combo: 0, comboDmg: 0, kd: '', guardLow: false, hitKind: 'mid', invul: 0, cool: 0, walk: 0, side: 0, flip: 0, thr: null, wallUsed: 0, rage: false, dead: false, puppy: 0, gone: false, sub: '', frozenT: 0, arm: 0, tr: null });
    this.press = {}; this.prev = { f: 0, v: 0, b: 0 }; this.tapF = -99; this.tapB = -99; this.vT = 0; this.queue = null; this.hist = []; this.ssDir = 1;
  }
  get fx() { return Math.cos(this.yaw); } get fz() { return Math.sin(this.yaw); }
  get grounded() { return this.y <= 0.001; }
  get neutral() { return NEUTRAL.has(this.state); }
  get hurt() { return HURT.has(this.state); }
  get cx() { return this.x - this.fx * MID * this.sz; } get cz() { return this.z - this.fz * MID * this.sz; } // middle of the body
  set(state, sub = '') { this.state = state; this.f = 0; this.sub = sub; if (state !== 'attack') { this.move = null; this.queue = null; } }
}

export class Match {
  constructor({ p1, p2, stage = 'garden', rounds = 2, time = 60, seed = 1, mode = 'versus', finish = true }) {
    this.f = [new Fighter(0, p1), new Fighter(1, p2)];
    this.stage = STAGES.find((s) => s.id === stage); this.need = rounds; this.timeMax = time; this.mode = mode; this.finish = finish;
    this.seed = seed >>> 0 || 1; this.ev = []; this.t = 0; this.round = 0; this.camA = Math.PI / 2; this.proj = []; this.hitstop = 0; this.over = false; this.winner = -1; this.sup = null; this.cine = null;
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
  toBody(x, z, o) { const u = clamp((o.x - x) * o.fx + (o.z - z) * o.fz, 0, TAIL * o.sz); return [o.x - o.fx * u - x, o.z - o.fz * u - z]; }
  gap(f) { const [x, z] = this.toBody(f.x, f.z, this.opp(f)); return Math.hypot(x, z); }

  // raw: screen-relative {x, y, b}; or {rel:true, f, v, b} from the CPU
  step(raw1, raw2) {
    this.t++; this.pf++;
    const [a, b] = this.f;
    this.updateCam();
    const live = this.phase === 'fight' || this.phase === 'finish';
    this.readInput(a, live ? raw1 : null); this.readInput(b, live ? raw2 : null);
    if (this.sup) { this.pf--; if (--this.sup.n <= 0) this.sup = null; this.flow(); return; }
    if (this.hitstop > 0) { this.hitstop--; this.flow(); return; }
    if (this.cine) { this.pf--; this.cineTick(); this.flow(); return; }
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
    const [a, b] = this.f; const d = this.dist(); if (d < 0.25 || this.cine) return;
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
    o.b = raw.b; // two buttons at once: HECK! + GRAB = Ultimate EX, HECK! + GUARD = EX special
    if (o.b & SP) { if (o.b & TH) o.b |= UL; else if (o.b & GU) o.b |= EX; }
    const e = o.b & ~f.prev.b;
    for (const k of [LP, RP, LK, RK, SP, TH, SS, EX, UL]) if (e & k) f.press[k] = { t: this.t, f: o.f, v: o.v, sp: !!(e & SP) };
    if (o.f === 1 && f.prev.f !== 1) { f.dashReq = this.t - f.tapF < 15 ? this.t : -99; f.tapF = this.t; }
    if (o.f === -1 && f.prev.f !== -1) { f.bdashReq = this.t - f.tapB < 15 ? this.t : -99; f.tapB = this.t; }
    if (o.v !== 0 && o.v === f.prev.v) f.vT++; else { if (o.v === 0 && f.prev.v !== 0 && f.vT < 8) f.ssReq = { t: this.t, d: f.prev.v }; f.vT = o.v ? 1 : 0; }
    if (e & SS) f.ssReq = { t: this.t, d: o.v < 0 ? -1 : 1 };
  }
  buffered(f, keys, win = BUF) {
    let best = null; // presses in the same frame: the earlier key in the list wins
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
    const o = this.opp(f), p = this.buffered(f, [UL, EX, LP, RP, LK, RK, SP, TH]); if (!p) return false; let { k } = p; const d = p.p; f.press = {};
    if (k === UL) {
      if (f.ex >= METER) { this.face(f, 1); this.startMove(f, 'UL'); return true; }
      this.emit('noex', { i: f.i, need: 3 }); if (!d.sp) return false; k = SP; // both buttons but no meter: at least do the special
    }
    if (this.phase === 'finish' && !f.dead && (k === SP || k === EX) && this.dist() < 2.6) { this.finisher(f); return true; }
    const plus = k === EX && f.ex >= BAR; if (k === EX) { if (!plus) this.emit('noex', { i: f.i, need: 1 }); k = SP; }
    const name = { [LP]: 'LP', [RP]: 'RP', [LK]: 'LK', [RK]: 'RK', [SP]: 'SP' }[k];
    this.face(f, 1);
    if (k === TH) { this.startGrab(f, f.ch.throw); return true; }
    if (k !== SP && ctx === 'run') { this.startMove(f, f.ch.keys[k <= RP ? 'rP' : 'rK']); return true; }
    if (k !== SP && (o.state === 'down') && this.dist() < 1.7 && (k === RP || k === RK)) { this.startMove(f, f.ch.keys['o' + name]); return true; }
    const dir = d.v < 0 || f.state === 'crouch' ? 'd' : d.f > 0 ? 'f' : d.f < 0 ? 'b' : '';
    if (k === SP) { this.startMove(f, (plus ? 'x' : '') + (dir === 'b' ? 'dSP' : dir + 'SP')); return true; }
    this.startMove(f, f.ch.keys[dir + name] || f.ch.keys[name]); return true;
  }
  startGrab(f, type) { f.set('attack'); f.move = { id: 'grab', anim: 'grabTry', startup: 11, active: 2, rec: 27, level: 't', grab: type, dmg: 0, reach: 1.12, width: 0.5, step: 0.4, blk: 0, adv: 0, push: 0 }; f.mf = 0; f.hitIdx = 0; f.connected = false; f.arm = 0; this.emit('swing', { i: f.i, big: 0 }); }
  startMove(f, id) {
    const m = f.ch.table[id]; if (!m) return; const air = f.state === 'jump';
    f.set('attack'); f.move = m; f.mf = 0; f.hitIdx = 0; f.connected = false; f.nextHit = m.startup; f.airAtk = air; f.arm = m.armor || 0; if (!air) { f.vx = f.vz = 0; }
    f.stats.used[id] = (f.stats.used[id] || 0) + 1;
    if (m.ex) { f.ex -= BAR; f.stats.ex++; this.hitstop = Math.max(this.hitstop, 11); }
    if (m.ult) { f.ex = 0; f.stats.ult++; this.sup = { i: f.i, n: SUPER, len: SUPER }; this.emit('super', { i: f.i, name: m.name }); }
    if (m.name) this.emit('special', { i: f.i, name: m.name, fx: m.fx, id, ex: !!m.ex, ult: !!m.ult });
  }
  gain(f, n) { if (this.phase !== 'fight') return; const a = f.ex; f.ex = Math.min(METER, a + n); if (a < METER && f.ex >= METER) this.emit('exfull', { i: f.i }); }
  attackTick(f, o) {
    const m = f.move; f.mf++; const t = f.mf, total = m.startup + m.active + m.rec;
    // LP+LK pressed together becomes a throw
    if (t <= 4 && !f.airAtk && (m.id === 'jab' || m.id === 'frontkick' || m.id === 'lowjab' || m.id === 'lowkick') && (f.in.b & LP) && (f.in.b & LK)) { f.press = {}; this.startGrab(f, f.ch.throw); return; }
    // the second button of an EX or Ultimate EX may land a few frames after the first
    if (t <= 6 && !f.airAtk && !m.ult) {
      const u = f.press[UL], x = f.press[EX], base = f.ch.specials[m.id];
      if (u && f.ex + (m.ex ? BAR : 0) >= METER && (base || m.ex || m.id === 'grab')) { f.press = {}; this.face(f, 1); this.startMove(f, 'UL'); return; }
      if (x && base && f.ex >= BAR) { f.press = {}; this.startMove(f, 'x' + m.id); return; }
    }
    if (t === Math.max(1, m.startup - 4)) this.emit('swing', { i: f.i, big: m.big || 0, bark: m.big || m.name ? 1 : 0 });
    if (!f.airAtk) {
      if (t < m.startup * 0.42 || (m.tele && t <= m.tele + 2)) this.face(f, o.state === 'side' && !m.tele ? 0.02 : 0.16); else if (m.ult && !f.connected && t < m.startup + 6) this.face(f, o.state === 'side' ? 0.01 : 0.05);
      const s0 = Math.floor(m.startup * 0.35), s1 = m.stepTo || m.startup, d = this.gap(f);
      const sm = 0.45 + 0.55 * f.sz, go = t > s0 && t <= s1 && d > (m.otg || m.level === 'o' ? 0.55 : Math.max(0.94, m.reach * 0.8) * sm);
      const k = !go ? 0 : m.ult && this.phase === 'finish' ? Math.max(0, d - 0.9) / ((s1 - t + 1) * DT) : (m.step || 0) / ((s1 - s0) * DT); f.vx = f.fx * k; f.vz = f.fz * k;
    }
    if (m.inv && t === m.inv[0]) f.invul = m.inv[1] - m.inv[0];
    if (m.tele && t === 10) this.emit('poof', { x: f.x, z: f.z, i: f.i });
    if (m.tele && t === m.tele) { const dx = o.x - f.x, dz = o.z - f.z, l = Math.hypot(dx, dz) || 1; f.x = o.x + (dx / l) * 1.35; f.z = o.z + (dz / l) * 1.35; this.clampSelf(f); this.face(f, 9); f.sgn = 0; this.emit('poof', { x: f.x, z: f.z, i: f.i }); }
    if (m.proj && t >= m.startup && (t - m.startup) % (m.gap || 99) === 0 && (t - m.startup) / (m.gap || 99) < (m.shots || 1)) this.spawn(f, m, (t - m.startup) / (m.gap || 99));
    if (m.heal && t >= m.startup && t < m.startup + m.active) { const u = (x) => Math.floor((x * m.heal) / m.active), n = u(t - m.startup + 1) - u(t - m.startup); if (n) { f.hp = Math.min(f.maxHp, f.hp + n); this.emit('heal', { i: f.i, n }); } }
    if (m.undo && t === m.startup) {
      const full = m.undo === 2; // the EX one ignores the cooldown and refunds more
      if (f.cool > 0 && !full) this.emit('undo', { i: f.i, ok: false });
      else { const h = f.hist[0]; this.emit('poof', { x: f.x, z: f.z, i: f.i }); f.x = h[0]; f.z = h[1]; this.clampSelf(f); const heal = clamp(h[2] - f.hp, 0, full ? 42 : 26); f.hp += heal; if (!full) f.cool = 600; this.face(f, 9); this.emit('undo', { i: f.i, ok: true, heal, x: f.x, z: f.z }); }
    }
    if (m.fx === 'wave' && (t === m.startup || (m.hits && m.hits.some((h) => h.at === t)))) this.emit('wave', { x: f.x, z: f.z, i: f.i });
    if (m.fx === 'quake' && t === m.hits[0].at) this.emit('quake', { x: f.x, z: f.z, i: f.i });
    // strings and special cancels
    if (f.connected || t > m.startup) {
      const p = this.buffered(f, [UL, EX, LP, RP, LK, RK, SP], 14);
      if (p && !f.queue && !m.ult) {
        const nm = { [LP]: 'LP', [RP]: 'RP', [LK]: 'LK', [RK]: 'RK' }[p.k], full = p.k === UL && f.ex >= METER;
        if (nm && m.next && m.next[nm]) f.queue = m.next[nm];
        else if (full && f.connected) f.queue = 'UL'; // anything that lands can become the Ultimate EX
        else if (!nm && !full && m.sc && f.connected && (p.k !== UL || p.p.sp)) f.queue = (p.k === EX && f.ex >= BAR ? 'x' : '') + (p.p.v < 0 || p.p.f < 0 ? 'dSP' : p.p.f > 0 ? 'fSP' : 'SP');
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
    if (m.proj || m.undo || m.heal) return null;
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
    if (h.ult && h.level === 't') return o.state === 'air' || o.y > 0.25 || o.state === 'prejump' || low ? null : h;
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
    if (h.ult && h.level === 't') return this.startCine(f, o);
    if (h.level === 't') return this.grab(f, o, h.grab, h.grabK);
    const [bx, bz] = this.toBody(f.x, f.z, o), bl = Math.hypot(bx, bz) || 1, bk = Math.max(0, bl - 0.24) / bl, px = src ? src.x : f.x + bx * bk, pz = src ? src.z : f.z + bz * bk, py = src ? src.y : o.state === 'down' ? 0.2 : o.y + (h.level === 'h' ? o.ch.tall * 0.95 : h.level === 'l' ? 0.14 : o.ch.tall * 0.68);
    let dirx = o.x - (src ? src.x - src.vx * 0.05 : f.x), dirz = o.z - (src ? src.z - src.vz * 0.05 : f.z); const l = Math.hypot(dirx, dirz) || 1; dirx /= l; dirz /= l;
    const rest = fromProj ? 14 : h.startup + h.active + h.rec - f.mf;
    if (!fromProj) f.connected = true;
    if (o.state !== 'dizzy' && !h.unb && this.blocks(o, h.level)) {
      const low = o.in.v < 0; o.set('block'); o.guardLow = low; o.stun = Math.max(9, (fromProj ? 20 : rest + h.blk)); o.vx = dirx * (1.2 + h.push * 0.8); o.vz = dirz * (1.2 + h.push * 0.8);
      const chip = h.name ? Math.max(1, Math.round(h.dmg * 0.08)) : 0; if (chip && o.hp > chip) o.hp -= chip; o.stats.blocks++; if (!h.ex && !h.ult) this.gain(f, 4); this.gain(o, 4);
      this.hitstop = Math.max(this.hitstop, h.big ? 7 : 4); if (!fromProj) { f.vx -= dirx * 0.4; f.vz -= dirz * 0.4; } this.emit('block', { x: px, y: py, z: pz, i: o.i, big: h.big || 0 }); return;
    }
    if (h.ult) return this.startCine(f, o);
    if (o.arm > 0 && o.state === 'attack' && !h.unb && o.mf < o.move.startup + o.move.active && this.phase === 'fight') { // armour: takes half and keeps coming
      o.arm--; const dmg = Math.max(1, Math.round(h.dmg * 0.5 * f.ch.power)); o.hp = Math.max(1, o.hp - dmg); o.stats.taken += dmg; f.stats.dmg += dmg; this.hitstop = Math.max(this.hitstop, 8); this.emit('armor', { x: px, y: py, z: pz, i: o.i }); return;
    }
    const counter = o.state === 'attack' && o.mf < o.move.startup + o.move.active && o.state !== 'dizzy';
    const wasAir = o.state === 'air' || o.y > 0.25, wasDown = o.state === 'down';
    if (!o.hurt || o.state === 'block') { o.combo = 0; o.comboDmg = 0; }
    o.combo++;
    let dmg = h.dmg * f.ch.power * (f.rage ? 1.15 : 1) * (counter ? 1.2 : 1) * SCALE[Math.min(o.combo - 1, 7)] * (wasDown ? 0.8 : 1); dmg = Math.max(1, Math.round(dmg));
    o.comboDmg += dmg; o.hp -= dmg; this.score(f, o, dmg, 1, h.ex);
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
    if (h.pull && !dead && !wasAir) { o.set('pulled'); f.set('attack'); f.move = { id: 'pull', anim: h.fx === 'stretch' ? 'longpull' : 'spearPull', startup: 1, active: 0, rec: 34, step: 0, proj: 1 }; f.mf = 1; return; }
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
  // book-keeping for one landed hit: meter for both, notes for the judges
  score(f, o, dmg, n, free) { const s = f.stats; s.hits += n; s.dmg += dmg; s.best = Math.max(s.best, o.combo); o.stats.taken += dmg; if (!free) this.gain(f, dmg * 1.05); this.gain(o, dmg * 0.95); }
  // --- Ultimate EX: once the rush lands, both fighters play a scripted scene ---
  startCine(f, o) {
    if (!o.hurt || o.state === 'block') { o.combo = 0; o.comboDmg = 0; }
    const yaw = this.dist() > 0.3 ? Math.atan2(o.z - f.z, o.x - f.x) : f.yaw, k = Math.max(0.6, SCALE[Math.min(o.combo, 7)]) * f.ch.power * (f.rage ? 1.15 : 1);
    const side = Math.cos(yaw) * Math.sin(this.camA) - Math.sin(yaw) * Math.cos(this.camA) >= 0 ? 1 : -1; // +z of the scene faces the camera
    this.proj = []; this.cine = { i: f.i, id: f.id, U: ULTS[f.id], t: 0, x: f.x, z: f.z, yaw, side, k, fin: this.phase === 'finish' };
    for (const q of this.f) { q.vx = q.vy = q.vz = 0; q.invul = 0; q.arm = 0; q.queue = null; } f.set('ultimate'); o.set('thrown'); this.hitstop = 0; this.emit('cine', { i: f.i, id: f.id }); this.placeCine();
  }
  placeCine() {
    const c = this.cine, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
    for (const q of this.f) { const me = q.i === c.i, p = track(me ? c.U.a : c.U.v, c.t, me ? SELF : RIVAL), z = p.z * c.side; q.x = c.x + p.x * cs - z * sn; q.z = c.z + p.x * sn + z * cs; q.y = p.y; q.yaw = wrap(c.yaw + p.yaw * c.side + (me ? 0 : Math.PI)); q.flip = p.flip; q.tr = p; }
  }
  cineTick() {
    const c = this.cine, f = this.f[c.i], o = this.opp(f); c.t++; f.f++; o.f++; this.placeCine();
    for (const [t, base, big = 1, n = 1, fx] of c.U.hits) if (t === c.t) {
      const dmg = Math.max(1, Math.round(base * c.k)); o.combo += n; o.comboDmg += dmg; o.hp = Math.max(this.mode === 'training' ? 1 : 0, o.hp - dmg); this.score(f, o, dmg, n, 1); this.hitstop = [0, 4, 9][big];
      this.emit('hit', { x: o.x, y: o.y + o.ch.tall * 0.55, z: o.z, i: o.i, dmg, big, combo: o.combo, level: 'm', fx, cine: 1, dx: Math.cos(c.yaw), dz: Math.sin(c.yaw) });
    }
    if (c.t < c.U.len) return;
    this.cine = null; for (const q of this.f) { q.tr = null; q.y = q.flip = 0; q.vx = q.vy = q.vz = 0; this.clampSelf(q); }
    f.set('idle'); this.face(f, 9); f.sgn = 0; o.set('down'); o.flip = -Math.PI / 2; o.otgHit = true; this.emit('cineEnd', { i: f.i });
    if (o.hp <= 0 || c.fin) { o.hp = 0; o.dead = true; this.endRound(f.i, 'ULTIMATE', true, 120); }
  }
  // --- throws --------------------------------------------------------------
  grab(f, o, type, k = 1) {
    f.set('throwing'); f.thr = k === 1 ? THROWS[type] : { ...THROWS[type], dmg: THROWS[type].dmg * k }; o.thrRoll = !!THROWS[type].roll; f.thrT = type; o.set('thrown'); o.thr = null; o.brk = type === 'swing' ? 0 : 13; f.vx = f.vz = o.vx = o.vz = 0; this.face(f, 9); o.combo = 0; o.comboDmg = 0; this.emit('grab', { i: f.i });
  }
  throwTick(f, o) {
    const T = f.thr, t = f.f; if (t <= o.brk && (o.press[TH] && this.t - o.press[TH].t < 8 || (o.in.b & LP && o.in.b & LK))) {
      for (const [q, s] of [[f, -1], [o, 1]]) { q.set('break'); q.vx = f.fx * s * 3.4; q.vz = f.fz * s * 3.4; q.y = 0; q.flip = 0; } o.press = {}; o.stats.escapes++; this.emit('throwBreak', { x: (f.x + o.x) / 2, z: (f.z + o.z) / 2 }); return;
    }
    const ks = T.vk; let a = ks[0], b = ks[0]; for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) { a = ks[i - 1]; b = ks[i]; break; } else a = b = ks[i];
    const u = b[0] > a[0] ? (ease[b[5]] || ((x) => x))((t - a[0]) / (b[0] - a[0])) : 1, L = (k) => a[k] + (b[k] - a[k]) * u;
    if (t <= T.hit) {
      const orb = L(4), ang = f.yaw + orb, x = L(1); o.x = f.x + Math.cos(ang) * x; o.z = f.z + Math.sin(ang) * x; o.y = L(2); o.flip = L(3); o.yaw = wrap(ang + Math.PI); f.orb = orb;
      if (T.fling && t > 40 && t % 9 === 0) this.emit('swing', { i: f.i, big: 1 });
    }
    if (t === T.hit) {
      const dmg = Math.round(T.dmg * f.ch.power * (f.rage ? 1.15 : 1)); o.hp = Math.max(this.mode === 'training' ? 1 : 0, o.hp - dmg); o.combo = 1; o.comboDmg = dmg; f.stats.thrown++; this.score(f, o, dmg, 1); this.hitstop = 10;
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
  spawn(f, m, n = 0) {
    if (!m.shots && this.proj.some((p) => p.i === f.i)) { this.emit('fizzle', { i: f.i }); return; }
    const K = {
      ice: { sp: 7.2, life: 70, rad: 0.42, hit: { freeze: 1, adv: 0, blk: 0, push: 0.4 } },
      leash: { sp: 12.5, life: 27, rad: 0.36, hit: { pull: 1, push: 0, fx: 'leash' } },
      duck: { sp: 4.6 + n * 0.9, life: 120, rad: 0.42, vy: 1.9 + n * 0.5, g: 9, floor: 0.2, hop: 3.1, hit: { adv: 8, push: 1.3, big: 1 } },
      photo: { sp: 8.4, life: 64, rad: 0.36, hit: { adv: 6, blk: 0, push: 0.9 } },
      fire: { sp: 6.8, life: 82, rad: 0.42, hit: { adv: 8, blk: 0, push: 1.2, big: 1, fx: 'fire' } },
      roll: { sp: 5.6, life: 96, rad: 0.4, low: 0.17, hit: { blk: -4, push: 0.6, fx: 'fire' } },
      hair: { sp: 3.5 + n * 1.3, life: 120, rad: 0.4, vy: 3, g: 7.5, hit: { blk: 2, push: 0.5 } },
    }[m.proj], pace = m.pace || 1, w = f.sz;
    const p = { i: f.i, n: (this.shotN = (this.shotN || 0) + 1), type: m.proj, ex: !!m.ex, x: f.x + f.fx * 0.6 * w, z: f.z + f.fz * 0.6 * w, y: K.low || Math.min(0.86, f.ch.tall * 0.85), dx: f.fx, dz: f.fz, t: 0, vy: 0, ...K, life: Math.ceil(K.life / pace), hit: { ...K.hit, ...m, adv: K.hit.adv ?? m.adv, blk: K.hit.blk ?? m.blk, push: K.hit.push ?? m.push, fx: K.hit.fx || m.fx, big: K.hit.big || m.big } };
    p.vx = p.dx * K.sp * pace; p.vz = p.dz * K.sp * pace; this.proj.push(p); this.emit('proj', { i: f.i, type: m.proj });
  }
  tickProj() {
    for (const p of this.proj) {
      p.t++; p.x += p.vx * DT; p.z += p.vz * DT;
      if (p.g) { p.vy -= p.g * DT; p.y += p.vy * DT; if (p.hop && p.y < p.floor) { p.y = p.floor; p.vy = p.hop; this.emit('squeak', { x: p.x, z: p.z }); } else if (p.y < 0.06) { p.dead = true; this.emit('splat', { x: p.x, z: p.z }); } }
      const o = this.f[1 - p.i], f = this.f[p.i];
      if (p.t > p.life || (this.stage.half && Math.max(Math.abs(p.x), Math.abs(p.z)) > this.stage.half + 1.5)) p.dead = true;
      if (p.type === 'leash' && f.state !== 'attack') p.dead = true;
      if (p.dead || (this.phase !== 'fight' && this.phase !== 'finish')) continue;
      if (Math.hypot(...this.toBody(p.x, p.z, o)) < p.rad + 0.24 && !(o.invul > 0) && !['down', 'thrown', 'getup', 'puppy', 'gone'].includes(o.state)) {
        const low = o.state === 'crouch' || (o.state === 'block' && o.guardLow) || (o.state === 'attack' && o.move.crouch);
        if ((p.hit.level === 'h' && low) || o.y > p.y + 0.35 || (o.state === 'air' && o.air >= 7) || (p.g && p.y > o.ch.tall + 0.4)) continue;
        p.dead = true; this.emit('projHit', { type: p.type, x: p.x, y: p.y, z: p.z }); this.connect(f, o, p.hit, p);
      }
    }
    // two shots that meet cancel out; an EX one ploughs through a normal one
    for (const a of this.proj) for (const b of this.proj) if (a.i < b.i && !a.dead && !b.dead && Math.hypot(a.x - b.x, a.z - b.z) < 0.6) { if (a.ex === b.ex || b.ex) a.dead = true; if (a.ex === b.ex || a.ex) b.dead = true; this.emit('projHit', { type: 'clash', x: a.x, y: a.y, z: a.z }); }
    if (this.proj.some((p) => p.dead)) this.proj = this.proj.filter((p) => !p.dead);
  }
  // --- physics -------------------------------------------------------------
  integrate(f) {
    if (f.state === 'thrown' || f.state === 'throwing' || f.gone && f.y < -4) return;
    const pit = this.stage.pit; if (f.gone && pit !== undefined && f.y <= pit) { if (f.y !== pit || f.state !== 'down') { f.y = pit; f.vx = f.vy = f.vz = 0; f.set('down'); f.flip = -Math.PI / 2; this.emit('pit', { x: f.x, z: f.z, i: f.i }); } return; } // a soft landing outside the ring
    f.x += f.vx * DT; f.z += f.vz * DT;
    if (f.state === 'jump' || f.state === 'air' || (f.state === 'attack' && f.airAtk) || f.gone) {
      f.y += f.vy * DT; f.vy -= G * DT * (f.gone ? 0.8 : 1); if (f.gone && pit !== undefined) f.y = Math.max(f.y, pit);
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
    for (const p of [0, 0.33 * a.sz, TAIL * a.sz]) for (const q of [0, 0.33 * b.sz, TAIL * b.sz]) {
      let dx = b.x - b.fx * q - a.x + a.fx * p, dz = b.z - b.fz * q - a.z + a.fz * p, d = Math.hypot(dx, dz); const o = (p ? 0.27 * a.sz : a.r) + (q ? 0.27 * b.sz : b.r) - d; if (o <= best) continue;
      if (d < 1e-3) { dx = Math.cos(a.yaw); dz = Math.sin(a.yaw); d = 1; } best = o; nx = dx / d; nz = dz / d;
    }
    if (best) { a.x -= nx * best / 2; a.z -= nz * best / 2; b.x += nx * best / 2; b.z += nz * best / 2; }
  }
  // arenas are square; keep the middle of the body inside so neither end hangs through a wall
  clampSelf(f) { const h = this.stage.half; if (!h) return; const m = this.stage.rule === 'walls' ? h - 0.5 : h - 0.3; f.x += clamp(f.cx, -m, m) - f.cx; f.z += clamp(f.cz, -m, m) - f.cz; }
  // the strip right outside the ring is a metre wide: come down in the middle of it
  aimPit(f, far, h) {
    const g = G * 0.8, T = (f.vy + Math.sqrt(f.vy * f.vy + 2 * g * Math.max(0.05, f.y - this.stage.pit))) / g, v = (h + 0.66 - far) / T, side = (q) => clamp(q, -0.8 / T, 0.8 / T);
    if (Math.abs(f.cx) >= Math.abs(f.cz)) { f.vx = Math.sign(f.cx) * v; f.vz = side(f.vz); } else { f.vz = Math.sign(f.cz) * v; f.vx = side(f.vx); }
  }
  bounds(f) {
    const h = this.stage.half; if (!h || f.gone) return;
    if (this.stage.rule === 'ringout') {
      const far = Math.max(Math.abs(f.cx), Math.abs(f.cz)); if (far <= h - 0.3) return; // front or back paws over the edge
      if (far > h && (f.state === 'air' || f.state === 'hit' || (f.state === 'down' && f.f < 20)) && (this.phase === 'fight' || this.phase === 'finish' || this.phase === 'ko') && this.mode !== 'training') {
        f.gone = true; if (f.state !== 'air') { f.set('air'); f.flip = -0.6; f.vy = 1.2; } if (this.stage.pit !== undefined) this.aimPit(f, far, h); else if (Math.hypot(f.vx, f.vz) < 2.4) { f.vx += (f.cx / far) * 2.2; f.vz += (f.cz / far) * 2.2; }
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
    this.emit('finisher', { i: f.i, kind: f.id === 'swe' ? 'REDUNDANCY' : o.id === 'swe' ? 'INTERNALITY' : o.ch.feline ? 'KITTENALITY' : 'PUPPALITY' }); this.endRound(f.i, 'FINISH', true, 260);
  }
  endRound(w, how, fin = false, hold = 0) {
    if (this.result) return; this.result = { w, how, fin }; this.f.forEach((f, i) => { const s = f.stats; s.rounds++; s.secs += this.timeMax ? this.timeMax - this.time : 40; if (i === w) { s.left += f.hp / f.maxHp; if (f.hp === f.maxHp) s.perfect++; } });
    if (w >= 0) this.f[w].wins++; else { for (const f of this.f) if (f.wins < this.need - 1) f.wins++; }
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
        if (this.timeMax && this.mode !== 'training' && !this.sup && !this.cine && ++this.tick60 >= 60) { this.tick60 = 0; this.time--; if (this.time <= 10 && this.time > 0) this.emit('tick', { n: this.time }); if (this.time <= 0) { const ra = a.hp / a.maxHp, rb = b.hp / b.maxHp; this.endRound(ra === rb ? -1 : ra > rb ? 0 : 1, 'TIME UP'); } }
        if (this.mode === 'training') for (const f of this.f) if (f.neutral) f.ex = METER;
        if (this.mode === 'training') for (const f of this.f) if (!f.hurt && f.hp < f.maxHp && ++f.regen > 40) f.hp = Math.min(f.maxHp, f.hp + 2); else if (f.hurt) f.regen = 0;
        break;
      case 'tofinish': { // loser wobbles back to their feet, then: FINISH THEM
        const o = a.dead ? a : b; if (o.gone) break; if (['down', 'idle', 'walk', 'hit', 'crumple', 'spin', 'crouch'].includes(o.state) && o.grounded && o.f > (o.state === 'down' ? 24 : 6)) { o.set('dizzy'); o.flip = 0; }
        if ((o.state === 'dizzy' && o.f > 16) || this.pf > 260) { if (o.state !== 'dizzy') o.set('dizzy'); o.y = 0; o.flip = 0; this.setPhase('finish'); this.emit('finishcall'); } break;
      }
      case 'finish': if (this.pf > 420 && !this.sup && !this.cine && !this.f.some((f) => f.move && f.move.ult)) { const o = a.dead ? a : b; o.set('crumple'); o.stun = 30; this.endRound(1 - o.i, 'KO', true); } break;
      case 'ko': {
        if (this.pf > 40 && this.pf < 999) for (const f of this.f) if (!f.dead && f.neutral) { f.vx = f.vz = 0; }
        if (this.pf >= (this.hold || 170)) this.setPhase('win'); break;
      }
      case 'win': if (this.pf === 1) { const w = this.result.w; if (w >= 0) { const f = this.f[w]; if (f.state !== 'win') f.set('win'); this.emit('winpose', { i: w }); } } if (this.pf > 190) { if (this.over) this.setPhase('done'); else this.startRound(); } break;
    }
  }
}
