// The cast, sculpted out of code. Each builder returns bone geometry + dimensions.
// Bone-local axes: x = forward, y = up (limbs hang along -y), z = right.
import { Geo, M, T } from './geo.js';

const mix = (a, b, t) => {
  const f = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s;
  return f(16) | f(8) | f(0);
};
const bones = () => ({ hips: new Geo(), chest: new Geo(), head: new Geo(), jaw: new Geo(), eyes: new Geo(), xeyes: new Geo(), earL: new Geo(), earR: new Geo(), armUL: new Geo(), armUR: new Geo(), armFL: new Geo(), armFR: new Geo(), thighL: new Geo(), thighR: new Geo(), shinL: new Geo(), shinR: new Geo(), footL: new Geo(), footR: new Geo(), tail0: new Geo(), tail1: new Geo(), tail2: new Geo() });
const both = (f) => { f('L', -1); f('R', 1); };

// --- shared parts -----------------------------------------------------------
function eyes(b, { x, y, z, r = 0.04, iris = 0x2a1608, white = 0xfff8ea, brow, browCol = 0x1a100a, tilt = 0.45, lid }) {
  both((s, k) => {
    b.eyes.ball(x, y, z * k, r * 0.55, r * 1.05, r, white, { n: 8, k: 4 });
    b.eyes.ball(x + r * 0.34, y - r * 0.05, z * k - k * r * 0.16, r * 0.34, r * 0.72, r * 0.62, iris, { n: 6, k: 4 });
    b.eyes.box(x + r * 0.7, y + r * 0.3, z * k + r * 0.12, r * 0.12, r * 0.34, r * 0.34, 0xffffff);
    if (lid) b.eyes.at(M.trs([x + r * 0.05, y + r * 0.62, z * k], [-k * tilt * 0.6, 0, -0.25])).box(0, 0, 0, r * 1.5, r * 0.8, r * 2.3, lid).at(null);
    if (brow) b.head.at(M.trs([x + r * 0.35, y + r * 1.45, z * k], [-k * tilt, 0, -0.2])).box(0, 0, 0, r * 0.9, r * brow, r * 2.5, browCol).at(null);
    b.xeyes.at(M.trs([x + r * 0.4, y, z * k], [0.78, 0, 0])).box(0, 0, 0, r * 0.5, r * 0.5, r * 2.6, 0x160c08).at(null);
    b.xeyes.at(M.trs([x + r * 0.4, y, z * k], [-0.78, 0, 0])).box(0, 0, 0, r * 0.5, r * 0.5, r * 2.6, 0x160c08).at(null);
  });
}
function paw(g, y, r, col, pad = 0x3a2420, glove) {
  g.ball(0.01, y, 0, r * 1.05, r, r * 1.1, col, { n: 8, k: 4, tile: glove ? T.leather : T.fur });
  if (!glove) for (const z of [-0.55, 0, 0.55]) g.ball(r * 0.55, y - r * 0.62, z * r, r * 0.42, r * 0.42, r * 0.34, col, { n: 5, k: 3, tile: T.fur });
  if (!glove) g.ball(-r * 0.5, y - r * 0.55, 0, r * 0.45, r * 0.42, r * 0.5, pad, { n: 5, k: 3 });
}
function dogFoot(g, h, r, col, toe = col) {
  // digitigrade: ankle sits high and behind, paw is planted in front
  g.at(M.trs([0, 0, 0], [0, 0, 0.55])).loft([[0.02, r * 0.62, r * 0.6], [-h * 1.05, r * 0.6, r * 0.62]], col, { n: 6, tile: T.fur }).at(null);
  g.loft([[-h, r * 1.45, r * 1.05, r * 0.85], [-h + r * 0.5, r * 1.4, r * 1, r * 0.8], [-h + r * 1.05, r * 0.7, r * 0.7, r * 0.4]], toe, { n: 8, tile: T.fur });
  for (const z of [-0.6, 0, 0.6]) g.ball(r * 2.15, -h + r * 0.34, z * r, r * 0.42, r * 0.36, r * 0.34, toe, { n: 5, k: 3, tile: T.fur });
}
function tag(g, x, y, z, col = 0xffd23a) { g.at(M.trs([x, y, z], [0, 0, Math.PI / 2])).loft([[-0.008, 0.032, 0.032], [0.008, 0.032, 0.032]], col, { n: 8, tile: T.metal }).at(null); }
const collar = (g, y, rx, rz, col, cx = 0) => g.loft([[y - 0.022, rx, rz, cx], [y + 0.022, rx * 0.98, rz * 0.98, cx]], col, { n: 10, tile: T.leather });

