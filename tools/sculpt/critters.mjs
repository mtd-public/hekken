// The six from the vet's kennels. Two sizes of each: a full fighter in ring gear, and a light, unclothed
// one (id + '-k') for kennels, parks and crowds.
import { Sculpt, ell, cone, flap, mirror, clamp, sm, mixc, mul, rgb, noise, worley } from './kit.mjs';
import { spine, place, legs, head, furTone } from './dogs.mjs';
import { assemble, trunk, run, jit, earIn, pinkEar } from './breeds.mjs';
import { outfits } from './outfits.mjs';
const { abs, hypot, exp, sin, max } = Math;
const LITE = { lite: true, hBody: 0.022, hHead: 0.0122, hFeet: 0.0145, hEye: 0.0066 };
// what changes between the two sizes; o overrides the light one
const size = (id, lite, p, sc, T, N, o = {}) => (lite ? { ...LITE, ...o } : outfits[id](p, sc, T, N, place(p)));

// ears that hang beside the cheek
const drop = (P, hs, { at = [-0.022, 0.034, 0.066], to = [0.012, -0.1, 0.092], w = 0.0195, w1 = 0.0035, th = 0.0105, b = 1.55, sk = 1.5 } = {}) => mirror((k, s) => [flap(P([at[0], at[1], at[2] * k]), P([to[0], to[1], to[2] * k]), w * hs, w1 * hs, th * hs, { tag: 'ear' + s, m: 'ear', face: [0.15, 0.2, 0.97 * k], bulge: b, sk, k: 0.014 })]);
const prick = (P, hs, { at, to, w, w1 = 0.007, th = 0.0095, cup = 0.16, yaw = 0.42 }) => mirror((k, s) => [flap(P([at[0], at[1], at[2] * k]), P([to[0], to[1], to[2] * k]), w * hs, w1 * hs, th * hs, { tag: 'ear' + s, m: 'ear', face: [0.86, 0.1, yaw * k], cup })]);
const tuft = (cx, cy, rx, ry) => (x, y) => exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
const shag = (x, y, z) => noise(x * 26 + y * 10, y * 13 - x * 8, z * 26) * 0.6 + 0.3;

