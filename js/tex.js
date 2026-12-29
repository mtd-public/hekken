// All textures are painted at boot on small canvases. No image files to download.
import * as THREE from '../vendor/three.min.js';

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h); return c;
}
export function tex(c, { repeat, smooth = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  t.minFilter = repeat ? THREE.NearestMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = !!repeat;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 4; }
  return t;
}

export const shared = { grid: { value: new THREE.Vector2(320, 240) }, snap: { value: 1 }, mirT: { value: null }, mirM: { value: new THREE.Matrix4() }, mirOn: { value: 0 } };
// PS1-style vertex snapping: positions land on a coarse screen grid, so edges wobble.
export function retro(mat) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uGrid = shared.grid; s.uniforms.uSnap = shared.snap;
    s.vertexShader = 'uniform vec2 uGrid; uniform float uSnap;\n' + s.vertexShader.replace('#include <project_vertex>',
      `#include <project_vertex>
      if (uSnap > 0.5 && gl_Position.w > 0.0) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uGrid + 0.5) / uGrid * gl_Position.w;`);
  };
  return mat;
}
// Wet or polished floors: mixes in the mirror pass, bent by the normal map and stronger at a glance.
// k: strength, base: looking straight down, bend: ripple, soft: blur, mask: GLSL float expression for damp patches
export function wet(mat, { k = 0.6, base = 0.15, bend = 0.06, soft = 0, mask = '1.' } = {}) {
  retro(mat); const old = mat.onBeforeCompile; mat.onBeforeCompile = (s) => { old(s); s.uniforms.mirT = shared.mirT; s.uniforms.mirM = shared.mirM; s.uniforms.mirOn = shared.mirOn; const f = (x) => x.toFixed(4);
    s.vertexShader = 'uniform mat4 mirM; varying vec4 vMir; varying vec3 vWp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 w = modelMatrix * vec4(transformed, 1.); vMir = mirM * w; vWp = w.xyz; }');
    s.fragmentShader = 'uniform sampler2D mirT; uniform float mirOn; varying vec4 vMir; varying vec3 vWp;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `if (mirOn > .5) { vec3 V = normalize(vViewPosition), G = normalize(vNormal); vec3 rf = texture2D(mirT, vMir.xy / vMir.w + (normal - G).xy * ${f(bend)}, ${f(soft)}).rgb; float fr = pow(1. - clamp(dot(V, G), 0., 1.), 2.5); outgoingLight = mix(outgoingLight, rf, ${f(k)} * mix(${f(base)}, 1., fr) * clamp(${mask}, 0., 1.)); }\n#include <opaque_fragment>`); };
  mat.customProgramCacheKey = () => `wet${k},${base},${bend},${soft},${mask}`; return mat;
}
export const basic = (o) => retro(new THREE.MeshBasicMaterial(o));
