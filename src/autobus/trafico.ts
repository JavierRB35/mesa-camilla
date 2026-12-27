/**
 * Lo que se mueve por la carretera además del autobús: coches de frente, un atasco detrás de un tractor
 * y vacas que cruzan. Nada hace daño: el autobús frena solo si tiene algo delante, y un roce lo aparta.
 * Sin DOM: se prueba en `tests/autobus.test.ts`.
 */
import { azar, PASO } from './carretera';
import { ANCHO, type Autobus, CARRIL } from './fisica';
import { tramo } from './ruta';

export interface Cosa {
  tipo: 'coche' | 'tractor' | 'vaca';
  s: number;
  x: number;
  /** Velocidad por la carretera (negativa, de frente). Las vacas van de lado: positiva, a la derecha. */
  v: number;
  largo: number;
  ancho: number;
  /** Color del coche o pelaje de la vaca. */
  color: number;
  /** Tramo que la puso. */
  de: number;
  /** Lado al que se aparta un coche rozado o el tractor. */
  aparta?: number;
  /** Vaca que está dejando pasar al autobús. */
  cede?: boolean;
}

/** Medio largo del autobús. */
const MORRO = 5;
/** De lejos no se ve nada: ahí aparecen las cosas. */
export const VISTA = 420;
const DE_FRENTE = 14;
const TRACTOR = 3.5;
/** Lo que tarda el tractor en meterse en su campo desde que llegas. */
const PACIENCIA = 9;
const VACA = 2.2;

export class Trafico {
  cosas: Cosa[] = [];
  /** Qué está frenando al autobús, si hay algo. */
  delante: Cosa['tipo'] | null = null;
  /** Segundos que quedan del último roce. */
  roce = 0;
  private rnd = azar(99);
  private hecho = -1;
  private luego = 4;
  /** Segundos desde que se llegó a cada atasco. */
  private espera = new Map<number, number>();

  /** Mueve todo y devuelve lo más rápido que puede ir el autobús sin llevarse nada por delante. */
  avanza(b: Autobus, dt: number): number {
    this.pon(b, dt);
    this.roce = Math.max(0, this.roce - dt);
    for (const c of this.cosas) {
      if (c.tipo === 'vaca') this.vaca(c, b, dt);
      else if (c.v < 0) this.deFrente(c, dt);
      else this.cola(c, b, dt);
    }
    this.cosas = this.cosas.filter((c) => c.s > b.s - 40 && c.s < b.s + VISTA + 250);
    this.toca(b);
    return this.libre(b);
  }

  private pon(b: Autobus, dt: number): void {
    const t = tramo(Math.floor((b.s + VISTA) / PASO));
    const s0 = t.desde * PASO;
    if (t.n > this.hecho) {
      this.hecho = t.n;
      const largo = (t.hasta - t.desde) * PASO;
      if (t.zona === 'vacas')
        for (const [sitio, lado] of [[0.35, 1], [0.8, -1]])
          for (let j = 0; j < 3; j++) this.cosas.push({ tipo: 'vaca', s: s0 + largo * sitio + (j % 2) * 3.5, x: lado * (7 + j * 2.4), v: 0, largo: 1.2, ancho: 2.4, color: j % 2, de: t.n });
      if (t.zona === 'atasco') {
        let s = s0 + 135;
        this.cosas.push({ tipo: 'tractor', s, x: CARRIL, v: 0, largo: 7, ancho: 2.1, color: 0, de: t.n });
        for (let j = 0; j < 8; j++) {
          s -= (j ? 7.5 : 9) + this.rnd() * 2;
          this.cosas.push({ tipo: 'coche', s, x: CARRIL + (this.rnd() - 0.5) * 0.5, v: 0, largo: 4.2, ancho: 1.7, color: j % 5, de: t.n });
        }
      }
    }
    this.luego -= dt;
    if (this.luego <= 0) {
      this.luego = 7 + this.rnd() * 8;
      this.cosas.push({ tipo: 'coche', s: b.s + VISTA, x: -CARRIL, v: -DE_FRENTE, largo: 4.2, ancho: 1.7, color: Math.floor(this.rnd() * 5), de: -1 });
    }
  }

  private deFrente(c: Cosa, dt: number): void {
    if (c.aparta !== undefined) {
      c.x += (c.aparta - c.x) * Math.min(1, dt * 3);
      c.v += (-4 - c.v) * Math.min(1, dt * 3);
    }
    // Si hay vacas cruzando, también espera.
    const vaca = this.cosas.some((o) => o.tipo === 'vaca' && o.v !== 0 && Math.abs(o.x) < 5.5 && c.s - o.s > 0 && c.s - o.s < 16);
    if (vaca) c.v = Math.min(-0.01, c.v + 12 * dt);
    else if (c.aparta === undefined) c.v = Math.max(-DE_FRENTE, c.v - 4 * dt);
    c.s += c.v * dt;
  }

