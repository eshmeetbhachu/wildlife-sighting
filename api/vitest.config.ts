import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

if (existsSync('../.env')) {
  process.loadEnvFile('../.env');
}

// tests run against a separate database so they never touch your dev data
export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL!,
    },
    globalSetup: './tests/global-setup.ts',
    setupFiles: ['./tests/setup.ts'],
    fileParallelism: false,
  },
});
