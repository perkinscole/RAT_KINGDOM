// All blood and body parts are generated here. Nothing is loaded.
import * as THREE from 'three';
import { rand, pick, clamp, page } from './util.js';

const PIXELS = 39;          // stain detail, per metre of ground
const DROPS = 2600;
const SLICES = 8, TICK = 1 / 15; // blood on the ground dries a slice at a time, so no frame has to do it all
const CELL = 0.5;           // coarse copy on the CPU, to know who is standing in blood

const smooth = (g, pts) => { g.beginPath(); const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (i) g.quadraticCurveTo(a[0], a[1], mx, my); else g.moveTo(mx, my); } const a = pts[0], b = pts[1]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); g.fill(); };

// 4 x 2 sheet: four splats, a pool, a directional spray, a smear and a footprint.
function splatAtlas() {
  const S = 256, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2;
  const g = c.getContext('2d'); g.fillStyle = '#fff';
  const cell = (i, fn) => { g.save(); g.beginPath(); g.rect((i % 4) * S, ((i / 4) | 0) * S, S, S); g.clip(); g.translate((i % 4) * S + S / 2, ((i / 4) | 0) * S + S / 2); fn(); g.restore(); };
  const blob = (x, y, r, wob, n = 14) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, q = r * (1 + rand(-wob, wob)); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } smooth(g, p); };
  for (let i = 0; i < 4; i++) cell(i, () => {
    blob(0, 0, 42, 0.35, 18);
    for (let j = 0; j < 13; j++) { const a = rand(Math.PI * 2), l = rand(45, 108), w = rand(3, 9), dx = Math.cos(a), dy = Math.sin(a); g.beginPath(); g.moveTo(-dy * w, dx * w); g.lineTo(dx * l, dy * l); g.lineTo(dy * w, -dx * w); g.fill(); blob(dx * l, dy * l, w * rand(0.8, 1.6), 0.2, 8); }
    for (let j = 0; j < 22; j++) { const a = rand(Math.PI * 2), l = rand(50, 120); blob(Math.cos(a) * l, Math.sin(a) * l, rand(1, 5), 0.2, 7); }
  });
  cell(4, () => blob(0, 0, 98, 0.12, 22));
  cell(5, () => { for (let j = 0; j < 60; j++) { const x = rand(-110, 110), s = (x + 120) / 230; blob(x, rand(-60, 60) * s, rand(2, 11) * (1.3 - s), 0.25, 8); } g.beginPath(); g.moveTo(-120, 0); g.quadraticCurveTo(-20, -26, 70, -8); g.quadraticCurveTo(-20, 22, -120, 0); g.fill(); });
  cell(6, () => { g.filter = 'blur(2px)'; for (let j = 0; j < 16; j++) { g.globalAlpha = rand(0.3, 0.9); g.fillRect(rand(-120, -70), rand(-34, 30), rand(100, 220), rand(2, 9)); } });
  cell(7, () => { g.beginPath(); g.ellipse(0, -28, 30, 46, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 52, 23, 26, 0, 0, 7); g.fill(); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

class Ground {
  constructor(renderer) {
    this.renderer = renderer;
    this.tex = { value: null }; this.area = { value: new THREE.Vector4() }; this.texel = { value: new THREE.Vector2() };
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
    this.max = 512; this.n = 0;
    const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.PlaneGeometry(1, 1).index; g.attributes = { ...new THREE.PlaneGeometry(1, 1).attributes };
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4);
    g.setAttribute('iA', this.a); g.setAttribute('iB', this.b);
    this.geo = g;
    const m = new THREE.ShaderMaterial({
      uniforms: { atlas: { value: splatAtlas() }, area: this.area }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `uniform vec4 area; attribute vec4 iA; attribute vec4 iB; varying vec2 vUv; varying float vK;
        void main() { float c = cos(iB.y), s = sin(iB.y); vec2 p = position.xy * iA.zw; p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + iA.xy;
          vec2 cell = vec2(mod(iB.x, 4.0), 1.0 - floor(iB.x / 4.0)); vUv = (uv * 0.98 + 0.01 + cell) / vec2(4.0, 2.0); vK = iB.z;
          gl_Position = vec4((p - vec2(area.x, -area.y)) / area.zw * 2.0, 0.0, 1.0); }`,
      fragmentShader: 'uniform sampler2D atlas; varying vec2 vUv; varying float vK; void main() { gl_FragColor = vec4(vec2(texture2D(atlas, vUv).a * vK), 0.0, 0.0); }', // red: wet. green: the stain it leaves
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false;
    // Takes a little wetness, and less of the stain, off one slice. Thin edges go first, so pools shrink as they dry.
    this.dry = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uFrom: { value: 0 }, uWide: { value: 0 }, uLoss: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.ReverseSubtractEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: 'uniform float uFrom, uWide; void main() { gl_Position = vec4((uFrom + (position.x * 0.5 + 0.5) * uWide) * 2.0 - 1.0, position.y, 0.0, 1.0); }', fragmentShader: 'uniform vec2 uLoss; void main() { gl_FragColor = vec4(uLoss, 0.0, 0.0); }' })); this.dry.frustumCulled = false; this.dry.renderOrder = -1;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh, this.dry); this.slice = this.due = this.damp = 0; this.calm = false;
  }
  // Which patch of the world can hold stains: centre and size in metres.
  setField({ x, z, w, h }) {
    this.target?.dispose(); this.f = { x, z, w, h, nx: Math.ceil(w / CELL), nz: Math.ceil(h / CELL) }; const W = Math.min(4096, Math.round(w * PIXELS)), H = Math.min(4096, Math.round(h * PIXELS));
    this.target = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.target.texture.anisotropy = 8;
    this.tex.value = this.target.texture; this.area.value.set(x, z, w, h); this.texel.value.set(1 / W, 1 / H); this.grid = new Float32Array(this.f.nx * this.f.nz); this.clear();
  }
  cell(x, z) { const f = this.f, i = Math.floor((x - f.x + f.w / 2) / CELL), j = Math.floor((z - f.z + f.h / 2) / CELL); return i >= 0 && j >= 0 && i < f.nx && j < f.nz ? j * f.nx + i : -1; }
  clear() { const r = this.renderer, old = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setRenderTarget(this.target); r.setClearColor(0, 0); r.clear(); r.setRenderTarget(null); r.setClearColor(old, a); this.grid.fill(0); this.n = this.damp = 0; }
  // angle: 0 points the stamp along +x. World z runs down the texture.
  stamp(x, z, w, h, cell, angle, k) {
    if (this.n >= this.max) return;
    const i = this.n++; this.a.setXYZW(i, x, -z, w, h); this.b.setXYZW(i, cell, -angle, k, 0);
    const c = w > 0.4 ? this.cell(x, z) : -1; if (c >= 0) this.grid[c] += w * w * k * 0.5;
  }
  wet(x, z) { const c = this.cell(x, z); return c < 0 ? 0 : this.grid[c]; }
  flush(dt = 0) {
    // Wet blood lasts about 45 seconds, or 27 when someone is on a small screen. Its stain lasts two minutes.
    if (this.n) this.damp = 150; this.damp -= dt; this.due = this.damp > 0 ? Math.min(this.due + dt / TICK, SLICES) : 0;
    const k = Math.min(Math.floor(this.due), SLICES - this.slice), u = this.dry.material.uniforms; this.dry.visible = k > 0;
    if (k) { u.uFrom.value = this.slice / SLICES; u.uWide.value = k / SLICES; u.uLoss.value.set(this.calm ? 5 : 3, 1).divideScalar(255); this.due -= k; this.slice += k; if (this.slice === SLICES) { this.slice = 0; const g = this.grid; for (let i = 0; i < g.length; i++) g[i] *= 0.95; } }
    if (!this.n && !k) return;
    this.mesh.visible = this.n > 0; this.geo.instanceCount = this.n; this.a.needsUpdate = this.b.needsUpdate = true;
    const r = this.renderer, auto = r.autoClear; r.autoClear = false; r.setRenderTarget(this.target); r.render(this.scene, this.cam); r.setRenderTarget(null); r.autoClear = auto; this.n = 0;
  }
  // Adds wet, shiny blood, and the dull stains it dries to, to any flat ground material.
  apply(material) {
    const surface = material.onBeforeCompile; material.onBeforeCompile = (s, r) => {
      s.uniforms.bloodTex = this.tex; s.uniforms.bloodArea = this.area; s.uniforms.bloodTexel = this.texel;
      s.vertexShader = 'varying vec3 vWorldB;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWorldB = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = `uniform sampler2D bloodTex; uniform vec4 bloodArea; uniform vec2 bloodTexel; varying vec3 vWorldB;
        vec2 bloodTwo(vec2 o) { return texture2D(bloodTex, vec2(vWorldB.x - bloodArea.x, bloodArea.y - vWorldB.z) / bloodArea.zw + 0.5 + o).rg; } float bloodAt(vec2 o) { return bloodTwo(o).r; }\n` + s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 bin = step(abs(vec2(vWorldB.x - bloodArea.x, vWorldB.z - bloodArea.y)), bloodArea.zw * 0.5); vec2 b2 = bloodTwo(vec2(0.0)) * bin.x * bin.y; float bl = b2.r; float wet = smoothstep(0.1, 0.3, bl); float thick = smoothstep(0.3, 1.0, bl);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.5, 0.2, 0.18) + vec3(0.022, 0.001, 0.002), smoothstep(0.1, 0.35, b2.g) * 0.85);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.25, 0.003, 0.006), vec3(0.09, 0.0, 0.002), thick), wet * 0.95);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.18, wet);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec2 ex = vec2(bloodTexel.x, 0.0), ey = vec2(0.0, bloodTexel.y); vec2 gr = vec2(bloodAt(ex) - bloodAt(-ex), bloodAt(ey) - bloodAt(-ey));
            vec3 up = normalize((viewMatrix * vec4(-gr.x * 0.9, 1.0, gr.y * 0.9, 0.0)).xyz); normal = normalize(mix(normal, up, wet * 0.85)); }`);
      surface?.call(material, s, r);
    };
  }
}

