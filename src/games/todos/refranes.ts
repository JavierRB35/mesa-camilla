/**
 * A buen entendedor: refranes partidos en principio y final, escritos y revisados a mano.
 *
 * Regla de la ficha (hoja de ruta 9.5): en un mismo tablero ningún final puede encajar con dos
 * principios. Por eso los refranes que se parecen en la forma llevan la misma marca (`tema`) y
 * nunca salen juntos: «Más vale tarde | que nunca» y «Más vale prevenir | que curar» se
 * cruzarían, igual que «Quien busca | encuentra» y «Quien guarda | halla».
 */
import type { Rng } from '../../core/rng';
import type { Board } from './rules';

export interface Refran {
  a: string;
  b: string;
  /** Refranes que se pueden cruzar entre sí: como mucho uno por tablero. Puede llevar varias marcas, separadas por un espacio. */
  tema?: string;
}

const R = (a: string, b: string, tema?: string): Refran => ({ a, b, tema });

export const REFRANES: Refran[] = [
  R('A buen entendedor', 'pocas palabras bastan', 'a'),
  R('A quien madruga', 'Dios le ayuda', 'a'),
  R('A caballo regalado', 'no le mires el diente', 'a'),
  R('A falta de pan', 'buenas son tortas', 'a'),
  R('A mal tiempo', 'buena cara', 'a'),
  R('A grandes males', 'grandes remedios', 'a'),
  R('A otro perro', 'con ese hueso', 'a'),
  R('A palabras necias', 'oídos sordos', 'a'),
  R('A la tercera', 'va la vencida', 'a'),
  R('A rey muerto', 'rey puesto', 'a'),
  R('A Dios rogando', 'y con el mazo dando', 'a'),
  R('A cada cerdo', 'le llega su San Martín', 'a'),
  R('A buen hambre', 'no hay pan duro', 'a'),
  R('A lo hecho', 'pecho', 'a'),
  R('Al pan, pan', 'y al vino, vino', 'al'),
  R('Al mal paso', 'darle prisa', 'al a'),
  R('Al freír', 'será el reír', 'al'),
  R('Al mejor cazador', 'se le va la liebre', 'al'),
  R('Al que no quiere caldo', 'taza y media', 'al'),
  R('Más vale pájaro en mano', 'que ciento volando', 'mas'),
  R('Más vale tarde', 'que nunca', 'mas'),
  R('Más vale prevenir', 'que curar', 'mas'),
  R('Más vale solo', 'que mal acompañado', 'mas'),
  R('Más vale maña', 'que fuerza', 'mas'),
  R('Más vale lo malo conocido', 'que lo bueno por conocer', 'mas'),
  R('Más vale ser cabeza de ratón', 'que cola de león', 'mas'),
  R('Más vale llegar a tiempo', 'que rondar un año', 'mas'),
  R('Más vale un toma', 'que dos te daré', 'mas'),
  R('Más vale caer en gracia', 'que ser gracioso', 'mas'),
  R('Más vale una imagen', 'que mil palabras', 'mas'),
  R('Más vale ponerse una vez colorado', 'que ciento amarillo', 'mas'),
  R('Más sabe el diablo por viejo', 'que por diablo', 'mas'),
  R('Quien mucho abarca', 'poco aprieta', 'quien'),
  R('Quien a buen árbol se arrima', 'buena sombra le cobija', 'quien'),
  R('Quien siembra vientos', 'recoge tempestades', 'quien'),
  R('Quien calla', 'otorga', 'quien'),
  R('Quien ríe el último', 'ríe mejor', 'quien'),
  R('Quien tiene boca', 'se equivoca', 'quien'),
  R('Quien bien te quiere', 'te hará llorar', 'quien'),
  R('Quien con niños se acuesta', 'mojado se levanta', 'quien'),
  R('Quien la hace', 'la paga', 'quien'),
  R('Quien tuvo', 'retuvo', 'quien'),
  R('Quien no llora', 'no mama', 'quien'),
  R('Quien guarda', 'halla', 'quien'),
  R('Quien busca', 'encuentra', 'quien'),
  R('Quien mal anda', 'mal acaba', 'quien'),
  R('Quien a hierro mata', 'a hierro muere', 'quien'),
  R('Quien espera', 'desespera', 'quien'),
  R('El que la sigue', 'la consigue', 'elque quien'),
  R('El que avisa', 'no es traidor', 'elque quien'),
  R('El que parte y reparte', 'se queda con la mejor parte', 'elque quien'),
  R('El que no corre', 'vuela', 'elque quien'),
  R('El hábito', 'no hace al monje', 'el hace'),
  R('El saber', 'no ocupa lugar', 'el'),
  R('El tiempo', 'lo cura todo', 'el'),
  R('El pez grande', 'se come al chico', 'el'),
  R('El ojo del amo', 'engorda al caballo', 'el'),
  R('El casado', 'casa quiere', 'el'),
  R('La avaricia', 'rompe el saco', 'la'),
  R('La práctica', 'hace al maestro', 'la hace'),
  R('La ocasión', 'la pintan calva', 'la'),
  R('Las apariencias', 'engañan', 'las'),
  R('Las paredes', 'oyen', 'las'),
  R('Las cuentas claras', 'y el chocolate espeso', 'las'),
  R('Las cosas de palacio', 'van despacio', 'las'),
  R('Las palabras se las lleva', 'el viento', 'las'),
  R('Lo que no mata', 'engorda', 'lo'),
  R('Lo bueno, si breve', 'dos veces bueno', 'lo'),
  R('Lo prometido', 'es deuda', 'lo'),
  R('Lo que se aprende en la cuna', 'siempre dura', 'lo'),
  R('No por mucho madrugar', 'amanece más temprano', 'no'),
  R('No hay mal que por bien', 'no venga', 'no'),
  R('No es oro', 'todo lo que reluce', 'no'),
  R('No dejes para mañana', 'lo que puedas hacer hoy', 'no'),
  R('No hay dos', 'sin tres', 'no'),
  R('No hay peor sordo', 'que el que no quiere oír', 'no'),
  R('No hay atajo', 'sin trabajo', 'no'),
  R('No se ganó Zamora', 'en una hora', 'no'),
  R('Cada maestrillo', 'tiene su librillo', 'cada'),
  R('Cada loco', 'con su tema', 'cada'),
  R('Cada oveja', 'con su pareja', 'cada'),
  R('Cada uno en su casa', 'y Dios en la de todos', 'cada'),
  R('En casa de herrero', 'cuchillo de palo', 'en'),
  R('En boca cerrada', 'no entran moscas', 'en'),
  R('En todas partes', 'cuecen habas', 'en'),
  R('Donde las dan', 'las toman', 'donde'),
  R('Donde fueres', 'haz lo que vieres', 'donde'),
  R('Donde hay patrón', 'no manda marinero', 'donde'),
  R('Cuando el río suena', 'agua lleva', 'cuando'),
  R('Cuando una puerta se cierra', 'otra se abre', 'cuando'),
  R('Cuando las barbas de tu vecino veas pelar', 'pon las tuyas a remojar', 'cuando'),
  R('De tal palo', 'tal astilla', 'de'),
  R('De noche', 'todos los gatos son pardos', 'de'),
  R('De casta', 'le viene al galgo', 'de'),
  R('Del dicho al hecho', 'hay mucho trecho', 'de'),
  R('Dios los cría', 'y ellos se juntan', 'dios'),
  R('Dios aprieta', 'pero no ahoga', 'dios'),
  R('Agua que no has de beber', 'déjala correr', 'agua'),
  R('Agua pasada', 'no mueve molino', 'agua'),
  R('Una golondrina', 'no hace verano', 'una hace'),
  R('Una vez al año', 'no hace daño', 'una hace'),
  R('Dame pan', 'y dime tonto', 'pan'),
  R('Contigo pan', 'y cebolla', 'pan'),
  R('En abril', 'aguas mil', 'tiempo'),
  R('Hasta el cuarenta de mayo', 'no te quites el sayo', 'tiempo'),
  R('Año de nieves', 'año de bienes', 'tiempo'),
  R('Por San Blas', 'la cigüeña verás', 'tiempo'),
  R('Cuando marzo mayea', 'mayo marcea', 'tiempo'),
  R('Marzo ventoso y abril lluvioso', 'sacan a mayo florido y hermoso', 'tiempo'),
  R('Camarón que se duerme', 'se lo lleva la corriente'),
  R('Dime con quién andas', 'y te diré quién eres'),
  R('Perro ladrador', 'poco mordedor'),
  R('Ojos que no ven', 'corazón que no siente', 'corazon'),
  R('Cría cuervos', 'y te sacarán los ojos'),
  R('Aunque la mona se vista de seda', 'mona se queda'),
  R('Zapatero', 'a tus zapatos'),
  R('Ande yo caliente', 'y ríase la gente'),
  R('Mal de muchos', 'consuelo de tontos'),
  R('Ojo por ojo', 'diente por diente'),
  R('Muerto el perro', 'se acabó la rabia'),
  R('Gato escaldado', 'del agua fría huye'),
  R('Hablando del rey de Roma', 'por la puerta asoma'),
  R('Poco a poco', 'se va lejos', 'se'),
  R('Sobre gustos', 'no hay nada escrito'),
  R('Tanto va el cántaro a la fuente', 'que al final se rompe'),
  R('Piensa el ladrón', 'que todos son de su condición'),
  R('Por la boca', 'muere el pez'),
  R('Haz el bien', 'y no mires a quién'),
  R('Barriga llena', 'corazón contento', 'corazon'),
  R('Mucho ruido', 'y pocas nueces'),
  R('Genio y figura', 'hasta la sepultura'),
  R('Arrieros somos', 'y en el camino nos encontraremos'),
  R('Hombre prevenido', 'vale por dos'),
  R('Con la Iglesia', 'hemos topado'),
  R('Matar dos pájaros', 'de un tiro'),
  R('Echando a perder', 'se aprende', 'se'),
  R('Desgraciado en el juego', 'afortunado en amores'),
  R('Nunca llueve', 'a gusto de todos'),
  R('Bien está', 'lo que bien acaba'),
  R('Entre todos la mataron', 'y ella sola se murió'),
  R('Ni tanto', 'ni tan calvo'),
  R('Cuatro ojos', 'ven más que dos'),
  R('Unos nacen con estrella', 'y otros nacen estrellados'),
  R('Tras la tempestad', 'viene la calma'),
  R('Nadie es profeta', 'en su tierra'),
  R('Obras son amores', 'que no buenas razones'),
  R('Hecha la ley', 'hecha la trampa'),
  R('Ladrón que roba a ladrón', 'tiene cien años de perdón'),
];

