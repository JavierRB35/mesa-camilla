/**
 * La carrera, sin dibujar nada: cómo corren los cacharros, sus choques, lo que se lanzan y quién se queda
 * fuera de la cámara. Con la misma semilla y los mismos mandos sale siempre lo mismo. Sin DOM: se prueba
 * en `tests/carrera.test.ts`.
 */
import { azar } from '../autobus/azar';
import { type Objeto, reparte } from './objetos';
import { ATAJO, type Estorbo, MEDIA, Pista, TOPE, trabaEn, TRAMOS } from './pista';

export const MAXIMA = 25;
/** Metros por detrás del punto que sigue la cámara en los que se sale por abajo de la pantalla. */
export const FUERA = 20;
/** Puntos de cada tramo para los tres primeros. El último vale doble. */
export const PUNTOS = [3, 2, 1];
export const SEGUNDOS_SALIDA = 3;
/** Medio largo y medio ancho de un cacharro. */
const LARGO = 1.7;
const ANCHO = 1.25;
/** Lo que se tarda en abrir la cesta. */
const ABRE = 0.7;
/** Ayuda para seguir la curva: el resto lo pone quien conduce. */
const SIGUE = 0.5;
/** Embestida: cada cuántos segundos se puede dar, lo que dura y a cuánto se sale de lado. */
export const EMBISTE = { cada: 3, dura: 0.4, v: 12 };
/** Lo más fuerte que sale uno de un empujón, y desde cuánto cuenta como que lo han echado. */
const EMPUJON = 17;
const ECHA = 2.5;
/** Segundos antes del «ya» en los que tocar es salir antes de tiempo. */
export const PRISA = 1.2;
/** Riesgo de que la Guardia Civil lo vea: a la primera trampa, y lo que sube con cada otra. */
const RIESGO = [0.35, 0.2] as const;
/** Lo que tarda en llegar, y lo que dura la multa. */
const LLEGA = 0.9;
const MULTA = 1.3;
export type Trampa = 'atajo' | 'salida' | 'cartel';

export interface Mando {
  /** De −1 a 1. */
  giro: number;
  lanza: boolean;
}
export interface Cacharro {
  id: string;
  nombre: string;
  /** Qué cacharro es, y su color: de 0 a 7. */
  cual: number;
  maquina: boolean;
  s: number;
  x: number;
  /** Hacia dónde mira respecto a la pista, y volante suavizado. */
  h: number;
  giro: number;
  v: number;
  /** Empujón de lado, en metros por segundo. */
  vx: number;
  /** Altura y velocidad hacia arriba, de los botes. */
  y: number;
  vy: number;
  objeto: Objeto | null;
  /** Segundos que faltan para saber qué hay en la cesta. */
  abre: number;
  /** Segundos que quedan de cada cosa: dando vueltas, con la banderilla puesta, de carrerilla, volando y sin que le toquen. */
  trompo: number;
  pica: number;
  corre: number;
  vuela: number;
  salvo: number;
  /** Lo que falta para poder embestir otra vez, y lo que queda de la embestida. */
  carga: number;
  embiste: number;
  /** Quién le acaba de empujar, y hasta cuándo se le apunta si se sale. */
  empujon: { de: string; hasta: number } | null;
  /** Segundos que lleva metido en un atajo, trampas sin pagar, si salió antes de tiempo y lo que queda de multa. */
  cuela: number;
  trampas: number;
  prisa: boolean;
  multa: number;
  /** Se ha quedado fuera en este tramo; cuánto lleva por debajo del borde. */
  fuera: boolean;
  borde: number;
  puntos: number;
  /** Tramos ganados y veces que se ha quedado fuera. */
  ganados: number;
  caidas: number;
  /** A cuántos ha echado de la pista, y cuántas veces le han multado. */
  echados: number;
  multas: number;
  /** Tanto por uno de la velocidad: solo cambia en los de la máquina. */
  fuelle: number;
}
/** Algo suelto por la pista. */
export interface Suelto {
  que: 'botijo' | 'banderilla' | 'charco' | 'abuela' | 'cartel';
  de: string;
  s: number;
  x: number;
  v: number;
  vx: number;
  /** Segundos que lleva. */
  t: number;
  a?: string;
  /** Hacia dónde señala un cartel. */
  lado?: number;
}
/** Quien sale por encima de la valla: ya no corre, solo se le ve volar. */
export interface Vuelo {
  cual: number;
  s: number;
  x: number;
  v: number;
  lado: number;
  t: number;
}
export type Novedad =
  | { que: 'coge' | 'fuera' | 'despega' | 'cesta'; quien: string }
  | { que: 'lanza'; quien: string; con: Objeto }
  | { que: 'golpe'; quien: string; de?: string; con: Suelto['que'] | 'abanico' | 'empujon' | Estorbo }
  | { que: 'toque'; quien: string; de: string; fuerza: number }
  | { que: 'embiste'; quien: string }
  | { que: 'roba'; quien: string; de: string; con: Objeto }
  | { que: 'echa'; quien: string; de: string }
  | { que: 'trampa'; quien: string; cual: Trampa; pillado: boolean }
  | { que: 'multa'; quien: string; quita: number }
  | { que: 'tramo'; n: number; orden: string[]; solo: boolean }
  | { que: 'fin' };

