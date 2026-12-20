/** Proyecta el extremo sobre el eje más cercano y limita la línea al borde del tablero. */
export function trazo(inicio: number, destino: number, ancho: number, alto: number): number[] {
  const x = inicio % ancho, y = Math.floor(inicio / ancho);
  const dx = destino % ancho - x, dy = Math.floor(destino / ancho) - y;
  const angulo = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4;
  const sx = Math.round(Math.cos(angulo)), sy = Math.round(Math.sin(angulo));
  const pasos = Math.round((dx * sx + dy * sy) / (sx * sx + sy * sy));
  const celdas = [inicio];
  for (let i = 1; i <= pasos; i++) {
    if (x + sx * i < 0 || x + sx * i >= ancho || y + sy * i < 0 || y + sy * i >= alto) break;
    celdas.push(inicio + (sy * ancho + sx) * i);
  }
  return celdas;
}

/** Un deslizamiento horizontal elige una opción. Nunca confirma una jugada. */
export function paso(dx: number, dy: number): -1 | 0 | 1 {
  return Math.abs(dx) >= 32 && Math.abs(dx) > 1.6 * Math.abs(dy) ? (dx > 0 ? 1 : -1) : 0;
}
