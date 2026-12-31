// The big rats, sculpted in code: the brute, the Dinner Bell, the Lord Mayor and the Queen Mother. Flesh is grown from
// blobs melted into one skin, then teeth, eyes, claws, bones and fur are stuck on. rats.js moves it.
// Units are centimetres in the rat rig's resting pose: y is up, the nose points along +z.
import * as THREE from 'three';
import { seeded, clamp, lerp } from './util.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
  const row = (b, c) => lerp(hash(i, b, c), hash(i + 1, b, c), u);
  return lerp(lerp(row(j, k), row(j + 1, k), v), lerp(row(j, k + 1), row(j + 1, k + 1), v), w) * 2 - 1;
}

// Which bone moves which part of the body: name, from, to, thickness.
const BONES = [
  ['rootx', [0, 60, -34], [0, 58, -52], 26], ['spine_02x', [0, 60, -14], [0, 62, 26], 30], ['spine_03x', [0, 62, 29], [0, 60, 42], 24], ['neckx', [0, 59, 43], [0, 59, 54], 15], ['headx', [0, 58, 60], [0, 52, 100], 13],
  ...['l', 'r'].flatMap((s) => { const x = s === 'l' ? 1 : -1; return [
    ['c_thigh_b' + s, [33 * x, 46, -36], [30 * x, 32, -42], 11], ['thigh_stretch' + s, [30 * x, 30, -43], [30 * x, 19, -66], 7], ['leg_stretch' + s, [30 * x, 18, -68], [28 * x, 8, -72], 5], ['foot' + s, [28 * x, 4, -72], [31 * x, 3, -52], 5],
    ['c_thigh_b_dupli_001' + s, [22 * x, 48, 38], [23 * x, 36, 30], 9], ['thigh_stretch_dupli_001' + s, [23 * x, 32, 28], [22 * x, 13, 28], 6], ['foot_dupli_001' + s, [22 * x, 4, 29], [23 * x, 3, 42], 5],
  ]; }),
  ...[[48.5, -61], [43, -93], [30, -122], [27, -154], [25, -186.5], [28, -218], [30, -240]].slice(0, 6).map(([y, z], i, a) => { const n = a[i + 1] || [30, -240]; return [`c_tail_0${i}x`, [0, y, z], [0, n[0], n[1]], 6 - i * 0.7]; }),
  ['jaw'], ['belly'],
];
// A skeleton a sculpture can hang on. `alias` lets the shared parts below use the rat's names for a man's bones.
export const makeRig = (bones, alias = {}) => { const id = Object.fromEntries(bones.map((b, i) => [b[0], i])); for (const a in alias) id[a] = id[alias[a]]; return { names: bones.map((b) => b[0]), id, limbs: bones.map((b, i) => [i, ...b.slice(1)]).filter((b) => b[1]) }; };
export const HINGE = V(0, 50, 58), BELLY = V(0, 46, -6);
const RAT = makeRig(BONES), O = V(0, 0, 0);
export const BONE_NAMES = RAT.names;
const TAIL = [V(0, 52, -48), V(0, 48.5, -61), V(0, 43, -93), V(0, 30, -122), V(0, 27, -154), V(0, 25, -186), V(0, 28, -218), V(0, 33, -240)];

function capsule(p, a, b, ra, rb) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], t = clamp(((p.x - a[0]) * x + (p.y - a[1]) * y + (p.z - a[2]) * z) / (x * x + y * y + z * z), 0, 1);
  return Math.hypot(p.x - a[0] - x * t, p.y - a[1] - y * t, p.z - a[2] - z * t) - lerp(ra, rb, t);
}
function weigh(q, rig = RAT, off = O) {
  const p = off === O ? q : q.clone().sub(off), ID = rig.id;
  // Below the bite line and ahead of the hinge, it is jaw.
  const jaw = smooth(1, -3, p.y - lerp(50, 44.5, (p.z - 58) / 40)) * smooth(56, 64, p.z) * (p.y > 14 ? 1 : 0), sag = off !== O ? 0 : smooth(46, 26, p.y) * smooth(-44, -26, p.z) * smooth(34, 20, p.z) * smooth(30, 20, Math.abs(p.x)) * 0.85;
  const near = rig.limbs.map(([i, a, b, r]) => [i, 1 / Math.max(capsule(q, a, b, r, r), 0.8) ** 3]).sort((a, b) => b[1] - a[1]).slice(0, 3), sum = near[0][1] + near[1][1] + near[2][1];
  const out = near.map(([i, w]) => [i, w / sum]);
  if (p.z > 60 && p.y > 14 && Math.abs(p.x) < 28) return [[ID.headx, 1 - jaw], [ID.jaw, jaw]];
  if (sag > 0.01) return [...out.map(([i, w]) => [i, w * (1 - sag)]), [ID.belly, sag]];
  return out;
}

export const C = (hex) => new THREE.Color(hex);
export const RED = C('#7d1712'), RAW = C('#a8332a'), PUS = C('#d8c25a'), BONE = C('#cdbb8c'), TOOTH = C('#c9a94c'), ROT = C('#5d4a1f'), GUM = C('#5e1420'), CLAW = C('#2a211a'), GUT = C('#b4615a');

