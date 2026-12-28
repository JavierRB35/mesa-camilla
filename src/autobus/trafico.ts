/**
 * Lo que se mueve por la carretera además del autobús: coches de frente, atascos detrás de un tractor,
 * vacas que cruzan y obras. Se choca de verdad, pero como en los dibujos animados: la vaca se queda
 * pegada al autobús hecha una alfombra, sale volando por encima, cae en la cuneta y mira mal; los coches y las vallas salen volando.
 * Nunca se acaba la partida por un golpe. Sin DOM: se prueba en `tests/autobus.test.ts`.
 */
import { azar } from './azar';
import { pisa } from './baches';
import { Calle, type Susto } from './calle';
import { ANCHO, type Autobus, CARRIL, ENSANCHE } from './fisica';
import { ABRE, PASO, type Ruta, type EnCalle, type Suceso, TOPES } from './ruta';

export interface Cosa {
  tipo: 'coche' | 'tractor' | 'vaca' | 'valla' | 'furgo' | 'camion';
  s: number;
  x: number;
  /** Velocidad por la carretera (negativa, de frente). Las vacas van de lado: positiva, a la derecha. */
  v: number;
  largo: number;
  ancho: number;
  /** Color del coche o pelaje de la vaca. */
  color: number;
  /** Suceso que la puso. */
  de: number;
  /** Coche de ciudad: va despacio, en fila y respeta los semáforos. */
  urbano?: boolean;
  /** En la autovía: por qué carril va (0, el de adelantar) y a cuánto. */
  via?: { fila: 0 | 1; v: number };
  /** Lado al que se aparta un coche golpeado de frente. */
  aparta?: number;
  /** Vaca que está dejando pasar al autobús. */
  cede?: boolean;
  /** Vaca que ya ha cruzado. */
  cruzada?: boolean;
  /** Vaca atropellada: pegada al autobús, alfombra voladora y otra vez en pie, mirando. */
  plana?: 'pegada' | 'alfombra' | 'enfadada';
  /** Segundos desde el último golpe. */
  golpe?: number;
  /** Lo que sale volando: altura, velocidades y vueltas. */
  y?: number;
  vy?: number;
  vx?: number;
  vuelta?: number;
  /** Lo más cerca que ha pasado sin tocarse. */
  hueco?: number;
}

/** Lo que cuenta la carretera: golpes, sustos y vacas que se despegan. */
export type Lance = 'vaca' | 'coche' | 'frente' | 'lado' | 'valla' | 'pelos' | 'despega' | 'bache' | Susto;

/** Medio largo del autobús. */
export const MORRO = 5;
/** De lejos no se ve nada: ahí aparecen las cosas. */
export const VISTA = 420;
const DE_FRENTE = 14;
const TRACTOR = 3.5;
/** Lo que corre la fila en la ciudad, y al salir de ella. */
const EN_FILA = 5.5;
const SE_VA = 24;
/** En la autovía: lo que corren de más los que vienen, y dónde va cada carril suyo. */
const DE_MAS = 11;
const [SU_CARRIL, SU_OTRO] = [1.2, 4];
/** Más lejos que esto van despacio: si no, el autobús nunca los alcanzaría. */
const ESPERAN = 150;
/** Al acabarse la autovía se van deprisa, y a estos metros ya no se les distingue. */
const SE_PIERDE = 170;
/** Metros antes de salir de la ciudad en los que la fila se despeja: ahí se acaba el carril bus. */
const CLAREA = 100;
/** Dónde se para quien «es un momento»: medio subido a la acera. */
const X_DOBLE = 7.4;
/** Lo que tarda el tractor en meterse en su campo desde que llegas. */
const PACIENCIA = 5;
const VACA = 2.2;
/** Metros por segundo a los que rodea lo que hay aparcado, si se queda parado detrás. */
const SALE = 2.2;
/** Por debajo de esta diferencia de velocidad es un toque, no un golpe. */
const TOQUE = 3;
/** Segundos que la vaca va pegada y los que vuela por encima del autobús hasta la cuneta. */
export const PEGADA = 1.7;
export const ALFOMBRA = 0.8;

/** Lo que pueden poner los que miran. */
export type Trasto = Suceso['que'];
/** Metros por delante del autobús a los que caen, como poco. */
const CAE = 130;

