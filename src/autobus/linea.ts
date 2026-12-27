/**
 * El juego del autobús de línea: recoger gente en las marquesinas, dejarla donde pide y llegar al
 * destino antes de que se acabe el tiempo. Un punto por pasajero entregado y otro si baja contento.
 * Sin DOM: se prueba en `tests/autobus.test.ts`.
 */
import { azar } from './azar';
import { type Autobus, enCampo } from './fisica';
import { CORRE, PASO, type Ruta, type Zona } from './ruta';

export const SEGUNDOS = 120;
/** Lo que se da de más si la ruta lleva autovía, que la hace algo más larga, si cruza dos ciudades y por cada rotonda. */
const DE_MAS = 10;
export const segundos = (ruta: Ruta): number => {
  const hay = (zona: Zona, n: number) => (ruta.tramos.filter((t) => t.zona === zona).length >= n ? DE_MAS : 0);
  return SEGUNDOS + hay('autovia', 1) + hay('ciudad', 2) + DE_MAS * ruta.rotondas.length;
};
export const PLAZAS = 12;
/** Lo que tarda uno en subir o bajar. */
const PUERTA = 0.25;
/** Desde aquí, frenar es querer parar: el autobús se arrima solo. */
const ARRIMA = 65;
/** Sin esa ayuda hay que frenar uno mismo: metros antes y después en los que vale. */
const ANTES = 16;
const DESPUES = 12;
/** Si uno se pasa pero sigue frenando, hasta estos metros más allá puede volver marcha atrás. */
const VUELVE = 25;
/** Segundos parado con el freno pisado antes de ir hacia atrás, y a cuánto va. */
const ENGRANA = 0.5;
const ATRAS = 4;
/** Dónde queda el autobús parado, y dónde la puerta y la cola. */
const X_PARADA = 3.1;
const X_PUERTA = 4.4;
const X_COLA = 5.7;
/** Con menos ánimo que esto, baja mareado. */
const CONTENTO = 0.5;
/** Quien hace autoestop sube en marcha si se pasa como mucho a esto: levantando el pie. */
const DESPACIO = 15;
/** Turistas: a cuánto hay que pasar para que la foto no salga movida, lo que alegra y lo que fastidia perderla. */
const FOTO = 11;
const ALEGRA = 0.35;
const FASTIDIA = 0.12;
/** Lo que se marean de más. */
const DELICADOS = 1.5;

export interface Viajero {
  /** Color de la ropa. */
  color: number;
  /** Parada en la que se baja. */
  baja: number;
  /** De 1 (encantado) a 0 (mareado). */
  animo: number;
  /** El autobús se ha saltado su parada. */
  pasado: boolean;
}

/** Alguien de pie en la calle, para dibujarlo. */
export interface Persona {
  s: number;
  x: number;
  color: number;
  /** Salta de contento. */
  salta?: boolean;
  /** Hacia dónde anda. */
  va?: { s: number; x: number };
  parada: number;
}

export type Suceso =
  | { que: 'sale' }
  | { que: 'cerca'; parada: number; bajan: number; suben: number }
  | { que: 'puertas'; parada: number }
  | { que: 'arranca'; parada: number; bajan: number; suben: number }
  | { que: 'pasada'; parada: number; bajaban: number }
  | { que: 'queda'; segundos: number }
  | { que: 'autoestop'; suben: number }
  /** Mirador: los turistas piden una foto, y luego la tienen o no. */
  | { que: 'foto'; como: 'pide' | 'hecha' | 'movida' }
  | { que: 'fin'; llega: boolean };


export class Linea {
  tiempo: number;
  /** Parada a la que se va. */
  sigue = 0;
  aBordo: Viajero[] = [];
  gente: Persona[] = [];
  entregados = 0;
  contentos = 0;
  /** Puntos perdidos por los golpes. */
  multa = 0;
  puertas = false;
  arrimando = false;
  fin: 'destino' | 'tiempo' | null = null;
  private esperan: Viajero[][];
  private avisada = -1;
  private reloj = 0;
  private abiertas = 0;
  private han = { bajan: 0, suben: 0 };
  private salio = false;
  private parado = 0;
  /** Gente que hace autoestop en un rodeo: suben en marcha si se pasa despacio a su lado. */
  private pulgares: { s: number; van: Viajero[] } | null = null;
  /** Mirador al que se va, y si ya lo han pedido. */
  private mirador = 0;
  private pedida = false;
  private sucesos: Suceso[] = [];

