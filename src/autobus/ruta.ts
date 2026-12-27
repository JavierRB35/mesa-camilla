/**
 * Por dónde pasa la carretera: campo, un pueblo, vacas, un puerto nevado con su túnel y un atasco, y
 * vuelta a empezar con otros pueblos. Todo sale del número de punto, sin guardar nada. Sin DOM.
 */
export type Zona = 'campo' | 'pueblo' | 'vacas' | 'puerto' | 'tunel' | 'atasco';

/** Cada zona y sus puntos de carretera (de cuatro metros). Una vuelta son 2,2 km: unos dos minutos. */
const VUELTA: readonly (readonly [Zona, number])[] = [
  ['campo', 70],
  ['pueblo', 60],
  ['vacas', 75],
  ['puerto', 100],
  ['tunel', 40],
  ['puerto', 100],
  ['campo', 45],
  ['atasco', 60],
];
export const PUNTOS_VUELTA = VUELTA.reduce((n, [, p]) => n + p, 0);

export interface Tramo {
  zona: Zona;
  /** Número de tramo desde la salida y vuelta en la que va. */
  n: number;
  vuelta: number;
  /** Primer punto y primer punto del siguiente. */
  desde: number;
  hasta: number;
}

export function tramo(i: number): Tramo {
  const vuelta = Math.max(0, Math.floor(i / PUNTOS_VUELTA));
  let desde = vuelta * PUNTOS_VUELTA;
  for (let j = 0; ; j++) {
    const hasta = desde + VUELTA[j][1];
    if (i < hasta || j === VUELTA.length - 1) return { zona: VUELTA[j][0], n: vuelta * VUELTA.length + j, vuelta, desde, hasta };
    desde = hasta;
  }
}

const suave = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
/** Dónde empieza y acaba la montaña dentro de la vuelta. */
const MONTE = VUELTA.findIndex(([z]) => z === 'puerto');
const M0 = VUELTA.slice(0, MONTE).reduce((n, [, p]) => n + p, 0);
const M1 = M0 + VUELTA[MONTE][1] + VUELTA[MONTE + 1][1] + VUELTA[MONTE + 2][1];
const en = (i: number) => i - Math.max(0, Math.floor(i / PUNTOS_VUELTA)) * PUNTOS_VUELTA;

/** Cuánta montaña y cuánta nieve hay, de 0 a 1. */
export const nieve = (i: number): number => suave((en(i) - M0) / 30) * suave((M1 - en(i)) / 30);
/** Metros que sube la carretera en el puerto: llega arriba justo antes del túnel. */
export const subida = (i: number): number => 32 * suave((en(i) - M0) / 98) * suave((M1 - en(i)) / 98);

/** Donde hay casas, paredes o coches parados la carretera va casi recta. */
export const recta = (i: number): boolean => ['pueblo', 'tunel', 'atasco'].includes(tramo(i).zona);

/** Hasta dónde se puede uno separar del centro: aceras y paredes no son campo. */
export const TOPES: Record<Zona, number> = { campo: 9, vacas: 9, atasco: 9, puerto: 7, pueblo: 6, tunel: 4.6 };

const PUEBLOS = ['Valdemorcilla', 'Quintanilla del Botijo', 'Fuentelabota', 'Villatuerca de Arriba', 'Peñaboina', 'Castrillo del Tapete'];
const PUERTOS = ['Puerto del Sabañón', 'Puerto de la Bufanda', 'Alto del Moquillo'];
const TUNELES = ['Túnel del Ratón', 'Túnel de la Tía Paca', 'Túnel del Boquerón'];

/** Letrero que se enseña al entrar en un tramo. */
export function letrero(t: Tramo): string {
  const de = (l: string[]) => l[t.vuelta % l.length];
  if (t.zona === 'pueblo') return de(PUEBLOS);
  if (t.zona === 'puerto') return tramo(t.desde - 1).zona === 'tunel' ? '' : de(PUERTOS);
  if (t.zona === 'tunel') return de(TUNELES);
  if (t.zona === 'vacas') return 'Vacas sueltas';
  if (t.zona === 'atasco') return 'Atasco';
  return '';
}
