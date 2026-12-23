/**
 * Dibujos de La tarta del saber: la ruleta de barquillero, la tarta de seis porciones de cada
 * jugador y los iconos de los temas. Son SVG quietos: la vista los hornea y solo gira la ruleta.
 */
import { BookOpen, Castle, Clapperboard, CookingPot, FlaskConical, Globe, type IconNode } from 'lucide';
import { TEMAS, type Tema, type TemaInfo } from './temas';

const INK = '#2B211B';
const ICON: Record<Tema, IconNode> = {
  geografia: Globe, historia: Castle, ciencia: FlaskConical, letras: BookOpen, espectaculos: Clapperboard, costumbres: CookingPot,
};

/** Icono del tema, centrado en 0,0 y de `size` de lado. */
export function temaIcon(t: Tema, size: number, color: string, w = 2.2): string {
  const inner = (ICON[t] as unknown as [string, unknown, [string, Record<string, string>][]])[2].map(([tag, at]) => `<${tag} ${Object.entries(at ?? {}).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
  return `<g transform="scale(${size / 24}) translate(-12 -12)" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
}

export function temaIconSvg(t: Tema, size: number, color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-13 -13 26 26" aria-hidden="true">${temaIcon(t, 24, color)}</svg>`;
}

const pt = (r: number, deg: number, cx = 0, cy = 0) => {
  const a = (deg * Math.PI) / 180;
  return `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
};

/** Grados que gira el disco para que el tema `i` quede en la flecha (a la derecha). */
export const wheelAngle = (i: number): number => -i * 60;

/** El disco que gira, en un lienzo de 600 × 600. El tema `i` está centrado en 60·i grados. */
export function wheelSvg(): string {
  const R = 262;
  let s = '';
  TEMAS.forEach((t, i) => {
    const a = i * 60;
    s += `<path d="M0 0L${pt(R, a - 30)}A${R} ${R} 0 0 1 ${pt(R, a + 30)}Z" fill="url(#rad-${t.id})" stroke="#f3dca6" stroke-width="5"/>`;
    s += `<path id="arc-${t.id}" d="M${pt(222, a - 29)}A222 222 0 0 1 ${pt(222, a + 29)}" fill="none"/>`;
    s += `<text font-family="Lora, Georgia, serif" font-weight="700" font-size="33" fill="${t.ink}" text-anchor="middle"><textPath href="#arc-${t.id}" startOffset="50%">${t.short}</textPath></text>`;
    s += `<g transform="translate(${pt(152, a)}) rotate(${a + 90})"><circle r="47" fill="${t.dark}" opacity=".32"/>${temaIcon(t.id, 66, t.ink)}</g>`;
  });
  const pegs = Array.from({ length: 24 }, (_, i) => `<circle transform="translate(${pt(280, i * 15 + 7.5)})" r="7" fill="url(#brass)" stroke="${INK}" stroke-width="2"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="-300 -300 600 600">
<defs>${TEMAS.map((t) => `<radialGradient id="rad-${t.id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${R}"><stop offset=".25" stop-color="${t.dark}"/><stop offset=".62" stop-color="${t.color}"/><stop offset="1" stop-color="${t.color}"/></radialGradient>`).join('')}
<linearGradient id="brass" x2=".5" y2="1"><stop stop-color="#fff3b8"/><stop offset=".5" stop-color="#dca548"/><stop offset="1" stop-color="#8d5b1f"/></linearGradient></defs>
<circle r="297" fill="#5b1218" stroke="${INK}" stroke-width="5"/>
<circle r="280" fill="none" stroke="#8E1C24" stroke-width="28"/>
<circle r="266" fill="#f3dca6"/>
${s}${pegs}
<circle r="66" fill="url(#brass)" stroke="${INK}" stroke-width="5"/>
<circle r="50" fill="#8E1C24" stroke="#f3dca6" stroke-width="4"/>
${Array.from({ length: 6 }, (_, i) => `<circle transform="translate(${pt(33, i * 60 + 30)})" r="5" fill="#f3dca6"/>`).join('')}
<circle r="17" fill="url(#brass)" stroke="${INK}" stroke-width="3"/>
</svg>`;
}

export function pointerSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="110" height="110" viewBox="0 0 110 110"><path d="M8 60L78 26Q104 30 104 60Q104 90 78 94Z" fill="#24120c" opacity=".5"/><path d="M6 53L76 18Q102 24 102 53Q102 82 76 88Z" fill="#f7d046" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M22 50L76 25Q91 29 94 44" fill="none" stroke="#fff6c9" stroke-width="6" stroke-linecap="round"/><circle cx="78" cy="53" r="11" fill="#8E1C24" stroke="${INK}" stroke-width="4"/></svg>`;
}

const RX = 118, RY = 72;

/**
 * Una porción de tarta vista en perspectiva. `hits`: 0 hueco, 1 bizcocho (falta un acierto),
 * 2 porción entera, con su glaseado, la nata y el dibujo del tema.
 */
function slice(t: TemaInfo, i: number, hits: number): string {
  const mid = i * 60 - 60, gap = 2.2;
  const a0 = mid - 30 + gap, a1 = mid + 30 - gap;
  const r = (deg: number, k = 1): [number, number] => [RX * k * Math.cos((deg * Math.PI) / 180), RY * k * Math.sin((deg * Math.PI) / 180)];
  const [ox, oy] = r(mid, 0.05);
  const edge = Array.from({ length: 9 }, (_, k) => r(a0 + ((a1 - a0) * k) / 8, 0.95));
  const P = (z: number, pts: [number, number][]) => pts.map(([x, y]) => `${(x + ox).toFixed(1)},${(y + oy - z).toFixed(1)}`).join(' ');
  const [ix, iy] = [ox + r(mid, 0.62)[0], oy + r(mid, 0.62)[1]];
  if (!hits) {
    return `<polygon points="${P(0, [[0, 0], ...edge])}" fill="#d9c69c" stroke="#8f7440" stroke-width="2.5" stroke-dasharray="7 5"/>
<g transform="translate(${ix.toFixed(1)} ${iy.toFixed(1)}) scale(1 .72)">${temaIcon(t.id, 36, '#75602f', 2.4)}</g>`;
  }
  const H = hits > 1 ? 46 : 19;
  const wall = (a: [number, number], b: [number, number], c: string, z0: number, z1: number) =>
    `<polygon points="${P(z0, [a, b])} ${P(z1, [b, a])}" fill="${c}"/>`;
  const outline = (a: [number, number], b: [number, number]) => `<polygon points="${P(0, [a, b])} ${P(H, [b, a])}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
  let s = '';
  // Cortes: solo se ven los que miran hacia quien juega.
  const cuts: [[number, number], [number, number]][] = [[[0, 0], edge[0]], [edge[8], [0, 0]]];
  for (const [a, b] of cuts) {
    if (b[0] - a[0] <= 0) { // la cara mira hacia abajo en pantalla
      s += hits > 1
        ? wall(a, b, '#f0cf8d', 0, H) + wall(a, b, '#fff8e7', 13, 20) + wall(a, b, t.color, 28, 32) + wall(a, b, t.color, 39, H)
        : wall(a, b, '#f0cf8d', 0, H) + wall(a, b, t.light, 13, H);
      s += outline(a, b);
    }
  }
  let arc = '';
  for (let k = 0; k < 8; k++) {
    const m = a0 + ((a1 - a0) * (k + 0.5)) / 8;
    if (Math.sin((m * Math.PI) / 180) < -0.05) continue;
    arc += hits > 1 ? wall(edge[k], edge[k + 1], t.dark, 0, H) + wall(edge[k], edge[k + 1], t.color, 10, H) : wall(edge[k], edge[k + 1], '#d6a75c', 0, H) + wall(edge[k], edge[k + 1], t.light, 13, H);
  }
  s += arc;
  s += `<polygon points="${P(H, [[0, 0], ...edge])}" fill="${hits > 1 ? t.color : t.light}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
  if (hits > 1) {
    s += `<polyline points="${P(H - 1, Array.from({ length: 7 }, (_, k) => r(a0 + 6 + ((a1 - a0 - 12) * k) / 6, 0.87)))}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>`;
    for (let k = 0; k < 4; k++) { // nata en el borde
      const [x, y] = r(a0 + 8 + ((a1 - a0 - 16) * k) / 3, 0.88);
      s += `<g transform="translate(${(x + ox).toFixed(1)} ${(y + oy - H - 3).toFixed(1)})"><ellipse rx="8.5" ry="7" fill="#fff8e7" stroke="${INK}" stroke-width="1.8"/><ellipse cy="-4" rx="4.5" ry="4" fill="#fff"/></g>`;
    }
    s += `<g transform="translate(${(ox + r(mid, 0.53)[0]).toFixed(1)} ${(oy + r(mid, 0.53)[1] - H).toFixed(1)}) scale(1 .78)">${temaIcon(t.id, 36, t.ink, 2.6)}</g>`;
  } else {
    s += `<g transform="translate(${ix.toFixed(1)} ${(iy - H).toFixed(1)}) scale(1 .72)">${temaIcon(t.id, 34, t.dark, 2.6)}</g>`;
  }
  return s;
}

/** La tarta de un jugador en su plato (300 × 236). `hits[i]`: aciertos del tema i (0, 1 o 2). */
export function cakeSvg(hits: readonly number[], w = 300): string {
  // De atrás hacia delante, para que cada porción tape a la de detrás.
  const order = [0, 1, 2, 3, 4, 5].sort((a, b) => Math.sin(((a * 60 - 60) * Math.PI) / 180) - Math.sin(((b * 60 - 60) * Math.PI) / 180));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${Math.round((w * 236) / 300)}" viewBox="-150 -132 300 236">
<ellipse cy="13" rx="146" ry="90" fill="#1c120c" opacity=".35"/>
<ellipse cy="7" rx="145" ry="89" fill="#b9a273" stroke="${INK}" stroke-width="3"/>
<ellipse rx="145" ry="89" fill="#fffaf0" stroke="${INK}" stroke-width="3"/>
<ellipse rx="136" ry="82" fill="none" stroke="#2d6490" stroke-width="4"/>
<ellipse rx="124" ry="76" fill="#efe3c6"/>
${order.map((i) => slice(TEMAS[i], i, Math.min(2, hits[i] ?? 0))).join('')}</svg>`;
}
