/**
 * Escenas de ambiente alrededor del tablero (encargo 4.1), horneadas como imagen de 1920 × 1080.
 * Cambian por momentos, nunca en bucle: de noche se encienden las lámparas, la taza se vacía con
 * los turnos, se cuelgan más banderines cuando alguien está a punto de ganar y el reloj marca la
 * hora real (una vez por minuto). Los detalles van en los bordes, con menos contraste que las piezas.
 */
import { finish } from './materials';
import type { GameId } from '../games/types';
import { bakeImg, ready } from './bake';

export interface SceneState {
  night: boolean;
  /** 0–2: lo que queda en la taza (o el plato). */
  level: number;
  tension: boolean;
  hour: number;
  minute: number;
}

export const PARTY_COLOR: Record<GameId, string> = {
  parchis: '#F26B5B',
  oca: '#F7D046',
  damas: '#4FA3E0',
  domino: '#7CCB8F',
  raya: '#26A69A',
  bingo: '#E2557C',
  mentiroso: '#B8442E',
  partidas: '#ab5828', mercado: '#247559', diferencias: '#315f91', cuenta: '#2f6b55',
  sopa: '#7E57C2',
  poker: '#1F7A5C',
  escoba: '#C08A16',
  cinquillo: '#2F5D8A',
  siete: '#C08A16',
  chinchon: '#B3261E',
  impostor: '#5E3D8F',
  flota: '#1F4E79',
  tute: '#3E7D32',
  chinas: '#C0392B',
};

const W = 1920;
const H = 1080;

function bunting(y: number, colors: string[], from = 0, to = W, sag = 30, count = 22): string {
  let s = `<path d="M${from} ${y} Q ${(from + to) / 2} ${y + sag * 2} ${to} ${y}" fill="none" stroke="#5a3d2a" stroke-width="4"/>`;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = from + (to - from) * t;
    const yy = y + 4 * sag * t * (1 - t);
    s += `<polygon points="${x - 22},${yy} ${x + 22},${yy} ${x},${yy + 46}" fill="${colors[i % colors.length]}" stroke="#2B211B" stroke-width="2" opacity=".9"/>`;
  }
  return s;
}

function lantern(x: number, y: number, color: string, lit: boolean): string {
  return `<g transform="translate(${x} ${y})">
${lit ? `<circle cx="0" cy="34" r="70" fill="url(#glow)"/>` : ''}
<line x1="0" y1="-20" x2="0" y2="6" stroke="#5a3d2a" stroke-width="3"/>
<rect x="-26" y="6" width="52" height="60" rx="22" fill="${color}" stroke="#2B211B" stroke-width="3"/>
<path d="M-26 26 H26 M-26 46 H26" stroke="#2B211B" stroke-opacity=".4" stroke-width="2"/>
${lit ? `<ellipse cx="0" cy="36" rx="12" ry="18" fill="#FFF3B0" opacity=".85"/>` : ''}
</g>`;
}

function clock(x: number, y: number, h: number, m: number): string {
  const ah = ((h % 12) + m / 60) * 30;
  const am = m * 6;
  return `<g transform="translate(${x} ${y})">
<rect x="-70" y="-90" width="140" height="230" rx="18" fill="#6b4329" stroke="#2B211B" stroke-width="4"/>
<rect x="-61" y="-81" width="122" height="212" rx="14" stroke="#cf9d5c" stroke-width="3" fill="none"/>
<circle r="65" fill="url(#brass)"/>
<circle r="58" fill="#F6EED8" stroke="#2B211B" stroke-width="4"/>
${Array.from({ length: 12 }, (_, i) => `<rect x="-2" y="-52" width="4" height="10" fill="#2B211B" transform="rotate(${i * 30})"/>`).join('')}
<rect x="-3" y="-30" width="6" height="34" rx="3" fill="#2B211B" transform="rotate(${ah})"/>
<rect x="-2" y="-46" width="4" height="50" rx="2" fill="#2B211B" transform="rotate(${am})"/>
<circle r="5" fill="#8E1C24"/>
<line x1="0" y1="62" x2="0" y2="118" stroke="#c9a45a" stroke-width="4"/><circle cx="0" cy="124" r="12" fill="#c9a45a" stroke="#2B211B" stroke-width="3"/>
</g>`;
}

