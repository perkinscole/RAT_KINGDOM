// The public-domain Quaternius mannequin: loading, animation, and getting covered in blood.
// Knights and townspeople are this body with different things attached.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

let source;
export async function loadBodies() { source = await new GLTFLoader().loadAsync('/assets/knight.glb'); }

export class Body {
  constructor(scene, from = source) {
    this.root = new THREE.Group(); this.model = clone(from.scene); this.root.add(this.model); scene.add(this.root);
    this.blood = { value: 0 }; this.flash = { value: 0 }; this.pale = { value: 0 }; this.who = { value: 1 }; /* who: see the edges in look.js */ this.mixer = new THREE.AnimationMixer(this.model); this.clips = {}; this.actions = {};
    for (const a of from.animations) this.clips[a.name] = a;
  }
  mat(o, paint) { const m = new THREE.MeshStandardMaterial(o); this.bloody(m, paint); return m; }
  // paint: five colours for boots, hose, sleeves, hands and tunic, applied by where on the T-posed body a point is.
  bloody(m, paint) {
    m.customProgramCacheKey = () => (paint ? 'painted' : 'plain');
    m.onBeforeCompile = (s) => {
      if (paint) s.uniforms.uPaint = { value: paint };
      s.uniforms.uBlood = this.blood; s.uniforms.uFlash = this.flash; s.uniforms.uPale = this.pale; s.uniforms.uWho = this.who;
      s.vertexShader = 'varying vec3 vObj;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
      s.fragmentShader = (paint ? 'uniform vec3 uPaint[5];\n' : '') + `uniform float uBlood, uFlash, uPale, uWho; varying vec3 vObj;
        float kh(vec3 p) { return fract(sin(dot(p, vec3(12.98, 78.23, 37.71))) * 43758.54); }
        float kn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(kh(i), kh(i + vec3(1,0,0)), f.x), mix(kh(i + vec3(0,1,0)), kh(i + vec3(1,1,0)), f.x), f.y), mix(mix(kh(i + vec3(0,0,1)), kh(i + vec3(1,0,1)), f.x), mix(kh(i + vec3(0,1,1)), kh(i + vec3(1,1,1)), f.x), f.y), f.z); }\n` + s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          ${paint ? 'float px = abs(vObj.x); diffuseColor.rgb = vObj.y < 0.16 ? uPaint[0] : vObj.y < 0.93 ? uPaint[1] : (px > 0.72 || vObj.y > 1.52) ? uPaint[3] : px > 0.6 ? uPaint[2] : uPaint[4];' : ''}
          float kb = smoothstep(1.0 - uBlood * 0.75, 1.06 - uBlood * 0.75, kn(vObj * 11.0) * 0.65 + kn(vObj * 31.0) * 0.4);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.004, 0.008), kb * 0.92);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.2, kb);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - kb;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.25, 0.15) * uFlash + (diffuseColor.rgb + 0.25) * uPale;')
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = uWho;');
    };
  }
  // Holds a T-pose while clothes are fitted, so they can be placed in plain metres.
  tpose(on) { const a = this.mixer.clipAction(this.clips.A_TPose); if (!on) { a.stop(); return; } a.play(); this.mixer.update(0); this.root.updateMatrixWorld(true); }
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
