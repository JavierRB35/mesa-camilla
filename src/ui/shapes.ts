/**
 * Dibujos (SVG) de las fichas de cada jugador: forma + color + grabado + borde de tinta, y los
 * dados. Todo en un lienzo de 100 × 100; quien lo usa lo escala.
 */
import { IDENTITIES, type Identity } from '../core/players';

const INK = '#2B211B';

export function shapePath(shape: Identity['shape'], r = 44, cx = 50, cy = 50): string {
  const poly = (n: number, rot: number, rr = r) =>
    Array.from({ length: n }, (_, i) => {
      const a = rot + (i * 2 * Math.PI) / n;
      return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
  switch (shape) {
    case 'circulo':
      return `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
    case 'cuadrado':
      return `<rect x="${cx - r * 0.86}" y="${cy - r * 0.86}" width="${r * 1.72}" height="${r * 1.72}" rx="${r * 0.14}"/>`;
    case 'triangulo':
      return `<polygon points="${poly(3, -Math.PI / 2, r * 1.12)}" transform="translate(0 ${r * 0.16})" stroke-linejoin="round"/>`;
    case 'rombo':
      return `<polygon points="${poly(4, -Math.PI / 2, r * 1.06)}" stroke-linejoin="round"/>`;
    case 'hexagono':
      return `<polygon points="${poly(6, 0, r * 1.02)}" stroke-linejoin="round"/>`;
    case 'estrella': {
      const pts: string[] = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? r * 0.52 : r * 1.08;
        pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + 4 + rr * Math.sin(a)).toFixed(1)}`);
      }
      return `<polygon points="${pts.join(' ')}" stroke-linejoin="round"/>`;
    }
  }
}

/** Grabado pequeño en el centro de la ficha (en un cuadro de 40 × 40 centrado en 50,50). */
export function engraving(e: Identity['engraving'], color: string): string {
  const g = (inner: string) => `<g fill="${color}" stroke="none" transform="translate(30 30) scale(1)">${inner}</g>`;
  switch (e) {
    case 'sol':
      return g(`<circle cx="20" cy="20" r="8"/>${Array.from({ length: 8 }, (_, i) => `<rect x="18.5" y="2" width="3" height="7" rx="1.5" transform="rotate(${i * 45} 20 20)"/>`).join('')}`);
    case 'ancla':
      return g(`<circle cx="20" cy="7" r="3.6" fill="none" stroke="${color}" stroke-width="2.6"/><rect x="18.6" y="10" width="2.8" height="24"/><rect x="12" y="14" width="16" height="2.8" rx="1.4"/><path d="M6 24 Q8 36 20 36 Q32 36 34 24 L30 27 Q28 32 20 32 Q12 32 10 27 Z"/>`);
    case 'corazon':
      return g(`<path d="M20 35 C4 24 4 10 12 8 C16 7 19 10 20 13 C21 10 24 7 28 8 C36 10 36 24 20 35 Z"/>`);
    case 'hoja':
      return g(`<path d="M8 33 C6 16 18 5 34 6 C35 22 24 34 8 33 Z"/><path d="M9 32 L28 12" stroke="${INK}" stroke-opacity=".35" stroke-width="1.6"/>`);
    case 'flor':
      return g(`${Array.from({ length: 5 }, (_, i) => `<ellipse cx="20" cy="10" rx="5.5" ry="8.5" transform="rotate(${i * 72} 20 20)"/>`).join('')}<circle cx="20" cy="20" r="4.5" fill="${INK}" fill-opacity=".35"/>`);
    case 'luna':
      return g(`<path d="M26 5 A16 16 0 1 0 34 30 A12.5 12.5 0 1 1 26 5 Z"/>`);
  }
}

/** Ficha de un jugador como SVG completo (100 × 100). `size` en px. */
export function tokenSvg(identity: number, size = 44, opts: { ghost?: boolean; ring?: boolean } = {}): string {
  const id = IDENTITIES[identity % IDENTITIES.length];
  const light = id.engraving === 'sol' || id.color === '#F2BE22' ? '#7A5606' : '#FFF4DC';
  const op = opts.ghost ? ' opacity="0.5"' : '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"${op}>
<g fill="${id.dark}" transform="translate(0 6)">${shapePath(id.shape)}</g>
<g fill="${id.color}" stroke="${INK}" stroke-width="5">${shapePath(id.shape)}</g>
<g fill="none" stroke="#FFFFFF" stroke-opacity=".62" stroke-width="3.5" transform="translate(0 -2)">${shapePath(id.shape, 34)}</g>
${engraving(id.engraving, light)}
</svg>`;
}

/** Cara de dado de hueso, con puntos hundidos (100 × 100). */
export function dieSvg(value: number, size = 120): string {
  const P: Record<number, [number, number][]> = {
    1: [[50, 50]],
    2: [[28, 28], [72, 72]],
    3: [[26, 26], [50, 50], [74, 74]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
    6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
  };
  const dots = (P[value] ?? []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#3A2A1C"/><circle cx="${x - 2}" cy="${y - 2}" r="3" fill="#6B5440"/>`).join('');
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${value}">
<rect x="6" y="9" width="88" height="88" rx="18" fill="#B7A17C"/>
<rect x="4" y="4" width="88" height="88" rx="18" fill="#F6EEDB" stroke="#2B211B" stroke-width="3"/>
<rect x="10" y="9" width="76" height="20" rx="10" fill="#FFFFFF" opacity=".55"/>
${dots}</svg>`;
}
