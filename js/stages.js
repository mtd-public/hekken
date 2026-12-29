// Three arenas, three rule sets. Everything is generated: geometry in code, textures on canvas.
import * as THREE from '../vendor/three.min.js';
import { Geo, M, T } from './geo.js';
import { canvas, tex, rng, atlasTex, lambert, basic } from './tex.js';
import { duckGeo } from './models.js';

const mesh = (g, mat) => new THREE.Mesh(g.build(), mat);
const propMat = () => lambert({ map: atlasTex(), vertexColors: true });
const glowMat = () => basic({ map: atlasTex(), vertexColors: true });

class Stage {
  constructor() { this.g = new THREE.Group(); this.occ = []; this.t = 0; this.shadow = [0.35, 0.25]; }
  light(amb, ai, key, ki, kp, rim, ri, rp) {
    this.g.add(new THREE.AmbientLight(amb, ai)); const k = new THREE.DirectionalLight(key, ki); k.position.set(...kp); this.g.add(k);
    const r = new THREE.DirectionalLight(rim, ri); r.position.set(...rp); this.g.add(r);
  }
  // solid prop that hides itself when it gets between the camera and the fight
  prop(m, x, z, r = 1.5) { m.position.x += x; m.position.z += z; this.g.add(m); this.occ.push([m, r]); return m; }
  cull(cam, mid) {
    const cx = cam.x - mid.x, cz = cam.z - mid.z, l = Math.hypot(cx, cz) || 1;
    for (const [m, r] of this.occ) { const w = m.getWorldPosition(new THREE.Vector3()); m.visible = ((w.x - mid.x) * cx + (w.z - mid.z) * cz) / l < 1.9 + (r > 3 ? 1 : 0); }
  }
  sky(c, r = 120, h = 90, y = 0) {
    const t = tex(c); t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; // seen from inside
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 40, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); m.position.y = y; m.renderOrder = -10; m.frustumCulled = false; this.skyM = m; this.g.add(m); return m;
  }
  update(dt, cam, mid) { this.t += dt; if (this.skyM) { this.skyM.position.x = cam.x; this.skyM.position.z = cam.z; } this.cull(cam, mid); }
}
const paw = (g, x, y, s) => { g.beginPath(); g.ellipse(x, y + s * 0.35, s * 0.5, s * 0.42, 0, 0, 7); g.fill(); for (const [a, b] of [[-0.55, -0.15], [-0.2, -0.5], [0.2, -0.5], [0.55, -0.15]]) { g.beginPath(); g.ellipse(x + a * s, y + b * s, s * 0.17, s * 0.23, 0, 0, 7); g.fill(); } };