// ---------------------------------------------------------------- Beagle
export function beagle(lite = false) {
  const p = { S: [0, 0.42], E: [-0.06, 0.29], W: [-0.004, 0.105], F: [0.026, 0], sz: 0.09, fz: 0.088, H: [-0.46, 0.44], N: [-0.385, 0.285], K: [-0.565, 0.15], R: [-0.54, 0], hz: 0.082, rz: 0.09, neck: [0.02, 0.53], head: [0.18, 0.73], hs: 1.24, hinge: [0.01, -0.035], gape: 0.34, ear: [-0.02, 0.03, 0.066], eye: [0.07, 0.008, 0.042], er: 0.0168, gaze: 0.48, lid: 0.52, noseX: 0.196, earTop: 0.11, headW: 0.18, tail: [[-0.565, 0.52, 0], [-0.605, 0.62, 0], [-0.605, 0.73, 0]], lie: 0.17, lowY: 0.135, floppy: 0.7, cutAt: 0.34 };
  const { T, N } = spine(p), sc = new Sculpt(), t = { ua: [0.06, 0.045], fa: [0.041, 0.032, 0.028], th: [0.096, 0.062], sh: [0.054, 0.036, 0.028], pw: 1.02 };
  sc.add(trunk(T, N, p, { ribL: 0.2, ribH: 0.148, ribW: 0.12, ribY: 0.028, chX: 0.04, chY: 0.02, ch: [0.085, 0.11, 0.09], wiY: 0.125, back: 0.098, br: 0.062, loin: [0.108, 0.1], croup: [0.102, 0.104, 0.1], sh: [0.074, 0.12, 0.04], ham: [0.104, 0.13, 0.054], nkY: 0.1, nr: [0.105, 0.084], throat: [0.08, 0.11, 0.088] }), legs(p, t),
    run([[-0.54, 0.51, 0, 0.032], [-0.6, 0.61, 0, 0.03], [-0.612, 0.72, 0, 0.028], [-0.59, 0.81, 0, 0.012]], ['tail0', 'tail1', 'tail2']));
  const q = { skull: [0.087, 0.071, 0.078], fore: [0.048, 0.042, 0.052], my: -0.02, my1: -0.026, ml: 0.164, mr: [0.046, 0.032], mz: 1.02, lip: 0.025, lr: [0.024, 0.019], ck: [0.012, -0.03, 0.05], ckr: [0.052, 0.048, 0.034], ny: -0.011, jl: 0.132, jy: -0.064, jr: [0.027, 0.017], jz: 1.18, nz: 1.1 };
  const H = head(p, q), { P } = place(p); sc.add(H.prims, drop(P, p.hs)); sc.cut(H.cuts);
  const A = 0xc07a3e, A2 = 0x8c4f24, W = 0xf5f0e7, B = 0x231c1a;
  const coat = (x, y, z, n, o) => { const j = jit(x, y, z) * 1.4; const w = o === 'fore' ? sm(0.31, 0.26, y + j) : o === 'hind' ? max(sm(0.22, 0.15, y + j), abs(z) < p.hz - 0.02 ? 0.9 : 0) : o === 'tail' ? sm(0.7, 0.745, y + j) : max(sm(0.36, 0.31, y + j), sm(0, 0.05, x + j * 1.5 - abs(z) * 0.55 - max(0, y - 0.55) * 0.4));
    const sad = o === 'tail' ? 1 : o === 'body' ? sm(0.41, 0.475, y + j) * sm(-0.57, -0.5, x + j) * sm(0.03, -0.05, x + j) : 0; return [...mul(mixc(mixc(mixc(A2, A, sm(0.25, 0.5, y)), B, sad), W, clamp(w)), furTone(x, y, z)), 0.7]; };
  const hc = (x, y, z, n, o, X, Y, Z) => { const a = abs(z), j = jit(X, Y, Z) / 1.7; if (o === 'ear') return [...mul(A2, furTone(X, Y, Z) * (n[2] * z > 0 ? 1.05 : 1.2)), 0.6]; let c = sm(0.012, 0.005, a + j * 0.5) * sm(0.02, 0.05, x); c = max(c, sm(0.095, 0.115, x + j), sm(-0.035, -0.055, y + j)); return [...mul(mixc(mixc(A, A2, 0.15 + 0.4 * sm(0.04, 0.085, y)), W, clamp(c)), furTone(X, Y, Z, 0.8)), 0.7]; };
  return assemble('beagle', p, sc, q, t, { ...size('beagle', lite, p, sc, T, N), paint: coat, headPaint: hc, eyes: { iris: 0x4a2812, irisR: 0.72, lid: A2 } });
}

