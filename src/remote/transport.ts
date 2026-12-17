/**
 * Une el centro (`hub.ts`) con la red. En la tele, el plugin nativo `MesaLocal` abre un servidor
 * HTTP en la red de casa y nos pasa cada petición /v1/… En el ordenador (npm run dev), el servidor
 * de Vite hace lo mismo a través de su canal de recarga, para probar con navegadores de verdad.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { RemoteHub } from './hub';
import type { RemoteReq } from './protocol';

interface MesaLocalPlugin {
  start(): Promise<{ url: string; ip: string; port: number }>;
  stop(): Promise<void>;
  respond(o: { id: string; status: number; body: string }): Promise<void>;
  addListener(ev: 'request', fn: (r: RemoteReq) => void): Promise<PluginListenerHandle>;
}
const MesaLocal = registerPlugin<MesaLocalPlugin>('MesaLocal');

let base: string | null = null;
let starting: Promise<string> | null = null;
let handle: PluginListenerHandle | null = null;
let devBound = false;

function bodyOf(b: unknown): string {
  return b === undefined ? '' : JSON.stringify(b);
}

/**
 * Arranca el servidor (si no lo estaba) y devuelve la dirección base para el QR,
 * p. ej. «http://192.168.0.12:8787/». Lanza un error con un texto para la familia si no hay red.
 */
export function startServer(hub: RemoteHub): Promise<string> {
  if (base) return Promise.resolve(base);
  starting ??= (async () => {
    if (Capacitor.isNativePlatform()) {
      if (!Capacitor.isPluginAvailable('MesaLocal')) throw new Error('Esta versión no trae el servidor local.');
      handle = await MesaLocal.addListener('request', (r) => {
        void hub.handle(r).then((res) => MesaLocal.respond({ id: r.id, status: res.status, body: bodyOf(res.body) }));
      });
      const r = await MesaLocal.start();
      if (!r.ip) throw new Error('La tele no está conectada a la red de casa.');
      base = r.url;
      return base;
    }
    const hot = import.meta.hot;
    if (!hot) throw new Error('El modo con móviles solo funciona en la tele o con «npm run dev».');
    if (!devBound) {
      devBound = true;
      hot.on('mc:req', (r: RemoteReq) => {
        void hub.handle(r).then((res) => hot.send('mc:res', { id: r.id, status: res.status, body: bodyOf(res.body) }));
      });
    }
    // En desarrollo, la dirección de red del propio servidor de Vite (arrancado con --host).
    const host = (import.meta.env.VITE_LAN_HOST as string | undefined) || location.host;
    base = `${location.protocol}//${host}/movil/`;
    return base;
  })();
  return starting.finally(() => (starting = null));
}

/** Cierra el servidor y libera el puerto (al terminar la partida). */
export async function stopServer(): Promise<void> {
  base = null;
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('MesaLocal')) {
    await handle?.remove().catch(() => undefined);
    handle = null;
    await MesaLocal.stop().catch(() => undefined);
  }
}
