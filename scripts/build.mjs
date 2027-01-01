import { build } from 'vite';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = resolve(root, 'dist');

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

// 1. Content script bundled as self-contained IIFE for Chrome MV3 content_scripts
await build({
  root,
  configFile: false,
  publicDir: false,
  build: {
    outDir: distDir,
    emptyOutDir: false,
    target: 'es2022',
    minify: true,
    lib: {
      entry: resolve(root, 'src/content/index.ts'),
      name: 'PinItContent',
      formats: ['iife'],
      fileName: () => 'content.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});

// 2. Background service worker bundled as ES module
await build({
  root,
  configFile: false,
  publicDir: false,
  build: {
    outDir: distDir,
    emptyOutDir: false,
    target: 'es2022',
    minify: true,
    lib: {
      entry: resolve(root, 'src/background/index.ts'),
      formats: ['es'],
      fileName: () => 'background.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});

// 3. Extension popup (HTML + CSS + JS)
await build({
  root: resolve(root, 'src/popup'),
  configFile: false,
  publicDir: false,
  base: './',
  build: {
    outDir: distDir,
    emptyOutDir: false,
    target: 'es2022',
    minify: true,
    rollupOptions: {
      input: resolve(root, 'src/popup/popup.html'),
      output: {
        entryFileNames: 'popup.js',
        chunkFileNames: 'popup-[hash].js',
        assetFileNames: (assetInfo) =>
          assetInfo.name?.endsWith('.css') ? 'popup.css' : 'assets/[name][extname]',
      },
    },
  },
});

// 4. Copy static manifest & icons
const publicDir = resolve(root, 'public');
if (existsSync(publicDir)) {
  cpSync(publicDir, distDir, { recursive: true });
}

console.log('Pin It extension built to dist/');
