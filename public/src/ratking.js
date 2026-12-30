// The Rat King. He stands like a man, so he is sculpted onto the knights' skeleton instead of the rats'.
// Resting pose: arms straight out, in centimetres, facing +z.
import * as THREE from 'three';
import { Body } from './body.js';
import { Sculpt, makeRig, V, C, RED, HINGE, smooth, noise } from './sculpt.js';
import { lerp } from './util.js';

const HEAD = V(0, 105, -52); // moves the shared rat head from the end of a rat to the top of a man
const TAIL = [V(0, 92, -12), V(0, 70, -34), V(2, 34, -52), V(6, 10, -76), V(2, 6, -104), V(-10, 6, -132), V(-6, 6, -160), V(6, 7, -182)];
const BONES = [
  ['pelvis', [0, 90, -2], [0, 100, 0], 20], ['spine_01', [0, 105, 0], [0, 115, 0], 24], ['spine_02', [0, 118, 0], [0, 128, 0], 24], ['spine_03', [0, 132, 0], [0, 146, -6], 26], ['neck_01', [0, 150, 0], [0, 158, 8], 12], ['Head', [0, 164, 10], [0, 160, 46], 13],
  ...['l', 'r'].flatMap((s) => { const x = s === 'l' ? 1 : -1; return [
    ['upperarm_' + s, [24 * x, 144, -7], [44 * x, 144, -7], 10], ['lowerarm_' + s, [50 * x, 144, -7], [70 * x, 144, -7], 8], ['hand_' + s, [75 * x, 144, -7], [84 * x, 144, -7], 7],
    ['thigh_' + s, [11 * x, 86, 0], [11 * x, 58, 1], 12], ['calf_' + s, [11 * x, 50, 0], [11 * x, 15, -3], 8], ['foot_' + s, [11 * x, 7, -4], [12 * x, 4, 8], 7], ['ball_' + s, [12 * x, 3, 13], [13 * x, 3, 20], 5],
    ...['index', 'middle', 'ring', 'pinky', 'thumb'].flatMap((f) => [1, 2, 3].map((n) => [`${f}_0${n}_${s}`])),
  ]; }),
  ['tail1', [0, 78, -26], [2, 34, -52], 7], ['tail2', [4, 16, -68], [2, 6, -108], 6], ['tail3', [-4, 6, -118], [4, 7, -182], 5], ['cape'], ['jaw'], ['belly'],
];
const RIG = makeRig(BONES, { headx: 'Head', neckx: 'neck_01', spine_03x: 'spine_03', spine_02x: 'spine_02' }), OWN = RIG.names.slice(0, -6);

export const KING_CLIPS = {
  run: { from: 'Walk_Loop', frames: 14, loop: true }, idle: { from: 'Idle_Loop', frames: 12, loop: true }, attack: { from: 'Sword_Regular_A', frames: 12 }, hit: { from: 'Hit_Chest', frames: 6 }, dead: { from: 'Death01', frames: 14 },
};

