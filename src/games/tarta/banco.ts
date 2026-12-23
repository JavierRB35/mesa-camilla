/**
 * Las preguntas de La tarta del saber. Cada fichero de `preguntas/` es una lista con el formato del
 * encargo al creativo (id, tema, nivel, pregunta, correcta, tres falsas, curiosidad y fuente). Para
 * añadir una tanda basta con dejar allí el fichero: `scripts/preguntas.mjs` la revisa antes y la
 * prueba `tests/tarta.test.ts` no deja pasar repetidas ni textos que no quepan.
 */
import { TEMAS, type Tema } from './temas';

export type Nivel = 'facil' | 'dificil';

export interface Pregunta {
  id: string;
  tema: Tema;
  nivel: Nivel;
  pregunta: string;
  correcta: string;
  /** Tres; la primera es la más fácil de confundir con la buena. */
  falsas: string[];
  curiosidad: string;
  fuente: string;
}

const files = import.meta.glob<Pregunta[]>('./preguntas/*.json', { eager: true, import: 'default' });
export const BANCO: readonly Pregunta[] = Object.keys(files).sort().flatMap((k) => files[k]);
const POR_ID = new Map(BANCO.map((p) => [p.id, p]));

export const preguntaDe = (id: string): Pregunta | undefined => POR_ID.get(id);

/** Las cuatro respuestas: la 0 es la buena y las demás, las falsas en su orden. */
export const respuestas = (p: Pregunta): string[] => [p.correcta, ...p.falsas];

/**
 * Elige una pregunta del tema que no haya salido. `vistas` va de la más antigua a la más reciente:
 * cuando se han gastado todas las del tema, vuelven primero las que hace más tiempo que salieron.
 */
export function elegir(banco: readonly Pregunta[], tema: Tema, nivel: Nivel | 'mezcla', vistas: readonly string[], partida: readonly string[], rnd: () => number): Pregunta {
  // En la mezcla se decide antes el nivel, para que salgan mitad y mitad aunque uno tenga más.
  const n: Nivel = nivel === 'mezcla' ? (rnd() < 0.5 ? 'facil' : 'dificil') : nivel;
  const pick = (l: readonly Pregunta[]) => l[Math.floor(rnd() * l.length)];
  const deTema = banco.filter((p) => p.tema === tema);
  const pool = deTema.filter((p) => p.nivel === n);
  const orden = new Map(vistas.map((id, i) => [id, i]));
  const nuevas = pool.filter((p) => !orden.has(p.id) && !partida.includes(p.id));
  if (nuevas.length) return pick(nuevas);
  // Con la mezcla, antes de repetir se gastan las que queden del otro nivel.
  if (nivel === 'mezcla') {
    const otras = deTema.filter((p) => !orden.has(p.id) && !partida.includes(p.id));
    if (otras.length) return pick(otras);
  }
  const viejas = pool.filter((p) => !partida.includes(p.id)).sort((a, b) => (orden.get(a.id) ?? 0) - (orden.get(b.id) ?? 0));
  if (viejas.length) return pick(viejas.slice(0, Math.max(1, Math.ceil(viejas.length / 4))));
  return pick(pool.length ? pool : banco);
}

export const temaIndex = (t: Tema): number => TEMAS.findIndex((x) => x.id === t);