  readonly destino: number;

  /** `sola`: al frenar cerca de una marquesina, el autobús se arrima y para él. */
  constructor(
    public ruta: Ruta,
    public sola = false,
  ) {
    this.tiempo = segundos(ruta);
    const r = azar(ruta.semilla * 17 + 5);
    this.destino = ruta.destino;
    this.esperan = ruta.paradas.map(({ esperan }, p) =>
      Array.from({ length: esperan }, () => {
        // Un tercio va hasta el final; los demás, a una de las tres siguientes.
        const baja = r() < 0.34 ? this.destino : Math.min(this.destino, p + 1 + Math.floor(r() * 3));
        return { color: Math.floor(r() * 6), baja, animo: 1, pasado: false };
      }),
    );
    this.esperan.forEach((cola, p) => cola.forEach((v, j) => this.gente.push({ s: this.metros(p) + 3 - j * 1.1, x: X_COLA + this.corre(p) + (j % 2) * 0.5, color: v.color, parada: p })));
  }

  /** Se ha ido por el lado malo de un cruce: todo lo de más allá queda más lejos. */
  desvia(ruta: Ruta, s: number, metros: number): void {
    this.ruta = ruta;
    for (const g of this.gente) if (g.s > s) g.s += metros;
    if (!ruta.autoestop) return;
    const van = Array.from({ length: ruta.autoestop.n }, (_, j) => ({ color: (ruta.autoestop!.i + j * 2) % 6, baja: this.destino, animo: 1, pasado: false }));
    this.pulgares = { s: ruta.autoestop.i * PASO, van };
    van.forEach((v, j) => this.gente.push({ s: this.pulgares!.s - j * 1.3, x: X_COLA + (j % 2) * 0.4, color: v.color, parada: -1, salta: true }));
  }
  /** Metros hasta los que hacen autoestop, si los hay y caben. */
  autoestop(b: Autobus): number {
    const d = this.pulgares && this.aBordo.length < PLAZAS ? this.pulgares.s - b.s : -9;
    return d > -4 ? d : Infinity;
  }
  /** Metros hasta el próximo mirador, si van turistas dentro. */
  foto(b: Autobus): number {
    const f = this.ruta.fotos[this.mirador];
    return f === undefined || !this.aBordo.length ? Infinity : f * PASO - b.s;
  }
  private fotos(b: Autobus): void {
    const d = this.foto(b);
    if (d < 170 && d > 0 && !this.pedida) {
      this.pedida = true;
      this.sucesos.push({ que: 'foto', como: 'pide' });
    }
    if (Math.abs(d) < 9 && b.v < FOTO) this.hecha(true);
    else if (d < -9) this.hecha(false);
  }
  private hecha(bien: boolean): void {
    this.mirador++;
    if (this.pedida) this.sucesos.push({ que: 'foto', como: bien ? 'hecha' : 'movida' });
    this.pedida = false;
    for (const v of this.aBordo) v.animo = Math.min(1, Math.max(0, v.animo + (bien ? ALEGRA : -FASTIDIA)));
  }
  private recoge(b: Autobus): void {
    const q = this.pulgares;
    if (!q || Math.abs(q.s - b.s) > 5 || b.v > DESPACIO || b.x < 0) return;
    this.pulgares = null;
    const suben = q.van.slice(0, PLAZAS - this.aBordo.length);
    this.aBordo.push(...suben);
    for (const g of this.gente.filter((o) => o.parada === -1).slice(0, suben.length)) g.va = { s: b.s + 6, x: X_PUERTA - 0.6 };
    this.sucesos.push({ que: 'autoestop', suben: suben.length });
  }

  /** En la ciudad la marquesina está más a la derecha: en medio va el carril bus. */
  private corre(p = this.sigue): number {
    return CORRE * this.ruta.ensanche(this.ruta.paradas[p].i);
  }
  private metros(p: number): number {
    return this.ruta.paradas[p].i * PASO;
  }
  get puntos(): number {
    return this.entregados + this.contentos - this.multa;
  }
  /** Ánimo medio de los que van dentro. */
  get animo(): number {
    return this.aBordo.length ? this.aBordo.reduce((a, v) => a + v.animo, 0) / this.aBordo.length : 1;
  }
  /** Metros hasta la parada siguiente y hasta el destino. */
  distancia(b: Autobus, p = this.sigue): number {
    return Math.max(0, this.metros(p) - b.s);
  }
  bajan(p = this.sigue): number {
    return this.aBordo.filter((v) => v.baja === p || v.pasado).length;
  }
  suben(p = this.sigue): number {
    return Math.min(this.esperan[p].length, PLAZAS - this.aBordo.length + this.bajan(p));
  }
  /** Lo que ha pasado desde la última vez. */
  noticias(): Suceso[] {
    return this.sucesos.splice(0);
  }

