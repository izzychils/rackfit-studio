import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import base from '../../playwright.config.ts';

/**
 * Takes the pictures on /for-shops from the dashboard itself, with the
 * stand-in's made-up shop behind it. Run it again when the dashboard changes:
 *
 *   npm run assets:shop-tour
 */
const cwd = resolve(import.meta.dirname, '../..');
const { webServer } = base;

export default defineConfig({
  ...base,
  testDir: '.',
  workers: 1,
  webServer: (Array.isArray(webServer) ? webServer : webServer ? [webServer] : []).map((server) => ({ ...server, cwd })),
  projects: [
    {
      name: 'shop-tour',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
        viewport: { width: 1024, height: 768 },
        deviceScaleFactor: 1.5,
      },
    },
  ],
});
