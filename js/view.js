// Turns sim state into a picture: poses, blending, camera, effects, replay tape.
import * as THREE from '../vendor/three.min.js';
import { Rig } from './rig.js';
import { FX, tl } from './fx.js';
import { makeStage } from './stages.js';
import { drop } from './kit.js';
import { STANCES, P, LOOPS, OFF as F, POSE_LEN, mk, lerpPose, sample, strikeFrame, animEnd, gait } from './pose.js';
const V = THREE.Vector3, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), PI = Math.PI, TAU = PI * 2;
const near = (a, ref) => a + Math.round((ref - a) / TAU) * TAU;
const BLEND = { attack: 3, hit: 2, block: 2, air: 3, down: 5, getup: 8, idle: 7, walk: 6, crouch: 5, dash: 4, backdash: 4, side: 4, jump: 4, prejump: 3, wall: 2, thrown: 4, throwing: 3, win: 14, dizzy: 14, puppy: 1 };

export class FighterView {
  constructor(scene, f, alt) {
    this.rig = new Rig(f.id, { alt }); this.key = f.ch.stance; this.stance = STANCES[this.key]; this.ch = f.ch; scene.add(this.rig.root, this.rig.shadow); this.scene = scene;
    this.cur = Float32Array.from(this.stance); this.from = Float32Array.from(this.stance); this.tgt = new Float32Array(POSE_LEN); this.sig = ''; this.bt = 99; this.bl = 1; this.time = Math.random() * 10; this.flash = 0; this.poses = {}; for (const k in P) this.poses[k] = mk(this.stance, P[k]);
    this.rig.showKeyboard = f.id === 'swe'; this.rig.hairMax = 0.1; this.pup = 0;
  }
  dispose() { this.scene.remove(this.rig.root, this.rig.shadow); this.rig.dispose(); }
  target(f, m) {
    const o = this.tgt, S = this.stance, p = this.poses, t = this.time; const set = (q) => { o.set(q); };
    const guard = f.in.b & 64 || f.in.f < 0;
    // weight shifts from paw to paw, ribs heave, head stays level
    const breathe = (k = 1) => { const b = Math.sin(t * 5.2), w = Math.sin(t * 2.6); o[F.sh] += b * 0.014 * k; o[F.hip + 1] += Math.sin(t * 5.2 - 0.9) * 0.011 * k; o[F.hip] += w * 0.018 * k; o[F.ch] += b * 0.03 * k; o[F.hd] -= b * 0.02 * k; o[F.sh + 2] += w * 0.02 * k; if (this.key === 'karate') o[F.lh + 1] += b * 0.09 * k; };
    const kick = (v, a) => { for (const [q, h] of [['lh', 0], ['rh', 2.4], ['lf', 3.6], ['rf', 1.2]]) { o[F[q] + 1] += Math.sin(t * v + h) * a; o[F[q]] += Math.cos(t * v + h) * a * 0.8; } };
    let wag = 3;
    switch (f.state) {
      case 'idle': set(S); breathe(this.key === 'ninja' ? 1.8 : 1.2); if (guard) lerpPose(o, o, p.guard, 0.45); if (this.ch.id === 'woof' || f.rage) o[F.jaw] = 0.5 + 0.25 * Math.sin(t * 13); break;
      case 'walk': set(S); gait(o, f.walk * 1.4, false); if (guard) { const y = o[F.lh + 1]; lerpPose(o, o, p.guard, 0.35); o[F.lh + 1] = y; } break;
      case 'run': o.set(mk(null, { hd: [0.02, 0, 0] })); gait(o, f.walk, true); break;
      case 'crouch': set(guard ? p.guardLow : p.crouch); breathe(0.7); break;
      case 'dash': set(p.dash); lerpPose(o, o, p.jumpDn, clamp((f.f - 6) / 8, 0, 1) * 0.7); o[F.lift] = 0.12 * Math.sin(clamp(f.f / 14, 0, 1) * Math.PI); break;
      case 'backdash': set(p.backdash); o[F.lift] = 0.12 * Math.sin(clamp(f.f / 12, 0, 1) * Math.PI); break;
      case 'side': set(f.ssDir > 0 ? p.sideR : p.sideL); o[F.lift] = 0.07 * Math.sin(clamp(f.f / 14, 0, 1) * Math.PI); if (f.f > 11) lerpPose(o, o, S, (f.f - 11) / 7); break;
      case 'prejump': set(p.crouch); break; case 'jump': lerpPose(o, p.jumpUp, p.jumpDn, clamp((2.5 - f.vy) / 5, 0, 1)); break;
      case 'attack': { const mv = f.move, st = strikeFrame(mv.anim), end = animEnd(mv.anim), tot = mv.startup + mv.active + mv.rec, q = f.mf <= mv.startup ? (f.mf / mv.startup) * st : st + ((f.mf - mv.startup) / Math.max(1, tot - mv.startup)) * (end - st); sample(o, mv.anim, f.airAtk ? Math.min(q, end) : q, S, this.key); this.rig.showDuck = mv.id === 'SP' && f.id === 'swe'; if (mv.id === 'zoom' || mv.anim === 'zoomies') o[F.lh] += Math.sin(t * 40) * 0.1; break; }
      case 'block': set(f.guardLow ? p.guardLow : f.f < 7 ? p.guardHit : p.guard); break;
      case 'hit': { const q = { high: p.hitHigh, mid: p.hitMid, low: p.hitLow, stun: p.stun }[f.hitKind] || p.hitMid; set(q); if (m.t % 2 && f.f < 6) o[F.sh + 2] += 0.08; const u = clamp((f.f - f.stun * 0.5) / (f.stun * 0.5), 0, 1); lerpPose(o, o, S, u * u); break; }
      case 'spin': case 'crumple': lerpPose(o, p.hitMid, p.crumple, clamp(f.f / 16, 0, 1)); if (f.f > f.stun - 12) o[F.roll] = ((f.f - f.stun + 12) / 12) * 1.5; break;
      case 'frozen': set(p.frozen); o[F.sh + 2] = Math.sin(t * 60) * 0.03 * clamp((f.f - f.stun + 24) / 24, 0, 1); break;
      case 'pulled': set(p.yanked); break;
      case 'air': { set(p.air); const u = clamp(-f.flip, 0, 1.75); o[F.roll] = Math.min(PI, u * 1.9); o[F.flip] = -0.75 * Math.sin((u / 1.75) * PI) * (f.kd === 'trip' ? -0.5 : 1); kick(17, 0.16); break; }
      case 'wall': set(p.splat); if (f.f > 18) lerpPose(o, o, p.crumple, clamp((f.f - 18) / 12, 0, 1)); if (f.f > 34) o[F.roll] = (f.f - 34) * 0.22; break;
      case 'down': set(f.dead ? p.downKO : p.down); if (f.dead) { o[F.lf + 1] += Math.sin(t * 2.4) * 0.03; o[F.rh] += Math.sin(t * 1.9) * 0.05; } else kick(9, 0.05); break;
      case 'getup': set(p.getup); if (f.f > 12) lerpPose(o, o, S, (f.f - 12) / 12); break;
      case 'throwing': sample(o, f.thr.anim, f.f, S, this.key); break;
      case 'thrown': set(p.held); o[f.thrRoll ? F.roll : F.flip] = f.f < 2 ? 0 : f.flip; kick(22, 0.13); break;
      case 'break': set(p.guardHit); break;
      case 'dizzy': o.set(mk(S, LOOPS.dizzy(t))); wag = 0; break;
      case 'win': o.set(mk(null, LOOPS[this.ch.win](t))); wag = 11; break;
      case 'puppy': o.set(mk(null, LOOPS.pup(t))); wag = 14; break;
      default: set(S);
    }
    if (f.rage && f.state === 'idle') breathe(1.6);
    this.wag = wag; return o;
  }
  tick(f, m) {
    this.time += 1 / 60; if (f.state === 'frozen') this.time -= 1 / 60 - (f.stun - f.f < 24 ? 1 / 60 : 0);
    const sig = f.state + (f.move ? f.move.id : '') + (f.state === 'hit' ? f.hitKind + (f.f <= 1 ? m.t : '') : '');
    if (f.yawSnap) { this.cur[F.spin] += f.yawSnap; f.yawSnap = 0; }
    if (f.overSnap) { this.cur[F.flip] -= PI; this.cur[F.roll] += PI; f.overSnap = 0; }
    if (sig !== this.sig || (f.state === 'attack' && f.mf < this.lmf)) { this.sig = sig; this.from.set(this.cur); this.bt = 0; this.bl = BLEND[f.state] || 5; } this.lmf = f.mf;
    const T = this.target(f, m); this.bt++;
    const k = clamp(this.bt / this.bl, 0, 1);
    if (k < 1) { this.from[F.spin] = near(this.from[F.spin], T[F.spin]); this.from[F.flip] = near(this.from[F.flip], T[F.flip]); this.from[F.roll] = near(this.from[F.roll], T[F.roll]); lerpPose(this.cur, this.from, T, k * k * (3 - 2 * k)); } else this.cur.set(T);
    if (this.flash > 0) this.flash--;
    this.st = { x: f.x, y: f.y, z: f.z, yaw: f.yaw, ko: f.dead && f.state !== 'puppy' && f.state !== 'dizzy' && f.state !== 'thrown', frozen: f.state === 'frozen', rage: f.rage, pup: f.puppy, gone: f.gone, tele: f.state === 'attack' && f.move.tele && f.mf >= 10 && f.mf < f.move.tele + 1, fl: this.flash, wag: this.wag };
    this.show(this.cur, this.st);
  }
  show(pose, s) {
    const r = this.rig; r.root.position.set(s.x, s.y, s.z); r.root.rotation.y = -s.yaw; r.root.visible = !s.tele && s.y > -3.4;
    if (s.pup) this.pup = Math.min(1, this.pup + 0.12); else this.pup = 0;
    r.root.scale.setScalar(1 - this.pup * 0.46); r.n.head.scale.setScalar(1 + this.pup * 0.5); r.hairMax = this.sig.includes('attackdSP') && this.ch.id === 'pawl' ? 2.1 : 0.12;
    r.apply(pose, { time: this.time, wag: s.wag }); r.setKO(s.ko); r.frozen(s.frozen);
    if (s.fl > 0) r.tint(0xffffff, s.fl / 9); else if (s.frozen) r.tint(0x2060a0, 0.7); else if (s.rage) r.tint(0xff2010, 0.16 + 0.12 * Math.sin(this.time * 12)); else r.tint(0);
    r.root.updateMatrixWorld(true); r.points(); r.shadow.visible = r.root.visible && !s.gone && s.y > -0.05; if (r.shadow.visible) r.updateShadow(...(this.lightDir || [0.35, 0.25]));
  }
}

