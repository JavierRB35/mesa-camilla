/**
 * Lo que deja cada choque: puntos que se pierden, chapa que se arruga y la factura del final. El autobús
 * nunca se para ni se conduce peor. Sin DOM: se prueba en `tests/autobus.test.ts`.
 */
import type { Lance } from './trafico';

/** Puntos que quita cada choque. Lo que ponen los que miran quita uno como mucho. */
const MULTA: Record<Lance, number> = { pelos: 0, despega: 0, bache: 0, lado: 1, valla: 1, vaca: 1, coche: 2, frente: 2, peaton: 0, bici: 0, rojo: 1 };
export const multa = (x: Lance, puesto: boolean): number => (puesto ? Math.min(1, MULTA[x]) : MULTA[x]);

/** Lo que arruga cada uno, y desde cuánto se pasa al siguiente estado. */
const ARRUGA: Record<Lance, number> = { pelos: 0, despega: 0, bache: 0, lado: 0.6, valla: 1, vaca: 1, coche: 1.6, frente: 2.6, peaton: 0, bici: 0, rojo: 0 };
const ESTADOS = [0.5, 2.5, 5, 8, 11.5];
export const arruga = (x: Lance): number => ARRUGA[x];
/** De 0 (como nuevo) a 5 (chatarra con ruedas). */
export const estado = (dano: number): number => ESTADOS.filter((e) => dano >= e).length;

export const DICE_ESTADO = ['', '', 'Se nos cae un piloto. Lo pego con cinta y seguimos.', 'Eso que arrastra es el parachoques. Suena a verbena.', 'Sale humo. Será el bocadillo del conductor.', 'Esto ya no es un autobús: es chatarra con horario.'];

const COSAS: [Lance, string, string, number][] = [
  ['vaca', 'una vaca', 'vacas', 340],
  ['coche', 'un coche', 'coches', 615],
  ['frente', 'un choque de frente', 'choques de frente', 980],
  ['valla', 'una valla', 'vallas', 85],
  ['lado', 'un rascón', 'rascones', 120],
  ['rojo', 'un semáforo en rojo', 'semáforos en rojo', 200],
];
const NUM = ['', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
const REMATES = [
  ['El mecánico pide verlo otra vez, que no se lo cree.', 'Lavado y como nuevo.'],
  ['Más una caja de pasteles para el mecánico.', 'Y la grúa, que ya nos hace precio de amigo.'],
  ['El mecánico se ha sentado antes de mirar.', 'Más la cinta americana, que ha sido mucha.'],
  ['Sale más barato comprar otro autobús.', 'El chatarrero ofrece doce euros y un botijo.'],
];
/** Lo que cobra el taller. */
export const taller = (golpes: Partial<Record<Lance, number>>): number => COSAS.reduce((a, [x, , , e]) => a + (golpes[x] ?? 0) * e, 0);
export const enEuros = (n: number): string => `${String(n).replace(/\B(?=(\d{3})+$)/g, '.')}\u00a0€`;

/** La factura del taller. `golpes` son los que se ha dado de cada clase. */
export function parte(golpes: Partial<Record<Lance, number>>, dano: number, n: number): string {
  const hay = COSAS.filter(([x]) => golpes[x]);
  const remate = REMATES[hay.length ? Math.min(3, 1 + Math.floor(estado(dano) / 2.4)) : 0][n % 2];
  if (!hay.length) return `Parte de daños: ni un rasguño. ${remate}`;
  const l = hay.map(([x, uno, varios]) => (golpes[x] === 1 ? uno : `${NUM[golpes[x]!] ?? golpes[x]} ${varios}`));
  const lista = l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0];
  return `Parte de daños: ${lista}. Taller: ${enEuros(taller(golpes))}. ${remate}`;
}
