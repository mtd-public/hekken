// CPU brain: reads the sim like a player would, with a level-based reaction delay.
import { BTN } from './data.js';
const { LP, RP, LK, RK, SP, TH, GU, SS } = BTN;
// level 0..4: [reaction frames, block chance, aggression, combo skill, throw break]
const LV = [[30, 0.22, 0.35, 0.1, 0.05], [24, 0.4, 0.5, 0.35, 0.15], [18, 0.56, 0.65, 0.6, 0.35], [13, 0.7, 0.8, 0.85, 0.55], [9, 0.82, 0.92, 1, 0.75]];
const REACH = { kazoomi: 1.35, pawl: 1.4, subwoofer: 1.4, scorpooch: 1.3, woof: 1.35, swe: 1.4 };

export class CPU {
  constructor(i, level = 2) { this.i = i; this.setLevel(level); this.plan = []; this.wait = 20; this.seen = null; this.out = { rel: true, f: 0, v: 0, b: 0 }; }
  setLevel(l) { this.level = l; [this.react, this.block, this.aggro, this.skill, this.brk] = LV[Math.max(0, Math.min(4, l))]; }
  // plan step: [frames, f, v, buttons]
  do(...s) { this.plan = s.map((x) => [...x]); }
  think(m) {
    const me = m.f[this.i], op = m.f[1 - this.i], d = m.dist(), R = () => m.rnd(), o = this.out;
    const say = (f, v, b) => { o.f = f; o.v = v; o.b = b; return o; };
    if (m.phase !== 'fight' && m.phase !== 'finish') { this.plan = []; return say(0, 0, 0); }
    if (m.phase === 'finish') { if (op.dead) { if (this.fin === undefined || this.finR !== m.round) { this.fin = R(); this.finR = m.round; } if (m.pf < 40) return say(0, 0, 0); if (d > (this.fin < 0.75 ? 2.2 : 1.3)) return say(1, 0, 0); return say(0, 0, m.pf % 12 < 3 ? (this.fin < 0.75 ? SP : RP) : 0); } return say(0, 0, 0); }
    if (me.state === 'thrown') { if (this.brkT !== op.f && op.f === 2) this.tech = R() < this.brk; return say(0, 0, this.tech && op.f > 5 ? TH : 0); }
    // --- defence interrupts the plan ---
    const threat = op.state === 'attack' && op.mf < op.move.startup + op.move.active && !op.move.undo;
    const proj = m.proj.find((p) => p.i !== this.i);
    const key = threat ? 'a' + op.move.id + (m.t - op.mf) : proj ? 'p' + proj.type + (m.t - proj.t) : null;
    if (key && key !== this.key) { this.key = key; this.kt = 0; this.dec = R(); this.lowGuess = R(); }
    if (key) {
      this.kt++;
      const mv = threat ? op.move : null, reach = mv ? (mv.proj ? 9 : mv.reach + (mv.step || 0) + 0.3) : 9;
      const inR = threat ? d < reach : Math.hypot(proj.x - me.x, proj.z - me.z) < 2.6;
      if (this.kt >= this.react * (threat ? 0.62 : 0.9) && inR && (me.neutral || me.state === 'block')) {
        const lvl = threat ? mv.level : proj.hit.level;
        if (lvl === 't') { if (this.dec < this.block) return say(0, -1, 0); }
        else if (this.dec < this.block) { this.plan = []; const low = lvl === 'l' ? this.lowGuess < 0.35 + this.level * 0.15 : false; return say(-1, low ? -1 : 0, GU); }
        else if (this.dec < this.block + 0.1 && this.kt === Math.ceil(this.react * 0.62)) { this.do([1, 0, R() < 0.5 ? 1 : -1, SS], [16, 0, 0, 0]); }
      }
    }
    if (me.state === 'block' && threat) return say(-1, op.move.level === 'l' && this.lowGuess < 0.5 + this.level * 0.12 ? -1 : 0, GU);
    if (this.plan.length) { const s = this.plan[0]; if (--s[0] <= 0) this.plan.shift(); return say(s[1], s[2], s[3]); }
    if (me.state === 'down') { if (this.wait-- > 0) return say(0, 0, 0); this.wait = 6 + R() * 26; this.do([2, R() < 0.3 ? 1 : R() < 0.5 ? -1 : 0, R() < 0.3 ? (R() < 0.5 ? 1 : -1) : 0, GU]); return say(0, 0, 0); }
    if (!me.neutral) return say(0, 0, 0);
    // --- punish & juggle ---
    const hr = REACH[me.id];
    if (op.state === 'air' && op.air < 5 && R() < this.skill) {
      if (d > hr - 0.1) return say(1, 0, 0);
      if (op.y < 1.15 && op.vy < 0) { const r = R(); this.do([2, 0, 0, LP], [6, 0, 0, 0], [2, 0, 0, RP], [8, 0, 0, 0], r < 0.5 ? [2, 1, 0, SP] : [2, 0, 0, 0]); }
      return say(0, 0, 0);
    }
    if (op.state === 'frozen' || op.state === 'dizzy' || (op.state === 'hit' && op.hitKind === 'stun')) { if (d > 1.25) return say(1, 0, 0); if (R() < 0.3 + this.skill * 0.6) this.do([2, 0, -1, RP], [10, 0, 0, 0]); else this.do([2, 1, 0, RP], [8, 0, 0, 0]); return say(0, 0, 0); }
    if (op.state === 'down' && d < 1.8 && R() < 0.05 * this.aggro) { this.do([2, 0, 0, RK], [20, 0, 0, 0]); return say(0, 0, 0); }
    if (op.state === 'attack' && op.mf > op.move.startup + op.move.active && !op.connected && d < 2 && R() < this.skill * 0.5) { if (d > hr) this.do([4, 1, 0, 0], [2, 0, 0, RP]); else this.do([2, 0, -1, RP], [10, 0, 0, 0]); return say(0, 0, 0); }
    if (this.wait-- > 0) return say(this.drift || 0, 0, this.drift < 0 ? 0 : 0);
    this.wait = (1 - this.aggro) * 46 + R() * 16; this.drift = R() < 0.55 ? 1 : R() < 0.5 ? -1 : 0;
    if (me.id === 'swe' && me.hp < me.maxHp * 0.6 && !me.cool && me.hist[0] && me.hist[0][2] > me.hp + 14 && R() < 0.5) { this.do([2, 0, -1, SP], [10, 0, 0, 0]); return say(0, 0, 0); }
    const r = R();
    if (d > 3) {
      if (r < 0.3) this.do([2, 1, 0, 0], [2, 0, 0, 0], [Math.floor(16 + R() * 14), 1, 0, 0], ...(R() < 0.4 ? [[2, 1, 0, R() < 0.5 ? RK : RP]] : []));
      else if (r < 0.55 && ['subwoofer', 'scorpooch', 'swe'].includes(me.id)) this.do([2, 0, 0, SP], [8, 0, 0, 0]);
      else if (r < 0.65 && me.id === 'kazoomi') this.do([2, 0, -1, SP], [8, 0, 0, 0]);
      else if (r < 0.72 && me.id === 'scorpooch') this.do([2, 1, 0, SP], [8, 0, 0, 0]);
      else this.do([Math.floor(14 + R() * 24), 1, 0, 0]);
    } else if (d > hr + 0.15) {
      if (r < 0.34) this.do([Math.floor(5 + R() * 10), 1, 0, 0], this.poke(R, me));
      else if (r < 0.46) this.do([1, 0, R() < 0.5 ? 1 : -1, SS], [12, 0, 0, 0], [6, 1, 0, 0]);
      else if (r < 0.6) this.do([2, 1, 0, LK], [8, 0, 0, 0]);
      else if (r < 0.72) this.do([2, 1, 0, SP], [8, 0, 0, 0]);
      else if (r < 0.8) this.do([10, 1, 1, 0], [16, 1, 0, 0], [2, 0, 0, RK]);
      else if (r < 0.88) this.do([3, -1, 0, 0], [2, 0, 0, 0], [2, -1, 0, 0]);
      else this.do([2, 1, 0, 0], [2, 0, 0, 0], [8, 1, 0, 0], [2, 0, 0, R() < 0.5 ? RP : TH]);
    } else {
      if (r < 0.3) this.string(R, me);
      else if (r < 0.42 + (me.id === 'woof' ? 0.12 : 0)) this.do([2, 0, 0, me.id === 'woof' && R() < 0.5 ? SP : TH].map((x, i) => (i === 1 && me.id === 'woof' ? 1 : x)), [10, 0, 0, 0]);
      else if (r < 0.55) this.do([2, 0, -1, R() < 0.6 ? LK : RK], [12, 0, 0, 0]);
      else if (r < 0.65) this.do([2, 0, -1, RP], [12, 0, 0, 0]);
      else if (r < 0.75) this.do([2, 0, 0, SP], [10, 0, 0, 0]);
      else if (r < 0.82) this.do([2, 0, -1, SP], [10, 0, 0, 0]);
      else if (r < 0.9) this.do([Math.floor(12 + R() * 18), -1, 0, GU]);
      else this.do([1, 0, R() < 0.5 ? 1 : -1, SS], [11, 0, 0, 0], this.poke(R, me));
    }
    return say(0, 0, 0);
  }
  poke(R) { const r = R(); return r < 0.3 ? [2, 0, 0, LP] : r < 0.55 ? [2, 0, 0, LK] : r < 0.7 ? [2, 0, 0, RK] : r < 0.85 ? [2, 1, 0, RP] : [2, 0, -1, LK]; }
  string(R, me) {
    const a = [[2, 0, 0, LP], [7, 0, 0, 0]], n = me.id;
    if (n === 'swe' || n === 'subwoofer' || n === 'scorpooch') a.push([2, 0, 0, LP], [9, 0, 0, 0]);
    a.push([2, 0, 0, n === 'subwoofer' ? LK : RP], [11, 0, 0, 0]);
    if (R() < 0.35 + this.skill * 0.5) a.push([2, n === 'swe' ? 1 : 0, 0, { kazoomi: RK, pawl: RP, subwoofer: RK, scorpooch: LP, woof: RP, swe: SP }[n]], [8, 0, 0, 0]);
    this.do(...a);
  }
}
