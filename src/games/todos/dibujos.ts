/**
 * Dibujos de las fichas (los del mercadillo), para la tele y el móvil. Se piden a la Sopa tal cual
 * los pinta ella y se sacan de su casilla: así no se duplica el dibujo ni sus colores.
 */
import { decorate } from '../sopa/arte';

export function dibujo(label: string): SVGElement | null {
  const tmp = document.createElement('div');
  decorate(tmp, label, 0, 'mercado');
  const svg = tmp.querySelector('svg');
  if (!svg) return null;
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.classList.add('tu-art');
  return svg;
}

/** El mismo dibujo como texto SVG, para las miniaturas de «Seguir jugando» (van en una imagen). */
export function dibujoSvg(label: string, x: number, y: number, size: number): string {
  if (typeof document === 'undefined') return '';
  const svg = dibujo(label);
  if (!svg) return '';
  svg.removeAttribute('style');
  svg.removeAttribute('class');
  for (const [k, v] of Object.entries({ x, y, width: size, height: size })) svg.setAttribute(k, String(v));
  return new XMLSerializer().serializeToString(svg);
}