export class Trafico {
  cosas: Cosa[] = [];
  /** Qué hay delante, para avisar. */
  delante: Cosa['tipo'] | null = null;
  /** Quién puso lo último con lo que se ha tropezado, o nada si ya estaba en la ruta. */
  culpable = '';
  /** Con qué fuerza se ha cogido el último bache, de 0 a 1. */
  fuerza = 0;
  private estaba: number | null = null;
  private autores = new Map<number, string>();
  private lances: Lance[] = [];
  private rnd: () => number;
  private puestos = 0;
  private luego = 4;
  readonly calle: Calle;
  private enCalle = 0;
  /** Tramos de ciudad que ya tienen sus coches. */
  private llenas = new Set<string>();
  /** Segundos desde que se llegó a cada atasco. */
  private espera = new Map<number, number>();

  /** Metro en el que los que vienen de frente ceden el paso: el autobús está eligiendo camino. */
  cede = 0;

  /** El autobús se ha ido por el lado malo: lo que había delante queda más lejos. */
  desvia(ruta: Ruta, s: number, metros: number): void {
    this.ruta = ruta;
    for (const c of this.cosas) if (c.s > s && c.plana !== 'pegada') c.s += metros;
    this.calle.desvia(s, metros);
    if (ruta.extra) this.suceso(ruta.extra, 900);
  }

  constructor(private ruta: Ruta) {
    this.rnd = azar(ruta.semilla * 31 + 99);
    this.calle = new Calle(azar(ruta.semilla * 37 + 5));
  }

  /** Lo que ha pasado desde la última vez. */
  novedades(): Lance[] {
    return [...this.lances.splice(0), ...this.calle.novedades().map((x) => {
      this.culpable = '';
      return x;
    })];
  }

  /** Un jugador pone algo delante del autobús. Si no hay sitio, no lo pone. */
  mete(que: Trasto, b: Autobus, quien: string): boolean {
    const { ruta } = this;
    const fin = ruta.paradas[ruta.destino].i * PASO - 60;
    for (let s = b.s + CAE; s < Math.min(fin, b.s + VISTA - 60); s += 10) {
      const z = ruta.zonaEn(s);
      if (ruta.cruces.some((q) => s > q.i * PASO - 50 && s < (q.i + ABRE) * PASO)) continue;
      if (ruta.rotonda(s / PASO, 12)) continue;
      if (que === 'vacas' && ruta.autovia(s / PASO)) continue;
      if (z === 'tunel' || ruta.zonaEn(s + 30) === 'tunel' || ruta.zonaEn(s - 40) === 'tunel') continue;
      // Ni encima de una parada ni de otra cosa: que siempre se pueda pasar.
      if (ruta.paradas.some((p) => p.i * PASO > s - 60 && p.i * PASO < s + 45) || this.cosas.some((c) => c.v >= 0 && !c.urbano && !c.via && c.golpe === undefined && c.s > s - 60 && c.s < s + 60)) continue;
      const de = 1000 + this.autores.size;
      this.autores.set(de, quien);
      const hay = this.cosas.length;
      this.suceso({ que, s, lado: this.rnd() < 0.5 ? 1 : -1, n: 3 }, de);
      // Cae del cielo, cada cosa un poco después que la anterior.
      this.cosas.slice(hay).forEach((c, j) => {
        c.y = 9 + j * 2.5;
        c.vy = 0;
      });
      return true;
    }
    return false;
  }

  avanza(b: Autobus, dt: number): void {
    b.ancho = ENSANCHE * this.ruta.ensanche(b.s / PASO);
    this.pon(b, dt);
    this.calle.avanza(b, this.ruta, dt);
    const cortes = this.calle.cortes();
    for (const c of this.cosas) {
      if (c.golpe !== undefined) c.golpe += dt;
      if (c.vy !== undefined) this.vuela(c, dt);
      else if (c.tipo === 'valla' || (c.tipo === 'furgo' && c.aparta === undefined)) continue;
      else if (c.tipo === 'vaca') this.vaca(c, b, dt);
      else if (c.v < 0 || c.aparta !== undefined) this.deFrente(c, b, dt, cortes);
      else this.cola(c, b, dt, cortes);
    }
    this.cosas = this.cosas.filter((c) => c.s > b.s - 40 && c.s < b.s + VISTA + 250 && !(c.s > b.s + SE_PIERDE && c.v > 0 && (c.via ? this.pasada(c.s) : c.urbano && this.dejada(c.s))));
    this.toca(b, dt);
    this.mira(b);
    const f = pisa(this.ruta.baches, this.estaba ?? b.s, b);
    this.estaba = b.s;
    if (!f) return;
    this.fuerza = f;
    this.lances.push('bache');
    this.culpable = '';
    b.v *= 1 - 0.05 * f;
  }

