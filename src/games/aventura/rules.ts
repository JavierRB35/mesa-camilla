/**
 * La marcha de la aventura, sin pantalla: en qué capítulo y paso se está, lo que se lleva en el cuaderno y lo
 * que han costado las pistas. Todo es JSON y se guarda tras cada toque.
 */
import type { Sfx } from '../../core/audio';
import { CAPITULOS } from './capitulos';
import { MECANICAS } from './mecanicas';
import type { Capitulo, Linea, Paso, Prueba } from './tipos';

export type Fase = 'cap' | 'lee' | 'juega' | 'bien' | 'fincap' | 'final' | 'secreto' | 'fin';
export interface AState {
  v: 1;
  n: number;
  cap: number;
  paso: number;
  fase: Fase;
  linea: number;
  /** Estado de la prueba en curso. */
  p: unknown;
  /** Pistas pedidas en esta prueba. */
  pistas: number;
  /** Los datos repartidos en los móviles se enseñan también en la tele. */
  aqui: boolean;
  /** Veces que se le ha dado la razón a Anselmo. */
  razon: number;
  /** Pruebas que se han resuelto solas. */
  saltos: string[];
  /** Veces que ha fallado cada prueba. */
  fallos: Record<string, number>;
  /** Los desastres más sonados: de cada prueba, el último. */
  album: { id: string; x: string }[];
  cuaderno: string[];
  letras: string;
  cerezas: string[];
  /** Quién lleva el mando. */
  lleva: number;
  puntos: Record<string, string>;
}

/** Cerezas que hay que encontrar para la última partida. */
export const CEREZAS = CAPITULOS.flatMap((c) => c.pasos).filter((p) => p.t === 'prueba' && p.cereza).length;
export const BASTAN = CEREZAS - 2;
export const GARBANZOS = { hay: 14 };
export const RESTO = 'BCFGJKÑQWXY';

export const crea = (n: number): AState => ({ v: 1, n, cap: 0, paso: 0, fase: 'cap', linea: 0, p: null, pistas: 0, aqui: false, razon: 0, saltos: [], fallos: {}, album: [], cuaderno: [], letras: '', cerezas: [], lleva: 0, puntos: {} });
export const capitulo = (s: AState): Capitulo => CAPITULOS[Math.min(s.cap, CAPITULOS.length - 1)];
export const paso = (s: AState): Paso => capitulo(s).pasos[Math.min(s.paso, capitulo(s).pasos.length - 1)];
export const prueba = (s: AState): Prueba | null => {
  const p = paso(s);
  return s.fase !== 'secreto' && p.t === 'prueba' ? p : null;
};

/** Lo que se está leyendo ahora. */
export function lineas(s: AState): Linea[] {
  const p = paso(s);
  if (s.fase === 'lee' && p.t === 'escena') return p.lineas;
  if (s.fase === 'bien' && p.t !== 'escena') return p.bien;
  if (s.fase === 'final') return cierre(s);
  return [];
}
const suma = <T>(xs: readonly T[], mas: readonly T[] = []): T[] => [...new Set([...xs, ...mas])];
/** Entra en el paso `i` del capítulo: si no hay más, el capítulo acaba. */
function entra(s: AState, i: number): AState {
  const p = capitulo(s).pasos[i];
  if (!p) return { ...s, fase: s.cap === CAPITULOS.length - 1 ? 'final' : 'fincap', linea: 0, p: null };
  const lleva = p.t === 'escena' ? s.lleva : (s.lleva + 1) % s.n;
  return { ...s, paso: i, fase: p.t === 'escena' ? 'lee' : 'juega', linea: 0, pistas: 0, aqui: false, lleva, p: p.t === 'prueba' ? MECANICAS[p.mec].crea(p.d) : null };
}
/** Lo que se gana al acabar un paso. */
function gana(s: AState): AState {
  const p = paso(s);
  return { ...s, cuaderno: suma(s.cuaderno, p.da), letras: p.t === 'conduce' ? s.letras : suma([...s.letras], [...(p.letras ?? '')]).join('') };
}
/** OK en lo que no es una prueba: la línea siguiente, el paso siguiente o el capítulo siguiente. */
export function sigue(s: AState): AState {
  switch (s.fase) {
    case 'cap':
      return entra(s, 0);
    case 'lee':
    case 'bien':
      if (s.linea < lineas(s).length - 1) return { ...s, linea: s.linea + 1 };
      return entra(s.fase === 'lee' ? gana(s) : s, s.paso + 1);
    case 'fincap':
      return { ...s, cap: s.cap + 1, paso: 0, fase: 'cap', linea: 0 };
    case 'final':
      if (s.linea < lineas(s).length - 1) return { ...s, linea: s.linea + 1 };
      return s.cerezas.length >= BASTAN ? { ...s, fase: 'secreto', p: MECANICAS.garbanzos.crea(GARBANZOS), pistas: 0, letras: suma([...s.letras], [...RESTO]).join('') } : { ...s, fase: 'fin' };
    default:
      return s;
  }
}
/** Vuelve a leer la línea anterior. */
export const atras = (s: AState): AState => (s.linea > 0 ? { ...s, linea: s.linea - 1 } : s);