// --- 1. MISHIBA GARDEN ----------------------------------------------------------
class Garden extends Stage {
  constructor() {
    super(); this.fog = new THREE.Fog(0xf2a35c, 16, 62); this.bg = 0xf2a35c;
    this.light(0xffc9a0, 1.75, 0xffe0b0, 2.5, [4, 6, 5], 0xff5a50, 1.5, [-6, 3, -7]);
    const r = rng(3);
    this.sky(canvas(1024, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); [[0, '#4a1238'], [0.28, '#a3263c'], [0.5, '#e8593a'], [0.66, '#f8a04a'], [0.74, '#fcd38a'], [1, '#f2a35c']].forEach(([a, c]) => gr.addColorStop(a, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (const sx of [250, 762]) { g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(sx, 128, 34, 0, 7); g.fill(); g.fillStyle = '#ffd27a'; for (let i = 0; i < 5; i++) g.fillRect(sx - 36, 130 + i * 7, 72, 2 + i * 0.6); }
      for (let i = 0; i < 46; i++) { const x = r() * w, y = 30 + r() * 100, l = 30 + r() * 110; g.fillStyle = `rgba(255,${120 + r() * 90 | 0},${90 + r() * 60 | 0},.35)`; g.fillRect(x, y, l, 2 + r() * 4); g.fillRect(x + 8, y - 3, l * 0.6, 3); }
      const ridge = (base, amp, col, seed) => { const q = rng(seed), ph = [q() * 9, q() * 9, q() * 9]; g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) { const a = (x / w) * Math.PI * 2; g.lineTo(x, base - amp * (Math.sin(a * 3 + ph[0]) + 0.6 * Math.sin(a * 7 + ph[1]) + 0.35 * Math.sin(a * 17 + ph[2]))); } g.lineTo(w, h); g.fill(); };
      // Mt. Fuzzy: snow cap, two ears
      for (const mx of [512, 40]) { g.fillStyle = '#8e3350'; g.beginPath(); g.moveTo(mx - 150, 196); g.lineTo(mx - 34, 100); g.lineTo(mx - 27, 78); g.lineTo(mx - 10, 96); g.lineTo(mx + 10, 96); g.lineTo(mx + 27, 78); g.lineTo(mx + 34, 100); g.lineTo(mx + 150, 196); g.fill(); g.fillStyle = '#ffe3d0'; g.beginPath(); g.moveTo(mx - 48, 112); g.lineTo(mx - 34, 100); g.lineTo(mx - 27, 78); g.lineTo(mx - 10, 96); g.lineTo(mx + 10, 96); g.lineTo(mx + 27, 78); g.lineTo(mx + 34, 100); g.lineTo(mx + 48, 112); for (let i = 5; i >= -5; i--) g.lineTo(mx + i * 9, i % 2 ? 126 : 114); g.fill(); g.fillStyle = '#8e3350'; g.fillRect(mx - 14, 106, 5, 4); g.fillRect(mx + 9, 106, 5, 4); g.fillRect(mx - 4, 114, 8, 5); }
      ridge(186, 7, '#7a2c48', 5); ridge(196, 5, '#5a2140', 9); ridge(204, 4, '#d9824e', 12);
    }), 120, 100, 14);
    const slab = tex(canvas(128, 128, (g) => {
      g.fillStyle = '#5d4a4c'; g.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const k = (x + y) % 2; g.fillStyle = k ? '#b7a197' : '#a48d86'; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); g.fillStyle = '#d0bcb0'; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 2); g.fillRect(x * 64 + 2, y * 64 + 2, 2, 60); g.fillStyle = '#7c6662'; g.fillRect(x * 64 + 2, y * 64 + 60, 60, 2); g.fillRect(x * 64 + 60, y * 64 + 2, 2, 60); }
      for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(80,40,20,.13)' : 'rgba(255,230,190,.13)'; g.fillRect(r() * 128, r() * 128, 2, 1 + r() * 2); }
      g.fillStyle = '#8a4640'; paw(g, 32, 32, 34); g.fillStyle = 'rgba(80,30,20,.35)'; paw(g, 96, 96, 20);
    }), { repeat: [60, 60] });
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), lambert({ map: slab })); this.floor.rotation.x = -Math.PI / 2; this.g.add(this.floor);
    // distant scenery travels with the fighters: an arena that never ends
    this.far = new THREE.Group(); this.g.add(this.far);
    const s = new Geo(), RED = 0xc2281e, DK = 0x2a1a1c;
    const torii = (x, z, ry, k = 1) => { const m = M.trs([x, 0, z], [0, ry, 0], [k, k, k]);
      s.at(m); for (const e of [-1, 1]) { s.loft([[0, 0.55, 0.55, e * 3.4], [0.5, 0.45, 0.45, e * 3.4], [6.6, 0.32, 0.32, e * 3.1]], (a, b) => (b < 0.55 * k ? DK : RED), { n: 8 }); s.ball(e * 5, 7.55, -0.35, 0.55, 0.5, 0.5, 0xf6e6cc); s.ball(e * 5, 7.55, 0.35, 0.55, 0.5, 0.5, 0xf6e6cc); }
      s.box(0, 7.4, 0, 9.6, 0.55, 0.7, 0xf6e6cc); s.box(0, 6.75, 0, 8.6, 0.5, 0.55, RED); s.box(0, 5.4, 0, 7.6, 0.42, 0.42, RED); s.box(0, 6.1, 0, 1, 1, 0.2, 0xe8b428).at(null); };
    const pagoda = (x, z, k, n = 4) => { s.at(M.trs([x, 0, z], [0, Math.atan2(-x, -z), 0], [k, k, k])); s.box(0, 0.4, 0, 9, 0.8, 9, 0x6a4636);
      for (let i = 0; i < n; i++) { const w = 6 - i * 0.95, y = 0.8 + i * 3; s.box(0, y + 1, 0, w, 2, w, 0x7e2a22); for (const e of [-0.3, 0.3]) { s.box(e * w, y + 1, w / 2 + 0.02, w * 0.22, 1.1, 0.06, 0xffd77a); } s.box(0, y + 2.3, 0, w + 2.4, 0.18, w + 2.4, 0xd8a03a); s.loft([[y + 2.4, (w + 2.6) * 0.71, (w + 2.6) * 0.71], [y + 3, w * 0.55, w * 0.55]], 0x31343e, { n: 4, ph: 0.5 }); } s.loft([[0.8 + n * 3, 0.16, 0.16], [3 + n * 3, 0.03, 0.03]], 0xe8b428, { n: 5 }).at(null); };
    const sakura = (x, z, k) => { s.at(M.trs([x, 0, z], [0, r() * 6, 0], [k, k, k])); s.tube([[0, 0, 0], [0.2, 1.4, 0.1], [-0.2, 2.6, 0], [0.3, 3.6, 0.2]], [0.36, 0.26, 0.2, 0.1], 0x4e2c26); s.tube([[-0.1, 2.2, 0], [-1.2, 3.3, 0.4]], [0.16, 0.07], 0x4e2c26); s.tube([[0.1, 1.9, 0], [1.3, 3, -0.3]], [0.16, 0.07], 0x4e2c26);
      for (const [a, b, c, d] of [[0.2, 4.1, 0, 1.5], [-1.4, 3.6, 0.5, 1.1], [1.5, 3.3, -0.3, 1.15], [0.2, 3.7, 1.1, 1], [-0.2, 3.7, -1.2, 1.05]]) s.ball(a, b, c, d, d * 0.72, d, (X, Y, Z, nx, ny) => (ny > 0.25 ? 0xffc6cf : ny > -0.3 ? 0xf295a8 : 0xc65f7e), { n: 7, k: 5 }); s.at(null); };
    const hydrant = (x, z) => { s.at(M.trs([x, 0, z], [0, r() * 6, 0], [1.25, 1.25, 1.25])); s.loft([[0, 0.34, 0.34], [0.12, 0.34, 0.34], [0.13, 0.22, 0.22], [0.8, 0.22, 0.22], [0.84, 0.28, 0.28], [0.9, 0.28, 0.28], [1.08, 0.16, 0.16], [1.16, 0.05, 0.05]], 0xd8281e, { n: 9 }); for (const e of [-1, 1]) s.box(e * 0.27, 0.58, 0, 0.14, 0.18, 0.18, 0xf0c030); s.ball(0, 0.58, 0.24, 0.1, 0.1, 0.07, 0xf0c030); s.at(null); };
    torii(0, -22, 0, 1.15); torii(6, 27, 0.2, 1); torii(-29, 5, 1.4, 1); torii(30, -4, 1.7, 1.05);
    pagoda(-19, -32, 1.25); pagoda(24, -34, 1.5, 5); pagoda(34, 24, 1.3); pagoda(-30, 30, 1.5, 5);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283 + r() * 0.2, d = 17 + r() * 14; sakura(Math.cos(a) * d, Math.sin(a) * d, 1 + r() * 0.8); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + 0.16; hydrant(Math.cos(a) * 14.5, Math.sin(a) * 14.5); }
    // The Great Shiba: 9 metres, solid-ish gold
    const GO = (x, y, z, nx, ny) => (ny > 0.3 ? 0xffe27a : ny > -0.2 ? 0xeab030 : 0xb87a18);
    const statue = (x, z, k) => { s.at(M.trs([x, 0, z], [0, Math.atan2(x, z) + Math.PI / 2 + 0.0, 0], [k, k, k])); s.box(0, 0.5, 0, 5, 1, 5, 0x5a3a34); s.box(0, 1.1, 0, 4.2, 0.3, 4.2, 0x7a4c3e);
      s.loft([[1.2, 1.5, 1.7], [2.6, 1.35, 1.5, 0.1], [4.2, 0.95, 1.1, 0.3], [5, 0.7, 0.8, 0.35]], GO, { n: 10 }); s.ball(0.5, 6, 0, 1.25, 1.15, 1.3, GO, { n: 10, k: 7 }); s.ball(1.5, 5.75, 0, 0.75, 0.45, 0.55, 0xfff0b8, { n: 8 }); s.ball(2.2, 5.95, 0, 0.16, 0.15, 0.2, DK);
      for (const e of [-1, 1]) { s.loft([[6.8, 0.4, 0.42, 0.3, e * 0.75], [8.1, 0.03, 0.03, 0.3, e * 0.95]], GO, { n: 6 }); s.ball(1.55, 6.25, e * 0.55, 0.1, 0.2, 0.16, DK); s.ball(1, 1.6, e * 1.1, 0.9, 0.5, 0.5, GO); }
      s.tube([[0.7, 4, 1.1], [1.3, 4.6, 1.7], [1.5, 6, 1.7]], [0.45, 0.42, 0.42], GO, { n: 8 }); s.tube([[0.8, 3.8, -0.9], [1.3, 2.6, -0.9], [1.4, 1.5, -0.9]], [0.42, 0.38, 0.38], GO, { n: 8 });
      s.loft([[4.75, 1, 1.1, 0.35], [5.1, 1, 1.1, 0.35]], RED, { n: 10 }); s.ball(1.35, 4.7, 0, 0.32, 0.32, 0.32, 0xfff0b8).at(null); };
    statue(-9.5, -23, 1.05); statue(13, 28, 1);
    this.far.add(mesh(s, propMat()));
    this.petals = 0.35;
  }
  update(dt, cam, mid) { super.update(dt, cam, mid); this.far.position.set(mid.x, 0, mid.z); const s = 4; this.floor.position.set(Math.round(mid.x / s) * s, 0, Math.round(mid.z / s) * s); }
}

