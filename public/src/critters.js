// Small animals that potter about and panic. b: { x, z, vx, vz, yaw, t, home, mesh }.
import { rand, clamp } from './util.js';

export function scurry(b, game, dt, speed = 4.6) {
  if (b.broken || Math.abs(b.x - game.view.x) > 26) return; b.t -= dt; const now = game.time || 0; let scare = null, sd = 2.6; for (const o of [...game.players, ...game.rats]) { const d = Math.hypot(o.x - b.x, o.z - b.z); if (d < sd) { sd = d; scare = o; } }
  if (scare) { const a = Math.atan2(b.x - scare.x, b.z - scare.z) + Math.sin(now * 9 + b.home[0]) * 0.8; b.vx = Math.sin(a) * speed; b.vz = Math.cos(a) * speed; b.t = 0.5; } else if (b.t < 0) { b.t = rand(0.6, 2.5); const a = rand(6.28), v = Math.random() < 0.5 ? 0 : 1; b.vx = Math.sin(a) * v; b.vz = Math.cos(a) * v; }
  b.x += b.vx * dt; b.z += b.vz * dt; const o = { x: b.x, z: b.z }; game.collide(o, 0.25, false, true); b.x = o.x; b.z = clamp(o.z, -7.4, 7.4); const v = Math.hypot(b.vx, b.vz); if (v > 0.1) b.yaw = Math.atan2(b.vx, b.vz);
  b.mesh.position.set(b.x, v > 2 ? Math.abs(Math.sin(now * 18)) * 0.18 : 0, b.z); b.mesh.rotation.set(v < 0.1 ? Math.max(0, Math.sin(now * 5 + b.home[1])) * (b.peck ?? 0.6) : 0, b.yaw, 0);
}
