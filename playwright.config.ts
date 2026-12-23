import { defineConfig, devices } from '@playwright/test';

const port = 3210;

/** Runs against a production build. Photo try-on uses the labelled stand-in. */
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
    baseURL: `http://localhost:${port}`,
    channel: 'chromium',
    trace: 'retain-on-failure',
    // Software rendering is slow. Less motion keeps 3D from timing itself out.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chromium', viewport: { width: 390, height: 844 } } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chromium', viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `npm run build && npm run start -- -p ${port}`,
    url: `http://localhost:${port}/api/v1/health`,
    timeout: 300_000,
    reuseExistingServer: !process.env['CI'],
    env: {
      PHOTO_PROVIDER: 'simulated',
      SESSION_SECRET: 'end-to-end-tests-only-not-a-real-secret',
      TRYON_SESSION_DAILY_LIMIT: '3',
      TRYON_CLIENT_DAILY_LIMIT: '500',
      TRYON_GLOBAL_DAILY_LIMIT: '500',
      TRYON_GLOBAL_MINUTE_LIMIT: '500',
    },
  },
});
