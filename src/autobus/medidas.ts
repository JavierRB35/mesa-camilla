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
