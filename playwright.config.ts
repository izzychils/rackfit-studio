import { defineConfig, devices } from '@playwright/test';

const site = 3210;
const api = 8766;
const desktop = { ...devices['Desktop Chrome'], channel: 'chromium', viewport: { width: 1280, height: 800 } };

/**
 * Runs against a production build. The API is the stand-in in tests/stand-in,
 * which follows the three API guides, plays the payment company and runs on
 * this computer. Every test makes accounts of its own, so they can run side by side.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: 2,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${site}`,
    trace: 'retain-on-failure',
    // Software rendering is slow. Less motion keeps 3D from timing itself out.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    {
      name: 'phone',
      testIgnore: /dashboard/,
      use: { ...devices['Pixel 7'], channel: 'chromium', viewport: { width: 390, height: 844 } },
    },
    { name: 'desktop', testIgnore: /dashboard/, use: desktop },
    // It changes prices, products and the delivery fee, so it waits for the shoppers to finish.
    { name: 'dashboard', testMatch: /dashboard/, dependencies: ['phone', 'desktop'], fullyParallel: false, use: desktop },
  ],
  // Started in this order: the build asks the API what is for sale.
  webServer: [
    {
      command: 'npm run api:stand-in',
      url: `http://127.0.0.1:${api}/api/v1/health`,
      env: { STAND_IN_PORT: String(api), STAND_IN_SITE: `http://localhost:${site}` },
      reuseExistingServer: !process.env['CI'],
    },
    {
      // In a folder of its own, so it never replaces the ordinary build.
      command: `npm run build && npm run start -- -p ${site}`,
      url: `http://localhost:${site}/api/v1/health`,
      timeout: 300_000,
      env: { RACKFIT_API_ORIGIN: `http://127.0.0.1:${api}`, NEXT_DIST_DIR: '.next/e2e' },
      reuseExistingServer: !process.env['CI'],
    },
  ],
});
