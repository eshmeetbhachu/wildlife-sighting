import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

if (existsSync('../.env')) {
  process.loadEnvFile('../.env');
}

// tests run against a separate database so they never touch your dev data,
// and with fake cloudinary keys so they never touch your real account
export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL!,
      CLOUDINARY_CLOUD_NAME: 'test-cloud',
      CLOUDINARY_API_KEY: 'test-key',
      CLOUDINARY_API_SECRET: 'test-secret',
    },
    globalSetup: './tests/global-setup.ts',
    setupFiles: ['./tests/setup.ts'],
    fileParallelism: false,
  },
});
