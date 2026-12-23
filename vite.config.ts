import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

/**
 * Static-hosting fallbacks for a client-side-routed SPA.
 *
 * - dist/404.html is a copy of the built index.html, so hosts that serve a 404
 *   page for unknown paths (GitHub Pages, Firebase Hosting, Surge, plain S3)
 *   still boot the app and let the router resolve /dashboard, /login, /<username>.
 * - dist/_redirects is the Netlify / Cloudflare Pages rewrite rule.
 */
function spaStaticFallbacks() {
  return {
    name: 'spa-static-fallbacks',
    apply: 'build' as const,
    closeBundle(error?: Error): void {
      if (error) return;
      const distDir = path.resolve(__dirname, 'dist');
      const indexFile = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexFile)) return;

      fs.copyFileSync(indexFile, path.join(distDir, '404.html'));
      fs.writeFileSync(
        path.join(distDir, '_redirects'),
        '# Single-page app: every path is served by index.html\n/*    /index.html   200\n',
        'utf8'
      );
      fs.writeFileSync(path.join(distDir, '.nojekyll'), '', 'utf8');
    },
  };
}

export default defineConfig(() => {
  return {
    // Deploying under a sub-path (e.g. GitHub Pages project site) only needs
    // VITE_BASE=/repo-name/ at build time; the router and asset URLs follow.
    base: process.env.VITE_BASE ?? '/',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      spaStaticFallbacks(),
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
