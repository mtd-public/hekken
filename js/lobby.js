// Character-select showroom plus pre-rendered portraits and stage thumbnails.
import * as THREE from '../vendor/three.min.js';
import { Rig } from './rig.js';
import { ROSTER, STAGES } from './data.js';
import { STANCES, LOOPS, OFF, POSE_LEN, mk, lerpPose } from './pose.js';
import { canvas, tex, basic, lambert, atlasTex } from './tex.js';
import { Geo } from './geo.js';
import { KANJI } from './logo.js';
import { makeStage } from './stages.js';

const lights = (s) => { s.add(new THREE.AmbientLight(0xffe0d8, 1.6)); const a = new THREE.DirectionalLight(0xfff2e0, 2.6); a.position.set(2.5, 4, 5); s.add(a); const b = new THREE.DirectionalLight(0xff3a30, 1.8); b.position.set(-4, 2, -4); s.add(b); };

export function portraits(screen) {
  const out = {}, s = new THREE.Scene(); lights(s); s.background = null; const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
  const clear = screen.r.getClearAlpha(); screen.r.setClearColor(0x000000, 0);
  for (const c of ROSTER) {
    const g = new Rig(c.id, { shadow: false }), hunch = c.stance === 'hunch'; s.add(g.root);
    const p = mk(STANCES[c.stance], { jaw: c.id === 'woof' ? 0.5 : 0, prop: 0 }); g.apply(p, { time: 0.3 }); g.root.rotation.y = -0.72; g.root.updateMatrixWorld(true); const h = g.points().head;
    const shot = (w, ht, d, y, x = 0) => { cam.aspect = w / ht; cam.updateProjectionMatrix(); cam.position.set(h.x + x, h.y + 0.1, h.z + d); cam.lookAt(h.x + x, h.y + y, h.z); cam.updateMatrixWorld(); return screen.snapshot(s, cam, w, ht); };
    const tall = c.id === 'pawl';
    const face = shot(200, 200, tall ? 2.75 : 2.15, tall ? 0.12 : 0.02, 0.06), bg = canvas(200, 200, (q) => { const gr = q.createLinearGradient(0, 0, 200, 200); gr.addColorStop(0, c.color); gr.addColorStop(1, '#1a0507'); q.fillStyle = gr; q.fillRect(0, 0, 200, 200); q.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < 200; i += 8) q.fillRect(0, i, 200, 3); q.drawImage(face, 0, 0); });
    g.root.rotation.y = -0.5; g.root.updateMatrixWorld(true); g.points(); const bust = shot(420, 480, tall ? 4.5 : 3.9, tall ? -0.05 : hunch ? -0.32 : -0.3, 0.05);
    out[c.id] = { face: bg.toDataURL(), bust: bust.toDataURL() }; s.remove(g.root); g.dispose();
  }
  screen.r.setClearColor(0x000000, clear); return out;
}
export function thumbs(screen) {
  const out = {}; for (const st of STAGES) { const s = new THREE.Scene(), g = makeStage(st.id); s.add(g.g); s.fog = g.fog; s.background = new THREE.Color(g.bg); const cam = new THREE.PerspectiveCamera(48, 4 / 3, 0.1, 260); cam.position.set(1.5, 2.2, 8.2); cam.lookAt(-0.6, 1.7, 0); cam.updateMatrixWorld(); if (g.t !== undefined) g.fr = 5; g.update(1 / 60, cam.position, new THREE.Vector3()); out[st.id] = screen.snapshot(s, cam, 400, 300).toDataURL(); }
  return out;
}

