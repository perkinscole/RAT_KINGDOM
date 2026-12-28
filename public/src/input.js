// Every way to control a knight gives the same thing: move, aim, and three buttons.
// Phones (step 2) will be one more class here.
const DEAD = 0.22;

class Pad {
  constructor(index) { this.index = index; this.kind = 'pad'; this.label = 'Controller'; this.prev = {}; }
  get id() { return 'pad' + this.index; }
  poll() {
    const g = navigator.getGamepads()[this.index];
    if (!g) return { gone: true, mx: 0, mz: 0 };
    const b = (i) => !!g.buttons[i]?.pressed;
    let mx = g.axes[0] || 0, mz = g.axes[1] || 0;
    if (Math.hypot(mx, mz) < DEAD) { mx = (b(15) ? 1 : 0) - (b(14) ? 1 : 0); mz = (b(13) ? 1 : 0) - (b(12) ? 1 : 0); }
    const ax = g.axes[2] || 0, az = g.axes[3] || 0;
    const aim = Math.hypot(ax, az) > 0.4 ? Math.atan2(ax, az) : null;
    const now = { attack: b(2) || b(7), heavy: b(3) || b(5), dodge: b(0) || b(1) || b(6), start: b(9) };
    const out = { mx, mz, aim, attack: now.attack, heavy: now.heavy, dodge: now.dodge && !this.prev.dodge, start: now.start && !this.prev.start,
      confirm: b(0) && !this.prev.a };
    this.prev = { ...now, a: b(0) };
    return out;
  }
  rumble(strength, ms) {
    navigator.getGamepads()[this.index]?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength })?.catch?.(() => {});
  }
}

const keys = new Set();
const pressed = new Set();
const mouse = { x: 0, y: 0, l: false, r: false };

class Keyboard {
  constructor(n) {
    this.kind = 'keys'; this.n = n; this.id = 'keys' + n;
    this.label = n ? 'Arrow keys' : 'Keyboard + mouse';
    this.map = n
      ? { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight', attack: ['Comma'], heavy: ['Period'], dodge: ['Slash'] }
      : { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD', attack: ['KeyJ'], heavy: ['KeyK'], dodge: ['Space'] };
  }
  poll() {
    const k = this.map, on = (c) => (keys.has(c) ? 1 : 0), any = (s) => s.some((c) => keys.has(c)), hit = (s) => s.some((c) => pressed.has(c));
    let mx = on(k.r) - on(k.l), mz = on(k.d) - on(k.u);
    const len = Math.hypot(mx, mz); if (len > 1) { mx /= len; mz /= len; }
    const m = this.n === 0;
    return { mx, mz, aim: null, mouseAim: m && (mouse.l || mouse.r), attack: any(k.attack) || (m && mouse.l), heavy: any(k.heavy) || (m && mouse.r), dodge: hit(k.dodge) };
  }
  rumble() {}
}

// A computer-controlled friend. Also how the game is tested.
export class Bot {
  constructor(n) { this.kind = 'bot'; this.id = 'bot' + n; this.label = 'Bot'; this.t = Math.random() * 9; }
  poll(dt, game, p) {
    const idle = { mx: 0, mz: 0, aim: null };
    if (!game || !p || p.down) return idle;
    this.t += dt;
    const to = (o) => { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1; return { mx: dx / d, mz: dz / d, d }; };
    const fallen = game.players.find((q) => q.down && !q.dead);
    if (fallen) { const v = to(fallen); return v.d > 1.3 ? { ...idle, mx: v.mx, mz: v.mz, attack: this.t % 0.6 < 0.3 } : { ...idle, attack: this.t % 0.6 < 0.3 }; }
    let best = null, bd = 1e9;
    for (const r of game.rats) { const d = Math.hypot(r.x - p.x, r.z - p.z); if (d < bd && r.state !== 'latched') { bd = d; best = r; } }
    const cheese = p.hp < p.maxHp && game.pickups.find((c) => Math.hypot(c.x - p.x, c.z - p.z) < 9);
    if (cheese) { const v = to(cheese); return { ...idle, mx: v.mx, mz: v.mz, attack: bd < 2.2 }; }
    if (!best) return { ...idle, dodge: p.latched > 0 && this.t % 1 < dt };
    const v = to(best), orbit = Math.sin(this.t * 0.7 + p.i * 2) * 0.8;
    const s = bd > 2 ? 1 : -0.35;
    return { mx: (v.mx * s - v.mz * orbit * 0.6), mz: (v.mz * s + v.mx * orbit * 0.6), aim: Math.atan2(v.mx, v.mz), attack: bd < 2.4, heavy: bd < 2 && this.t % 4 < 0.2,
      dodge: (best.state === 'windup' && bd < 2.6 && Math.random() < dt * 3) || (p.latched > 1 && Math.random() < dt * 2) };
  }
  rumble() {}
}

export class Input {
  constructor(el) {
    this.keyboards = [new Keyboard(0), new Keyboard(1)];
    this.pads = new Map();
    this.anyPress = false;
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (/^(Arrow|Space|Slash|Quote)/.test(e.code)) e.preventDefault();
      keys.add(e.code); pressed.add(e.code); this.anyPress = true;
    });
    addEventListener('keyup', (e) => keys.delete(e.code));
    addEventListener('blur', () => { keys.clear(); mouse.l = mouse.r = false; });
    el.addEventListener('mousedown', (e) => { if (e.button === 0) { mouse.l = true; pressed.add('Mouse'); } if (e.button === 2) mouse.r = true; this.anyPress = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
    addEventListener('mousemove', (e) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = 1 - (e.clientY / innerHeight) * 2; });
    addEventListener('contextmenu', (e) => e.preventDefault());
  }
  get mouse() { return mouse; }
  hit(code) { return pressed.has(code); }
  // Devices that asked to join on this frame.
  joiners() {
    const out = [];
    for (const g of navigator.getGamepads()) {
      if (!g) continue;
      if (!this.pads.has(g.index)) this.pads.set(g.index, new Pad(g.index));
      if (g.buttons.some((b) => b.pressed)) { out.push(this.pads.get(g.index)); }
    }
    if (pressed.has('Mouse') || pressed.has('Space') || pressed.has('KeyJ')) out.push(this.keyboards[0]);
    if (pressed.has('Comma') || pressed.has('Slash')) out.push(this.keyboards[1]);
    return out;
  }
  endFrame() { pressed.clear(); this.anyPress = false; }
}