export interface Corredor {
  id: string;
  nombre: string;
  cual: number;
  maquina: boolean;
  fuelle?: number;
}

export class Carrera {
  readonly pista: Pista;
  readonly cacharros: Cacharro[];
  sueltos: Suelto[] = [];
  /** Segundos desde la salida; antes, en negativo. */
  reloj = -SEGUNDOS_SALIDA;
  /** Punto al que sigue la cámara: el primero, sin tirones cuando cambia. */
  foco: number;
  tramo = 0;
  fin = false;
  /** Estorbos apartados de un golpe: hasta cuándo, y hacia dónde han salido. */
  readonly apartados = new Map<number, { t: number; lado: number }>();
  /** Abanicos abiertos ahora: de quién y cuánto llevan. */
  viento: { de: string; t: number }[] = [];
  vuelos: Vuelo[] = [];
  /** La Guardia Civil: a por quién va. Hasta que `t` llega a cero, viene de camino. */
  guardias: { a: string; t: number; hecho: boolean }[] = [];
  private rnd: () => number;
  private nuevas: Novedad[] = [];
  /** Hasta cuándo no se cuenta otro empujón de cada pareja: pegados serían uno por fotograma. */
  private roces = new Map<string, number>();

  constructor(pista: Pista, corredores: readonly Corredor[]) {
    this.pista = pista;
    this.rnd = azar(pista.semilla * 31 + 7);
    const n = corredores.length;
    // En la parrilla, de dos en fondo y al tresbolillo: el sitio de cada uno, por sorteo.
    const sitios = corredores.map((_, j) => [this.rnd(), j] as const).sort((a, b) => a[0] - b[0]).map(([, j]) => j);
    this.cacharros = corredores.map((c, j) => {
      const p = sitios[j];
      return { ...c, fuelle: c.fuelle ?? 1, s: 40 - Math.floor(p / 4) * 5 - (p % 2) * 1.5, x: -5.4 + (p % 4) * 3.6, h: 0, giro: 0, v: 0, vx: 0, y: 0, vy: 0, objeto: null, abre: 0, trompo: 0, pica: 0, corre: 0, vuela: 0, salvo: 0, carga: 0, embiste: 0, empujon: null, cuela: 0, trampas: 0, prisa: false, multa: 0, fuera: false, borde: 0, puntos: 0, ganados: 0, caidas: 0, echados: 0, multas: 0 };
    });
    this.foco = n ? Math.max(...this.cacharros.map((k) => k.s)) : 40;
  }

