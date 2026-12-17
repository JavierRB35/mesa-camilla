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
      const rays = `<path fill="${d}" d="M0-34 7-17 24-24 17-7 34 0 17 7 24 24 7 17 0 34-7 17-24 24-17 7-34 0-17-7-24-24-7-17Z"/>`;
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
  7: [[72, 86], [128, 86], [100, 128], [72, 170], [128, 170], [72, 227], [128, 227]],
};

/** Figuras: un personaje sencillo de colores planos con el palo en la mano. */
function figure(suit: Suit, rank: Rank): string {
  const c = SUIT_COLOR[suit];
  const d = SUIT_DARK[suit];
  const skin = '#F1C9A0';
  const frame = `<path d="M28 66H54L68 44H172V234H146L132 256H28Z" fill="#F6E8CA" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>`;
  if (rank === 11) {
    // Caballo de perfil, con la brida y el penacho en los colores del palo.
    return `${frame}
<g stroke="${INK}" stroke-width="4" stroke-linejoin="round">
<path d="M40 232Q50 204 44 179L54 183Q40 108 99 97L95 122Z" fill="${d}"/>
<path d="M51 240Q71 206 63 158Q58 108 106 99L102 77Q118 82 122 103L139 123 161 164Q158 186 139 180L108 155Q94 192 137 232L126 240Z" fill="#C77B46"/>
<path d="M108 155Q91 153 89 136Q75 183 94 204L114 239H126L137 232Q94 192 108 155" fill="#88402B" stroke="none"/>
<path d="M122 104L140 125 155 157 143 163Z" fill="#FFE4AC" stroke="none"/>
<path d="M97 99Q39 105 53 187Q65 167 78 158Q68 124 105 109Z" fill="${c}"/>
<path d="M92 109L112 157 70 194M130 171L153 152" stroke="${d}" stroke-width="8" fill="none"/>
<circle cx="112" cy="157" r="8" fill="#FAD066"/>
<circle cx="118" cy="124" r="5"/><circle cx="151" cy="167" r="3"/>
</g>${suitSymbol(suit, 148, 77, 41)}`;
  }
  const king = rank === 12;
  // Sota: gorro de paje; rey: corona y barba. Cuerpo en túnica del color del palo.
  const head = king
    ? `<path d="M76 104 L80 74 L92 90 L100 68 L108 90 L120 74 L124 104Z" fill="#F2C94C" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><circle cx="100" cy="122" r="22" fill="${skin}" stroke="${INK}" stroke-width="4"/><path d="M80 126 Q84 156 100 160 Q116 156 120 126 Q110 138 100 138 Q90 138 80 126Z" fill="#E8E1D4" stroke="${INK}" stroke-width="3.5"/>`
    : `<circle cx="100" cy="118" r="22" fill="${skin}" stroke="${INK}" stroke-width="4"/><path d="M76 108 Q78 84 102 84 Q124 84 126 104 Q132 100 138 106 Q126 96 100 100 Q84 100 76 108Z" fill="${d}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="138" cy="106" r="5" fill="#F2C94C" stroke="${INK}" stroke-width="2.5"/>`;
  const eyes = `<circle cx="92" cy="${king ? 120 : 116}" r="3" fill="${INK}"/><circle cx="108" cy="${king ? 120 : 116}" r="3" fill="${INK}"/>`;
  const body = `<g stroke="${INK}" stroke-width="4" stroke-linejoin="round">
<path d="M46 239L52 179Q56 150 100 145Q138 150 143 176L132 231 124 239Z" fill="${c}"/>
<path d="M53 181L78 163 66 239H46ZM118 164L134 180 124 239H105Z" fill="${d}" stroke="none"/>
<path d="M70 151L100 193 129 152 114 144 100 158 85 144Z" fill="#FFF6DA"/>
<path d="M68 210H122V223H68ZM99 177L111 189 99 201 87 189Z" fill="#F2C94C"/>
</g>`;
  const detail = king
    ? `<path d="M79 98H121M88 115L96 113M104 113L112 115" stroke="${INK}" stroke-width="4"/><path d="M100 82L106 90 100 98 94 90Z" fill="${c}"/>`
    : `<path d="M83 94Q63 91 61 66Q85 63 89 89" fill="${c}" stroke="${INK}" stroke-width="4"/><path d="M93 128Q100 135 107 128" stroke="${d}" fill="none" stroke-width="3"/>`;
  return `${frame}${body}${head}${detail}${eyes}${suitSymbol(suit, 143, 191, 52, suit === 2 || suit === 3 ? -16 : 0)}`;
}

// Pintas de la baraja española: 0, 1, 2 o 3 cortes en ambos extremos.
function border(s: Suit): string {
  const edge = ['h152', 'h67m18 0h67', 'h44m18 0h28m18 0h44', 'h29m18 0h20m18 0h20m18 0h29'][s];
  return `<path stroke="${SUIT_COLOR[s]}" stroke-width="4" fill="none"
    d="M24 12Q12 12 12 24V276Q12 288 24 288${edge}Q188 288 188 276V24Q188 12 176 12M24 12${edge}"/>`;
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
    const num = String(r);
    const corner = (x: number, y: number, rot: number) => `<g transform="translate(${x} ${y}) rotate(${rot})"><text x="0" y="0" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="${num.length > 1 ? 39 : 50}" fill="${SUIT_DARK[s]}">${num}</text></g>`;
    const body = r <= 7 ? PIPS[r].map(([x, y]) => suitSymbol(s, x, y, r === 1 ? 120 : r <= 3 ? 56 : r === 7 ? 42 : 46)).join('') : figure(s, r);
    inner = `<rect x="4" y="4" width="192" height="292" rx="18" fill="#FFFBF0" stroke="${INK}" stroke-width="5"/>
${border(s)}
${body}${corner(39, 56, 0)}${corner(161, 244, 180)}`;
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