export type RefranLevel = 'facil' | 'media' | 'dificil';

/** Cuántos refranes por tablero. */
export const ENTENDEDOR: Record<RefranLevel, { n: number }> = {
  facil: { n: 4 },
  media: { n: 6 },
  dificil: { n: 7 },
};

/** Refranes para un tablero: como mucho uno de cada tema, y sin repetir los ya vistos si se puede. */
export function pickRefranes(n: number, rng: Rng, used: ReadonlySet<string> = new Set()): Refran[] {
  const fresh = REFRANES.filter((r) => !used.has(r.a));
  const pool = rng.shuffle(fresh.length >= n * 3 ? fresh : [...REFRANES]);
  const out: Refran[] = [];
  const temas = new Set<string>();
  for (const r of pool) {
    const marcas = r.tema ? r.tema.split(' ') : [];
    if (marcas.some((m) => temas.has(m))) continue;
    if (out.some((x) => x.b === r.b)) continue;
    for (const m of marcas) temas.add(m);
    out.push(r);
    if (out.length === n) break;
  }
  return out;
}

/**
 * Tablero de dos columnas: principios a la izquierda y finales a la derecha, cada columna en su
 * orden. Las casillas van por filas (0 y 1 son la primera fila), así que los principios son las
 * pares y los finales las impares.
 */
