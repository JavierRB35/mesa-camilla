/** El papel de la tele: un lienzo en el que los trazos se van sumando, sin volver a pintar lo de antes. */
import { h } from '../../ui/dom';
import { descodifica, encaja, gasta, suaviza, type Encaje, type Punto, type Tramo } from './trazos';

interface Paso extends Tramo {
  /** Lo recorrido hasta aquí (con lo que cuesta levantar el lápiz). */
  hasta: number;
  trazo: number;
}
export interface Guion {
  pasos: Paso[];
  total: number;
}

/** Lo que «cuesta» levantar el lápiz y empezar otro trazo, en unidades del papel. */
const LEVANTAR = 90;

/** El dibujo entero en pasos cortos, para repetirlo a velocidad constante. */
export function guionDe(trazos: string[]): Guion {
  const pasos: Paso[] = [];
  let total = 0;
  trazos.forEach((t, trazo) => {
    const pts = suaviza(descodifica(t));
    pts.forEach((b, i) => {
      const a = i ? pts[i - 1] : null;
      total += a ? Math.hypot(b[0] - a[0], b[1] - a[1]) : LEVANTAR;
      pasos.push({ a, b, hasta: total, trazo });
    });
  });
  return { pasos, total };
}

export class Lienzo {
  el: HTMLCanvasElement;
  private c: CanvasRenderingContext2D | null;
  private e: Encaje = { k: 1, dx: 0, dy: 0 };
  private guion: Guion = { pasos: [], total: 0 };
  private i = 0;
  /** Por dónde va la punta, si el último tramo está a medias. */
  private punta: Punto | null = null;

  /**
   * `res`: puntos del lienzo por cada píxel de pantalla. Mientras el dibujo avanza, cada fotograma
   * copia el lienzo entero aunque solo cambie la punta: a la mitad, son cuatro veces menos puntos.
   */
  constructor(private w: number, private hh: number, private grosor: number, res = 1) {
    this.el = h('canvas', { width: Math.round(w * res), height: Math.round(hh * res), style: `width:${w}px;height:${hh}px`, 'aria-hidden': 'true' });
    this.c = this.el.getContext('2d');
    this.c?.scale(res, res);
  }

  /** Papel en blanco. `marco`: papel cuadrado del lápiz loco, con su borde. */
  limpia(color: string, e: Encaje, marco = false): void {
    this.e = e;
    this.i = 0;
    this.punta = null;
    this.guion = { pasos: [], total: 0 };
    const c = this.c;
    if (!c) return;
    c.clearRect(0, 0, this.w, this.hh);
    if (marco) {
      c.lineWidth = 3;
      c.strokeStyle = '#c9ae7c';
      c.setLineDash([14, 12]);
      c.strokeRect(e.dx, e.dy, 1000 * e.k, 1000 * e.k);
      c.setLineDash([]);
    }
    c.strokeStyle = c.fillStyle = color;
    c.lineWidth = this.grosor;
    c.lineCap = c.lineJoin = 'round';
  }

  /** Prepara un dibujo para repetirlo poco a poco con `avanza`, centrado y a buen tamaño. */
  prepara(trazos: string[], color: string): Guion {
    this.limpia(color, encaja(trazos, this.w, this.hh, this.grosor * 3));
    return (this.guion = guionDe(trazos));
  }

  /** Pinta hasta esta parte del dibujo (0 a 1). Devuelve el trazo por el que va. `enteros`: solo trazos completos. */
  avanza(parte: number, enteros = false): number {
    const { pasos, total } = this.guion;
    let fin = this.i;
    while (fin < pasos.length && pasos[fin].hasta <= parte * total + 0.01) fin++;
    if (enteros) while (fin > this.i && fin < pasos.length && pasos[fin].trazo === pasos[fin - 1].trazo) fin--;
    const nuevos: Tramo[] = pasos.slice(this.i, fin);
    if (this.punta && nuevos.length) {
      nuevos[0] = { a: this.punta, b: nuevos[0].b };
      this.punta = null;
    }
    // Y del tramo siguiente, el trozo que toca.
    const s = enteros ? undefined : pasos[fin];
    if (s?.a) {
      const a = this.punta ?? s.a;
      const falta = s.hasta - parte * total;
      const trozo = gasta([{ a, b: s.b }], Math.hypot(s.b[0] - a[0], s.b[1] - a[1]) - falta);
      if (trozo.length) this.punta = trozo[0].b;
      nuevos.push(...trozo);
    }
    this.une(nuevos);
    this.i = fin;
    return fin ? pasos[fin - 1].trazo : -1;
  }

  /** El dibujo entero de una vez. */
  todo(trazos: string[], color: string, e?: Encaje): void {
    if (e) {
      this.limpia(color, e, true);
      this.guion = guionDe(trazos);
    } else this.prepara(trazos, color);
    this.avanza(1);
  }

  une(pasos: Tramo[]): void {
    const c = this.c;
    if (!c || !pasos.length) return;
    const { k, dx, dy } = this.e;
    c.beginPath();
    for (const { a, b } of pasos) {
      const x = b[0] * k + dx;
      const y = b[1] * k + dy;
      if (a && (a[0] !== b[0] || a[1] !== b[1])) {
        c.moveTo(a[0] * k + dx, a[1] * k + dy);
        c.lineTo(x, y);
      } else {
        // Un toque sin arrastrar también deja su punto. El lienzo no pinta una línea que no va a ningún
        // sitio, así que se traza un círculo mínimo y el grosor del lápiz hace el resto.
        c.moveTo(x + 0.5, y);
        c.arc(x, y, 0.5, 0, Math.PI * 2);
      }
    }
    c.stroke();
  }
}

/** El dibujo como SVG, para la miniatura de «Seguir jugando». */
export function dibujoPath(trazos: string[], lado: number): string {
  const e = encaja(trazos, lado, lado, lado * 0.1);
  return trazos.map((t) => descodifica(t).map(([x, y], i) => `${i ? 'L' : 'M'}${(x * e.k + e.dx).toFixed(0)} ${(y * e.k + e.dy).toFixed(0)}`).join('') + 'h0').join('');
}
