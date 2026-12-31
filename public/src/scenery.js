// What makes a place look lived in: grass, litter, carts, crows, falling leaves, and things that break when you hit them.
// layouts.js says what goes where. This file is the box of parts.
import * as THREE from 'three';
import { Kit, crate, barrel } from './world.js';
import { KIND, TIDE, ground, surface, shining } from './surface.js';
import { rand, pick, clamp, turn } from './util.js';

const WOOD = '#5e4126', DARKWOOD = '#3f2a18', IRON = '#2c2d33', STONE = '#6a6864', BONE = '#cbbd94', STRAW = '#a98e46';
// Rounded things: k, radius, colour, where, squash, and what it is made of.
const ball = (k, r, c, x, y, z, sx = 1, sy = 1, sz = 1, kind = KIND.cloth) => { const g = new THREE.SphereGeometry(r, 10, 8).scale(sx, sy, sz); g.userData = { kind }; k.add(g, c, x, y, z); };
const wheel = (k, x, y, z, r, rx = 0, ry = 0) => k.at(x, y, z, ry, () => { k.add(new THREE.TorusGeometry(r, r * 0.11, 6, 18), DARKWOOD, 0, 0, 0, rx); for (let i = 0; i < 3; i++) k.box(r * 1.9, r * 0.12, 0.05, WOOD, 0, 0, 0, rx, 0, i * Math.PI / 3); k.cyl(r * 0.2, r * 0.2, 0.14, 8, DARKWOOD, 0, 0, 0, rx + Math.PI / 2); });
const skull = (k, x, y, z, s = 1) => { k.add(new THREE.IcosahedronGeometry(0.15 * s, 1), BONE, x, y + 0.13 * s, z); k.box(0.15 * s, 0.08 * s, 0.13 * s, BONE, x, y + 0.03 * s, z + 0.06 * s); for (const e of [-1, 1]) ball(k, 0.038 * s, '#050404', x + e * 0.06 * s, y + 0.14 * s, z + 0.13 * s, 1, 1, 0.6, KIND.plain); };
const candle = (k, g, x, y, z, h = 0.16) => { k.cyl(0.035, 0.045, h, 7, '#d8cdb2', x, y + h / 2, z); g.box(0.03, 0.08, 0.03, '#ffcf6a', x, y + h + 0.04, z); };

