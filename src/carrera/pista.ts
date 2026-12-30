/**
 * Por dónde se corre: cinco tramos seguidos, cada uno acabado en un arco. Los circuitos son cuatro y cada
 * carrera cambia con la semilla: curvas, cestas y estorbos. Sin DOM: se prueba en `tests/carrera.test.ts`.
 */
import { azar } from '../autobus/azar';
import type { Punto } from '../autobus/carretera';

/** Metros entre un punto y el siguiente, medio ancho del asfalto y hasta dónde llega la cuneta. */
export const PASO = 4;
export const MEDIA = 8;
export const TOPE = 11;
export const TRAMOS = 5;
/** Puntos de cada tramo, recta de salida y lo que se ve pasada la meta. */
const LARGO = 118;
export const SALIDA = 16;
const COLA = 90;
/** Puntos llanos y rectos alrededor de cada arco: que se vea venir. */
const RECTA = 7;

export type Clave = 'feria' | 'nieve' | 'pueblo' | 'playa';
export type Estorbo = 'coche' | 'bola' | 'vaca' | 'pelota' | 'farol' | 'muneco' | 'paja' | 'castillo';
export interface Circuito {
  clave: Clave;
  titulo: string;
  dice: string;
  /** Radio de la curva más cerrada, y cuánto sube y baja. */
  radio: number;
  cuesta: number;
  /** Lo que va de lado a lado, y lo que está plantado en medio. */
  mueve: Estorbo;
  quieto: Estorbo;
  /** Lo que mancha el suelo. */
  mancha: 'resbala' | 'frena';
}
export const CIRCUITOS: readonly Circuito[] = [
  { clave: 'feria', titulo: 'La feria', dice: 'Farolillos, casetas y coches de choque sueltos.', radio: 74, cuesta: 0.4, mueve: 'coche', quieto: 'farol', mancha: 'frena' },
  { clave: 'nieve', titulo: 'El puerto nevado', dice: 'Placas de hielo y bolas de nieve cuesta abajo.', radio: 66, cuesta: 1.5, mueve: 'bola', quieto: 'muneco', mancha: 'resbala' },
  { clave: 'pueblo', titulo: 'El pueblo en fiestas', dice: 'Calles, vacas sueltas y balas de paja.', radio: 70, cuesta: 0.8, mueve: 'vaca', quieto: 'paja', mancha: 'frena' },
  { clave: 'playa', titulo: 'La playa', dice: 'Pelotas gigantes y castillos de arena.', radio: 80, cuesta: 0.3, mueve: 'pelota', quieto: 'castillo', mancha: 'resbala' },
];
export const circuito = (c: Clave): Circuito => CIRCUITOS.find((x) => x.clave === c)!;

/** Cesta con una sorpresa dentro. */
export interface Cesta {
  s: number;
  x: number;
  /** Segundo de carrera en que vuelve a estar. */
  vuelve: number;
}
export interface Traba {
  que: Estorbo;
  s: number;
  x: number;
  /** Lo que se mueve a cada lado, a qué ritmo y desde dónde. */
  va: number;
  ritmo: number;
  fase: number;
}
/** Trozo de suelo distinto: resbala, frena (arena, albero suelto) o da un empujón. */
export interface Mancha {
  que: 'resbala' | 'frena' | 'corre';
  s0: number;
  s1: number;
  x0: number;
  x1: number;
}

/** Camino de tierra por detrás de la valla, con su señal de prohibido: se corre más, pero no se puede. */
export interface Atajo {
  s0: number;
  s1: number;
  lado: number;
}
/** Medio ancho del atajo por dentro y por fuera, y lo que tarda la valla en volver a su sitio. */
export const ATAJO = { x0: 9.2, x1: 14, abre: 8, cierra: 14 };

export class Pista {
  readonly puntos: Punto[] = [];
  /** Metros a los que está el arco que cierra cada tramo; el último es la meta. */
  readonly arcos: number[] = [];
  readonly cestas: Cesta[] = [];
  readonly trabas: Traba[] = [];
  readonly manchas: Mancha[] = [];
  readonly atajos: Atajo[] = [];
  readonly circuito: Circuito;

  constructor(
    clave: Clave,
    readonly semilla = 1,
  ) {
    this.circuito = circuito(clave);
    const r = azar(semilla * 6007 + CIRCUITOS.indexOf(this.circuito) * 97 + 5);
    for (let n = 1; n <= TRAMOS; n++) this.arcos.push((SALIDA + n * LARGO) * PASO);
    this.traza(r);
    this.planta(r);
  }

  get meta(): number {
    return this.arcos[TRAMOS - 1];
  }
  /** Tramo en el que está el metro `s`, de 0 a 4. */
  tramoEn(s: number): number {
    const n = this.arcos.findIndex((a) => s < a);
    return n < 0 ? TRAMOS - 1 : n;
  }