// ---------------------------------------------------------------- Dalmatian
export function dalmatian(lite = false) {
  const p = { S: [0, 0.6], E: [-0.062, 0.425], W: [-0.002, 0.155], F: [0.028, 0], sz: 0.092, fz: 0.09, H: [-0.48, 0.62], N: [-0.4, 0.41], K: [-0.592, 0.215], R: [-0.565, 0], hz: 0.086, rz: 0.094, neck: [0.02, 0.73], head: [0.19, 0.96], hs: 1.26, hinge: [0.01, -0.035], gape: 0.34, ear: [-0.02, 0.036, 0.062], eye: [0.072, 0.01, 0.04], er: 0.0156, gaze: 0.5, lid: 0.47, noseX: 0.222, earTop: 0.11, headW: 0.17, tail: [[-0.59, 0.68, 0], [-0.7, 0.72, 0], [-0.8, 0.8, 0]], lie: 0.17, lowY: 0.18, floppy: 0.6, cutAt: 0.45, lo: [-1.0, -0.01, -0.34] };
  const { T, N } = spine(p), sc = new Sculpt(), t = { ua: [0.063, 0.047], fa: [0.041, 0.031, 0.026], th: [0.1, 0.064], sh: [0.055, 0.036, 0.027], pw: 1.02 };
  sc.add(trunk(T, N, p, { ribL: 0.21, ribH: 0.162, ribW: 0.12, ribY: 0.022, chX: 0.04, chY: 0.018, ch: [0.09, 0.122, 0.09], wiY: 0.142, back: 0.108, br: 0.062, loin: [0.104, 0.094], loinY: 0.035, croup: [0.102, 0.104, 0.098], sh: [0.078, 0.134, 0.042], ham: [0.104, 0.14, 0.054], nkY: 0.115, nr: [0.108, 0.08], throat: [0.084, 0.13, 0.088] }), legs(p, t),
    run([[-0.57, 0.675, 0, 0.03], [-0.68, 0.7, 0, 0.025], [-0.78, 0.76, 0, 0.018], [-0.85, 0.86, 0, 0.009]], ['tail0', 'tail1', 'tail2']));
  const q = { skull: [0.088, 0.07, 0.076], fore: [0.048, 0.042, 0.05], my: -0.016, my1: -0.024, ml: 0.188, mr: [0.042, 0.029], mz: 1.0, lip: 0.022, lr: [0.021, 0.015], ck: [0.012, -0.03, 0.048], ckr: [0.052, 0.047, 0.032], ny: -0.01, jl: 0.155, jy: -0.061, jr: [0.026, 0.016], jz: 1.16 };
  const H = head(p, q), { P } = place(p); sc.add(H.prims, drop(P, p.hs, { at: [-0.03, 0.044, 0.058], to: [-0.002, -0.074, 0.088], w: 0.0195, b: 1.4, sk: 1.35 })); sc.cut(H.cuts);
  const W = 0xf3f1ec, B = 0x1d1b1f, spot = (x, y, z, f, r) => sm(r + 0.05, r - 0.03, worley(x * f + 0.4 * noise(x * 9, y * 9, z * 9), y * f, z * f) + 0.16 * noise(x * 31, y * 31, z * 31));
  const coat = (x, y, z, n, o) => [...mul(mixc(W, B, o === 'fore' || o === 'hind' ? spot(x, y, z, 17, 0.27) : spot(x, y, z, 11.5, 0.31)), furTone(x, y, z, 0.5)), 0.45];
  const hc = (x, y, z, n, o, X, Y, Z) => (o === 'ear' ? [...mul(B, 1.2 + 0.2 * noise(X * 60, Y * 60, Z * 60)), 0.45] : [...mul(mixc(W, B, max(spot(X, Y, Z, 25, 0.24), sm(0.026, 0.02, hypot(x - p.eye[0], y - p.eye[1], abs(z) - p.eye[2])) * 0.9)), furTone(X, Y, Z, 0.5)), 0.45]);
  return assemble('dalmatian', p, sc, q, t, { ...size('dalmatian', lite, p, sc, T, N, { hBody: 0.0165, hHead: 0.0108 }), paint: coat, headPaint: hc, eyes: { iris: 0x3c2412, lid: B } });
}

