// The camera's eye: corners darken, fires bleed light, and the colours are graded like a film.
// It also watches the clock, and gives up the finer things one by one if the computer falls behind.
import * as THREE from 'three';
import { touch } from './util.js';

const QUAD = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const pass = (uniforms, frag) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 vUv;\n' + frag });
const T = () => ({ value: null }), target = (o) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
// Best first. ratio: sharpness. ao: shading in corners. fur: layers on the big rats. shadow: map size.
export const LEVELS = [{ ratio: 1.5, ao: 1, fur: 1 }, { ratio: 1.25, ao: 1, fur: 0.6 }, { ratio: 1, ao: 1, fur: 0.6 }, { ratio: 1, ao: 0, fur: 0 }, { ratio: 0.75, ao: 0, fur: 0 }];

export class Look {
  constructor(renderer) {
    // The picture's spare number (alpha) says what is there, so that the last pass can draw edges: 8 for a live rat, -8 for a
    // knight, 1 for the rest. Glass, smoke and light are drawn over it without changing it.
    const gl = renderer.getContext(), mix = gl.blendFuncSeparate.bind(gl); gl.blendFuncSeparate = (a, b) => mix(a, b, gl.ZERO, gl.ONE);
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.tri = new THREE.Mesh(QUAD); this.tri.frustumCulled = false; this.scene.add(this.tri); this.level = 0; this.grade = { cool: new THREE.Vector3(0.9, 0.96, 1.1), warm: new THREE.Vector3(1.06, 1, 0.92) };
    this.main = target({ depthBuffer: true, samples: touch ? 2 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.ao = target({ type: THREE.UnsignedByteType }); this.ao2 = target({ type: THREE.UnsignedByteType }); this.steps = Array.from({ length: 6 }, () => target());
    this.shade = pass({ tDepth: T(), uInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() } }, /* glsl */`
      uniform sampler2D tDepth; uniform mat4 uInv, uProj; uniform vec2 uPx;
      vec3 at(vec2 u) { vec4 p = uInv * vec4(vec3(u, texture2D(tDepth, u).x) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
      void main() {
        vec3 p = at(vUv); if (p.z < -90.0) { gl_FragColor = vec4(1.0); return; }
        vec3 a = at(vUv + vec2(uPx.x, 0.0)) - p, b = p - at(vUv - vec2(uPx.x, 0.0)), c = at(vUv + vec2(0.0, uPx.y)) - p, d = p - at(vUv - vec2(0.0, uPx.y)); vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
        float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, dark = 0.0, R = 0.75, size = R * uProj[1][1] * 0.5 / -p.z;
        for (int i = 0; i < 11; i++) { float k = (float(i) + 0.5) / 11.0, g = spin + float(i) * 2.39996; vec2 o = vec2(cos(g) * uProj[0][0] / uProj[1][1], sin(g)) * sqrt(k) * min(size, 0.2); vec3 v = at(vUv + o) - p; float l = dot(v, v); dark += max(0.0, dot(n, v) - 0.02 + p.z * 0.0008) / (l + 0.012) * max(0.0, 1.0 - l / (R * R)) * sqrt(l + 0.012); }
        gl_FragColor = vec4(vec3(clamp(1.0 - dark / 11.0 * 2.6, 0.0, 1.0)), 1.0);
      }`);
    this.soft = pass({ tMap: T(), tDepth: T(), uPx: { value: new THREE.Vector2() }, uNear: { value: new THREE.Vector2() } }, /* glsl */`
      uniform sampler2D tMap, tDepth; uniform vec2 uPx, uNear; float z(vec2 u) { return uNear.x * uNear.y / (uNear.y - texture2D(tDepth, u).x * (uNear.y - uNear.x)); }
      void main() { float c = z(vUv), s = 0.0, w = 0.0; for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { vec2 u = vUv + vec2(i, j) * uPx; float k = max(0.0, 1.0 - abs(z(u) - c) * 2.0) + 0.001; s += texture2D(tMap, u).r * k; w += k; } gl_FragColor = vec4(vec3(s / w), 1.0); }`);
    this.down = pass({ tMap: T(), uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } }, /* glsl */`
      uniform sampler2D tMap; uniform vec2 uPx; uniform float uFirst; vec3 s(float x, float y) { vec3 c = min(texture2D(tMap, vUv + vec2(x, y) * uPx).rgb, vec3(24.0)); if (uFirst > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.7, 1.7, l) / (1.0 + l * 0.12); } return c; }
      void main() { gl_FragColor = vec4(s(0.0, 0.0) * 0.25 + (s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0)) * 0.125 + (s(-2.0, 0.0) + s(2.0, 0.0) + s(0.0, -2.0) + s(0.0, 2.0)) * 0.0625, 1.0); }`);
    this.up = pass({ tMap: T(), uPx: { value: new THREE.Vector2() } }, 'uniform sampler2D tMap; uniform vec2 uPx; vec3 s(float x, float y) { return texture2D(tMap, vUv + vec2(x, y) * uPx).rgb; } void main() { gl_FragColor = vec4((s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0) + 2.0 * (s(-1.0, 0.0) + s(1.0, 0.0) + s(0.0, -1.0) + s(0.0, 1.0)) + 4.0 * s(0.0, 0.0)) / 16.0, 1.0); }'); Object.assign(this.up, { blending: THREE.AdditiveBlending, transparent: true });
    this.last = pass({ tMap: T(), tGlow: T(), tShade: T(), tDepth: T(), uEdge: { value: new THREE.Vector3() }, uMen: { value: 0 }, uKnights: { value: 1 }, uMan: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uHue: { value: Array.from({ length: 4 }, () => new THREE.Color()) }, uAo: { value: 1 }, uExp: { value: 1 }, uTime: { value: 0 }, uCool: { value: this.grade.cool }, uWarm: { value: this.grade.warm } }, /* glsl */`
      uniform sampler2D tMap, tGlow, tShade; uniform vec3 uEdge, uHue[4]; uniform vec4 uMan[4]; uniform int uMen; uniform float uKnights; uniform float uAo, uExp, uTime; uniform vec3 uCool, uWarm;
      vec3 agx(vec3 v) { // Troy Sobotka's film curve, in the short form by Benjamin Wrensch
        const mat3 A = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104), B = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
        v = clamp((log2(max(A * v, vec3(1e-10))) + 12.47393) / 16.5, 0.0, 1.0); vec3 x2 = v * v, x4 = x2 * x2; v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
        float l = dot(v, vec3(0.2126, 0.7152, 0.0722)); v = pow(max(v, 0.0), vec3(1.32)); l = dot(v, vec3(0.2126, 0.7152, 0.0722)); return clamp(B * (l + 1.32 * (v - l)), 0.0, 1.0);
      }
      // The highest and lowest spare number in a ring around here.
      vec2 ring(float k) { vec2 o = vec2(1.0); for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854 + 0.39, v = texture2D(tMap, vUv + vec2(cos(a), sin(a)) * uEdge.xy * k).a; o = vec2(max(o.x, v), min(o.y, v)); } return o; }
      // Whose edge this is: the knight standing nearest. uMan holds feet and head on the screen.
      vec3 hue() {
        vec2 k = vec2(uEdge.y / uEdge.x, 1.0), p = vUv * k; float best = 1e9; vec3 h = vec3(1.0);
        for (int i = 0; i < 4; i++) { if (i >= uMen) break; vec2 a = uMan[i].xy * k, b = uMan[i].zw * k - a, q = p - a; float d = length(q - b * clamp(dot(q, b) / max(dot(b, b), 1e-6), 0.0, 1.0)); if (d < best) { best = d; h = uHue[i]; } } return h;
      }
      void main() {
        vec4 all = texture2D(tMap, vUv); vec3 c = all.rgb; float l = dot(c, vec3(0.3, 0.6, 0.1)); c *= mix(1.0, texture2D(tShade, vUv).r, uAo * 0.85 / (1.0 + l * 1.6)); c += texture2D(tGlow, vUv).rgb * 0.22;
        c *= uExp; l = dot(c, vec3(0.3, 0.6, 0.1)); c *= mix(uCool, uWarm, smoothstep(0.02, 0.6, l)); vec2 e = vUv - 0.5; c *= 1.0 - dot(e, e) * 0.75; c = agx(c);
        vec2 near = ring(1.0), far = ring(1.9); float man = smoothstep(-3.0, 0.0, all.a); // 0 on a knight, who is never drawn over
        c = mix(c, vec3(1.0, 0.94, 0.78), smoothstep(4.0, 7.0, near.x) * (1.0 - smoothstep(4.0, 7.0, all.a)) * man * uEdge.z); c = mix(c, vec3(0.02, 0.01, 0.015), (1.0 - smoothstep(-5.0, -2.0, far.y)) * man * 0.8 * uKnights); if (near.y < -2.0) c = mix(c, hue(), (1.0 - smoothstep(-5.0, -2.0, near.y)) * man * uKnights);
        c += (fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.018; gl_FragColor = vec4(c, 1.0);
      }`);
  }
  size(w, h) { this.w = w; this.h = h; this.edges(this.small); const L = LEVELS[this.level], k = Math.min(devicePixelRatio, L.ratio); this.r.setPixelRatio(k); this.r.setSize(w, h, false); const W = Math.max(8, Math.floor(w * k)), H = Math.max(8, Math.floor(h * k)); this.main.setSize(W, H); this.ao.setSize(W >> 1, H >> 1); this.ao2.setSize(W >> 1, H >> 1); this.steps.forEach((t, i) => t.setSize(Math.max(1, W >> (i + 1)), Math.max(1, H >> (i + 1)))); }
  // Small screens get thicker, stronger edges.
  // who: 'all', 'rats' or 'none' get edges.
  edges(small, who = this.edged || 'all') { this.small = small; this.edged = who; this.last.uniforms.uKnights.value = who === 'all' ? 1 : 0; const px = (small ? 0.0042 : 0.0026) * this.h; this.last.uniforms.uEdge.value.set(px / this.w, px / this.h, who === 'none' ? 0 : small ? 0.9 : 0.5); }
  // Where the knights are and what colour each one's edge is.
  men(players, camera) {
    const u = this.last.uniforms, v = this.v ??= new THREE.Vector3(); let n = 0;
    for (const p of players) { if (n > 3) break; const m = u.uMan.value[n]; v.set(p.x, 0, p.z).project(camera); m.x = v.x * 0.5 + 0.5; m.y = v.y * 0.5 + 0.5; v.set(p.x, p.down ? 0.3 : 1.8, p.z).project(camera); m.z = v.x * 0.5 + 0.5; m.w = v.y * 0.5 + 0.5; u.uHue.value[n++].set(p.info.css).convertLinearToSRGB(); } u.uMen.value = n;
  }
  draw(mat, to, clear = true) { this.tri.material = mat; const a = this.r.autoClear; this.r.autoClear = clear; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); this.r.autoClear = a; }
  render(scene, camera) {
    const r = this.r, L = LEVELS[this.level], tone = r.toneMapping, px = (m, t) => m.uniforms.uPx.value.set(1 / t.width, 1 / t.height); r.setRenderTarget(this.main); r.render(scene, camera); r.toneMapping = THREE.NoToneMapping; const u = this.last.uniforms, info = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (L.ao) { const s = this.shade.uniforms, q = this.soft.uniforms; s.tDepth.value = q.tDepth.value = this.main.depthTexture; s.uInv.value.copy(camera.projectionMatrixInverse); s.uProj.value.copy(camera.projectionMatrix); px(this.shade, this.main); this.draw(this.shade, this.ao); q.tMap.value = this.ao.texture; q.uNear.value.set(camera.near, camera.far); px(this.soft, this.ao); this.draw(this.soft, this.ao2); }
    let from = this.main; this.steps.forEach((t, i) => { this.down.uniforms.tMap.value = from.texture; this.down.uniforms.uFirst.value = i ? 0 : 1; px(this.down, from); this.draw(this.down, t); from = t; });
    for (let i = this.steps.length - 1; i > 0; i--) { this.up.uniforms.tMap.value = this.steps[i].texture; px(this.up, this.steps[i]); this.draw(this.up, this.steps[i - 1], false); }
    u.tMap.value = this.main.texture; u.tGlow.value = this.steps[0].texture; u.tShade.value = this.ao2.texture; u.uAo.value = L.ao; u.uExp.value = r.toneMappingExposure; u.uTime.value = (u.uTime.value + 7.13) % 100; this.draw(this.last, null); r.toneMapping = tone; r.shadowMap.autoUpdate = info;
  }
  // Slow for two seconds: drop a level. It never climbs back by itself, so it cannot flicker between two looks.
  // If even the plainest look is no faster, drawing was never the trouble (a laptop saving power, say): go back up and stay there.
  watch(ms) {
    if (ms > 250 || this.settled) return; this.avg = (this.avg ?? 12) + (ms - (this.avg ?? 12)) * 0.03; this.slow = this.avg > 21 ? (this.slow || 0) + ms : 0; if (this.slow < 2000) return;
    this.first ??= this.avg; const set = (l) => { this.level = l; this.size(this.w, this.h); this.onLevel?.(LEVELS[l]); }; if (this.level < LEVELS.length - 1) { set(this.level + 1); this.avg = 14; this.slow = -3000; } else { this.settled = true; if (this.avg > this.first * 0.92) set(Math.max(1, this.least || 0)); }
  }
}

