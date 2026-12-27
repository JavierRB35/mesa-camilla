/** Une la pantalla del autobús con el móvil: en la tele, el plugin nativo `Volante`; en el ordenador, Vite. */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/** Lo que manda el móvil, unas decenas de veces por segundo mientras conduce. */
export interface Envio {
  /** Identificador de la página abierta y número de envío: los que llegan tarde se tiran. */
  i: string;
  n: number;
  /** Está en el menú, conduciendo o acaba de parar. */
  e: 'hola' | 'marcha' | 'para';
  /** Vez que se pone a conducir. */
  c: number;
  m: 'inclina' | 'dedo';
  /** Volante y pedal, de −1 a 1. */
  g: number;
  a: number;
  /** Ida y vuelta del envío anterior, en ms (0 si aún no se sabe). */
  r: number;
}

export function esEnvio(x: unknown): x is Envio {
  const o = x as Envio;
  const uno = (v: unknown) => typeof v === 'number' && Math.abs(v) <= 1;
  return !!o && typeof o === 'object' && typeof o.i === 'string' && o.i.length <= 40 && Number.isInteger(o.n) && Number.isInteger(o.c) && ['hola', 'marcha', 'para'].includes(o.e) && (o.m === 'inclina' || o.m === 'dedo') && uno(o.g) && uno(o.a) && Number.isFinite(o.r);
}

interface VolantePlugin {
  abrir(): Promise<{ url: string }>;
  cerrar(): Promise<void>;
  addListener(ev: 'volante', fn: (r: { cuerpo: string; t: number }) => void): Promise<PluginListenerHandle>;
}
const Volante = registerPlugin<VolantePlugin>('Volante');

/** Abre la página del móvil. `recibe` da cada envío y los ms que ha tardado dentro de la tele. */
export async function abrirVolante(recibe: (e: Envio, puente: number) => void): Promise<{ url: string; cerrar: () => void }> {
  const llega = (r: { cuerpo: string; t: number }) => {
    let e: unknown;
    try {
      e = JSON.parse(r.cuerpo);
    } catch {
      return;
    }
    if (esEnvio(e)) recibe(e, Date.now() - r.t);
  };
  if (Capacitor.isNativePlatform()) {
    const oye = await Volante.addListener('volante', llega);
    const { url } = await Volante.abrir();
    return {
      url,
      cerrar: () => {
        void oye.remove();
        void Volante.cerrar();
      },
    };
  }
  const hot = import.meta.hot;
  if (!hot) throw new Error('Solo funciona en la tele o con «npm run dev».');
  hot.on('mc:volante', llega);
  return { url: (import.meta.env.VITE_VOLANTE as string | undefined) || `${location.origin}/movil/volante.html`, cerrar: () => hot.off('mc:volante', llega) };
}