// ---------------------------------------------------------------- Golden Retriever
export function golden(lite = false) {
  const p = { S: [0, 0.55], E: [-0.066, 0.385], W: [-0.004, 0.138], F: [0.03, 0], sz: 0.104, fz: 0.102, H: [-0.52, 0.57], N: [-0.43, 0.375], K: [-0.635, 0.195], R: [-0.606, 0], hz: 0.094, rz: 0.102, neck: [0.02, 0.67], head: [0.2, 0.89], hs: 1.34, hinge: [0.01, -0.035], gape: 0.36, ear: [-0.02, 0.03, 0.07], eye: [0.072, 0.008, 0.043], er: 0.0155, gaze: 0.48, lid: 0.48, noseX: 0.204, earTop: 0.11, headW: 0.18, tail: [[-0.63, 0.64, 0], [-0.76, 0.66, 0], [-0.88, 0.74, 0]], lie: 0.185, lowY: 0.17, floppy: 0.6, cutAt: 0.42, lo: [-1.12, -0.01, -0.36] };
  const { T, N } = spine(p), sc = new Sculpt(), t = { ua: [0.07, 0.053], fa: [0.048, 0.038, 0.032], th: [0.108, 0.072], sh: [0.064, 0.042, 0.032], pw: 1.14 };
  sc.add(trunk(T, N, p, { ribL: 0.225, ribH: 0.168, ribW: 0.14, ribY: 0.025, chX: 0.045, chY: 0.015, ch: [0.098, 0.13, 0.104], wiY: 0.142, back: 0.114, br: 0.07, loin: [0.122, 0.11], croup: [0.114, 0.116, 0.11], sh: [0.084, 0.138, 0.046], ham: [0.116, 0.148, 0.06], nkY: 0.115, nr: [0.132, 0.106], throat: [0.098, 0.134, 0.108] }), legs(p, t),
    run([[-0.6, 0.63, 0, 0.044], [-0.72, 0.635, 0, 0.06], [-0.84, 0.67, 0, 0.066], [-0.93, 0.75, 0, 0.048], [-0.97, 0.83, 0, 0.016]], ['tail0', { tail0: 0.5, tail1: 0.5 }, 'tail1', 'tail2']));
  const q = { skull: [0.09, 0.075, 0.084], fore: [0.05, 0.044, 0.056], my: -0.018, my1: -0.026, ml: 0.17, mr: [0.05, 0.034], mz: 1.06, lip: 0.026, lr: [0.023, 0.016], ck: [0.012, -0.03, 0.054], ckr: [0.055, 0.05, 0.036], ny: -0.0105, jl: 0.139, jy: -0.066, jr: [0.029, 0.018], jz: 1.2, nz: 1.1 };
  const H = head(p, q), { P } = place(p); sc.add(H.prims, drop(P, p.hs, { at: [-0.026, 0.04, 0.068], to: [0.008, -0.076, 0.096], w: 0.0215, th: 0.012, b: 1.45, sk: 1.4 })); sc.cut(H.cuts);
  const ru = tuft(0.07, 0.6, 0.13, 0.17), br = tuft(-0.62, 0.45, 0.08, 0.14); const el = tuft(-0.09, 0.33, 0.045, 0.1); // chest ruff, tail plume, breeches, belly fringe, elbow feathers
  sc.disp = (x, y, z) => { const tl = (lite ? sm(-0.6, -0.66, x) : sm(-0.7, -0.78, x)) * (y > 0.55 ? 1 : 0), be = sm(-0.52, -0.44, x) * sm(0.03, -0.04, x) * sm(0.46, 0.4, y) * sm(0.13, 0.08, abs(z)), s = noise(x * 34 + y * 13, y * 13 - x * 9, z * 36) * 0.6 + 0.26 * noise(x * 70 + y * 22, y * 22 - x * 16, z * 74) + 0.28; return (0.011 * ru(x, y) + 0.027 * tl + (lite ? 0.017 * br(x, y) : 0) + 0.017 * be + 0.015 * el(x, y)) * s; };
  const G = 0xdfa453, G2 = 0xb57434, C = 0xf3d6a4;
  const coat = (x, y, z, n, o) => { const j = jit(x, y, z), c = max(sm(0.44, 0.36, y + j * 2) * 0.8, o === 'tail' ? sm(0.2, -0.6, n[1]) * 0.9 : 0, br(x, y) * sm(0.1, -0.4, n[0]), o === 'hind' && y < 0.12 ? 0.7 : 0, 0.55 * ru(x, y)); return [...mul(mixc(mixc(G2, G, clamp(0.35 + 0.8 * sm(0.75, 0.5, y) + 0.4 * noise(x * 22, y * 40, z * 40))), C, clamp(c)), furTone(x, y, z)), 1]; };
  const hc = (x, y, z, n, o, X, Y, Z) => (o === 'ear' ? [...mul(G2, furTone(X, Y, Z) * 1.12), 1] : [...mul(mixc(mixc(G, G2, 0.15 + 0.25 * sm(0.03, 0.08, y)), C, clamp(max(sm(0.1, 0.13, x) * 0.7, sm(-0.03, -0.055, y) * 0.8))), furTone(X, Y, Z, 0.8)), 0.9]);
  return assemble('golden', p, sc, q, t, { ...size('golden', lite, p, sc, T, N), paint: coat, headPaint: hc, eyes: { iris: 0x3a2010, irisR: 0.74, lid: G2 } });
}

