/** Dibujos del bingo compartidos por la mesa con mando y la de móviles. */
import { bingoBall } from '../../ui/materials';

export const BALL_COLORS = ['#26A69A', '#F26B5B', '#F7D046', '#4FA3E0', '#E2557C', '#7CCB8F', '#F27A1F', '#8A3FC2', '#2F9A45'];

export function ballSvg(n: number, size: number): string {
  const col = BALL_COLORS[Math.min(8, Math.floor(n / 10))];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${bingoBall(n, col)}</svg>`;
}

export const STAGE_NAME: Record<string, string> = { linea: 'Línea', dos: 'Dos líneas', bingo: '¡Bingo!' };
