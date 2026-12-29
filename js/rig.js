// Skinned four-legged rig: spine chain, absolute head aim, two-bone IK on every leg.
// Bind space is the breed's natural stance: nose +x, ground at y = 0, shoulders above x = 0.
import * as THREE from '../vendor/three.min.js';
import { model, fighterMaterial } from './models.js';
import { OFF as F, POSE_LEN } from './pose.js';

const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4;
const v1 = new V(), v2 = new V(), v3 = new V(), v4 = new V(), v5 = new V(), v6 = new V(), m1 = new M4(), q1 = new Q(), q2 = new Q(), e1 = new THREE.Euler();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const FLIPY = new Q().setFromAxisAngle(new V(0, 1, 0), Math.PI), XO = -0.1;

// bone at `from`, +y pointing back up the limb, +x towards the pole (or away from it for forelegs)
function orient(node, from, to, pole, s, back) {
  const y = v1.subVectors(from, to).normalize(), x = v2.copy(pole).addScaledVector(y, -pole.dot(y)); if (x.lengthSq() < 1e-6) x.set(0, 0, 1); x.normalize();
  m1.makeBasis(x, y, v3.crossVectors(x, y)); node.quaternion.setFromRotationMatrix(m1); if (back) node.quaternion.multiply(FLIPY); node.position.copy(from); node.scale.set(1, s, 1);
}
export class Rig {
  constructor(id, { alt = false, shadow = true } = {}) {
    const def = model(id); if (!def) throw new Error('model not loaded: ' + id); const d = this.dims = def.dims; this.id = id;
    this.mat = fighterMaterial(); if (alt) this.mat.color.setRGB(0.72, 0.84, 1.12); this.baseCol = this.mat.color.clone();
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.tumble = new THREE.Group(); this.inner = new THREE.Group(); this.root.add(this.body); this.body.add(this.tumble); this.tumble.add(this.inner); this.body.rotation.order = this.tumble.rotation.order = 'YZX';
    const n = this.n = {}, bind = {}, list = [], inv = [];
    for (const k in def.bones) {
      const b = def.bones[k], o = new THREE.Bone(); o.name = k; n[k] = o; list.push(o); o.position.set(...b.p); if (b.to) orient(o, new V(...b.p), new V(...b.to), new V(...b.pole), 1, b.back); else o.rotation.z = b.rz || 0;
      o.updateMatrix(); bind[k] = o.matrix.clone(); inv.push(bind[k].clone().invert());
      if (b.parent) { o.matrix.premultiply(m1.copy(bind[b.parent]).invert()); o.matrix.decompose(o.position, o.quaternion, o.scale); n[b.parent].add(o); } else this.inner.add(o); o.rotation.order = 'YZX'; o.userData.r = o.position.clone();
    }
    this.skel = new THREE.Skeleton(list, inv); const mesh = this.mesh = new THREE.SkinnedMesh(def.geo, this.mat); mesh.frustumCulled = false; mesh.bind(this.skel, new M4()); this.root.add(mesh); this.lod = [def.geo, def.low];
    const loc = (k, x, y, z) => new V(x, y, z).applyMatrix4(m1.copy(bind[k]).invert());
    this.Bx = -def.bones.pelvis.p[0]; this.th = def.bones.pelvis.rz; this.sj = [-1, 1].map((k) => loc('chest', 0, d.sy, d.shW * k)); this.hj = [-1, 1].map((k) => loc('pelvis', -this.Bx, d.hy, d.hipW * k));
    this.fr = [-1, 1].map((k) => { const h = def.bones[k < 0 ? 'handL' : 'handR'].p; return new V(h[0] + d.handX, 0, h[2]); }); this.rr = [-1, 1].map((k) => { const h = def.bones[k < 0 ? 'footL' : 'footR'].p; return new V(h[0] + d.footX, 0, h[2]); });
    this.L = d.hy; this.A = d.sy; this.Ux = (d.sy + 0.5) / 2; this.Lx = (d.hy + 0.5) / 2; this.earV = this.earX = this.lastSpin = 0; this.blink = Math.random() * 3; this.ko = false;
    this.pts = { handL: new V(), handR: new V(), footL: new V(), footR: new V(), head: new V(), mouth: new V(), chest: new V(), hips: new V() };
    if (d.patch) { // printed bits that need lettering
      const card = (w, h, px, py, draw, at, bone, shape) => { const c = document.createElement('canvas'); c.width = px; c.height = py; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; const ge = new THREE.PlaneGeometry(w, h, 8, 8); if (shape) shape(ge); const m = new THREE.Mesh(ge, new THREE.MeshLambertMaterial({ map: t })), g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(bind[bone]).invert(); m.position.set(...at); g.add(m); n[bone].add(g); this.cards = [...(this.cards || []), m]; return m; };
      card(d.badge[3], d.badge[4], 128, 190, (g) => { g.fillStyle = '#f5f5f1'; g.fillRect(0, 0, 128, 190); g.fillStyle = '#c4161c'; g.fillRect(0, 0, 128, 44); g.fillStyle = '#fff'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText('VISITOR', 64, 32); g.fillStyle = '#8fb4d8'; g.fillRect(36, 54, 56, 62); g.fillStyle = '#3a2618'; g.fillRect(48, 60, 32, 16); g.fillStyle = '#ecb996'; g.fillRect(50, 68, 28, 32); g.fillStyle = '#a9c3e0'; g.fillRect(42, 100, 44, 16); g.fillStyle = '#111'; g.fillRect(52, 78, 10, 7); g.fillRect(66, 78, 10, 7); g.font = 'bold 15px sans-serif'; g.fillText('FORMER STAFF', 64, 138); g.fillStyle = '#999'; g.fillRect(16, 150, 96, 5); g.fillRect(16, 162, 70, 5); }, [d.badge[0] + 0.0035, d.badge[1], 0], 'chest').rotation.y = Math.PI / 2;
      card(d.patch.l, d.patch.w, 256, 176, (g) => { g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, 256, 176); g.strokeStyle = '#1f7a35'; g.lineWidth = 10; g.strokeRect(9, 9, 238, 158); g.fillStyle = '#1d2026'; g.font = 'bold 48px sans-serif'; g.textAlign = 'center'; g.fillText('OPEN TO', 128, 78); g.fillStyle = '#1f7a35'; g.fillText('WALKIES', 128, 134); }, [0, 0, 0], 'chest', (ge) => { const P = ge.attributes.position, q = d.patch; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const k = i * 9 + j; P.setXYZ(k, q.x + (0.5 - i / 8) * q.w, q.y[(8 - i) * 9 + j], (j / 8 - 0.5) * q.l); } ge.computeVertexNormals(); });
    }
    if (shadow) {
      this.shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide, stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp });
      const s = this.shadow = new THREE.SkinnedMesh(def.low, this.shadowMat); s.bindMode = 'detached'; s.bind(this.skel, new M4()); s.matrixAutoUpdate = s.matrixWorldAutoUpdate = false; s.frustumCulled = false; s.renderOrder = 1;
    } else this.shadow = new THREE.Group();
  }
  // flatten the skinned body onto y = const along the light direction
  updateShadow(lx = 0.35, lz = 0.25, y = 0.012) { if (this.shadowMat) this.shadow.matrixWorld.set(1, -lx, 0, lx * y, 0, 0, 0, y, 0, -lz, 1, lz * y, 0, 0, 0, 1); }
  limb(A, B, a, t, l1, l2, pole, back) {
    const dir = v4.subVectors(t, a); let dist = dir.length(); if (dist < 1e-4) { dir.set(0, -1, 0); dist = 1e-4; } else dir.multiplyScalar(1 / dist);
    const mx = (l1 + l2) * 0.998, s = dist > mx ? Math.min(1.14, dist / mx) : 1, a1 = l1 * s, a2 = l2 * s, D = clamp(dist, Math.abs(a1 - a2) + 0.012, (a1 + a2) * 0.998), c = clamp((a1 * a1 + D * D - a2 * a2) / (2 * a1 * D), -1, 1);
    const perp = v5.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (perp.lengthSq() < 1e-5) perp.set(0, -1, 0.01); perp.normalize(); const j = v6.copy(a).addScaledVector(dir, a1 * c).addScaledVector(perp, a1 * Math.sqrt(1 - c * c)), end = new V().copy(a).addScaledVector(dir, D);
    orient(A, a, j, perp, s, back); orient(B, j, end, perp, s, back); return end;
  }
  apply(p, { time = 0, wag = 3, dt = 1 / 60 } = {}) {
    const d = this.dims, n = this.n, L = this.L, A = this.A, B = d.B, g = (k, i = 0) => p[F[k] + i], arm = d.upper + d.fore;
    // where do the paws want to be?
    const pawF = ['lh', 'rh'].map((h, i) => new V(this.fr[i].x + g(h, 0) * this.Ux, g(h, 1) * A, this.fr[i].z + g(h, 2) * A)), pawR = ['lf', 'rf'].map((h, i) => new V(this.rr[i].x + g(h, 0) * this.Lx, g(h, 1) * L, this.rr[i].z + g(h, 2) * L));
    const hipY = L * g('hip', 1), shY = A * g('sh', 0), pitch = Math.asin(clamp((shY - hipY) / B, -0.97, 0.97)), arch = g('ch'), yaw = g('sh', 1); let hipX = -this.Bx + g('hip') * this.Bx;
    // short legs lean the whole body into a swipe or a kick
    const sx = hipX + Math.cos(pitch) * B; let push = 0; for (const t of pawF) if (t.y > 0.2 * A && t.x > sx) push = Math.max(push, Math.hypot(t.x - sx, t.y - shY) - (arm + d.hand * 0.55)); for (const t of pawR) if (t.y > 0.2 * L && t.x < hipX) push = Math.min(push, -(Math.hypot(t.x - hipX, t.y - hipY) - (d.thigh + d.shin + d.ankle * 0.5))); hipX += clamp(push, -0.4 * B, 0.45 * B);
    // tumble around the middle of the body; lying on the back or side settles onto the floor
    const mx = -this.Bx * 0.5, my = (hipY + shY) / 2, roll = g('roll'), flip = g('flip'), sf = Math.abs(Math.sin(flip)), cf = Math.abs(Math.cos(flip)), over = Math.acos(clamp(Math.cos(flip) * Math.cos(roll), -1, 1)), lie = smooth(0.5, 1.5, over);
    this.body.rotation.y = -g('spin'); this.tumble.position.set(mx + XO, my + g('lift') - lie * (my - (sf * (B * 0.5 + 0.2) + cf * d.lie)), 0); this.tumble.rotation.set(roll, 0, -flip); this.inner.position.set(-mx, -my, 0);
    n.pelvis.position.set(hipX, hipY, g('hip', 2) * L); n.pelvis.rotation.set(g('sh', 2), -yaw, pitch + arch * 0.5); n.chest.rotation.set(g('ch', 2), -g('ch', 1), -arch);
    const cw = pitch - arch * 0.5; n.neck.rotation.set(0, -g('nk', 1), -cw + (cw - this.th) * 0.5 + g('nk'));
    // the head aims in absolute terms, so the eyes stay on the opponent
    q1.copy(n.pelvis.quaternion).multiply(n.chest.quaternion).multiply(n.neck.quaternion).invert(); n.head.quaternion.copy(q1).multiply(q2.setFromEuler(e1.set(g('hd', 2), -g('hd', 1), g('hd'), 'YZX')));
    n.jaw.rotation.z = -clamp(g('jaw'), 0, 1.3) * d.gape;
    // blink, or stay shut after a KO
    this.blink -= dt; if (this.blink < -0.1) this.blink = 1.5 + Math.random() * 3.5; n.lids.scale.setScalar(this.ko || (this.blink < 0 && this.blink > -0.1) ? 1 : 0.001); n.eyes.scale.setScalar(1);
    // springy ears
    const spin = g('spin'), et = clamp(g('ear') * 0.55 + clamp((spin - this.lastSpin) * 4, -1, 1), -1.2, 1.2); this.lastSpin = spin; this.earV += (et - this.earX) * 90 * dt - this.earV * 9 * dt; this.earX = clamp(this.earX + this.earV * dt * 2, -1.4, 1.4); const fl = d.floppy; n.earL.rotation.set(-this.earX * 0.7 * fl, 0, this.earX * fl); n.earR.rotation.set(this.earX * 0.7 * fl, 0, this.earX * fl);
    const w = Math.sin(time * wag * 2.2) * clamp(0.14 + wag * 0.05, 0, 0.7), tu = g('tail'); if (n.tail0) { n.tail0.rotation.set(0, w * 0.6, -tu * 0.55); n.tail1.rotation.set(0, w * 0.5, -tu * 0.2); n.tail2.rotation.set(0, w * 0.6, 0); }
    const pr = g('prop'); if (n.hair) { n.hair.scale.set(1 + pr * 0.22, 1 + pr * (this.hairMax ?? 0.12), 1 + pr * 0.22); n.hair.rotation.z = -this.earX * 0.1; } if (n.speaker) n.speaker.scale.set(1 + pr * 0.3, 1 + pr * 0.3, 1 + pr * 0.25);
    if (n.keyboard) { n.keyboard.scale.setScalar(this.showKeyboard && pr > 0.2 ? 1 : 0.001); n.duck.scale.setScalar(this.showDuck && pr > 0.5 ? 1 : 0.001); }
    n.pelvis.updateMatrix(); n.chest.updateMatrix(); const PM = n.pelvis.matrix, CM = new M4().multiplyMatrices(PM, n.chest.matrix), a = new V(), t = new V(), pole = new V();
    for (let i = 0; i < 2; i++) {
      const s = i ? 'R' : 'L', k = i ? 1 : -1;
      { // foreleg: flat paw on the floor, relaxed or reaching paw in the air
        a.copy(this.sj[i]).applyMatrix4(CM); const P = pawF[i], up = smooth(0.05, 0.3, P.y / A), dx = P.x - a.x, dy = P.y - a.y, ang = Math.atan2(dx, -dy), ext = smooth(0.6, 1.0, Math.hypot(dx, dy) / (arm + d.hand)), ph = up * (ang * 0.55 * ext - 1.0 * (1 - ext)) + g('hp', i), c = Math.cos(ph), q = Math.sin(ph), out = (P.z - a.z) * 0.35 * up;
        t.set(P.x - d.handX * c - d.hand * q, P.y - d.handX * q + d.hand * c, P.z - out * 0.3); pole.set(-1, -up * 1.4 * ext, k * g('el', i) * (0.6 + up)).normalize(); const end = this.limb(n['armU' + s], n['armF' + s], a, t, d.upper, d.fore, pole, true), h = n['hand' + s]; h.position.copy(end); h.rotation.set(0, -yaw * 0.5 * up, ph);
      }
      { // hind leg: hock stays up, heel can lift, straightens out behind for a mule kick
        a.copy(this.hj[i]).applyMatrix4(PM); const P = pawR[i], up = smooth(0.05, 0.3, P.y / L), dx = P.x - a.x, dy = P.y - a.y, ang = Math.atan2(dx, -dy), ext = smooth(0.62, 0.98, Math.hypot(dx, dy) / (d.thigh + d.shin + d.ankle)), ps = up * (ang * 0.85 * ext - 0.7 * (1 - ext)) - g('fp', i), c = Math.cos(ps), q = Math.sin(ps), bk = up * clamp(-dx / L, 0, 1);
        t.set(P.x - d.footX * c - d.ankle * q, P.y - d.footX * q + d.ankle * c, P.z); pole.set(1 - bk * 0.7, -bk * 1.6, k * (g('kn', i) + 0.12)).normalize(); const end = this.limb(n['thigh' + s], n['shin' + s], a, t, d.thigh, d.shin, pole, false), h = n['foot' + s]; h.position.copy(end); h.rotation.set(0, -yaw * 0.3, ps);
      }
    }
  }
  points() {
    const n = this.n, d = this.dims, P = this.pts; n.handL.localToWorld(P.handL.set(d.handX + 0.05, -d.hand + 0.04, 0)); n.handR.localToWorld(P.handR.set(d.handX + 0.05, -d.hand + 0.04, 0)); n.footL.localToWorld(P.footL.set(d.footX + 0.03, -d.ankle + 0.04, 0)); n.footR.localToWorld(P.footR.set(d.footX + 0.03, -d.ankle + 0.04, 0));
    n.head.localToWorld(P.head.set(0.03, 0.08, 0)); n.head.localToWorld(P.mouth.set(d.mouth[0], d.mouth[1], 0)); n.chest.localToWorld(P.chest.set(d.B * 0.3, 0, 0)); n.pelvis.localToWorld(P.hips.set(0, 0, 0)); return P;
  }
  setKO(v) { this.ko = !!v; }
  tint(e, k = 1) { this.mat.emissive.set(e).multiplyScalar(k); }
  frozen(v) { if (v) this.mat.color.setRGB(0.5, 0.85, 1.3); else this.mat.color.copy(this.baseCol); }
  dispose() { this.mat.dispose(); if (this.shadowMat) this.shadowMat.dispose(); this.skel.dispose(); for (const c of this.cards || []) { c.geometry.dispose(); c.material.map.dispose(); c.material.dispose(); } }
}
export { POSE_LEN };
