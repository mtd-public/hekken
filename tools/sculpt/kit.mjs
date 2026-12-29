// Offline sculpting kit. Bodies are signed-distance volumes (muscle and bone blobs blended
// together), meshed with surface nets, then given skin weights, coat colour and baked occlusion.
// Runs in node only; the game loads the finished files in models/.
const { abs, min, max, sqrt, hypot, exp, sin, cos, floor, PI } = Math;
export const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
export const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const smin = (a, b, k) => { if (k <= 0) return min(a, b); const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export const mixc = (a, b, t) => { if (typeof a === 'number') a = rgb(a); if (typeof b === 'number') b = rgb(b); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
export const mul = (a, k) => { if (typeof a === 'number') a = rgb(a); return [a[0] * k, a[1] * k, a[2] * k]; };

// --- noise -----------------------------------------------------------------------
const H = (x, y, z) => { let n = (x * 374761393 + y * 668265263 + z * 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
export const noise = (x, y, z) => { const X = floor(x), Y = floor(y), Z = floor(z); let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const L = lerp; return L(L(L(H(X, Y, Z), H(X + 1, Y, Z), u), L(H(X, Y + 1, Z), H(X + 1, Y + 1, Z), u), v), L(L(H(X, Y, Z + 1), H(X + 1, Y, Z + 1), u), L(H(X, Y + 1, Z + 1), H(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1; };
export const fbm = (x, y, z) => noise(x, y, z) * 0.55 + noise(x * 2.1 + 7, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 3, z * 4.3) * 0.15;

// distance to the nearest of a jittered set of points: tight round curls
export const worley = (x, y, z) => { const X = floor(x), Y = floor(y), Z = floor(z); let m = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const a = X + i, b = Y + j, c = Z + k, dx = a + H(a, b, c) - x, dy = b + H(a + 57, b, c) - y, dz = c + H(a, b + 91, c) - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } return sqrt(m); };

// --- primitives --------------------------------------------------------------------
// every primitive: { d(x,y,z), bs:[x,y,z,r], k: blend radius, tag: bone(s), m: paint group }
const rotm = (r) => { const [a, b, c] = r, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c); return [cb * cc, sa * sb * cc - ca * sc, ca * sb * cc + sa * sc, cb * sc, sa * sb * sc + ca * cc, ca * sb * sc - sa * cc, -sb, sa * cb, ca * cb]; }; // Rz*Ry*Rx
export function ell(c, r, o = {}) {
  const R = o.rot ? rotm(o.rot) : null, [cx, cy, cz] = c, [a, b, e] = r;
  return { k: 0.03, ...o, bs: [cx, cy, cz, max(a, b, e)], d: (x, y, z) => { x -= cx; y -= cy; z -= cz; if (R) { const X = R[0] * x + R[3] * y + R[6] * z, Y = R[1] * x + R[4] * y + R[7] * z, Z = R[2] * x + R[5] * y + R[8] * z; x = X; y = Y; z = Z; } const k1 = hypot(x / a, y / b, z / e), k2 = hypot(x / (a * a), y / (b * b), z / (e * e)); return k2 < 1e-9 ? -min(a, b, e) : (k1 * (k1 - 1)) / k2; } };
}
export function cone(a, b, r1, r2, o = {}) {
  const f = o.fz || 1, [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = (b[2] - az) / f, l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return { k: 0.03, ...o, bs: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + max(r1, r2) * max(1, f)], d: (x, y, z) => {
    const px = x - ax, py = y - ay, pz = (z - az) / f, yy = px * bx + py * by + pz * bz, zz = yy - l2, qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy, x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2, k = Math.sign(rr) * rr * rr * x2; let d;
    if (Math.sign(zz) * a2 * z2 > k) d = sqrt(x2 + z2) * il2 - r2; else if (Math.sign(yy) * a2 * y2 < k) d = sqrt(x2 + y2) * il2 - r1; else d = (sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1; return d * min(1, f);
  } };
}
// flat rounded triangle (prick ear): base centre, tip, half width at base, thickness, normal yaw
export function flap(base, tip, wBase, wTip, th, o = {}) {
  const ax = [tip[0] - base[0], tip[1] - base[1], tip[2] - base[2]], L = hypot(...ax); ax[0] /= L; ax[1] /= L; ax[2] /= L; const f = o.face || [1, 0, 0], dt = f[0] * ax[0] + f[1] * ax[1] + f[2] * ax[2], n = [f[0] - ax[0] * dt, f[1] - ax[1] * dt, f[2] - ax[2] * dt], nl = hypot(...n); n[0] /= nl; n[1] /= nl; n[2] /= nl; const s = [n[1] * ax[2] - n[2] * ax[1], n[2] * ax[0] - n[0] * ax[2], n[0] * ax[1] - n[1] * ax[0]], cup = o.cup || 0, bulge = o.bulge ?? 0.12, sk = o.sk || 1; // sk > 1 puts the widest part nearer the tip
  return { k: 0.012, ...o, bs: [(base[0] + tip[0]) / 2, (base[1] + tip[1]) / 2, (base[2] + tip[2]) / 2, L / 2 + max(wBase, wTip) * (1 + max(0, bulge)) + 0.02], local: (x, y, z) => { x -= base[0]; y -= base[1]; z -= base[2]; return [x * ax[0] + y * ax[1] + z * ax[2], x * s[0] + y * s[1] + z * s[2], x * n[0] + y * n[1] + z * n[2]]; }, d: (x, y, z) => {
    x -= base[0]; y -= base[1]; z -= base[2]; const u = x * ax[0] + y * ax[1] + z * ax[2], v = x * s[0] + y * s[1] + z * s[2], t = clamp(u / L), w = lerp(wBase, wTip, t) + bulge * wBase * sin(t ** sk * PI); let q = x * n[0] + y * n[1] + z * n[2]; q += cup * (w * w - v * v) * (v * v < w * w ? 1 : 0) / max(w, 1e-3) - (o.bend || 0) * t * t; const dv = max(abs(v) - w, 0), du = max(-u, u - L, 0); return hypot(dv, du, max(abs(q) - th * 0.35, 0)) - th * (1 - 0.45 * t); } };
}
export const mirror = (f) => [f(-1, 'L'), f(1, 'R')].flat();

export class Sculpt {
  constructor() { this.prims = []; this.cuts = []; this.disp = null; this.w = 0.022; }
  add(...p) { this.prims.push(...p.flat()); return this; }
  cut(...p) { this.cuts.push(...p.flat()); return this; }
  d(x, y, z) { const d = this.base(x, y, z); return this.disp && d < 0.09 ? d - this.disp(x, y, z, d) : d; }
  base(x, y, z) {
    let d = 9; for (const p of this.prims) { const b = p.bs, far = hypot(x - b[0], y - b[1], z - b[2]) - b[3]; if (far > d + p.k + 0.02) continue; d = smin(d, p.d(x, y, z), p.k); }
    for (const p of this.cuts) { const b = p.bs; if (hypot(x - b[0], y - b[1], z - b[2]) - b[3] > 0.1) continue; d = smax(d, -p.d(x, y, z), p.k); }
    return d;
  }
  // which volumes own this point: softmax over primitive distances
  owners(x, y, z) { let dm = 9; const l = []; for (const p of this.prims) { const b = p.bs; if (hypot(x - b[0], y - b[1], z - b[2]) - b[3] > dm + 0.12) continue; const d = p.d(x, y, z); if (d < dm) dm = d; l.push([p, d]); } return l.filter((q) => q[1] < dm + 0.11).map(([p, d]) => [p, exp(-(d - dm) / (p.soft ?? this.w))]); }
}
export const grad = (f, x, y, z, e = 0.002) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };

// --- surface nets -------------------------------------------------------------------
export function mesh(f, lo, hi, h, keep) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, S = new Float32Array(nx * ny * nz).fill(NaN), id = (i, j, k) => (i * ny + j) * nz + k;
  const P = (i, a) => lo[a] + i * h; const val = (i, j, k) => { const q = id(i, j, k); let v = S[q]; if (v !== v) v = S[q] = f(P(i, 0), P(j, 1), P(k, 2)); return v; };
  const vi = new Int32Array(nx * ny * nz).fill(-1), V = [], cells = [], B = 6, R = B * h * 0.87 * 1.5 + 0.012;
  for (let a = 0; a < nx - 1; a += B) for (let b = 0; b < ny - 1; b += B) for (let c = 0; c < nz - 1; c += B) {
    if (abs(f(P(a + B / 2, 0), P(b + B / 2, 1), P(c + B / 2, 2))) > R) continue;
    for (let i = a; i < min(a + B, nx - 1); i++) for (let j = b; j < min(b + B, ny - 1); j++) for (let k = c; k < min(c + B, nz - 1); k++) {
      const v = []; let s = 0; for (let q = 0; q < 8; q++) { const t = val(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)); v.push(t); if (t < 0) s++; } if (s === 0 || s === 8) continue;
      let x = 0, y = 0, z = 0, n = 0; for (let q = 0; q < 8; q++) for (const ax of [1, 2, 4]) if (!(q & ax)) { const A = v[q], C = v[q | ax]; if (A < 0 !== C < 0) { const t = A / (A - C); x += (q & 1) + (ax === 1 ? t : 0); y += ((q >> 1) & 1) + (ax === 2 ? t : 0); z += (q >> 2) + (ax === 4 ? t : 0); n++; } }
      let X = P(i + x / n, 0), Y = P(j + y / n, 1), Z = P(k + z / n, 2); for (let t = 0; t < 2; t++) { const d = f(X, Y, Z), g = grad(f, X, Y, Z, h * 0.3), m = clamp(d, -h * 0.4, h * 0.4); X -= g[0] * m * 0.8; Y -= g[1] * m * 0.8; Z -= g[2] * m * 0.8; }
      if (keep && !keep(X, Y, Z)) continue; vi[id(i, j, k)] = V.length; V.push([X, Y, Z]); cells.push([i, j, k]);
    }
  }
  const T = []; const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; const D = (p, q) => (V[p][0] - V[q][0]) ** 2 + (V[p][1] - V[q][1]) ** 2 + (V[p][2] - V[q][2]) ** 2; const t = D(a, c) < D(b, d) ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]; for (const q of t) T.push(fl ? q : [q[0], q[2], q[1]]); };
  for (const [i, j, k] of cells) { const v0 = val(i, j, k) < 0;
    if (j > 0 && k > 0 && v0 !== val(i + 1, j, k) < 0) quad(vi[id(i, j, k)], vi[id(i, j - 1, k)], vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], v0);
    if (i > 0 && k > 0 && v0 !== val(i, j + 1, k) < 0) quad(vi[id(i, j, k)], vi[id(i, j, k - 1)], vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], v0);
    if (i > 0 && j > 0 && v0 !== val(i, j, k + 1) < 0) quad(vi[id(i, j, k)], vi[id(i - 1, j, k)], vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], v0); }
  return { V, T };
}