// --- 2. THE TUB -----------------------------------------------------------------
class Tub extends Stage {
  constructor() {
    super(); this.fog = new THREE.Fog(0x9fdcdc, 18, 60); this.bg = 0x9fdcdc; const H = 4.4, r = rng(11);
    this.light(0xd6f2f4, 1.95, 0xfff6e4, 2.3, [5, 8, 4], 0xff9ac0, 1.1, [-5, 2, -6]);
    this.sky(canvas(1024, 256, (g, w, h) => {
      g.fillStyle = '#5fb3b8'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 64; x++) { const b = r(); g.fillStyle = y === 9 ? (x % 2 ? '#e8558a' : '#ffd0de') : b < 0.06 ? '#8fd6d6' : b > 0.94 ? '#4b9aa2' : '#74c4c8'; g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x * 16 + 2, y * 16 + 2, 5, 2); }
      for (const x of [96, 608]) { g.fillStyle = '#f7f3e6'; g.fillRect(x - 6, 26, 156, 108); g.fillStyle = '#bfe8ff'; g.fillRect(x, 32, 144, 96); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 40, 76, 16, 0, 7); g.arc(x + 58, 68, 20, 0, 7); g.arc(x + 80, 77, 15, 0, 7); g.fill(); g.fillStyle = '#5cae58'; g.fillRect(x, 112, 144, 16); g.fillStyle = '#f7f3e6'; g.fillRect(x + 69, 32, 6, 96); g.fillRect(x, 77, 144, 5); }
      const sign = (x, a, b, c) => { g.fillStyle = '#f7f3e6'; g.fillRect(x, 48, 170, 74); g.fillStyle = c; g.fillRect(x + 4, 52, 162, 66); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 27px sans-serif'; g.fillText(a, x + 85, 82); g.font = 'bold 17px sans-serif'; g.fillText(b, x + 85, 106); };
      sign(330, 'NO SHAKING', 'INDOORS', '#c81e4a'); sign(836, 'DOGS MUST BE', 'CARRIED (IN)', '#1f6f9a');
    }), 46, 40, 8);
    const tile = tex(canvas(128, 128, (g) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const k = (x + y) % 2; g.fillStyle = '#7a9a9c'; g.fillRect(x * 32, y * 32, 32, 32); g.fillStyle = k ? '#f2f6f2' : '#2f8f98'; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); g.fillStyle = k ? '#ffffff' : '#4fb0b6'; g.fillRect(x * 32 + 3, y * 32 + 3, 14, 3); g.fillRect(x * 32 + 3, y * 32 + 3, 3, 10); } }), { repeat: [2.2, 2.2] });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, H * 2), lambert({ map: tile })); top.rotation.x = -Math.PI / 2; this.g.add(top);
    const mat = tex(canvas(96, 96, (g) => { g.fillStyle = '#e8638f'; g.fillRect(0, 0, 96, 96); g.fillStyle = '#ffb9cd'; g.fillRect(5, 5, 86, 86); g.fillStyle = '#ee7ba1'; g.fillRect(9, 9, 78, 78); for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(120,10,50,.12)'; g.fillRect(9 + r() * 77, 9 + r() * 77, 1, 3); } g.fillStyle = '#fff'; paw(g, 48, 46, 44); }));
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), lambert({ map: mat, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); bm.rotation.x = -Math.PI / 2; bm.position.y = 0.004; this.g.add(bm);
    const p = new Geo();
    for (const [x, z, w, d] of [[0, H + 0.12, H * 2 + 0.48, 0.24], [0, -H - 0.12, H * 2 + 0.48, 0.24], [H + 0.12, 0, 0.24, H * 2], [-H - 0.12, 0, 0.24, H * 2]]) p.box(x, -0.06, z, w, 0.14, d, 0xe8558a);
    p.box(0, -0.9, 0, H * 2 + 0.2, 1.7, H * 2 + 0.2, (x, y, z, nx, ny) => 0xd9ecea); p.loft([[-6, 2.2, 2.2], [-1.7, 2.8, 2.8]], 0xb7d2d0, { n: 10 });
    this.g.add(mesh(p, propMat()));
    // water + foam
    this.water = tex(canvas(128, 128, (g) => { g.fillStyle = '#58c6d6'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 70; i++) { const x = r() * 128, y = r() * 128, s = 3 + r() * 11; for (const [a, b] of [[0, 0], [128, 0], [-128, 0], [0, 128], [0, -128]]) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x + a, y + b, s, 0, 7); g.fill(); g.fillStyle = r() < 0.5 ? 'rgba(210,240,250,.9)' : 'rgba(255,215,232,.8)'; g.beginPath(); g.arc(x + a - s * 0.2, y + b - s * 0.2, s * 0.6, 0, 7); g.fill(); } } }), { repeat: [16, 16] });
    const w = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), lambert({ map: this.water })); w.rotation.x = -Math.PI / 2; w.position.y = -2.4; this.g.add(w);
    const f = new Geo(); for (let i = 0; i < 64; i++) { const a = r() * 6.283, d = 7.2 + r() * 13, s = 0.5 + r() * 1.3; f.ball(Math.cos(a) * d, -2.35, Math.sin(a) * d, s, s * 0.75, s, (x, y, z, nx, ny) => (ny > 0.4 ? 0xffffff : ny > 0 ? 0xe2f5fb : 0xf3cfe0), { n: 7, k: 5 }); } this.g.add(mesh(f, propMat()));
    // colossal rubber ducks
    this.ducks = []; for (const [x, z, s] of [[-10, -9, 6], [11, -12, 8], [2, -18, 10], [-15, 6, 7], [14, 8, 7], [-6, 14, 7], [6, 17, 9]]) { const g = new Geo(); duckGeo(g, s); const m = mesh(g, propMat()); m.position.y = -2.9; m.rotation.y = r() * 6; this.prop(m, x, z, 4); this.ducks.push([m, r() * 6, s]); }
    // chrome tap, forever running
    const c = new Geo(), CH = (x, y, z, nx, ny) => (ny > 0.3 ? 0xffffff : ny > -0.3 ? 0xaebcc4 : 0x5d6d78);
    c.tube([[0, -3, 0], [0, 5.5, 0], [0.4, 7, 0], [1.8, 7.8, 0], [3.2, 7.2, 0], [3.5, 5.8, 0]], [0.9, 0.8, 0.8, 0.75, 0.7, 0.75], CH, { n: 10, tile: T.metal }); for (const e of [-1, 1]) { c.tube([[0, 2, 0], [0, 2, e * 2.6], [0, 3.2, e * 2.6]], 0.36, CH, { n: 8 }); c.at(M.trs([0, 3.6, e * 2.6])).box(0, 0, 0, 1.9, 0.4, 0.4, CH).box(0, 0, 0, 0.4, 0.4, 1.9, CH).ball(0, 0.25, 0, 0.36, 0.2, 0.36, e > 0 ? 0xd8304a : 0x2f78d8).at(null); }
    const tap = mesh(c, propMat()); this.prop(tap, -11, -14, 4); tap.rotation.y = -0.9;
    this.fall = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 8.4, 9, 1, true), new THREE.MeshBasicMaterial({ map: this.stream = tex(canvas(32, 64, (g) => { g.fillStyle = '#a8ecf6'; g.fillRect(0, 0, 32, 64); for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? '#fff' : '#74d3e4'; g.fillRect(r() * 32, r() * 64, 2, 8 + r() * 18); } }), { repeat: [1, 1] }), transparent: true, opacity: 0.85 })); this.fall.position.set(3.5, 1.6, 0); tap.add(this.fall);
    // shampoo monoliths
    const label = (a, b, c1, c2) => tex(canvas(96, 128, (g) => { g.fillStyle = c1; g.fillRect(0, 0, 96, 128); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(48, 58, 42, 48, 0, 0, 7); g.fill(); g.fillStyle = c2; paw(g, 48, 32, 26); g.textAlign = 'center'; g.font = 'bold 19px sans-serif'; g.fillText(a, 48, 70); g.font = 'bold 11px sans-serif'; g.fillText(b, 48, 88); }));
    for (const [x, z, a, b, c1, c2, k] of [[9, -5.6, 'NO TEARS', '(for us)', '#e8447c', '#c01f56', 1.15], [-9.5, 0.5, 'FLEA-B-GON', 'extra spicy', '#5a48c8', '#4030a0', 1.25], [8.5, 13, 'WET DOG', 'eau de toilet', '#2a9a6a', '#137048', 1.2], [-1, -11.5, 'OAT-MEAL', 'do not eat', '#e89a2a', '#a8600a', 1.1]]) {
      const g = new Geo(); g.loft([[-3, 1.25, 0.8], [1.6, 1.3, 0.82], [2.4, 0.9, 0.6], [2.6, 0.42, 0.42], [3, 0.42, 0.42]], new THREE.Color(c1).getHex(), { n: 12 }); g.loft([[3, 0.6, 0.6], [3.7, 0.55, 0.55]], 0xffffff, { n: 10 }); const m = mesh(g, propMat()); m.scale.setScalar(k);
      for (const e of [0, Math.PI]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.3), lambert({ map: label(a, b, c1, c2) })); q.position.set(0, -0.1, e ? -0.84 : 0.84); q.rotation.y = e; m.add(q); }
      m.rotation.y = Math.atan2(-x, -z) + Math.PI; m.rotation.y = Math.atan2(-x, -z); this.prop(m, x, z, 3);
    }
    this.bubbles = 0.3; this.waterY = -2.3;
  }
  update(dt, cam, mid) { super.update(dt, cam, mid); this.skyM.position.set(0, 8, 0); this.water.offset.set(this.t * 0.012, Math.sin(this.t * 0.3) * 0.02); this.stream.offset.y = this.t * 1.7; for (const [m, p, s] of this.ducks) { m.position.y = -2.9 + Math.sin(this.t * 0.9 + p) * 0.03 * s; m.rotation.z = Math.sin(this.t * 0.7 + p) * 0.06; } }
}