export class Sculpt {
  constructor(seed, rig = RAT) { this.rnd = seeded(seed); this.rig = rig; this.off = this.head = O; this.lay = V(0, -0.15, -0.75); this.blobs = []; this.holes = []; this.spots = []; this.pos = []; this.col = []; this.mat = []; this.idx = []; this.bones = []; this.w = []; }
  r(a, b) { return a + this.rnd() * (b - a); }
  // --- flesh ---
  ball(x, y, z, rx, ry = rx, rz = rx, k = 9) { x += this.off.x; y += this.off.y; z += this.off.z; const m = Math.max(rx, ry, rz); this.blobs.push({ k, c: [x, y, z], R: m + k, d: (p) => { const a = (p.x - x) / rx, b = (p.y - y) / ry, c = (p.z - z) / rz, l = Math.hypot(a, b, c); return l < 1e-3 ? -Math.min(rx, ry, rz) : (l * (l - 1)) / Math.hypot(a / rx, b / ry, c / rz); } }); return this; }
  limb(a, b, ra, rb, k = 6) { a = a.map((v, i) => v + this.off.getComponent(i)); b = b.map((v, i) => v + this.off.getComponent(i)); const c = a.map((v, i) => (v + b[i]) / 2); this.blobs.push({ k, c, R: Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) + Math.max(ra, rb) + k, d: (p) => capsule(p, a, b, ra, rb) }); return this; }
  hole(x, y, z, rx, ry = rx, rz = rx, k = 3) { const s = new Sculpt(1).ball(x + this.off.x, y + this.off.y, z + this.off.z, rx, ry, rz).blobs[0]; s.k = k; this.holes.push(s); return this; }
  spot(x, y, z, r, color, wet = 0.3, soft = 0.35, rough = 0.35, glow = 0) { this.spots.push({ p: V(x, y, z).add(this.off), r, color: color.isColor ? color : C(color), wet, soft, rough, glow }); return this; }
  skin(p) {
    let d = 1e3;
    for (const b of this.blobs) {
      const far = Math.hypot(p.x - b.c[0], p.y - b.c[1], p.z - b.c[2]) - b.R; if (far > d + 2) continue;
      const e = b.d(p), h = Math.max(b.k - Math.abs(d - e), 0) / b.k; d = Math.min(d, e) - h * h * b.k * 0.25;
    }
    for (const b of this.holes) { const e = -b.d(p), h = Math.max(b.k - Math.abs(d - e), 0) / b.k; d = Math.max(d, e) + h * h * b.k * 0.25; }
    return d;
  }
  field(p) { const d = this.skin(p); return Math.abs(d) > 9 ? d : d + noise(p.x * 0.13, p.y * 0.13, p.z * 0.13) * 1.5 + noise(p.x * 0.34, p.y * 0.34, p.z * 0.34) * 0.55 + (this.ripple?.(p) || 0); }
  // Walks from outside towards a point inside, and stops at the skin.
  surface(from, to) { const p = from.clone(), dir = to.clone().sub(from), l = dir.length(); dir.normalize(); for (let t = 0; t < l; ) { p.copy(from).addScaledVector(dir, t); const d = this.field(p); if (d < 0.3) break; t += Math.max(d * 0.6, 0.4); } return p; }
  boils(n, area, size = [2.5, 6.5]) {
    for (let i = 0; i < n; i++) { const [from, to] = area(this), p = this.surface(from, to), r = this.r(...size), out = from.clone().sub(to).normalize(); this.ball(p.x, p.y, p.z, r, r, r, 2.5).spot(p.x, p.y, p.z, r * 1.9, '#8a2a22', 0.45, 0.6); p.addScaledVector(out, r * 0.95); this.spot(p.x, p.y, p.z, r * 0.62, PUS, 0.9, 0.35, 0.1, 0.12); }
    return this;
  }
  // --- everything stuck on ---
  put(geo, paint, rig, wet = 0.2, glow = 0, detail = 0) {
    const p = geo.attributes.position, base = this.pos.length / 3, v = V(), n = p.count, ID = this.rig.id, one = Array.isArray(rig) ? rig : rig?.isVector3 ? weigh(rig.clone().add(this.off), this.rig, this.head) : typeof rig === 'string' ? [[ID[rig], 1]] : null;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(p, i); const c = typeof paint === 'function' ? paint(v, i) : paint, gloss = typeof wet === 'function' ? wet(v) : wet; v.add(this.off); this.pos.push(v.x, v.y, v.z); this.col.push(c.r, c.g, c.b); this.mat.push(gloss, glow, detail);
      let w = one || weigh(v, this.rig, this.head); if (!one && this.hold) { const h = this.hold(v); if (h > 0) w = [...w.slice(0, 2).map(([i, k]) => [i, k * (1 - h) / (w[0][1] + w[1][1])]), [ID.spine_02x, h * 0.5], [ID.belly, h * 0.5]]; } for (let j = 0; j < 4; j++) { this.bones.push(w[j]?.[0] ?? 0); this.w.push(w[j]?.[1] ?? 0); }
    }
    if (geo.index) for (const i of geo.index.array) this.idx.push(base + i); else for (let i = 0; i < n; i++) this.idx.push(base + i);
    return this;
  }
  // A curved spike: tooth, claw, thorn, tuft of fur. `bend` pushes the middle sideways.
  spike(at, tip, r, paint, rig, { sides = 5, bend = null, steps = 3, wet = 0.5, flat = 1 } = {}) {
    const mid = at.clone().lerp(tip, 0.5); if (bend) mid.add(bend); const curve = new THREE.QuadraticBezierCurve3(at, mid, tip), pts = [], pos = [], z = tip.clone().sub(at).normalize(), x = V(0, 1, 0).cross(z); if (x.lengthSq() < 0.01) x.set(1, 0, 0); x.normalize(); const y = z.clone().cross(x);
    for (let i = 0; i <= steps; i++) { const t = i / steps, c = curve.getPoint(t), q = r * (1 - t) ** 0.7; pts.push(Array.from({ length: sides }, (_, k) => { const a = k / sides * 6.283; return c.clone().addScaledVector(x, Math.cos(a) * q).addScaledVector(y, Math.sin(a) * q * flat); })); }
    for (let i = 0; i < steps; i++) for (let k = 0; k < sides; k++) { const a = pts[i][k], b = pts[i][(k + 1) % sides], c = pts[i + 1][k], d = pts[i + 1][(k + 1) % sides]; pos.push(a, b, c); if (i < steps - 1) pos.push(b, d, c); }
    return this.put(new THREE.BufferGeometry().setFromPoints(pos), paint, rig ?? at, wet);
  }
  tooth(at, tip, r, rig, bend) { const l = at.distanceTo(tip), a = at.clone(); return this.spike(at, tip, r, (v) => { const t = v.distanceTo(a) / l; return ROT.clone().lerp(TOOTH, smooth(0.05, 0.55, t)).lerp(BONE, smooth(0.6, 1, t)); }, rig, { bend, wet: 0.75 }); }
  tube(points, r, paint, rig, { sides = 7, steps = 16, wet = 0.8, detail = 0 } = {}) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, 1, sides, false), p = g.attributes.position, curve = g.parameters.path, v = V(), c = V();
    for (let i = 0; i <= steps; i++) { curve.getPointAt(i / steps, c); const q = typeof r === 'function' ? r(i / steps) : r; for (let k = 0; k <= sides; k++) { const n = i * (sides + 1) + k; v.fromBufferAttribute(p, n).sub(c).multiplyScalar(q).add(c); p.setXYZ(n, v.x, v.y, v.z); } }
    return this.put(g, paint, rig, wet, 0, detail);
  }
  eye(x, y, z, r, look, { iris = '#d98a10', blind = false, rig = 'headx', glow = 0.35 } = {}) {
    const o = V(x, y, z), g = new THREE.SphereGeometry(r, 26, 18).translate(x, y, z), dir = V(...look).normalize(), white = C('#d9cfa4'), i = C(iris), black = C('#050303'), d = V();
    this.put(g, (v) => { d.copy(v).sub(o).normalize(); const a = d.dot(dir); if (blind) return a > 0.75 ? C('#b9c4bf') : C('#cfc9b4'); if (a > 0.92) return black; if (a > 0.7) return i; if (a > 0.63) return black; return white.clone().lerp(RAW, smooth(0.25, 0.6, noise(v.x * 1.3, v.y * 1.3, v.z * 1.3) + 0.3 - a * 0.5)); }, rig, 1, blind ? 0.05 : glow); return this;
  }
  ear(side, x, y, z, size, rag, bite) {
    const rows = 5, cols = 14, pos = [], idx = [], c = V(x, y, z), up = V(side * 0.75, 0.85, -0.15).normalize(), across = V(-side * 0.55, 0.3, 0.85).normalize(), back = up.clone().cross(across).multiplyScalar(side);
    for (let i = 0; i <= rows; i++) for (let k = 0; k <= cols; k++) { const a = k / cols * 6.283, t = i / rows; let q = size * t * (1 + (i === rows ? (this.rnd() - 0.5) * rag : 0)); if (bite && Math.abs(a - 1.2) < 0.55) q *= i > 2 ? 0.55 : 1; const u = Math.cos(a) * q, v = Math.sin(a) * q; pos.push(...c.clone().addScaledVector(up, v + size * 0.8).addScaledVector(across, u).addScaledVector(back, (1 - t * t) * size * 0.35)); }
    for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) { const a = i * (cols + 1) + k; idx.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const mid = c.clone().addScaledVector(up, size * 0.8), a = C('#c4776a'), b = C('#4a2624');
    return this.put(g, (v) => a.clone().lerp(b, smooth(0.45, 1, v.distanceTo(mid) / size + noise(v.x * 0.5, v.y * 0.5, v.z * 0.5) * 0.2)), 'headx', 0.35, 0, 1);
  }
  // Turns the melted blobs into a skin of triangles (surface nets), then paints it.
  grow(base, belly, { step = 2.8, lo = [-75, -2, -92], n = [55, 45, 75], under = (v, ny) => ny + (v.y - 45) * 0.012 } = {}) {
    const at = (i, j, k) => i + n[0] * (j + n[1] * k), f = new Float32Array(n[0] * n[1] * n[2]), p = V();
    for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) f[at(i, j, k)] = this.field(p.set(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step));
    const id = new Int32Array(f.length).fill(-1), pos = [], idx = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], g = [];
    for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
      let neg = 0; for (let c = 0; c < 8; c++) { g[c] = f[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (g[c] < 0) neg++; } if (!neg || neg === 8) continue;
      let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of E) if (g[a] < 0 !== g[b] < 0) { const t = g[a] / (g[a] - g[b]); x += lerp(a & 1, b & 1, t); y += lerp(a >> 1 & 1, b >> 1 & 1, t); z += lerp(a >> 2, b >> 2, t); m++; }
      id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / m) * step, lo[1] + (j + y / m) * step, lo[2] + (k + z / m) * step);
    }
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
    for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
      const s = f[at(i, j, k)] < 0;
      if (s !== f[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
      if (s !== f[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
      if (s !== f[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    this.hide = { pos, nor: geo.attributes.normal.array, bare: [] }; const wet = [], N = geo.attributes.normal, dark = base.clone().multiplyScalar(0.5);
    const paint = (v, i) => {
      const lump = noise(v.x * 0.09, v.y * 0.09, v.z * 0.09), fine = noise(v.x * 0.4, v.y * 0.4, v.z * 0.4), c = base.clone().lerp(dark, clamp(0.4 + fine * 0.6, 0, 1)), low = smooth(0.15, -0.55, under(v, N.getY(i), N.getZ(i)) + lump * 0.5); let s = 0.12, bare = low;
      c.lerp(belly.clone().multiplyScalar(0.85 + fine * 0.25), low); s = lerp(s, 0.35, low);
      const mange = smooth(0.32, 0.5, lump); c.lerp(belly.clone().multiplyScalar(0.72), mange * 0.9); bare = Math.max(bare, mange);
      let glow = 0;
      for (const q of this.spots) { const d = v.distanceTo(q.p); if (d > q.r * 1.6) continue; const t = smooth(q.r, q.r * (1 - q.soft), d + fine * q.r * q.rough); if (t <= 0) continue; c.lerp(q.color, t); s = lerp(s, q.wet, t); glow = lerp(glow, q.glow, t); bare = Math.max(bare, t); }
      wet[i] = s; this.hide.bare[i] = bare; return c;
    };
    let i = 0; this.put(geo, paint, null, () => wet[i++], 0, 1); return this;
  }
  // Greasy tufts wherever the hide still has hair.
  fur(count, len, color, where = () => true) {
    const { pos, nor, bare } = this.hide, n = bare.length, dark = color.clone().multiplyScalar(0.35);
    for (let i = 0, tries = 0; i < count && tries < count * 12; tries++) {
      const q = (this.rnd() * n) | 0, p = V(pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]), o = V(nor[q * 3], nor[q * 3 + 1], nor[q * 3 + 2]); if (bare[q] > 0.35 || p.y < 12 || !where(p, o)) continue; i++;
      const l = this.r(...len) * (p.z - this.head.z > 62 ? 0.5 : 1), tip = p.clone().addScaledVector(o, l * 0.55).add(V(this.r(-3, 3), 0, 0)).addScaledVector(this.lay, l); p.addScaledVector(o, -1);
      const shade = this.r(0.6, 1.5); this.spike(p, tip, this.r(1.1, 2.2), (v) => dark.clone().lerp(color, smooth(0, l, v.distanceTo(p))).multiplyScalar(shade), null, { sides: 3, steps: 2, wet: 0.25, bend: o.clone().multiplyScalar(l * 0.16) });
    }
    return this;
  }
  tail(paint, thick = 1, wounds = true, path = TAIL) {
    const curve = new THREE.CatmullRomCurve3(path);
    this.tube(path, (t) => (10 * (1 - t) ** 0.8 + 1.4) * thick * (1 + 0.1 * Math.sin(t * 190)) * (1 + 0.12 * noise(t * 30, 3, 5)), (v) => paint.clone().multiplyScalar(0.75 + 0.35 * noise(v.x * 0.3, v.y * 0.3, v.z * 0.5)).lerp(RED, smooth(0.25, 0.5, noise(v.x * 0.11, v.y * 0.1, v.z * 0.07 + 4)) * (wounds ? 0.85 : 0.3)), null, { sides: 9, steps: 90, wet: 0.4, detail: 1 });
    for (let i = 0; i < 26; i++) { const t = this.r(0.05, 0.85), p = curve.getPointAt(t), a = this.r(0, 6.28), r = 9 * (1 - t) * thick, o = V(Math.cos(a), Math.sin(a), -0.6); p.addScaledVector(o, r * 0.8); this.spike(p, p.clone().addScaledVector(o, this.r(3, 7)), 0.5, CLAW, null, { sides: 3, steps: 1 }); }
    return this;
  }
  paws(skin, size = 1) {
    for (const s of [-1, 1]) for (const [x, z, reach, bone] of [[23, 30, 13, 'foot_dupli_001'], [29, -70, 19, 'foot']]) for (let i = 0; i < 4; i++) {
      const a = (i - 1.5) * 0.36 + s * 0.15, dx = Math.sin(a), dz = Math.cos(a), rig = bone + (s > 0 ? 'l' : 'r'), k = V(s * x + dx * reach * 0.55 * size, 5.5, z + dz * reach * 0.55 * size), e = V(s * x + dx * reach * size, 2.6, z + dz * reach * size);
      this.tube([V(s * x, 4, z), k, e], (t) => 3 - t * 0.9 + (Math.abs(t - 0.55) < 0.12 ? 0.7 : 0), skin, rig, { sides: 6, steps: 7, wet: 0.35, detail: 1 }); this.spike(e, e.clone().add(V(dx * 9 * size, -2, dz * 9 * size)), 1.7, (v) => CLAW.clone().lerp(BONE, smooth(5, 9, v.distanceTo(e)) * 0.4), rig, { bend: V(0, 3.4, 0), wet: 0.6 });
    }
    return this;
  }
  whiskers(n = 7) { for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const p = V(s * 6.5, 53 + this.r(-2, 3), 94 + this.r(-5, 3)); this.spike(p, p.clone().add(V(s * this.r(16, 28), this.r(-8, 10), this.r(-10, 5))), 0.38, C('#8c8470'), 'headx', { sides: 3, steps: 2, bend: V(0, this.r(1, 5), 0) }); } return this; }
  spine(from, to, n, height) { for (let i = 0; i < n; i++) { const z = lerp(from, to, i / (n - 1)), p = this.surface(V(0, 140, z), V(0, 50, z)), h = height * (0.6 + 0.4 * Math.sin(i / (n - 1) * 3.14)); p.y -= 2; this.spike(p, p.clone().add(V(this.r(-2, 2), h, -h * 0.55)), 3.1, (v) => RED.clone().lerp(BONE, smooth(1, 5, v.y - p.y)), null, { sides: 5, flat: 1.5, wet: 0.5 }); } return this; }
  jaws({ fangs = 9, long = 1, gape = 0 } = {}) {
    for (const s of [-1, 1]) {
      this.tooth(V(s * 3, 49, 104), V(s * 2 + this.r(-1.5, 1.5), 49 - 17 * long, 106 + s), 3, 'headx', V(0, 0, 3.5)); this.tooth(V(s * 2.4, 38, 97), V(s * 3 + this.r(-1, 1), 38 + 11 * long, 101), 2.2, 'jaw', V(0, 0, 2.5));
      for (let i = 0; i < fangs; i++) { const t = i / fangs, z = lerp(98, 70, t), x = s * lerp(6.5, 11, t); this.tooth(V(x, 48.5, z), V(x + s * this.r(-1, 2.5), 48.5 - this.r(4, 9.5), z + this.r(-2, 2)), this.r(0.9, 1.6), 'headx'); if (i % 3 !== 1) this.tooth(V(x * 0.85, 41, z - 3), V(x * 0.95 + s * this.r(-1, 2), 41 + this.r(4, 8), z - 3 + this.r(-2, 2)), this.r(0.8, 1.5), 'jaw'); }
    }
    for (let i = 0; i < 5; i++) { const x = this.r(-7, 7), z = this.r(84, 100); this.spike(V(x, 38, z), V(x + 0.5, 38 - this.r(6, 17), z), 0.55, C('#b8a889'), 'jaw', { sides: 4, steps: 3, wet: 1 }); }
    return this;
  }
  tongue(points, r = 4.2) { return this.tube(points, (t) => r * (t < 0.85 ? 1 : 1 - (t - 0.85) * 5), (v) => C('#9c3b45').lerp(C('#5c2436'), 0.5 + 0.5 * noise(v.x * 0.5, v.y * 0.5, v.z * 0.5)), 'jaw', { wet: 1, detail: 1, steps: 14 }); }
  nose() { return this.put(new THREE.SphereGeometry(4.6, 10, 8).scale(1.15, 0.85, 0.9).translate(0, 57, 109), (v) => (Math.abs(Math.abs(v.x) - 2.3) < 1.1 && v.y < 57.5 && v.z > 110 ? C('#1a0506') : C('#b0525a').lerp(RED, 0.3 + 0.3 * noise(v.x, v.y, v.z))), 'headx', 1); }
  // skull, brow, snout, cheeks and jaw
  skull() {
    this.ball(0, 63, 66, 16, 14, 17, 7).limb([0, 58, 74], [0, 55, 103], 12, 6.5, 6).ball(9, 55, 76, 7.5, 8, 11, 5).ball(-9, 55, 76, 7.5, 8, 11, 5).ball(0, 69, 78, 9, 5, 9, 4);
    this.limb([0, 45, 58], [0, 39, 78], 9.5, 7.5, 3).limb([0, 39, 78], [0, 38, 95], 7.5, 5, 3).hole(0, 45, 88, 7.5, 3.6, 24, 2.5).spot(0, 45, 88, 14, GUM, 0.95, 0.4, 0.2).spot(0, 46, 72, 12, GUM, 0.95, 0.4, 0.2);
    return this.spot(0, 55, 104, 11, '#94504a', 0.6);
  }
  // The parts every big rat has.
  body({ fat = 1, gaunt = 0, hump = 1 }) {
    const g = 1 - gaunt * 0.3; this.ball(0, 57, -36, 30 * g, 28 * g, 30, 10).ball(-3, 70, 10, 31 * g * (0.5 + hump * 0.5), 27 * g, 31, 12).ball(0, 58 + gaunt * 8, -12, 27 * g, 24 * g, 34, 12).ball(0, 60, 38, 22, 20, 18, 10).limb([0, 61, 38], [0, 60, 62], 18, 15, 9);
    if (fat > 0) this.ball(0, 40, -8, 31 * fat, 24 * fat, 35 * fat, 14);
    this.skull();
    for (const s of [-1, 1]) {
      this.ball(s * 26, 46, -40, 14, 20, 19, 9).limb([s * 30, 32, -42], [s * 30, 19, -66], 9, 5.5).limb([s * 30, 19, -66], [s * 28, 6, -72], 5.5, 4.6, 4).limb([s * 28, 5, -72], [s * 30, 4, -58], 5, 5.5, 4);
      this.ball(s * 20, 54, 36, 13, 16, 14, 9).limb([s * 23, 44, 36], [s * 24, 30, 27], 9.5, 6.5).limb([s * 24, 30, 27], [s * 22, 8, 28], 6.5, 4.6, 4).limb([s * 22, 5, 28], [s * 23, 4, 35], 5, 5.4, 4);
      this.spot(s * 30, 6, -66, 17, '#9b5a50', 0.35).spot(s * 23, 6, 30, 17, '#9b5a50', 0.35);
    }
    return this;
  }
  ribs(s, n, z0, z1, x, y, r, reach = 1) { for (let i = 0; i < n; i++) { const z = lerp(z0, z1, i / (n - 1)), pts = [1.15, 0.6, 0.05, -0.5, -0.95].map((a) => V(s * (x * 0.32 + Math.cos(a) * r * 0.86), y + Math.sin(a) * r * reach, z + (1.1 - a) * 2.5)); this.tube(pts, (t) => 1.9 - Math.abs(t - 0.5) * 0.8, (v) => BONE.clone().lerp(RED, smooth(-0.1, 0.5, noise(v.x * 0.3, v.y * 0.3, v.z * 0.3))), 'spine_02x', { sides: 6, steps: 12, wet: 0.6 }); } return this; }
  guts(at, n, drop) { for (let i = 0; i < n; i++) { const z = at.z + this.r(-9, 9), x = at.x + this.r(-2, 2), d = this.r(0.6, 1) * drop, w = this.r(5, 9) * (i % 2 ? 1 : -1); this.tube([V(x * 0.8, at.y + 5, z), V(x + 1, at.y - d * 0.5, z + w * 0.4), V(x + 2, at.y - d, z + w), V(x + 1, at.y - d * 0.55, z + w * 1.5), V(x * 0.8, at.y + 4, z + w * 1.7)], (t) => 2.7 + 0.5 * Math.sin(t * 40), (v) => GUT.clone().lerp(RED, 0.5 + 0.5 * noise(v.x * 0.25, v.y * 0.25, v.z * 0.25)), 'belly', { steps: 24, wet: 1 }); } return this; }
  done() { return { pos: new Float32Array(this.pos), col: new Float32Array(this.col), mat: new Float32Array(this.mat), idx: new Uint32Array(this.idx), bones: this.bones, w: this.w }; }
}

const flank = (s, y0 = 45, y1 = 85) => (q) => { const z = q.r(-50, 40), y = q.r(y0, y1); return [V(s * 90, y + 10, z), V(0, y, z)]; };
const head = (q) => { const s = q.rnd() < 0.5 ? -1 : 1, z = q.r(64, 90); return [V(s * 40, q.r(62, 95), z), V(0, 58, z)]; };

// Any big rat: one side torn open to the ribs, and a second face growing out of the other shoulder.
function brute() {
  const q = new Sculpt(11).body({ fat: 1, hump: 1.25 });
  q.ball(15, 86, 8, 16, 14, 18, 9).ball(9, 91, 26, 10, 9, 10, 6);
  q.ball(-22, 82, 27, 11, 10, 11, 5).limb([-25, 80, 34], [-31, 76, 47], 7, 3.6, 4).limb([-24, 73, 34], [-29, 69, 43], 4, 2.6, 2).hole(-29, 74.5, 43, 4, 1.8, 9, 1.5).spot(-27, 79, 37, 18, '#a85f55', 0.5).spot(-29, 74, 43, 6, GUM, 0.95);
  q.hole(35, 60, -4, 15, 15, 20, 4).spot(30, 60, -4, 25, RED, 0.95, 0.3, 0.3).spot(20, 60, -4, 15, '#3a0508', 0.95, 0.5);
  q.boils(9, flank(-1)).boils(5, flank(1, 72, 95)).boils(5, head, [1.5, 3.2]);
  q.grow(C('#3b322c'), C('#a96f62'));
  q.ribs(1, 6, -20, 13, 14, 60, 27, 0.72).guts(V(27, 44, -4), 4, 22);
  for (const [x, y, z, r] of [[-32, 87, 32, 2.8], [-24.5, 88, 36, 2.2], [-34, 82, 36, 1.4]]) q.eye(x, y, z, r, [-0.6, 0.2, 1], { rig: 'spine_03x', blind: r > 2.5 });
  for (const t of [0, 1, 2, 3, 4]) q.tooth(V(-28 - t * 0.9, 75.5, 38 + t * 2.4), V(-28.5 - t, 71 - (t % 2) * 2, 38.5 + t * 2.4), 0.9, 'spine_03x');
  q.eye(12.5, 66, 79, 5.6, [0.75, 0.15, 0.8]); for (const [x, y, z, r] of [[-12, 67, 78, 3.5], [-11, 61, 84, 2.4], [-14.5, 62, 75, 2], [-8, 71, 82, 1.9], [-15, 68.5, 71, 1.6]]) q.eye(x, y, z, r, [-0.7, 0.2, 0.9], { iris: '#c9380f' });
  q.jaws().nose().whiskers().tongue([V(2, 42, 76), V(4, 43, 92), V(10, 36, 99), V(12, 24, 99), V(11, 17, 97)]);
  q.ear(1, 15, 71, 60, 11, 0.35, true).ear(-1, -15, 71, 60, 11.5, 0.6, false).spine(-44, 32, 11, 13).paws(C('#a4665c')).tail(C('#a8685f'));
  return q.fur(620, [7, 15], C('#57483c'), (p, o) => o.y > -0.35).done();
}

// Starved, stretched over its own ribs, wearing a dinner napkin, with Brother Colin half finished.
function dinnerBell() {
  const q = new Sculpt(23).body({ fat: 0, gaunt: 1, hump: 0.9 });
  q.ball(0, 50, -14, 17, 13, 26, 10).limb([0, 66, 34], [0, 64, 60], 13, 12, 8).ball(0, 84, 6, 9, 9, 24, 8);
  q.ripple = (p) => { const s = smooth(-26, -16, p.z) * smooth(34, 24, p.z) * smooth(42, 50, p.y) * smooth(88, 78, p.y); return -Math.max(0, Math.sin((p.z + p.y * 0.25) * 0.8)) * 5 * s; };
  q.hole(-30, 52, -18, 12, 11, 13, 4).spot(-24, 52, -18, 18, RED, 0.95, 0.3, 0.3); for (const z of [-2, 8, 18]) q.spot(27, 64, z, 7, RAW, 0.8, 0.6, 0.5);
  for (const [y, z] of [[52, 50], [60, 47], [70, 48]]) for (const s of [-1, 1]) q.spot(s * 14, y, z, 8, RED, 0.8, 0.6, 0.5); // rope burns
  q.boils(5, flank(1, 60, 85), [2, 4.5]).boils(6, head, [1.4, 2.8]); q.grow(C('#4a4038'), C('#b58474'));
  q.ribs(-1, 3, -25, -11, 6, 52, 22, 0.6).guts(V(-19, 42, -18), 3, 24);
  // rope collar for the bell
  const ring = (r, z, y) => Array.from({ length: 13 }, (_, i) => V(Math.cos(i / 12 * 6.283) * r * 1.05, y + Math.sin(i / 12 * 6.283) * r * 1.1, z + Math.sin(i / 12 * 6.283) * 5)); for (const d of [0, 4.5]) q.tube(ring(21, 46 + d, 61), (t) => 3 + 0.6 * Math.sin(t * 150), (v) => C('#8a6b3c').lerp(C('#4a3518'), 0.5 + 0.5 * Math.sin(v.x * 1.3 + v.y * 1.3)), 'neckx', { steps: 60, wet: 0.15 });
  // napkin, tucked in and well used
  const nap = new THREE.PlaneGeometry(34, 34, 12, 12), np = nap.attributes.position; for (let i = 0; i < np.count; i++) { const u = np.getX(i), v = np.getY(i), t = (17 - v) / 34; np.setXYZ(i, u * (0.35 + t * 0.75), 48 - t * 30, 57 - Math.abs(u) * 0.35 * (1 - t * 0.5) + Math.sin(u * 0.55 + t * 2) * 2 * t - t * 4); }
  q.put(nap, (v) => C('#cfc6ae').lerp(C('#6d0d0d'), smooth(-0.05, 0.25, noise(v.x * 0.13, v.y * 0.13, 7) + noise(v.x * 0.5, v.y * 0.5, 2) * 0.3)), 'neckx', 0.3);
  // Brother Colin's leg, sandal still on
  const flesh = C('#c99a80'); q.tube([V(-3, 45, 80), V(-9, 44, 92), V(-19, 41, 101), V(-25, 30, 105), V(-27, 20, 106)], (t) => 4.6 - t * 1.6, (v) => flesh.clone().lerp(RED, smooth(103, 88, v.z + noise(v.x * 0.4, v.y * 0.4, v.z * 0.4) * 6)), 'jaw', { wet: 0.4, detail: 1 });
  q.put(new THREE.SphereGeometry(1, 9, 7).scale(3.2, 2.6, 7.5).translate(-28, 17, 110), flesh, 'jaw', 0.3).put(new THREE.BoxGeometry(7, 1.4, 17).translate(-28, 14.4, 110.5), C('#4a2e18'), 'jaw', 0.1).put(new THREE.TorusGeometry(3.6, 0.8, 4, 9).translate(-28, 17, 112), C('#5e3a1e'), 'jaw', 0.1); for (let i = 0; i < 5; i++) q.put(new THREE.SphereGeometry(1.1 - i * 0.12, 6, 5).translate(-30.4 + i * 1.2, 16.4, 117.4 - i * 0.3), flesh, 'jaw', 0.3);
  q.eye(12.5, 66, 79, 4.8, [0.7, 0.1, 0.9], { blind: true }).eye(-12.5, 66, 79, 6, [-0.6, 0.2, 0.9], { iris: '#e0b020', glow: 0.5 }).eye(0, 74, 82, 3, [0, 0.5, 1], { iris: '#e0b020', glow: 0.5 });
  q.jaws({ fangs: 11, long: 1.35 }).nose().whiskers(9).ear(1, 15, 71, 60, 13, 0.9, true).ear(-1, -15, 71, 60, 13, 0.7, true).spine(-46, 36, 15, 19).paws(C('#b07a6c'), 1.15).tail(C('#a8766a'), 0.8);
  return q.fur(300, [9, 20], C('#6b5b48'), (p, o) => o.y > 0.55 || p.z < -40).done();
}

// So full that the last few townspeople are still trying to get out.
function lordMayor() {
  const q = new Sculpt(37).body({ fat: 1.3, hump: 1.1 });
  q.ball(0, 36, 4, 45, 27, 36, 12).ball(0, 44, 54, 17, 13, 12, 6).ball(0, 38, 62, 14, 9, 9, 3).ball(13, 48, 66, 9, 10, 9, 4).ball(-13, 48, 66, 9, 10, 9, 4);
  // faces and hands pressing out of the belly, which move with it and not with the legs
  q.hold = (p) => smooth(30, 40, Math.abs(p.x)) * smooth(20, 27, p.y) * smooth(-34, -20, p.z) * smooth(34, 26, p.z);
  for (const [s, y, z, r] of [[1, 44, 0, 16], [-1, 44, 2, 16]]) {
    const p = q.surface(V(s * 100, y, z), V(0, y, z)), x = p.x, f = (a, b, c) => [x + s * a, y + b, z + c]; q.ball(...f(0, 0, 0), r * 0.75, r * 1.15, r * 0.85, 4).ball(...f(r * 0.75, -r * 0.05, 0), r * 0.25, r * 0.32, r * 0.16, 2.5).hole(...f(r * 0.82, r * 0.28, r * 0.36), r * 0.28, r * 0.2, r * 0.22, 2).hole(...f(r * 0.82, r * 0.28, -r * 0.36), r * 0.28, r * 0.2, r * 0.22, 2).hole(...f(r * 0.75, -r * 0.6, 0), r * 0.34, r * 0.32, r * 0.24, 2);
    q.spot(...f(0, 0, 0), r * 1.6, '#d2a792', 0.5, 0.4, 0.15).spot(...f(r * 0.7, -r * 0.6, 0), r * 0.38, '#3a0a10', 0.9, 0.5, 0.1); for (const e of [-1, 1]) q.spot(...f(r * 0.7, r * 0.28, e * r * 0.36), r * 0.32, '#4a1618', 0.8, 0.5, 0.1);
  }
  for (const [s, y, z] of [[1, 38, 25], [-1, 38, -21]]) { const p = q.surface(V(s * 100, y, z), V(0, y, z)); q.ball(p.x, y, z, 3, 5, 4.5, 2).spot(p.x, y + 3, z, 12, '#c08a78', 0.55, 0.5); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.42; q.limb([p.x, y + 3, z], [p.x + s, y + 4 + Math.cos(a) * 9, z + Math.sin(a) * 9], 1.8, 1.4, 1.5); } }
  q.boils(10, flank(1, 60, 95)).boils(8, flank(-1, 62, 95)).boils(8, head, [1.5, 3.4]); q.grow(C('#3a3034'), C('#b9796b'));
  // robe: a stolen red mantle with a spotted fur edge
  const cloth = new THREE.PlaneGeometry(1, 1, 30, 14), cp = cloth.attributes.position, edge = [];
  for (let i = 0; i < cp.count; i++) { const a = cp.getX(i) * 3.3, t = cp.getY(i) + 0.5, z = lerp(-34, 40, t), ax = Math.sin(a), ay = Math.cos(a), s = q.surface(V(ax * 110, 62 + ay * 110, z), V(0, 62, z)), o = 2.4 + Math.max(0, Math.sin(a * 9 + z * 0.1)) * 1.6; cp.setXYZ(i, s.x + ax * o, s.y + ay * o + 0.6, z - (1 - t) * Math.abs(a) * 5); edge[i] = t < 0.09 || t > 0.93 || Math.abs(a) > 1.52; }
  q.put(cloth, (v, i) => { const n = noise(v.x * 0.2, v.y * 0.2, v.z * 0.2); return edge[i] ? (hash(i, 3, 5) > 0.78 ? C('#1a1412') : C('#cfc3a4').lerp(RED, smooth(0.2, 0.6, n))) : C('#6e0d1a').lerp(C('#2c0408'), 0.5 + n * 0.5); }, null, 0.2);
  // chain of office
  const gold = C('#d6a02c'), rig = 'neckx'; for (let i = 0; i < 15; i++) { const a = (i / 14 - 0.5) * 3.9, g = new THREE.TorusGeometry(3.4, 1.05, 5, 9); g.rotateY(i % 2 ? 0.9 : 0).rotateZ(a).translate(Math.sin(a) * 23, 56 - Math.cos(a) * 25, 62 - Math.abs(a) * 11); q.put(g.toNonIndexed(), gold, rig, 0.9, 0.12); }
  q.put(new THREE.CylinderGeometry(7.5, 7.5, 2.4, 12).rotateX(Math.PI / 2).translate(0, 22, 65).toNonIndexed(), gold, rig, 0.9, 0.15).put(new THREE.OctahedronGeometry(3.6).translate(0, 22, 66.5), C('#a3121c'), rig, 1, 0.25);
  // hat, worn at an angle, brim chewed
  const felt = C('#7a1220'), tilt = (g) => g.rotateZ(-0.2).rotateX(-0.12).translate(1, 76, 66), wool = (v) => felt.clone().multiplyScalar(0.8 + 0.4 * noise(v.x * 0.5, v.y * 0.5, v.z * 0.5)); q.put(tilt(new THREE.CylinderGeometry(20, 22, 3.5, 18, 1)).toNonIndexed(), wool, 'headx', 0.1).put(tilt(new THREE.SphereGeometry(15.5, 14, 8).scale(1, 0.8, 1).translate(0, 5, 0)), wool, 'headx', 0.1).put(tilt(new THREE.TorusGeometry(15.6, 1.7, 6, 18).rotateX(Math.PI / 2).translate(0, 3.5, 0)), gold, 'headx', 0.9, 0.12);
  q.spike(V(13, 80, 62), V(24, 106, 40), 3, C('#e5dcc2'), 'headx', { flat: 0.25, steps: 6, bend: V(3, 8, 6) });
  // the previous mayor, reaching for help
  const hand = C('#c99a80'); q.tube([V(2, 44, 80), V(4, 44, 94), V(9, 46, 106), V(12, 52, 115)], (t) => 4 - t * 0.9, (v) => (v.z > 99 ? hand : C('#5a1020')), 'jaw', { wet: 0.3 }).put(new THREE.SphereGeometry(1, 9, 7).scale(3.8, 4.4, 2.2).translate(13, 56.5, 117), hand, 'jaw', 0.3); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.4 - 0.2, b = V(13 + Math.sin(a) * 4, 57 + Math.cos(a) * 4, 117.5); q.tube([b, b.clone().add(V(Math.sin(a) * 3.6, Math.cos(a) * 3.6, 1.4)), b.clone().add(V(Math.sin(a) * 5.5, Math.cos(a) * 5.5, 4.2))], (t) => 1.25 - t * 0.35, hand, 'jaw', { sides: 5, steps: 5, wet: 0.3 }); }
  q.put(new THREE.TorusGeometry(1.7, 0.6, 4, 8).rotateX(Math.PI / 2).translate(13.7, 62.5, 118.3), gold, 'jaw', 1, 0.2);
  q.eye(12.5, 65, 80, 4.4, [0.6, 0.1, 0.9], { iris: '#c9380f' }).eye(-12.5, 65, 80, 4.9, [-0.7, -0.1, 0.8], { iris: '#c9380f' }).eye(-15, 58, 78, 2.2, [-0.8, 0, 0.6], { iris: '#c9380f' }).jaws({ fangs: 8, long: 0.95 }).nose().whiskers().ear(1, 17, 66, 60, 11, 0.4, false).ear(-1, -17, 66, 60, 11, 0.5, true).paws(C('#b0705f')).tail(C('#b0705f'), 1.25);
  return q.fur(260, [6, 12], C('#584a4c'), (p, o) => o.y > -0.2 && (p.z < -38 || p.z > 42)).done();
}

