// LUMEN & LACUNA — the renderer. One file, one job: turn the world's state
// into the frame the judge sees — two panels, a thin HUD, gold rings on the
// finds, a magnifier that follows the mouse, and the post-processing that
// makes a flat canvas feel like lamplight: vignette, grain and glow.
import { VIEW, PANEL, LEVELS, HUD } from './config.js';
import { paintScene, buildScene } from './scene.js';
import { SCREEN_TITLE, SCREEN_LEVELS, SCREEN_PLAY, SCREEN_VICTORY, SCREEN_OVER, remaining } from './world.js';

const W = VIEW.width;
const H = VIEW.height;
const PW = PANEL.width;
const PH = PANEL.height;
const LEFT_X = PANEL.leftX;
const RIGHT_X = PANEL.leftX + PW + PANEL.gap;
const TOP_Y = PANEL.top;

let grainCanvas = null;
function grain() {
  if (grainCanvas) return grainCanvas;
  grainCanvas = document.createElement('canvas');
  grainCanvas.width = 128;
  grainCanvas.height = 128;
  const g = grainCanvas.getContext('2d');
  const img = g.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 118 + Math.floor(Math.random() * 20);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return grainCanvas;
}

// Each panel is painted once per frame into its own offscreen canvas, so the
// magnifier can zoom the real pixels and the post-processing can sit on top.
const panelCanvas = [document.createElement('canvas'), document.createElement('canvas')];
for (const c of panelCanvas) {
  c.width = PW;
  c.height = PH;
}
const thumbCanvas = [];

