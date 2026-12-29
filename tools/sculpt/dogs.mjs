// Breed sculpts. Side-view landmarks follow the breed outlines (metres, ground at y = 0,
// nose towards +x); every dog shares the same anatomy template with its own numbers.
import { Sculpt, Model, ell, cone, flap, mirror, clamp, sm, smax, smin, lerp, mixc, mul, rgb, noise, fbm, lathe, ballMesh, boxMesh, grad } from './kit.mjs';
const { abs, hypot, exp, sin, cos, PI, max, min } = Math;
const K = 0x1a1310, GUM = 0x7a2a30, TONGUE = 0xd9606c, TOOTH = 0xf6efdc;
const g1 = (x, c, w) => exp(-(((x - c) / w) ** 2));

export function skeleton(p) {
  const [S, E, W, F, H, N, KK, R] = [p.S, p.E, p.W, p.F, p.H, p.N, p.K, p.R], hd = p.head, nk = p.neck, h = p.hs, th = Math.atan2(S[1] - H[1], S[0] - H[0]), b = {};
  const add = (n, parent, x, y, z = 0, o = {}) => { b[n] = { parent, p: [x, y, z], ...o }; };
  add('pelvis', null, H[0], H[1], 0, { rz: th }); add('chest', 'pelvis', (S[0] + H[0]) / 2, (S[1] + H[1]) / 2, 0, { rz: th }); add('neck', 'chest', nk[0], nk[1]); add('head', 'neck', hd[0], hd[1]);
  add('jaw', 'head', hd[0] + p.hinge[0] * h, hd[1] + p.hinge[1] * h, 0, { rz: -p.gape }); add('eyes', 'head', hd[0], hd[1]); add('lids', 'head', hd[0], hd[1]);
  for (const [s, k] of [['L', -1], ['R', 1]]) {
    add('ear' + s, 'head', hd[0] + p.ear[0] * h, hd[1] + p.ear[1] * h, p.ear[2] * h * k);
    add('armU' + s, null, S[0], S[1], p.sz * k, { to: [E[0], E[1], p.sz * k], pole: [-1, 0, 0], back: 1 }); add('armF' + s, null, E[0], E[1], p.sz * k, { to: [W[0], W[1], p.fz * k], pole: [-1, 0, 0], back: 1 }); add('hand' + s, null, W[0], W[1], p.fz * k);
    add('thigh' + s, null, H[0], H[1], p.hz * k, { to: [N[0], N[1], p.hz * k], pole: [1, 0, 0] }); add('shin' + s, null, N[0], N[1], p.hz * k, { to: [KK[0], KK[1], p.rz * k], pole: [1, 0, 0] }); add('foot' + s, null, KK[0], KK[1], p.rz * k);
  }
  p.tail.forEach((t, i) => add('tail' + i, i ? 'tail' + (i - 1) : 'pelvis', ...t)); for (const [n, parent, at] of p.extra || []) add(n, parent, ...at);
  const D = (a, c) => hypot(a[0] - c[0], a[1] - c[1]);
  const dims = { B: D(S, H), upper: D(S, E), fore: hypot(D(E, W), p.fz - p.sz), hand: W[1], handX: F[0] - W[0], thigh: D(H, N), shin: hypot(D(N, KK), p.rz - p.hz), ankle: KK[1], footX: R[0] - KK[0], shW: p.sz, hipW: p.hz, sy: S[1], hy: H[1], lie: p.lie, gape: p.gape, floppy: p.floppy || 0.3, human: p.human ? 1 : 0, nose: p.noseX * h + hd[0], mouth: [p.noseX * h * 0.8, -0.05 * h], tall: hd[1] };
  return { b, dims };
}
// bone weights along the spine and up the neck
export function spine(p) {
  const nk = p.neck, hd = p.head, ax = hd[0] - nk[0], ay = hd[1] - nk[1], L = hypot(ax, ay), mid = (p.S[0] + p.H[0]) / 2, r = (p.S[0] - p.H[0]) * 0.32;
  const T = (x) => { const c = sm(mid - r, mid + r, x); return { pelvis: 1 - c, chest: c }; };
  const N = (x, y) => { const t = ((x - nk[0]) * ax + (y - nk[1]) * ay) / (L * L), n = sm(-0.15, 0.45, t), h = sm(0.55, 0.95, t); return { chest: 1 - n, neck: n * (1 - h), head: n * h }; };
  return { T, N };
}
export const weigh = (sc) => (x, y, z) => { const w = {}; let s = 0; for (const [p, k] of sc.owners(x, y, z)) { const t = typeof p.tag === 'function' ? p.tag(x, y, z) : typeof p.tag === 'string' ? { [p.tag]: 1 } : p.tag; for (const b in t) w[b] = (w[b] || 0) + t[b] * k; s += k; } for (const b in w) w[b] /= s; return w; };
export const owner = (sc, x, y, z) => { let b = 9, q = null; for (const p of sc.prims) { if (!p.m) continue; const d = p.d(x, y, z); if (d < b) { b = d; q = p; } } return q ? q.m : ''; };

