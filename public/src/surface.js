// What everything is made of: wood, masonry, plaster, slate, iron and wet cobbles. The pictures are painted by
// tools/film/textures.py. Each has a colour, a slope (for bumps) and a roughness.
import * as THREE from 'three';

export const KIND = { wood: 0, masonry: 1, rough: 2, plaster: 3, slate: 4, thatch: 5, iron: 6, cloth: 7, plain: 8 };
const METRES = [1.2, 2.1, 1.3, 3.2, 2, 2.2, 1, 1.1, 0.7], LAYERS = METRES.length, S = 512, url = (f) => `/assets/surfaces/${f}.jpg`;
const blank = new THREE.DataArrayTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1); blank.needsUpdate = true;
const U = { uWall: { value: blank }, uWallN: { value: blank } }, grounds = {};
export const WET = { value: 0.6 }; // how rained-on the level is
const image = (f) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url(f); });

export async function loadSurfaces() {
  const sheet = async (f, slot) => {
    const i = await image(f), c = document.createElement('canvas'); c.width = S; c.height = S * LAYERS; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0);
    const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, S, S * LAYERS).data.buffer), S, S, LAYERS); Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true }); slot.value = t;
  };
  const flat = async (f) => { grounds[f] = await Promise.all([f, f + '_n'].map(async (n, i) => { const t = new THREE.Texture(await image(n)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!i) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; })); };
  await Promise.all([sheet('walls', U.uWall), sheet('walls_n', U.uWallN), flat('cobble'), flat('flags'), flat('dirt')]);
}

// A slope stored in a picture, turned to face the same way as the surface it is on.
const TILT = /* glsl */`
  vec3 tilted(vec2 slope, vec2 uv, vec3 n) {
    vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 a = dFdx(uv), b = dFdy(uv);
    vec3 qx = cross(py, n), qy = cross(n, px), t = qx * a.x + qy * b.x, s = qx * a.y + qy * b.y; float d = max(dot(t, t), dot(s, s)), k = d == 0.0 ? 0.0 : inversesqrt(d);
    return normalize(t * slope.x * k + s * slope.y * k + n * sqrt(max(0.05, 1.0 - dot(slope, slope))));
  }`;

// Streets and fields. uv is in units of `span` metres. Blood is added by gore.js.
export function ground(kind, span = 110, { tile = 8, deep = 1, dry = 0, ...o } = {}) {
  const [map, slope] = grounds[kind].map((t) => { const c = t.clone(); c.repeat.set(span / tile, span / tile); c.needsUpdate = true; return c; });
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, ...o }); m.customProgramCacheKey = () => 'ground';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSlope: { value: slope }, uWet: WET, uDeep: { value: new THREE.Vector2(deep, dry) } });
    s.fragmentShader = 'uniform sampler2D uSlope; uniform float uWet; uniform vec2 uDeep;\n' + s.fragmentShader.replace('void main() {', TILT + '\nvoid main() {')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 bed = texture2D(uSlope, vMapUv).xyz; float low = textureLod(map, vMapUv * 0.083, 4.5).g, wide = textureLod(map, vMapUv * 0.031 + 0.37, 4.5).g; diffuseColor.rgb = mix(diffuseColor.rgb, textureLod(map, vMapUv, 5.0).rgb * diffuse, 0.38); diffuseColor.rgb *= 0.72 + (low - 0.1) * 2.2;
        float puddle = smoothstep(0.108, 0.082, low * 0.6 + wide * 0.4 + (bed.z - 0.4) * 0.03) * uWet * (1.0 - uDeep.y); float damp = uWet * (1.0 - uDeep.y) * 0.55; diffuseColor.rgb *= 1.0 - max(puddle * 0.6, damp * 0.35);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(clamp(bed.z * (1.0 - damp * 0.55), 0.12, 1.0), 0.05, puddle);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = tilted((bed.xy * 2.0 - 1.0) * uDeep.x * (1.0 - puddle * 0.93), vMapUv, normal);');
  };
  return m;
}

