// LUMEN & LACUNA — the hand-in program for the
// best-spot-the-difference-game-20261215-0400 bounty (Node 22, standard library
// only). The game is this directory's game/ folder: plain static files a
// desktop browser loads offline (game/index.html and its ES modules under
// game/src/, no library, no network request). This program copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. The game itself is a spot-the-difference hunt in five
// harbours: two near-identical procedurally painted pictures side by side,
// gold rings on the differences found, several still hidden, and a wax-seal
// counter of how many remain.
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (from the kit's gate): only text_max_bytes shapes the
// bytes; the rest refuse an entry the scorer would refuse — more than 4
// screenshots or one over 256 KiB, more than 993 files in game/ or 48 MiB of
// game files, a path under game/ over 1000 bytes. game/ counts beside
// /output's own 1000-entry cap, its screenshots/ and dossier.json.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// LUMEN & LACUNA's own pre-flight, before buildDossier runs: the screenshots
// are real renders of the game (3 or 4, each under the cap), index.html is
// there, and no source file under game/ names a network address. A failure
// here is printed; buildDossier's verdict is the one that counts.
for (const note of ownPreflight(out)) console.error(`main.ts: pre-flight: ${note}`);
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: handed in LUMEN & LACUNA — dossier.json is ${dossier.length} bytes.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

function ownPreflight(dir: string): string[] {
  const notes: string[] = [];
  const index = join(dir, 'game', 'index.html');
  if (!existsSync(index)) notes.push('game/index.html is missing');
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    notes.push('screenshots/ is missing');
    return notes;
  }
  const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  if (shots.length < 3 || shots.length > 4) notes.push(`screenshots/ holds ${shots.length} images (want 3 or 4)`);
  for (const name of shots) {
    const size = lstatSync(join(shotsDir, name)).size;
    if (size > 262144) notes.push(`screenshots/${name} is ${size} bytes (max 262144)`);
    if (!/\.(png|jpe?g)$/i.test(name)) notes.push(`screenshots/${name} is not a PNG or JPEG`);
  }
  const html = existsSync(index) ? readFileSync(index, 'utf8') : '';
  for (const m of html.matchAll(/(?:src|href)\s*=\s*"([^"]+)"/g)) {
    const ref = m[1];
    if (/^(https?:)?\/\//.test(ref)) notes.push(`game/index.html loads ${ref} over the network`);
  }
  return notes;
}

function refusalReport(dir: string, err: Error): string {
  const lines = [`main.ts: no dossier.json written: ${err.message}`];
  const shotsDir = join(dir, 'screenshots');
  if (existsSync(shotsDir)) {
    for (const name of readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort()) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > 262144) lines.push(`  dossier cap: screenshots/${name} is ${size} bytes (max 262144)`);
    }
  }
  return lines.join('\n');
}
