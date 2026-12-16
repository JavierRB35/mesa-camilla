/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const [maj, min, pat] = pkg.version.split('.').map(Number);

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    // Misma fórmula que android/app/build.gradle: 1.2.3 → 10203.
    __APP_VERSION_CODE__: String(maj * 10000 + min * 100 + pat),
  },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
