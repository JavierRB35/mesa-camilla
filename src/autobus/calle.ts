/**
 * Lo que solo hay en la ciudad: semáforos, pasos de cebra, peatones y ciclistas. A nadie se le atropella:
 * si el autobús se les echa encima, se apartan de un salto, protestan y cuesta tiempo y ánimo. Los coches
 * los lleva `trafico.ts`. Sin DOM: se prueba en `tests/autobus.test.ts`.
 */
import { ANCHO, type Autobus } from './fisica';
import { type EnCalle, PASO, type Ruta } from './ruta';

/** Un paso de cebra, con semáforo o sin él. */
export interface Paso {
  s: number;
  /** Sin semáforo no hay luz. */
  luz?: 'verde' | 'ambar' | 'rojo';
  /** Con semáforo: se queda en verde, está en rojo al llegar o cambia justo antes. */
  tipo?: EnCalle['tipo'];
  /** Segundos desde que el autobús está cerca. */
  t: number;
  /** Gente que va a cruzar, y si ya ha salido. */
  n: number;
  lado: 1 | -1;
  salen: boolean;
  /** El autobús ya lo ha pasado. */
  visto: boolean;
}
export interface Vecino {
  s: number;
  x: number;
  /** Velocidad de lado al cruzar; los ciclistas, por la calle. */
  va: number;
  bici: boolean;
  color: number;
  /** Paso por el que cruza. */
  de?: Paso;
  /** Segundos desde el salto, de dónde salió y dónde cae. */
  salto?: number;
  sale?: number;
  cae?: number;
}

export type Susto = 'peaton' | 'bici' | 'rojo';

/** Bordes de la calzada en la ciudad, donde esperan los que van a cruzar. */
const DERECHA = 9.6;
const IZQUIERDA = -6;
const ANDA = 2.5;
const PEDALEA = 4.6;
/** Lo que dura el salto, y lo que se tarda en poder asustar a otro. */
export const SALTO = 0.6;
const RESPIRO = 1.1;
/** Metros a los que cambia el semáforo que cambia justo antes, y lo que duran el ámbar y el rojo. */
const CAMBIA = 40;
const AMBAR = 1.4;
const ROJO = 4.2;
const LARGO = 5;

export class Calle {
  pasos: Paso[] = [];
  vecinos: Vecino[] = [];
  private sustos: Susto[] = [];
  private respiro = 0;

  constructor(private rnd: () => number) {}

  novedades(): Susto[] {
    return this.sustos.splice(0);
  }

  pon(x: EnCalle, ruta: Ruta): void {
    const s = x.i * PASO;
    if (x.que === 'semaforo' || x.que === 'paso') this.pasos.push({ s, tipo: x.tipo, luz: x.que === 'paso' ? undefined : x.tipo === 'rojo' ? 'rojo' : 'verde', t: 0, n: x.n, lado: x.lado, salen: false, visto: false });
    if (x.que === 'bici') this.vecinos.push({ s, x: x.lado > 0 ? ruta.bici(x.i) : 7.5, va: PEDALEA + this.rnd(), bici: true, color: Math.floor(this.rnd() * 6) });
  }
  desvia(s: number, metros: number): void {
    for (const o of [...this.pasos, ...this.vecinos]) if (o.s > s) o.s += metros;
  }

  /** Sitios en los que ahora mismo hay que parar: en rojo, o con gente cruzando. */
  cortes(): number[] {
    return this.pasos.filter((p) => p.luz === 'rojo' || p.luz === 'ambar' || (!p.luz && this.cruzan(p))).map((p) => p.s);
  }
  /** Lo que obliga a frenar ya, para avisar. */
  aviso(b: Autobus): 'rojo' | 'cruzan' | null {
    const p = this.pasos.find((o) => o.s - b.s > LARGO + 1 && o.s - b.s < 25 + b.v * 2);
    return !p ? null : p.luz === 'rojo' || p.luz === 'ambar' ? 'rojo' : !p.luz && this.cruzan(p) ? 'cruzan' : null;
  }
  private cruzan(p: Paso): boolean {
    return this.vecinos.some((v) => v.de === p && v.salto === undefined && v.x > -5 && v.x < 8.8);
  }