// --- KAZOOMI MISHIBA: Shiba Inu --------------------------------------------
function kazoomi() {
  const b = bones();
  const O = 0xd97a26, O2 = 0xc2631a, C = 0xfbe9cc, K = 0x1d1513, R = 0xc81e24, W = 0xf4efe2;
  const dims = { thigh: 0.36, shin: 0.33, ankle: 0.12, hipW: 0.105, upper: 0.27, fore: 0.27, shW: 0.2, pelvisH: 0.17, chestH: 0.29, neckH: 0.09, tail: [[-0.15, 0.14, 0], 0.16], hs: 1.3 };
  const body = (x, y, z, nx) => (nx > 0.45 && Math.abs(z) < 0.12 ? C : (y > 0.12 && nx < 0 ? O2 : O));
  b.hips.loft([[-0.07, 0.12, 0.15], [0.02, 0.155, 0.185], [0.13, 0.135, 0.165]], W, { n: 10, tile: T.cloth });
  collar(b.hips, 0.12, 0.147, 0.177, K); b.hips.box(0.15, 0.09, 0.02, 0.03, 0.05, 0.05, K, { tile: T.cloth });
  b.hips.at(M.trs([0.155, 0, 0.045], [0.18, 0, 0.1])).box(0, 0, 0, 0.015, 0.2, 0.04, K, { tile: T.cloth }).at(M.trs([0.155, 0.01, -0.01], [-0.2, 0, 0.14])).box(0, 0, 0, 0.015, 0.17, 0.04, K, { tile: T.cloth }).at(null);
  b.chest.loft([[-0.05, 0.125, 0.155], [0.08, 0.145, 0.19], [0.2, 0.17, 0.225, 0.01], [0.29, 0.135, 0.185], [0.37, 0.085, 0.1]], body, { n: 10, tile: T.fur });
  // fluffy bib + scar
  b.chest.ball(0.1, 0.27, 0, 0.085, 0.1, 0.12, C, { tile: T.fur, n: 7 });
  b.chest.at(M.trs([0.166, 0.11, 0], [0.75, 0, 0.08])).box(0, 0, 0, 0.02, 0.018, 0.27, 0x7d1e18).at(null);
  // head
  const face = (x, y, z, nx, ny) => (y < 0.115 || (x > 0.1 && Math.abs(z) > 0.1 && y < 0.17) ? C : (x > 0.13 && y > 0.235 && Math.abs(Math.abs(z) - 0.065) < 0.03 ? C : O));
  b.head.ball(0.03, 0.16, 0, 0.175, 0.165, 0.185, face, { n: 10, k: 7, tile: T.fur });
  both((s, k) => b.head.ball(0.07, 0.1, 0.115 * k, 0.1, 0.085, 0.085, C, { n: 7, k: 4, tile: T.fur }));
  b.head.at(M.r(0, 0, -Math.PI / 2)).loft([[0.12, 0.062, 0.088, -0.115], [0.24, 0.05, 0.065, -0.115], [0.32, 0.036, 0.046, -0.118]], (x, y, z) => (y > 0.145 && Math.abs(z) < 0.03 ? O : C), { n: 8, tile: T.fur }).at(null);
  b.head.ball(0.325, 0.142, 0, 0.026, 0.024, 0.032, K, { n: 6, k: 4 });
  b.jaw.at(M.r(0, 0, -Math.PI / 2)).loft([[-0.02, 0.022, 0.066, 0.01], [0.13, 0.02, 0.05, 0.012], [0.185, 0.013, 0.034, 0.008]], C, { n: 7, tile: T.fur }).at(null);
  b.jaw.box(0.09, 0.008, 0, 0.15, 0.012, 0.05, 0xe0566a);
  dims.jawAt = [0.11, 0.075, 0];
  eyes(b, { x: 0.18, y: 0.185, z: 0.082, r: 0.036, brow: 0.6, browCol: K, tilt: 0.5, iris: 0x5a1408 });
  both((s, k) => { const e = b['ear' + s]; e.at(M.trs([0, 0, 0], [k * 0.22, 0, 0.05])).loft([[0, 0.055, 0.062], [0.08, 0.04, 0.045], [0.165, 0.006, 0.006]], (x, y, z, nx) => (nx > 0.5 ? 0xe9b9a0 : O), { n: 6, tile: T.fur }).at(null); });
  dims.ear = [0.0, 0.275, 0.105];
  both((s, k) => {
    b['armU' + s].loft([[0.05, 0.07, 0.07], [-0.08, 0.075, 0.072], [-0.27, 0.052, 0.052]], O, { n: 7, tile: T.fur });
    const f = b['armF' + s];
    f.loft([[0.03, 0.054, 0.054], [-0.14, 0.056, 0.055]], O, { n: 7, tile: T.fur });
    f.loft([[-0.12, 0.066, 0.066], [-0.23, 0.06, 0.06]], R, { n: 8, tile: T.leather });
    paw(f, -0.285, 0.076, R, 0, true);
    for (const z of [-0.035, 0, 0.035]) f.box(0.055, -0.325, z, 0.03, 0.02, 0.02, 0xe8e8f0, { tile: T.metal });
    const pant = (x, y, z, nx, ny, nz) => (nz * k > 0.8 && y < -0.04 ? R : W);
    b['thigh' + s].loft([[0.06, 0.095, 0.09], [-0.1, 0.108, 0.1], [-0.36, 0.09, 0.086]], pant, { n: 8, tile: T.cloth });
    b['shin' + s].loft([[0.05, 0.088, 0.085], [-0.2, 0.108, 0.105], [-0.31, 0.12, 0.118]], pant, { n: 8, tile: T.cloth });
    dogFoot(b['foot' + s], 0.12, 0.06, O, C);
  });
  const curl = [0.075, 0.075, 0.06];
  b.tail0.tube([[0, 0, 0], [-0.12, 0.06, 0], [-0.13, 0.18, 0]], [0.05, 0.075, curl[0]], O, { tile: T.fur });
  b.tail1.tube([[0, 0, 0], [0.05, 0.05, 0], [0.11, 0.045, 0]], curl, O, { tile: T.fur });
  b.tail2.tube([[0, 0, 0], [0.05, -0.03, 0], [0.05, -0.09, 0]], [0.06, 0.05, 0.012], C, { tile: T.fur });
  dims.tailSeg = [[-0.13, 0.18, 0], [0.1, 0.045, 0]];
  return { b, dims };
}

