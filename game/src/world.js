// LUMEN & LACUNA — the rules of the hunt. One file, one job: what a level
// is, what a click does, what a find is worth, and when the hunt ends. It
// knows nothing about pixels; the renderer asks it what to draw.
import { LEVELS, LEVEL_TIME, HINTS_PER_LEVEL, FIND_BASE, MISS_PENALTY, COMBO_STEP, HIT_RADIUS } from './config.js';
import { buildScene } from './scene.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_LEVELS = 'levels';
export const SCREEN_PLAY = 'play';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_OVER = 'over';

export function createWorld(seed = 7) {
  return {
    seed,
    screen: SCREEN_TITLE,
    levelIndex: 0,
    scene: null,
    found: new Set(),
    ripples: [],
    floats: [],
    score: 0,
    combo: 0,
    bestCombo: 0,
    timeLeft: LEVEL_TIME,
    hintsLeft: HINTS_PER_LEVEL,
    hintAt: null,
    hintUntil: 0,
    misclicks: 0,
    finds: 0,
    elapsed: 0,
    muted: false,
    magnifier: true,
    mouse: { x: -1, y: -1, inside: false },
    stats: loadStats(),
    message: null,
    messageUntil: 0,
  };
}

function loadStats() {
  try {
    const raw = localStorage.getItem('lumen-lacuna-stats');
    if (raw) return JSON.parse(raw);
  } catch { /* a fresh browser has no save; that is fine */ }
  return { best: {}, stars: {} };
}

export function saveStats(world) {
  try {
    localStorage.setItem('lumen-lacuna-stats', JSON.stringify(world.stats));
  } catch { /* storage may be off; the game still plays */ }
}

export function startLevel(world, levelIndex) {
  world.levelIndex = levelIndex;
  world.scene = buildScene(levelIndex, world.seed + levelIndex * 101);
  world.found = new Set();
  world.ripples = [];
  world.floats = [];
  world.score = 0;
  world.combo = 0;
  world.bestCombo = 0;
  world.timeLeft = LEVEL_TIME;
  world.hintsLeft = HINTS_PER_LEVEL;
  world.hintAt = null;
  world.misclicks = 0;
  world.finds = 0;
  world.elapsed = 0;
  world.screen = SCREEN_PLAY;
  world.message = null;
}

export function remaining(world) {
  return world.scene ? world.scene.diffs.length - world.found.size : 0;
}

export function levelComplete(world) {
  return world.scene !== null && world.found.size >= world.scene.diffs.length;
}

// A click at panel-local coordinates (x, y) on either panel: the panels are
// mirrors, so one anchor serves both. Returns what happened, for the sound.
export function clickAt(world, x, y) {
  if (world.screen !== SCREEN_PLAY || !world.scene) return { kind: 'none' };
  let hit = null;
  for (const d of world.scene.diffs) {
    const dx = x - d.x;
    const dy = y - d.y;
    if (dx * dx + dy * dy <= HIT_RADIUS * HIT_RADIUS) {
      hit = d;
      break;
    }
  }
  if (hit && world.found.has(hit.id)) return { kind: 'already', diff: hit };
  if (hit) {
    world.found.add(hit.id);
    world.finds += 1;
    world.combo += 1;
    world.bestCombo = Math.max(world.bestCombo, world.combo);
    const gained = FIND_BASE + (world.combo - 1) * COMBO_STEP;
    world.score += gained;
    world.ripples.push({ x: hit.x, y: hit.y, t: 0, gold: true });
    world.floats.push({ x: hit.x, y: hit.y - 34, text: `+${gained}`, t: 0 });
    if (levelComplete(world)) return finishLevel(world);
    return { kind: 'find', diff: hit, gained, combo: world.combo };
  }
  world.combo = 0;
  world.misclicks += 1;
  world.score = Math.max(0, world.score - MISS_PENALTY);
  world.ripples.push({ x, y, t: 0, gold: false });
  return { kind: 'miss', x, y };
}

export function useHint(world, now) {
  if (world.screen !== SCREEN_PLAY || world.hintsLeft <= 0 || !world.scene) return null;
  const rest = world.scene.diffs.filter((d) => !world.found.has(d.id));
  if (rest.length === 0) return null;
  world.hintsLeft -= 1;
  const diff = rest[0];
  world.hintAt = diff;
  world.hintUntil = now + 2;
  return diff;
}

function finishLevel(world) {
  const timeBonus = Math.round(world.timeLeft) * 5;
  world.score += timeBonus;
  const accuracy = world.finds + world.misclicks === 0 ? 100
    : Math.round((world.finds / (world.finds + world.misclicks)) * 100);
  const stars = accuracy >= 90 && world.timeLeft > 60 ? 3 : accuracy >= 75 ? 2 : 1;
  const key = String(world.levelIndex);
  const prev = world.stats.best[key];
  if (!prev || world.score > prev.score) {
    world.stats.best[key] = { score: world.score, accuracy, time: Math.round(LEVEL_TIME - world.timeLeft) };
  }
  world.stats.stars[key] = Math.max(world.stats.stars[key] || 0, stars);
  saveStats(world);
  world.screen = SCREEN_VICTORY;
  return {
    kind: 'victory', timeBonus, stars, accuracy,
    time: Math.round(LEVEL_TIME - world.timeLeft),
  };
}

export function tick(world, dt) {
  if (world.screen !== SCREEN_PLAY) return;
  world.elapsed += dt;
  world.timeLeft = Math.max(0, world.timeLeft - dt);
  for (const r of world.ripples) r.t += dt;
  world.ripples = world.ripples.filter((r) => r.t < 0.9);
  for (const f of world.floats) f.t += dt;
  world.floats = world.floats.filter((f) => f.t < 1.2);
  if (world.timeLeft <= 0) {
    world.screen = SCREEN_OVER;
  }
}

export function levelName(world) {
  return LEVELS[world.levelIndex].name;
}

export function levelSub(world) {
  return LEVELS[world.levelIndex].sub;
}
