// AEGIS TEMPEST: ARCTIC FJORD AURORA — 3D Tactical Flight Simulator,
// a make.fun best-flight-game entry (Node 22, standard library only).
// The game is plain static files under game/ (index.html + ES modules,
// Three.js vendored as a minified file under game/vendor/). This program
// hands it in: it copies game/ and screenshots/ from beside this file
// into the output directory and writes the dossier.json the judge reads,
// using the vendored make.fun library.
//
// Serve it locally with `node serve.ts --port 8083`, then open
// http://localhost:8083. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; game/ over 993 files or 48 MiB in all; a path under game/
// over 1000 bytes — game/ shares /output's own 1000-entry cap with
// screenshots/ and dossier.json, so leave room).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