  novedades(): Novedad[] {
    const l = this.nuevas;
    this.nuevas = [];
    return l;
  }
  /** Los que siguen en el tramo, el primero delante. */
  orden(): Cacharro[] {
    return this.cacharros.filter((k) => !k.fuera).sort((a, b) => b.s - a.s);
  }
  de(id: string): Cacharro | undefined {
    return this.cacharros.find((k) => k.id === id);
  }
  /** Clasificación: puntos, luego tramos ganados y luego quién va delante. */
  clasificacion(): Cacharro[] {
    return [...this.cacharros].sort((a, b) => b.puntos - a.puntos || b.ganados - a.ganados || a.caidas - b.caidas || b.s - a.s);
  }

  /** `mandos`: lo que quiere cada uno. Quien no tenga mando sigue recto. */
  avanza(dt: number, mandos: ReadonlyMap<string, Mando>): void {
    this.reloj += dt;
    // Pasada la meta ya no cuenta nada: siguen rodando hasta que la pantalla corta.
    if (this.fin) return this.sueltan(dt);
    if (this.reloj < 0) return this.madrugan(dt, mandos);
    const vivos = this.orden();
    const lider = vivos[0];
    for (const k of vivos) {
      const m = mandos.get(k.id) ?? { giro: 0, lanza: false };
      if (m.lanza) this.usa(k, vivos, m.giro);
      this.mueve(k, m.giro, dt, vivos);
    }
    this.chocan(vivos);
    for (const k of vivos) this.saltaValla(k);
    this.vuelan(dt, this.orden());
    for (const k of this.orden()) this.pisa(k, vivos);
    this.patrulla(dt);
    this.viento = this.viento.filter((w) => (w.t += dt) < 0.6);
    // La cámara va con el primero, pero nunca tan deprisa como una paella: los demás tienen que poder seguirla.
    const meta = Math.max(...vivos.map((k) => k.s));
    this.foco += Math.max(0, Math.min((MAXIMA + 5) * dt, (meta - this.foco) * (1 - Math.exp(-dt / 0.25))));
    this.caen(dt, vivos);
    if (lider && meta >= this.pista.arcos[this.tramo]) this.cierra(false);
    else if (this.cacharros.length > 1 && this.orden().length < 2) this.cierra(true);
  }

  /** Antes del «ya»: quien toca en el último momento sale antes que nadie, y eso es trampa. */
  private madrugan(dt: number, mandos: ReadonlyMap<string, Mando>): void {
    const vivos = this.orden();
    for (const k of vivos) {
      const m = mandos.get(k.id);
      if (m?.lanza && !k.prisa && this.reloj > -PRISA) {
        k.prisa = true;
        this.trampa(k, 'salida');
      }
      if (k.prisa) this.mueve(k, m?.giro ?? 0, dt, vivos);
    }
    this.chocan(vivos);
  }

  private sueltan(dt: number): void {
    // Lo de cruzar la meta puede estar aún sin contar: en un fotograma largo caben varios pasos.
    const contado = [...this.nuevas];
    const vivos = this.orden();
    for (const k of vivos) this.mueve(k, Math.max(-1, Math.min(1, -k.x * 0.05 - k.h * 1.5)), dt, vivos);
    this.chocan(vivos);
    this.vuelos = this.vuelos.filter((w) => this.cae(w, dt));
    this.guardias = [];
    this.nuevas = contado;
    this.foco += MAXIMA * 0.8 * dt;
  }