const legs = (p, t) => [
  ...mirror((k, s) => [ // forelegs: upper arm, forearm, pastern, paw with four toes
    cone([p.S[0] + 0.01, p.S[1] + 0.02, p.sz * k], [p.E[0], p.E[1], p.sz * k * 1.02], t.ua[0], t.ua[1], { tag: 'armU' + s, m: 'fore', k: 0.05 }),
    cone([p.E[0], p.E[1], p.sz * k], [lerp(p.E[0], p.W[0], 0.45) + 0.004, lerp(p.E[1], p.W[1], 0.45), lerp(p.sz, p.fz, 0.45) * k], t.fa[0], t.fa[1], { tag: 'armF' + s, m: 'fore', k: 0.03 }),
    cone([lerp(p.E[0], p.W[0], 0.4) + 0.002, lerp(p.E[1], p.W[1], 0.4), lerp(p.sz, p.fz, 0.4) * k], [p.W[0], p.W[1], p.fz * k], t.fa[1], t.fa[2], { tag: 'armF' + s, m: 'fore', k: 0.02 }),
    ell([p.E[0] - t.fa[0] * 0.55, p.E[1] + 0.012, p.sz * k], [t.fa[0] * 0.5, t.fa[0] * 0.75, t.fa[0] * 0.45], { tag: { ['armU' + s]: 0.5, ['armF' + s]: 0.5 }, m: 'fore', k: 0.02 }),
    cone([p.W[0], p.W[1], p.fz * k], [p.F[0] - 0.012, 0.045 * t.pw, p.fz * k], t.fa[2] * 1.04, t.fa[2] * 0.98, { tag: 'hand' + s, m: 'fore', k: 0.02 }),
    ell([p.W[0] - t.fa[2] * 0.8, p.W[1] - 0.012, p.fz * k], [0.009, 0.013, 0.01], { tag: 'hand' + s, m: 'fore', k: 0.012 }),
    ...paw(p.F[0], p.fz * k, k, t.pw, 'hand' + s, 'fore'),
  ]),
  ...mirror((k, s) => [ // hind legs: thigh, second thigh, hock, long pastern, paw
    cone([p.H[0] + 0.01, p.H[1] - 0.03, p.hz * k], [p.N[0], p.N[1], p.hz * k * 1.04], t.th[0], t.th[1], { tag: 'thigh' + s, m: 'hind', k: 0.05, fz: 0.72 }),
    cone([p.N[0] - 0.012, p.N[1], p.hz * k * 1.03], [lerp(p.N[0], p.K[0], 0.55), lerp(p.N[1], p.K[1], 0.55), lerp(p.hz, p.rz, 0.55) * k], t.sh[0], t.sh[1], { tag: 'shin' + s, m: 'hind', k: 0.035, fz: 0.85 }),
    cone([lerp(p.N[0], p.K[0], 0.5), lerp(p.N[1], p.K[1], 0.5), lerp(p.hz, p.rz, 0.5) * k], [p.K[0], p.K[1], p.rz * k], t.sh[1], t.sh[2], { tag: 'shin' + s, m: 'hind', k: 0.02 }),
    ell([p.K[0] - t.sh[2] * 0.55, p.K[1] + 0.008, p.rz * k], [t.sh[2] * 0.72, t.sh[2] * 0.95, t.sh[2] * 0.6], { tag: { ['shin' + s]: 0.5, ['foot' + s]: 0.5 }, m: 'hind', k: 0.016 }),
    cone([p.K[0], p.K[1], p.rz * k], [p.R[0] - 0.014, 0.045 * t.pw, p.rz * k], t.sh[2] * 0.95, t.sh[2] * 0.98, { tag: 'foot' + s, m: 'hind', k: 0.018 }),
    ...paw(p.R[0], p.rz * k, k, t.pw * 0.94, 'foot' + s, 'hind'),
  ]),
];
const TOES = [[-0.034, 0.044, 0.9], [-0.0125, 0.06, 1], [0.0125, 0.06, 1], [0.034, 0.044, 0.9]];
const paw = (x, z, k, s, tag, m) => [
  ell([x, 0.034 * s, z], [0.046 * s, 0.032 * s, 0.038 * s], { tag, m, k: 0.02 }),
  ...TOES.flatMap(([dz, dx, q]) => [cone([x + dx * 0.42 * s, 0.04 * s, z + dz * 0.72 * s], [x + dx * 0.95 * s, 0.021 * s, z + dz * s], 0.0165 * s * q, 0.0165 * s * q, { tag, m, k: 0.008 })]), void k,
].filter(Boolean);
const claws = (md, p, t, col = 0x2a211c) => { const c = lathe([[0, 0.0001], [0.0, 1], [0.6, 0.72], [1, 0.05]], 6); for (const [k, s] of [[-1, 'L'], [1, 'R']]) for (const [x, z, w, b] of [[p.F[0], p.fz * k, t.pw, 'hand' + s], [p.R[0], p.rz * k, t.pw * 0.94, 'foot' + s]]) for (const [dz, dx] of TOES) md.bit(c, { at: [x + (dx + 0.012) * w, 0.018 * w, z + dz * w], rot: [0, 0, -PI / 2 - 0.5], s: [0.0048 * w, 0.019 * w, 0.0042 * w], col, bone: b }); };

