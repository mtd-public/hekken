// Ring gear for the six from the kennels. Same shells and straps as the first six wear.
import { Sculpt, ell, cone, clamp, sm, mixc, mul, rgb, noise, tube, lathe, ballMesh, boxMesh, smax } from './kit.mjs';
import { shell, strap, folds, kerchief } from './breeds.mjs';
const { abs, hypot, sin, cos, PI, max, min, floor } = Math;

const seg = (x, y, z, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)); return hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t); };
const weave = (x, y, z, k = 0.1) => 1 + k * noise(x * 120, y * 120, z * 120) - k * 0.4;
// walk in from outside along d until the surface of f
const surf = (f, o, d, far = 0.5) => { let t = far; for (let i = 0; i < 110; i++) { const v = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (v < 0.0006) break; t -= max(v * 0.7, 0.0004); if (t < 0) break; } return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; };
const pants = (sc, { x, y, tail, r = 0.05, off = 0.0105 }) => { const R = (X, Y, Z) => { let d = 9; for (let i = 1; i < tail.length; i++) d = min(d, seg(X, Y, Z, tail[i - 1], tail[i])); return max(X - x, y - Y, r - d); }; return { R, f: shell(sc, (X, Y, Z) => off + folds(X, Y, Z, 0.7) + 0.004 * sm(0.02, 0, abs(R(X, Y, Z) + 0.012)), R, 0.006) }; };
const wraps = (sc, lo, hi, zin, col, col2, f = 240) => ({ name: 'wraps', h: 0.0075, lo: [-0.15, lo - 0.02, -0.19], hi: [0.12, hi + 0.04, 0.19], f: shell(sc, (x, y, z) => 0.0078 + 0.0022 * sin((y + x * 0.35) * f) + 0.001 * noise(x * 60, y * 60, z * 60), (x, y, z) => max(y - hi - 0.008 * sin(z * 60), lo - y, zin - abs(z), -0.24 - x), 0.004), paint: (x, y, z) => { const s = sin((y + x * 0.35) * f); return [...mul(y > hi - 0.02 && col2 !== undefined ? col2 : col, 0.86 + 0.16 * s + 0.08 * noise(x * 90, y * 90, z * 90)), 0.5]; } });
const knot = (T, at, len, col, tip) => { const k = new Sculpt(), [x, y, z] = at; k.add(ell(at, [0.026, 0.022, 0.018], { k: 0.01 }), cone([x, y - 0.01, z + 0.005], [x - 0.04, y - len, z + 0.012], 0.016, 0.019, { k: 0.01, fz: 0.45 }), cone([x + 0.002, y - 0.01, z + 0.004], [x + 0.034, y - len * 1.08, z + 0.02], 0.016, 0.019, { k: 0.01, fz: 0.45 })); return { name: 'knot', h: 0.0062, lo: [x - 0.09, y - len * 1.25, z - 0.05], hi: [x + 0.09, y + 0.05, z + 0.07], f: (a, b, c) => k.d(a, b, c), weights: (a) => T(a), paint: (a, b, c) => [...(b < y - len * 0.86 && b > y - len * 0.96 ? rgb(tip) : mul(col, 1 + 0.3 * noise(a * 90, b * 20, c * 90))), 0.45] }; };
const star = (n = 5, r = 0.45) => { const V = [[0, 0.55, 0], [0, -0.2, 0]], T = [], k = n * 2; for (let i = 0; i < k; i++) { const a = (i / k) * 2 * PI + PI / 2, q = i % 2 ? r : 1; V.push([cos(a) * q, 0, sin(a) * q]); } for (let i = 0; i < k; i++) { const a = 2 + i, b = 2 + ((i + 1) % k); T.push([0, b, a], [1, a, b]); } return { V, T }; };
// a thing laid flat on the body at height y on side k, facing outwards
const badge = (md, f, x, y, k, s, mesh, col, w, spin = 0) => { const at = surf(f, [x, y, 0], [0, 0, k], 0.4); md.bit(mesh, { at, rot: [(k * PI) / 2, 0, spin], s, col, w }); };