export interface Efecto {
  s: AState;
  mal?: string;
  dice?: string;
  son?: Sfx;
  /** Acaba de resolverse. */
  hecha?: boolean;
}
/** Se ha tocado algo de la prueba. */
export function toca(s: AState, a: string): Efecto {
  if (s.fase === 'secreto') {
    const r = MECANICAS.garbanzos.toca(GARBANZOS, s.p, a);
    const hecha = MECANICAS.garbanzos.hecha(GARBANZOS, r.s);
    return { ...r, s: { ...s, p: r.s, ...(hecha && { fase: 'fin' as const, puntos: { ...s.puntos, secreto: 'si' } }) }, hecha };
  }
  const p = prueba(s);
  if (!p || s.fase !== 'juega') return { s };
  if (a === 'cereza') return s.cerezas.includes(p.id) || !p.cereza ? { s } : { s: { ...s, cerezas: [...s.cerezas, p.id] }, dice: `¡Unas cerezas bordadas! Por aquí ha pasado Amparo. Lleváis ${s.cerezas.length + 1}.`, son: 'xylo' };
  const m = MECANICAS[p.mec];
  const r = m.toca(p.d, s.p, a);
  const t: AState = r.mal ? { ...s, p: r.s, fallos: { ...s.fallos, [p.id]: (s.fallos[p.id] ?? 0) + 1 }, album: p.mec === 'busca' ? s.album : [...s.album.filter((x) => x.id !== p.id), { id: p.id, x: r.mal }] } : { ...s, p: r.s };
  if (!m.hecha(p.d, r.s)) return { ...r, s: t };
  return { ...r, s: acaba(t), hecha: true };
}
const acaba = (s: AState): AState => ({ ...gana(s), fase: 'bien', linea: 0 });

export const LETANIA = ['Don Anselmo tiene razón.', 'Don Anselmo tiene razón, como siempre.', 'Don Anselmo tiene toda la razón y además es muy apañado.'] as const;
/** Una pista más, a cambio de darle la razón a Anselmo. */
export function pista(s: AState): AState {
  const p = prueba(s);
  return !p || s.pistas >= 3 ? s : { ...s, pistas: s.pistas + 1, razon: s.razon + 1 };
}
/** Lo que falta por tocar para que se resuelva sola, desde el principio. */
export const ensena = (s: AState): string[] => {
  const p = prueba(s);
  return p ? MECANICAS[p.mec].solucion(p.d) : [];
};
export const desdeCero = (s: AState): AState => {
  const p = prueba(s);
  return p ? { ...s, p: MECANICAS[p.mec].crea(p.d), saltos: suma(s.saltos, [p.id]) } : s;
};
/** Se acaba (o se salta) un tramo de conducir. */
export function llega(s: AState, puntos: string | null): AState {
  const p = paso(s);
  if (p.t !== 'conduce' || s.fase !== 'juega') return s;
  return { ...acaba(s), ...(puntos === null ? { saltos: suma(s.saltos, [p.id]) } : { puntos: { ...s.puntos, [p.id]: puntos } }) };
}