export function entendedorBoard(level: string, _round: number, rng: Rng, used: ReadonlySet<string> = new Set()): Board {
  const L = ENTENDEDOR[(level in ENTENDEDOR ? level : 'media') as RefranLevel];
  const rs = pickRefranes(L.n, rng, used);
  const left = rng.shuffle(rs.map((_, i) => i));
  const right = rng.shuffle(rs.map((_, i) => i));
  const tiles: string[] = [];
  for (let row = 0; row < rs.length; row++) tiles.push(rs[left[row]].a, rs[right[row]].b);
  const groups = rs.map((_, i) => [left.indexOf(i) * 2, right.indexOf(i) * 2 + 1]);
  return { cols: 2, rows: rs.length, tiles, groups, goal: `Une los ${rs.length} refranes` };
}

/** Finales que se dicen de corrido, sin pausa ni coma: «Contigo pan y cebolla». */
const SEGUIDO = /^(y |ni |que |sin |de un |en su |en una |el viento|no venga|todo lo que|lo que puedas|hay mucho|no te quites)/;
/** Estos sí llevan coma aunque el final empiece por «y» o «que». */
const CON_COMA = new Set(['Al pan, pan', 'Obras son amores']);
/** Principios que son el sujeto (o el complemento) de lo que sigue: entre ellos y el verbo no va coma. */
const SIN_COMA = new Set([
  'A la tercera', 'A cada cerdo', 'A buen hambre', 'Al freír', 'Al mejor cazador',
  'El que avisa', 'El que parte y reparte', 'El hábito', 'El saber', 'El tiempo', 'El pez grande', 'El ojo del amo', 'El casado',
  'La avaricia', 'La práctica', 'La ocasión', 'Las apariencias', 'Las paredes', 'Las cosas de palacio',
  'Lo que no mata', 'Lo prometido', 'Lo que se aprende en la cuna', 'No por mucho madrugar', 'Cada maestrillo',
  'En boca cerrada', 'En todas partes', 'De noche', 'De casta', 'Agua pasada', 'Una golondrina', 'Una vez al año',
  'Marzo ventoso y abril lluvioso', 'Camarón que se duerme', 'Gato escaldado', 'Poco a poco', 'Sobre gustos', 'Por la boca',
  'Hombre prevenido', 'Con la Iglesia', 'Echando a perder', 'Nunca llueve', 'Bien está', 'Cuatro ojos', 'Tras la tempestad',
  'Ladrón que roba a ladrón',
]);

/** El refrán entero de un principio («A quien madruga, Dios le ayuda»). */
export function whole(a: string): string {
  const r = REFRANES.find((x) => x.a === a);
  if (!r) return a;
  const seguido = !CON_COMA.has(r.a) && (SIN_COMA.has(r.a) || SEGUIDO.test(r.b));
  return seguido ? `${r.a} ${r.b}` : `${r.a}, ${r.b}`;
}
