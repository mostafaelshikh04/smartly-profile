/**
 * DEV ONLY. Builds a screenshot/demo bundle where the Firebase SDK is replaced
 * by in-memory mocks (preview/mocks) seeded with one merchant, so the dashboard
 * can be opened without signing in to the real project.
 *
 *   npx vite build --config vite.preview.config.ts   ->  dist-preview/
 *
 * The shipped app is always built with vite.config.ts; nothing in this file is
 * part of dist/.
 */
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

const mocks = path.resolve(__dirname, 'preview/mocks');

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: [
      {find: /^firebase\/app$/, replacement: path.join(mocks, 'firebase-app.ts')},
      {find: /^firebase\/auth$/, replacement: path.join(mocks, 'firebase-auth.ts')},
      {find: /^firebase\/firestore$/, replacement: path.join(mocks, 'firebase-firestore.ts')},
      {find: '@', replacement: path.resolve(__dirname, '.')},
    ],
  },
  build: {
    outDir: 'dist-preview',
    emptyOutDir: true,
  },
});