  /** Curvas enlazadas: entran y salen poco a poco, y nunca se da la vuelta entera. */
  private traza(r: () => number): void {
    const { radio, cuesta } = this.circuito;
    const total = SALIDA + TRAMOS * LARGO + COLA;
    const ondas = [r() * 7, r() * 7, r() * 7];
    const altura = (s: number) => cuesta * (5 * Math.sin(s / 105 + ondas[0]) + 2.2 * Math.sin(s / 47 + ondas[1]) + 1.1 * Math.sin(s / 29 + ondas[2])) - (cuesta > 1 ? 0.045 * s : 0);
    const cambio = PASO / 36 / radio;
    let [x, z, rumbo, k, meta, quedan, lado] = [0, 0, 0, 0, 0, 0, r() < 0.5 ? -1 : 1];
    const recto = (i: number) => i < SALIDA + 4 || this.arcos.some((a) => Math.abs(a / PASO - i) < RECTA) || i > this.meta / PASO;
    for (let i = 0; i < total; i++) {
      this.puntos.push({ x, y: altura(i * PASO), z, rumbo, k });
      if (quedan-- <= 0) {
        if (meta) [meta, quedan] = [0, 2 + Math.floor(r() * 7)];
        else {
          lado = Math.abs(rumbo) > 0.8 ? -Math.sign(rumbo) : r() < 0.72 ? -lado : lado;
          const cerca = radio * (1 + 1.1 * r() ** 1.6);
          meta = lado / cerca;
          quedan = Math.round(((0.45 + r() * 0.75) * cerca) / PASO) + 4;
        }
      }
      // Se mira unos puntos más allá: al arco se llega ya recto.
      const quiere = recto(i) || recto(i + 6) ? 0 : meta;
      const nueva = k + Math.min(cambio, Math.max(-cambio, quiere - k));
      const gira = ((k + nueva) / 2) * PASO;
      x += Math.sin(rumbo + gira / 2) * PASO;
      z -= Math.cos(rumbo + gira / 2) * PASO;
      rumbo += gira;
      k = nueva;
    }
  }

  /** En cada tramo: dos filas de cestas, estorbos entre medias y alguna mancha. Cada vez más. */
  private planta(r: () => number): void {
    const { mueve, quieto, mancha } = this.circuito;
    for (let n = 0; n < TRAMOS; n++) {
      const [a, largo] = [(SALIDA + n * LARGO) * PASO, LARGO * PASO];
      const en = (t: number) => a + largo * t;
      for (const t of [0.14 + r() * 0.04, 0.6 + r() * 0.05]) {
        const corre = (r() - 0.5) * 2;
        for (const x of [-5.4, -1.8, 1.8, 5.4]) this.cestas.push({ s: en(t), x: x + corre, vuelve: 0 });
      }
      // Lo que se mueve: uno en el primer tramo, y hasta tres en el último.
      const cuantos = 1 + Math.ceil(n / 2);
      for (let j = 0; j < cuantos; j++) this.trabas.push({ que: mueve, s: en(0.26 + (0.26 * (j + 0.5)) / cuantos), x: 0, va: 5.6, ritmo: (0.75 + r() * 0.35) * (r() < 0.5 ? -1 : 1), fase: r() * 7 });
      // Lo que está quieto: una fila que deja sitio por un lado.
      const hueco = r() < 0.5 ? -1 : 1;
      const s = en(0.7 + r() * 0.03);
      for (let j = 0; j < 2 + (n > 2 ? 1 : 0); j++) this.trabas.push({ que: quieto, s: s + j * 2.5, x: -hueco * (6 - j * 3.1), va: 0, ritmo: 0, fase: r() * 7 });
      // El suelo distinto, a un lado; por el otro, el empujón.
      const l = r() < 0.5 ? -1 : 1;
      const m = en(0.82 + r() * 0.04);
      this.manchas.push({ que: mancha, s0: m, s1: m + 16, ...(l > 0 ? { x0: 0.6, x1: 7 } : { x0: -7, x1: -0.6 }) });
      const e = en(0.5 + r() * 0.05);
      const x = (r() - 0.5) * 9;
      this.manchas.push({ que: 'corre', s0: e, s1: e + 7, x0: x - 1.6, x1: x + 1.6 });
    }
    // Los atajos, al lado de lo que va y viene: tres por carrera.
    const sin = [Math.floor(r() * TRAMOS), Math.floor(r() * (TRAMOS - 1))];
    if (sin[1] >= sin[0]) sin[1]++;
    for (let n = 0; n < TRAMOS; n++) {
      if (sin.includes(n)) continue;
      const s0 = PASO * Math.round(SALIDA + LARGO * (n + 0.27 + r() * 0.05));
      this.atajos.push({ s0, s1: s0 + 64, lado: r() < 0.5 ? -1 : 1 });
    }
    this.cestas.sort((p, q) => p.s - q.s);
    this.trabas.sort((p, q) => p.s - q.s);
    this.manchas.sort((p, q) => p.s0 - q.s0);
  }

  punto(i: number): Punto {
    return this.puntos[Math.min(this.puntos.length - 1, Math.max(0, i))];
  }
  /** Punto a `s` metros de la salida. */
  en(s: number): Punto {
    const i = Math.floor(s / PASO);
    const t = s / PASO - i;
    const [a, b] = [this.punto(i), this.punto(i + 1)];
    const m = (p: number, q: number) => p + (q - p) * t;
    return { x: m(a.x, b.x), y: m(a.y, b.y), z: m(a.z, b.z), rumbo: m(a.rumbo, b.rumbo), k: m(a.k, b.k) };
  }
  /** El atajo que hay a la altura de `s` por ese lado, contando por donde se entra y por donde se sale. */
  atajoEn(s: number, lado: number): Atajo | undefined {
    return this.atajos.find((a) => a.lado === lado && s > a.s0 - ATAJO.abre && s < a.s1 + ATAJO.cierra);
  }
  /** Hasta dónde se puede llegar por ese lado. */
  tope(s: number, lado: number): number {
    const a = this.atajoEn(s, lado);
    return a ? ATAJO.x1 - (ATAJO.x1 - TOPE) * Math.max(0, (s - a.s1) / ATAJO.cierra) : TOPE;
  }
  manchaEn(s: number, x: number): Mancha | undefined {
    return this.manchas.find((m) => s > m.s0 && s < m.s1 && x > m.x0 && x < m.x1);
  }
}
/** Dónde está ahora lo que va de lado a lado. */
export const trabaEn = (t: Traba, reloj: number): number => t.x + t.va * Math.sin(reloj * t.ritmo + t.fase);
