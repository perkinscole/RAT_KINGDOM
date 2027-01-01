import { touch } from './util.js';
// Every way to control a knight gives the same thing: move, aim, and four buttons. Attack and block can be held.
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
    const now = { attack: b(2) || b(7), heavy: b(3) || b(5), dodge: b(0) || b(1), block: b(4) || b(6), start: b(9) };
    const out = { mx, mz, aim, attack: now.attack, heavy: now.heavy, block: now.block, dodge: now.dodge && !this.prev.dodge, start: now.start && !this.prev.start,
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
      ? { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight', attack: ['Comma'], heavy: ['Period'], dodge: ['Slash'], block: ['ShiftRight', 'Quote'] }
      : { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD', attack: ['KeyJ'], heavy: ['KeyK'], dodge: ['Space'], block: ['ShiftLeft', 'KeyL'] };
  }
  poll() {
    const k = this.map, on = (c) => (keys.has(c) ? 1 : 0), any = (s) => s.some((c) => keys.has(c)), hit = (s) => s.some((c) => pressed.has(c));
    let mx = on(k.r) - on(k.l), mz = on(k.d) - on(k.u);
    const len = Math.hypot(mx, mz); if (len > 1) { mx /= len; mz /= len; }
    const m = this.n === 0;
    return { mx, mz, aim: null, mouseAim: m && (mouse.l || mouse.r), attack: any(k.attack) || (m && mouse.l), heavy: any(k.heavy) || (m && mouse.r), dodge: hit(k.dodge), block: any(k.block) };
  }
  rumble() {}
}

// Presses arrive as running counts, so a tap that starts and ends between two frames is never lost.
export class PhonePad {
  constructor(id, send) { this.kind = 'phone'; this.id = 'phone' + id; this.label = 'Phone'; this.patience = 25; this.send = send; this.open = true; this.heard = performance.now(); this.s = { x: 0, y: 0, a: 0, h: 0, b: 0, an: 0, hn: 0, dn: 0, sn: 0, mn: 0, cn: 0 }; this.seen = null; this.starts = 0; this.picks = 0; this.steps = 0; this.last = ''; this.n = 0; }
  receive(m) {
    const n = (v) => (Number.isFinite(v) ? v : 0); this.heard = performance.now(); if (m.n) { if (m.n <= this.n) return; this.n = m.n; } // came by both roads, or late
    const s = { x: n(m.x), y: n(m.y), a: m.a ? 1 : 0, h: m.h ? 1 : 0, b: m.b ? 1 : 0, an: n(m.an), hn: n(m.hn), dn: n(m.dn), sn: n(m.sn), mn: n(m.mn), cn: n(m.cn) }, l = Math.hypot(s.x, s.y); if (l > 1) { s.x /= l; s.y /= l; }
    if (!this.seen) this.seen = { ...s }; if (s.sn !== this.seen.sn) { this.starts++; this.seen.sn = s.sn; } if (s.mn !== this.seen.mn) { this.picks += Math.sign(s.mn - this.seen.mn); this.seen.mn = s.mn; } if (s.cn !== this.seen.cn) { this.steps += Math.sign(s.cn - this.seen.cn); this.seen.cn = s.cn; } this.s = s;
  }
  // A page that reloads starts counting from zero again.
  rejoin() { this.open = true; this.n = 0; this.heard = performance.now(); this.seen = null; this.last = ''; this.s = { ...this.s, x: 0, y: 0, a: 0, h: 0, b: 0 }; }
  get silent() { return !this.open || performance.now() - this.heard > 3500; }
  poll() {
    if (this.silent) return { gone: true, mx: 0, mz: 0 };
    const s = this.s, o = this.seen ??= { ...s }, tap = (k) => { const hit = s[k] !== o[k]; o[k] = s[k]; return hit; };
    if (performance.now() - this.heard > 1500) return { mx: 0, mz: 0 }; // lost for a moment: stand still rather than run off
    return { mx: s.x, mz: s.y, aim: null, attack: tap('an') || !!s.a, heavy: tap('hn') || !!s.h, dodge: tap('dn'), block: !!s.b };
  }
  rumble(strength, ms) { this.send({ t: 'buzz', ms: Math.round(ms * (0.4 + strength * 0.6)) }); }
  show(state) { const j = JSON.stringify(state); if (j !== this.last) { this.last = j; this.send(state); } }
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
    const g = game.guide; if (g?.hold && p.i % 2 === 0) { const v = to(g), foe = game.rats.find((r) => !r.away && Math.hypot(r.x - p.x, r.z - p.z) < 2.6); if (v.d > 0.7) return { ...idle, mx: v.mx, mz: v.mz, attack: !!foe }; return { ...idle, attack: !!foe, heavy: !!foe, aim: foe ? Math.atan2(foe.x - p.x, foe.z - p.z) : null }; }
    if (g?.hit && !g.hit.broken && p.i % 2 === 0) { const v = to(g.hit); return { ...idle, mx: v.mx, mz: v.mz, aim: Math.atan2(v.mx, v.mz), attack: v.d < 3 }; }
    let best = null, bd = 1e9, bs = 1e9;
    for (const r of game.rats) { const d = Math.hypot(r.x - p.x, r.z - p.z), s = d - (r.tgt?.isFolk ? 4 : 0); if (s < bs && r.state !== 'latched' && !r.away) { bs = s; bd = d; best = r; } }
    const cheese = p.hp < p.maxHp && game.pickups.find((c) => Math.hypot(c.x - p.x, c.z - p.z) < 9);
    if (cheese) { const v = to(cheese); return { ...idle, mx: v.mx, mz: v.mz, attack: bd < 2.2 }; }
    // Get out from under anything big that is about to land.
    const big = game.rats.find((r) => r.type === 'monster' && r.state === 'windup' && r.t > 0.15 && Math.hypot(r.x - p.x, r.z - p.z) < 4.6 * Math.max(1, r.scale * 0.7)); if (big) { const v = to(big); return { ...idle, mx: -v.mx + v.mz * 0.5, mz: -v.mz - v.mx * 0.5, dodge: v.d < 3 && p.i % 2 === 0 }; }
    // Half of them would rather hide behind a shield. Anything big gets a power attack.
    if (best && bd < 3 && (best.state === 'windup' || best.state === 'lunge') && (p.i + (this.t / 3 | 0)) % 2) return { ...idle, block: true };
    if (best && bd < 4 && best.hp >= 8 && !(p.bow > 0)) { const v = to(best), c = this.t % 1.6; return { ...idle, mx: bd > 2 ? v.mx : 0, mz: bd > 2 ? v.mz : 0, aim: Math.atan2(v.mx, v.mz), attack: c < 1.3, charge: true }; }
    // Good company: joins in with a friend's spin, and finishes its own combinations about half the time.
    if (best && bd < 5 && ((game.invited?.(p, 'spin') && p.heavyCd <= 0) || (p.comboT > 0 && p.combo && p.combo % 3 !== 1 && p.landed && this.t % 2 < 1))) { const v = to(best); return { ...idle, mx: v.mx, mz: v.mz, aim: Math.atan2(v.mx, v.mz), heavy: this.t % 0.2 < 0.1 }; }
    if (!best && g) { const v = to(g); if (v.d > 2) return { ...idle, mx: v.mx, mz: v.mz }; }
    if (!best) return { ...idle, dodge: p.latched > 0 && this.t % 1 < dt };
    const v = to(best), orbit = Math.sin(this.t * 0.7 + p.i * 2) * 0.8;
    const s = bd > 2 ? 1 : -0.35;
    return { mx: (v.mx * s - v.mz * orbit * 0.6), mz: (v.mz * s + v.mx * orbit * 0.6), aim: Math.atan2(v.mx, v.mz), attack: bd < (p.bow > 0 ? 12 : 2.4), heavy: bd < 2 && this.t % 4 < 0.2,
      dodge: (best.state === 'windup' && bd < 2.6 && Math.random() < dt * 3) || (p.latched > 1 && Math.random() < dt * 2) };
  }
  rumble() {}
}

