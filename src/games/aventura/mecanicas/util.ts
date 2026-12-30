import { svgUrl } from '../../../ui/bake';

/** Un dibujo de línea como imagen: la tele lo traza una vez y luego solo lo coloca. */
export const dib = (svg: string, cls = '', alt = ''): string => `<img class="${cls}" src="${svgUrl(svg)}" alt="${alt}" draggable="false">`;
/** Botón de una mecánica: `a` es lo que le llega a `toca`, y también su sitio para el foco. */
export const bot = (a: string, dentro: string, cls = '', extra = '', clave = `av-${a}`): string => `<button type="button" class="av-b focusable ${cls}" data-a="${a}" data-focus-key="${clave}" ${extra}>${dentro}</button>`;
export const num = (a: string): number => Number(a.slice(a.indexOf(':') + 1));
/** Todas las ordenaciones de una lista corta. */
export function* ordenes<T>(xs: readonly T[]): Generator<T[]> {
  if (!xs.length) yield [];
  for (let i = 0; i < xs.length; i++) for (const r of ordenes([...xs.slice(0, i), ...xs.slice(i + 1)])) yield [xs[i], ...r];
}
