import { defineConfig, devices } from '@playwright/test';

/**
 * E2E tests run against the production build served by `vite preview`, so
 * they exercise the real bundle, code-splitting and service worker.
 *
 * If Playwright's bundled Chromium is not installed (`npx playwright install chromium`),
 * set PW_CHROMIUM_PATH to a local Chrome/Chromium binary.
 */
const executablePath = process.env.PW_CHROMIUM_PATH;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
});