  avanza(b: Autobus, ruta: Ruta, dt: number): void {
    this.respiro = Math.max(0, this.respiro - dt);
    for (const p of this.pasos) this.cambia(p, b, dt);
    for (const v of this.vecinos) this.mueve(v, b, ruta, dt);
    this.pasos = this.pasos.filter((p) => p.s > b.s - 60);
    this.vecinos = this.vecinos.filter((v) => v.s > b.s - 40 && (v.bici ? ruta.zonaEn(v.s) === 'ciudad' : v.salto !== undefined || Math.abs(v.x - 1.8) < 9.5));
  }

  private cambia(p: Paso, b: Autobus, dt: number): void {
    const d = p.s - b.s;
    if (p.luz) {
      if (p.tipo === 'rojo' && p.luz === 'rojo' && d < 60) {
        p.t += dt;
        if (p.t > ROJO) p.luz = 'verde';
      }
      if (p.tipo === 'cambia' && (p.t || d < CAMBIA)) {
        p.t += dt;
        p.luz = p.t < AMBAR ? 'ambar' : p.t < AMBAR + ROJO ? 'rojo' : 'verde';
      }
      if (!p.visto && d < LARGO + 1.5) {
        p.visto = true;
        if (p.luz === 'rojo' && b.v > 3) this.sustos.push('rojo');
      }
    }
    // Salen a cruzar con tiempo para verlos: en rojo, o cuando se acerca el autobús.
    const sale = p.luz ? p.luz === 'rojo' && d < 75 : d < 62;
    if (p.salen || !sale || d < 14) return;
    p.salen = true;
    for (let j = 0; j < p.n; j++) {
      const lado = j % 2 ? (-p.lado as 1 | -1) : p.lado;
      this.vecinos.push({ s: p.s + 0.6 + ((j * 1.3) % 2.6), x: (lado > 0 ? DERECHA : IZQUIERDA) + lado * j * 0.8, va: -lado * (ANDA + this.rnd() * 0.5), bici: false, color: Math.floor(this.rnd() * 6), de: p });
    }
  }

  private mueve(v: Vecino, b: Autobus, ruta: Ruta, dt: number): void {
    if (v.salto !== undefined) {
      v.salto += dt;
      const t = Math.min(1, v.salto / SALTO);
      v.x = v.sale! + (v.cae! - v.sale!) * t;
      return;
    }
    const [ds, dx] = [v.s - b.s, v.x - b.x];
    if (ds > -LARGO && ds < LARGO + Math.max(1.6, b.v * 0.26) && Math.abs(dx) < ANCHO + 0.75 && b.v > 2.5) return this.salta(v, b, dx);
    if (v.bici) {
      const para = this.cortes().some((s) => s > v.s && s - v.s < 5);
      // Detrás del autobús parado, espera.
      const tapado = ds < 0 && ds > -LARGO - 3 && Math.abs(dx) < ANCHO + 0.7 && b.v < v.va;
      if (para || tapado) return;
      v.s += v.va * dt;
      if (v.x > 8.6) v.x += (ruta.bici(v.s / PASO) - v.x) * Math.min(1, dt * 1.5);
      return;
    }
    const x = v.x + v.va * dt;
    // No se mete contra el costado del autobús.
    if (Math.abs(ds) < LARGO + 0.8 && Math.abs(x - b.x) < ANCHO + 0.6 && Math.abs(x - b.x) < Math.abs(dx)) return;
    v.x = x;
  }

  private salta(v: Vecino, b: Autobus, dx: number): void {
    v.salto = 0;
    v.sale = v.x;
    const lado = Math.sign(dx) || -Math.sign(v.va) || 1;
    v.cae = b.x + lado * (ANCHO + 2.4);
    if (this.respiro) return;
    this.respiro = RESPIRO;
    b.v *= 0.6;
    this.sustos.push(v.bici ? 'bici' : 'peaton');
  }
}
