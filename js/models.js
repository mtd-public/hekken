// Loads the sculpted fighters (models/*.bin, written by tools/build-models.mjs).
import * as THREE from '../vendor/three.min.js';
import { shared } from './tex.js';

const store = {};
function parse(buf) {
  const u = new Uint32Array(buf, 0, 2), hl = u[1], h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))); let o = 8 + hl; const take = (T, n) => { const a = new T(buf, o, n); o += Math.ceil(a.byteLength / 4) * 4; return a; };
  const n = h.nv, q = take(Uint16Array, n * 3), nr = take(Int8Array, n * 3), c = take(Uint8Array, n * 4), ix = take(Uint8Array, n * 4), w = take(Uint8Array, n * 4), X = take(Uint16Array, h.ni), p = new Float32Array(n * 3);
  for (let i = 0; i < p.length; i++) p[i] = h.lo[i % 3] + (q[i] / 65535) * (h.hi[i % 3] - h.lo[i % 3]);
  const g = new THREE.BufferGeometry(), A = (a, k, norm) => new THREE.BufferAttribute(a, k, norm);
  g.setAttribute('position', A(p, 3)); g.setAttribute('normal', A(nr, 3, true)); g.setAttribute('color', A(c, 4, true)); g.setAttribute('skinIndex', A(ix, 4)); g.setAttribute('skinWeight', A(w, 4, true)); g.setIndex(A(X, 1));
  // light version for shadows and reflections: same vertices, but only one kept per small cell and leading bone
  const cell = new Map(), rep = new Uint32Array(n), low = []; for (let i = 0; i < n; i++) { const k = `${Math.round(p[i * 3] / 0.024)},${Math.round(p[i * 3 + 1] / 0.024)},${Math.round(p[i * 3 + 2] / 0.024)},${ix[i * 4]}`, r = cell.get(k); if (r === undefined) cell.set(k, i); rep[i] = r ?? i; }
  for (let i = 0; i < X.length; i += 3) { const a = rep[X[i]], b = rep[X[i + 1]], d = rep[X[i + 2]]; if (a !== b && b !== d && a !== d) low.push(a, b, d); }
  const l = new THREE.BufferGeometry(); for (const k in g.attributes) l.setAttribute(k, g.attributes[k]); l.setIndex(low);
  return { geo: g, low: l, dims: h.dims, bones: h.bones, tris: h.ni / 3 };
}
const busy = {}; const fetchModel = async (id) => { const r = await fetch(new URL(`../models/${id}.bin`, import.meta.url)); if (!r.ok) throw new Error(`models/${id}.bin: ${r.status}`); store[id] = parse(await r.arrayBuffer()); };
export const loadModels = (ids, onStep = () => {}) => Promise.all(ids.map(async (id) => { if (store[id]) return; busy[id] ||= fetchModel(id).finally(() => { delete busy[id]; }); await busy[id]; onStep(id); }));
export const model = (id) => store[id];
// painted sheets that are too rich for a canvas (the dog show audience)
const pics = {}; export const art = (n) => pics[n];
// asked for the way fetch() asks, so a sandboxed page may paint the picture onto a canvas or a model
export const picture = (n) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error(`models/ ${n}.webp`)); i.src = new URL(`../art/${n}.webp`, import.meta.url).href; });
export const loadArt = (names) => Promise.all(names.map(async (n) => (pics[n] ||= await picture(n))));

// one tiling block of value noise drives fur strands, cloth grain and their relief
let noise3; function grain() {
  if (noise3) return noise3; const n = 48, d = new Uint8Array(n * n * n * 2); let s = 9; const r = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 8) & 255; }; for (let i = 0; i < d.length; i++) d[i] = r();
  noise3 = new THREE.Data3DTexture(d, n, n, n); noise3.format = THREE.RGFormat; noise3.wrapS = noise3.wrapT = noise3.wrapR = THREE.RepeatWrapping; noise3.magFilter = THREE.LinearFilter; noise3.minFilter = THREE.LinearFilter; noise3.unpackAlignment = 1; noise3.needsUpdate = true; return noise3;
}
export function fighterMaterial() {
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 22, specular: 0x2a2622 }); m.userData.rim = { value: new THREE.Color(0x6b7a94) }; m.userData.tex = { value: grain() }; m.userData.spot = { value: new THREE.Vector4(0, 0.35, 1, 0) }; // an extra lamp: direction in the world, strength
  m.onBeforeCompile = (s) => {
    s.uniforms.uGrid = shared.grid; s.uniforms.uSnap = shared.snap; s.uniforms.uRim = m.userData.rim; s.uniforms.uGrain = m.userData.tex; s.uniforms.uSpot = m.userData.spot;
    s.vertexShader = 'uniform vec2 uGrid; uniform float uSnap; varying vec3 vBind; varying float vDown;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position; vDown = max(smoothstep(.38, .24, position.y), smoothstep(.55, .85, normal.x) * step(position.x, .16));').replace('#include <project_vertex>', `#include <project_vertex>
      if (uSnap > 0.5 && gl_Position.w > 0.0) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uGrid + 0.5) / uGrid * gl_Position.w;`);
    s.fragmentShader = `precision highp sampler3D; uniform sampler3D uGrain; uniform vec3 uRim; uniform vec4 uSpot; varying vec3 vBind; varying float vDown; float gFur;
      vec2 strand(vec3 p) { vec3 q = mix(vec3(p.x * .8 + p.y * .5, p.y * 7.5 + p.x * 1.9, p.z * 7.5), vec3(p.x * 7.5, p.y * 1.1, p.z * 7.5), vDown); vec2 a = texture(uGrain, q).rg, b = texture(uGrain, q * 2.3 + .37).rg; return vec2(a.r * .55 + b.r * .45 - .5, a.g - .5); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `gFur = vColor.a * clamp(1.25 - length(fwidth(vBind)) * 110., .25, 1.); vec2 st = strand(vBind); diffuseColor.rgb *= vColor.rgb; diffuseColor.rgb *= 1. + (st.x * .42 + st.y * .16) * gFur * (1.2 - .85 * dot(vColor.rgb, vec3(.33)));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float hx = strand(vBind + dFdx(vBind)).x - st.x, hy = strand(vBind + dFdy(vBind)).x - st.x; vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); vec3 bn = abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * .0022 * gFur; if (dot(bn, bn) > 1e-16) normal = normalize(bn); }`)
      .replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\n specularStrength = mix(1.7, .45, step(.05, vColor.a));')
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * vec3(1., .94, .86) * (max(dot(normal, normalize((viewMatrix * vec4(uSpot.xyz, 0.)).xyz)), 0.) * uSpot.w);
        float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6); outgoingLight += uRim * fr * (.35 + .65 * clamp(normal.y * .5 + .6, 0., 1.)) * (.5 + .5 * diffuseColor.rgb + .25 * gFur);
        diffuseColor.a = 1.;\n#include <opaque_fragment>`);
  };
  return m;
}


