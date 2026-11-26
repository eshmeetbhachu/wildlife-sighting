import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// component and logic tests run in jsdom (a simulated browser), no server needed
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    unstubGlobals: true,
  },
});