// Every prop stands on the ground at 0, 0, facing the camera. k takes solid shapes, g takes glowing ones.
export const PROPS = {
  sacks(k, g, R) { for (let i = 0; i < 3 + R() * 2; i++) { const x = (i % 3 - 1) * 0.5 + R() * 0.1, y = i > 2 ? 0.62 : 0.3, c = ['#a08c62', '#8f7a52', '#b09a70'][i % 3]; ball(k, 0.34, c, x, y, R() * 0.15, 0.9, 1, 0.75); k.cyl(0.13, 0.06, 0.16, 7, c, x, y + 0.38, 0.05); } },
  basket(k, g, R) { const c = pick2(R, ['#a5472b', '#7f9a3a', '#c2a24a', '#8a3a52']); k.cyl(0.36, 0.26, 0.36, 12, '#7a5f34', 0, 0.18, 0); for (let i = 0; i < 9; i++) ball(k, 0.1, c, Math.cos(i * 2.4) * 0.22 * (i > 0), 0.38 + (i < 3 ? 0.07 : 0), Math.sin(i * 2.4) * 0.22 * (i > 0), 1, 1, 1, KIND.plain); },
  bucket(k, g, R) { k.cyl(0.24, 0.18, 0.38, 12, WOOD, 0, 0.19, 0); k.cyl(0.25, 0.245, 0.05, 12, IRON, 0, 0.32, 0); k.cyl(0.21, 0.21, 0.03, 12, '#131c22', 0, 0.36, 0); k.add(new THREE.TorusGeometry(0.22, 0.014, 5, 12, Math.PI), IRON, 0, 0.36, 0, 0.9 + R() * 0.4); },
  bench(k) { k.box(1.7, 0.09, 0.42, WOOD, 0, 0.46, 0); for (const s of [-1, 1]) k.box(0.1, 0.44, 0.36, DARKWOOD, s * 0.65, 0.22, 0); },
  logs(k, g, R) { for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) { k.cyl(0.15, 0.15, 1.2, 8, R() < 0.5 ? '#4a3522' : '#5b432c', (i - (4 - r) / 2) * 0.31, 0.16 + r * 0.27, 0, Math.PI / 2); k.cyl(0.12, 0.12, 1.22, 8, '#a0835a', (i - (4 - r) / 2) * 0.31, 0.16 + r * 0.27, 0, Math.PI / 2); } },
  stump(k) { k.cyl(0.34, 0.42, 0.48, 10, '#4a3522', 0, 0.24, 0); k.cyl(0.31, 0.31, 0.02, 10, '#a0835a', 0, 0.49, 0); k.box(0.07, 0.8, 0.07, WOOD, 0.24, 0.85, 0, 0, 0, -0.75); k.box(0.26, 0.2, 0.05, '#8b9099', -0.02, 0.6, 0, 0, 0, -0.75); for (let i = 0; i < 5; i++) k.box(0.3, 0.06, 0.1, '#a0835a', Math.cos(i * 1.9) * 0.7, 0.03, Math.sin(i * 1.9) * 0.4 + 0.3, 0, i, 0); },
  wheel(k, g, R) { wheel(k, 0, 0.56, 0, 0.55, -0.28, R() * 0.4 - 0.2); },
  handcart(k, g, R) { k.box(1.5, 0.1, 0.9, WOOD, 0, 0.62, 0, 0, 0, 0.12); for (const s of [-1, 1]) { k.box(1.5, 0.3, 0.06, '#6b4a2a', 0, 0.8, s * 0.44, 0, 0, 0.12); k.box(1.1, 0.07, 0.07, DARKWOOD, 1.2, 0.8, s * 0.34, 0, 0, 0.12); wheel(k, -0.2, 0.42, s * 0.54, 0.42); } for (let i = 0; i < 5; i++) ball(k, 0.22, pick2(R, ['#a08c62', '#7a6238', '#8f7a52']), -0.5 + i * 0.26, 0.9 + (i % 2) * 0.12, (i % 2) * 0.3 - 0.15); },
  trough(k) { k.box(1.9, 0.1, 0.6, WOOD, 0, 0.2, 0); for (const s of [-1, 1]) { k.box(1.9, 0.36, 0.08, WOOD, 0, 0.38, s * 0.3); k.box(0.08, 0.36, 0.6, WOOD, s * 0.93, 0.38, 0); k.box(0.12, 0.3, 0.7, DARKWOOD, s * 0.7, 0.12, 0); } k.box(1.8, 0.03, 0.54, '#131c22', 0, 0.44, 0); },
  coop(k, g, R) { k.box(1.5, 0.8, 0.9, '#7a5c36', 0, 0.75, 0); for (let i = 0; i < 6; i++) k.box(0.05, 0.55, 0.05, DARKWOOD, -0.6 + i * 0.24, 0.75, 0.47); k.box(1.35, 0.55, 0.03, '#100b08', 0, 0.75, 0.44); for (const s of [-1, 1]) { k.box(1.7, 0.07, 0.68, '#4a3522', 0, 1.27, s * 0.28, s * 0.5); for (const z of [-0.35, 0.35]) k.box(0.09, 0.4, 0.09, DARKWOOD, s * 0.65, 0.2, z); } k.box(0.4, 0.05, 1, WOOD, 0.4, 0.2, 0.8, 0.45); for (let i = 0; i < 3; i++) ball(k, 0.06, '#e4dcc6', -0.3 + i * 0.13, 0.55, 0.5, 0.8, 1, 0.8, KIND.plain); void R; },
  cabbages(k, g, R) { for (let i = 0; i < 6; i++) { const x = (i % 3 - 1) * 0.62 + R() * 0.12, z = i > 2 ? 0.35 : -0.25; ball(k, 0.17, '#7f9a4a', x, 0.15, z, 1, 0.9, 1, KIND.plain); for (let j = 0; j < 5; j++) k.box(0.26, 0.02, 0.2, '#5d7a33', x + Math.cos(j * 1.26) * 0.2, 0.09, z + Math.sin(j * 1.26) * 0.2, Math.sin(j * 1.26) * -0.6, 0, Math.cos(j * 1.26) * 0.6); } },
  sunflowers(k, g, R) { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.42, h = 1.3 + R() * 0.6; k.cyl(0.025, 0.035, h, 6, '#4f6a2a', x, h / 2, 0, 0, 0, (R() - 0.5) * 0.12); k.box(0.34, 0.02, 0.18, '#5d7a33', x + 0.14, h * 0.55, 0.05, 0.2, 0, 0.4); k.cyl(0.24, 0.24, 0.04, 14, '#e0a322', x, h, 0.05, 1.1); k.cyl(0.12, 0.12, 0.06, 10, '#3a2312', x, h + 0.01, 0.07, 1.1); } },
  boat(k) { k.at(0, 0, 0, 0.3, () => { k.box(2.6, 0.08, 0.7, WOOD, 0, 0.12, 0); for (const s of [-1, 1]) { k.box(2.7, 0.42, 0.07, '#6b4a2a', 0, 0.32, s * 0.42, s * 0.35); k.box(0.7, 0.42, 0.07, '#6b4a2a', 1.6, 0.36, s * 0.22, 0, s * 0.72, 0); } k.box(0.08, 0.45, 0.8, '#6b4a2a', -1.33, 0.32, 0); for (const x of [-0.6, 0.5]) k.box(0.25, 0.05, 0.9, DARKWOOD, x, 0.42, 0); k.box(2.2, 0.05, 0.07, '#8a6b42', 0.1, 0.52, 0.2, 0, 0.3, 0.04); }); },
  nets(k, g, R) { for (const s of [-1, 1]) k.cyl(0.04, 0.05, 1.7, 6, DARKWOOD, s * 0.9, 0.85, 0); k.cyl(0.03, 0.03, 1.9, 6, WOOD, 0, 1.6, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 9; i++) { k.box(0.02, 1, 0.02, '#8d835f', -0.8 + i * 0.2, 1.1, 0, 0, 0, 0.35); k.box(0.02, 1, 0.02, '#8d835f', -0.8 + i * 0.2, 1.1, 0, 0, 0, -0.35); } for (let i = 0; i < 4; i++) k.box(0.1, 0.32, 0.04, '#9aa7ad', -0.6 + i * 0.4, 1.38 - R() * 0.1, 0.06); },
  rubble(k, g, R) { for (let i = 0; i < 9; i++) { const s = 0.12 + R() * 0.3; k.box(s * 1.4, s, s, R() < 0.5 ? STONE : '#55524d', (R() - 0.5) * 1.8, s * 0.4, (R() - 0.5) * 0.9, R(), R() * 3, R() * 0.6); } },
  bones(k, g, R) { skull(k, R() * 0.4 - 0.2, 0, 0.1); for (let i = 0; i < 6; i++) k.cyl(0.028, 0.028, 0.42, 6, BONE, (R() - 0.5) * 1.1, 0.04, (R() - 0.5) * 0.7, Math.PI / 2, 0, R() * 3); for (let i = 0; i < 3; i++) k.add(new THREE.TorusGeometry(0.16, 0.02, 5, 9, Math.PI), BONE, 0.45, 0.02, -0.1 + i * 0.11); },
  shroud(k, g, R) { for (let i = 0; i < 2 + (R() < 0.5); i++) { const z = i * 0.5 - 0.3, a = (R() - 0.5) * 0.3; k.add(new THREE.CapsuleGeometry(0.2, 1.1, 3, 8), '#a79c84', 0, 0.2, z, 0, a, Math.PI / 2); for (const x of [-0.45, 0, 0.45]) k.cyl(0.212, 0.212, 0.04, 9, '#5b432c', x, 0.2, z - Math.sin(a) * x, 0, a, Math.PI / 2); } },
  fallen(k, g, R) { const c = pick2(R, ['#7a1c1c', '#27406b', '#3b5a2c']); k.cyl(0.42, 0.42, 0.06, 16, c, -0.3, 0.12, 0, 0.18); k.cyl(0.1, 0.12, 0.1, 10, '#8b9099', -0.3, 0.17, 0, 0.18); k.box(0.1, 0.02, 0.8, '#b9c0ca', 0.45, 0.04, 0.1, 0, 0.7); k.box(0.3, 0.05, 0.06, '#a07a2c', 0.18, 0.05, -0.22, 0, 0.7); ball(k, 0.19, '#8b9099', 0.75, 0.14, -0.3, 1, 0.95, 1.1, KIND.iron); k.box(0.24, 0.05, 0.05, '#050404', 0.75, 0.15, -0.1); },
  arrows(k, g, R) { for (let i = 0; i < 5; i++) { const x = (R() - 0.5) * 1.6, z = (R() - 0.5) * 1, a = 0.35 + R() * 0.4; k.cyl(0.014, 0.014, 0.75, 5, '#a0835a', x, 0.32, z, 0, 0, a); for (const s of [0, 1.57]) k.box(0.11, 0.17, 0.008, '#b01818', x - Math.sin(a) * 0.32, 0.32 + Math.cos(a) * 0.32, z, 0, s, a); } },
  coffins(k, g, R) { for (let i = 0; i < 3; i++) k.at((i % 2) * 0.15, i * 0.42, i === 2 ? 0.1 : 0, (R() - 0.5) * 0.2, () => { k.box(2, 0.4, 0.68, i % 2 ? '#4a3522' : WOOD, 0, 0.21, 0); k.box(2.06, 0.05, 0.74, '#6b4a2a', 0, 0.42, 0); k.box(0.7, 0.02, 0.07, '#a07a2c', 0.3, 0.455, 0); k.box(0.07, 0.02, 0.36, '#a07a2c', 0.45, 0.455, 0); }); },
  grave(k) { k.box(1, 0.02, 1.9, '#0b0806', 0, 0.02, 0.3); for (const s of [-1, 1]) k.box(0.12, 0.08, 1.95, '#3b2f22', s * 0.55, 0.03, 0.3); ball(k, 0.75, '#3b2f22', 1.25, 0, 0.3, 0.8, 0.6, 1.2, KIND.rough); k.cyl(0.03, 0.03, 1.2, 6, WOOD, 1.2, 0.85, 0.2, 0, 0, 0.25); k.box(0.26, 0.34, 0.04, '#8b9099', 1.35, 0.3, 0.2, 0, 0, 0.25); k.box(0.7, 0.9, 0.18, '#6f6d66', 0, 0.45, -0.85, -0.08); k.cyl(0.35, 0.35, 0.18, 12, '#6f6d66', 0, 0.9, -0.88, Math.PI / 2 - 0.08); },
  coil(k) { for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(0.34 - i * 0.02, 0.055, 6, 18), '#b29a64', 0, 0.06 + i * 0.09, 0, Math.PI / 2); k.box(0.06, 0.05, 0.8, '#b29a64', 0.4, 0.03, 0.4, 0, 0.4); },
  notices(k, g, R) { for (const s of [-1, 1]) k.box(0.12, 2, 0.12, DARKWOOD, s * 0.85, 1, 0); k.box(1.7, 1.05, 0.08, WOOD, 0, 1.35, 0); k.box(2, 0.08, 0.4, '#4a3326', 0, 2.03, 0.05, 0.25); for (let i = 0; i < 5; i++) { const x = -0.6 + (i % 3) * 0.58, y = 1.62 - (i > 2) * 0.46; k.box(0.36, 0.42, 0.012, '#cfc09a', x, y, 0.05, 0, 0, (R() - 0.5) * 0.2); for (let j = 0; j < 3; j++) k.box(0.22, 0.02, 0.006, '#3a2a1a', x, y + 0.1 - j * 0.08, 0.062); } },
  stocks(k) { for (const s of [-1, 1]) k.box(0.16, 1.5, 0.16, DARKWOOD, s * 0.85, 0.75, 0); k.box(1.7, 0.5, 0.12, WOOD, 0, 1.15, 0); k.cyl(0.17, 0.17, 0.13, 12, '#0b0806', 0, 1.17, 0, Math.PI / 2); for (const s of [-1, 1]) k.cyl(0.08, 0.08, 0.13, 10, '#0b0806', s * 0.45, 1.17, 0, Math.PI / 2); k.box(2, 0.12, 0.9, '#4a3522', 0, 0.06, 0); skull(k, 0, 1.02, 0.12, 0.95); for (const s of [-1, 1]) k.cyl(0.025, 0.025, 0.3, 6, BONE, s * 0.45, 1.05, 0.12, 0.5); },
  planter(k, g, R) { k.box(1.3, 0.34, 0.42, WOOD, 0, 0.17, 0); for (let i = 0; i < 8; i++) { const x = -0.52 + i * 0.15; k.box(0.1, 0.22, 0.05, '#4f6a2a', x, 0.42, (i % 2) * 0.14 - 0.07, 0, i, 0.2); ball(k, 0.06, pick2(R, ['#c23b2a', '#d8b43a', '#c27aa0', '#e4dcc6']), x, 0.55 + R() * 0.08, (i % 2) * 0.14 - 0.07, 1, 0.8, 1, KIND.plain); } },
  laundry(k, g, R) { for (const s of [-1, 1]) k.cyl(0.05, 0.06, 2.1, 6, DARKWOOD, s * 1.5, 1.05, 0); k.cyl(0.012, 0.012, 3, 5, '#b5a688', 0, 1.95, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) { const h = 0.6 + R() * 0.5; k.box(0.5, h, 0.03, pick2(R, ['#b8ac92', '#7c1f1f', '#4a5f7a', '#9a8a4a', '#d2c8b0']), -1.05 + i * 0.68, 1.93 - h / 2, 0.02, 0.05 + R() * 0.1); } },
  fish(k, g, R) { k.box(1.7, 0.1, 0.9, WOOD, 0, 0.72, 0, 0.22); for (const s of [-1, 1]) k.box(0.1, 0.7, 0.7, DARKWOOD, s * 0.7, 0.35, 0); for (let i = 0; i < 7; i++) { const x = -0.65 + i * 0.21; ball(k, 0.08, pick2(R, ['#8fa0a6', '#7a8c94', '#a58a80']), x, 0.82, 0, 0.8, 0.6, 3.2, KIND.plain); } },
  tub(k) { k.cyl(0.55, 0.5, 0.5, 16, WOOD, 0, 0.25, 0); k.cyl(0.57, 0.57, 0.05, 16, IRON, 0, 0.4, 0); k.cyl(0.5, 0.5, 0.02, 16, '#4a1a16', 0, 0.48, 0); ball(k, 0.16, '#b8ac92', 0.1, 0.5, 0, 1.6, 0.5, 1); },
  ladder(k) { for (const s of [-1, 1]) k.box(0.07, 3, 0.07, WOOD, s * 0.26, 1.45, 0, -0.22); for (let i = 0; i < 7; i++) k.box(0.52, 0.05, 0.05, '#6b4a2a', 0, 0.3 + i * 0.38, 0.26 - i * 0.085); },
  rack(k, g, R) { for (const s of [-1, 1]) k.box(0.1, 1.2, 0.1, DARKWOOD, s * 0.85, 0.6, 0); for (const y of [0.3, 1.05]) k.box(1.8, 0.09, 0.1, WOOD, 0, y, 0.02); for (let i = 0; i < 6; i++) { const x = -0.65 + i * 0.26, h = 1.6 + R() * 0.5; if (i % 3 === 2) { k.box(0.08, 0.95, 0.03, '#b9c0ca', x, 0.75, 0.1, -0.12); k.box(0.26, 0.05, 0.06, '#a07a2c', x, 1.24, 0.05); } else { k.cyl(0.02, 0.024, h, 6, '#6b4a2a', x, h / 2, 0.1, -0.12); k.add(new THREE.ConeGeometry(0.06, 0.26, 5), '#8b9099', x, h + 0.08, 0); } } },
  shields(k, g, R) { for (let i = 0; i < 3; i++) { const c = pick2(R, ['#7a1c1c', '#27406b', '#a07a2c', '#4b2a5a']); k.cyl(0.36, 0.36, 0.05, 16, IRON, (i - 1) * 0.6, 0.36, i * 0.06, Math.PI / 2 - 0.3); k.cyl(0.32, 0.32, 0.06, 16, c, (i - 1) * 0.6, 0.36, i * 0.06 + 0.01, Math.PI / 2 - 0.3); ball(k, 0.09, '#a07a2c', (i - 1) * 0.6, 0.37, i * 0.06 + 0.04, 1, 1, 0.6, KIND.iron); } },
  anvil(k) { k.cyl(0.3, 0.34, 0.5, 10, '#4a3522', 0, 0.25, 0); k.box(0.6, 0.16, 0.24, IRON, 0, 0.68, 0); k.box(0.3, 0.14, 0.18, IRON, 0, 0.55, 0); k.add(new THREE.ConeGeometry(0.1, 0.34, 8), IRON, 0.44, 0.68, 0, 0, 0, -Math.PI / 2); k.box(0.05, 0.05, 0.5, WOOD, -0.05, 0.79, 0.1, 0, 0.6); k.box(0.12, 0.12, 0.22, '#55585f', -0.2, 0.82, -0.08, 0, 0.6); },
  forge(k, g) { k.box(1.6, 0.8, 0.9, '#55524d', 0, 0.4, 0); k.box(1.3, 0.08, 0.6, '#0b0806', 0, 0.82, 0); for (let i = 0; i < 14; i++) g.add(new THREE.IcosahedronGeometry(0.08, 0), i % 3 ? '#ff5a14' : '#7a1c06', Math.cos(i * 2.4) * 0.036 * i, 0.88, Math.sin(i * 2.4) * 0.016 * i); k.box(0.06, 0.04, 0.9, '#8b9099', 0.3, 0.92, 0.3, -0.1); },
  books(k, g, R) { for (let i = 0; i < 7; i++) k.box(0.42 - R() * 0.1, 0.09, 0.3, pick2(R, ['#5a1a1c', '#2c3a30', '#3a2c50', '#6b5430']), i > 3 ? 0.5 : 0, 0.05 + (i > 3 ? i - 4 : i) * 0.1, 0, 0, (R() - 0.5) * 0.8); k.box(0.4, 0.02, 0.3, '#cfc09a', -0.5, 0.02, 0.2, 0, 0.5); },
  candles(k, g, R) { for (let i = 0; i < 6; i++) candle(k, g, Math.cos(i * 2.4) * 0.1 * i, 0, Math.sin(i * 2.4) * 0.05 * i, 0.12 + R() * 0.3); k.cyl(0.55, 0.6, 0.015, 14, '#cfc09a', 0, 0.01, 0); },
  chest(k, g, R) { k.box(1, 0.45, 0.6, WOOD, 0, 0.24, 0); k.cyl(0.3, 0.3, 1, 12, '#6b4a2a', 0, 0.75, -0.42, 0, 0, Math.PI / 2); for (const s of [-1, 0, 1]) k.box(0.07, 0.47, 0.63, IRON, s * 0.42, 0.24, 0); for (let i = 0; i < 16; i++) k.cyl(0.055, 0.055, 0.02, 9, '#d6a02c', (R() - 0.5) * (i < 9 ? 0.8 : 1.8), i < 9 ? 0.48 + R() * 0.05 : 0.015, i < 9 ? (R() - 0.5) * 0.4 : 0.45 + R() * 0.4, R() * 0.4); },
  column(k, g, R) { k.box(0.9, 0.24, 0.9, STONE, 0, 0.12, 0); k.cyl(0.33, 0.36, 0.7 + R() * 0.4, 12, '#7d7a74', 0, 0.6, 0); k.cyl(0.33, 0.33, 1.3, 12, '#7d7a74', 1.2, 0.33, 0.1, 0, 0.3, Math.PI / 2); },
  weights(k) { k.at(-0.4, 0, 0, 0, () => crate(k, 0, 0, 0, 0.7, 0.1)); for (let i = 0; i < 7; i++) ball(k, 0.17, '#4a4a50', 0.45 + (i % 3) * 0.35 - (i > 2) * 0.35 * 0.5 * (i < 5), 0.17 + (i > 2) * 0.27 * (i < 5), i > 4 ? 0.33 : 0, 1, 1, 1, KIND.rough); },
  telescope(k) { for (let i = 0; i < 3; i++) k.cyl(0.03, 0.04, 1.3, 6, DARKWOOD, Math.cos(i * 2.1) * 0.28, 0.62, Math.sin(i * 2.1) * 0.28, Math.sin(i * 2.1) * -0.45, 0, Math.cos(i * 2.1) * 0.45); k.cyl(0.09, 0.13, 1.3, 12, '#a07a2c', 0, 1.35, 0, 0, 0, -1.1); },
  tent(k, g, R) { const c = pick2(R, ['#7c1f1f', '#4a5f3a', '#5a4a2c']); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(0.5, 0.04, 1.8, i % 2 ? '#b8ac92' : c, -0.75 + i * 0.5, 0.75, s * 0.58, s * 0.92); k.cyl(0.04, 0.04, 2.2, 6, DARKWOOD, 0, 1.45, 0, 0, 0, Math.PI / 2); },
  dung(k, g, R) { ball(k, 0.8, '#3b2f1c', 0, 0, 0, 1.1, 0.55, 0.8, KIND.thatch); for (let i = 0; i < 12; i++) k.box(0.5, 0.025, 0.035, STRAW, (R() - 0.5) * 1.4, 0.25 + R() * 0.2, (R() - 0.5) * 0.9, R() - 0.5, R() * 3, R() - 0.5); k.cyl(0.025, 0.025, 1.4, 6, WOOD, 0.3, 0.95, 0, 0, 0, 0.3); for (const s of [-1, 0, 1]) k.box(0.02, 0.3, 0.02, IRON, 0.52 + s * 0.08, 0.3, 0, 0, 0, 0.3); },
};
const pick2 = (R, a) => a[(R() * a.length) | 0];

