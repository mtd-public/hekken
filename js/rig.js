// Rigid-segment puppet (the way arcade boards did it) with two-bone IK.
import * as THREE from '../vendor/three.min.js';
import { BUILD } from './models.js';
import { OFF as F, POSE_LEN } from './pose.js';
import { atlasTex, lambert, canvas, tex } from './tex.js';

const V = THREE.Vector3;
const v1 = new V(), v2 = new V(), v3 = new V(), v4 = new V(), v5 = new V(), v6 = new V();
const m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const cache = {};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function badgeTex() {
  return tex(canvas(32, 44, (g) => {
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 32, 44); g.fillStyle = '#c81e24'; g.fillRect(0, 0, 32, 10);
    g.fillStyle = '#fff'; g.font = 'bold 7px sans-serif'; g.textAlign = 'center'; g.fillText('VISITOR', 16, 8);
    g.fillStyle = '#e3ab87'; g.fillRect(10, 14, 12, 14); g.fillStyle = '#4a2f1f'; g.fillRect(10, 13, 12, 4);
    g.fillStyle = '#111'; g.fillRect(12, 19, 3, 2); g.fillRect(17, 19, 3, 2); g.fillRect(4, 33, 24, 2); g.fillRect(4, 38, 16, 2);
    g.strokeStyle = '#c81e24'; g.lineWidth = 3; g.beginPath(); g.moveTo(3, 40); g.lineTo(29, 13); g.stroke();
  }));
}
function patchTex() {
  return tex(canvas(64, 48, (g) => {
    g.fillStyle = '#5f6672'; g.fillRect(0, 0, 64, 48); g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = 'bold 13px sans-serif'; g.fillText('OPEN TO', 32, 18); g.fillStyle = '#7ee06a'; g.fillText('WALKIES', 32, 36);
  }));
}