// A sky for things to reflect: dark overhead, pale at the horizon, a moon, and firelight low down.
export function reflections(renderer, k) {
  const W = 64, H = 32, d = new Float32Array(W * H * 4), top = new THREE.Color(k.back).multiplyScalar(1.6), rim = new THREE.Color(k.top).multiplyScalar(0.34), low = new THREE.Color(k.low).multiplyScalar(0.35), moon = new THREE.Color(k.sun), c = new THREE.Color();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = ((H - 1 - y) / (H - 1) - 0.5) * Math.PI, a = (x / W) * Math.PI * 2, up = Math.sin(e); c.copy(up > 0 ? rim : low); if (up > 0) c.lerp(top, Math.min(1, up * 1.5)); const m = Math.max(0, Math.cos(e) * Math.cos(0.85) * Math.cos(a - 4.0) + up * Math.sin(0.85)); const g = m ** 60 * 14 + m ** 8 * 0.7, f = Math.exp(-((e - 0.1) ** 2) * 40) * (0.5 + 0.5 * Math.sin(a * 5)) ** 4 * 0.9; d.set([c.r + moon.r * g + f, c.g + moon.g * g + f * 0.45, c.b + moon.b * g + f * 0.14, 1], (y * W + x) * 4); }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true;
  const p = new THREE.PMREMGenerator(renderer), out = p.fromEquirectangular(t).texture; t.dispose(); p.dispose(); return out;
}

