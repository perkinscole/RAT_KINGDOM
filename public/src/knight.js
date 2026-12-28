// Four knights: the public-domain Quaternius mannequin wearing armour modelled here.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export const ROSTER = [
  { name: 'Sir Loin', color: '#c22a22', css: '#ff5a4a', helm: 'great' },
  { name: 'Dame Age', color: '#2a5fc4', css: '#6aa5ff', helm: 'horned' },
  { name: 'Sir Osis', color: '#3b9440', css: '#6fdc74', helm: 'bucket' },
  { name: 'Lady Carnage', color: '#d3a21c', css: '#ffd451', helm: 'pot' },
];

let source;
export async function loadKnights() { source = await new GLTFLoader().loadAsync('/assets/knight.glb'); }

function crest(color, i) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e9e1cb';
  if (i === 0) { g.fillRect(52, 0, 24, 128); g.fillRect(0, 44, 128, 24); }
  if (i === 1) { g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 128); g.lineTo(128, 88); g.lineTo(40, 0); g.fill(); }
  if (i === 2) { g.fillRect(64, 0, 64, 64); g.fillRect(0, 64, 64, 64); }
  if (i === 3) { g.beginPath(); g.moveTo(20, 85); g.lineTo(64, 30); g.lineTo(108, 85); g.fill(); g.fillStyle = color; for (const [x, y] of [[50, 70], [72, 60], [80, 76]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } } // cheese
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Knight {
  constructor(i, scene) {
    this.i = i; this.info = ROSTER[i];
    this.root = new THREE.Group(); this.model = clone(source.scene); this.root.add(this.model); scene.add(this.root);
    this.blood = { value: 0 }; this.flash = { value: 0 }; this.mats = [];
    const mat = (o) => { const m = new THREE.MeshStandardMaterial(o); this.bloody(m); this.mats.push(m); return m; };
    const M = this.M = {
      steel: mat({ color: 0x9aa0a8, metalness: 0.55, roughness: 0.42, flatShading: true }), dark: mat({ color: 0x33353b, metalness: 0.5, roughness: 0.55, flatShading: true }),
      cloth: mat({ color: this.info.color, roughness: 0.9, flatShading: true }), leather: mat({ color: 0x4a2f1c, roughness: 0.85, flatShading: true }), wood: mat({ color: 0x7a5530, roughness: 0.9, flatShading: true }), gold: mat({ color: 0xc79a3a, metalness: 0.6, roughness: 0.4, flatShading: true }),
      bone: mat({ color: 0xe0d6bd, roughness: 0.7, flatShading: true }), black: new THREE.MeshBasicMaterial({ color: 0x050505 }),
    };
    this.model.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material = /Main/.test(o.material.name) ? mat({ color: 0x565a62, metalness: 0.35, roughness: 0.65 }) : mat({ color: this.info.color, roughness: 0.9 }); } });
    this.mixer = new THREE.AnimationMixer(this.model); this.clips = {};
    for (const a of source.animations) this.clips[a.name] = a;
    this.actions = {}; this.dress(); this.play('Sword_Idle');
  }
  bloody(m) {
    m.onBeforeCompile = (s) => {
      s.uniforms.uBlood = this.blood; s.uniforms.uFlash = this.flash;
      s.vertexShader = 'varying vec3 vObj;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
      s.fragmentShader = `uniform float uBlood; uniform float uFlash; varying vec3 vObj;
        float kh(vec3 p) { return fract(sin(dot(p, vec3(12.98, 78.23, 37.71))) * 43758.54); }
        float kn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(kh(i), kh(i + vec3(1,0,0)), f.x), mix(kh(i + vec3(0,1,0)), kh(i + vec3(1,1,0)), f.x), f.y), mix(mix(kh(i + vec3(0,0,1)), kh(i + vec3(1,0,1)), f.x), mix(kh(i + vec3(0,1,1)), kh(i + vec3(1,1,1)), f.x), f.y), f.z); }\n` + s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float kb = smoothstep(1.0 - uBlood * 0.75, 1.06 - uBlood * 0.75, kn(vObj * 11.0) * 0.65 + kn(vObj * 31.0) * 0.4);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.004, 0.008), kb * 0.92);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.2, kb);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - kb;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.25, 0.15) * uFlash;');
    };
  }
  // Armour is placed on a T-posing body in plain metres, then handed to the nearest bone.
  dress() {
    const { M } = this, pose = this.mixer.clipAction(this.clips.A_TPose); pose.play(); this.mixer.update(0); this.model.updateMatrixWorld(true);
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
    if (this.info.helm === 'pot') { put('Head', new THREE.SphereGeometry(0.17, 11, 7, 0, 6.3, 0, H), M.dark, 0, hy + 0.03, 0.01, 0, 0, 0, [1, 0.95, 1]); put('Head', cyl(0.185, 0.185, 0.035, 12), M.dark, 0, hy + 0.03, 0.01); put('Head', cyl(0.022, 0.018, 0.38, 6), M.wood, 0.02, hy + 0.05, -0.36, H + 0.12); put('Head', new THREE.TorusGeometry(0.11, 0.04, 6, 10), M.cloth, 0, hy - 0.16, 0.01, H); put('Head', new THREE.SphereGeometry(0.13, 10, 8), mat2(this, 0xc99a78), 0, hy - 0.04, 0.012); for (const s of [-1, 1]) put('Head', new THREE.SphereGeometry(0.018, 6, 5), M.black, s * 0.048, hy - 0.03, 0.132); put('Head', box(0.13, 0.018, 0.02), M.leather, 0, hy + 0.005, 0.135, 0, 0, 0.12); }
    pose.stop();
    // sword and shield live in the hands
    const sword = this.sword = new THREE.Group(), pan = this.info.helm === 'pot';
    const part = (geo, m, y, z = 0, s) => { const o = new THREE.Mesh(geo, m); o.position.set(0, y, z); if (s) o.scale.set(...s); o.castShadow = true; sword.add(o); return o; };
    part(cyl(0.022, 0.022, 0.24, 7), M.leather, 0); 
    if (pan) { part(cyl(0.02, 0.02, 0.5, 7), M.dark, 0.35); const d = part(cyl(0.24, 0.2, 0.07, 14), M.dark, 0.78); d.rotation.z = H; } // she fights with what she has
    else { part(new THREE.IcosahedronGeometry(0.04, 0), M.gold, -0.14); part(box(0.05, 0.045, 0.3), M.gold, 0.13); part(box(0.028, 0.92, 0.1), M.steel, 0.6); const tip = part(new THREE.ConeGeometry(0.071, 0.17, 4), M.steel, 1.145, 0, [0.28, 1, 1]); tip.rotation.y = H / 2; part(box(0.032, 0.75, 0.025), M.dark, 0.55); }
    sword.rotation.x = H; sword.position.set(0, 0.08, 0.02); this.model.getObjectByName('hand_r').add(sword);
    const sh = new THREE.Shape(); sh.moveTo(-0.24, 0.3); sh.lineTo(0.24, 0.3); sh.lineTo(0.24, 0); sh.quadraticCurveTo(0.2, -0.28, 0, -0.4); sh.quadraticCurveTo(-0.2, -0.28, -0.24, 0);
    const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelSize: 0.015, bevelThickness: 0.012, bevelSegments: 1 }), uv = sg.attributes.uv, sp = sg.attributes.position; for (let j = 0; j < uv.count; j++) uv.setXY(j, sp.getX(j) / 0.52 + 0.5, (sp.getY(j) + 0.42) / 0.75);
    const face = new THREE.MeshStandardMaterial({ map: crest(this.info.color, this.i), roughness: 0.7 }); this.bloody(face); this.mats.push(face);
    pose.play(); this.mixer.update(0); this.model.updateMatrixWorld(true); put('lowerarm_l', sg, face, 0.63, 1.44, -0.0, 0, 0, H); pose.stop();
  }
  play(name, { speed = 1, once = false, fade = 0.12, restart = false, from = 0 } = {}) {
    if (this.current === name && !restart) { this.actions[name].timeScale = speed; return; }
    const a = this.actions[name] ??= this.mixer.clipAction(this.clips[name]);
    a.reset(); a.time = from; a.timeScale = speed; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; a.fadeIn(fade).play();
    if (this.current && this.current !== name) this.actions[this.current].fadeOut(fade);
    this.current = name;
  }
  update(dt) { this.mixer.update(dt); this.flash.value = Math.max(0, this.flash.value - dt * 5); }
  remove() { this.root.removeFromParent(); this.mixer.stopAllAction(); }
}
function mat2(k, color) { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8 }); k.bloody(m); k.mats.push(m); return m; }