  /**
   * Mueve el juego. Devuelve el pedal que vale (al arrimarse y con las puertas abiertas manda el
   * juego) y lo más rápido que puede ir para parar justo en la marquesina.
   */
  avanza(b: Autobus, pedal: number, dt: number): { pedal: number; v: number } {
    if (!this.salio) {
      this.salio = true;
      this.sucesos.push({ que: 'sale' });
    }
    this.mueveGente(dt);
    if (this.fin) return { pedal: 0, v: 0 };
    const llegado = this.puertas && this.sigue === this.destino;
    if (!llegado) {
      const antes = this.tiempo;
      this.tiempo = Math.max(0, this.tiempo - dt);
      for (const t of [30, 10]) if (antes > t && this.tiempo <= t) this.sucesos.push({ que: 'queda', segundos: t });
      if (!this.tiempo) return this.acaba('tiempo');
    }
    this.marea(b, dt);
    this.recoge(b);
    this.fotos(b);
    if (this.puertas) return this.atiende(b, pedal, dt);

    const p = this.sigue;
    const d = this.metros(p) - b.s;
    if (d < 200 && this.avisada < p) {
      this.avisada = p;
      this.sucesos.push({ que: 'cerca', parada: p, bajan: this.bajan(p), suben: this.suben(p) });
    }
    b.atras = 0;
    if (d < (this.sola ? -7 : -DESPUES) && p !== this.destino) {
      const vuelve = this.retrocede(b, pedal, d, dt);
      if (vuelve) return vuelve;
      this.pasa(p);
      return { pedal, v: Infinity };
    }
    if (!this.sola && p !== this.destino) {
      // Frena quien conduce. Junto a la marquesina, frenar es parar del todo, y ya despacio se acerca al bordillo.
      const vale = d < ANTES && pedal < -0.2;
      this.arrimando = vale && b.v < 9;
      if (this.arrimando) {
        b.x += (X_PARADA + this.corre() - b.x) * Math.min(1, dt * 1.6);
        b.h *= 1 - Math.min(1, dt * 3);
        if (b.v < 0.5) return this.abre(p);
      }
      return { pedal: vale ? Math.min(pedal, -0.86) : pedal, v: Infinity };
    }
    // Frenar cerca de una marquesina es querer parar. Al destino se llega siempre.
    if (d < ARRIMA && (pedal < -0.2 || p === this.destino)) this.arrimando = true;
    else if (pedal > 0.3) this.arrimando = false;
    if (!this.arrimando) return { pedal, v: Infinity };
    b.x += (X_PARADA + this.corre() - b.x) * Math.min(1, dt * 1.6);
    b.h *= 1 - Math.min(1, dt * 3);
    if (b.v < 0.5 && d < 6) return this.abre(p);
    return { pedal: 0, v: d < 0.4 ? 0 : Math.sqrt(2 * 7 * d) };
  }

  /** Te has pasado, pero frenas: parado del todo y con el freno pisado, hacia atrás hasta la marquesina. */
  private retrocede(b: Autobus, pedal: number, d: number, dt: number): { pedal: number; v: number } | null {
    if (pedal > -0.2 || d < -(DESPUES + VUELVE)) {
      this.parado = 0;
      return null;
    }
    this.parado = b.v < 0.3 ? this.parado + dt : 0;
    if (this.parado < ENGRANA) return { pedal: -1, v: Infinity };
    b.atras = ATRAS;
    b.s -= ATRAS * dt;
    b.x += (X_PARADA + this.corre() - b.x) * Math.min(1, dt * 1.2);
    b.h *= 1 - Math.min(1, dt * 3);
    return { pedal: -1, v: 0 };
  }
  /** Se ha pasado la parada, pero aún puede volver. */
  pasada(b: Autobus): boolean {
    return !this.puertas && !this.fin && this.sigue !== this.destino && this.metros(this.sigue) - b.s < (this.sola ? -7 : -DESPUES);
  }

  private abre(p: number): { pedal: number; v: number } {
    this.puertas = true;
    this.reloj = this.abiertas = 0;
    this.han = { bajan: 0, suben: 0 };
    this.sucesos.push({ que: 'puertas', parada: p });
    return { pedal: 0, v: 0 };
  }

