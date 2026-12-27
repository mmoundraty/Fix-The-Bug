import { execFileSync } from 'node:child_process';
import { afterAll, expect, it, vi } from 'vitest';
import { migrateAndSeed } from '../../scripts/db';
import { localUrl } from '../../scripts/env';

vi.mock('node:child_process', async (original) => ({ ...(await original<object>()), execFileSync: vi.fn() }));
afterAll(() => vi.unstubAllEnvs());

it('setting up a local database never reaches the one in .env', () => {
  vi.stubEnv('DATABASE_URL', 'postgresql://production.example:6543/game');
  vi.stubEnv('DIRECT_URL', 'postgresql://production.example:5432/game');
  const url = localUrl('fixthebug_test');
  migrateAndSeed(url);
  const told = vi.mocked(execFileSync).mock.calls.map(([, , options]) => (options as { env: NodeJS.ProcessEnv }).env);
  expect(told).toHaveLength(2); // migrations and seed
  for (const env of told) expect([env.DATABASE_URL, env.DIRECT_URL]).toEqual([url, url]);
});
