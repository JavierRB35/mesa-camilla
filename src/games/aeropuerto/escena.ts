/**
 * Última llamada: el aeropuerto cortado como una casa de muñecas. Todo son SVG quietos que la vista
 * hornea: el fondo, a la hora de cada turno; quien trabaja en cada puesto, con cuatro caras según
 * los nervios; los aviones; y la sala de espera, que se va convirtiendo en un campamento.
 */
import { trazo } from './dibujos';
import type { Puesto } from './mandos';

const INK = '#2b211b';

/** Dónde está cada puesto en el lienzo: pies de quien trabaja, bocadillo y cartel con el nombre. */
export const SITIO: Record<Puesto, { x: number; y: number; bx: number; by: number; px: number; py: number; pw: number }> = {
  factura: { x: 190, y: 792, bx: 370, by: 640, px: 96, py: 800, pw: 356 },
  control: { x: 560, y: 792, bx: 740, by: 640, px: 478, py: 800, pw: 356 },
  maletas: { x: 940, y: 792, bx: 1130, by: 640, px: 860, py: 800, pw: 370 },
  embarque: { x: 1040, y: 442, bx: 1160, by: 320, px: 884, py: 448, pw: 360 },
  pista: { x: 1350, y: 716, bx: 1476, by: 600, px: 1258, py: 722, pw: 360 },
  torre: { x: 1628, y: 412, bx: 1754, by: 320, px: 1464, py: 428, pw: 360 },
};
/** Sitio de cada avión en tierra y en el aire, según su fila en el panel de salidas. */
export const EN_TIERRA: readonly [number, number][] = [[1586, 540], [1754, 540], [1586, 622], [1754, 622], [1586, 704], [1754, 704]];
export const EN_EL_AIRE: readonly [number, number][] = [[1262, 158], [1402, 178], [1262, 262], [1402, 282], [1262, 366], [1402, 386]];

const CIELOS: readonly [string, string, string][] = [
  ['#f6c6a0', '#fbe6c4', '#8fae6b'],
  ['#8fcbe8', '#dff1f5', '#8fb25e'],
  ['#5fb4e4', '#cfeaf6', '#9cb857'],
  ['#e98a5b', '#f9d29a', '#7f9a55'],
  ['#1d2b55', '#48598f', '#3d5a45'],
];

