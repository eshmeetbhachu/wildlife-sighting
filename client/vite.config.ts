import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // forward /api calls to the express server so the browser sees one origin
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
});
