/**
 * Objetos y papeles de la aventura, dibujados aquí. Si en `img/` hay una imagen con el mismo nombre
 * (`img/<clave>.webp`), manda ella: así se cambia un dibujo sin tocar el código.
 */
import { svgUrl } from '../../ui/bake';
import { busto, caraSvg, cerezas } from './caras';
import { signo } from './letras';
import type { Gesto, Quien } from './tipos';

const T = '#2b211b';
const L = `stroke="${T}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
/** Aclara (o, con `k` negativo, oscurece) un color. */
const tono = (c: string, k: number): string =>
  `#${[1, 3, 5]
    .map((i) => {
      const v = parseInt(c.slice(i, i + 2), 16);
      return Math.round(k > 0 ? v + k * (255 - v) : v * (1 + k)).toString(16).padStart(2, '0');
    })
    .join('')}`;
/** Cada color liso se vuelve luz arriba y sombra abajo, para que no desentone al lado de las pinturas. */
const luz = (x: string): string => {
  const cs = [...new Set([...x.matchAll(/fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]))].filter((c) => c !== T);
  return `<defs>${cs.map((c) => `<linearGradient id="l${c.slice(1)}" x1=".2" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="${tono(c, 0.2)}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${tono(c, parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) + parseInt(c.slice(5), 16) > 600 ? -0.1 : -0.24)}"/></linearGradient>`).join('')}</defs>${x.replace(/fill="#([0-9a-f]{6})"/g, (m, c) => (`#${c}` === T ? m : `fill="url(#l${c})"`))}`;
};
const svg = (w: number, h: number, x: string) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg" font-family="Georgia, serif">${luz(x)}</svg>`;
const texto = (x: number, y: number, t: string, s = 34, mas = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="${T}" ${mas}>${t}</text>`;
const signos = (ls: string, x: number, y: number, s: number, paso = s + 10, letra = true) =>
  [...ls].map((l, i) => `<svg x="${x + i * paso}" y="${y}" width="${s}" height="${s}" viewBox="0 0 100 100">${signo(l).replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/^/, `<g fill="none" stroke="${T}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">`)}</g></svg>${letra ? texto(x + i * paso + s / 2, y + s + 40, l, 44, 'text-anchor="middle" font-weight="700"') : ''}`).join('');
/** Un papel con su título y unos renglones. */
const papel = (titulo: string, filas: string[], color = '#f6ecd2', mas = '') =>
  svg(900, 620, `<path d="M40 30l820-10 20 580-850 6Z" fill="#a8946a"/><path d="M34 22l820-6 14 572-838 10Z" fill="${color}" ${L}/>${texto(90, 110, titulo, 54, 'font-weight="700"')}<path d="M90 136H810" stroke="#7a2e2e" stroke-width="5"/>${filas.map((f, i) => texto(90, 206 + i * 70, f, 44)).join('')}${mas}`);

/** La abuela de las fotos: siempre la misma, con el mismo gesto. Lienzo de 600 × 800. */
const amparoFoto = `
  <path d="M170 800c-10-150 10-330 70-400 40-20 90-20 130 0 70 60 90 260 80 400Z" fill="#5f7fa3" ${L}/>
  <path d="M214 800l16-300h150l24 300Z" fill="#fff8e7" ${L}/>${cerezas(270, 560, 1.1)}${cerezas(342, 600, 1.1)}${cerezas(282, 690, 1.1)}${cerezas(356, 726, 1.1)}
  <path d="M196 430c-50 60-60 140-20 190" fill="none" stroke="#5f7fa3" stroke-width="44" stroke-linecap="round"/><path d="M174 430c-46 70-46 140-14 200M222 446c-30 50-34 120-24 160" fill="none" ${L}/>
  <path d="M396 420c60 20 70 70 62 130" fill="none" stroke="#5f7fa3" stroke-width="46" stroke-linecap="round"/><path d="M390 396c80 14 98 76 92 150M396 446c36 10 42 50 40 100" fill="none" ${L}/>
  <path d="M414 520q42-54 78 4" fill="none" stroke="${T}" stroke-width="8"/><path d="M394 524h120l-8 84H404Z" fill="#7a2e2e" ${L}/><circle cx="454" cy="540" r="8" fill="#d9a441"/><circle cx="458" cy="520" r="18" fill="#eebf95" ${L}/>
  <path d="M268 330v70h64v-70" fill="#eebf95" ${L}/><circle cx="386" cy="150" r="42" fill="#f6f2e8" ${L}/>
  <path d="M212 236c0-94 170-94 170 0v40c0 104-170 104-170 0Z" fill="#eebf95" ${L}/><path d="M204 250c-18-130 206-130 186 0-20-44-52-62-88-62-38 0-76 14-98 62Z" fill="#f6f2e8" ${L}/>
  <circle cx="264" cy="256" r="9" fill="${T}"/><circle cx="332" cy="256" r="9" fill="${T}"/><path d="M298 258c-14 24-14 34 0 34s14-10 0-34Z" fill="#e0a87c" stroke="${T}" stroke-width="4"/><path d="M260 312q38 34 76 0" fill="none" ${L}/><circle cx="238" cy="292" r="12" fill="#e79a86" opacity=".7"/><circle cx="358" cy="292" r="12" fill="#e79a86" opacity=".7"/>
  <g transform="translate(398 374)"><ellipse rx="15" ry="10" fill="${T}"/><ellipse cx="-6" cy="-10" rx="9" ry="5" fill="#dfeaf0" stroke="${T}" stroke-width="2.5" transform="rotate(-25)"/><ellipse cx="8" cy="-10" rx="9" ry="5" fill="#dfeaf0" stroke="${T}" stroke-width="2.5" transform="rotate(25)"/><path d="M-10 8l-5 8M0 10v8M10 8l5 8" stroke="${T}" stroke-width="3"/><circle cx="16" cy="-1" r="5" fill="#7a2e2e"/></g>`;
const foto = (pie: string, paisaje: string) => svg(600, 800, `<rect width="600" height="800" fill="#fbf4e2"/><g>${paisaje}</g>${amparoFoto}<path d="M0 0H600V800H0ZM24 24V700H576V24Z" fill="#fbf4e2" fill-rule="evenodd"/><rect x="24" y="24" width="552" height="676" fill="none" ${L}/>${texto(300, 764, pie, 44, 'text-anchor="middle" font-style="italic"')}<rect x="2" y="2" width="596" height="796" fill="none" stroke="#a8946a" stroke-width="4"/>`);

/** El retrato que baja delante del mantel. Lienzo de 360 × 500, con el moño arriba a la derecha. */
const retrato = (lazo: boolean) => `<rect width="360" height="500" fill="#d8b98a" ${L}/><path d="M60 500c0-150 50-230 130-240 90 0 130 90 130 240Z" fill="#5f7fa3" ${L}/><path d="M112 500l24-190h120l20 190Z" fill="#fff8e7" ${L}/>${cerezas(170, 380, 1)}${cerezas(226, 420, 1)}
  <path d="M170 222v50h50v-50" fill="#eebf95" ${L}/><circle cx="300" cy="62" r="44" fill="#f6f2e8" ${L}/><path d="M124 150c4-84 140-80 138 0v30c-4 84-138 84-138 0Z" fill="#eebf95" ${L}/><path d="M116 164C100 50 284 44 268 150c-22-34-48-48-76-46-32 2-60 22-76 60Z" fill="#f6f2e8" ${L}/>
  <circle cx="172" cy="162" r="7" fill="${T}"/><circle cx="224" cy="160" r="7" fill="${T}"/><path d="M200 164c-10 16-10 24 0 24s10-8 0-24Z" fill="#e0a87c" stroke="${T}" stroke-width="3"/><path d="M168 206q32 24 60-4" fill="none" ${L}/>
  ${lazo ? `<ellipse cx="302" cy="58" rx="26" ry="19" fill="#8d9b86" stroke="${T}" stroke-width="3"/><path d="M280 50q14 2 22 10 8-10 24-10-8 6-10 12 6 4 10 12-12-2-20-8-4 8-14 10 2-8 6-14-10-4-18-12Z" fill="#46586b" stroke="${T}" stroke-width="2"/>` : ''}`;

const golondrina = `<path d="M150 150q90 10 150 74 50-70 170-84-60 40-74 84 50 30 74 92-90-14-150-66-20 66-96 88 10-60 40-108-70-30-114-80Z" fill="#46586b" ${L}/><circle cx="318" cy="240" r="7" fill="#fff8e7"/>`;
const SALON = (x: string) => svg(1920, 1080, x);
/** El reloj de cuco, que cuelga entre la ventana y el expositor. */
const cuco = (abierto: boolean) => `<g transform="translate(884 220)"><path d="M0-96L-82-30V84H82V-30Z" fill="#7a5130" ${L}/><path d="M0-112L-100-30h24L0-88 76-30h24Z" fill="#5a3a20" ${L}/><circle cy="34" r="38" fill="#fff8e7" ${L}/><path d="M0 34V10M0 34l16 10" ${L}/><path d="M-30 84v34M30 84v50" stroke="${T}" stroke-width="4"/><path d="M-38 116h16l-4 20h-8ZM22 132h16l-4 20h-8Z" fill="#5a3a20" ${L}/>${abierto ? `<rect x="-20" y="-58" width="40" height="38" fill="${T}" ${L}/><circle cy="-38" r="13" fill="#8fb4c9" stroke="#f3e9d2" stroke-width="4"/><path d="M20-58l22 8v34l-22 4Z" fill="#a8703c" ${L}/>` : `<rect x="-20" y="-58" width="40" height="38" fill="#a8703c" ${L}/><circle cx="12" cy="-38" r="3" fill="${T}"/>`}</g>`;
const poste = (x: number, caido = false) => (caido ? `<g transform="translate(${x} 838) rotate(68)"><path d="M0-190V0" stroke="#d9a441" stroke-width="12"/><circle cy="-196" r="13" fill="#d9a441" ${L}/><ellipse rx="34" ry="11" fill="#b98a2e" ${L}/></g>` : `<g transform="translate(${x} 850)"><path d="M0-190V0" stroke="${T}" stroke-width="18"/><path d="M0-190V0" stroke="#d9a441" stroke-width="10"/><circle cy="-196" r="13" fill="#d9a441" ${L}/><ellipse cy="2" rx="36" ry="11" fill="#b98a2e" ${L}/></g>`);
const cordon = (entero: boolean) => `<path d="M1040 662q130 90 280 0" fill="none" stroke="${T}" stroke-width="22"/><path d="M1040 662q130 90 280 0" fill="none" stroke="#8e1c24" stroke-width="14"/>${entero ? `<path d="M1320 662q150 90 270 0" fill="none" stroke="${T}" stroke-width="22"/><path d="M1320 662q150 90 270 0" fill="none" stroke="#8e1c24" stroke-width="14"/>` : ''}${poste(1040)}${poste(1320)}${poste(1590, !entero)}`;

const maleta = `<rect x="60" y="150" width="780" height="380" rx="40" fill="#8a5a32" ${L}/>`;
export const ARTE: Record<string, () => string> = {
  foto1: () => foto('En el muelle', `<rect width="600" height="800" fill="#a9cfe0"/><path d="M0 420H600V800H0Z" fill="#3f7f96"/><path d="M20 400h210l-30 70H60Z" fill="#7a2e2e" ${L}/><path d="M70 400v-70h110v70M100 330v-60h34v60" fill="#fff8e7" ${L}/><path d="M0 560H600V800H0Z" fill="#a37b50"/><path d="M0 620H600M0 690H600" ${L}/><circle cx="500" cy="110" r="42" fill="#f7d046"/>`),
  foto2: () => foto('Junto al avión', `<rect width="600" height="800" fill="#f1c98f"/><path d="M0 520H600V800H0Z" fill="#8f8a80"/><path d="M-20 250Q200 210 640 280V400Q200 420-20 380Z" fill="#fff8e7" ${L}/><path d="M-20 330Q200 330 640 350" stroke="#7a2e2e" stroke-width="14" fill="none"/><path d="M40 260L20 110h70l60 140Z" fill="#7a2e2e" ${L}/><circle cx="120" cy="296" r="15" fill="#8fb4c9" ${L}/><circle cx="180" cy="294" r="15" fill="#8fb4c9" ${L}/><circle cx="520" cy="306" r="15" fill="#8fb4c9" ${L}/>`),
  foto3: () => foto('Hotel Mirador', `<rect width="600" height="800" fill="#ead3a4"/><path d="M40 420V200a75 75 0 0 1 150 0V420Z" fill="#6f9a8a" ${L}/><path d="M430 420V200a70 70 0 0 1 140 0V420Z" fill="#6f9a8a" ${L}/><path d="M0 560H600V800H0Z" fill="#b5694a"/><path d="M40 560h140l-20-80H60Z" fill="#d8c39a" ${L}/><path d="M110 480V410M110 420q-40-20-46 24M110 420q40-20 46 24" fill="none" stroke="#5f9bb3" stroke-width="9" stroke-linecap="round"/><path d="M0 640H600M0 720H600M100 560v240M480 560v240" stroke="#8f4a30" stroke-width="4"/>`),
  grupo: () => svg(1200, 675, `<rect width="1200" height="675" fill="#d2a67c"/><path d="M0 520H1200V675H0Z" fill="#a85c3e"/>
    <path d="M0 470V390H330V520H0Z" fill="#4f7f80" ${L}/><path d="M0 390H346" ${L}/><path d="M226 392l8 44h56l8-44Z" fill="#c4683c" ${L}/><path d="M262 392q-26-30-30-34M262 392q4-30 0-44M262 392q24-24 34-30" stroke="#4d7a3a" stroke-width="8" fill="none"/><g fill="#d22f27" ${L}><circle cx="230" cy="356" r="14"/><circle cx="262" cy="344" r="15"/><circle cx="294" cy="358" r="14"/></g>
    <path d="M1096 0h104v520h-84Q1090 300 1096 0Z" fill="#fff3dc" ${L}/><path d="M1130 0q-10 260 6 520M1168 0q-6 260 4 520" stroke="#d8c39a" stroke-width="5" fill="none"/><circle cx="1122" cy="396" r="19" fill="none" stroke="${T}" stroke-width="13"/><circle cx="1122" cy="396" r="19" fill="none" stroke="#d9a441" stroke-width="7"/>
    <rect x="412" y="34" width="420" height="40" rx="18" fill="#7a4a28" ${L}/><rect x="424" y="60" width="26" height="560" fill="#7a4a28" ${L}/><rect x="794" y="60" width="26" height="560" fill="#7a4a28" ${L}/><rect x="412" y="560" width="420" height="40" rx="18" fill="#7a4a28" ${L}/>
    <svg x="450" y="62" width="344" height="498" viewBox="0 0 360 500" preserveAspectRatio="none">${retrato(true)}</svg>
    <svg x="300" y="300" width="200" height="375" viewBox="0 0 200 250" preserveAspectRatio="xMidYMin meet">${busto('remedios')}</svg><rect x="300" y="548" width="200" height="127" fill="#7a2e2e"/>
    <svg x="96" y="400" width="222" height="278" viewBox="0 0 200 250">${busto('anselmo', true)}</svg>
    <svg x="762" y="236" width="220" height="275" viewBox="0 0 200 250">${busto('modesto')}</svg><path d="M778 510h190l14 170H764Z" fill="#efe3c4" ${L}/>
    <svg x="914" y="256" width="212" height="265" viewBox="0 0 200 250">${busto('lola')}</svg><path d="M930 520h180l10 160H920Z" fill="#2f5d8a" ${L}/>
    <rect x="3" y="3" width="1194" height="669" fill="none" stroke="#fbf4e2" stroke-width="18"/>`),
  lupa: () => svg(900, 620, `<rect width="900" height="620" fill="#cbbfa8"/><circle cx="450" cy="310" r="286" fill="#f6f2e8" stroke="#8a5a1c" stroke-width="26"/><ellipse cx="450" cy="310" rx="214" ry="160" fill="#8d9b86" ${L}/><g transform="translate(140 66)">${golondrina}</g><g stroke="#fff8e7" stroke-width="13" stroke-linecap="round"><path d="M322 420l24 34M372 440l6 44M430 438l-16 34"/></g><rect x="190" y="540" width="520" height="70" rx="14" fill="#fff8e7" ${L}/>${texto(450, 590, 'Tres puntadas torcidas', 44, 'text-anchor="middle" font-weight="700"')}`),
  remiendo: () => svg(900, 620, `<rect width="900" height="620" fill="#e8dcc0"/><g ${L}><rect x="40" y="40" width="270" height="260" fill="#d9a441"/><rect x="310" y="40" width="270" height="260" fill="#2f4a3a"/><rect x="580" y="40" width="280" height="260" fill="#8e1c24"/><rect x="40" y="300" width="270" height="270" fill="#46586b"/><rect x="310" y="300" width="270" height="270" fill="#f3e9d2"/><rect x="580" y="300" width="280" height="270" fill="#8d9b86"/></g><g transform="translate(520 292) scale(.62)">${golondrina}</g><g stroke="#fff8e7" stroke-width="9" stroke-linecap="round"><path d="M640 520l16 24M684 528l4 30M728 526l-12 24"/></g>`),
  mantel: () => svg(1040, 620, `<rect width="1040" height="620" rx="8" fill="#7a2e2e" ${L}/>${Array.from({ length: 52 }, (_, i) => `<rect x="${20 + (i % 13) * 77}" y="${22 + Math.floor(i / 13) * 145}" width="74" height="140" fill="${['#d9a441', '#2f4a3a', '#f3e9d2', '#8e1c24', '#46586b', '#c4683c', '#8d9b86'][(i * 5 + Math.floor(i / 13) * 3) % 7]}" stroke="${T}" stroke-width="3"/><circle cx="${57 + (i % 13) * 77}" cy="${92 + Math.floor(i / 13) * 145}" r="${10 + ((i * 7) % 4) * 5}" fill="none" stroke="${['#2b211b', '#f3e9d2', '#7a2e2e', '#f3e9d2', '#f3e9d2', '#2b211b', '#2b211b'][(i * 5 + Math.floor(i / 13) * 3) % 7]}" stroke-width="5" stroke-dasharray="9 7"/>`).join('')}`),
  ficha: () => svg(900, 520, `<rect x="60" y="80" width="780" height="380" rx="56" fill="#b9a67c"/><rect x="60" y="62" width="780" height="380" rx="56" fill="#fff8e7" ${L}/><path d="M450 96V408" ${L}/>${[[150, 140], [150, 252], [150, 364], [360, 140], [360, 252], [360, 364]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="32" fill="${T}"/>`).join('')}<circle cx="255" cy="252" r="34" fill="#a9cfe0" ${L}/>${[[540, 140], [645, 252], [750, 364]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="32" fill="${T}"/>`).join('')}`),
  carta: () => papel('Para quien abra este cajón', ['Si leéis esto, es que Anselmo', 'ha vuelto a perder las llaves.', '', 'Aquí cabe uno más.', 'Arrima la silla.'], '#f6ecd2', `${texto(560, 540, 'Amparo', 56, 'font-style="italic"')}${cerezas(780, 520, 2)}`),
  nota: () => papel('Para abrir sin llave', ['Busca lo que yo miraba', 'desde mi silla.', '', 'He pegado una ficha', 'detrás de cada cosa.'], '#f6ecd2', cerezas(780, 520, 2)),
  nota1: () => papel('A la atención de la familia', ['Les agradecería que no', 'abriesen el estuche', 'durante el viaje.', '', 'Atentamente,', '(sin firma)'], '#fbf7ec', `<path d="M660 470h150" stroke="#8e1c24" stroke-width="16"/>`),
  nota2: () => papel('Aviso de cortesía', ['El autobús de las nueve', 'es incómodo.', 'Les ruego que desistan.', '', 'Atentamente,', '(sin firma)'], '#fbf7ec', `<path d="M660 470h150" stroke="#8e1c24" stroke-width="16"/>`),
  billete: () => papel('Billete de avión', ['Viajera: Amparo', 'Destino: Puerto Azafrán', 'Asiento: ventanilla', '', 'Válido por una vuelta al mundo'], '#dfe8df'),
  resguardo: () => papel('Resguardo del estuche', ['Precinto: intacto', 'Señas: una muesca a la izquierda', 'Anotado por: Puri'], '#e6eef2', signos('LNOTZ', 90, 420, 90, 140)),
  registro: () => papel('Registro del Hotel Mirador', ['Huésped: Amparo', 'Noches: siete', 'Cama: sin deshacer', 'Toallas usadas: ninguna', 'Grosor del equipaje: 2 cm']),
  ruta: () => papel('Línea de los Faroles', ['Salida: Puerto Azafrán, a las nueve', 'Parada única: Las Tres Sombras', 'Final: estafeta del desierto', '', 'Preguntar por la cochera.'], '#f1dfb8'),
  mapa1: () => svg(900, 620, `<path d="M60 40H640l-30 90 40 90-46 90 40 100-40 90 30 80H60Z" fill="#e9d4a2" ${L}/><path d="M120 200q140-90 260 20t250-30M150 420q160 70 300-30" fill="none" stroke="#7a2e2e" stroke-width="7" stroke-dasharray="20 14"/><circle cx="160" cy="200" r="20" fill="#7a2e2e"/>${signos('ADEHI', 110, 456, 66, 98)}`),
  mapa2: () => svg(900, 620, `<path d="M640 40h200v540H640l-30-80 40-90-40-100 46-90-40-90Z" fill="#e9d4a2" ${L}/><path d="M660 160q80 60 140 20" fill="none" stroke="#7a2e2e" stroke-width="7" stroke-dasharray="20 14"/><path d="M730 330l14 30 32 4-24 22 6 32-28-16-28 16 6-32-24-22 32-4Z" fill="#d9a441" ${L}/>`),
  mapa: () => svg(900, 620, `<rect x="40" y="40" width="820" height="540" fill="#e9d4a2" ${L}/><circle cx="450" cy="310" r="220" fill="none" stroke="#7a2e2e" stroke-width="7" stroke-dasharray="20 14"/><circle cx="450" cy="310" r="80" fill="#d9a441" ${L}/>${[[240, 130], [660, 130], [240, 490], [660, 490]].map(([x, y]) => `<rect x="${x - 26}" y="${y - 26}" width="52" height="52" fill="#7a4a28" ${L}/>`).join('')}${texto(450, 322, 'Brasero', 44, 'text-anchor="middle" font-weight="700"')}`),
  faldas: () => svg(900, 560, `<path d="M90 90Q450 20 810 90L880 460q-430 90-860 0Z" fill="#a83a2a" ${L}/><path d="M220 66L190 484M360 48L340 506M520 46l20 462M680 62l40 424" stroke="#7a2418" stroke-width="7" fill="none"/><path d="M20 460q430 90 860 0v36q-430 94-860 0Z" fill="#f3e9d2" ${L}/><path d="M600 500q36-44 86-8" fill="#f3e9d2" ${L}/><path d="M620 520l10-10M664 516l10-10" ${L}/>`),
  cajon: () => svg(900, 520, `<ellipse cx="450" cy="120" rx="420" ry="80" fill="#a86a36" ${L}/><path d="M120 170h660v250H120Z" fill="#7a4a28" ${L}/><rect x="180" y="200" width="540" height="180" rx="8" fill="#8f5a30" ${L}/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${212 + i * 82}" y="254" width="70" height="38" rx="6" fill="${[0, 3, 5].includes(i) ? '#fff8e7' : '#4a2c18'}" ${L}/>`).join('')}<circle cx="450" cy="344" r="16" fill="#d9a441" ${L}/>`),
  manivela: () => svg(1000, 620, `<rect width="1000" height="620" fill="#c79a70"/><rect x="60" y="360" width="700" height="170" rx="40" fill="#7a4a28" ${L}/><rect x="180" y="396" width="440" height="98" rx="14" fill="${T}"/><rect x="192" y="406" width="416" height="78" fill="#d8b98a"/><path d="M230 406l-24 78M300 406l-24 78M370 406l-24 78M440 406l-24 78M510 406l-24 78M580 406l-24 78" stroke="#7a4a28" stroke-width="8"/><circle cx="800" cy="440" r="44" fill="#d9a441" ${L}/><path d="M800 440L880 250" stroke="${T}" stroke-width="34" stroke-linecap="round"/><path d="M800 440L880 250" stroke="#d9a441" stroke-width="22" stroke-linecap="round"/><rect x="850" y="180" width="60" height="96" rx="24" fill="#7a4a28" ${L}/><path d="M700 60q90 40 140 120 16-26 46-20 60 14 52 74-14 50-62 44-50 0-70-40-80-30-150-60Z" fill="#eebf95" ${L}/><path d="M620 20l110 40-40 130-110-40Z" fill="#c98f4e" ${L}/>`),
  estuche: () => svg(1000, 520, `<rect x="60" y="160" width="880" height="200" rx="96" fill="#5a3a20" ${L}/><rect x="60" y="160" width="150" height="200" rx="60" fill="#d9a441" ${L}/><rect x="790" y="160" width="150" height="200" rx="60" fill="#d9a441" ${L}/><path d="M360 150q140-90 280 0" fill="none" stroke="${T}" stroke-width="22"/><path d="M470 160h64v200h-64Z" fill="#8e1c24" ${L}/><circle cx="502" cy="262" r="46" fill="#b3261e" ${L}/><path d="M458 246l14 8" stroke="#f3e9d2" stroke-width="8"/>${cerezas(502, 262, 1.4)}`),
  sabana: () => svg(1000, 600, `<path d="M80 120q420-90 840 0l40 360q-460 100-920 0Z" fill="#fbfaf4" ${L}/><path d="M80 120q-40 30 0 60M920 120q40 30 0 60M40 480q50-10 60-50M960 480q-50-10-60-50" fill="none" ${L}/><path d="M260 110l-30 400M500 90v430M740 110l30 400M100 300q400-50 800 0" stroke="#d5d0c0" stroke-width="6" fill="none"/><g transform="translate(590 340) rotate(-5)"><rect width="300" height="136" fill="#f7d046" ${L}/>${texto(150, 56, 'Teo Bobinas', 48, 'text-anchor="middle" font-weight="700"')}${texto(150, 112, '90 cm', 48, 'text-anchor="middle"')}</g>`),
  sobre: () => svg(900, 560, `<rect x="70" y="70" width="760" height="420" fill="#e9d4a2" ${L}/><path d="M70 70L450 320 830 70" fill="none" ${L}/><circle cx="450" cy="300" r="66" fill="#8e1c24" ${L}/>${cerezas(450, 302, 1.8)}<rect x="90" y="400" width="220" height="70" fill="#2f4a3a" ${L}/><path d="M100 435h200" stroke="#d9a441" stroke-width="12" stroke-dasharray="18 12"/>${texto(420, 456, 'Muestra de la orla', 44)}`),
  llave: () => svg(900, 420, `<g ${L} fill="#d9a441"><path d="M330 184H760v50h-40v70h-44v-70h-40v46h-44v-46H330Z"/><circle cx="230" cy="210" r="120"/></g><circle cx="230" cy="210" r="58" fill="#f3e9d2" ${L}/>`),
  llaves: () => svg(900, 460, `<g ${L} fill="#d9a441"><path d="M320 114h380v40h-36v52h-38v-52h-34v36h-38v-36H320ZM360 304h380v40h-36v52h-38v-52h-34v36h-38v-36H360Z"/><circle cx="240" cy="134" r="84"/><circle cx="280" cy="324" r="84"/></g><circle cx="240" cy="134" r="38" fill="#f3e9d2" ${L}/><circle cx="280" cy="324" r="38" fill="#f3e9d2" ${L}/><path d="M160 200q-90 60-60 200" fill="none" stroke="#8e1c24" stroke-width="14"/>`),
  placa: () => svg(700, 620, `<rect x="30" y="20" width="640" height="580" rx="16" fill="#8d8672" ${L}/>${['E', 'V', 'A', 'L', 'L'].map((l, i) => `<svg x="${[430, 130, 520, 230, 330][i]}" y="${44 + i * 110}" width="90" height="90" viewBox="0 0 100 100"><g fill="none" stroke="#fff8e7" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${signo(l, '#fff8e7').replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>`).join('')}`),
  expediente: () => papel('Papeles del taller', ['Un expositor, para un socio', 'Salida del expositor: miércoles', 'Doce sábanas de noventa', 'Pasador n.º 8, en mano: jueves', 'Jueves: Teo espera al fontanero']),
  albaran: () => papel('Albarán n.º 8', ['Un pasador de latón', 'Recogido en mano, el jueves', '', 'Recoge: socio n.º 31', '(firma con una floritura)'], '#e6eef2'),
  recogida: () => papel('Recogida del decorado', ['Domingo, a la una', 'Expositor completo', 'Destino: colección particular', '', 'Firmado: M. Galardón'], '#fbf7ec', `<path d="M560 520q60-60 90 0t110-20" fill="none" stroke="#1f3b57" stroke-width="7"/>`),
  socios: () => papel('Registro de socios', ['N.º 7: Amparo, «la Séptima»', 'N.º 12: Remedios', 'N.º 13: Anselmo (perdió el 12)', 'N.º 31: Modesto Galardón', 'N.º 52: sitio libre']),
  archivo: () => papel('Archivo de la Orden', ['Plano del expositor', 'Registro de socios', 'Patrón de faldas, con dos ojales', '', 'Y una silla dibujada, vacía.'], '#f6ecd2', cerezas(780, 520, 2)),
  plano: () => svg(1000, 640, `<rect width="1000" height="640" fill="#2f5d8a"/><g fill="none" stroke="#f3e9d2" stroke-width="6" stroke-linejoin="round"><path d="M260 90H740V560H260Z"/><circle cx="330" cy="130" r="46"/><circle cx="330" cy="130" r="16"/><circle cx="670" cy="520" r="46"/><circle cx="670" cy="520" r="16"/><path d="M376 130V470M376 470h40" stroke-dasharray="18 12"/><path d="M380 330l-24 40M380 330l24 40" stroke="#d9a441" stroke-width="9"/><path d="M700 260h130v60H700"/></g><g fill="#f3e9d2" font-size="48">${`<text x="60" y="66">Rodillo escondido</text><text x="530" y="620">Cilindro de abajo</text><text x="700" y="380" fill="#d9a441" font-size="45">Pasador n.º 8</text><text x="410" y="230">La tela sube</text>`}</g>`),
  camara: () => svg(900, 560, `<rect x="110" y="140" width="680" height="350" rx="40" fill="#3a3a3a" ${L}/><rect x="300" y="80" width="250" height="80" rx="16" fill="#5a5a5a" ${L}/><circle cx="450" cy="314" r="140" fill="#1c1c1c" stroke="#d9d2c0" stroke-width="16"/><circle cx="450" cy="314" r="80" fill="#5f8fb0" ${L}/><circle cx="420" cy="284" r="22" fill="#fff" opacity=".7"/><circle cx="700" cy="200" r="16" fill="#b3261e" ${L}/>`),
  telefono: () => svg(900, 560, `<path d="M190 470q0-190 260-190t260 190Z" fill="#7a2e2e" ${L}/><circle cx="450" cy="390" r="72" fill="#f3e9d2" ${L}/><circle cx="450" cy="390" r="24" fill="#d9a441" ${L}/><path d="M130 220q0-120 320-120t320 120v50H620v-70H280v70H130Z" fill="#7a2e2e" ${L}/>`),
  radio: () => svg(900, 560, `<rect x="110" y="110" width="680" height="360" rx="70" fill="#6a3b20" ${L}/><rect x="190" y="160" width="520" height="150" rx="16" fill="#f1d9a0" ${L}/><path d="M230 200H670M230 235H670M230 270H670" stroke="#7a4a28" stroke-width="6"/><path d="M520 170V300" stroke="#b3261e" stroke-width="8"/><circle cx="260" cy="390" r="42" fill="#d9a441" ${L}/><circle cx="640" cy="390" r="42" fill="#d9a441" ${L}/>${cerezas(450, 390, 1.8)}`),
  carton: () => svg(700, 800, `<path d="M140 800C120 560 150 110 250 60c80-40 220 10 210 130 90 90 130 380 110 610Z" fill="#c79a5a" ${L}/><svg x="60" y="20" width="585" height="780" viewBox="0 0 600 800">${amparoFoto}</svg><path d="M140 800C120 560 150 110 250 60" fill="none" stroke="#a87a3c" stroke-width="16"/>`),
  maletin: () => svg(900, 620, `${maleta}<path d="M330 150V90h240v60" fill="none" stroke="${T}" stroke-width="24"/><path d="M220 200h90v70h-90ZM590 200h90v70h-90Z" fill="#d9a441" ${L}/>`),
  'estafeta-caja': () => svg(900, 700, `<path d="M150 180Q450 40 750 180V640H150Z" fill="#b98a3e" ${L}/><rect x="120" y="620" width="660" height="60" rx="14" fill="#7a5a24" ${L}/>${[0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${230 + (i % 4) * 146 + (i > 3 ? 73 : 0)}" cy="${i > 3 ? 390 : 260}" r="50" fill="#e2bd6a" ${L}/><svg x="${230 + (i % 4) * 146 + (i > 3 ? 73 : 0) - 30}" y="${(i > 3 ? 390 : 260) - 30}" width="60" height="60" viewBox="0 0 100 100"><g fill="none" stroke="${T}" stroke-width="8">${signo('LAVEMTR'[i]).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>`).join('')}<rect x="290" y="500" width="320" height="34" rx="12" fill="${T}"/><path d="M750 420h70v-110" fill="none" stroke="${T}" stroke-width="26"/><circle cx="820" cy="296" r="28" fill="#7a2e2e" ${L}/>`),
  'mesa-abajo': () => svg(1920, 1080, `<rect width="1920" height="1080" fill="#3a1d16"/><path d="M0 0H1920L1700 1080H220Z" fill="#5a2a1e"/><ellipse cx="960" cy="170" rx="860" ry="190" fill="#8f5a30" ${L}/><ellipse cx="960" cy="180" rx="560" ry="104" fill="#7a4a28" ${L}/>${[[330, 1], [1510, -1]].map(([x, s]) => `<path d="M${x} 220l${20 * s} 640h80l${20 * s}-640Z" fill="#a86a36" ${L}/>`).join('')}<path d="M380 760H1540v60H380Z" fill="#a86a36" ${L}/><ellipse cx="960" cy="800" rx="270" ry="92" fill="#c9903a" ${L}/><ellipse cx="960" cy="782" rx="200" ry="58" fill="#3a2a20" ${L}/><path d="M860 780q30-30 50 0t50 0 50 0 50 0" fill="none" stroke="#d9642e" stroke-width="16"/><g stroke="#d8a27a" stroke-width="8" opacity=".5"><path d="M160 60l-90 1020M1760 60l90 1020M420 40l-60 220M1500 40l60 220"/></g>`),
  'salon-cordon': () => SALON(`${cuco(false)}${cordon(true)}`),
  'salon-retrato': () => SALON(`${cuco(false)}${cordon(true)}`),
  'salon-antes': () => SALON(`${cuco(false)}${cordon(true)}`),
  'salon-ahora': () => SALON(`${cuco(true)}${cordon(false)}
    <path d="M396 452q80-26 156 0l-6 40-24-12-20 18-22-18-22 18-22-18-20 16Z" fill="#fff8e7" ${L}/>
    <path d="M664 366c40-14 60 26 34 46-28 12-50-14-34-46Z" fill="#4f7a35" stroke="${T}" stroke-width="4"/><path d="M668 402q20-6 32-22" stroke="#2f4f22" stroke-width="4" fill="none"/>
    <path d="M250 246q46 60 88 4" fill="none" stroke="${T}" stroke-width="4"/>${[[262, 262, '#b3261e'], [288, 278, '#d9a441'], [314, 272, '#2f7f78'], [334, 256, '#b3261e']].map(([x, y, c]) => `<path d="M${Number(x) - 12} ${y}h24l-12 34Z" fill="${c}" stroke="${T}" stroke-width="3"/>`).join('')}
    <path d="M552 534h130v14H552Z" fill="${T}"/><path d="M546 546h146v34H546Z" fill="#5c8f90" ${L}/><path d="M600 560q18 14 36 0" fill="#d9a441" ${L}/>
    <path d="M884 676q80-36 158 0 14 22-8 30-70 22-144 0-20-10-6-30Z" fill="#6a4a8a" ${L}/><circle cx="962" cy="684" r="6" fill="#f7d046"/>`),
};
/** Fondos que son el salón con algo encima. */
const SOBRE: Record<string, string> = { 'salon-cordon': 'salon', 'salon-retrato': 'salon-puesto', 'salon-antes': 'salon-puesto', 'salon-ahora': 'salon-puesto' };

const FOTOS = import.meta.glob<string>('./img/*.webp', { eager: true, query: '?url', import: 'default' });
const imagen = (clave: string): string | undefined => FOTOS[`./img/${clave}.webp`];
const hechas = new Map<string, string>();
/** La dirección de un dibujo, venga de donde venga. */
export function img(clave: string): string {
  const f = imagen(clave);
  if (f) return f;
  let u = hechas.get(clave);
  if (!u) {
    u = ARTE[clave] ? svgUrl(ARTE[clave]()) : '';
    hechas.set(clave, u);
  }
  return u;
}
/** Un fondo, por capas: la pintura y, si toca, lo que ha cambiado encima. */
export const capas = (clave: string): string[] => (imagen(clave) ? [img(clave)] : SOBRE[clave] ? [img(SOBRE[clave]), img(clave)] : [img(clave) || img('salon')]);
/** Un personaje de cuerpo entero, con su gesto, si hay pintura; si no, su busto. */
export const persona = (q: Quien, gesto?: Gesto): { url: string; entero: boolean } => {
  const f = (gesto && imagen(`${q}-${gesto}`)) || imagen(q);
  if (f) return { url: f, entero: true };
  const k = `cara:${q}`;
  if (!hechas.has(k)) hechas.set(k, svgUrl(caraSvg(q)));
  return { url: hechas.get(k)!, entero: false };
};
export const hayDibujo = (clave: string): boolean => !!imagen(clave) || clave in ARTE;
