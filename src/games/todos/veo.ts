/**
 * Veo, veo: la tele dice una letra y se tocan en el estante las cosas que empiezan por ella.
 *
 * Cada cosa lleva todos los nombres con que se la puede llamar («Tarta» o «Pastel», «Café» o
 * «Taza»). Para una letra, una cosa vale si todos sus nombres empiezan por ella y no vale si no
 * empieza ninguno; si unos sí y otros no, se queda fuera de ese tablero, para que nadie pueda
 * discutir. «Ll» y «Ch» no cuentan como L ni como C, por lo mismo.
 */
import type { Rng } from '../../core/rng';
import { places, type Place } from '../sopa/escenas';
import type { Board } from './rules';

/** Nombre que se dice al acertar y, detrás, otros nombres posibles. */
const N = (...names: string[]) => names;

export const COSAS: string[][] = [
  // Las del mercadillo (las mismas fichas que la Sopa y Cada oveja con su pareja).
  N('Manzana'),
  N('Flor'),
  N('Cereza', 'Cerezas'),
  N('Zanahoria'),
  N('Uvas', 'Racimo'),
  N('Plátano', 'Banana'),
  N('Pescado', 'Pez'),
  N('Huevo'),
  N('Pizza'),
  N('Helado', 'Cucurucho'),
  N('Tarta', 'Pastel'),
  N('Croissant', 'Cruasán', 'Bollo'),
  N('Café', 'Taza'),
  N('Copa', 'Vino'),
  N('Leche', 'Botella'),
  N('Lámpara'),
  N('Reloj'),
  N('Llave'),
  N('Gafas'),
  N('Cámara'),
  N('Paraguas', 'Sombrilla'),
  N('Libro'),
  N('Tijeras'),
  N('Martillo'),
  N('Imán'),
  N('Regalo', 'Paquete', 'Caja'),
  N('Campana'),
  N('Guitarra'),
  N('Corona'),
  N('Ancla'),
  N('Bicicleta', 'Bici'),
  N('Coche'),
  N('Avión'),
  N('Barco', 'Buque'),
  N('Tren'),
  N('Cohete', 'Nave'),
  // Las nuevas. Fuera quedaron la tortuga, el trébol y el gusano: en un estante de seis no se reconocen.
  N('Sol'),
  N('Luna'),
  N('Estrella'),
  N('Corazón'),
  N('Nube'),
  N('Hoja'),
  N('Árbol'),
  N('Gato'),
  N('Perro'),
  N('Pájaro', 'Ave'),
  N('Conejo', 'Liebre'),
  N('Caracol'),
  N('Ardilla'),
  N('Ratón', 'Rata'),
  N('Pluma'),
  N('Lápiz'),
  N('Camisa', 'Camiseta'),
  N('Sofá'),
  N('Cama'),
  N('Piano'),
  N('Dado'),
  N('Puzle', 'Rompecabezas'),
  N('Galleta'),
  N('Caramelo'),
  N('Palomitas'),
  N('Jamón', 'Muslo'),
  N('Teléfono'),
  N('Televisión', 'Tele'),
  N('Bombilla'),
  N('Pala'),
  N('Mapa', 'Plano'),
  N('Montaña'),
  N('Bandera'),
  N('Castillo'),
  N('Casa'),
  N('Tractor'),
  N('Camión', 'Furgoneta'),
  N('Hueso'),
  N('Lazo'),
  N('Candado'),
  N('Pesa', 'Pesas', 'Mancuerna'),
  N('Oreja'),
  N('Ojo'),
  N('Mano'),
  N('Microscopio'),
  N('Telescopio', 'Catalejo'),
  N('Bomba'),
  N('Calavera'),
  N('Mochila'),
  N('Maleta'),
  N('Piruleta', 'Chupachups', 'Caramelo'),
  N('Palmera', 'Árbol'),
  N('Espada'),
  N('Escudo'),
  N('Varita'),
];

/** Letra con la que empieza un nombre, sin tildes; «Ll» y «Ch» aparte. */
export function initial(name: string): string {
  const w = name.toUpperCase();
  if (w.startsWith('LL') || w.startsWith('CH')) return w.slice(0, 2);
  return w[0] === 'Ñ' ? 'Ñ' : w[0].normalize('NFD')[0];
}

export type Fits = 'si' | 'no' | 'duda';

/** Si una cosa empieza por la letra, según todos sus nombres. */
export function fits(names: string[], letter: string): Fits {
  const yes = names.filter((n) => initial(n) === letter).length;
  return yes === names.length ? 'si' : yes === 0 ? 'no' : 'duda';
}

export const nameOf = (label: string) => COSAS.find((c) => c[0] === label) ?? [label];

export type VeoLevel = 'facil' | 'media' | 'dificil';

/** Estantes (filas y columnas) y cuántas cosas empiezan por la letra. */
export const VEO: Record<VeoLevel, { n: number; find: number }> = {
  facil: { n: 4, find: 3 },
  media: { n: 5, find: 4 },
  dificil: { n: 6, find: 5 },
};

/** Letras que se pueden pedir con al menos `find` cosas claras. */
export function letters(find: number): string[] {
  const all = [...new Set(COSAS.flatMap((c) => c.map(initial)))];
  return all.filter((l) => COSAS.filter((c) => fits(c, l) === 'si').length >= find).sort();
}

const goalFor = (letter: string) => `Veo, veo… con la ${letter}`;

/** La letra de un tablero, sacada de su objetivo («Veo, veo… con la P»). */
export const letterOf = (goal: string) => goal.slice(goal.lastIndexOf(' ') + 1);

/** El escenario: siempre el mismo para el mismo tablero, en la tele y en el móvil. */
export function sceneOf(tiles: string[]): Place {
  let h = 0;
  for (const t of tiles) for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return places[h % places.length];
}

/** Un estante lleno: `find` cosas con la letra y el resto sin ella, sin ninguna dudosa. */
export function veoBoard(level: string, _round: number, rng: Rng, used: ReadonlySet<string> = new Set()): Board {
  const L = VEO[(level in VEO ? level : 'media') as VeoLevel];
  const fresh = letters(L.find).filter((l) => !used.has(goalFor(l)));
  const letter = rng.pick(fresh.length ? fresh : letters(L.find));
  const yes = rng.shuffle(COSAS.filter((c) => fits(c, letter) === 'si')).slice(0, L.find);
  const no = rng.shuffle(COSAS.filter((c) => fits(c, letter) === 'no')).slice(0, L.n * L.n - L.find);
  const tiles = rng.shuffle([...yes, ...no].map((c) => c[0]));
  return { cols: L.n, rows: L.n, tiles, groups: yes.map((c) => [tiles.indexOf(c[0])]), goal: goalFor(letter) };
}
