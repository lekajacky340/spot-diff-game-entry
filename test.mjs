// Deterministic tests for LUMEN & LACUNA's rules (Node, no browser).
// Run: node test.mjs — every test must pass before screenshots.
import { createWorld, startLevel, clickAt, tick, useHint, remaining, SCREEN_PLAY, SCREEN_VICTORY, SCREEN_OVER } from './game/src/world.js';
import { makeRng } from './game/src/random.js';
import { chooseDiffs } from './game/src/diffs.js';
import { buildScene, paintScene } from './game/src/scene.js';
import { LEVELS } from './game/src/config.js';

let passed = 0;
let failed = 0;
function check(name, cond) {
  if (cond) { passed += 1; console.log(`  ok ${name}`); }
  else { failed += 1; console.log(`FAIL ${name}`); }
}

// A canvas stand-in that absorbs every call: the painter must run clean on
// both panels without a real browser.
function stubCtx() {
  const fn = () => stub;
  const stub = new Proxy(fn, {
    get: () => stub,
    set: () => true,
    apply: () => stub,
  });
  return stub;
}

function fresh(level = 0, seed = 7) {
  const w = createWorld(seed);
  startLevel(w, level);
  return w;
}

console.log('LUMEN & LACUNA deterministic tests');

// 1. Same seed -> identical difference sets (ids and anchors).
{
  const a = chooseDiffs(0, 7);
  const b = chooseDiffs(0, 7);
  check('same seed -> identical diffs', JSON.stringify(a) === JSON.stringify(b));
}
// 2. Different seeds -> different sets.
{
  const a = chooseDiffs(0, 7);
  const b = chooseDiffs(0, 99);
  check('different seeds -> different diffs', JSON.stringify(a) !== JSON.stringify(b));
}
// 3. Diff counts per level: 8/10/12/12/15.
{
  const counts = LEVELS.map((_, i) => chooseDiffs(i, 7).length);
  check('diff counts are 8/10/12/12/15', JSON.stringify(counts) === JSON.stringify([8, 10, 12, 12, 15]));
}
// 4. The first three picks of a level are the obvious tier.
{
  const diffs = chooseDiffs(2, 7);
  check('first three diffs are tier 1', diffs.slice(0, 3).every((d) => d.tier === 1));
}
// 5. Anchors spread across the panel, not bunched in one corner.
{
  const diffs = chooseDiffs(4, 7);
  const xs = diffs.map((d) => d.x);
  const ys = diffs.map((d) => d.y);
  check('anchors spread wide', Math.max(...xs) - Math.min(...xs) > 300 && Math.max(...ys) - Math.min(...ys) > 400);
}
// 6. The painter runs clean on both panels, base and altered.
{
  const scene = buildScene(0, 7);
  const ctx = stubCtx();
  let ok = true;
  try {
    paintScene(ctx, scene, new Set(), 2);
    paintScene(ctx, scene, new Set(scene.diffs.map((d) => d.id)), 2);
  } catch {
    ok = false;
  }
  check('painter runs on both panels', ok);
}
// 7. A click on a difference finds it, scores, and raises the combo.
{
  const w = fresh();
  const d = w.scene.diffs[0];
  const res = clickAt(w, d.x, d.y);
  check('find scores 100 and combo 1', res.kind === 'find' && res.gained === 100 && w.combo === 1 && w.score === 100);
}
// 8. A second find pays the combo bonus.
{
  const w = fresh();
  const [a, b] = w.scene.diffs;
  clickAt(w, a.x, a.y);
  const res = clickAt(w, b.x, b.y);
  check('second find pays 125 (combo bonus)', res.gained === 125 && w.score === 225 && w.combo === 2);
}
// 9. A misclick costs 25 and resets the combo, never below zero.
{
  const w = fresh();
  const [a] = w.scene.diffs;
  clickAt(w, a.x, a.y);
  const res = clickAt(w, 10, 690);
  check('misclick costs 25 and resets combo', res.kind === 'miss' && w.score === 75 && w.combo === 0);
}
// 10. Clicking a found difference is free, not a miss.
{
  const w = fresh();
  const d = w.scene.diffs[0];
  clickAt(w, d.x, d.y);
  const before = w.score;
  const res = clickAt(w, d.x, d.y);
  check('re-clicking a found diff is free', res.kind === 'already' && w.score === before && w.misclicks === 0);
}
// 11. A hint names an unfound difference and spends one hint.
{
  const w = fresh();
  const d = useHint(w, 0);
  check('hint names an unfound diff', d !== null && !w.found.has(d.id) && w.hintsLeft === 2);
}
// 12. Hints run out.
{
  const w = fresh();
  useHint(w, 0);
  useHint(w, 0);
  useHint(w, 0);
  check('fourth hint is refused', useHint(w, 0) === null && w.hintsLeft === 0);
}
// 13. Finding everything wins the level.
{
  const w = fresh();
  for (const d of w.scene.diffs.slice()) clickAt(w, d.x, d.y);
  check('finding all diffs wins', w.screen === SCREEN_VICTORY && remaining(w) === 0);
}
// 14. The clock running out ends the hunt.
{
  const w = fresh();
  tick(w, 180);
  check('timer at zero ends the level', w.screen === SCREEN_OVER && w.timeLeft === 0);
}
// 15. Starting a level resets the hunt.
{
  const w = fresh();
  const d = w.scene.diffs[0];
  clickAt(w, d.x, d.y);
  startLevel(w, 1);
  check('startLevel resets score, combo and finds', w.score === 0 && w.combo === 0 && w.found.size === 0 && w.screen === SCREEN_PLAY);
}
// 16. Remaining counts down as differences are found.
{
  const w = fresh();
  check('remaining starts at 8', remaining(w) === 8);
  clickAt(w, w.scene.diffs[0].x, w.scene.diffs[0].y);
  check('remaining drops to 7 after one find', remaining(w) === 7);
}
// 17. Seeded RNG repeats.
{
  const r1 = makeRng(42);
  const r2 = makeRng(42);
  check('seeded RNG repeats', r1() === r2() && r1() === r2());
}
// 18. Every level has its own name and palette.
{
  const names = new Set(LEVELS.map((l) => l.name));
  const skies = new Set(LEVELS.map((l) => l.sky[0]));
  check('five distinct levels', names.size === 5 && skies.size === 5);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
