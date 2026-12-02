// main.ts — Sunset Ridge GP hand-in program (Node 22, standard library
// only). Copies game/ and screenshots/ from this repository into the
// output directory and writes /output/dossier.json with buildDossier
// from vendor/makefun-game.ts, exactly the dossier the scorer rebuilds.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
// Paths resolve from this file's own directory, never the working dir.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GAME_DIR = join(HERE, 'game');
const SHOTS_DIR = join(HERE, 'screenshots');

if (!existsSync(GAME_DIR)) throw new Error(`game/ not found beside main.ts (${GAME_DIR})`);
if (!existsSync(SHOTS_DIR)) throw new Error(`screenshots/ not found beside main.ts (${SHOTS_DIR})`);

// Start from a clean output directory so both runs write identical bytes.
rmSync(OUTPUT_DIR, { recursive: true, force: true });
mkdirSync(OUTPUT_DIR, { recursive: true });

cpSync(GAME_DIR, join(OUTPUT_DIR, 'game'), { recursive: true });
cpSync(SHOTS_DIR, join(OUTPUT_DIR, 'screenshots'), { recursive: true });

const dossier = buildDossier(OUTPUT_DIR, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
console.log(`wrote ${join(OUTPUT_DIR, 'dossier.json')} (${dossier.length} bytes)`);