export class Lobby {
  constructor(screen) {
    this.screen = screen; const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0x1a0507); s.fog = new THREE.Fog(0x1a0507, 9, 17); lights(s); this.t = 0; this.slots = [null, null]; this.cache = {}; this.cam = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    const wall = canvas(512, 256, (g) => { const r = g.createRadialGradient(256, 128, 20, 256, 128, 300); r.addColorStop(0, '#a8140f'); r.addColorStop(1, '#1a0507'); g.fillStyle = r; g.fillRect(0, 0, 512, 256); g.save(); g.translate(256, 128); for (let i = 0; i < 24; i += 2) { g.fillStyle = 'rgba(255,90,40,.13)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 400, (i / 24) * 6.283, ((i + 1) / 24) * 6.283); g.fill(); } g.restore(); g.fillStyle = 'rgba(26,5,7,.62)'; for (const [i, x] of [[0, 126], [1, 258]]) { g.save(); g.translate(x, 6); g.scale(0.13, 0.13); g.scale(1.9, 1.9); g.fill(new Path2D(KANJI[i])); g.restore(); } });
    const w = new THREE.Mesh(new THREE.PlaneGeometry(17, 8.5), new THREE.MeshBasicMaterial({ map: tex(wall), fog: false })); w.position.set(0, 2.2, -5); s.add(w); this.wall = w;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), lambert({ map: tex(canvas(64, 64, (g) => { g.fillStyle = '#3a1416'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#4c1a1a'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32); }), { repeat: [20, 10] }) })); fl.rotation.x = -Math.PI / 2; s.add(fl);
    // podiums are dog beds
    this.beds = [0xc8281e, 0x2a6ad0].map((c) => { const g = new Geo(); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; g.ball(Math.cos(a) * 0.82, 0.13, Math.sin(a) * 0.82, 0.24, 0.17, 0.24, c, { n: 7, k: 4, tile: 2 }); } g.loft([[0, 0.8, 0.8], [0.1, 0.78, 0.78]], 0xf4e6d0, { n: 14, tile: 1 }); const m = new THREE.Mesh(g.build(), lambert({ map: atlasTex(), vertexColors: true })); s.add(m); return m; });
  }
  set(i, id) {
    const cur = this.slots[i]; if (cur && cur.id === id) return; if (cur) this.scene.remove(cur.rig.root, cur.rig.shadow); if (!id) { this.slots[i] = null; return; }
    const k = id + i, rig = this.cache[k] || (this.cache[k] = new Rig(id, { alt: i === 1 && this.slots[0] && this.slots[0].id === id })); const c = ROSTER.find((r) => r.id === id); this.scene.add(rig.root, rig.shadow); this.slots[i] = { id, rig, c, pose: Float32Array.from(STANCES[c.stance]), win: 0, spin: 1.2, on: false };
  }
  cheer(i) { if (this.slots[i]) this.slots[i].on = true; }
  relax(i) { if (this.slots[i]) this.slots[i].on = false; }
  tick(dt) {
    this.t += dt; const asp = this.screen.cam.aspect, port = asp < 1.05, c = this.cam; c.aspect = asp; c.fov = port ? 50 : 34; c.position.set(0, port ? 1.5 : 1.2, port ? 7.6 : 6.3); c.lookAt(0, port ? 0.4 : 0.6, 0); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const half = Math.tan((c.fov * Math.PI) / 360) * c.position.z * asp, X = port ? Math.min(1.05, half * 0.54) : Math.max(0.95, half * 0.27);
    this.slots.forEach((q, i) => { const x = i ? X : -X; this.beds[i].position.x = x; this.beds[i].visible = !!q; if (!q) return; q.win += ((q.on ? 1 : 0) - q.win) * 0.14; q.spin *= 0.9; const S = STANCES[q.c.stance], b = Math.sin(this.t * 5 + i), idle = mk(S); idle[OFF.hip + 1] += b * 0.012; idle[OFF.lh + 1] += b * 0.03; idle[OFF.rh + 1] -= b * 0.03; const w = mk(S, LOOPS[q.c.win](this.t)); const o = this.tmp || (this.tmp = new Float32Array(POSE_LEN)); lerpPose(o, idle, w, q.win); q.rig.apply(o, { time: this.t, wag: q.on ? 11 : 4 }); q.rig.root.position.set(x, 0.1, 0); q.rig.root.rotation.y = (i ? Math.PI + 0.85 : -0.85) + (i ? -1 : 1) * q.spin * 1.6 + Math.sin(this.t * 0.7 + i) * 0.12; q.rig.root.updateMatrixWorld(true); q.rig.updateShadow(0.3, 0.2, 0.115); });
  }
  render() { this.screen.mat.uniforms.flash.value.w = 0; this.screen.render(this.scene, this.cam); }
}
