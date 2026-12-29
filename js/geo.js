// Tiny low-poly modelling kit: flat-shaded lofts, blobs, boxes and tubes with
// per-face vertex colours, merged into one geometry per bone (one draw call each).
import * as THREE from '../vendor/three.min.js';

const V = THREE.Vector3;
const _c = new THREE.Color();
const _n = new V(), _e1 = new V(), _e2 = new V(), _m = new V();

export const M = {
  t: (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z),
  r: (x, y, z) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z)),
  s: (x, y = x, z = x) => new THREE.Matrix4().makeScale(x, y, z),
  // translate, then rotate, then scale in local space
  trs: (t, r = [0, 0, 0], s = [1, 1, 1]) => new THREE.Matrix4().compose(
    new V(...t), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new V(...s)),
};
// Atlas tiles (see tex.js): 4x4 grid
export const T = { plain: 0, fur: 1, cloth: 2, leather: 3, metal: 4, denim: 5, curly: 6, brindle: 7 };

export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.xf = null; }
  at(m) { this.xf = m; return this; }
  tri(a, b, c, col, tile = 0, ua = [0, 0], ub = [1, 0], uc = [1, 1]) {
    const P = [a, b, c].map((v) => { const q = new V(v[0], v[1], v[2]); return this.xf ? q.applyMatrix4(this.xf) : q; });
    _e1.subVectors(P[1], P[0]); _e2.subVectors(P[2], P[0]); _n.crossVectors(_e1, _e2);
    if (_n.lengthSq() < 1e-14) return;
    _n.normalize();
    _m.copy(P[0]).add(P[1]).add(P[2]).multiplyScalar(1 / 3);
    const hex = typeof col === 'function' ? col(_m.x, _m.y, _m.z, _n.x, _n.y, _n.z) : col;
    _c.set(hex);
    const tx = (tile % 4) / 4, ty = 1 - (Math.floor(tile / 4) + 1) / 4;
    const uv = [ua, ub, uc];
    for (let i = 0; i < 3; i++) {
      this.p.push(P[i].x, P[i].y, P[i].z); this.n.push(_n.x, _n.y, _n.z); this.c.push(_c.r, _c.g, _c.b);
      this.u.push(tx + (0.02 + 0.96 * uv[i][0]) / 4, ty + (0.02 + 0.96 * uv[i][1]) / 4);
    }
  }
  quad(a, b, c, d, col, tile = 0) {
    // one colour per quad keeps the chunky look
    let k = col;
    if (typeof col === 'function') {
      const q = [a, b, c, d].map((v) => { const w = new V(v[0], v[1], v[2]); return this.xf ? w.applyMatrix4(this.xf) : w; });
      const mid = q[0].clone().add(q[1]).add(q[2]).add(q[3]).multiplyScalar(0.25);
      const nn = q[2].clone().sub(q[0]).cross(q[3].clone().sub(q[1])).normalize();
      k = col(mid.x, mid.y, mid.z, nn.x, nn.y, nn.z);
    }
    this.tri(a, b, c, k, tile, [0, 0], [1, 0], [1, 1]);
    this.tri(a, c, d, k, tile, [0, 0], [1, 1], [0, 1]);
  }
  // rings: [y, rx, rz, cx=0, cz=0] from bottom to top (or top to bottom)
  loft(rings, col, { n = 8, tile = 0, cap = true, ph = 0.5 } = {}) {
    if (rings[0][0] > rings[rings.length - 1][0]) rings = [...rings].reverse();
    const ring = (r) => Array.from({ length: n }, (_, i) => {
      const a = ((i + ph) / n) * Math.PI * 2;
      return [Math.cos(a) * r[1] + (r[3] || 0), r[0], -Math.sin(a) * r[2] + (r[4] || 0)];
    });
    const R = rings.map(ring);
    for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.quad(R[k][i], R[k][j], R[k + 1][j], R[k + 1][i], col, tile);
    }
    if (cap) {
      const b = R[0], t = R[R.length - 1], r0 = rings[0], r1 = rings[rings.length - 1];
      const cb = [r0[3] || 0, r0[0], r0[4] || 0], ct = [r1[3] || 0, r1[0], r1[4] || 0];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        this.tri(b[j], b[i], cb, col, tile); this.tri(t[i], t[j], ct, col, tile);
      }
    }
    return this;
  }
  ball(x, y, z, rx, ry, rz, col, { n = 8, k = 5, tile = 0 } = {}) {
    const rings = [];
    for (let i = 0; i <= k; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / k, c = Math.max(0.001, Math.cos(a));
      rings.push([y + Math.sin(a) * ry, rx * c, rz * c, x, z]);
    }
    return this.loft(rings, col, { n, tile, cap: false });
  }
  box(x, y, z, w, h, d, col, { tile = 0, taper = 1 } = {}) {
    const a = w / 2, b = h / 2, c = d / 2, t = taper;
    const p = [[-a, -b, -c], [a, -b, -c], [a, -b, c], [-a, -b, c], [-a * t, b, -c * t], [a * t, b, -c * t], [a * t, b, c * t], [-a * t, b, c * t]]
      .map((v) => [v[0] + x, v[1] + y, v[2] + z]);
    this.quad(p[3], p[2], p[6], p[7], col, tile); this.quad(p[1], p[0], p[4], p[5], col, tile);
    this.quad(p[2], p[1], p[5], p[6], col, tile); this.quad(p[0], p[3], p[7], p[4], col, tile);
    this.quad(p[7], p[6], p[5], p[4], col, tile); this.quad(p[0], p[1], p[2], p[3], col, tile);
    return this;
  }
  // tube through points with radii
  tube(pts, rad, col, { n = 6, tile = 0 } = {}) {
    const R = [];
    const vs = pts.map((p) => new V(...p));
    let up = new V(0, 0, 1);
    for (let i = 0; i < vs.length; i++) {
      const d = vs[Math.min(i + 1, vs.length - 1)].clone().sub(vs[Math.max(i - 1, 0)]).normalize();
      if (Math.abs(d.dot(up)) > 0.95) up = new V(1, 0, 0);
      const s = new V().crossVectors(d, up).normalize(), w = new V().crossVectors(s, d);
      const r = Array.isArray(rad) ? rad[i] : rad;
      R.push(Array.from({ length: n }, (_, k) => {
        const a = (k / n) * Math.PI * 2;
        const q = vs[i].clone().addScaledVector(s, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r);
        return [q.x, q.y, q.z];
      }));
    }
    for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n; this.quad(R[k][j], R[k][i], R[k + 1][i], R[k + 1][j], col, tile);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.tri(R[0][i], R[0][j], pts[0], col, tile);
      const L = R.length - 1; this.tri(R[L][j], R[L][i], pts[L], col, tile);
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    return g;
  }
}
