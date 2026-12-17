/**
 * Baraja española de 40 cartas dibujada para La Mesa Camilla (sin copiar ninguna baraja comercial).
 * Cada carta es un SVG sencillo de colores planos que se «hornea» una vez en imagen: en la tele no
 * cuesta nada por fotograma. Palos: oros (moneda con sol), copas (cáliz), espadas (espada recta) y
 * bastos (garrote con nudos). Figuras: sota (10), caballo (11) y rey (12), con su palo en la mano.
 */

export type Suit = 0 | 1 | 2 | 3;
export const SUITS = ['oros', 'copas', 'espadas', 'bastos'] as const;
export const SUIT_NAMES = ['Oros', 'Copas', 'Espadas', 'Bastos'] as const;
/** Rangos de la baraja de 40: 1 a 7, sota (10), caballo (11) y rey (12). */
export const RANKS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12] as const;
export type Rank = (typeof RANKS)[number];

/** Una carta: palo × 10 + índice de rango (0..9). Del 0 al 39. */
export type Card = number;
export const suitOf = (c: Card): Suit => Math.floor(c / 10) as Suit;
export const rankOf = (c: Card): Rank => RANKS[c % 10];
export const card = (suit: Suit, rank: Rank): Card => suit * 10 + RANKS.indexOf(rank);
export const DECK: Card[] = Array.from({ length: 40 }, (_, i) => i);

const RANK_NAME: Record<number, string> = { 1: 'as', 2: 'dos', 3: 'tres', 4: 'cuatro', 5: 'cinco', 6: 'seis', 7: 'siete', 10: 'sota', 11: 'caballo', 12: 'rey' };
/** Comodines (solo en los juegos que los usan): las cartas 40 y 41. */
export const isJokerCard = (c: Card) => c >= 40;

export function cardName(c: Card): string {
  if (isJokerCard(c)) return 'comodín';
  return `${RANK_NAME[rankOf(c)]} de ${SUITS[suitOf(c)]}`;
}
/** Nombre corto para botones: «7 oros», «Sota copas». */
export function cardShort(c: Card): string {
  if (isJokerCard(c)) return 'Comodín';
  const r = rankOf(c);
  const n = r === 10 ? 'Sota' : r === 11 ? 'Caballo' : r === 12 ? 'Rey' : String(r);
  return `${n} ${SUITS[suitOf(c)]}`;
}

const INK = '#2B211B';
/** Color de cada palo (marco, número y detalles). */
export const SUIT_COLOR = ['#C08A16', '#B3261E', '#2F5D8A', '#3E7D32'] as const;
const SUIT_DARK = ['#7A5208', '#6E1410', '#183552', '#1F4A1A'] as const;

/** Símbolo del palo centrado en (x, y), con alto `s`. */
export function suitSymbol(suit: Suit, x: number, y: number, s: number, rot = 0): string {
  const c = SUIT_COLOR[suit];
  const d = SUIT_DARK[suit];
  const k = s / 100;
  // Espadas y bastos son estrechos: se ensanchan para que se lean de lejos.
  const t = `translate(${x} ${y}) rotate(${rot}) scale(${suit >= 2 ? k * 1.5 : k} ${k})`;
  switch (suit) {
    case 0: {
      // Oros: moneda con un sol de ocho rayos.
      const rays = Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return `<path d="M${(Math.cos(a) * 16).toFixed(1)} ${(Math.sin(a) * 16).toFixed(1)} L${(Math.cos(a + 0.2) * 30).toFixed(1)} ${(Math.sin(a + 0.2) * 30).toFixed(1)} L${(Math.cos(a - 0.2) * 30).toFixed(1)} ${(Math.sin(a - 0.2) * 30).toFixed(1)}Z" fill="${d}"/>`;
      }).join('');
      return `<g transform="${t}"><circle r="46" fill="${c}" stroke="${INK}" stroke-width="5"/><circle r="36" fill="#F2C94C" stroke="${d}" stroke-width="3"/>${rays}<circle r="13" fill="#F7E08A" stroke="${d}" stroke-width="3"/></g>`;
    }
    case 1:
      // Copas: cáliz de copa ancha, pie corto y peana.
      return `<g transform="${t}"><path d="M-36 -44 H36 Q38 -6 8 6 V24 Q24 30 26 42 H-26 Q-24 30 -8 24 V6 Q-38 -6 -36 -44Z" fill="${c}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M-30 -36 H30" stroke="#F2C94C" stroke-width="6"/><circle cx="0" cy="14" r="6" fill="#F2C94C" stroke="${INK}" stroke-width="2.5"/><path d="M-20 -24 Q-18 -10 -6 -4" stroke="#fff" stroke-opacity=".45" stroke-width="5" fill="none" stroke-linecap="round"/></g>`;
    case 2:
      // Espadas: hoja recta con guarda y pomo, vertical.
      return `<g transform="${t}"><path d="M0 -50 L8 -38 V22 H-8 V-38Z" fill="#DDE6EE" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/><path d="M0 -42 V18" stroke="#9FB2C4" stroke-width="3"/><rect x="-26" y="20" width="52" height="9" rx="4" fill="${c}" stroke="${INK}" stroke-width="4"/><rect x="-6" y="29" width="12" height="14" fill="${d}" stroke="${INK}" stroke-width="3.5"/><circle cy="48" r="7" fill="${c}" stroke="${INK}" stroke-width="3.5"/></g>`;
    default:
      // Bastos: garrote que ensancha, con nudos claros.
      return `<g transform="${t}"><path d="M-9 48 Q-12 10 -16 -24 Q-18 -46 0 -50 Q18 -46 16 -24 Q12 10 9 48 Q0 52 -9 48Z" fill="${c}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><circle cx="-6" cy="-28" r="5" fill="#A9D18E" stroke="${d}" stroke-width="2.5"/><circle cx="7" cy="-10" r="4.5" fill="#A9D18E" stroke="${d}" stroke-width="2.5"/><circle cx="-4" cy="10" r="4" fill="#A9D18E" stroke="${d}" stroke-width="2.5"/><path d="M-6 46 Q0 49 6 46" stroke="${d}" stroke-width="3" fill="none"/></g>`;
  }
}

