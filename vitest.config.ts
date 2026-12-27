import path from 'node:path';
import { defineConfig } from 'vitest/config';

const alias = { '@': path.resolve(import.meta.dirname, 'src') };
export default defineConfig({
  test: {
    projects: [
      { resolve: { alias }, test: { name: 'unit', include: ['tests/unit/**/*.test.ts'], environment: 'node', testTimeout: 20_000 } },
      {
        resolve: { alias: { ...alias, 'server-only': path.resolve(import.meta.dirname, 'tests/integration/server-only.ts') } },
        test: {
          name: 'integration', include: ['tests/integration/**/*.test.ts'], environment: 'node',
          globalSetup: 'tests/integration/setup.ts', testTimeout: 20_000,
        },
      },
    ],
  },
});
