// LUMEN & LACUNA — configuration: the five harbours, their palettes, and the
// numbers that tune the hunt. One file, one job: every tunable lives here so a
// balance change never touches the painter, the rules or the renderer.
export const VIEW = { width: 1280, height: 800 };
export const PANEL = { width: 616, height: 696, top: 56, gap: 16, leftX: 16 };
export const HUD = { height: 56, bottom: 48 };
export const HIT_RADIUS = 30;
export const LEVEL_TIME = 180;
export const HINTS_PER_LEVEL = 3;
export const FIND_BASE = 100;
export const MISS_PENALTY = 25;
export const COMBO_STEP = 25;

// Five harbours, one engine: the same painter, a different sky, water, accent
// and weather per level, so every level reads as a new place at a glance.
export const LEVELS = [
  {
    id: 'dusk',
    name: 'DUSK HARBOUR',
    sub: 'the amber hour',
    diffs: 8,
    sky: ['#241448', '#7a2f4d', '#e8703a', '#f7b267'],
    water: ['#1d2a5e', '#2e4a8a', '#16224a'],
    accent: '#ffc46b',
    accent2: '#ff8a5c',
    weather: 'fireflies',
    moon: 'full',
  },
  {
    id: 'neon',
    name: 'NEON MARKET',
    sub: 'lantern street',
    diffs: 10,
    sky: ['#070418', '#1b0f3a', '#3b0f5e', '#12082e'],
    water: ['#0b1030', '#141a4d', '#0a0d26'],
    accent: '#ff2e88',
    accent2: '#22e6ff',
    weather: 'embers',
    moon: 'crescent',
  },
  {
    id: 'snow',
    name: 'SNOW LIGHTHOUSE',
    sub: 'the white night',
    diffs: 12,
    sky: ['#6d87a8', '#a9c2dc', '#dfe9f5', '#f4f8ff'],
    water: ['#4a6a90', '#6d90b5', '#3c5a7d'],
    accent: '#ffd76a',
    accent2: '#9fd8ff',
    weather: 'snow',
    moon: 'full',
  },
  {
    id: 'rain',
    name: 'RAIN WAREHOUSE',
    sub: 'the grey docks',
    diffs: 12,
    sky: ['#14222b', '#2b4552', '#4d6b78', '#5d7d8a'],
    water: ['#101f27', '#1d323c', '#0c181e'],
    accent: '#7fe0c3',
    accent2: '#e8f1f2',
    weather: 'rain',
    moon: 'hidden',
  },
  {
    id: 'dawn',
    name: 'DAWN FISH MARKET',
    sub: 'first boats in',
    diffs: 15,
    sky: ['#33164a', '#8a3d6e', '#d96a7c', '#f7b267'],
    water: ['#3d2358', '#633d7d', '#2c1845'],
    accent: '#ffe08a',
    accent2: '#ff9d76',
    weather: 'gulls',
    moon: 'crescent',
  },
];