// --- heads: local units, skull centre at 0, occiput near -0.1, nose near +0.2 ---------------
export const place = (p) => { const [hx, hy] = p.head, h = p.hs; return { P: (v) => [hx + v[0] * h, hy + v[1] * h, (v[2] || 0) * h], r: (v) => (typeof v === 'number' ? v * h : v.map((q) => q * h)), L: (x, y, z) => [(x - hx) / h, (y - hy) / h, z / h] }; };
// jaw parts are authored closed, then swung open about the hinge for the bind pose
export const swing = (p, v) => { const c = cos(-p.gape), s = sin(-p.gape), x = v[0] - p.hinge[0], y = v[1] - p.hinge[1]; return [p.hinge[0] + x * c - y * s, p.hinge[1] + x * s + y * c, v[2] || 0]; };
function head(p, q) {
  const { P, r } = place(p), J = (v) => P(swing(p, v)), h = p.hs, e = p.eye, out = [];
  out.push(ell(P([-0.005, 0.0, 0]), r(q.skull), { tag: 'head', m: 'head', k: 0.03 }), ell(P([0.045, q.brow ?? 0.018, 0]), r(q.fore || [0.055, 0.046, 0.058]), { tag: 'head', m: 'head', k: 0.03 * h }));
  out.push(cone(P([0.055, q.my, 0]), P([q.ml, q.my1 ?? q.my - 0.012, 0]), q.mr[0] * h, q.mr[1] * h, { tag: 'head', m: 'head', k: 0.026 * h, fz: q.mz }));
  out.push(...mirror((k) => [
    ell(P([q.ck[0], q.ck[1], q.ck[2] * k]), r(q.ckr), { tag: 'head', m: 'head', k: 0.035 * h }),
    ell(P([e[0] - 0.006, e[1] - 0.026, e[2] * k * 0.98]), r([0.036, 0.013, 0.014]), { tag: 'head', m: 'head', k: 0.018 * h }), // cheekbone
    ell(P([e[0] - 0.002, e[1] + 0.021, e[2] * k * 0.86]), r([0.02, 0.0105, 0.019]), { tag: 'head', m: 'head', k: 0.014 * h, rot: [0, 0, -0.5] }), // brow
    ell(P([e[0], e[1], e[2] * k]), r([p.er * 1.2, p.er * 1.2, p.er * 1.2]), { tag: 'head', m: 'head', k: 0.012 * h }), // lids
    cone(P([0.07, q.my - q.mr[0] * 0.66, q.lip * k]), P([q.ml - 0.012, (q.my1 ?? q.my - 0.012) - q.mr[1] * 0.62, q.lip * 0.62 * k]), q.lr[0] * h, q.lr[1] * h, { tag: 'head', m: 'head', k: 0.014 * h }),
  ]));
  out.push(cone(J([0.0, q.jy + 0.012, 0]), J([q.jl, q.jy, 0]), q.jr[0] * h, q.jr[1] * h, { tag: 'jaw', m: 'jaw', k: 0.012 * h, fz: q.jz, soft: 0.012 }));
  out.push(...mirror((k) => [ell(P([-0.004, q.jy + 0.022, q.ck[2] * 0.82 * k]), r([0.032, 0.028, 0.02]), { tag: { head: 0.6, jaw: 0.4 }, m: 'head', k: 0.025 * h })]));
  const cuts = mirror((k) => { const a = p.gaze ?? 0.45, dx = cos(a), dz = sin(a) * k; return [ell(P([e[0] + dx * p.er * 0.95, e[1] + 0.001, e[2] * k + dz * p.er * 0.95]), r([p.er * 0.62, p.er * (p.lid ?? 0.5), p.er * 0.92]), { k: 0.003, rot: [0, -a * k, 0] }), ell(P([q.ml + q.mr[1] * 0.92, q.ny - 0.002, 0.0085 * k * (q.nz || 1)]), r([0.009, 0.0045, 0.0042]), { k: 0.003 })]; });
  out.push(ell(P([q.ml + q.mr[1] * 0.62, q.ny, 0]), r([0.0165, 0.0145 * (q.nh || 1), 0.0185 * (q.nz || 1)]), { tag: 'head', m: 'nose', k: 0.006 * h }));
  return { prims: out, cuts };
}
// eyeballs, eyelids for blinks and KOs, teeth, tongue
export function eyeballs(md, p, o) {
  const { P } = place(p), h = p.hs, e = p.eye, B = o.lite ? ballMesh(12, 9) : ballMesh(20, 16), BE = o.fine ? ballMesh(44, 34) : B, er = p.er * h;
  for (const k of [-1, 1]) {
    const a = (p.look ?? (p.gaze ?? 0.45) * 0.82) * k, gx = cos(a), gz = sin(a), gy = 0.03, c = rgb(o.iris);
    md.bit(BE, { at: P([e[0], e[1], e[2] * k]), s: [er, er, er], bone: 'eyes', col: (x, y, z) => { const d = Math.acos(clamp(x * gx + y * gy + z * gz, -1, 1)), I = o.irisR ?? 0.62; if (o.slit && d < I && abs(x * gz - z * gx) < 0.13) return 0x070505; if (o.dead) return d < 0.5 ? [255, 252, 238] : mul(0xe9e4d0, 1 - 0.3 * sm(0.6, 1.2, d)); if (d < I * 0.47) return 0x070505; if (d < I) { const t = (d - I * 0.47) / (I * 0.53), n = 0.86 + 0.28 * noise(Math.atan2(y - gy, z - gz) * 5, 3, k); return mul(mixc(c, mul(c, 0.32), sm(0.62, 1, t)), n * (1.12 - 0.35 * sm(-0.2, 0.6, y))); } return mul(o.white || 0xe8dccb, 0.9 - 0.45 * sm(I, I + 0.45, d)); } });
    const hl = [gx * 0.93, 0.36, gz * 0.93 + 0.13 * k * 0.2], hn = hypot(...hl); if (!o.dead) md.bit(ballMesh(6, 5), { at: P([e[0] + (hl[0] / hn) * p.er * 0.985, e[1] + (hl[1] / hn) * p.er * 0.985, e[2] * k + (hl[2] / hn) * p.er * 0.985]), s: [er * 0.13, er * 0.15, er * 0.13], bone: 'eyes', col: 0xffffff });
    md.bit(B, { at: P([e[0], e[1], e[2] * k]), s: [er * 1.045, er * 1.045, er * 1.045], bone: 'lids', col: (x, y) => (abs(y + 0.12) < 0.09 ? rgb(K) : mul(o.lid, 0.92 + 0.12 * y)) });
  }
}
export function face(md, p, q, o = {}) {
  eyeballs(md, p, o); const { P } = place(p), J = (v) => P(swing(p, v)), h = p.hs;
  const c = lathe([[0, 1], [0.35, 0.92], [0.75, 0.5], [1, 0.05]], 7), u = q.my1 ?? q.my - 0.012, tooth = (at, len, w, up, bone, lean = 0) => (!o.lite || len > 0.015) && md.bit(c, { at, rot: [0, 0, up ? -p.gape * 0 - 0.15 + lean : PI + 0.12 + lean], s: [w * h, len * h, w * 0.8 * h], col: (x, y) => mul(TOOTH, 0.84 + 0.18 * y), bone });
  const ty = u - q.mr[1] * 0.8, tx = q.ml - 0.006, tz = q.mr[1] * q.mz * 0.56; if (!o.under) for (const k of [-1, 1]) { tooth(P([tx, ty, tz * k]), 0.024 * (o.fang ?? 1), 0.0046, 0, 'head'); for (let i = 0; i < 5; i++) tooth(P([tx - 0.016 - i * 0.0135, ty + 0.001 - i * 0.0012, tz * k * (1.04 + i * 0.09)]), 0.009 + 0.0012 * i, 0.0048, 0, 'head'); for (const z of [0.25, 0.68]) tooth(P([tx + q.mr[1] * 0.34, ty + 0.001, tz * z * k]), 0.009, 0.0034, 0, 'head'); }
  const jy = q.jy + q.jr[1] * 0.72, jx = q.jl + q.jr[1] * 0.1, jz = q.jr[1] * q.jz * 0.6; for (const k of [-1, 1]) { tooth(J([jx, jy, jz * k]), 0.021 * (o.fangLow ?? 1), 0.0044, 1, 'jaw', -p.gape); for (let i = 0; i < 5; i++) tooth(J([jx - 0.015 - i * 0.0135, jy, jz * k * (1.02 + i * 0.07)]), 0.0085, 0.0045, 1, 'jaw', -p.gape); for (const z of [0.25, 0.7]) tooth(J([jx + q.jr[1] * 0.42, jy - 0.001, jz * z * k]), 0.008, 0.0032, 1, 'jaw', -p.gape); }
  const tl = (q.jl + 0.02) * 0.52; md.bit(o.lite ? ballMesh(9, 6) : ballMesh(16, 12), { at: J([q.jl * 0.55, q.jy + q.jr[1] * 0.75, 0]), rot: [0, 0, -p.gape - 0.02], s: [tl * h, 0.0065 * h, q.jr[1] * q.jz * 0.82 * h], bone: 'jaw', col: (x, y, z) => mul(TONGUE, 0.86 + 0.14 * y - 0.2 * g1(z, 0, 0.14) * (y > 0)) });
}
// shared mouth and rim painting for heads
export function muzzlePaint(p, q, x, y, z, n) {
  const e = p.eye, a = p.gaze ?? 0.45; for (const k of [-1, 1]) { const dx = (x - e[0]) / p.er, dy = (y - e[1]) / p.er, dz = (z - e[2] * k) / p.er; const o = dx * cos(a) + dz * sin(a) * k, s = -dx * sin(a) * k + dz * cos(a); if (o > 0.25 && hypot(s * 0.86, dy * 1.35) < 1.12) return K; }
  const hx = p.hinge, J = (() => { const c = cos(p.gape), s = sin(p.gape), X = x - hx[0], Y = y - hx[1]; return [hx[0] + X * c - Y * s, hx[1] + X * s + Y * c]; })(); const u = q.my1 ?? q.my - 0.012, half = q.mr[1] * q.mz;
  if (x > 0.05 && y < u - q.mr[1] * 0.45 && n[1] < -0.35 && y > J[1] + 0 && y > u - q.mr[0] * 1.5 && abs(z) < half * 1.02) return GUM; // palate
  if (J[0] > 0.035 && n[1] > 0.45 && y < u - q.mr[1] * 1.05 && abs(z) < q.jr[0] * q.jz * 0.92) return GUM; // floor of the mouth
  return null;
}

const furTone = (x, y, z, k = 1) => 1 + k * (0.1 * noise(x * 16, y * 38, z * 38) + 0.07 * fbm(x * 9 + 4, y * 9, z * 9) - 0.02);
export { K, GUM, TONGUE, TOOTH, g1, furTone, legs, paw, claws, head };
