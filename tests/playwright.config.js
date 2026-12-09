import { defineConfig } from '@playwright/test';

const canal = process.env.PW_CHANNEL || undefined;

export default defineConfig({
  testDir: '.',
  testMatch: /(e2e|exploratorio)\.js/,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  outputDir: './out',
  use: {
    baseURL: 'http://127.0.0.1:8765',
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    ...(canal ? { channel: canal } : {}),
  },
  webServer: {
    command: 'node server.mjs',
    url: 'http://127.0.0.1:8765/index.html?demo=1',
    reuseExistingServer: true,
    timeout: 15_000,
  },
});
