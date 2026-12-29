// The knights. Cole's own models, from the art folder if they are there so new versions show up at once,
// or else the copies in assets/knights. If one will not load, it is the public-domain Quaternius mannequin wearing armour modelled here.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Body } from './body.js';

export const ROSTER = [
  { name: 'Richiemund', color: '#c22a22', css: '#ff5a4a', helm: 'great' },
  { name: 'Scotard', color: '#2a5fc4', css: '#6aa5ff', helm: 'horned' },
  { name: 'Colewyn', color: '#3b9440', css: '#6fdc74', helm: 'bucket' },
  { name: 'Blaecwyn', color: '#d3a21c', css: '#ffd451', helm: 'pot' },
  // Only in the game when their model is found.
  { name: 'Samanthild', color: '#a23465', css: '#ff8fc4', extra: true },
  { name: 'Gracia', color: '#2a8f8a', css: '#5fe3d6', extra: true },
  { name: 'Hayleigh', color: '#ef7744', css: '#ffa25e', extra: true },
  { name: 'Kerrinwald', color: '#815bc5', css: '#c79bff', extra: true },
];
// The poleaxe has its own three strikes: the clip, and how far through it the blow lands.
const POLE = { A: ['Poleaxe_Thrust', 0.42], B: ['Poleaxe_Sweep', 0.4], C: ['Poleaxe_Chop', 0.5], H: ['Poleaxe_Sweep', 0.4] };

