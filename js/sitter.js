// Seated people: the dog show judges. Spine and head by hand, both arms by two-bone IK, a score sign or a pen in the right fist.
import * as THREE from '../vendor/three.min.js';
import { model, fighterMaterial } from './models.js';
import { orient } from './rig.js';
import { box, cyl, map, canvas, Kit, M } from './kit.js';
import { stock, own } from './stages.js';

const V = THREE.Vector3, M4 = THREE.Matrix4, m1 = new M4(), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const POLE = [-1, 1].map((k) => new V(-0.35, -1, 0.75 * k).normalize());
export const REST = { yaw: 0, nod: 0, tilt: 0, lean: 0, sway: 0, jaw: 0, smile: 0, brow: 0, lids: 0, L: [0.315, 0.812, -0.17], R: [0.315, 0.812, 0.17], Lr: [0, 0, 0], Rr: [0, 0, 0] };

export function signCard(n, trim = '#6a2a86') { // the little sign: a big number on a white card
  return map(canvas(256, 256, (g) => {
    g.fillStyle = trim; g.fillRect(0, 0, 256, 256); g.fillStyle = '#e8b848'; g.beginPath(); g.roundRect(10, 10, 236, 236, 26); g.fill(); g.fillStyle = '#fffdf6'; g.beginPath(); g.roundRect(20, 20, 216, 216, 18); g.fill();
    g.fillStyle = '#17121c'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const t = String(n); g.font = `900 ${t.length > 1 ? 168 : 206}px Arial, sans-serif`; const q = g.measureText(t), h = q.actualBoundingBoxAscent; g.fillText(t, 128 - (t.length > 1 ? 4 : 0), 128 + h / 2);
  }), { wrap: false, aniso: 4 });
}
export class Sitter {
  constructor(id, trim) {
    const def = model(id); if (!def) throw new Error('model not loaded: ' + id); const d = this.dims = def.dims; this.id = id; this.mat = fighterMaterial(); this.mat.userData.rim.value.set(0x6a5488);
    this.root = new THREE.Group(); const n = this.n = {}, bind = {}, list = [], inv = [];
    for (const k in def.bones) {
      const b = def.bones[k], o = new THREE.Bone(); n[k] = o; list.push(o); o.position.set(...b.p); if (b.to) orient(o, new V(...b.p), new V(...b.to), new V(...b.pole), 1, 0); else o.rotation.z = b.rz || 0;
      o.updateMatrix(); bind[k] = o.matrix.clone(); inv.push(bind[k].clone().invert()); if (b.parent) { o.matrix.premultiply(m1.copy(bind[b.parent]).invert()); o.matrix.decompose(o.position, o.quaternion, o.scale); n[b.parent].add(o); } else this.root.add(o); o.rotation.order = 'YZX'; o.userData.r = o.position.clone();
    }
    this.skel = new THREE.Skeleton(list, inv); const mesh = this.mesh = new THREE.SkinnedMesh(def.geo, this.mat); mesh.frustumCulled = false; mesh.bind(this.skel, new M4()); this.root.add(mesh); this.lod = [def.geo, def.low];
    this.sj = [-1, 1].map((k) => new V(d.S[0], d.S[1], d.S[2] * k).applyMatrix4(m1.copy(bind.chest).invert())); this.p = structuredClone(REST); this.blink = 1 + Math.random() * 3; this.shut = 0;
    // the sign and the pen live in the fist
    const g = d.grip, S = this.sign = new THREE.Group(), W = 0.27, q = new Kit(), m = stock(); S.position.set(...g); q.add('paint', cyl(0.0095, 0.0095, 0.155, 12), 0xb98a52, { m: M.t(0, -0.075, 0) }); q.add('paint', box(0.016, W, W, 0.007), 0x4a1c60, { m: M.t(0, 0.075 + W / 2, 0) }); S.add(q.build(m));
    this.card = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.985, W * 0.985), own(new THREE.MeshBasicMaterial({ color: 0xf4f0f6 }))); this.card.rotation.y = Math.PI / 2; this.card.position.set(0.0088, 0.075 + W / 2, 0); S.add(this.card); this.trim = trim; S.rotation.order = 'YZX'; n.handR.add(S);
    const P = this.pen = new THREE.Group(), z = new Kit(); z.add('gloss', cyl(0.0042, 0.0042, 0.13, 8), 0x1c2a6a, { m: M.t(0, -0.045, 0) }); z.add('gold', cyl(0.0012, 0.0044, 0.018, 8), 0xffffff, { m: M.t(0, -0.063, 0) }); P.add(z.build(m)); P.position.set(...g); P.rotation.set(0.25, 0, -0.35); n.handR.add(P); this.hold('pen');
  }
  hold(k) { this.sign.visible = k === 'sign'; this.pen.visible = k === 'pen'; }
  score(n) { const m = this.card.material; if (m.map) m.map.dispose(); m.map = signCard(n, this.trim); m.needsUpdate = true; }
  arm(i, s, t, rot) {
    const d = this.dims, n = this.n, a = this.sj[i].clone().applyMatrix4(this.CM), D0 = new V(...t).sub(a), len = D0.length(), D = clamp(len, Math.abs(d.upper - d.fore) + 0.01, (d.upper + d.fore) * 0.998), dir = D0.multiplyScalar(1 / (len || 1)), pole = POLE[i], perp = pole.clone().addScaledVector(dir, -pole.dot(dir)); if (perp.lengthSq() < 1e-4) perp.set(0, -1, 0.01); perp.normalize();
    const c = clamp((d.upper ** 2 + D * D - d.fore ** 2) / (2 * d.upper * D), -1, 1), j = a.clone().addScaledVector(dir, d.upper * c).addScaledVector(perp, d.upper * Math.sqrt(1 - c * c)), e = a.clone().addScaledVector(dir, D); orient(n['armU' + s], a, j, perp, 1, 0); orient(n['armF' + s], j, e, perp, 1, 0); const h = n['hand' + s]; h.position.copy(e); h.rotation.set(rot[0], rot[1], rot[2]);
  }
  // ease towards a pose; t = seconds, k = how quickly
  tick(dt, target, t, k = 7) {
    const p = this.p, a = 1 - Math.exp(-dt * k); for (const q in REST) { const v = target[q] ?? REST[q]; if (Array.isArray(v)) for (let i = 0; i < 3; i++) p[q][i] = lerp(p[q][i], v[i], a); else p[q] = lerp(p[q], v, a); }
    const n = this.n, d = this.dims, br = Math.sin(t * 1.5 + d.tall * 90) * 0.008; n.pelvis.rotation.set(p.sway * 0.4, 0, -p.lean * 0.5); n.chest.rotation.set(p.sway * 0.6, p.yaw * 0.12, -p.lean * 0.5 + br); n.neck.rotation.set(p.tilt * 0.4, p.yaw * 0.36, -p.nod * 0.4 + p.lean * 0.4); n.head.rotation.set(p.tilt * 0.6, p.yaw * 0.52, -p.nod * 0.6 + p.lean * 0.4 - br);
    n.jaw.rotation.z = -clamp(p.jaw, -0.1, 1.4) * d.gape; n.brow.position.copy(n.brow.userData.r).y += p.brow * 0.0065; for (const [q, z] of [[n.lipL, -1], [n.lipR, 1], [n.lowL, -1], [n.lowR, 1]]) { q.position.copy(q.userData.r); q.position.y += p.smile * 0.0062; q.position.z += Math.max(0, p.smile) * 0.0035 * z; q.position.x -= Math.abs(p.smile) * 0.002; }
    this.blink -= dt; if (this.blink < -0.11) this.blink = 1.6 + Math.random() * 3.6; n.lids.scale.setScalar(this.blink < 0 || p.lids > 0.6 ? 1 : 0.001); n.pelvis.updateMatrix(); n.chest.updateMatrix(); this.CM = new M4().multiplyMatrices(n.pelvis.matrix, n.chest.matrix); this.arm(0, 'L', p.L, p.Lr); this.arm(1, 'R', p.R, p.Rr);
  }
  dispose() { this.mat.dispose(); this.skel.dispose(); if (this.card.material.map) this.card.material.map.dispose(); this.card.material.dispose(); }
}