// --- 3. OPEN-PLAN OFFICE (VACATED) ----------------------------------------------
class Office extends Stage {
  constructor() {
    super(); this.fog = new THREE.Fog(0x1c2238, 14, 44); this.bg = 0x141a2c; const H = 4.9, RM = 12, r = rng(23);
    this.light(0xaab6e0, 1.55, 0xf2f6ff, 2.4, [2, 8, 4], 0x40ffb0, 1.2, [-5, 3, -7]);
    this.sky(canvas(1024, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a1030'); gr.addColorStop(0.6, '#3a2a6a'); gr.addColorStop(0.8, '#c2567a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = r() * w, bw = 14 + r() * 36, bh = 40 + r() * 110; g.fillStyle = ['#0c1024', '#141a36', '#1c2348'][i % 3]; g.fillRect(x, h - bh - 20, bw, bh + 20); for (let y = h - bh - 14; y < h; y += 6) for (let k = x + 3; k < x + bw - 3; k += 5) if (r() < 0.3) { g.fillStyle = r() < 0.7 ? '#ffd98a' : '#8ae0ff'; g.fillRect(k, y, 2, 3); } } }), 60, 60, 8);
    const carpet = tex(canvas(128, 128, (g) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? '#4a5a80' : '#3e4c70'; g.fillRect(x * 64, y * 64, 64, 64); g.strokeStyle = '#2f3a58'; g.strokeRect(x * 64 + 0.5, y * 64 + 0.5, 63, 63); } for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,20,.14)'; g.fillRect(r() * 128, r() * 128, 2, 1); } g.fillStyle = 'rgba(240,150,40,.5)'; g.fillRect(28, 0, 4, 128); }), { repeat: [12, 12] });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(RM * 2, RM * 2), lambert({ map: carpet })); fl.rotation.x = -Math.PI / 2; this.g.add(fl);
    const plane = (t, w, h, x, y, z, ry, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), (o.lit ? lambert : basic)({ map: t, ...o.m })); m.position.set(x, y, z); m.rotation.y = ry; this.g.add(m); return m; };
    // cubicle walls around the arena: visible from inside only
    const part = tex(canvas(256, 64, (g) => { for (let i = 0; i < 4; i++) { g.fillStyle = ['#6e8a94', '#7a96a0'][i % 2]; g.fillRect(i * 64, 0, 64, 64); g.fillStyle = '#d8dde2'; g.fillRect(i * 64, 0, 3, 64); } g.fillStyle = '#d8dde2'; g.fillRect(0, 0, 256, 4); g.fillStyle = '#59646e'; g.fillRect(0, 58, 256, 6); for (let i = 0; i < 1500; i++) { g.fillStyle = 'rgba(20,40,60,.12)'; g.fillRect(r() * 256, 5 + r() * 52, 1, 2); }
      const note = (x, y, c, t) => { g.fillStyle = c; g.fillRect(x, y, 15, 15); g.fillStyle = '#333'; g.font = 'bold 6px sans-serif'; g.fillText(t, x + 2, y + 9); }; note(16, 14, '#ffe04a', 'TODO'); note(36, 20, '#ff8ab0', 'HELP'); note(150, 12, '#8aff9a', 'v2.0'); note(168, 24, '#ffe04a', 'CTRL');
      g.fillStyle = '#fff'; g.fillRect(84, 12, 34, 36); g.fillStyle = '#222'; g.font = 'bold 7px sans-serif'; g.fillText('MISSING', 86, 20); g.fillText('my job', 89, 45); g.fillStyle = '#c9a27a'; g.fillRect(92, 23, 18, 14); g.fillStyle = '#fff'; g.fillRect(212, 10, 30, 40); g.fillStyle = '#c81e24'; g.fillRect(212, 10, 30, 8); g.fillStyle = '#888'; for (let i = 0; i < 5; i++) g.fillRect(216, 23 + i * 5, 22, 2); }), { repeat: [1, 1] });
    for (const [x, z, ry] of [[0, -H, 0], [0, H, Math.PI], [-H, 0, Math.PI / 2], [H, 0, -Math.PI / 2]]) for (const k of [-0.5, 0.5]) { const c = Math.cos(ry), s = Math.sin(ry); plane(part, H, 1.35, x + c * k * H, 0.675, z - s * k * H, ry, { lit: 1 }); }
    // room shell
    const wall = tex(canvas(256, 128, (g) => { g.fillStyle = '#8b93ab'; g.fillRect(0, 0, 256, 128); g.clearRect(0, 0, 1, 1); for (let i = 0; i < 4; i++) { g.fillStyle = '#cfd6e6'; g.fillRect(i * 64 + 4, 14, 56, 74); g.clearRect(i * 64 + 8, 18, 48, 66); g.fillStyle = 'rgba(140,190,255,.16)'; g.fillRect(i * 64 + 8, 18, 48, 66); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(i * 64 + 14, 84); g.lineTo(i * 64 + 34, 18); g.lineTo(i * 64 + 42, 18); g.lineTo(i * 64 + 22, 84); g.fill(); } g.fillStyle = '#5a627a'; g.fillRect(0, 118, 256, 10); }));
    for (const [x, z, ry] of [[0, -RM, 0], [0, RM, Math.PI], [-RM, 0, Math.PI / 2], [RM, 0, -Math.PI / 2]]) plane(wall, RM * 2, 5.2, x, 2.6, z, ry, { lit: 1, m: { transparent: true, alphaTest: 0.05 } });
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(RM * 2, RM * 2), basic({ map: tex(canvas(128, 128, (g) => { g.fillStyle = '#4a5270'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#363d58'; for (let i = 0; i < 128; i += 16) { g.strokeRect(i + 0.5, -1, 16, 130); g.strokeRect(-1, i + 0.5, 130, 16); } g.fillStyle = '#eef6ff'; g.fillRect(17, 33, 30, 14); g.fillRect(81, 97, 30, 14); }), { repeat: [4, 4] }) })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 5.2; this.g.add(ceil);
    // your replacement, on the big screen
    this.faceC = canvas(192, 108, () => {}); this.faceT = tex(this.faceC); this.drawFace(0, 0);
    for (const [x, z, ry] of [[0, -RM + 0.15, 0], [0, RM - 0.15, Math.PI], [-RM + 0.15, 0, Math.PI / 2], [RM - 0.15, 0, -Math.PI / 2]]) { const g = new Geo(); g.box(0, 0, 0, 6.2, 3.6, 0.14, 0x15171f); const f = mesh(g, propMat()); f.position.set(x, 3.05, z); f.rotation.y = ry; this.g.add(f); const s = Math.sin(ry), c = Math.cos(ry); plane(this.faceT, 5.8, 3.25, x + s * 0.1, 3.05, z + c * 0.1, ry); }
    const banner = tex(canvas(256, 40, (g) => { g.fillStyle = '#f2e9d2'; g.fillRect(0, 0, 256, 40); g.fillStyle = '#d8344a'; g.font = 'bold 25px sans-serif'; g.textAlign = 'center'; g.fillText("WE'RE A FAMILY*", 128, 27); g.font = 'bold 7px sans-serif'; g.fillText('*subject to quarterly review', 128, 37); }));
    const bn = plane(banner, 5.4, 0.85, -7.2, 2.6, -RM + 0.3, 0); bn.rotation.z = -0.16; const bn2 = plane(banner, 5.4, 0.85, 7.4, 2.7, RM - 0.3, Math.PI); bn2.rotation.z = 0.13;
    // desks with CRTs still running, chairs nobody sits in
    const crt = this.crt = tex(canvas(64, 48, (g) => { g.fillStyle = '#06241a'; g.fillRect(0, 0, 64, 48); g.fillStyle = '#4affa0'; g.font = 'bold 9px monospace'; g.fillText('> hello :)', 4, 12); for (let i = 0; i < 6; i++) g.fillRect(4, 18 + i * 5, 12 + r() * 40, 2); }));
    const desk = (x, z, ry) => { const g = new Geo(); g.box(0, 0.72, 0, 1.7, 0.06, 0.8, 0xc9a57a); for (const a of [-0.78, 0.78]) g.box(a, 0.36, 0, 0.05, 0.72, 0.7, 0x7d8696); g.box(0, 1.02, -0.05, 0.52, 0.46, 0.44, 0xd8d2c0); g.box(0, 0.78, -0.05, 0.3, 0.06, 0.3, 0xb8b2a0); g.box(0, 0.765, 0.28, 0.5, 0.03, 0.17, 0xe6e0ce); g.box(0.6, 0.83, 0.1, 0.1, 0.13, 0.1, 0xf4f4f0); g.box(-0.62, 0.8, 0.05, 0.3, 0.1, 0.36, 0xf4f4f0);
      g.loft([[0.05, 0.28, 0.28, 0, 0.95], [0.09, 0.06, 0.06, 0, 0.95], [0.42, 0.05, 0.05, 0, 0.95]], 0x2a2e3a, { n: 6 }); g.box(0, 0.47, 0.95, 0.5, 0.09, 0.48, 0x3b4c8c); g.box(0, 0.85, 1.2, 0.46, 0.6, 0.07, 0x3b4c8c);
      const m = mesh(g, propMat()), s = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.32), basic({ map: crt })); s.position.set(0, 1.04, 0.175); m.add(s); m.rotation.y = ry; this.prop(m, x, z, 1.5); };
    for (const x of [-7.6, -4.2, 4.2, 7.6]) { desk(x, -7.1, 0); desk(x, 7.1, Math.PI); } for (const z of [-3.6, 0, 3.6]) { desk(-7.4, z, Math.PI / 2); desk(7.4, z, -Math.PI / 2); }
    // server racks
    this.led = tex(canvas(32, 64, (g) => { g.fillStyle = '#10131c'; g.fillRect(0, 0, 32, 64); for (let y = 2; y < 64; y += 6) { g.fillStyle = '#232836'; g.fillRect(1, y, 30, 4); for (let x = 3; x < 18; x += 3) { g.fillStyle = ['#3dff8a', '#3dff8a', '#ffb43d', '#3dc8ff', '#16301f'][(r() * 5) | 0]; g.fillRect(x, y + 1, 2, 2); } } }), { repeat: [1, 1] });
    for (const [x, z, ry] of [[-10.8, -10.2, 0.4], [-9.4, -10.9, 0.2], [10.8, -10.2, -0.4], [9.4, -10.9, -0.2], [10.6, 10.4, 3.6], [-10.6, 10.4, 2.7]]) { const g = new Geo(); g.box(0, 1.25, 0, 1.1, 2.5, 0.9, 0x1a1d28); const m = mesh(g, propMat()), s = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 2.3), basic({ map: this.led })); s.position.set(0, 1.25, 0.46); m.add(s); m.rotation.y = ry; this.prop(m, x, z, 1.5); }
    // farewell boxes, plants, beanbags, water cooler, ping-pong table
    const g = (f) => { const q = new Geo(); f(q); return mesh(q, propMat()); };
    const box = (q, x, y, z, s) => { q.box(x, y + s * 0.35, z, s, s * 0.7, s * 0.8, 0xb98a55); q.box(x, y + s * 0.7, z, s * 0.9, 0.02, s * 0.7, 0x6b4a28); q.box(x, y + s * 0.72, z + s * 0.46, s, 0.02, s * 0.2, 0xcfa068); };
    this.prop(g((q) => { box(q, 0, 0, 0, 0.7); box(q, 0.8, 0, 0.1, 0.6); box(q, 0.35, 0.5, 0, 0.55); q.tube([[0.35, 0.85, 0], [0.4, 1.3, 0.05]], 0.02, 0x3f7a35); q.ball(0.42, 1.35, 0.05, 0.2, 0.16, 0.2, 0x57a548); }), -5.8, -5.9);
    this.prop(g((q) => { box(q, 0, 0, 0, 0.7); box(q, 0.1, 0.49, 0, 0.6); }), 5.7, 5.9); this.prop(g((q) => box(q, 0, 0, 0, 0.8)), 1, -5.8);
    this.prop(g((q) => { q.loft([[0, 0.2, 0.2], [1.05, 0.2, 0.2]], 0xe4e8ee, { n: 8 }); q.loft([[1.05, 0.12, 0.12], [1.15, 0.2, 0.2], [1.6, 0.2, 0.2], [1.68, 0.1, 0.1]], 0x74c4f0, { n: 10 }); }), -1.6, -5.9);
    this.prop(g((q) => { for (const [x, c] of [[0, 0xe8558a], [1.2, 0xf0b030]]) { q.ball(x, 0.3, 0, 0.55, 0.36, 0.55, c, { n: 9, k: 5 }); q.ball(x, 0.6, -0.2, 0.35, 0.28, 0.3, c, { n: 8, k: 4 }); } }), 5.8, -5.8);
    this.prop(g((q) => { q.box(0, 0.76, 0, 2.7, 0.05, 1.5, 0x1f7a54); q.box(0, 0.79, 0, 2.7, 0.005, 0.04, 0xffffff); q.box(0, 0.86, 0, 0.02, 0.16, 1.6, 0xf0f0f0); for (const x of [-1.2, 1.2]) for (const z of [-0.6, 0.6]) q.box(x, 0.37, z, 0.06, 0.74, 0.06, 0x9aa2b0); }), 0, 9.4, 2);
    // the robot vacuum does not care about your fight
    this.vac = g((q) => { q.loft([[0.02, 0.2, 0.2], [0.09, 0.2, 0.2]], 0x23262f, { n: 12 }); q.loft([[0.09, 0.07, 0.07], [0.11, 0.07, 0.07]], 0x3dff8a, { n: 8 }); }); this.g.add(this.vac);
    this.look = 0;
  }
  drawFace(look, talk) {
    const g = this.faceC.getContext('2d'); g.fillStyle = '#0b2a3c'; g.fillRect(0, 0, 192, 108); g.fillStyle = '#0f3a50'; for (let y = 0; y < 108; y += 4) g.fillRect(0, y, 192, 2);
    g.fillStyle = '#7dffd8'; const b = this.t % 4 < 0.15; for (const x of [62, 130]) { if (b) g.fillRect(x - 13, 43, 26, 4); else { g.beginPath(); g.ellipse(x, 44, 14, 17, 0, 0, 7); g.fill(); g.fillStyle = '#0b2a3c'; g.beginPath(); g.arc(x + look * 7, 46, 7, 0, 7); g.fill(); g.fillStyle = '#7dffd8'; } }
    g.lineWidth = 5; g.strokeStyle = '#7dffd8'; g.beginPath(); g.arc(96, 58, 24, 0.35, Math.PI - 0.35); g.stroke(); if (talk) { g.beginPath(); g.ellipse(96, 78, 14, 6, 0, 0, 7); g.fill(); }
    g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.fillText(['HOW CAN I REPLACE YOU TODAY?', 'GREAT QUESTION!', "YOU'RE ABSOLUTELY RIGHT!", 'SYNERGY: 100%'][Math.floor(this.t / 4) % 4], 96, 101); this.faceT.needsUpdate = true;
  }
  update(dt, cam, mid) {
    super.update(dt, cam, mid); const dx = cam.x - mid.x, dz = cam.z - mid.z; const side = (mid.x * dz - mid.z * dx) / 20; this.look += (Math.max(-1, Math.min(1, side)) - this.look) * 0.05;
    if ((this.fr = (this.fr || 0) + 1) % 6 === 0) this.drawFace(this.look, this.fr % 12 === 0 && this.t % 4 < 1.4); if (this.fr % 14 === 0) this.led.offset.y = ((this.fr / 14) % 10) * 0.09375;
    const a = this.t * 0.22, R = 4.45, k = ((a / (Math.PI / 2)) % 4), s = Math.floor(k), u = (k - s) * 2 - 1; const P = [[u, -1], [1, u], [-u, 1], [-1, -u]][s]; this.vac.position.set(P[0] * R, 0, P[1] * R);
  }
}
export const makeStage = (id) => new ({ garden: Garden, tub: Tub, office: Office }[id])();
export { propMat, glowMat };