// Things that break. hp: light sword hits. bits: what it leaves behind.
const RIBS = () => { const g = new THREE.SphereGeometry(0.4, 20, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 0.88 + 0.12 * Math.abs(Math.cos(a * 4)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.78, p.getZ(i) * k); } g.computeVertexNormals(); g.userData = { kind: KIND.plain }; return g; };
const SMASH = {
  crate: { r: 0.5, hp: 2, bits: ['#6b4a2a', '#472f19'], make: (k) => { crate(k, 0, 0, 0, 0.85, 0.1); k.box(0.12, 0.8, 0.03, '#472f19', 0, 0.42, 0.44, 0, 0.1, 0.7); } },
  barrel: { r: 0.46, hp: 2, bits: ['#5d3d22', '#5d3d22', '#2b2b2e'], make: (k) => { barrel(k, 0, 0); k.cyl(0.35, 0.35, 0.03, 12, '#8a6b42', 0, 1.0, 0); } },
  pot: { r: 0.36, hp: 1, clay: true, bits: ['#9a5232', '#7d3f26'], make: (k) => { const g = new THREE.LatheGeometry([[0.01, 0], [0.2, 0], [0.34, 0.24], [0.36, 0.42], [0.2, 0.68], [0.17, 0.76], [0.24, 0.84], [0.19, 0.84], [0.13, 0.76]].map((q) => new THREE.Vector2(...q)), 18); g.userData = { kind: KIND.plain }; k.add(g, '#80472c'); k.cyl(0.365, 0.365, 0.05, 18, '#4a2416', 0, 0.42, 0); } },
  urn: { r: 0.38, hp: 1, clay: true, bits: ['#2f4a6b', '#c9a040', '#24374f'], make: (k) => { const g = new THREE.LatheGeometry([[0.01, 0], [0.2, 0], [0.14, 0.12], [0.34, 0.5], [0.33, 0.68], [0.15, 0.9], [0.25, 1.05], [0.2, 1.05], [0.1, 0.9]].map((q) => new THREE.Vector2(...q)), 18); g.userData = { kind: KIND.plain }; k.add(g, '#26405c'); for (const [r, y] of [[0.35, 0.6], [0.17, 0.9], [0.17, 0.1]]) k.cyl(r, r, 0.04, 18, '#c9a040', 0, y, 0); } },
  pumpkin: { r: 0.4, hp: 1, wet: true, bits: ['#c8641a', '#d9822a', '#e0c27a'], make: (k) => { k.add(RIBS(), '#c8641a', 0, 0.31, 0); k.cyl(0.04, 0.06, 0.18, 6, '#4f6a2a', 0.02, 0.66, 0, 0, 0, 0.3); k.box(0.3, 0.02, 0.24, '#5d7a33', 0.3, 0.05, 0.2, 0.1, 0.5, 0.2); } },
  dummy: { r: 0.36, hp: 3, bits: ['#a98e46', '#a98e46', '#5e4126'], make: (k) => { k.cyl(0.06, 0.08, 1.7, 7, DARKWOOD, 0, 0.85, 0); k.box(1.3, 0.09, 0.09, DARKWOOD, 0, 1.25, 0); ball(k, 0.3, STRAW, 0, 1.05, 0, 0.95, 1.25, 0.8, KIND.thatch); ball(k, 0.18, '#a08c62', 0, 1.62, 0); k.cyl(0.29, 0.29, 0.06, 12, '#5a2c22', 0, 0.95, 0); k.cyl(0.17, 0.17, 0.03, 12, '#b8ac92', 0, 1.15, 0.24, Math.PI / 2 - 0.1); k.cyl(0.08, 0.08, 0.04, 10, '#a81616', 0, 1.15, 0.245, Math.PI / 2 - 0.1); } },
  chair: { r: 0.36, hp: 1, bits: ['#4f341f', '#38261a', '#7a0d14'], make: (k) => { k.box(0.55, 0.08, 0.5, '#4f341f', 0, 0.48, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.07, z < 0 ? 1.25 : 0.48, 0.07, '#38261a', x * 0.24, z < 0 ? 0.62 : 0.24, z * 0.2); k.box(0.46, 0.5, 0.05, '#7a0d14', 0, 0.95, -0.2); k.box(0.55, 0.1, 0.08, '#4f341f', 0, 1.23, -0.2); } },
  bale: { r: 0.6, hp: 2, bits: ['#a98e46', '#8a7034', '#c2a24a'], make: (k) => { const g = new THREE.BoxGeometry(1.1, 0.7, 0.7); g.userData = { kind: KIND.thatch }; k.add(g, STRAW, 0, 0.35, 0); for (const s of [-1, 1]) k.box(0.05, 0.73, 0.73, '#6b4a2a', s * 0.28, 0.36, 0); } },
};