// Mother of all of them: pale, swollen with eggs, her latest litter still hanging on, dressed for court.
function queenMother() {
  const q = new Sculpt(53).body({ fat: 1.35, hump: 1 });
  q.ball(0, 48, -34, 45, 38, 36, 14).ball(0, 38, 2, 40, 28, 34, 12).ball(0, 46, 56, 13, 9, 12, 5).ball(13, 47, 68, 7, 8, 8, 4).ball(-13, 47, 68, 7, 8, 8, 4);
  q.hold = (p) => smooth(28, 38, Math.abs(p.x)) * smooth(18, 26, p.y) * smooth(-60, -48, p.z) * smooth(34, 24, p.z);
  // egg sacs swelling through the skin
  const sacs = []; for (let i = 0; i < 44; i++) { const s = i % 2 ? 1 : -1, a = q.r(0.2, 2.1), z = q.r(-58, 14), p = q.surface(V(Math.sin(a) * s * 110, 46 + Math.cos(a) * 110, z), V(0, 46, z)), r = q.r(4.5, 9.5); if ((p.y < 58 && z < -18) || sacs.some((o) => o.p.distanceTo(p) < o.r + r * 0.7)) continue; sacs.push({ p, r }); q.spot(p.x, p.y, p.z, r * 1.7, '#8a2a2c', 0.8, 0.6); }
  for (const { p, r } of sacs) q.ball(p.x, p.y, p.z, r * 0.8, r * 0.8, r * 0.8, 4);
  q.boils(6, head, [1.3, 2.6]).grow(C('#8a7470'), C('#cf9c90'));
  for (const { p, r } of sacs) { const o = V(p.x, p.y - 46, 0).normalize(), c = p.clone().addScaledVector(o, r * 0.35), dot = c.clone().addScaledVector(o, r * 0.7).add(V(0, r * 0.2, r * 0.2)); q.put(new THREE.SphereGeometry(r, 14, 10).translate(c.x, c.y, c.z), (v) => C('#d9b878').lerp(C('#a8452f'), smooth(r * 1.1, r * 0.2, v.distanceTo(c.clone().addScaledVector(o, -r * 0.5)))).lerp(C('#4a1218'), smooth(r * 0.62, r * 0.3, v.distanceTo(dot)) * 0.9), p, 1, 0.1); }
  // pups: pink, blind, and not letting go
  for (const [x, z, a, k] of [[8, 14, 0.5, 1], [-10, 6, -0.7, 1.1], [3, -14, 2.6, 0.95], [-20, 26, -0.4, 0.85], [19, 28, 0.9, 0.9], [-6, 32, 0.2, 0.8]]) {
    const p = q.surface(V(x * 2.2, 160, z), V(0, 50, z)), d = V(Math.sin(a), 0, Math.cos(a)), side = V(d.z, 0, -d.x), at = (f, u, s = 0) => p.clone().addScaledVector(d, f * k).addScaledVector(side, s * k).add(V(0, u * k, 0)), pink = (v) => C('#e0988c').lerp(C('#a84a48'), 0.4 + 0.5 * noise(v.x * 0.4, v.y * 0.4, v.z * 0.4)), blob = (c, r, col = pink, wet = 0.6) => q.put(new THREE.SphereGeometry(r * k, 11, 8).translate(c.x, c.y, c.z), col, 'spine_02x', wet);
    q.tube([at(-9, 3), at(-3, 7), at(4, 7), at(9, 5)], (t) => (4.2 + 2.6 * Math.sin(t * 3.14)) * k, pink, 'spine_02x', { sides: 10, steps: 9, wet: 0.6, detail: 1 }); blob(at(-8, 3.5), 4.6); blob(at(10, 6.5), 5); blob(at(14, 5), 3.1); for (const s of [-1, 1]) { blob(at(11.5, 9, s * 3.2), 1.5, C('#3a1a2a'), 1); blob(at(8, 10.5, s * 4), 1.7); q.tube([at(5, 4, s * 4), at(6, 2, s * 8), at(8, -1, s * 9)], 1.1 * k, pink, 'spine_02x', { sides: 5, steps: 4, wet: 0.5 }); q.tube([at(-6, 3, s * 4), at(-7, 1, s * 8), at(-4, -1, s * 9)], 1.3 * k, pink, 'spine_02x', { sides: 5, steps: 4, wet: 0.5 }); }
    q.tube([at(-12, 3), at(-19, 2, 3), at(-25, 1, -2)], (t) => (1.5 - t) * k, pink, 'spine_02x', { sides: 5, steps: 7, wet: 0.5 });
  }
  // lace ruff, once white
  const ruff = [], ri = [], n = 96; for (let i = 0; i <= n; i++) for (const t of [0, 0.5, 1]) { const a = i / n * 6.283, r = 17 + t * 17, w = Math.sin(a * 16) * (1 + t * 3); ruff.push(Math.sin(a) * r * 1.1, 59 + Math.cos(a) * r, 55 + w - t * 3); } for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { if (noise(i * 0.3, j, 8) > 0.45) continue; const a = i * 3 + j; ri.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a, a + 1, a + 3, a + 1, a + 4, a + 3); } const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(ruff, 3)); rg.setIndex(ri);
  q.put(rg, (v) => C('#d8cfb8').lerp(C('#6d0d0d'), smooth(0.05, 0.4, noise(v.x * 0.1, v.y * 0.1, 4) + smooth(60, 28, v.y) * 0.35)), 'neckx', 0.2);
  // pearls and a tiara
  for (const [r, y, m] of [[21, 44, 13], [25, 40, 16]]) for (let i = 0; i < m; i++) { const a = (i / (m - 1) - 0.5) * 2.5; q.put(new THREE.SphereGeometry(2.1, 9, 7).translate(Math.sin(a) * r, y - Math.cos(a) * r * 0.75 + 6, 63 - Math.abs(a) * 5), i % 5 === 3 ? C('#c9a94c') : C('#e6dccb'), 'neckx', 1, 0.05); }
  const gold = C('#d6a02c'), crown = (g) => g.rotateX(-0.25).translate(0, 74, 70); q.put(crown(new THREE.TorusGeometry(12, 1.6, 6, 20).rotateX(Math.PI / 2)), gold, 'headx', 0.9, 0.12); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.9, h = 17 - Math.abs(i - 4) * 2.4, b = V(Math.sin(a) * 12, 75 + Math.cos(a) * 2.5, 70 + Math.cos(a) * 12); q.spike(b, b.clone().add(V(Math.sin(a) * 3, h, -2)), 2.2, gold, 'headx', { sides: 4, wet: 0.9 }); if (i % 2 === 0) q.put(new THREE.OctahedronGeometry(2.3).translate(b.x, b.y + 2, b.z + 1.5), i === 4 ? C('#3ad07a') : C('#c01830'), 'headx', 1, 0.5); }
  q.eye(12.5, 65, 79, 5.2, [0.7, 0.1, 0.9], { iris: '#b03ad0', glow: 0.5 }).eye(-12.5, 65, 79, 5.2, [-0.7, 0.1, 0.9], { iris: '#b03ad0', glow: 0.5 }); for (const [x, y, z, r] of [[10, 71, 84, 2], [-10, 71, 84, 2], [15, 59, 76, 1.8], [-15, 59, 76, 1.8]]) q.eye(x, y, z, r, [Math.sign(x) * 0.6, 0.2, 0.9], { blind: true });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const p = V(s * (10.5 + i * 1.1), 70.5 - i * 0.6, 82 - i * 1.6); q.spike(p, p.clone().add(V(s * (2 + i * 0.7), 5.5, 3)), 0.5, C('#0d0608'), 'headx', { sides: 3, steps: 2, bend: V(0, -1.2, 1.5) }); } // eyelashes
  return q.jaws({ fangs: 10, long: 1.1 }).nose().whiskers(6).ear(1, 16, 69, 58, 11, 0.3, false).ear(-1, -16, 69, 58, 11, 0.5, true).paws(C('#c98a7c')).tail(C('#c98a80'), 1.2).done();
}