// ---------------------------------------------------------------- Dachshund
export function dachshund(lite = false) {
  const p = { S: [0, 0.25], E: [-0.046, 0.17], W: [-0.004, 0.072], F: [0.026, 0], sz: 0.088, fz: 0.084, H: [-0.66, 0.262], N: [-0.6, 0.176], K: [-0.728, 0.1], R: [-0.705, 0], hz: 0.078, rz: 0.084, neck: [0.02, 0.33], head: [0.2, 0.515], hs: 1.18, hinge: [0.01, -0.033], gape: 0.34, ear: [-0.02, 0.03, 0.062], eye: [0.068, 0.01, 0.038], er: 0.0158, gaze: 0.5, lid: 0.5, noseX: 0.236, earTop: 0.1, headW: 0.17, tail: [[-0.76, 0.32, 0], [-0.86, 0.35, 0], [-0.94, 0.41, 0]], lie: 0.13, lowY: 0.092, floppy: 0.7, cutAt: 0.3, lo: [-1.12, -0.01, -0.3] };
  const { T, N } = spine(p), sc = new Sculpt(), t = { ua: [0.052, 0.042], fa: [0.04, 0.033, 0.028], th: [0.076, 0.054], sh: [0.046, 0.034, 0.027], pw: 0.98 };
  sc.add(trunk(T, N, p, { ribL: 0.26, ribH: 0.112, ribW: 0.108, ribY: 0.022, chX: 0.045, chY: 0.01, ch: [0.084, 0.096, 0.086], wiY: 0.092, back: 0.074, br: 0.054, tuckY: 0.012, loinY: 0.014, loin: [0.094, 0.092], croup: [0.094, 0.09, 0.092], sh: [0.066, 0.086, 0.036], ham: [0.09, 0.09, 0.048], nkY: 0.075, nr: [0.096, 0.072], throat: [0.074, 0.1, 0.078] }), legs(p, t),
    run([[-0.74, 0.315, 0, 0.03], [-0.85, 0.335, 0, 0.024], [-0.94, 0.39, 0, 0.018], [-1.0, 0.47, 0, 0.009]], ['tail0', 'tail1', 'tail2']));
  const q = { skull: [0.083, 0.064, 0.07], fore: [0.044, 0.038, 0.046], my: -0.014, my1: -0.024, ml: 0.204, mr: [0.037, 0.0245], mz: 0.98, lip: 0.019, lr: [0.018, 0.012], ck: [0.01, -0.028, 0.044], ckr: [0.047, 0.042, 0.03], ny: -0.011, jl: 0.17, jy: -0.054, jr: [0.024, 0.0145], jz: 1.14 };
  const H = head(p, q), { P } = place(p); sc.add(H.prims, drop(P, p.hs, { at: [-0.026, 0.034, 0.058], to: [0.004, -0.104, 0.086], w: 0.0195, b: 1.65, sk: 1.6 })); sc.cut(H.cuts);
  const R = 0x8a3e1a, R2 = 0x4e1f0e, C = 0xb8622e;
  const coat = (x, y, z, n, o) => { const j = jit(x, y, z), c = max(sm(0.2, 0.13, y + j) * 0.7, sm(0.02, 0.08, x + j - abs(z) * 0.5) * sm(0.45, 0.3, y) * 0.8); return [...mul(mixc(mixc(R, R2, clamp(sm(0.26, 0.36, y + j) * 0.55)), C, clamp(c)), furTone(x, y, z, 0.6)), 0.5]; };
  const hc = (x, y, z, n, o, X, Y, Z) => (o === 'ear' ? [...mul(R2, furTone(X, Y, Z) * 1.2), 0.5] : [...mul(mixc(mixc(R, R2, 0.25 * sm(0.02, 0.07, y)), C, clamp(max(sm(0.1, 0.16, x) * 0.5, sm(-0.03, -0.05, y) * 0.8))), furTone(X, Y, Z, 0.6)), 0.5]);
  return assemble('dachshund', p, sc, q, t, { ...size('dachshund', lite, p, sc, T, N, { hBody: 0.0195 }), paint: coat, headPaint: hc, eyes: { iris: 0x3a1e10, irisR: 0.74, lid: R2 } });
}

