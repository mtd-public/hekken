// Turns sim state into a picture: poses, blending, camera, effects, replay tape.
import * as THREE from '../vendor/three.min.js';
import { Rig } from './rig.js';
import { FX, tl, warmUp } from './fx.js';
import { makeStage } from './arenas.js';
import { drop } from './kit.js';
import { UltScene, Hush, holdings } from './ultfx.js';
import { STANCES, P, LOOPS, OFF as F, POSE_LEN, mk, mirror, lerpPose, sample, strikeFrame, animEnd, gait } from './pose.js';
const V = THREE.Vector3, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), PI = Math.PI, TAU = PI * 2;
const near = (a, ref) => a + Math.round((ref - a) / TAU) * TAU;
const BLEND = { attack: 3, hit: 2, block: 2, air: 3, down: 5, getup: 8, idle: 7, walk: 6, crouch: 5, dash: 4, backdash: 4, side: 4, jump: 4, prejump: 3, wall: 2, thrown: 4, throwing: 3, win: 14, dizzy: 14, puppy: 1 };
const GOLD = 0xffc23a, specs = new WeakMap(), spec = (o) => { let p = specs.get(o); if (!p) specs.set(o, p = mk(null, o)); return p; };
const GATHER = (t) => ({ hip: [-.12, .84, 0], sh: [.8 + .01 * Math.sin(t * 60), 0, 0], ch: [.22, 0, 0], nk: [-.02, 0], hd: [-.1, 0, 0], lh: [.32, 0, -.14], rh: [.06, 0, .14], lf: [.1, 0, -.1], rf: [-.22, 0, .1], el: [.7, .7], kn: [.4, .4], jaw: .8 + .15 * Math.sin(t * 47), ear: -1, tail: 1 }); // what a dog does before something regrettable

// Glowing afterimages: the light body again, frozen in a pose it held a moment ago
class Ghosts {
  constructor(rig, scene, n = 4) {
    this.rig = rig; this.scene = scene; this.i = 0; this.k = 0; const g = rig.lod[1];
    this.list = Array.from({ length: n }, () => { const m = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })), sk = new THREE.Skeleton(rig.skel.bones, rig.skel.boneInverses); sk.computeBoneTexture(); sk.update = () => {}; m.bindMode = 'detached'; m.bind(sk, new THREE.Matrix4()); m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 3; m.visible = false; m.userData.life = 0; scene.add(m); return m; });
  }
  drop(c) { const m = this.list[this.i = (this.i + 1) % this.list.length]; this.rig.skel.update(); m.skeleton.boneMatrices.set(this.rig.skel.boneMatrices); m.skeleton.boneTexture.needsUpdate = true; m.material.color.set(c); m.userData.life = 1; }
  tick(c) { if (c) { if (this.k++ % 3 === 0) this.drop(c); } else this.k = 0; for (const m of this.list) { const u = (m.userData.life -= 0.085); m.visible = u > 0; m.material.opacity = 0.3 * Math.max(0, u); } }
  hide() { for (const m of this.list) { m.visible = false; m.userData.life = 0; } }
  dispose() { for (const m of this.list) { this.scene.remove(m); m.skeleton.dispose(); m.material.dispose(); } }
}

