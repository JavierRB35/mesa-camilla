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
/**
 * Dibujos ya trazados antes de hacer falta. Trazar una mesa entera le cuesta a la Xiaomi un cuarto
 * de segundo: se hace mientras se eligen las reglas y, al entrar en el juego, solo queda copiarla.
 * Se guardan pocos y cada uno se suelta al usarlo: en reposo no ocupan memoria.
 */
const early = new Map<string, Promise<ImageBitmap | null>>();
const WARM_MAX = 4;
const earlyKey = (svg: string, w: number, hh: number) => `${w}x${hh}:${svg}`;

export function prebake(svg: string, w: number, hh: number): void {
  const key = earlyKey(svg, w, hh);
  if (early.has(key) || typeof createImageBitmap !== 'function') return;
  while (early.size >= WARM_MAX) {
    const [old, p] = early.entries().next().value as [string, Promise<ImageBitmap | null>];
    early.delete(old);
    void p.then((b) => b?.close());
  }
  const img = new Image();
  img.src = svgUrl(svg);
  early.set(
    key,
    ready(img)
      .then(() => createImageBitmap(img, { resizeWidth: w, resizeHeight: hh }))
      .catch(() => null),
  );
}

/**
 * `fijo`: el dibujo no se vuelve a tocar y encima hay un lienzo que cambia muchas veces por segundo.
 * Con un lienzo 2D normal, cada uno de esos fotogramas copia también este, aunque esté quieto; con
 * `bitmaprenderer` se entrega una vez y ya está.
 */
export function bakeCanvas(svg: string, w: number, hh: number, cls = '', alt = '', opaque = false, fijo = false): Baked {
  const c = document.createElement('canvas') as Baked;
  c.width = w;
  c.height = hh;
  if (cls) c.className = cls;
  if (alt) {
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', alt);
  } else c.setAttribute('aria-hidden', 'true');
  const trace = (): Promise<void> => {
    const img = new Image();
    img.src = svgUrl(svg);
    return ready(img).then(() => {
      c.getContext('2d', { alpha: !opaque })?.drawImage(img, 0, 0, w, hh);
    });
  };
  const key = earlyKey(svg, w, hh);
  if (fijo) prebake(svg, w, hh);
  const done = early.get(key);
  if (done) {
    early.delete(key);
    c.ready = done.then((bmp) => {
      if (!bmp) return trace();
      const entrega = fijo ? c.getContext('bitmaprenderer', { alpha: !opaque }) : null;
      if (entrega) return entrega.transferFromImageBitmap(bmp);
      c.getContext('2d', { alpha: !opaque })?.drawImage(bmp, 0, 0, w, hh);
      bmp.close();
    });
  } else c.ready = trace();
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
