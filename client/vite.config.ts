import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// used for the absolute links in the preview tags of index.html; vercel sets the real one
process.env.VITE_SITE_URL ??= 'http://localhost:5173';

// where /api calls are forwarded in development and in `vite preview` (the smoke tests use another port)
const api = process.env.API_PROXY_TARGET ?? 'http://localhost:4000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // forward /api calls to the express server so the browser sees one origin
    proxy: {
      '/api': api,
      // share links with link previews, served by the api
      '/s/': api,
    },
  },
});