export const outfits = {
  // JOHNNY CAGED: leather vest, stage trousers, sunglasses indoors
  beagle(p, sc, T, N, pl) {
    const BK = 0x17161b, G = 0xe0b03a, RD = 0xb3171c, vR = (x, y, z) => max(-0.29 - x, x - 0.05 + max(0, 0.47 - y) * 0.9 - max(0, y - 0.55) * 0.35, 0.335 - y + max(0, x + 0.06) * 0.5, y - 0.7), vest = shell(sc, (x, y, z) => 0.0125 + folds(x, y, z, 0.8) + 0.006 * sm(0.02, 0, abs(vR(x, y, z) + 0.012)), vR, 0.006);
    const pt = pants(sc, { x: -0.33, y: 0.205, tail: [[-0.545, 0.515, 0], [-0.605, 0.62, 0], [-0.612, 0.74, 0], [-0.58, 0.9, 0]], r: 0.052 }), belt = strap(sc, 0.017, [-0.325, 0.44], [1, 0.03], 0.046);
    const clothes = [
      { name: 'vest', h: 0.0108, lo: [-0.33, 0.28, -0.2], hi: [0.12, 0.72, 0.2], f: vest, paint: (x, y, z) => { const e = sm(-0.021, -0.01, vR(x, y, z)), d = sm(0.09, 0.03, abs((((x * 0.7 + y) * 14) % 1 + 1) % 1 - 0.5)) * sm(0.5, 0.48, y); return [...mul(mixc(BK, G, e), (1.1 + 0.5 * d) * weave(x, y, z, 0.12)), 0.05]; } },
      { name: 'pants', h: 0.0112, lo: [-0.66, 0.16, -0.2], hi: [-0.29, 0.62, 0.2], f: pt.f, paint: (x, y, z, nx, ny, nz) => { const st = sm(0.35, 0.5, abs(nz)) * sm(0.02, 0.012, abs(x + 0.475 + (y - 0.4) * -0.12)), e = sm(0.232, 0.222, y); return [...mul(mixc(0x1c1b22, RD, max(st, e)), weave(x, y, z)), 0.3]; } },
      { name: 'belt', h: 0.0092, lo: [-0.39, 0.24, -0.2], hi: [-0.26, 0.64, 0.2], f: belt, paint: (x, y, z) => [...mul(RD, 0.95 * weave(x, y, z)), 0.2] }, wraps(sc, 0.075, 0.2, 0.03, 0x20242c, 0xc9d2dc),
    ];
    const bits = (md) => {
      const P = pl.P, lens = lathe([[-0.5, 0.001], [-0.5, 0.9], [0, 1], [0.5, 0.92], [0.62, 0.6], [0.66, 0.001]], 26), rim = tube(Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * 2 * PI; return [cos(a), 0.1, sin(a)]; }), 0.13, 6, true), h = p.hs;
      for (const k of [-1, 1]) { const o = { at: P([0.097, 0.007, 0.0425 * k]), rot: [0.36 * k, 0, -PI / 2 + 0.1], bone: 'head' }; md.bit(lens, { ...o, s: [0.0255 * h, 0.0085, 0.0335 * h], col: (x, y, z) => mixc(0x08080c, 0x3a4a66, clamp(0.35 - x * 0.7 + z * 0.15)) }); md.bit(rim, { ...o, s: [0.026 * h, 0.009, 0.034 * h], col: 0xd8a830 }); md.bit(tube([P([0.09, 0.016, 0.07 * k]), P([0.05, 0.022, 0.083 * k]), P([-0.01, 0.026, 0.089 * k])], 0.0042, 6), { at: [0, 0, 0], col: 0xd8a830, bone: 'head' }); }
      md.bit(tube([P([0.112, 0.014, -0.016]), P([0.118, 0.019, 0]), P([0.112, 0.014, 0.016])], 0.0042, 6), { at: [0, 0, 0], col: 0xd8a830, bone: 'head' });
      for (const k of [-1, 1]) badge(md, belt, -0.325, 0.44, k, [0.036, 0.012, 0.036], star(5, 0.5), (x, y) => mul(G, 0.75 + 0.6 * y), () => ({ pelvis: 0.75, chest: 0.25 }), PI / 2);
      // chain with a dog tag
      const a = p.neck, d = [p.head[0] - a[0], p.head[1] - a[1]], l = hypot(...d), ax = [d[0] / l, d[1] / l, 0], up = [-ax[1], ax[0], 0], link = ballMesh(8, 6); for (let i = 0; i < 40; i++) { const q = (i / 40) * 2 * PI, dir = [up[0] * cos(q), up[1] * cos(q), sin(q)], at = surf((x, y, z) => sc.d(x, y, z), [a[0] + ax[0] * 0.03 - 0.0 * cos(q), a[1] + ax[1] * 0.03, 0], dir, 0.3); md.bit(link, { at, s: [0.0075, 0.0055, 0.0075], col: mul(G, i % 2 ? 1 : 0.7), w: () => ({ neck: 0.7, chest: 0.3 }) }); }
    };
    return { clothes, bits };
  },
  // MARSHALL PAW: silk vest, frog buttons, yellow sash
  dalmatian(p, sc, T, N) {
    const GN = 0x187a45, GD = 0x0d4a2a, G = 0xe6b93c, BK = 0x16151a, u = kerchief(sc, p, { at: 0.12, w: 0.05, drop: 0, off: 0.0145 }), vR = (x, y, z) => max(-0.42 - x, (y - 0.74) * 0.75 + (x - 0.02) * 0.65 - 0.012, 0.445 - y, x - 0.1), vest = shell(sc, (x, y, z) => 0.0135 + folds(x, y, z, 1.1) + 0.005 * sm(0.02, 0, abs(vR(x, y, z) + 0.012)), vR, 0.007), sash = strap(sc, 0.021, [-0.37, 0.61], [1, 0.05], 0.062);
    const clothes = [
      { name: 'vest', h: 0.0115, lo: [-0.47, 0.39, -0.2], hi: [0.2, 0.86, 0.2], f: vest, paint: (x, y, z, nx) => { const e = sm(-0.024, -0.012, vR(x, y, z)), md = nx > 0.2 && x > 0 && abs(z) < 0.009, sw = sin(x * 44 + 3 * noise(x * 8, y * 8, z * 8)) * sin(y * 44) > 0.72; return [...mul(mixc(sw ? 0x2a9a5c : mixc(GN, GD, sm(0.6, 0.45, y) * 0.6), G, md ? 1 : e), weave(x, y, z, 0.08)), 0.18]; } },
      { name: 'collar', h: 0.0095, lo: [-0.2, 0.55, -0.2], hi: [0.26, 1.0, 0.2], f: u.f, paint: (x, y, z) => [...mul(mixc(GN, G, sm(0.012, 0.02, abs(u.u(x, y)))), weave(x, y, z, 0.08)), 0.2] },
      { name: 'sash', h: 0.0095, lo: [-0.45, 0.4, -0.2], hi: [-0.3, 0.8, 0.2], f: sash, paint: (x, y, z) => [...mul(G, 0.9 + 0.12 * sin((y + z) * 60 + x * 130)), 0.35] },
      knot(T, [-0.37, 0.64, 0.132], 0.17, G, 0xb01c16), wraps(sc, 0.1, 0.33, 0.03, BK, G),
    ];
    const bits = (md) => { const bar = tube([[-1, 0, 0], [-0.4, 0.35, 0], [0, 0, 0], [0.4, 0.35, 0], [1, 0, 0]], 0.16, 6), b = ballMesh(10, 8); for (let i = 0; i < 4; i++) { const y = 0.49 + i * 0.062, at = surf(vest, [0, y, 0], [1, 0, 0], 0.3); md.bit(bar, { at: [at[0] + 0.001, y, 0], rot: [0, PI / 2, 0], s: [0.034, 0.02, 0.034], col: G, w: (x, q) => N(x, q) }); md.bit(b, { at: [at[0] + 0.004, y, 0], s: [0.008, 0.008, 0.008], col: 0xfff0b0, w: (x, q) => N(x, q) }); } };
    return { clothes, bits };
  },
  // LIU FANG: headband, flame shorts, taped paws
  golden(p, sc, T, N, pl) {
    const RD = 0xc21d16, BK = 0x18161a, W = 0xf2ece0, pt = pants(sc, { x: -0.35, y: 0.27, tail: [[-0.62, 0.632, 0], [-0.74, 0.637, 0], [-0.9, 0.7, 0]], r: 0.083 }), belt = strap(sc, 0.019, [-0.345, 0.57], [1, 0.03], 0.055), n = [-0.34, 0.94], b0 = pl.P([0.03, 0.052, 0]), band = strap(sc, 0.0085, b0, [...n], 0.034, (x, y) => (p.head[1] - 0.02 - y));
    const clothes = [
      { name: 'band', h: 0.0062, lo: [p.head[0] - 0.2, p.head[1] - 0.05, -0.2], hi: [p.head[0] + 0.2, p.head[1] + 0.2, 0.2], f: band, paint: (x, y, z) => { const t = ((x - b0[0]) * n[0] + (y - b0[1]) * n[1]) / hypot(...n); return [...mul(abs(t) > 0.0135 ? 0x7c0f0b : RD, weave(x, y, z, 0.08)), 0.35]; } },
      { name: 'shorts', h: 0.0115, lo: [-0.76, 0.2, -0.22], hi: [-0.31, 0.78, 0.22], f: pt.f, paint: (x, y, z) => { const a = Math.atan2(z, x + 0.6), fl = 0.335 + 0.03 * abs(sin(a * 9)) + 0.02 * sin(a * 23), c = y < fl - 0.028 ? 0xffc53a : y < fl ? 0xf0641a : BK; return [...mul(c, weave(x, y, z)), 0.3]; } },
      { name: 'belt', h: 0.0098, lo: [-0.42, 0.36, -0.22], hi: [-0.27, 0.78, 0.22], f: belt, paint: (x, y, z) => [...mul(RD, weave(x, y, z)), 0.3] }, knot(T, [-0.345, 0.6, 0.142], 0.16, RD, 0xffc53a), wraps(sc, 0.09, 0.3, 0.035, W, RD, 210),
    ];
    // the two loose ends of the headband
    const bits = (md) => { const s = pl.P([-0.075, 0.05, 0.03]); for (const [q, l] of [[0.03, 0.2], [-0.02, 0.25]]) md.bit(tube(Array.from({ length: 12 }, (_, i) => { const t = i / 11; return [s[0] - t * l * 0.7 - 0.01, s[1] + 0.012 - t * t * l * 0.75 + 0.012 * sin(t * 6 + q * 90), q + 0.02 * sin(t * 4)]; }), (t) => [0.0035, 0.013 + 0.005 * t], 8), { at: [0, 0, 0], col: (x, y, z, X, Y) => [...mul(RD, 0.85 + 0.2 * sin(Y * 90)), 0.4], w: (x, y) => ({ head: 0.65, neck: 0.35 }) }); md.bit(ballMesh(10, 8), { at: pl.P([-0.078, 0.052, 0.004]), s: [0.018, 0.016, 0.022], col: RD, bone: 'head' }); };
    return { clothes, bits };
  },
  // LEI WULOOONG: police jacket, badge, duty belt with cuffs
  dachshund(p, sc, T, N) {
    const V = 0x5a3aa8, V2 = 0x2f1f66, S = 0xcfd6de, G = 0xf0c040, BK = 0x15141a, cl = kerchief(sc, p, { at: 0.16, w: 0.052, drop: 0, off: 0.0165 }), vR = (x, y, z) => max(-0.52 - x, (y - 0.33) * 0.7 + (x - 0.02) * 0.7 - 0.012, 0.165 - y, x - 0.085), vest = shell(sc, (x, y, z) => 0.012 + folds(x, y, z, 0.8) + 0.005 * sm(0.018, 0, abs(vR(x, y, z) + 0.011)), vR, 0.006), belt = strap(sc, 0.018, [-0.5, 0.26], [1, 0.02], 0.05);
    const clothes = [
      { name: 'jacket', h: 0.0108, lo: [-0.57, 0.13, -0.18], hi: [0.17, 0.44, 0.18], f: vest, paint: (x, y, z, nx) => { const e = sm(-0.021, -0.01, vR(x, y, z)), zip = nx > 0.2 && x > 0 && abs(z) < 0.006, st = sm(0.014, 0.006, abs(y - 0.258)); return [...mul(mixc(mixc(mixc(V, V2, sm(0.25, 0.17, y)), 0xf4f2ea, st), S, zip ? 1 : e), weave(x, y, z, 0.1)), 0.35]; } },
      { name: 'collar', h: 0.0092, lo: [-0.2, 0.18, -0.18], hi: [0.26, 0.56, 0.18], f: cl.f, paint: (x, y, z) => [...mul(mixc(V2, S, sm(0.009, 0.019, cl.u(x, y))), weave(x, y, z, 0.1)), 0.35] },
      { name: 'belt', h: 0.0092, lo: [-0.57, 0.1, -0.2], hi: [-0.43, 0.42, 0.2], f: belt, paint: (x, y, z) => [...mul(BK, 1.1 * weave(x, y, z, 0.2)), 0.06] }, wraps(sc, 0.052, 0.13, 0.03, BK, S, 200),
    ];
    const bits = (md) => { const wC = () => ({ chest: 1 }), ring = tube(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 2 * PI; return [cos(a), 0, sin(a)]; }), 0.16, 6, true), bx = boxMesh(0.2);
      for (const k of [-1, 1]) { badge(md, vest, -0.12, 0.3, k, [0.034, 0.014, 0.034], star(7, 0.6), (x, y) => mul(G, 0.7 + 0.7 * y), wC, PI / 2); badge(md, vest, -0.12, 0.3, k, [0.013, 0.012, 0.013], ballMesh(12, 8), 0x2a52b8, wC); badge(md, belt, -0.5, 0.262, k, [0.022, 0.009, 0.024], bx, (x, y, z) => mul(S, 0.75 + 0.3 * abs(x)), () => ({ chest: 0.5, pelvis: 0.5 })); const at = surf(belt, [-0.475, 0.225, 0], [0, 0, k], 0.3); for (const [dx, dy, r] of [[0, -0.022, 0.2], [0.026, -0.05, -0.3]]) md.bit(ring, { at: [at[0] + dx, at[1] + dy, at[2] + 0.006 * k], rot: [PI / 2, r, 0], s: [0.021, 0.021, 0.021], col: (x, y, z) => mul(S, 0.7 + 0.35 * abs(x)), w: () => ({ chest: 0.6, pelvis: 0.4 }) }); }
      md.bit(bx, { at: surf(vest, [0.0, 0.33, 0.05], [0, 0.5, 0.86], 0.3), rot: [0.5, 0, -0.3], s: [0.02, 0.013, 0.026], col: 0x202228, w: wC }); md.bit(tube([[0, 0, 0], [0, 1, 0]], 0.09, 6), { at: surf(vest, [0.0, 0.335, 0.055], [0, 0.5, 0.86], 0.3), s: [0.03, 0.055, 0.03], col: 0x202228, w: wC }); };
    return { clothes, bits };
  },
  // YAPPIMITSU: hand-knitted sweater, war crest
  chihuahua(p, sc, T, N, pl) {
    const A = 0x6a35b0, B = 0x35d0a0, C = 0xf3e8d0, G = 0xecc048, nk = kerchief(sc, p, { at: 0.36, w: 0.085, drop: 0, off: 0.017 }), vR = (x, y, z) => max(-0.27 - x, 0.275 - y - (abs(z) > 0.035 ? 0 : 0) + (x < -0.09 ? 0.03 : 0), ((x - p.neck[0]) * 0.46 + (y - p.neck[1]) * 0.89) - 0.09), rib = (x, y, z) => sin(Math.atan2(z, y - 0.42 + x * 0.3) * 46);
    const knit = (x, y, z) => 0.0145 + 0.0022 * sin(x * 260) * rib(x, y, z) + folds(x, y, z, 0.5) + 0.006 * sm(0.024, 0, abs(vR(x, y, z) + 0.012)), vest = shell(sc, knit, vR, 0.006), b0 = pl.P([0.02, 0.054, 0]), band = strap(sc, 0.0075, b0, [-0.5, 0.86], 0.026, (x, y) => p.head[1] - 0.0 - y);
    const clothes = [
      { name: 'sweater', h: 0.0092, lo: [-0.32, 0.22, -0.17], hi: [0.16, 0.66, 0.17], f: vest, paint: (x, y, z) => { const e = vR(x, y, z) > -0.026, u = (x + 0.27) * 22, k = floor(u) % 4, q = ((u % 1) + 1) % 1, zig = abs(((Math.atan2(z, y - 0.4) * 5) % 1 + 1) % 1 - 0.5) * 2; const c = e ? B : k === 1 ? (zig > q ? C : A) : k === 3 ? (abs(q - 0.5) < 0.2 ? B : A) : A; return [...mul(c, 0.86 + 0.16 * sin(x * 260) * rib(x, y, z)), 0.75]; } },
      { name: 'neck', h: 0.0088, lo: [-0.15, 0.42, -0.17], hi: [0.22, 0.76, 0.17], f: nk.f, paint: (x, y, z) => [...mul(abs(nk.u(x, y)) > 0.034 ? B : A, 0.85 + 0.2 * rib(x, y, z)), 0.75] },
      { name: 'band', h: 0.0056, lo: [p.head[0] - 0.18, p.head[1] - 0.02, -0.18], hi: [p.head[0] + 0.18, p.head[1] + 0.2, 0.18], f: band, paint: (x, y, z) => [...mul(0xa3181c, weave(x, y, z)), 0.3] },
    ];
    const bits = (md) => { const c = pl.P([0.066, 0.07, 0]), horn = tube(Array.from({ length: 25 }, (_, i) => { const a = -2.35 + (i / 24) * 4.7; return [0, 0.075 - cos(a) * 0.075, sin(a) * 0.082]; }), (t) => { const q = sin(Math.PI * t) ** 0.7; return [0.0045 + 0.001 * q, 0.003 + 0.0125 * q]; }, 8); md.bit(horn, { at: [c[0], c[1] + 0.004, 0], rot: [0, 0, 0.28], s: [1, 1, 1], col: (x, y, z) => mul(G, 0.72 + 3.2 * y), bone: 'head' }); md.bit(lathe([[-0.4, 0.001], [-0.3, 1], [0.3, 0.9], [0.6, 0.001]], 18), { at: [c[0] + 0.004, c[1] + 0.012, 0], rot: [0, 0, -PI / 2 + 0.28], s: [0.02, 0.012, 0.02], col: (x, y, z) => mul(hypot(x, z) < 0.5 ? 0xb01c1c : G, 0.95), bone: 'head' }); };
    return { clothes, bits };
  },
  // KITTANA: veil, bracers, a bell she did not agree to
  cat(p, sc, T, N, pl) {
    const BL = 0x1f5fd0, B2 = 0x103a8c, S = 0xd5dce6, BK = 0x15161c, G = 0xf0c040, edge = (x, y, z) => { const [X, Y, Z] = pl.L(x, y, z); return max(Y + 0.0165 - 0.05 * max(0, 0.02 - X) - 0.32 * max(0, abs(Z) - 0.03), -0.052 - X + 0.25 * max(0, -Y - 0.03), -0.112 - Y); }, veil = shell(sc, (x, y, z) => 0.0062 + 0.0022 * noise(x * 30, y * 30, z * 30) + 0.0025 * sm(0.012, 0, abs(edge(x, y, z) + 0.006)), edge, 0.004);
    const vR = (x, y, z) => max(-0.4 - x, (y - 0.48) * 0.7 + (x - 0.02) * 0.7 - 0.006, 0.31 - y - 0.22 * max(0, -x - 0.12), x - 0.09), vest = shell(sc, (x, y, z) => 0.0092 + 0.45 * folds(x, y, z, 1) + 0.0045 * sm(0.016, 0, abs(vR(x, y, z) + 0.01)), vR, 0.005), col = strap(sc, 0.0115, [0.052, 0.51], [0.62, 0.78], 0.03, (x) => -0.1 - x), sash = strap(sc, 0.0145, [-0.34, 0.42], [1, 0.02], 0.045);
    const clothes = [
      { name: 'veil', h: 0.0058, lo: pl.P([-0.09, -0.13, -0.1]), hi: pl.P([0.14, 0.05, 0.1]), f: veil, paint: (x, y, z) => { const e = sm(-0.015, -0.007, edge(x, y, z)); return [...mul(mixc(mixc(BL, B2, 0.35 + 0.35 * noise(x * 40, y * 40, z * 40)), S, e), weave(x, y, z, 0.08)), 0.2]; } },
      { name: 'vest', h: 0.0102, lo: [-0.45, 0.26, -0.17], hi: [0.16, 0.58, 0.17], f: vest, paint: (x, y, z, nx, ny, nz) => { const e = sm(-0.02, -0.009, vR(x, y, z)), dia = sm(0.36, 0.24, abs(((x + 0.2) * 9 % 1 + 1) % 1 - 0.5) + abs(y - 0.41) * 9), pan = sm(0.55, 0.35, abs(nz)); return [...mul(mixc(mixc(BL, BK, pan), S, max(e, dia)), weave(x, y, z, 0.08)), 0.18]; } },
      { name: 'sash', h: 0.0088, lo: [-0.4, 0.26, -0.17], hi: [-0.28, 0.56, 0.17], f: sash, paint: (x, y, z) => [...mul(B2, 0.95 + 0.12 * sin((y + z) * 70 + x * 130)), 0.35] }, knot(T, [-0.34, 0.44, 0.11], 0.13, B2, S),
      { name: 'collar', h: 0.0076, lo: [-0.12, 0.36, -0.16], hi: [0.2, 0.66, 0.16], f: col, paint: (x, y, z) => [...mul(0xb0161e, weave(x, y, z)), 0.15] }, { ...wraps(sc, 0.062, 0.19, 0.022, BL, S, 160), h: 0.0072 },
    ];
    const bits = (md) => { const at = surf(col, [0.05, 0.5, 0], [0.8, -0.6, 0], 0.3), b = [at[0] + 0.012, at[1] - 0.016, 0]; md.bit(ballMesh(18, 12), { at: b, s: [0.0185, 0.0185, 0.0185], col: (x, y, z) => mul(abs(y + 0.15) < 0.09 ? 0x8a5a10 : y < -0.35 && abs(z) < 0.12 ? 0x2a1808 : G, 0.85 + 0.25 * y), w: () => ({ neck: 0.75, chest: 0.25 }) }); };
    return { clothes, bits };
  },
};
void smax; void min;
