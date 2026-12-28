/**
 * Un turno del juego del avión: despegar, seguir los aros, salir vivo de lo que pase por el camino, aterrizar
 * en la escala, dejar y recoger gente, y otra vez. Sin DOM ni dibujo: se prueba en `tests/avion.test.ts`.
 */
import { azar } from '../autobus/azar';
import type { Ayuda } from '../autobus/fisica';
import { PATAS } from './aparato';
import type { Polizon } from './bichos';
import { type Cruza, PISTA } from './ciudades';
import { ALTO_BAJADA, ANCHO, type Aro, BAJADA, type Mundo, SUCESOS, SUELO_PISTA, TRAMO } from './mundo';
import { type Aire, type Avion, CRUCERO, DESPEGA, FINAL, type Mando, nuevoAvion, rueda, vuela } from './vuelo';

export const PLAZAS = 12;
/** Con menos ánimo que esto, baja mareado y no da el punto de más. */
export const CONTENTO = 0.5;
const SALIDA = -395;
export const EN_TIERRA = SUELO_PISTA + PATAS;

/** Lo que pasa fuera: igual para todos los de la ronda. */
export type Fuera = 'calma' | 'gansos' | 'globos' | 'tormenta' | 'niebla' | 'viento';
/** Lo que pasa dentro: a cada uno, lo suyo. */
export type Dentro = 'jubilados' | 'tuna' | 'nino' | 'cabra' | 'loro' | 'merienda' | 'motor' | 'parto';
export type Suceso = Fuera | Dentro;
/** Los que quieren mandar en el avión. No salen en los tramos de Nueva York. */
const SECUESTROS: readonly Dentro[] = ['jubilados', 'tuna'];
/** Lo que pueden mandarle los que miran. */
export type Broma = 'gansos' | 'nube' | 'viento' | 'loro';

export type Nota = 'mantequilla' | 'buena' | 'golpetazo' | 'boing' | 'panza';
export type Contra = 'tejado' | 'monte' | 'agua' | 'monumento' | 'ganso' | 'globo' | 'rayo' | 'cruza' | 'valla' | 'hierba' | 'picado';
export type Nueva =
  | { que: 'sale'; k: number }
  | { que: 'despega' }
  | { que: 'aro'; racha: number }
  | { que: 'pirueta' }
  | { que: 'golpe'; con: Contra; quien?: string; cual?: string }
  | { que: 'suceso'; cual: Suceso; como: 'empieza' | 'bien' | 'mal' }
  | { que: 'llegada'; k: number; tiempo: string }
  | { que: 'dato'; k: number }
  | { que: 'tren'; como: 'falta' | 'fuera' }
  | { que: 'cruza'; cual: Cruza }
  | { que: 'toma'; nota: Nota }
  | { que: 'bebe'; bien: boolean }
  | { que: 'aire'; intento: number }
  | { que: 'para'; k: number; bajan: number; contentos: number; suben: number }
  | { que: 'puntos'; n: number }
  | { que: 'fin' };

export interface Viajero {
  color: number;
  animo: number;
  /** Pista en la que se baja. */
  baja: number;
}
/** Algo que vuela o anda y con lo que se puede dar. */
export interface Bicho {
  que: 'ganso' | 'globo' | 'nubarron';
  x: number;
  y: number;
  s: number;
  vx: number;
  k: number;
  r: number;
  /** Segundos desde que se le dio. */
  dado?: number;
  de?: string;
}
export interface AroVivo extends Aro {
  /** Segundos desde que se pasó, por dentro (positivo) o por fuera (−1). */
  hecho?: number;
  /** Los del rodeo a Benidorm, y los falsos del loro. */
  tipo?: 'rodeo' | 'falso';
}
export type Boton = '' | 'PIRUETA' | 'TREN' | 'FRENO' | 'ARRANCA';
type Fase = 'pista' | 'vuela' | 'frena' | 'escala' | 'aire' | 'fin';

const lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Viaje {
  readonly a: Avion;
  /** Tramo en el que va: de la pista `k` a la siguiente. */
  k = 0;
  fase: Fase = 'pista';
  puntos = 0;
  aBordo: Viajero[] = [];
  entregados = 0;
  contentos = 0;
  /** Puntos perdidos a golpes. */
  multa = 0;
  aros: AroVivo[] = [];
  arosHechos = 0;
  arosTotal = 0;
  /** Mejor aterrizaje de los que lleva. */
  tomas: Nota[] = [];
  piruetas = 0;
  resueltos = 0;
  bichos: Bicho[] = [];
  /** Lo que se cruza por la pista: dónde está y si ya ha salido saltando. */
  cruza: { cual: Cruza; s: number; x: number; salta?: number } | null = null;
  /** Lo que está pasando dentro. */
  suceso: { cual: Suceso; t: number; n: number; mal: number; lado: 1 | -1; dura: number } | null = null;
  tiempo = { niebla: 0, arena: 0, tormenta: 0, viento: 0 };
  /** Cortina entre escenas, de 0 a 1. */
  tapa = 0;
  tiemblan: [number, number] = [1, 1];
  /** Segundos de turno. */
  reloj = 0;
  /** Lo último que se ha notado: para la sacudida del dibujo y la vibración. */
  golpes = 0;
  fuerza = 0;
  parto = false;
  relampagos = 0;
  /** Hasta cuándo sopla el viento que ha mandado alguien, y hacia dónde. */
  private racha = { hasta: 0, lado: 1 };
  private seguidos = 0;
  private nuevas: Nueva[] = [];
  private toque = false;
  private fuera: Fuera[][] = [];
  private dentro: Dentro[][] = [];
  /** Sucesos que ya han empezado en este tramo. */
  private empezados = 0;
  private hechos = new Set<string>();
  private intentos = 0;
  private rebotes = 0;
  private espera = 0;
  private inmune = 0;
  private q: () => number;

  constructor(
    readonly w: Mundo,
    public ayuda: Ayuda,
    /** Lo que cambia de un turno a otro. */
    semilla: number,
  ) {
    this.a = nuevoAvion(SALIDA, 0, EN_TIERRA);
    this.q = azar(semilla * 13 + 5);
    const qf = azar(w.semilla * 29 + 11);
    const baraja = <T>(l: readonly T[], q: () => number): T[] => l.map((x) => [q(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
    const fuera = baraja<Fuera>(['gansos', 'globos', 'tormenta', 'viento', 'calma', 'niebla'], qf);
    const dentro = baraja<Dentro>(['jubilados', 'tuna', 'nino', 'cabra', 'loro', 'merienda', 'motor', 'parto'], this.q);
    for (let k = 0; k < w.ciudades.length - 1; k++) {
      const ny = [w.viaje[k], w.viaje[k + 1]].includes('nuevayork');
      this.fuera.push([fuera.pop()!]);
      const d = dentro.findIndex((x) => !(ny && SECUESTROS.includes(x)));
      this.dentro.push(dentro.splice(d, 1));
    }
    // En un viaje tan movido, siempre hay un secuestro, si se puede.
    if (!this.dentro.flat().some((x) => SECUESTROS.includes(x))) {
      const k = this.dentro.findIndex((_, j) => ![w.viaje[j], w.viaje[j + 1]].includes('nuevayork'));
      if (k >= 0) this.dentro[k] = [this.q() < 0.65 ? 'jubilados' : 'tuna'];
    }
    this.aros = w.aros.map((o) => ({ ...o }));
    this.arosTotal = this.aros.length;
    const ultima = w.ciudades.length - 1;
    for (let j = 0; j < 10; j++) this.aBordo.push({ color: Math.floor(this.q() * 6), animo: 1, baja: j < 5 ? 1 : ultima });
    this.nuevas.push({ que: 'sale', k: 0 });
  }

  /** Lo que ha pasado desde la última vez. */
  novedades(): Nueva[] {
    const l = this.nuevas;
    this.nuevas = [];
    return l;
  }
  private di(x: Nueva): void {
    this.nuevas.push(x);
  }
  /** Se ha tocado el botón, o la pantalla del móvil. */
  toca(): void {
    this.toque = true;
  }

  get animo(): number {
    return this.aBordo.length ? this.aBordo.reduce((a, p) => a + p.animo, 0) / this.aBordo.length : 1;
  }
  /** Metros hasta la pista adonde se va: negativo, todavía no se ha llegado. */
  get t(): number {
    return this.a.s - this.w.pista(this.k + 1);
  }
  /** Metros desde la pista de la que se ha salido. */
  private get desde(): number {
    return this.a.s - this.w.pista(this.k);
  }
  get bajando(): boolean {
    return this.fase === 'vuela' && this.t > -BAJADA;
  }
  get tierra(): boolean {
    return this.fase === 'pista' || this.fase === 'frena' || this.fase === 'escala' || this.fase === 'fin';
  }
  /** Quién va en el techo. */
  get polizon(): Polizon | null {
    const c = this.suceso?.cual;
    if (c === 'jubilados' || c === 'tuna' || c === 'nino' || c === 'cabra' || c === 'loro') return c;
    return c === 'merienda' ? 'camarera' : null;
  }
  /** Lo que hace ahora el botón. */
  get boton(): Boton {
    if (this.suceso?.cual === 'motor') return 'ARRANCA';
    if (this.respiro > 0) return '';
    if (this.fase === 'frena') return 'FRENO';
    if (this.fase !== 'vuela') return '';
    if (this.t > -1800) return this.a.tren ? '' : 'TREN';
    return this.desde > 700 && !this.a.pirueta && !this.suceso ? 'PIRUETA' : '';
  }
  /** Hasta dónde ha llegado el viaje, de 0 a 1. */
  get progreso(): number {
    return lim((this.a.s - SALIDA) / (this.w.largo - SALIDA), 0, 1);
  }
  /** El siguiente aro que cuenta. */
  sigue(): AroVivo | undefined {
    return this.aros.find((o) => o.hecho === undefined && o.tipo !== 'falso' && o.s > this.a.s + 4);
  }

  private suma(n: number): void {
    const antes = this.puntos;
    this.puntos = Math.max(0, this.puntos + n);
    if (n < 0) this.multa += antes - this.puntos;
    if (this.puntos !== antes) this.di({ que: 'puntos', n: this.puntos - antes });
  }
  private anima(n: number): void {
    for (const p of this.aBordo) p.animo = lim(p.animo + n, 0, 1);
  }
  private golpe(con: Contra, quita: number, fuerza: number, cual?: string, quien?: string): void {
    this.golpes++;
    this.fuerza = fuerza;
    this.inmune = 1.3;
    this.anima(-0.1 - fuerza * 0.12);
    this.di({ que: 'golpe', con, ...(cual && { cual }), ...(quien && { quien }) });
    if (quita) this.suma(-quita);
  }

  // ---------- Bromas de los que miran ----------
  /** Alguien le manda algo a quien pilota. Falso si ahora no cabe. */
  mete(x: Broma, quien: string): boolean {
    if (this.fase !== 'vuela' || this.desde < 700) return false;
    const { a } = this;
    if (x === 'viento') {
      if (this.racha.hasta > this.reloj) return false;
      this.racha = { hasta: this.reloj + 5, lado: this.q() < 0.5 ? -1 : 1 };
      return true;
    }
    // Lo demás, solo si queda sitio antes de la pista.
    if (this.t > -1250) return false;
    if (x === 'loro') return this.ponLoro(a.s + 260);
    const s = a.s + 430;
    if (this.bichos.some((b) => b.dado === undefined && Math.abs(b.s - s) < 160)) return false;
    if (x === 'gansos') this.bandada(s, a.x, this.w.altura(s), quien);
    else this.nubarron(s, this.w.ruta(s).x + (this.q() - 0.5) * 40, this.w.altura(s) + 6, quien);
    return true;
  }
  private bandada(s: number, x: number, y: number, de?: string): void {
    // En uve, cruzando despacio la ruta.
    const l = this.q() < 0.5 ? -1 : 1;
    for (let k = 0; k < 7; k++) this.bichos.push({ que: 'ganso', x: x + l * (46 - k * 2) + ((k + 1) >> 1) * 9 * (k % 2 ? 1 : -1), y: y + ((k + 1) >> 1) * 2.4 - 3, s: s + ((k + 1) >> 1) * 9, vx: -l * 9, k, r: 6, ...(de && { de }) });
  }
  private nubarron(s: number, x: number, y: number, de?: string): void {
    this.bichos.push({ que: 'nubarron', x, y, s, vx: 0, k: Math.floor(this.q() * 3), r: 34, ...(de && { de }) });
  }
  /** Los dos aros siguientes se van a un lado, y en su sitio el loro pone uno falso. */
  private ponLoro(s: number): boolean {
    const l = this.aros.filter((o) => o.s > s && !o.final && !o.tipo && o.hecho === undefined).slice(0, 2);
    if (!l.length || l[0].s > s + 700) return false;
    l.forEach((o, j) => {
      this.aros.push({ ...o, tipo: 'falso' });
      o.x += (j % 2 ? -1 : 1) * 78;
    });
    this.aros.sort((p, q) => p.s - q.s);
    return true;
  }

  // ---------- Sucesos ----------
  private empieza(cual: Suceso): void {
    const { a, w } = this;
    const lado = this.q() < 0.5 ? -1 : 1;
    this.suceso = { cual, t: 0, n: 0, mal: 0, lado, dura: { jubilados: 16, tuna: 13, nino: 13, cabra: 9, loro: 13, merienda: 10, motor: 11, parto: 5, calma: 9, gansos: 12, globos: 13, tormenta: 13, niebla: 13, viento: 11 }[cual] };
    this.di({ que: 'suceso', cual, como: 'empieza' });
    const enRuta = (d: number, dx = 0, dy = 0) => ({ s: a.s + d, x: w.ruta(a.s + d).x + dx, y: w.altura(a.s + d) + dy });
    if (cual === 'gansos') for (const d of [430, 760, 1060]) this.bandada(a.s + d, enRuta(d).x, enRuta(d).y + (this.q() - 0.5) * 16);
    else if (cual === 'globos')
      for (let j = 0; j < 8; j++) {
        const p = enRuta(400 + j * 105, (this.q() - 0.5) * 110 + (j % 2 ? 26 : -26), (this.q() - 0.5) * 34);
        this.bichos.push({ que: 'globo', ...p, vx: (this.q() - 0.5) * 3, k: j % 4, r: 13 });
      }
    else if (cual === 'tormenta')
      for (let j = 0; j < 6; j++) {
        const p = enRuta(400 + j * 150, (j % 2 ? 1 : -1) * (28 + this.q() * 50), (this.q() - 0.3) * 24);
        this.nubarron(p.s, p.x, p.y);
      }
    else if (cual === 'loro') this.ponLoro(a.s + 200);
    else if (cual === 'parto') this.parto = true;
    else if (cual === 'jubilados') {
      // Tres aros morados hasta Benidorm; los de siempre, mientras tanto, no están.
      const fin = a.s + 1080;
      this.aros = this.aros.filter((o) => o.final || o.hecho !== undefined || o.s < a.s || o.s > fin + 120);
      const isla = w.apeadero(fin, lado);
      const suelo = Math.max(0, w.alto(isla.x, fin));
      w.sitios.push({ que: 'benidorm', x: isla.x + lado * 110, s: fin + 130, t: 0, r: 0, h: 0, ciudad: -1 });
      const y0 = w.altura(a.s + 380);
      for (const [d, f, y] of [[380, 0.4, y0], [740, 0.85, (y0 + suelo + 62) / 2], [1080, 1, suelo + 62]] as const)
        this.aros.push({ s: a.s + d, x: w.ruta(a.s + d).x * (1 - f) + isla.x * f, y: Math.max(y, w.techo(isla.x, a.s + d) + 48), r: 27, final: false, tipo: 'rodeo' });
      this.aros.sort((p, q) => p.s - q.s);
    }
  }
  private acaba(bien: boolean): void {
    const e = this.suceso!;
    this.suceso = null;
    this.tiemblan = [1, 1];
    const { cual } = e;
    this.respiro = 1.5;
    if (cual === 'parto') return;
    this.di({ que: 'suceso', cual, como: bien ? 'bien' : 'mal' });
    if (cual === 'calma') return this.anima(0.2);
    if (['gansos', 'globos', 'tormenta', 'niebla', 'viento'].includes(cual)) return;
    if (bien) {
      this.resueltos++;
      this.anima(0.2);
      this.suma(SECUESTROS.includes(cual as Dentro) ? 3 : 2);
    } else {
      this.anima(-0.15);
      this.suma(-1);
    }
  }
  private pasa(dt: number): void {
    const e = this.suceso;
    if (!e) return;
    e.t += dt;
    const { a } = this;
    switch (e.cual) {
      case 'tuna':
      case 'nino': {
        // Alternar: a un lado y a otro, o arriba y abajo.
        const v = e.cual === 'tuna' ? a.alabeo / 0.5 : a.cabeceo / 0.19;
        if (Math.abs(v) > 1 && Math.sign(v) !== e.mal) {
          e.mal = Math.sign(v);
          if (++e.n >= 5) return this.acaba(true);
        }
        break;
      }
      case 'merienda':
        if (Math.abs(a.alabeo) > 0.42 || Math.abs(a.cabeceo) > 0.24 || a.pirueta) e.mal += dt;
        if (e.mal > 1.5) return this.acaba(false);
        break;
      case 'motor':
        this.tiemblan[e.lado > 0 ? 1 : 0] = 0.12 + (e.n / 8) * 0.4;
        if (e.n >= 8) return this.acaba(true);
        break;
      case 'jubilados': {
        const fin = this.aros.filter((o) => o.tipo === 'rodeo');
        const u = fin[fin.length - 1];
        if (u?.hecho !== undefined) return this.acaba(u.hecho >= 0);
        break;
      }
    }
    if (e.t > e.dura && e.cual !== 'jubilados') this.acaba(!['tuna', 'nino', 'motor'].includes(e.cual) && !(e.cual === 'loro' && e.mal));
  }

  /** Tiempo que hace aquí: el del suceso, el de la ciudad a la que se llega y el que mandan los demás. */
  private clima(dt: number): void {
    const { t } = this;
    const quiere = { niebla: 0, arena: 0, tormenta: 0, viento: 0 };
    const c = this.suceso?.cual;
    if (c === 'niebla') quiere.niebla = 0.86;
    if (c === 'tormenta') quiere.tormenta = 1;
    if (c === 'viento') quiere.viento = this.suceso!.lado * (0.75 + 0.45 * Math.sin(this.reloj * 1.3));
    const ll = this.w.ciudades[this.k + 1]?.llegada;
    if (t > -2500 && this.fase !== 'pista') {
      if (ll === 'niebla') quiere.niebla = Math.max(quiere.niebla, this.tierra ? 0.4 : 0.76);
      if (ll === 'arena') quiere.arena = this.tierra ? 0.3 : 0.6;
      if (ll === 'viento' && !quiere.viento) quiere.viento = (this.k % 2 ? -1 : 1) * 0.5 * (0.6 + 0.4 * Math.sin(this.reloj * 1.1));
    }
    if (this.racha.hasta > this.reloj) quiere.viento = this.racha.lado * 1.15;
    if (this.bichos.some((b) => b.que === 'nubarron' && Math.abs(b.s - this.a.s) < 420)) quiere.tormenta = Math.max(quiere.tormenta, 0.7);
    for (const x of ['niebla', 'arena', 'tormenta', 'viento'] as const) this.tiempo[x] += (quiere[x] - this.tiempo[x]) * Math.min(1, dt * (x === 'viento' ? 1.6 : 0.75));
  }

  // ---------- Un paso ----------
  /** `solo`: nadie lleva el mando (se ha perdido el móvil): el avión sigue él solo la ruta. */
  avanza(m: Mando, dt: number, solo = false): void {
    if (this.acabado) return;
    this.reloj += dt;
    this.inmune = Math.max(0, this.inmune - dt);
    this.respiro = Math.max(0, this.respiro - dt);
    this.clima(dt);
    for (const o of this.aros) if (o.hecho !== undefined && o.hecho >= 0) o.hecho += dt;
    const toque = this.toque;
    this.toque = false;
    if (this.fase === 'pista') this.enPista(m, dt, solo);
    else if (this.fase === 'vuela') this.enVuelo(m, dt, toque, solo);
    else if (this.fase === 'frena') this.frenando(m, dt, toque, solo);
    else if (this.fase === 'escala') this.enEscala(dt);
    else if (this.fase === 'aire') this.otraVez(dt);
    else this.espera -= dt;
  }

  private enPista(m: Mando, dt: number, solo: boolean): void {
    const { a } = this;
    this.tapa = Math.max(0, this.tapa - dt * 2);
    if (this.espera > 0) {
      this.espera -= dt;
      return;
    }
    rueda(a, { giro: m.giro - lim(a.x / 14, -1, 1) * (this.ayuda === 'nada' ? 0 : 0.6), tira: m.tira }, a.v < 74 ? 0.62 : 0, dt);
    a.x = lim(a.x, -PISTA.ancho + 9, PISTA.ancho - 9);
    const tira = solo || this.ayuda === 'mucha' ? 1 : m.tira;
    if (a.v >= DESPEGA && tira > 0.12) return this.alAire(0.17);
    if (this.desde > PISTA.largo + 6) {
      // Se ha acabado la pista sin tirar: sale por la valla, y sale volando.
      this.golpe('valla', 1, 0.7);
      this.alAire(0.3);
    }
  }
  private alAire(cabeceo: number): void {
    const { a } = this;
    this.fase = 'vuela';
    a.cabeceo = Math.max(a.cabeceo, cabeceo);
    a.y += 0.6;
    this.empezados = 0;
    this.intentos = this.rebotes = 0;
    this.di({ que: 'despega' });
  }

  private enVuelo(m: Mando, dt: number, toque: boolean, solo: boolean): void {
    const { a, w } = this;
    const { t } = this;
    this.tapa = Math.max(0, this.tapa - dt * 2);
    // El tren se recoge solo al alejarse.
    if (a.tren && this.desde > 640 && t < -BAJADA) a.tren = false;

    // ---- Sucesos del tramo
    const orden = [...this.fuera[this.k], ...this.dentro[this.k]];
    if (!this.suceso && this.empezados < SUCESOS.length && this.desde > SUCESOS[this.empezados]) {
      this.empieza(orden[this.empezados]);
      this.empezados++;
    }
    this.pasa(dt);
    this.bote(toque);

    // ---- Avisos de camino
    const una = (clave: string, x: Nueva) => {
      if (this.hechos.has(clave + this.k)) return;
      this.hechos.add(clave + this.k);
      this.di(x);
    };
    if (t > -2380) una('llegada', { que: 'llegada', k: this.k + 1, tiempo: w.ciudades[this.k + 1].llegada });
    if (t > -1500 && !this.suceso) una('dato', { que: 'dato', k: this.k + 1 });
    const mucha = this.ayuda === 'mucha' || solo || this.intentos >= 2;
    if (t > -1000 && !a.tren) {
      if (mucha) {
        a.tren = true;
        this.di({ que: 'tren', como: 'fuera' });
      } else una('tren', { que: 'tren', como: 'falta' });
    }
    if (t > -420 && !this.cruza && !this.hechos.has(`cruza${this.k}`)) {
      this.hechos.add(`cruza${this.k}`);
      this.cruza = { cual: w.ciudades[this.k + 1].cruza, s: w.pista(this.k + 1) + 70 + this.q() * 90, x: (this.q() - 0.5) * 16 };
    }

    // ---- Volar
    const { x: cx, rumbo } = w.ruta(a.s);
    const suelo = w.techo(a.x, a.s);
    const enPista = Math.abs(a.x) < PISTA.ancho + 8 && t > -PISTA.largo - 25 && t < PISTA.largo;
    const alSuelo = a.y - PATAS - (enPista ? SUELO_PISTA : suelo);
    let mando = m;
    if (this.suceso?.cual === 'cabra') mando = { giro: -m.giro, tira: -m.tira };
    // A la tercera aterriza Puri, y no hay más que hablar.
    if (solo || this.intentos >= 2) mando = { giro: 0, tira: 0 };
    else if (this.ayuda === 'poca' && t > -1100) {
      // Al bajar, una mano invisible: tira un poco hacia la senda, menos cuanto más manda quien pilota.
      const f = 1 - Math.min(1, Math.max(Math.abs(mando.tira), Math.abs(mando.giro)) * 0.7);
      mando = { giro: lim(mando.giro + lim((Math.atan2(-a.x, 260) - a.rumbo) * 1.1, -0.35, 0.35) * f, -1, 1), tira: lim(mando.tira + lim((this.senda(40) - a.y) / 50, -0.4, 0.4) * f, -1, 1) };
    }
    // Si delante hay monte o tejados, con ayuda el morro sube un poco él solo.
    if (this.ayuda !== 'nada' && t < -900) {
      const delante = Math.max(suelo, w.techo(a.x + Math.sin(a.rumbo) * 130, a.s + 130), w.techo(a.x + Math.sin(a.rumbo) * 230, a.s + 230) - 20);
      const falta = delante + 26 - a.y;
      if (falta > 0) mando = { giro: mando.giro, tira: Math.max(mando.tira, Math.min(this.ayuda === 'mucha' ? 1 : 0.8, falta / 34)) };
    }
    const baja = lim((t + BAJADA) / (BAJADA - 700), 0, 1);
    const aire: Aire = {
      v: CRUCERO + (FINAL - CRUCERO) * (t > -BAJADA ? baja : 0),
      viento: this.tiempo.viento * (t > -BAJADA ? 7.5 : 11),
      sacude: Math.abs(this.tiempo.viento) * 0.4 + this.tiempo.tormenta * 0.35 + this.tiempo.arena * 0.25,
      cx,
      ancho: t > -BAJADA ? 260 : ANCHO,
      rumbo,
      alto: this.sigueAlto(),
      tiron: this.suceso?.cual === 'motor' ? this.suceso.lado * (1 - this.suceso.n / 9) * 0.75 : 0,
      flota: enPista ? a.y - EN_TIERRA : Infinity,
    };
    const s0 = a.s;
    vuela(a, mando, dt, mucha ? 'mucha' : this.ayuda, this.conRodeo(aire), this.reloj);

    this.pasaAros(s0);
    this.toca3d(dt, alSuelo, suelo, enPista);
  }
  private sigueAlto(): number {
    const o = this.sigue();
    return o?.tipo === 'rodeo' && this.ayuda === 'mucha' ? o.y : this.senda(60);
  }
  /** Altura a la que conviene estar `d` metros más allá; al final, la de posarse. */
  senda(d: number): number {
    return this.t + d > -400 ? EN_TIERRA - 9 : this.w.altura(this.a.s + d);
  }
  /** Con mucha ayuda, también el rodeo a Benidorm lo hace casi solo. */
  private conRodeo(aire: Aire): Aire {
    const o = this.sigue();
    if (o?.tipo !== 'rodeo') return aire;
    return { ...aire, cx: this.ayuda === 'mucha' ? o.x : aire.cx, rumbo: this.ayuda === 'mucha' ? Math.atan2(o.x - this.a.x, Math.max(120, o.s - this.a.s)) : aire.rumbo };
  }
  /** Lo que hace el botón. */
  private bote(toque: boolean): void {
    if (!toque) return;
    const b = this.boton;
    if (b === 'ARRANCA') this.suceso!.n++;
    else if (b === 'TREN') {
      this.a.tren = true;
      this.di({ que: 'tren', como: 'fuera' });
    } else if (b === 'PIRUETA') {
      this.a.pirueta = 0.001;
      this.piruetas++;
      this.anima(-0.05);
      this.di({ que: 'pirueta' });
    }
  }
  private pasaAros(s0: number): void {
    const { a } = this;
    for (const o of this.aros) {
      if (o.hecho !== undefined || o.s > a.s || o.s < s0 - 1) continue;
      const dentro = Math.hypot(o.x - a.x, o.y - a.y) < o.r + 5;
      if (o.tipo === 'falso') {
        o.hecho = dentro ? 0 : -1;
        if (!dentro) continue;
        if (this.suceso?.cual === 'loro') this.suceso.mal = 1;
        this.golpe('picado', 1, 0.15);
        this.seguidos = 0;
        continue;
      }
      o.hecho = dentro ? 0 : -1;
      if (!dentro) {
        this.seguidos = 0;
        continue;
      }
      this.arosHechos++;
      this.seguidos++;
      this.anima(0.03);
      this.di({ que: 'aro', racha: this.seguidos });
      if (o.tipo !== 'rodeo') this.suma(1);
    }
    if (this.aros.length > 40 || (this.aros[0] && this.aros[0].s < a.s - 300)) this.aros = this.aros.filter((o) => o.s > a.s - 200);
  }

  /** Suelo, tejados, monumentos, gansos y demás. */
  private toca3d(dt: number, alSuelo: number, suelo: number, enPista: boolean): void {
    const { a, w, t } = this;
    // Bichos.
    for (const b of this.bichos) {
      b.x += b.vx * dt;
      if (b.dado !== undefined) {
        b.dado += dt;
        b.y += (b.que === 'ganso' ? 16 : 7) * dt;
        continue;
      }
      if (Math.abs(b.s - a.s) > b.r + 4) continue;
      const d = Math.hypot(b.x - a.x, (b.y - a.y) * 1.25);
      if (d > b.r + (b.que === 'ganso' ? 4 : 7)) continue;
      b.dado = 0;
      // Dos gansos seguidos son el mismo golpe.
      if (this.inmune) continue;
      if (b.que === 'nubarron') {
        this.relampagos++;
        a.wa += (this.q() < 0.5 ? -1 : 1) * 3.4;
        a.wc -= 1.2;
        this.golpe('rayo', 1, 0.8, undefined, b.de);
      } else {
        a.wa += (b.x > a.x ? -1 : 1) * (b.que === 'globo' ? 3 : 1.4);
        this.golpe(b.que, 1, b.que === 'globo' ? 0.5 : 0.3, undefined, b.de);
      }
    }
    this.bichos = this.bichos.filter((b) => b.s > a.s - 120 && (b.dado ?? 0) < 4);

    // Monumentos: el aire de alrededor aparta el avión.
    const o = w.estorbo(a.x, a.y, a.s);
    if (o) {
      const l = Math.sign(a.x - o.x) || 1;
      a.x += l * 46 * dt;
      a.rumbo += l * 1.6 * dt;
      if (!this.inmune) {
        a.wa += l * 2.6;
        this.golpe('monumento', 1, 0.55, o.que);
      }
    }

    // La pista.
    if (enPista && a.y <= EN_TIERRA && a.vy <= 0) return this.toma();
    // El llano de alrededor: aterrizaje en la hierba, y a la pista.
    if (!enPista && Math.abs(a.x) < 150 && t > -600 && t < 520 && alSuelo <= 0) {
      this.golpe('hierba', 1, 0.6);
      return this.toma('golpetazo');
    }
    if (alSuelo < -0.5) {
      // Un bote: contra el agua, los tejados o el monte no se estrella nadie.
      a.y += Math.min(40 * dt, -alSuelo);
      a.cabeceo = Math.max(a.cabeceo, 0.24);
      a.wc = Math.max(a.wc, 0.5);
      if (!this.inmune) this.golpe(w.alto(a.x, a.s) < 0 ? 'agua' : suelo > w.alto(a.x, a.s) + 2 ? 'tejado' : 'monte', 1, 0.6);
    }
    // Pasada la pista sin tocarla, o demasiado alto o ladeado: motor y al aire.
    if (t > 330 || (t > -160 && a.y - EN_TIERRA > 72 - (t + 160) * 0.13) || (t > -330 && Math.abs(a.x) > 150)) {
      this.fase = 'aire';
      this.espera = 1.5;
      this.intentos++;
      this.di({ que: 'aire', intento: this.intentos });
    }
  }

  /** Ruedas en el suelo (o panza). */
  private toma(nota?: Nota): void {
    const { a } = this;
    const vy = -a.vy;
    a.y = EN_TIERRA;
    let n: Nota = nota ?? (vy < 1.9 ? 'mantequilla' : vy < 4.2 ? 'buena' : vy < 8 ? 'golpetazo' : 'boing');
    if (n === 'boing' && this.rebotes++ < 2 && this.a.tren) {
      a.cabeceo = 0.17;
      a.wc = 0;
      a.y += 0.5;
      this.golpe('hierba', 1, 0.9, 'boing');
      this.di({ que: 'toma', nota: 'boing' });
      return;
    }
    if (n === 'boing') n = 'golpetazo';
    // Lo de haber botado no lo arregla una segunda toma suave.
    if (this.rebotes && n === 'mantequilla') n = 'buena';
    if (!a.tren) n = 'panza';
    this.fase = 'frena';
    this.tomas.push(n);
    this.suceso = null;
    this.tiemblan = [1, 1];
    this.di({ que: 'toma', nota: n });
    const automatico = this.intentos >= 2;
    if (n === 'mantequilla') {
      this.anima(0.35);
      if (!automatico) this.suma(3);
    } else if (n === 'buena') {
      this.anima(0.12);
      if (!automatico) this.suma(1);
    } else if (n === 'golpetazo') {
      this.golpes++;
      this.fuerza = 0.7;
      this.anima(-0.15);
    } else {
      this.golpes++;
      this.fuerza = 1;
      this.anima(-0.25);
      this.suma(-2);
    }
    if (this.parto) {
      this.parto = false;
      const bien = n === 'mantequilla' || n === 'buena';
      this.di({ que: 'bebe', bien });
      this.suma(bien ? 3 : 1);
    }
  }

  private frenando(m: Mando, dt: number, toque: boolean, solo: boolean): void {
    const { a, t, cruza } = this;
    if (toque) this.freno = 1.1;
    this.freno = Math.max(0, this.freno - dt);
    // Con la panza se para antes, entre chispas.
    const base = a.tren ? 0.3 : 0.62;
    const auto = solo || this.ayuda === 'mucha' || (this.ayuda === 'poca' && t > 230);
    rueda(a, { giro: lim(m.giro - lim(a.x / 20, -1, 1) * (this.ayuda === 'nada' ? 0 : 0.35), -1, 1), tira: 0 }, -Math.max(base, this.freno > 0 ? 1 : 0, auto ? 0.8 : 0), dt);
    a.y += (EN_TIERRA - a.y) * Math.min(1, dt * 8);
    a.alabeo += Math.sin(this.reloj * 21) * 0.01 * lim(a.v / 40, 0, 1) * (a.tren ? 1 : 3);
    if (Math.abs(a.x) > PISTA.ancho - 4 && !this.inmune && Math.abs(a.x) < 60) this.golpe('hierba', 1, 0.3);
    a.x = lim(a.x, -90, 90);
    if (cruza) {
      if (cruza.salta === undefined) {
        cruza.x += Math.sin(this.reloj * 1.7) * 2.2 * dt;
        const d = cruza.s - a.s;
        if (d < 210 && !this.hechos.has(`visto${this.k}`)) {
          this.hechos.add(`visto${this.k}`);
          this.di({ que: 'cruza', cual: cruza.cual });
        }
        if (d < 14 && d > -8 && a.v > 4) {
          cruza.salta = 0;
          // Salta por encima del ala: si se iba derecho a él, cuesta un punto; si se le ha esquivado, nada.
          if (Math.abs(cruza.x - a.x) < 11) this.golpe('cruza', 1, 0.35, cruza.cual);
        }
      } else cruza.salta += dt;
    }
    if (t > PISTA.largo + 4 && a.v > 2 && !this.hechos.has(`final${this.k}`)) {
      this.hechos.add(`final${this.k}`);
      this.golpe('valla', 1, 0.8);
      a.v *= 0.35;
    }
    if (a.v < 1.2) this.descarga();
  }
  private freno = 0;
  /** Quien aporrea el botón para arrancar el motor sigue un poco más: que no salga una pirueta sin querer. */
  private respiro = 0;

  /** Parados: bajan los de aquí y suben los siguientes. */
  private descarga(): void {
    this.a.v = 0;
    const p = this.k + 1;
    const bajan = this.aBordo.filter((x) => x.baja === p);
    this.aBordo = this.aBordo.filter((x) => x.baja !== p);
    const contentos = bajan.filter((x) => x.animo >= CONTENTO).length;
    this.entregados += bajan.length;
    this.contentos += contentos;
    const ultima = this.w.ciudades.length - 1;
    const suben = p === ultima ? 0 : Math.min(PLAZAS - this.aBordo.length, 6);
    this.di({ que: 'para', k: p, bajan: bajan.length, contentos, suben });
    this.suma(bajan.length + contentos);
    this.hechos.clear();
    if (p === ultima) {
      this.fase = 'fin';
      this.espera = 3.2;
      this.di({ que: 'fin' });
      return;
    }
    for (let j = 0; j < suben; j++) this.aBordo.push({ color: Math.floor(this.q() * 6), animo: 1, baja: ultima });
    this.fase = 'escala';
    this.espera = 4;
  }
  private enEscala(dt: number): void {
    this.espera -= dt;
    // Los últimos instantes, a cortina echada: el avión vuelve a la cabecera.
    this.tapa = lim(1 - this.espera / 0.6, 0, 1);
    if (this.espera > 0) return;
    this.k++;
    this.cruza = null;
    this.bichos = [];
    this.colocaEnPista();
    this.di({ que: 'sale', k: this.k });
  }
  private colocaEnPista(): void {
    Object.assign(this.a, nuevoAvion(this.w.pista(this.k) + SALIDA, 0, EN_TIERRA));
    this.fase = 'pista';
    this.espera = 0.7;
    // El aro que quedara de la bajada ya no cuenta.
    this.aros = this.aros.filter((o) => o.s > this.a.s + 400 && !o.tipo);
  }
  private otraVez(dt: number): void {
    const { a } = this;
    this.espera -= dt;
    a.v += (90 - a.v) * dt;
    a.cabeceo += (0.3 - a.cabeceo) * Math.min(1, dt * 4);
    a.alabeo *= 1 - Math.min(1, dt * 4);
    a.y += a.v * Math.sin(a.cabeceo) * dt;
    a.s += a.v * Math.cos(a.cabeceo) * dt;
    this.tapa = lim(1 - (this.espera - 0.1) / 0.6, 0, 1);
    if (this.espera > 0) return;
    const p = this.w.pista(this.k + 1);
    const tren = a.tren;
    Object.assign(a, nuevoAvion(p - 1840, 0, ALTO_BAJADA * 0.95), { v: 74, tren });
    this.fase = 'vuela';
    this.suceso = null;
    this.rebotes = 0;
    this.hechos.delete(`cruza${this.k}`);
    this.cruza = null;
    // Los aros de la bajada vuelven a estar, pero ya no dan puntos dos veces.
    this.empezados = SUCESOS.length;
  }
  get acabado(): boolean {
    return this.fase === 'fin' && this.espera <= 0;
  }
  /** Metros que quedan hasta la siguiente pista. */
  get quedan(): number {
    return Math.max(0, -this.t - PISTA.largo + 60);
  }
}

/** Un piloto apañado: va de aro en aro y aterriza. Lo usan las pruebas y la demostración. */
export function piloto(v: Viaje): Mando & { toca: boolean } {
  const { a } = v;
  const o = v.sigue();
  const t = v.t;
  if (v.fase === 'pista') return { giro: 0, tira: a.v > DESPEGA + 4 ? 0.7 : 0, toca: false };
  if (v.fase !== 'vuela') return { giro: lim(-a.x / 20, -0.5, 0.5), tira: 0, toca: v.fase === 'frena' && v.t > 60 };
  const cerca = t > -640;
  const [x, y, s] = cerca || !o ? [cerca ? 0 : v.w.ruta(a.s + 200).x, v.senda(cerca ? 90 : 200), a.s + (cerca ? 160 : 200)] : [o.x, o.y, o.s];
  const d = Math.max(60, s - a.s);
  const rumbo = Math.atan2(x - a.x - v.tiempo.viento * 4, d);
  let giro = lim((rumbo - a.rumbo) * 2.6, -1, 1);
  let tira = lim((Math.atan2(y - a.y, d) - a.cabeceo * 0.55) * 4.2, -0.9, 0.9);
  if (cerca && a.y - EN_TIERRA < 12) tira = lim((-2.2 - a.vy) * 0.16, -0.4, 0.8);
  if (v.suceso?.cual === 'cabra') [giro, tira] = [-giro, -tira];
  if (v.suceso?.cual === 'tuna') giro = v.suceso.mal > 0 ? -0.95 : 0.95;
  if (v.suceso?.cual === 'nino') tira = v.suceso.mal > 0 ? -0.8 : 0.9;
  const b = v.boton;
  return { giro, tira, toca: (b === 'ARRANCA' && Math.floor(v.reloj * 6) % 2 === 0) || b === 'TREN' };
}
export { TRAMO };