  private pon(b: Autobus, dt: number): void {
    const { sucesos } = this.ruta;
    while (this.puestos < sucesos.length && sucesos[this.puestos].s < b.s + VISTA) this.suceso(sucesos[this.puestos], this.puestos++);
    const { calle } = this.ruta;
    while (this.enCalle < calle.length && calle[this.enCalle].i * PASO < b.s + VISTA) this.enLaCalle(calle[this.enCalle++]);
    for (const t of this.ruta.tramos) if (t.zona === 'ciudad' && !this.llenas.has(t.letrero) && t.desde * PASO < b.s + VISTA) this.llena(t.letrero, Math.max(b.s + 22, (t.desde + 6) * PASO), t.hasta * PASO);
    for (const t of this.ruta.tramos) if (t.zona === 'autovia' && !this.llenas.has(t.letrero) && t.desde * PASO < b.s + VISTA) this.puebla(t.letrero, Math.max(b.s + 40, (t.desde + 12) * PASO), (t.hasta - 22) * PASO);
    this.luego -= dt;
    if (this.luego <= 0) {
      // En la ciudad vienen muchos más.
      const z = this.ruta.zonaEn(b.s + VISTA);
      this.luego = z === 'ciudad' ? 1.4 + this.rnd() * 2.4 : z === 'autovia' ? 1 + this.rnd() * 1.6 : 6 + this.rnd() * 8;
      this.cosas.push({ tipo: 'coche', s: b.s + VISTA, x: -CARRIL, v: -DE_FRENTE, largo: 4.2, ancho: 1.7, color: Math.floor(this.rnd() * 5), de: -1, via: { fila: this.rnd() < 0.6 ? 1 : 0, v: 0 } });
    }
  }

  /** Los de la autovía: casi todos por la derecha, con algún camión, y alguno adelantando. */
  private puebla(cual: string, desde: number, hasta: number): void {
    this.llenas.add(cual);
    for (let s = desde, j = 0; s < hasta; j++, s += 24 + this.rnd() * 16) {
      const fila = j % 4 === 2 ? 0 : 1;
      const camion = fila === 1 && this.rnd() < 0.4;
      this.cosas.push({ tipo: camion ? 'camion' : 'coche', s, x: this.carril(fila, s), v: 6, largo: camion ? 9.6 : 4.2, ancho: camion ? 2.3 : 1.7, color: Math.floor(this.rnd() * 5), de: -2, via: { fila, v: camion ? 14 : fila ? 16 + this.rnd() * 2 : 21 } });
    }
  }
  /** ¿Ha salido de la ciudad? Quien se va, se va: si no, iría delante hasta la siguiente y haría cola a la entrada. */
  private dejada(s: number): boolean {
    return this.ruta.zonaEn(s) !== 'ciudad' && this.ruta.zonaEn(s + CLAREA) !== 'ciudad';
  }
  /** ¿Ha dejado atrás la autovía? */
  private pasada(s: number): boolean {
    return this.ruta.tramos.some((t) => t.zona === 'autovia' && s >= (t.hasta - 1) * PASO);
  }
  /** Centro del carril de cada fila de la autovía; al acabarse, todos al mismo. */
  private carril(fila: 0 | 1, s: number): number {
    return CARRIL + fila * ENSANCHE * this.ruta.autovia(s / PASO + 3);
  }

