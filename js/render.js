// Low-res render target + ordered dither to 15-bit colour, then nearest upscale.
import * as THREE from '../vendor/three.min.js';
import { shared } from './tex.js';
THREE.ColorManagement.enabled = false; // light in gamma space, like it's 1996

export const LOOKS = {
  ps1: { label: 'HOME CONSOLE', lines: 270, dither: 1, snap: 1 },
  arcade: { label: 'ARCADE BOARD', lines: 480, dither: 0.6, snap: 0 },
  hd: { label: 'REMASTERED', lines: 1080, dither: 0, snap: 0 },
};
export class Screen {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, powerPreference: 'high-performance' });
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.autoClear = true;
    this.cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 260);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quadScene = new THREE.Scene();
    this.mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { t: { value: null }, res: { value: new THREE.Vector2() }, dither: { value: 1 }, flash: { value: new THREE.Vector4(1, 1, 1, 0) }, fade: { value: 0 }, sat: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 res; uniform float dither, fade, sat; uniform vec4 flash;
        float bayer(vec2 p){ ivec2 q = ivec2(mod(p, 4.)); int i = q.x + q.y * 4;
          float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.; return (m[i] + .5) / 16. - .5; }
        void main(){ vec3 c = texture2D(t, v).rgb; float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, sat); c = mix(c, flash.rgb, flash.a); c *= 1. - fade;
          if (dither > 0.) { vec2 p = floor(v * res); c = mix(c, floor((c + bayer(p) / 31.) * 31. + .5) / 31., min(1., dither * 1.4)); }
          gl_FragColor = vec4(c, 1.); }`,
    });
    this.quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
    this.setLook('arcade');
  }
  setLook(k) { this.look = LOOKS[k] || LOOKS.arcade; this.resize(); }
  resize() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), dpr = Math.min(devicePixelRatio || 1, 2);
    const H = Math.min(this.look.lines, Math.round(h * dpr)), W = Math.max(2, Math.round((H * w) / h));
    this.r.setPixelRatio(1); this.r.setSize(Math.round(w * Math.min(dpr, this.look.lines > 900 ? 1.5 : 1)), Math.round(h * Math.min(dpr, this.look.lines > 900 ? 1.5 : 1)), false);
    if (this.rt) this.rt.dispose();
    this.rt = new THREE.WebGLRenderTarget(W, H, { magFilter: this.look.lines > 900 ? THREE.LinearFilter : THREE.NearestFilter, minFilter: THREE.LinearFilter, stencilBuffer: true, depthBuffer: true, samples: this.look.lines > 900 ? 4 : 0 });
    this.mat.uniforms.t.value = this.rt.texture; this.mat.uniforms.res.value.set(W, H); this.mat.uniforms.dither.value = this.look.dither;
    shared.grid.value.set(W / 2, H / 2); shared.snap.value = this.look.snap;
    this.cam.aspect = w / h; if (this.lift) this.cam.setViewOffset(w, h, 0, h * this.lift, w, h); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix();
  }
  render(scene, cam = this.cam) {
    this.r.setRenderTarget(this.rt); this.r.clear(true, true, true); this.r.render(scene, cam);
    this.r.setRenderTarget(null); this.r.render(this.quadScene, this.quadCam);
  }
  // Render something small to a 2D canvas (portraits)
  snapshot(scene, cam, w, h) {
    const rt = new THREE.WebGLRenderTarget(w, h, { stencilBuffer: true, samples: 4 }), px = new Uint8Array(w * h * 4);
    const s = shared.snap.value; shared.snap.value = 0;
    this.r.setRenderTarget(rt); this.r.clear(true, true, true); this.r.render(scene, cam); this.r.readRenderTargetPixels(rt, 0, 0, w, h, px); this.r.setRenderTarget(null); rt.dispose(); shared.snap.value = s;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    g.putImageData(im, 0, 0); return c;
  }
}
