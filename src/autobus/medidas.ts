/** Lo que se quiere saber de esta prueba: si la tele va fluida y cuánto tarda en llegar el volante. */
export interface Resumen {
  fps: number;
  /** Tanto por ciento de fotogramas que tardan más de 25 ms (se notan). */
  lentos: number;
  peor: number;
  /** Tiempo estimado desde que se mueve el móvil hasta que lo sabe la tele, en ms. */
  retraso: number;
  retrasoMalo: number;
  /** Veces por segundo que llega el volante, y parones de más de 150 ms. */
  envios: number;
  parones: number;
  segundos: number;
}

const MAX = 6000;

export class Medidas {
  private cuadros: number[] = [];
  private retrasos: number[] = [];
  private llegadas = 0;
  private parones = 0;
  private ultima = 0;
  private tiempoMovil = 0;

  cuadro(ms: number): void {
    this.cuadros.push(ms);
    if (this.cuadros.length > MAX) this.cuadros.shift();
  }

  /** Llega el volante en `t` (reloj de la página), con ida y vuelta `rtt` y `puente` ms dentro de la tele. */
  llega(t: number, rtt: number, puente: number): void {
    if (this.ultima) {
      const hueco = t - this.ultima;
      this.tiempoMovil += hueco;
      if (hueco > 150) this.parones++;
    }
    this.ultima = t;
    this.llegadas++;
    if (rtt > 0) this.retrasos.push(rtt / 2 + Math.max(0, puente));
    if (this.retrasos.length > MAX) this.retrasos.shift();
  }

  /** El móvil deja de conducir a propósito: ese hueco no es un parón. */
  corta(): void {
    this.ultima = 0;
  }

  /** Media de los últimos `n` fotogramas, en ms. */
  media(n: number): number {
    const u = this.cuadros.slice(-n);
    return u.length ? u.reduce((a, b) => a + b, 0) / u.length : 0;
  }

  resumen(): Resumen {
    const total = this.cuadros.reduce((a, b) => a + b, 0);
    const n = this.cuadros.length || 1;
    const orden = [...this.retrasos].sort((a, b) => a - b);
    const en = (p: number) => Math.round(orden[Math.min(orden.length - 1, Math.floor(orden.length * p))] ?? 0);
    return {
      fps: total ? Math.round((1000 * this.cuadros.length) / total) : 0,
      lentos: Math.round((1000 * this.cuadros.filter((c) => c > 25).length) / n) / 10,
      peor: Math.round(this.cuadros.reduce((a, b) => Math.max(a, b), 0)),
      retraso: en(0.5),
      retrasoMalo: en(0.95),
      envios: this.tiempoMovil ? Math.round((1000 * this.llegadas) / this.tiempoMovil) : 0,
      parones: this.parones,
      segundos: Math.round(total / 1000),
    };
  }
}

/** Anchos de dibujo, del que se usa siempre al último recurso. */
export const ANCHOS = [1600, 1280, 960] as const;
/** Fotogramas de cada tanda que se mira, y cuántos tarde (de más de 25 ms) ya se notan. */
const TANDA = 240;
const TARDE_MS = 25;
const MAL = 0.07;
const BIEN = 0.03;

/**
 * Con qué tamaño se dibuja. Solo baja si la tele va lenta dos tandas seguidas (un bache no cuenta), y si al
 * bajar no va mejor, vuelve a subir y no lo intenta más: entonces lo lento no era el dibujo. Lo que se guarda
 * es solo lo que ha servido, y tras un turno fluido se prueba otra vez el tamaño de antes.
 */
export class Tamano {
  private k: number;
  private n = 0;
  private tarde = 0;
  private malas: number[] = [];
  /** Lo lento que iba antes de bajar, mientras se comprueba si ha servido. */
  private antes = 0;
  private rendido = false;
  private turno = { n: 0, tarde: 0 };
  /** Los tamaños por los que ha pasado este turno, para el resumen. */
  pasos: number[] = [];

  constructor(
    guardado: number,
    private cambia: (ancho: number) => void,
    private guarda: (ancho: number) => void,
  ) {
    this.k = Math.max(0, ANCHOS.indexOf(guardado as (typeof ANCHOS)[number]));
    this.pasos = [this.ancho];
  }
  get ancho(): number {
    return ANCHOS[this.k];
  }

  /** Al empezar un turno: si el anterior fue fluido, un tamaño más. */
  empieza(): void {
    const { n, tarde } = this.turno;
    if (this.k && n >= TANDA * 4 && tarde / n < BIEN) this.pon(this.k - 1, true);
    this.turno = { n: 0, tarde: 0 };
    this.pasos = [this.ancho];
    this.corta();
    this.antes = 0;
  }
  /** Una pausa: lo medido a medias no vale. */
  corta(): void {
    [this.n, this.tarde, this.malas] = [-60, 0, []];
  }

  cuadro(ms: number): void {
    // Al arrancar y al cambiar de tamaño, los primeros no cuentan.
    if (++this.n <= 0) return;
    const llega = ms > TARDE_MS ? 1 : 0;
    this.tarde += llega;
    this.turno.n++;
    this.turno.tarde += llega;
    if (this.n < TANDA) return;
    const va = this.tarde / this.n;
    [this.n, this.tarde] = [0, 0];
    this.malas.push(va);
    if (this.malas.length < 2) return;
    const media = (this.malas[0] + this.malas[1]) / 2;
    if (this.antes) {
      const sirve = media < this.antes * 0.7;
      this.antes = 0;
      if (sirve) this.guarda(this.ancho);
      else {
        this.rendido = true;
        this.pon(this.k - 1);
      }
      this.malas = [];
    } else if (!this.rendido && Math.min(...this.malas) > MAL && this.k < ANCHOS.length - 1) {
      this.antes = media;
      this.pon(this.k + 1);
    } else this.malas.shift();
  }
  private pon(k: number, guarda = false): void {
    this.k = k;
    this.cambia(this.ancho);
    this.pasos.push(this.ancho);
    if (guarda) this.guarda(this.ancho);
    this.corta();
  }
}
