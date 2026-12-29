// Renderer: multisampled scene, half-size mirror pass for wet floors, soft bloom and a gentle grade.
// The two retro looks drop all of that for low resolution, dither and wobbling vertices.
import * as THREE from '../vendor/three.min.js';
import { shared } from './tex.js';
THREE.ColorManagement.enabled = false; // light in gamma space, as consoles of the era did

export const LOOKS = {
  ps2: { label: 'NEXT-GEN 2001', lines: 720, dither: 0, snap: 0, aa: 4, bloom: 1, mirror: 0.5 },
  hd: { label: 'REMASTERED', lines: 1080, dither: 0, snap: 0, aa: 4, bloom: 1, mirror: 0.6 },
  lite: { label: 'BATTERY SAVER', lines: 540, dither: 0, snap: 0, aa: 0, bloom: 1, mirror: 0 },
  arcade: { label: 'ARCADE BOARD', lines: 480, dither: 0.6, snap: 0, aa: 0, bloom: 0, mirror: 0 },
  ps1: { label: 'HOME CONSOLE 1996', lines: 270, dither: 1, snap: 1, aa: 0, bloom: 0, mirror: 0 },
};
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: VS, fragmentShader: 'precision highp float; varying vec2 v;\n' + fragmentShader });
const FLIP = new THREE.Matrix4().makeScale(1, -1, 1), BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

