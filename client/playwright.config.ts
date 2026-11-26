import { defineConfig, devices } from '@playwright/test';

// smoke tests: the built website and the real api, end to end in a browser.
// the api runs against the test database with fake cloudinary keys, on its own port,
// so a dev server that is already running is never touched
const API_PORT = 4100;
const SITE_PORT = 4173;

const apiEnv = {
  NODE_ENV: 'test',
  API_PORT: String(API_PORT),
  CLIENT_URL: `http://localhost:${SITE_PORT}`,
  DATABASE_URL:
    process.env.TEST_DATABASE_URL ?? 'postgres://wildlife:wildlife@localhost:5432/wildlife_test',
  REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET ?? 'smoke-test-secret-that-is-at-least-32-characters',
  CLOUDINARY_CLOUD_NAME: 'test-cloud',
  CLOUDINARY_API_KEY: 'test-key',
  CLOUDINARY_API_SECRET: 'test-secret',
  // nothing listens here, so suggestion jobs fail fast instead of waiting
  ML_SERVICE_URL: 'http://127.0.0.1:9',
};

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${SITE_PORT}`,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    // locally, point this at an installed chromium if playwright's own download is missing
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  webServer: [
    {
      command:
        'pnpm --filter api exec tsx src/db/migrate.ts && pnpm --filter api exec tsx src/db/seed/index.ts && pnpm --filter api exec tsx src/index.ts',
      cwd: '..',
      url: `http://localhost:${API_PORT}/api/health`,
      env: apiEnv,
      timeout: 120_000,
      reuseExistingServer: false,
    },
    {
      command: `pnpm build && pnpm exec vite preview --port ${SITE_PORT} --strictPort`,
      url: `http://localhost:${SITE_PORT}`,
      env: { API_PROXY_TARGET: `http://localhost:${API_PORT}` },
      timeout: 180_000,
      reuseExistingServer: false,
    },
  ],
});
