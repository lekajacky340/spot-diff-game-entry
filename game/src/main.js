// LUMEN & LACUNA — the boot and the loop. One file, one job: open the
// canvas, run the frame, and turn mouse and keyboard into moves. The game
// itself lives in world.js, the pictures in render.js, the harbour in
// scene.js; this file only wires them together.
import { VIEW, PANEL } from './config.js';
import {
  createWorld, startLevel, clickAt, tick, useHint,
  SCREEN_TITLE, SCREEN_LEVELS, SCREEN_PLAY, SCREEN_VICTORY, SCREEN_OVER,
} from './world.js';
import { render, renderThumbnails } from './render.js';
import { stageShot } from './shots.js';
import { buildScene } from './scene.js';
import { soundFind, soundMiss, soundHint, soundVictory, soundClick, resumeAudio, setMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const world = createWorld(seed);
world.screen = SCREEN_TITLE;
world.scene = buildScene(0, seed);
renderThumbnails(world);

let buttons = [];
let shotTime = null;
let last = performance.now();

// ?shot=cover|found|levels|victory freezes the game at a staged frame, for
// screenshots: the same code path, the same pixels, no special casing.
const shot = params.get('shot');
if (shot) {
  shotTime = stageShot(shot, world);
  if (world.screen === SCREEN_TITLE) world.screen = SCREEN_TITLE;
  buttons = render(ctx, world, shotTime);
}

function toPanelLocal(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = (clientX - rect.left) * (VIEW.width / rect.width);
  const y = (clientY - rect.top) * (VIEW.height / rect.height);
  return { x, y };
}

function panelHit(x, y) {
  if (y < PANEL.top || y > PANEL.top + PANEL.height) return null;
  if (x >= PANEL.leftX && x <= PANEL.leftX + PANEL.width) return { x: x - PANEL.leftX, y: y - PANEL.top };
  const rx = PANEL.leftX + PANEL.width + PANEL.gap;
  if (x >= rx && x <= rx + PANEL.width) return { x: x - rx, y: y - PANEL.top };
  return null;
}

function buttonAt(x, y) {
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

function doButton(id) {
  soundClick();
  if (id === 'next') {
    if (world.levelIndex < 4) startLevel(world, world.levelIndex + 1);
    else world.screen = SCREEN_LEVELS;
  } else if (id === 'replay') {
    startLevel(world, world.levelIndex);
  } else if (id === 'levels') {
    world.screen = SCREEN_LEVELS;
  } else if (id.startsWith('level-')) {
    startLevel(world, Number(id.slice(6)));
  }
}

canvas.addEventListener('pointermove', (e) => {
  const p = toPanelLocal(e.clientX, e.clientY);
  world.mouse = { x: p.x, y: p.y, inside: true };
});

canvas.addEventListener('pointerleave', () => {
  world.mouse.inside = false;
});

canvas.addEventListener('pointerdown', (e) => {
  resumeAudio();
  const p = toPanelLocal(e.clientX, e.clientY);
  if (world.screen === SCREEN_TITLE) {
    world.screen = SCREEN_LEVELS;
    soundClick();
    return;
  }
  if (world.screen === SCREEN_LEVELS || world.screen === SCREEN_VICTORY || world.screen === SCREEN_OVER) {
    const id = buttonAt(p.x, p.y);
    if (id) doButton(id);
    return;
  }
  if (world.screen !== SCREEN_PLAY) return;
  const hit = panelHit(p.x, p.y);
  if (!hit) return;
  const res = clickAt(world, hit.x, hit.y);
  if (res.kind === 'find') soundFind();
  else if (res.kind === 'miss') soundMiss();
  else if (res.kind === 'victory') soundVictory();
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'h' && world.screen === SCREEN_PLAY) {
    const d = useHint(world, world.elapsed);
    if (d) soundHint();
  } else if (k === 'm') {
    world.muted = !world.muted;
    setMuted(world.muted);
  } else if (k === 'l') {
    world.magnifier = !world.magnifier;
  } else if (k === 'r' && (world.screen === SCREEN_PLAY || world.screen === SCREEN_OVER)) {
    startLevel(world, world.levelIndex);
  } else if (k === 'escape') {
    world.screen = world.screen === SCREEN_LEVELS ? SCREEN_TITLE : SCREEN_LEVELS;
  } else if (k >= '1' && k <= '5' && world.screen === SCREEN_LEVELS) {
    startLevel(world, Number(k) - 1);
  }
});

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (shotTime === null) {
    tick(world, dt);
    buttons = render(ctx, world, now / 1000);
  }
  requestAnimationFrame(frame);
}

// A frozen shot renders once and stays; a live game runs the loop.
if (shotTime === null) requestAnimationFrame(frame);
