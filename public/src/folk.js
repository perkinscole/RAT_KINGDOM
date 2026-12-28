// Townspeople: clothes, faces and names for the same body the knights use.
import * as THREE from 'three';
import { Body } from './body.js';
import { Kit } from './world.js';
import { pick, rand } from './util.js';

const SKIN = ['#d9a883', '#c58e68', '#a8714c', '#7c4f33', '#e2b794'], HAIR = ['#3a2417', '#6b4423', '#a9793a', '#1f1a17', '#8d8a84', '#8a3b1c'], CLOTH = ['#7a4a2c', '#5c6b3a', '#8a3a30', '#3f5a73', '#8b7a4c', '#6a4666', '#4f5e58', '#a0623a'];
const NAMES = ['Goody Twoshoes', 'Will Barrow', 'Hay Den', 'Bill Hook', 'Ann Vil', 'Rob Steen', 'Paige Turner', 'Joan Bucket', 'Old Tom Turnip', 'Peg Legg', 'Mort Tar', 'Rose Bush', 'Dusty Miller', 'Olive Pitt', 'Wat Tunic', 'Nell Bell', 'Dan Druff', 'Ginger Bredd', 'Art Isan', 'Hugh Manure'];
let deck = [];
export const nextName = () => { if (!deck.length) deck = [...NAMES].sort(() => Math.random() - 0.5); return deck.pop(); };

export const CAST = {
  elder: { name: 'Elder Berry', cloth: '#54264a', trim: '#c79a3a', skin: SKIN[4], hair: '#d8d4c8', robe: true, apron: false, beard: 0.34, hat: 'hood', staff: true },
  monk: { name: 'Brother Ale', cloth: '#4d3a28', trim: '#b9a97e', skin: SKIN[0], hair: '#6b4423', robe: true, apron: false, beard: 0, hat: 'tonsure', belly: true },
  constable: { name: 'Constance Worry', cloth: '#2f4668', trim: '#c79a3a', skin: SKIN[3], hair: '#1f1a17', dress: false, beard: 0, hat: 'cap', apron: false },
  flower: { name: 'Elder Flower', cloth: '#3d4a2a', trim: '#c79a3a', skin: SKIN[0], hair: '#e8e4da', robe: true, apron: false, beard: 0, hat: 'hood', staff: true },
  gord: { name: 'Gord Zola', cloth: '#c9a13a', trim: '#e8dcc0', skin: SKIN[0], hair: '#8a3b1c', dress: false, beard: 0.16, hat: 'kerchief', apron: true, belly: true },
  porter: { name: 'Porter Cullis', cloth: '#5a5e68', trim: '#a07a2c', skin: SKIN[1], hair: '#8d8a84', dress: false, beard: 0.2, hat: 'cap', apron: false },
  cook: { name: 'Stu Pott', cloth: '#d8cdb2', trim: '#e8e2d0', skin: SKIN[2], hair: '#1f1a17', dress: false, beard: 0.1, hat: 'chef', apron: true, belly: true },
  king: { name: 'King Dom', cloth: '#7a1430', trim: '#d6a02c', skin: SKIN[4], hair: '#d8d4c8', robe: true, apron: false, beard: 0.28, hat: 'crown', belly: true, size: 0.9 },
  mal: { name: 'Mal Practice', cloth: '#121218', trim: '#3a3a48', skin: '#15151b', hair: '#0a0a0e', robe: true, apron: false, beard: 0, hat: 'helm', size: 1.12 },
  barry: { name: 'Barry Cade', cloth: '#a0623a', trim: '#4a2f1c', skin: SKIN[2], hair: '#1f1a17', beard: 0.12, hat: 'cap', apron: true, hammer: true },
};