const rect = (x: number, y: number, w: number, h: number, f: string, rx = 0, s = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${s}/>`;
const linea = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
const rotulo = (x: number, y: number, w: number, t: string, f: string) => rect(x, y, w, 50, f, 10, linea) + `<text x="${x + w / 2}" y="${y + 38}" font-family="Lora, Georgia, serif" font-weight="700" font-size="36" text-anchor="middle" fill="#fff8e7">${t}</text>`;
const icono = (id: string, x: number, y: number, size: number) => `<g transform="translate(${x} ${y}) scale(${size / 64})">${trazo(id)}</g>`;

/** El fondo entero, a la hora del turno (de 0 a 4). */
export function fondo(hora: number): string {
  const [c1, c2, campo] = CIELOS[Math.min(hora, CIELOS.length - 1)];
  const noche = hora >= 4;
  let s = `<defs><linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>`;
  s += rect(0, 0, 1920, 1080, '#3b2a20') + rect(0, 0, 1920, 560, 'url(#cielo)');
  s += noche
    ? `<circle cx="1490" cy="200" r="34" fill="#fff3c9"/><circle cx="1504" cy="190" r="30" fill="#27356a"/>` + [[1290, 190], [1360, 150], [1530, 260], [1860, 200], [1880, 330], [1330, 420], [1540, 430], [30, 210], [24, 380]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#fff"/>`).join('')
    : `<circle cx="1870" cy="${[470, 250, 190, 440][hora]}" r="44" fill="#fbe08a"/>` + [[1330, 470], [1860, 330]].map(([x, y]) => `<path d="M${x - 60} ${y}q0-26 28-26 8-24 36-20 26-8 34 18 26 0 26 28z" fill="#fff" opacity=".8"/>`).join('');
  // Montes, campo y el toro no: una ermita con su cigüeña.
  s += `<path d="M1250 520q90-70 190-20 110-60 230 0 120-50 250-6v90H1250z" fill="${campo}" opacity=".75"/>` + rect(0, 540, 1920, 400, campo);
  // Rampa de los aviones y pista
  s += `<path d="M1250 530h670v260h-670z" fill="#aab0b3"/><path d="M1250 790h670v110h-670z" fill="#4c5158"/>` + `<path d="M1280 845h620" stroke="#fff" stroke-width="7" stroke-dasharray="54 34"/><path d="M1250 794h670M1250 896h670" stroke="#e8b63a" stroke-width="5"/>`;
  s += EN_TIERRA.map(([x, y]) => `<path d="M${x - 8} ${y + 66}h156" stroke="#f3e9d2" stroke-width="5" opacity=".7"/>`).join('');
  // Torre
  s += `<g ${linea}><path d="M1640 470h100l22 330h-144z" fill="#e6d8b8"/><path d="M1536 300h296l-22 128h-252z" fill="#d9a441"/><path d="M1548 236h272v92l-14 92h-244l-14-92z" fill="#cfe9f3"/><path d="M1640 236v184M1732 236v184" opacity=".35"/><path d="M1530 236h308l-30-40h-248z" fill="#b33a2e"/><path d="M1684 196v-46M1666 160h36" fill="none"/></g>`;
  s += rotulo(1604, 186, 160, 'Torre', '#7d1f26');
  // Terminal: tejado, paredes y dos pisos
  s += `<g ${linea}><path d="M40 176L90 142h1132l48 34z" fill="#b33a2e"/>${rect(60, 176, 1190, 324, '#f3e2c0')}${rect(60, 500, 1190, 20, '#8a5a36')}${rect(60, 520, 1190, 334, '#e9efe6')}${rect(40, 850, 1230, 24, '#8a5a36')}</g>`;
  s += rect(62, 440, 1186, 60, '#d8b98a') + rect(62, 790, 1186, 60, '#c3cfc4');
  // Sala de espera: ventanal
  s += `<g ${linea}>${rect(628, 200, 286, 120, noche ? '#31427a' : '#cfe9f3', 8)}<path d="M724 200v120M820 200v120" fill="none"/></g>`;
  // Embarque: mostrador y puerta
  s += `<path d="M930 178v320" stroke="#b99a68" stroke-width="5"/>` + rotulo(948, 188, 234, 'Embarque', '#1f5f7a');
  s += `<g ${linea}>${rect(1194, 330, 54, 170, '#5f8f6b', 4)}<circle cx="1206" cy="420" r="4" fill="#fff"/></g>`;
  // Facturación: mostrador, báscula y cola de maletas
  s += rotulo(120, 536, 300, 'Facturación', '#7d1f26') + `<g ${linea}>${rect(268, 706, 176, 86, '#c98b4e', 6)}<path d="M258 706h196" fill="none"/>${rect(284, 726, 60, 46, '#9aa3ab', 4)}</g>`;
  // Seguridad: arco y escáner
  s += `<path d="M464 524v326M848 524v326" stroke="#a9b7ab" stroke-width="5"/>` + rotulo(510, 536, 290, 'Seguridad', '#1f5f7a');
  s += `<g ${linea}><path d="M640 792V700h110v92h-22v-70h-66v70z" fill="#9aa3ab"/>${rect(764, 716, 70, 76, '#5b5f66', 6)}</g><circle cx="695" cy="711" r="5" fill="#e0453a"/>`;
  // Maletas: la cinta
  s += rotulo(920, 536, 250, 'Maletas', '#2f6b44') + `<g ${linea}>${rect(1010, 742, 232, 34, '#5b5f66', 16)}<path d="M1030 776v16M1220 776v16" fill="none"/></g>`;
  s += icono('maleta', 1026, 690, 54) + icono('queso', 1174, 692, 52);
  // Pista: cartel y carrito
  s += rotulo(1406, 488, 140, 'Pista', '#2f6b44') + `<g ${linea}>${rect(1420, 668, 110, 34, '#e8b63a', 6)}<circle cx="1444" cy="708" r="12" fill="#3a3340"/><circle cx="1508" cy="708" r="12" fill="#3a3340"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">${s}</svg>`;
}

