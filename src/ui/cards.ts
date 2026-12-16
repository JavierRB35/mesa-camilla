/** Ilustraciones de las tarjetas de juego del inicio (horneadas). */
import type { GameId } from '../games/types';
import { IDENTITIES } from '../core/players';
import { dieSvg, shapePath } from './shapes';
import { PARTY_COLOR } from './scenes';

const tok = (i: number, x: number, y: number, r = 34) => {
  const id = IDENTITIES[i];
  return `<g transform="translate(${x - 50 * (r / 44)} ${y - 50 * (r / 44)}) scale(${r / 44})"><g fill="${id.color}" stroke="#2B211B" stroke-width="5">${shapePath(id.shape)}</g></g>`;
};

export function cardArt(g: GameId): string {
  const bg = PARTY_COLOR[g];
  let inner = '';
  switch (g) {
    case 'parchis':
      inner = `<rect x="60" y="20" width="180" height="220" fill="#F3E9D2" stroke="#2B211B" stroke-width="4"/><rect x="20" y="70" width="260" height="120" fill="#F3E9D2" stroke="#2B211B" stroke-width="4"/>
<rect x="120" y="20" width="60" height="100" fill="#F2BE22" opacity=".8"/><rect x="180" y="100" width="100" height="60" fill="#2058C9" opacity=".8"/><rect x="120" y="140" width="60" height="100" fill="#D7322B" opacity=".8"/><rect x="20" y="100" width="100" height="60" fill="#2F9A45" opacity=".8"/>
${tok(0, 90, 50)}${tok(1, 250, 210)}${tok(2, 60, 220, 28)}`;
      break;
    case 'oca':
      inner = `<rect x="20" y="20" width="260" height="220" rx="16" fill="#F3E9D2" stroke="#2B211B" stroke-width="4"/>
<path d="M150 130 m-90 0 a90 80 0 1 0 180 0 a70 60 0 1 0 -140 0 a50 40 0 1 0 100 0" fill="none" stroke="#c9a45a" stroke-width="14"/>
<g transform="translate(150 125)"><ellipse rx="44" ry="30" fill="#ffffff" stroke="#2B211B" stroke-width="4"/><path d="M30 -10 C 40 -60, 70 -60, 70 -40 L 90 -36 L 70 -28 C 64 -20, 50 -20, 44 -10" fill="#ffffff" stroke="#2B211B" stroke-width="4"/><circle cx="64" cy="-44" r="4" fill="#2B211B"/></g>`;
      break;
    case 'damas':
      inner = Array.from({ length: 16 }, (_, i) => {
        const r = Math.floor(i / 4);
        const c = i % 4;
        return `<rect x="${40 + c * 55}" y="${20 + r * 55}" width="55" height="55" fill="${(r + c) % 2 ? '#7a4a2a' : '#e9cf9e'}"/>`;
      }).join('') + `<rect x="40" y="20" width="220" height="220" fill="none" stroke="#2B211B" stroke-width="5"/>
<circle cx="122" cy="102" r="22" fill="#e9cf9e" stroke="#2B211B" stroke-width="4"/><circle cx="177" cy="157" r="22" fill="#4a2a16" stroke="#2B211B" stroke-width="4"/><circle cx="67" cy="212" r="22" fill="#e9cf9e" stroke="#2B211B" stroke-width="4"/><circle cx="232" cy="47" r="22" fill="#4a2a16" stroke="#2B211B" stroke-width="4"/>`;
      break;
    case 'domino':
      inner = `<rect x="20" y="20" width="260" height="220" rx="16" fill="#2E6B47" stroke="#2B211B" stroke-width="4"/>
<g transform="translate(60 70) rotate(-12)"><rect width="140" height="70" rx="10" fill="#F6EED8" stroke="#2B211B" stroke-width="4"/><line x1="70" y1="6" x2="70" y2="64" stroke="#c9a45a" stroke-width="5"/>${[[22, 22], [48, 48], [92, 20], [118, 20], [92, 50], [118, 50]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#2B211B"/>`).join('')}</g>
<g transform="translate(110 150) rotate(8)"><rect width="140" height="70" rx="10" fill="#F6EED8" stroke="#2B211B" stroke-width="4"/><line x1="70" y1="6" x2="70" y2="64" stroke="#c9a45a" stroke-width="5"/>${[[35, 35], [92, 20], [118, 50]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#2B211B"/>`).join('')}</g>`;
      break;
    case 'raya':
      inner = `<rect x="30" y="30" width="240" height="210" rx="14" fill="#e6c48a" stroke="#2B211B" stroke-width="4"/>` +
        Array.from({ length: 20 }, (_, i) => {
          const r = Math.floor(i / 5);
          const c = i % 5;
          const v = [[0, 0, 0, 0, 0], [0, 0, 1, 0, 0], [0, 2, 1, 0, 0], [2, 1, 1, 2, 0]][r][c];
          const f = v === 1 ? '#F2BE22' : v === 2 ? '#2058C9' : '#5b3a22';
          return `<circle cx="${70 + c * 40}" cy="${75 + r * 46}" r="16" fill="${f}" stroke="#2B211B" stroke-width="3"/>`;
        }).join('');
      break;
    case 'bingo':
      inner = `<rect x="20" y="70" width="190" height="150" rx="10" fill="#F6EED8" stroke="#2B211B" stroke-width="4"/>` +
        Array.from({ length: 12 }, (_, i) => `<rect x="${32 + (i % 4) * 44}" y="${84 + Math.floor(i / 4) * 44}" width="36" height="36" fill="${i % 3 ? '#fff' : '#E2557C'}" opacity="${i % 3 ? 1 : 0.6}" stroke="#2B211B" stroke-width="2"/>`).join('') +
        `<circle cx="225" cy="70" r="52" fill="#F6EED8" stroke="#2B211B" stroke-width="5"/><text x="225" y="88" font-size="52" font-weight="700" text-anchor="middle" font-family="Georgia, serif" fill="#2B211B">90</text>`;
      break;
  }
  const dice = g === 'parchis' || g === 'oca' ? `<g transform="translate(222 172) scale(.6)">${dieSvg(g === 'oca' ? 6 : 5, 100).replace(/<svg[^>]*>|<\/svg>/g, '')}</g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="260" viewBox="0 0 300 260"><rect width="300" height="260" fill="${bg}"/>
${Array.from({ length: 8 }, (_, i) => `<circle cx="${(i * 47) % 300}" cy="${(i * 83) % 260}" r="${6 + (i % 3) * 4}" fill="#ffffff" opacity=".25"/>`).join('')}
${inner}${dice}</svg>`;
}
