/**
 * El narrador: elige qué frase del repertorio se dice en cada situación de la partida.
 *
 * Los textos salen solo de `docs/narrador/frases.json` (304 frases en 31 situaciones y 5 bromas
 * recurrentes). Aquí están los identificadores de las situaciones, el reparto entre frases cortas y
 * largas, la baraja que evita repeticiones y la broma de la sesión. Qué evento de cada juego dispara
 * cada situación está en `docs/narrador/MAPA.md`.
 *
 * Reglas de la casa:
 *  - En lo frecuente (cada jugada, cada turno) solo frases cortas: dos de cada tres de tono neutro y
 *    una con gracia. Las largas y las favoritas quedan para los momentos señalados.
 *  - Ninguna frase vuelve a salir hasta que se han gastado las demás de su montón. Los montones
 *    duran mientras la app esté abierta (toda la tarde), no una sola partida.
 *  - Solo se sustituyen {jugador}, {rival}, {letra} y {palabra}. Si a una frase le falta un dato, no
 *    se elige; si no queda ninguna, quien llama usa su aviso de siempre.
 */
import raw from '../../docs/narrador/frases.json';

export interface FraseCat {
  frase: string;
  longitud: 'corta' | 'larga';
  tono: 'neutro' | 'pícaro' | 'emocionante';
  favorita: boolean;
}
interface Catalogo {
  situaciones: { seccion: string; situacion: string; frases: FraseCat[] }[];
  bromas: { tema: string; frases: string[] }[];
}
export const CATALOGO = raw as Catalogo;

/** Identificador estable de cada situación del repertorio («sección|situación» tal como viene). */
export const SITUACIONES = {
  empieza: 'Generales|Empieza la partida',
  turno: 'Generales|Turno',
  acierto: 'Generales|Acierto',
  fallo: 'Generales|Fallo',
  rachaAciertos: 'Generales|Racha de aciertos',
  rachaFallos: 'Generales|Racha de fallos',
  lider: 'Generales|Cambio de líder',
  empate: 'Generales|Empate',
  casi: 'Generales|Victoria cercana',
  remontada: 'Generales|Remontada desde el último puesto',
  turnoLargo: 'Generales|Turno largo',
  victoria: 'Generales|Victoria',
  ultimo: 'Generales|Último puesto',
  final: 'Generales|Final y revancha',
  'ahorcado.esta': 'Ahorcado|Letra presente',
  'ahorcado.varias': 'Ahorcado|Letra repetida',
  'ahorcado.noEsta': 'Ahorcado|Letra ausente',
  'ahorcado.ultimoFallo': 'Ahorcado|Último fallo disponible',
  'ahorcado.pocas': 'Ahorcado|Pocas letras pendientes',
  'ahorcado.adivinada': 'Ahorcado|Palabra adivinada',
  'ahorcado.sinResolver': 'Ahorcado|Palabra sin resolver',
  'mentiroso.pillado': 'El Mentiroso|Acusación acertada',
  'mentiroso.verdad': 'El Mentiroso|Acusación equivocada',
  'cartas.recoge': 'Juegos de cartas|Recogida de cartas',
  'cartas.clavado': 'Juegos de cartas|Pronóstico exacto',
  'cartas.desviado': 'Juegos de cartas|Pronóstico muy desviado',
  'cartas.sePasa': 'Juegos de cartas|Se pasa de siete y media',
  'cartas.burro': 'Juegos de cartas|Derrota en la ronda del Burro',
  'rapidez.primero': 'Juegos de rapidez|Primer hallazgo',
  'rapidez.precipitado': 'Juegos de rapidez|Fallo por precipitación',
  'rapidez.ultimo': 'Juegos de rapidez|Último elemento',
} as const;
export type Sit = keyof typeof SITUACIONES;

/** En qué situación encaja cada paso de cada broma recurrente, por tema. */
export const BROMAS: Record<string, [Sit, Sit, Sit]> = {
  'El café': ['empieza', 'turnoLargo', 'final'],
  'La silla que cruje': ['empieza', 'empate', 'victoria'],
  'La última croqueta': ['empieza', 'empate', 'final'],
  'El vecino de abajo': ['empieza', 'casi', 'victoria'],
  'La foto de familia': ['empieza', 'empate', 'final'],
};

export interface Datos {
  jugador?: string;
  rival?: string;
  letra?: string;
  palabra?: string;
}
/** Una frase lista: como se escribe en el panel y como se le pasa a la voz. */
export interface Frase {
  texto: string;
  voz: string;
}
/** `frecuente`: cada jugada o turno. `gracia`: frecuente pero con chispa. `señalado`: momentos contados. */
export type Modo = 'frecuente' | 'gracia' | 'señalado';

const POR_ID = new Map<Sit, FraseCat[]>();
for (const [id, clave] of Object.entries(SITUACIONES) as [Sit, string][]) {
  const s = CATALOGO.situaciones.find((x) => `${x.seccion}|${x.situacion}` === clave);
  POR_ID.set(id, s ? s.frases : []);
}

/** Cómo se dice cada letra en español (la voz no siempre acierta con una letra suelta). */
const LETRAS: Record<string, string> = {
  A: 'a', B: 'be', C: 'ce', D: 'de', E: 'e', F: 'efe', G: 'ge', H: 'hache', I: 'i', J: 'jota', K: 'ka', L: 'ele', M: 'eme', N: 'ene', Ñ: 'eñe', O: 'o', P: 'pe',
  Q: 'cu', R: 'erre', S: 'ese', T: 'te', U: 'u', V: 'uve', W: 'uve doble', X: 'equis', Y: 'i griega', Z: 'zeta',
};
export function nombreLetra(l: string): string {
  return LETRAS[l.toUpperCase()] ?? l;
}

