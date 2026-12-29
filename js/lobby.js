// Character-select showroom: two fighters on velvet dog beds over a polished black floor.
import * as THREE from '../vendor/three.min.js';
import { Rig } from './rig.js';
import { ROSTER } from './data.js';
import { STANCES, LOOPS, OFF, POSE_LEN, mk, lerpPose } from './pose.js';
import { Kit, M, mix, box, ball, lathe, grid, map, glow, wet, weather, noise, clamp, canvas } from './kit.js';
import { stock } from './stages.js';
import { KANJI } from './logo.js';

export const lights = (s) => { s.add(new THREE.HemisphereLight(0xffe8dc, 0x6a4a50, 2)); const a = new THREE.DirectionalLight(0xfff2e0, 2.7); a.position.set(2.5, 4, 5); s.add(a); const b = new THREE.DirectionalLight(0xff4a30, 2.2); b.position.set(-4, 2, -4); s.add(b); };

export class Lobby {
  constructor(screen) {
    this.screen = screen; const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0x14040a); s.fog = new THREE.Fog(0x14040a, 9, 22); lights(s); this.t = 0; this.slots = [null, null]; this.cache = {}; this.cam = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    const wall = map(canvas(2048, 1024, (g) => { g.fillStyle = '#16040a'; g.fillRect(0, 0, 2048, 1024); glow(g, 1024, 520, 1000, 620, 0, '196,24,18', 1); glow(g, 1024, 520, 420, 330, 0, '255,120,50', 0.6); g.save(); g.translate(1024, 520); for (let i = 0; i < 32; i += 2) { const q = g.createRadialGradient(0, 0, 60, 0, 0, 1000); q.addColorStop(0, 'rgba(255,170,80,.26)'); q.addColorStop(1, 'rgba(255,90,40,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 1200, (i / 32) * 6.283, ((i + 1) / 32) * 6.283); g.fill(); } g.restore(); weather(g, 2048, 1024, { cells: 5, seed: 8, lo: 150 }); for (const [i, x] of [[0, 504], [1, 1032]]) { g.save(); g.translate(x, 24); g.scale(0.988, 0.988); const P = new Path2D(KANJI[i]); g.fillStyle = 'rgba(18,2,6,.72)'; g.fill(P); g.lineWidth = 3; g.strokeStyle = 'rgba(255,170,70,.4)'; g.stroke(P); g.restore(); } }), { wrap: false });
    const w = new THREE.Mesh(new THREE.PlaneGeometry(19, 9.5), new THREE.MeshBasicMaterial({ map: wall, fog: false })); w.position.set(0, 2.4, -6); s.add(w);
    const ft = map(canvas(1024, 1024, (g) => { g.fillStyle = '#2a1418'; g.fillRect(0, 0, 1024, 1024); weather(g, 1024, 1024, { cells: 4, seed: 71, lo: 60, oct: 6 }); for (let i = 0; i < 26; i++) { let x = (i * 397) % 1024, y = (i * 211) % 1024, a = 0.5 + (i % 5) * 0.3; g.strokeStyle = 'rgba(240,190,140,.16)'; g.lineWidth = 1 + (i % 3); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 30; k++) { a += Math.sin(i * 7 + k * 1.7) * 0.3; x += Math.cos(a) * 24; y += Math.sin(a) * 24; g.lineTo(x, y); } g.stroke(); } }), { repeat: [6, 4] });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 26), wet(new THREE.MeshPhongMaterial({ map: ft, shininess: 80, specular: 0x5a3020 }), { k: 0.85, base: 0.3, bend: 0, soft: 1 })); fl.rotation.x = -Math.PI / 2; s.add(fl);
    s.userData = { wet: [fl], bloom: 0.4, rigs: [] };
    const n = noise(256, 10, 5, 4); // buttoned velvet
    this.beds = [0xc8281e, 0x2a6ad0].map((c) => { const k = new Kit(); k.add('paint', grid(72, 20, (u, v) => { const a = u * 6.2832, b = v * 6.2832, f = 0.21 + 0.022 * Math.cos(a * 14), R = 1.02 + Math.cos(b) * f; return [Math.cos(a) * R, 0.17 + Math.sin(b) * f * 0.74, -Math.sin(a) * R]; }), (x, y, z, nx, ny) => mix(mix(c, 0x000000, 0.65), mix(c, 0x000000, 0.12), ny * 0.5 + 0.5)).add('matte', lathe([[0.001, 0.14], [0.6, 0.13], [0.95, 0.1]], 40), (x, y, z) => mix(0xd8c4a8, 0xfff6e6, n[(((z * 60) | 0) & 255) * 256 + (((x * 60) | 0) & 255)] * 1.2)); for (let i = 0; i < 14; i++) { const a = ((i + 0.5) / 14) * 6.2832; k.add('gold', ball(0.022, 0.022, 0.022, 10), 0xffffff, { m: M.t(Math.cos(a) * 1.225, 0.19, Math.sin(a) * 1.225) }); } k.add('gold', box(0.5, 0.13, 0.03, 0.012), 0xffffff, { m: M.trs([0, 0.18, 1.245], [-0.12, 0, 0]) }); const m = k.build(stock()); s.add(m); return m; });
  }
  set(i, id, shut = false) {
    const cur = this.slots[i]; if (cur && cur.id === id) { cur.shut = shut; return; } if (cur) this.scene.remove(cur.rig.root, cur.rig.shadow); if (!id) { this.slots[i] = null; this.lods(); return; }
    const k = id + i, rig = this.cache[k] || (this.cache[k] = new Rig(id, { alt: i === 1 && this.slots[0] && this.slots[0].id === id })); const c = ROSTER.find((r) => r.id === id); this.scene.add(rig.root, rig.shadow); this.slots[i] = { id, rig, c, pose: Float32Array.from(STANCES[c.stance]), win: 0, spin: 1.2, on: false, shut }; this.lods();
  }
  lods() { this.scene.userData.rigs = this.slots.filter(Boolean).map((q) => q.rig); }
  cheer(i) { if (this.slots[i]) this.slots[i].on = true; }
  relax(i) { if (this.slots[i]) this.slots[i].on = false; }
  tick(dt) {
    this.t += dt; const asp = this.screen.cam.aspect, port = asp < 1.05, c = this.cam; c.aspect = asp; c.fov = port ? 46 : 30; c.position.set(0, port ? 1.35 : 1.05, port ? 6.6 : 5.3); c.lookAt(0, port ? 0.2 : 0.42, 0); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const half = Math.tan((c.fov * Math.PI) / 360) * c.position.z * asp, X = port ? clamp(half * 0.5, 0.6, 1.2) : clamp(half * 0.45, 0.9, 1.6);
    this.slots.forEach((q, i) => {
      const x = i ? X : -X, B = this.beds[i]; B.position.x = x; B.scale.setScalar(port ? 0.55 : 0.76); B.visible = !!q; if (!q) return; q.win += ((q.on ? 1 : 0) - q.win) * 0.14; q.spin *= 0.9;
      const S = STANCES[q.c.stance], b = Math.sin(this.t * 3.4 + i), idle = mk(S); idle[OFF.hip + 1] += b * 0.01; idle[OFF.sh] += b * 0.012; idle[OFF.hd] += b * 0.03;
      const w = mk(S, LOOPS[q.c.win](this.t)), o = this.tmp || (this.tmp = new Float32Array(POSE_LEN)); lerpPose(o, idle, w, q.win); q.rig.apply(o, { time: this.t, wag: q.on ? 11 : 4 }); q.rig.mat.color.copy(q.rig.baseCol).multiplyScalar(q.shut ? 0.012 : 1); // locked: an outline and a tail
      // models stand with their front paws at the origin: shift so the middle of the body sits on the bed
      const a = (i ? Math.PI + 0.62 : -0.62) + (i ? -1 : 1) * q.spin * 1.6 + Math.sin(this.t * 0.7 + i) * 0.12, k = (port ? 0.8 : 1.08) * (0.35 + 0.65 * (q.c.size || 1)), R = q.rig.root; R.scale.setScalar(k); R.position.set(x + Math.cos(a) * 0.4 * k, (port ? 0.55 : 0.76) * 0.14, -Math.sin(a) * 0.4 * k); R.rotation.y = a; R.updateMatrixWorld(true); q.rig.updateShadow(0.3, 0.2, (port ? 0.55 : 0.76) * 0.14 + 0.012);
    });
  }
  render() { this.screen.mat.uniforms.flash.value.w = 0; this.screen.render(this.scene, this.cam); }
}
