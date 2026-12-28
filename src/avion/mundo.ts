/**
 * El mundo de un viaje: una franja de tierra y mar de ciudad en ciudad, siempre la misma con la misma
 * semilla. Aquí está el terreno, por dónde va la ruta, los aros del GPS y lo que no se puede atravesar.
 * El dibujo, por trozos, en `trozos.ts`.
 */
import { azar } from '../autobus/azar';
import { type Color, hex, mezcla, NIEVE, ROCA } from '../autobus/formas';
import { camino, CIUDAD, type Ciudad, CIUDADES, LLANO, type Paisaje, PISTA, type Sitio } from './ciudades';
import { casual, monte, ondas, suave } from './ruido';

/** Metros de una pista a la siguiente. */
export const TRAMO = 5800;
/** Donde empieza la bajada, contando desde el centro de la pista, y su altura. */
export const BAJADA = 1950;
export const ALTO_BAJADA = 150;
/** Dónde se reparten los dos sucesos de cada tramo. */
export const SUCESOS: readonly number[] = [1450, 2650];
/** Lo que se puede uno alejar de la ruta, en crucero. */
export const ANCHO = 430;
export const SUELO_PISTA = 3.1;

export interface Aro {
  s: number;
  x: number;
  y: number;
  r: number;
  /** Los de la bajada son verdes. */
  final: boolean;
}
export interface Monolito extends Sitio {
  s: number;
  ciudad: number;
}
export interface Isla {
  s: number;
  x: number;
}

const TIERRA: Record<Paisaje, readonly Color[]> = {
  mar: [hex('#86b05a'), hex('#79a552'), hex('#93b866')],
  islas: [hex('#6fb35a'), hex('#5fa64f'), hex('#85bf66')],
  hielo: [hex('#eef4f8'), hex('#e2ecf3'), hex('#f7fafc')],
  // Trigo, olivar, viña, barbecho y prado: una colcha de retales.
  campo: [hex('#dcb95e'), hex('#a9b45a'), hex('#8fae55'), hex('#c98e5a'), hex('#c7c46a'), hex('#7fa24c'), hex('#e3c878')],
  alpes: [hex('#7fa85a'), hex('#739c52'), hex('#8ab264')],
  desierto: [hex('#e2b56f'), hex('#dbab63'), hex('#e8c07c')],
  selva: [hex('#4f8f45'), hex('#458240'), hex('#5b9b4c')],
};
const ARENA = hex('#ecd9a4');
const TURQUESA = hex('#63c9c6');
const HONDO: Record<Paisaje, number> = { mar: -14, islas: -14, hielo: -14, campo: 9, alpes: 12, desierto: 8, selva: 6 };

export class Mundo {
  readonly ciudades: Ciudad[];
  readonly largo: number;
  readonly aros: Aro[] = [];
  readonly sitios: Monolito[] = [];
  private serpea: number[];

  constructor(
    readonly semilla: number,
    readonly viaje: readonly string[],
  ) {
    this.ciudades = viaje.map((c) => CIUDADES[c]);
    this.largo = TRAMO * (viaje.length - 1);
    const q = azar(semilla * 7 + 3);
    this.serpea = Array.from({ length: 12 }, () => q() * 2 - 1);
    this.ciudades.forEach((c, k) => {
      for (const o of c.sitios) {
        // De donde se sale no se ve lo de antes de la pista; adonde se llega, sí lo de después.
        if (!k && o.t < 0) continue;
        this.sitios.push({ ...o, s: k * TRAMO + o.t, ciudad: k });
      }
    });
    for (let k = 1; k < viaje.length; k++) this.ponAros(k);
  }

  /** Centro de la pista `k`. */
  pista(k: number): number {
    return k * TRAMO;
  }
  /** Ciudad más cercana y metros hasta su pista. */
  cerca(s: number): { k: number; t: number } {
    const k = Math.min(this.ciudades.length - 1, Math.max(0, Math.round(s / TRAMO)));
    return { k, t: s - k * TRAMO };
  }

