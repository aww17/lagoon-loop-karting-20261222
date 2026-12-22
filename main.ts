// Lagoon Loop Karting — make.fun entry point.
//
// Copies the static game and its screenshots into the output directory
// (MAKEFUN_OUTPUT_DIR, default /output) and writes dossier.json there,
// built by the vendored makefun helper from this repository root.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.cwd(), process.env.MAKEFUN_OUTPUT_DIR)
  : '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(root, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(root, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(root, {
  text_max_bytes: 262144,
  screenshots: { max: 4, max_bytes: 262144 },
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

console.log(`Lagoon Loop Karting: game, screenshots and dossier.json (${dossier.length} bytes) written to ${outputDir}`);