export class Folk extends Body {
  constructor(scene, look = {}) {
    super(scene);
    const L = this.look = { name: nextName(), cloth: pick(CLOTH), trim: pick(['#c9bb98', '#d8cdb2', '#4a2f1c', '#a89a7c']), skin: pick(SKIN), hair: pick(HAIR), dress: Math.random() < 0.5, hat: pick(['cap', 'hood', 'straw', 'none', 'kerchief', 'none']), beard: 0, apron: Math.random() < 0.4, ...look };
    if (look.beard === undefined && !L.dress && Math.random() < 0.55) L.beard = rand(0.08, 0.2);
    // One skin for the whole body: hands, sleeves, hose and boots are painted by position.
    const paint = ['#3a2618', L.robe || L.dress ? L.cloth : '#5b4a38', L.trim, L.skin, L.cloth].map((c) => new THREE.Color(c));
    const skin = this.mat({ roughness: 0.9 }, paint); this.model.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material = skin; } });
    this.dress(L); this.name = L.name; this.size = L.size || rand(0.92, 1.04); this.root.scale.setScalar(this.size); this.play('Idle_Loop');
  }
  dress(L) {
    this.tpose(true); const cloth = this.mat({ vertexColors: true, flatShading: true, roughness: 0.92, side: THREE.DoubleSide }), H = Math.PI / 2;
    const wear = (bone, fn) => { const k = new Kit(); fn(k); const m = k.mesh(cloth); this.model.add(m); m.updateMatrixWorld(true); this.model.getObjectByName(bone).attach(m); return m; };
    const ball = (r, a = 9, b = 7, cut = Math.PI) => new THREE.SphereGeometry(r, a, b, 0, 6.3, 0, cut), tube = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n, 1, true);
    wear('spine_03', (k) => {
      k.add(new THREE.CylinderGeometry(0.17, 0.2, 0.36, 9).scale(1.05, 1, 0.8), L.cloth, 0, 1.33, -0.01); k.add(new THREE.TorusGeometry(0.1, 0.035, 5, 9), L.trim, 0, 1.5, -0.02, H);
      if (L.belly) k.add(ball(0.22), L.cloth, 0, 1.13, 0.06); if (L.apron) k.box(0.26, 0.3, 0.02, '#c9bb98', 0, 1.26, 0.155);
    });
    const hem = L.robe ? 0.12 : L.dress ? 0.3 : 0.68, top = 1.12, len = top - hem;
    wear('pelvis', (k) => { k.add(tube(0.19, L.robe ? 0.31 : L.dress ? 0.33 : 0.27, len).scale(1, 1, 0.85), L.cloth, 0, top - len / 2, -0.01); k.add(new THREE.CylinderGeometry(0.2, 0.205, 0.06, 10).scale(1, 1, 0.86), L.trim, 0, 1.02, -0.01); if (L.apron) k.box(0.28, 0.42, 0.02, '#c9bb98', 0, 0.82, 0.2, -0.16); });
    wear('Head', (k) => {
      const y = 1.68; k.add(ball(0.13), L.skin, 0, y, 0.01); k.add(new THREE.ConeGeometry(0.026, 0.07, 5), L.skin, 0, y - 0.01, 0.15, 1.9);
      for (const s of [-1, 1]) { k.add(ball(0.031, 7, 5), '#f2ead8', s * 0.05, y + 0.02, 0.118); k.add(ball(0.014, 6, 4), '#0b0908', s * 0.05, y + 0.018, 0.146); k.box(0.05, 0.012, 0.02, L.hair, s * 0.052, y + 0.066, 0.13, 0, 0, s * 0.25); }
      k.add(ball(0.022, 6, 4).scale(1.3, 0.8, 0.5), '#3c1512', 0, y - 0.065, 0.122);
      if (L.beard) k.add(new THREE.ConeGeometry(0.09, L.beard + 0.08, 7), L.hair, 0, y - 0.07 - L.beard / 2, 0.075, Math.PI - 0.25);
      const hair = () => k.add(ball(0.142, 9, 6, 1.75), L.hair, 0, y + 0.015, -0.012, -0.35);
      if (L.hat === 'none') hair();
      if (L.hat === 'tonsure') k.add(new THREE.TorusGeometry(0.115, 0.035, 6, 11), L.hair, 0, y + 0.05, 0, H);
      if (L.hat === 'cap') { hair(); k.add(ball(0.155, 9, 5, 1.4), L.trim, 0, y + 0.045, -0.005); }
      if (L.hat === 'chef') { hair(); k.cyl(0.13, 0.13, 0.14, 11, L.trim, 0, y + 0.14, -0.01); k.add(ball(0.19, 10, 7).scale(1, 0.6, 1), L.trim, 0, y + 0.25, -0.01); }
      if (L.hat === 'crown') { hair(); k.cyl(0.15, 0.135, 0.08, 10, L.trim, 0, y + 0.12, -0.01, 0.1, 0, 0.12); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; k.add(new THREE.ConeGeometry(0.035, 0.1, 4), L.trim, Math.cos(a) * 0.13, y + 0.2 + Math.cos(a) * 0.015, Math.sin(a) * 0.13 - 0.01); } }
      if (L.hat === 'helm') { k.cyl(0.15, 0.17, 0.33, 9, '#1c1c24', 0, y + 0.01, 0.01); k.cyl(0.03, 0.15, 0.1, 9, '#1c1c24', 0, y + 0.22, 0.01); k.box(0.24, 0.025, 0.03, '#ff2a1a', 0, y + 0.03, 0.155); for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(0.04, 0.3, 5), '#2a2a34', s * 0.19, y + 0.24, 0, 0, 0, -s * 0.45); }
      if (L.hat === 'straw') { hair(); k.cyl(0.27, 0.29, 0.02, 12, '#c9a959', 0, y + 0.08, 0); k.cyl(0.1, 0.14, 0.12, 10, '#c9a959', 0, y + 0.14, 0); k.cyl(0.143, 0.145, 0.03, 10, L.cloth, 0, y + 0.1, 0); }
      if (L.hat === 'kerchief') { k.add(ball(0.15, 9, 6, 1.8), L.trim, 0, y + 0.02, -0.015, -0.4); k.add(new THREE.ConeGeometry(0.09, 0.2, 5), L.trim, 0, y - 0.1, -0.12, 0.3); }
      if (L.hat === 'hood') { k.add(ball(0.165, 9, 7, 2), L.cloth, 0, y + 0.015, -0.025, -0.75); k.add(new THREE.ConeGeometry(0.1, 0.24, 7), L.cloth, 0, y + 0.08, -0.17, -2); k.add(tube(0.14, 0.24, 0.16, 9), L.cloth, 0, y - 0.17, -0.02); }
    });
    if (L.staff) wear('hand_r', (k) => { k.cyl(0.018, 0.024, 1.5, 6, '#4a2f1c', -0.82, 1.42, 0.2, H); k.add(new THREE.IcosahedronGeometry(0.06, 0), '#8f1fb0', -0.82, 1.42, 0.98); });
    if (L.hammer) wear('hand_r', (k) => { k.cyl(0.016, 0.016, 0.36, 6, '#5e4126', -0.82, 1.43, 0.12, H); k.box(0.07, 0.07, 0.17, '#3a3c42', -0.82, 1.43, 0.3, 0, H, 0); });
    this.tpose(false);
  }
}