function cup(x: number, y: number, level: number, color = '#F6EED8'): string {
  const fill = level >= 2 ? 22 : level === 1 ? 12 : 0;
  return `<g transform="translate(${x} ${y})">
<ellipse cy="53" rx="81" ry="23" opacity=".24"/>
<ellipse cx="0" cy="40" rx="78" ry="26" fill="${color}" stroke="#2B211B" stroke-width="3"/>
<ellipse cy="40" rx="67" ry="19" fill="none" stroke="#9e6124" stroke-width="3"/>
<path d="M-46 -10 L-38 36 Q0 50 38 36 L46 -10 Z" fill="${color}" stroke="#2B211B" stroke-width="3"/>
<path d="M-44 2Q0 24 44 2L38 36Q10 51 -17 40Q30 40 29 14Q-14 23 -44 2" fill="#824627" opacity=".26"/>
<path d="M-40 23Q0 42 40 23" stroke="#306388" stroke-width="6" fill="none"/>
<path d="M-30 10L-27 26" stroke="white" stroke-width="6" stroke-linecap="round"/>
<path d="M44 0 C 70 0, 70 28, 40 28" fill="none" stroke="#2B211B" stroke-width="6"/>
<ellipse cx="0" cy="-10" rx="46" ry="14" fill="#5b3a22" stroke="#2B211B" stroke-width="3"/>
${fill ? `<ellipse cx="0" cy="-10" rx="${30 + fill * 0.6}" ry="${6 + fill * 0.25}" fill="#3a2414"/>` : `<ellipse cx="0" cy="-6" rx="30" ry="7" fill="#e9dcc0"/>`}
</g>`;
}

function plate(x: number, y: number, items: string): string {
  return `<g transform="translate(${x} ${y})"><ellipse cy="10" rx="111" ry="46" opacity=".22"/><ellipse rx="110" ry="46" fill="#F6EED8" stroke="#2B211B" stroke-width="3"/><ellipse rx="80" ry="30" fill="none" stroke="#c9b48a" stroke-width="3"/><ellipse rx="96" ry="36" fill="#e9d8b4" stroke="#32638a" stroke-width="3"/>${items}</g>`;
}

function pastas(n: number): string {
  const pos = [[-50, -6], [-12, -14], [28, -4], [56, 8], [-30, 12], [8, 14]];
  return pos.slice(0, n).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="20" fill="#d9a35b" stroke="#2B211B" stroke-width="2.5"/><circle cx="${x}" cy="${y}" r="6" fill="#8E1C24"/>`).join('');
}

function frame(inner: string, bg: string, night: boolean): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><radialGradient id="glow"><stop offset="0" stop-color="#FFE9A0" stop-opacity=".75"/><stop offset="1" stop-color="#FFE9A0" stop-opacity="0"/></radialGradient>
<radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient></defs>
${finish('clay', '#ffe3b2', '#d99960', '#934523')}
${finish('lacquer', '#ffb483', '#e34c3b', '#99251b')}
${finish('glass', '#f7ffff', '#9fdfe3', '#3c88a5')}
${finish('brass', '#fff6b8', '#dda456', '#966128')}
${bg}
${inner}
<rect width="${W}" height="${H}" fill="url(#vig)"/>
${night ? `<rect width="${W}" height="${H}" fill="#0b1030" opacity=".22"/>` : ''}
</svg>`;
}

function wood(base: string, line: string): string {
  let s = `<rect width="${W}" height="${H}" fill="${base}"/>`;
  for (let i = 0; i < 26; i++) {
    const y = i * 44 + (i % 3) * 6;
    s += `<path d="M0 ${y} C 480 ${y + 14}, 960 ${y - 12}, 1920 ${y + 8}" fill="none" stroke="${line}" stroke-width="${2 + (i % 4)}" opacity=".35"/>`;
  }
  return s;
}