  /** La fila de coches del carril de al lado del carril bus, con algún hueco para cambiarse. */
  private llena(cual: string, desde: number, hasta: number): void {
    this.llenas.add(cual);
    for (let s = desde, j = 0; s < hasta - 30; j++) {
      this.cosas.push({ tipo: 'coche', s, x: CARRIL - 0.1, v: EN_FILA, largo: 4.2, ancho: 1.7, color: Math.floor(this.rnd() * 5), de: -2, urbano: true });
      s += j % 4 === 3 ? 34 + this.rnd() * 14 : 9 + this.rnd() * 5;
    }
  }
  private enLaCalle(x: EnCalle): void {
    if (x.que === 'doble') this.cosas.push({ tipo: 'furgo', s: x.i * PASO, x: X_DOBLE, v: 0, largo: 5, ancho: 1.9, color: 0, de: -2 });
    else this.calle.pon(x, this.ruta);
  }

  private suceso(x: Suceso, de: number): void {
    // En la ciudad está el carril bus: las obras lo cortan, y en vez de un tractor hay furgonetas en doble fila.
    const mas = ENSANCHE * this.ruta.ensanche(x.s / PASO);
    if (x.que === 'atasco' && mas) {
      for (let j = 0; j < 2; j++) this.cosas.push({ tipo: 'furgo', s: x.s + j * 7, x: this.ruta.autovia(x.s / PASO) ? 6.4 : X_DOBLE - 0.3, v: 0, largo: 5, ancho: 1.9, color: 0, de });
      return;
    }
    if (x.que === 'vacas') for (let j = 0; j < x.n; j++) this.cosas.push({ tipo: 'vaca', s: x.s + (j % 2) * 3.5, x: x.lado * (7 + j * 1.9) + (x.lado > 0 ? mas : 0), v: 0, largo: 1.2, ancho: 2.4, color: Math.floor(this.rnd() * 2), de });
    if (x.que === 'obras') for (let j = 0; j < 3; j++) this.cosas.push({ tipo: 'valla', s: x.s + j * 5, x: 3.6 + mas * 0.9 - j * 0.45, v: 0, largo: 0.5, ancho: 2.6, color: 0, de });
    if (x.que === 'atasco') {
      let { s } = x;
      this.cosas.push({ tipo: 'tractor', s, x: CARRIL, v: 0, largo: 7, ancho: 2.1, color: 0, de });
      for (let j = 0; j < x.n; j++) {
        s -= (j ? 7.5 : 9) + this.rnd() * 2;
        this.cosas.push({ tipo: 'coche', s, x: CARRIL + (this.rnd() - 0.5) * 0.5, v: 0, largo: 4.2, ancho: 1.7, color: j % 5, de });
      }
    }
  }

  private vuela(c: Cosa, dt: number): void {
    c.vy! -= 16 * dt;
    c.y = (c.y ?? 0) + c.vy! * dt;
    c.s += c.v * dt;
    c.x += (c.vx ?? 0) * dt;
    c.vuelta = (c.vuelta ?? 0) + dt * 7;
    if (c.y > 0) return;
    // Un coche vuelve a rodar; una valla se queda tirada.
    c.y = 0;
    c.vy = undefined;
    c.vuelta = 0;
    if (c.tipo === 'valla') c.v = 0;
  }
  /** Adónde se aparta uno que ha recibido por detrás: al arcén, o a la acera si hay carril bus. */
  private arcen(c: Cosa): number {
    return 7 + ENSANCHE * this.ruta.ensanche(c.s / PASO);
  }

  private deFrente(c: Cosa, b: Autobus, dt: number, cortes: number[]): void {
    if (c.aparta !== undefined) {
      c.x += (c.aparta - c.x) * Math.min(1, dt * 3);
      c.v += (0 - c.v) * Math.min(1, dt * 2);
      c.s += c.v * dt;
      return;
    }
    // Si hay vacas cruzando, espera.
    const vaca = this.cosas.some((o) => o.tipo === 'vaca' && o.v !== 0 && !o.plana && Math.abs(o.x) < 5.5 && c.s - o.s > 0 && c.s - o.s < 16);
    // Si el autobús está parado, pasa: puede que lo esté esperando.
    const para = this.cede && b.v > 3 && c.s > this.cede && c.s < this.cede + 25;
    const rojo = cortes.some((s) => c.s - s > 4 && c.s - s < 17) || this.cosas.some((o) => o !== c && o.v < 0 && o.v > -5 && o.aparta === undefined && c.s - o.s > 0 && c.s - o.s < 14);
    const a = this.ruta.autovia(c.s / PASO);
    if (a) c.x = -CARRIL - a * (SU_CARRIL + SU_OTRO * (c.via?.fila ?? 0));
    c.v = vaca || para || rojo ? Math.min(-0.01, c.v + 12 * dt) : Math.max(-DE_FRENTE - DE_MAS * a, c.v - 6 * dt);
    c.s += c.v * dt;
  }