function postProcess(ctx, x, y) {
  // Vignette: the corners fall away, the harbour holds the eye.
  const v = ctx.createRadialGradient(x + PW / 2, y + PH / 2, PH * 0.32, x + PW / 2, y + PH / 2, PH * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(8,4,16,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(x, y, PW, PH);
  // Film grain, faint enough to texture and never to hide a difference.
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.globalCompositeOperation = 'overlay';
  const pattern = ctx.createPattern(grain(), 'repeat');
  ctx.fillStyle = pattern;
  ctx.fillRect(x, y, PW, PH);
  ctx.restore();
  // Lantern bloom: warm light pooled over the pier.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const glow = ctx.createRadialGradient(x + 92, y + 302, 4, x + 92, y + 302, 90);
  glow.addColorStop(0, 'rgba(255, 180, 90, 0.14)');
  glow.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, PW, PH);
  ctx.restore();
}

function drawPanel(ctx, world, which, time) {
  const off = panelCanvas[which];
  const g = off.getContext('2d');
  const altered = new Set(which === 1 ? world.scene.diffs.map((d) => d.id) : []);
  paintScene(g, world.scene, altered, time);
  const x = which === 0 ? LEFT_X : RIGHT_X;
  ctx.drawImage(off, x, TOP_Y);
  postProcess(ctx, x, TOP_Y);
  // Found markers: a gold ring and its number, on both panels at once.
  let n = 0;
  for (const d of world.scene.diffs) {
    if (!world.found.has(d.id)) continue;
    n += 1;
    const pulse = 1 + 0.08 * Math.sin(time * 3 + n);
    for (const px of [LEFT_X, RIGHT_X]) {
      ctx.save();
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#ffb347';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(px + d.x, TOP_Y + d.y, 24 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(px + d.x + 18, TOP_Y + d.y - 18, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a1426';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), px + d.x + 18, TOP_Y + d.y - 17);
    }
  }
  // Ripples: a find blooms gold, a miss shivers red.
  for (const r of world.ripples) {
    const p = r.t / 0.9;
    for (const px of [LEFT_X, RIGHT_X]) {
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = r.gold ? '#ffd76a' : '#ff5a5a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px + r.x, TOP_Y + r.y, 8 + p * 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  // Floating score text.
  for (const f of world.floats) {
    const p = f.t / 1.2;
    for (const px of [LEFT_X, RIGHT_X]) {
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, px + f.x, TOP_Y + f.y - p * 30);
      ctx.restore();
    }
  }
  // A hint burns a dashed ring around the difference it names.
  if (world.hintAt && time < world.hintUntil) {
    const d = world.hintAt;
    const a = 0.55 + 0.45 * Math.sin(time * 8);
    for (const px of [LEFT_X, RIGHT_X]) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#22e6ff';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(px + d.x, TOP_Y + d.y, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawMagnifier(ctx, world) {
  if (world.screen !== SCREEN_PLAY) return;
  if (!world.magnifier || !world.mouse.inside) return;
  const m = world.mouse;
  const panel = m.x < LEFT_X + PW ? 0 : m.x > RIGHT_X ? 1 : -1;
  if (panel === -1) return;
  const px = panel === 0 ? LEFT_X : RIGHT_X;
  const lx = m.x - px;
  const ly = m.y - TOP_Y;
  if (lx < 0 || lx > PW || ly < 0 || ly > PH) return;
  const R = 64;
  const zoom = 2;
  const cx = m.x;
  const cy = m.y - 92;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(panelCanvas[panel], lx - R / zoom, ly - R / zoom, (R * 2) / zoom, (R * 2) / zoom, cx - R, cy - R, R * 2, R * 2);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = '#8a6a34';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 9, Math.PI * 1.15, Math.PI * 1.5);
  ctx.stroke();
  ctx.strokeStyle = '#8a6a34';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx + R * 0.7, cy + R * 0.7);
  ctx.lineTo(cx + R * 1.15, cy + R * 1.15);
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, world, time) {
  const weather = world.scene.level.weather;
  ctx.save();
  if (weather === 'fireflies') {
    for (let i = 0; i < 22; i += 1) {
      const x = (i * 173.3 + Math.sin(time * 0.4 + i) * 40 + 1200) % W;
      const y = 120 + ((i * 97.7 + time * 12) % 560);
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(time * 2 + i * 1.7);
      ctx.fillStyle = '#ffcf7a';
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'embers') {
    for (let i = 0; i < 18; i += 1) {
      const x = (i * 211.7 + 400) % W;
      const y = 760 - ((i * 131.3 + time * 26) % 700);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = i % 2 ? '#ff7a5c' : '#ff2e88';
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'snow') {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 60; i += 1) {
      const x = (i * 89.3 + Math.sin(time * 0.8 + i) * 18 + 1300) % W;
      const y = (i * 137.9 + time * 34) % H;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(200, 225, 235, 0.4)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 50; i += 1) {
      const x = (i * 151.3 + 1300) % W;
      const y = (i * 173.1 + time * 420) % H;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 16);
      ctx.stroke();
    }
  } else if (weather === 'gulls') {
    ctx.strokeStyle = 'rgba(20, 16, 32, 0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const x = ((i * 420 + time * 22) % (W + 200)) - 100;
      const y = 90 + i * 46 + Math.sin(time + i * 2) * 8;
      ctx.beginPath();
      ctx.moveTo(x - 12, y);
      ctx.quadraticCurveTo(x - 5, y - 8, x, y);
      ctx.quadraticCurveTo(x + 5, y - 8, x + 12, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function waxSeal(ctx, x, y, text) {
  ctx.save();
  ctx.fillStyle = '#b03a2e';
  ctx.beginPath();
  ctx.arc(x, y, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7c241a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 19, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffe9c9';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  ctx.restore();
}

function drawHud(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 6, 20, 0.82)';
  ctx.fillRect(0, 0, W, HUD.height);
  ctx.fillStyle = 'rgba(255, 215, 106, 0.25)';
  ctx.fillRect(0, HUD.height - 2, W, 2);
  ctx.textBaseline = 'middle';
  // Level name, left.
  ctx.fillStyle = '#ffe9c9';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(world.scene ? world.scene.level.name : 'LUMEN & LACUNA', 20, 22);
  ctx.fillStyle = 'rgba(255, 233, 201, 0.6)';
  ctx.font = '13px sans-serif';
  ctx.fillText(world.scene ? world.scene.level.sub : '', 20, 42);
  // Timer bar, centre.
  const tw = 420;
  const tx = (W - tw) / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(tx, 18, tw, 10);
  const frac = world.timeLeft / 180;
  ctx.fillStyle = frac > 0.33 ? '#ffd76a' : '#ff5a5a';
  ctx.fillRect(tx, 18, tw * frac, 10);
  ctx.fillStyle = '#ffe9c9';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  const mm = Math.floor(world.timeLeft / 60);
  const ss = String(Math.floor(world.timeLeft % 60)).padStart(2, '0');
  ctx.fillText(`${mm}:${ss}`, tx + tw / 2, 44);
  // Score and combo, right of the timer.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe9c9';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`SCORE ${world.score}`, W - 220, 22);
  ctx.fillStyle = world.combo > 1 ? '#ffd76a' : 'rgba(255,233,201,0.55)';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(world.combo > 1 ? `COMBO x${world.combo}` : 'find them all', W - 220, 44);
  // Remaining counter, as a wax seal: the number that matters most.
  waxSeal(ctx, W - 96, 28, String(remaining(world)));
  ctx.fillStyle = 'rgba(255,233,201,0.75)';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LEFT', W - 96, 52);
  ctx.restore();
}

function drawToolbar(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 6, 20, 0.82)';
  ctx.fillRect(0, H - HUD.bottom, W, HUD.bottom);
  ctx.fillStyle = 'rgba(255, 215, 106, 0.25)';
  ctx.fillRect(0, H - HUD.bottom, W, 2);
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 233, 201, 0.85)';
  const items = [
    '[H] Hint', '[M] ' + (world.muted ? 'Sound off' : 'Sound on'),
    '[L] Loupe ' + (world.magnifier ? 'on' : 'off'), '[R] Restart', '[Esc] Levels',
  ];
  ctx.fillText(items.join('      '), 20, H - HUD.bottom / 2);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 233, 201, 0.55)';
  ctx.fillText('click a difference on either picture — a wrong click costs 25', W - 20, H - HUD.bottom / 2);
  ctx.restore();
}

function overlay(ctx, title, lines, buttons) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 4, 16, 0.72)';
  ctx.fillRect(0, 0, W, H);
  // The logbook card: the result is written on paper, not floated on dim.
  ctx.fillStyle = '#1d1526';
  ctx.strokeStyle = '#d8b25c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 320, 196, 640, 256, 14);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(216, 178, 92, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 310, 206, 620, 236, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9c9';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText(title, W / 2, 250);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = 'rgba(255, 233, 201, 0.85)';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 310 + i * 30));
  buttons.forEach((b, i) => {
    const bx = W / 2 - 110;
    const by = 470 + i * 56;
    ctx.fillStyle = i === 0 ? '#b03a2e' : 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(bx, by, 220, 42, 8);
    ctx.fill();
    ctx.strokeStyle = i === 0 ? '#d8b25c' : 'rgba(216, 178, 92, 0.4)';
    ctx.lineWidth = i === 0 ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = '#ffe9c9';
    ctx.font = 'bold 16px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, W / 2, by + 21);
  });
  ctx.restore();
  return buttons.map((b, i) => ({ id: b.id, x: W / 2 - 110, y: 470 + i * 56, w: 220, h: 42 }));
}