// The small ones, in the same proportions but with far fewer triangles, because there can be hundreds of them.
function vermin(seed, { hide, belly, skin, fat = 0.5, eyes = '#e0480f', eye = 5.2, naked = false, spines = 0 }) {
  const q = new Sculpt(seed), pale = C(skin);
  q.ball(0, 55, -34, 26, 27, 32, 11).ball(0, 60, 0, 23, 24, 34, 12).ball(0, 58, 32, 19, 20, 20, 10).limb([0, 59, 38], [0, 59, 64], 17, 14, 9); if (fat) q.ball(0, 42, -10, 24 * fat + 10, 20 * fat + 6, 34, 12);
  q.ball(0, 61, 68, 17, 15, 17, 8).limb([0, 57, 76], [0, 53, 104], 12, 6.5, 6).limb([0, 45, 62], [0, 42, 94], 8, 5.5, 4).hole(0, 47.5, 93, 7, 2.6, 16, 2).spot(0, 47, 93, 12, GUM, 0.95, 0.4, 0.2).spot(0, 54, 106, 10, pale, 0.6);
  for (const s of [-1, 1]) {
    q.ball(s * 23, 44, -40, 14, 19, 18, 9).limb([s * 28, 30, -44], [s * 29, 18, -65], 9.5, 7).limb([s * 29, 18, -65], [s * 28, 7, -70], 7, 6, 4).limb([s * 28, 5, -72], [s * 31, 4, -50], 6, 6, 4);
    q.ball(s * 18, 50, 35, 12, 15, 13, 9).limb([s * 21, 40, 35], [s * 23, 26, 27], 9, 7).limb([s * 23, 26, 27], [s * 22, 8, 29], 7, 6, 4).limb([s * 22, 5, 28], [s * 23, 4, 42], 6, 6, 4); q.spot(s * 29, 6, -62, 19, pale, 0.35).spot(s * 23, 6, 34, 17, pale, 0.35);
  }
  q.grow(C(hide), C(belly), { step: 5.5, lo: [-55, -4, -92], n: [21, 20, 40] });
  for (const s of [-1, 1]) {
    q.tooth(V(s * 2.4, 50, 104), V(s * 1.6, 36, 105), 2.7, 'headx', V(0, 0, 3)).tooth(V(s * 2, 42, 95), V(s * 2, 51, 99), 1.9, 'jaw', V(0, 0, 2)).ear(s, s * 14, 70, 58, naked ? 8 : 12.5, naked ? 0 : 0.3, s > 0 && !naked);
    if (naked) q.put(new THREE.SphereGeometry(4.5, 7, 5).translate(s * 12, 64, 79), C('#4a1c30'), 'headx', 0.9); else q.eye(s * 12, 65, 79, eye, [s * 0.7, 0.15, 0.85], { iris: eyes, glow: 0.6 });
    for (const [x, z, bone] of [[23, 40, 'foot_dupli_001'], [30, -52, 'foot']]) for (let i = 0; i < 3; i++) { const a = (i - 1) * 0.42 + s * 0.12, e = V(s * x + Math.sin(a) * 5, 4, z + Math.cos(a) * 4); q.spike(e, e.clone().add(V(Math.sin(a) * 11, -3, Math.cos(a) * 12)), 2.4, (v) => pale.clone().lerp(CLAW, smooth(2, 8, v.distanceTo(e))), bone + (s > 0 ? 'l' : 'r'), { sides: 4, steps: 2, bend: V(0, 3, 0) }); }
  }
  q.put(new THREE.SphereGeometry(4.6, 7, 5).translate(0, 56, 109), C('#b0525a'), 'headx', 1); if (!naked) q.whiskers(3);
  q.tube(TAIL, (t) => (naked ? 6 : 8.5) * (1 - t) ** 0.8 + 1.2, (v) => pale.clone().multiplyScalar(0.75 + 0.35 * noise(v.x * 0.3, v.y * 0.3, v.z * 0.5)), null, { sides: 6, steps: 22, wet: 0.4 });
  for (let i = 0; i < spines; i++) { const z = q.r(-52, 34), a = q.r(-1.15, 1.15), p = q.surface(V(Math.sin(a) * 110, 52 + Math.cos(a) * 110, z), V(0, 52, z)), o = V(p.x, p.y - 52, 0).normalize(), l = q.r(17, 33) * (1 - Math.abs(a) * 0.25); p.addScaledVector(o, -2); q.spike(p, p.clone().addScaledVector(o, l).add(V(0, 0, -l * 0.55)), 2.5, (v) => C('#2a1c18').lerp(C('#d9cfae'), smooth(l * 0.25, l, v.distanceTo(p))), null, { sides: 4, steps: 2, wet: 0.6 }); }
  return naked ? q.done() : q.fur(spines ? 60 : 130, [8, 17], C(hide).multiplyScalar(1.7), (p, o) => o.y > -0.3 && p.z < 60).done();
}
export const SMALL = {
  rat: () => vermin(5, { hide: '#4a3d33', belly: '#8d7262', skin: '#b87a6c' }),
  spikey: () => vermin(8, { hide: '#2b2630', belly: '#5f4d52', skin: '#8f5a60', fat: 0.8, eyes: '#e8c020', spines: 46 }),
  baby: () => vermin(3, { hide: '#dba191', belly: '#eebcac', skin: '#e39a90', fat: 1.1, naked: true }),
};

export const BIG = { monster: brute, dinnerbell: dinnerBell, mayor: lordMayor, queen: queenMother };