  private mueve(k: Cacharro, giro: number, dt: number, vivos: readonly Cacharro[]): void {
    for (const c of ['trompo', 'pica', 'corre', 'vuela', 'salvo', 'carga', 'embiste', 'multa'] as const) k[c] = Math.max(0, k[c] - dt);
    if (k.abre) {
      k.abre = Math.max(0, k.abre - dt);
      if (!k.abre) {
        const p = vivos.indexOf(k);
        k.objeto = reparte(vivos.length > 1 ? p / (vivos.length - 1) : 0.4, this.rnd());
        this.nuevas.push({ que: 'cesta', quien: k.id });
      }
    }
    const p = this.pista.en(k.s);
    const lado = Math.sign(k.x);
    const atajo = this.pista.atajoEn(k.s, lado);
    const cuela = !!atajo && !k.vuela && k.s > atajo.s0 && k.s < atajo.s1 && Math.abs(k.x) > ATAJO.x0;
    const antes = k.cuela;
    k.cuela = cuela ? antes + dt : 0;
    // A quien meten de un empujón no se le apunta.
    if (cuela && antes < 0.4 && k.cuela >= 0.4 && !k.empujon) this.trampa(k, 'atajo');
    const hierba = Math.abs(k.x) > MEDIA && !cuela && !k.vuela;
    const suelo = k.vuela || k.y > 0.4 ? undefined : this.pista.manchaEn(k.s, k.x);
    if (suelo?.que === 'corre') k.corre = Math.max(k.corre, 0.7);
    // A los de atrás les empuja un poco la afición.
    const cola = Math.min(0.1, Math.max(0, this.foco - k.s - 3) * 0.008);
    let quiere = MAXIMA * k.fuelle * (1 + cola);
    if (k.corre) quiere *= 1.3;
    if (cuela) quiere *= 1.22;
    if (k.multa) quiere *= 0.58;
    if (k.vuela) quiere = MAXIMA * 1.5;
    else if (k.trompo) quiere *= 0.55;
    else if (k.pica) quiere *= 0.82;
    else if (hierba) quiere *= 0.66;
    else if (suelo?.que === 'frena') quiere *= 0.72;
    const acelera = this.reloj < 2 ? 16 : 13;
    k.v += Math.min(acelera * (k.corre || k.vuela ? 2 : 1) * dt, Math.max(-22 * dt, quiere - k.v));

    // Volando se conduce solo; en el hielo el volante casi no agarra.
    const patina = suelo?.que === 'resbala';
    const quiereGiro = k.vuela ? Math.min(1, Math.max(-1, -k.x * 0.12)) : k.trompo ? 0 : k.pica ? giro * 0.5 + Math.sin(k.pica * 13) * 0.75 : giro;
    k.giro += (quiereGiro - k.giro) * (1 - Math.exp(-dt / 0.06));
    k.h += (k.giro * (0.5 - 0.14 * (k.v / MAXIMA)) - k.h) * (1 - Math.exp(-dt / (patina ? 1.1 : 0.2)));
    const ds = (k.v * Math.cos(k.h) * dt) / Math.max(0.4, 1 - k.x * p.k);
    k.h -= p.k * ds * (k.vuela ? 0 : 1 - SIGUE);
    k.s += ds;
    k.x += (k.v * Math.sin(k.h) + k.vx) * dt;
    // Recién empujado se patina: la valla está más cerca de lo que parece.
    k.vx *= Math.exp(-dt / (k.empujon ? 0.46 : 0.28));
    if (k.empujon && k.empujon.hasta < this.reloj) k.empujon = null;
    const tope = this.pista.tope(k.s, Math.sign(k.x));
    // Si le han empujado fuerte, la valla no aguanta: lo mira `saltaValla`.
    if (Math.abs(k.x) > tope && !this.seVa(k, tope)) {
      k.x = Math.sign(k.x) * tope;
      if (k.h * k.x > 0) k.h *= 0.3;
      if (k.vx * k.x > 0) k.vx *= -0.4;
    }
    if (k.vuela) k.y += (3.6 - k.y) * (1 - Math.exp(-dt / 0.25));
    else {
      k.vy -= 26 * dt;
      k.y += k.vy * dt;
      if (k.y < 0) [k.y, k.vy] = [0, 0];
    }
  }

