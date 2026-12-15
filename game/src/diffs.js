// LUMEN & LACUNA — the difference catalogue and the engine that picks a
// level's set. One file, one job: what can differ, how hard each change is to
// spot, and where it sits in the harbour.
//
// A difference is a STATE CHANGE, never just an added object: a window lit or
// dark, a cat asleep or hissing, a sail amber or teal. The left panel always
// shows the base state; the right panel shows the altered state.
import { LEVELS } from './config.js';
import { makeRng, shuffle } from './random.js';

// tier 1: obvious at a glance. tier 2: a careful look. tier 3: a squint.
export const DIFF_TYPES = [
  { id: 'moonPhase', tier: 1, label: 'the moon changed phase' },
  { id: 'sailColor', tier: 1, label: 'a sail changed colour' },
  { id: 'lanternLit', tier: 1, label: 'the big lantern went dark' },
  { id: 'flagColor', tier: 1, label: 'the mast flag changed colour' },
  { id: 'fishJump', tier: 1, label: 'a fish leapt — or did not' },
  { id: 'windowLit', tier: 2, label: 'a window went dark' },
  { id: 'gullPresent', tier: 2, label: 'a gull vanished from the sky' },
  { id: 'catPose', tier: 2, label: 'the pier cat woke up' },
  { id: 'signGlyph', tier: 2, label: 'the hanging sign reads differently' },
  { id: 'buoyLight', tier: 2, label: 'the buoy light went out' },
  { id: 'doorOpen', tier: 2, label: 'the warehouse door swung open' },
  { id: 'chimneySmoke', tier: 2, label: 'the chimney stopped smoking' },
  { id: 'lanternFar', tier: 2, label: 'the far lantern went dark' },
  { id: 'ropeMissing', tier: 3, label: 'a mooring rope is gone' },
  { id: 'reflectionMissing', tier: 3, label: 'a boat lost its reflection' },
  { id: 'windowCrack', tier: 3, label: 'a window cracked' },
  { id: 'netHole', tier: 3, label: 'the fishing net tore' },
  { id: 'crateCount', tier: 3, label: 'a crate went missing' },
  { id: 'starBright', tier: 3, label: 'the brightest star went out' },
];

// Anchor slots in panel coordinates (panel is 616 x 696). The jitter is small
// and seeded, so both panels share the exact same anchor for every difference.
const ANCHORS = {
  moonPhase: [500, 92], sailColor: [178, 428], lanternLit: [92, 302],
  flagColor: [142, 208], fishJump: [306, 512], windowLit: [330, 262],
  gullPresent: [252, 118], catPose: [522, 628], signGlyph: [432, 302],
  buoyLight: [462, 522], doorOpen: [252, 336], chimneySmoke: [486, 216],
  lanternFar: [524, 332], ropeMissing: [360, 606], reflectionMissing: [178, 566],
  windowCrack: [372, 268], netHole: [96, 566], crateCount: [120, 592],
  starBright: [120, 70],
};

function byTier(tier, level) {
  return DIFF_TYPES.filter((d) => d.tier === tier)
    .filter((d) => !(level.moon === 'hidden' && d.id === 'moonPhase'));
}

// A level's set: the first three are obvious, the next four need a look, the
// rest are for squinters. The pool is shuffled with the level's seed, so the
// same level always hides the same changes in the same places.
export function chooseDiffs(levelIndex, seed) {
  const level = LEVELS[levelIndex];
  const rng = makeRng(seed * 7919 + levelIndex * 104729 + 13);
  const wanted = level.diffs;
  const picked = [];
  const take = (tier, count) => {
    const pool = shuffle(rng, byTier(tier, level).filter((d) => !picked.includes(d.id)));
    for (let i = 0; i < count && i < pool.length; i += 1) picked.push(pool[i].id);
  };
  take(1, 3);
  take(2, 4);
  take(3, wanted - picked.length);
  take(2, wanted - picked.length);
  take(1, wanted - picked.length);
  const anchorRng = makeRng(seed ^ 0x9e3779b9);
  return picked.slice(0, wanted).map((id) => {
    const type = DIFF_TYPES.find((d) => d.id === id);
    const [ax, ay] = ANCHORS[id];
    return {
      id,
      tier: type.tier,
      label: type.label,
      x: ax + Math.round((anchorRng() - 0.5) * 12),
      y: ay + Math.round((anchorRng() - 0.5) * 12),
      r: 30,
    };
  });
}

export function diffById(id) {
  return DIFF_TYPES.find((d) => d.id === id);
}
