/**
 * Carretera sin fin: se inventa por delante y se olvida por detrás. Siempre la misma para la misma
 * ruta. Sin DOM: se prueba en `tests/autobus.test.ts`.
 */
import { azar } from './azar';
import { PASO, Ruta } from './ruta';

export { PASO };

export interface Punto {
  x: number;
  y: number;
  z: number;
  /** Rumbo (0 mira hacia −z; positivo, a la derecha). */
  rumbo: number;
  /** Curvatura (1 / radio; positiva, a la derecha). */
  k: number;
}

/** La curva más cerrada. */
export const RADIO = 62;

export class Carretera {
  /** Número del primer punto que se recuerda. */
  desde = 0;
  private puntos: Punto[] = [{ x: 0, y: 0, z: 0, rumbo: 0, k: 0 }];
  private rnd: () => number;
  /** Curvatura a la que tiende el tramo y puntos que le quedan. */
  private meta = 0;
  private quedan = 25;

  constructor(readonly ruta = new Ruta()) {
    this.rnd = azar(ruta.semilla);
  }

  /** Punto número `i` (cada PASO metros). */
  punto(i: number): Punto {
    while (i >= this.desde + this.puntos.length) this.alarga();
    return this.puntos[Math.max(0, i - this.desde)];
  }

  /** Punto a `s` metros del principio. */
  en(s: number): Punto {
    const i = Math.max(0, Math.floor(s / PASO));
    const t = Math.max(0, s / PASO - i);
    const a = this.punto(i);
    const b = this.punto(i + 1);
    const m = (p: number, q: number) => p + (q - p) * t;
    return { x: m(a.x, b.x), y: m(a.y, b.y), z: m(a.z, b.z), rumbo: m(a.rumbo, b.rumbo), k: m(a.k, b.k) };
  }

  olvida(s: number): void {
    const n = Math.floor(s / PASO) - this.desde;
    if (n < 50) return;
    this.puntos.splice(0, n);
    this.desde += n;
  }

  private alarga(): void {
    const a = this.puntos[this.puntos.length - 1];
    if (this.quedan-- <= 0) this.tramo(a.rumbo);
    // La curva entra y sale poco a poco, como en las de verdad.
    const cambio = (1 / RADIO) * (PASO / 44);
    // Se endereza un poco antes de llegar a las casas, al túnel o al atasco.
    const i0 = this.desde + this.puntos.length;
    const tope = Math.min(1 / RADIO, this.ruta.curva(i0), this.ruta.curva(i0 + 12));
    const meta = Math.min(tope, Math.max(-tope, this.meta));
    const k = a.k + Math.min(cambio, Math.max(-cambio, meta - a.k));
    const rumbo = a.rumbo + ((a.k + k) / 2) * PASO;
    const medio = (a.rumbo + rumbo) / 2;
    const i = this.desde + this.puntos.length;
    this.puntos.push({ x: a.x + Math.sin(medio) * PASO, y: this.ruta.altura(i * PASO), z: a.z - Math.cos(medio) * PASO, rumbo, k });
  }

  private tramo(rumbo: number): void {
    const r = this.rnd;
    if (this.meta !== 0 && r() < 0.6) {
      this.meta = 0;
      this.quedan = Math.round(10 + r() * 22);
      return;
    }
    // Que no se dé la vuelta: si ya mira muy a un lado, la curva vuelve al otro.
    const lado = Math.abs(rumbo) > 0.7 ? -Math.sign(rumbo) : this.meta ? -Math.sign(this.meta) : r() < 0.5 ? -1 : 1;
    const radio = RADIO + r() ** 1.5 * 120;
    this.meta = lado / radio;
    this.quedan = Math.round(((0.5 + r() * 0.7) * radio) / PASO) + 6;
  }
}
