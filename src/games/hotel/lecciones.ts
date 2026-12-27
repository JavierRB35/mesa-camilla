/**
 * El tutorial de Pensión completa: lo que dice el narrador cuando pasa cada cosa. Aquí están los textos,
 * sacados de las reglas de la partida, y a quién le toca oír cada uno (`paraQuien`); el cartel, en `index.ts`.
 * Se recuerda por persona y por explicación: a cada uno le sale lo suyo, cada vez que le pasa, hasta que
 * pulsa «Ya lo sé» (lo pidió Javi, 27-12-2026). Son una o dos frases: se oyen enteras.
 */
import { BANK_RATE, doorShare, HELP, LOANS, MAX_DOORS, night, PER_STAR, ROUTE_ALL, ROUTE_SOME, salary, scale, SEASON_MS, skyOf, SQUARES, TERMS, TOWNS, warm, type HState } from './rules';
import { SKY_NAME } from './tablero';

/** Las de las casillas llevan la letra de su casilla. */
export type Clave = 'meta' | 'rotulos' | 'casillas' | 'turno' | 'libre' | 'noches' | 'obra' | 'becarios' | 'salida' | 'mantenimiento' | 'subasta' | 'entrada' | 'trato' | 'socios' | 'prestamo' | 'aval' | Repaso | 'P' | 'E' | 'I' | 'F' | 'B' | 'L' | 'Z';
/** Las que no dependen de dónde se cae: rellenan las tiradas de la primera ronda que no traen nada nuevo. */
export type Repaso = 'estacion' | 'rutas' | 'precios' | 'puesto' | 'banco';

export interface Leccion {
  title: string;
  text: string;
}
/** De quién y de qué pueblo se habla. */
export interface Caso {
  who?: string;
  owner?: string;
  town?: number;
  phones?: boolean;
}