// Fires: a card that always faces the camera, with a flame drawn on it, and sparks drifting up.
const NOISE = 'float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }';
export class Fires {
  constructor(scene, max = 64) {
    this.time = { value: 0 }; const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), glow = { transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
    this.flames = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ ...glow, uniforms: { uTime: this.time }, vertexShader: `varying vec2 vUv; varying float vSeed; void main() { vUv = uv; vec3 o = instanceMatrix[3].xyz; float s = length(instanceMatrix[1].xyz); vSeed = o.x * 3.7 + o.z * 1.9; vec4 c = viewMatrix * vec4(o, 1.0); vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz + vec3(0.0, 0.5, 0.0)); c.xyz += vec3(1.0, 0.0, 0.0) * position.x * s * 1.05 + up * (position.y * 1.55 - 0.12) * s; c.z += 0.25 * s; gl_Position = projectionMatrix * c; }`,
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vSeed; ${NOISE}
        void main() { float t = uTime * 1.7 + vSeed, y = vUv.y; vec2 q = vec2(vUv.x * 2.6 + vSeed, y * 1.9 - t); float a = n2(q * 1.3), b = n2(q * 2.9 + 7.0), c = n2(q * 6.1 + 3.0), n = a * 0.55 + b * 0.3 + c * 0.15 - 0.5;
          float zz = y + n * y * 0.75, x = vUv.x - 0.5 + (n2(vec2(y * 1.7 - t * 0.9, vSeed)) - 0.5) * y * 0.42 + n * 0.55 * y, w = pow(max(1.0 - zz, 0.001), 0.8) * min(zz * 3.4 + 0.42, 1.0) * 0.36, core = 1.0 - abs(x) / w;
          float br = smoothstep(0.0, 0.55, core) * min(y * 12.0, 1.0); if (br < 0.004) discard; float heat = core + 0.32 - y * 0.6; vec3 k = mix(vec3(0.55, 0.03, 0.004), vec3(1.0, 0.2, 0.02), smoothstep(0.0, 0.35, heat)); k = mix(k, vec3(1.0, 0.5, 0.11), smoothstep(0.35, 0.7, heat)); k = mix(k, vec3(1.0, 0.82, 0.42), smoothstep(0.7, 1.1, heat));
          gl_FragColor = vec4(k * br * (1.5 + heat * 2.6), br * 0.75); }` }), max);
    const S = 220, seed = new Float32Array(S * 3); for (let i = 0; i < seed.length; i++) seed[i] = Math.random(); this.n = S; this.from = new THREE.InstancedBufferAttribute(new Float32Array(S * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const e = new THREE.InstancedBufferGeometry(); e.setAttribute('position', new THREE.PlaneGeometry(1, 1).attributes.position); e.setIndex(new THREE.PlaneGeometry(1, 1).index); e.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 3)); e.setAttribute('aFrom', this.from); e.instanceCount = S;
    this.sparks = new THREE.Mesh(e, new THREE.ShaderMaterial({ ...glow, blending: THREE.AdditiveBlending, uniforms: { uTime: this.time }, vertexShader: 'attribute vec3 aSeed; attribute vec4 aFrom; uniform float uTime; varying float vLife; varying vec2 vAt; void main() { vAt = position.xy; float t = fract(uTime * (0.16 + aSeed.y * 0.2) + aSeed.x), s = aFrom.w; vLife = (1.0 - t) * smoothstep(0.0, 0.06, t); vec3 o = aFrom.xyz + vec3((aSeed.z - 0.5) * 0.4 + sin(t * 9.0 + aSeed.x * 40.0) * 0.28 * t + t * t * 1.3, 0.3 + t * (2.2 + aSeed.y * 2.6), (aSeed.y - 0.5) * 0.4 + cos(t * 7.0 + aSeed.z * 30.0) * 0.25 * t) * s; vec4 c = viewMatrix * vec4(o, 1.0); c.xyz += position * 0.045 * (0.5 + aSeed.z) * min(s, 1.6) * step(0.01, s); gl_Position = projectionMatrix * c; }', fragmentShader: 'varying float vLife; varying vec2 vAt; void main() { gl_FragColor = vec4(vec3(1.0, 0.36, 0.08) * vLife * 9.0 * smoothstep(0.5, 0.1, length(vAt)), 1.0); }' }));
    this.max = max; this.flames.frustumCulled = this.sparks.frustumCulled = false; this.flames.renderOrder = 3; this.sparks.renderOrder = 4; scene.add(this.flames, this.sparks); this.m = new THREE.Matrix4();
  }
  // near: burning things, closest first.
  update(dt, near) {
    this.time.value += dt; let c = 0; for (const f of near) { if (c >= this.max) break; const s = f.s || 1; this.flames.setMatrixAt(c++, this.m.makeScale(s, s, s).setPosition(f.x, f.y, f.z)); } this.flames.count = c; this.flames.instanceMatrix.needsUpdate = true;
    const k = Math.min(near.filter((f) => f.lit !== 0).length, 9); for (let i = 0; i < this.n; i++) { const f = near[i % (k || 1)]; if (!f) this.from.setXYZW(i, 0, 0, 0, 0); else this.from.setXYZW(i, f.x, f.y, f.z, f.s || 1); } this.from.needsUpdate = true;
  }
}

// Soft smoke that always faces the camera. set(i, x, y, z, size, strength) places each puff.
export class Smoke extends THREE.InstancedMesh {
  constructor(n, color = 0x1a1615) {
    super(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uColor: { value: new THREE.Color(color) } }, vertexShader: 'attribute float aHeavy; varying vec2 vUv; varying vec2 vSeed; void main() { vUv = position.xy; float s = length(instanceMatrix[0].xyz); vSeed = vec2(aHeavy, float(gl_InstanceID) * 3.17); vec4 c = viewMatrix * vec4(instanceMatrix[3].xyz, 1.0); c.xy += position.xy * s; gl_Position = projectionMatrix * c; }',
      fragmentShader: `uniform vec3 uColor; varying vec2 vUv; varying vec2 vSeed; ${NOISE} void main() { float r = length(vUv); vec2 q = vUv * 1.6 + vSeed.y; float n = n2(q) * 0.55 + n2(q * 2.3 + 5.0) * 0.3 + n2(q * 5.1) * 0.15, a = smoothstep(1.0, 0.1, r + (n - 0.5) * 1.1) * vSeed.x; if (a < 0.004) discard; gl_FragColor = vec4(uColor * (0.6 + n * 0.9 + max(0.0, -vUv.y) * 0.5), a); }` }), n);
    this.heavy = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage); this.geometry.setAttribute('aHeavy', this.heavy); this.frustumCulled = false; this.renderOrder = 2; this.mm = new THREE.Matrix4();
  }
  set(i, x, y, z, size, strength) { this.setMatrixAt(i, this.mm.makeScale(size, size, size).setPosition(x, y, z)); this.heavy.setX(i, strength); }
  done(n) { this.count = n; this.instanceMatrix.needsUpdate = this.heavy.needsUpdate = true; }
}

// Night sky: clouds lit from below by whatever is burning, stars in the gaps.
export class Sky extends THREE.Mesh {
  constructor() {
    super(new THREE.SphereGeometry(140, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uBack: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uTime: { value: 0 } }, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uBack, uTop; uniform float uTime; varying vec3 vDir; ${NOISE} float fb(vec2 p) { return n2(p) * 0.5 + n2(p * 2.1 + 3.1) * 0.25 + n2(p * 4.3 + 7.7) * 0.13 + n2(p * 9.1) * 0.07 + n2(p * 19.0) * 0.05; }
        void main() { vec3 d = normalize(vDir); float up = max(d.y, 0.0); vec2 p = d.xz / (d.y + 0.16) * 0.9 + vec2(uTime * 0.006, 0.0); float a = fb(p * 1.6 + fb(p * 0.8) * 1.4), b = fb(p * 1.6 + 0.09 + fb(p * 0.8) * 1.4), cloud = smoothstep(0.36, 0.7, a), edge = clamp((a - b) * 5.0 + 0.45, 0.0, 1.0);
          vec3 clear = uBack * 0.45, c = mix(clear, uBack * 0.7 + uTop * (0.05 + 0.2 * edge) * (0.4 + cloud * 0.6), cloud); vec2 g = vec2(atan(d.x, d.z) * 70.0, d.y * 95.0), i = floor(g); float h = h2(i); vec2 o = fract(g) - 0.5 - (vec2(h2(i + 3.0), h2(i + 9.0)) - 0.5) * 0.7; c += uTop * step(0.93, h) * smoothstep(0.13, 0.0, length(o)) * (1.0 - cloud) * (0.6 + 0.4 * sin(uTime * 2.0 + h * 99.0)) * 1.4;
          gl_FragColor = vec4(mix(uBack, c, smoothstep(-0.01, 0.24, d.y)), 1.0); }` })); this.frustumCulled = false; this.renderOrder = -5;
  }
  set(k) { this.material.uniforms.uBack.value.set(k.back); this.material.uniforms.uTop.value.set(k.top); }
}
// A moon with seas and craters, bright enough to bloom.
export function moonface(color) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uColor: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `uniform vec3 uColor; varying vec2 vUv; ${NOISE} void main() { float r = length(vUv), z = sqrt(max(0.0, 1.0 - r * r)); vec2 q = vUv / (0.6 + z * 0.4); float sea = smoothstep(0.42, 0.62, n2(q * 1.9 + 4.0) * 0.65 + n2(q * 4.4 + 1.0) * 0.35), pit = n2(q * 11.0) * 0.6 + n2(q * 23.0) * 0.4; gl_FragColor = vec4(uColor * (1.25 - sea * 0.55) * (0.72 + pit * 0.5) * (0.62 + z * 0.45), smoothstep(1.0, 0.985, r)); }` });
}
