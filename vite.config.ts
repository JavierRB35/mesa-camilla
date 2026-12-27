/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const [maj, min, pat] = pkg.version.split('.').map(Number);

/**
 * Solo en `npm run dev`: hace de servidor local de la tele para probar «Cada uno con su móvil» con
 * navegadores. Las peticiones /v1/… viajan a la pestaña de la tele por el canal de Vite y vuelven
 * con su respuesta, igual que con el plugin nativo de Android.
 */
function mesaLocalDev(): Plugin {
  return {
    name: 'mesa-local-dev',
    apply: 'serve',
    configureServer(server) {
      const waiting = new Map<string, ServerResponse>();
      let n = 0;
      server.ws.on('mc:res', (d: { id: string; status: number; body: string }) => {
        const res = waiting.get(d.id);
        if (!res) return;
        waiting.delete(d.id);
        res.statusCode = d.status;
        res.setHeader('Cache-Control', 'no-store');
        if (d.status === 204 || !d.body) {
          res.end();
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(d.body);
      });
      // Prueba del autobús: igual que `ServidorVolante`, contesta al momento y pasa la posición a la tele.
      let estado = '';
      server.ws.on('mc:volante-estado', (d: string) => (estado = d));
      server.middlewares.use('/v1/volante', (req, res) => {
        if (req.method !== 'POST') {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ segura: process.env.MESA_SEGURA ?? '' }));
          return;
        }
        let cuerpo = '';
        req.on('data', (c: Buffer) => (cuerpo += c.toString('utf8')));
        req.on('end', () => {
          if (cuerpo.length <= 1024) server.ws.send('mc:volante', { cuerpo, t: Date.now() });
          res.statusCode = estado ? 200 : 204;
          res.end(estado);
        });
      });
      server.middlewares.use('/v1', (req, res) => {
        let body = '';
        req.on('data', (c: Buffer) => {
          body += c.toString('utf8');
          if (body.length > 16384) req.destroy();
        });
        req.on('end', () => {
          const id = String(++n);
          const u = new URL(req.url ?? '/', 'http://x');
          waiting.set(id, res);
          server.ws.send('mc:req', { id, method: req.method ?? 'GET', path: '/v1' + u.pathname, query: u.search.slice(1), auth: req.headers.authorization ?? '', body });
          setTimeout(() => {
            if (!waiting.delete(id)) return;
            res.statusCode = 504;
            res.end();
          }, 30_000);
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __PRUEBA__: JSON.stringify(process.env.MESA_PRUEBA ?? ''),
    // Misma fórmula que android/app/build.gradle: 1.2.3 → 10203.
    __APP_VERSION_CODE__: String(maj * 10000 + min * 100 + pat),
  },
  plugins: [mesaLocalDev()],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  // Hay pruebas que conducen turnos enteros por muchas rutas: en una máquina cargada pasan de cinco segundos.
  test: { environment: 'node', include: ['tests/**/*.test.ts'], testTimeout: 20000 },
});