export class Rig {
  constructor(id, { alt = false, shadow = true } = {}) {
    const def = cache[id] || (cache[id] = (() => {
      const { b, dims } = BUILD[id](); const geos = {};
      for (const k in b) if (b[k].p.length) geos[k] = b[k].build();
      return { geos, dims };
    })());
    this.id = id; this.dims = def.dims;
    const d = this.dims;
    this.L = d.thigh + d.shin + d.ankle; this.A = d.upper + d.fore;
    this.mat = lambert({ map: atlasTex(), vertexColors: true, flatShading: false, emissive: 0x000000, transparent: false });
    if (alt) this.mat.color.setRGB(0.72, 0.82, 1.06); // mirror-match tint
    this.baseCol = this.mat.color.clone();
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.inner = new THREE.Group();
    this.root.add(this.body); this.body.add(this.inner); this.body.rotation.order = 'YZX';
    this.n = {}; this.meshes = [];
    const add = (k, parent, pos) => {
      const g = new THREE.Group(); if (pos) g.position.set(...pos); parent.add(g); this.n[k] = g;
      if (def.geos[k]) { const m = new THREE.Mesh(def.geos[k], this.mat); g.add(m); this.meshes.push(m); g.userData.mesh = m; }
      return g;
    };
    const hips = add('hips', this.inner), chest = add('chest', hips, [0, d.pelvisH, 0]);
    hips.rotation.order = chest.rotation.order = 'YZX';
    const head = add('head', chest, [0, d.chestH + d.neckH, 0]); head.rotation.order = 'YZX'; head.scale.setScalar(d.hs || 1);
    add('jaw', head, d.jawAt); add('eyes', head); add('xeyes', head).visible = false;
    add('earL', head, [d.ear[0], d.ear[1], -d.ear[2]]); add('earR', head, d.ear);
    if (d.hair) add('hair', head, d.hair);
    if (def.geos.speaker) add('speaker', chest);
    for (const k of ['armUL', 'armUR', 'armFL', 'armFR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR']) add(k, this.inner);
    const t0 = add('tail0', hips, d.tail[0]), t1 = add('tail1', t0, d.tailSeg[0]); add('tail2', t1, d.tailSeg[1]);
    if (id === 'swe') {
      const kb = add('keyboard', this.n.armFR, [0.04, -0.32, 0]); kb.rotation.z = 0.4; kb.visible = false;
      const dk = add('duck', this.n.armFR, [0.05, -0.3, 0]); dk.visible = false;
      const pl = (t, w, h, pos, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lambert({ map: t })); m.position.set(...pos); m.rotation.y = ry; chest.add(m); this.deco = this.deco || []; this.deco.push(m); };
      pl(badgeTex(), 0.085, 0.115, d.badge, Math.PI / 2); pl(patchTex(), 0.24, 0.17, d.patch, -Math.PI / 2);
    }
    this.earV = 0; this.earX = 0; this.lastSpin = 0;
    this.pts = { handL: new V(), handR: new V(), footL: new V(), footR: new V(), head: new V(), mouth: new V(), chest: new V(), hips: new V() };
    this.shadows = [];
    if (shadow) this.initShadow();
  }
  initShadow() {
    const mat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide,
      stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp });
    this.shadowMat = mat; this.shadow = new THREE.Group();
    for (const m of this.meshes) {
      const s = new THREE.Mesh(m.geometry, mat); s.matrixAutoUpdate = false; s.matrixWorldAutoUpdate = false; s.frustumCulled = false; s.renderOrder = 1;
      this.shadow.add(s); this.shadows.push([m, s]);
    }
  }
  updateShadow(lx = 0.35, lz = 0.25, y = 0.012) {
    // planar projection onto y=const along light direction
    m1.set(1, -lx, 0, lx * y, 0, 0, 0, y, 0, -lz, 1, lz * y, 0, 0, 0, 1);
    for (const [m, s] of this.shadows) {
      let vis = true; for (let o = m; o && o !== this.root; o = o.parent) if (!o.visible) { vis = false; break; }
      s.visible = vis; if (vis) s.matrixWorld.multiplyMatrices(m1, m.matrixWorld);
    }
  }
  limb(nodeA, nodeB, a, t, l1, l2, pole, stretch = 1.12) {
    // places nodeA at a, nodeB at the joint; both hang along -y
    const dir = v4.subVectors(t, a); let dist = dir.length(); if (dist < 1e-4) { dir.set(0, -1, 0); dist = 1e-4; } else dir.multiplyScalar(1 / dist);
    let s = 1; const max = (l1 + l2) * 0.999;
    if (dist > max) { s = Math.min(stretch, dist / max); }
    const a1 = l1 * s, a2 = l2 * s; const D = clamp(dist, Math.abs(a1 - a2) + 0.001, a1 + a2 - 0.0005);
    const c = clamp((a1 * a1 + D * D - a2 * a2) / (2 * a1 * D), -1, 1);
    const perp = v5.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1); perp.normalize();
    const j = v6.copy(a).addScaledVector(dir, a1 * c).addScaledVector(perp, a1 * Math.sqrt(1 - c * c));
    const end = v3.copy(a).addScaledVector(dir, D);
    this.orient(nodeA, a, j, perp, s); this.orient(nodeB, j, end, perp, s);
    return end;
  }
  orient(node, from, to, pole, s) {
    const y = v1.subVectors(from, to).normalize(); // local +y points back up the limb
    const x = v2.copy(pole).addScaledVector(y, -pole.dot(y)); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize();
    // for knees the pole is the front; for elbows it is the back (callers flip)
    const z = new V().crossVectors(x, y);
    m1.makeBasis(x, y, z); node.quaternion.setFromRotationMatrix(m1); node.position.copy(from); node.scale.set(1, s, 1);
  }
  // p: pose array; opt: {time, wag, dt}
  apply(p, { time = 0, wag = 3, dt = 1 / 60, energy = 0 } = {}) {
    const d = this.dims, n = this.n, L = this.L, A = this.A, g = (k, i = 0) => p[F[k] + i];
    const hipY = g('hip', 1) * L, piv = hipY;
    // lying flat sinks the body to the floor, whatever the leg length
    const lie = Math.sin(g('flip')) ** 2 * smooth(0.3, 0.9, Math.abs(g('flip')));
    this.body.position.set(0, piv + g('lift') - lie * (hipY - (d.lie || 0.2)), 0);
    this.body.rotation.set(g('roll'), -g('spin'), -g('flip'));
    this.inner.position.set(0, -piv, 0);
    n.hips.position.set(g('hip', 0) * L, hipY, g('hip', 2) * L);
    n.hips.rotation.set(g('hr', 2), -g('hr', 1), -g('hr', 0));
    n.chest.rotation.set(g('ch', 2), -g('ch', 1), -g('ch', 0));
    n.head.rotation.set(g('hd', 2), -g('hd', 1), -g('hd', 0));
    n.jaw.rotation.z = -Math.max(0, g('jaw')) * 0.55;
    // springy ears
    const spin = g('spin'), et = clamp(g('ear') * 0.55 + clamp((spin - this.lastSpin) * 4, -1, 1), -1.2, 1.2); this.lastSpin = spin;
    this.earV += (et - this.earX) * 90 * dt - this.earV * 9 * dt; this.earX += this.earV * dt * 2;
    this.earX = clamp(this.earX, -1.4, 1.4);
    const fl = d.floppy || 0.35;
    n.earL.rotation.set(this.earX * 0.5 * fl, 0, this.earX * fl); n.earR.rotation.set(-this.earX * 0.5 * fl, 0, this.earX * fl);
    // tail
    const w = Math.sin(time * wag * 2.2) * clamp(0.18 + wag * 0.05, 0, 0.8), tu = g('tail') * 0.5;
    n.tail0.rotation.set(0, w * 0.7, tu < 0 ? -tu * 1.7 : -tu * 0.6); n.tail1.rotation.y = w * 0.6; n.tail2.rotation.y = w * 0.8;
    // props
    const pr = g('prop');
    if (n.hair) { n.hair.scale.set(1 + pr * 0.25, 1 + pr * (this.hairMax ?? 0.15), 1 + pr * 0.25); n.hair.rotation.z = -this.earX * 0.08 - 0.03; }
    if (n.speaker) { const k = 1 + pr * 0.35; n.speaker.scale.set(1 + pr * 0.3, k * 0.5 + 0.5, k * 0.5 + 0.5); }
    if (n.keyboard) { n.keyboard.visible = this.showKeyboard && pr > 0.2; n.duck.visible = this.showDuck && pr > 0.5; }
    this.inner.updateMatrix(); n.hips.updateMatrix(); n.chest.updateMatrix();
    const HC = m1.multiplyMatrices(n.hips.matrix, n.chest.matrix).clone();
    const mid = new V(0, d.chestH - 0.04, 0).applyMatrix4(HC);
    const pole = new V(), a = new V(), t = new V();
    // arms (elbow pole points back/down/out)
    for (const [s, k, h, i] of [['L', -1, 'lh', 0], ['R', 1, 'rh', 1]]) {
      a.set(0, d.chestH - 0.04, d.shW * k).applyMatrix4(HC);
      t.set(g(h, 0) * A, g(h, 1) * A, g(h, 2) * A).add(mid);
      pole.set(-0.55, -0.8, k * g('el', i) * 1.3).normalize();
      this.limbArm(n['armU' + s], n['armF' + s], a, t, d.upper, d.fore, pole);
    }
    const hy = g('hr', 1);
    for (const [s, k, f, i] of [['L', -1, 'lf', 0], ['R', 1, 'rf', 1]]) {
      a.set(0, -0.02, d.hipW * k).applyMatrix4(n.hips.matrix);
      const fy = g(f, 1);
      t.set(g(f, 0) * L, d.ankle + fy * L, g(f, 2) * L);
      const yaw = hy * 0.75 + k * g('kn', i) * 0.8, kick = smooth(0.35, 0.8, fy);
      pole.set(Math.cos(yaw), 0.15 + kick * 0.5, Math.sin(yaw)).normalize();
      const end = this.limb(n['thigh' + s], n['shin' + s], a, t, d.thigh, d.shin, pole, 1.1);
      const ft = n['foot' + s]; ft.position.copy(end);
      const fyaw = hy * 0.55 + k * (0.12 + g('kn', i) * 0.45);
      q1.setFromEuler(new THREE.Euler(0, -fyaw, -g('fp', i), 'YZX'));
      const wgt = smooth(0.12, 0.5, fy);
      if (wgt > 0) { q2.copy(n['shin' + s].quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(v1.set(0, 0, 1), -g('fp', i) * 0.8)); q1.slerp(q2, wgt); }
      ft.quaternion.copy(q1);
    }
  }
  limbArm(u, f, a, t, l1, l2, pole) {
    this.limb(u, f, a, t, l1, l2, pole, 1.14);
    // elbows bend backwards, so turn limb front (x) away from the pole
    q1.setFromAxisAngle(v1.set(0, 1, 0), Math.PI); u.quaternion.multiply(q1); f.quaternion.multiply(q1);
  }
  points() {
    const n = this.n, d = this.dims, P = this.pts;
    n.armFL.localToWorld(P.handL.set(0, -d.fore, 0)); n.armFR.localToWorld(P.handR.set(0, -d.fore, 0));
    n.footL.localToWorld(P.footL.set(0.08, -0.04, 0)); n.footR.localToWorld(P.footR.set(0.08, -0.04, 0));
    n.head.localToWorld(P.head.set(0.04, 0.15, 0)); n.jaw.localToWorld(P.mouth.set(0.2, 0.03, 0));
    n.chest.localToWorld(P.chest.set(0.05, d.chestH * 0.5, 0)); n.hips.localToWorld(P.hips.set(0, 0, 0));
    return P;
  }
  setKO(v) { this.n.eyes.visible = !v; this.n.xeyes.visible = !!v; }
  tint(emissive, k = 1) { this.mat.emissive.set(emissive).multiplyScalar(k); }
  frozen(v) { if (v) this.mat.color.setRGB(0.45, 0.8, 1.25); else this.mat.color.copy(this.baseCol); }
  dispose() { this.mat.dispose(); if (this.shadowMat) this.shadowMat.dispose(); }
}
export { POSE_LEN };