// Steps the man's skeleton to a frame, then works out the tail, cape, jaw and belly, which he does not have.
export function kingPose() {
  const body = new Body(new THREE.Scene()); body.tpose(true); body.root.updateMatrixWorld(true);
  const bones = OWN.map((n) => body.model.getObjectByName(n)), back = bones.map((b) => b.matrixWorld.clone().invert()); body.tpose(false); body.mixer.stopAllAction();
  const M4 = () => new THREE.Matrix4(), cm = M4().makeScale(100, 100, 100), m = M4().makeScale(0.01, 0.01, 0.01), about = (x, y, z, rx, ry = 0, rz = 0) => M4().makeTranslation(x, y, z).multiply(M4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))).multiply(M4().makeTranslation(-x, -y, -z)); let now = null, length = 1;
  return (name, f, spec) => {
    if (now !== name) { now = name; const clip = body.clips[spec.from]; body.mixer.stopAllAction(); body.mixer.clipAction(clip).reset().play(); length = clip.duration; }
    const t = f / (spec.loop ? spec.frames : spec.frames - 1), w = t * Math.PI * 2; body.mixer.setTime(Math.min(length * 0.999, length * t)); body.root.updateMatrixWorld(true);
    const M = bones.map((b, i) => cm.clone().multiply(b.matrixWorld).multiply(back[i]).multiply(m)), get = (n) => M[RIG.names.indexOf(n)], hips = get('pelvis'), at = new THREE.Vector3(0, 92, -5).applyMatrix4(hips), drop = at.y / 92;
    // The tail and cape follow the hips but stay on the ground when he falls.
    const drag = (sway) => M4().makeTranslation(at.x, 0, at.z + 5).multiply(M4().makeScale(1, Math.max(0.2, drop), 1)).multiply(about(0, 80, -20, 0, Math.sin(w - sway) * 0.05 * (1 + sway), 0));
    M.push(drag(0), drag(1), drag(2), drag(0.5).multiply(about(0, 140, -14, name === 'run' ? 0.1 + 0.05 * Math.sin(w * 2) : 0.02 * Math.sin(w))));
    const gape = { run: 0.08 + 0.06 * Math.sin(w), idle: 0.05 + 0.05 * Math.sin(w), attack: 0.7 * Math.sin(Math.min(1, t * 1.4) * Math.PI) + 0.1, hit: 0.5 * Math.sin(t * Math.PI), dead: 0.1 + 0.35 * t }[name], h = HINGE.clone().add(HEAD), swell = name === 'run' ? 0.05 : 0.03;
    M.push(get('Head').clone().multiply(about(h.x, h.y, h.z, gape)), get('spine_01').clone().multiply(M4().makeTranslation(0, 108, 0)).multiply(M4().makeScale(1 + swell * Math.sin(w), 1, 1 + swell * Math.sin(w))).multiply(M4().makeTranslation(0, -108, 0))); return M;
  };
}

// One of his smaller relatives, attached by whatever is nearest. `d` is where the nose points.
function ratlet(q, at, d, size, rig, tail) {
  d = d.clone().normalize(); const m = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d), V(size, size, size)), fur = C('#4d3d34'), skin = C('#b0736a'), g = (geo, c, wet = 0.3, glow = 0, detail = 1) => q.put(geo.applyMatrix4(m), c, rig, wet, glow, detail), S = (r, a = 9, b = 7) => new THREE.SphereGeometry(r, a, b);
  g(S(5, 11, 8).scale(1, 0.95, 1.5).translate(0, 0, -7), fur); g(S(3.8, 10, 8).scale(1, 0.95, 1.2), fur); g(new THREE.ConeGeometry(3, 7, 8).rotateX(Math.PI / 2).translate(0, -0.4, 6), (v) => fur.clone().lerp(skin, 0.6)); g(S(1), C('#b0525a'), 1);
  for (const s of [-1, 1]) { g(S(2.1, 8, 6).scale(1, 1, 0.35).translate(s * 3.1, 3.4, -0.6), skin); g(S(0.95).translate(s * 2.3, 1.4, 3.3), C('#e8441a'), 1, 0.9, 0); g(new THREE.ConeGeometry(0.45, 2.6, 4).rotateX(Math.PI).translate(s * 0.5, -2.2, 8), C('#cdbb8c'), 0.6, 0, 0); for (const z of [-3, -10]) g(new THREE.ConeGeometry(0.9, 6, 5).rotateX(Math.PI).translate(s * 4, -4.5, z), skin); }
  if (tail) q.tube([V(0, 0, -13).applyMatrix4(m), ...tail], (t) => 1.1 - t * 0.4, skin, rig, { sides: 5, steps: 12, wet: 0.4, detail: 1 });
}