  /** Por dónde va la ruta: recta en las ciudades y serpenteando entre medias. */
  ruta(s: number): { x: number; rumbo: number } {
    const f = (v: number) => {
      const k = Math.floor(v / TRAMO);
      if (v < 0 || v > this.largo) return 0;
      const t = v - k * TRAMO;
      const w = suave(1000, 1900, t) * (1 - suave(TRAMO - 2500, TRAMO - 1800, t));
      const [a, b] = [this.serpea[(k * 2) % 12], this.serpea[(k * 2 + 1) % 12]];
      return w * (Math.sin(t / 560 + a * 3) * 120 + Math.sin(t / 310 + b * 3) * 45);
    };
    const x = f(s);
    return { x, rumbo: Math.atan2(f(s + 60) - x, 60) };
  }
  /** Altura a la que conviene ir. */
  altura(s: number): number {
    const { k, t } = this.cerca(s);
    if (k && t < 0 && t > -BAJADA) return Math.max(5, ALTO_BAJADA * suaveRecta(-(PISTA.largo - 130), -BAJADA, t));
    const sube = t > 0 ? suaveRecta(-60, 1250, t) : 1;
    const crucero = 158 + Math.sin(s / 700 + this.serpea[4] * 3) * 26;
    // Por encima de lo que haya debajo.
    const x = this.ruta(s).x;
    let debajo = 0;
    for (const d of [-160, 0, 160]) debajo = Math.max(debajo, this.alto(x, s + d));
    return Math.max(crucero, debajo + 85) * sube;
  }
  private ponAros(k: number): void {
    const p = this.pista(k);
    for (let t = 760; t < TRAMO - BAJADA - 60; t += 460) {
      const s = p - TRAMO + t;
      this.aros.push({ s, x: this.ruta(s).x, y: this.altura(s), r: 27, final: false });
    }
    for (const t of [-1830, -1480, -1150, -850, -620]) this.aros.push({ s: p + t, x: 0, y: this.altura(p + t), r: 22, final: true });
  }

  /** Qué paisaje hay en `s`, el siguiente y cuánto pesa este último. */
  paisaje(s: number): readonly [Paisaje, Paisaje, number] {
    const k = Math.min(this.ciudades.length - 2, Math.max(0, Math.floor(s / TRAMO)));
    const [a, b] = camino(this.viaje[k], this.viaje[k + 1]);
    return [a, b, suave(TRAMO * 0.43, TRAMO * 0.56, s - k * TRAMO)];
  }
  private crudo(p: Paisaje, x: number, s: number): number {
    const e = this.semilla % 977;
    switch (p) {
      case 'mar':
      case 'islas': {
        const g = monte(x / 420 + e, s / 420, 1) - (p === 'mar' ? 0.66 : 0.56);
        return g > 0 ? 1 + g * 420 : Math.max(-14, g * 160);
      }
      case 'hielo':
        return -14;
      case 'campo':
        return 9 + monte(x / 520 + e, s / 520, 2) * 34;
      case 'alpes': {
        // Un valle por donde pasa la ruta y picos a los lados.
        const d = Math.abs(x - this.ruta(s).x);
        const pico = (1 - Math.abs(ondas(x / 330 + e, s / 300, 3) * 2 - 1)) * 0.65 + (1 - Math.abs(ondas(x / 150, s / 140 + e, 4) * 2 - 1)) * 0.35;
        return 12 + pico * pico * (70 + 330 * suave(90, 520, d));
      }
      case 'desierto': {
        const mesa = suave(0.66, 0.7, ondas(x / 380 + e, s / 340, 6)) * suave(150, 260, Math.abs(x - this.ruta(s).x));
        return 8 + (1 - Math.abs(Math.sin((x * 0.5 + s + monte(x / 330, s / 330, 5) * 460) / 130))) * 30 + mesa * 105;
      }
      case 'selva': {
        const rio = Math.abs(x - this.ruta(s).x - Math.sin(s / 330) * 130);
        return Math.min(8 + monte(x / 300 + e, s / 300, 7) * 92 * suave(40, 240, rio), -9 + suave(38, 78, rio) * 200);
      }
    }
  }
  /** Altura del terreno; por debajo de cero, agua. */
  alto(x: number, s: number): number {
    const { k, t } = this.cerca(s);
    const c = this.ciudades[k];
    const at = Math.abs(t);
    let y: number;
    const dentro = 1 - suave(CIUDAD - 260, CIUDAD + 160, at);
    if (dentro >= 1) y = c.suelo(x, t);
    else {
      const [a, b, w] = this.paisaje(s);
      const fuera = w <= 0 ? this.crudo(a, x, s) : w >= 1 ? this.crudo(b, x, s) : this.crudo(a, x, s) * (1 - w) + this.crudo(b, x, s) * w;
      y = dentro <= 0 ? fuera : c.suelo(x, t) * dentro + fuera * (1 - dentro);
    }
    // El llano del aeropuerto, aunque sea ganado al mar.
    const w = (1 - suave(LLANO.x, LLANO.x + 60, Math.abs(x))) * (1 - suave(LLANO.t, LLANO.t + 90, at));
    return y * (1 - w) + 3 * w;
  }
  /** De qué color es el suelo ahí. `pend`, lo empinado que está (0 a 1). */
  color(x: number, s: number, y: number, pend: number): Color {
    const { k, t } = this.cerca(s);
    const c = this.ciudades[k];
    const n = casual(Math.round(x / 40), Math.round(s / 40), 5);
    if (Math.abs(x) < LLANO.x && Math.abs(t) < LLANO.t) return n < 0.5 ? hex('#8fae5a') : hex('#87a653');
    if (Math.abs(t) < CIUDAD - 120) {
      // Arena solo a la orilla: el llano de la pista, tierra adentro, también está bajo.
      if (y < 3.6 && (c.suelo(x, t) < 3.6 || Math.abs(x) > LLANO.x + 80 || Math.abs(t) > LLANO.t + 110)) return ARENA;
      if (c.parque(x, t)) return n < 0.5 ? hex('#7fab55') : hex('#74a04d');
      if (y > 26) return TIERRA.selva[Math.floor(n * 3)];
      return c.tierra[n < 0.5 ? 0 : 1];
    }
    const [a, b, w] = this.paisaje(s);
    const p = n * 0.5 + 0.25 < w ? b : a;
    if (p === 'campo') {
      // Bancales de tres por dos cuadros.
      const f = casual(Math.floor(x / 120 + Math.floor(s / 160) * 0.37), Math.floor(s / 160), 11);
      return y > 34 && f < 0.35 ? TIERRA.selva[0] : mezcla(TIERRA.campo[Math.floor(f * 7)], TIERRA.campo[1], n * 0.12);
    }
    const tono = TIERRA[p][Math.floor(n * 3)];
    if (p === 'mar' || p === 'islas') return y < 1.2 ? TURQUESA : y < 7 ? ARENA : pend > 0.5 ? ROCA[0] : tono;
    if (p === 'alpes') return y > 165 + n * 45 ? NIEVE : pend > 0.55 || y > 130 ? mezcla(ROCA[n < 0.5 ? 0 : 1], tono, y > 130 ? 0.1 : 0.3) : tono;
    if (p === 'desierto') return pend > 0.7 ? hex('#c17a4a') : y > 90 ? hex('#d1945c') : tono;
    if (p === 'selva') return pend > 0.75 ? mezcla(ROCA[0], tono, 0.4) : y < 2.5 ? ARENA : tono;
    return tono;
  }
  hondo(p: Paisaje): number {
    return HONDO[p];
  }

