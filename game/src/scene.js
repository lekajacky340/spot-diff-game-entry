// LUMEN & LACUNA — the procedural scene painter. One file, one job: turn a
// level's palette and seed into a harbour worth studying, twice — the left
// panel in its base state, the right panel with the level's differences
// applied. Every random choice is made once in buildScene, so the painter
// itself is pure: same scene, same altered set, same pixels, every run.
import { LEVELS, PANEL } from './config.js';
import { makeRng, range, int } from './random.js';
import { chooseDiffs } from './diffs.js';

const W = PANEL.width;
const H = PANEL.height;
const WATER_Y = 350;
const PIER_Y = 600;

// All decorative chance, rolled once per scene: star fields, cloud drift,
// shimmer lines. The painter never rolls again, so a decorative element can
// never land differently on the two panels.
export function buildScene(levelIndex, seed) {
  const level = LEVELS[levelIndex];
  const rng = makeRng(seed * 31 + levelIndex * 977 + 7);
  const farSkyline = [];
  {
    let x = -10;
    while (x < W) {
      const w = range(rng, 34, 74);
      const h = range(rng, 22, 58);
      const dots = [];
      for (let i = 0; i < 4; i += 1) {
        if (rng() < 0.5) dots.push({ dx: range(rng, 6, w - 8), dy: range(rng, 6, h - 8) });
      }
      farSkyline.push({ x, y: 350 - h, w, h, dots });
      x += w + range(rng, 4, 18);
    }
  }
  const stars = [];
  for (let i = 0; i < 70; i += 1) {
    stars.push({ x: range(rng, 8, W - 8), y: range(rng, 8, 210), r: range(rng, 0.6, 1.9), a: range(rng, 0.35, 1) });
  }
  const clouds = [];
  for (let i = 0; i < 4; i += 1) {
    clouds.push({ x: range(rng, 40, W - 40), y: range(rng, 40, 190), w: range(rng, 70, 150), h: range(rng, 14, 26) });
  }
  const shimmer = [];
  for (let i = 0; i < 40; i += 1) {
    shimmer.push({ x: range(rng, 0, W), y: range(rng, WATER_Y + 14, H - 20), len: range(rng, 24, 90), a: range(rng, 0.05, 0.22) });
  }
  const windows = [];
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 6; col += 1) {
      windows.push({ x: 296 + col * 26, y: 252 + row * 26, lit: rng() < 0.55 });
    }
  }
  return { level, levelIndex, seed, diffs: chooseDiffs(levelIndex, seed), stars, clouds, farSkyline, shimmer, windows };
}

function skyGradient(ctx, level) {
  const g = ctx.createLinearGradient(0, 0, 0, 330);
  level.sky.forEach((c, i) => g.addColorStop(i / (level.sky.length - 1), c));
  return g;
}

