import * as THREE from 'three';
import { Input, Bot } from './input.js';
import { loadRats } from './rats.js';
import { loadBodies } from './body.js';
import { Gore } from './gore.js';
import { World, Square } from './world.js';
import { Outskirts } from './outskirts.js';
import { Story } from './story.js';
import { Sound } from './audio.js';
import { Game } from './game.js';
import { Hud } from './hud.js';
import { Phones } from './phones.js';
import { clamp, damp, rand } from './util.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game'), params = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 1, 160);
const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

const hud = new Hud(), input = new Input(canvas), sound = new Sound(), gore = new Gore(renderer, scene, $('lens')), world = new World(scene, gore);
let loaded = 0; const step = () => { $('loadbar').style.width = Math.min(100, (++loaded / 10) * 100) + '%'; };
const [hordes] = await Promise.all([loadRats(scene, step), loadBodies().then(step)]);
const game = new Game({ scene, hordes, gore, sound, hud, camera, input });
const phones = new Phones(input);
const toSquare = () => game.setLevel(world.use('square', (g) => new Square(g))); toSquare();
let kind = localStorage.ratMode === 'horde' ? 'horde' : 'story'; hud.modes(kind);
const setKind = (k) => { kind = localStorage.ratMode = k; hud.modes(k); };
for (const b of document.querySelectorAll('#modes button')) b.addEventListener('click', () => { b.blur(); setKind(b.dataset.kind); });
let mode = 'title', paused = false, overT = 0, bots = 0;
const video = $('teaser'), hasTeaser = (await fetch('/original/Plague_Teaser.mp4', { method: 'HEAD' })).ok;

function go(m) { mode = m; hud.screen(m); if (m === 'lobby') { hud.lobby(game.players); if (!sound.wantMusic) sound.music(true); } }
// again: carry on with the story from the last checkpoint.
function begin(again = false) {
  if (!game.players.length) return; paused = false; $('pause').hidden = true; go('play'); if (!sound.song) sound.music(true); hud.fade();
  if (kind === 'horde') { leaveStory(); game.start(); }
  else if (again && game.story) game.story.begin();
  else { game.story?.end(); game.setLevel(world.use('outskirts', (g) => new Outskirts(g))); game.reset(); game.story = new Story(game, () => { overT = 0; }); game.story.begin(0); }
  if (game.story) { cam.x = game.players[0].x + 4; cam.z = 1; cam.d = 20; }
}
function leaveStory() { if (game.story) { game.story.end(); game.story = null; } if (world.name !== 'square') { toSquare(); cam.x = cam.z = 0; } }
function toLobby() { game.clearField(); game.phase = 'idle'; leaveStory(); game.wave = 0; for (const p of game.players) { game.freshen(p); Object.assign(p, game.spot(p.i)); } go('lobby'); }
function join(d) { if (!d || game.players.length >= 4 || game.players.some((p) => p.input === d)) return false; const p = game.addPlayer(d); if (!p) return false; sound.ding(); if (mode === 'lobby') hud.lobby(game.players); else hud.toast(`${p.info.name} joins the slaughter`, p.info.css); return true; }
function endVideo() { if (mode !== 'video') return; video.pause(); go('lobby'); }
game.onOver = () => { overT = 0; };
video.addEventListener('ended', endVideo);

const cam = { x: 0, z: 0, d: 25, a: 0.24 };
function updateCamera(dt, t) {
  let x = 0, z = 0, d = 27; const V = game.level.view, F = game.story?.focus;
  if (mode === 'title' || mode === 'video' || mode === 'lobby') { x = Math.sin(t * 0.12) * 3; z = 0.5; d = mode === 'lobby' ? 15 : 25; if (mode === 'lobby') { x = 0; z = 4.4; } }
  else { // Follow everyone, and pull back until they all fit.
    const live = game.players.filter((p) => !p.dead); if (live.length) { const xs = live.map((p) => p.x), zs = live.map((p) => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); x = (x0 + x1) / 2; z = (z0 + z1) / 2; d = clamp(Math.max((x1 - x0 + 7) / (0.6 * camera.aspect), (z1 - z0 + 7) / 0.7), 16.5, 33); } x = clamp(x + (game.guide ? 2.5 : 0), V.x0, V.x1); z = clamp(z, V.z0, V.z1) + d * 0.085; if (F) { x = F.x; z = F.z; d = F.d; } }
  cam.x = damp(cam.x, x, 3, dt); cam.z = damp(cam.z, z, 3, dt); cam.d = damp(cam.d, d, 2.2, dt);
  game.view.x = sound.cx = cam.x; game.view.d = cam.d; const s = game.shake * game.shake * 0.7, want = mode === 'lobby' ? 0.36 : mode === 'title' || mode === 'video' ? 0.24 : V.tilt || 0.86, a = cam.a = damp(cam.a, want, 3, dt);
  camera.position.set(cam.x + rand(-s, s), 0.8 + Math.sin(a) * cam.d + rand(-s, s), cam.z + Math.cos(a) * cam.d); camera.lookAt(cam.x + rand(-s, s) * 0.5, mode === 'title' || mode === 'video' ? 7.5 : 0.8, cam.z);
}

