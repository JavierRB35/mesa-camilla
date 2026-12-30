/** Azar con forma: el mismo sitio da siempre lo mismo. */
export const casual = (x: number, y: number, k = 0): number => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Ondas suaves, de 0 a 1. */
export function ondas(x: number, y: number, k = 0): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j];
  const [a, b] = [u * u * (3 - 2 * u), v * v * (3 - 2 * v)];
  const p = casual(i, j, k) * (1 - a) + casual(i + 1, j, k) * a;
  const q = casual(i, j + 1, k) * (1 - a) + casual(i + 1, j + 1, k) * a;
  return p * (1 - b) + q * b;
}
/** Tres tallas de ondas, unas encima de otras. */
export const monte = (x: number, y: number, k = 0): number => ondas(x, y, k) * 0.57 + ondas(x * 2.1, y * 2.1, k + 7) * 0.29 + ondas(x * 4.3, y * 4.3, k + 13) * 0.14;
export const suave = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
