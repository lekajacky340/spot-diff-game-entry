// LUMEN & LACUNA — the screenshot scenes behind ?shot=cover|found|levels|
// victory. Each one plays the real rules forward from a fresh world, so the
// frame is what a real game looks like and the same seed always gives the
// same frame. No screenshot is staged by hand: the cover is a game in
// progress, the found shot is a find mid-bloom, the victory shot is a level
// actually completed.
import { startLevel, clickAt } from './world.js';
import { PANEL } from './config.js';

// Click a panel-local point on the right panel (the same anchor serves both).
function clickRight(world, diff) {
  const x = PANEL.leftX + PANEL.width + PANEL.gap + diff.x;
  const y = PANEL.top + diff.y;
  return { x, y };
}

// Find a difference by clicking its anchor on the right panel.
function findDiff(world, id) {
  const d = world.scene.diffs.find((v) => v.id === id);
  if (!d) return;
  const p = clickRight(world, d);
  world.mouse = { x: p.x, y: p.y, inside: true };
  clickAt(world, d.x, d.y);
}

// Stage the named shot and return the time the frame should freeze at.
export function stageShot(name, world) {
  if (name === 'levels') {
    world.screen = 'levels';
    return 2;
  }
  if (name === 'victory') {
    startLevel(world, 0);
    for (const d of world.scene.diffs.slice()) findDiff(world, d.id);
    return 2;
  }
  if (name === 'found') {
    startLevel(world, 1);
    // Six finds, then one more mid-bloom: the ripple is still expanding.
    const order = world.scene.diffs.slice(0, 7);
    for (const d of order.slice(0, 6)) findDiff(world, d.id);
    const last = order[6];
    findDiff(world, last.id);
    const ripple = world.ripples[world.ripples.length - 1];
    if (ripple) ripple.t = 0.35;
    return 2;
  }
  // Cover: level one, four found, four still hidden, combo x4, the loupe
  // resting on a difference nobody has found yet.
  startLevel(world, 0);
  const order = world.scene.diffs.slice(0, 4);
  for (const d of order) findDiff(world, d.id);
  world.timeLeft = 132;
  const unFound = world.scene.diffs.find((d) => !world.found.has(d.id));
  // The loupe rests on a difference with something to look at — a sign, a
  // window, the cat — never on empty sky.
  const loupePick = ['signGlyph', 'windowLit', 'catPose', 'windowCrack', 'doorOpen', 'buoyLight']
    .map((id) => world.scene.diffs.find((d) => d.id === id && !world.found.has(d.id)))
    .find((d) => d !== undefined);
  const loupeTarget = loupePick || unFound;
  if (loupeTarget) {
    // The mouse sits on the difference; the loupe floats above it, showing
    // the spot itself at twice the size.
    const p = clickRight(world, loupeTarget);
    world.mouse = { x: p.x, y: p.y, inside: true };
    world.magnifier = true;
  }
  return 2;
}