// Buildings and props. The Kit in world.js says what each piece is made of, and which way its grain runs.
export function surface(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, ...o }); m.customProgramCacheKey = () => 'surface';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uWet: WET });
    s.vertexShader = 'attribute vec4 aMade; varying vec4 vMade; varying vec3 vPlace;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvMade = aMade; vPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = 'uniform mediump sampler2DArray uWall; uniform mediump sampler2DArray uWallN; uniform float uWet; varying vec4 vMade; varying vec3 vPlace;\n' + s.fragmentShader.replace('void main() {', TILT + '\nvoid main() {')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float layer = floor(vMade.z + 0.5); vec3 paint = texture(uWall, vec3(vMade.xy, layer)).rgb, bed = texture(uWallN, vec3(vMade.xy, layer)).xyz; diffuseColor.rgb *= paint * paint * 4.0;
        float stain = textureLod(uWall, vec3(vPlace.xz * 0.05 + vPlace.y * vec2(0.03, 0.05), 2.0), 3.0).g; diffuseColor.rgb *= 0.62 + stain * 0.8; // no two metres alike
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.38, 0.33), smoothstep(0.9, 0.0, vPlace.y + (stain - 0.5) * 1.6) * 0.75); // splashed with mud near the ground
        float iron = step(5.5, layer) * step(layer, 6.5);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float up = smoothstep(0.35, 0.9, inverseTransformDirection(normalize(vNormal), viewMatrix).y); roughnessFactor *= clamp(bed.z * (1.0 - uWet * (0.18 + up * 0.42)), 0.1, 1.0); diffuseColor.rgb *= 1.0 - uWet * up * 0.22;`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = max(metalnessFactor, iron * 0.75);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = tilted((bed.xy * 2.0 - 1.0) * (layer == 1.0 ? 0.6 : 0.9), vMade.xy, normal);')
      .replace('#include <opaque_fragment>', 'outgoingLight *= mix(0.12, 1.0, smoothstep(0.0025, 0.007, max(vColor.r, max(vColor.g, vColor.b)))); // holes stay black\n#include <opaque_fragment>');
  };
  return m;
}

// A long woven carpet with a pattern, worn down the middle by feet.
export function carpet(color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95 }); m.customProgramCacheKey = () => 'carpet';
  m.onBeforeCompile = (s) => {
    s.uniforms.uWall = U.uWall; s.vertexShader = 'varying vec3 vPlace;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = 'uniform mediump sampler2DArray uWall; varying vec3 vPlace;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 q = vPlace.xz; float yarn = texture(uWall, vec3(q * 1.6, 7.0)).g, dirt = textureLod(uWall, vec3(q * 0.21, 2.0), 2.0).g; vec2 d = abs(fract(q / 1.6) - 0.5) * 2.0; float r = d.x + d.y, a = atan(d.y, d.x);
      float motif = smoothstep(0.05, 0.0, abs(r - 1.0) - 0.03) + smoothstep(0.05, 0.0, abs(r - 0.55 - 0.12 * cos(a * 8.0)) - 0.05) + smoothstep(0.06, 0.0, r - 0.16); diffuseColor.rgb *= mix(1.0, 0.45, clamp(motif, 0.0, 1.0) * 0.8) * (0.35 + yarn * 1.3) * (0.5 + dirt * 1.1);`);
  };
  return m;
}

