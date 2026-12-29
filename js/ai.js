// CPU brain: reads the sim like a player would, with a level-based reaction delay.
import { BTN, BAR, METER } from './data.js';
const { LP, RP, LK, RK, SP, TH, GU, SS, EX, UL } = BTN;
// level 0..4: [reaction frames, block chance, aggression, combo skill, throw break, how gladly meter is spent]
const LV = [[30, 0.22, 0.35, 0.1, 0.05, 0.12], [24, 0.4, 0.5, 0.35, 0.15, 0.3], [18, 0.56, 0.65, 0.6, 0.35, 0.5], [13, 0.7, 0.8, 0.85, 0.55, 0.72], [9, 0.82, 0.92, 1, 0.75, 0.92]];
const DIR = { SP: [0, 0], fSP: [1, 0], dSP: [0, -1] };
// distances from which a special is worth the paperwork
const span = (m) => m.undo || m.heal ? null : m.proj ? [1.7, { hair: 3.3, leash: 5.1 }[m.proj] || 7] : m.tele ? [1.3, 6] : m.far ? [1.1, m.reach * 0.96] : m.grab ? [0, m.reach + (m.step || 0) * 0.6] : [0, m.reach + (m.step || 0) * 0.85];

export class CPU {
  constructor(i, level = 2) { this.i = i; this.setLevel(level); this.plan = []; this.wait = 20; this.out = { rel: true, f: 0, v: 0, b: 0 }; }
  setLevel(l) { this.level = l; [this.react, this.block, this.aggro, this.skill, this.brk, this.spend] = LV[Math.max(0, Math.min(4, l))]; }
  // plan step: [frames, f, v, buttons]
  do(...s) { this.plan = s.map((x) => [...x]); }
  think(m) {
    const me = m.f[this.i], op = m.f[1 - this.i], d = m.dist(), R = () => m.rnd(), o = this.out;
    const say = (f, v, b) => { o.f = f; o.v = v; o.b = b; return o; };
    if (m.cine || (m.sup && m.sup.i === this.i)) return say(0, 0, 0);
    if (m.phase !== 'fight' && m.phase !== 'finish') { this.plan = []; this.save = undefined; return say(0, 0, 0); }
    if (this.save === undefined) this.save = R() < 0.3 + this.level * 0.12; // is this a round for the Ultimate EX?
    if (m.phase === 'finish') {
      if (!op.dead) return say(0, 0, 0); if (this.fin === undefined || this.finR !== m.round) { this.fin = R(); this.finR = m.round; }
      if (m.pf < 40 || me.state === 'attack') return say(0, 0, 0); const ult = me.ex >= METER && this.fin > 0.2, tap = m.pf % 12 < 3;
      if (ult) return d > 3.4 ? say(1, 0, 0) : say(0, 0, tap ? UL : 0);
      if (d > (this.fin < 0.75 ? 2.2 : 1.3)) return say(1, 0, 0); return say(0, 0, tap ? (this.fin < 0.75 ? SP : RP) : 0);
    }
    if (me.state === 'thrown') { if (this.brkT !== op.f && op.f === 2) this.tech = R() < this.brk; return say(0, 0, this.tech && op.f > 5 ? TH : 0); }
    // --- defence interrupts the plan ---
    const threat = op.state === 'attack' && op.mf < op.move.startup + op.move.active && !op.move.undo && !op.move.heal;
    const proj = m.proj.find((p) => p.i !== this.i);
    const key = threat ? 'a' + op.move.id + (op.move.id === 'grab' ? m.t - op.mf : op.stats.used[op.move.id]) : proj ? 'p' + proj.n : null;
    if (key && key !== this.key) { this.key = key; this.kt = 0; this.dec = R(); this.lowGuess = R(); }
    if (key) {
      this.kt++;
      const mv = threat ? op.move : null, reach = mv ? (mv.proj ? 9 : mv.reach + (mv.step || 0) + 0.3) : 9;
      const inR = threat ? d < reach : Math.hypot(proj.x - me.x, proj.z - me.z) < 2.6;
      if (this.kt >= this.react * (threat ? 0.62 : 0.9) && inR && (me.neutral || me.state === 'block')) {
        const lvl = threat ? mv.level : proj.hit.level, dodge = () => { this.do([1, 0, R() < 0.5 ? 1 : -1, SS], [16, 0, 0, 0]); };
        if (lvl === 't') { if (this.dec < this.block) return say(0, -1, 0); }
        else if (mv && mv.unb) { if (this.dec < this.block && this.dodged !== key && op.mf > mv.startup * 0.45) { this.dodged = key; dodge(); } } // cannot be blocked: step aside
        else if (this.dec < this.block) { this.plan = []; const low = lvl === 'l' ? this.lowGuess < 0.35 + this.level * 0.15 : false; return say(-1, low ? -1 : 0, GU); }
        else if (this.dec < this.block + 0.1 && this.kt === Math.ceil(this.react * 0.62)) dodge();
      }
    }
    if (m.sup) return say(0, 0, 0);
    if (me.state === 'block' && threat) return say(-1, op.move.level === 'l' && this.lowGuess < 0.5 + this.level * 0.12 ? -1 : 0, GU);
    // --- a clean hit with a full meter: everybody knows what comes next ---
    if (me.state === 'attack' && me.connected && me.ex >= METER && !me.move.ult && op.hurt && op.state !== 'block') { const k = me.move.id + me.stats.used[me.move.id]; if (k !== this.conf) { this.conf = k; if (R() < this.skill * this.spend * 0.75) { this.do([2, 0, 0, UL]); } } }
    if (this.plan.length) { const s = this.plan[0]; if (--s[0] <= 0) this.plan.shift(); return say(s[1], s[2], s[3]); }
    if (me.state === 'down') { if (this.wait-- > 0) return say(0, 0, 0); this.wait = 6 + R() * 26; this.do([2, R() < 0.3 ? 1 : R() < 0.5 ? -1 : 0, R() < 0.3 ? (R() < 0.5 ? 1 : -1) : 0, GU]); return say(0, 0, 0); }
    if (!me.neutral) return say(0, 0, 0);
    // --- punish & juggle ---
    const hr = 1.35 * me.ch.reach * (0.4 + 0.6 * me.sz), T = me.ch.table, U = T.UL, ult = me.ex >= METER && d < U.reach + U.step * 0.7;
    if (op.state === 'air' && op.air < 5 && R() < this.skill) {
      if (d > hr - 0.1) return say(1, 0, 0);
      if (op.y < 1.15 && op.vy < 0) { const r = R(); this.do([2, 0, 0, LP], [6, 0, 0, 0], [2, 0, 0, RP], [8, 0, 0, 0], r < 0.5 ? [2, 1, 0, SP] : [2, 0, 0, 0]); }
      return say(0, 0, 0);
    }
    const open = op.state === 'frozen' || op.state === 'dizzy' || op.state === 'crumple' || (op.state === 'hit' && op.hitKind === 'stun'), late = op.state === 'attack' && op.mf > op.move.startup + op.move.active && !op.connected;
    if (ult && (open || (late && op.move.startup + op.move.active + op.move.rec - op.mf > 9)) && R() < 0.15 + this.spend * 0.8) { this.do([2, 0, 0, UL]); return say(0, 0, 0); }
    if (open) { if (d > hr - 0.1) return say(1, 0, 0); if (R() < 0.3 + this.skill * 0.6) this.do([2, 0, -1, RP], [10, 0, 0, 0]); else this.do([2, 1, 0, RP], [8, 0, 0, 0]); return say(0, 0, 0); }
    if (op.state === 'down' && d < 1.8 && R() < 0.05 * this.aggro) { this.do([2, 0, 0, RK], [20, 0, 0, 0]); return say(0, 0, 0); }
    if (late && d < 2 && R() < this.skill * 0.5) { if (d > hr) this.do([4, 1, 0, 0], [2, 0, 0, RP]); else this.do([2, 0, -1, RP], [10, 0, 0, 0]); return say(0, 0, 0); }
    if (op.state === 'attack' && op.move.heal && R() < 0.2 * this.aggro) { this.do([2, 1, 0, 0], [2, 0, 0, 0], [16, 1, 0, 0], [2, 0, 0, RK]); return say(0, 0, 0); } // no resting on my watch
    if (this.wait-- > 0) return say(this.drift || 0, 0, 0);
    this.wait = (1 - this.aggro) * 46 + R() * 16; this.drift = R() < 0.55 ? 1 : R() < 0.5 ? -1 : 0;
    const lost = me.hist[0] && me.hist[0][2] - me.hp, bar = me.ex >= BAR;
    if (T.dSP.undo && me.hp < me.maxHp * 0.6 && lost > 14 && (!me.cool || (bar && lost > 24)) && R() < 0.5) { this.do([2, 0, -1, me.cool || (bar && lost > 28) ? EX : SP], [10, 0, 0, 0]); return say(0, 0, 0); }
    if (T.dSP.heal && d > 3.1 && me.hp < me.maxHp * 0.75 && R() < 0.3 + this.level * 0.08) { this.do([2, 0, -1, bar && R() < this.spend && !(this.save && me.ex > 200) ? EX : SP], [30, 0, 0, 0]); return say(0, 0, 0); }
    if (ult && op.neutral && R() < 0.05 + this.spend * 0.1) { this.do([2, 0, 0, UL]); return say(0, 0, 0); }
    const r = R();
    if (d > 3) {
      if (r < 0.3) this.do([2, 1, 0, 0], [2, 0, 0, 0], [Math.floor(16 + R() * 14), 1, 0, 0], ...(R() < 0.4 ? [[2, 1, 0, R() < 0.5 ? RK : RP]] : []));
      else if (r < 0.62 && this.special(me, d, R)) return say(0, 0, 0);
      else this.do([Math.floor(14 + R() * 24), 1, 0, 0]);
    } else if (d > hr + 0.15) {
      if (r < 0.34) this.do([Math.floor(5 + R() * 10), 1, 0, 0], this.poke(R, me));
      else if (r < 0.46) this.do([1, 0, R() < 0.5 ? 1 : -1, SS], [12, 0, 0, 0], [6, 1, 0, 0]);
      else if (r < 0.58) this.do([2, 1, 0, LK], [8, 0, 0, 0]);
      else if (r < 0.74 && this.special(me, d, R)) return say(0, 0, 0);
      else if (r < 0.8) this.do([10, 1, 1, 0], [16, 1, 0, 0], [2, 0, 0, RK]);
      else if (r < 0.88) this.do([3, -1, 0, 0], [2, 0, 0, 0], [2, -1, 0, 0]);
      else this.do([2, 1, 0, 0], [2, 0, 0, 0], [8, 1, 0, 0], [2, 0, 0, R() < 0.5 ? RP : TH]);
    } else {
      if (r < 0.3) this.string(R, me);
      else if (r < 0.42) this.do([2, 0, 0, TH], [10, 0, 0, 0]);
      else if (r < 0.55) this.do([2, 0, -1, R() < 0.6 ? LK : RK], [12, 0, 0, 0]);
      else if (r < 0.65) this.do([2, 0, -1, RP], [12, 0, 0, 0]);
      else if (r < 0.82 && this.special(me, d, R)) return say(0, 0, 0);
      else if (r < 0.9) this.do([Math.floor(12 + R() * 18), -1, 0, GU]);
      else this.do([1, 0, R() < 0.5 ? 1 : -1, SS], [11, 0, 0, 0], this.poke(R, me));
    }
    return say(0, 0, 0);
  }
  // a special that reaches from here, as an EX one if there is meter to burn
  special(me, d, R) {
    const T = me.ch.table, rich = me.ex >= BAR && (!this.save || me.ex >= METER - 5 || me.hp < me.maxHp * 0.3) && R() < this.spend, pick = [];
    for (const k in DIR) { const m = T[(rich ? 'x' : '') + k], s = span(m); if (s && d >= s[0] && d <= s[1]) for (let n = m.blk < -13 && this.level > 2 ? 1 : 2; n--;) pick.push(k); }
    if (!pick.length) return false; const [f, v] = DIR[pick[Math.floor(R() * pick.length)]]; this.do([2, f, v, rich ? EX : SP], [8, 0, 0, 0]); return true;
  }
  poke(R) { const r = R(); return r < 0.3 ? [2, 0, 0, LP] : r < 0.55 ? [2, 0, 0, LK] : r < 0.7 ? [2, 0, 0, RK] : r < 0.85 ? [2, 1, 0, RP] : [2, 0, -1, LK]; }
  string(R, me) { // walk the fighter's own chain table, starting from a jab
    const T = me.ch.table, a = [[2, 0, 0, LP]]; let id = 'jab';
    for (let n = 0; n < 4; n++) { const nx = Object.entries(T[id].next || {}); if (!nx.length || (n > 1 && R() > 0.35 + this.skill * 0.5)) break; const [b, to] = nx[Math.floor(R() * nx.length)]; a.push([Math.max(7, T[id].startup + 1), 0, 0, 0], [2, 0, 0, BTN[b]]); id = to; }
    if (T[id].sc && R() < this.skill * 0.35) a.push([T[id].startup, 0, 0, 0], [2, R() < 0.5 ? 1 : 0, 0, SP]); a.push([9, 0, 0, 0]); this.do(...a);
  }
}