const rough = (geo, k) => { const p = geo.attributes.position, seen = {}; for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); const s = seen[key] ??= 1 + rand(-k, k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); } return geo; };

function gibKinds() {
  const gut = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.3, 0, 0], [-0.18, 0.05, 0.12], [-0.05, 0, -0.08], [0.08, 0.05, 0.1], [0.2, 0, -0.06], [0.32, 0.03, 0.05]].map((p) => new THREE.Vector3(...p))), 16, 0.045, 6);
  const rib = new THREE.TorusGeometry(0.15, 0.022, 5, 9, Math.PI);
  const bone = new THREE.CylinderGeometry(0.025, 0.025, 0.28, 6);
  const eye = new THREE.SphereGeometry(0.06, 10, 8), col = [];
  for (let i = 0; i < eye.attributes.position.count; i++) { const z = eye.attributes.position.getZ(i); const c = z > 0.05 ? [0.01, 0.01, 0.01] : z > 0.036 ? [0.5, 0.35, 0.02] : [0.9, 0.85, 0.75]; col.push(...c); }
  eye.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const tail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.4, 0, 0], [-0.1, 0.04, 0.1], [0.2, 0, -0.06], [0.5, 0, 0.08]].map((p) => new THREE.Vector3(...p))), 12, 0.028, 5);
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.28, flatShading: true, ...o });
  return {
    meat: { geo: rough(new THREE.IcosahedronGeometry(0.12, 1), 0.3), mat: std(0x7a0a0c), cap: 260, r: 0.09 },
    fat: { geo: rough(new THREE.IcosahedronGeometry(0.09, 1), 0.35), mat: std(0xc0564a), cap: 120, r: 0.07 },
    gut: { geo: gut, mat: std(0xb0413e, { flatShading: false, roughness: 0.2 }), cap: 100, r: 0.05 },
    rib: { geo: rib, mat: std(0xd8c9a8, { roughness: 0.6 }), cap: 100, r: 0.04 },
    bone: { geo: bone, mat: std(0xe2d6ba, { roughness: 0.6 }), cap: 100, r: 0.04 },
    eye: { geo: eye, mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1 }), cap: 90, r: 0.06 },
    tail: { geo: tail, mat: std(0xd08d72, { roughness: 0.6 }), cap: 80, r: 0.03 },
  };
}

