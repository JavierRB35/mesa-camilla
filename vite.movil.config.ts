/**
 * Página del móvil («Cada uno con su móvil»): se compila aparte a dist/movil para que el servidor
 * local de la tele sirva solo estos archivos, nunca los de la app de la tele.
 */
import { defineConfig } from 'vite';

// La página del volante solo va en la aplicación de prueba del autobús (docs/PRUEBA-AUTOBUS.md).
const input = process.env.MESA_PRUEBA === 'autobus' ? { index: 'movil/index.html', volante: 'movil/volante.html' } : 'movil/index.html';

export default defineConfig({
  root: 'movil',
  base: './',
  // Icono y manifiesto para abrir la mesa desde la pantalla de inicio del móvil.
  publicDir: 'pub',
  // Objetivo bajo: tabletas y móviles viejos (iPad con iOS 12, Chrome 66) también abren la mesa.
  build: { target: ['es2017', 'chrome66', 'safari12'], cssTarget: ['chrome66', 'safari12'], outDir: '../dist/movil', emptyOutDir: true, assetsInlineLimit: 0, modulePreload: false, rollupOptions: { input } },
});