  /**
   * El monumento o el edificio que estorba en ese sitio: hacia dónde aparta y lo alto que es. A nada se choca
   * de verdad: el avión rebota en el aire que tiene alrededor.
   */
  estorbo(x: number, y: number, s: number): Monolito | null {
    for (const o of this.sitios) {
      const g = o.g ?? 1;
      if (o.r && y < o.h * g + 8 && Math.abs(o.s - s) < o.r * g + 22 && Math.hypot(o.x - x, o.s - s) < o.r * g + 18) return o;
    }
    return null;
  }
  /** Lo más alto que hay justo debajo: terreno, agua o tejados. */
  techo(x: number, s: number): number {
    const y = Math.max(0, this.alto(x, s));
    const { k, t } = this.cerca(s);
    if (Math.abs(t) > CIUDAD - 200 || (Math.abs(x) < LLANO.x + 40 && Math.abs(t) < LLANO.t + 60) || y < 2.6) return y;
    const c = this.ciudades[k];
    return c.parque(x, t) || y > 60 ? y : y + this.edificio(k, Math.floor(x / 95), Math.floor(t / 95));
  }
  /** Altura de la manzana `i`, `j` de la ciudad `k`. */
  edificio(k: number, i: number, j: number): number {
    const c = this.ciudades[k];
    const [x, t] = [(i + 0.5) * 95, (j + 0.5) * 95];
    const alto = c.casas(x, t, casual(i, j, 17 + k));
    // Al bajar hacia la pista, nada alto debajo.
    const d = Math.abs(x);
    const tope = d < 210 ? Math.max(9, Math.min(60, (Math.abs(t) - 640) * 0.045 + 10 + Math.max(0, d - 90) * 0.25)) : 1e3;
    return Math.min(alto, tope);
  }
  /** Donde pega Benidorm: a un lado de la ruta, a baja altura. */
  apeadero(s: number, lado: number): Isla {
    return { s, x: this.ruta(s).x + lado * 215 };
  }
}
const suaveRecta = (a: number, b: number, v: number): number => Math.min(1, Math.max(0, (v - a) / (b - a)));