function drawTitle(ctx, world, time) {
  // The title is the harbour itself, dimmed, with the name in lamplight.
  drawPanel(ctx, world, 0, time);
  drawPanel(ctx, world, 1, time);
  ctx.save();
  ctx.fillStyle = 'rgba(8, 4, 16, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('A SPOT-THE-DIFFERENCE HUNT IN FIVE HARBOURS', W / 2, 268);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('LUMEN & LACUNA', W / 2, 350);
  ctx.fillStyle = 'rgba(255, 233, 201, 0.85)';
  ctx.font = '19px sans-serif';
  ctx.fillText('Two pictures. One harbour. Find what changed — before the light goes.', W / 2, 400);
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('CLICK TO PLAY', W / 2, 480);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255, 233, 201, 0.6)';
  ctx.font = '14px sans-serif';
  ctx.fillText('Mouse to hunt  ·  H hint  ·  M sound  ·  L loupe  ·  R restart', W / 2, 540);
  ctx.restore();
  return [];
}

function drawLevels(ctx, world) {
  ctx.save();
  ctx.fillStyle = '#0d0819';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9c9';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('CHOOSE A HARBOUR', W / 2, 74);
  const cards = [];
  const cw = 220;
  const ch = 300;
  const gap = 16;
  const x0 = (W - (cw * 5 + gap * 4)) / 2;
  for (let i = 0; i < LEVELS.length; i += 1) {
    const x = x0 + i * (cw + gap);
    const y = 120;
    const level = LEVELS[i];
    ctx.fillStyle = '#1a1426';
    ctx.beginPath();
    ctx.roundRect(x, y, cw, ch, 10);
    ctx.fill();
    ctx.strokeStyle = i === world.levelIndex ? '#ffd76a' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = i === world.levelIndex ? 3 : 1;
    ctx.stroke();
    // Thumbnail: the real painter, small.
    const thumb = thumbCanvas[i];
    if (thumb) {
      ctx.drawImage(thumb, x + 10, y + 10, cw - 20, 136);
    }
    ctx.fillStyle = level.accent;
    ctx.fillRect(x + 10, y + 10, cw - 20, 4);
    ctx.fillStyle = '#ffe9c9';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(level.name, x + cw / 2, y + 182);
    ctx.fillStyle = 'rgba(255, 233, 201, 0.65)';
    ctx.font = '13px sans-serif';
    ctx.fillText(level.sub, x + cw / 2, y + 206);
    ctx.fillText(`${level.diffs} differences  ·  3:00`, x + cw / 2, y + 232);
    const stars = world.stats.stars[String(i)] || 0;
    ctx.font = '20px sans-serif';
    ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), x + cw / 2, y + 262);
    const best = world.stats.best[String(i)];
    ctx.fillStyle = 'rgba(255, 233, 201, 0.55)';
    ctx.font = '13px sans-serif';
    ctx.fillText(best ? `best ${best.score}` : 'not yet sailed', x + cw / 2, y + 288);
    cards.push({ id: `level-${i}`, x, y, w: cw, h: ch });
  }
  ctx.fillStyle = 'rgba(255, 233, 201, 0.6)';
  ctx.font = '14px sans-serif';
  ctx.fillText('click a harbour to sail  ·  Esc back to title', W / 2, 480);
  ctx.restore();
  return cards;
}

