/** Une los juegos de conducir con el móvil: en la tele, el plugin nativo `Volante`; en el ordenador, Vite. */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { Broma } from '../avion/viaje';
import type { Objeto } from '../carrera/objetos';

/** Lo que manda el móvil, unas decenas de veces por segundo mientras conduce. */
export interface Envio {
  /** Identificador de la página abierta y número de envío: los que llegan tarde se tiran. */
  i: string;
  n: number;
  /** Está en el menú, preparado para su turno, conduciendo o acaba de parar. */
  e: 'hola' | 'listo' | 'marcha' | 'para';
  /** Vez que se pone a conducir. */
  c: number;
  m: 'inclina' | 'dedo';
  /** Volante y pedal, de −1 a 1. */
  g: number;
  a: number;
  /** Ida y vuelta del envío anterior, en ms (0 si aún no se sabe). */
  r: number;
  /** Nombre de quien lo lleva. */
  q?: string;
  /** Lo último que ha querido poner delante de quien conduce, y qué vez es. */
  o?: Faena | Broma;
  k?: number;
  /** En la carrera y en el avión: cuántas veces ha tocado la pantalla. */
  l?: number;
}

/** Lo que pueden hacer los que miran. */
export type Faena = 'vacas' | 'obras' | 'atasco' | 'gps';
export const FAENAS: readonly Faena[] = ['vacas', 'obras', 'atasco', 'gps'];
/** Lo mismo, en el avión. */
export const BROMAS: readonly Broma[] = ['gansos', 'nube', 'viento', 'loro'];
export const esFaena = (x: string): x is Faena => (FAENAS as readonly string[]).includes(x);
export const esBroma = (x: string): x is Broma => (BROMAS as readonly string[]).includes(x);

/** Lo que la tele cuenta a todos los móviles; vuelve en la respuesta de cada envío. */
export interface Estado {
  /** Eligiendo juego, esperando a empezar, turno anunciado, conduciendo, en pausa, final o de vuelta a la mesa. */
  f: 'menu' | 'mesa' | 'espera' | 'turno' | 'marcha' | 'pausa' | 'final';
  /** La página de la mesa, para los móviles que han venido de ella. */
  u?: string;
  /** Número de turno, y a quién le toca. */
  v: number;
  id: string;
  n: string;
  /** Puntos de cada móvil que ya ha conducido. */
  p: Record<string, number>;
  /** Segundos que faltan para que arranque solo; con 0, el móvil al que le toca se pone a conducir. */
  s?: number;
  /** Golpes que se ha dado el autobús: el móvil de quien conduce vibra con cada uno. */
  g: number;
  /** Lo que dura la vibración del último, en ms: más cuanto más fuerte. */
  d: number;
  /** Última faena atendida de cada móvil y segundos que tarda en recargar (0: no cabía). */
  o: Record<string, { k: number; s: number }>;
  /** En el avión: que lo es, y lo que hace ahora tocar la pantalla ('' si nada). */
  b?: string;
  /** Solo en la carrera, donde conducen todos a la vez: lo de cada móvil. */
  k?: Record<string, Piloto>;
}
export interface Piloto {
  /** Su cacharro: de 0 a 7. */
  c: number;
  /** Lo que puede lanzar; «abre» mientras se ve qué hay en la cesta. */
  o: Objeto | 'abre' | '';
  p: number;
  /** Se ha quedado fuera de este tramo. */
  x?: boolean;
  /** Está cogiendo aire: todavía no puede embestir otra vez. */
  r?: boolean;
  /** Golpes que lleva y lo que vibra el último, en ms. */
  g: number;
  d: number;
  /** En qué puesto ha quedado, al acabar. */
  q?: number;
}

export function esEnvio(x: unknown): x is Envio {
  const o = x as Envio;
  const uno = (v: unknown) => typeof v === 'number' && Math.abs(v) <= 1;
  return !!o && typeof o === 'object' && typeof o.i === 'string' && o.i.length <= 40 && Number.isInteger(o.n) && Number.isInteger(o.c) && ['hola', 'listo', 'marcha', 'para'].includes(o.e) && (o.m === 'inclina' || o.m === 'dedo') && uno(o.g) && uno(o.a) && Number.isFinite(o.r) && (o.q === undefined || (typeof o.q === 'string' && o.q.length <= 14)) && (o.o === undefined || (typeof o.o === 'string' && (esFaena(o.o) || esBroma(o.o)) && Number.isInteger(o.k))) && (o.l === undefined || Number.isInteger(o.l));
}

interface VolantePlugin {
  abrir(): Promise<{ url: string }>;
  cerrar(): Promise<void>;
  estado(o: { texto: string }): Promise<void>;
  addListener(ev: 'volante', fn: (r: { cuerpo: string; t: number }) => void): Promise<PluginListenerHandle>;
}
const Volante = registerPlugin<VolantePlugin>('Volante');

/** Abre la página del móvil. `recibe` da cada envío y los ms que ha tardado dentro de la tele. */
export async function abrirVolante(recibe: (e: Envio, puente: number) => void): Promise<{ url: string; cuenta: (e: Estado) => void; cerrar: () => void }> {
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
      cuenta: (e) => void Volante.estado({ texto: JSON.stringify(e) }),
      cerrar: () => {
        void oye.remove();
        void Volante.cerrar();
      },
    };
  }
  const hot = import.meta.hot;
  if (!hot) throw new Error('Solo funciona en la tele o con «npm run dev».');
  hot.on('mc:volante', llega);
  return { url: (import.meta.env.VITE_VOLANTE as string | undefined) || `${location.origin}/movil/volante.html`, cuenta: (e) => hot.send('mc:volante-estado', JSON.stringify(e)), cerrar: () => hot.off('mc:volante', llega) };
}
