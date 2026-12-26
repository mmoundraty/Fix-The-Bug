// Loads .env files the same way for every script, and falls back to the
// embedded local database so a fresh clone runs with zero configuration.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const LOCAL_PG_PORT = Number(process.env.LOCAL_PG_PORT ?? 54329);
export const localUrl = (db: string) => `postgresql://postgres@127.0.0.1:${LOCAL_PG_PORT}/${db}`;

for (const file of ['.env.local', '.env']) {
  const full = path.join(ROOT, file);
  if (existsSync(full)) process.loadEnvFile(full);
}
process.env.DATABASE_URL ||= localUrl('fixthebug');

export const usesLocalDb = () => process.env.DATABASE_URL!.includes(`127.0.0.1:${LOCAL_PG_PORT}`);