  /** Le han empujado con fuerza y ya está encima de la valla. */
  private seVa(k: Cacharro, tope: number): boolean {
    return !!k.empujon && !k.vuela && Math.abs(k.x) >= tope && k.vx * Math.sign(k.x) > ECHA;
  }
  /** Echado de la pista: pierde el tramo, y quien le ha empujado se lleva un punto. */
  private saltaValla(k: Cacharro): void {
    if (k.fuera || !this.seVa(k, this.pista.tope(k.s, Math.sign(k.x))) || this.orden().length < 2) return;
    const { de } = k.empujon!;
    this.vuelos.push({ cual: k.cual, s: k.s, x: k.x, v: k.v * 0.8, lado: Math.sign(k.x), t: 0 });
    this.saca(k);
    const quien = this.de(de);
    if (quien) {
      quien.puntos++;
      quien.echados++;
    }
    this.nuevas.push({ que: 'echa', quien: k.id, de });
  }
  private saca(k: Cacharro): void {
    Object.assign(k, { fuera: true, objeto: null, abre: 0, empujon: null, embiste: 0, multa: 0, cuela: 0 });
    k.caidas++;
  }
  private cae(w: Vuelo, dt: number): boolean {
    w.s += w.v * dt;
    w.x += w.lado * 9 * dt;
    return (w.t += dt) < 1.5;
  }

  /** Hacer trampas sale bien o no: cuantas más, más fácil es que lo vean. */
  private trampa(k: Cacharro, cual: Trampa): void {
    const pillado = this.rnd() < Math.min(0.9, RIESGO[0] + RIESGO[1] * k.trampas) && !this.guardias.some((g) => g.a === k.id);
    k.trampas++;
    if (pillado) this.guardias.push({ a: k.id, t: -LLEGA, hecho: false });
    this.nuevas.push({ que: 'trampa', quien: k.id, cual, pillado });
  }
  /** La Guardia Civil alcanza a quien ha visto: un punto menos, se queda lo que lleve y a circular despacio. */
  private patrulla(dt: number): void {
    this.guardias = this.guardias.filter((g) => {
      const k = this.de(g.a);
      if (!k || k.fuera) return false;
      // Volando no se le puede parar.
      if (g.hecho || g.t + dt < 0 || !k.vuela) g.t += dt;
      if (g.t >= 0 && !g.hecho) {
        g.hecho = true;
        const quita = Math.min(1, k.puntos);
        k.puntos -= quita;
        k.multas++;
        k.trampas = 0;
        k.multa = MULTA;
        k.corre = 0;
        k.objeto = null;
        this.nuevas.push({ que: 'multa', quien: k.id, quita });
      }
      return g.t < MULTA + 0.5;
    });
  }

  /** Sin nada que lanzar, tocar es embestir: contra el que esté más a mano o, si no hay nadie, hacia donde se gira. */
  private arremete(k: Cacharro, vivos: readonly Cacharro[], giro: number): void {
    if (k.carga || k.abre || k.multa) return;
    const cerca = vivos.filter((o) => o !== k && !o.fuera && !o.vuela && Math.abs(o.s - k.s) < 6 && Math.abs(o.x - k.x) < 7).sort((a, b) => Math.abs(a.x - k.x) - Math.abs(b.x - k.x))[0];
    const lado = cerca ? Math.sign(cerca.x - k.x) || 1 : Math.abs(giro) > 0.15 ? Math.sign(giro) : -Math.sign(k.x) || 1;
    k.vx = lado * EMBISTE.v;
    k.embiste = EMBISTE.dura;
    k.carga = EMBISTE.cada;
    this.nuevas.push({ que: 'embiste', quien: k.id });
  }

