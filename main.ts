// EDGEHOLD's hand-in, Node 22 with the standard library only. The entry is this directory's game/
// (index.html and its ES modules, played offline in a desktop browser) plus screenshots/; this
// program copies both beside /output and writes /output/dossier.json with the kit's own dossier
// library. Set MAKEFUN_OUTPUT_DIR to write somewhere other than /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Then serve it for a look with `node serve.ts`.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's caps, so a dossier this writes is one the gate would also write. */
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(join(output, 'screenshots'), { recursive: true });
cpSync(join(root, 'game'), join(output, 'game'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(output, 'screenshots'), { recursive: true });
}

writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
