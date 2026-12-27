import { defineConfig, devices } from '@playwright/test';
import { PAYSTACK_KEY } from './tests/stand-in/paystack.ts';

const site = 3220;
const api = 8766;

/**
 * The same site, built with an API and a payment company connected. The API is the stand-in in
 * tests/stand-in, which follows the two API guides and runs on this computer.
 * Its state is shared, so these run one at a time.
 */
export default defineConfig({
  testDir: 'tests/connected',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never', outputFolder: 'playwright-report-connected' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${site}`,
    channel: 'chromium',
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: [
    {
      command: 'npm run api:stand-in',
      url: `http://127.0.0.1:${api}/api/v1/health`,
      env: { STAND_IN_PORT: String(api) },
      reuseExistingServer: !process.env['CI'],
    },
    {
      // In a folder of its own, so it never replaces the ordinary build.
      command: `npm run build && npm run start -- -p ${site}`,
      url: `http://localhost:${site}/api/v1/health`,
      timeout: 300_000,
      env: {
        RACKFIT_API_ORIGIN: `http://127.0.0.1:${api}`,
        NEXT_DIST_DIR: '.next/connected',
        SHOP_DATA_DIR: 'memory',
        PAYSTACK_SECRET_KEY: PAYSTACK_KEY,
        PAYSTACK_BASE_URL: `http://127.0.0.1:${api}/paystack`,
      },
      reuseExistingServer: !process.env['CI'],
    },
  ],
});