// Blood on the camera lens.
class Lens {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.blobs = []; }
  add(n, size = 1) {
    if (this.calm) n = Math.ceil(n / 2);
    for (let i = 0; i < n && this.blobs.length < 40; i++) {
      const edge = this.calm || Math.random() < 0.7; let x = rand(), y = rand();
      if (edge) { if (Math.random() < 0.5) x = pick([rand(0.12), 1 - rand(0.12)]); else y = pick([rand(0.12), 1 - rand(0.15)]); }
      const pts = []; for (let j = 0; j < 12; j++) pts.push(rand(0.65, 1.25));
      this.blobs.push({ x, y, r: rand(0.008, 0.032) * size, pts, life: rand(2, 4), t: 0, drip: Math.random() < 0.6 ? rand(0.015, 0.05) : 0, len: 0, sats: Array.from({ length: 5 }, () => [rand(-2.4, 2.4), rand(-2.4, 2.4), rand(0.08, 0.3)]) });
    }
  }
  clear() { this.blobs.length = 0; this.g.clearRect(0, 0, this.c.width, this.c.height); this.dirty = false; }
  update(dt) {
    const { c, g } = this; if (!this.blobs.length && !this.dirty) return;
    if (c.width !== page.w || c.height !== page.h) { c.width = page.w; c.height = page.h; }
    g.clearRect(0, 0, c.width, c.height); this.dirty = this.blobs.length > 0;
    const H = c.height;
    this.blobs = this.blobs.filter((b) => (b.t += dt) < b.life);
    for (const b of this.blobs) {
      b.len += b.drip * dt * Math.max(0, 1 - b.t / b.life);
      const x = b.x * c.width, y = b.y * H, r = b.r * H; g.globalAlpha = 0.78 * clamp((b.life - b.t) / 1.2, 0, 1); g.fillStyle = '#5c0206';
      smooth(g, b.pts.map((q, i) => [x + Math.cos(i / 12 * 6.283) * r * q, y + Math.sin(i / 12 * 6.283) * r * q]));
      for (const s of b.sats) { g.beginPath(); g.arc(x + s[0] * r, y + s[1] * r, s[2] * r, 0, 7); g.fill(); }
      if (b.len > 0) { g.beginPath(); g.moveTo(x - r * 0.3, y); g.lineTo(x - r * 0.12, y + r + b.len * H); g.arc(x, y + r + b.len * H, r * 0.17, Math.PI, 0, true); g.lineTo(x + r * 0.3, y); g.fill(); }
    }
    g.globalAlpha = 1;
  }
}

