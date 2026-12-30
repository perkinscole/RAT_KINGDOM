// Townspeople. Each one was sculpted by hand in code (tools/film), then shrunk for the game: faces with
// jaws and eyelids that move, folded clothes, hair in locks. They walk on the same skeleton as the knights.
import * as THREE from 'three';
import { Body } from './body.js';
import { pick, rand } from './util.js';

const SKIN = ['#d9a883', '#c58e68', '#a8714c', '#7c4f33', '#e2b794'], HAIR = ['#3a2417', '#6b4423', '#a9793a', '#1f1a17', '#8d8a84', '#8a3b1c'], CLOTH = ['#7a4a2c', '#5c6b3a', '#8a3a30', '#3f5a73', '#8b7a4c', '#6a4666', '#4f5e58', '#a0623a'], TRIM = ['#c9bb98', '#d8cdb2', '#8a6a48', '#a89a7c'];
const NAMES = ['Goody Twoshoes', 'Will Barrow', 'Hay Den', 'Bill Hook', 'Ann Vil', 'Rob Steen', 'Paige Turner', 'Joan Bucket', 'Old Tom Turnip', 'Peg Legg', 'Mort Tar', 'Rose Bush', 'Dusty Miller', 'Olive Pitt', 'Wat Tunic', 'Nell Bell', 'Dan Druff', 'Ginger Bredd', 'Art Isan', 'Hugh Manure'];
let deck = [], models, people, crowd = [];
export const nextName = () => { if (!deck.length) deck = [...NAMES].sort(() => Math.random() - 0.5); return deck.pop(); };

export const CAST = {
  elder: { name: 'Elder Berry', model: 'elder', staff: true }, monk: { name: 'Brother Ale', model: 'monk' }, constable: { name: 'Constance Worry', model: 'constable' }, flower: { name: 'Elder Flower', model: 'flower', staff: true }, gord: { name: 'Gord Zola', model: 'gord' },
  porter: { name: 'Porter Cullis', model: 'porter' }, cook: { name: 'Stu Pott', model: 'cook' }, king: { name: 'King Dom', model: 'king', size: 0.9 }, mal: { name: 'Mal Practice', model: 'mal', size: 1.12 }, barry: { name: 'Barry Cade', model: 'barry', hammer: true },
};
const STRANGERS = ['farmer', 'goodwife', 'baker', 'smith', 'widow', 'lass', 'gaffer', 'matron'];

export async function loadPeople() {
  const [list, data] = await Promise.all([fetch('/assets/people.json').then((r) => r.json()), fetch('/assets/people.bin').then((r) => r.arrayBuffer())]); people = list; models = {};
  for (const [name, m] of Object.entries(list)) {
    const g = new THREE.BufferGeometry(), at = (Type, size, offset, normalized) => new THREE.InterleavedBufferAttribute(m.views[Type.name] ??= new THREE.InterleavedBuffer(new Type(data, m.at, (m.verts * 28) / Type.BYTES_PER_ELEMENT), 28 / Type.BYTES_PER_ELEMENT), size, offset, normalized); m.views = {};
    const pos = new Int16Array(data, m.at, m.verts * 14), p = new Float32Array(m.verts * 3); for (let i = 0; i < m.verts; i++) for (let j = 0; j < 3; j++) p[i * 3 + j] = pos[i * 14 + j] * 3.2 / 32767;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', at(Int8Array, 3, 8, true)); g.setAttribute('aCol', at(Uint8Array, 4, 12, true)); g.setAttribute('aKind', at(Uint8Array, 4, 16, true)); g.setAttribute('skinIndex', at(Uint8Array, 4, 20)); g.setAttribute('skinWeight', at(Uint8Array, 4, 24, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, m.at + m.verts * 28, m.tris * 3), 1)); models[name] = g;
  }
}

