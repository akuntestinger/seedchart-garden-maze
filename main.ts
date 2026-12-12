// Seedchart Garden — entry builder.
// Copies the static game and its screenshots into the output directory
// (MAKEFUN_OUTPUT_DIR, default /output) in a stable sorted order, then
// writes dossier.json describing exactly what was handed in. Running it
// twice produces byte-identical output.
import { copyFileSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir: string = dirname(fileURLToPath(import.meta.url));
const outputDir: string = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTree(fromDir: string, toDir: string): void {
  mkdirSync(toDir, { recursive: true });
  const names: string[] = readdirSync(fromDir).sort();
  for (const name of names) {
    const from: string = join(fromDir, name);
    const to: string = join(toDir, name);
    if (statSync(from).isDirectory()) {
      copyTree(from, to);
    } else {
      copyFileSync(from, to);
    }
  }
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  for (const part of ['game', 'screenshots']) {
    rmSync(join(outputDir, part), { recursive: true, force: true });
    copyTree(join(repoDir, part), join(outputDir, part));
  }
  const dossier: Uint8Array = buildDossier(outputDir, { text_max_bytes: 1048576 });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('Seedchart Garden: game, screenshots and dossier.json written to ' + outputDir);
}

main();