/** Dónde van los símbolos de 1 a 7 (en una carta de 200 × 300). */
const PIPS: Record<number, [number, number][]> = {
  1: [[100, 150]],
  2: [[100, 92], [100, 208]],
  3: [[100, 84], [100, 150], [100, 216]],
  4: [[72, 96], [128, 96], [72, 204], [128, 204]],
  5: [[72, 92], [128, 92], [100, 150], [72, 208], [128, 208]],
  6: [[72, 90], [128, 90], [72, 150], [128, 150], [72, 210], [128, 210]],
  7: [[72, 86], [128, 86], [100, 128], [72, 170], [128, 170], [72, 220], [128, 220]],
};

/** Figuras: un personaje sencillo de colores planos con el palo en la mano. */
function figure(suit: Suit, rank: Rank): string {
  const c = SUIT_COLOR[suit];
  const d = SUIT_DARK[suit];
  const skin = '#F1C9A0';
  const frame = `<rect x="34" y="40" width="132" height="220" rx="14" fill="#FBF3E1" stroke="${c}" stroke-width="4"/>`;
  if (rank === 11) {
    // Caballo: cabeza de caballo de perfil con crin del color del palo y el palo arriba.
    return `${frame}
<path d="M70 236 Q66 186 84 156 Q76 140 82 118 Q96 96 124 92 Q140 92 146 106 L140 118 Q150 128 148 140 Q146 152 132 150 Q120 148 116 156 Q132 192 126 236Z" fill="#B9855A" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
<path d="M84 156 Q74 138 82 118 Q90 100 112 94 Q96 112 98 132 Q92 146 84 156Z" fill="${c}" stroke="${INK}" stroke-width="3.5"/>
<circle cx="128" cy="112" r="4.5" fill="${INK}"/><circle cx="142" cy="138" r="3" fill="${INK}"/>
<path d="M118 154 Q128 160 140 150" stroke="${d}" stroke-width="5" fill="none"/>
<path d="M70 236 H126" stroke="${INK}" stroke-width="4.5"/>
${suitSymbol(suit, 100, 70, 40)}`;
  }
  const king = rank === 12;
  // Sota: gorro de paje; rey: corona y barba. Cuerpo en túnica del color del palo.
  const head = king
    ? `<path d="M76 104 L80 74 L92 90 L100 68 L108 90 L120 74 L124 104Z" fill="#F2C94C" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><circle cx="100" cy="122" r="22" fill="${skin}" stroke="${INK}" stroke-width="4"/><path d="M80 126 Q84 156 100 160 Q116 156 120 126 Q110 138 100 138 Q90 138 80 126Z" fill="#E8E1D4" stroke="${INK}" stroke-width="3.5"/>`
    : `<circle cx="100" cy="118" r="22" fill="${skin}" stroke="${INK}" stroke-width="4"/><path d="M76 108 Q78 84 102 84 Q124 84 126 104 Q132 100 138 106 Q126 96 100 100 Q84 100 76 108Z" fill="${d}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="138" cy="106" r="5" fill="#F2C94C" stroke="${INK}" stroke-width="2.5"/>`;
  const eyes = `<circle cx="92" cy="${king ? 120 : 116}" r="3" fill="${INK}"/><circle cx="108" cy="${king ? 120 : 116}" r="3" fill="${INK}"/>`;
  const body = `<path d="M62 238 Q62 176 100 ${king ? 160 : 142} Q138 176 138 238Z" fill="${c}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/><path d="M100 ${king ? 162 : 144} V238" stroke="${d}" stroke-width="4"/><path d="M74 204 H126" stroke="#F2C94C" stroke-width="6"/>`;
  return `${frame}${body}${head}${eyes}${suitSymbol(suit, king ? 146 : 144, king ? 198 : 190, 46, suit === 2 || suit === 3 ? -16 : 0)}`;
}

