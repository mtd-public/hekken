// Loads the sculpted fighters (models/*.bin, written by tools/build-models.mjs).
import * as THREE from '../vendor/three.min.js';
import { shared } from './tex.js';
import { Geo } from './geo.js';
import { M } from './geo.js';

const store = {};
function parse(buf) {
  const u = new Uint32Array(buf, 0, 2), hl = u[1], h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))); let o = 8 + hl; const take = (T, n) => { const a = new T(buf, o, n); o += Math.ceil(a.byteLength / 4) * 4; return a; };
  const n = h.nv, q = take(Uint16Array, n * 3), nr = take(Int8Array, n * 3), c = take(Uint8Array, n * 4), ix = take(Uint8Array, n * 4), w = take(Uint8Array, n * 4), X = take(Uint16Array, h.ni), p = new Float32Array(n * 3);
  for (let i = 0; i < p.length; i++) p[i] = h.lo[i % 3] + (q[i] / 65535) * (h.hi[i % 3] - h.lo[i % 3]);
  const g = new THREE.BufferGeometry(), A = (a, k, norm) => new THREE.BufferAttribute(a, k, norm);
  g.setAttribute('position', A(p, 3)); g.setAttribute('normal', A(nr, 3, true)); g.setAttribute('color', A(c, 4, true)); g.setAttribute('skinIndex', A(ix, 4)); g.setAttribute('skinWeight', A(w, 4, true)); g.setIndex(A(X, 1));
  return { geo: g, dims: h.dims, bones: h.bones, tris: h.ni / 3 };
}
export const loadModels = (ids, onStep = () => {}) => Promise.all(ids.map(async (id) => { if (store[id]) return; const r = await fetch(new URL(`../models/${id}.bin`, import.meta.url)); if (!r.ok) throw new Error(`models/${id}.bin: ${r.status}`); store[id] = parse(await r.arrayBuffer()); onStep(id); }));
export const model = (id) => store[id];

// one tiling block of value noise drives fur strands, cloth grain and their relief
let noise3; function grain() {
  if (noise3) return noise3; const n = 48, d = new Uint8Array(n * n * n * 2); let s = 9; const r = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 8) & 255; }; for (let i = 0; i < d.length; i++) d[i] = r();
  noise3 = new THREE.Data3DTexture(d, n, n, n); noise3.format = THREE.RGFormat; noise3.wrapS = noise3.wrapT = noise3.wrapR = THREE.RepeatWrapping; noise3.magFilter = THREE.LinearFilter; noise3.minFilter = THREE.LinearFilter; noise3.unpackAlignment = 1; noise3.needsUpdate = true; return noise3;
}
export function fighterMaterial() {
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 22, specular: 0x2a2622 }); m.userData.rim = { value: new THREE.Color(0x6b7a94) }; m.userData.tex = { value: grain() };
  m.onBeforeCompile = (s) => {
    s.uniforms.uGrid = shared.grid; s.uniforms.uSnap = shared.snap; s.uniforms.uRim = m.userData.rim; s.uniforms.uGrain = m.userData.tex;
    s.vertexShader = 'uniform vec2 uGrid; uniform float uSnap; varying vec3 vBind; varying float vDown;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position; vDown = max(smoothstep(.38, .24, position.y), smoothstep(.55, .85, normal.x) * step(position.x, .16));').replace('#include <project_vertex>', `#include <project_vertex>
      if (uSnap > 0.5 && gl_Position.w > 0.0) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uGrid + 0.5) / uGrid * gl_Position.w;`);
    s.fragmentShader = `precision highp sampler3D; uniform sampler3D uGrain; uniform vec3 uRim; varying vec3 vBind; varying float vDown; float gFur;
      vec2 strand(vec3 p) { vec3 q = mix(vec3(p.x * .8 + p.y * .5, p.y * 7.5 + p.x * 1.9, p.z * 7.5), vec3(p.x * 7.5, p.y * 1.1, p.z * 7.5), vDown); vec2 a = texture(uGrain, q).rg, b = texture(uGrain, q * 2.3 + .37).rg; return vec2(a.r * .55 + b.r * .45 - .5, a.g - .5); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `gFur = vColor.a * clamp(1.25 - length(fwidth(vBind)) * 110., .25, 1.); vec2 st = strand(vBind); diffuseColor.rgb *= vColor.rgb; diffuseColor.rgb *= 1. + (st.x * .42 + st.y * .16) * gFur * (1.2 - .85 * dot(vColor.rgb, vec3(.33)));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float hx = strand(vBind + dFdx(vBind)).x - st.x, hy = strand(vBind + dFdy(vBind)).x - st.x; vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); vec3 bn = abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * .0022 * gFur; if (dot(bn, bn) > 1e-16) normal = normalize(bn); }`)
      .replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\n specularStrength = mix(1.7, .45, step(.05, vColor.a));')
      .replace('#include <opaque_fragment>', `float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6); outgoingLight += uRim * fr * (.35 + .65 * clamp(normal.y * .5 + .6, 0., 1.)) * (.5 + .5 * diffuseColor.rgb + .25 * gFur);
        diffuseColor.a = 1.;\n#include <opaque_fragment>`);
  };
  return m;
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

