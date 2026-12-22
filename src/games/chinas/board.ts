/** Dibujo de la estrella de las damas chinas, compartido por la tele, la portada y el móvil. */
import { finish, grain } from '../../ui/materials';
import { CELLS, NEXT, pointOf, POINTS } from './rules';

const INK = '#2B211B';
export const W = 972;
const DX = 58;
const DY = DX * 0.866;
const HOLE = 19;
export const PIECE = 46;
export const centerOf = (i: number): { x: number; y: number } => ({ x: W / 2 + (CELLS[i].q + CELLS[i].r / 2) * DX, y: W / 2 + CELLS[i].r * DY });

/** La estrella: madera, puntas teñidas por color de salida y los 121 agujeros. */
export function starSvg(tint: (string | null)[], size = W, holeR = HOLE): string {
  const k = size / W;
  const pts = (a: number[][]) => a.map(([x, y]) => `${(x * k).toFixed(1)},${(y * k).toFixed(1)}`).join(' ');
  const R = 8 * DY + 70;
  // El contorno de una vez (doce vértices): así la luz de la madera cruza la estrella sin costuras.
  const outline = pts(
    Array.from({ length: 12 }, (_, j) => {
      const a = ((j * 30 - 90) * Math.PI) / 180;
      const r = j % 2 ? R / Math.sqrt(3) : R;
      return [W / 2 + r * Math.cos(a), W / 2 + r * Math.sin(a)];
    }),
  );
  const star = (attrs: string) => `<polygon points="${outline}" ${attrs} stroke-linejoin="round"/>`;
  const line = (c: string, w: number, more = '') => star(`fill="${c}" stroke="${c}" stroke-width="${w * k}" ${more}`);
  // Canto, marco de nogal, filete de latón y arce con veta: capas quietas, de fuera adentro.
  const parts = [
    finish('star', '#f3cf98', '#dba567', '#b87a3f'),
    finish('hole', '#2f190b', '#54301a', '#8a5a32'),
    grain(),
    line(INK, 17, `transform="translate(0 ${5 * k})"`),
    line('#4a2a19', 13, `transform="translate(0 ${4 * k})"`),
    line(INK, 17),
    line('#7a4a2b', 12),
    line('#e0b25c', 4),
    star('fill="url(#star)"'),
    star('fill="url(#grain)"'),
  ];
  // Las puntas: un triángulo de color bajo los agujeros de cada una.
  POINTS.forEach((cells, p) => {
    const c = tint[p];
    if (!c) return;
    // Las tres esquinas: los agujeros de la punta con solo dos vecinos dentro de ella.
    const corners = cells.filter((i) => NEXT[i].filter((x) => x >= 0 && pointOf(x) === p).length === 2).map(centerOf);
    const cx = corners.reduce((a, q) => a + q.x, 0) / 3;
    const cy = corners.reduce((a, q) => a + q.y, 0) / 3;
    const grow = (q: { x: number; y: number }) => [cx + (q.x - cx) * 1.36, cy + (q.y - cy) * 1.36];
    parts.push(`<polygon points="${pts(corners.map(grow))}" fill="${c}" fill-opacity=".62" stroke="#7a4a2b" stroke-width="${3 * k}" stroke-linejoin="round"/>`);
  });
  for (let i = 0; i < CELLS.length; i++) {
    const { x, y } = centerOf(i);
    parts.push(`<circle cx="${(x * k).toFixed(1)}" cy="${(y * k + 2 * k).toFixed(1)}" r="${(holeR * k).toFixed(1)}" fill="#fff3d2" opacity=".6"/><circle cx="${(x * k).toFixed(1)}" cy="${(y * k).toFixed(1)}" r="${(holeR * k).toFixed(1)}" fill="url(#hole)" stroke="#3a2114" stroke-width="${2 * k}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${parts.join('')}</svg>`;
}

