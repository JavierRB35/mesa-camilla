/**
 * Los trazos de un dibujo, sin nada de pantalla: los comparten la tele y el móvil.
 *
 * El papel mide 1000 × 1000 (en un móvil alto o ancho, el lado largo es 1000 y el otro, menos). Un
 * trazo viaja y se guarda como texto: dos caracteres en base 36 por coordenada, cuatro por punto.
 */
export type Punto = [number, number];

/** Lado del papel. */
export const LADO = 1000;
/** Puntos de un dibujo como mucho: lo que da de sí un garabato largo sin llenar el guardado. */
export const MAX_PUNTOS = 3000;
/** Puntos en una sola orden del móvil: con esto la orden no pasa de los 4 KB que admite la tele. */
export const MAX_ENVIO = 400;

const c2 = (n: number): string => Math.max(0, Math.min(LADO, Math.round(n))).toString(36).padStart(2, '0');

export function codifica(pts: Punto[]): string {
  return pts.map(([x, y]) => c2(x) + c2(y)).join('');
}

/** ¿Es un trozo de trazo bien escrito? Lo que llega por la red no se da por bueno sin mirarlo. */
export function valido(s: unknown): s is string {
  if (typeof s !== 'string' || !s || s.length > MAX_ENVIO * 4 || !/^(?:[0-9a-z]{4})+$/.test(s)) return false;
  for (let i = 0; i < s.length; i += 2) if (parseInt(s.slice(i, i + 2), 36) > LADO) return false;
  return true;
}

export function descodifica(s: string): Punto[] {
  const out: Punto[] = [];
  for (let i = 0; i + 4 <= s.length; i += 4) out.push([parseInt(s.slice(i, i + 2), 36), parseInt(s.slice(i + 2, i + 4), 36)]);
  return out;
}

export function cuentaPuntos(trazos: string[]): number {
  return trazos.reduce((n, t) => n + t.length / 4, 0);
}

/**
 * La línea redondeada que pasa entre los puntos (un dedo rápido deja pocos y muy separados), hecha
 * de tramos cortos de unas 12 unidades: así se puede pintar poco a poco a velocidad constante.
 */
export function suaviza(pts: Punto[], paso = 12): Punto[] {
  if (pts.length < 2) return pts.slice();
  const out: Punto[] = [pts[0]];
  const recta = (b: Punto) => {
    const a = out[out.length - 1];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / paso));
    for (let i = 1; i <= n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  };
  const medio = (a: Punto, b: Punto): Punto => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  recta(medio(pts[0], pts[1]));
  for (let i = 1; i < pts.length - 1; i++) {
    const a = out[out.length - 1];
    const q = pts[i];
    const b = medio(q, pts[i + 1]);
    const n = Math.max(1, Math.ceil((Math.hypot(q[0] - a[0], q[1] - a[1]) + Math.hypot(b[0] - q[0], b[1] - q[1])) / paso));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * q[0] + t * t * b[0], u * u * a[1] + 2 * u * t * q[1] + t * t * b[1]]);
    }
  }
  recta(pts[pts.length - 1]);
  return out;
}

/** Un tramo del dibujo: desde dónde (`null`, se apoya el lápiz) y hasta dónde. */
export interface Tramo {
  a: Punto | null;
  b: Punto;
}

/**
 * Saca de la cola lo que da tiempo a pintar con `largo` unidades de línea. Si un tramo no cabe entero,
 * se parte y el resto espera: así la punta avanza lo mismo en cada fotograma, sin saltos ni parones.
 */
export function gasta(cola: Tramo[], largo: number): Tramo[] {
  const out: Tramo[] = [];
  let i = 0;
  for (; i < cola.length; i++) {
    const { a, b } = cola[i];
    const d = a ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
    if (a && d > largo + 1e-6) {
      if (largo > 0) {
        const q: Punto = [a[0] + ((b[0] - a[0]) * largo) / d, a[1] + ((b[1] - a[1]) * largo) / d];
        out.push({ a, b: q });
        cola[i] = { ...cola[i], a: q };
      }
      break;
    }
    out.push(cola[i]);
    largo -= d;
  }
  cola.splice(0, i);
  return out;
}

/** Lo que mide la línea de estos tramos. */
export const mide = (cola: Tramo[]): number => cola.reduce((n, { a, b }) => n + (a ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0), 0);

export interface Encaje {
  k: number;
  dx: number;
  dy: number;
}

/**
 * Cómo colocar el dibujo en un hueco de `w` × `h`: centrado y tan grande como quepa, sin ampliar
 * demasiado un garabato pequeño. Lo que está torcido sigue torcido: solo cambia el tamaño.
 */
export function encaja(trazos: string[], w: number, h: number, margen: number): Encaje {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const t of trazos)
    for (const [x, y] of descodifica(t)) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  if (x0 > x1) return { k: 1, dx: 0, dy: 0 };
  const tope = (Math.min(w, h) / LADO) * 2.2;
  const k = Math.min(tope, (w - 2 * margen) / Math.max(1, x1 - x0), (h - 2 * margen) / Math.max(1, y1 - y0));
  return { k, dx: w / 2 - (k * (x0 + x1)) / 2, dy: h / 2 - (k * (y0 + y1)) / 2 };
}
