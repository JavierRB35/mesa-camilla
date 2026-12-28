/**
 * Carretera sin fin: se inventa por delante y se olvida por detrás. Siempre la misma para la misma
 * ruta. Sin DOM: se prueba en `tests/autobus.test.ts`.
 */
import { azar } from './azar';
import { ABRE, PASO, Ruta, VUELTA } from './ruta';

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
/** En un cruce, cada lado se abre con este radio durante estos puntos. */
const RADIO_CRUCE = 95;
const GIRA = 15;
let creadas = 0;

export class Carretera {
  /** Número del primer punto que se recuerda. */
  desde = 0;
  private puntos: Punto[] = [{ x: 0, y: 0, z: 0, rumbo: 0, k: 0 }];
  private rnd: () => number;
  /** Curvatura a la que tiende el tramo y puntos que le quedan. */
  private meta = 0;
  private quedan = 25;
  /** Rumbo general: cada cruce lo cambia. */
  private hacia = 0;
  /** Por dónde se entra en cada rotonda: lo que hay al otro lado es lo mismo, visto en ese espejo. */
  private ejes = new Map<number, Punto>();
  readonly id = creadas++;

  constructor(readonly ruta = new Ruta()) {
    this.rnd = azar(ruta.semilla);
  }

  /** Otra carretera igual a esta hasta el punto `i`; desde ahí, por donde diga `ruta`. */
  rama(ruta: Ruta, i: number): Carretera {
    const c = new Carretera(ruta);
    this.punto(i);
    c.desde = this.desde;
    c.ejes = new Map(this.ejes);
    c.puntos = this.puntos.slice(0, i - this.desde + 1);
    c.rnd = azar(ruta.semilla * 53 + i);
    c.quedan = 0;
    return c;
  }

  /**
   * Pasado un cruce, hasta dónde llega el suelo de este lado: la línea del medio entre los dos caminos.
   * Los dos se abren igual, así que el suelo de uno y el del otro se tocan justo ahí.
   */
  mitad(i: number): { lado: number; d: number } | null {
    const eje = this.eje(i);
    if (eje) {
      // En una rotonda, hasta el centro de la isla; desde allí es la otra media vuelta.
      const p = this.punto(i);
      const aparte = (p.x - eje.x) * Math.cos(eje.rumbo) + (p.z - eje.z) * Math.sin(eje.rumbo);
      return { lado: -1, d: Math.max(0, aparte) / Math.max(0.2, Math.cos(p.rumbo - eje.rumbo)) };
    }
    const q = this.ruta.cruceEn(i);
    if (!q || i < q.i) return null;
    const [o, p] = [this.punto(q.i), this.punto(i)];
    const aparte = Math.abs((p.x - o.x) * Math.cos(o.rumbo) + (p.z - o.z) * Math.sin(o.rumbo));
    return { lado: -q.lado, d: aparte / Math.max(0.2, Math.cos(p.rumbo - o.rumbo)) };
  }

  /** Si el punto `i` está en una rotonda, por dónde se entra en ella. */
  eje(i: number): Punto | undefined {
    const q = this.ruta.rotonda(i);
    if (!q) return undefined;
    this.punto(q.i);
    return this.ejes.get(q.i);
  }
  /** Un sitio, visto en el espejo de la rotonda. */
  espejo(eje: Punto, x: number, z: number): [number, number] {
    const [c, s] = [Math.cos(eje.rumbo), Math.sin(eje.rumbo)];
    const w = 2 * ((x - eje.x) * c + (z - eje.z) * s);
    return [x - w * c, z - w * s];
  }
  /** Por dónde va quien viene de frente: en una rotonda, por el otro lado de la isla. */
  frente(s: number): Punto {
    const p = this.en(s);
    const eje = this.eje(Math.ceil(s / PASO));
    if (!eje) return p;
    const [x, z] = this.espejo(eje, p.x, p.z);
    return { ...p, x, z, rumbo: 2 * eje.rumbo - p.rumbo, k: -p.k };
  }

  /** Avance y separación del centro de un sitio cercano al metro `s`. */
  proyecta(x: number, z: number, s: number): { s: number; x: number } {
    for (let v = 0; v < 4; v++) {
      const p = this.en(s);
      s += (x - p.x) * Math.sin(p.rumbo) - (z - p.z) * Math.cos(p.rumbo);
    }
    const p = this.en(s);
    return { s, x: (x - p.x) * Math.cos(p.rumbo) + (z - p.z) * Math.sin(p.rumbo) };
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
    const q = this.ruta.cruces.find((c) => i0 > c.i && i0 <= c.i + ABRE);
    const meta = q ? (i0 - q.i <= GIRA ? q.lado / RADIO_CRUCE : 0) : this.ruta.rotonda(i0, 9) ? 0 : Math.min(tope, Math.max(-tope, this.meta));
    const gira = this.ruta.rotonda(i0);
    const k = gira ? VUELTA[i0 - gira.i - 1] : a.k + Math.min(cambio, Math.max(-cambio, meta - a.k));
    const rumbo = a.rumbo + ((a.k + k) / 2) * PASO;
    const medio = (a.rumbo + rumbo) / 2;
    const i = this.desde + this.puntos.length;
    this.puntos.push({ x: a.x + Math.sin(medio) * PASO, y: this.ruta.altura(i * PASO), z: a.z - Math.cos(medio) * PASO, rumbo, k });
    if (this.ruta.rotondas.some((x) => x.i === i)) this.ejes.set(i, this.puntos[this.puntos.length - 1]);
    if (q && i === q.i + ABRE) {
      this.hacia = rumbo;
      this.meta = 0;
      this.quedan = 0;
    }
  }

  private tramo(rumbo: number): void {
    const r = this.rnd;
    // Subiendo al volcán, curva y contracurva.
    const vueltas = this.ruta.volcan(this.desde + this.puntos.length + 8) > 0.3;
    if (this.meta !== 0 && r() < (vueltas ? 0.15 : 0.6)) {
      this.meta = 0;
      this.quedan = Math.round(vueltas ? 4 : 10 + r() * 22);
      return;
    }
    // Que no se dé la vuelta: si ya mira muy a un lado, la curva vuelve al otro.
    const de = rumbo - this.hacia;
    const lado = Math.abs(de) > (vueltas ? 0.25 : 0.7) ? -Math.sign(de) : this.meta ? -Math.sign(this.meta) : r() < 0.5 ? -1 : 1;
    const radio = RADIO + r() ** 1.5 * (vueltas ? 25 : 120);
    this.meta = lado / radio;
    this.quedan = Math.round(((vueltas ? 0.4 + r() * 0.25 : 0.5 + r() * 0.7) * radio) / PASO) + 6;
  }
}
