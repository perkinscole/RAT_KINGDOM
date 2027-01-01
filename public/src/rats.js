// Draws the whole horde. Each rat's animation is baked into a texture once at load, so hundreds
// of rats, corpses and half-rats cost one draw call per kind instead of one skeleton each.
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { BIG, SMALL, BONE_NAMES, HINGE, BELLY } from './sculpt.js';
import { hosted } from './util.js';
import { ratKing, kingPose, KING_CLIPS } from './ratking.js';

const smoothstep = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b), SCALE = 0.0075; // the rat files are in centimetres, and these are big rats
const LAYERS = 9; // of fur, at most
const CAPACITY = 420, WIDTH = 2048; // WIDTH is how many vertices fit on one row of the animation texture
export const KINDS = ['baby', 'rat', 'spikey', 'monster'];
const FILES = { baby: 'baby rat/basic.fbx', rat: 'rat/Rat@basic.fbx', spikey: 'spikey rat/basic.fbx', monster: 'monster rat/basic.fbx' };
const SIZE = { baby: 0.4213, rat: 1, spikey: 1, monster: 1.288 }; // each rig is the same rat rig at another size
const CLIPS = {
  run: { file: 'rat/Rat@run.fbx', frames: 10, loop: true },
  idle: { file: 'rat/Rat@idel.fbx', frames: 8, loop: true },
  attack: { file: 'rat/Rat@Big Attack.fbx', frames: 9 },
  hit: { file: 'rat/Rat@hit .fbx', frames: 6 },
  dead: { file: 'rat/Rat@dead.fbx', frames: 6 },
};

const VERT_HEAD = /* glsl */`
  uniform highp sampler2D ratTex;
  uniform int ratVerts;
  attribute float aVid; attribute vec4 iAnim; attribute vec4 iCut; attribute vec4 iTint;
  varying vec3 vRat; varying vec4 vCut; varying vec4 vTint; varying float vGore;
  vec4 ratAt(float frame) { int i = int(frame) * ratVerts + int(aVid); return texelFetch(ratTex, ivec2(i % 2048, i / 2048), 0); }
  #ifdef FLESH
    attribute vec3 aMat; varying vec3 vMat; varying vec3 vRest;
    #ifdef SHELL
      attribute float aShell; uniform float uShells, uShag; varying float vLayer;
    #endif
    // The texture's spare number holds the surface direction, two halves packed into one.
    vec3 ratNormal(float w) { vec2 e = vec2(floor(w) / 2047.0, fract(w) / 0.999) * 2.0 - 1.0; vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x < 0.0 ? -1.0 : 1.0, n.y < 0.0 ? -1.0 : 1.0); return normalize(n); }
  #endif
`;
const VERT_POS = /* glsl */`
  vec4 ratA = ratAt(iAnim.x), ratB = ratAt(iAnim.y);
  vec3 transformed = mix(ratA.xyz, ratB.xyz, iAnim.z);
  #ifdef FLESH
    vRest = position; vMat = aMat;
  #endif
  #ifdef SHELL
    vLayer = aShell / uShells; transformed += normalize(objectNormal + vec3(0.0, -0.45, -0.25) * vLayer) * vLayer * uShag * smoothstep(0.36, 0.12, aMat.x);
  #endif
  vRat = transformed; vCut = iCut; vTint = iTint; vGore = iAnim.w;
`;
const FRAG_HEAD = /* glsl */`
  varying vec3 vRat; varying vec4 vCut; varying vec4 vTint; varying float vGore;
  float ratHash(vec3 p) { return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
`;
// Sculpted rats only: pores, veins, wetness and lumps far finer than the triangles.
const FLESH_HEAD = /* glsl */`
  varying vec3 vRest; varying vec3 vMat;
  float fHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float fNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(fHash(i), fHash(i + vec3(1,0,0)), f.x), mix(fHash(i + vec3(0,1,0)), fHash(i + vec3(1,1,0)), f.x), f.y), mix(mix(fHash(i + vec3(0,0,1)), fHash(i + vec3(1,0,1)), f.x), mix(fHash(i + vec3(0,1,1)), fHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fSkin(vec3 p) { return fNoise(p * 30.0) * 0.6 + fNoise(p * 75.0) * 0.4; }
`;
// Fur is the same skin drawn again a little further out each time, keeping only the dots where a tuft passes through.
const TUFTS = /* glsl */`
  vec3 tq = vRest * 46.0, tc = floor(tq); float tuft = 9.0, tone = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 c = tc + vec3(x, y, z); float h = fHash(c); vec3 o = c + vec3(h, fract(h * 57.31), fract(h * 113.7)) - tq; float d = dot(o, o) * (0.8 + h * 0.9); if (d < tuft) { tuft = d; tone = h; } }
  float patchy = smoothstep(0.22, 0.42, fNoise(vRest * 5.0 + 9.0)); if (tuft > 0.42 * (1.0 - vLayer * (1.35 - patchy * 0.4)) * patchy) discard;
`;
const FUR = { layers: { value: LAYERS } }, SHAG = 0.068;
const CLIP = 'if (dot(vCut.xyz, vCut.xyz) > 0.0 && dot(vCut.xyz, vRat) + vCut.w + sin(vRat.y * 40.0) * 0.012 + sin(vRat.x * 55.0) * 0.01 < 0.0) discard;';