// --- PAWL PHOENIX: Standard Poodle, vertical hair, no doubts --------------------
function pawl() {
  const b = bones();
  const P = 0xe9d6b8, P2 = 0xf7ead2, K = 0x201412, R = 0xc4201c, R2 = 0x941512, H = 0xffd85a, H2 = 0xf0b428;
  const dims = { thigh: 0.4, shin: 0.38, ankle: 0.13, hipW: 0.095, upper: 0.29, fore: 0.29, shW: 0.205, pelvisH: 0.18, chestH: 0.29, neckH: 0.13, tail: [[-0.12, 0.12, 0], 0.5], hs: 1.22 };
  b.hips.loft([[-0.16, 0.17, 0.2], [-0.02, 0.14, 0.17], [0.13, 0.125, 0.155]], R, { n: 10, tile: T.cloth });
  collar(b.hips, 0.11, 0.142, 0.17, K); b.hips.box(0.145, 0.09, 0, 0.03, 0.055, 0.06, K);
  b.hips.at(M.trs([0.16, -0.03, 0.05], [0.2, 0, 0.12])).box(0, 0, 0, 0.015, 0.24, 0.045, K).at(M.trs([0.16, -0.01, -0.03], [-0.25, 0, 0.16])).box(0, 0, 0, 0.015, 0.2, 0.045, K).at(null);
  const gi = (x, y, z, nx) => (nx > 0.3 && Math.abs(z) < 0.02 + (y - 0.02) * 0.36 ? P : R);
  b.chest.loft([[-0.05, 0.128, 0.158], [0.08, 0.145, 0.185], [0.2, 0.165, 0.225], [0.3, 0.13, 0.19], [0.36, 0.08, 0.09]], gi, { n: 12, tile: T.cloth });
  both((s, k) => b.chest.at(M.trs([0.15, 0.16, 0.075 * k], [k * -0.4, 0, 0.1])).box(0, 0, 0, 0.03, 0.27, 0.035, R2, { tile: T.cloth }).at(null));
  b.chest.loft([[0.3, 0.08, 0.085], [0.44, 0.065, 0.068]], P, { n: 7, tile: T.curly });
  b.head.ball(0.02, 0.13, 0, 0.135, 0.135, 0.135, P, { n: 9, k: 6, tile: T.fur });
  b.head.at(M.r(0, 0, -Math.PI / 2)).loft([[0.08, 0.055, 0.07, -0.11], [0.25, 0.038, 0.042, -0.1], [0.36, 0.03, 0.034, -0.098]], P2, { n: 7, tile: T.fur }).at(null);
  b.head.ball(0.365, 0.115, 0, 0.026, 0.024, 0.03, K, { n: 6, k: 4 });
  b.jaw.at(M.r(0, 0, -Math.PI / 2)).loft([[-0.02, 0.02, 0.05, 0.01], [0.17, 0.017, 0.033, 0.012], [0.22, 0.01, 0.024, 0.008]], P, { n: 7, tile: T.fur }).at(null);
  b.jaw.box(0.1, 0.008, 0, 0.17, 0.012, 0.034, 0xe0566a);
  // goatee
  b.jaw.ball(0.17, -0.035, 0, 0.03, 0.04, 0.025, H2, { n: 6, k: 4, tile: T.curly });
  dims.jawAt = [0.1, 0.058, 0];
  eyes(b, { x: 0.125, y: 0.155, z: 0.062, r: 0.032, brow: 0.8, browCol: H2, tilt: 0.42, iris: 0x1c2a55 });
  // THE HAIR is its own bone so it can be weaponised
  const hair = new Geo();
  hair.loft([[-0.04, 0.115, 0.13], [0.04, 0.13, 0.145], [0.34, 0.15, 0.16], [0.4, 0.155, 0.165]], (x, y, z, nx, ny) => (ny > 0.8 ? 0xffeb9a : (Math.round(y * 14) % 2 ? H : H2)), { n: 10, tile: T.curly });
  b.hair = hair; dims.hair = [0.0, 0.235, 0];
  both((s, k) => { b['ear' + s].ball(0, -0.05, 0.015 * k, 0.06, 0.075, 0.045, P2, { n: 7, k: 4, tile: T.curly }); b['ear' + s].ball(-0.005, -0.15, 0.025 * k, 0.08, 0.09, 0.06, P2, { n: 8, k: 5, tile: T.curly }); });
  dims.ear = [-0.01, 0.2, 0.125]; dims.floppy = 1;
  both((s) => {
    b['armU' + s].loft([[0.06, 0.088, 0.088], [-0.07, 0.086, 0.086]], R, { n: 8, tile: T.cloth });
    b['armU' + s].loft([[-0.05, 0.055, 0.055], [-0.29, 0.043, 0.043]], P, { n: 7, tile: T.fur });
    const f = b['armF' + s];
    f.loft([[0.02, 0.045, 0.045], [-0.17, 0.042, 0.042]], P, { n: 7, tile: T.fur });
    f.ball(0, -0.2, 0, 0.088, 0.075, 0.088, P2, { n: 8, k: 5, tile: T.curly });
    paw(f, -0.305, 0.068, P);
    b['thigh' + s].loft([[0.06, 0.09, 0.088], [-0.12, 0.1, 0.095], [-0.4, 0.088, 0.085]], R, { n: 8, tile: T.cloth });
    b['shin' + s].loft([[0.05, 0.086, 0.084], [-0.24, 0.1, 0.1]], R, { n: 8, tile: T.cloth });
    b['shin' + s].ball(0, -0.315, 0, 0.1, 0.085, 0.1, P2, { n: 8, k: 5, tile: T.curly });
    dogFoot(b['foot' + s], 0.13, 0.054, P);
  });
  b.tail0.tube([[0, 0, 0], [-0.07, 0.06, 0]], [0.03, 0.025], P, { tile: T.fur });
  b.tail1.tube([[0, 0, 0], [-0.05, 0.08, 0]], [0.025, 0.022], P, { tile: T.fur });
  b.tail2.ball(-0.02, 0.05, 0, 0.08, 0.08, 0.08, P2, { n: 8, k: 5, tile: T.curly });
  dims.tailSeg = [[-0.07, 0.06, 0], [-0.05, 0.08, 0]];
  return { b, dims };
}

