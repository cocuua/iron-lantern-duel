// Iron Lantern Duel — competition packaging entrypoint for make.fun (Node 22+).
// Copies static game/ files and real-render screenshots/ to MAKEFUN_OUTPUT_DIR (or /output),
// verifies output readability, and writes deterministic dossier.json via vendor/makefun-game.ts.

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const ROOT_DIR = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const FIGHTING_GAME_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function ensureWorldReadable(targetPath: string): void {
  const stats = lstatSync(targetPath);
  if (stats.isDirectory()) {
    try {
      chmodSync(targetPath, 0o755);
    } catch {
      // Ignore on platforms where POSIX mode bits are not enforced.
    }
    for (const entry of readdirSync(targetPath)) {
      ensureWorldReadable(join(targetPath, entry));
    }
  } else if (stats.isFile()) {
    try {
      chmodSync(targetPath, 0o644);
    } catch {
      // Ignore on platforms where POSIX mode bits are not enforced.
    }
  }
}

function packageIronLanternDuel(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });

  const gameSource = join(ROOT_DIR, 'game');
  const gameTarget = join(OUTPUT_DIR, 'game');
  cpSync(gameSource, gameTarget, { recursive: true });

  const shotsSource = join(ROOT_DIR, 'screenshots');
  const shotsTarget = join(OUTPUT_DIR, 'screenshots');
  mkdirSync(shotsTarget, { recursive: true });
  if (existsSync(shotsSource)) {
    cpSync(shotsSource, shotsTarget, { recursive: true });
  }

  try {
    const dossierPayload = buildDossier(OUTPUT_DIR, FIGHTING_GAME_CAPS);
    const dossierPath = join(OUTPUT_DIR, 'dossier.json');
    writeFileSync(dossierPath, dossierPayload);
    ensureWorldReadable(OUTPUT_DIR);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`Iron Lantern Duel packaging refused: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

packageIronLanternDuel();