  /** Los del atasco: cada uno sigue al de delante, y el primero es un tractor. */
  private cola(c: Cosa, b: Autobus, dt: number, cortes: number[]): void {
    if (c.tipo === 'tractor') {
      const ultimo = Math.min(...this.cosas.filter((o) => o.de === c.de).map((o) => o.s));
      const antes = this.espera.get(c.de) ?? 0;
      // Desde más lejos si el autobús está parado: puede haber otro atasco en medio.
      if (antes === 0 && b.s < ultimo - (b.v < 2 ? 140 : 45)) return;
      const t = antes + dt;
      this.espera.set(c.de, t);
      const fuera = t > PACIENCIA;
      if (fuera) c.x += Math.min(1.6 * dt, 8 - c.x);
      c.v = fuera && c.x > 7.8 ? 0 : TRACTOR;
      c.s += c.v * dt;
      return;
    }
    const ciudad = !!c.urbano && this.ruta.zonaEn(c.s + CLAREA) === 'ciudad';
    // Hasta que no llega el autobús no avanzan: si no, se encontraría la calle vacía.
    if (ciudad && c.s - b.s > 150) return;
    if (c.via && this.ruta.zonaEn(c.s + CLAREA) === 'ciudad') {
      // Los coches se ponen a la cola; los camiones se quedan fuera, en el arcén.
      c.via = undefined;
      if (c.tipo === 'camion') {
        c.aparta = this.arcen(c);
        return;
      }
      c.urbano = true;
    }
    if (c.via) return this.autovia(c, b, dt);
    // Rodea las obras por la izquierda.
    const obras = this.cosas.some((o) => o.tipo === 'valla' && o.golpe === undefined && o.s > c.s - 8 && o.s < c.s + 30);
    c.x += Math.max(-2 * dt, Math.min(2 * dt, (obras && !ciudad ? -0.4 : CARRIL) - c.x)) * Math.min(1, c.v / 3);
    let quiere = ciudad ? EN_FILA : c.urbano ? SE_VA : DE_FRENTE;
    if (ciudad) for (const s of cortes) if (s - c.s > 3.5 && s - c.s < 30) quiere = Math.min(quiere, Math.max(0, (s - c.s - 7) * 0.7));
    const mira = (s: number, x: number, v: number, medio: number) => {
      const hueco = s - c.s - medio - c.largo / 2;
      if (s > c.s && hueco < 50 && Math.abs(x - c.x) < 2.1) quiere = Math.min(quiere, Math.max(0, v + (hueco - 2.5) * 0.7));
    };
    for (const o of this.cosas) if (o !== c && o.v >= 0 && o.aparta === undefined && (o.tipo === 'coche' || o.tipo === 'tractor')) mira(o.s, o.x, o.v, o.largo / 2);
    mira(b.s, b.x, b.v, MORRO);
    c.v += Math.min(2.5 * dt, Math.max(-9 * dt, quiere - c.v));
    c.v = Math.max(0, c.v);
    c.s += c.v * dt;
  }