// --- SUB-WOOFER: Siberian Husky, cryo-bass ninja --------------------------------
function subwoofer() {
  const b = bones();
  const G = 0x4b5160, G2 = 0x343844, W = 0xf1f4f6, K = 0x14161d, B = 0x1f6fd6, B2 = 0x114694, Y = 0xb9c4cf;
  const dims = { thigh: 0.37, shin: 0.35, ankle: 0.13, hipW: 0.115, upper: 0.29, fore: 0.28, shW: 0.225, pelvisH: 0.17, chestH: 0.31, neckH: 0.09, tail: [[-0.14, 0.1, 0], 0.35], hs: 1.3 };
  b.hips.loft([[-0.08, 0.13, 0.165], [0.02, 0.16, 0.195], [0.13, 0.14, 0.175]], K, { n: 10, tile: T.cloth });
  collar(b.hips, 0.12, 0.155, 0.188, B2); b.hips.box(0.158, 0.12, 0, 0.02, 0.06, 0.08, Y, { tile: T.metal });
  b.hips.at(M.trs([0.165, -0.06, 0], [0, 0, 0.12])).box(0, 0, 0, 0.02, 0.32, 0.15, B, { tile: T.cloth, taper: 0.9 }).at(M.trs([-0.165, -0.06, 0], [0, 0, -0.12])).box(0, 0, 0, 0.02, 0.32, 0.15, B, { tile: T.cloth, taper: 0.9 }).at(null);
  const vest = (x, y, z, nx, ny, nz) => (Math.abs(z) < 0.13 && Math.abs(nx) > 0.3 ? B : (Math.abs(nz) > 0.8 ? K : B2));
  b.chest.loft([[-0.05, 0.135, 0.165], [0.08, 0.155, 0.2], [0.21, 0.18, 0.245], [0.31, 0.15, 0.21], [0.38, 0.1, 0.12]], vest, { n: 10, tile: T.cloth });
  // chest-mounted woofer
  const spk = new Geo();
  spk.at(M.trs([0.165, 0.17, 0], [0, 0, -Math.PI / 2])).loft([[0, 0.115, 0.115], [0.035, 0.115, 0.115]], Y, { n: 12, tile: T.metal })
    .loft([[0.034, 0.098, 0.098], [0.042, 0.092, 0.092]], K, { n: 12 }).loft([[0.042, 0.075, 0.075], [0.05, 0.03, 0.03]], 0x2c303b, { n: 12 }).ball(0, 0.05, 0, 0.032, 0.022, 0.032, 0x6fc4ff, { n: 8, k: 4 }).at(null);
  b.speaker = spk;
  both((s, k) => b.chest.at(M.trs([0, 0.31, 0.19 * k], [k * 0.35, 0, 0])).box(0, 0, 0, 0.22, 0.05, 0.15, B, { tile: T.leather, taper: 0.8 }).at(null));
  b.chest.ball(-0.02, 0.36, 0, 0.13, 0.08, 0.14, W, { n: 8, k: 4, tile: T.fur });
  const face = (x, y, z, nx) => {
    if (x > 0.06 && y < 0.235 && Math.abs(z) > 0.02 && y > 0.1) return W;
    if (y > 0.2 && Math.abs(z) < 0.022) return W;
    return y > 0.13 ? G2 : G;
  };
  b.head.ball(0.02, 0.165, 0, 0.17, 0.165, 0.18, face, { n: 12, k: 8, tile: T.fur });
  both((s, k) => b.head.ball(0.0, 0.11, 0.135 * k, 0.09, 0.1, 0.07, W, { n: 7, k: 4, tile: T.fur }));
  // mask over snout
  b.head.at(M.r(0, 0, -Math.PI / 2)).loft([[0.08, 0.088, 0.135, -0.1], [0.2, 0.075, 0.09, -0.108], [0.33, 0.05, 0.056, -0.108]], (x, y, z, nx, ny) => (Math.abs(z) < 0.016 ? B2 : B), { n: 9, tile: T.leather }).at(null);
  for (const z of [-0.045, 0.045]) for (const x of [0.2, 0.235]) b.head.box(x, 0.12, z * (x > 0.21 ? 1.25 : 1.45), 0.012, 0.035, 0.012, K);
  b.head.at(M.trs([-0.02, 0.105, 0], [0, 0, 0.16])).loft([[-0.035, 0.185, 0.2], [0.04, 0.183, 0.195]], B, { n: 12, cap: false, tile: T.leather }).at(null);
  b.jaw.at(M.r(0, 0, -Math.PI / 2)).loft([[-0.02, 0.022, 0.07, 0.01], [0.13, 0.02, 0.055, 0.012], [0.18, 0.013, 0.038, 0.008]], B2, { n: 7, tile: T.leather }).at(null);
  b.jaw.box(0.09, 0.01, 0, 0.14, 0.012, 0.05, 0xe0566a);
  dims.jawAt = [0.12, 0.055, 0];
  eyes(b, { x: 0.165, y: 0.2, z: 0.078, r: 0.036, brow: 0.6, browCol: K, tilt: 0.55, iris: 0x2fa8ff, white: 0xf6fbff });
  both((s, k) => { b['ear' + s].at(M.trs([0, 0, 0], [k * 0.12, 0, 0])).loft([[0, 0.055, 0.062], [0.1, 0.04, 0.042], [0.19, 0.006, 0.006]], (x, y, z, nx) => (nx > 0.5 ? 0xd9b8b8 : G2), { n: 6, tile: T.fur }).at(null); });
  dims.ear = [-0.01, 0.29, 0.1];
  both((s) => {
    b['armU' + s].loft([[0.04, 0.074, 0.074], [-0.1, 0.082, 0.078], [-0.29, 0.056, 0.056]], G, { n: 7, tile: T.fur });
    const f = b['armF' + s];
    f.loft([[0.03, 0.058, 0.058], [-0.06, 0.06, 0.06]], G, { n: 7, tile: T.fur });
    f.loft([[-0.04, 0.074, 0.074], [-0.22, 0.066, 0.066]], (x, y) => (Math.round(y * 22) % 2 ? B : B2), { n: 8, tile: T.leather });
    paw(f, -0.29, 0.08, W);
    b['thigh' + s].loft([[0.06, 0.1, 0.095], [-0.12, 0.108, 0.1], [-0.37, 0.078, 0.076]], K, { n: 8, tile: T.cloth });
    b['shin' + s].loft([[0.04, 0.08, 0.08], [-0.1, 0.086, 0.084], [-0.33, 0.066, 0.066]], (x, y) => (Math.round(y * 18) % 2 ? B : B2), { n: 8, tile: T.leather });
    dogFoot(b['foot' + s], 0.13, 0.062, W);
  });
  b.tail0.tube([[0, 0, 0], [-0.1, 0.1, 0]], [0.05, 0.085], G2, { tile: T.fur });
  b.tail1.tube([[0, 0, 0], [-0.06, 0.13, 0]], [0.085, 0.09], G, { tile: T.fur });
  b.tail2.tube([[0, 0, 0], [0.03, 0.1, 0], [0.09, 0.15, 0]], [0.09, 0.07, 0.015], W, { tile: T.fur });
  dims.tailSeg = [[-0.1, 0.1, 0], [-0.06, 0.13, 0]];
  return { b, dims };
}

