/** Escenas de portada. Las piezas y el tablero se dibujan en una única imagen. */
import { starSvg } from '../games/chinas/board';
import type { GameId } from '../games/types';
import { IDENTITIES } from '../core/players';
import { dieSvg, tokenSvg } from './shapes';
import { PARTY_COLOR } from './scenes';
import { finish, checker, goose, bingoBall, grain } from './materials';
import { cupSvg, pokerDie } from '../games/mentiroso/art';
import { maskSvg } from '../games/impostor';
import { fleetArt } from '../games/flota';
import { cardSvg } from '../cards/baraja';
import { facade } from '../games/hotel';
import { cakeSvg } from '../games/tarta/art';
import { papelSvg } from '../games/ciegas/art';
import { portada } from '../games/aeropuerto/escena';
import { figureSvg } from '../games/ahorcado/art';

const ink = '#30201a';
const series = (n: number, draw: (i: number) => string) => Array.from({length: n}, (_, i) => draw(i)).join('');

function wood(content: string): string {
  return `${grain()}<g transform="rotate(-10 150 130)">
<rect x="51" y="35" width="198" height="202" rx="14" fill="#84411e" stroke="${ink}" stroke-width="5"/>
<rect x="51" y="29" width="198" height="198" rx="14" fill="#d58a45" stroke="${ink}" stroke-width="5"/>
<rect x="61" y="39" width="178" height="178" fill="#ffebbc" stroke="${ink}" stroke-width="4"/>
${content}<rect x="61" y="39" width="178" height="178" fill="url(#grain)"/></g>`;
}

function domino(angle: number, x: number, top: number, bottom: number): string {
  const dots = (n: number, y: number) => series(n, i => {
    const row = i < 4 ? Math.floor(i / 2) : .5;
    const col = i === 4 && n === 5 ? .5 : i % 2;
    return `<circle cx="${20 + col * 44}" cy="${y + row * 44}" r="8" fill="${ink}"/>`;
  });
  return `<g transform="translate(${x} 125) rotate(${angle}) translate(-42 -84)">
<rect y="8" width="84" height="168" rx="14" fill="#b68a50" stroke="${ink}" stroke-width="5"/>
<rect width="84" height="168" rx="14" fill="url(#bone)" stroke="${ink}" stroke-width="5"/>
<path d="M9 84H75" stroke="${ink}" stroke-width="4"/>
<circle cx="42" cy="84" r="6" fill="#f3bc47" stroke="${ink}" stroke-width="2"/>
${dots(top,20)}${dots(bottom,104)}</g>`;
}