const pesetas = (n: number): string => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} pesetas`;
const LAPS: Record<number, string> = { 2: 'dos', 3: 'tres', 4: 'cuatro' };

/** Lo que se dice en la leyenda de los dibujos, casilla a casilla. */
export const LEYENDA: { at: number; name: string; what: string }[] = (
  [
    ['P', 'Postal', 'Da o quita dinero'],
    ['E', 'Suceso', 'Algo para todos'],
    ['I', 'Tasa', 'Se paga por estrellas'],
    ['F', 'Feria', 'Se cobra'],
    ['B', 'Autobús', 'Eliges pueblo'],
    ['L', 'Lotería', 'Se cobra más'],
    ['Z', 'Siesta', 'Ojo con las bromas'],
    ['S', 'Salida', 'Se cobra al pasar'],
  ] as const
).map(([q, name, what]) => ({ at: SQUARES.indexOf(q), name, what }));

export function leccion(k: Clave, s: HState, c: Caso = {}): Leccion {
  const x = scale(s);
  const town = c.town === undefined ? '' : TOWNS[c.town].name;
  const who = c.who ?? '';
  switch (k) {
    case 'meta':
      return {
        title: 'Así se juega',
        text: `Comprad pueblos, levantad hoteles y cobrad a quien caiga en ellos. ${s.laps ? `Cuando alguien dé ${LAPS[s.laps] ?? s.laps} vueltas y acabe la ronda, gana quien tenga más entre dinero y hoteles.` : 'Gana el último que quede en pie.'}`,
      };
    case 'rotulos':
      return { title: 'Los rótulos', text: 'Donde pone «Se vende», el importe es lo que cuesta comprar el pueblo. Donde pone «/noche», ya tiene dueño: es lo que le pagas por cada noche que duermas allí.' };
    case 'casillas':
      return { title: 'Los dibujos de las casillas', text: 'Cada pueblo tiene su dibujo, y el marco es del color de su dueño. Hay otros ocho dibujos, y os los explico cuando caigáis en ellos.' };
    case 'turno':
      return { title: 'Tu turno', text: `Antes de tirar puedes hacer obras en tus pueblos${s.raw ? ', un trato o una subasta' : ' o un trato'}. Luego eliges si tiras con un dado o con dos.` };
    case 'libre':
      return { title: 'Un pueblo libre', text: `${town} no tiene dueño, y ${who} puede comprarlo por ${pesetas(TOWNS[c.town!].price)}. Si no lo quiere, sale a subasta para todos.` };
    case 'noches':
      return { title: 'El pueblo de otro', text: `${town} es de ${c.owner}. ${s.perNight ? 'Ahora se tira un dado: son las noches que se queda a dormir, y las paga todas.' : `${who} duerme allí y paga la noche.`}` };
    case 'obra':
      return { title: 'Las obras', text: 'Cada obra le pone una estrella al pueblo, hasta cuatro, y la noche cuesta más. Se hacen en tu turno o cuando caes en tu propio pueblo.' };
    case 'becarios':
      return { title: 'Los becarios', text: 'Con becarios, la obra cuesta la mitad. Pero se tira un dado: con un uno o un dos, se cae y se pierde el dinero.' };
    case 'salida':
      return { title: 'La Salida', text: `Cada vez que pasas por la Salida cobras ${pesetas(salary(s))}. Si vas en último lugar, ${pesetas(HELP * x)} más.` };
    case 'mantenimiento':
      return { title: 'El mantenimiento', text: 'Un hotel de lujo terminado cobra mucho, pero hay que mantenerlo: al pasar por la Salida, su dueño paga lo que vale una noche.' };
    case 'subasta':
      return {
        title: 'La subasta',
        text: `Cada uno ofrece en secreto, ${c.phones ? 'en su móvil' : 'por turnos y sin que miren los demás'}. Luego se abren los sobres: ${s.lot ? 'quien vende decide si acepta el más alto.' : 'gana el más alto y paga lo que puso.'}`,
      };
    case 'entrada':
      return {
        title: 'Las entradas',
        text: `Una entrada es otra casilla donde cobrar: quien caiga en ella duerme en tu hotel y te paga las noches. Solo cabe una por casilla, y ${MAX_DOORS === 2 ? 'dos' : MAX_DOORS} por pueblo.${c.town === undefined ? '' : ` La de ${town} cuesta ${pesetas(doorShare(s, c.town))}, y cada noche son ${pesetas(night(s, c.town))}.`}`,
      };
    case 'trato':
      return { title: 'Los tratos', text: 'En tu turno puedes ofrecer dinero o un pueblo a cambio de otro. Quien recibe la oferta la acepta o la rechaza.' };
    case 'socios':
      return { title: 'Ir a medias', text: 'Al dormir en el hotel de otro, puedes proponerle comprar la mitad. Si acepta, pagáis las obras y cobráis las noches a medias.' };
    case 'prestamo':
      return { title: 'Los préstamos', text: `Puedes pedir ${LOANS.map((k) => pesetas(k).replace(' pesetas', '')).join(' o ')} pesetas al banco o a otro jugador, con un pueblo tuyo de aval. Se devuelven en ${TERMS === 5 ? 'cinco' : TERMS} turnos, con intereses: el banco cobra un ${BANK_RATE} %.` };
    case 'aval':
      return { title: 'El aval', text: 'Quien no puede pagar un plazo pierde el pueblo que dejó de aval, con todo lo construido. Se lo queda quien prestó; si es el banco, lo subasta. Lo que faltaba se perdona.' };
    case 'estacion': {
      const [up, down] = warm(s) ? ['la playa', 'el interior'] : ['el interior', 'la playa'];
      return { title: 'Las estaciones', text: `Es ${SKY_NAME[skyOf(s)].toLowerCase()}: ${up} cobra un 50 % más y ${down}, la mitad. Cambia cada ${SEASON_MS / 60_000} minutos, y la barrita dice cuánto falta.` };
    }
    case 'rutas':
      return { title: 'Las rutas', text: `El escudo del rótulo dice de qué ruta es el pueblo. Con dos de la misma ruta, tus noches allí suben un ${ROUTE_SOME} %; con todos, un ${ROUTE_ALL} %.` };
    case 'precios':
      return { title: 'Los pueblos de lujo', text: 'Hay pueblos sencillos, con encanto y de lujo, como Marbella o Benidorm. Cuanto más cuesta uno, más se cobra por noche.' };
    case 'puesto':
      return { title: 'El dinero y el puesto', text: `Arriba sale el dinero de cada uno. El puesto cuenta también los hoteles${s.laps ? ', que es lo que decide quién gana' : ''}.` };
    case 'banco':
      return { title: 'Si no te llega', text: `Si no puedes pagar, ${s.bank ? 'pides un préstamo o ' : ''}el banco te compra lo que tengas a mitad de precio.${s.out && s.gates ? ' Y si no te queda nada, te haces inspector de hoteles.' : ''}` };
    case 'P':
      return { title: 'La postal', text: 'Un cliente escribe desde sus vacaciones. Unas postales dan dinero y otras lo quitan.' };
    case 'E':
      return { title: 'El suceso', text: 'El megáfono anuncia algo que casi siempre es para todos: una boda, una maleta perdida, Hacienda. Escuchad bien.' };
    case 'I':
      return { title: 'La tasa turística', text: `La lupa cuenta tus estrellas: pagas ${pesetas(PER_STAR * x)} por cada una. Si no tienes, no pagas nada.` };
    case 'F':
      return { title: 'La feria', text: `Es fiesta en el pueblo: quien cae en la noria cobra ${pesetas(50 * x)}.` };
    case 'B':
      return { title: 'El autobús', text: 'Te lleva al pueblo que elijas: a uno libre, para comprarlo, o a uno tuyo, para hacer una obra.' };
    case 'L':
      return { title: 'La lotería', text: `Ha salido tu número: quien cae en la bola del quince cobra ${pesetas(100 * x)}.` };
    case 'Z':
      return { title: 'La siesta', text: 'Aquí se descansa y no se paga. Eso sí, mientras uno duerme, otro le puede gastar una broma.' };
  }
}

/** Lo que se cuenta a toda la mesa una vez por partida: no le pasa a nadie en particular. */
export const DE_TODOS: readonly Clave[] = ['meta', 'rotulos', 'casillas', 'estacion', 'rutas', 'precios', 'puesto', 'banco'];
/**
 * A quién se le explica ahora `k`; vacío, si no toca. `at` es a quién le pasa: su asiento, o 'todos' si es
 * cosa de la mesa (una subasta). `turn`: el turno que se está contando, sin parar de una ronda a otra.
 * - A cada persona, cada vez que le pasa, hasta que dice que ya lo sabe.
 * - Lo que le pasa a una máquina se cuenta la primera vez de la partida a quien aún no lo sabe.
 * - Lo que ya ha salido en la partida, como mucho una vez por turno.
 * - Lo mismo no se repite a otro hasta que ha pasado una vuelta entera: la explicación la ha oído toda la mesa.
 */
export function paraQuien(k: Clave, s: HState, at: number | 'todos', turn: number, people: number[], knows: (seat: number) => boolean): number[] {
  if (!s.lessons) return [];
  const novices = people.filter((i) => !knows(i));
  const [last, ...given] = s.taught?.[k] ?? [];
  const never = !s.lessons.includes(k);
  if (DE_TODOS.includes(k)) return never ? novices : [];
  if (at !== 'todos' && !people.includes(at)) return never ? novices : [];
  const who = at === 'todos' ? novices : novices.filter((i) => i === at);
  if (last === undefined) return who;
  // Lo ya contado en esta partida, de una en una: en el mismo turno no se repasan dos cosas.
  if (Object.entries(s.taught!).some(([q, [t]]) => q !== 'turno' && q !== k && t === turn)) return [];
  // El turno le llega a todos: va antes quien menos veces lo ha tenido explicado.
  const times = (i: number) => given.filter((x) => x === i).length;
  if (k === 'turno' && novices.some((i) => times(i) < times(at as number))) return [];
  return turn - last >= (at !== 'todos' && given[given.length - 1] === at ? 1 : s.n) ? who : [];
}

/** Qué repasos vienen más a cuento según dónde se haya caído; luego, los que falten. */
export function repasos(s: HState, at: number, owner: number): Repaso[] {
  const all: Repaso[] = ['estacion', 'rutas', 'puesto', 'precios', 'banco'];
  const first: Repaso[] = typeof SQUARES[at] !== 'number' ? ['puesto'] : owner < 0 ? ['rutas', 'precios'] : ['estacion', 'banco'];
  return [...first, ...all.filter((k) => !first.includes(k))].filter((k) => (k === 'estacion' ? !!s.sky : k === 'rutas' ? !!s.plus : k === 'precios' ? !!s.gates : true));
}
/** Hasta qué ronda se repasa en cada tirada: con dos o tres jugadores, la primera se queda corta. */
export const rondasDeRepaso = (s: HState): number => (s.n < 4 ? 2 : 1);
