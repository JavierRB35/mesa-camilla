/**
 * Por dónde se va de verdad. Al acercarse a un cruce hay dos carreteras abiertas; se elige con el
 * volante, y la otra se olvida un poco después. Sin DOM: se prueba en `tests/autobus.test.ts`.
 */
import { Carretera } from './carretera';
import type { Autobus } from './fisica';
import { ABRE, type Cruce, PASO, type Ruta } from './ruta';

/** Una carretera y desde qué punto hay que dibujarla: lo de antes es de las dos. */
export interface Rama {
  c: Carretera;
  desde: number;
}

/** Desde aquí se prepara el otro lado: aún no se ve. */
const LEJOS = 540;
/** Con los dos caminos así de separados ya no se cambia de uno a otro. */
const ELEGIDO = 9.5;
/** Metros que se sigue dibujando el que no se ha elegido. */
const SE_VE = 230;

export class Camino {
  /** Carretera por la que va el autobús. */
  c: Carretera;
  /** La de la ruta buena mientras no se elige; después, la elegida. Es donde están las cosas y la gente. */
  buena: Carretera;
  private otra: Carretera | null = null;
  private atras: { c: Carretera; s: number } | null = null;
  /** Punto en el que se abrió la que se lleva. */
  private desde = 0;
  private n = 0;

  constructor(public ruta: Ruta) {
    this.c = this.buena = new Carretera(ruta);
  }

  /** El cruce que viene, y los metros que faltan. */
  viene(b: Autobus): { q: Cruce; d: number } | null {
    const q = this.ruta.cruces[this.n];
    return q ? { q, d: q.i * PASO - b.s } : null;
  }

  /**
   * Cambia de lado si hace falta. Con `sola` (mucha ayuda) se decide al llegar: hacia donde se gire, y
   * si no se gira, por la derecha. Dice «bien» o «rodeo» cuando ya está elegido.
   */
  avanza(b: Autobus, sola = false): 'bien' | 'rodeo' | null {
    if (this.atras && b.s > this.atras.s) this.atras = null;
    this.c.olvida(b.s - 60);
    const v = this.viene(b);
    if (!v || v.d > LEJOS) return null;
    const { q, d } = v;
    this.otra ??= this.buena.rama(this.ruta.rodeo(this.n), q.i);
    if (d > 0) return null;
    const p = this.c.en(b.s);
    const [x, z] = [p.x + Math.cos(p.rumbo) * b.x, p.z + Math.sin(p.rumbo) * b.x];
    const o = this.c.punto(q.i);
    const aparte = (x - o.x) * Math.cos(o.rumbo) + (z - o.z) * Math.sin(o.rumbo);
    const quiere = sola ? (b.giro < -0.12 ? -1 : 1) : Math.sign(aparte) || 1;
    const lado = this.c.ruta.cruces[this.n].lado;
    if (quiere !== lado) {
      const nueva = this.c === this.buena ? this.otra : this.buena;
      const t = nueva.proyecta(x, z, b.s);
      b.h += p.rumbo - nueva.en(t.s).rumbo;
      b.s = Math.max(q.i * PASO, t.s);
      b.x = t.x;
      this.c = nueva;
    }
    if (!sola && (this.c.mitad(Math.floor(b.s / PASO))?.d ?? 99) < ELEGIDO) return null;
    const bien = this.c === this.buena;
    this.atras = { c: bien ? this.otra : this.buena, s: q.i * PASO + SE_VE };
    // Lo de antes del cruce es de la carretera que ya se dibujaba; en la nueva empieza en el cruce.
    if (!bien) this.desde = q.i;
    this.ruta = this.c.ruta;
    this.buena = this.c;
    this.otra = null;
    this.n++;
    return bien ? 'bien' : 'rodeo';
  }

  /** Desde qué metro y cuánto se alarga la ruta en el cruce que se acaba de pasar. */
  get rodeo(): { s: number; metros: number; hasta: number } {
    const q = this.ruta.cruces[this.n - 1];
    return { s: q.i * PASO + 20, metros: q.puntos * PASO, hasta: (q.i + ABRE + q.puntos) * PASO };
  }

  /** Lo que hay que dibujar, primero lo que se lleva delante. */
  ramas(): Rama[] {
    const q = this.ruta.cruces[this.n];
    const l: Rama[] = [];
    const pon = (c: Carretera) => l.push({ c, desde: c === this.buena ? this.desde : (q?.i ?? 0) });
    pon(this.c);
    if (this.otra) pon(this.c === this.buena ? this.otra : this.buena);
    if (this.atras) {
      const p = this.ruta.cruces[this.n - 1];
      // Si se dejó la de siempre, conserva lo de antes del cruce; si no, solo su lado.
      l.push({ c: this.atras.c, desde: this.desde === p.i ? 0 : p.i });
    }
    return l;
  }
}