export class FighterView {
  constructor(scene, f, alt) {
    this.rig = new Rig(f.id, { alt }); this.key = f.ch.stance; this.stance = STANCES[this.key]; this.ch = f.ch; scene.add(this.rig.root, this.rig.shadow); this.scene = scene;
    this.cur = Float32Array.from(this.stance); this.from = Float32Array.from(this.stance); this.tgt = new Float32Array(POSE_LEN); this.sig = ''; this.bt = 99; this.bl = 1; this.time = Math.random() * 10; this.flash = 0; this.poses = {}; for (const k in P) this.poses[k] = mk(this.stance, P[k]);
    this.rig.showKeyboard = f.id === 'swe'; this.pup = 0; this.sz = f.ch.size || 1; this.disp = new Float32Array(POSE_LEN); this.ghosts = new Ghosts(this.rig, scene);
    const h = this.held = holdings(f.id); if (h) { const d = this.rig.dims, o = h.at === 'mouth' ? [d.mouth[0] + h.off[0], d.mouth[1] + h.off[1], h.off[2]] : [d.handX + 0.05 + h.at[0], -d.hand + 0.04 + h.at[1], h.at[2]]; h.m.position.set(...o); h.m.visible = false; this.rig.n[h.bone].add(h.m); }
  }
  dispose() { this.ghosts.dispose(); this.scene.remove(this.rig.root, this.rig.shadow); this.rig.dispose(); }
  target(f, m, foe) {
    const o = this.tgt, S = this.stance, p = this.poses, t = this.time, z = this.sz; const set = (q) => { o.set(q); };
    const guard = f.in.b & 64 || f.in.f < 0;
    // weight shifts from paw to paw, ribs heave, head stays level
    const breathe = (k = 1) => { const b = Math.sin(t * 5.2), w = Math.sin(t * 2.6); o[F.sh] += b * 0.014 * k; o[F.hip + 1] += Math.sin(t * 5.2 - 0.9) * 0.011 * k; o[F.hip] += w * 0.018 * k; o[F.ch] += b * 0.03 * k; o[F.hd] -= b * 0.02 * k; o[F.sh + 2] += w * 0.02 * k; if (this.key === 'karate') o[F.lh + 1] += b * 0.09 * k; };
    const kick = (v, a) => { for (const [q, h] of [['lh', 0], ['rh', 2.4], ['lf', 3.6], ['rf', 1.2]]) { o[F[q] + 1] += Math.sin(t * v + h) * a; o[F[q]] += Math.cos(t * v + h) * a * 0.8; } };
    let wag = 3;
    switch (f.state) {
      case 'idle': set(S); breathe(this.key === 'ninja' ? 1.8 : 1.2); if (guard) lerpPose(o, o, p.guard, 0.45); if (this.ch.id === 'woof' || f.rage) o[F.jaw] = 0.5 + 0.25 * Math.sin(t * 13); break;
      case 'walk': set(S); gait(o, f.walk * 1.4 / z, false); if (guard) { const y = o[F.lh + 1]; lerpPose(o, o, p.guard, 0.35); o[F.lh + 1] = y; } break;
      case 'run': o.set(mk(null, { hd: [0.02, 0, 0] })); gait(o, f.walk / z, true); break;
      case 'crouch': set(guard ? p.guardLow : p.crouch); breathe(0.7); break;
      case 'dash': set(p.dash); lerpPose(o, o, p.jumpDn, clamp((f.f - 6) / 8, 0, 1) * 0.7); o[F.lift] = 0.12 * Math.sin(clamp(f.f / 14, 0, 1) * Math.PI); break;
      case 'backdash': set(p.backdash); o[F.lift] = 0.12 * Math.sin(clamp(f.f / 12, 0, 1) * Math.PI); break;
      case 'side': set(f.ssDir > 0 ? p.sideR : p.sideL); o[F.lift] = 0.07 * Math.sin(clamp(f.f / 14, 0, 1) * Math.PI); if (f.f > 11) lerpPose(o, o, S, (f.f - 11) / 7); break;
      case 'prejump': set(p.crouch); break; case 'jump': lerpPose(o, p.jumpUp, p.jumpDn, clamp((2.5 - f.vy) / 5, 0, 1)); break;
      case 'attack': { if (m.sup && m.sup.i === f.i) { o.set(mk(null, GATHER(t))); break; } const mv = f.move, st = strikeFrame(mv.anim), end = animEnd(mv.anim), tot = mv.startup + mv.active + mv.rec, q = f.mf <= mv.startup ? (f.mf / mv.startup) * st : st + ((f.mf - mv.startup) / Math.max(1, tot - mv.startup)) * (end - st); sample(o, mv.anim, f.airAtk ? Math.min(q, end) : mv.ult ? Math.max(3, q) : q, S, this.key); this.rig.showDuck = /SP$/.test(mv.id) && mv.proj === 'duck';
        if (o[F.st] > 0.2) o[F.st] = Math.min(o[F.st], Math.max(0.1, foe - 0.75)); // arms only as looong as the law requires
        if (mv.fx === 'tremble') { const a = f.mf > mv.startup ? 1 : 0.3; o[F.hip + 2] += Math.sin(t * 190) * 0.02 * a; o[F.sh + 1] += Math.sin(t * 173) * 0.05 * a; o[F.hd + 1] += Math.sin(t * 211) * 0.07 * a; } if (mv.id === 'zoom' || mv.anim === 'zoomies') o[F.lh] += Math.sin(t * 40) * 0.1; break; }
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
  // one frame of an Ultimate EX, from the lists in ults.js
  act(f, c) {
    const o = this.tgt, L = f.i === c.i ? c.U.ap : c.U.vp, t = this.time; let n = 0; while (n + 1 < L.length && L[n + 1][0] <= c.t) n++; const [t0, k, bl = 6, from = 0, rate = 1] = L[n];
    if (typeof k === 'object') o.set(spec(k)); else if (k[0] === '@') sample(o, k.slice(1), from + (c.t - t0) * rate, this.stance, this.key); else if (k === 'idle') o.set(this.stance); else if (LOOPS[k]) o.set(mk(null, LOOPS[k](t))); else o.set(this.poses[k]);
    if (c.side < 0) mirror(o); this.scn = typeof k === 'string' ? k : ''; this.wag = /^win_|hooray/.test(k) ? 11 : 3; return [n ? bl : 1, 'cine' + n];
  }
  tick(f, m) {
    this.time += 1 / 60; if (f.state === 'frozen') this.time -= 1 / 60 - (f.stun - f.f < 24 ? 1 / 60 : 0);
    this.tr = f.tr; const c = f.tr && m.cine, act = c && this.act(f, c), sig = act ? act[1] : f.state + (f.move ? f.move.id : '') + (f.state === 'hit' ? f.hitKind + (f.f <= 1 ? m.t : '') : '');
    if (f.yawSnap) { this.cur[F.spin] += f.yawSnap; f.yawSnap = 0; }
    if (f.overSnap) { this.cur[F.flip] -= PI; this.cur[F.roll] += PI; f.overSnap = 0; }
    if (sig !== this.sig || (f.state === 'attack' && f.mf < this.lmf)) { this.sig = sig; this.from.set(this.cur); this.bt = 0; this.bl = act ? act[0] : this.inUlt ? 1 : BLEND[f.state] || 5; } this.lmf = f.mf; this.inUlt = !!act; if (!act) this.scn = '';
    const T = act ? this.tgt : this.target(f, m, m.dist()); this.bt++;
    const k = clamp(this.bt / this.bl, 0, 1);
    if (k < 1) { this.from[F.spin] = near(this.from[F.spin], T[F.spin]); this.from[F.flip] = near(this.from[F.flip], T[F.flip]); this.from[F.roll] = near(this.from[F.roll], T[F.roll]); lerpPose(this.cur, this.from, T, k * k * (3 - 2 * k)); } else this.cur.set(T);
    if (this.flash > 0) this.flash--;
    const mv = f.state === 'attack' ? f.move : null, q = f.tr, size = this.sz * (q ? q.s : 1), sy = q ? q.sy : 1; let D = this.cur; if (q) { D = this.disp; D.set(this.cur); D[F.flip] += q.flip; D[F.roll] += q.roll * c.side; D[F.spin] += q.spin * c.side; }
    this.st = { x: f.x, y: f.y, z: f.z, yaw: f.yaw, ko: f.dead && f.state !== 'puppy' && f.state !== 'dizzy' && f.state !== 'thrown', frozen: f.state === 'frozen', rage: f.rage, pup: f.puppy, gone: f.gone, tele: (mv && mv.tele && f.mf >= 10 && f.mf < mv.tele + 1) || (q && !q.vis), fl: this.flash, wag: this.wag, k: size, sy, up: mv && (mv.ex || mv.ult) ? 1 : 0, prop: this.cur[F.prop], an: mv ? mv.anim : f.state === 'win' ? this.ch.win : this.scn };
    this.show(D, this.st); this.ghosts.tick(!q && mv && this.st.tele === false && f.mf > 1 ? (mv.ex || mv.ult ? GOLD : mv.fx === 'shadow' && f.mf < mv.startup + mv.active + 4 ? 0x40ff70 : 0) : 0);
  }
  show(pose, s) {
    const r = this.rig; r.root.position.set(s.x, s.y, s.z); r.root.rotation.y = -s.yaw; r.root.visible = !s.tele && s.y > -3.4;
    if (s.pup) this.pup = Math.min(1, this.pup + 0.12); else this.pup = 0;
    const k = (s.k || this.sz) * (1 - this.pup * 0.46), sy = s.sy || 1, w = 1 + (1 - sy) * 0.5; r.root.scale.set(k * w, k * sy, k * w); r.n.head.scale.setScalar(1 + this.pup * 0.5); this.hold(s);
    r.apply(pose, { time: this.time, wag: s.wag }); r.setKO(s.ko); r.frozen(s.frozen);
    if (s.fl > 0) r.tint(0xffffff, s.fl / 9); else if (s.frozen) r.tint(0x2060a0, 0.7); else if (s.up) r.tint(0xffa820, 0.13 + 0.1 * Math.sin(this.time * 40)); else if (s.rage) r.tint(0xff2010, 0.16 + 0.12 * Math.sin(this.time * 12)); else r.tint(0);
    r.root.updateMatrixWorld(true); r.points(); r.shadow.visible = r.root.visible && !s.gone && s.y > -0.05; if (r.shadow.visible) r.updateShadow(...(this.lightDir || [0.35, 0.25]));
  }
}

// toothpicks, bone-chucks, autographs and one tennis ball
FighterView.prototype.hold = function (s) {
  const h = this.held; if (!h) return; h.m.visible = !!h.when(s.prop || 0, s.an || ''); const q = h.m.visible && h.m.userData.spin; if (!q) return;
  const a = this.time * (/chucks/.test(s.an) ? 26 : 9), c = Math.cos(a), n = Math.sin(a), [, l, b] = q; l.position.set(0, 0.27, 0); l.rotation.set(0, 0, a); b.position.set(-n * 0.13, 0.27 + c * 0.13, 0); b.rotation.set(0, 0, a + 0.5 * Math.sin(a * 0.5));
};

export class Director {
  constructor(screen, audio) { this.screen = screen; this.audio = audio; this.scene = null; this.shake = 0; this.pos = new V(0, 1.6, 6); this.look = new V(0, 1, 0); this.mid = new V(); this.flash = 0; this.slow = 1; this.views = []; this.tape = []; this.t = 0; this.rumble = () => {}; }
  load(match) {
    this.unload(); this.vd = null; warmUp(match.f.map((f) => f.id)); const id = match.stage.id; if (this.last && this.last !== id) drop(this.last); this.last = id; const s = this.scene = new THREE.Scene(); this.stage = makeStage(id, match.f.map((f) => f.id)); s.add(this.stage.g); s.fog = this.stage.fog; s.background = new THREE.Color(this.stage.bg); s.userData = { wet: this.stage.wet, bloom: this.stage.bloom, tint: this.stage.tint }; this.fx = new FX(s); this.hush = new Hush(s); this.match = match;
    this.cine = null; this.views = match.f.map((f, i) => { const v = new FighterView(s, f, i === 1 && match.f[0].id === match.f[1].id); v.lightDir = this.stage.shadow; return v; }); s.userData.rigs = [...this.views.map((v) => v.rig), ...this.stage.rigs]; this.tape = []; this.replay = null; this.snap = true; this.ults = {};
    if (!match.demo) { for (const f of match.f) this.ults[f.id] ||= new UltScene(f.id, this); const r = this.screen.r; if (r.compile) { r.compile(s, this.screen.cam); for (const u of Object.values(this.ults)) for (const t of new Set([u.sky, u.ground, ...u.signs.map((q) => q.material.map)])) if (t && t.image) r.initTexture(t); } }
  }
  unload() { if (!this.scene) return; for (const u of Object.values(this.ults)) u.dispose(); this.ults = {}; this.cine = null; for (const v of this.views) v.dispose(); this.stage.dispose(); this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map && o.material.map.isCanvasTexture && o.material.map !== undefined && !o.material.vertexColors) o.material.map.dispose(); }); this.scene = null; }
  // one sim step worth of presentation
  tick() {
    const m = this.match, [a, b] = this.views, fx = this.fx; this.t += 1 / 60;
    m.f.forEach((f, i) => this.views[i].tick(f, m));
    for (const e of m.ev) this.event(e);
    if (m.cine && this.cine) { this.hush.off(); this.cineCam(m.cine); this.cine.step(m.cine); this.fx.trail(0, null); this.fx.trail(1, null); this.fx.syncProj([], null, this.t); this.finishTick(); return; }
    // attached effects
    m.f.forEach((f, i) => this.attach(f, this.views[i], m));
    fx.syncProj(m.proj, (i) => this.views[i].rig.pts.mouth, this.t);
    const pl = m.f.findIndex((f) => f.state === 'pulled'); fx.leashHold(pl >= 0 && this.views[1 - pl].rig.pts.mouth, pl >= 0 && this.views[pl].rig.pts.chest, pl >= 0);
    if (m.phase === 'fight' || m.phase === 'ko' || m.phase === 'tofinish' || m.phase === 'finish') { this.tape.push({ p: this.views.map((v) => Float32Array.from(v.cur)), s: this.views.map((v) => ({ ...v.st })), ev: m.ev.filter((e) => ['hit', 'thud', 'block', 'wall'].includes(e.t)), proj: 0 }); if (this.tape.length > 260) this.tape.shift(); }
    this.camera(m.f, false);
    this.finishTick();
  }
  finishTick(k = 1) { const c = this.screen.cam; if (this.cine) { this.fx.update(c, k); this.fade(); return; } this.fx.ambient(this.stage, this.mid, this.t); if (this.stage.ambient) this.stage.ambient(this.fx, this.mid, this.t); for (const q of this.stage.calls.splice(0)) { const s = new V(q.x, q.y, q.z).project(c), d = Math.hypot(q.x - c.position.x, q.z - c.position.z); this.audio.critter(q.kind, q.p, clamp(s.z > 1 ? -s.x : s.x, -0.9, 0.9), q.v * clamp(7 / (d + 3), 0.15, 1.2)); } this.fx.update(c, k); this.stage.update(k / 60, c.position, this.mid); this.fade(); }
  fade() { if (this.shake > 0) this.shake *= 0.88; if (this.flash > 0) this.flash = Math.max(0, this.flash - 0.09); }
  attach(f, v, m) {
    const r = v.rig, P = r.pts, fx = this.fx, mv = f.move, act = f.state === 'attack' && mv && f.mf >= mv.startup - 5 && f.mf <= mv.startup + mv.active + 3 && !mv.proj && !mv.undo && mv.id !== 'grab';
    if (act) { const L = mv.anim === 'leafblower' && f.mf > 26 ? P.handR : mv.foot ? P['foot' + mv.foot] : { jab: P.handL, jab2: P.handL, lowjab: P.handL, hook: P.mouth, headbutt: P.head, tackle: P.head, topknock: P.head, bellyflop: P.chest, ultrush: P.mouth, longpunch: P.handR, pounce: P.head, pounce2: P.head, helicopter: P.head, slash: this.tip(v), slash2: this.tip(v), topknock2: P.head }[mv.anim] || P.handR; const q = new V().lerpVectors(L, mv.foot ? P.hips : P.chest, 0.42); fx.trail(f.i, L, q, mv.ex || mv.ult ? GOLD : mv.fx === 'pick' ? 0xffffff : mv.fx === 'shadow' ? 0x40ff70 : mv.fx === 'electric' ? 0x50a0ff : mv.fx === 'fire' ? 0xff5a10 : this.views[f.i].ch.color); } else fx.trail(f.i, null);
    if (f.state === 'attack') {
      const t = f.mf, s = mv.startup, S = (a) => (Math.random() * 2 - 1) * a;
      if (mv.fx === 'electric' && t > 3 && t < s + 8) for (let i = 0; i < 2; i++) fx.a.add({ x: P.handR.x + S(0.2), y: P.handR.y + S(0.2), z: P.handR.z + S(0.2), s: 0.5, s1: 0.1, life: 7, c: [0x60b0ff, 0xffffff][i], tile: tl('star'), rot: Math.random() * 6 });
      if (mv.fx === 'fire' && t > 6 && t < s + 14) for (let i = 0; i < 2; i++) fx.a.add({ x: P.handR.x + S(0.12), y: P.handR.y + S(0.12), z: P.handR.z + S(0.12), vy: 1.6, s: 0.55, s1: 0.1, life: 16, c: [0xff7a18, 0xffc040][i], tile: tl('flame'), vr: S(3) });
      if (mv.fx === 'flame' && t >= s - 1 && t < s + mv.active) for (let i = 0; i < 4; i++) { const q = 5 + Math.random() * 2.5; fx.a.add({ x: P.mouth.x, y: P.mouth.y, z: P.mouth.z, vx: f.fx * q + S(0.7), vy: S(0.6) - 0.2, vz: f.fz * q + S(0.7), drag: 2, s: 0.25, s1: 0.95, life: 20, c: [0xff5a10, 0xffb030, 0xffe080, 0xff3010][i], tile: tl('flame'), rot: Math.random() * 6, vr: S(5) }); }
      if (mv.fx === 'spin' && t > s && t < s + mv.active && t % 3 === 0) fx.dust(P.footR.x, P.footR.z, 2, 1.2);
      if (mv.fx === 'ice' && t > 8 && t < 36) { fx.a.add({ x: P.footL.x, y: 0.1, z: P.footL.z, vy: 0.8, s: 0.3, life: 20, c: 0xa8ecff, tile: tl('flake'), vr: 3 }); if (t % 2) fx.dust(P.hips.x, P.hips.z, 1, 0.6, 0xd8f4ff); }
      if (mv.fx === 'embers' && t > s - 4 && t < s + mv.active) for (const q of [P.footL, P.footR]) fx.a.add({ x: q.x + S(0.1), y: q.y + S(0.1), z: q.z + S(0.1), vy: 0.8, s: 0.5, s1: 0.1, life: 15, c: Math.random() < 0.5 ? 0xff7a18 : 0xffc040, tile: tl('flame'), vr: S(3) });
      if (mv.fx === 'chucks' && t > s && t < s + mv.active && t % 2) fx.a.add({ x: P.handR.x + f.fx * 0.2 + S(0.25), y: P.handR.y + S(0.3), z: P.handR.z + f.fz * 0.2 + S(0.25), s: 0.42, s1: 0.1, life: 6, c: 0xfff2c0, tile: tl('star') });
      if (mv.fx === 'pick' && t > 9 && t < s && t % 8 === 0) { const q = this.tip(v); fx.a.add({ x: q.x, y: q.y, z: q.z, s: 0.7, s1: 0.1, life: 9, c: 0xffffff, tile: tl('star'), rot: 0 }); }
      if (mv.fx === 'tremble' && t > 6 && t < s + mv.active) { if (t % 3 === 0) fx.n.add({ x: P.chest.x + S(0.4), y: 0.1 + Math.random() * 0.4, z: P.chest.z + S(0.4), vy: 1.1, s: 0.17, life: 30, c: mv.ex ? 0xffe060 : 0x7dff9a, tile: tl('heart') }); if (t % 5 === 0) fx.dust(P.chest.x, P.chest.z, 2, 1); if (mv.ex) this.shake = Math.max(this.shake, 0.1); }
      if (mv.fx === 'stretch' && t > s - 4 && t < s + 3) fx.dust(P.footR.x, P.footR.z, 2, 1.6);
      if ((mv.ex || mv.ult) && t > 1 && t < s + mv.active) { const q = P[['handL', 'handR', 'footL', 'footR', 'head'][Math.random() * 5 | 0]]; fx.a.add({ x: q.x + S(0.15), y: q.y + S(0.15), z: q.z + S(0.15), vy: 1.4, s: 0.34, s1: 0.05, life: 18, c: Math.random() < 0.6 ? 0xffd060 : 0xffffff, tile: tl('star') }); }
      if (mv.fx === 'bark' && t > s && t < s + 12 && t % 4 === 1) fx.a.add({ x: P.mouth.x, y: P.mouth.y, z: P.mouth.z, vx: f.fx * 3, vz: f.fz * 3, s: 0.3, s1: 1.4, life: 16, c: 0x9ae8ff, tile: tl('ring') });
    }
    const lz = f.state === 'attack' && mv.fx === 'laser' && f.mf >= mv.startup && f.mf < mv.startup + mv.active;
    if (lz) { const h = P.head.clone(); h.y += 0.06; h.x += f.fx * 0.2; h.z += f.fz * 0.2; fx.laser(h, new V(f.fx, -0.06, f.fz), 7); this.lzOn = f.i; } else if (this.lzOn === f.i) { fx.laser(null); this.lzOn = -1; }
    if (f.state === 'dizzy' || (f.state === 'hit' && f.hitKind === 'stun')) { if (Math.floor(this.t * 60) % 5 === 0) { const a = this.t * 6; fx.a.add({ x: P.head.x + Math.cos(a) * 0.32, y: P.head.y + 0.3, z: P.head.z + Math.sin(a) * 0.32, s: 0.22, life: 24, c: 0xffe060, tile: tl(a % 2 > 1 ? 'zed' : 'bone'), vr: 4 }); } }
    if (f.rage && Math.random() < 0.18) fx.n.add({ x: P.head.x, y: P.head.y + 0.3, z: P.head.z, vx: S1(0.5), vy: 1.6, s: 0.18, s1: 0.5, life: 26, c: 0xffffff, a: 0.5, tile: tl('puff') });
    if (f.id === 'swe' && f.state === 'idle' && Math.random() < 0.006) fx.n.add({ x: P.head.x, y: P.head.y + 0.35, z: P.head.z, vy: 0.4, vx: 0.2, s: 0.16, life: 40, c: 0x8fd8ff, tile: tl('ball'), g: 2 });
    if (f.gone && f.y < -2.2 && !v.splashed && this.stage.waterY) { v.splashed = 1; fx.splash(f.x, f.z, -2.2); this.audio.play('splash'); this.shake = 0.3; }
    if (!f.gone) v.splashed = 0;
  }
  // far end of the toothpick
  tip(v) { const h = v.held; return h && h.m.userData.tip ? h.m.localToWorld(h.m.userData.tip.clone()) : v.rig.pts.mouth; }
  event(e) {
    const fx = this.fx, au = this.audio, v = e.i !== undefined ? this.views[e.i] : null; const pan = v ? clamp(this.screenX(v.rig.root.position), -0.8, 0.8) : 0;
    switch (e.t) {
      case 'hit': if (e.cine) { e.y = Math.max(0.35, v.rig.pts.chest.y); [e.x, e.z] = [v.rig.pts.chest.x, v.rig.pts.chest.z]; } fx.hit(e, v.ch.id === 'swe' ? 0x5f6672 : v.ch.color); v.flash = e.big ? 4 : 2; this.shake = Math.max(this.shake, e.big === 2 ? 0.34 : e.big ? 0.16 : 0.05); if (e.big === 2) { this.flash = 0.45; } au.hit(e.big, pan, e.level); if (Math.random() < (e.big ? 0.95 : 0.4)) au.yelp(v.ch.bark, pan, e.big); this.rumble(e.i, e.big === 2 ? 1 : e.big ? 0.7 : 0.35, e.big === 2 ? 260 : 130); this.rumble(1 - e.i, e.big ? 0.4 : 0.15, 80); break;
      case 'block': fx.block(e); au.play('block', pan); this.rumble(e.i, 0.2, 60); break;
      case 'swing': au.whoosh(e.big, pan); if (e.bark) au.bark(v.ch.bark, pan); break;
      case 'step': au.play('step', pan, 0.35); if (e.side) fx.dust(v.rig.root.position.x, v.rig.root.position.z, 3, 0.9); break;
      case 'jump': au.play('jump', pan); break; case 'land': fx.dust(e.x, e.z, 5); au.play('step', pan, 0.8); break;
      case 'thud': fx.dust(e.x, e.z, 10, 2.2); au.play('thud', pan); this.shake = Math.max(this.shake, 0.12); break;
      case 'wall': fx.hit({ ...e, big: 1, dx: 0, dz: 0 }, 0xd8dde2); fx.burst(e.x, 0.8, e.z, 'kib', [0xffe04a, 0xff8ab0, 0x8aff9a, 0xffffff], 14, 3, 0.2); au.play('wall', pan); this.shake = 0.3; this.rumble(e.i, 1, 200); break;
      case 'poof': fx.poof(e.x, e.z, 0.8, 0xe8d8a0, 12); au.play('poof', pan); break;
      case 'wave': for (let i = 0; i < 3; i++) fx.ring(e.x, e.z, 0.06 + i * 0.05, 5 - i, 26 + i * 8, [0x60b0ff, 0xffffff, 0x9ae8ff][i]); fx.dust(e.x, e.z, 14, 4, 0xd8f0ff); fx.burst(e.x, 0.6, e.z, 'note', 0x9ae8ff, 6, 3, 0.35); au.play('bass', pan); this.shake = 0.4; this.rumble(0, 0.8, 250); this.rumble(1, 0.8, 250); break;
      case 'proj': au.play({ ice: 'ice', leash: 'zip', duck: 'squeak', photo: 'slash', fire: 'fire', roll: 'fire', hair: 'hork' }[e.type], pan); if (e.type === 'ice') au.bark(v.ch.bark * 0.8, pan, 1); break;
      case 'projHit': if (e.type === 'ice' || e.type === 'clash') { fx.burst(e.x, e.y, e.z, 'flake', [0xffffff, 0x9ae8ff], 12, 4, 0.3); au.play('shatter', pan); } if (e.type === 'duck') au.play('squeak', pan); if (e.type === 'fire' || e.type === 'roll') { for (let i = 0; i < 12; i++) fx.a.add({ x: e.x, y: e.y, z: e.z, vx: S1(3), vy: Math.random() * 3, vz: S1(3), drag: 3, s: 0.7, s1: 0.1, life: 20, c: [0xff7a18, 0xffc040][i % 2], tile: tl('flame'), vr: S1(4) }); au.play('fire', pan); } if (e.type === 'photo') { fx.burst(e.x, e.y, e.z, 'sheet', 0xffffff, 3, 2, 0.2); au.critter('shutter', 1, pan); } if (e.type === 'hair') { fx.burst(e.x, e.y, e.z, 'puff', [0x8a7a6a, 0x5a4e44], 9, 2.4, 0.3); au.play('splat', pan); } break;
      case 'squeak': au.play('squeak', 0, 0.5); break; case 'fizzle': au.play('fizzle', pan); break;
      case 'freeze': fx.burst(v.rig.pts.chest.x, 0.55, v.rig.pts.chest.z, 'flake', [0xffffff, 0x9ae8ff], 16, 3, 0.35); au.play('freeze', pan); break;
      case 'thaw': fx.burst(v.rig.pts.chest.x, 0.55, v.rig.pts.chest.z, 'flake', 0xc8f4ff, 8, 2.5, 0.25); au.play('shatter', pan); break;
      case 'grab': au.play('grab', pan); break; case 'throwBreak': fx.block({ ...e, y: 0.6 }); au.play('block', pan); this.shake = 0.12; break;
      case 'undo': if (e.ok) { fx.poof(e.x, e.z, 0.8, 0x7dffd8, 14); fx.burst(e.x, 0.7, e.z, 'heart', 0x7dffd8, 6, 2, 0.25); au.play('undo', pan); } else au.play('error', pan); break;
      case 'ringout': break;
      case 'super': this.flash = 0.35; au.play('super', 0); au.bark(v.ch.bark, 0, 1); this.rumble(e.i, 0.6, 250); this.supN = 0; break;
      case 'noex': au.play('fizzle', pan); break; case 'exfull': fx.ring(v.rig.root.position.x, v.rig.root.position.z, 0.06, 2.4, 26, GOLD); fx.burst(v.rig.pts.chest.x, 0.7, v.rig.pts.chest.z, 'star', [0xffd24a, 0xffffff], 10, 2.4, 0.3); au.play('full', pan); break;
      case 'special': if (e.ex) { const q = v.rig.pts.chest; fx.a.add({ x: q.x, y: q.y, z: q.z, s: 2.6, s1: 0.4, life: 12, c: GOLD, tile: tl('star'), rot: Math.random() * 6 }); fx.ring(v.rig.root.position.x, v.rig.root.position.z, 0.06, 1.8, 18, 0xffd060); au.play('ex', pan); this.rumble(e.i, 0.4, 90); } break;
      case 'armor': fx.a.add({ x: e.x, y: e.y, z: e.z, s: 1.3, s1: 0.3, life: 10, c: GOLD, tile: tl('ring') }); fx.a.add({ x: e.x, y: e.y, z: e.z, s: 1.2, s1: 0.2, life: 8, c: 0xffffff, tile: tl('star') }); v.flash = 5; au.play('armor', pan); this.shake = Math.max(this.shake, 0.1); break;
      case 'heal': if (Math.random() < 0.3) au.play('step', pan, 0.5); break;
      case 'quake': for (let i = 0; i < 3; i++) fx.ring(e.x, e.z, 0.06 + i * 0.05, 5.4 - i, 26 + i * 8, [GOLD, 0xffffff, 0xffe0a0][i]); fx.dust(e.x, e.z, 22, 5); au.play('bass', pan); this.shake = 0.6; this.rumble(0, 1, 260); this.rumble(1, 1, 260); break;
      case 'splat': fx.dust(e.x, e.z, 5, 1.2, 0x8a7a6a); au.play('splat', pan, 0.7); break;
      case 'cine': fx.clear(); for (const w of this.views) w.ghosts.hide(); fx.laser(null); fx.leashHold(null, null, false); this.cine = this.ults[this.match.f[e.i].id]; if (this.cine) { this.cine.start(this.match.cine, this.views); this.flash = 1; } break;
      case 'cineEnd': if (this.cine) { this.cine.stop(); this.cine = null; } fx.clear(); this.flash = 1; this.snap = true; this.tape = []; break;
      case 'ko': this.flash = e.how === 'RING OUT' ? 0 : 0.8; this.slowT = e.fin && e.how === 'FINISH' || e.how === 'ULTIMATE' ? 0 : 70; break;
      case 'lastHit': this.flash = 0.5; this.slowT = 30; break;
      case 'launch': au.play('launch', pan); break;
      case 'finisher': { const o = this.match.f[1 - e.i]; this.flash = 0.6; if (e.kind === 'REDUNDANCY') { this.match.f[1 - e.i].puppy = 0; const b = fx.box(o.cx, o.cz); b.scale.setScalar(1.3); fx.things[fx.things.length - 1].cb = () => { au.play('thud'); this.match.f[1 - e.i].puppy = 1; fx.poof(o.cx, o.cz, 0.5, 0xe8d0a8, 14); this.shake = 0.3; }; } else { fx.poof(o.cx, o.cz, 0.5, 0xffffff, 26); fx.burst(o.cx, 0.6, o.cz, 'heart', [0xff6a9a, 0xffc0d0], 10, 3, 0.35); au.play('poof'); setTimeout(() => au.yelp(2.1, 0, 0), 700); setTimeout(() => au.bark(2.3, 0), 1300); } break; }
      case 'round': fx.clear(); this.tape = []; this.snap = true; for (const w of this.views) w.pup = 0; break;
    }
    if (this.stage.react) this.stage.react(e, this.match);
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
    if (m.sup && !replay) { // nose to nose with somebody who has made up their mind
      const q = f[m.sup.i], v = this.views[m.sup.i], P = v.rig.pts, u = 1 - m.sup.n / m.sup.len, sg = Math.sin(m.camA - q.yaw) >= 0 ? 1 : -1; mid.set(P.head.x * 0.7 + P.chest.x * 0.3, 0, P.head.z * 0.7 + P.chest.z * 0.3); A0 = q.yaw + sg * (0.86 - u * 0.24); dist = (port ? 2.6 : 1.9 - u * 0.25) * (0.55 + 0.45 * v.sz); h = P.head.y * 0.8 + 0.06; ly = P.head.y * (port ? 0.8 : 0.96); k = this.supN++ ? 0.4 : 1; this.wasSup = 1;
    } else if (this.wasSup) { this.wasSup = 0; k = 1; }
    this.mid.copy(mid); const tp = new V(mid.x + Math.cos(A0) * dist, h, mid.z + Math.sin(A0) * dist), tl2 = new V(mid.x, ly, mid.z); if (this.snap) { k = 1; this.snap = false; }
    this.pos.lerp(tp, k); this.look.lerp(tl2, Math.min(1, k * 1.5)); this.apply(); if (m.sup && !replay) this.hush.at(this.look, dist, this.supN, this.pos); else this.hush.off();
  }
  // the camera script of an Ultimate EX, in the scene's own frame
  cineCam(q) {
    const K = q.U.cam, c = this.screen.cam, port = c.aspect < 1.05; let i = 0; while (i + 1 < K.length && K[i + 1][0] <= q.t) i++; const a = K[i], b = K[i + 1]; let u = 0; if (b && !b[6]) { u = (q.t - a[0]) / (b[0] - a[0]); u = u * u * (3 - 2 * u); } const L = (n) => a[n] + ((b ? b[n] : a[n]) - a[n]) * u;
    c.fov = port ? 52 : 38; const D = L(2) * (1 + (clamp(0.612 / (Math.tan((c.fov * PI) / 360) * c.aspect), 1, 2.3) - 1) * 0.72), an = L(1), sc = this.cine.g, lx = L(4), ly = L(5); this.look.copy(sc.localToWorld(new V(lx, ly, 0))); this.pos.copy(sc.localToWorld(new V(lx + Math.sin(an) * D, ly + (L(3) - ly) * (D / L(2)) ** 0.5, Math.cos(an) * D))); this.pos.y = Math.max(0.16, this.pos.y); this.mid.copy(this.look); this.apply();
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
  // --- dog show: sit, face the table and hope ---
  startVerdict(v, who) {
    if (!this.stage.verdict) return false; if (this.cine) { this.cine.stop(); this.cine = null; } this.replay = null; this.slowT = 0; this.fx.clear(); this.fx.trail(0, null); this.fx.trail(1, null); this.views.forEach((w, i) => { w.ghosts.hide(); w.rig.root.visible = w.rig.shadow.visible = i === who; });
    this.stage.verdict(v); this.vd = { who, v, k: 0, cur: null }; this.tickVerdict(); return true;
  }
  tickVerdict() {
    const q = this.vd, S = this.stage; if (!q) return false; const T = S.vt, B = S.constructor.BEAT, E = B[2] + 1.5, c = this.screen.cam, port = c.aspect < 1.05, w = this.views[q.who], t = (w.time += 1 / 60), n = S.vn, X = -0.2, Z = -2.5, last = n && n < 4 ? q.v.marks[n - 1].score : 0; this.t += 1 / 60;
    const happy = n > 3 ? q.v.total >= 19 : last >= 8, sad = n > 3 ? q.v.total < 13 : n && last <= 4, base = LOOPS.pup(0), look = { ...base, hd: [0.12 + 0.03 * Math.sin(t * 2), 0.3 * Math.sin(t * 0.9), 0.12 * Math.sin(t * 0.7)], jaw: 0.45 + 0.3 * Math.sin(t * 11), ear: 0.4 }, P1 = n > 3 && happy ? LOOPS[w.ch.win](t) : sad ? { ...base, nk: [-0.35, 0], hd: [-0.45, 0.08 * Math.sin(t * 1.3), 0], jaw: 0.05, ear: -1.2, tail: -0.9 } : look, tg = mk(null, P1); q.cur = q.cur ? lerpPose(q.cur, q.cur, tg, 0.14) : tg;
    w.show(q.cur, { x: X, y: 0, z: Z, yaw: -PI / 2, wag: happy ? 15 : sad ? 0 : 5, fl: 0, prop: 0, an: '' });
    c.fov = port ? 52 : 38; const tv = Math.tan((c.fov * PI) / 360), th = tv * c.aspect, fit = (a, b) => Math.max(a / th, b / tv), k = T < B[0] - 1 ? 0 : T < B[1] - 1 ? 1 : T < B[2] - 1 ? 2 : T < E ? 3 : 4, u = T - [0, B[0] - 1, B[1] - 1, B[2] - 1, E][k];
    if (!k) { const D = port ? 4.6 : 3.3; this.look.set(X, 1.0, -6.4); this.pos.set(X + 1.05 - u * 0.3, 1.22, Z + D - u * 0.35); }
    else if (k < 4) { const h = S.headAt(k - 1); this.look.set(h.x - 0.16, h.y - 0.11, h.z); this.pos.set(h.x - 0.16 + [0.5, 0.05, -0.5][k - 1] * 0.5, h.y - 0.03, h.z + fit(0.68, 0.6) - Math.min(u, 3) * 0.06); }
    else { const D = fit(2.42, 0.95), e = clamp((u - 2.2) / 3, 0, 1), y = e * e * (3 - 2 * e); this.look.set(0.02 - 0.2 * y, 1.5 - 0.42 * y, -6.9); this.pos.set(0.02 - 0.2 * y, 1.62 + 0.5 * y, -6.9 + D + (port ? 0.8 : 5.2) * y); }
    this.mid.set(X, 0, Z); this.shake = 0; this.apply(); this.finishTick(); return T < E + 7.5;
  }
  skipVerdict() { if (!this.vd) return; if (!this.stage.hurry() && this.stage.vt > Show4 + 0.6) this.stage.vt = 1e3; }
  render() { const u = this.screen.mat.uniforms; u.flash.value.w = this.flash; this.screen.render(this.scene); }
}
const S1 = (a) => (Math.random() * 2 - 1) * a, Show4 = 9.25; // when all the signs are up