function checks(c1: string, c2: string, size = 60): string {
  return `<defs><pattern id="chk" width="${size * 2}" height="${size * 2}" patternUnits="userSpaceOnUse"><rect width="${size * 2}" height="${size * 2}" fill="${c1}"/><rect width="${size}" height="${size}" fill="${c2}" opacity=".85"/><rect x="${size}" y="${size}" width="${size}" height="${size}" fill="${c2}" opacity=".85"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#chk)"/>`;
}

function tiles(c1: string, c2: string): string {
  return `<defs><pattern id="til" width="120" height="120" patternUnits="userSpaceOnUse"><rect width="120" height="120" fill="${c1}"/><rect x="3" y="3" width="114" height="114" fill="${c2}"/><circle cx="60" cy="60" r="16" fill="${c1}" opacity=".6"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#til)"/>`;
}

function marble(base: string): string {
  let s = `<rect width="${W}" height="${H}" fill="${base}"/>`;
  for (let i = 0; i < 14; i++) {
    const x = (i * 157) % 1920;
    s += `<path d="M${x} 0 C ${x + 200} 300, ${x - 150} 600, ${x + 120} 1080" fill="none" stroke="#9aa0a6" stroke-width="${1 + (i % 3)}" opacity=".35"/>`;
  }
  return s;
}

const VIG = { x: 1100, y: 830, w: 724, h: 230 };

/**
 * `boardW`: ancho del tablero. Los juegos anchos (oca, dominó, cuatro en raya, bingo) usan más
 * pantalla y el panel se estrecha: los objetos de la viñeta se escalan a su nuevo hueco.
 */