function scene(g: GameId): string {
  switch (g) {
    case 'parchis':
      return wood(series(4, i => `<g transform="rotate(${90*i} 150 128)">
<rect x="64" y="42" width="60" height="60" rx="7" fill="${IDENTITIES[i].color}"/>
<circle cx="94" cy="72" r="20" fill="#fff3cd"/>
<path d="M142 39h16v63l18 1-26 25-26-25h18Z" fill="${IDENTITIES[i].color}"/>
<path d="M124 39v63h52V39M124 61h52m-52 20h52" fill="none" stroke="${ink}" stroke-width="2"/></g>`))
        + `<g transform="translate(28 122)">${tokenSvg(0, 86)}</g>
<g transform="translate(185 128) rotate(14 44 44)">${dieSvg(5, 88)}</g>`;
    case 'oca':
      return `<circle cx="102" cy="89" r="57" fill="#ffdc72" stroke="#fff2b5" stroke-width="5"/>
<path d="M25 154Q83 90 155 140Q220 104 276 154" fill="#478c56"/>
<ellipse cx="149" cy="173" rx="128" ry="36" fill="#207f88" stroke="${ink}" stroke-width="4"/>
<ellipse cx="148" cy="171" rx="94" ry="20" fill="none" stroke="#9de4d6" stroke-width="5"/>
<path d="M52 167Q54 111 33 90M54 162L64 106M246 155L260 115" stroke="#375934" stroke-width="6" fill="none"/>
<path d="M35 94l-6 -19M64 106l3 -20M260 115l6 -18" stroke="#70391a" stroke-width="11" stroke-linecap="round"/>
<g transform="translate(142 111) scale(1.86)">${goose()}</g>
<g transform="translate(200 162) rotate(13 34 34)">${dieSvg(6,68)}</g>`;
    case 'hotel':
      return `<rect width="300" height="260" fill="#9ED3EA"/><path d="M0 176Q75 160 150 176T300 176V260H0Z" fill="#1F86B8"/><g transform="translate(20 -10) scale(1.28)">${facade()}</g><text x="150" y="246" font-size="34" fill="#F7D046" stroke="${ink}" stroke-width="5" paint-order="stroke" text-anchor="middle" font-family="sans-serif">★★★★</text>`;
    case 'chinas':
      return `<rect width="300" height="260" fill="#E8D3A8"/><g transform="translate(30 0) scale(.2675)">${starSvg(['#D7322B', '#2F6FB2', '#F2BE22', '#3E8E41', '#8E44AD', '#E67E22']).replace(/<\/?svg[^>]*>/g, '')}</g>`;
    case 'damas':
      return wood(series(8, i => `<rect x="${61 + 89*(i%2) + (1-Math.floor(i/2)%2)*44.5}" y="${39 + Math.floor(i/2)*44.5}" width="44.5" height="44.5" fill="#754127"/>`))
        + `<g transform="translate(34 103) scale(1.24)">${checker(true)}</g>
<g transform="translate(144 72) scale(1.3)">${checker(false)}
<path d="M30 33l12 9 8-15 9 15 11-9-5 24H35ZM36 62H64" fill="#ffd367" stroke="#ffc446" stroke-width="3" stroke-linejoin="round"/></g>`;
    case 'domino':
      return finish('bone','#fff','#fff5dc','#e3bf84') + domino(-22,98,6,4) + domino(17,200,5,6);
    case 'raya':
      return `${finish('blue','#429df3','#1753ad','#122c67')}
<rect x="35" y="66" width="230" height="152" rx="14" fill="url(#blue)" stroke="${ink}" stroke-width="5"/>
${series(15, i => `<g transform="translate(${62+44*(i%5)} ${95+46*Math.floor(i/5)})">
<circle cy="3" r="19" fill="#7ec6ff"/><circle r="18" stroke="#142445" stroke-width="4" fill="${['#ffe9b8','#d52c32','#ffc224'][[0,0,0,0,0,0,2,1,1,0,2,1,2,2,1][i]]}"/>
<path d="M-11 -4Q-9 -11 -3 -11" stroke="white" opacity=".8" stroke-width="4" fill="none" stroke-linecap="round"/></g>`)}
<path d="M29 223H271" stroke="#112f67" stroke-width="15" stroke-linecap="round"/>
<circle cx="150" cy="40" r="24" fill="#d52c32" stroke="${ink}" stroke-width="4"/>
<path d="M137 35Q139 27 147 27M110 32L99 19M190 32L201 19" fill="none" stroke="#fff3c7" stroke-width="5" stroke-linecap="round"/>`;
    case 'bingo':
      return `<g transform="rotate(-10 150 130)">
<rect x="44" y="43" width="212" height="143" rx="12" fill="#ffefc6" stroke="${ink}" stroke-width="5"/>
<path d="M56 59H244" stroke="#ae3525" stroke-width="11"/>
${series(10, i => `<g transform="translate(${55+38*(i%5)} ${70+38*Math.floor(i/5)})">
<rect width="38" height="38" fill="#fffbeb" stroke="#91592e" stroke-width="2"/>
<text x="19" y="28" font-size="24" text-anchor="middle" font-family="sans-serif" font-weight="bold" fill="${ink}">${[5,12,24,36,47,7,18,29,39,48][i]}</text></g>`)}</g>
<g transform="translate(24 115)">${bingoBall(7,'#c93023')}</g>
<g transform="translate(177 104)">${bingoBall(90,'#1862b8')}</g>
<g transform="translate(93 126) scale(1.14)">${bingoBall(24,'#efa116')}</g>`;
    case 'mercado':
    case 'partidas':
    case 'diferencias': {
      const tiles = g === 'mercado' ? ['🍎','🎁','🔑','⏰'] : g === 'partidas' ? ['LU','ME','SA','NA'] : ['★','◆','★','●'];
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/><g transform="rotate(-6 150 130)">${tiles.map((v,i)=>`<g transform="translate(${42+i%2*112} ${24+Math.floor(i/2)*110})"><rect width="101" height="100" rx="16" stroke="#39281e" stroke-width="5" fill="${i===3?'#ffdc72':'#fff4d8'}"/><text x="50" y="69" font-family="sans-serif" font-weight="bold" font-size="54" text-anchor="middle" fill="#36251b">${v}</text></g>`).join('')}</g>`;
    }
    case 'cuenta': {
      const n = ['7', '13', '4', '16'];
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/><rect x="70" y="14" width="160" height="46" rx="12" fill="#F7D046" stroke="${ink}" stroke-width="4"/><text x="150" y="48" font-family="sans-serif" font-weight="bold" font-size="30" text-anchor="middle" fill="${ink}">Suman 20</text><g transform="rotate(-5 150 150)">${n.map((v, i) => `<g transform="translate(${58 + (i % 2) * 96} ${74 + Math.floor(i / 2) * 90})"><rect width="86" height="80" rx="14" stroke="${ink}" stroke-width="5" fill="${i < 2 ? '#ffdc72' : '#fff4d8'}"/><text x="43" y="56" font-family="sans-serif" font-weight="bold" font-size="44" text-anchor="middle" fill="${ink}">${v}</text></g>`).join('')}</g>`;
    }
    case 'oveja': {
      // Dos parejas y un suelto: oveja, oveja, flor, flor y una campana.
      const t = [['#fff4d8', '#fa6755'], ['#ffdc72', '#5cbfc8'], ['#fff4d8', '#fa6755'], ['#ffdc72', '#5cbfc8']];
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/><g transform="rotate(-5 150 130)">${t.map(([bg, fg], i) => `<g transform="translate(${50 + (i % 2) * 106} ${26 + Math.floor(i / 2) * 106})"><rect width="94" height="94" rx="16" stroke="${ink}" stroke-width="5" fill="${bg}"/><circle cx="47" cy="47" r="24" fill="${fg}" stroke="${ink}" stroke-width="4"/></g>`).join('')}</g>`;
    }
    case 'tinta': {
      // Palabras de colores escritas con otra tinta.
      const word = (y: number, txt: string, c: string, r: number) => `<g transform="rotate(${r} 150 ${y})"><rect x="40" y="${y - 34}" width="220" height="56" rx="12" fill="#fff4d8" stroke="${ink}" stroke-width="5"/><text x="150" y="${y + 8}" text-anchor="middle" font-family="Lora, serif" font-weight="700" font-size="36" fill="${c}">${txt}</text></g>`;
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/>${word(70, 'ROJO', '#1F4E9C', -4)}${word(140, 'AZUL', '#1E6B32', 3)}${word(210, 'VERDE', '#B3261E', -2)}`;
    }
    case 'cambio': {
      // Dos estantes, antes y después: la misma fila con una cosa cambiada y unas flechas.
      const shelf = (y: number) => `<rect x="22" y="${y}" width="256" height="10" rx="3" fill="#905030" stroke="${ink}" stroke-width="3"/>`;
      const ball = (x: number, y: number, c: string) => `<circle cx="${x}" cy="${y}" r="19" fill="${c}" stroke="${ink}" stroke-width="4"/>`;
      const box = (x: number, y: number, c: string) => `<rect x="${x - 18}" y="${y - 18}" width="36" height="36" rx="6" fill="${c}" stroke="${ink}" stroke-width="4"/>`;
      const row = (y: number, odd: string) => `${shelf(y + 22)}${ball(70, y, '#fa6755')}${odd}${ball(230, y, '#5cbfc8')}`;
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/>${row(62, ball(150, 62, '#f8ce45'))}${row(186, box(150, 186, '#ba8edb'))}<path d="M150 104v34" stroke="#F7D046" stroke-width="7" stroke-linecap="round"/><path d="M138 128l12 14l12 -14" fill="none" stroke="#F7D046" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="150" cy="186" r="34" fill="none" stroke="#F7D046" stroke-width="6"/>`;
    }
    case 'intruso': {
      // Una fila de cuatro: tres círculos iguales y un triángulo que sobra, señalado.
      const tile = (x: number, inner: string) => `<g transform="translate(${x} 84)"><rect width="56" height="56" rx="10" fill="#fff4d8" stroke="${ink}" stroke-width="4"/>${inner}</g>`;
      const dot = `<circle cx="28" cy="28" r="15" fill="#fa6755" stroke="${ink}" stroke-width="3.5"/>`;
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/>${tile(22, dot)}${tile(88, dot)}${tile(220, dot)}<g transform="rotate(-8 182 112)">${tile(154, `<path d="M28 10L46 44H10Z" fill="#5cbfc8" stroke="${ink}" stroke-width="3.5" stroke-linejoin="round"/>`)}</g><circle cx="182" cy="112" r="46" fill="none" stroke="#F7D046" stroke-width="7"/><text x="150" y="210" text-anchor="middle" font-family="Lora, serif" font-weight="700" font-size="34" fill="#fff4d8">¿Cuál sobra?</text>`;
    }
    case 'veo': {
      // Un estante con cosas y una lupa grande con la letra.
      const shelf = (y: number) => `<rect x="22" y="${y}" width="256" height="10" rx="3" fill="#905030" stroke="${ink}" stroke-width="3"/>`;
      const thing = (x: number, y: number, c: string) => `<circle cx="${x}" cy="${y}" r="20" fill="${c}" stroke="${ink}" stroke-width="4"/>`;
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/>${shelf(96)}${shelf(186)}${thing(60, 74, '#fa6755')}${thing(112, 74, '#f8ce45')}${thing(60, 164, '#5cbfc8')}${thing(112, 164, '#ba8edb')}<circle cx="200" cy="112" r="56" fill="#fff4d8" stroke="${ink}" stroke-width="8"/><path d="M240 152l34 34" stroke="${ink}" stroke-width="16" stroke-linecap="round"/><text x="200" y="134" text-anchor="middle" font-family="Lora, serif" font-weight="700" font-size="64" fill="${ink}">P</text>`;
    }
    case 'entendedor': {
      // Dos columnas: principios y finales, con una línea que une un refrán.
      const row = (x: number, y: number, w: number, hi: boolean) => `<rect x="${x}" y="${y}" width="${w}" height="44" rx="10" fill="${hi ? '#ffdc72' : '#fff4d8'}" stroke="${ink}" stroke-width="4"/><rect x="${x + 14}" y="${y + 19}" width="${w - 40}" height="6" rx="3" fill="${ink}" opacity=".55"/>`;
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/>${[0, 1, 2, 3].map((i) => row(26, 34 + i * 54, 112, i === 1) + row(162, 34 + i * 54, 112, i === 3)).join('')}<path d="M138 109 C150 109 150 217 162 217" stroke="#F7D046" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    }
    case 'sopa': {
      const L = ['S', 'O', 'P', 'A', 'M', 'E', 'L', 'R', 'T', 'A', 'C', 'I', 'L', 'E', 'T', 'R', 'A', 'S', 'B', 'N'];
      return `<rect width="300" height="260" fill="#7E57C2"/><g transform="rotate(-6 150 130)"><rect x="40" y="36" width="220" height="190" rx="12" fill="#FFF8E7" stroke="${ink}" stroke-width="5"/>
<rect x="56" y="58" width="190" height="34" rx="17" fill="#F7D046" opacity=".8"/>
${series(20, i => `<text x="${74 + 38 * (i % 5)}" y="${86 + 38 * Math.floor(i / 5)}" font-size="28" text-anchor="middle" font-family="sans-serif" font-weight="bold" fill="${ink}">${L[i]}</text>`)}</g>
<path d="M232 200l40 -60l14 10l-40 60l-18 8z" fill="#F26B5B" stroke="${ink}" stroke-width="4"/>`;
    }
    case 'escoba': {
      const inner = (c: number) => cardSvg(c).replace(/<\/?svg[^>]*>/g, '');
      return `<rect width="300" height="260" fill="#1F5A44"/><ellipse cx="150" cy="150" rx="180" ry="110" fill="#2E6B47"/>
<g transform="translate(40 52) rotate(-14 50 75) scale(.62)">${inner(6)}</g>
<g transform="translate(112 36) scale(.62)">${inner(19)}</g>
<g transform="translate(184 52) rotate(14 50 75) scale(.62)">${inner(37)}</g>`;
    }
    case 'cinquillo': {
      const inner = (c: number) => cardSvg(c).replace(/<\/?svg[^>]*>/g, '');
      return `<rect width="300" height="260" fill="#1F5A44"/>
${[3, 4, 5].map((p, k) => `<g transform="translate(${46 + k * 70} 40) scale(.52)">${inner(p)}</g>`).join('')}
${[4, 5].map((p, k) => `<g transform="translate(${81 + k * 70} 120) scale(.52)">${inner(20 + p)}</g>`).join('')}`;
    }
    case 'pocha': {
      // Tres cartas en abanico y un círculo con las bazas pedidas.
      const inner = (c: number) => cardSvg(c).replace(/<\/?svg[^>]*>/g, '');
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/>${[0, 1, 2].map((k) => `<g transform="translate(${48 + k * 52} ${36 + Math.abs(k - 1) * 10}) rotate(${(k - 1) * 12} 50 75) scale(.62)">${inner([0, 12, 29][k])}</g>`).join('')}<circle cx="236" cy="196" r="40" fill="#F7D046" stroke="${ink}" stroke-width="6"/><text x="236" y="214" text-anchor="middle" font-family="Lora, serif" font-weight="700" font-size="52" fill="${ink}">3</text>`;
    }
    case 'burro': {
      // Cuatro reyes en abanico y la palabra BURRO a medio completar.
      const inner = (c: number) => cardSvg(c).replace(/<\/?svg[^>]*>/g, '');
      const word = [...'BURRO'].map((l, k) => `<rect x="${48 + k * 42}" y="196" width="36" height="44" rx="7" fill="${k < 2 ? '#8E1C24' : '#FFF5D9'}" stroke="${ink}" stroke-width="3"/><text x="${66 + k * 42}" y="228" text-anchor="middle" font-family="Lora, serif" font-weight="700" font-size="28" fill="${k < 2 ? '#FFF5D9' : '#b8a888'}">${l}</text>`).join('');
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/>${[0, 1, 2, 3].map((k) => `<g transform="translate(${54 + k * 40} ${30 + Math.abs(k - 1.5) * 8}) rotate(${(k - 1.5) * 12} 50 75) scale(.58)">${inner(9 + k * 10)}</g>`).join('')}${word}`;
    }
    case 'siete': {
      const inner = (c: number) => cardSvg(c).replace(/<\/?svg[^>]*>/g, '');
      const pea = (x: number, y: number) => `<ellipse cx="${x}" cy="${y}" rx="13" ry="12" fill="#E9C77B" stroke="${ink}" stroke-width="2.5"/><path d="M${x - 6} ${y - 4} Q${x} ${y - 9} ${x + 5} ${y - 5}" stroke="#FFF1C9" stroke-width="3" fill="none"/>`;
      return `<rect width="300" height="260" fill="#1F5A44"/><ellipse cx="150" cy="150" rx="180" ry="110" fill="#2E6B47"/>
<g transform="translate(62 30) rotate(-10 50 75) scale(.62)">${inner(6)}</g>
<g transform="translate(140 36) rotate(9 50 75) scale(.62)">${inner(17)}</g>
${[[84, 214], [112, 222], [140, 212], [168, 222], [196, 214], [126, 198], [154, 200]].map(([x, y]) => pea(x, y)).join('')}`;
    }
    case 'tute': {
      const inner = (c: number) => cardSvg(c).replace(/<\/?svg[^>]*>/g, '');
      return `<rect width="300" height="260" fill="#2E6B47"/>
${[9, 8, 0].map((c, k) => `<g transform="translate(${50 + k * 70} ${40 + Math.abs(k - 1) * 12}) rotate(${(k - 1) * 10} 55 82) scale(.6)">${inner(c + 30)}</g>`).join('')}`;
    }
    case 'chinchon': {
      const inner = (c: number) => cardSvg(c).replace(/<\/?svg[^>]*>/g, '');
      return `<rect width="300" height="260" fill="#1F5A44"/>
${[11, 12, 13, 14, 15].map((c, k) => `<g transform="translate(${30 + k * 50} ${52 + Math.abs(k - 2) * 8}) rotate(${(k - 2) * 8} 50 75) scale(.55)">${inner(c)}</g>`).join('')}`;
    }
    case 'poker': {
      const inner = (s: string) => s.replace(/<\/?svg[^>]*>/g, '');
      return `<rect width="300" height="260" fill="#14523F"/><ellipse cx="150" cy="150" rx="180" ry="110" fill="#1F7A5C" opacity=".6"/>
<g transform="translate(22 40) rotate(-10 45 45) scale(.9)">${inner(pokerDie(5))}</g>
<g transform="translate(106 28) scale(.9)">${inner(pokerDie(5))}</g>
<g transform="translate(192 42) rotate(9 45 45) scale(.9)">${inner(pokerDie(5))}</g>
<g transform="translate(62 136) rotate(6 45 45) scale(.9)">${inner(pokerDie(4))}</g>
<g transform="translate(152 138) rotate(-7 45 45) scale(.9)">${inner(pokerDie(4))}</g>`;
    }
    case 'flota': {
      const waves = [0, 1, 2].map((k) => `<path d="M0 ${200 + k * 22} Q 25 ${190 + k * 22} 50 ${200 + k * 22} T 100 ${200 + k * 22} T 150 ${200 + k * 22} T 200 ${200 + k * 22} T 250 ${200 + k * 22} T 300 ${200 + k * 22}" fill="none" stroke="#7FB3D5" stroke-width="5"/>`).join('');
      return `<rect width="300" height="260" fill="#1F4E79"/>${fleetArt()}${waves}`;
    }
    case 'ahorcado': {
      const fig = figureSvg(4, 6, '#FFF5D9').replace(/<\/?svg[^>]*>/g, '');
      const tiles = ['O', '', 'A'].map((c, i) => `<rect x="${60 + i * 64}" y="196" width="54" height="50" rx="8" fill="#FFF5D9" stroke="${ink}" stroke-width="4"/><text x="${87 + i * 64}" y="234" text-anchor="middle" font-family="Lora, serif" font-weight="700" font-size="38" fill="${ink}">${c}</text>`).join('');
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/><g transform="translate(78 8) scale(.76)">${fig}</g>${tiles}`;
    }
    case 'tarta':
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/><g transform="translate(12 24) scale(.92)">${cakeSvg([2, 2, 2, 2, 0, 2]).replace(/<\/?svg[^>]*>/g, '').replace(/^/, '<g transform="translate(150 132)">')}</g></g>`;
    case 'aeropuerto':
      return portada();
    case 'aventura':
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/><g transform="rotate(-8 150 130)"><rect x="46" y="72" width="208" height="112" rx="18" fill="#fff8e7" stroke="${ink}" stroke-width="5"/><path d="M150 82V174" stroke="${ink}" stroke-width="4"/><g fill="${ink}">${[[74, 98], [74, 128], [74, 158], [124, 98], [124, 128], [124, 158], [176, 98], [226, 158]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join('')}</g><circle cx="99" cy="128" r="9" fill="#d9a441" stroke="${ink}" stroke-width="3"/></g>`;
    case 'ciegas':
      return `<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/>${papelSvg().replace(/<\/?svg[^>]*>/g, '')}`;
    case 'impostor': {
      const inner = (s: string) => s.replace(/<\/?svg[^>]*>/g, '');
      return `<rect width="300" height="260" fill="#5E3D8F"/><circle cx="150" cy="130" r="112" fill="#7A55B0"/>
<g transform="translate(40 70) scale(1.1)">${inner(maskSvg())}</g>
<text x="150" y="232" text-anchor="middle" font-family="Georgia, serif" font-size="46" font-weight="700" fill="#F7D046">?</text>`;
    }
    case 'mentiroso': {
      const inner = (s: string) => s.replace(/<\/?svg[^>]*>/g, '');
      return `<rect width="300" height="260" fill="#104339"/><ellipse cx="110" cy="80" rx="190" ry="110" fill="#246754" opacity=".5"/>
<g transform="translate(96 20) scale(.62)">${inner(cupSvg())}</g>
<g transform="translate(16 140) rotate(-12 45 45) scale(.92)">${inner(pokerDie(4))}</g>
<g transform="translate(196 138) rotate(10 45 45) scale(.92)">${inner(pokerDie(4))}</g>`;
    }
  }
}

export function cardArt(g: GameId, compact = false): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="260" viewBox="0 0 300 260">
<rect width="300" height="260" fill="${PARTY_COLOR[g]}"/>
<g opacity=".13" fill="#fff6c6">${series(14, i => `<path d="M150 140L124 -100H176Z" transform="rotate(${i*360/14} 150 140)"/>`)}</g>
<path d="M0 201Q150 146 300 201V260H0Z" fill="#421f18" opacity=".16"/>
<g transform="translate(150 130) scale(${compact ? .78 : .94}) translate(-150 -130)">
<ellipse cx="150" cy="216" rx="116" ry="14" fill="#311709" opacity=".32"/>${scene(g)}</g></svg>`;
}