// --- SCORPOOCH: Dachshund, undead, long ----------------------------------------
function scorpooch() {
  const b = bones();
  const N = 0x5a2a16, N2 = 0x3b190d, C = 0xd08a4a, Y = 0xf2b414, Y2 = 0xb97a08, K = 0x17120f, S = 0xc9ccd2;
  const dims = { thigh: 0.24, shin: 0.22, ankle: 0.1, hipW: 0.1, upper: 0.23, fore: 0.23, shW: 0.17, pelvisH: 0.3, chestH: 0.38, neckH: 0.08, tail: [[-0.12, 0.1, 0], 0.4], hs: 1.28 };
  b.hips.loft([[-0.07, 0.11, 0.145], [0.04, 0.135, 0.165], [0.17, 0.125, 0.148], [0.32, 0.128, 0.15]], (x, y, z, nx) => (y > 0.1 ? (nx > 0.4 ? C : N) : K), { n: 10, tile: T.fur });
  collar(b.hips, 0.08, 0.142, 0.17, Y2); b.hips.box(0.145, 0.08, 0, 0.02, 0.055, 0.07, S, { tile: T.metal });
  b.hips.at(M.trs([0.145, -0.06, 0], [0, 0, 0.1])).box(0, 0, 0, 0.02, 0.24, 0.13, Y, { tile: T.cloth, taper: 0.9 }).at(M.trs([-0.145, -0.06, 0], [0, 0, -0.1])).box(0, 0, 0, 0.02, 0.24, 0.13, Y, { tile: T.cloth, taper: 0.9 }).at(null);
  const vest = (x, y, z, nx, ny, nz) => (y < 0.04 ? (nx > 0.4 ? C : N) : (Math.abs(z) < 0.11 && Math.abs(nx) > 0.3 ? Y : (Math.abs(nz) > 0.8 ? N : K)));
  b.chest.loft([[-0.06, 0.126, 0.148], [0.05, 0.132, 0.155], [0.16, 0.142, 0.172], [0.29, 0.152, 0.188], [0.38, 0.12, 0.16], [0.44, 0.075, 0.085]], vest, { n: 10, tile: T.cloth });
  both((s, k) => { b.chest.at(M.trs([0, 0.385, 0.145 * k], [k * 0.4, 0, 0])).box(0, 0, 0, 0.19, 0.045, 0.12, Y, { tile: T.leather, taper: 0.8 }).at(null); });
  b.chest.at(M.trs([0.152, 0.24, 0], [0.78, 0, 0])).box(0, 0, 0, 0.02, 0.07, 0.07, S, { tile: T.metal }).at(null);
  // hood
  const face = (x, y, z, nx) => (x > 0.075 && y > 0.11 && y < 0.225 ? N : (Math.abs(z) < 0.03 ? K : Y));
  b.head.ball(0.0, 0.15, 0, 0.145, 0.15, 0.14, face, { n: 10, k: 7, tile: T.cloth });
  b.head.at(M.r(0, 0, -Math.PI / 2)).loft([[0.06, 0.075, 0.1, -0.11], [0.2, 0.055, 0.062, -0.105], [0.36, 0.04, 0.044, -0.095], [0.43, 0.034, 0.038, -0.092]], (x, y, z, nx, ny) => (x > 0.33 ? N2 : (ny > 0.75 ? N : (Math.abs(z) < 0.015 ? Y2 : Y))), { n: 8, tile: T.leather }).at(null);
  b.head.ball(0.44, 0.11, 0, 0.026, 0.026, 0.032, K, { n: 6, k: 4 });
  for (const x of [0.2, 0.24, 0.28]) both((s, k) => b.head.box(x, 0.1, (0.064 - (x - 0.2) * 0.12) * k, 0.012, 0.045, 0.01, K));
  b.jaw.at(M.r(0, 0, -Math.PI / 2)).loft([[-0.02, 0.022, 0.056, 0.01], [0.2, 0.018, 0.038, 0.01], [0.3, 0.012, 0.028, 0.006]], Y2, { n: 7, tile: T.leather }).at(null);
  b.jaw.box(0.14, 0.01, 0, 0.23, 0.012, 0.036, 0xe0566a);
  dims.jawAt = [0.1, 0.055, 0];
  // dead-white undead eyes
  eyes(b, { x: 0.128, y: 0.175, z: 0.062, r: 0.033, brow: 0.7, browCol: K, tilt: 0.6, iris: 0xf6f3e8, white: 0xf6f3e8 });
  both((s, k) => { b['ear' + s].loft([[0.02, 0.04, 0.022], [-0.1, 0.07, 0.028], [-0.2, 0.062, 0.022], [-0.25, 0.03, 0.012]], N2, { n: 7, tile: T.fur }); });
  dims.ear = [-0.02, 0.2, 0.14]; dims.floppy = 1.2;
  both((s) => {
    b['armU' + s].loft([[0.04, 0.066, 0.066], [-0.08, 0.072, 0.07], [-0.23, 0.052, 0.052]], N, { n: 7, tile: T.fur });
    const f = b['armF' + s];
    f.loft([[0.02, 0.054, 0.054], [-0.04, 0.056, 0.056]], N, { n: 7, tile: T.fur });
    f.loft([[-0.03, 0.068, 0.068], [-0.17, 0.062, 0.062]], (x, y) => (Math.round(y * 26) % 2 ? Y : Y2), { n: 8, tile: T.leather });
    paw(f, -0.235, 0.074, C);
    b['thigh' + s].loft([[0.05, 0.09, 0.088], [-0.1, 0.095, 0.09], [-0.24, 0.074, 0.072]], K, { n: 8, tile: T.cloth });
    b['shin' + s].loft([[0.03, 0.076, 0.076], [-0.2, 0.064, 0.064]], (x, y) => (Math.round(y * 24) % 2 ? Y : Y2), { n: 8, tile: T.leather });
    dogFoot(b['foot' + s], 0.1, 0.058, C);
  });
  b.tail0.tube([[0, 0, 0], [-0.12, 0.04, 0]], [0.04, 0.034], N, { tile: T.fur });
  b.tail1.tube([[0, 0, 0], [-0.12, 0.07, 0]], [0.034, 0.026], N, { tile: T.fur });
  b.tail2.tube([[0, 0, 0], [-0.1, 0.09, 0]], [0.026, 0.006], N2, { tile: T.fur });
  dims.tailSeg = [[-0.12, 0.04, 0], [-0.12, 0.07, 0]];
  return { b, dims };
}

