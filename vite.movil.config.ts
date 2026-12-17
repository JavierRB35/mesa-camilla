/**
 * Página del móvil («Cada uno con su móvil»): se compila aparte a dist/movil para que el servidor
 * local de la tele sirva solo estos archivos, nunca los de la app de la tele.
 */
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'movil',
  base: './',
  // Icono y manifiesto para abrir la mesa desde la pantalla de inicio del móvil.
  publicDir: 'pub',
  build: { target: 'es2020', outDir: '../dist/movil', emptyOutDir: true, assetsInlineLimit: 0, modulePreload: false },
});