  /** Metros a los que conviene empezar a frenar para esta parada. */
  frenar(b: Autobus): number {
    return this.sola ? ARRIMA : (b.v * b.v) / 15 + 12;
  }

  /** Puertas abiertas: primero bajan y luego suben, de uno en uno. Con el gas se sale antes de tiempo. */
  private atiende(b: Autobus, pedal: number, dt: number): { pedal: number; v: number } {
    const p = this.sigue;
    this.reloj += dt;
    this.abiertas += dt;
    if (this.reloj >= PUERTA) {
      this.reloj -= PUERTA;
      const k = this.aBordo.findIndex((v) => v.baja === p || v.pasado || p === this.destino);
      if (k >= 0) {
        const [v] = this.aBordo.splice(k, 1);
        const contento = v.animo > CONTENTO && !v.pasado;
        this.entregados++;
        if (contento) this.contentos++;
        this.han.bajan++;
        this.gente.push({ s: b.s + 3, x: X_PUERTA + this.corre(p), color: v.color, salta: contento, va: { s: b.s + 2 - this.han.bajan * 1.1, x: 6.7 + this.corre(p) + (this.han.bajan % 2) * 0.4 }, parada: p });
      } else if (this.esperan[p].length && this.aBordo.length < PLAZAS) {
        this.aBordo.push(this.esperan[p].shift()!);
        this.han.suben++;
        const uno = this.gente.find((g) => g.parada === p && !g.va && g.x < 6.5 + this.corre(p));
        if (uno) uno.va = { s: b.s + 3, x: X_PUERTA - 0.6 };
      } else {
        if (p === this.destino) return this.acaba('destino');
        return this.cierra(p);
      }
    }
    if (pedal > 0.5 && this.abiertas > 0.7 && p !== this.destino && !this.bajan(p)) return this.cierra(p);
    return { pedal: 0, v: 0 };
  }

  private cierra(p: number): { pedal: number; v: number } {
    this.puertas = this.arrimando = false;
    this.sucesos.push({ que: 'arranca', parada: p, ...this.han });
    this.sigue++;
    return { pedal: 0, v: Infinity };
  }

  private pasa(p: number): void {
    let bajaban = 0;
    for (const v of this.aBordo)
      if (v.baja === p) {
        v.pasado = true;
        bajaban++;
      }
    this.arrimando = false;
    this.sigue++;
    this.sucesos.push({ que: 'pasada', parada: p, bajaban });
  }

  private acaba(como: 'destino' | 'tiempo'): { pedal: number; v: number } {
    this.fin = como;
    this.puertas = false;
    this.sucesos.push({ que: 'fin', llega: como === 'destino' });
    return { pedal: 0, v: 0 };
  }

  /** Un golpe quita ánimo a todos los que van dentro, y puntos si los hay: nunca se debe nada. Dice cuántos. */
  golpe(cuanto: number, multa = 0): number {
    const quita = Math.min(multa, this.puntos);
    this.multa += quita;
    for (const v of this.aBordo) v.animo = Math.max(0, v.animo - cuanto);
    return quita;
  }

  /** Lo que marea: curvas deprisa, frenazos e ir por el campo. Con calma se pasa un poco. */
  private marea(b: Autobus, dt: number): void {
    const baja = Math.max(0, Math.abs(b.lado) - 5.5) * 0.045 + (b.frente < -9.5 ? 0.1 : 0) + (enCampo(b) ? 0.12 : 0);
    const delicado = this.ruta.recorrido.turistas ? DELICADOS : 1;
    for (const v of this.aBordo) v.animo = Math.min(1, Math.max(0, v.animo + (baja ? -baja * delicado : 0.02) * dt));
  }

  private mueveGente(dt: number): void {
    this.gente = this.gente.filter((g) => {
      if (!g.va) return true;
      const [ds, dx] = [g.va.s - g.s, g.va.x - g.x];
      const falta = Math.hypot(ds, dx);
      const anda = (falta > 6 ? 9 : 5) * dt;
      if (falta <= anda) {
        // Los que suben desaparecen dentro; los que bajan se quedan en la acera.
        if (g.va.x < X_PUERTA) return false;
        g.va = undefined;
        return true;
      }
      g.s += (ds / falta) * anda;
      g.x += (dx / falta) * anda;
      return true;
    });
  }
}