export class Screen {
  constructor(canvas, { preserve = false } = {}) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, preserveDrawingBuffer: preserve, powerPreference: 'high-performance' });
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.autoClear = true;
    this.cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 260); this.mcam = new THREE.PerspectiveCamera(); this.mcam.matrixAutoUpdate = false;
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quadScene = new THREE.Scene();
    this.mat = pass({ t: { value: null }, b1: { value: null }, b2: { value: null }, res: { value: new THREE.Vector2() }, dither: { value: 1 }, flash: { value: new THREE.Vector4(1, 1, 1, 0) }, fade: { value: 0 }, sat: { value: 1 }, bloom: { value: 0 }, grade: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) } },
      `uniform sampler2D t, b1, b2; uniform vec2 res; uniform float dither, fade, sat, bloom, grade; uniform vec4 flash; uniform vec3 tint;
        float bayer(vec2 p){ ivec2 q = ivec2(mod(p, 4.)); int i = q.x + q.y * 4;
          float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.; return (m[i] + .5) / 16. - .5; }
        void main(){ vec3 c = texture2D(t, v).rgb;
          if (bloom > 0.) { vec3 g = texture2D(b1, v).rgb * .55 + texture2D(b2, v).rgb * .75; c = 1. - (1. - c) * (1. - min(g * bloom, .92)); }
          if (grade > 0.) { c = mix(c, c * c * (3. - 2. * c), .3 * grade) * mix(vec3(1.), tint, grade); vec2 q = v - .5; c *= 1. - grade * .34 * smoothstep(.14, .66, dot(q, q) * 1.35); }
          float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, sat); c = mix(c, flash.rgb, flash.a); c *= 1. - fade;
          if (dither > 0.) { vec2 p = floor(v * res); c = mix(c, floor((c + bayer(p) / 31.) * 31. + .5) / 31., min(1., dither * 1.4)); }
          gl_FragColor = vec4(c, 1.); }`);
    this.bright = pass({ t: { value: null }, px: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = (texture2D(t, v + px * vec2(-1., -1.)).rgb + texture2D(t, v + px * vec2(1., -1.)).rgb + texture2D(t, v + px * vec2(-1., 1.)).rgb + texture2D(t, v + px).rgb) * .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.7, 1., l), 1.); }');
    this.blur = pass({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 d; void main(){ gl_FragColor = vec4(texture2D(t, v).rgb * .227 + (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * .3162 + (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * .0703, 1.); }');
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false; this.quadScene.add(this.quad); this.targets = [];
    this.setLook('ps2');
  }
  setLook(k) { this.key = LOOKS[k] ? k : 'ps2'; this.look = LOOKS[this.key]; this.resize(); }
  resize() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), dpr = Math.min(devicePixelRatio || 1, 2), L = this.look, soft = !L.dither, big = soft ? Math.min(dpr, 1.5) : 1;
    const H = Math.min(L.lines, Math.round(h * dpr)), W = Math.max(2, Math.round((H * w) / h));
    this.r.setPixelRatio(1); this.r.setSize(Math.round(w * big), Math.round(h * big), false);
    for (const t of this.targets) t.dispose(); const T = (a, b, o) => { const t = new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o }); this.targets.push(t); return t; }; this.targets = [];
    this.rt = T(W, H, { magFilter: soft ? THREE.LinearFilter : THREE.NearestFilter, stencilBuffer: true, depthBuffer: true, samples: L.aa });
    this.bl = L.bloom ? [T(W / 4, H / 4), T(W / 4, H / 4), T(W / 12, H / 12), T(W / 12, H / 12)] : null;
    this.mir = L.mirror ? T(W * L.mirror, H * L.mirror, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null;
    const u = this.mat.uniforms; u.t.value = this.rt.texture; u.b1.value = this.bl && this.bl[0].texture; u.b2.value = this.bl && this.bl[2].texture; u.res.value.set(W, H); u.dither.value = L.dither; u.grade.value = soft ? 1 : 0;
    shared.grid.value.set(W / 2, H / 2); shared.snap.value = L.snap; shared.mirT.value = this.mir && this.mir.texture;
    this.cam.aspect = w / h; if (this.lift) this.cam.setViewOffset(w, h, 0, h * this.lift, w, h); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix();
  }
  draw(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.quadScene, this.quadCam); }
  // The scene as seen from under the floor. Everything below the floor plane is clipped away.
  reflect(scene, cam, hide) {
    const m = this.mcam, W = m.matrixWorld; cam.updateMatrixWorld(); W.multiplyMatrices(FLIP, cam.matrixWorld).multiply(FLIP); m.matrixWorldInverse.copy(W).invert(); m.matrix.copy(W); m.matrixWorldAutoUpdate = false;
    // the double flip keeps triangles facing the right way but turns the picture upside down, which the texture matrix undoes
    const P = m.projectionMatrix.copy(cam.projectionMatrix); P.elements[9] *= -1; const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.01).applyMatrix4(m.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = P.elements;
    shared.mirM.value.copy(BIAS).multiply(P).multiply(m.matrixWorldInverse);
    const q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; m.projectionMatrixInverse.copy(P).invert();
    const rigs = scene.userData.rigs || [], was = hide.map((o) => o.visible), sh = rigs.map((r) => r.shadow.visible); for (const o of hide) o.visible = false; for (const r of rigs) { r.shadow.visible = false; r.mesh.geometry = r.lod[1]; } const s = shared.mirOn.value; shared.mirOn.value = 0; this.r.setRenderTarget(this.mir); this.r.clear(true, true, false); this.r.render(scene, m); shared.mirOn.value = s; hide.forEach((o, i) => { o.visible = was[i]; }); rigs.forEach((r, i) => { r.shadow.visible = sh[i]; r.mesh.geometry = r.lod[0]; });
  }
  render(scene, cam = this.cam) {
    const L = this.look, S = scene.userData, u = this.mat.uniforms, wet = this.mir && S.wet && !this.lean; shared.mirOn.value = wet ? 1 : 0; if (wet) this.reflect(scene, cam, S.wet);
    this.r.setRenderTarget(this.rt); this.r.clear(true, true, true); this.r.render(scene, cam); u.bloom.value = this.bl ? S.bloom ?? 0.3 : 0; u.tint.value.set(S.tint || 0xffffff);
    if (this.bl) { const [a, b, c, d] = this.bl, B = this.bright.uniforms, U = this.blur.uniforms; B.t.value = this.rt.texture; B.px.value.set(1 / this.rt.width, 1 / this.rt.height); this.draw(this.bright, a);
      const go = (from, to, x, y) => { U.t.value = from.texture; U.d.value.set(x / from.width, y / from.height); this.draw(this.blur, to); }; go(a, b, 1, 0); go(b, a, 0, 1); go(a, c, 1.5, 0); go(c, d, 1, 0); go(d, c, 0, 1); go(c, d, 1.6, 0); go(d, c, 0, 1.6); }
    this.draw(this.mat, null);
  }
  // Render something small to a 2D canvas (portraits)
  snapshot(scene, cam, w, h) {
    const rt = new THREE.WebGLRenderTarget(w, h, { stencilBuffer: true, samples: 4 }), px = new Uint8Array(w * h * 4);
    const s = shared.snap.value; shared.snap.value = 0; shared.mirOn.value = 0;
    this.r.setRenderTarget(rt); this.r.clear(true, true, true); this.r.render(scene, cam); this.r.readRenderTargetPixels(rt, 0, 0, w, h, px); this.r.setRenderTarget(null); rt.dispose(); shared.snap.value = s;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    g.putImageData(im, 0, 0); return c;
  }
}