// --- WOOF HAWKFIELD: English Bulldog, pro wrestler ------------------------------
function woof() {
  const b = bones();
  const W = 0xf3ebe0, B = 0xa9683a, P = 0xe7a99c, K = 0x1b1413, U = 0x2346b8, U2 = 0x162e80, G = 0xe6b422;
  const dims = { thigh: 0.31, shin: 0.28, ankle: 0.11, hipW: 0.155, upper: 0.29, fore: 0.28, shW: 0.31, pelvisH: 0.18, chestH: 0.31, neckH: 0.03, tail: [[-0.19, 0.1, 0], 0.7], hs: 1.22, lie: 0.27 };
  const fur = (x, y, z, nx) => (z > 0.02 && y > 0.1 && nx < 0.55 ? B : W);
  b.hips.loft([[-0.1, 0.16, 0.2], [0.02, 0.205, 0.25], [0.13, 0.205, 0.245]], (x, y, z, nx, ny, nz) => (Math.abs(nz) > 0.85 ? G : U), { n: 12, tile: T.cloth });
  collar(b.hips, 0.13, 0.215, 0.255, K); b.hips.box(0.215, 0.13, 0, 0.03, 0.1, 0.15, G, { tile: T.metal });
  b.chest.loft([[-0.07, 0.205, 0.245], [0.07, 0.225, 0.29], [0.21, 0.235, 0.34, 0.01], [0.32, 0.19, 0.29], [0.4, 0.12, 0.17]], fur, { n: 12, tile: T.fur });
  both((s, k) => b.chest.ball(0.15, 0.2, 0.12 * k, 0.1, 0.1, 0.14, W, { n: 8, k: 4, tile: T.fur }));
  collar(b.chest, 0.38, 0.16, 0.2, 0xb01818, 0.02); 
  for (let i = -3; i <= 3; i++) b.chest.at(M.trs([0.02 + Math.cos(i * 0.42) * 0.17, 0.38, Math.sin(i * 0.42) * 0.21], [0, -i * 0.42, -Math.PI / 2])).loft([[0, 0.02, 0.02], [0.05, 0.002, 0.002]], 0xe8e8f0, { n: 4, tile: T.metal }).at(null);
  const face = (x, y, z) => (z > 0.03 && y > 0.08 ? B : W);
  b.head.ball(0.02, 0.145, 0, 0.18, 0.15, 0.215, face, { n: 12, k: 7, tile: T.fur });
  // wrinkles
  for (const [y, w] of [[0.225, 0.2], [0.253, 0.16]]) b.head.at(M.trs([0.13 - (y - 0.225), y, 0], [0, 0, 0.2])).box(0, 0, 0, 0.05, 0.014, w, 0xb98a70).at(null);
  // jowls + short snout
  b.head.ball(0.18, 0.118, 0, 0.085, 0.06, 0.1, W, { n: 8, k: 5, tile: T.fur });
  both((s, k) => b.head.ball(0.165, 0.055, 0.095 * k, 0.085, 0.085, 0.065, W, { n: 8, k: 5, tile: T.fur }));
  b.head.ball(0.262, 0.14, 0, 0.026, 0.032, 0.045, K, { n: 7, k: 4 });
  b.jaw.at(M.r(0, 0, -Math.PI / 2)).loft([[-0.04, 0.032, 0.11, 0.012], [0.1, 0.034, 0.09, 0.0], [0.155, 0.024, 0.066, -0.004]], W, { n: 9, tile: T.fur }).at(null);
  b.jaw.box(0.08, 0.026, 0, 0.13, 0.014, 0.12, P);
  both((s, k) => b.jaw.at(M.trs([0.135, 0.022, 0.05 * k])).loft([[0, 0.016, 0.016], [0.062, 0.003, 0.003]], 0xfffbe8, { n: 5 }).at(null));
  dims.jawAt = [0.11, 0.02, 0];
  eyes(b, { x: 0.165, y: 0.188, z: 0.095, r: 0.034, brow: 1.1, browCol: B, tilt: 0.5, iris: 0x2a1608, lid: 0xd9b7a4 });
  // headband
  b.head.at(M.trs([0, 0.245, 0], [0, 0, 0.12])).loft([[-0.024, 0.162, 0.18], [0.024, 0.142, 0.16]], U, { n: 12, cap: false, tile: T.cloth }).at(null);
  both((s, k) => { b['ear' + s].at(M.trs([0, 0, 0], [k * 0.9, 0, 0])).loft([[0, 0.05, 0.045], [0.07, 0.045, 0.03], [0.11, 0.01, 0.01, 0.03]], k > 0 ? B : W, { n: 6, tile: T.fur }).at(null); });
  dims.ear = [-0.02, 0.245, 0.15]; dims.floppy = 0.5;
  both((s, k) => {
    b['armU' + s].loft([[0.06, 0.11, 0.105], [-0.09, 0.12, 0.112], [-0.29, 0.082, 0.08]], k > 0 ? B : W, { n: 8, tile: T.fur });
    const f = b['armF' + s];
    f.loft([[0.04, 0.085, 0.085], [-0.1, 0.098, 0.094], [-0.18, 0.076, 0.076]], W, { n: 8, tile: T.fur });
    f.loft([[-0.17, 0.088, 0.088], [-0.24, 0.084, 0.084]], U, { n: 9, tile: T.cloth });
    paw(f, -0.305, 0.1, W);
    b['thigh' + s].loft([[0.08, 0.13, 0.125], [-0.06, 0.142, 0.132], [-0.13, 0.13, 0.122]], U, { n: 9, tile: T.cloth });
    b['thigh' + s].loft([[-0.11, 0.115, 0.11], [-0.31, 0.088, 0.086]], W, { n: 8, tile: T.fur });
    b['shin' + s].loft([[0.04, 0.088, 0.088], [-0.02, 0.1, 0.1], [-0.27, 0.088, 0.088]], (x, y) => (y > -0.05 ? G : U2), { n: 9, tile: T.leather });
    const ft = b['foot' + s];
    ft.loft([[0.03, 0.085, 0.085], [-0.05, 0.085, 0.08, 0.01]], U2, { n: 8, tile: T.leather });
    ft.loft([[-0.11, 0.15, 0.09, 0.07], [-0.07, 0.15, 0.09, 0.07], [-0.02, 0.09, 0.075, 0.02]], (x, y) => (y < -0.085 ? G : U2), { n: 9, tile: T.leather });
  });
  b.tail0.ball(-0.02, 0.02, 0, 0.05, 0.045, 0.045, W, { n: 6, k: 4, tile: T.fur });
  b.tail1.ball(-0.01, 0.01, 0, 0.032, 0.03, 0.03, B, { n: 6, k: 4, tile: T.fur });
  b.tail2.ball(0, 0, 0, 0.012, 0.012, 0.012, B, { n: 4, k: 3 });
  dims.tailSeg = [[-0.045, 0.035, 0], [-0.02, 0.015, 0]];
  return { b, dims };
}