// ---------- the ground ----------
// Soft-edged patches of mud, moss and straw, so that no two stretches of road look alike. Blood lands on them too.
class Patches {
  constructor() { this.p = []; this.c = []; this.uv = []; this.i = []; this.glow = 1; }
  tint(color) { return new THREE.Color(color).multiplyScalar(this.glow); }
  disc(x, z, rx, rz, color, a, R) {
    const N = 22, M = 5, base = this.p.length / 3, c = this.tint(color), f = [R() * 6, R() * 6, R() * 6];
    for (let m = 0; m <= M; m++) for (let n = 0; n < N; n++) { const t = n / N * Math.PI * 2, k = m / M, e = 1 + 0.2 * Math.sin(t * 2 + f[0]) + 0.13 * Math.sin(t * 5 + f[1]) + 0.08 * Math.sin(t * 9 + f[2]), px = x + Math.cos(t) * rx * e * k, pz = z + Math.sin(t) * rz * e * k; this.p.push(px, 0, pz); this.uv.push(px / 4.6, pz / 4.6); this.c.push(c.r, c.g, c.b, a * (1 - k ** 3) * (0.8 + 0.2 * Math.sin(px * 3.1 + f[0]) * Math.sin(pz * 3.7 + f[1]))); }
    for (let m = 0; m < M; m++) for (let n = 0; n < N; n++) { const q = base + m * N + n, r = base + m * N + (n + 1) % N; this.i.push(q, r, q + N, r, r + N, q + N); }
  }
  // A long mark on the road: a rut, a gutter, a trail. path(x) gives z.
  trail(x0, x1, path, w, color, a, R) {
    const c = this.tint(color), base = this.p.length / 3, n = Math.ceil((x1 - x0) / 0.7), f = R() * 6;
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = path(x), k = a * (0.55 + 0.45 * Math.sin(x * 0.9 + f) * Math.sin(x * 0.37 + f * 2)) * Math.min(1, i / 4, (n - i) / 4); for (const [s, b] of [[-1, 0], [0, 1], [1, 0]]) { const q = z + s * w; this.p.push(x, 0, q); this.uv.push(x / 4.6, q / 4.6); this.c.push(c.r, c.g, c.b, Math.max(0, k * b)); } }
    for (let i = 0; i < n; i++) for (const s of [0, 1]) { const q = base + i * 3 + s; this.i.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
  }
  // A ring of paving stones set into the floor.
  paving(x, z, r0, r1, n, color, a, R) {
    for (let i = 0; i < n; i++) { if (R() < 0.07) continue; const c = this.tint(color).multiplyScalar(0.7 + R() * 0.6), base = this.p.length / 3, gap = 0.035 / r1; for (let j = 0; j <= 3; j++) { const t = (i + gap * n / 6.28 + (1 - 2 * gap * n / 6.28) * j / 3) / n * Math.PI * 2; for (const r of [r0 + 0.03, r1 - 0.03]) { const px = x + Math.cos(t) * r, pz = z + Math.sin(t) * r; this.p.push(px, 0, pz); this.uv.push(px / 4.6, pz / 4.6); this.c.push(c.r, c.g, c.b, a); } } for (let j = 0; j < 3; j++) { const q = base + j * 2; this.i.push(q, q + 2, q + 1, q + 2, q + 3, q + 1); } }
  }
  mesh(gore) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i);
    const m = ground('dirt', 1, { tile: 1, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); gore.ground.apply(m); const o = new THREE.Mesh(g, m); o.position.y = 0.006; o.receiveShadow = true; return o;
  }
}

// Grass bends in the wind, and out of the way of boots.
const FEET = { value: Array.from({ length: 4 }, () => new THREE.Vector2(1e4, 0)) };
function bending() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'bending';
  m.onBeforeCompile = (s) => { s.uniforms.uTide = TIDE; s.uniforms.uFeet = FEET; s.vertexShader = 'uniform float uTide; uniform vec2 uFeet[4];\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 o = instanceMatrix[3].xyz; float h = position.y * position.y * 2.2; vec2 w = vec2(sin(uTide * 1.7 + o.x * 0.4 + o.z * 0.3) + 0.4 * sin(uTide * 4.1 + o.x * 1.7), 0.3 * sin(uTide * 1.3 + o.z)) * 0.16; for (int i = 0; i < 4; i++) { vec2 d = o.xz - uFeet[i]; float l = length(d) + 0.001; w += d / l * smoothstep(1.0, 0.15, l) * 0.9; }
        vec3 v = vec3(w.x, 0.0, w.y) * h; transformed += vec3(dot(instanceMatrix[0].xyz, v), 0.0, dot(instanceMatrix[2].xyz, v)) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz); }`); };
  return m;
}
function tuftShape(flower) {
  const p = [], c = [], n = [], put = (x, y, z, k, col) => { p.push(x, y, z); n.push(0, 1, 0); c.push(...(col || [k, k, k])); }, B = flower ? 4 : 7;
  for (let i = 0; i < B; i++) { const a = i / B * 6.283 + (i % 2) * 0.4, l = 0.06 + (i % 3) * 0.05, h = 0.22 + (i * 7 % 5) * 0.05, w = 0.028, cx = Math.cos(a), cz = Math.sin(a), x0 = cx * 0.03, z0 = cz * 0.03, x1 = cx * l * 1.1, z1 = cz * l * 1.1, x2 = cx * l * 2.6, z2 = cz * l * 2.6; const L = [x0 - cz * w, 0, z0 + cx * w], Q = [x0 + cz * w, 0, z0 - cx * w], ML = [x1 - cz * w * 0.8, h * 0.6, z1 + cx * w * 0.8], MR = [x1 + cz * w * 0.8, h * 0.6, z1 - cx * w * 0.8]; for (const [v, k] of [[L, 0.4], [Q, 0.4], [MR, 0.85], [L, 0.4], [MR, 0.85], [ML, 0.85], [ML, 0.85], [MR, 0.85], [[x2, h, z2], 1.25]]) put(...v, k); }
  if (flower) for (const [fx, fy, fz] of [[0.05, 0.38, 0.02], [-0.09, 0.3, 0.06], [0.02, 0.33, -0.1]]) for (let i = 0; i < 5; i++) { const a = i * 1.257, b = a + 1.257; put(fx, fy, fz, 1, [2.2, 1.7, 0.4]); put(fx + Math.cos(a) * 0.055, fy + 0.02, fz + Math.sin(a) * 0.055, 1, [3, 3, 3]); put(fx + Math.cos(b) * 0.055, fy + 0.02, fz + Math.sin(b) * 0.055, 1, [3, 3, 3]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}

// ---------- the air ----------
// Leaves, ash, embers, fireflies or dust, always around the camera. All the moving is done by the graphics card.
const AIR = {
  leaf: { n: 60, color: 0x9a5a22, vel: [1.1, -0.55, 0.25], size: 0.13, wob: 0.9 }, ash: { n: 130, color: 0x8f8a88, vel: [0.7, -0.3, 0.2], size: 0.045, wob: 0.5 }, dust: { n: 90, color: 0xffd9a0, vel: [0.08, 0.04, 0.03], size: 0.035, wob: 0.4, glow: 0.35 },
  ember: { n: 80, color: 0xff6a1c, vel: [1.3, 0.7, 0.1], size: 0.05, wob: 0.7, glow: 2.4 }, fly: { n: 46, color: 0xc8f060, vel: [0.05, 0.02, 0.04], size: 0.075, wob: 1.6, glow: 1.8, blink: 1, low: 2.2 },
};
function air(kind) {
  const A = AIR[kind], seed = new Float32Array(A.n * 3).map(() => Math.random()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: A.glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uTide: TIDE, uAt: { value: new THREE.Vector2() }, uColor: { value: new THREE.Color(A.color).multiplyScalar(A.glow || 0.8) }, uVel: { value: new THREE.Vector3(...A.vel) }, uK: { value: new THREE.Vector4(A.size, A.wob, A.blink || 0, A.low || 9) }, uTall: { value: 700 } },
    vertexShader: `uniform float uTide, uTall; uniform vec2 uAt; uniform vec3 uVel; uniform vec4 uK; varying float vA; varying float vS;
      void main() { vec3 box = vec3(44.0, uK.w, 26.0), c = vec3(uAt.x - 22.0, 0.05, uAt.y - 15.0), s = position; float r = fract(s.x * 57.0 + s.y * 31.0); vec3 p = s * box + uVel * uTide * (0.6 + r * 0.8) + uK.y * vec3(sin(uTide * (0.5 + r) + s.y * 40.0), 0.4 * sin(uTide * (0.7 + s.x) + s.z * 30.0), cos(uTide * (0.4 + s.y) + s.x * 50.0));
        p = mod(p - c, box); vA = smoothstep(0.0, 0.5, p.y) * smoothstep(box.y, box.y * 0.75, p.y) * mix(1.0, smoothstep(0.1, 0.9, sin(uTide * (0.7 + r) + r * 60.0)), uK.z); vS = uTide * (1.5 + r * 2.0) + r * 50.0; vec4 v = viewMatrix * vec4(p + c, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = uK.x * (0.6 + r * 0.9) * uTall * projectionMatrix[1][1] * 0.5 / -v.z; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA, vS; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; ${kind === 'leaf' ? 'float a = vS, c = cos(a), s = sin(a); q = mat2(c, -s, s, c) * q; q.y *= 1.2 + 1.6 * abs(sin(vS * 0.7)); float f = step(length(vec2(q.x, q.y * 1.7)), 0.85 - q.x * 0.2);' : 'float f = smoothstep(1.0, 0.15, length(q));'} if (f * vA < 0.01) discard; gl_FragColor = vec4(uColor * (0.75 + 0.25 * sin(vS)), f * vA * 0.9); }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; o.onBeforeRender = (r, _s, _c, _g, mat) => { mat.uniforms.uTall.value = r.getRenderTarget()?.height || r.domElement.height; mat.uniformsNeedUpdate = true; }; return o;
}

