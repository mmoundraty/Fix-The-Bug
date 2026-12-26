import { defineConfig } from '@playwright/test';

/** Run through `npm run test:e2e`, which builds the game, prepares an empty database and brings a server. */
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: '.data/e2e',
  timeout: 90_000,
  fullyParallel: true,
  workers: 3,
  reporter: [['list']],
  use: { baseURL: process.env.BASE_URL, channel: 'chrome', viewport: { width: 1440, height: 900 }, screenshot: 'only-on-failure' },
});
