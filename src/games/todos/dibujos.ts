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
