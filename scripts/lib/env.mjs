import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Lightweight zero-dependency .env loader for local Node scripts.
 * Existing process.env variables take precedence (so CI/GitHub Secrets always win).
 */
export function loadEnv(rootDir = process.cwd()) {
  const envPaths = [path.join(rootDir, '.env'), path.join(rootDir, '.env.local')];
  for (const envPath of envPaths) {
    if (!fs.existsSync(envPath)) continue;
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let value = trimmed.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env) || process.env[key] === '') {
        process.env[key] = value;
      }
    }
  }
}

export function getProjectRoot() {
  return path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
}