// ---------------------------------------------------------------- Chihuahua (sculpted at double size)
export function chihuahua(lite = false) {
  const p = { S: [0, 0.42], E: [-0.05, 0.295], W: [-0.002, 0.108], F: [0.024, 0], sz: 0.072, fz: 0.07, H: [-0.36, 0.435], N: [-0.3, 0.285], K: [-0.45, 0.15], R: [-0.425, 0], hz: 0.068, rz: 0.076, neck: [0.015, 0.51], head: [0.125, 0.72], hs: 1.5, hinge: [0.006, -0.036], gape: 0.36, ear: [-0.03, 0.048, 0.05], eye: [0.06, -0.002, 0.045], er: 0.0208, gaze: 0.56, lid: 0.72, noseX: 0.136, earTop: 0.18, headW: 0.18, tail: [[-0.43, 0.49, 0], [-0.485, 0.58, 0], [-0.47, 0.67, 0]], lie: 0.15, lowY: 0.13, floppy: 0.24 };
  const { T, N } = spine(p), sc = new Sculpt(), t = { ua: [0.046, 0.034], fa: [0.029, 0.022, 0.019], th: [0.074, 0.046], sh: [0.04, 0.026, 0.02], pw: 0.78 };
  sc.add(trunk(T, N, p, { ribL: 0.155, ribH: 0.116, ribW: 0.094, ribY: 0.022, chX: 0.03, chY: 0.016, ch: [0.068, 0.088, 0.07], wiY: 0.098, back: 0.076, br: 0.048, loin: [0.08, 0.074], loinY: 0.022, croup: [0.08, 0.08, 0.078], sh: [0.058, 0.092, 0.032], ham: [0.08, 0.1, 0.042], nkY: 0.08, nr: [0.078, 0.066], throat: [0.06, 0.09, 0.064] }), legs(p, t),
    run([[-0.42, 0.485, 0, 0.022], [-0.485, 0.565, 0, 0.022], [-0.49, 0.65, 0, 0.018], [-0.45, 0.71, 0, 0.008]], ['tail0', 'tail1', 'tail2']));
  const q = { skull: [0.08, 0.079, 0.08], fore: [0.046, 0.05, 0.056], my: -0.03, my1: -0.034, ml: 0.108, mr: [0.034, 0.0225], mz: 1.0, lip: 0.017, lr: [0.015, 0.011], ck: [0.008, -0.034, 0.046], ckr: [0.046, 0.042, 0.032], ny: -0.022, jl: 0.09, jy: -0.063, jr: [0.021, 0.0135], jz: 1.14 };
  const H = head(p, q), { P } = place(p); sc.add(H.prims, prick(P, 1, { at: [-0.032, 0.04, 0.05], to: [-0.03, 0.158, 0.118], w: 0.066, w1: 0.012, th: 0.0125, yaw: 0.5 })); sc.cut(H.cuts);
  const A = 0xd8a05c, A2 = 0xa46a34, C = 0xf6e6cc;
  const coat = (x, y, z, n, o) => { const j = jit(x, y, z), c = max(sm(0.37, 0.31, y + j), sm(0, 0.05, x + j * 1.5 - abs(z) * 0.4 - max(0, y - 0.55) * 0.5), (o === 'fore' || o === 'hind') && y < 0.13 + j ? 1 : 0); return [...mul(mixc(mixc(A, A2, sm(0.46, 0.55, y + j) * 0.6), C, clamp(c)), furTone(x, y, z, 0.6)), 0.55]; };
  const hc = (x, y, z, n, o, X, Y, Z) => (o === 'ear' ? (earIn(n, z) ? pinkEar(X, Y, Z, 0xdc9c88) : [...mul(mixc(A, A2, 0.6), furTone(X, Y, Z)), 0.5]) : [...mul(mixc(mixc(A, A2, 0.3 * sm(0.03, 0.08, y)), C, clamp(max(sm(0.075, 0.095, x), sm(-0.035, -0.055, y), sm(0.01, 0.004, abs(z)) * sm(0.03, 0.05, x)))), furTone(X, Y, Z, 0.6)), 0.5]);
  return assemble('chihuahua', p, sc, q, t, { ...size('chihuahua', lite, p, sc, T, N, { hBody: 0.0165, hHead: 0.0118, hFeet: 0.0125 }), paint: coat, headPaint: hc, eyes: { iris: 0x2e180e, irisR: 0.86, lid: A2 } });
}