function frame(dt, t) {
  const pads = [...navigator.getGamepads()].filter(Boolean), tapped = input.phoneStart(), start = input.hit('Enter') || pads.some((g) => g.buttons[9]?.pressed), startEdge = (start && !frame.held) || tapped; frame.held = pads.some((g) => g.buttons[9]?.pressed);
  const wants = input.joiners(), pushing = wants.some((d) => d.kind !== 'phone'), any = input.anyPress || tapped || (pushing && !frame.any); frame.any = pushing;
  if (input.anyPress) sound.unlock();
  if (input.hit('KeyM')) hud.toast(sound.toggle() ? 'Sound off' : 'Sound on');
  if (mode === 'title' && any) { if (hasTeaser) { go('video'); video.currentTime = 0; video.play().catch(endVideo); } else go('lobby'); }
  else if (mode === 'video' && any) endVideo();
  else if (mode === 'lobby') {
    if (input.choose() || input.phonePick() % 2) setKind(kind === 'story' ? 'horde' : 'story');
    if (startEdge && game.players.length) begin(); else for (const d of wants) join(d);
    if (input.hit('KeyB') && mode === 'lobby') join(new Bot(bots++)); if (input.hit('Backspace') && game.players.length) { game.removePlayer(game.players.at(-1)); hud.lobby(game.players); }
    for (const p of [...game.players]) if (p.input.kind === 'phone' && p.input.silent && performance.now() - p.input.heard > 8000) { game.removePlayer(p); hud.lobby(game.players); }
  } else if (mode === 'play') {
    if (game.phase === 'over' || game.phase === 'won') { overT += dt; if (overT > 2.2) { hud.over(game); go('over'); overT = 0; } }
    else { if (input.hit('Escape') || input.hit('KeyP') || (startEdge && !input.hit('Enter'))) { paused = !paused; $('pause').hidden = !paused; } if (!paused) for (const d of wants) join(d); if (paused && input.hit('KeyQ')) { paused = false; $('pause').hidden = true; toLobby(); } }
  } else if (mode === 'over') { overT += dt; if (overT > 1 && startEdge) begin(game.phase === 'over'); else if (overT > 1 && input.hit('Escape')) { gore.reset(); toLobby(); } }
  if (!paused) {
    if (mode === 'play' || mode === 'over') game.update(dt);
    else { game.time = t; for (const p of game.players) { p.x = damp(p.x, (p.i - 1.5) * 2, 6, dt); p.z = 3.6; p.yaw = 0; p.inv = 0; p.vx = p.vz = 0; p.knight.play(Math.floor(t / 4 + p.i) % 5 === 0 ? 'Dance_Loop' : 'Sword_Idle', { fade: 0.3 }); game.poseKnight(p, dt); } gore.update(dt); game.draw(); }
    world.update(dt, game, cam.x, cam.z);
  }
  phones.update(game, mode, paused, kind);
  updateCamera(dt, t); camera.updateMatrixWorld(); hud.tags(game, camera); input.endFrame();
}

hud.screen('title'); go('title'); $('loading').hidden = true;
if (!hordes.real) hud.toast('Art folder not found: using stand-in rats.');
let last = performance.now(), t = 0;
const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; frame(dt, t); renderer.render(scene, camera); };
// ?test hands the clock to a script, for automated checks.
if (params.has('test')) window.rk = { scene, world, phones, game, gore, sound, input, Bot, join, begin, go, setKind, hud, cam, renderer, camera, step: (dt) => { t += dt; frame(dt, t); }, render: () => renderer.render(scene, camera), mode: () => mode };
else renderer.setAnimationLoop(loop);