// Mist lying on the ground. Flat, so it never shows a hard edge where it meets the floor.
function haze(list) {
  const p = [], q = [], idx = []; list.forEach(([x, z, s], i) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x + a * s * 1.5, 0.55 + (i % 3) * 0.12, z + b * s); q.push(a, b, i); } const o = i * 4; idx.push(o, o + 2, o + 1, o, o + 3, o + 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTide: TIDE }, vertexShader: 'attribute vec3 aAt; uniform float uTide; varying vec3 vAt; void main() { vAt = aAt; vec3 p = position; p.x += sin(uTide * 0.11 + aAt.z * 2.0) * 1.6; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: 'uniform float uTide; varying vec3 vAt; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); } void main() { vec2 q = vAt.xy * 1.7 + vAt.z * 7.3 + vec2(uTide * 0.07, 0.0); float k = n(q) * 0.6 + n(q * 2.4 + 3.0) * 0.4, a = smoothstep(1.0, 0.0, length(vAt.xy) + (k - 0.5) * 0.7) * k * 0.42; gl_FragColor = vec4(vec3(0.17, 0.2, 0.26), a); }' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; return o;
}

const HIDE = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3();
const std = surface(), lit = shining(); let grassMat;

// On a slow computer the grass, litter and drifting leaves are the first scenery to go.
let plain = false; export const setPlain = (on) => { plain = on; };

export class Dressing {
  // put(x, z, turn, fn) adds shapes to the level's own meshes, so that still things cost almost nothing to draw.
  constructor(level, gore, R, put) {
    Object.assign(this, { level, gore, R, put, tufts: [], blooms: [], bits: [], stones: [], smash: [], lamps: [], hives: [], drops: [], bows: [], birds: [], mists: [], junk: [], pools: [], patches: new Patches(), air: [], told: Dressing.told ??= new Set(), t: 0 }); level.pyres ??= []; this.group = new THREE.Group(); level.group.add(this.group);
  }
  // --- still things ---
  prop(name, x, z, ry = 0, r = 0) { this.put(x, z, ry, (k, g) => PROPS[name](k, g || k, this.R)); if (r) this.level.obstacles.push({ x, z, r }); }
  // A row of odds and ends along the edge of the street, where nobody fights. busy: x positions already taken.
  row(x0, x1, z, names, gap, busy = []) { const R = this.R; let last = ''; for (let x = x0 + R() * gap; x < x1; x += gap * (0.75 + R() * 0.6)) { if (busy.some((b) => Math.abs(b - x) < 1.5)) continue; const n = pick2(R, names.filter((q) => q !== last)); last = n; this.prop(n, x, z + (R() - 0.5) * 0.3, (R() - 0.5) * 0.5); } }
  patch(x, z, rx, rz, color, a = 0.8) { this.patches.disc(x, z, rx, rz, color, a, this.R); }
  trail(x0, x1, path, w, color, a = 0.7) { this.patches.trail(x0, x1, path, w, color, a, this.R); }
  // A round pattern of stone, like a compass laid in the floor.
  floor(x, z, r, colors, a = 0.8) { let q = r * 0.18; for (let i = 0; q < r; i++) { const w = r * (i % 2 ? 0.1 : 0.17); this.patches.paving(x, z, q, Math.min(r, q + w), Math.max(6, Math.round(q * 6.28 / (i % 2 ? 0.55 : 1.1))), colors[i % colors.length], a, this.R); q += w; } }
  // want(x, z) is how likely grass is to grow there, from 0 to 1.
  grass(n, [x0, x1, z0, z1], want, colors, blooms = 0) { const R = this.R; for (let i = 0; i < n; i++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (R() > want(x, z)) continue; (R() < blooms ? this.blooms : this.tufts).push([x, z, 0.8 + R() * 0.9, R() * 6.28, pick2(R, colors)]); } }
  // Flat scraps: leaves, straw, paper. long: how stretched they are.
  litter(n, [x0, x1, z0, z1], colors, size = 0.1, long = 1) { const R = this.R; for (let i = 0; i < n; i++) { const s = size * (0.6 + R() * 0.8); this.bits.push([x0 + R() * (x1 - x0), z0 + R() * (z1 - z0), s * long, s, R() * 6.28, pick2(R, colors)]); } }
  heap(x, z, r, n, colors, size, long) { const R = this.R; for (let i = 0; i < n; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * r, s = size * (0.6 + R() * 0.8); this.bits.push([x + Math.cos(a) * d, z + Math.sin(a) * d * 0.8, s * long, s, R() * 6.28, pick2(R, colors)]); } }
  pebbles(n, [x0, x1, z0, z1], colors, size = 0.09) { const R = this.R; for (let i = 0; i < n; i++) this.stones.push([x0 + R() * (x1 - x0), z0 + R() * (z1 - z0), size * (0.5 + R()), R() * 6, pick2(R, colors)]); }
  crows(list) { for (const [x, y, z] of list) this.birds.push({ x, y, z, home: [x, y, z], yaw: rand(-1.5, 1.5), t: rand(4), up: 0, vx: 0, vz: 0 }); }