// One model per knight, any of which may be missing. Each needs the clips the game plays and a node called Weapon.
const models = [], MOVES = ['Sword_Idle', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Roll', 'Sword_Regular_A', 'Sword_Regular_B', 'Sword_Regular_C', 'Hit_Chest', 'Death01', 'LayToIdle', 'Dance_Loop'];
export async function loadKnights() {
  await Promise.all(ROSTER.map(async ({ name }, i) => {
    try { const get = (dir) => new GLTFLoader().loadAsync(`${dir}/${name}.glb`), m = await get('/art/Characters/Web%20Characters/models').catch(() => get('assets/knights')), missing = MOVES.filter((c) => !m.animations.some((a) => a.name === c)); if (missing.length || !m.scene.getObjectByName('Weapon')) throw new Error(`it lacks ${missing.join(', ') || 'a Weapon'}`); models[i] = m; }
    catch (e) { console.info(`No model for ${name}, using the built-in knight.`, e.message || ''); }
  }));
  for (let i = ROSTER.length; i--;) if (ROSTER[i].extra && !models[i]) { ROSTER.splice(i, 1); models.splice(i, 1); }
}

function crest(color, i) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e9e1cb';
  if (i === 0) { g.fillRect(52, 0, 24, 128); g.fillRect(0, 44, 128, 24); }
  if (i === 1) { g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 128); g.lineTo(128, 88); g.lineTo(40, 0); g.fill(); }
  if (i === 2) { g.fillRect(64, 0, 64, 64); g.fillRect(0, 64, 64, 64); }
  if (i === 3) { g.beginPath(); g.moveTo(20, 85); g.lineTo(64, 30); g.lineTo(108, 85); g.fill(); g.fillStyle = color; for (const [x, y] of [[50, 70], [72, 60], [80, 76]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } } // cheese
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Knight extends Body {
  constructor(i, scene) {
    super(scene, models[i]); this.i = i; this.info = ROSTER[i]; if (models[i]) { this.wear(); return; }
    const mat = (o) => this.mat(o);
    const M = this.M = {
      steel: mat({ color: 0x9aa0a8, metalness: 0.55, roughness: 0.42, flatShading: true }), dark: mat({ color: 0x33353b, metalness: 0.5, roughness: 0.55, flatShading: true }),
      cloth: mat({ color: this.info.color, roughness: 0.9, flatShading: true }), leather: mat({ color: 0x4a2f1c, roughness: 0.85, flatShading: true }), wood: mat({ color: 0x7a5530, roughness: 0.9, flatShading: true }), gold: mat({ color: 0xc79a3a, metalness: 0.6, roughness: 0.4, flatShading: true }),
      bone: mat({ color: 0xe0d6bd, roughness: 0.7, flatShading: true }), black: new THREE.MeshBasicMaterial({ color: 0x050505 }),
    };
    this.model.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material = /Main/.test(o.material.name) ? mat({ color: 0x565a62, metalness: 0.35, roughness: 0.65 }) : mat({ color: this.info.color, roughness: 0.9 }); } });
    this.dress(); this.play('Sword_Idle');
  }
  // A finished model: it only needs to be able to get covered in blood.
  wear() {
    this.model.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material = o.material.clone(); this.bloody(o.material); });
    this.sword = this.model.getObjectByName('Weapon'); this.cape = new THREE.Object3D(); /* the model moves its own cape */ this.play('Sword_Idle', { fade: 0 });
  }
  // Armour is placed on a T-posing body in plain metres, then handed to the nearest bone.
  dress() {
    const { M } = this; this.tpose(true);
    const put = (bone, geo, m, x, y, z, rx = 0, ry = 0, rz = 0, s = null) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); if (s) o.scale.set(...s); o.castShadow = true; this.model.add(o); o.updateMatrixWorld(true); this.model.getObjectByName(bone).attach(o); return o; };
    const cyl = (a, b, h, n = 10, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), ball = (r) => new THREE.SphereGeometry(r, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), H = Math.PI / 2;
    // body
    put('spine_03', cyl(0.215, 0.17, 0.32, 10), M.steel, 0, 1.33, -0.005, 0, 0, 0, [1, 1, 0.78]);
    put('spine_03', box(0.2, 0.34, 0.03), M.cloth, 0, 1.31, 0.158); put('spine_03', box(0.24, 0.34, 0.03), M.cloth, 0, 1.31, -0.168);
    put('spine_01', cyl(0.17, 0.185, 0.16, 10), M.dark, 0, 1.1, -0.01, 0, 0, 0, [1, 1, 0.8]); put('pelvis', cyl(0.195, 0.2, 0.07, 10), M.leather, 0, 1.0, -0.02, 0, 0, 0, [1, 1, 0.82]); put('pelvis', box(0.07, 0.07, 0.03), M.gold, 0, 1.0, 0.15);
    put('pelvis', cyl(0.195, 0.29, 0.3, 10, true), Object.assign(M.cloth, { side: THREE.DoubleSide }), 0, 0.84, -0.015, 0, 0, 0, [1, 1, 0.85]);
    for (const [s, n] of [[1, 'l'], [-1, 'r']]) {
      put('upperarm_' + n, ball(0.125), M.steel, s * 0.225, 1.46, -0.06, 0, 0, -s * 0.35, [1.1, 1, 1.1]); put('upperarm_' + n, ball(0.1), M.steel, s * 0.32, 1.445, -0.065, 0, 0, -s * 0.9);
      put('lowerarm_' + n, cyl(0.065, 0.05, 0.2, 8), M.steel, s * 0.6, 1.441, -0.068, 0, 0, s * H); put('hand_' + n, box(0.13, 0.07, 0.11), M.dark, s * 0.8, 1.44, -0.06);
      put('thigh_' + n, cyl(0.1, 0.08, 0.24, 8), M.dark, s * 0.095, 0.72, 0.003); put('calf_' + n, ball(0.075), M.steel, s * 0.089, 0.53, 0.035, 1.1); put('calf_' + n, cyl(0.075, 0.06, 0.3, 8), M.steel, s * 0.089, 0.33, 0.002); put('foot_' + n, box(0.12, 0.1, 0.27), M.steel, s * 0.089, 0.055, 0.06);
    }
    // cape
    const cape = new THREE.PlaneGeometry(0.42, 0.75, 4, 4), cp = cape.attributes.position; for (let j = 0; j < cp.count; j++) { const y = 0.375 - cp.getY(j); cp.setX(j, cp.getX(j) * (0.8 + y * 0.6)); cp.setZ(j, -y * 0.22 - Math.abs(cp.getX(j)) * 0.12); } cape.computeVertexNormals(); this.cape = put('spine_03', cape, M.cloth, 0, 1.08, -0.18);
    // head
    const hy = 1.7;
    if (this.info.helm === 'great') { put('Head', cyl(0.135, 0.15, 0.31, 10), M.steel, 0, hy, 0.015); put('Head', cyl(0.09, 0.135, 0.05, 10), M.steel, 0, hy + 0.18, 0.015); put('Head', box(0.21, 0.025, 0.03), M.black, 0, hy + 0.03, 0.148); put('Head', box(0.03, 0.29, 0.02), M.gold, 0, hy, 0.163); for (let j = 0; j < 6; j++) put('Head', new THREE.IcosahedronGeometry(0.055, 0), M.cloth, 0, hy + 0.23 + Math.sin(j / 5 * 3) * 0.06, 0.09 - j * 0.055); }
    if (this.info.helm === 'horned') { put('Head', new THREE.SphereGeometry(0.16, 10, 7, 0, 6.3, 0, 1.9), M.steel, 0, hy + 0.02, 0.01, 0, 0, 0, [1, 1.15, 1.05]); put('Head', cyl(0.165, 0.17, 0.05, 10), M.gold, 0, hy + 0.02, 0.01); put('Head', box(0.035, 0.15, 0.03), M.gold, 0, hy - 0.04, 0.175); for (const s of [-1, 1]) { put('Head', new THREE.ConeGeometry(0.045, 0.2, 7), M.bone, s * 0.22, hy + 0.1, 0.01, 0, 0, -s * 1.1); put('Head', new THREE.ConeGeometry(0.03, 0.2, 6), M.bone, s * 0.31, hy + 0.2, 0.01, 0, 0, -s * 0.2); put('Head', cyl(0.025, 0.03, 0.3, 6), M.gold, s * 0.1, hy - 0.15, 0.13, 0.15); } }
    if (this.info.helm === 'bucket') { put('Head', cyl(0.135, 0.175, 0.33, 12), M.wood, 0, hy + 0.02, 0.015); for (const y of [-0.1, 0.12]) put('Head', cyl(0.148 - y * 0.1, 0.153 - y * 0.1, 0.03, 12), M.dark, 0, hy + 0.02 + y, 0.015, 0, 0, 0, [1.05, 1, 1.05]); for (const s of [-1, 1]) put('Head', cyl(0.028, 0.028, 0.02, 8), M.black, s * 0.055, hy + 0.03, 0.168, H); put('Head', new THREE.TorusGeometry(0.15, 0.01, 5, 12, Math.PI), M.dark, 0, hy - 0.1, 0.03, 2.4); }
    if (this.info.helm === 'pot') { put('Head', new THREE.SphereGeometry(0.17, 11, 7, 0, 6.3, 0, H), M.dark, 0, hy + 0.03, 0.01, 0, 0, 0, [1, 0.95, 1]); put('Head', cyl(0.185, 0.185, 0.035, 12), M.dark, 0, hy + 0.03, 0.01); put('Head', cyl(0.022, 0.018, 0.38, 6), M.wood, 0.02, hy + 0.05, -0.36, H + 0.12); put('Head', new THREE.TorusGeometry(0.11, 0.04, 6, 10), M.cloth, 0, hy - 0.16, 0.01, H); put('Head', new THREE.SphereGeometry(0.13, 10, 8), this.mat({ color: 0xc99a78, roughness: 0.8 }), 0, hy - 0.04, 0.012); for (const s of [-1, 1]) put('Head', new THREE.SphereGeometry(0.018, 6, 5), M.black, s * 0.048, hy - 0.03, 0.132); put('Head', box(0.13, 0.018, 0.02), M.leather, 0, hy + 0.005, 0.135, 0, 0, 0.12); }
    this.tpose(false);
    // sword and shield live in the hands
    const sword = this.sword = new THREE.Group(), pan = this.info.helm === 'pot';
    const part = (geo, m, y, z = 0, s) => { const o = new THREE.Mesh(geo, m); o.position.set(0, y, z); if (s) o.scale.set(...s); o.castShadow = true; sword.add(o); return o; };
    part(cyl(0.022, 0.022, 0.24, 7), M.leather, 0); 
    if (pan) { part(cyl(0.02, 0.02, 0.5, 7), M.dark, 0.35); const d = part(cyl(0.24, 0.2, 0.07, 14), M.dark, 0.78); d.rotation.z = H; } // fights with whatever was in the kitchen
    else { part(new THREE.IcosahedronGeometry(0.04, 0), M.gold, -0.14); part(box(0.05, 0.045, 0.3), M.gold, 0.13); part(box(0.028, 0.92, 0.1), M.steel, 0.6); const tip = part(new THREE.ConeGeometry(0.071, 0.17, 4), M.steel, 1.145, 0, [0.28, 1, 1]); tip.rotation.y = H / 2; part(box(0.032, 0.75, 0.025), M.dark, 0.55); }
    sword.rotation.x = H; sword.position.set(0, 0.08, 0.02); this.model.getObjectByName('hand_r').add(sword);
    const sh = new THREE.Shape(); sh.moveTo(-0.24, 0.3); sh.lineTo(0.24, 0.3); sh.lineTo(0.24, 0); sh.quadraticCurveTo(0.2, -0.28, 0, -0.4); sh.quadraticCurveTo(-0.2, -0.28, -0.24, 0);
    const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelSize: 0.015, bevelThickness: 0.012, bevelSegments: 1 }), uv = sg.attributes.uv, sp = sg.attributes.position; for (let j = 0; j < uv.count; j++) uv.setXY(j, sp.getX(j) / 0.52 + 0.5, (sp.getY(j) + 0.42) / 0.75);
    const face = new THREE.MeshStandardMaterial({ map: crest(this.info.color, this.i), roughness: 0.7 }); this.bloody(face);
    this.tpose(true); put('lowerarm_l', sg, face, 0.63, 1.44, -0.0, 0, 0, H); this.tpose(false);
  }
  // Samanthild rests with a drawn bow and Kerrinwald with a spell, once they have something to shoot.
  play(name, o) {
    if (name === 'Sword_Idle') { const c = this.clips; if (c.Bow_Shoot) name = this.loaded ? 'Bow_Aim_Neutral' : 'Idle_Loop'; else if (c.Spell_Simple_Shoot) name = this.loaded ? 'Spell_Simple_Idle_Loop' : 'Idle_Loop'; else if (c.Poleaxe_Guard_Loop && !this.bow?.visible) name = 'Poleaxe_Guard_Loop'; }
    super.play(name, o);
  }
  // kind: which strike. Falls back to the sword clip and speed it is given, but always lands on the same beat.
  swing(kind, clip, speed, { dur, hit }) {
    const m = this.clips.Poleaxe_Thrust && POLE[kind]; if (!m) { this.play(clip, { once: true, speed, fade: 0.05, restart: true }); return; }
    const d = this.clips[m[0]].duration, v = d / dur; this.play(m[0], { once: true, speed: v, from: Math.max(0, d * m[1] - v * hit), fade: 0.045, restart: true });
  }
  // Holding a pose while the legs walk or stand. Built from two clips the first time it is needed.
  stance(kind, moving) {
    const c = this.clips, name = `${kind}_${moving ? 'walk' : 'stand'}`;
    if (!c[name]) {
      const shield = !this.model.getObjectByName('Weapon') || this.model.getObjectByName('Shield'), want = kind === 'block' ? [['Poleaxe_Parry', 0.4], ...(shield ? [['Idle_Shield_Loop', 0.3]] : []), ['Sword_Block', 0.15]] : [['Poleaxe_Chop', 0.35], ['Sword_Regular_C', 0.42]];
      const [arms, at] = want.find(([n]) => c[n]) || ['Sword_Idle', 0], legs = moving ? c.Walk_Loop || c.Jog_Fwd_Loop : c.Sword_Idle, low = (t) => /^(root|pelvis|thigh|calf|foot|ball)/i.test(t.name);
      const held = c[arms].tracks.filter((t) => !low(t)).map((t) => new t.constructor(t.name, [0], [...t.createInterpolant(new Float32Array(t.getValueSize())).evaluate(at)]));
      c[name] = new THREE.AnimationClip(name, legs.duration, [...legs.tracks.filter(low), ...held]);
    }
    this.play(name, { fade: 0.08, speed: moving ? 1.3 : 1 });
  }
  get ammo() { return this.clips.Bow_Shoot ? 'arrows' : this.clips.Spell_Simple_Shoot ? 'spells' : 'bolts'; }
  shoot() {
    const c = this.clips; if (c.Bow_Shoot) this.play('Bow_Shoot', { once: true, speed: 2, from: 0.035, fade: 0.035, restart: true }); else if (c.Spell_Simple_Shoot) this.play('Spell_Simple_Shoot', { once: true, speed: 1.55, from: 0.018, fade: 0.035, restart: true });
    else this.play('Sword_Regular_A', { once: true, speed: 0.55, from: 0.28, fade: 0.05, restart: true });
  }
  // Swaps the blade for a crossbow, held in the same hand, and back. Bows and spells need no swapping.
  wield(bow) {
    if (this.clips.Bow_Shoot || this.clips.Spell_Simple_Shoot) { this.loaded = bow; return; }
    if (bow === !!this.bow?.visible) return; if (!this.bow) this.bow = this.makeBow(); this.bow.visible = bow; this.sword.visible = !bow;
  }
  makeBow() {
    const b = new THREE.Group(), wood = this.mat({ color: 0x6b4a2a, roughness: 0.8, flatShading: true }), steel = this.mat({ color: 0x8b9099, metalness: 0.5, roughness: 0.4, flatShading: true }), cord = new THREE.MeshBasicMaterial({ color: 0xd8c9a0 });
    const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; b.add(o); }, box = (...a) => new THREE.BoxGeometry(...a);
    // Built pointing along +z, with up along +y.
    add(box(0.07, 0.09, 0.95), wood, 0, 0, 0.18); add(box(0.08, 0.16, 0.2), wood, 0, -0.04, -0.28); for (const s of [-1, 1]) { add(box(0.3, 0.05, 0.07), steel, s * 0.14, 0.03, 0.58, 0, s * 0.18); add(box(0.26, 0.045, 0.055), steel, s * 0.38, 0.03, 0.49, 0, s * 0.5); add(box(0.5, 0.012, 0.012), cord, s * 0.24, 0.06, 0.28, 0, -s * 0.5); } add(new THREE.CylinderGeometry(0.018, 0.018, 0.6, 5), steel, 0, 0.07, 0.38, Math.PI / 2); add(new THREE.TorusGeometry(0.07, 0.014, 5, 9), steel, 0, 0.02, 0.7);
    this.root.add(b); b.position.set(0.12, 1.12, 0.32); return b;
  }
}
