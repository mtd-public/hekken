// Billboard particles (two draw calls), limb trails, projectile meshes, rings and gags.
import * as THREE from '../vendor/three.min.js';
import { Geo, M } from './geo.js';
import { canvas, tex, basic } from './tex.js';
import { duckGeo } from './models.js';
import { propMat, glowMat } from './stages.js';

const TILES = ['star', 'glow', 'puff', 'bone', 'paw', 'flake', 'flame', 'petal', 'bubble', 'spark', 'note', 'ring', 'ball', 'zed', 'heart', 'kib'];
function fxAtlas() {
  const S = 32; return tex(canvas(S * 4, S * 4, (g) => {
    const at = (i, f) => { g.save(); g.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); g.beginPath(); g.rect(-S / 2, -S / 2, S, S); g.clip(); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; f(); g.restore(); };
    const star = (n, a, b) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? b : a, t = (i / n) * Math.PI; g.lineTo(Math.sin(t) * r, -Math.cos(t) * r); } g.fill(); };
    const radial = (r, a = 1) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-16, -16, 32, 32); };
    at(0, () => { radial(15, 0.7); g.fillStyle = '#fff'; star(8, 15, 5); }); at(1, () => radial(15));
    at(2, () => { for (const [x, y, r] of [[0, 1, 9], [-6, 3, 6], [6, 3, 6], [-3, -5, 6], [5, -4, 5]]) { g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
    at(3, () => { g.rotate(0.6); g.fillRect(-9, -3, 18, 6); for (const x of [-10, 10]) for (const y of [-3.5, 3.5]) { g.beginPath(); g.arc(x, y, 4.2, 0, 7); g.fill(); } });
    at(4, () => { g.beginPath(); g.ellipse(0, 5, 7, 6, 0, 0, 7); g.fill(); for (const [x, y] of [[-9, -2], [-3.5, -7], [3.5, -7], [9, -2]]) { g.beginPath(); g.ellipse(x, y, 2.8, 3.8, 0, 0, 7); g.fill(); } });
    at(5, () => { g.lineWidth = 2.4; for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, -13); g.lineTo(0, 13); g.moveTo(-4, -10); g.lineTo(0, -6); g.lineTo(4, -10); g.moveTo(-4, 10); g.lineTo(0, 6); g.lineTo(4, 10); g.stroke(); } });
    at(6, () => { radial(15, 0.8); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -14); g.quadraticCurveTo(12, 0, 7, 9); g.quadraticCurveTo(0, 16, -7, 9); g.quadraticCurveTo(-12, 2, -4, -4); g.fill(); });
    at(7, () => { g.rotate(0.5); g.beginPath(); g.ellipse(0, 0, 5, 10, 0, 0, 7); g.fill(); }); at(8, () => { g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.2)'; g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-4, -5, 3, 0, 7); g.fill(); });
    at(9, () => { g.beginPath(); g.moveTo(0, -15); g.lineTo(2.5, 0); g.lineTo(0, 15); g.lineTo(-2.5, 0); g.fill(); }); at(10, () => { g.font = 'bold 28px sans-serif'; g.textAlign = 'center'; g.fillText('♪', 0, 10); });
    at(11, () => { g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.stroke(); }); at(12, () => { g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill(); }); at(13, () => star(5, 14, 6));
    at(14, () => { g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(-18, -2, -8, -16, 0, -5); g.bezierCurveTo(8, -16, 18, -2, 0, 12); g.fill(); }); at(15, () => { g.beginPath(); g.roundRect(-6, -5, 12, 10, 4); g.fill(); });
  }));
}
class Pool {
  constructor(n, map, additive) {
    this.n = n; this.p = Array.from({ length: n }, () => ({ life: 0 })); this.i = 0;
    const g = this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 12); this.col = new Float32Array(n * 16); this.uv = new Float32Array(n * 8);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
    const ix = []; for (let i = 0; i < n; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 6 : 5;
  }
  add(o) { const p = this.p[this.i]; this.i = (this.i + 1) % this.n; Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s: 0.3, s1: null, rot: 0, vr: 0, life: 30, max: 0, c: 0xffffff, a: 1, tile: 0, floor: false, sy: 1 }, o); p.max = p.life; const c = new THREE.Color(p.c); p.r = c.r; p.gr = c.g; p.b = c.b; }
  update(cam, dt60) {
    const e = cam.matrixWorld.elements, rx = e[0], ry = e[1], rz = e[2], ux = e[4], uy = e[5], uz = e[6]; let k = 0;
    for (const p of this.p) {
      const o = k * 12, c = k * 16, u = k * 8; k++;
      if (p.life <= 0) { if (!p.z0) { for (let i = 0; i < 12; i++) this.pos[o + i] = 0; p.z0 = 1; } continue; } p.z0 = 0;
      p.life -= dt60; const d = dt60 / 60; p.vy -= p.g * d; const dr = Math.max(0, 1 - p.drag * d); p.vx *= dr; p.vy *= dr; p.vz *= dr; p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d; p.rot += p.vr * d;
      if (p.floor && p.y < 0.05) { p.y = 0.05; p.vy *= -0.42; p.vx *= 0.7; p.vz *= 0.7; p.vr *= 0.5; }
      const t = Math.max(0, p.life / p.max), s = (p.s1 === null ? p.s : p.s1 + (p.s - p.s1) * t) * 0.5, a = p.a * Math.min(1, t * 2.2), cs = Math.cos(p.rot), sn = Math.sin(p.rot);
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; const tx = (p.tile % 4) / 4, ty = 1 - (Math.floor(p.tile / 4) + 1) / 4;
      for (let i = 0; i < 4; i++) { const X = q[i][0] * s, Y = q[i][1] * s * p.sy, a1 = X * cs - Y * sn, b1 = X * sn + Y * cs; this.pos[o + i * 3] = p.x + rx * a1 + ux * b1; this.pos[o + i * 3 + 1] = p.y + ry * a1 + uy * b1; this.pos[o + i * 3 + 2] = p.z + rz * a1 + uz * b1; this.col[c + i * 4] = p.r; this.col[c + i * 4 + 1] = p.gr; this.col[c + i * 4 + 2] = p.b; this.col[c + i * 4 + 3] = a; this.uv[u + i * 2] = tx + (q[i][0] > 0 ? 0.245 : 0.005); this.uv[u + i * 2 + 1] = ty + (q[i][1] > 0 ? 0.245 : 0.005); }
    }
    for (const n of ['position', 'color', 'uv']) this.geo.attributes[n].needsUpdate = true;
  }
}
const R = (a = 1, b = 0) => b + Math.random() * (a - b), S = (a) => (Math.random() * 2 - 1) * a;
const tl = (n) => TILES.indexOf(n);
export class FX {
  constructor(scene) {
    this.scene = scene; const m = fxAtlas(); this.a = new Pool(160, m, true); this.n = new Pool(260, m, false); scene.add(this.a.mesh, this.n.mesh);
    this.rings = []; this.things = []; this.trails = [];
    this.ringT = tex(canvas(64, 64, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(32, 32, 26, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(32, 32, 17, 0, 7); g.stroke(); }));
    this.proj = new Map();
  }
  clear() { for (const t of [...this.rings, ...this.things]) this.scene.remove(t.m); this.rings = []; this.things = []; for (const [, m] of this.proj) this.scene.remove(m); this.proj.clear(); for (const p of [...this.a.p, ...this.n.p]) p.life = 0; }
  hit(e, col) {
    const { x, y, z, big } = e, k = big === 2 ? 1.7 : big ? 1.2 : 0.8;
    this.a.add({ x, y, z, s: 1.05 * k, s1: 0.4 * k, life: 8, c: 0xfff2b0, tile: tl('star'), rot: R(6), vr: 4 }); this.a.add({ x, y, z, s: 1.5 * k, s1: 0.6, a: 0.75, life: 7, c: e.fx === 'electric' ? 0x66b0ff : e.fx === 'ice' ? 0x9ae8ff : 0xff7a20, tile: tl('glow') });
    for (let i = 0; i < 7 * k; i++) { const a = R(6.28), v = R(6, 2.5) * k; this.a.add({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: S(1.5), s: 0.34, s1: 0.1, sy: 1.6, rot: a - Math.PI / 2, life: R(16, 9), c: [0xffe27a, 0xff9a3a, 0xffffff][i % 3], tile: tl('spark'), drag: 4 }); }
    // no blood in Hekken: only kibble, bones and fluff
    for (let i = 0; i < (big ? 6 : 3) * k; i++) this.n.add({ x, y, z, vx: (e.dx || 0) * R(3, 0.5) + S(2), vy: R(4, 1.5), vz: (e.dz || 0) * R(3, 0.5) + S(2), g: 12, s: R(0.15, 0.09), life: R(60, 35), c: [0xb5713a, 0x8e5226, 0xd49a5a][i % 3], tile: tl('kib'), vr: S(12), rot: R(6), floor: true });
    if (big) for (let i = 0; i < 2 * k; i++) this.n.add({ x, y, z, vx: S(3), vy: R(5, 3), vz: S(3), g: 12, s: 0.26, life: 70, c: 0xfff6e0, tile: tl('bone'), vr: S(14), rot: R(6), floor: true });
    for (let i = 0; i < 3 * k; i++) this.n.add({ x, y, z, vx: S(1.6), vy: R(1.6, 0.2), vz: S(1.6), g: 1, drag: 2, s: R(0.2, 0.1), life: R(50, 30), c: col, a: 0.9, tile: tl('puff'), rot: R(6), vr: S(3) });
  }
  block(e) { this.a.add({ x: e.x, y: e.y, z: e.z, s: 0.5, s1: 1.3, life: 10, c: 0x7ab8ff, tile: tl('ring') }); this.a.add({ x: e.x, y: e.y, z: e.z, s: 0.9, s1: 0.2, life: 8, c: 0xbfe0ff, tile: tl('star'), rot: R(6) }); for (let i = 0; i < 4; i++) { const a = R(6.28); this.a.add({ x: e.x, y: e.y, z: e.z, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, vz: S(1), s: 0.2, s1: 0.05, sy: 1.6, rot: a - 1.57, life: 12, c: 0xbfe0ff, tile: tl('spark') }); } }
  dust(x, z, n = 5, v = 1.4, c = 0xd8c8b0, y = 0.1) { for (let i = 0; i < n; i++) { const a = R(6.28); this.n.add({ x: x + Math.cos(a) * 0.15, y, z: z + Math.sin(a) * 0.15, vx: Math.cos(a) * v * R(1, 0.5), vz: Math.sin(a) * v * R(1, 0.5), vy: R(0.8, 0.2), drag: 3, s: 0.22, s1: 0.6, life: R(28, 16), c, a: 0.55, tile: tl('puff'), rot: R(6), vr: S(2) }); } }
  poof(x, z, y = 0.8, c = 0xffffff, n = 16) { for (let i = 0; i < n; i++) this.n.add({ x: x + S(0.35), y: y + S(0.7), z: z + S(0.35), vx: S(1.6), vy: R(1.4, -0.4), vz: S(1.6), drag: 3, s: R(0.7, 0.4), s1: 1, life: R(34, 18), c, a: 0.85, tile: tl('puff'), rot: R(6), vr: S(2) }); }
  burst(x, y, z, tile, c, n, v = 3, s = 0.25, o = {}) { for (let i = 0; i < n; i++) { const a = R(6.28); this.n.add({ x, y, z, vx: Math.cos(a) * R(v), vy: R(v, 0.3), vz: Math.sin(a) * R(v), g: 5, s: R(s, s * 0.6), life: R(60, 30), c: Array.isArray(c) ? c[i % c.length] : c, tile: tl(tile), rot: R(6), vr: S(8), ...o }); } }
  ring(x, z, y, r, life, c, tilt = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.ringT, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); m.position.set(x, y, z); m.rotation.x = -Math.PI / 2 + tilt; m.renderOrder = 5; this.scene.add(m); this.rings.push({ m, t: 0, life, r }); }
  splash(x, z, y) { for (let i = 0; i < 34; i++) { const a = R(6.28), v = R(3.4, 0.4); this.n.add({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: R(10, 4), g: 12, s: R(0.5, 0.2), life: R(80, 45), c: [0xffffff, 0x8fe6f4, 0xffd6e6][i % 3], tile: i % 3 ? tl('ball') : tl('bubble') }); } this.ring(x, z, y + 0.1, 6, 40, 0xffffff); }
  trail(id, p, q, c) { let t = this.trails[id]; if (!t) { const n = 9, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 8), 4)); const ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.frustumCulled = false; m.renderOrder = 4; this.scene.add(m); t = this.trails[id] = { m, h: [], n }; }
    if (p) { t.h.unshift([p.x, p.y, p.z, q.x, q.y, q.z]); if (t.h.length > t.n) t.h.pop(); t.c = new THREE.Color(c); } else if (t.h.length) t.h.pop();
    const P = t.m.geometry.attributes.position, C = t.m.geometry.attributes.color; t.m.visible = t.h.length > 1; if (!t.m.visible) return;
    for (let i = 0; i < t.n; i++) { const h = t.h[Math.min(i, t.h.length - 1)]; P.setXYZ(i * 2, h[0], h[1], h[2]); P.setXYZ(i * 2 + 1, h[3], h[4], h[5]); const a = 0.55 * Math.max(0, 1 - i / (t.h.length - 1)); C.setXYZW(i * 2, t.c.r, t.c.g, t.c.b, a); C.setXYZW(i * 2 + 1, t.c.r, t.c.g, t.c.b, 0); } P.needsUpdate = C.needsUpdate = true; }
  projMesh(type) {
    const g = new Geo();
    if (type === 'duck') duckGeo(g, 0.95, M.t(0, -0.2, 0));
    if (type === 'ice') { for (const [x, y, z, a, b, l] of [[0, 0, 0, 0, 1.57, 0.42], [-0.1, 0.1, 0.1, 0.7, 1.2, 0.28], [-0.1, -0.1, -0.1, -0.7, 1.9, 0.28], [-0.12, 0.05, -0.14, -0.9, 1.4, 0.24], [-0.1, -0.12, 0.12, 0.8, 1.8, 0.24]]) g.at(M.trs([x, y, z], [a, 0, -b])).loft([[-l, 0.02, 0.02], [0, 0.13, 0.13], [l, 0.01, 0.01]], (X, Y, Z, nx, ny) => (ny > 0.2 ? 0xffffff : ny > -0.3 ? 0x9ce6ff : 0x4aa8f0), { n: 5 }); g.at(null); }
    if (type === 'leash') g.ball(0, 0, 0, 0.12, 0.12, 0.12, (x, y, z) => (Math.abs(y - x * 0.6) < 0.025 ? 0xffffff : 0xc8f03a), { n: 9, k: 7 });
    const m = new THREE.Mesh(g.build(), type === 'ice' ? glowMat() : propMat()); if (type === 'leash') { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), basic({ color: 0xd8302a })); this.scene.add(l); m.userData.line = l; } return m;
  }
  syncProj(list, hand, t) {
    for (const p of list) { let m = this.proj.get(p); if (!m) { m = this.projMesh(p.type); this.proj.set(p, m); this.scene.add(m); } m.position.set(p.x, p.y, p.z); m.rotation.y = -Math.atan2(p.dz, p.dx);
      if (p.type === 'ice') { m.rotation.x = t * 9; if (Math.random() < 0.8) this.a.add({ x: p.x + S(0.15), y: p.y + S(0.15), z: p.z + S(0.15), vy: -0.4, s: R(0.3, 0.12), life: 26, c: 0x9ae8ff, tile: tl('flake'), vr: 3 }); }
      if (p.type === 'duck') m.rotation.z = Math.sin(t * 14) * 0.25;
      if (p.type === 'leash') { const l = m.userData.line, h = hand(p.i); l.position.copy(h); l.lookAt(m.position); l.scale.z = h.distanceTo(m.position); m.rotation.z = t * 20; } }
    for (const [p, m] of this.proj) if (!list.includes(p)) { this.scene.remove(m); if (m.userData.line) this.scene.remove(m.userData.line); this.proj.delete(p); }
  }
  leashHold(a, b, on) { if (!this.lh) { this.lh = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), basic({ color: 0xd8302a })); this.scene.add(this.lh); } this.lh.visible = !!on; if (on) { this.lh.position.copy(a); this.lh.lookAt(b); this.lh.scale.z = a.distanceTo(b); } }
  laser(from, dir, len) { if (!this.lz) { this.lz = [0xff2a1a, 0xffe0c0].map((c, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(i ? 0.03 : 0.085, i ? 0.03 : 0.085, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: i ? 1 : 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.renderOrder = 7; this.scene.add(m); return m; }); } for (const m of this.lz) { m.visible = !!from; if (from) { m.position.copy(from); m.lookAt(from.x + dir.x, from.y + dir.y, from.z + dir.z); const k = 1 + Math.random() * 0.35; m.scale.set(k, k, len); } } }
  box(x, z) { // REDUNDANCY: somebody's desk, in a box, from above
    const g = new Geo(), t = 0.04, w = 0.9, h = 0.5; const C = 0xb98a55; for (const [a, b, c, d] of [[w / 2, 0, t, w * 0.8], [-w / 2, 0, t, w * 0.8], [0, w * 0.4, w, t], [0, -w * 0.4, w, t]]) g.box(a, h / 2, b, c, h, d, C); g.box(0, t, 0, w, t, w * 0.8, 0x8a6034); for (const [a, b, r] of [[w / 2 + 0.1, 0, -0.5], [-w / 2 - 0.1, 0, 0.5]]) g.at(M.trs([a, h - 0.03, b], [0, 0, r])).box(0, 0, 0, 0.26, 0.02, w * 0.8, 0xd0a56c).at(null);
    g.box(0.3, h + 0.1, 0.22, 0.03, 0.26, 0.2, 0x2f6f3a); g.box(-0.28, h + 0.05, -0.2, 0.12, 0.16, 0.12, 0xf4f4f0); g.tube([[0.3, h, -0.2], [0.33, h + 0.3, -0.22]], 0.02, 0x3f7a35); g.ball(0.34, h + 0.38, -0.22, 0.14, 0.1, 0.14, 0x57a548);
    const m = new THREE.Mesh(g.build(), propMat()); m.position.set(x, 5, z); this.scene.add(m); this.things.push({ m, vy: 0, box: 1, life: 1e9 }); return m;
  }
  ambient(stage, mid, t) {
    if (stage.petals && Math.random() < stage.petals) this.n.add({ x: mid.x + S(6), y: R(4, 2.5), z: mid.z + S(6), vx: R(1, 0.3), vy: -0.55, vz: S(0.4), s: 0.13, life: 240, c: [0xffc0cc, 0xff9ab0][Math.random() * 2 | 0], tile: tl('petal'), vr: S(4), rot: R(6), a: 1 });
    if (stage.bubbles && Math.random() < stage.bubbles) this.n.add({ x: S(9), y: -2.2, z: S(9), vx: S(0.3), vy: R(1, 0.5), vz: S(0.3), s: R(0.35, 0.1), life: 340, c: [0xffffff, 0xffd8ee, 0xc8f4ff][Math.random() * 3 | 0], tile: tl('bubble'), a: 0.8 });
  }
  update(cam, k = 1) {
    this.a.update(cam, k); this.n.update(cam, k);
    for (const r of this.rings) { r.t += k; const u = r.t / r.life; r.m.scale.setScalar(0.3 + r.r * (1 - (1 - u) ** 2)); r.m.material.opacity = Math.max(0, 1 - u); } for (const r of this.rings) if (r.t >= r.life) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); } this.rings = this.rings.filter((r) => r.t < r.life);
    for (const t of this.things) if (t.box && !t.done) { t.vy -= 20 / 60 * k; t.m.position.y += t.vy / 60 * k; if (t.m.position.y <= 0) { t.m.position.y = 0; t.done = 1; this.dust(t.m.position.x, t.m.position.z, 14, 2.6); if (t.cb) t.cb(); } }
  }
}
export { tl };
