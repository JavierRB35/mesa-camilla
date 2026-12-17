/** Dados de póquer de marfil y el cubilete de cuero (también los usa el móvil). */
import { FACES } from './rules';

const INK = '#351F19';
const RED = '#8C241D';

/** Cara de dado de 100 × 100. face null: dado tapado (reverso liso). */
export function pokerDie(face: number | null, opts: { dim?: boolean } = {}): string {
  const body = `<rect x="6" y="9" width="88" height="88" rx="16" fill="#C8A069"/><rect x="6" y="4" width="88" height="88" rx="16" fill="#FFF5D9" stroke="${INK}" stroke-width="4"/><path d="M18 16Q22 11 34 11" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".9"/>`;
  if (face === null) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true">${body.replace('#FFF5D9', '#E9D7AE')}<text x="50" y="66" text-anchor="middle" font-family="Lora, serif" font-weight="700" font-size="48" fill="#8a6a3c">?</text></svg>`;
  const t = FACES[face];
  const fill = face === 3 || face === 4 || face === 5 ? RED : INK;
  const size = t === '10' ? 46 : 58;
  const under = t === '9' ? `<path d="M36 76H64" stroke="${fill}" stroke-width="5" stroke-linecap="round"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true"${opts.dim ? ' opacity=".55"' : ''}>${body}<text x="50" y="${t === '10' ? 64 : 68}" text-anchor="middle" font-family="Lora, Georgia, serif" font-weight="700" font-size="${size}" fill="${fill}">${t}</text>${under}</svg>`;
}

/** Cubilete de cuero cosido, boca abajo (200 × 220). */
export function cupSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220" aria-hidden="true">
<ellipse cx="100" cy="206" rx="92" ry="12" fill="#000" opacity=".35"/>
<path d="M30 200 L52 26 Q100 10 148 26 L170 200 Q100 218 30 200Z" fill="#77321D" stroke="#29150E" stroke-width="5"/>
<path d="M74 22 L66 204" stroke="#BD6834" stroke-width="20" opacity=".55"/>
<path d="M150 28 L168 198" stroke="#34120F" stroke-width="16" opacity=".5"/>
<ellipse cx="100" cy="24" rx="48" ry="11" fill="#8a3d22" stroke="#29150E" stroke-width="4"/>
<path d="M40 176 Q100 192 160 176" stroke="#C9A24A" stroke-width="9" fill="none"/>
<path d="M50 54 Q100 66 150 54" stroke="#C9A24A" stroke-width="7" fill="none"/>
<path d="M42 166 Q100 180 158 166M52 64 Q100 76 148 64" stroke="#F2E3C0" stroke-width="2" stroke-dasharray="7 6" fill="none" opacity=".8"/>
<path d="M100 98 L122 120 L100 142 L78 120Z" fill="none" stroke="#F2C97A" stroke-width="4"/>
<text x="100" y="129" text-anchor="middle" font-family="Lora, serif" font-weight="700" font-size="24" fill="#F2C97A">M</text>
</svg>`;
}
