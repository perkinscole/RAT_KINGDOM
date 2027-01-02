// For somebody who runs the game on a phone: buttons on the glass, menus for thumbs, and a lighter load. The fight buttons are
// the same page that other phones use as a controller (phone.html), in a frame, joined straight to the game.
import { PhonePad } from './input.js';
import { page } from './util.js';

const el = (tag, o = {}, kids = []) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };

// Never out of touch: it lives on the same page.
class HerePad extends PhonePad {
  constructor(send) { super('here', send); this.label = 'This phone'; }
  get silent() { return !this.open; }
}

export class Handy {
  // prime starts the films. Like sound, they have to start from a real tap.
  constructor({ input, sound, look, prime }) {
    Object.assign(this, { input, sound, mode: '' }); document.body.classList.add('touch'); look.least = 3; look.level = 3;
    const tap = (code) => (e) => { e.stopPropagation(); input.tap(code); }, button = (text, code, name = '') => el('button', { textContent: text, className: name, onclick: typeof code === 'function' ? (e) => { e.stopPropagation(); code(); } : tap(code) });
    const turn = (d) => () => { this.pad.steps += d; }, arrows = () => [button('‹', turn(-1), 'turn'), el('span', { className: 'who' }), button('›', turn(1), 'turn')];
    this.menus = { lobby: el('div', {}, [...arrows(), button('Start the fight', 'Enter', 'main'), button('Add a bot', 'KeyB')]), play: el('div', { className: 'corner' }, [button('Pause', 'Escape')]), paused: el('div', {}, [...arrows(), button('Carry on', 'Escape', 'main'), button('Leave', 'KeyQ')]), over: el('div', {}, [button('Go again', 'Enter', 'main'), button('Lobby', 'Escape')]) };
    this.menus.lobby.firstChild.ariaLabel = this.menus.paused.firstChild.ariaLabel = 'Previous knight'; this.menus.lobby.children[2].ariaLabel = this.menus.paused.children[2].ariaLabel = 'Next knight';
    this.frame = el('iframe', { id: 'touch', title: 'Controls' }); this.room = el('p', { id: 'room' }, ['For a bigger picture, hide Safari\'s toolbar: tap the button next to the address, then Hide Toolbar. ', button('Got it', () => { this.told = true; this.fit(); })]);
    this.root = el('div', { id: 'handy' }, [this.frame, ...Object.values(this.menus), this.room, el('div', { id: 'sideways' }, [el('b', { textContent: 'Turn your phone sideways' }), el('span', { textContent: 'Nothing happens? Switch off the rotation lock.' })])]); document.body.append(this.root);
    // The frame calls this when it is ready.
    window.padHere = (hear) => { this.hear = hear; this.pad.rejoin(); return (m) => this.pad.receive(m); };
    window.thumbs = (l, r) => { this.free = [l, r]; this.fit(); };
    this.pad = new HerePad((m) => this.hear?.(m)); input.phones.set('here', this.pad); this.frame.src = '/phone?over=1&here=1';
    // The thumbs are in that frame, and a touch there must be able to bring the sound back too.
    this.frame.addEventListener('load', () => { for (const t of ['pointerup', 'touchend', 'click']) this.frame.contentWindow.addEventListener(t, sound.touched, { capture: true, passive: true }); });
    const ua = navigator.userAgent, arcade = parent !== window && new URLSearchParams(location.search).has('arcade'); this.told = arcade /* which tells people itself */ || !/iPhone|iPod/.test(ua) || /CriOS|FxiOS|EdgiOS|GSA\//.test(ua) || matchMedia('(display-mode: standalone)').matches;
    document.getElementById('game').addEventListener('click', () => {}); // without this an iPhone never reports a tap on the picture, not even to the window
    addEventListener('click', () => {
      sound.unlock(); this.awake(); if (this.mode === 'title') { prime(); document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } if (this.mode === 'title' || this.mode === 'video') input.anyPress = true;
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { this.awake(); sound.ctx?.resume(); } }); addEventListener('resize', () => this.fit()); this.fit();
    for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault());
  }
  // Keeps the screen from going dark while friends are watching.
  awake() { if (!this.lock || this.lock.released) navigator.wakeLock?.request('screen').then((l) => { this.lock = l; }).catch(() => {}); }
  // The fight buttons keep their real size under the thumbs, however the page is scaled.
  fit() {
    Object.assign(this.frame.style, { width: `${page.w * page.k}px`, height: `${page.h * page.k}px`, transform: `scale(${1 / page.k})` }); const up = page.upright, [l, r] = this.free || [0, page.w * page.k], css = document.documentElement;
    css.classList.toggle('thumbs', !!this.free && !up); css.style.setProperty('--l', `${l / page.k}px`); css.style.setProperty('--r', `${page.w - r / page.k}px`);
    this.room.hidden = this.mode !== 'lobby' || this.told || up || innerHeight >= Math.min(screen.width, screen.height) - 30; this.root.classList.toggle('upright', up); Object.assign(this.root.lastChild.style, { width: `${innerWidth / page.k}px`, height: `${innerHeight / page.k}px` }); if (up && this.mode === 'play') this.input.tap('Escape'); // pause
  }
  update(mode, paused, game) {
    const now = paused ? 'paused' : mode;
    const me = game.players.find((p) => p.input === this.pad); if (me && this.name !== me.info.name) { this.name = me.info.name; for (const w of this.root.querySelectorAll('.who')) { w.textContent = this.name; w.style.color = me.info.css; } }
    if (now === this.mode) return; this.mode = now; this.fit(); for (const [k, m] of Object.entries(this.menus)) m.hidden = k !== now; this.frame.classList.toggle('off', now !== 'play'); if (now === 'over') this.menus.over.firstChild.textContent = game.phase === 'won' ? 'Carry on' : 'Try again';
  }
}