// --- SOFTWARE ENGINEER REPLACED BY AI: definitely a dog -------------------------
function swe() {
  const b = bones();
  const S = 0xe3ab87, S2 = 0xc98c6a, H = 0x4a2f1f, HD = 0x5f6672, HD2 = 0x474d58, J = 0x3a5688, J2 = 0x2d4570, K = 0x16151a, SH = 0xf0f0f0, BR = 0x7a4a22, BR2 = 0x4e2c12;
  const dims = { thigh: 0.42, shin: 0.4, ankle: 0.09, hipW: 0.1, upper: 0.31, fore: 0.29, shW: 0.2, pelvisH: 0.18, chestH: 0.33, neckH: 0.1, tail: [[-0.13, 0.1, 0], 0.3], hs: 1.14, human: true };
  b.hips.loft([[-0.09, 0.115, 0.155], [0.02, 0.135, 0.175], [0.1, 0.13, 0.17]], J, { n: 10, tile: T.denim });
  b.hips.loft([[0.05, 0.15, 0.19], [0.19, 0.155, 0.19]], HD2, { n: 10, tile: T.cloth });
  b.chest.loft([[-0.04, 0.152, 0.188], [0.1, 0.155, 0.2], [0.23, 0.155, 0.22], [0.33, 0.12, 0.18], [0.38, 0.075, 0.08]], HD, { n: 10, tile: T.cloth });
  // hood down the back, drawstrings, lanyard + VISITOR badge
  b.chest.ball(-0.1, 0.34, 0, 0.09, 0.075, 0.13, HD2, { n: 8, k: 5, tile: T.cloth });
  both((s, k) => b.chest.at(M.trs([0.15, 0.22, 0.04 * k], [0, 0, 0.15])).box(0, 0, 0, 0.012, 0.16, 0.012, SH).at(null));
  both((s, k) => b.chest.at(M.trs([0.155, 0.2, 0.055 * k], [k * -0.35, 0, 0.12])).box(0, 0, 0, 0.012, 0.28, 0.022, 0x18a0c8).at(null));
  dims.badge = [0.172, 0.05, 0];
  // the hoodie slogan patch
  dims.patch = [-0.158, 0.17, 0];
  b.chest.loft([[0.34, 0.066, 0.066], [0.45, 0.06, 0.06]], S2, { n: 8 });
  collar(b.chest, 0.41, 0.076, 0.076, 0xc81e24); tag(b.chest, 0.088, 0.375, 0);
  // head
  const face = (x, y, z, nx) => {
    if (y > 0.24 || (x < 0.02 && y > 0.1) || (y > 0.2 && nx < 0.35)) return H;
    if (y < 0.075 && x > 0.0) return 0xb98768; // stubble
    return S;
  };
  b.head.ball(0.035, 0.155, 0, 0.13, 0.165, 0.118, face, { n: 10, k: 8 });
  b.head.box(0.075, 0.035, 0, 0.12, 0.055, 0.1, 0xb98768, { taper: 1.15 });
  // hair tufts, 40 hours since last shower
  for (const [x, y, z, r] of [[0.1, 0.3, 0.03, 0.5], [0.06, 0.325, -0.04, 0.1], [-0.02, 0.33, 0.04, -0.3], [-0.08, 0.28, -0.05, -0.9], [-0.09, 0.25, 0.06, -1]]) b.head.at(M.trs([x, y, z], [0, 0, -r])).loft([[-0.03, 0.045, 0.045], [0.05, 0.004, 0.004]], H, { n: 5 }).at(null);
  both((s, k) => b.head.ball(0.03, 0.14, 0.122 * k, 0.025, 0.035, 0.014, S2, { n: 6, k: 4 }));
  // face-paint dog nose and whiskers
  b.head.at(M.r(0, 0, -Math.PI / 2)).loft([[0.14, 0.03, 0.026, -0.13], [0.185, 0.018, 0.018, -0.125]], S, { n: 6 }).at(null);
  b.head.ball(0.19, 0.13, 0, 0.022, 0.024, 0.03, K, { n: 6, k: 4 });
  both((s, k) => { for (const a of [-0.25, 0, 0.25]) b.head.at(M.trs([0.135, 0.1 + a * 0.05, 0.07 * k], [k * a, k * 0.6, 0])).box(0, 0, 0, 0.006, 0.006, 0.055, K).at(null); });
  b.jaw.box(0.05, -0.006, 0, 0.075, 0.03, 0.07, 0xb98768); b.jaw.box(0.05, 0.012, 0, 0.09, 0.012, 0.045, 0xe0566a);
  dims.jawAt = [0.075, 0.05, 0];
  eyes(b, { x: 0.142, y: 0.18, z: 0.05, r: 0.028, brow: 0.7, browCol: H, tilt: -0.35, iris: 0x3a4a2a });
  // glasses
  both((s, k) => {
    for (const [dy, dz, h, d] of [[0.036, 0, 0.01, 0.084], [-0.036, 0, 0.01, 0.084], [0, 0.04, 0.08, 0.01], [0, -0.04, 0.08, 0.01]]) b.head.box(0.172, 0.18 + dy, 0.052 * k + dz, 0.012, h, d, K);
    b.head.box(0.1, 0.19, 0.115 * k, 0.15, 0.012, 0.008, K);
  });
  b.head.box(0.176, 0.185, 0, 0.01, 0.01, 0.03, K);
  // headband with costume ears
  b.head.at(M.trs([0.0, 0.165, 0], [0, 0, 0.05])).loft([[-0.0, 0.02, 0.137], [0.001, 0.02, 0.137]], K, { n: 8, cap: false }).at(null);
  for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; b.head.at(M.trs([-0.005, 0.165 + Math.sin(a) * 0.172, Math.cos(a) * 0.128], [a * -1 + Math.PI / 2, 0, 0])).box(0, 0, 0, 0.026, 0.012, 0.062, K).at(null); }
  both((s, k) => b['ear' + s].at(M.trs([0, 0, 0], [k * 0.75, 0, 0])).loft([[0, 0.032, 0.03], [0.05, 0.045, 0.03], [0.13, 0.036, 0.022], [0.17, 0.008, 0.008]], (x, y, z, nx) => (nx > 0.6 ? 0xe9a9a0 : BR), { n: 7, tile: T.fur }).at(null));
  dims.ear = [0.0, 0.315, 0.075]; dims.floppy = 0.8;
  both((s) => {
    b['armU' + s].loft([[0.05, 0.074, 0.074], [-0.1, 0.07, 0.07], [-0.31, 0.062, 0.062]], HD, { n: 8, tile: T.cloth });
    const f = b['armF' + s];
    f.loft([[0.03, 0.063, 0.063], [-0.2, 0.058, 0.058], [-0.23, 0.05, 0.05]], (x, y) => (y < -0.19 ? HD2 : HD), { n: 8, tile: T.cloth });
    // limp "paw" hands: wrist bent, fingers curled
    f.at(M.trs([0.01, -0.25, 0], [0, 0, 0.75])).loft([[0.03, 0.034, 0.04], [-0.05, 0.03, 0.052], [-0.075, 0.024, 0.05]], S, { n: 7 }).at(null);
    for (const z of [-0.036, -0.012, 0.012, 0.036]) f.at(M.trs([0.065, -0.3, z], [0, 0, -0.35])).loft([[0.012, 0.013, 0.012], [-0.055, 0.01, 0.01]], S, { n: 5 }).at(null);
    b['thigh' + s].loft([[0.05, 0.094, 0.09], [-0.14, 0.092, 0.086], [-0.42, 0.07, 0.07]], J, { n: 8, tile: T.denim });
    b['shin' + s].loft([[0.04, 0.072, 0.072], [-0.12, 0.074, 0.072], [-0.37, 0.066, 0.066]], (x, y, z, nx) => (y > -0.02 && nx > 0.5 ? 0x8fa6cc : J2), { n: 8, tile: T.denim });
    const ft = b['foot' + s];
    ft.loft([[0.03, 0.045, 0.045], [-0.04, 0.055, 0.05]], 0xffffff, { n: 7, tile: T.cloth });
    ft.loft([[-0.09, 0.14, 0.058, 0.06], [-0.065, 0.142, 0.06, 0.06]], SH, { n: 9 });
    ft.loft([[-0.066, 0.135, 0.055, 0.06], [-0.035, 0.115, 0.05, 0.045], [0.0, 0.055, 0.048, 0]], 0xc23b2e, { n: 9, tile: T.cloth });
  });
  // clip-on tail
  b.tail0.box(0.02, 0, 0, 0.03, 0.04, 0.05, 0xd0d0d8, { tile: T.metal });
  b.tail0.tube([[0, 0, 0], [-0.1, 0.05, 0]], [0.03, 0.045], BR, { tile: T.fur });
  b.tail1.tube([[0, 0, 0], [-0.08, 0.1, 0]], [0.045, 0.05], BR, { tile: T.fur });
  b.tail2.tube([[0, 0, 0], [-0.02, 0.11, 0]], [0.05, 0.01], BR2, { tile: T.fur });
  dims.tailSeg = [[-0.1, 0.05, 0], [-0.08, 0.1, 0]];
  // mechanical keyboard
  const kb = new Geo();
  kb.box(0, 0, 0, 0.18, 0.035, 0.5, 0x2b2e36, { tile: T.metal });
  const cols = [0xf2f2f2, 0xe5e5ea, 0xff5d5d, 0x4ad0c0];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) kb.box(-0.06 + r * 0.04, 0.026, -0.21 + c * 0.0465, 0.03, 0.02, 0.036, cols[(r * 7 + c * 3) % 9 === 0 ? 2 : (r * 5 + c) % 11 === 0 ? 3 : r % 2], { taper: 0.8 });
  b.keyboard = kb;
  const dk = new Geo(); duckGeo(dk, 0.5); b.duck = dk;
  return { b, dims };
}