// Skin, cloth, leather, metal, hair and eyes each answer the light in their own way.
function person(body, dye) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9 }); body.bloody(m); const blood = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'person'; m.onBeforeCompile = (s) => {
    blood(s); s.uniforms.uDye = { value: dye };
    s.vertexShader = 'attribute vec4 aCol; attribute vec4 aKind; varying vec4 vCol; varying vec3 vKind; varying float vDye;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol = aCol; vKind = vec3(aKind.x * 12.75, aKind.y, 0.0); vDye = aKind.z * 12.75;');
    s.fragmentShader = 'uniform vec3 uDye[4]; varying vec4 vCol; varying vec3 vKind; varying float vDye;\nfloat isK(float k) { return clamp(1.0 - abs(vKind.x - k) * 1.6, 0.0, 1.0); }\n' + s.fragmentShader
      .replace('#include <color_fragment>', `float kSkin = isK(0.0), kCloth = isK(1.0), kHide = isK(2.0), kMetal = isK(3.0), kHair = isK(4.0), kEye = isK(5.0), kGlow = isK(6.0);
        diffuseColor.rgb = vCol.rgb * vCol.rgb * (vCol.rgb * 0.305306011 + 0.682171111) + vCol.rgb * 0.012522878;
        diffuseColor.rgb *= mix(vec3(1.0), kSkin > 0.5 ? uDye[2] : kHair > 0.5 ? uDye[3] : vDye > 1.5 ? uDye[1] : vDye > 0.5 ? uDye[0] : vec3(1.0), 1.0);
        float weave = kn(vObj * 260.0), wear = kn(vObj * 9.0) * 0.6 + kn(vObj * 27.0) * 0.4, strand = kn(vObj * vec3(190.0, 26.0, 190.0));
        diffuseColor.rgb *= mix(1.0, 0.62 + wear * 0.62, kCloth + kHide) * mix(1.0, 0.86 + weave * 0.28, kCloth) * mix(1.0, 0.45 + strand * 1.1, kHair);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.022, 0.013), smoothstep(0.34, -0.05, vObj.y + (wear - 0.5) * 0.4) * 0.8 * (1.0 - kEye)); // muddy hems
        #include <color_fragment>`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, kSkin * (0.52 - 0.2 * vKind.y) + kCloth * 0.93 + kHide * 0.55 + kMetal * 0.3 + kHair * (0.42 + strand * 0.3) + kEye * 0.08 + kGlow, 1.0 - kb);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = kMetal * (1.0 - kb);')
      .replace('#include <aomap_fragment>', 'float crease = mix(0.35, 1.0, vCol.a); reflectedLight.indirectDiffuse *= crease; reflectedLight.directDiffuse *= mix(1.0, crease, 0.45); reflectedLight.indirectSpecular *= crease;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float edge = 1.0 - saturate(dot(normal, geometryViewDir)); // light creeps through skin, and catches the nap of wool and the ends of hair
        reflectedLight.directDiffuse += diffuseColor.rgb * (kSkin * vec3(0.30, 0.07, 0.03) * (0.25 + edge * 0.6) + kCloth * edge * edge * edge * 0.5 + kHair * edge * edge * 0.6) * (reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.02)) * 0.6 + 0.12);
        totalEmissiveRadiance += diffuseColor.rgb * kGlow * 6.0;`);
  };
  return m;
}

const tmp = new THREE.Matrix4(), ratio = (to, from) => { const a = new THREE.Color(to), b = new THREE.Color(from); return new THREE.Vector3(a.r / Math.max(b.r, 0.004), a.g / Math.max(b.g, 0.004), a.b / Math.max(b.b, 0.004)); };
export class Folk extends Body {
  constructor(scene, look = {}) {
    super(scene); if (!look.model && !crowd.length) crowd = [...STRANGERS].sort(() => Math.random() - 0.5);
    const L = this.look = { name: nextName(), model: look.model || crowd.pop(), ...look }, M = people[L.model], ones = new THREE.Vector3(1, 1, 1);
    const dye = look.model ? [ones, ones, ones, ones] : [ratio(pick(CLOTH), M.cloth), ratio(pick(TRIM), M.trim), ratio(pick(SKIN), M.skin), ratio(L.model === 'gaffer' || L.model === 'widow' ? '#b9b2a4' : pick(HAIR), M.hair)];
    let old; this.model.traverse((o) => { if (o.isSkinnedMesh) old = o; }); const base = old.skeleton, bones = [], back = [], head = base.bones.findIndex((b) => b.name === 'Head'), holder = old.parent;
    this.face = {};
    M.bones.forEach((n, i) => {
      const j = base.bones.findIndex((b) => b.name === n); if (j >= 0) { bones.push(base.bones[j]); back.push(base.boneInverses[j]); return; }
      const p = M.pivots[i], b = new THREE.Bone(); b.name = n; tmp.makeTranslation(...p).premultiply(base.boneInverses[head]).decompose(b.position, b.quaternion, b.scale); base.bones[head].add(b); bones.push(b); back.push(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])); this.face[n] = { b, q: b.quaternion.clone() };
    });
    this.model.traverse((o) => { if (o.isSkinnedMesh) o.visible = false; });
    const mesh = this.mesh = new THREE.SkinnedMesh(models[L.model], person(this, dye)); mesh.bind(new THREE.Skeleton(bones, back), new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; holder.add(mesh);
    if (L.staff || L.hammer) this.hold(L);
    this.name = L.name; this.size = L.size || rand(0.92, 1.04); this.root.scale.setScalar(this.size); this.t = rand(0, 9); this.blink = rand(1, 4); this.talk = 0; this.play('Idle_Loop');
  }
  hold(L) { // props are placed on the T-posed body, then follow the hand
    this.tpose(true); const wood = this.mat({ color: 0x4a2f1c, roughness: 0.8 }), H = Math.PI / 2, hand = this.model.getObjectByName('hand_r'), add = (g, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; this.model.add(o); o.updateMatrixWorld(true); hand.attach(o); };
    if (L.staff) { const p = new THREE.CatmullRomCurve3([[0, -0.75, 0], [0.012, -0.3, 0.01], [-0.012, 0.2, -0.01], [0.01, 0.62, 0], [0.06, 0.76, 0], [0.03, 0.88, 0], [-0.06, 0.86, 0], [-0.07, 0.76, 0]].map((v) => new THREE.Vector3(...v))); add(new THREE.TubeGeometry(p, 40, 0.019, 8), wood, -0.82, 1.42, 0.2, H); add(new THREE.IcosahedronGeometry(0.05, 2), new THREE.MeshStandardMaterial({ color: 0x8f1fb0, emissive: 0x6a0f90, emissiveIntensity: 1.4, roughness: 0.1 }), -0.815, 1.42, 0.99); }
    if (L.hammer) { add(new THREE.CylinderGeometry(0.014, 0.018, 0.38, 10), wood, -0.82, 1.43, 0.12, H); const g = new THREE.CapsuleGeometry(0.036, 0.11, 4, 10); g.rotateZ(H); add(g, this.mat({ color: 0x55585f, roughness: 0.35, metalness: 0.9 }), -0.82, 1.43, 0.31); }
    this.tpose(false);
  }
  update(dt) {
    super.update(dt); this.t += dt; const F = this.face, t = this.t, set = (n, x, y = 0) => { const f = F[n]; if (f) f.b.quaternion.copy(f.q).multiply(turn.setFromEuler(eul.set(x, y, 0))); };
    this.blink -= dt; if (this.blink < -0.16) this.blink = rand(1.5, 5); const dead = this.current === 'Death01', shut = dead ? 0.8 : this.blink < 0 ? Math.sin(-this.blink / 0.16 * Math.PI) : 0, scared = this.current === 'Sprint_Loop' || this.scream ? 1 : 0;
    this.open = (this.open || 0) + ((this.talk ? Math.max(0, Math.sin(t * 17) * 0.5 + Math.sin(t * 11.3) * 0.5 + 0.25) * 0.2 : dead ? 0.22 : scared ? 0.3 : 0) - (this.open || 0)) * Math.min(1, dt * 22);
    set('jaw', this.open); const gx = Math.sin(Math.floor(t * 0.9) * 12.9) * 0.16, up = shut * 0.72 - scared * 0.2; for (const s of ['l', 'r']) { set('lid_' + s, up); set('low_' + s, -shut * 0.2); set('eye_' + s, 0, gx); }
  }
}
const turn = new THREE.Quaternion(), eul = new THREE.Euler();

// A stone copy of someone, holding a pose, with the head knocked off.
export function statue(model, clip, at, whole = false) {
  const f = new Folk(new THREE.Group(), { model, size: 1 }); f.play(clip, { fade: 0 }); f.mixer.setTime(at); f.root.updateMatrixWorld(true); f.mesh.skeleton.update(); const g = models[model], N = g.attributes.position.count, p = new Float32Array(N * 3), v = new THREE.Vector3(), names = people[model].bones, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, off = new Uint8Array(N);
  for (let i = 0; i < N; i++) { f.mesh.applyBoneTransform(i, v.fromBufferAttribute(g.attributes.position, i)); v.applyMatrix4(f.mesh.matrixWorld).toArray(p, i * 3); let w = 0; for (let j = 0; j < 4; j++) if (/Head|jaw|lid_|low_|eye_/.test(names[si.getComponent(i, j)])) w += sw.getComponent(i, j); off[i] = !whole && w > 0.45; }
  const idx = [], I = g.index.array; for (let i = 0; i < I.length; i += 3) if (!off[I[i]] && !off[I[i + 1]] && !off[I[i + 2]]) idx.push(I[i], I[i + 1], I[i + 2]);
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
}

// The Piper, seven metres of other people's clothes, playing.
const aim = (bone, child, to) => { const a = bone.getWorldPosition(new THREE.Vector3()), b = child.getWorldPosition(new THREE.Vector3()).sub(a).normalize(), c = to.clone().sub(a).normalize(), q = new THREE.Quaternion().setFromUnitVectors(b, c), w = bone.getWorldQuaternion(new THREE.Quaternion()), p = bone.parent.getWorldQuaternion(new THREE.Quaternion()); bone.quaternion.copy(p.invert().multiply(q).multiply(w)); bone.updateMatrixWorld(true); };
export class Piper extends Folk {
  constructor(scene) {
    super(scene, { name: 'The Piper', model: 'piper', size: 1 }); this.bone = (n) => this.model.getObjectByName(n); this.v = new THREE.Vector3(); const wood = this.mat({ color: 0xd8cdb2, roughness: 0.35 });
    const p = this.pipe = new THREE.Mesh(new THREE.LatheGeometry([[0.004, 0], [0.013, 0], [0.014, 0.03], [0.01, 0.05], [0.011, 0.3], [0.014, 0.44], [0.03, 0.56], [0.026, 0.56], [0.008, 0.4]].map((q) => new THREE.Vector2(...q)), 18), wood); p.castShadow = true; this.root.add(p); this.play('Idle_Loop');
  }
  update(dt) {
    super.update(dt); this.root.updateMatrixWorld(true); const t = this.t, at = (x, y, z) => this.root.localToWorld(new THREE.Vector3(x, y, z)), sway = Math.sin(t * 0.8) * 0.03, j = this.root.worldToLocal(this.face.jaw.b.getWorldPosition(this.v)), m = [j.x, j.y - 0.03, j.z + 0.125], e = [m[0] - 0.13 + sway, 1.22 + Math.sin(t * 1.6) * 0.02, 0.6];
    this.pipe.position.set(...m); this.pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(e[0] - m[0], e[1] - m[1], e[2] - m[2]).normalize());
    for (const [s, k, x] of [['l', 0.34, 1], ['r', 0.62, -1]]) { const up = this.bone('upperarm_' + s), lo = this.bone('lowerarm_' + s), ha = this.bone('hand_' + s); aim(up, lo, at(x * 0.44, 1.32 + Math.sin(t * 1.6 + x) * 0.015, 0.16)); aim(lo, ha, at(m[0] + (e[0] - m[0]) * k + x * 0.05, m[1] + (e[1] - m[1]) * k - 0.02, m[2] + (e[2] - m[2]) * k - 0.05)); aim(ha, this.bone('middle_01_' + s), at(m[0] + (e[0] - m[0]) * k - x * 0.04, m[1] + (e[1] - m[1]) * k + 0.03, m[2] + (e[2] - m[2]) * k)); }
  }
}