  /** Cada uno por su carril; el que va adelantando se aparta si el autobús viene detrás con prisa. */
  private autovia(c: Cosa, b: Autobus, dt: number): void {
    const via = c.via!;
    const dentro = this.ruta.autovia(c.s / PASO) > 0;
    const detras = c.s - b.s;
    if (via.fila === 0 && detras > 0 && detras < 32 && b.v > c.v && Math.abs(b.x - c.x) < 2 && !this.cosas.some((o) => o !== c && o.v >= 0 && o.x > 4 && Math.abs(o.s - c.s) < 16)) via.fila = 1;
    const cortado = this.cosas.some((o) => (o.tipo === 'valla' || (o.tipo === 'furgo' && o.aparta === undefined)) && o.golpe === undefined && o.s > c.s - 8 && o.s < c.s + 55);
    const x = this.carril(cortado ? 0 : via.fila, c.s);
    c.x += Math.max(-2.2 * dt, Math.min(2.2 * dt, x - c.x));
    let quiere = !dentro ? SE_VA + 4 : detras > ESPERAN ? 6 : via.v;
    const mira = (s: number, ox: number, v: number, medio: number) => {
      const hueco = s - c.s - medio - c.largo / 2;
      if (s > c.s && hueco < 50 && Math.min(Math.abs(ox - c.x), Math.abs(ox - x)) < 2.2) quiere = Math.min(quiere, Math.max(0, v + (hueco - 3) * 0.7));
    };
    for (const o of this.cosas) if (o !== c && o.v >= 0 && o.aparta === undefined && o.tipo !== 'vaca' && o.tipo !== 'valla') mira(o.s, o.x, o.v, o.largo / 2);
    mira(b.s, b.x, b.v, MORRO);
    c.v = Math.max(0, c.v + Math.min(4 * dt, Math.max(-9 * dt, quiere - c.v)));
    c.s += c.v * dt;
  }

  private vaca(c: Cosa, b: Autobus, dt: number): void {
    if (c.plana) {
      if (c.plana === 'pegada') {
        // Va pegada a la luneta, resbalando.
        c.s = b.s - MORRO;
        if (c.golpe! < PEGADA) return;
        c.plana = 'alfombra';
        c.x += b.x;
        // Cae bastante por delante: que dé tiempo a verle la cara al pasar.
        const cuneta = Math.min(6.6, TOPES[this.ruta.zonaEn(b.s + 30)] - 0.6) + ENSANCHE * this.ruta.ensanche(b.s / PASO + 7);
        c.v = b.v + (MORRO + 12 + b.v * 0.9) / ALFOMBRA;
        c.vx = (cuneta - c.x) / ALFOMBRA;
      } else if (c.plana === 'alfombra') {
        c.s += c.v * dt;
        c.x += c.vx! * dt;
        if (c.golpe! < PEGADA + ALFOMBRA) return;
        c.plana = 'enfadada';
        c.v = 0;
        this.cuenta('despega', c);
      }
      return;
    }
    if (c.v === 0) {
      if (!c.cruzada && c.s - b.s < 75 && c.s > b.s) c.v = -Math.sign(c.x) * VACA;
      return;
    }
    const x = c.x + c.v * dt;
    // No se mete contra el costado del autobús: lo deja pasar.
    const cerca = ANCHO + c.ancho / 2 + 0.2;
    c.cede = c.s - b.s < MORRO - 0.9 && c.s > b.s - MORRO - 1 && Math.abs(x - b.x) < cerca && Math.abs(x - b.x) < Math.abs(c.x - b.x);
    if (c.cede) return;
    c.x = x;
    if (c.x * Math.sign(c.v) > 12.2 + c.color * 2) {
      c.v = 0;
      c.cruzada = true;
    }
  }