// --- parametric bits (eyes, claws, buckles) -------------------------------------------
export function lathe(rows, n = 14) { // rows: [y, radius]; returns V,T around +y
  const V = [], T = []; for (const [y, r, sx = 1, sz = 1] of rows) for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; V.push([cos(a) * r * sx, y, sin(a) * r * sz]); }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n), c = b + n, d = a + n; T.push([a, c, b], [a, d, c]); } return { V, T };
}
export const ballMesh = (n = 14, k = 10) => lathe(Array.from({ length: k + 1 }, (_, i) => { const a = -PI / 2 + (PI * i) / k; return [sin(a), max(1e-4, cos(a))]; }), n);
export function boxMesh(b = 0.12) { const V = [], T = []; const q = 1 - b; for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) { const o = V.length; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) V.push([0, 1, 2].map((i) => n[i] + u[i] * a * q + v[i] * c * q)); T.push([o, o + 1, o + 2], [o, o + 2, o + 3]); } return { V, T, flat: 1 }; }

// round tube along a list of points
export function tube(pts, r, n = 7, closed = false) {
  const V = [], T = [], N = pts.length; let up = [0, 0.31, 0.95]; for (let i = 0; i < N; i++) { const a = pts[closed ? (i + N - 1) % N : max(0, i - 1)], b = pts[closed ? (i + 1) % N : min(N - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...t) || 1; t.forEach((_, k) => (t[k] /= l)); let s = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const sl = hypot(...s) || 1; s = s.map((v) => v / sl); const u = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]]; up = u; const R = typeof r === 'function' ? r(i / (N - 1)) : r, [ra, rb] = Array.isArray(R) ? R : [R, R]; for (let k = 0; k < n; k++) { const q = (k / n) * PI * 2; V.push([0, 1, 2].map((j) => pts[i][j] + s[j] * cos(q) * ra + u[j] * sin(q) * rb)); } }
  for (let i = 0; i < (closed ? N : N - 1); i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + ((k + 1) % n), c = ((i + 1) % N) * n + ((k + 1) % n), d = ((i + 1) % N) * n + k; T.push([a, b, c], [a, c, d]); } return { V, T };
}

