/** Código QR negro sobre blanco, módulos enteros y margen de cuatro módulos (se lee desde el sofá). */
import qrcode from 'qrcode-generator';

export function qrSvg(text: string, size: number): string {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  const quiet = 4;
  const total = n + quiet * 2;
  const mod = Math.max(1, Math.floor(size / total));
  const px = mod * total;
  const rects: string[] = [];
  for (let r = 0; r < n; r++) {
    // Tramos horizontales seguidos: menos elementos que un cuadrado por módulo.
    let c = 0;
    while (c < n) {
      if (!q.isDark(r, c)) {
        c++;
        continue;
      }
      const start = c;
      while (c < n && q.isDark(r, c)) c++;
      rects.push(`<rect x="${(start + quiet) * mod}" y="${(r + quiet) * mod}" width="${(c - start) * mod}" height="${mod}"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${px} ${px}" shape-rendering="crispEdges"><rect width="${px}" height="${px}" fill="#fff"/><g fill="#000">${rects.join('')}</g></svg>`;
}