  /** De lado: gana quien se echa encima, y el otro sale despedido. */
  private empuja(a: Cacharro, b: Cacharro, dx: number): void {
    const lado = dx < 0 ? 1 : -1;
    const va = lado * (a.v * Math.sin(a.h) + a.vx);
    const vb = -lado * (b.v * Math.sin(b.h) + b.vx);
    // `lado` va de `a` hacia `b`; cada uno aporta lo que se acerca al otro.
    const [fuerte, flojo, hacia] = va >= vb ? [a, b, lado] : [b, a, -lado];
    let fuerza = Math.min(EMPUJON, 2 + Math.max(0, va + vb) * 0.85);
    if (fuerte.embiste) fuerza = Math.max(fuerza, 15);
    const pega = !flojo.salvo && fuerza > 5;
    if (!pega) fuerza = Math.min(fuerza, 4);
    this.roza(flojo, fuerte, fuerza);
    if (flojo.vx * hacia < fuerza) flojo.vx = hacia * fuerza;
    fuerte.vx = -hacia * fuerza * (fuerte.embiste ? 0.1 : 0.3);
    if (!pega) return;
    flojo.empujon = { de: fuerte.id, hasta: this.reloj + 1.1 };
    if (fuerza > 9 && !flojo.vy) flojo.vy = 3.4;
    if (fuerte.embiste && !fuerte.objeto && !fuerte.abre && flojo.objeto) {
      // De la embestida, le quita lo que llevaba.
      [fuerte.objeto, flojo.objeto] = [flojo.objeto, null];
      this.nuevas.push({ que: 'roba', quien: fuerte.id, de: flojo.id, con: fuerte.objeto });
    }
    fuerte.embiste = 0;
  }

  /** Dos cacharros no caben en el mismo sitio: se empujan. */
  private chocan(l: readonly Cacharro[]): void {
    for (let i = 0; i < l.length; i++)
      for (let j = i + 1; j < l.length; j++) {
        const [a, b] = [l[i], l[j]];
        if (a.vuela || b.vuela || Math.abs(a.y - b.y) > 1.2) continue;
        const [ds, dx] = [a.s - b.s, a.x - b.x];
        const [ms, mx] = [2 * LARGO - Math.abs(ds), 2 * ANCHO - Math.abs(dx)];
        if (ms <= 0 || mx <= 0) continue;
        // Se separan por donde menos cueste.
        if (mx < ms * 0.9) {
          const q = (dx < 0 ? -1 : 1) * mx * 0.5;
          a.x += q;
          b.x -= q;
          this.empuja(a, b, dx);
        } else {
          const [del, det] = ds >= 0 ? [a, b] : [b, a];
          del.s += ms * 0.5;
          det.s -= ms * 0.5;
          if (det.v > del.v) {
            const dv = det.v - del.v;
            this.roza(del, det, dv);
            const hacia = Math.sign(del.x - det.x) || 1;
            // Con carrerilla se lo lleva por delante; sin ella, el de delante sale lanzado y medio cruzado.
            if (det.corre && dv > 3) {
              this.golpe(del, 'empujon', det.id, 0.5);
              del.vx = hacia * 10;
              del.empujon = { de: det.id, hasta: this.reloj + 1.1 };
              det.v *= 0.94;
            } else {
              [del.v, det.v] = [Math.min(MAXIMA * 1.35, det.v + 2.5), del.v * 0.95];
              if (dv > 2 && !del.salvo) del.vx += hacia * Math.min(5, dv);
            }
          }
        }
      }
  }

  private roza(a: Cacharro, b: Cacharro, fuerza: number): void {
    const par = [a.id, b.id].sort().join();
    const ya = (this.roces.get(par) ?? -9) > this.reloj;
    this.roces.set(par, this.reloj + 0.8);
    if (!ya && fuerza > 1.8) this.nuevas.push({ que: 'toque', quien: a.id, de: b.id, fuerza });
  }

  /** Un golpe: da vueltas, bota y pierde velocidad. Nunca dos seguidos. */
  private golpe(k: Cacharro, con: Extract<Novedad, { que: 'golpe' }>['con'], de?: string, trompo = 0.7): boolean {
    if (k.salvo || k.vuela || k.trompo) return false;
    k.trompo = trompo;
    k.corre = k.pica = 0;
    k.salvo = trompo + 1;
    k.vy = 5;
    k.y = Math.max(k.y, 0.01);
    this.nuevas.push({ que: 'golpe', quien: k.id, de, con });
    return true;
  }