/** Niebla quieta por encima de todo lo de fuera. */
export function nieblaSvg(): string {
  const m = [[1290, 260, 170], [1520, 210, 200], [1780, 280, 190], [1360, 470, 210], [1640, 560, 260], [1880, 640, 220], [1330, 760, 220], [1600, 830, 240]].map(([x, y, w]) => `<ellipse cx="${x - 1250}" cy="${y - 140}" rx="${w}" ry="${w * 0.32}" fill="#eef2f2" opacity=".5"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="670" height="760" viewBox="0 0 670 760">${m}</svg>`;
}

/** Quien lleva el puesto: uniforme, gorra del color de su ficha y cara de 0 (feliz) a 3 (gritando). */
export function trabajador(color: string, cara: number): string {
  const boca = ['<path d="M50 74q15 13 30 0" fill="none"/>', '<path d="M52 78h26" fill="none"/>', '<path d="M50 82q15-14 30 0" fill="none"/>', '<ellipse cx="65" cy="79" rx="12" ry="11" fill="#7d1f26"/>'][cara];
  const ojo = cara === 3 ? 8 : cara === 2 ? 6 : 4;
  const ojos = [51, 79].map((x) => (cara >= 2 ? `<circle cx="${x}" cy="58" r="${ojo}" fill="#fff" stroke-width="3"/><circle cx="${x}" cy="58" r="3" fill="${INK}" stroke="none"/>` : `<circle cx="${x}" cy="59" r="${ojo}" fill="${INK}" stroke="none"/>`)).join('');
  const cejas = cara === 0 ? '' : cara === 1 ? '<path d="M44 48h14M72 48h14" fill="none"/>' : '<path d="M42 46l15-6M88 46l-15-6" fill="none"/>';
  const gota = (x: number, y: number) => `<path d="M${x} ${y}q9 12 0 18-9-6 0-18z" fill="#7cc4e8" stroke-width="3"/>`;
  const sudor = cara === 0 ? '' : gota(98, 50) + (cara > 1 ? gota(30, 44) + gota(108, 24) : '') + (cara > 2 ? gota(18, 18) : '');
  const gorra = cara === 3 ? `<g transform="rotate(-20 65 20) translate(-8 -14)"><path d="M34 34q2-26 31-26t31 26z" fill="${color}"/><path d="M28 34h74v9H28z" fill="${INK}"/></g><path d="M40 38l-8-12M54 32l-4-14M76 32l5-13M90 38l9-11" fill="none"/>` : `<path d="M34 40q-4-30 31-30t31 30z" fill="${color}"/><path d="M28 38h74v9H28z" fill="${INK}"/><circle cx="65" cy="25" r="6" fill="#f7d046" stroke-width="3"/>`;
  const brazos = cara === 3 ? '<path d="M30 122L6 84M100 122l24-38" stroke-width="16" stroke="#274b73" fill="none"/><circle cx="6" cy="80" r="9" fill="#f4c79a"/><circle cx="124" cy="80" r="9" fill="#f4c79a"/>' : cara === 2 ? '<path d="M30 122Q6 100 32 76M100 122q24-22-2-46" stroke-width="15" stroke="#274b73" fill="none"/>' : '<path d="M30 120q-14 22-6 40M100 120q14 22 6 40" stroke-width="15" stroke="#274b73" fill="none"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="200" viewBox="-12 -14 154 206"><g ${linea}>${brazos}<path d="M46 150v34M84 150v34" stroke-width="15" stroke="#1f2f45"/><path d="M28 164v-42q0-22 37-22t37 22v42z" fill="#274b73"/><path d="M56 101l9 12 9-12" fill="#fff8e7"/><path d="M65 113l-6 22 6 9 6-9z" fill="${color}"/><circle cx="65" cy="62" r="32" fill="#f4c79a"/>${gorra}${ojos}${cejas}${boca}${sudor}</g></svg>`;
}

const COLA = ['#c0392b', '#2f6fb3', '#d9a441', '#4f8f5b', '#8e4aa0', '#e07a3a'];
/** Un avión de perfil. `llega`: mira hacia la izquierda. */
export function avion(sitio: number, llega: boolean): string {
  const c = COLA[sitio % COLA.length];
  const v = [52, 66, 80, 94].map((x) => `<circle cx="${x}" cy="34" r="4" fill="#8fcbe8" stroke-width="2.500"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="70" viewBox="0 0 150 70"><g ${llega ? 'transform="translate(150 0) scale(-1 1)" ' : ''}stroke="${INK}" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round"><path d="M14 30L6 6h16l16 20z" fill="${c}"/><path d="M12 32q2-10 16-10h84q28 2 32 16-4 14-34 14H40Q16 50 12 32z" fill="#fff"/><path d="M16 42q40 6 124-2-6 12-30 12H40Q22 52 16 42z" fill="${c}"/><path d="M118 25l16 6h-20z" fill="#8fcbe8"/>${v}<path d="M60 44L44 66h18l26-20z" fill="#dfe4e6"/></g></svg>`;
}

/** Una persona pequeña, sentada o de pie, con más o menos cara de pocos amigos. */
function gente(x: number, y: number, ropa: string, humor: number, pelo = '#6b4326', k = 1): string {
  const boca = humor === 0 ? '<path d="M-7 5q7 6 14 0" fill="none"/>' : humor === 1 ? '<path d="M-6 7h12" fill="none"/>' : '<path d="M-7 9q7-7 14 0" fill="none"/>';
  return `<g transform="translate(${x} ${y}) scale(${k})" ${linea.replace('"4"', '"3"')}><path d="M-19 54V32q0-14 19-14t19 14v22z" fill="${ropa}"/><circle r="17" fill="#f4c79a"/><path d="M-17-3Q-15-21 0-20T17-3Q8-12 0-11T-17-3z" fill="${pelo}"/><circle cx="-6" cy="-1" r="1.600" fill="${INK}"/><circle cx="6" cy="-1" r="1.600" fill="${INK}"/>${boca}</g>`;
}
const bulto = (x: number, y: number, w: number, h: number, f: string) => `<g ${linea.replace('"4"', '"3"')}><path d="M${x + w * 0.35} ${y}v-8h${w * 0.3}v8" fill="none"/>${rect(x, y, w, h, f, 5)}</g>`;

/** La sala de espera, de 0 (de pie y sonriendo) a 4 (campamento con paella y alcalde). */
export function sala(n: number): string {
  const L = linea.replace('"4"', '"3"');
  let s = '';
  if (n === 0) {
    s += bulto(8, 196, 34, 40, '#c0392b') + gente(70, 182, '#3f7fbf', 0) + gente(124, 186, '#d9a441', 0, '#2b211b') + bulto(150, 200, 40, 36, '#4f8f5b') + gente(220, 180, '#8e4aa0', 0, '#b9b2a6') + gente(272, 190, '#e07a3a', 0, '#8a4a2b', 0.8) + bulto(296, 206, 30, 30, '#2f6fb3');
  } else if (n === 1) {
    s += bulto(22, 200, 60, 36, '#c0392b') + gente(52, 156, '#3f7fbf', 1) + bulto(104, 206, 60, 30, '#4f8f5b') + gente(134, 162, '#d9a441', 1, '#2b211b') + bulto(190, 200, 60, 36, '#2f6fb3') + gente(220, 156, '#8e4aa0', 1, '#b9b2a6') + gente(290, 190, '#e07a3a', 1, '#8a4a2b', 0.8);
  } else if (n === 2) {
    s += gente(66, 150, '#3f7fbf', 1) + gente(260, 150, '#8e4aa0', 1, '#b9b2a6') + gente(164, 128, '#d9a441', 0, '#2b211b') + `<g ${L}><path d="M84 176q80-20 160 0l12 62H72z" fill="#a8324a"/><ellipse cx="164" cy="176" rx="82" ry="16" fill="#fff8e7"/><path d="M128 170l14-4 3 9-14 4zM160 172h15v10h-15zM196 167l14 4-3 9-14-4z" fill="#fff"/></g>` + bulto(292, 206, 36, 30, '#2f6fb3');
  } else if (n === 3) {
    s += `<g ${L}><path d="M8 62q90 30 186 6" fill="none"/><path d="M30 70h26l4 34H26z" fill="#e0453a"/><path d="M78 76h30v10h-10v26H88V86H78z" fill="#bfe3f2"/><path d="M132 74h34v44h-34z" fill="#fff8e7"/><path d="M190 238L262 120l66 118z" fill="#4f8f5b"/><path d="M262 120l-20 118h38z" fill="#2f5f3c"/></g>` + gente(262, 206, '#d9a441', 0, '#2b211b', 0.7) + gente(60, 184, '#3f7fbf', 2) + gente(128, 184, '#8e4aa0', 2, '#b9b2a6');
  } else {
    s += `<g ${L}><path d="M206 238L268 130l60 108z" fill="#4f8f5b"/></g>` + gente(48, 184, '#3f7fbf', 2) + gente(168, 116, '#7d1f26', 0, '#b9b2a6') + `<g ${L}><path d="M152 138l32 26-8 8-30-26z" fill="#f7d046"/><path d="M150 100q0-24 18-24t18 24z" fill="${INK}"/><path d="M142 100h52" fill="none"/></g>`;
    s += `<g ${L}><path d="M92 226l-10 12M172 226l10 12M132 230v8" fill="none"/><path d="M108 236q6-22 12-8 8-20 14-2 10-16 14 8z" fill="#e8953a"/><ellipse cx="132" cy="210" rx="62" ry="17" fill="${INK}"/><ellipse cx="132" cy="206" rx="54" ry="12" fill="#f0b93a"/><path d="M106 204h9M126 210h9M148 203h9M132 200h6" stroke="#c0392b" fill="none"/></g>` + gente(286, 194, '#e07a3a', 2, '#8a4a2b', 0.8);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="336" height="250" viewBox="0 0 336 250">${s}</svg>`;
}

/** Cara de la barra de paciencia. */
export function humorSvg(n: number): string {
  const c = ['#f7d046', '#f2b13a', '#ec8a3c', '#e0453a'][n];
  const boca = ['<path d="M20 38q12 12 24 0" fill="none"/>', '<path d="M22 42h20" fill="none"/>', '<path d="M20 46q12-12 24 0" fill="none"/>', '<ellipse cx="32" cy="43" rx="10" ry="8" fill="#7d1f26"/>'][n];
  const ceja = n < 2 ? '' : '<path d="M16 18l11 5M48 18l-11 5" fill="none"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><g ${linea}><circle cx="32" cy="32" r="27" fill="${c}"/><circle cx="23" cy="28" r="2.500" fill="${INK}" stroke-width="2"/><circle cx="41" cy="28" r="2.500" fill="${INK}" stroke-width="2"/>${boca}${ceja}</g></svg>`;
}

/** Portada: la torre, un avión que se escapa y una maleta corriendo detrás. */
export function portada(): string {
  return `<rect width="300" height="260" fill="#8fcbe8"/><path d="M0 176q60-40 130-10 80-44 170 0v94H0z" fill="#8fb25e"/><path d="M0 210h300v50H0z" fill="#4c5158"/><path d="M10 236h290" stroke="#fff" stroke-width="5" stroke-dasharray="30 20"/>
<g ${linea}><path d="M36 110h40l10 104H26z" fill="#e6d8b8"/><path d="M12 62h88l-10 50H22z" fill="#cfe9f3"/><path d="M4 62h104L92 42H20z" fill="#b33a2e"/><path d="M56 42V22" fill="none"/></g>
<g transform="translate(118 34) rotate(-14 80 40) scale(1.150)">${avion(0, false).replace(/<\/?svg[^>]*>/g, '')}</g>
<g transform="translate(60 128) scale(.8)">${trabajador('#f2be22', 3).replace(/<\/?svg[^>]*>/g, '').replace(/<path d="M46 150[^>]*>/, '')}</g>
<g transform="translate(190 158) rotate(-10)">${icono('maleta', 0, 0, 80)}</g>`;
}