export class Director {
  constructor(screen, audio) { this.screen = screen; this.audio = audio; this.scene = null; this.shake = 0; this.pos = new V(0, 1.6, 6); this.look = new V(0, 1, 0); this.mid = new V(); this.flash = 0; this.slow = 1; this.views = []; this.tape = []; this.t = 0; this.rumble = () => {}; }
  load(match) {
    this.unload(); const id = match.stage.id; if (this.last && this.last !== id) drop(this.last); this.last = id; const s = this.scene = new THREE.Scene(); this.stage = makeStage(id); s.add(this.stage.g); s.fog = this.stage.fog; s.background = new THREE.Color(this.stage.bg); s.userData = { wet: this.stage.wet, bloom: this.stage.bloom, tint: this.stage.tint }; this.fx = new FX(s); this.match = match;
    this.views = match.f.map((f, i) => { const v = new FighterView(s, f, i === 1 && match.f[0].id === match.f[1].id); v.lightDir = this.stage.shadow; return v; }); s.userData.rigs = this.views.map((v) => v.rig); this.tape = []; this.replay = null; this.snap = true;
  }
  unload() { if (!this.scene) return; for (const v of this.views) v.dispose(); this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map && o.material.map.isCanvasTexture && o.material.map !== undefined && !o.material.vertexColors) o.material.map.dispose(); }); this.scene = null; }
  // one sim step worth of presentation
  tick() {
    const m = this.match, [a, b] = this.views, fx = this.fx; this.t += 1 / 60;
    m.f.forEach((f, i) => this.views[i].tick(f, m));
    for (const e of m.ev) this.event(e);
    // attached effects
    m.f.forEach((f, i) => this.attach(f, this.views[i], m));
    fx.syncProj(m.proj, (i) => this.views[i].rig.pts.mouth, this.t);
    const pl = m.f.findIndex((f) => f.state === 'pulled'); fx.leashHold(pl >= 0 && this.views[1 - pl].rig.pts.mouth, pl >= 0 && this.views[pl].rig.pts.chest, pl >= 0);
    if (m.phase === 'fight' || m.phase === 'ko' || m.phase === 'tofinish' || m.phase === 'finish') { this.tape.push({ p: this.views.map((v) => Float32Array.from(v.cur)), s: this.views.map((v) => ({ ...v.st })), ev: m.ev.filter((e) => ['hit', 'thud', 'block', 'wall'].includes(e.t)), proj: 0 }); if (this.tape.length > 260) this.tape.shift(); }
    this.camera(m.f, false);
    this.finishTick();
  }
  finishTick(k = 1) { const c = this.screen.cam; this.fx.ambient(this.stage, this.mid, this.t); this.fx.update(c, k); this.stage.update(k / 60, c.position, this.mid); if (this.shake > 0) this.shake *= 0.88; if (this.flash > 0) this.flash = Math.max(0, this.flash - 0.09); }
  attach(f, v, m) {
    const r = v.rig, P = r.pts, fx = this.fx, mv = f.move, act = f.state === 'attack' && mv && f.mf >= mv.startup - 5 && f.mf <= mv.startup + mv.active + 3 && !mv.proj && !mv.undo && mv.id !== 'grab';
    if (act) { const L = mv.anim === 'leafblower' && f.mf > 26 ? P.handR : mv.foot ? P['foot' + mv.foot] : { jab: P.handL, jab2: P.handL, lowjab: P.handL, hook: P.mouth, headbutt: P.head, tackle: P.head, hairraiser: P.head, bellyflop: P.chest }[mv.anim] || P.handR; const q = new V().lerpVectors(L, mv.foot ? P.hips : P.chest, 0.42); fx.trail(f.i, L, q, mv.fx === 'electric' ? 0x50a0ff : mv.fx === 'fire' ? 0xff5a10 : this.views[f.i].ch.color); } else fx.trail(f.i, null);
    if (f.state === 'attack') {
      const t = f.mf, s = mv.startup, S = (a) => (Math.random() * 2 - 1) * a;
      if (mv.fx === 'electric' && t > 3 && t < s + 8) for (let i = 0; i < 2; i++) fx.a.add({ x: P.handR.x + S(0.2), y: P.handR.y + S(0.2), z: P.handR.z + S(0.2), s: 0.5, s1: 0.1, life: 7, c: [0x60b0ff, 0xffffff][i], tile: tl('star'), rot: Math.random() * 6 });
      if (mv.fx === 'fire' && t > 6 && t < s + 14) for (let i = 0; i < 2; i++) fx.a.add({ x: P.handR.x + S(0.12), y: P.handR.y + S(0.12), z: P.handR.z + S(0.12), vy: 1.6, s: 0.55, s1: 0.1, life: 16, c: [0xff7a18, 0xffc040][i], tile: tl('flame'), vr: S(3) });
      if (mv.fx === 'flame' && t >= s - 1 && t < s + mv.active) for (let i = 0; i < 4; i++) { const q = 5 + Math.random() * 2.5; fx.a.add({ x: P.mouth.x, y: P.mouth.y, z: P.mouth.z, vx: f.fx * q + S(0.7), vy: S(0.6) - 0.2, vz: f.fz * q + S(0.7), drag: 2, s: 0.25, s1: 0.95, life: 20, c: [0xff5a10, 0xffb030, 0xffe080, 0xff3010][i], tile: tl('flame'), rot: Math.random() * 6, vr: S(5) }); }
      if (mv.fx === 'spin' && t > s && t < s + mv.active && t % 3 === 0) fx.dust(P.footR.x, P.footR.z, 2, 1.2);
      if (mv.fx === 'ice' && t > 8 && t < 36) { fx.a.add({ x: P.footL.x, y: 0.1, z: P.footL.z, vy: 0.8, s: 0.3, life: 20, c: 0xa8ecff, tile: tl('flake'), vr: 3 }); if (t % 2) fx.dust(P.hips.x, P.hips.z, 1, 0.6, 0xd8f4ff); }
      if (mv.fx === 'bark' && t > s && t < s + 12 && t % 4 === 1) fx.a.add({ x: P.mouth.x, y: P.mouth.y, z: P.mouth.z, vx: f.fx * 3, vz: f.fz * 3, s: 0.3, s1: 1.4, life: 16, c: 0x9ae8ff, tile: tl('ring') });
      if (mv.fx === 'hair' && t === s) fx.burst(P.head.x, P.head.y + 0.3, P.head.z, 'zed', 0xffe07a, 6, 2.5, 0.2);
    }
    const lz = f.state === 'attack' && mv.fx === 'laser' && f.mf >= mv.startup && f.mf < mv.startup + mv.active;
    if (lz) { const h = P.head.clone(); h.y += 0.06; h.x += f.fx * 0.2; h.z += f.fz * 0.2; fx.laser(h, new V(f.fx, -0.06, f.fz), 7); this.lzOn = f.i; } else if (this.lzOn === f.i) { fx.laser(null); this.lzOn = -1; }
    if (f.state === 'dizzy' || (f.state === 'hit' && f.hitKind === 'stun')) { if (Math.floor(this.t * 60) % 5 === 0) { const a = this.t * 6; fx.a.add({ x: P.head.x + Math.cos(a) * 0.32, y: P.head.y + 0.3, z: P.head.z + Math.sin(a) * 0.32, s: 0.22, life: 24, c: 0xffe060, tile: tl(a % 2 > 1 ? 'zed' : 'bone'), vr: 4 }); } }
    if (f.rage && Math.random() < 0.18) fx.n.add({ x: P.head.x, y: P.head.y + 0.3, z: P.head.z, vx: S1(0.5), vy: 1.6, s: 0.18, s1: 0.5, life: 26, c: 0xffffff, a: 0.5, tile: tl('puff') });
    if (f.id === 'swe' && f.state === 'idle' && Math.random() < 0.006) fx.n.add({ x: P.head.x, y: P.head.y + 0.35, z: P.head.z, vy: 0.4, vx: 0.2, s: 0.16, life: 40, c: 0x8fd8ff, tile: tl('ball'), g: 2 });
    if (f.gone && f.y < -2.2 && !v.splashed && this.stage.waterY) { v.splashed = 1; fx.splash(f.x, f.z, -2.2); this.audio.play('splash'); this.shake = 0.3; }
    if (!f.gone) v.splashed = 0;
  }
  event(e) {
    const fx = this.fx, au = this.audio, v = e.i !== undefined ? this.views[e.i] : null; const pan = v ? clamp(this.screenX(v.rig.root.position), -0.8, 0.8) : 0;
    switch (e.t) {
      case 'hit': fx.hit(e, v.ch.id === 'swe' ? 0x5f6672 : v.ch.color); v.flash = e.big ? 4 : 2; this.shake = Math.max(this.shake, e.big === 2 ? 0.34 : e.big ? 0.16 : 0.05); if (e.big === 2) { this.flash = 0.45; } au.hit(e.big, pan, e.level); if (Math.random() < (e.big ? 0.95 : 0.4)) au.yelp(v.ch.bark, pan, e.big); this.rumble(e.i, e.big === 2 ? 1 : e.big ? 0.7 : 0.35, e.big === 2 ? 260 : 130); this.rumble(1 - e.i, e.big ? 0.4 : 0.15, 80); break;
      case 'block': fx.block(e); au.play('block', pan); this.rumble(e.i, 0.2, 60); break;
      case 'swing': au.whoosh(e.big, pan); if (e.bark) au.bark(v.ch.bark, pan); break;
      case 'step': au.play('step', pan, 0.35); if (e.side) fx.dust(v.rig.root.position.x, v.rig.root.position.z, 3, 0.9); break;
      case 'jump': au.play('jump', pan); break; case 'land': fx.dust(e.x, e.z, 5); au.play('step', pan, 0.8); break;
      case 'thud': fx.dust(e.x, e.z, 10, 2.2); au.play('thud', pan); this.shake = Math.max(this.shake, 0.12); break;
      case 'wall': fx.hit({ ...e, big: 1, dx: 0, dz: 0 }, 0xd8dde2); fx.burst(e.x, 0.8, e.z, 'kib', [0xffe04a, 0xff8ab0, 0x8aff9a, 0xffffff], 14, 3, 0.2); au.play('wall', pan); this.shake = 0.3; this.rumble(e.i, 1, 200); break;
      case 'poof': fx.poof(e.x, e.z, 0.8, 0xe8d8a0, 12); au.play('poof', pan); break;
      case 'wave': for (let i = 0; i < 3; i++) fx.ring(e.x, e.z, 0.06 + i * 0.05, 5 - i, 26 + i * 8, [0x60b0ff, 0xffffff, 0x9ae8ff][i]); fx.dust(e.x, e.z, 14, 4, 0xd8f0ff); fx.burst(e.x, 0.6, e.z, 'note', 0x9ae8ff, 6, 3, 0.35); au.play('bass', pan); this.shake = 0.4; this.rumble(0, 0.8, 250); this.rumble(1, 0.8, 250); break;
      case 'proj': au.play({ ice: 'ice', leash: 'zip', duck: 'squeak' }[e.type], pan); if (e.type === 'ice') au.bark(v.ch.bark * 0.8, pan, 1); break;
      case 'projHit': if (e.type === 'ice' || e.type === 'clash') { fx.burst(e.x, e.y, e.z, 'flake', [0xffffff, 0x9ae8ff], 12, 4, 0.3); au.play('shatter', pan); } if (e.type === 'duck') au.play('squeak', pan); break;
      case 'squeak': au.play('squeak', 0, 0.5); break; case 'fizzle': au.play('fizzle', pan); break;
      case 'freeze': fx.burst(v.rig.pts.chest.x, 0.55, v.rig.pts.chest.z, 'flake', [0xffffff, 0x9ae8ff], 16, 3, 0.35); au.play('freeze', pan); break;
      case 'thaw': fx.burst(v.rig.pts.chest.x, 0.55, v.rig.pts.chest.z, 'flake', 0xc8f4ff, 8, 2.5, 0.25); au.play('shatter', pan); break;
      case 'grab': au.play('grab', pan); break; case 'throwBreak': fx.block({ ...e, y: 0.6 }); au.play('block', pan); this.shake = 0.12; break;
      case 'undo': if (e.ok) { fx.poof(e.x, e.z, 0.8, 0x7dffd8, 14); fx.burst(e.x, 0.7, e.z, 'heart', 0x7dffd8, 6, 2, 0.25); au.play('undo', pan); } else au.play('error', pan); break;
      case 'ringout': break;
      case 'ko': this.flash = e.how === 'RING OUT' ? 0 : 0.8; this.slowT = e.fin && e.how === 'FINISH' ? 0 : 70; break;
      case 'lastHit': this.flash = 0.5; this.slowT = 30; break;
      case 'launch': au.play('launch', pan); break;
      case 'finisher': { const o = this.match.f[1 - e.i]; this.flash = 0.6; if (e.kind === 'REDUNDANCY') { this.match.f[1 - e.i].puppy = 0; const b = fx.box(o.cx, o.cz); b.scale.setScalar(1.3); fx.things[fx.things.length - 1].cb = () => { au.play('thud'); this.match.f[1 - e.i].puppy = 1; fx.poof(o.cx, o.cz, 0.5, 0xe8d0a8, 14); this.shake = 0.3; }; } else { fx.poof(o.cx, o.cz, 0.5, 0xffffff, 26); fx.burst(o.cx, 0.6, o.cz, 'heart', [0xff6a9a, 0xffc0d0], 10, 3, 0.35); au.play('poof'); setTimeout(() => au.yelp(2.1, 0, 0), 700); setTimeout(() => au.bark(2.3, 0), 1300); } break; }
      case 'round': fx.clear(); this.tape = []; this.snap = true; for (const w of this.views) w.pup = 0; break;
    }
    if (this.onEvent) this.onEvent(e);
  }
  screenX(p) { return new V().copy(p).project(this.screen.cam).x; }
  // --- camera ---
  camera(f, replay) {
    const [a, b] = f, c = this.screen.cam, m = this.match, d = Math.hypot(a.x - b.x, a.z - b.z), ph = m.phase, pf = m.pf;
    const yy = Math.max(0, a.y, b.y), port = c.aspect < 1.05; let A0 = m.camA, mid = new V((a.x + b.x) / 2, 0, (a.z + b.z) / 2), dist, h = 0.98, ly = 0.62, k = 0.16;
    c.fov = port ? 52 : 38; const hf = Math.tan((c.fov * Math.PI) / 360) * c.aspect;
    dist = clamp((d / 2 + 1.1) / hf, port ? 4.2 : 3.5, port ? 13 : 10.5); h += clamp(dist - 4, 0, 6) * 0.06; ly += clamp(yy - 0.5, 0, 2) * 0.4;
    if (ph === 'ready' && !replay) { const u = clamp(pf / 90, 0, 1), e = 1 - (1 - u) ** 3; A0 += (1 - e) * 2.4; dist += (1 - e) * 3.2; h += (1 - e) * 1.6; k = 1; }
    if ((ph === 'win' || (ph === 'ko' && m.result && m.result.how === 'FINISH')) && !replay) {
      const w = m.result.w; if (ph === 'win' && w >= 0) { const q = f[w]; mid.set(q.cx, 0, q.cz); A0 = q.yaw + 0.85 - Math.sin(Math.min(1, pf / 100) * 1.57) * 0.3; dist = port ? 3.7 : 2.75; h = 0.72; ly = q.ch.tall * 0.62 + 0.04; k = pf < 2 ? 1 : 0.12; } else { dist = port ? 5 : 3.7; h = 0.95; ly = 0.55; k = 0.08; } }
    if (a.gone || b.gone) { const o = a.gone ? a : b; mid.lerp(new V(o.x, 0, o.z), 0.55); dist += 2; h = 2.3; ly = Math.max(-0.4, 0.5 + Math.min(0, o.y) * 0.5); k = 0.07; }
    this.mid.copy(mid); const tp = new V(mid.x + Math.cos(A0) * dist, h, mid.z + Math.sin(A0) * dist), tl2 = new V(mid.x, ly, mid.z); if (this.snap) { k = 1; this.snap = false; }
    this.pos.lerp(tp, k); this.look.lerp(tl2, Math.min(1, k * 1.5)); this.apply();
  }
  apply() { const c = this.screen.cam, s = this.shake; c.position.set(this.pos.x + S1(s * 0.3), this.pos.y + S1(s * 0.3), this.pos.z + S1(s * 0.3)); c.lookAt(this.look.x, this.look.y + S1(s * 0.15), this.look.z); c.updateProjectionMatrix(); c.updateMatrixWorld(); }
  // --- replay ---
  startReplay() { let end = this.tape.length - 1; let hit = -1; for (let i = end; i >= 0; i--) if (this.tape[i].ev.some((e) => e.t === 'hit')) { hit = i; break; } if (hit < 20) return false; this.replay = { i: Math.max(0, hit - 62), end: Math.min(end, hit + 58), hit, side: Math.random() < 0.5 ? 1 : -1, t: 0 }; this.fx.clear(); this.shake = 0; return true; }
  tickReplay() {
    const r = this.replay; if (!r) return false; r.t++; const nearHit = Math.abs(r.i - r.hit) < 14; const sp = nearHit ? 0.28 : 0.62, i0 = Math.floor(r.i); r.i += sp; const i = Math.floor(r.i), u = r.i - i; if (i + 1 > r.end) { this.replay = null; return false; }
    const A1 = this.tape[i], B = this.tape[i + 1], tmp = this.tmp || (this.tmp = new Float32Array(POSE_LEN)); const fs = [];
    this.views.forEach((v, k) => { const s = { ...A1.s[k] }, q = B.s[k]; for (const c of ['x', 'y', 'z']) s[c] += (q[c] - s[c]) * u; v.time += sp / 60; s.fl = 0; s.pup = 0; v.show(lerpPose(tmp, A1.p[k], B.p[k], u), s); fs.push(s); this.fx.trail(k, null); });
    if (i !== i0) for (const e of this.tape[i].ev) { if (e.t === 'hit') { this.fx.hit(e, this.views[e.i].ch.color); this.audio.hit(e.big, 0, e.level); this.shake = 0.2; } if (e.t === 'thud') { this.fx.dust(e.x, e.z, 10, 2); this.audio.play('thud'); } }
    const [a, b] = fs, th = Math.atan2(b.z - a.z, b.x - a.x), m = new V((a.x + b.x) / 2, 0, (a.z + b.z) / 2), g = (r.t / 190), an = th + r.side * (Math.PI / 2 + 0.95 - g * 1.5); const D = (this.screen.cam.aspect < 1 ? 5.2 : 3.4) + Math.hypot(a.x - b.x, a.z - b.z) * 0.35;
    this.mid.copy(m); this.pos.set(m.x + Math.cos(an) * D, 0.4 + g * 0.8, m.z + Math.sin(an) * D); this.look.set(m.x, 0.58 + Math.max(0, a.y, b.y) * 0.4, m.z); this.apply(); this.finishTick(sp); return true;
  }
  render() { const u = this.screen.mat.uniforms; u.flash.value.w = this.flash; this.screen.render(this.scene); }
}
const S1 = (a) => (Math.random() * 2 - 1) * a;
