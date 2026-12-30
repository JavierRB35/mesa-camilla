/** Los trozos de mundo se hacen aparte (`obrero.ts`), para que la tele no dé tirones mientras se vuela. */
import { Malla } from '../autobus/formas';
import { type Monumento, MONUMENTOS } from './monumentos';
import { Mundo } from './mundo';
import { aeropuerto, encima, type Hecho, manzanas, terreno } from './trozos';

export interface Pedido {
  /** Número de viaje: lo de un viaje anterior se tira. */
  n: number;
  semilla: number;
  viaje: readonly string[];
  noche: boolean;
  /** Qué hay que hacer: un cuadro del mundo, un monumento o el aeropuerto. */
  que: readonly [number, number] | Monumento | 'aeropuerto';
}
export interface Entrega {
  n: number;
  clave: string;
  suelo?: Hecho | null;
  plantas?: Hecho | null;
  casas?: Hecho | null;
}

export const claveDe = (que: Pedido['que']): string => (typeof que === 'string' ? que : que.join());

const deMalla = (m: Malla | null): Hecho | null => {
  if (!m?.n) return null;
  const { v, i, lejos } = m.compacta();
  return { v: new Uint8Array(v.buffer, v.byteOffset, v.byteLength).slice(), i: i.slice(), corte: lejos };
};

let mundo: Mundo | null = null;
export function hace(p: Pedido): Entrega {
  const { n, que, noche } = p;
  const clave = claveDe(que);
  if (que === 'aeropuerto') {
    const a = aeropuerto(noche);
    return { n, clave, suelo: deMalla(a.pista), casas: deMalla(a.luces) };
  }
  if (typeof que === 'string') {
    const m = new Malla(4000);
    MONUMENTOS[que](m, noche);
    return { n, clave, suelo: deMalla(m) };
  }
  if (mundo?.semilla !== p.semilla || mundo.viaje.join() !== p.viaje.join()) mundo = new Mundo(p.semilla, p.viaje);
  const [i, j] = que as readonly [number, number];
  return { n, clave, suelo: terreno(mundo, i, j), plantas: deMalla(encima(mundo, i, j, noche)), casas: manzanas(mundo, i, j) };
}