// ---------------------------------------------------------------- Cat. Not impressed
export function cat(lite = false) {
  const p = { S: [0, 0.4], E: [-0.05, 0.275], W: [-0.006, 0.1], F: [0.024, 0], sz: 0.072, fz: 0.066, H: [-0.46, 0.42], N: [-0.38, 0.285], K: [-0.54, 0.15], R: [-0.512, 0], hz: 0.07, rz: 0.074, neck: [0.02, 0.48], head: [0.155, 0.63], hs: 1.32, hinge: [0.004, -0.034], gape: 0.3, ear: [-0.018, 0.05, 0.042], eye: [0.062, 0.004, 0.038], er: 0.0198, gaze: 0.34, look: 0.12, lid: 0.8, noseX: 0.108, earTop: 0.14, headW: 0.16, noseCol: 0xc8776c, tail: [[-0.55, 0.47, 0], [-0.68, 0.5, 0], [-0.76, 0.62, 0]], lie: 0.15, lowY: 0.12, floppy: 0.2, lo: [-1.02, -0.01, -0.3] };
  const { T, N } = spine(p), sc = new Sculpt(), t = { ua: [0.052, 0.04], fa: [0.035, 0.029, 0.026], th: [0.084, 0.054], sh: [0.047, 0.031, 0.025], pw: 0.92 };
  sc.add(trunk(T, N, p, { ribL: 0.19, ribH: 0.118, ribW: 0.1, ribY: 0.022, chX: 0.03, chY: 0.014, ch: [0.07, 0.09, 0.074], wiY: 0.096, back: 0.078, br: 0.052, loin: [0.096, 0.094], croup: [0.092, 0.092, 0.088], sh: [0.064, 0.1, 0.034], ham: [0.096, 0.112, 0.05], nkY: 0.076, nr: [0.086, 0.076], throat: [0.066, 0.086, 0.076] }), legs(p, t),
    run([[-0.53, 0.46, 0, 0.032], [-0.64, 0.475, 0, 0.03], [-0.74, 0.55, 0, 0.029], [-0.77, 0.67, 0, 0.028], [-0.73, 0.77, 0, 0.018]], ['tail0', { tail0: 0.4, tail1: 0.6 }, 'tail1', 'tail2']));
  const q = { skull: [0.078, 0.068, 0.08], fore: [0.044, 0.042, 0.054], my: -0.03, my1: -0.032, ml: 0.074, mr: [0.036, 0.025], mz: 1.3, lip: 0.018, lr: [0.018, 0.0165], ck: [0.014, -0.032, 0.05], ckr: [0.05, 0.044, 0.034], ny: -0.021, jl: 0.066, jy: -0.063, jr: [0.022, 0.0145], jz: 1.25, nz: 0.56, nh: 0.5 };
  const H = head(p, q), { P } = place(p); sc.add(H.prims, prick(P, 1, { at: [-0.018, 0.044, 0.046], to: [-0.012, 0.124, 0.064], w: 0.05, w1: 0.006, th: 0.0105, yaw: 0.36 })); sc.cut(H.cuts);
  const O = 0xd8873a, O2 = 0x9c4f1a, C = 0xf4dfc0, stripe = (u, v) => sm(0.15, 0.6, sin(u + 1.6 * v));
  const coat = (x, y, z, n, o) => { const j = jit(x, y, z), s = o === 'tail' ? stripe((x - y) * 46, 0) : o === 'fore' || o === 'hind' ? stripe(y * 70, noise(x * 12, y * 12, z * 12)) : stripe(x * 58 + (y - 0.42) * 14, noise(x * 9, y * 9, z * 9)), c = max(sm(0.33, 0.29, y + j) * (o === 'body' ? 1 : 0), sm(0.02, 0.07, x + j - abs(z) * 0.4 - max(0, y - 0.52)), y < 0.07 ? 0.9 : 0); return [...mul(mixc(mixc(O, O2, clamp(s * 0.75 + (y > 0.49 ? 0.25 : 0))), C, clamp(c)), furTone(x, y, z, 0.7)), 0.75]; };
  const hc = (x, y, z, n, o, X, Y, Z) => { if (o === 'ear') return earIn(n, z) ? pinkEar(X, Y, Z, 0xd99a88) : [...mul(O2, furTone(X, Y, Z) * 1.1), 0.6]; const a = abs(z), m = y > 0.03 ? sm(0.2, 0.7, sin(a * 330 + 1.2)) * sm(0.028, 0.045, y) : sm(0.045, 0.06, a) * sm(0.2, 0.7, sin(y * 260 - x * 60)), c = max(sm(0.066, 0.078, x) * sm(0.0, -0.012, y), sm(-0.042, -0.055, y)); return [...mul(mixc(mixc(O, O2, clamp(m * 0.85)), C, clamp(c)), furTone(X, Y, Z, 0.7)), 0.75]; };
  const bits = (md, pl) => { const w = { V: [], T: [] }; for (let i = 0; i <= 6; i++) for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.2832, r = 1 - i / 6.2; w.V.push([Math.cos(a) * r, i / 6, sin(a) * r - 0.25 * (i / 6) ** 2 * 0]); } for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) { const a = i * 3 + k, b = i * 3 + ((k + 1) % 3); w.T.push([a, a + 3, b], [b, a + 3, b + 3]); } for (const k of [-1, 1]) for (let i = 0; i < 4; i++) md.bit(w, { at: pl.P([0.088, -0.034 - i * 0.004, 0.017 * k]), rot: [k * (1.42 + (i - 1.5) * 0.16), 0, -0.18 + (i - 1.5) * 0.05], s: [0.0016, 0.12, 0.0016], col: 0xf4efe6, bone: 'head' }); };
  const gear = size('cat', lite, p, sc, T, N, { hBody: 0.0195, hHead: 0.0112 }); return assemble('cat', p, sc, q, t, { ...gear, paint: coat, headPaint: hc, bits: (md, pl) => { bits(md, pl); if (gear.bits) gear.bits(md, pl); }, eyes: { iris: 0xb8b83a, irisR: 1.02, slit: 1, lid: O2, white: 0x8a7a50 } });
}
void rgb; void cone; void ell;
