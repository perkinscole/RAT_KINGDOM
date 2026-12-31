// Combination moves, on the same four buttons as everything else. Mixed into Game.
//   Dodge, attack                    Skewer: dash through a line of rats
//   Block, attack                    Bonk: shove everything in front of you, and knock helmets off
//   Attack, attack, spin             Punt: kick rats into other rats
//   Attack, attack, attack, spin     Meat Grinder: a long moving spin
// And with a friend:
//   Two spins side by side           Rat Smoothie: a whirlpool that pulls rats in
//   Two full power attacks together  Thunderclap
//   Hit a rat a friend has punted    Rat Tennis: it goes off like a bomb
import * as THREE from 'three';
import { rand, clamp, damp, wrap } from './util.js';

const GOLD = '#ffd98a', near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const REACH = { skewer: 1.25, bash: 2.5, punt: 2.8, grind: 3 };

export const Moves = {
  // Which combination this press finishes, if any. Called when a knight is free to act, or part way through a roll.
  // Returns true if it started one.
  finisher(p, inp) {
    const tap = p.queue > 0, rolling = p.act?.kind === 'dodge';
    if (tap && ((rolling && p.act.t > 0.12) || p.rolled > 0)) { p.queue = p.rolled = 0; this.skewer(p, inp); return true; }
    if (p.act || p.stag > 0) return false;
    if (tap && p.shoved <= 0 && !p.spent && (p.block || p.lowered > 0)) { p.queue = p.lowered = 0; this.bash(p, inp); return true; }
    if (p.hq > 0 && p.comboT > 0 && p.combo && p.landed && !(p.bow > 0)) { const n = p.combo % 3; if (n !== 1) { p.hq = p.queue = 0; if (n) this.punt(p, inp); else this.grind(p, inp); return true; } }
    return false;
  },
  // Starts a move that runs itself: run(dt) is called every frame until dur is over.
  perform(p, kind, dur, yaw, clip, run) {
    p.act = { kind, yaw, t: 0, dur, run, hits: new Set() }; p.combo = p.comboT = p.charge = 0; p.landed = false; const c = p.knight.clips, [name, speed, from] = clip.find(([n]) => c[n]) || ['Sword_Regular_C', 2.3, 0]; p.knight.play(name, { once: true, speed, from: from || 0, fade: 0.05, restart: true }); return p.act;
  },
  heading(p, inp) { return inp.aim ?? (Math.hypot(inp.mx, inp.mz) > 0.25 ? Math.atan2(inp.mx, inp.mz) : p.yaw); },
  // Leans towards the nearest rat that is roughly the way they meant.
  lean(p, yaw, far, loose) { let b = null, bs = 1e9; for (const r of this.rats) { if (r.away) continue; const d = near(r, p), da = Math.abs(wrap(Math.atan2(r.x - p.x, r.z - p.z) - yaw)); if (d < far && da < loose && d + da * 2 < bs) { bs = d + da * 2; b = r; } } return b ? Math.atan2(b.x - p.x, b.z - p.z) : yaw; },
  // Everything within reach that this move has not hit yet. fn(rat, dx, dz) does the hitting.
  sweep(p, a, reach, arc, fn, dmg = 2) {
    let n = 0; const see = (o, r) => { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 0.01; return !a.hits.has(o) && d < reach + r && (d < 0.7 || Math.abs(wrap(Math.atan2(dx, dz) - a.yaw)) < arc) ? [dx / d, dz / d] : null; };
    for (const r of [...this.rats]) { if (r.hp <= 0 || r.away || r.state === 'spawn') continue; const at = see(r, r.r); if (at) { a.hits.add(r); n++; fn(r, ...at); } }
    for (const k of this.kegs) if (see(k, 0.4)) { a.hits.add(k); this.light(k); }
    for (const b of this.level.breakables || []) if (!b.broken && see(b, b.r)) { a.hits.add(b); n++; b.hit(dmg, this); }
    if (n) { this.sound.play('hit', { vol: 0.55, x: p.x }); this.shake = Math.min(1, this.shake + 0.08 + n * 0.02); p.input.rumble(0.5, 90); } return n;
  },
  // Says the name of the move over the knight who did it.
  shout(p, name, color = p.info.css) { p.stats.moves++; this.hud.pop?.(name, p.x, 2.4, p.z, this.camera, color); },

  skewer(p, inp) {
    const yaw = this.lean(p, this.heading(p, inp), 7, inp.aim == null ? 0.9 : 0.3), dx = Math.sin(yaw), dz = Math.cos(yaw), big = p.big > 0 ? 1.6 : 1; let n = 0;
    const a = this.perform(p, 'K', 0.44, yaw, [['Sword_Dash', 2.6, 0.3]], (dt) => {
      const go = a.t < 0.27; p.vx = go ? dx * 17 : damp(p.vx, 0, 12, dt); p.vz = go ? dz * 17 : damp(p.vz, 0, 12, dt); p.inv = Math.max(p.inv, 0.12); if (!go) return;
      n += this.sweep(p, a, REACH.skewer * big, 1.7, (r, x, z) => this.hurtRat(r, 3 * big, x * 0.4 + dx, z * 0.4 + dz, 5, { p, how: 'cut', pierce: true }), 3);
      if (n && !a.told) { a.told = true; this.shout(p, 'Skewer'); } if (n >= 4 && !a.kebab) { a.kebab = true; this.shout(p, 'Rat Kebab'); this.stop = Math.max(this.stop, 0.08); }
    }); a.dash = true; this.streak(p, yaw, 4.6); this.sound.play('miss', { vol: 0.6, rate: 1.3, x: p.x });
  },
  bash(p, inp) {
    const yaw = this.lean(p, inp.aim ?? this.threat(p) ?? p.yaw, 3.5, 1.2); p.shoved = 0.85; p.guard = Math.max(0.05, p.guard - 0.1); if (p.latched) this.unlatch(p, true);
    const a = this.perform(p, 'S', 0.4, yaw, [...(p.knight.clips.Poleaxe_Parry ? [['Poleaxe_Sweep', 2.4, 0.2]] : []), ['Shield_OneShot', 2, 0.1], ['Sword_Regular_B', 1.4]], () => {
      if (a.done || a.t < 0.1) return; a.done = true; const x = p.x + Math.sin(yaw), z = p.z + Math.cos(yaw);
      const n = this.sweep(p, a, REACH.bash, 1.25, (r, dx, dz) => { this.hurtRat(r, 1, dx, dz, 12, { p, how: 'heavy' }); if (r.hp <= 0 || r.boss) return; if (r.type === 'monster') { r.state = 'recover'; r.t = -0.7; } else if (r.state === 'stagger') r.stagT = 1.2; }, 2);
      this.shock(x, z, 2.4, p.info.css, 0.2); this.gore.kick(x, z, 2.4, 6); if (n) { this.sound.clang(p.x, true); this.stop = Math.max(this.stop, 0.05); this.shout(p, 'Bonk'); } else this.sound.play('miss', { vol: 0.4, rate: 0.8, x: p.x });
    }); p.kbx += Math.sin(yaw) * 6; p.kbz += Math.cos(yaw) * 6;
  },
  punt(p, inp) {
    const yaw = this.lean(p, this.heading(p, inp), 3.4, 1.2);
    const a = this.perform(p, 'U', 0.46, yaw, [['Sword_Regular_C', 2.6, 0.12]], () => {
      if (a.done || a.t < 0.13) return; a.done = true; this.slashFx(p, { kind: 'C', yaw }, REACH.punt, false);
      const n = this.sweep(p, a, REACH.punt, 1.25, (r, dx, dz) => { if (r.boss || r.type === 'monster') this.hurtRat(r, p.big > 0 ? 6 : 3, dx, dz, 10, { p, how: 'heavy' }); else this.boot(r, p, yaw + rand(-0.3, 0.3)); }, 3);
      if (n) { this.stop = Math.max(this.stop, 0.06); this.sound.boot?.(p.x); this.shout(p, 'Punt'); }
    }); p.kbx += Math.sin(yaw) * 4; p.kbz += Math.cos(yaw) * 4;
  },
  grind(p, inp) {
    p.heavyCd = 3; const a = this.perform(p, 'G', 1, this.heading(p, inp), [['Sword_Regular_B', 0.6]], () => {
      p.inv = Math.max(p.inv, 0.12); if (a.t < 0.12 + (a.n || 0) * 0.2 || a.n >= 4) return; a.n = (a.n || 0) + 1; a.hits.clear(); this.slashFx(p, { kind: 'H', yaw: 0 }, REACH.grind * (p.big > 0 ? 1.5 : 1), true); this.sound.play('miss', { vol: 0.5, rate: 0.7 + a.n * 0.1, x: p.x });
      const n = this.sweep(p, a, REACH.grind * (p.big > 0 ? 1.5 : 1), Math.PI, (r, dx, dz) => this.hurtRat(r, p.big > 0 ? 4 : 1.5, dx, dz, a.n < 4 ? 1 : 10, { p, how: a.n < 4 ? 'heavy' : 'launch' })); if (n && !a.told) { a.told = true; this.shout(p, 'Meat Grinder'); }
    }); a.whirl = 5; a.pace = 0.85; this.spun(p);
  },

  // ---------- rats in the air ----------
  boot(r, p, yaw) { if (r.state === 'latched') r.host.latched--; this.unhelm(r, p); r.ice = 0; r.state = 'thrown'; r.t = 0; r.flash = 0.8; r.vy = rand(6, 7.2); r.y = Math.max(r.y, 0.2); r.ball = { p, t: 0, vx: Math.sin(yaw) * 11.5, vz: Math.cos(yaw) * 11.5, pins: new Set() }; this.sound.play('squeak', { vol: 0.6, rate: 1.4, x: r.x }); },
  fly(r, dt) {
    const b = r.ball, l = Math.hypot(b.vx, b.vz) || 1, dx = b.vx / l, dz = b.vz / l; b.t += dt; r.vy -= 17 * dt; r.y += r.vy * dt; r.x += b.vx * dt; r.z += b.vz * dt; r.anim = 'hit'; r.at = 0.5; const x = r.x, z = r.z; this.collide(r, r.r, true); if (Math.hypot(r.x - x, r.z - z) > 0.03) { b.vx *= -0.5; b.vz *= -0.5; }
    if (r.y < 1.3) for (const q of this.rats) { if (q === r || b.pins.has(q) || q.hp <= 0 || q.away || q.state === 'spawn' || q.ball || Math.hypot(q.x - r.x, q.z - r.z) > r.r + q.r + 0.25) continue; b.pins.add(q); this.hurtRat(q, 2, dx, dz, 8, { p: b.p, how: 'launch' }); if (b.pins.size === 4) this.shout(b.p, 'Strike'); }
    if (r.y > 0 || r.vy > 0) return; r.y = r.vy = 0; r.ball = null; r.state = 'chase'; if (r.T.bomb) this.blow(r); else this.hurtRat(r, 3, dx, dz, 5, { p: b.p, how: 'launch' });
  },
  volley(r, p) {
    r.ball = null; const { x, z } = r; this.hurtRat(r, 99, 0, 0, 8, { p, how: 'boom' }); this.blast(x, z, 3.4, 7, p); this.sound.boom(); this.flash(x, z, 500); this.gore.lens.add(4, 1.2); this.shake = Math.min(1, this.shake + 0.4); this.stop = Math.max(this.stop, 0.1); this.shout(p, 'Rat Tennis', GOLD);
  },
  // Hurts every rat in a circle, but no people.
  blast(x, z, R, dmg, p = null, how = 'power', force = 11) { this.shock(x, z, R, '#fff2c0', 0.28); this.gore.kick(x, z, R, 9); for (const r of [...this.rats]) { const dx = r.x - x, dz = r.z - z, d = Math.hypot(dx, dz) || 1; if (d < R + r.r && r.state !== 'spawn') this.hurtRat(r, dmg, dx / d, dz / d, force, { p, how }); } },

  // ---------- moves for two ----------
  // Someone has just started a spin. If a friend beside them has too, the rats are in trouble.
  spun(p) {
    p.spunAt = this.time; const q = this.players.find((o) => o !== p && !o.down && o.spunAt !== undefined && this.time - o.spunAt < 0.9 && near(o, p) < 5); if (!q || this.vortex) return; p.spunAt = q.spunAt = undefined;
    const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(this.arcGeo[i % 3], new THREE.MeshBasicMaterial({ color: i % 2 ? p.info.css : q.info.css, transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.position.y = 0.2 + i * 0.32; m.userData.r = 1.2 + i * 0.42; m.rotation.y = i * 2.1; g.add(m); }
    this.scene.add(g); this.vortex = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, t: 0, bite: 0, p, q, g }; this.shout(p, 'Rat Smoothie', GOLD); q.stats.moves++; this.sound.horn();
  },
  updateVortex(dt) {
    const V = this.vortex; if (!V) return; V.t += dt; V.bite -= dt; const k = Math.min(1, V.t * 5) * clamp((2.6 - V.t) * 3, 0, 1); V.g.position.set(V.x, 0, V.z); V.g.children.forEach((m, i) => { m.rotation.y -= dt * (17 - i * 1.5); m.scale.setScalar(m.userData.r * k + 0.01); });
    const bite = V.bite <= 0; if (bite) { V.bite = 0.22; this.gore.burst(V.x, 0.6, V.z, 14, 6); this.sound.play('miss', { vol: 0.4, rate: 0.6, x: V.x }); this.shake = Math.max(this.shake, 0.3); }
    for (const r of [...this.rats]) {
      if (r.away || r.hp <= 0 || r.state === 'spawn' || r.state === 'latched') continue; const dx = V.x - r.x, dz = V.z - r.z, d = Math.hypot(dx, dz) || 1; if (d > 7.5) continue; const w = r.boss ? 0.15 : r.type === 'monster' ? 0.4 : 1;
      if (d > 0.6) { const pull = 7.5 * w * dt; r.x += (dx / d - dz / d * 0.8) * pull; r.z += (dz / d + dx / d * 0.8) * pull; } if (bite && d < 2.3 + r.r) this.hurtRat(r, 2, -dz / d, dx / d, 4, { p: Math.random() < 0.5 ? V.p : V.q, how: 'heavy' });
    }
    if (V.t > 2.6) { V.g.children.forEach((m) => m.material.dispose()); V.g.removeFromParent(); this.vortex = null; }
  },
  // A full power attack has just landed.
  clapped(p) {
    p.clapAt = this.time; const q = this.players.find((o) => o !== p && !o.down && o.clapAt !== undefined && this.time - o.clapAt < 0.9 && near(o, p) < 5.5); if (!q) return; p.clapAt = q.clapAt = undefined;
    const x = (p.x + q.x) / 2, z = (p.z + q.z) / 2; this.blast(x, z, 6, 9, p, 'power', 13); this.shock(x, z, 8, '#9fc4ff', 0.45); this.sound.boom(); this.sound.clang(x, true); this.flash(x, z, 1300); this.shake = 1; this.stop = Math.max(this.stop, 0.14); this.shout(p, 'Thunderclap', GOLD); q.stats.moves++;
  },
  // Is a friend waiting for someone to join in? Bots ask this, so they make good partners.
  invited(p, what) { return this.players.some((q) => q !== p && !q.down && near(p, q) < 4.6 && (what === 'spin' ? !this.vortex && this.time - (q.spunAt ?? -9) < 0.7 : this.time - (q.clapAt ?? -9) < 0.7)); },

  // ---------- showing it ----------
  flash(x, z, power) { this.flashLight.position.set(x, 2.5, z); this.flashLight.intensity = power; },
  shock(x, z, R, color, life) { const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.position.set(x, 0.25, z); this.scene.add(m); this.waves.push({ m, R, life, t: 0 }); },
  streak(p, yaw, len) { const m = new THREE.Mesh(this.streakGeo ??= new THREE.PlaneGeometry(0.5, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: p.info.css, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.position.set(p.x, 0.9, p.z); m.rotation.y = yaw; m.scale.z = len; this.scene.add(m); this.waves.push({ m, life: 0.3, t: 0 }); },
  updateFlourish(dt) { this.waves = this.waves.filter((w) => { w.t += dt; const f = w.t / w.life; if (w.R) w.m.scale.setScalar(w.R * (0.25 + 0.75 * Math.sqrt(Math.min(1, f)))); w.m.material.opacity = 0.85 * (1 - f); if (f < 1) return true; w.m.material.dispose(); w.m.removeFromParent(); return false; }); },
};
