import * as THREE from 'three';
import * as knights from './knight.js';
import { place } from './lobby.js';
import { Input, Bot } from './input.js';
import { loadRats, setFur } from './rats.js';
import { loadBodies } from './body.js';
import { loadPeople } from './folk.js';
import { loadSurfaces } from './surface.js';
import { Gore } from './gore.js';
import { World, Square } from './world.js';
import { chapter1 } from './chapter1.js';
import { chapter2 } from './chapter2.js';
import { chapter3 } from './chapter3.js';
import { chapter4 } from './chapter4.js';
import { Story } from './story.js';
import { Movie, WORDS } from './movie.js';
import { Sound } from './audio.js';
import { Game } from './game.js';
import { Hud } from './hud.js';
import { Phones } from './phones.js';
import { Online } from './online.js';
import { Look } from './look.js';
import { setPlain } from './scenery.js';
import { Handy } from './handy.js';
import { clamp, damp, rand, hosted, touch, page } from './util.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game'), params = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMappingExposure = 1.45; const look = new Look(renderer); look.onLevel = (l) => { setFur(l.fur); setPlain(!l.ao); };
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 1, 160);
const resize = () => { look.size(page.w, page.h); camera.aspect = page.w / page.h; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

const hud = new Hud(), input = new Input(canvas), sound = new Sound(), gore = new Gore(renderer, scene, $('lens')), world = new World(scene, gore, renderer);
let loaded = 0; const step = () => { $('loadbar').style.width = Math.min(100, (++loaded / 10) * 100) + '%'; };
await Promise.all([loadBodies(), loadPeople(), loadSurfaces(), knights.loadKnights?.()]); step(); // first, because the Rat King walks on a man's skeleton
const hordes = await loadRats(scene, step);
const game = new Game({ scene, hordes, gore, sound, hud, camera, input });
const online = new Online({ input, sound, camera, canvas, lens: $('lens') }), phones = new Phones(input, online);
online.onReady = () => { sound.ding(); hud.toast('Your online link is ready. Copy it in the lobby or on the pause screen.'); };
const toSquare = () => game.setLevel(world.use('square', (g) => new Square(g))); toSquare();
// What to play: a chapter's id, or 'horde'.
const CHAPTERS = [chapter1, chapter2, chapter3, chapter4], KINDS = [...CHAPTERS.map((c) => c.id), 'horde'], kindName = (k) => { const c = CHAPTERS.find((q) => q.id === k); return c ? `${c.title}: ${c.place}` : 'Horde'; };
let kind = KINDS.includes(localStorage.ratMode) ? localStorage.ratMode : KINDS[0]; hud.modes(kind);
const setKind = (k) => { kind = localStorage.ratMode = k; hud.modes(k); };
for (const b of document.querySelectorAll('#modes button')) b.addEventListener('click', () => { b.blur(); setKind(b.dataset.kind); });
let mode = 'title', paused = false, overT = 0, bots = 0;
const video = $('teaser'), there = async (f) => !hosted && (await fetch('/original/' + f, { method: 'HEAD' })).ok, FILM = hosted ? '/assets/film/opening.mp4' : '/original/Opening_Movie.mp4', hasFilm = hosted || await there('Opening_Movie.mp4'), hasTeaser = hasFilm || await there('Plague_Teaser.mp4');
if (hasFilm) { video.src = FILM; video.hidden = false; $('video').classList.add('film'); }

function go(m) { mode = m; hud.screen(m); hud.black(false); if (m === 'lobby') { hud.lobby(game.players); if (!sound.wantMusic) sound.music(true); } }
// again: carry on with the story from the last checkpoint.
function begin(again = false) {
  if (!game.players.length) return; paused = false; $('pause').hidden = true; go('play'); if (!sound.song) sound.music(true); hud.fade();
  if (kind === 'horde') { leaveStory(); game.start(); }
  else if (again && game.story) game.story.begin();
  else { game.story?.end(); const ch = CHAPTERS.find((c) => c.id === kind); game.setLevel(world.use(ch.id, ch.make)); game.reset(); game.story = new Story(game, ch, () => { overT = 0; }); game.story.begin(0); }
  if (game.story) { cam.x = game.players[0].x + 4; cam.z = 1; cam.d = 20; }
}
function leaveStory() { if (game.story) { game.story.end(); game.story = null; } if (world.name !== 'square') { toSquare(); cam.x = cam.z = 0; } }
function toLobby() { game.clearField(); game.phase = 'idle'; leaveStory(); game.wave = 0; for (const p of game.players) { game.freshen(p); Object.assign(p, game.spot(p.i)); } go('lobby'); }
function join(d) { if (!d || game.players.length >= 4 || game.players.some((p) => p.input === d)) return false; const want = d.kind === 'bot' ? NaN : parseInt(localStorage['ratKnight_' + d.id]), p = game.addPlayer(d, want); if (!p) return false; sound.ding(); if (mode === 'lobby') hud.lobby(game.players); else hud.toast(`${p.info.name} joins the slaughter`, p.info.css); return true; }
// Everyone picks their own knight. If only one keyboard player has joined, either set of keys will do.
function pickKnights(sides) {
  for (const [d, step] of sides) {
    const of = (q) => game.players.find((p) => p.input === q), p = of(d) || (d.kind === 'keys' && of(input.keyboards[1 - d.n])); if (!p) continue;
    const other = game.choose(p, step); for (const q of [p, other]) if (q && q.input.kind !== 'bot') localStorage['ratKnight_' + q.input.id] = q.i;
    sound.play('miss'); if (other && other.input.kind !== 'bot') hud.toast(`${p.info.name} and ${other.info.name} traded places`); if (mode === 'lobby') { for (const q of [p, other]) if (q) q.x = place(q.i); hud.lobby(game.players); }
  }
}
// In the lobby, the knights nobody has picked wait in the dark.
const spare = [];
function spares(dt) {
  for (let i = 0; i < knights.ROSTER.length; i++) {
    const want = mode === 'lobby' && !game.players.some((p) => p.i === i); if (!want && !spare[i]) continue;
    const k = spare[i] ??= (() => { const s = new knights.Knight(i, scene); s.root.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) m.color?.multiplyScalar(0.16); }); return s; })();
    k.root.visible = want; if (want) { k.root.position.set(place(i), 0, 3.6); k.play('Sword_Idle'); k.update(dt); }
  }
}
// First, who made it: the Lil Bro Games logo. Then the movie, if there is one. Any press skips one of them.
const logo = $('maker'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let late = 0; // the logo flashes and shakes
if (!calm) { logo.src = `/assets/film/lil-bro-games${innerHeight * 1.3 > innerWidth ? '-tall' : ''}.mp4`; logo.preload = 'auto'; }
// Safari only plays a film with sound if a click or key started it, so both are started then. The movie waits, paused.
const prime = () => { if (mode !== 'title') return; removeEventListener('pointerdown', prime); removeEventListener('keydown', prime); if (!calm) logo.play().catch(() => {}); if (hasTeaser) { video.play().catch(() => {}); video.pause(); } };
if (!touch) addEventListener('pointerdown', prime); addEventListener('keydown', prime);
const handy = touch ? new Handy({ input, sound, look, prime }) : null; if (handy) { $('anykey').textContent = 'Tap to start'; $('skip').textContent = 'Tap to skip'; look.size(page.w, page.h); look.onLevel({ fur: 0, ao: 0 }); }
function intro() { if (calm) { afterLogo(); return; } go('video'); $('video').classList.add('maker'); logo.play().catch(afterLogo); late = setTimeout(() => { if (logo.currentTime < 0.05) afterLogo(); }, 3000); }
function afterLogo() { if (mode !== 'title' && !$('video').classList.contains('maker')) return; clearTimeout(late); logo.pause(); $('video').classList.remove('maker'); if (hasTeaser) startMovie(); else { mode = 'video'; endVideo(); } }
logo.addEventListener('ended', afterLogo);
// The opening movie. If the rendered film is in the art folder, that is shown. If not, the movie is played live,
// in time with the sound of Cole's original teaser.
let movie = null;
function startMovie() { if (hasFilm) { go('video'); video.currentTime = 0; video.play().catch(endVideo); return; } movie = world.use('movie', (g) => new Movie(g)); movie.begin(game, world, camera, renderer); game.setLevel(movie); go('video'); $('words').textContent = ''; video.currentTime = 0; video.play().catch(endVideo); }
function playMovie(dt) {
  if (!movie) return;
  movie.t += dt; if (!params.has('test') && Math.abs(movie.t - video.currentTime) > 0.1) movie.t = video.currentTime;
  $('dim').style.opacity = movie.black; const now = WORDS.findLast(([at]) => movie.t >= at)?.[1] || ''; if ($('words').textContent !== now) $('words').textContent = now; $('video').classList.toggle('name', movie.t > 90.5);
}
function endVideo() { if (mode !== 'video') return; video.pause(); if (movie) { movie.end(); toSquare(); } cam.x = cam.z = 0; go('lobby'); }
game.onOver = () => { overT = 0; };
video.addEventListener('ended', endVideo);

// If anyone sees the game on a phone, here or as a friend elsewhere, the picture is made for a small screen: closer, with
// thicker outlines, and blood that clears sooner. Everyone shares the one picture.
let small;
function suit() { const s = touch || online.small; if (s === small) return; small = s; gore.calm = s; look.edges(s); }
// Who gets an outline, chosen on the pause screen and remembered. It is part of the one picture, so it changes for everybody.
const EDGES = { all: 'Outlines: everyone', rats: 'Outlines: rats only', none: 'Outlines: off' };
function setEdges(who) { if (!Object.hasOwn(EDGES, who)) who = 'all'; try { localStorage.ratEdges = who; } catch { /* private window */ } look.edges(small, who); $('edges').textContent = EDGES[who]; }
const nextEdges = () => { const k = Object.keys(EDGES); setEdges(k[(k.indexOf(look.edged) + 1) % k.length]); };
$('edges').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); nextEdges(); }); setEdges(localStorage.ratEdges);
const cam = { x: 0, z: 0, d: 25, a: 0.24, y: 0.8 };
function updateCamera(dt, t) {
  let x = 0, z = 0, d = 27, hold = null; const V = game.level.view, F = game.story?.focus;
  if (mode === 'title' || mode === 'video' || mode === 'lobby') { x = Math.sin(t * 0.12) * 3; z = 0.5; d = mode === 'lobby' ? 15 : 25; if (mode === 'lobby') { x = 0; z = 4.4; } }
  else { // Follow everyone, and pull back until they all fit.
    const live = game.players.filter((p) => !p.dead); if (live.length) { const xs = live.map((p) => p.x), zs = live.map((p) => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); x = (x0 + x1) / 2; z = (z0 + z1) / 2; hold = [x0, x1, z0, z1]; const edge = small ? 5 : 7; d = clamp(Math.max((x1 - x0 + edge) / (0.6 * camera.aspect), (z1 - z0 + edge) / 0.7), small ? 13 : 16.5, small ? 28 : 33); } x = clamp(x + (game.guide ? 2.5 : 0), V.x0, V.x1); z = clamp(z, V.z0, V.z1) + d * 0.085; if (small && hold) { const [x0, x1, z0, z1] = hold, keep = (v, a, b, r) => (b - a > r * 2 ? v : clamp(v, b - r, a + r)); x = keep(x, x0, x1, d * 0.36); z = keep(z, z0, z1, d * 0.2); } /* this close, the level's limits could push a knight off the edge */ if (F) { x = F.x; z = F.z; d = F.d; if (F.cut) { F.cut = false; Object.assign(cam, { x, z, d, a: F.a, y: F.y }); } } }
  cam.x = damp(cam.x, x, 3, dt); cam.z = damp(cam.z, z, 3, dt); cam.d = damp(cam.d, d, 2.2, dt);
  game.view.x = sound.cx = cam.x; game.view.d = cam.d; const s = game.shake * game.shake * 0.7, want = mode === 'lobby' ? 0.36 : mode === 'title' || mode === 'video' ? 0.24 : F?.a || V.tilt || 0.86, a = cam.a = damp(cam.a, want, 3, dt);
  camera.position.set(cam.x + rand(-s, s), cam.y + Math.sin(a) * cam.d + rand(-s, s), cam.z + Math.cos(a) * cam.d); camera.lookAt(cam.x + rand(-s, s) * 0.5, mode === 'title' || mode === 'video' ? 7.5 : (cam.y = damp(cam.y, F?.y || 0.8, 3, dt)), cam.z);
}