function drawSky(ctx, scene, altered, time) {
  const { level } = scene;
  ctx.fillStyle = skyGradient(ctx, level);
  ctx.fillRect(0, 0, W, 340);
  // Stars, dimmed where the sky is light.
  for (const s of scene.stars) {
    const tw = 0.7 + 0.3 * Math.sin(time * 0.9 + s.x);
    ctx.globalAlpha = s.a * tw * (level.id === 'snow' ? 0.35 : 1);
    ctx.fillStyle = '#fff8e6';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The moon: full in the base state, a crescent where the difference hides
  // (and the other way round where the level's own moon is a crescent).
  // A crescent is drawn as one path, never as a sky-coloured disc on top of
  // the gradient — a disc shows its edge against the sky.
  if (level.moon !== 'hidden') {
    const mx = 500;
    const my = 92;
    const baseCrescent = level.moon === 'crescent';
    const showCrescent = altered.has('moonPhase') ? !baseCrescent : baseCrescent;
    ctx.fillStyle = 'rgba(255, 243, 207, 0.18)';
    ctx.beginPath();
    ctx.arc(mx, my, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3cf';
    if (showCrescent) {
      ctx.beginPath();
      ctx.arc(mx, my, 32, 0, Math.PI * 2);
      ctx.arc(mx + 14, my - 6, 28, 0, Math.PI * 2);
      ctx.fill('evenodd');
    } else {
      ctx.beginPath();
      ctx.arc(mx, my, 32, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The brightest star: there on the left, out on the right.
  if (!altered.has('starBright')) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(120, 70, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(120, 70, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Clouds drift on the wind, slow enough to read as still.
  ctx.fillStyle = 'rgba(255, 244, 224, 0.10)';
  for (const c of scene.clouds) {
    const cx = ((c.x + time * 2) % (W + 160)) - 80;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, c.w, c.h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The night market strings its paper lanterns across the sky.
  if (scene.levelIndex === 1) {
    const qy = (t) => (1 - t) * (1 - t) * 116 + 2 * (1 - t) * t * 168 + t * t * 112;
    ctx.strokeStyle = 'rgba(20, 16, 32, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 116);
    ctx.quadraticCurveTo(308, 168, 616, 112);
    ctx.stroke();
    for (let i = 0; i < 6; i += 1) {
      const t = (i + 0.5) / 6;
      const x = t * 616;
      const y = qy(t);
      ctx.fillStyle = i % 2 ? 'rgba(255, 46, 136, 0.25)' : 'rgba(255, 196, 107, 0.25)';
      ctx.beginPath();
      ctx.arc(x, y + 8, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 2 ? '#ff2e88' : '#ff7a3c';
      ctx.beginPath();
      ctx.ellipse(x, y + 8, 6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = 1;
  }
}

function drawSkyline(ctx, scene, altered) {
  const { level } = scene;
  // A far skyline, so the warehouses are not floating on the horizon.
  ctx.fillStyle = 'rgba(38, 28, 56, 0.55)';
  for (const b of scene.farSkyline) {
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = 'rgba(255, 214, 130, 0.5)';
    for (const d of b.dots) ctx.fillRect(b.x + d.dx, b.y + d.dy, 3, 4);
    ctx.fillStyle = 'rgba(38, 28, 56, 0.55)';
  }
  // Warehouse row: dark roofs against the sky, chimneys, a door, a sign.
  ctx.fillStyle = '#1a1426';
  ctx.fillRect(0, 252, 220, 98);
  ctx.beginPath();
  ctx.moveTo(0, 252);
  ctx.lineTo(40, 228);
  ctx.lineTo(180, 228);
  ctx.lineTo(220, 252);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#241a33';
  ctx.fillRect(280, 236, 200, 114);
  ctx.beginPath();
  ctx.moveTo(280, 236);
  ctx.lineTo(310, 212);
  ctx.lineTo(450, 212);
  ctx.lineTo(480, 236);
  ctx.closePath();
  ctx.fill();
  // Chimney with smoke — or, on the right panel, a chimney that stopped.
  ctx.fillStyle = '#1a1426';
  ctx.fillRect(470, 176, 22, 60);
  if (!altered.has('chimneySmoke')) {
    ctx.fillStyle = 'rgba(230, 230, 235, 0.35)';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(481 + i * 7, 168 - i * 12, 9 + i * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Windows: one of them is the difference.
  for (const w of scene.windows) {
    const isDiff = w.x === 330 && w.y === 262;
    const lit = isDiff ? !altered.has('windowLit') && w.lit : w.lit;
    ctx.fillStyle = lit ? '#ffd76a' : '#0e0a18';
    ctx.fillRect(w.x, w.y, 14, 16);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.strokeRect(w.x, w.y, 14, 16);
    if (isDiff && altered.has('windowCrack')) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(w.x + 2, w.y + 2);
      ctx.lineTo(w.x + 8, w.y + 8);
      ctx.lineTo(w.x + 5, w.y + 14);
      ctx.moveTo(w.x + 12, w.y + 3);
      ctx.lineTo(w.x + 7, w.y + 9);
      ctx.stroke();
    }
  }
  // The warehouse door: shut on the left, swung open on the right.
  ctx.fillStyle = '#0e0a18';
  ctx.fillRect(246, 312, 30, 38);
  if (altered.has('doorOpen')) {
    ctx.fillStyle = '#3a2a12';
    ctx.fillRect(246, 312, 30, 38);
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(252, 320, 18, 22);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.strokeRect(246, 312, 30, 38);
  // Hanging sign: the glyph changes. A fish on the left, a star on the right.
  ctx.fillStyle = '#2c2138';
  ctx.fillRect(418, 288, 30, 26);
  ctx.strokeStyle = level.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(418, 288, 30, 26);
  ctx.fillStyle = level.accent;
  if (!altered.has('signGlyph')) {
    ctx.beginPath();
    ctx.ellipse(433, 301, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(440, 301);
    ctx.lineTo(448, 296);
    ctx.lineTo(448, 306);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
      const px = 433 + Math.cos(a) * 8;
      const py = 301 + Math.sin(a) * 8;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.lineWidth = 1;
  // The snow lighthouse, only in its own harbour.
  if (level.id === 'snow') {
    ctx.fillStyle = '#e8eef5';
    ctx.fillRect(96, 118, 34, 134);
    ctx.fillStyle = '#c33';
    ctx.fillRect(96, 118, 34, 14);
    ctx.fillRect(96, 160, 34, 12);
    ctx.fillRect(96, 202, 34, 12);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(113, 108, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 215, 106, 0.12)';
    ctx.beginPath();
    ctx.moveTo(113, 108);
    ctx.lineTo(240, 76);
    ctx.lineTo(240, 140);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWater(ctx, scene, altered, time) {
  const { level } = scene;
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  level.water.forEach((c, i) => g.addColorStop(i / (level.water.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // Shimmer: short pale strokes that breathe with the time.
  ctx.fillStyle = '#ffffff';
  for (const s of scene.shimmer) {
    const wob = Math.sin(time * 0.7 + s.y * 0.05) * 6;
    ctx.globalAlpha = s.a;
    ctx.fillRect(s.x + wob, s.y, s.len, 2);
  }
  ctx.globalAlpha = 1;
  // A distant boat, hull-down on the horizon, so the water is not empty.
  ctx.fillStyle = 'rgba(12, 10, 24, 0.55)';
  ctx.beginPath();
  ctx.moveTo(318, 392);
  ctx.lineTo(392, 392);
  ctx.lineTo(380, 404);
  ctx.lineTo(330, 404);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(352, 372, 3, 22);
  ctx.beginPath();
  ctx.moveTo(355, 374);
  ctx.lineTo(355, 390);
  ctx.lineTo(336, 390);
  ctx.closePath();
  ctx.fill();
  // Two more hull-down boats at other depths, so the water has a horizon.
  const farBoat = (x, y, s) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 52 * s, y);
    ctx.lineTo(x + 46 * s, y + 8 * s);
    ctx.lineTo(x + 6 * s, y + 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x + 24 * s, y - 14 * s, 2.5, 14 * s);
  };
  farBoat(64, 424, 0.8);
  farBoat(520, 448, 0.65);
  // A jumping fish — there on the left, gone on the right.
  if (!altered.has('fishJump')) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(306, 512, 12, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = level.accent2;
    ctx.beginPath();
    ctx.ellipse(306, 500, 7, 4, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // The buoy: lit on the left, dark on the right.
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(462, 512);
  ctx.lineTo(474, 512);
  ctx.lineTo(470, 534);
  ctx.lineTo(466, 534);
  ctx.closePath();
  ctx.fill();
  if (!altered.has('buoyLight')) {
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(468, 508, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 233, 168, 0.25)';
    ctx.beginPath();
    ctx.arc(468, 508, 12, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBoats(ctx, scene, altered, time) {
  const { level } = scene;
  const bob = Math.sin(time * 0.8) * 2;
  // Boat one, with the sail that changes colour.
  const sail = altered.has('sailColor') ? level.accent2 : level.accent;
  ctx.fillStyle = '#3a2418';
  ctx.beginPath();
  ctx.moveTo(140, 470 + bob);
  ctx.lineTo(220, 470 + bob);
  ctx.lineTo(205, 492 + bob);
  ctx.lineTo(155, 492 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(176, 400, 4, 72);
  ctx.fillStyle = sail;
  ctx.beginPath();
  ctx.moveTo(180, 404);
  ctx.lineTo(180, 466);
  ctx.lineTo(138, 466);
  ctx.closePath();
  ctx.fill();
  // Its reflection — present on the left, missing on the right.
  if (!altered.has('reflectionMissing')) {
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = sail;
    ctx.beginPath();
    ctx.moveTo(180, 496);
    ctx.lineTo(180, 540);
    ctx.lineTo(146, 540);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#3a2418';
    ctx.fillRect(150, 496, 60, 10);
    ctx.globalAlpha = 1;
  }
  // Boat two, small and far, with the mast flag that changes colour.
  ctx.fillStyle = '#2c1a12';
  ctx.beginPath();
  ctx.moveTo(420, 500 - bob);
  ctx.lineTo(470, 500 - bob);
  ctx.lineTo(460, 516 - bob);
  ctx.lineTo(430, 516 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a2e1a';
  ctx.fillRect(444, 448, 3, 54);
  ctx.fillStyle = altered.has('flagColor') ? '#3a7bd5' : '#d23c3c';
  ctx.beginPath();
  ctx.moveTo(447, 448);
  ctx.lineTo(470, 454);
  ctx.lineTo(447, 460);
  ctx.closePath();
  ctx.fill();
}

function drawPier(ctx, scene, altered, time) {
  const { level } = scene;
  // Planks across the foreground.
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(0, PIER_Y, W, H - PIER_Y);
  ctx.fillStyle = '#5d4028';
  for (let x = 0; x < W; x += 44) ctx.fillRect(x, PIER_Y, 40, H - PIER_Y);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  for (let x = 0; x < W; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, PIER_Y);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  // Posts and the mooring rope between them — gone on the right panel.
  ctx.fillStyle = '#3a2818';
  ctx.fillRect(296, 560, 12, 48);
  ctx.fillRect(424, 560, 12, 48);
  if (!altered.has('ropeMissing')) {
    ctx.strokeStyle = '#c8a06a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(302, 566);
    ctx.quadraticCurveTo(366, 606, 430, 566);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  // The big paper lantern on its post: lit on the left, dark on the right.
  const lit = !altered.has('lanternLit');
  const sway = Math.sin(time * 1.1) * 2;
  ctx.strokeStyle = '#2c1e12';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(92, 252);
  ctx.lineTo(92, 292);
  ctx.stroke();
  ctx.lineWidth = 1;
  if (lit) {
    ctx.fillStyle = 'rgba(255, 196, 107, 0.22)';
    ctx.beginPath();
    ctx.arc(92 + sway, 302, 34, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = lit ? '#ff5a3c' : '#5a3a34';
  ctx.beginPath();
  ctx.ellipse(92 + sway, 302, 16, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = lit ? '#ffd76a' : '#7a5a50';
  ctx.fillRect(86 + sway, 298, 12, 8);
  // The far lantern, same treatment, smaller.
  const litFar = !altered.has('lanternFar');
  if (litFar) {
    ctx.fillStyle = 'rgba(255, 196, 107, 0.18)';
    ctx.beginPath();
    ctx.arc(524, 332, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = litFar ? '#ff5a3c' : '#5a3a34';
  ctx.beginPath();
  ctx.ellipse(524, 332, 10, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Crates: three on the left, two on the right.
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(84, 566, 34, 34);
  ctx.fillRect(122, 566, 34, 34);
  if (!altered.has('crateCount')) ctx.fillRect(103, 534, 34, 34);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.strokeRect(84, 566, 34, 34);
  ctx.strokeRect(122, 566, 34, 34);
  // The fishing net over the crates: whole on the left, torn on the right.
  ctx.strokeStyle = 'rgba(220, 220, 200, 0.75)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(84 + i * 9, 566);
    ctx.lineTo(96 + i * 9, 600);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(96 + i * 9, 566);
    ctx.lineTo(84 + i * 9, 600);
    ctx.stroke();
  }
  if (altered.has('netHole')) {
    ctx.fillStyle = '#0e0a18';
    ctx.beginPath();
    ctx.arc(118, 582, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  // Barrels stacked by the rope, and a net draped over the pier's edge.
  ctx.fillStyle = '#7d5a33';
  ctx.beginPath();
  ctx.ellipse(196, 668, 18, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a653c';
  ctx.beginPath();
  ctx.ellipse(196, 646, 18, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(178, 646, 36, 3);
  ctx.strokeStyle = 'rgba(220, 220, 200, 0.6)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(436 + i * 10, 656);
    ctx.lineTo(446 + i * 10, 690);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(446 + i * 10, 656);
    ctx.lineTo(436 + i * 10, 690);
    ctx.stroke();
  }
  // The pier cat: asleep on the left, arched and hissing on the right.
  ctx.fillStyle = '#1c1c22';
  if (!altered.has('catPose')) {
    ctx.beginPath();
    ctx.ellipse(522, 632, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(538, 626, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '11px sans-serif';
    ctx.fillText('z z', 546, 618);
  } else {
    ctx.beginPath();
    ctx.ellipse(522, 628, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(510, 620, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(506, 614);
    ctx.lineTo(503, 606);
    ctx.lineTo(509, 611);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(514, 614);
    ctx.lineTo(517, 606);
    ctx.lineTo(519, 612);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1c1c22';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(534, 626);
    ctx.quadraticCurveTo(548, 606, 544, 594);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  // Gulls: one of them only exists on the left.
  ctx.strokeStyle = 'rgba(20, 16, 32, 0.85)';
  ctx.lineWidth = 2;
  const gull = (x, y, s) => {
    ctx.beginPath();
    ctx.moveTo(x - 10 * s, y);
    ctx.quadraticCurveTo(x - 4 * s, y - 7 * s, x, y);
    ctx.quadraticCurveTo(x + 4 * s, y - 7 * s, x + 10 * s, y);
    ctx.stroke();
  };
  gull(380, 92, 1);
  if (!altered.has('gullPresent')) gull(252, 118, 0.9);
  ctx.lineWidth = 1;
  // Pier props: a bucket, a coiled rope and a rod leaning on the rail.
  ctx.fillStyle = '#7a6a55';
  ctx.beginPath();
  ctx.moveTo(556, 640);
  ctx.lineTo(576, 640);
  ctx.lineTo(572, 664);
  ctx.lineTo(560, 664);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c8a06a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(44, 662, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(44, 662, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(596, 696);
  ctx.lineTo(566, 606);
  ctx.stroke();
  ctx.lineWidth = 1;
}

// Paint one panel of the harbour. `altered` is the set of difference ids to
// draw in their changed state; an empty set is the left panel, the full set
// the right one. `time` is seconds, frozen for screenshots.
export function paintScene(ctx, scene, altered, time) {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, scene, altered, time);
  drawSkyline(ctx, scene, altered);
  drawWater(ctx, scene, altered, time);
  drawBoats(ctx, scene, altered, time);
  drawPier(ctx, scene, altered, time);
  ctx.restore();
}