export function duckGeo(g, s = 1, m = null) {
  const w = (x) => x * s;
  g.at(m);
  g.ball(0, w(0.16), 0, w(0.24), w(0.16), w(0.18), 0xffd31c, { n: 9, k: 5 });
  g.ball(w(0.13), w(0.38), 0, w(0.13), w(0.13), w(0.12), 0xffd31c, { n: 8, k: 5 });
  const beak = M.trs([w(0.27), w(0.36), 0]); if (m) beak.premultiply(m);
  g.at(beak).box(0, 0, 0, w(0.12), w(0.04), w(0.12), 0xff7a1a, { taper: 0.8 }).at(m);
  g.ball(-w(0.24), w(0.24), 0, w(0.09), w(0.09), w(0.08), 0xffc400, { n: 6, k: 4 });
  for (const k of [-1, 1]) { g.ball(-w(0.02), w(0.2), w(0.16) * k, w(0.13), w(0.08), w(0.05), 0xffc400, { n: 7, k: 4 }); g.ball(w(0.21), w(0.42), w(0.07) * k, w(0.02), w(0.03), w(0.025), 0x120c08, { n: 5, k: 3 }); }
  g.at(null);
}

export const BUILD = { kazoomi, pawl, subwoofer, scorpooch, woof, swe };
