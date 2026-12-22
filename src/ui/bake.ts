/**
 * «Hornear»: un SVG se convierte en imagen, sin filtros en vivo. Vale para piezas pequeñas; lo
 * grande y quieto que queda debajo de algo que se mueve va con `bakeCanvas`.
 */
export function svgUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function bakeImg(svg: string, cls = '', alt = ''): HTMLImageElement {
  const img = new Image();
  img.decoding = 'async';
  img.draggable = false;
  img.alt = alt;
  if (cls) img.className = cls;
  img.src = svgUrl(svg);
  return img;
}

/** Espera a que una imagen esté lista (para cambiar sin parpadeo). */
export function ready(img: HTMLImageElement): Promise<void> {
  return img.decode ? img.decode().catch(() => undefined) : Promise.resolve();
}

/**
 * Dibujo grande y quieto (mesa, tablero) como mapa de bits de verdad. Un SVG en un <img> no lo es:
 * el navegador vuelve a trazar todas sus líneas en cada zona que se repinta, y en la Xiaomi mover
 * una ficha por encima de la mesa bajaba a 11 fotogramas por segundo. Aquí se traza una sola vez
 * en un <canvas>; `ready` avisa cuando ya se ve. `opaque`: sin transparencia (el fondo de la mesa).
 */
export interface Baked extends HTMLCanvasElement {
  ready: Promise<void>;
}
export function bakeCanvas(svg: string, w: number, hh: number, cls = '', alt = '', opaque = false): Baked {
  const c = document.createElement('canvas') as Baked;
  c.width = w;
  c.height = hh;
  if (cls) c.className = cls;
  if (alt) {
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', alt);
  } else c.setAttribute('aria-hidden', 'true');
  const img = new Image();
  img.src = svgUrl(svg);
  c.ready = ready(img).then(() => {
    c.getContext('2d', { alpha: !opaque })?.drawImage(img, 0, 0, w, hh);
  });
  return c;
}

/**
 * Decodifica de antemano las imágenes que salen en animaciones (dados, estrellas, confeti):
 * así la primera vez no hay un fotograma largo justo al empezar a moverse.
 * Se guardan las referencias para que el navegador conserve el mapa de bits.
 */
const warm: HTMLImageElement[] = [];
export function prewarm(svgs: string[]): void {
  for (const svg of svgs) {
    const img = new Image();
    img.src = svgUrl(svg);
    void ready(img);
    warm.push(img);
  }
}