  // --- things to hit ---
  // list: [kind, x, z] each.
  breaks(list) {
    for (const [kind, x, z] of list) {
      const K = SMASH[kind], stop = { x, z, r: K.r }, o = { prop: true, kind, K, x, z, r: K.r, hp: K.hp, broken: false, yaw: this.R() * 6.28, s: 0.92 + this.R() * 0.16, wob: 0, grow: 1, stop };
      o.hit = (dmg, g) => { o.hp -= dmg; o.wob = 1; if (o.hp <= 0) this.wreck(o, g); else g.sound.play('step', { vol: 0.45, rate: 2.1, x: o.x }); }; this.smash.push(o); this.level.obstacles.push(stop); this.level.breakables.push(o);
    }
  }
  wreck(o, g, loot = true) {
    o.broken = o.stop.off = true; this.place(o); const p = g.players.filter((q) => !q.down).sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z))[0], a = p ? Math.atan2(o.x - p.x, o.z - p.z) : 0; this.burst(o.x, 0.45, o.z, o.K.bits, 13, Math.sin(a) * 2.6, Math.cos(a) * 2.6, o.K.clay || o.K.wet ? 0.6 : 1);
    if (o.K.clay) { g.sound.hiss(7000, 2600, 0.13, 0.32, 3, 'bandpass'); g.sound.tone(rand(1500, 2100), 900, 0.06, 0.07, 'triangle'); } else if (o.K.wet) g.sound.squelch(0.8); else { g.sound.hiss(1900, 260, 0.16, 0.5, 2, 'bandpass'); g.sound.play('step', { vol: 0.5, rate: 1.7, x: o.x }); } g.shake = Math.min(1, g.shake + 0.07);
    if (!loot || g.crateLoot?.(o.x, o.z)) return; const l = Math.random(); if (l < 0.15) g.drop('leg', o.x, o.z); else if (l < 0.2) g.drop('cheese', o.x, o.z); else if (l < 0.28 && ['fight', 'story'].includes(g.phase)) { g.spawn('baby', null, { x: o.x, z: o.z }); this.tell(g, 'inside', 'Some of them have rats in.'); }
  }
  // Oil lamps: knock one over and it burns whatever is standing there.
  lamp(x, z) {
    if (!Dressing.lampGeo) { const k = new Kit(), g = new Kit(); k.cyl(0.06, 0.09, 2.3, 8, IRON, 0, 1.15, 0); k.cyl(0.2, 0.26, 0.16, 10, IRON, 0, 0.08, 0); k.cyl(0.2, 0.14, 0.07, 8, IRON, 0, 2.33, 0); k.add(new THREE.ConeGeometry(0.26, 0.24, 8), IRON, 0, 2.86, 0); for (let i = 0; i < 4; i++) k.cyl(0.015, 0.015, 0.4, 5, IRON, Math.cos(i * 1.57 + 0.78) * 0.17, 2.55, Math.sin(i * 1.57 + 0.78) * 0.17); k.cyl(0.07, 0.07, 0.12, 8, '#a07a2c', 0, 1.3, 0); g.cyl(0.11, 0.13, 0.3, 8, '#ffb347', 0, 2.53, 0); Dressing.lampGeo = [k.mesh(std).geometry, g.mesh(lit).geometry]; }
    const mesh = new THREE.Group(), a = new THREE.Mesh(Dressing.lampGeo[0], std), b = new THREE.Mesh(Dressing.lampGeo[1], lit); a.castShadow = true; mesh.add(a, b); mesh.position.set(x, 0, z); mesh.rotation.order = 'YXZ'; this.group.add(mesh);
    const fire = { x, y: 2.36, z, s: 0.34, lz: 0.5 }, stop = { x, z, r: 0.25 }, o = { prop: true, x, z, r: 0.35, hp: 2, broken: false, mesh, glow: b, fire, stop, fall: 0, hit: (dmg, g) => { o.hp -= dmg; o.wob = 1; g.sound.clang(x); if (o.hp > 0) return; o.broken = stop.off = true; const p = g.players.filter((q) => !q.down).sort((q, r) => Math.hypot(q.x - x, q.z - z) - Math.hypot(r.x - x, r.z - z))[0]; o.dir = p ? Math.atan2(x - p.x, z - p.z) : 0; o.fall = 0.001; } };
    this.lamps.push(o); this.level.fires.push(fire); this.level.obstacles.push(stop); this.level.breakables.push(o);
  }
  // Beehives. The bees are on nobody's side, but there are more rats.
  hive(x, z) {
    const k = new Kit(); k.box(0.9, 0.08, 0.7, WOOD, 0, 0.42, 0); for (const s of [-1, 1]) k.box(0.08, 0.4, 0.6, DARKWOOD, s * 0.35, 0.2, 0); for (let i = 0; i < 6; i++) { const r = 0.34 * Math.sqrt(1 - (i / 6.4) ** 2); k.add(new THREE.TorusGeometry(r, 0.075, 7, 16), i % 2 ? STRAW : '#93804f', 0, 0.52 + i * 0.11, 0, Math.PI / 2); k.cyl(r, r, 0.11, 14, '#8a7034', 0, 0.52 + i * 0.11, 0); } k.cyl(0.07, 0.07, 0.04, 9, '#0b0806', 0, 0.6, 0.4, Math.PI / 2);
    const mesh = k.mesh(std); mesh.position.set(x, 0, z); this.group.add(mesh); const stop = { x, z, r: 0.45 }, o = { prop: true, x, z, r: 0.5, broken: false, mesh, stop, swarm: null, hit: (_, g) => { o.broken = stop.off = true; mesh.visible = false; this.burst(x, 0.7, z, [STRAW, '#8a7034', '#d6a02c'], 14, 0, 0, 0.8); g.sound.play('step', { rate: 1.8, x }); o.swarm = { x, y: 0.9, z, t: 9, bite: 0.6 }; g.hud.toast(pick(['The bees have picked a side.', 'Bees. Very cross ones.', 'The rats have met the neighbours.']), '#ffd98a'); } }; this.hives.push(o); this.level.obstacles.push(stop); this.level.breakables.push(o);
  }
  // An iron chandelier over (x, z), held up by a rope tied off at (rx, rz).
  chandelier(x, z, rx, rz) {
    const k = new Kit(), Y = 5.4; k.add(new THREE.TorusGeometry(1.25, 0.07, 7, 28), IRON, 0, 0, 0, Math.PI / 2); k.add(new THREE.TorusGeometry(0.6, 0.05, 7, 20), IRON, 0, 0.35, 0, Math.PI / 2); for (let i = 0; i < 4; i++) k.box(2.4, 0.06, 0.06, IRON, 0, 0, 0, 0, i * Math.PI / 4, 0); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.cyl(0.05, 0.05, 0.22, 7, '#d8cdb2', Math.cos(a) * 1.25, 0.16, Math.sin(a) * 1.25); k.cyl(0.11, 0.07, 0.04, 9, IRON, Math.cos(a) * 1.25, 0.05, Math.sin(a) * 1.25); if (i % 2) k.cyl(0.018, 0.018, 1.7, 5, IRON, Math.cos(a) * 0.62, 0.65, Math.sin(a) * 0.62, -Math.sin(a) * 0.76, 0, Math.cos(a) * 0.76); }
    const mesh = k.mesh(std); mesh.position.set(x, Y, z); this.group.add(mesh);
    const link = (a, b, r = 0.035) => { const q = new Kit(), A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())), c = A.clone().add(B).multiplyScalar(0.5); q.cyl(r, r, d.length(), 6, '#b29a64', c.x, c.y, c.z, e.x, e.y, e.z); return q; };
    const rk = link([rx, 1, rz], [rx, 9, rz - 0.9]); for (let i = 0; i < 4; i++) rk.add(new THREE.TorusGeometry(0.15, 0.045, 6, 12), '#b29a64', rx, 0.85 + i * 0.08, rz, Math.PI / 2); const rope = rk.mesh(std), chain = link([0, 1.2, 0], [0, 7, 0], 0.03).mesh(std); chain.position.copy(mesh.position); this.group.add(rope, chain); this.put(rx, rz, 0, (q) => { q.cyl(0.13, 0.18, 1.25, 8, DARKWOOD, 0, 0.62, 0); q.box(0.5, 0.1, 0.1, IRON, 0, 1.18, 0); });
    const flames = Array.from({ length: 8 }, (_, i) => ({ x: x + Math.cos(i * Math.PI / 4) * 1.25, dy: 0.26, z: z + Math.sin(i * Math.PI / 4) * 1.25, y: Y, s: 0.2 }));
    const o = { prop: true, x: rx, z: rz, r: 0.5, hp: 2, broken: false, Y, mesh, chain, rope, flames, at: { x, z }, y: Y, v: 0, state: 'up', hit: (dmg, g) => { o.hp -= dmg; g.sound.play('claw', { vol: 0.35, x: rx }); if (o.hp > 0) return; o.broken = true; o.state = 'fall'; o.v = 0; rope.visible = chain.visible = false; g.ring(x, z, 2.7, 0.55, 0xff3018); g.sound.twang(rx); } }; this.drops.push(o); this.level.obstacles.push({ x: rx, z: rz, r: 0.25 }); this.level.breakables.push(o);
  }
  // A crossbow the size of a cart. It aims itself at the nearest rat, and fires when somebody thumps it.
  ballista(x, z) {
    const k = new Kit(), b = new Kit(); k.box(1.5, 0.16, 0.2, DARKWOOD, 0, 0.1, 0); k.box(0.2, 0.16, 1.5, DARKWOOD, 0, 0.12, 0); k.cyl(0.12, 0.2, 0.8, 9, WOOD, 0, 0.5, 0); for (let i = 0; i < 4; i++) k.box(0.09, 0.85, 0.09, DARKWOOD, Math.cos(i * 1.57) * 0.3, 0.42, Math.sin(i * 1.57) * 0.3, Math.sin(i * 1.57) * -0.6, 0, Math.cos(i * 1.57) * 0.6);
    b.box(0.24, 0.18, 2.1, WOOD, 0, 1, 0); b.box(0.1, 0.06, 2.1, IRON, 0, 1.1, 0); for (const s of [-1, 1]) { b.box(1.05, 0.13, 0.14, '#6b4a2a', s * 0.55, 1.05, 0.72, 0, s * 0.32); b.cyl(0.12, 0.12, 0.34, 9, '#b29a64', s * 0.16, 1.05, 0.88); b.cyl(0.17, 0.17, 0.08, 12, IRON, s * 0.2, 1, -0.8, 0, 0, Math.PI / 2); }
    const strung = new Kit(), loose = new Kit(), dart = new Kit(); for (const s of [-1, 1]) { strung.box(1.45, 0.03, 0.03, '#d8cdb2', s * 0.5, 1.1, 0.02, 0, -s * 0.72); loose.box(1.05, 0.03, 0.03, '#d8cdb2', s * 0.5, 1.1, 0.5); } dart.cyl(0.045, 0.045, 1.7, 8, '#a0835a', 0, 1.18, 0.35, Math.PI / 2); dart.add(new THREE.ConeGeometry(0.12, 0.42, 6), '#8b9099', 0, 1.18, 1.36, Math.PI / 2); for (const a of [0, 1.57]) dart.box(0.34, 0.02, 0.34, '#b01818', 0, 1.18, -0.4, 0, 0, a);
    const top = new THREE.Group(), [B, s1, s2, d] = [b, strung, loose, dart].map((q) => q.mesh(std)); top.add(B, s1, s2, d); const mesh = new THREE.Group(); mesh.add(k.mesh(std), top); mesh.position.set(x, 0, z); this.group.add(mesh); const shot = dart.mesh(std); shot.visible = false; this.group.add(shot); this.level.obstacles.push({ x, z, r: 0.8 });
    const o = { prop: true, x, z, r: 0.95, broken: false, wait: 0, top, s1, s2, d, shot, yaw: Math.PI / 2, hit: (_, g) => { o.broken = true; o.wait = 9; o.fly = { x, z, dx: Math.sin(o.yaw), dz: Math.cos(o.yaw), yaw: o.yaw, t: 0, hits: new Set() }; g.sound.twang(x); g.sound.boom(); g.shake = Math.min(1, g.shake + 0.45); } }; this.bows.push(o); this.level.breakables.push(o);
  }
  tell(g, key, text) { if (this.told.has(key)) return; this.told.add(key); g.hud.toast(text, '#ffd98a'); }

  // Builds everything that was asked for. Call it once, last.
  done(air_ = []) {
    const G = this.group, fine = this.fine = new THREE.Group(); G.add(fine); const inst = (geo, mat, list, set, shadow, split = 6) => { // split by distance, so that only what is near the camera is drawn
      if (!list.length) return; const xs = list.map((q) => q[0]), lo = Math.min(...xs), w = (Math.max(...xs) - lo) / split + 0.01; for (let s = 0; s < split; s++) { const part = list.filter((q) => Math.floor((q[0] - lo) / w) === s); if (!part.length) continue; const m = new THREE.InstancedMesh(geo, mat, part.length); part.forEach((q, i) => { set(q); m.setMatrixAt(i, M); m.setColorAt(i, C.set(q.at(-1))); }); m.receiveShadow = true; m.castShadow = shadow; fine.add(m); }
    }, C = new THREE.Color();
    if (this.patches.i.length) G.add(this.patches.mesh(this.gore));
    grassMat ??= bending(); const tuft = ([x, z, s, a]) => M.compose(V.set(x, 0, z), Q.setFromEuler(E.set(0, a, 0)), S.set(s, s, s)); inst(tuftShape(false), grassMat, this.tufts, tuft, false); inst(tuftShape(true), grassMat, this.blooms, tuft, false);
    const flat = new THREE.BufferGeometry(); flat.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.35, -0.5, 0, 0.35, 0.5, 0, 0.35, 0.5, 0, -0.35, 0, 0.12, 0], 3)); flat.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); flat.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]);
    inst(flat, new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }), this.bits, ([x, z, l, w, a]) => M.compose(V.set(x, 0.014, z), Q.setFromEuler(E.set(0, a, 0)), S.set(l, w, w)), false);
    inst(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), this.stones, ([x, z, s, a]) => M.compose(V.set(x, s * 0.25, z), Q.setFromEuler(E.set(a, a * 2, 0)), S.set(s, s * 0.6, s * 0.8)), false);
    this.kinds = {}; for (const kind of new Set(this.smash.map((o) => o.kind))) { const list = this.smash.filter((o) => o.kind === kind), k = new Kit(); SMASH[kind].make(k); const m = new THREE.InstancedMesh(k.mesh(std).geometry, std, list.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; list.forEach((o, i) => { o.i = i; o.mesh = m; this.place(o); }); G.add(m); }
    const chip = new THREE.BoxGeometry(0.34, 0.05, 0.11); this.junkMesh = new THREE.InstancedMesh(chip, new THREE.MeshStandardMaterial({ roughness: 0.85 }), 130); this.junkMesh.castShadow = true; this.junkMesh.frustumCulled = false; for (let i = 0; i < 130; i++) { this.junkMesh.setMatrixAt(i, HIDE); this.junkMesh.setColorAt(i, C.set(0xffffff)); } this.junkMesh.count = 0; G.add(this.junkMesh);
    if (this.hives.length) { this.bees = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 6, 5).scale(1, 0.8, 1.4), new THREE.MeshBasicMaterial({ color: 0xe0a020 }), 60); this.bees.frustumCulled = false; this.bees.count = 0; G.add(this.bees); }
    if (this.birds.length) this.flock();
    if (this.mists.length) { this.fogs = haze(this.mists); G.add(this.fogs); }
    for (const kind of air_) { const a = air(kind); this.air.push(a); fine.add(a); } this.reset(); return this;
  }
  place(o) { const w = o.wob > 0 ? Math.sin(o.wob * 22) * o.wob * 0.16 : 0, s = o.broken ? 0 : o.s * o.grow; M.compose(V.set(o.x, 0, o.z), Q.setFromEuler(E.set(w, o.yaw, w * 0.7)), S.set(s, s, s)); o.mesh.setMatrixAt(o.i, s ? M : HIDE); o.mesh.instanceMatrix.needsUpdate = true; }
  flock() {
    const k = new Kit(), c = '#15161a', n = this.birds.length; ball(k, 0.13, c, 0, 0.2, 0, 0.8, 0.8, 1.6, KIND.plain); ball(k, 0.08, c, 0, 0.32, 0.17, 1, 1, 1.1, KIND.plain); k.add(new THREE.ConeGeometry(0.03, 0.13, 6), '#3a3630', 0, 0.31, 0.29, Math.PI / 2); k.box(0.12, 0.02, 0.24, c, 0, 0.2, -0.27, 0.15); for (const s of [-1, 1]) k.box(0.015, 0.12, 0.015, '#3a3630', s * 0.04, 0.06, 0);
    const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.14, 0.34, 0.02, 0.1, 0.34, 0.02, -0.18, 0.62, 0, -0.1], 3)); w.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); w.computeVertexNormals(); const mat = new THREE.MeshStandardMaterial({ color: 0x17181d, roughness: 0.6, side: THREE.DoubleSide });
    this.crow = new THREE.InstancedMesh(k.mesh(std).geometry, std, n); this.wing = new THREE.InstancedMesh(w, mat, n * 2); for (const m of [this.crow, this.wing]) { m.frustumCulled = false; m.castShadow = true; this.group.add(m); }
  }
  burst(x, y, z, colors, n, vx, vz, size = 1) { for (let i = 0; i < n; i++) { const a = rand(6.283), f = rand(0.8, 3.2); this.junk.push({ x: x + Math.cos(a) * 0.2, y: y + rand(-0.3, 0.4), z: z + Math.sin(a) * 0.2, vx: Math.cos(a) * f + vx, vy: rand(1.5, 5), vz: Math.sin(a) * f + vz, a: rand(6), b: rand(6), w: rand(-12, 12), s: size * rand(0.5, 1.25), t: 0, c: new THREE.Color(pick(colors)) }); } if (this.junk.length > 130) this.junk.splice(0, this.junk.length - 130); }

  // Everything whole again.
  reset() {
    for (const o of this.smash) { o.hp = o.K.hp; o.broken = o.stop.off = false; o.wob = 0; o.grow = 1; this.place(o); }
    for (const o of this.lamps) { o.hp = 2; o.broken = o.stop.off = false; o.fall = 0; o.burn = 0; o.glow.visible = true; o.mesh.rotation.set(0, 0, 0); o.fire.off = false; } for (const p of this.pools) this.douse(p); this.pools.length = 0;
    for (const o of this.hives) { o.broken = o.stop.off = false; o.mesh.visible = true; o.swarm = null; } for (const o of this.drops) { Object.assign(o, { hp: 2, broken: false, state: 'up', y: o.Y, v: 0 }); o.mesh.position.y = o.Y; o.mesh.rotation.set(0, 0, 0); o.rope.visible = o.chain.visible = true; } for (const o of this.bows) { o.broken = false; o.wait = 0; o.fly = null; o.shot.visible = false; }
    for (const b of this.birds) { [b.x, b.y, b.z] = b.home; b.up = 0; } this.junk.length = 0;
  }
  // Mends a few broken things. The square's shopkeepers are optimists.
  restock(n) { for (const o of this.smash.filter((q) => q.broken).sort(() => Math.random() - 0.5).slice(0, n)) { o.hp = o.K.hp; o.broken = false; o.grow = 0; o.stop.off = false; } for (const o of this.lamps) if (o.broken && !o.burn) { o.hp = 2; o.broken = o.stop.off = false; o.fall = 0; o.glow.visible = true; o.mesh.rotation.set(0, 0, 0); o.fire.off = false; } }
  douse(p) { this.level.pyres = this.level.pyres.filter((f) => !p.flames.includes(f)); }

  update(dt, g) {
    this.fine.visible = !plain; const vx = g.view.x, live = g.players.filter((p) => !p.down), near = (o, d) => live.some((p) => Math.hypot(p.x - o.x, p.z - o.z) < d); this.t += dt;
    FEET.value.forEach((f, i) => { const p = g.players[i]; f.set(p ? p.x : 1e4, p ? p.z : 0); }); for (const a of this.air) a.material.uniforms.uAt.value.set(vx, 0);
    // Barrels of powder break whatever is around them. So do the big rats, by not looking where they are going.
    for (const b of g.booms) if (!b.seen) { b.seen = true; for (const o of [...this.smash, ...this.lamps, ...this.hives]) if (!o.broken && Math.hypot(o.x - b.mesh.position.x, o.z - b.mesh.position.z) < 4.2) o.hit(9, g); }
    for (const o of this.smash) {
      if (Math.abs(o.x - vx) > 30) continue; if (o.wob > 0 || o.grow < 1) { o.wob = Math.max(0, o.wob - dt * 3); o.grow = Math.min(1, o.grow + dt * 2.5); this.place(o); }
      if (!o.broken) for (const r of g.rats) if (r.r > 0.68 && !r.away && Math.hypot(r.x - o.x, r.z - o.z) < r.r + o.r + 0.15) { this.wreck(o, g, false); break; }
    }
    this.fly(dt); this.burn(dt, g, near); this.sting(dt, g, near); this.hang(dt, g, near); this.aim(dt, g, near); this.perch(dt, g);
  }
  fly(dt) {
    const m = this.junkMesh; if (!this.junk.length) { m.count = 0; return; } this.junk = this.junk.filter((j) => j.t < 14); m.count = this.junk.length;
    this.junk.forEach((j, i) => { j.t += dt; if (!j.rest) { j.vy -= 17 * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt; j.a += j.w * dt; j.b += j.w * 0.6 * dt; if (j.y < 0.04) { j.y = 0.04; if (j.vy > -1.6) { j.rest = true; j.a = Math.round(j.a / Math.PI) * Math.PI; } j.vy *= -0.32; j.vx *= 0.5; j.vz *= 0.5; j.w *= 0.5; } } const s = j.s * Math.min(1, (14 - j.t) / 1.5); m.setMatrixAt(i, M.compose(V.set(j.x, j.y, j.z), Q.setFromEuler(E.set(j.a, j.b, 0)), S.set(s, s, s))); m.setColorAt(i, j.c); }); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
  burn(dt, g, near) {
    for (const o of this.lamps) {
      if (!o.broken) { if (g.rats.length > 2 && near(o, 3)) this.tell(g, 'lamp', 'That lamp is full of oil. Knock it over onto them.'); if (o.wob > 0) { o.wob = Math.max(0, o.wob - dt * 3); o.mesh.rotation.x = Math.sin(o.wob * 20) * o.wob * 0.06; } continue; }
      if (!(o.fall > 0 && o.fall < 1)) continue; o.fall = Math.min(1, o.fall + dt * (0.8 + o.fall * 5)); o.mesh.rotation.set(o.fall * (Math.PI / 2 - 0.08), o.dir, 0); const l = 2.3 * Math.sin(o.fall * 1.5); if (o.fall < 1) continue;
      o.glow.visible = false; o.fire.off = true; const x = o.x + Math.sin(o.dir) * l, z = o.z + Math.cos(o.dir) * l, flames = Array.from({ length: 9 }, (_, i) => { const r = i ? 0.8 + (i % 3) * 0.55 : 0, a = i * 2.4; return { x: x + Math.cos(a) * r, y: -0.05, z: z + Math.sin(a) * r * 0.9, s: 0.5 + (i % 3) * 0.3 }; }); this.level.pyres.unshift(...flames); this.pools.push({ x, z, t: 8, tick: 0, flames, o }); o.burn = 1; g.sound.hiss(900, 3000, 0.5, 0.5); g.shake = Math.min(1, g.shake + 0.2); g.flashLight.position.set(x, 2, z); g.flashLight.intensity = 260;
    }
    for (const p of this.pools) {
      p.t -= dt; p.tick -= dt; for (const [i, f] of p.flames.entries()) f.s = (0.5 + (i % 3) * 0.3) * clamp(p.t / 1.5, 0.01, 1); g.flashLight.position.set(p.x, 1.6, p.z); g.flashLight.intensity = Math.max(g.flashLight.intensity, 70 * clamp(p.t / 1.5, 0, 1)); if (p.t <= 0) { this.douse(p); p.o.burn = 0; continue; } if (p.tick > 0) continue; p.tick = 0.45;
      for (const r of [...g.rats]) { const dx = r.x - p.x, dz = r.z - p.z, d = Math.hypot(dx, dz) || 1; if (d < 2.3 + r.r) g.hurtRat(r, 1, dx / d, dz / d, 1.5, { how: 'cut' }); } for (const q of g.players) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1; if (d < 1.9) g.hurtPlayer(q, 0.5, dx / d, dz / d, 7); }
    }
    if (this.pools.some((p) => p.t <= 0)) this.pools = this.pools.filter((p) => p.t > 0);
  }
  sting(dt, g, near) {
    if (!this.bees) return; let n = 0;
    for (const o of this.hives) {
      if (!o.broken && g.rats.length > 1 && near(o, 3.2)) this.tell(g, 'hive', 'Hit the beehive. Trust me.'); const s = o.swarm; if (!s) continue; s.t -= dt; s.bite -= dt; if (s.t <= 0) { o.swarm = null; continue; }
      let b = null, bd = 16; for (const r of g.rats) { if (r.away || r.state === 'spawn') continue; const d = Math.hypot(r.x - s.x, r.z - s.z); if (d < bd) { bd = d; b = r; } } if (b) { const k = Math.min(1, 7.5 * dt / Math.max(bd, 0.01)); s.x += (b.x - s.x) * k; s.z += (b.z - s.z) * k; if (bd < 1.1 && s.bite <= 0) { s.bite = 0.32; g.hurtRat(b, 1, rand(-1, 1), rand(-1, 1), 1, { how: 'cut' }); g.sound.tone(210, 260, 0.2, 0.05, 'sawtooth'); } }
      const up = s.t < 1.2 ? (1.2 - s.t) * 4 : 0; for (let i = 0; i < 30 && n < 60; i++) { const a = this.t * (5 + i % 5) + i * 2.4, r = 0.25 + (i % 6) * 0.13 + up * 0.3; this.bees.setMatrixAt(n++, M.makeRotationY(-a).setPosition(s.x + Math.cos(a) * r, 0.8 + up + Math.sin(a * 1.7 + i) * 0.45, s.z + Math.sin(a) * r)); }
    } this.bees.count = n; if (n) this.bees.instanceMatrix.needsUpdate = true;
  }
  hang(dt, g, near) {
    for (const o of this.drops) {
      if (o.state === 'up') { if (g.rats.length > 2 && near(o, 4)) this.tell(g, 'rope', 'That rope holds up the chandelier. For now.'); const sw = Math.sin(this.t * 0.8 + o.x) * 0.025; o.mesh.rotation.set(sw, 0, sw * 0.6); }
      else if (o.state === 'fall') { o.v += 26 * dt; o.y -= o.v * dt; if (o.y <= 0.12) { o.y = 0.12; o.state = 'down'; o.mesh.rotation.set(0.05, 0.2, -0.04); const { x, z } = o.at; g.sound.boom(); g.sound.clang(x, true); g.shake = 0.8; g.stop = Math.max(g.stop, 0.08); g.gore.kick(x, z, 4, 8); this.burst(x, 0.3, z, [IRON, '#d8cdb2'], 16, 0, 0, 0.7); let n = 0; for (const r of [...g.rats]) { const dx = r.x - x, dz = r.z - z, d = Math.hypot(dx, dz) || 1; if (d < 2.6 + r.r) { n++; g.hurtRat(r, 14, dx / d, dz / d, 8, { how: 'boom' }); } } for (const p of g.players) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; if (d < 2) g.hurtPlayer(p, 1, dx / d, dz / d, 12); } if (n > 2) g.hud.toast(pick(['Lights out.', 'A very expensive way to kill a rat.', 'They looked up. That was their mistake.']), '#ffd98a'); } o.mesh.position.y = o.y; }
      const on = o.state !== 'down' && !(this.level.dark > 0.3); if (on !== o.on) { o.on = on; this.level.pyres = this.level.pyres.filter((f) => !o.flames.includes(f)); if (on) this.level.pyres.push(...o.flames); } if (on) for (const f of o.flames) f.y = o.y + f.dy;
    }
  }
  aim(dt, g, near) {
    for (const o of this.bows) {
      if (o.broken) { o.wait -= dt; if (o.wait <= 0) o.broken = false; } else if (g.rats.length > 1 && near(o, 3.4)) this.tell(g, 'bow', 'Hit the big crossbow to fire it. It aims itself.');
      let b = null, bd = 26; for (const r of g.rats) { if (r.away) continue; const d = Math.hypot(r.x - o.x, r.z - o.z); if (d < bd) { bd = d; b = r; } } if (b) o.yaw = turn(o.yaw, Math.atan2(b.x - o.x, b.z - o.z), 5, dt); o.top.rotation.y = o.yaw; o.s1.visible = o.d.visible = !o.broken; o.s2.visible = o.broken;
      const f = o.fly; if (!f) continue; f.t += dt; const x0 = f.x, z0 = f.z, step = 46 * dt; f.x += f.dx * step; f.z += f.dz * step; o.shot.visible = true; o.shot.position.set(f.x, -0.3, f.z); o.shot.rotation.y = f.yaw;
      for (const r of [...g.rats]) { if (f.hits.has(r) || r.away) continue; const u = clamp((r.x - x0) * f.dx + (r.z - z0) * f.dz, 0, step); if (Math.hypot(r.x - x0 - f.dx * u, r.z - z0 - f.dz * u) < r.r + 0.6) { f.hits.add(r); g.hurtRat(r, r.boss ? 7 : 12, f.dx, f.dz, 14, { how: 'launch' }); } } if (f.t > 0.8) { o.fly = null; o.shot.visible = false; }
    }
  }
  // Crows peck about until somebody comes near, and drift back once the coast is clear.
  perch(dt, g) {
    if (!this.birds.length) return; const things = [...g.players, ...g.rats];
    this.birds.forEach((b, i) => {
      const seen = Math.abs(b.x - g.view.x) < 26; b.t -= dt; let flap = 0, dip = 0;
      if (!b.up) { if (seen) { const s = things.find((o) => Math.hypot(o.x - b.x, o.z - b.z) < 2.8 - b.home[1] * 0.4 || (g.shake > 0.75 && Math.hypot(o.x - b.x, o.z - b.z) < 6)); if (s) { b.up = 0.01; const a = Math.atan2(b.x - s.x, b.z - s.z) + rand(-0.5, 0.5); b.vx = Math.sin(a) * 4 + rand(-1, 1); b.vz = -2.5; b.yaw = Math.atan2(b.vx, b.vz); if (Math.random() < 0.6) g.sound.cry(rand(620, 760), rand(420, 520), 0.24, 0.05, { x: b.x, wobble: 70, deep: 0.2, q: 2 }); } } if (b.t < 0) { b.t = rand(0.8, 3); b.yaw += rand(-0.7, 0.7); } dip = Math.max(0, Math.sin(this.t * 6 + i * 2)) * (b.t > 1 ? 0.7 : 0); }
      else { b.up += dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += Math.min(5, 2 + b.up * 3) * dt; flap = 1; if (b.up > 14 + i % 5 && !things.some((o) => Math.hypot(o.x - b.home[0], o.z - b.home[2]) < 7)) { [b.x, b.y, b.z] = b.home; b.up = 0; } }
      const show = seen && b.y < 16; M.compose(V.set(b.x, b.y, b.z), Q.setFromEuler(E.set(dip, b.yaw, 0)), S.setScalar(show ? 1.15 : 0)); this.crow.setMatrixAt(i, M);
      for (const s of [0, 1]) { const w = flap ? Math.sin(this.t * 19 + i) * 0.9 : -1.25; W.makeRotationZ(w).setPosition(0.06, 0.24, 0); if (!flap) W.scale(S.set(0.55, 1, 1)); if (s) W.premultiply(FLIP); this.wing.setMatrixAt(i * 2 + s, W.premultiply(M)); }
    }); this.crow.instanceMatrix.needsUpdate = this.wing.instanceMatrix.needsUpdate = true;
  }
}
const W = new THREE.Matrix4(), FLIP = new THREE.Matrix4().makeScale(-1, 1, 1);
