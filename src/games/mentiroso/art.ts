/** Dados de póquer de marfil y el cubilete de cuero (también los usa el móvil). */

const INK = '#351F19';
const RED = '#8C241D';

/** Palos dibujados a mano (centro cx, cy; s = medio ancho). */
function heart(cx: number, cy: number, s: number, fill: string): string {
  return `<path d="M${cx} ${cy + s * 0.95}C${cx - s * 1.25} ${cy + s * 0.05} ${cx - s * 0.95} ${cy - s * 1.05} ${cx} ${cy - s * 0.4}C${cx + s * 0.95} ${cy - s * 1.05} ${cx + s * 1.25} ${cy + s * 0.05} ${cx} ${cy + s * 0.95}Z" fill="${fill}"/>`;
}
function spade(cx: number, cy: number, s: number, fill: string): string {
  return `<path d="M${cx} ${cy - s * 1.05}C${cx - s * 1.3} ${cy - s * 0.05} ${cx - s * 1.05} ${cy + s * 0.95} ${cx - s * 0.1} ${cy + s * 0.45}L${cx - s * 0.45} ${cy + s * 1.15}H${cx + s * 0.45}L${cx + s * 0.1} ${cy + s * 0.45}C${cx + s * 1.05} ${cy + s * 0.95} ${cx + s * 1.3} ${cy - s * 0.05} ${cx} ${cy - s * 1.05}Z" fill="${fill}"/>`;
}
function club(cx: number, cy: number, s: number, fill: string): string {
  const r = s * 0.48;
  return `<g fill="${fill}"><circle cx="${cx}" cy="${cy - s * 0.5}" r="${r}"/><circle cx="${cx - s * 0.55}" cy="${cy + s * 0.12}" r="${r}"/><circle cx="${cx + s * 0.55}" cy="${cy + s * 0.12}" r="${r}"/><path d="M${cx - s * 0.12} ${cy}L${cx - s * 0.42} ${cy + s * 1.1}H${cx + s * 0.42}L${cx + s * 0.12} ${cy}Z"/></g>`;
}

/**
 * Figura de la carta (J, Q, K): cabeza, tocado y ropa de colores, dibujada con formas simples.
 * k: 2 jota, 3 dama, 4 rey.
 */
function figure(k: number): string {
  const robe = k === 4 ? RED : k === 3 ? '#1F5C99' : '#2E7D3A';
  const trim = '#E2B33C';
  const hat =
    k === 4
      ? `<path d="M37 34L39 22L45 29L50 19L55 29L61 22L63 34Z" fill="${trim}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`
      : k === 3
        ? `<path d="M39 34Q50 20 61 34Z" fill="${trim}" stroke="${INK}" stroke-width="2.5"/><circle cx="50" cy="24" r="3.5" fill="${RED}" stroke="${INK}" stroke-width="2"/>`
        : `<path d="M37 35Q38 24 52 24Q62 24 63 35Z" fill="${RED}" stroke="${INK}" stroke-width="2.5"/><path d="M60 26Q70 16 72 24" stroke="${trim}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  return `<path d="M30 80Q31 56 50 54Q69 56 70 80Z" fill="${robe}" stroke="${INK}" stroke-width="2.5"/><path d="M50 55V80" stroke="${trim}" stroke-width="4"/>${hat}<circle cx="50" cy="43" r="10.5" fill="#F3CFA6" stroke="${INK}" stroke-width="2.5"/><circle cx="46.5" cy="42" r="1.4" fill="${INK}"/><circle cx="53.5" cy="42" r="1.4" fill="${INK}"/>`;
}

/**
 * Cara de dado de 100 × 100: una carta pequeña, como en el póker de dados de toda la vida.
 * 0 negro (tréboles), 1 rojo (corazones), 2 jota, 3 dama, 4 rey, 5 as (de picas).
 * face null: dado tapado (reverso liso).
 */
export function pokerDie(face: number | null, opts: { dim?: boolean; big?: boolean } = {}): string {
  const body = `<rect x="6" y="9" width="88" height="88" rx="16" fill="#C8A069"/><rect x="6" y="4" width="88" height="88" rx="16" fill="#FFF5D9" stroke="${INK}" stroke-width="4"/><path d="M18 16Q22 11 34 11" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".9"/>`;
  if (face === null) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true">${body.replace('#FFF5D9', '#E9D7AE')}<text x="50" y="66" text-anchor="middle" font-family="Lora, serif" font-weight="700" font-size="48" fill="#8a6a3c">?</text></svg>`;
  const card = `<rect x="22" y="12" width="56" height="72" rx="7" fill="#fff" stroke="${INK}" stroke-width="2.5"/>`;
  const idx = (t: string, fill: string, both = true) => `<text x="29" y="27" text-anchor="middle" font-family="Lora, Georgia, serif" font-weight="700" font-size="14" fill="${fill}">${t}</text>${both ? `<text x="71" y="80" text-anchor="middle" font-family="Lora, Georgia, serif" font-weight="700" font-size="14" fill="${fill}" transform="rotate(180 71 75)">${t}</text>` : ''}`;
  let inner: string;
  if (face === 0) inner = club(50, 46, 15, INK) + club(31, 22, 5, INK) + club(69, 74, 5, INK);
  else if (face === 1) inner = heart(50, 48, 16, RED) + heart(31, 22, 5.5, RED) + heart(69, 74, 5.5, RED);
  else if (face === 5) inner = spade(50, 46, 17, INK) + idx('A', INK);
  else inner = `<rect x="26" y="16" width="48" height="64" rx="4" fill="#FBF3E1"/>${figure(face)}${idx(['', '', 'J', 'Q', 'K'][face], face === 4 ? RED : INK, false)}`;
  // big: la carta ocupa más cara del dado (en el móvil, donde cada píxel cuenta).
  const face_ = opts.big ? `<g transform="translate(50 48) scale(1.16) translate(-50 -48)">${card}${inner}</g>` : card + inner;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true"${opts.dim ? ' opacity=".55"' : ''}>${body}${face_}</svg>`;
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
