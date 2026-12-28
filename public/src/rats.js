// Draws the whole horde. Each rat's animation is baked into a texture once at load, so hundreds
// of rats, corpses and half-rats cost one draw call per kind instead of one skeleton each.
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

const SCALE = 0.0075; // the rat files are in centimetres, and these are big rats
const CAPACITY = 420;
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
  attribute float aVid; attribute vec4 iAnim; attribute vec4 iCut; attribute vec4 iTint;
  varying vec3 vRat; varying vec4 vCut; varying vec4 vTint; varying float vGore;
`;
const VERT_POS = /* glsl */`
  vec3 transformed = mix(texelFetch(ratTex, ivec2(int(aVid), int(iAnim.x)), 0).xyz, texelFetch(ratTex, ivec2(int(aVid), int(iAnim.y)), 0).xyz, iAnim.z);
  vRat = transformed; vCut = iCut; vTint = iTint; vGore = iAnim.w;
`;
const FRAG_HEAD = /* glsl */`
  varying vec3 vRat; varying vec4 vCut; varying vec4 vTint; varying float vGore;
  float ratHash(vec3 p) { return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
`;
const CLIP = 'if (dot(vCut.xyz, vCut.xyz) > 0.0 && dot(vCut.xyz, vRat) + vCut.w + sin(vRat.y * 40.0) * 0.012 + sin(vRat.x * 55.0) * 0.01 < 0.0) discard;';

function patch(material, tex, colour) {
  material.onBeforeCompile = (s) => {
    s.uniforms.ratTex = { value: tex };
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_POS);
    s.fragmentShader = FRAG_HEAD + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + CLIP);
    if (!colour) return;
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', /* glsl */`
      #include <color_fragment>
      diffuseColor.rgb *= vTint.rgb;
      float gore = step(ratHash(vRat * 34.0), vGore) * step(0.001, vGore);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.0, 0.01), gore * 0.9);
      // The inside of a cut rat shows its back faces. Painting those as meat makes the cut look solid.
      bool meat = !gl_FrontFacing && dot(vCut.xyz, vCut.xyz) > 0.0;
      if (meat) diffuseColor.rgb = mix(vec3(0.5, 0.015, 0.02), vec3(0.75, 0.3, 0.25), step(0.8, ratHash(vRat * 30.0)));
    `).replace('#include <emissivemap_fragment>', /* glsl */`
      if (meat) totalEmissiveRadiance += vec3(0.16, 0.0, 0.0);
      totalEmissiveRadiance += vec3(1.0, 0.85, 0.7) * max(vTint.a, 0.0);
    `);
  };
  return material;
}

class Horde {
  constructor(baked) {
    const { verts, colors, texture, clips } = baked;
    this.clips = clips;
    const g = new THREE.InstancedBufferGeometry();
    const ids = new Float32Array(verts); for (let i = 0; i < verts; i++) ids[i] = i;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('aVid', new THREE.BufferAttribute(ids, 1));
    const inst = (n) => new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * n), n).setUsage(THREE.DynamicDrawUsage);
    this.anim = inst(4); this.cut = inst(4); this.tint = inst(4);
    g.setAttribute('iAnim', this.anim); g.setAttribute('iCut', this.cut); g.setAttribute('iTint', this.tint);
    const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: 0.75, metalness: 0 }), texture, true);
    this.mesh = new THREE.InstancedMesh(g, mat, CAPACITY);
    this.mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), texture, false);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.n = 0;
  }
  // clip time is 0..1. Looping clips wrap, the others hold their last frame.
  push(matrix, clip, t, { gore = 0, cut = null, flash = 0, r = 1, g = 1, b = 1 }) {
    if (this.n >= CAPACITY) return;
    const c = this.clips[clip], i = this.n++;
    let a, z, f;
    if (c.loop) { f = (((t % 1) + 1) % 1) * c.frames; a = Math.floor(f) % c.frames; z = (a + 1) % c.frames; }
    else { f = Math.min(Math.max(t, 0), 1) * (c.frames - 1); a = Math.floor(f); z = Math.min(a + 1, c.frames - 1); }
    this.mesh.setMatrixAt(i, matrix);
    this.anim.setXYZW(i, c.start + a, c.start + z, f - Math.floor(f), gore);
    if (cut) this.cut.setXYZW(i, cut.x, cut.y, cut.z, cut.w); else this.cut.setXYZW(i, 0, 0, 0, 0);
    this.tint.setXYZW(i, r, g, b, flash);
  }
  flush() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    for (const a of [this.mesh.instanceMatrix, this.anim, this.cut, this.tint]) a.needsUpdate = true;
    this.n = 0;
  }
}

function makeTexture(frames, verts) {
  const data = new Float32Array(frames.length * verts * 4);
  frames.forEach((f, row) => { for (let i = 0; i < verts; i++) data.set([f[i * 3], f[i * 3 + 1], f[i * 3 + 2], 1], (row * verts + i) * 4); });
  const t = new THREE.DataTexture(data, verts, frames.length, THREE.RGBAFormat, THREE.FloatType);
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
  return { verts, colors, clips, texture: makeTexture(frames, verts) };
}

// Used when the art folder is missing, so the code on GitHub still runs on its own.
function bakeStandIn(kind) {
  const parts = [];
  const add = (geo, color, part, m) => { const g = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(m); parts.push({ g, c: new THREE.Color(color), part }); };
  const M = (x, y, z, rx = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(sx, sy, sz));
  const fur = { baby: '#d99a7c', rat: '#3a302a', spikey: '#241f24', monster: '#25304f' }[kind], skin = '#d99a7c';
  add(new THREE.IcosahedronGeometry(0.25, 1), fur, 'body', M(0, 0.3, 0, 0, 0.9, 0.85, 1.7));
  add(new THREE.ConeGeometry(0.17, 0.42, 7), fur, 'body', M(0, 0.32, 0.55, Math.PI / 2));
  add(new THREE.IcosahedronGeometry(0.05), skin, 'body', M(0, 0.32, 0.77));
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 7), skin, 'body', M(0.14 * s, 0.47, 0.4, 1.2));
    add(new THREE.BoxGeometry(0.07, 0.2, 0.09), skin, 'legA', M(0.15 * s, 0.1, 0.25 * s));
    add(new THREE.BoxGeometry(0.07, 0.2, 0.09), skin, 'legB', M(0.15 * s, 0.1, -0.25 * s));
  }
  add(new THREE.ConeGeometry(0.05, 0.9, 5), skin, 'tail', M(0, 0.28, -0.85, -Math.PI / 2));
  if (kind === 'spikey' || kind === 'monster') for (let i = 0; i < 9; i++) add(new THREE.ConeGeometry(0.06, 0.28, 4), '#8d8577', 'body', M(((i % 3) - 1) * 0.13, 0.55, (((i / 3) | 0) - 1) * 0.25, -0.5));
  const verts = parts.reduce((n, p) => n + p.g.attributes.position.count, 0), colors = new Float32Array(verts * 3);
  let k = 0; for (const p of parts) for (let i = 0; i < p.g.attributes.position.count; i++) { colors.set([p.c.r, p.c.g, p.c.b], k); k += 3; }
  const frames = [], clips = {}, v = new THREE.Vector3();
  for (const [name, spec] of Object.entries(CLIPS)) {
    clips[name] = { start: frames.length, frames: spec.frames, loop: !!spec.loop };
    for (let f = 0; f < spec.frames; f++) {
      const t = f / (spec.loop ? spec.frames : spec.frames - 1), w = t * Math.PI * 2, out = new Float32Array(verts * 3);
      let o = 0;
      for (const p of parts) {
        const a = p.g.attributes.position;
        for (let i = 0; i < a.count; i++) {
          v.fromBufferAttribute(a, i);
          if (name === 'run') { if (p.part === 'legA') v.z += Math.sin(w) * 0.15; if (p.part === 'legB') v.z -= Math.sin(w) * 0.15; v.y += Math.abs(Math.sin(w)) * 0.05; }
          if (p.part === 'tail') v.x += Math.sin(w + v.z * 4) * 0.12 * (-v.z - 0.4);
          if (name === 'attack') { const r = Math.sin(t * Math.PI) * 0.6; v.set(v.x, v.y * Math.cos(r) + (v.z + 0.4) * Math.sin(r), v.z); }
          if (name === 'dead') { const r = t * Math.PI; const y = v.y - 0.25; v.set(v.x * Math.cos(r) - y * Math.sin(r), v.x * Math.sin(r) + y * Math.cos(r) + 0.25, v.z); }
          v.multiplyScalar(SIZE[kind]); out[o++] = v.x; out[o++] = v.y; out[o++] = v.z;
        }
      }
      frames.push(out);
    }
  }
  return { verts, colors, clips, texture: makeTexture(frames, verts) };
}

export async function loadRats(scene, onProgress) {
  let baked = {}, real = true;
  try {
    const loader = new FBXLoader(), warn = console.warn;
    console.warn = () => {}; // the files carry more bone weights than needed, and the loader says so for each one
    try {
      const palette = await samplePalette(), clipSet = {};
      for (const [name, c] of Object.entries(CLIPS)) { const a = (await loader.loadAsync(url(c.file))).animations; clipSet[name] = a.reduce((x, y) => (y.duration > x.duration ? y : x)); onProgress?.(); }
      for (const k of KINDS) { baked[k] = bakeFBX(await loader.loadAsync(url(FILES[k])), clipSet, SIZE[k], palette); onProgress?.(); }
    } finally { console.warn = warn; }
  } catch (e) {
    console.info('Rat models not found, using stand-ins.', e.message || e);
    real = false; baked = {}; for (const k of KINDS) baked[k] = bakeStandIn(k);
  }
  const hordes = {};
  for (const k of KINDS) { hordes[k] = new Horde(baked[k]); scene.add(hordes[k].mesh); }
  hordes.real = real;
  return hordes;
}