export function render(ctx, world, time) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0d0819';
  ctx.fillRect(0, 0, W, H);
  let buttons = [];
  if (world.screen === SCREEN_TITLE) {
    buttons = drawTitle(ctx, world, time);
  } else if (world.screen === SCREEN_LEVELS) {
    buttons = drawLevels(ctx, world);
  } else {
    drawPanel(ctx, world, 0, time);
    drawPanel(ctx, world, 1, time);
    drawParticles(ctx, world, time);
    drawMagnifier(ctx, world);
    drawHud(ctx, world);
    drawToolbar(ctx, world);
    if (world.screen === SCREEN_VICTORY) {
      const acc = world.stats.best[String(world.levelIndex)];
      const stars = world.stats.stars[String(world.levelIndex)] || 0;
      buttons = overlay(ctx, 'HARBOUR COMPLETE', [
        `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
        `score ${world.score}   ·   accuracy ${acc ? acc.accuracy : 100}%   ·   best combo x${world.bestCombo}`,
        `${remaining(world) === 0 ? 'every difference found' : ''} — ${world.scene.level.name} is yours`,
      ], [
        { id: 'next', label: world.levelIndex < LEVELS.length - 1 ? 'NEXT HARBOUR →' : 'BACK TO HARBOURS' },
        { id: 'replay', label: 'PLAY AGAIN' },
        { id: 'levels', label: 'ALL HARBOURS' },
      ]);
    } else if (world.screen === SCREEN_OVER) {
      buttons = overlay(ctx, "TIME'S UP", [
        `the light went out with ${remaining(world)} difference${remaining(world) === 1 ? '' : 's'} still hidden`,
        `you found ${world.finds} of ${world.scene.diffs.length}  ·  score ${world.score}`,
      ], [
        { id: 'replay', label: 'TRY AGAIN' },
        { id: 'levels', label: 'ALL HARBOURS' },
      ]);
    }
  }
  if (world.message && time < world.messageUntil) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 20, 0.85)';
    ctx.fillRect(W / 2 - 220, 84, 440, 40);
    ctx.fillStyle = '#ffe9c9';
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(world.message, W / 2, 104);
    ctx.restore();
  }
  return buttons;
}

// Pre-render the five level thumbnails once, with the real painter.
export function renderThumbnails(world) {
  for (let i = 0; i < LEVELS.length; i += 1) {
    const c = thumbCanvas[i] || document.createElement('canvas');
    c.width = 220;
    c.height = 150;
    const g = c.getContext('2d');
    const scene = buildScene(i, world.seed + i * 101);
    g.save();
    g.scale(220 / PW, 150 / PH);
    paintScene(g, scene, new Set(), 2);
    g.restore();
    thumbCanvas[i] = c;
  }
}
