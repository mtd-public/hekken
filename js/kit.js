// Scenery kit: smooth geometry merged per material, and textures painted at load time.
import * as THREE from '../vendor/three.min.js';
import { rng, canvas, retro, wet } from './tex.js';

const V = THREE.Vector3, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const M = {
  t: (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z),
  trs: (t, r = [0, 0, 0], s = [1, 1, 1]) => new THREE.Matrix4().compose(new V(...t), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new V(...s)),
};
export const mix = (a, b, t) => { const f = (s) => ((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * clamp(t); return (f(16) << 16) | (f(8) << 8) | (f(0) | 0); };

// --- shapes ---------------------------------------------------------------------
export const box = (w, h, d, r = 0.02) => { // bevelled edges catch the light
  const g = new THREE.BoxGeometry(2, 2, 2, 3, 3, 3), P = g.attributes.position, N = g.attributes.normal, H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H.map((x) => x * 0.98));
  for (let i = 0; i < P.count; i++) { const c = [P.getX(i), P.getY(i), P.getZ(i)], p = c.map((v, k) => { const a = Math.abs(v); return Math.sign(v) * (a > 0.75 ? H[k] : H[k] - r); }), q = p.map((v, k) => clamp(v, r - H[k], H[k] - r)), n = p.map((v, k) => v - q[k]), l = Math.hypot(...n) || 1; P.setXYZ(i, ...q.map((v, k) => v + (n[k] / l) * r)); N.setXYZ(i, ...n.map((v) => v / l)); }
  return g;
};
export const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), n);
export const cyl = (r0, r1, h, n = 20) => new THREE.CylinderGeometry(r1, r0, h, n, 1).translate(0, h / 2, 0);
export const ball = (rx, ry = rx, rz = rx, n = 20) => { const g = new THREE.SphereGeometry(1, n, Math.max(6, (n * 0.6) | 0)); g.scale(rx, ry, rz); g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const v = new V(P.getX(i) / rx ** 2, P.getY(i) / ry ** 2, P.getZ(i) / rz ** 2).normalize(); N.setXYZ(i, v.x, v.y, v.z); } return g; };
export const plane = (w, h, sw = 1, sh = 1) => new THREE.PlaneGeometry(w, h, sw, sh);
export function limb(pts, rad, { n = 10, seg = 5 } = {}) { // a smooth tube with changing thickness
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), K = (pts.length - 1) * seg, fr = c.computeFrenetFrames(K), g = new THREE.BufferGeometry(), p = [], nn = [], u = [], ix = [];
  for (let i = 0; i <= K; i++) { const t = i / K, q = c.getPoint(t), f = t * (pts.length - 1), k = Math.min(pts.length - 2, f | 0), r = Array.isArray(rad) ? rad[k] + (rad[k + 1] - rad[k]) * (f - k) : rad; for (let j = 0; j <= n; j++) { const a = (j / n) * Math.PI * 2, d = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a)); p.push(q.x + d.x * r, q.y + d.y * r, q.z + d.z * r); nn.push(d.x, d.y, d.z); u.push((j / n) * 2, t * pts.length); } }
  for (let i = 0; i < K; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
}
export function grid(nu, nv, f) { // f(u, v) -> [x, y, z, tu, tv]; normals worked out
  const g = new THREE.BufferGeometry(), p = [], u = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); p.push(q[0], q[1], q[2]); u.push(q[3] ?? i / nu, q[4] ?? j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// swept temple roof with lifted corners; y = 0 at the eaves
export const roof = (eave, top, h, lift = 0.5, sag = 1.7, tile = 1.4) => [0, 1, 2, 3].map((s) => grid(14, 7, (u, v) => { const a = u * 2 - 1, w = eave + (top - eave) * v, y = h * v ** sag + lift * a ** 4 * (1 - v) ** 2, x = a * w, z = w, c = [[x, z], [z, -x], [-x, -z], [-z, x]][s]; return [c[0], y, c[1], x / tile, v * (eave - top) / tile * 1.2]; }));

export class Kit {
  constructor() { this.s = {}; this.m = null; }
  at(m) { this.m = m || null; return this; }
  // col: hex, or f(x, y, z, nx, ny, nz) -> hex in the group's space. tile: project the texture at this many metres per repeat
  add(slot, geo, col = 0xffffff, { m = null, tile = 0 } = {}) {
    if (Array.isArray(geo)) { for (const g of geo) this.add(slot, g, col, { m, tile }); return this; }
    const S = (this.s[slot] ||= { p: [], n: [], u: [], c: [], i: [] }), P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, base = S.p.length / 3, a = new V(), b = new V(), X = m && this.m ? this.m.clone().multiply(m) : m || this.m, NM = X && new THREE.Matrix3().getNormalMatrix(X), nm = m && new THREE.Matrix3().getNormalMatrix(m), k = new THREE.Color(), q = new V(), w = new V();
    for (let i = 0; i < P.count; i++) {
      a.fromBufferAttribute(P, i); b.fromBufferAttribute(N, i); if (tile) { q.copy(a); w.copy(b); if (m) { q.applyMatrix4(m); w.applyMatrix3(nm); } const ax = Math.abs(w.x), ay = Math.abs(w.y), az = Math.abs(w.z); S.u.push((ax > ay && ax > az ? q.z : q.x) / tile, (ay >= ax && ay >= az ? q.z : q.y) / tile); } else S.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
      if (X) { a.applyMatrix4(X); b.applyMatrix3(NM).normalize(); } S.p.push(a.x, a.y, a.z); S.n.push(b.x, b.y, b.z); k.set(typeof col === 'function' ? col(a.x, a.y, a.z, b.x, b.y, b.z) : col); S.c.push(k.r, k.g, k.b);
    }
    const ix = geo.index; if (ix) for (let i = 0; i < ix.count; i++) S.i.push(base + ix.getX(i)); else for (let i = 0; i < P.count; i++) S.i.push(base + i); if (X && X.determinant() < 0) { const I = S.i, n0 = I.length - (ix ? ix.count : P.count); for (let i = n0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } } geo.dispose(); return this;
  }
  build(mats, { ground = 0 } = {}) { // ground: darken towards the floor over this height
    const G = new THREE.Group(); for (const s in this.s) { const S = this.s[s], g = new THREE.BufferGeometry(); if (ground) for (let i = 0; i < S.p.length; i += 3) { const k = 0.55 + 0.45 * clamp(S.p[i + 1] / ground) ** 0.6; S.c[i] *= k; S.c[i + 1] *= k; S.c[i + 2] *= k; } for (const [k, n, a] of [['position', 3, S.p], ['normal', 3, S.n], ['uv', 2, S.u], ['color', 3, S.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(S.i); G.add(new THREE.Mesh(g, mats[s])); } return G;
  }
}

// --- textures -------------------------------------------------------------------
const cache = new Map(); export const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
// tileable cloud noise, 0..1
export const noise = (n, cells, seed, oct = 4) => once(`n${n},${cells},${seed},${oct}`, () => { const o = new Float32Array(n * n); let amp = 1, sum = 0; for (let k = 0; k < oct; k++) { const c = cells << k, r = rng(seed * 31 + k * 7 + 1), g = Float32Array.from({ length: c * c }, r); for (let y = 0; y < n; y++) { const fy = (y / n) * c, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = (y0 % c) * c, b = ((y0 + 1) % c) * c; for (let x = 0; x < n; x++) { const fx = (x / n) * c, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), i = x0 % c, j = (x0 + 1) % c, p = g[a + i] + (g[a + j] - g[a + i]) * sx, q = g[b + i] + (g[b + j] - g[b + i]) * sx; o[y * n + x] += (p + (q - p) * sy) * amp; } } sum += amp; amp *= 0.55; } for (let i = 0; i < o.length; i++) o[i] /= sum; return o; });
const grey = (n, cells, seed, oct, lo, hi) => once(`g${[n, cells, seed, oct, lo, hi]}`, () => canvas(n, n, (g) => { const a = noise(n, cells, seed, oct), im = g.createImageData(n, n); for (let i = 0; i < a.length; i++) { const v = clamp((a[i] - 0.5) * 2.2 + 0.5) * (hi - lo) + lo; im.data.set([v, v, v, 255], i * 4); } g.putImageData(im, 0, 0); }));
// lay noise over whatever is painted
export function weather(g, w, h, { cells = 6, seed = 1, oct = 5, lo = 150, hi = 255, mode = 'multiply', n = 256, a = 1 } = {}) { g.save(); g.globalCompositeOperation = mode; g.globalAlpha = a; g.fillStyle = g.createPattern(grey(n, cells, seed, oct, lo, hi), 'repeat'); g.fillRect(0, 0, w, h); g.restore(); }
export function map(c, { repeat = [1, 1], wrap = true, aniso = 8, clampY = false } = {}) { const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (clampY) t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(...repeat); t.anisotropy = aniso; t.userData.keep = true; return t; }
// soft ellipse of light (canvas filters are missing on iPad)
export function glow(g, x, y, rx, ry, rot, rgb, a = 1) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.45, `rgba(${rgb},${a * 0.55})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); }
// height canvas (grey) -> normal map
export function relief(c, k = 2, o) { const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255; return map(canvas(w, h, (g) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x - 1, y) - H(x + 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k, l = 127 / Math.hypot(dx, dy, 1); im.data.set([128 + dx * l, 128 + dy * l, 128 + l, 255], (y * w + x) * 4); } g.putImageData(im, 0, 0); }), o); }

// --- materials --------------------------------------------------------------------
export const phong = (o = {}) => retro(new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x222222, shininess: 24, ...o }));
export const lam = (o = {}) => retro(new THREE.MeshLambertMaterial({ vertexColors: true, ...o }));
export const flat = (o = {}) => retro(new THREE.MeshBasicMaterial({ vertexColors: true, ...o }));
// painted reflections for chrome and gold
export const shiny = (kind) => retro(new THREE.MeshMatcapMaterial({ vertexColors: true, matcap: once('mc' + kind, () => { const C = { chrome: ['#f6fbff', '#9fb4c2', '#3c4a56', '#d6e4ea', '#8a9aa6'], gold: ['#fff6cc', '#f0bc48', '#6a3c10', '#ffd98a', '#a86a1c'] }[kind]; const t = map(canvas(256, 256, (g) => { const b = g.createLinearGradient(0, 0, 0, 256); b.addColorStop(0, C[0]); b.addColorStop(0.36, C[1]); b.addColorStop(0.5, C[2]); b.addColorStop(0.56, C[4]); b.addColorStop(0.8, C[3]); b.addColorStop(1, C[4]); g.fillStyle = b; g.fillRect(0, 0, 256, 256); glow(g, 88, 62, 52, 26, -0.6, '255,255,255', 1); glow(g, 200, 124, 18, 64, 0.2, '255,255,255', 0.8); const v = g.createRadialGradient(128, 128, 84, 128, 128, 128); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, kind === 'gold' ? 'rgba(70,24,0,.75)' : 'rgba(10,20,30,.6)'); g.fillStyle = v; g.fillRect(0, 0, 256, 256); }), { wrap: false }); return t; }) }));

// Freeze a posed fighter into a light static mesh (statues): vertices are merged on a fine grid
export function freeze(rig, cell = 0.02) {
  const m = rig.mesh, P = m.geometry.attributes.position, X = m.geometry.index, id = new Map(), at = new Uint32Array(P.count), p = [], n = [], ix = [], v = new V(); rig.root.updateMatrixWorld(true); rig.skel.update();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); m.applyBoneTransform(i, v); const k = Math.round(v.x / cell) + ',' + Math.round(v.y / cell) + ',' + Math.round(v.z / cell); let j = id.get(k); if (j === undefined) { id.set(k, j = n.length); p.push(0, 0, 0); n.push(0); } p[j * 3] += v.x; p[j * 3 + 1] += v.y; p[j * 3 + 2] += v.z; n[j]++; at[i] = j; }
  for (let i = 0; i < p.length; i++) p[i] /= n[(i / 3) | 0]; for (let i = 0; i < X.count; i += 3) { const a = at[X.getX(i)], b = at[X.getX(i + 1)], c = at[X.getX(i + 2)]; if (a !== b && b !== c && a !== c) ix.push(a, b, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

// soft dark patch under a prop
export function contact(r, a = 0.5, sx = 1, sz = 1) { const t = once('blob', () => map(canvas(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 8, 64, 64, 63); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(0.45, 'rgba(0,0,0,.62)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }), { wrap: false })); const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2 * sx, r * 2 * sz), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: a, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.006; return m; }

// the rubber duck: debugging tool, projectile, landmark. Faces +x, about one unit tall
export function duck(k, s = 1, m = null) {
  const at = (t, r) => { const q = M.trs(t.map((v) => v * s), r); return m ? m.clone().multiply(q) : q; }, Y = 0xffd21a, put = (g, c, t, r) => k.add('gloss', g.scale(s, s, s), c, { m: at(t, r) });
  put(ball(0.27, 0.18, 0.2, 28), Y, [0, 0.17, 0]); put(ball(0.13, 0.1, 0.12, 18), Y, [-0.2, 0.24, 0], [0, 0, -0.7]); put(ball(0.075, 0.07, 0.06, 12), Y, [-0.3, 0.33, 0], [0, 0, -0.7]); put(ball(0.15, 0.145, 0.14, 26), Y, [0.13, 0.43, 0]); put(ball(0.12, 0.1, 0.12, 16), Y, [0.1, 0.31, 0]);
  for (const e of [-1, 1]) { put(ball(0.15, 0.09, 0.05, 18), 0xffc400, [-0.03, 0.21, 0.175 * e], [0.25 * e, 0, 0.15]); put(ball(0.028, 0.036, 0.02, 12), 0x140c06, [0.235, 0.48, 0.085 * e], [0, -0.7 * e, 0]); put(ball(0.009, 0.01, 0.008, 8), 0xffffff, [0.253, 0.493, 0.085 * e]); }
  put(ball(0.1, 0.024, 0.085, 16), 0xff7a1a, [0.285, 0.418, 0], [0, 0, 0.12]); put(ball(0.075, 0.02, 0.07, 14), 0xe85f10, [0.27, 0.398, 0], [0, 0, -0.2]);
}
export { clamp, rng, canvas, wet };
export const drop = (...k) => { for (const q of k) { const T = cache.get(q); cache.delete(q); for (const t of Object.values(T || {}).flat()) if (t && t.isTexture) t.dispose(); } };

// Scenery wraps right around the arena but the camera sees about a sixth of it. Cut every big mesh into wedges so
// the rest is skipped. The original object stays as the parent, so hiding or moving it still works.
export function wedges(root, n = 10, min = 2400) {
  const list = []; root.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.frustumCulled && !Array.isArray(o.material) && !o.geometry.groups.length) list.push(o); });
  for (const o of list) {
    const g = o.geometry, P = g.attributes.position, T = (g.index ? g.index.count : P.count) / 3; if (T < min) continue; g.computeBoundingSphere(); if (g.boundingSphere.radius < 4) continue;
    const id = (i) => (g.index ? g.index.getX(i) : i), out = Array.from({ length: n }, () => ({ i: [], a: [1e9, 1e9, 1e9], b: [-1e9, -1e9, -1e9] })); o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements;
    for (let t = 0; t < T; t++) { const a = id(t * 3), b = id(t * 3 + 1), c = id(t * 3 + 2), x = (P.getX(a) + P.getX(b) + P.getX(c)) / 3, y = (P.getY(a) + P.getY(b) + P.getY(c)) / 3, z = (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3, k = out[Math.min(n - 1, Math.floor((Math.atan2(e[2] * x + e[6] * y + e[10] * z + e[14], e[0] * x + e[4] * y + e[8] * z + e[12]) / 6.2832 + 0.5) * n))]; k.i.push(a, b, c); for (const v of [a, b, c]) { const q = [P.getX(v), P.getY(v), P.getZ(v)]; for (let d = 0; d < 3; d++) { if (q[d] < k.a[d]) k.a[d] = q[d]; if (q[d] > k.b[d]) k.b[d] = q[d]; } } }
    if (out.filter((k) => k.i.length).length < 3) continue;
    for (const k of out) { if (!k.i.length) continue; const h = new THREE.BufferGeometry(); for (const a in g.attributes) h.setAttribute(a, g.attributes[a]); h.setIndex(k.i); const A = new THREE.Vector3(...k.a), B = new THREE.Vector3(...k.b); h.boundingSphere = new THREE.Sphere(A.clone().add(B).multiplyScalar(0.5), A.distanceTo(B) / 2 + 0.05); const m = new THREE.Mesh(h, o.material); m.renderOrder = o.renderOrder; m.layers.mask = o.layers.mask; m.matrixAutoUpdate = false; m.matrixWorldNeedsUpdate = true; m.onBeforeRender = o.onBeforeRender; o.add(m); }
    o.geometry = new THREE.BufferGeometry(); o.geometry.setAttribute('position', new THREE.Float32BufferAttribute([], 3)); o.geometry.boundingSphere = new THREE.Sphere(); g.userData.split = 1;
  }
}