export type Final = 'oro' | 'plata' | 'bronce';
/** El final depende de cómo se ha demostrado, no de lo rápido que se ha ido. */
export function final(s: AState): Final {
  const careo = (s.fallos['c8-careo'] ?? 0) + (s.fallos['c8-truco'] ?? 0);
  if (careo <= 2 && s.saltos.length <= 3) return 'oro';
  return careo <= 6 ? 'plata' : 'bronce';
}
export const TITULO_FINAL: Record<Final, string> = { oro: 'Un domingo como los de antes', plata: 'Por los pelos del bigote', bronce: 'Lo resolvió Remedios' };
const JUICIO: Record<Final, Linea[]> = {
  oro: [
    { q: 'vera', x: 'Caso cerrado, sin un cabo suelto. En treinta años de inspectora no he visto un careo igual.' },
    { q: 'modesto', x: 'Yo solo quería tener algo que no tuviera nadie.' },
    { q: 'remedios', x: 'Pues mire: esto lo tienen cincuenta y dos familias. Siéntese, que aquí cabe uno más.' },
    { q: 'vera', x: 'La Orden le condena a jugar cincuenta y dos domingos seguidos. Y a perder con buena cara.' },
  ],
  plata: [
    { q: 'vera', x: 'Un poco a trompicones, pero queda demostrado. Lo apunto con lápiz.' },
    { q: 'modesto', x: 'Ha faltado un pelo. Concretamente, uno del bigote.' },
    { q: 'remedios', x: 'Usted se sienta ahí, donde yo le vea las manos. Y las mangas.' },
    { q: 'vera', x: 'La Orden le condena a fregar los vasos de cincuenta y dos domingos.' },
  ],
  bronce: [
    { q: 'remedios', x: 'Dejadme a mí, que se enfría la merienda. Ha sido él, con un pasador, y está ahí arriba. ¿A que sí?' },
    { q: 'modesto', x: 'Señora, con usted no hay manera de ser un villano.' },
    { q: 'anselmo', x: 'Yo lo sabía. Bueno, lo sabía Remedios, que es casi lo mismo.' },
    { q: 'vera', x: 'La Orden le condena a escuchar a Anselmo contar esta historia todos los domingos.' },
  ],
};
/** Las últimas líneas. */
export function cierre(s: AState): Linea[] {
  return [
    ...JUICIO[final(s)],
    { q: 'vera', x: 'La orla del mantel coincide con la muestra del sobre. Rompo el precinto. Aquí está el alfabeto entero.', cosa: 'sobre', fondo: 'salon' },
    { q: 'lola', x: 'Con esto se pueden leer los cincuenta y dos juegos. ¡Hay que mandárselos a todas las familias!', cosa: 'mantel' },
    { q: 'anselmo', x: '¿Y si lo ponemos en la mesa, que es donde tiene que estar?' },
    { q: 'amparo', x: '«Yo desde aquí llego bastante lejos. Pero solo si alguien se sienta conmigo.»', cosa: 'carta' },
    ...(s.cerezas.length >= BASTAN
      ? ([
          { q: 'lola', x: 'Esperad. En el alfabeto entero, las cerezas también son una letra. Y todas juntas señalan una esquina del mantel.' },
          { q: 'nadie', x: 'Bajo la orla hay un cuadro más. El cincuenta y tres. Con una jugada ya hecha y una nota: «Os toca».' },
        ] as Linea[])
      : ([{ q: 'nadie', x: `Dicen que hay un juego más escondido en el mantel. Habéis visto ${s.cerezas.length} de las ${CEREZAS} cerezas de Amparo: con ${BASTAN} se encuentra.` }] as Linea[])),
  ];
}

/** Los datos de una prueba que le tocan a un móvil. Entre `de`, sin que falte ninguno. */
export const reparte = <T>(xs: readonly T[], k: number, de: number): T[] => (de < 2 ? [...xs] : xs.filter((_, i) => i % de === k));