  private usa(k: Cacharro, vivos: readonly Cacharro[], giro: number): void {
    const { objeto } = k;
    if (k.trompo || k.vuela) return;
    if (!objeto) return this.arremete(k, vivos, giro);
    k.objeto = null;
    this.nuevas.push({ que: 'lanza', quien: k.id, con: objeto });
    const pon = (que: Suelto['que'], s: number, x: number, v: number, mas: Partial<Suelto> = {}) => this.sueltos.push({ que, de: k.id, s, x, v, vx: 0, t: 0, ...mas });
    if (objeto === 'botijo') pon('botijo', k.s + 2.6, k.x, Math.max(k.v, 18) + 15, { vx: k.v * Math.sin(k.h) * 0.7 });
    if (objeto === 'porron') pon('charco', k.s - 3.4, k.x, 0);
    if (objeto === 'cartel') {
      pon('cartel', k.s - 3.4, k.x, 0, { lado: Math.sign(k.x) || 1 });
      this.trampa(k, 'cartel');
    }
    if (objeto === 'banderilla') {
      const delante = vivos.filter((o) => o.s > k.s + 1 && o.s < k.s + 45).sort((a, b) => a.s - b.s)[0];
      pon('banderilla', k.s + 2.2, k.x, Math.max(k.v, 18) + 17, { a: delante?.id });
    }
    if (objeto === 'abuela') {
      const primero = vivos[0];
      pon('abuela', (primero === k ? k.s : primero.s) + 24, 0, 15);
    }
    if (objeto === 'paella') {
      k.vuela = 2.4;
      this.nuevas.push({ que: 'despega', quien: k.id });
    }
    if (objeto === 'abanico') {
      this.viento.push({ de: k.id, t: 0 });
      for (const o of vivos) {
        if (o === k || Math.abs(o.s - k.s) > 11 || o.salvo || o.vuela) continue;
        o.vx = (o.x >= k.x ? 1 : -1) * 13;
        o.v *= 0.72;
        o.salvo = 0.5;
        o.empujon = { de: k.id, hasta: this.reloj + 0.9 };
        this.nuevas.push({ que: 'golpe', quien: o.id, de: k.id, con: 'abanico' });
      }
      // También se lleva lo que venga por el aire.
      this.sueltos = this.sueltos.filter((x) => x.de === k.id || x.que === 'abuela' || Math.abs(x.s - k.s) > 12);
    }
  }

  private vuelan(dt: number, vivos: readonly Cacharro[]): void {
    const quedan: Suelto[] = [];
    for (const o of this.sueltos) {
      o.t += dt;
      if (o.que === 'abuela') {
        // De lado a lado, sin parar, por delante de todos.
        o.s += o.v * dt;
        o.x = 6.4 * Math.sin(o.t * 2.4);
      } else if (o.que !== 'charco' && o.que !== 'cartel') {
        o.s += o.v * dt;
        const a = o.a && this.de(o.a);
        if (a && !a.fuera && a.s > o.s - 1) o.x += Math.max(-11 * dt, Math.min(11 * dt, a.x - o.x));
        else o.x += o.vx * dt;
        if (Math.abs(o.x) > TOPE - 0.5) [o.x, o.vx] = [Math.sign(o.x) * (TOPE - 0.5), -o.vx];
      }
      let sigue = o.t < { botijo: 3, banderilla: 2.6, charco: 14, cartel: 14, abuela: 5 }[o.que] && o.s > this.foco - FUERA - 8;
      for (const k of vivos) {
        if (!sigue) break;
        const cerca = o.que === 'abuela' ? [1.8, 2.6] : o.que === 'charco' ? [1.9, 2.3] : o.que === 'cartel' ? [1.9, 3.2] : [2, 1.7];
        if ((k.id === o.de && (o.t < 1 || o.que === 'abuela')) || k.y > 1.4 || Math.abs(k.s - o.s) > cerca[0] || Math.abs(k.x - o.x) > cerca[1]) continue;
        if (o.que === 'banderilla') {
          if (k.salvo || k.vuela) continue;
          k.pica = 1.7;
          k.corre = 0;
          k.salvo = 2.2;
          k.vy = 6;
          k.y = 0.01;
          this.nuevas.push({ que: 'golpe', quien: k.id, de: o.de, con: 'banderilla' });
          sigue = false;
        } else if (o.que === 'cartel') {
          // Se lo cree, y allá que va.
          if (k.salvo || k.vuela) continue;
          k.vx = o.lado! * 13;
          k.salvo = 0.8;
          k.empujon = { de: o.de, hasta: this.reloj + 1.1 };
          this.nuevas.push({ que: 'golpe', quien: k.id, de: o.de, con: 'cartel' });
          sigue = false;
        } else if (this.golpe(k, o.que, o.de, o.que === 'charco' ? 0.6 : 0.7)) {
          // La abuela barre: fuera de la calzada.
          if (o.que === 'abuela') {
            k.vx = (k.x >= o.x ? 1 : -1) * 14;
            k.empujon = { de: o.de, hasta: this.reloj + 1.1 };
          } else sigue = false;
        }
      }
      if (sigue) quedan.push(o);
    }
    this.sueltos = quedan;
    this.vuelos = this.vuelos.filter((w) => this.cae(w, dt));
  }