function frame(dt, t) {
  const pads = [...navigator.getGamepads()].filter(Boolean), tapped = input.phoneStart(), start = input.hit('Enter') || pads.some((g) => g.buttons[9]?.pressed), startEdge = (start && !frame.held) || tapped; frame.held = pads.some((g) => g.buttons[9]?.pressed);
  const menu = input.menu(), wants = input.joiners(), pushing = wants.some((d) => d.kind !== 'phone'), any = input.anyPress || tapped || (pushing && !frame.any); frame.any = pushing;
  if (input.anyPress || (pushing && any)) sound.unlock();
  if (input.hit('KeyM')) hud.toast(sound.toggle() ? 'Sound off' : 'Sound on');
  if (mode === 'title' && any) intro();
  else if (mode === 'video' && any) { if ($('video').classList.contains('maker')) afterLogo(); else endVideo(); }
  else if (mode === 'lobby') {
    pickKnights(menu.sides); const turn = menu.mode + input.phonePick(); if (turn) setKind(KINDS[(KINDS.indexOf(kind) + turn + KINDS.length) % KINDS.length]);
    if (startEdge && game.players.length) begin(); else for (const d of wants) join(d);
    if (input.hit('KeyB') && mode === 'lobby') join(new Bot(bots++)); if (input.hit('Backspace') && game.players.length) { game.removePlayer(game.players.reduce((a, b) => (b.n > a.n ? b : a))); hud.lobby(game.players); }
    for (const p of [...game.players]) if (p.input.kind === 'phone' && p.input.silent && performance.now() - p.input.heard > 8000) { game.removePlayer(p); hud.lobby(game.players); }
  } else if (mode === 'play') {
    if (game.phase === 'over' || game.phase === 'won') { overT += dt; if (overT > 2.2) { hud.over(game); go('over'); overT = 0; } }
    else { if (input.hit('Escape') || input.hit('KeyP') || (startEdge && !input.hit('Enter'))) { paused = !paused; $('pause').hidden = !paused; } for (const d of wants) if (!paused || d.kind !== 'keys') join(d); if (paused) { pickKnights(menu.sides); if (input.hit('KeyO')) nextEdges(); } if (paused && input.hit('KeyQ')) { paused = false; $('pause').hidden = true; toLobby(); } }
  } else if (mode === 'over') { overT += dt; if (overT > 1 && startEdge) { const next = game.phase === 'won' && KINDS[KINDS.indexOf(kind) + 1]; if (next && next !== 'horde') setKind(next); begin(game.phase === 'over'); } else if (overT > 1 && input.hit('Escape')) { gore.reset(); toLobby(); } }
  if (!paused) {
    if (mode === 'play' || mode === 'over') { if (spare.some((k) => k?.root.visible)) spares(0); game.update(dt); }
    else { game.time = t; for (const p of game.players) { if (mode === 'video') { p.knight.root.visible = p.ring.visible = false; continue; } p.x = damp(p.x, place(p.i), 6, dt); p.z = 3.6; p.yaw = 0; p.inv = 0; p.vx = p.vz = 0; p.knight.play(Math.floor(t / 4 + p.i) % 5 === 0 ? 'Dance_Loop' : 'Sword_Idle', { fade: 0.3 }); game.poseKnight(p, dt); } spares(dt); gore.update(dt); game.draw(); }
    if (mode === 'video') playMovie(dt);
    world.update(dt, game, mode === 'video' ? 0 : cam.x, mode === 'video' ? 0 : cam.z);
  }
  document.body.toggleAttribute('data-scene', mode === 'play' && !!game.story?.focus); phones.update(game, mode, paused, kindName(kind)); handy?.update(mode, paused, game);
  suit(); if (mode !== 'video') updateCamera(dt, t); camera.updateMatrixWorld(); look.men(game.players, camera); hud.tags(game, camera); input.endFrame();
}

hud.screen('title'); go('title'); $('loading').hidden = true;
if (!hordes.real && !hosted) hud.toast('Art folder not found: using the rats and sounds made in code.');
let last = performance.now(), was = last, t = 0;
const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; look.watch(now - was); was = now; frame(dt, t); look.render(scene, camera); online.frame(now); };
// ?test hands the clock to a script, for automated checks.
if (params.has('test')) window.rk = { startMovie, intro, movie: () => movie, THREE, hordes, scene, world, phones, game, gore, sound, input, Bot, join, begin, go, setKind, hud, cam, renderer, camera, step: (dt) => { t += dt; frame(dt, t); }, look, online, render: () => { look.render(scene, camera); online.frame(performance.now()); }, mode: () => mode };
else renderer.setAnimationLoop(loop);