// A box with its edges knocked off. Light catches a real edge, never a perfect one.
export function bevelled(w, h, d) {
  const r = Math.min(0.05, Math.min(w, h, d) * 0.16), H = [w / 2, h / 2, d / 2], pos = [], nor = [], idx = [], at = {};
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const p of [-1, 1]) for (const q of [-1, 1]) { const b = (a + 1) % 3, c = (a + 2) % 3, v = [0, 0, 0], n = [0, 0, 0], i = [0, 0, 0]; v[a] = s * H[a]; v[b] = p * (H[b] - r); v[c] = q * (H[c] - r); n[a] = s; i[a] = s; i[b] = p; i[c] = q; at[a + i.join()] = pos.length / 3; pos.push(...v); nor.push(...n); }
  const P = (i) => pos.slice(i * 3, i * 3 + 3), tri = (a, b, c) => { const [p, q, t] = [P(a), P(b), P(c)], u = q.map((v, i) => v - p[i]), v = t.map((k, i) => k - p[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * (p[0] + q[0] + t[0]) / H[0] + n[1] * (p[1] + q[1] + t[1]) / H[1] + n[2] * (p[2] + q[2] + t[2]) / H[2] > 0) idx.push(a, b, c); else idx.push(a, c, b); }, id = (a, i) => at[a + i.join()];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const b = (a + 1) % 3, c = (a + 2) % 3, f = (p, q) => { const i = [0, 0, 0]; i[a] = s; i[b] = p; i[c] = q; return i; }; tri(id(a, f(-1, -1)), id(a, f(1, -1)), id(a, f(1, 1))); tri(id(a, f(-1, -1)), id(a, f(1, 1)), id(a, f(-1, 1))); for (const t of [-1, 1]) { const m = f(t, -1), n = f(t, 1); tri(id(a, m), id(a, n), id(b, n)); tri(id(a, m), id(b, n), id(b, m)); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id(0, [x, y, z]), id(1, [x, y, z]), id(2, [x, y, z]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.userData = { box: [w, h, d] }; return g;
}

// Guesses what a piece is made of from its colour and shape, then lays the picture on it: along the grain for wood,
// level for walls, down the slope for roofs. Returns u, v, kind, and a spare number for every corner.
export function lay(g, c, R) {
  const p = g.attributes.position, n = g.attributes.normal, N = p.count, out = new Float32Array(N * 4); g.computeBoundingBox(); const b = g.boundingBox, size = b.getSize(new THREE.Vector3()).toArray(), [s0, s1, s2] = [...size].sort((x, y) => x - y), box = !!g.userData.box, type = g.userData.is || (box ? 'Box' : g.type);
  const lum = Math.max(c.r, c.g, c.b), wall = box && s1 > 1.5 && lum > 0.12 && c.r > c.b * 1.12 && lum < 0.75, brown = c.r > c.b * 1.7 && lum < 0.35 && !wall, blue = c.b >= c.r * 0.98 && lum < 0.035 && s2 < 2.5, roof = type === 'Gable' || (type === 'ConeGeometry' && s2 > 1.5), round = type === 'CylinderGeometry' || type === 'ConeGeometry', bright = Math.max(c.r, c.g, c.b) > 3 * Math.min(c.r, c.g, c.b) && lum > 0.1;
  const kind = g.userData.kind ?? (roof ? (c.r > c.b * 2.2 && c.g > c.b * 1.5 && lum > 0.1 ? KIND.thatch : KIND.slate) : lum < 0.004 ? KIND.plain : blue ? KIND.iron : s0 < 0.06 && s1 > 0.3 && bright ? KIND.cloth : brown ? KIND.wood : wall ? KIND.plaster : bright ? KIND.plain : s1 > 0.8 ? KIND.masonry : KIND.rough), m = METRES[kind], ou = R() * 7, ov = R() * 7, long = size.indexOf(s2), rad = (size[0] + size[2]) / 4;
  for (let i = 0; i < N; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)], k = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))]; let u, v;
    if (roof && round) { u = Math.atan2(q[2], q[0]) * rad * 0.6; v = q[1] * 1.1; } else if (roof) { if (k[1] > 0.2) { u = q[0]; v = Math.hypot(q[1], q[2] - Math.sign(n.getZ(i)) * size[2] / 2); } else { u = q[1]; v = q[2]; } }
    else if (round && k[1] < 0.8) { const a = Math.atan2(q[2], q[0]) * Math.max(rad, 0.05); if (kind === KIND.wood) { u = q[1]; v = a; } else { u = a; v = q[1]; } }
    else { const f = k.indexOf(Math.max(...k)); let [a, d] = [0, 1, 2].filter((x) => x !== f); if (kind === KIND.wood ? d === long : a === 1) [a, d] = [d, a]; u = q[a]; v = q[d]; }
    out.set([u / m + ou, v / m + (kind === KIND.masonry || kind === KIND.slate ? 0 : ov), kind, 0], i * 4);
  }
  return new THREE.BufferAttribute(out, 4);
}

// Dark water with small waves that catch the sky and the fires.
export const TIDE = { value: 0 };
export function water(color, { deep = 1, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.07, metalness: 0, envMapIntensity: 0.9, ...o }); m.customProgramCacheKey = () => 'water';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTide: TIDE, uDeep: { value: deep } }); s.vertexShader = 'varying vec3 vPlace;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = `uniform float uTide, uDeep; varying vec3 vPlace; float wh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec3 wn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f); float a = wh(i), b = wh(i + vec2(1, 0)), c = wh(i + vec2(0, 1)), d = wh(i + vec2(1, 1)); return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)); }
      ` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 wp = vPlace.xz; vec2 slope = wn(wp * 1.3 + vec2(uTide * 0.5, uTide * 0.8)).yz * 0.5 + wn(wp * 3.1 - vec2(uTide * 0.9, -uTide * 0.6)).yz * 0.4 + wn(wp * 7.3 + vec2(uTide * 1.4, uTide)).yz * 0.25;
        normal = normalize((viewMatrix * vec4(normalize(vec3(-slope.x, 1.0 / (0.24 * uDeep), -slope.y)), 0.0)).xyz);`);
  };
  return m;
}

// Windows with a fire somewhere behind them, embers, eggs: things that shine by themselves.
export function shining(o = {}) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, ...o }); m.customProgramCacheKey = () => 'shining';
  m.onBeforeCompile = (s) => {
    s.uniforms.uTide = TIDE; s.vertexShader = 'varying vec3 vPlace;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = 'uniform float uTide; varying vec3 vPlace; float gh(vec3 p) { return fract(sin(dot(p, vec3(12.98, 78.23, 37.71))) * 43758.54); } float gn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y), mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); }\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat room = gn(vPlace * 0.7 + 4.0), glass = gn(vPlace * 2.6) * 0.6 + gn(vPlace * 7.0) * 0.4, live = 0.9 + 0.1 * sin(uTide * 6.0 + room * 40.0) * sin(uTide * 3.7 + room * 17.0); diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.0 + 0.5 * (1.0 - glass))) * (0.25 + glass * 1.5) * (0.5 + room) * live;');
  };
  return m;
}