export class Input {
  constructor(el) {
    this.keyboards = [new Keyboard(0), new Keyboard(1)];
    this.pads = new Map();
    this.phones = new Map();
    this.anyPress = false;
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (/^(Arrow|Space|Slash|Quote)/.test(e.code)) e.preventDefault();
      keys.add(e.code); pressed.add(e.code); this.anyPress = true;
    });
    addEventListener('keyup', (e) => keys.delete(e.code));
    addEventListener('blur', () => { keys.clear(); mouse.l = mouse.r = false; });
    if (!touch) el.addEventListener('mousedown', (e) => { if (e.button === 0) { mouse.l = true; pressed.add('Mouse'); } if (e.button === 2) mouse.r = true; this.anyPress = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
    addEventListener('mousemove', (e) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = 1 - (e.clientY / innerHeight) * 2; });
    addEventListener('contextmenu', (e) => e.preventDefault());
  }
  get mouse() { return mouse; }
  hit(code) { return pressed.has(code); }
  tap(code) { pressed.add(code); } // a button on the screen that stands in for a key
  // Devices that asked to join on this frame.
  joiners() {
    const out = [];
    for (const g of navigator.getGamepads()) {
      if (!g) continue;
      if (!this.pads.has(g.index)) this.pads.set(g.index, new Pad(g.index));
      if (g.buttons.some((b, i) => b.pressed && (i < 12 || i > 15))) { out.push(this.pads.get(g.index)); }
    }
    for (const p of this.phones.values()) if (p.open) out.push(p);
    if (pressed.has('Mouse') || pressed.has('Space') || pressed.has('KeyJ')) out.push(this.keyboards[0]);
    if (pressed.has('Comma') || pressed.has('Slash')) out.push(this.keyboards[1]);
    return out;
  }
  phoneStart() { let hit = false; for (const p of this.phones.values()) { if (p.starts) hit = true; p.starts = 0; } return hit; }
  // Menu moves made on this frame. sides: [device, -1 or 1] for each player choosing a knight. mode: -1, 0 or 1.
  menu() {
    const on = (c) => (pressed.has(c) ? 1 : 0), sides = []; let mode = Math.sign(on('ArrowDown') + on('KeyS') - on('ArrowUp') - on('KeyW'));
    for (const [k, l, r] of [[0, 'KeyA', 'KeyD'], [1, 'ArrowLeft', 'ArrowRight']]) { const d = on(r) - on(l); if (d) sides.push([this.keyboards[k], d]); }
    // A stick counts once each time it is pushed over.
    const flick = (dev, x, y) => { const h = Math.abs(x) > 0.6 && Math.abs(x) > Math.abs(y) ? Math.sign(x) : 0, v = !h && Math.abs(y) > 0.6 ? Math.sign(y) : 0; if (h && !dev.flickH) sides.push([dev, h]); if (v && !dev.flickV) mode = v; dev.flickH = h; dev.flickV = v; };
    for (const g of navigator.getGamepads()) { const dev = g && this.pads.get(g.index); if (dev) flick(dev, (g.axes[0] || 0) + (g.buttons[15]?.pressed ? 1 : 0) - (g.buttons[14]?.pressed ? 1 : 0), (g.axes[1] || 0) + (g.buttons[13]?.pressed ? 1 : 0) - (g.buttons[12]?.pressed ? 1 : 0)); }
    for (const p of this.phones.values()) { if (p.steps) sides.push([p, Math.sign(p.steps)]); p.steps = 0; }
    return { sides, mode };
  }
  phonePick() { let n = 0; for (const p of this.phones.values()) { n += p.picks; p.picks = 0; } return n; }
  endFrame() { pressed.clear(); this.anyPress = false; }
}