// --- assembling one character ------------------------------------------------------------
export class Model {
  constructor(id, dims, bones) { this.id = id; this.dims = dims; this.bones = bones; this.names = Object.keys(bones); this.P = []; this.N = []; this.C = []; this.I = []; this.W = []; this.X = []; this.log = []; }
  bi(n) { const i = this.names.indexOf(n); if (i < 0) throw new Error('no bone ' + n); return i; }
  push(V, T, nrm, col, wts) { const o = this.P.length / 3; V.forEach((v, i) => { this.P.push(...v); this.N.push(...nrm[i]); this.C.push(...col[i].map((x) => clamp(Math.round(x), 0, 255))); const w = Object.entries(wts[i]).filter((q) => q[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((a, b) => a + b[1], 0); for (let k = 0; k < 4; k++) { this.I.push(w[k] ? this.bi(w[k][0]) : 0); this.W.push(w[k] ? w[k][1] / s : 0); } }); for (const t of T) this.X.push(o + t[0], o + t[1], o + t[2]); }
  // sculpted layer. o: { f, lo, hi, h, keep, weights(x,y,z), paint(x,y,z,nx,ny,nz) -> [r,g,b,detail], ao }
  layer(name, o) {
    const { V, T } = mesh(o.f, o.lo, o.hi, o.h, o.keep); const e = o.ne || max(0.002, o.h * 0.45), aof = o.ao || o.f; const nr = V.map((v) => grad(o.f, ...v, e));
    const col = V.map((v, i) => { const n = nr[i]; let a = 0; for (const [s, w] of [[0.012, 0.5], [0.03, 0.34], [0.07, 0.24], [0.14, 0.14]]) a += (max(0, s - aof(v[0] + n[0] * s, v[1] + n[1] * s, v[2] + n[2] * s)) / s) * w; const k = 1 - clamp(a * (o.aoK ?? 0.72), 0, 0.72); const c = o.paint(v[0], v[1], v[2], n[0], n[1], n[2]); return [c[0] * k, c[1] * k, c[2] * k, (c[3] ?? 0) * 255]; });
    const wt = V.map((v) => o.weights(...v)); if (o.sink) V.forEach((v, i) => { const k = o.sink(...v); if (k > 0) for (let a = 0; a < 3; a++) v[a] -= nr[i][a] * k; }); this.push(V, T, nr, col, wt); this.log.push(`${name} ${V.length}v`); return this;
  }
  // rigid bit: unit mesh placed with translate/rotate/scale
  bit({ V, T, flat }, { at, rot = [0, 0, 0], s = [1, 1, 1], col, bone, w }) {
    const R = rotm(rot), tr = (v) => { const x = v[0] * s[0], y = v[1] * s[1], z = v[2] * s[2]; return [R[0] * x + R[1] * y + R[2] * z + at[0], R[3] * x + R[4] * y + R[5] * z + at[1], R[6] * x + R[7] * y + R[8] * z + at[2]]; }; const Q = V.map(tr), n = Q.map(() => [0, 0, 0]);
    for (const t of T) { const [a, b, c] = t.map((i) => Q[i]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of t) for (let k = 0; k < 3; k++) n[i][k] += m[k]; }
    for (const q of n) { const l = hypot(...q) || 1; q[0] /= l; q[1] /= l; q[2] /= l; } void flat;
    const cf = typeof col === 'function' ? (i) => col(...V[i], ...Q[i], ...n[i]) : () => col; const cc = Q.map((_, i) => { let c = cf(i); if (typeof c === 'number') c = rgb(c); return [c[0], c[1], c[2], (c[3] ?? 0) * 255]; });
    this.push(Q, T, n, cc, Q.map((q) => (w ? w(...q) : { [bone]: 1 }))); return this;
  }
  bytes() {
    const nv = this.P.length / 3, lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < this.P.length; i++) { lo[i % 3] = min(lo[i % 3], this.P[i]); hi[i % 3] = max(hi[i % 3], this.P[i]); } if (nv > 65535) throw new Error('too many vertices ' + nv);
    const q = new Uint16Array(this.P.map((v, i) => Math.round(((v - lo[i % 3]) / (hi[i % 3] - lo[i % 3])) * 65535))), n = new Int8Array(this.N.map((v) => Math.round(clamp(v, -1, 1) * 127))), c = new Uint8Array(this.C), w = new Uint8Array(this.W.length), ix = new Uint8Array(this.I), X = new Uint16Array(this.X);
    for (let i = 0; i < nv; i++) { let s = 0; for (let k = 1; k < 4; k++) { const v = Math.round(this.W[i * 4 + k] * 255); w[i * 4 + k] = v; s += v; } w[i * 4] = 255 - s; }
    const head = Buffer.from(JSON.stringify({ nv, ni: X.length, lo, hi, dims: this.dims, bones: this.bones })), pad = (4 - (head.length % 4)) % 4, u32 = new Uint32Array([0x4b454b48, head.length + pad]); const al = (b) => { const p = (4 - (b.byteLength % 4)) % 4; return Buffer.concat([Buffer.from(b.buffer, b.byteOffset, b.byteLength), Buffer.alloc(p)]); };
    return Buffer.concat([Buffer.from(u32.buffer), head, Buffer.alloc(pad, 32), ...[q, n, c, ix, w, X].map(al)]);
  }
}