export function sceneSvg(game: GameId, st: SceneState, boardW = 972): string {
  const px = 96 + boardW + 28;
  const sc = (1824 - px) / VIG.w;
  const v = (items: string) => (boardW === 972 ? items : `<g transform="translate(${px} ${VIG.y}) scale(${sc.toFixed(3)}) translate(${-VIG.x} ${-VIG.y})">${items}</g>`);
  const fiesta = ['#26A69A', '#F26B5B', '#F7D046', '#4FA3E0', '#E2557C', '#7CCB8F'];
  const lit = st.night;
  const flags = (y: number) => bunting(y, fiesta, 1060, 1920, 26, 14) + (st.tension ? bunting(6, fiesta, 0, 1920, 20, 26) : '');
  switch (game) {
    case 'parchis': {
      const bg = wood('#5a3524', '#3b2216') + `<circle cx="1460" cy="1080" r="520" fill="#7a2a22" opacity=".55"/>` +
        // Tapete de ganchillo bajo el panel.
        Array.from({ length: 12 }, (_, i) => `<circle cx="${1110 + i * 62}" cy="${VIG.y + 4}" r="34" fill="none" stroke="#f6eed8" stroke-width="5" opacity=".7"/>`).join('');
      const inner = clock(VIG.x + 100, VIG.y + 90, st.hour, st.minute) + cup(VIG.x + 330, VIG.y + 120, st.level) +
        plate(VIG.x + 560, VIG.y + 130, pastas(2 + st.level * 2)) + flags(2) +
        (lit ? lantern(1880, 70, '#F7D046', true) : '') +
        // Brasero bajo la mesa: un resplandor quieto.
        `<ellipse cx="40" cy="1040" rx="140" ry="60" fill="#c2481c" opacity="${lit ? 0.45 : 0.3}"/>`;
      return frame(inner, bg, st.night);
    }
    case 'oca': {
      const bg = tiles('#b65a32', '#d27a48') +
        // Sombra de parra arriba.
        Array.from({ length: 16 }, (_, i) => `<ellipse cx="${i * 130 + 40}" cy="${10 + (i % 3) * 18}" rx="90" ry="46" fill="#2f5a22" opacity=".45"/>`).join('');
      const botijo = `<g transform="translate(${VIG.x + 110} ${VIG.y + 110})"><ellipse rx="70" ry="80" fill="url(#clay)" stroke="#2B211B" stroke-width="4"/><path d="M-20 -78 Q0 -120 20 -78" fill="none" stroke="#2B211B" stroke-width="8"/><rect x="40" y="-70" width="14" height="44" fill="url(#clay)" stroke="#2B211B" stroke-width="3" transform="rotate(30)"/>
<path d="M-63 -35L-85 -66L-64 -77L-40 -54" fill="#efb578" stroke="#402214" stroke-width="4"/>
<path d="M-69 1Q0 32 69 1M-64 30Q0 57 64 30" stroke="#753822" stroke-width="6" fill="none"/>
<path d="M-56 20Q-41 11 -24 25T10 29T52 20" fill="none" stroke="#ffe2a9" stroke-width="6"/>
<path d="M-45 -21Q-38 -44 -18 -49" fill="none" stroke="#fff1d2" stroke-width="9" stroke-linecap="round"/></g>`;
      const fan = `<g transform="translate(${VIG.x + 360} ${VIG.y + 174})">${Array.from({ length: 9 }, (_, i) => `<path transform="rotate(${(i-4)*14})" d="M0 0L-17 -135Q0 -154 17 -135Z" fill="${i % 2 ? '#E2557C' : '#F7D046'}" stroke="#2B211B" stroke-width="2"/>`).join('')}<circle r="10" fill="#2B211B"/>
<path d="M-111 -57Q0 -192 111 -57" stroke="#ffe6aa" stroke-width="6" fill="none"/><circle r="6" fill="#f3bc47"/></g>`;
      const lemon = `<g transform="translate(${VIG.x + 590} ${VIG.y + 120})"><rect x="-40" y="-70" width="80" height="130" rx="10" fill="#fff8c8" stroke="#2B211B" stroke-width="3" opacity=".9"/><rect x="-36" y="-30" width="72" height="86" fill="#F7D046" opacity=".7"/><circle cx="34" cy="-64" r="20" fill="#F7D046" stroke="#2B211B" stroke-width="3"/></g>`;
      return frame(v(botijo + fan + lemon) + flags(4) + (lit ? lantern(1870, 80, '#F26B5B', true) + lantern(50, 300, '#4FA3E0', true) : ''), bg, st.night);
    }
    case 'chinas':
    case 'damas': {
      const bg = marble('#d9d6cf');
      const paper = `<g transform="translate(${VIG.x + 130} ${VIG.y + 120}) rotate(-8)"><rect x="-120" y="-80" width="240" height="160" fill="#efeadf" stroke="#2B211B" stroke-width="3"/>${Array.from({ length: 7 }, (_, i) => `<rect x="-100" y="${-60 + i * 18}" width="${i === 0 ? 200 : 90}" height="${i === 0 ? 14 : 6}" fill="#6b6b6b"/>`).join('')}${Array.from({ length: 6 }, (_, i) => `<rect x="10" y="${-36 + i * 18}" width="90" height="6" fill="#6b6b6b"/>`).join('')}</g>`;
      return frame(paper + cup(VIG.x + 420, VIG.y + 120, st.level, '#ffffff') + `<g transform="translate(${VIG.x + 620} ${VIG.y + 120})"><rect x="-50" y="-60" width="100" height="120" rx="8" fill="#8a5a33" stroke="#2B211B" stroke-width="3"/><rect x="-36" y="-46" width="72" height="20" fill="#F6EED8"/></g>` + (lit ? lantern(1870, 70, '#F7D046', true) : '') + flags(2), bg, st.night);
    }
    case 'escoba':
    case 'cinquillo':
    case 'siete':
    case 'chinchon':
    case 'tute':
    case 'domino': {
      const bg = marble('#cfd2cc') + `<rect x="60" y="30" width="${boardW + 68}" height="1030" rx="40" fill="#2E6B47" opacity=".9"/>`;
      const beer = `<g transform="translate(${VIG.x + 120} ${VIG.y + 100})"><path d="M-44 -80 L44 -80 L36 90 L-36 90 Z" fill="#f2b632" stroke="#2B211B" stroke-width="4" opacity=".92"/><rect x="-46" y="-104" width="92" height="30" rx="14" fill="#ffffff" stroke="#2B211B" stroke-width="3"/>${st.level < 2 ? `<rect x="-40" y="-74" width="80" height="${st.level ? 40 : 90}" fill="#ffffff" opacity=".6"/>` : ''}
<path d="M-28 -52L-23 68M-34 76H34" stroke="white" opacity=".65" stroke-width="8" stroke-linecap="round"/>
<path d="M40 -38Q108 -48 88 16Q80 48 39 51" stroke="#6b5034" stroke-width="15" fill="none"/>
<path d="M40 -38Q108 -48 88 16Q80 48 39 51" stroke="#fff5d5" stroke-width="9" fill="none"/></g>`;
      const olives = plate(VIG.x + 380, VIG.y + 130, Array.from({ length: 2 + st.level * 2 }, (_, i) => `<ellipse cx="${-50 + i * 24}" cy="${(i % 2) * 14 - 6}" rx="14" ry="10" fill="#6c7a2a" stroke="#2B211B" stroke-width="2"/>`).join(''));
      const napkins = `<g transform="translate(${VIG.x + 620} ${VIG.y + 120})"><rect x="-50" y="-40" width="100" height="100" fill="#b0b5b8" stroke="#2B211B" stroke-width="3"/>${Array.from({ length: 5 }, (_, i) => `<rect x="${-40 + i * 4}" y="${-80 + i * 4}" width="80" height="50" fill="#ffffff" stroke="#999" stroke-width="2"/>`).join('')}</g>`;
      return frame(v(beer + olives + napkins) + flags(2) + (lit ? lantern(1870, 70, '#F7D046', true) : ''), bg, st.night);
    }
    case 'flota':
    case 'raya': {
      const bg = checks('#f6f0e6', '#d7322b', 64) + `<rect x="${96 + boardW + 12}" y="0" width="${1920 - 108 - boardW}" height="1080" fill="#26A69A" opacity=".9"/>`;
      const fruits = plate(VIG.x + 150, VIG.y + 130, `<circle cx="-40" cy="-10" r="30" fill="#F27A1F" stroke="#2B211B" stroke-width="3"/><circle cx="10" cy="-22" r="30" fill="#D7322B" stroke="#2B211B" stroke-width="3"/><path d="M30 0 C 60 -40, 100 -10, 70 20 C 50 30, 30 20, 30 0 Z" fill="#F7D046" stroke="#2B211B" stroke-width="3"/>`);
      const radio = `<g transform="translate(${VIG.x + 470} ${VIG.y + 110})"><rect x="-130" y="-70" width="260" height="150" rx="24" fill="url(#lacquer)" stroke="#2B211B" stroke-width="4"/><circle cx="-60" cy="5" r="46" fill="#F6EED8" stroke="#2B211B" stroke-width="3"/>${Array.from({ length: 5 }, (_, i) => `<line x1="-95" y1="${-20 + i * 12}" x2="-25" y2="${-20 + i * 12}" stroke="#2B211B" stroke-width="2"/>`).join('')}<rect x="10" y="-40" width="100" height="36" rx="6" fill="#F7D046" stroke="#2B211B" stroke-width="3"/><circle cx="60" cy="40" r="16" fill="#2B211B"/><line x1="100" y1="-70" x2="150" y2="-150" stroke="#2B211B" stroke-width="5"/>
<path d="M-113 -48Q-111 -57 -97 -57H96" fill="none" stroke="#ffdfab" stroke-width="6" stroke-linecap="round"/>
<path d="M20 -28v16m10 -8v8m10 -8v8m10 -8v8m10 -16v16m10 -8v8m10 -8v8m10 -8v8m10 -16v16" stroke="#673926" stroke-width="3"/>
<path d="M45 -37V-7" stroke="#a72a20" stroke-width="5"/>
<circle cx="60" cy="40" r="13" fill="url(#brass)"/>
<circle cx="-60" cy="5" r="51" fill="none" stroke="#fdd895" stroke-width="5"/></g>`;
      return frame(v(fruits + radio) + flags(2) + (lit ? lantern(1870, 70, '#F7D046', true) : ''), bg, st.night);
    }
    case 'bingo': {
      const bg = `<rect width="${W}" height="${H}" fill="${st.night ? '#1d2a4a' : '#2a4a6a'}"/>` + `<rect x="60" y="120" width="${boardW + 68}" height="940" rx="30" fill="#2E6B47"/>`;
      let lights = '';
      for (let i = 0; i < 9; i++) lights += lantern(120 + i * 220, 40 + (i % 2) * 20, fiesta[i % 6], st.night);
      const garl = bunting(4, fiesta, 0, 1920, 24, 30) + (st.tension ? bunting(70, fiesta, 0, 1920, 30, 30) : '');
      const churros = plate(VIG.x + 160, VIG.y + 130, Array.from({ length: 1 + st.level * 2 }, (_, i) => `<path d="M${-70 + i * 22} -20 C ${-50 + i * 22} -40, ${-20 + i * 22} 10, ${10 + i * 22} -10" fill="none" stroke="#c98a3a" stroke-width="16" stroke-linecap="round"/>`).join(''));
      const soda = `<g transform="translate(${VIG.x + 450} ${VIG.y + 100})"><rect x="-34" y="-90" width="68" height="180" rx="16" fill="url(#glass)" stroke="#2B211B" stroke-width="4" opacity=".9"/><rect x="-20" y="-118" width="40" height="34" fill="#4FA3E0" stroke="#2B211B" stroke-width="3"/>
<path d="M-24 -66V62" stroke="white" stroke-width="7" stroke-linecap="round" opacity=".8"/>
<rect x="-33" y="-18" width="66" height="58" rx="5" fill="#c33826"/>
<circle cy="10" r="22" fill="#ffcc32" stroke="#fff7bc" stroke-width="4"/>
<path d="M0 -10V30M-20 10H20M-14 -4L14 24M-14 24L14 -4" stroke="#fff7bc" stroke-width="3"/></g>`;
      return frame(lights + garl + v(churros + soda), bg, st.night);
    }
    case 'mercado': case 'partidas': case 'diferencias': case 'cuenta': case 'sopa':
    case 'impostor': {
      // Mesa camilla con su faldón y un periódico doblado por los pasatiempos.
      const bg = wood('#6b4a35', '#4a3122') + `<rect x="60" y="30" width="${boardW + 68}" height="1030" rx="40" fill="${PARTY_COLOR[game]}" opacity=".85"/>`;
      return frame(cup(VIG.x + 160, VIG.y + 120, st.level) + flags(2) + (lit ? lantern(1870, 70, '#F7D046', true) : ''), bg, st.night);
    }
    case 'poker':
    case 'mentiroso': {
      // Mesa de nogal con tapete verde: el cubilete es lo que manda.
      const bg = wood('#452317', '#29150E') + `<rect x="60" y="30" width="${boardW + 68}" height="1030" rx="40" fill="#104339" stroke="#C9A24A" stroke-width="4"/><ellipse cx="${60 + (boardW + 68) / 3}" cy="330" rx="520" ry="360" fill="#246754" opacity=".45"/>`;
      return frame(cup(VIG.x + 160, VIG.y + 120, st.level) + flags(2) + (lit ? lantern(1870, 70, '#F7D046', true) : ''), bg, st.night);
    }
  }
}

/** Capa de escena con cambio por fundido de 300 ms (y luego quieta). */
export class SceneLayer {
  el: HTMLDivElement;
  private key = '';
  private current: HTMLImageElement | null = null;
  constructor(private game: GameId, private boardW = 972) {
    this.el = document.createElement('div');
    this.el.className = 'layer';
  }
  async set(st: SceneState): Promise<void> {
    const key = JSON.stringify(st);
    if (key === this.key) return;
    this.key = key;
    const img = bakeImg(sceneSvg(this.game, st, this.boardW), 'scene-img');
    if (!this.current) {
      this.el.append(img);
      this.current = img;
      return;
    }
    img.classList.add('next');
    await ready(img);
    if (this.key !== key) return;
    this.el.append(img);
    requestAnimationFrame(() => img.classList.add('on'));
    const old = this.current;
    this.current = img;
    setTimeout(() => {
      old.remove();
      img.classList.remove('next', 'on');
    }, 380);
  }
}

export function nowScene(level = 2, tension = false): SceneState {
  const d = new Date();
  const h = d.getHours();
  return { night: h >= 20 || h < 7, level, tension, hour: h, minute: d.getMinutes() };
}