function patch(material, tex, verts, colour, flesh, shell) {
  if (shell) material.defines = { ...material.defines, SHELL: 1 };
  if (flesh) material.defines = { ...material.defines, FLESH: 1 };
  material.onBeforeCompile = (s) => {
    if (shell) Object.assign(s.uniforms, { uShells: FUR.layers, uShag: { value: SHAG } });
    s.uniforms.ratTex = { value: tex }; s.uniforms.ratVerts = { value: verts };
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_POS);
    s.fragmentShader = FRAG_HEAD + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + CLIP);
    if (!colour) return;
    if (flesh) {
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(ratNormal(ratAt(iAnim.x).w), ratNormal(ratAt(iAnim.y).w), iAnim.z));');
      if (shell) s.fragmentShader = 'varying float vLayer;\n' + s.fragmentShader.replace(CLIP, CLIP + TUFTS);
      s.fragmentShader = FLESH_HEAD + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.95, 0.24, vMat.x) + (ratSkin - 0.5) * 0.3 * vMat.z;').replace('#include <normal_fragment_maps>', /* glsl */`
        if (vMat.z > 0.5) {
          vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition); float hx = dFdx(ratSkin), hy = dFdy(ratSkin);
          vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
          vec3 bump = sign(det) * (hx * r1 + hy * r2) * 0.02 * mix(0.6, 1.0, vMat.x);
          normal = normalize(abs(det) * normal + clamp(bump, -abs(det) * 0.7, abs(det) * 0.7));
        }`);
    }
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', /* glsl */`
      #include <color_fragment>
      float ratLive = step(1.5, vTint.a); diffuseColor.rgb *= vTint.rgb; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + 0.03, ratLive);
      #ifdef FLESH
        float ratSkin = fSkin(vRest);
        if (vMat.z > 0.5) {
          diffuseColor.rgb *= 0.6 + ratSkin * 0.8;
          float vein = 1.0 - smoothstep(0.0, 0.05, abs(fNoise(vRest * 11.0 + 3.0) - 0.5)); // thin wandering lines
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.02, 0.05), vein * smoothstep(0.2, 0.4, vMat.x) * 0.6);
        }
      #endif
      #ifdef FLESH
        float gore = smoothstep(0.62, 0.5, fNoise(vRest * 7.0) * 0.6 + fNoise(vRest * 23.0) * 0.4 + 0.45 - vGore * 0.8) * step(0.001, vGore);
      #else
        float gore = step(ratHash(vRat * 34.0), vGore) * step(0.001, vGore);
      #endif
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.0, 0.01), gore * 0.9);
      // The inside of a cut rat shows its back faces. Painting those as meat makes the cut look solid.
      #ifdef SHELL
        diffuseColor.rgb *= (0.45 + vLayer * 1.5) * (0.65 + tone * 0.8);
      #endif
      bool meat = !gl_FrontFacing && dot(vCut.xyz, vCut.xyz) > 0.0;
      if (meat) diffuseColor.rgb = mix(vec3(0.5, 0.015, 0.02), vec3(0.75, 0.3, 0.25), step(0.8, ratHash(vRat * 30.0)));
    `).replace('#include <emissivemap_fragment>', /* glsl */`
      #ifdef FLESH
        totalEmissiveRadiance += diffuseColor.rgb * vMat.y;
      #endif
      if (meat) totalEmissiveRadiance += vec3(0.16, 0.0, 0.0);
      totalEmissiveRadiance += vec3(1.0, 0.85, 0.7) * (vTint.a - ratLive * 2.0);
      { vec3 nr = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); float rim = 1.0 - abs(dot(nr, normalize(vViewPosition))); totalEmissiveRadiance += (diffuseColor.rgb + 0.04) * vec3(0.55, 0.65, 0.9) * (0.1 + rim * rim * 0.9) * 1.0; } // so black rats never vanish into the dark
    `).replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = ratLive > 0.5 ? 8.0 : 1.0;');
  };
  return material;
}

class Horde {
  constructor(baked) {
    const { verts, colors, texture, clips, rest, mat: flesh, index } = baked;
    this.clips = clips; this.pins = baked.pins;
    const g = new THREE.InstancedBufferGeometry();
    const ids = new Float32Array(verts); for (let i = 0; i < verts; i++) ids[i] = i;
    g.setAttribute('position', new THREE.BufferAttribute(rest || new Float32Array(verts * 3), 3));
    if (index) { g.setIndex(new THREE.BufferAttribute(index, 1)); g.setAttribute('aMat', new THREE.BufferAttribute(flesh, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(verts * 3), 3)); }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('aVid', new THREE.BufferAttribute(ids, 1));
    const inst = (n) => new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * n), n).setUsage(THREE.DynamicDrawUsage);
    this.anim = inst(4); this.cut = inst(4); this.tint = inst(4);
    g.setAttribute('iAnim', this.anim); g.setAttribute('iCut', this.cut); g.setAttribute('iTint', this.tint);
    const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !index, side: THREE.DoubleSide, roughness: 0.75, metalness: 0 }), texture, verts, true, !!index);
    this.mesh = new THREE.InstancedMesh(g, mat, CAPACITY);
    this.mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), texture, verts, false, false);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.n = 0; if (index && !baked.bald) this.fur = this.grow(g, texture, verts, flesh, index);
  }
  grow(g, texture, verts, flesh, index) {
    const at = new Map(), tris = []; for (let i = 0; i < index.length; i += 3) { let a = 0; for (let j = 0; j < 3; j++) { const v = index[i + j]; if (flesh[v * 3 + 2] > 0.5 && flesh[v * 3] < 0.36) a++; } if (a < 3) continue; for (let j = 0; j < 3; j++) { const v = index[i + j]; if (!at.has(v)) at.set(v, at.size); tris.push(at.get(v)); } }
    const from = [...at.keys()], N = from.length, L = LAYERS, f = new THREE.InstancedBufferGeometry(), copy = (n) => { const a = g.attributes[n], k = a.itemSize, o = new Float32Array(N * L * k); for (let l = 0; l < L; l++) for (let i = 0; i < N; i++) for (let c = 0; c < k; c++) o[(l * N + i) * k + c] = a.array[from[i] * k + c]; f.setAttribute(n, new THREE.BufferAttribute(o, k)); }; for (const n of ['position', 'normal', 'aMat', 'color', 'aVid']) copy(n);
    const shell = new Float32Array(N * L), idx = new Uint32Array(tris.length * L); for (let l = 0; l < L; l++) { shell.fill(l + 1, l * N, (l + 1) * N); for (let i = 0; i < tris.length; i++) idx[l * tris.length + i] = tris[i] + l * N; } f.setAttribute('aShell', new THREE.BufferAttribute(shell, 1)); f.setIndex(new THREE.BufferAttribute(idx, 1)); for (const n of ['iAnim', 'iCut', 'iTint']) f.setAttribute(n, g.attributes[n]);
    const m = new THREE.InstancedMesh(f, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), texture, verts, true, true, true), 1); m.instanceMatrix = this.mesh.instanceMatrix; m.frustumCulled = false; m.receiveShadow = true; m.each = tris.length; return m;
  }
  // Where something worn on the head or the back goes, for a rat in this pose.
  pin(where, clip, t, out) {
    const P = this.pins?.[where], c = this.clips[clip]; if (!P) return null; const f = c.loop ? (((t % 1) + 1) % 1) * c.frames : Math.min(Math.max(t, 0), 1) * (c.frames - 1), a = Math.floor(f) % c.frames, z = c.loop ? (a + 1) % c.frames : Math.min(a + 1, c.frames - 1), k = f - Math.floor(f), A = P[c.start + a].elements, Z = P[c.start + z].elements;
    for (let i = 0; i < 16; i++) out.elements[i] = A[i] + (Z[i] - A[i]) * k; return out;
  }
  // clip time is 0..1. Looping clips wrap, the others hold their last frame.
  // live: still dangerous, so it gets a pale edge (look.js) and is never as red as the floor.
  push(matrix, clip, t, { live = false, gore = 0, cut = null, flash = 0, r = 1, g = 1, b = 1 }) {
    if (this.n >= CAPACITY) return;
    const c = this.clips[clip], i = this.n++;
    let a, z, f;
    if (c.loop) { f = (((t % 1) + 1) % 1) * c.frames; a = Math.floor(f) % c.frames; z = (a + 1) % c.frames; }
    else { f = Math.min(Math.max(t, 0), 1) * (c.frames - 1); a = Math.floor(f); z = Math.min(a + 1, c.frames - 1); }
    this.mesh.setMatrixAt(i, matrix);
    this.anim.setXYZW(i, c.start + a, c.start + z, f - Math.floor(f), live ? Math.min(gore, 0.3) : gore);
    if (cut) this.cut.setXYZW(i, cut.x, cut.y, cut.z, cut.w); else this.cut.setXYZW(i, 0, 0, 0, 0);
    this.tint.setXYZW(i, r, g, b, Math.min(flash, 1) + (live ? 2 : 0));
  }
  flush() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0; if (this.fur) { this.fur.count = this.n; this.fur.visible = this.n > 0 && FUR.layers.value > 0; this.fur.geometry.setDrawRange(0, this.fur.each * FUR.layers.value); }
    for (const a of [this.mesh.instanceMatrix, this.anim, this.cut, this.tint]) a.needsUpdate = true;
    this.n = 0;
  }
}

export const setFur = (part) => { FUR.layers.value = Math.round(LAYERS * part); };

// The rats are baked to loose points, so hats and backpacks follow a patch of points instead of a bone. Works for any rat
// that faces +z: the head is the front quarter, the back is the top of the middle.
function findPins(frames, clips) {
  const P = frames[clips.idle.start], n = P.length / 3, x = (i) => P[i * 3], y = (i) => P[i * 3 + 1], z = (i) => P[i * 3 + 2], all = [...Array(n).keys()]; let L = 0; for (const i of all) L = Math.max(L, z(i));
  const make = (ids, size, front) => {
    const zs = ids.map(z).sort((a, b) => a - b), mid = zs[zs.length >> 1], sets = [ids, ids.filter((i) => z(i) > mid), ids.filter((i) => z(i) <= mid), ids.filter((i) => x(i) > 0), ids.filter((i) => x(i) <= 0)];
    const pose = (F) => { const [C, f, b, l, r] = sets.map((s) => { const v = new THREE.Vector3(); for (const i of s) { v.x += F[i * 3]; v.y += F[i * 3 + 1]; v.z += F[i * 3 + 2]; } return v.divideScalar(s.length || 1); }), Z = f.sub(b).normalize(), X = l.sub(r), Y = new THREE.Vector3().crossVectors(Z, X).normalize(); X.crossVectors(Y, Z); return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(C); };
    const spine = ids.filter((i) => Math.abs(x(i)) < 0.14 * L), top = Math.max(...(spine.length ? spine : ids).map(y)), at = new THREE.Matrix4().makeScale(size, size, size).setPosition(0, top, front ?? pose(P).elements[14]), home = pose(P).invert().multiply(at);
    return frames.map((F) => pose(F).multiply(home));
  };
  const head = all.filter((i) => z(i) > L * 0.55 && z(i) < L * 0.8), back = all.filter((i) => Math.abs(z(i)) < L * 0.35), high = Math.max(...back.map(y)), wide = head.map((i) => Math.abs(x(i))).sort((a, b) => a - b)[Math.floor(head.length * 0.7)];
  return { head: make(head, Math.max(wide, L * 0.165), L * 0.6), back: make(back.filter((i) => y(i) > high * 0.6), L / 0.75) };
}

function makeTexture(frames, verts, normals) {
  const rows = Math.ceil(frames.length * verts / WIDTH), data = new Float32Array(rows * WIDTH * 4);
  frames.forEach((f, row) => { for (let i = 0, o = row * verts * 4; i < verts; i++, o += 4) { data[o] = f[i * 3]; data[o + 1] = f[i * 3 + 1]; data[o + 2] = f[i * 3 + 2]; data[o + 3] = normals ? normals[row][i] : 1; } });
  const t = new THREE.DataTexture(data, WIDTH, rows, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
}

const url = (f) => '/art/Characters/' + f.split('/').map(encodeURIComponent).join('/');

async function samplePalette() {
  const img = await new THREE.ImageLoader().loadAsync('/art/Characters/ratTexture1.png');
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  return (u, v) => {
    const x = Math.min(c.width - 1, Math.max(0, Math.floor((u - Math.floor(u)) * c.width)));
    const y = Math.min(c.height - 1, Math.max(0, Math.floor((1 - (v - Math.floor(v))) * c.height)));
    const i = (y * c.width + x) * 4;
    return new THREE.Color().setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace);
  };
}

function bakeFBX(root, clipSet, size, palette) {
  const meshes = [];
  root.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  const verts = meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0);
  const colors = new Float32Array(verts * 3);
  let k = 0;
  for (const m of meshes) {
    const uv = m.geometry.attributes.uv;
    // One colour per triangle, sampled at its centre, because the texture is a flat palette.
    for (let i = 0; i < uv.count; i += 3) {
      const c = palette((uv.getX(i) + uv.getX(i + 1) + uv.getX(i + 2)) / 3, (uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2)) / 3);
      for (let j = 0; j < 3; j++) { colors.set([c.r, c.g, c.b], k); k += 3; }
    }
  }
  const mixer = new THREE.AnimationMixer(root);
  const frames = [], clips = {}, v = new THREE.Vector3();
  for (const [name, spec] of Object.entries(CLIPS)) {
    const clip = clipSet[name].clone();
    for (const t of clip.tracks) if (t.name.endsWith('.position')) t.values = t.values.map((x) => x * size);
    mixer.stopAllAction();
    const action = mixer.clipAction(clip); action.reset().play();
    clips[name] = { start: frames.length, frames: spec.frames, loop: !!spec.loop };
    for (let f = 0; f < spec.frames; f++) {
      mixer.setTime(Math.min(clip.duration * 0.999, clip.duration * f / (spec.loop ? spec.frames : spec.frames - 1)));
      root.updateMatrixWorld(true);
      const out = new Float32Array(verts * 3);
      let w = 0;
      for (const m of meshes) {
        m.skeleton.update();
        const p = m.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          m.applyBoneTransform(i, v.fromBufferAttribute(p, i)).applyMatrix4(m.matrixWorld).multiplyScalar(SCALE);
          out[w++] = v.x; out[w++] = v.y; out[w++] = v.z;
        }
      }
      frames.push(out);
    }
  }
  return { verts, colors, clips, pins: findPins(frames, clips), texture: makeTexture(frames, verts) };
}

// Moves a sculpted rat with the same skeleton and clips as the others. `pose` steps the skeleton to a
// frame and returns one matrix per bone, measured from the resting pose.
function bakeSculpt(shape, pose, list = CLIPS, size = 1) { // size: next to the brute, whose skeleton the sculptures are measured on
  const { pos, col, mat, idx, bones, w } = shape, verts = pos.length / 3, frames = [], normals = [], clips = {}, rest = pos.map((v) => v * SCALE), nor = new Float32Array(verts * 3);
  for (const [name, spec] of Object.entries(list)) {
    clips[name] = { start: frames.length, frames: spec.frames, loop: !!spec.loop };
    for (let f = 0; f < spec.frames; f++) {
      const M = pose(name, f, spec), out = new Float32Array(verts * 3), pack = new Float32Array(verts); nor.fill(0);
      for (let i = 0; i < verts; i++) {
        const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; let X = 0, Y = 0, Z = 0;
        for (let j = i * 4; j < i * 4 + 4; j++) { const k = w[j]; if (!k) continue; const e = M[bones[j]].elements; X += k * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += k * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += k * (e[2] * x + e[6] * y + e[10] * z + e[14]); }
        out[i * 3] = X * SCALE * size; out[i * 3 + 1] = Y * SCALE * size; out[i * 3 + 2] = Z * SCALE * size;
      }
      for (let t = 0; t < idx.length; t += 3) {
        const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = out[b] - out[a], uy = out[b + 1] - out[a + 1], uz = out[b + 2] - out[a + 2], vx = out[c] - out[a], vy = out[c + 1] - out[a + 1], vz = out[c + 2] - out[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const q of [a, b, c]) { nor[q] += nx; nor[q + 1] += ny; nor[q + 2] += nz; }
      }
      for (let i = 0; i < verts; i++) {
        let x = nor[i * 3], y = nor[i * 3 + 1]; const z = nor[i * 3 + 2], l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l;
        if (z < 0) { const u = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = u; }
        pack[i] = Math.round((x * 0.5 + 0.5) * 2047) + (y * 0.5 + 0.5) * 0.999;
      }
      frames.push(out); normals.push(pack);
    }
  }
  return { verts, colors: col, clips, pins: list === CLIPS && findPins(frames, clips), rest, mat, index: idx, texture: makeTexture(frames, verts, normals) };
}

// The jaw and the hanging belly are not in the rig, so they are worked out from the head and spine.
function extras(name, f, spec, get) {
  const t = f / (spec.loop ? spec.frames : spec.frames - 1), w = t * Math.PI * 2, about = (c, m) => new THREE.Matrix4().makeTranslation(c).multiply(m).multiply(new THREE.Matrix4().makeTranslation(c.clone().negate()));
  const gape = { run: 0.1 + 0.08 * Math.sin(w), idle: 0.06 + 0.06 * Math.sin(w), attack: 0.75 * Math.sin(Math.min(1, t * 1.5) * Math.PI) + 0.1, hit: 0.5 * Math.sin(t * Math.PI), dead: 0.15 + 0.4 * t }[name], slosh = { run: 0.07, idle: 0.035 }[name] || 0;
  return [get('headx').clone().multiply(about(HINGE, new THREE.Matrix4().makeRotationX(gape))), get('spine_02x').clone().multiply(about(BELLY, new THREE.Matrix4().makeScale(1 + slosh * Math.sin(w), 1 - slosh * Math.sin(w), 1)))];
}

function rigPose(root, clipSet, size) {
  root.updateMatrixWorld(true); const bones = BONE_NAMES.slice(0, -2).map((n) => root.getObjectByName(n)), back = bones.map((b) => b.matrixWorld.clone().invert()), mixer = new THREE.AnimationMixer(root); let now = null, length = 1;
  return (name, f, spec) => {
    if (now !== name) { now = name; const clip = clipSet[name].clone(); for (const t of clip.tracks) if (t.name.endsWith('.position')) t.values = t.values.map((x) => x * size); mixer.stopAllAction(); mixer.clipAction(clip).reset().play(); length = clip.duration; }
    mixer.setTime(Math.min(length * 0.999, length * f / (spec.loop ? spec.frames : spec.frames - 1))); root.updateMatrixWorld(true);
    const M = bones.map((b, i) => b.matrixWorld.clone().multiply(back[i])); M.push(...extras(name, f, spec, (n) => M[BONE_NAMES.indexOf(n)])); return M;
  };
}

// No art folder, no skeleton: a bounding run, a lashing tail, a lunge, a flinch, and a roll onto the back.
function plainPose(name, f, spec) {
  const t = f / (spec.loop ? spec.frames : spec.frames - 1), w = t * Math.PI * 2, run = name === 'run', spin = (x, y, z, rx, ry = 0, rz = 0) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z));
  const pop = Math.sin(t * Math.PI), wind = smoothstep(0, 0.35, t) - smoothstep(0.35, 0.55, t) * 1.5 + smoothstep(0.6, 1, t) * 0.5, over = smoothstep(0, 0.75, t); // wind: back, then forward, then home
  const all = new THREE.Matrix4(); if (run) all.makeTranslation(0, Math.max(0, Math.sin(w + 0.6)) * 11, 0).multiply(spin(0, 40, 0, Math.sin(w) * 0.13));
  else if (name === 'attack') all.makeTranslation(0, 0, wind < 0 ? -wind * 40 : -wind * 14).multiply(spin(0, 8, -60, -wind * 0.55)); else if (name === 'hit') all.makeTranslation(0, pop * 8, -pop * 14).multiply(spin(0, 30, 0, -pop * 0.25, pop * 0.35, pop * 0.2));
  else if (name === 'dead') all.makeTranslation(0, Math.sin(over * Math.PI) * 30 - over * 16, 0).multiply(spin(0, 46, 0, 0, over * 0.5, over * 2.75)); else all.makeTranslation(0, Math.sin(w) * 1.2, 0);
  // Bend the back between hips and shoulders, so a run reads as a gallop.
  const arch = run ? Math.sin(w + 0.9) * 0.2 : name === 'dead' ? over * 0.25 : 0, hips = all.clone().multiply(spin(0, 60, -10, arch)), chest = all.clone().multiply(spin(0, 60, 10, -arch)), head = chest.clone().multiply(spin(0, 58, 50, run ? Math.sin(w + 2) * 0.14 : name === 'attack' ? wind * 0.4 : name === 'dead' ? over * 0.5 : Math.sin(w) * 0.06, name === 'idle' ? Math.sin(w) * 0.16 : 0));
  let tail = hips.clone(); const tails = [[48.5, -61], [43, -93], [30, -122], [27, -154], [25, -186.5], [28, -218]].map(([y, z], i) => (tail = tail.clone().multiply(spin(0, y, z, run ? Math.sin(w - i * 0.8) * 0.12 : name === 'dead' ? over * 0.12 : 0, Math.sin(w * (spec.loop ? 1 : 0.5) - i * 0.9) * (run ? 0.16 : 0.1)))));
  const M = BONE_NAMES.slice(0, -2).map((n) => {
    if (n.startsWith('c_tail')) return tails[+n[8]] || tail; const front = n.includes('dupli');
    if (/thigh|leg|foot/.test(n)) {
      const left = n.endsWith('l'), ph = w + (front ? 2.5 : 0) + (left ? 0.45 : 0), curl = name === 'dead' ? over * (front ? 0.7 : -0.6) : name === 'attack' && front ? wind * 1.1 : 0, x = (left ? 1 : -1) * (front ? 22 : 30);
      const m = (front ? chest : hips).clone().multiply(spin(x, front ? 46 : 44, front ? 36 : -38, (run ? -Math.sin(ph) * 0.62 : 0) - curl)); if (/^(c_thigh)/.test(n)) return m;
      m.multiply(spin(x, front ? 30 : 32, front ? 27 : -43, run ? Math.max(0, Math.cos(ph)) * (front ? -0.7 : 0.75) : curl * 0.8)); return /^foot|^leg/.test(n) && !front ? m.multiply(spin(x, 18, -66, run ? -Math.max(0, Math.cos(ph)) * 0.6 : 0)) : m;
    }
    return (n === 'rootx' ? hips : n === 'headx' ? head : n === 'neckx' ? chest : n === 'spine_02x' ? all : chest).clone();
  });
  M.push(...extras(name, f, spec, (n) => M[BONE_NAMES.indexOf(n)])); return M;
}

export async function loadRats(scene, onProgress) {
  let baked = {}, real = true, pose = plainPose;
  try {
    if (hosted) throw 'none on the website'; const loader = new FBXLoader(), warn = console.warn;
    console.warn = () => {}; // the files carry more bone weights than needed, and the loader says so for each one
    try {
      const palette = await samplePalette(), clipSet = {};
      for (const [name, c] of Object.entries(CLIPS)) { const a = (await loader.loadAsync(url(c.file))).animations; clipSet[name] = a.reduce((x, y) => (y.duration > x.duration ? y : x)); onProgress?.(); }
      for (const k of KINDS) { const root = await loader.loadAsync(url(FILES[k])); if (!BIG[k]) baked[k] = bakeFBX(root, clipSet, SIZE[k], palette); else pose = rigPose(root, clipSet, SIZE[k]); onProgress?.(); }
    } finally { console.warn = warn; }
  } catch (e) {
    console.info('Using the small rats made in code:', e.message || e);
    real = false; pose = plainPose; baked = {}; for (const k of KINDS) if (!BIG[k]) { baked[k] = bakeSculpt(SMALL[k](), pose, CLIPS, SIZE[k] / SIZE.monster); baked[k].bald = true; onProgress?.(); await new Promise((r) => setTimeout(r)); }
  }
  for (const k in BIG) { baked[k] = bakeSculpt(BIG[k](), pose); await new Promise((r) => setTimeout(r)); }
  baked.ratking = bakeSculpt(ratKing(), kingPose(), KING_CLIPS);
  const hordes = {};
  for (const k in baked) { hordes[k] = new Horde(baked[k]); scene.add(hordes[k].mesh); if (hordes[k].fur) scene.add(hordes[k].fur); }
  hordes.real = real;
  return hordes;
}
