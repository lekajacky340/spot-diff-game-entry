// LUMEN & LACUNA — procedural sound. One file, one job: every sound the game
// makes is synthesised with WebAudio, so the game ships no audio files and
// never asks the network. Nothing here runs until the first click, when the
// browser allows sound.
let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

function tone(freq, dur, type, gain, when = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac || ac.state === 'suspended') return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function soundFind() {
  tone(880, 0.18, 'sine', 0.16);
  tone(1318, 0.28, 'sine', 0.12, 0.07);
}

export function soundMiss() {
  tone(160, 0.22, 'sawtooth', 0.07);
  tone(110, 0.3, 'sawtooth', 0.05, 0.05);
}

export function soundHint() {
  tone(1174, 0.14, 'triangle', 0.1);
  tone(1568, 0.2, 'triangle', 0.08, 0.08);
}

export function soundVictory() {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'sine', 0.13, i * 0.11));
}

export function soundClick() {
  tone(660, 0.06, 'triangle', 0.06);
}

export function resumeAudio() {
  const ac = audio();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}