export class Gore {
  constructor(renderer, scene, lensCanvas) {
    this.ground = new Ground(renderer); this.lens = new Lens(lensCanvas);
    this.p = new Float32Array(DROPS * 3); this.v = new Float32Array(DROPS * 3); this.s = new Float32Array(DROPS); this.head = 0;
    this.drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x8a0508, roughness: 0.15, emissive: 0x2a0002 }), DROPS);
    this.drops.frustumCulled = false; this.drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.drops);
    this.kinds = gibKinds();
    for (const k of Object.values(this.kinds)) { k.mesh = new THREE.InstancedMesh(k.geo, k.mat, k.cap); k.mesh.frustumCulled = false; k.mesh.castShadow = true; k.mesh.count = 0; k.list = []; scene.add(k.mesh); }
    this.jets = [];
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.c = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
  }
  setField(f) { this.ground.setField(f); }
  // For small screens: still plenty of blood, but it dries sooner and keeps to the edges of the lens.
  set calm(on) { this.ground.calm = this.lens.calm = on; }
  reset() { this.ground.clear(); this.lens.clear(); this.s.fill(0); this.jets.length = 0; for (const k of Object.values(this.kinds)) k.list.length = 0; }
  drop(x, y, z, vx, vy, vz, size) { const i = this.head; this.head = (i + 1) % DROPS; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.s[i] = size; }
  // A spray of n drops heading along (dx, dz).
  spray(x, y, z, dx, dz, n, force = 5, spread = 0.6) {
    for (let i = 0; i < n; i++) { const f = force * rand(0.2, 1.1), a = rand(-spread, spread), c = Math.cos(a), s = Math.sin(a); this.drop(x, y, z, (dx * c - dz * s) * f, rand(0.5, 4.5) * (0.4 + force * 0.12), (dx * s + dz * c) * f, rand(0.018, 0.06)); }
    this.ground.stamp(x + dx * rand(0.6, 1.2), z + dz * rand(0.6, 1.2), force * 0.3, force * 0.17, 5, Math.atan2(dz, dx), 0.55);
  }
  burst(x, y, z, n, force = 5) { for (let i = 0; i < n; i++) { const a = rand(6.283), f = force * rand(0.1, 1); this.drop(x, y, z, Math.cos(a) * f, rand(1, 1.3) * force * rand(0.3, 1), Math.sin(a) * f, rand(0.02, 0.075)); } }
  pool(x, z, size, k = 0.7) { this.ground.stamp(x, z, size, size, Math.random() < 0.6 ? (rand(4) | 0) : 4, rand(6.283), k); }
  smear(x, z, angle, size = 0.6) { this.ground.stamp(x, z, size, size * 0.5, 6, angle, 0.4); }
  foot(x, z, yaw, k) { this.ground.stamp(x, z, 0.24, 0.3, 7, Math.PI / 2 - yaw - Math.PI / 2, k); }
  gib(kind, x, y, z, vx, vy, vz, scale = 1) {
    const k = this.kinds[kind]; if (k.list.length >= k.cap) k.list.shift();
    k.list.push({ x, y, z, vx, vy, vz, q: new THREE.Quaternion().random(), ax: rand(-1, 1), ay: rand(-1, 1), az: rand(-1, 1), w: rand(5, 18), s: scale * rand(0.75, 1.3), t: 0, life: rand(14, 24), rest: false });
  }
  // Turns something of the given size into soup.
  explode(x, y, z, size, dx = 0, dz = 0, force = 5) {
    const n = Math.ceil(5 * size), go = (kind, c, s = 1) => { for (let i = 0; i < c; i++) { const a = rand(6.283), f = force * rand(0.15, 0.9); this.gib(kind, x, y, z, Math.cos(a) * f + dx * force * 0.6, rand(2.5, 5) + force * rand(0.3), Math.sin(a) * f + dz * force * 0.6, s * Math.min(2, 0.55 + size * 0.45)); } };
    go('meat', n); go('fat', Math.ceil(n * 0.4)); go('gut', Math.ceil(size * 1.2)); go('rib', Math.round(size * 1.6)); go('bone', Math.round(size)); if (Math.random() < 0.75) go('eye', 1 + (Math.random() < 0.6)); if (Math.random() < 0.6) go('tail', 1);
    this.burst(x, y, z, Math.ceil(34 * size), force); this.pool(x, z, 1.5 + size * 0.9, 0.8); this.pool(x + rand(-0.6, 0.6), z + rand(-0.6, 0.6), 1 + size, 0.6);
  }
  // A severed end that keeps squirting. "at" is any object with x, y, z.
  jet(at, dx, dz, life = 1.1) { this.jets.push({ at, dx, dz, t: 0, life, acc: 0 }); }
  update(dt) {
    for (const j of this.jets) { j.t += dt; j.acc += dt * 90 * (0.5 + 0.5 * Math.sin(j.t * 16)) * (1 - j.t / j.life); while (j.acc > 1) { j.acc--; this.drop(j.at.x, (j.at.y || 0) + 0.25, j.at.z, j.dx * rand(1, 3) + rand(-0.5, 0.5), rand(1.5, 4.5) * (1 - j.t / j.life * 0.6), j.dz * rand(1, 3) + rand(-0.5, 0.5), rand(0.02, 0.05)); } }
    this.jets = this.jets.filter((j) => j.t < j.life);
    const { p, v, s, m, q, a, b, c, up } = this; let n = 0;
    for (let i = 0; i < DROPS; i++) {
      if (!s[i]) continue;
      const k = i * 3; v[k + 1] -= 15 * dt; p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt;
      if (p[k + 1] < 0.02) { const r = s[i] * rand(5, 9), sp = Math.hypot(v[k], v[k + 2]); this.ground.stamp(p[k], p[k + 2], r * (1 + sp * 0.16), r, rand(4) | 0, Math.atan2(v[k + 2], v[k]), rand(0.35, 0.8)); s[i] = 0; continue; }
      const sp = Math.hypot(v[k], v[k + 1], v[k + 2]) || 1; a.set(v[k] / sp, v[k + 1] / sp, v[k + 2] / sp); q.setFromUnitVectors(up, a);
      m.compose(b.set(p[k], p[k + 1], p[k + 2]), q, c.set(s[i], s[i] * (1 + sp * 0.28), s[i])); this.drops.setMatrixAt(n++, m);
    }
    this.drops.count = n; this.drops.instanceMatrix.needsUpdate = true;
    for (const k of Object.values(this.kinds)) {
      let i = 0;
      k.list = k.list.filter((g) => (g.t += dt) < g.life);
      for (const g of k.list) {
        if (!g.rest) {
          g.vy -= 17 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; q.setFromAxisAngle(a.set(g.ax, g.ay, g.az).normalize(), g.w * dt); g.q.premultiply(q);
          const r = k.r * g.s;
          if (g.y < r) { g.y = r; const hit = -g.vy; if (hit > 1) this.pool(g.x, g.z, rand(0.3, 0.75) * g.s, 0.6); else this.smear(g.x, g.z, Math.atan2(g.vz, g.vx), 0.35 * g.s); g.vy = hit * 0.32; g.vx *= 0.55; g.vz *= 0.55; g.w *= 0.6; if (hit < 0.9 && Math.hypot(g.vx, g.vz) < 0.4) { g.rest = true; g.y = r * 0.8; } }
        }
        const f = clamp((g.life - g.t) / 1.5, 0, 1) * g.s; m.compose(b.set(g.x, g.y, g.z), g.q, c.setScalar(f)); k.mesh.setMatrixAt(i++, m);
      }
      k.mesh.count = i; k.mesh.instanceMatrix.needsUpdate = true;
    }
    this.ground.flush(dt); this.lens.update(dt);
  }
  // Kicks loose bits away, for explosions and running feet.
  kick(x, z, radius, force) { for (const k of Object.values(this.kinds)) for (const g of k.list) { const dx = g.x - x, dz = g.z - z, d = Math.hypot(dx, dz); if (d < radius) { const f = force * (1 - d / radius) / (d || 1); g.vx = dx * f; g.vz = dz * f; g.vy = rand(1, 3) * force * 0.25; g.rest = false; g.w = rand(6, 16); } } }
}
