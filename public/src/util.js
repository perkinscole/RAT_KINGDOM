export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (a) => a[(Math.random() * a.length) | 0];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const turn = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
// Repeatable random numbers, so the town looks the same every time.
export function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// True on the public website, where there is no art folder and everybody connects through the site (door.js).
export const hosted = location.pathname === '/game';
// True on a phone or tablet: no mouse, only fingers. A TV's browser may say the same, but it is a shared screen.
export const touch = matchMedia('(hover: none) and (pointer: coarse)').matches && navigator.maxTouchPoints > 0 && !/TV|Tizen|Web0S/i.test(navigator.userAgent);

// The size of the page as it is laid out. On a phone everything is laid out 1000 wide, like a small computer screen, and shrunk
// to fit. Held upright, the last size stays: the game asks to be turned.
export const page = { w: innerWidth, h: innerHeight, k: 1, upright: false };
const shrink = touch && document.head.appendChild(document.createElement('style'));
export function measure() {
  page.upright = touch && innerHeight > innerWidth; const w = page.upright ? innerHeight : innerWidth, h = page.upright ? innerWidth : innerHeight; page.k = touch ? Math.min(1, w / 1000) : 1; page.w = Math.round(w / page.k); page.h = Math.round(h / page.k);
  if (shrink) shrink.textContent = `body.touch { position: fixed; left: 0; top: 0; width: ${page.w}px; height: ${page.h}px; transform-origin: 0 0; transform: scale(${page.k}); }`;
}
measure(); addEventListener('resize', measure);
