/**
 * «Hornear»: un SVG se convierte en imagen una sola vez. El navegador lo pinta al cargar y después
 * es un mapa de bits quieto (sin coste por fotograma, sin filtros en vivo).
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