const MARCA = /\{(\w+)\}/g;
const CONOCIDAS = new Set(['jugador', 'rival', 'letra', 'palabra']);

function marcas(f: string): string[] {
  return [...f.matchAll(MARCA)].map((m) => m[1]);
}
function cabe(f: string, d: Datos): boolean {
  return marcas(f).every((k) => CONOCIDAS.has(k) && !!d[k as keyof Datos]);
}
/** Sustituye las cuatro marcas. Los datos van limpios de llaves, para que nada se sustituya dos veces. */
export function sustituye(f: string, d: Datos): Frase {
  const limpio = (v: string) => v.replace(/[{}*]/g, '').trim();
  const texto = f.replace(MARCA, (_, k: string) => limpio(d[k as keyof Datos] ?? ''));
  const voz = f.replace(MARCA, (_, k: string) => {
    const v = limpio(d[k as keyof Datos] ?? '');
    if (k === 'letra') return nombreLetra(v);
    // Una palabra en mayúsculas puede sonar deletreada: a la voz se le da en minúsculas.
    return k === 'palabra' ? v.toLowerCase() : v;
  });
  return { texto, voz };
}

// ---------- Estado de la sesión (mientras la app está abierta) ----------

const usadas = new Map<Sit, Set<string>>();
const ultima = new Map<Sit, string>();
const ritmos = new Map<string, number>();
let broma: { tema: string; paso: number } | null = null;
let bromaElegida = false;
let rnd: () => number = Math.random;

/** Una de cada `n` veces (la tercera, la sexta…) toca gracia. Cada `clave` lleva su cuenta. */
export function tocaGracia(clave: string, n = 3): boolean {
  const k = (ritmos.get(clave) ?? 0) + 1;
  ritmos.set(clave, k % n);
  return k % n === 0;
}

function elige(sit: Sit, pool: FraseCat[]): FraseCat | null {
  if (!pool.length) return null;
  let u = usadas.get(sit);
  if (!u) usadas.set(sit, (u = new Set()));
  let libres = pool.filter((f) => !u!.has(f.frase));
  if (!libres.length) {
    for (const f of pool) u.delete(f.frase);
    libres = pool.length > 1 ? pool.filter((f) => f.frase !== ultima.get(sit)) : pool;
  }
  const f = libres[Math.floor(rnd() * libres.length)];
  u.add(f.frase);
  ultima.set(sit, f.frase);
  return f;
}

function pasoDeBroma(sit: Sit, d: Datos): Frase | null {
  if (sit === 'empieza' && !bromaElegida) {
    // Una sola broma por sesión: se elige al empezar la primera partida.
    bromaElegida = true;
    const b = CATALOGO.bromas[Math.floor(rnd() * CATALOGO.bromas.length)];
    if (b && BROMAS[b.tema] && cabe(b.frases[0], d)) {
      broma = { tema: b.tema, paso: 1 };
      return sustituye(b.frases[0], d);
    }
    return null;
  }
  if (!broma || broma.paso < 1 || broma.paso > 2) return null;
  const b = CATALOGO.bromas.find((x) => x.tema === broma!.tema);
  if (!b || BROMAS[b.tema][broma.paso] !== sit || !cabe(b.frases[broma.paso], d)) return null;
  return sustituye(b.frases[broma.paso++], d);
}

/**
 * La frase del repertorio para una situación, o `null` si ninguna encaja con los datos que hay.
 * `sinBroma`: no gastar aquí un paso de la broma recurrente (cuando la frase va a ir pegada a otra).
 */
export function frase(sit: Sit, d: Datos = {}, modo: Modo = 'frecuente', sinBroma = false): Frase | null {
  if (!sinBroma) {
    const b = pasoDeBroma(sit, d);
    if (b) return b;
  }
  const todas = (POR_ID.get(sit) ?? []).filter((f) => cabe(f.frase, d));
  const cortas = todas.filter((f) => f.longitud === 'corta');
  let pool: FraseCat[];
  if (modo === 'señalado') pool = todas.filter((f) => f.longitud === 'larga' || f.favorita);
  else if (modo === 'gracia') pool = cortas.filter((f) => f.tono !== 'neutro');
  else pool = cortas.filter((f) => f.tono === 'neutro');
  if (!pool.length) pool = cortas.length ? cortas : todas;
  const f = elige(sit, pool);
  return f ? sustituye(f.frase, d) : null;
}

/** Junta frases y avisos sueltos en una sola locución. */
export function junta(partes: (Frase | string | null | undefined | false)[]): Frase | null {
  const ps = partes.filter((p): p is Frase | string => !!p).map((p) => (typeof p === 'string' ? { texto: p, voz: p } : p));
  if (!ps.length) return null;
  const pega = (xs: string[]) => xs.map((x) => (/[.!?…]$/.test(x.trim()) ? x.trim() : `${x.trim()}.`)).join(' ');
  return { texto: pega(ps.map((p) => p.texto)), voz: pega(ps.map((p) => p.voz)) };
}

/** Solo para las pruebas: sesión nueva (montones, ritmo y broma) y, si se quiere, azar fijo. */
export function resetRelato(random: () => number = Math.random): void {
  usadas.clear();
  ultima.clear();
  ritmos.clear();
  broma = null;
  bromaElegida = false;
  rnd = random;
}
/** Solo para las pruebas: por dónde va la broma de la sesión. */
export function estadoBroma(): { tema: string; paso: number } | null {
  return broma ? { ...broma } : null;
}