function rankLabel(r: Rank): string {
  return String(r);
}

const cache = new Map<string, string>();

/** SVG completo de una carta (200 × 300). `back` dibuja el dorso. */
export function cardSvg(c: Card | null): string {
  const k = c === null ? 'back' : String(c);
  const hit = cache.get(k);
  if (hit) return hit;
  let inner: string;
  if (c !== null && isJokerCard(c)) {
    // Comodín propio: un sol sonriente con estrellas, en los cuatro colores de los palos.
    const stars = [[46, 62, 0], [154, 62, 1], [46, 238, 2], [154, 238, 3]].map(([x, y, k]) => `<path d="M${x} ${y - 14} L${x + 4} ${y - 4} L${x + 14} ${y - 4} L${x + 6} ${y + 3} L${x + 9} ${y + 13} L${x} ${y + 7} L${x - 9} ${y + 13} L${x - 6} ${y + 3} L${x - 14} ${y - 4} L${x - 4} ${y - 4}Z" fill="${SUIT_COLOR[k]}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`).join('');
    const rays = Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      return `<path d="M${100 + Math.cos(a) * 44} ${150 + Math.sin(a) * 44} L${100 + Math.cos(a + 0.13) * 62} ${150 + Math.sin(a + 0.13) * 62} L${100 + Math.cos(a - 0.13) * 62} ${150 + Math.sin(a - 0.13) * 62}Z" fill="${SUIT_COLOR[i % 4]}"/>`;
    }).join('');
    inner = `<rect x="4" y="4" width="192" height="292" rx="18" fill="#FFFBF0" stroke="${INK}" stroke-width="5"/>
<rect x="12" y="12" width="176" height="276" rx="12" fill="none" stroke="#8E1C24" stroke-width="3" stroke-dasharray="8 6"/>
${rays}<circle cx="100" cy="150" r="42" fill="#F2C94C" stroke="${INK}" stroke-width="4"/>
<circle cx="86" cy="140" r="5" fill="${INK}"/><circle cx="114" cy="140" r="5" fill="${INK}"/>
<path d="M80 160 Q100 180 120 160" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>${stars}
<text x="100" y="276" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="24" fill="#8E1C24">COMODÍN</text>`;
    const svgJ = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="200" height="300">${inner}</svg>`;
    cache.set(k, svgJ);
    return svgJ;
  }
  if (c === null) {
    // Dorso propio: rombo de mesa camilla en granate con greca crema.
    const dots = Array.from({ length: 5 }, (_, i) => `<circle cx="100" cy="${70 + i * 40}" r="7" fill="#F2C94C"/>`).join('');
    inner = `<rect x="4" y="4" width="192" height="292" rx="18" fill="#8E1C24" stroke="${INK}" stroke-width="5"/>
<rect x="18" y="18" width="164" height="264" rx="10" fill="none" stroke="#F2C94C" stroke-width="4" stroke-dasharray="10 8"/>
<path d="M100 40 L160 150 L100 260 L40 150Z" fill="#B23A3F" stroke="#F2C94C" stroke-width="4"/>${dots}`;
  } else {
    const s = suitOf(c);
    const r = rankOf(c);
    const col = SUIT_COLOR[s];
    const num = rankLabel(r);
    const corner = (x: number, y: number, rot: number) => `<g transform="translate(${x} ${y}) rotate(${rot})"><text x="0" y="0" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="${num.length > 1 ? 38 : 44}" fill="${col}">${num}</text></g>`;
    const body = r <= 7 ? PIPS[r].map(([x, y]) => suitSymbol(s, x, y, r === 1 ? 120 : r <= 3 ? 56 : 46)).join('') : figure(s, r);
    inner = `<rect x="4" y="4" width="192" height="292" rx="18" fill="#FFFBF0" stroke="${INK}" stroke-width="5"/>
<rect x="12" y="12" width="176" height="276" rx="12" fill="none" stroke="${col}" stroke-width="3"/>
${body}${corner(32, 50, 0)}${corner(168, 250, 180)}`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="200" height="300">${inner}</svg>`;
  cache.set(k, svg);
  return svg;
}

/** Baraja con semilla (Fisher-Yates con un generador sencillo y repetible). */
export function shuffled(seed: number): Card[] {
  const d = [...DECK];
  let x = seed >>> 0 || 1;
  const rnd = () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  };
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}