  /** Los del atasco: cada uno sigue al de delante, y el primero es un tractor. */
  private cola(c: Cosa, b: Autobus, dt: number): void {
    if (c.tipo === 'tractor') {
      const ultimo = Math.min(...this.cosas.filter((o) => o.de === c.de).map((o) => o.s));
      const antes = this.espera.get(c.de) ?? 0;
      if (antes === 0 && b.s < ultimo - 45) return;
      const t = antes + dt;
      this.espera.set(c.de, t);
      const fuera = t > PACIENCIA;
      if (fuera) c.x += Math.min(1.6 * dt, 8 - c.x);
      c.v = fuera && c.x > 7.8 ? 0 : TRACTOR;
      c.s += c.v * dt;
      return;
    }
    let quiere = DE_FRENTE;
    const mira = (s: number, x: number, v: number, medio: number) => {
      const hueco = s - c.s - medio - c.largo / 2;
      if (s > c.s && hueco < 50 && Math.abs(x - c.x) < 2.1) quiere = Math.min(quiere, Math.max(0, v + (hueco - 2.5) * 0.7));
    };
    for (const o of this.cosas) if (o !== c && o.v >= 0 && o.tipo !== 'vaca') mira(o.s, o.x, o.v, o.largo / 2);
    mira(b.s, b.x, b.v, MORRO);
    c.v += Math.min(2.5 * dt, Math.max(-9 * dt, quiere - c.v));
    c.v = Math.max(0, c.v);
    c.s += c.v * dt;
  }

  private vaca(c: Cosa, b: Autobus, dt: number): void {
    if (c.v === 0) {
      if (Math.abs(c.x) < 14 && c.s - b.s < 75 && c.s > b.s && !this.cruzada.has(c)) c.v = -Math.sign(c.x) * VACA;
      return;
    }
    const x = c.x + c.v * dt;
    // No se mete contra el costado del autobús: lo deja pasar. Si ya está delante, acaba de cruzar.
    const cerca = ANCHO + c.ancho / 2 + 0.2;
    c.cede = Math.abs(c.s - b.s) < MORRO + 2 && Math.abs(x - b.x) < cerca && Math.abs(c.x - b.x) >= cerca;
    if (c.cede) return;
    c.x = x;
    if (c.x * Math.sign(c.v) > 9 + c.color * 2) {
      c.v = 0;
      this.cruzada.add(c);
    }
  }
  private cruzada = new WeakSet<Cosa>();

  private toca(b: Autobus): void {
    for (const c of this.cosas) {
      const [ds, dx] = [c.s - b.s, b.x - c.x];
      const [largo, ancho] = [MORRO + c.largo / 2, ANCHO + c.ancho / 2];
      if (Math.abs(ds) >= largo || Math.abs(dx) >= ancho) continue;
      if (c.v < 0 && c.tipo === 'coche') {
        // De frente: el coche se va a su cuneta y el autobús se lleva un susto, no un accidente.
        if (c.aparta === undefined) {
          c.aparta = -6.6;
          b.v *= 0.35;
          this.roce = 1.6;
        }
        continue;
      }
      // Alcanzado por detrás, se queda pegado a él; de costado, se aparta.
      if (ds > largo - 1.5) {
        b.s = c.s - largo;
        b.v = Math.min(b.v, c.tipo === 'vaca' ? 0 : c.v);
      } else if (c.tipo !== 'vaca') {
        b.x = c.x + (dx < 0 ? -1 : 1) * ancho;
        this.roce = Math.max(this.roce, 1);
      }
    }
  }

  private libre(b: Autobus): number {
    let v = Infinity;
    this.delante = null;
    for (const c of this.cosas) {
      const ds = c.s - b.s;
      if (ds <= 0 || ds > 95 || (c.v < 0 && c.tipo === 'coche')) continue;
      const dx = Math.abs(c.x - b.x);
      const ancho = ANCHO + c.ancho / 2 + 0.3;
      // Una vaca que viene hacia el autobús cuenta desde antes de ponerse delante.
      const viene = c.tipo === 'vaca' && c.v !== 0 && !c.cede && Math.sign(c.v) === Math.sign(b.x - c.x) && dx < ancho + 4;
      if ((dx >= ancho || c.cede) && !viene) continue;
      const hueco = Math.max(0, ds - MORRO - c.largo / 2 - 2);
      const tope = (c.tipo === 'vaca' ? 0 : c.v) + Math.sqrt(2 * 6.5 * hueco);
      if (tope < v) {
        v = tope;
        this.delante = tope < 14 ? c.tipo : null;
      }
    }
    return v;
  }
}