  private toca(b: Autobus, dt: number): void {
    for (const c of this.cosas) {
      // Los que ya se han apartado no estorban más.
      if (c.plana || c.vy !== undefined || c.aparta !== undefined) continue;
      // En una rotonda, los que vienen van por el otro lado de la isla.
      if (c.v < 0 && this.ruta.rotonda(Math.ceil(c.s / PASO))) continue;
      const [ds, dx] = [c.s - b.s, b.x - c.x];
      const [largo, ancho] = [MORRO + c.largo / 2, ANCHO + c.ancho / 2];
      const rapido = b.v - (c.tipo === 'vaca' ? 0 : c.v);
      if (Math.abs(ds) >= largo || Math.abs(dx) >= ancho) {
        if (Math.abs(ds) < largo) c.hueco = Math.min(c.hueco ?? 9, Math.abs(dx) - ancho);
        else if (ds < 0 && c.hueco !== undefined) {
          // Ha pasado rozando sin tocar: eso sí es por los pelos.
          if (c.hueco < 0.6 && rapido > 10 && c.golpe === undefined) this.cuenta('pelos', c);
          c.hueco = undefined;
        }
        continue;
      }
      const lado = dx < 0 ? -1 : 1;
      if (b.atras && ds < 0 && c.tipo !== 'vaca') {
        // Marcha atrás contra el que espera detrás.
        b.s = c.s + largo;
        if ((c.golpe ?? 9) > 1.5) {
          this.cuenta('coche', c);
          c.golpe = 0;
        }
        c.s -= 0.6;
        continue;
      }
      if (c.tipo === 'valla') {
        if (c.golpe !== undefined) continue;
        this.cuenta('valla', c);
        this.lanza(c, b.v * 0.9 + 3, -lado * 4, 7);
        b.v *= 0.72;
      } else if (c.tipo === 'vaca') {
        if (b.v > TOQUE) {
          this.cuenta('vaca', c);
          c.plana = 'pegada';
          c.golpe = 0;
          c.v = 0;
          c.x = Math.max(-0.5, Math.min(0.5, -dx));
          b.v *= 0.6;
        } else if (ds > largo - 1.5) this.frena(b, c, largo, 0);
        else c.x = b.x - lado * ancho;
      } else if (c.v < 0) {
        this.cuenta('frente', c);
        c.aparta = c.x < 0 ? -7 : 7;
        this.lanza(c, 2, Math.sign(c.aparta) * 3, 5);
        b.v *= 0.2;
      } else if (ds > largo - 1.5) {
        // Por detrás: si va deprisa lo manda de un salto hacia delante.
        const antes = c.v;
        if (rapido > TOQUE && (c.golpe ?? 9) > 0.8) {
          this.cuenta('coche', c);
          if (c.tipo === 'coche') {
            // Se queda en el arcén, pensando en el parte.
            this.lanza(c, antes + rapido * 0.7, 1, 3.5);
            c.aparta = this.arcen(c);
          } else if (c.tipo === 'camion') c.aparta = this.arcen(c);
          else if (c.tipo === 'furgo') {
            this.lanza(c, rapido * 0.35, 1.5, 3);
            c.aparta = this.arcen(c);
          }
          c.golpe = 0;
          b.v = antes + rapido * 0.15;
        }
        // Contra algo aparcado no hay a quién esperar, y parado el volante no gira: mientras no se pise el
        // freno, sale solo hacia la carretera, y en cuanto asoma la esquina pasa rozando.
        const aparcado = antes === 0 && (c.tipo === 'furgo' || (c.tipo === 'tractor' && c.x > 7));
        if (aparcado && (rapido <= TOQUE || (c.golpe ?? 9) < 0.2) && dx < 0.4 - ancho) {
          c.golpe = 0;
          b.x = c.x - ancho;
          b.h = Math.min(0, b.h);
          continue;
        }
        const empuja = b.v > 0;
        this.frena(b, c, largo, antes + rapido * 0.15);
        if (empuja && aparcado) {
          b.x -= SALE * dt;
          b.h += (-0.25 - b.h) * Math.min(1, dt * 4);
          continue;
        }
        // Parado contra una esquina: se escurre hacia fuera, que si no se queda enganchado.
        if (rapido <= TOQUE && ancho - Math.abs(dx) < 0.4) b.x += lado * 0.02;
      } else {
        b.x = c.x + lado * ancho;
        if ((c.golpe ?? 9) > 1 && b.v > 4) {
          this.cuenta('lado', c);
          b.v *= 0.9;
        }
        c.golpe = 0;
      }
    }
  }
  private cuenta(x: Lance, c: Cosa): void {
    this.lances.push(x);
    this.culpable = this.autores.get(c.de) ?? '';
  }
  private frena(b: Autobus, c: Cosa, largo: number, v: number): void {
    b.s = Math.min(b.s, c.s - largo);
    b.v = Math.min(b.v, Math.max(0, v));
  }
  private lanza(c: Cosa, v: number, vx: number, vy: number): void {
    c.golpe = 0;
    c.v = v;
    c.vx = vx;
    c.vy = vy;
    c.y = 0.01;
  }

  private mira(b: Autobus): void {
    this.delante = null;
    let cerca = 95;
    for (const c of this.cosas) {
      const ds = c.s - b.s;
      if (ds < MORRO || ds > cerca || c.golpe !== undefined || (c.tipo === 'vaca' ? !c.v : c.v < 0)) continue;
      if (c.tipo !== 'vaca' && Math.abs(c.x - b.x) > ANCHO + c.ancho / 2) continue;
      cerca = ds;
      this.delante = c.tipo;
    }
  }
}