  /** Cestas y estorbos de la pista. */
  private pisa(k: Cacharro, vivos: readonly Cacharro[]): void {
    if (k.y > 1.6) return;
    for (const c of this.pista.cestas) {
      if (c.vuelve > this.reloj || Math.abs(c.s - k.s) > 2 || Math.abs(c.x - k.x) > 1.9) continue;
      // Vuelven enseguida, para que también haya para los de atrás.
      c.vuelve = this.reloj + (vivos.length > 1 ? 0.55 : 3);
      if (k.objeto || k.abre) continue;
      k.abre = ABRE;
      this.nuevas.push({ que: 'coge', quien: k.id });
    }
    this.pista.trabas.forEach((t, j) => {
      if (Math.abs(t.s - k.s) > 2.2 || (this.apartados.get(j)?.t ?? -9) > this.reloj - 2.5) return;
      const x = trabaEn(t, this.reloj);
      if (Math.abs(x - k.x) > 2.1 || !this.golpe(k, t.que)) return;
      this.apartados.set(j, { t: this.reloj, lado: k.x >= x ? -1 : 1 });
      k.vx = (k.x >= x ? 1 : -1) * 5;
    });
  }

  /** Quien se sale por abajo de la pantalla pierde el tramo. */
  private caen(dt: number, vivos: readonly Cacharro[]): void {
    for (const k of vivos) {
      k.borde = this.foco - k.s > FUERA ? k.borde + dt : 0;
      if (k.borde < 0.35 || this.orden().length < 2) continue;
      this.saca(k);
      this.nuevas.push({ que: 'fuera', quien: k.id });
    }
  }

  /** Se acaba el tramo: puntos para los que quedan, y vuelven los demás. `solo`: ya no quedaba más que uno. */
  private cierra(solo: boolean): void {
    const orden = this.orden();
    const vale = this.tramo === TRAMOS - 1 ? 2 : 1;
    orden.forEach((k, j) => (k.puntos += (PUNTOS[j] ?? 0) * vale));
    if (orden[0]) orden[0].ganados++;
    this.nuevas.push({ que: 'tramo', n: this.tramo, orden: orden.map((k) => k.id), solo });
    if (++this.tramo >= TRAMOS) {
      this.fin = true;
      this.nuevas.push({ que: 'fin' });
      return;
    }
    // Los de fuera vuelven por detrás, repartidos a lo ancho, y un momento sin que les toquen.
    const vuelven = this.cacharros.filter((k) => k.fuera);
    vuelven.forEach((k, j) => {
      Object.assign(k, { fuera: false, borde: 0, s: this.foco - FUERA * 0.5 - (j % 2) * 3.5, x: vuelven.length > 1 ? -6 + (12 * j) / (vuelven.length - 1) : 3, h: 0, giro: 0, vx: 0, y: 0, vy: 0, v: MAXIMA, trompo: 0, pica: 0, corre: 0.5, vuela: 0, salvo: 2, carga: 1 });
    });
    for (const k of orden) k.borde = 0;
  }
}
