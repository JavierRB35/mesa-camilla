/** Dibujo de la estrella de las damas chinas, compartido por la tele, la portada y el móvil. */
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
  const tri = (rot: number) =>
    pts(
      [0, 1, 2].map((j) => {
        const a = ((rot + j * 120 - 90) * Math.PI) / 180;
        return [W / 2 + R * Math.cos(a), W / 2 + R * Math.sin(a) * 1.0];
      }),
    );
  const parts = [
    `<polygon points="${tri(0)}" fill="#B9783F" stroke="${INK}" stroke-width="${6 * k}" stroke-linejoin="round"/>`,
    `<polygon points="${tri(60)}" fill="#B9783F" stroke="${INK}" stroke-width="${6 * k}" stroke-linejoin="round"/>`,
    `<polygon points="${tri(0)}" fill="#C98A4E"/><polygon points="${tri(60)}" fill="#C98A4E"/>`,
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
    parts.push(`<polygon points="${pts(corners.map(grow))}" fill="${c}" opacity=".55" stroke="${INK}" stroke-width="${3 * k}" stroke-linejoin="round"/>`);
  });
  for (let i = 0; i < CELLS.length; i++) {
    const { x, y } = centerOf(i);
    parts.push(`<circle cx="${(x * k).toFixed(1)}" cy="${(y * k + 2 * k).toFixed(1)}" r="${(holeR * k).toFixed(1)}" fill="#fff" opacity=".22"/><circle cx="${(x * k).toFixed(1)}" cy="${(y * k).toFixed(1)}" r="${(holeR * k).toFixed(1)}" fill="#5A3519" stroke="${INK}" stroke-width="${2.5 * k}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${parts.join('')}</svg>`;
}