export function ratKing() {
  const q = new Sculpt(71, RIG); q.lay = V(0, -0.95, -0.12);
  // --- trunk, arms, legs ---
  q.ball(0, 94, -4, 23, 17, 19, 10).ball(0, 110, 7, 29, 24, 25, 12).ball(0, 132, -2, 31, 21, 21, 12).ball(3, 148, -14, 25, 16, 17, 10).limb([0, 148, -2], [0, 160, 12], 16, 14, 9);
  for (const s of [-1, 1]) {
    q.ball(s * 27, 145, -6, 15, 14, 14, 9).limb([s * 26, 144, -7], [s * 46, 143, -7], 11.5, 8.5).ball(s * 36, 147, -6, 9, 9, 9, 6).limb([s * 47, 144, -7], [s * 74, 144, -7], 9.5, 6, 5).limb([s * 74, 144, -7], [s * 85, 144, -7], 6, 6.8, 4).ball(s * 13, 134, 14, 14, 11, 8, 6);
    q.ball(s * 13, 82, -2, 15, 18, 16, 8).limb([s * 12, 84, 0], [s * 12, 55, 2], 14, 9).ball(s * 12, 38, -7, 8.5, 13, 9, 7).limb([s * 12, 53, 1], [s * 11, 12, -4], 9, 5.6).limb([s * 11, 7, -6], [s * 12.5, 5, 14], 6.5, 6.5, 5);
    q.spot(s * 12, 8, 4, 20, '#9b5a50', 0.35).spot(s * 84, 144, -7, 15, '#9b5a50', 0.35);
  }
  q.off = q.head = HEAD; q.skull(); q.off = V(0, 0, 0);
  // a second king, who lost the vote
  const twin = V(5, 71, -24); q.off = twin; q.ball(-22, 82, 27, 11, 10, 11, 5).limb([-25, 80, 34], [-31, 76, 47], 7, 3.6, 4).limb([-24, 73, 34], [-29, 69, 43], 4, 2.6, 2).hole(-29, 74.5, 43, 4, 1.8, 9, 1.5).spot(-27, 79, 37, 18, '#a85f55', 0.5).spot(-29, 74, 43, 6, '#5e1420', 0.95); q.off = V(0, 0, 0);
  // the hole in his belly, where the relatives live
  q.hole(4, 109, 30, 15, 13, 17, 4).spot(4, 109, 28, 22, RED, 0.95, 0.35, 0.3).spot(4, 109, 18, 14, '#2c0306', 0.95, 0.5);
  const front = (r) => [V(r.r(-60, 60), r.r(95, 150), 90), V(0, r.r(105, 135), 0)], arm = (r) => { const s = r.rnd() < 0.5 ? -1 : 1, x = s * r.r(30, 66); return [V(x, 200, r.r(-20, 40)), V(x, 144, -7)]; }, leg = (r) => { const s = r.rnd() < 0.5 ? -1 : 1, y = r.r(35, 80); return [V(s * 30, y, 60), V(s * 12, y, 0)]; };
  q.boils(7, front).boils(7, arm, [2, 4.5]).boils(5, leg, [2, 4.5]);
  q.grow(C('#3a302b'), C('#a86d60'), { lo: [-98, -2, -46], n: [71, 70, 42], under: (v, ny, nz) => (Math.abs(v.x) < 26 && v.y > 84 && v.y < 150 ? 0.45 - nz * 1.1 : 0.4 + ny * 0.3) });
  // --- head ---
  q.off = HEAD; q.eye(12.5, 66, 79, 5.4, [0.6, 0, 0.9], { glow: 0.6 }).eye(-12.5, 66, 79, 4.6, [-0.6, 0, 0.9], { iris: '#c9380f', glow: 0.6 }).eye(-11, 73, 80, 2.4, [-0.4, 0.4, 0.9], { iris: '#c9380f' }).eye(-15, 60, 77, 2, [-0.8, 0, 0.6], { iris: '#c9380f' }); q.jaws({ fangs: 10, long: 1.25 }).nose().whiskers(8).ear(1, 15, 69, 60, 12, 0.5, true).ear(-1, -15, 69, 60, 12, 0.7, false); q.off = twin;
  for (const [x, y, z, r] of [[-32, 87, 32, 2.8], [-24.5, 88, 36, 2.2], [-34, 82, 36, 1.4]]) q.eye(x, y, z, r, [-0.4, 0.2, 1], { rig: 'spine_03x', blind: r > 2.5 }); for (const t of [0, 1, 2, 3, 4]) q.tooth(V(-28 - t * 0.9, 75.5, 38 + t * 2.4), V(-28.5 - t, 71 - (t % 2) * 2, 38.5 + t * 2.4), 0.9, 'spine_03x'); q.off = V(0, 0, 0);
  // crown: bent iron, bone points, somebody's finger
  const iron = C('#b98a2c'), rust = C('#5a3014'), metal = (v) => iron.clone().lerp(rust, smooth(0, 0.4, noise(v.x * 0.35, v.y * 0.35, v.z * 0.35))), tilt = (g) => g.rotateX(-0.16).rotateZ(-0.1).translate(0, 182, 13); q.put(tilt(new THREE.CylinderGeometry(16.5, 14.5, 9, 20, 1, true)).toNonIndexed(), metal, 'Head', 0.8, 0.08).put(tilt(new THREE.TorusGeometry(14.4, 1.3, 5, 20).rotateX(Math.PI / 2).translate(0, -3, 0)), metal, 'Head', 0.8, 0.08);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.35, p = V(Math.sin(a) * 15, 184 - Math.cos(a) * 2.4, 13 + Math.cos(a) * 15), bone = i % 3 === 1, h = bone ? 21 : 16; q.spike(p, p.clone().add(V(Math.sin(a) * 4 + q.r(-2, 2), h, Math.cos(a) * 4)), bone ? 2 : 3.2, bone ? C('#cdbb8c') : metal, 'Head', { sides: 4, flat: 0.6, wet: 0.7 }); if (!bone && i % 2 === 0) q.put(new THREE.OctahedronGeometry(2).translate(Math.sin(a) * 16, 182 - Math.cos(a) * 2, 13 + Math.cos(a) * 16), C('#a3121c'), 'Head', 1, 0.4); }
  // ribs around the hole, guts, and two faces looking out
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = 124 - i * 6.5, x = 4 + s * (15 - i * 0.8); q.tube([V(x + s * 5, y + 4, 17), V(x + s, y + 2, 29 - i), V(4 + s * (5 + i), y - 2, 34 - i)], (t) => 1.9 - t * 0.9, (v) => C('#cdbb8c').lerp(RED, smooth(-0.1, 0.5, noise(v.x * 0.3, v.y * 0.3, v.z * 0.3))), 'spine_01', { sides: 6, steps: 9, wet: 0.7 }); }
  ratlet(q, V(-1, 110, 24), V(-0.35, 0.1, 1), 0.95, 'belly'); ratlet(q, V(9, 103, 25), V(0.5, -0.25, 1), 0.85, 'belly'); q.guts(V(2, 98, 27), 4, 24);
  // --- what he wears: relatives, tied on by the tail ---
  const knot = V(0, 93, 27); for (let i = 0; i < 9; i++) { const a = -2.4 + i * 0.6, r = 27, top = V(Math.sin(a) * r, 92, Math.cos(a) * (r - 2)), at = V(Math.sin(a) * (r + 5), 71 - (i % 3) * 5, Math.cos(a) * (r + 2)), mid = V(Math.sin(a * 0.6) * (r + 3), 92, Math.cos(a * 0.6) * (r + 1)); ratlet(q, at, V(Math.sin(a) * 0.25, -1, Math.cos(a) * 0.25), 1 + (i % 2) * 0.2, 'pelvis', [top, mid, knot]); }
  for (let i = 0; i < 5; i++) q.put(new THREE.TorusKnotGeometry(3.6 + i * 0.3, 1.1, 40, 5, 2 + (i % 2), 3 + (i % 3)).rotateX(i).translate(knot.x + i - 2, knot.y, knot.z + 2), C('#b0736a').multiplyScalar(0.7 + i * 0.1), 'pelvis', 0.5, 0, 1);
  for (const s of [-1, 1]) { ratlet(q, V(s * 33, 160, 2), V(s * 0.7, 0.05, 0.75), 1.5, 'upperarm_' + (s > 0 ? 'l' : 'r')); }
  // cape: royal purple, somebody else's, mostly holes
  const W = 26, H = 26, pos = [], idx = [], edge = [], bones = []; for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const u = i / W * 2 - 1, t = j / H, a = u * (1.35 + 0.25 * t), r = 27 + t * 24 + Math.sin(u * 15 + t * 2) * 3.4 * (0.25 + t), hem = 1 + noise(i * 0.7, 3, 9) * 0.1; pos.push(Math.sin(a) * r * (1.15 - t * 0.1), 158 - t * 145 * hem - Math.abs(u) * 4 * (1 - t), -Math.cos(a) * r * 0.92 - 3 - t * 9); edge.push(j < 3 || j > H - 2); bones.push(t); }
  const gone = (i, j) => j > 4 && noise(i * 0.42 + 5, j * 0.42, 2) > 0.42; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { if (gone(i, j) || (j === H - 1 && i % 3 === 0)) continue; const a = j * (W + 1) + i; idx.push(a, a + W + 1, a + 1, a + 1, a + W + 1, a + W + 2); }
  const cape = new THREE.BufferGeometry(); cape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cape.setIndex(idx); const from = q.w.length / 4, cid = RIG.id.cape, sid = RIG.id.spine_03;
  q.put(cape, (v, i) => { const n = noise(v.x * 0.12, v.y * 0.12, v.z * 0.12); return edge[i] ? C('#c9bea0').lerp(C('#1a1412'), i % 5 === 0 ? 1 : 0).lerp(RED, smooth(0.1, 0.5, n) * 0.7) : C('#7a2690').lerp(C('#2e0b3c'), 0.45 + n * 0.6).lerp(RED, smooth(40, 12, v.y + n * 20) * 0.7); }, 'spine_03', 0.2);
  // a fur collar, so you can see it is a king from the front too
  for (let i = 0; i < 190; i++) { const u = q.r(-1, 1), a = u * 2.35, ring = q.r(0, 1), p = V(Math.sin(a) * (25 + ring * 7), 160 - ring * 8 - Math.max(0, Math.abs(u) - 0.5) * 30, -Math.cos(a) * (19 + ring * 7) - 5), c = q.rnd() > 0.8 ? C('#1a1412') : C('#cfc3a4').lerp(RED, q.r(0, 0.45)); q.spike(p, p.clone().add(V(Math.sin(a) * 9 + q.r(-2, 2), -4, -Math.cos(a) * 9)), 3.6, c, 'spine_03', { sides: 4, steps: 2, bend: V(0, 4, 0), wet: 0.15 }); }
  bones.forEach((t, i) => { const k = (from + i) * 4, c = smooth(0.03, 0.4, t); q.bones[k] = sid; q.w[k] = 1 - c; q.bones[k + 1] = cid; q.w[k + 1] = c; });
  // --- hands and feet ---
  const X = { index: [[86, -3], [92, -2], [97, -2], [103, -1]], middle: [[86, -6.5], [93, -6.5], [99, -6.5], [106, -6.5]], ring: [[86, -10], [92, -10.5], [98, -11], [104, -11]], pinky: [[85, -13], [90, -14], [94, -15], [99, -15]], thumb: [[77, -1], [81, 3], [86, 6], [91, 8]] }, skin = C('#a4665c');
  for (const s of [-1, 1]) {
    for (const f in X) for (let n = 0; n < 3; n++) { const y = f === 'thumb' ? 142 - n * 2 : 144, a = V(s * X[f][n][0], y, X[f][n][1]), b = V(s * X[f][n + 1][0], f === 'thumb' ? y - 2 : y, X[f][n + 1][1]), rig = `${f}_0${n + 1}_${s > 0 ? 'l' : 'r'}`; q.tube([a, a.clone().lerp(b, 0.5), b], (t) => 2.9 - n * 0.35 + 0.5 * Math.cos(t * 6.28), skin, rig, { sides: 7, steps: 5, wet: 0.35, detail: 1 }); if (n === 2) { const d = b.clone().sub(a).normalize(); q.spike(b.clone().addScaledVector(d, -1), b.clone().addScaledVector(d, 10).add(V(0, -3, 0)), 2, C('#2a211a'), rig, { bend: V(0, 2.5, 0), wet: 0.6 }); } }
    for (let i = 0; i < 4; i++) { const x = s * (7 + i * 3.8), o = (i - 1.5) * 2 * s, e = V(x + o, 3, 27 - Math.abs(i - 1) * 1.5), rig = 'ball_' + (s > 0 ? 'l' : 'r'); q.tube([V(x, 5, 12), V(x + o * 0.5, 6.5, 20), e], (t) => 3.4 - t, skin, rig, { sides: 7, steps: 7, wet: 0.35, detail: 1 }); q.spike(e, e.clone().add(V(o * 0.6, -2, 10)), 2, C('#2a211a'), rig, { bend: V(0, 3, 0), wet: 0.6 }); }
  }
  // --- sceptre: a thigh bone, and the last king ---
  const bone = (v) => C('#cdbb8c').lerp(C('#6b4a24'), smooth(0, 0.5, noise(v.x * 0.2, v.y * 0.2, v.z * 0.2))), R = 'hand_r', o = V(-88, 137, 0), Z = Math.PI / 2; q.tube([V(o.x, o.y, -46), V(o.x, o.y + 1, 0), V(o.x, o.y, 52)], (t) => 2.7 + 2.4 * Math.abs(t - 0.5) ** 2 * 4, bone, R, { sides: 8, steps: 16, wet: 0.4 });
  for (const e of [-2.6, 2.6]) q.put(new THREE.SphereGeometry(4.4, 9, 7).translate(o.x + e, o.y, -48), bone, R, 0.4); const sk = (g, c = bone, wet = 0.4, glow = 0) => q.put(g.translate(o.x, o.y, 63), c, R, wet, glow);
  sk(new THREE.SphereGeometry(10.5, 16, 12).scale(0.9, 0.95, 1)); sk(new THREE.BoxGeometry(9.5, 6, 8).translate(0, -7.5, -7)); for (const e of [-1, 1]) { sk(new THREE.SphereGeometry(3, 9, 7).translate(e * 4, -7.4, 1.5), C('#120404')); sk(new THREE.SphereGeometry(1.1, 7, 5).translate(e * 4, -10, 1.5), C('#ff5a1a'), 1, 2.5); } sk(new THREE.ConeGeometry(1.4, 3, 4).rotateX(-Z).translate(0, -9.6, -2.4), C('#120404')); for (let i = 0; i < 6; i++) sk(new THREE.BoxGeometry(1.2, 2, 2.6).translate((i - 2.5) * 1.5, -10.4, -9.5), C('#d8c99a')); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, p = V(o.x + Math.cos(a) * 9, o.y + Math.sin(a) * 9, 68); q.spike(p, V(o.x + Math.cos(a) * 14, o.y + Math.sin(a) * 14, 82), 2.4, metal, R, { sides: 4, wet: 0.7 }); }
  q.tail(C('#a8685f'), 1.05, true, TAIL);
  return q.fur(760, [7, 15], C('#5a4a3e'), (p, n) => p.z < 24 || p.y > 158).done();
}
