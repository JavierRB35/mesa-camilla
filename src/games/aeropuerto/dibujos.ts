/**
 * Última llamada: los dibujos pequeños de cada mando, mejora y apuro. Salen en los botones del móvil
 * y, a media cuenta atrás, encima del puesto en la tele. Todos en un cuadro de 64 × 64.
 */
const TINTA = '#2b211b';
const R = (x: number, y: number, w: number, h: number, f: string, rx = 4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"/>`;
const C = (x: number, y: number, r: number, f: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const E = (x: number, y: number, a: number, b: number, f: string) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"/>`;
const P = (d: string, f = 'none') => `<path d="${d}" fill="${f}"/>`;
/** Puntos y ojos: tinta, sin borde. */
const O = (...xy: number[]) => {
  let s = '';
  for (let i = 0; i < xy.length; i += 2) s += `<circle cx="${xy[i]}" cy="${xy[i + 1]}" r="2.6" fill="${TINTA}" stroke="none"/>`;
  return s;
};
const T = (x: number, y: number, n: number, t: string, f = TINTA) => `<text x="${x}" y="${y}" font-family="Lora, Georgia, serif" font-weight="700" font-size="${n}" text-anchor="middle" fill="${f}" stroke="none">${t}</text>`;
const cara = (x: number, y: number, r: number, boca: string, f = '#f4c79a') => C(x, y, r, f) + O(x - r * 0.35, y - r * 0.1, x + r * 0.35, y - r * 0.1) + P(boca);
const maleta = (x: number, y: number, w: number, h: number, f: string) => P(`M${x + w * 0.32} ${y}v-6h${w * 0.36}v6`) + R(x, y, w, h, f, 5) + P(`M${x + w * 0.22} ${y}v${h}M${x + w * 0.78} ${y}v${h}`);

const D: Record<string, string> = {
  // Los de los vuelos
  mostrador: R(8, 36, 48, 20, '#c98b4e') + P('M4 36h56') + cara(32, 20, 11, 'M27 24q5 4 10 0') + R(12, 26, 10, 10, '#fff8e7', 2),
  cola: C(14, 24, 7, '#f4c79a') + P('M6 50v-10q8-12 16 0v10z', '#3f7fbf') + C(32, 24, 7, '#e0a875') + P('M24 50v-10q8-12 16 0v10z', '#d9a441') + C(50, 24, 7, '#f4c79a') + P('M42 50v-10q8-12 16 0v10z', '#c0392b') + P('M4 56h56'),
  cinta: maleta(14, 18, 34, 22, '#c0392b') + R(4, 42, 56, 12, '#5b5f66', 6) + C(12, 48, 2.5, '#fff') + C(32, 48, 2.5, '#fff') + C(52, 48, 2.5, '#fff'),
  puerta: R(16, 6, 32, 50, '#d9a441', 3) + R(21, 12, 22, 16, '#bfe3f2', 2) + C(42, 38, 2.8, '#fff8e7') + P('M8 56h48'),
  aparcar: R(8, 8, 48, 48, '#2f6fb3', 8) + T(32, 46, 40, 'P', '#fff'),
  pista: P('M22 6h20l14 52H8z', '#5b5f66') + `<path d="M32 12v8M32 27v10M32 44v10" stroke="#fff" stroke-width="4"/>`,
  // Facturación
  maleta: P('M10 30q22-18 44 0v4H10z', '#4f8f5b') + R(10, 34, 44, 20, '#4f8f5b', 5) + P('M14 32l-6-8M40 24l6-10 5 8M24 23l-4-9', 'none') + R(28, 32, 8, 7, '#d9a441', 2),
  asiento: P('M16 8q8-4 12 4l4 26h16q6 2 4 10H22q-6 0-7-8z', '#2f6fb3') + P('M26 48v8M46 48v8M20 56h32'),
  sello: P('M26 8h12l-2 18h-8z', '#8a4a2b') + R(14, 28, 36, 12, '#c98b4e', 3) + P('M12 46h40v8H12z', '#c0392b'),
  botijo: P('M12 36q0-16 20-16t20 16-20 20-20-20z', '#d2794a') + P('M24 20q8-14 16 0') + P('M50 28l8-8M14 28l-5-3v-5', 'none') + E(32, 38, 12, 5, '#e59b6c'),
  bascula: R(10, 44, 44, 12, '#9aa3ab', 4) + C(32, 24, 17, '#fff8e7') + P('M32 24l9-8M18 24h4M42 24h4M32 11v4') + C(32, 24, 2.5, '#c0392b'),
  nino: C(32, 18, 11, '#f4c79a') + P('M21 15q11-14 22 0', '#8a4a2b') + O(28, 19, 36, 19) + P('M28 23q4 4 8 0') + P('M22 48V36q10-10 20 0v12z', '#e8b63a') + P('M22 38l-10-10M42 38l10-10') + R(8, 50, 48, 8, '#9aa3ab', 3),
  bocas: P('M6 10h30v20H18l-8 8v-8H6z', '#fff8e7') + T(21, 27, 17, '¿?') + P('M58 28H34v18h12l7 8v-8h5z', '#f7d046') + T(46, 43, 15, '¡!'),
  sonrisa: C(32, 32, 24, '#f7d046') + P('M16 34h32q-3 16-16 16T16 34z', '#fff') + O(24, 25, 40, 25) + P('M24 35v13M32 35v15M40 35v13'),
  dni: R(6, 14, 52, 36, '#bfe3f2', 5) + C(20, 28, 6, '#f4c79a') + P('M11 43q9-12 18 0', '#c0392b') + P('M36 24h16M36 32h16M36 40h10'),
  // Seguridad
  jamon: P('M10 40q-2-22 20-24 16-1 20 10l8-8 3 7-9 7q0 20-22 20-18 0-20-12z', '#c4603c') + P('M18 40q0-14 14-16 12 0 12 10 0 12-14 12-10 0-12-6z', '#f0a58c') + C(30, 36, 3.5, '#fff8e7'),
  mago: R(18, 8, 28, 26, '#3a3340', 2) + P('M8 34h48v6H8z', '#3a3340') + P('M18 26h28v7H18z', '#c0392b') + P('M14 46l8 10M28 46v12M42 46l-5 10', 'none') + P('M50 44l3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z', '#f7d046'),
  llaves: C(20, 20, 12, '#f7d046') + C(20, 20, 4, '#fff8e7') + P('M28 28l26 26M44 44l6-6M36 36l5-5'),
  zapatos: P('M8 34V18h12q2 12 16 14 8 1 8 8H8z', '#8a4a2b') + P('M24 54V42h10q3 6 14 7 8 1 8 7H24z', '#c0392b') + P('M8 40h36'),
  bandeja: P('M4 30h56l-6 22H10z', '#9aa3ab') + C(22, 24, 8, '#f7d046') + R(34, 16, 16, 14, '#8a4a2b', 2) + P('M22 20v4l3 2'),
  alarma: P('M16 46V30q0-16 16-16t16 16v16z', '#e0453a') + R(10, 46, 44, 9, '#5b5f66', 3) + P('M32 4v5M8 14l5 4M56 14l-5 4M3 32h6M61 32h-6'),
  gaita: P('M14 30q4-14 24-10 16 4 14 18-4 14-22 12-18-2-16-20z', '#2f7d4f') + P('M22 20L14 4M34 18l2-14M46 24l12-12M26 50l-8 10') + C(14, 4, 2.5, '#d9a441') + C(36, 4, 2.5, '#d9a441') + C(58, 12, 2.5, '#d9a441'),
  tortilla: E(32, 38, 26, 13, '#e2a63b') + E(32, 33, 26, 13, '#f7d046') + P('M32 33l20-8M32 33l24 4') + O(20, 30, 28, 38, 17, 37),
  colonia: R(16, 26, 32, 32, '#d8f0a8', 6) + R(26, 14, 12, 12, '#d9a441', 2) + P('M22 40h20M24 48h16') + P('M46 12l6-3M46 18h8M42 7l3-5'),
  // Maletas
  lupa: C(26, 26, 18, '#d6eef8') + P('M39 39l18 18') + maleta(17, 23, 18, 13, '#c0392b'),
  gato: P('M12 24V8l10 8h20l10-8v16q4 32-20 32T12 24z', '#e8953a') + O(24, 30, 40, 30) + P('M29 37h6l-3 4zM32 41v4M10 36l10 1M54 36l-10 1M10 44l10-3M54 44l-10-3', '#c0392b'),
  jarron: P('M24 6h16l-3 10q16 10 13 24-3 12-10 18H24q-7-6-10-18-3-14 13-24z', '#3f7fbf') + P('M15 36h34') + C(32, 27, 5, '#fff8e7') + P('M22 46q10 6 20 0'),
  etiqueta: P('M6 32L28 10h26v44H28z', '#f7d046') + C(24, 32, 5, '#fff8e7') + P('M36 24h12M36 32h12M36 40h12'),
  dosmaletas: maleta(4, 22, 26, 26, '#3a3340') + maleta(34, 22, 26, 26, '#3a3340') + P('M27 10l5-6 5 6', 'none') + `<path d="M8 28h4M38 28h4" stroke="#fff"/>`,
  queso: P('M6 38L44 14q14 6 14 24z', '#f7d046') + R(6, 38, 52, 16, '#f0b93a', 2) + C(24, 46, 4, '#fff8e7') + C(42, 45, 5, '#fff8e7') + C(40, 28, 3.5, '#fff8e7') + P('M14 20q-4-5 0-9M24 15q-4-5 0-9'),
  zzz: P('M8 50q0-14 16-14h18q14 0 14 14z', '#7fa6d6') + cara(16, 34, 9, 'M12 38q4 2 8 0') + T(34, 28, 16, 'z') + T(45, 20, 20, 'z') + T(56, 12, 14, 'z'),
  gallina: P('M12 30q2-14 14-14 2 14 14 12 10-2 14-10 6 22-10 30-18 6-28-4-6-6-4-14z', '#fff8e7') + P('M18 17q0-9 5-8 1-5 5-2 4 0 2 8z', '#c0392b') + P('M12 26l-8 3 8 3z', '#f7a93a') + O(20, 25) + P('M26 52v7M36 52v7'),
  // Embarque
  gafas: C(32, 30, 22, '#f4c79a') + P('M9 24h46v6q-2 8-10 8t-10-8h-6q-2 8-10 8T9 30z', '#2b211b') + P('M25 45q7 4 14 0M14 14q18-16 36 0', 'none'),
  megafono: P('M8 26h12l26-16v42L20 38H8z', '#e0453a') + P('M14 38l4 16h8l-3-16', '#fff8e7') + P('M52 22q6 9 0 18M58 16q9 15 0 30'),
  contar: C(16, 18, 7, '#f4c79a') + P('M8 42V32q8-10 16 0v10z', '#3f7fbf') + C(36, 18, 7, '#e0a875') + P('M28 42V32q8-10 16 0v10z', '#4f8f5b') + T(54, 30, 22, '?') + P('M10 48v10M18 48v10M26 48v10M34 48v10M6 56l34-7'),
  balon: C(32, 32, 24, '#fff') + P('M32 22l10 7-4 11H26l-4-11z', '#2b211b') + P('M32 22V9M42 29l13-4M38 40l8 11M26 40l-8 11M22 29L9 25'),
  corazon: P('M32 54Q4 34 10 18 18 4 32 18 46 4 54 18 60 34 32 54z', '#e0453a') + P('M18 20q2-5 7-5', 'none'),
  escalera: P('M8 56V44h12V32h12V20h12V8h14v48z', '#d9a441') + P('M8 32L42 0', 'none'),
  // Pista
  cabra: P('M14 26q12-8 30-2l6-10 8 6-4 12q0 10-8 12H18q-8-6-4-18z', '#fff8e7') + P('M50 14q-2-10-10-10M56 18q2-8 0-12', 'none') + P('M20 44v14M28 44v14M38 44v14M46 42v16M54 30l-1 9') + O(52, 21),
  rueda: C(32, 32, 25, '#3a3340') + C(32, 32, 13, '#c9ced4') + C(32, 32, 4, '#5b5f66') + P('M32 19v8M32 37v8M19 32h8M37 32h8'),
  ropa: P('M2 14q30 8 60 0') + P('M10 18l8-1 6 5v24H8V24z', '#e0453a') + P('M34 20h20l2 24h-9l-3-12-3 12h-9z', '#bfe3f2') + R(12, 11, 3, 8, '#d9a441', 1) + R(50, 11, 3, 8, '#d9a441', 1),
  gasolina: R(10, 10, 28, 46, '#e0453a', 4) + R(16, 16, 16, 12, '#fff8e7', 2) + P('M38 30h6v16q0 6 5 6t5-6V24l-8-9M6 56h36', 'none'),
  avion: P('M4 34q0-6 8-6h12L16 8h8l16 20h12q10 0 10 6t-10 6H40L24 60h-8l8-20H14l-5 7H4l2-13z', '#fff') + O(46, 33, 38, 33, 30, 33) + P('M4 34h8'),
  freno: R(8, 44, 40, 12, '#5b5f66', 4) + P('M24 44L44 12l8 5-18 27z', '#3a3340') + C(48, 14, 6, '#e0453a'),
  escoba: P('M46 4L30 34') + P('M20 30l18 9-6 21L6 50z', '#e8b63a') + P('M16 40l-4 12M24 42l-4 14M31 44l-3 14') + O(50, 48, 56, 56, 44, 58),
  sombrilla: P('M6 32Q8 8 32 8t26 24z', '#fff8e7') + P('M22 32Q22 12 32 8q10 4 10 24z', '#e0453a') + P('M32 32v24M20 58h24') + P('M6 32Q8 14 24 9 18 18 22 32z', '#3f7fbf'),
  // Torre
  radar: C(32, 32, 25, '#1f5c3d') + `<g stroke="#8fe0a8">${P('M32 32V8M32 32l18 14')}<circle cx="32" cy="32" r="13" fill="none"/></g>` + C(42, 20, 3, '#f7d046') + C(20, 38, 3, '#f7d046'),
  globo: P('M32 4q20 0 20 20 0 12-14 20H26Q12 36 12 24 12 4 32 4z', '#e0453a') + P('M32 4q8 8 8 20 0 12-4 20h-8q-4-8-4-20 0-12 8-20z', '#f7d046') + R(25, 50, 14, 10, '#8a4a2b', 2) + P('M27 44v6M37 44v6'),
  cafe: P('M10 24h36v18q0 14-18 14T10 42z', '#fff') + P('M46 28q12-2 12 8t-13 9') + E(28, 25, 18, 5, '#6b3f22') + P('M20 14q-4-5 0-10M30 14q-4-5 0-10'),
  mano: P('M20 34V14q0-4 4-4t4 4V8q0-4 4-4t4 4v6q0-4 4-4t4 4v8q0-3 3.500-3t3.500 4v18q0 18-16 18-10 0-15-9L11 40q-2-5 2-6t7 6z', '#f4c79a') + P('M28 14v14M36 14v14M44 20v10'),
  sol: C(32, 32, 14, '#f7d046') + P('M32 4v8M32 52v8M4 32h8M52 32h8M12 12l6 6M46 46l6 6M52 12l-6 6M18 46l-6 6'),
  paloma: P('M10 40q4-14 18-14 0-14 12-14 10 0 10 10l8 3-8 3q-2 20-20 22-14 0-24 4 2-8 4-14z', '#a9b4c2') + O(42, 20) + P('M22 38q10 2 16-6M28 50v8M36 48v10', 'none'),
  radio: R(6, 22, 52, 34, '#c98b4e', 5) + C(22, 39, 10, '#fff8e7') + R(38, 28, 14, 8, '#f7d046', 2) + C(41, 46, 3, '#e0453a') + C(50, 46, 3, '#e0453a') + P('M18 22L46 6') + O(22, 39),
  ciguena: P('M20 24q14-6 26 4 8 6 14 2-4 14-20 14-14 0-18-10z', '#fff') + P('M46 28q8 6 14 2-4 14-20 14z', '#2b211b') + P('M20 24q-6-4-4-12 6-6 10 2 0 6-2 10', '#fff') + P('M16 14L2 22l15-1z', '#e0453a') + P('M34 44v16M40 43v17') + O(20, 13),
  // Mejoras y apuros
  patatas: P('M14 14h36l-4 44H18z', '#e0453a') + P('M14 14l5-5 5 5 5-5 5 5 5-5 5 5 6-5v5z', '#f7d046') + E(32, 36, 10, 7, '#f7d046') + O(29, 35, 35, 38),
  perro: P('M14 20q-10-2-10 12 0 10 6 8l4-8q0 24 18 24t18-24l4 8q6 2 6-8 0-14-10-12-6-10-18-10T14 20z', '#b9793f') + E(32, 42, 10, 8, '#fff8e7') + O(24, 28, 40, 28) + E(32, 38, 4.500, 3, '#2b211b') + P('M32 41v5M30 50q2 6 5 0', '#e0453a'),
  cartel: R(6, 8, 52, 30, '#f7d046', 4) + P('M14 18h36M14 27h26M24 38l-6 20M40 38l6 20'),
  silla: P('M16 10q0-4 6-4h20q6 0 6 4v26H16z', '#c0392b') + R(8, 34, 48, 14, '#c0392b', 6) + P('M14 48v9M50 48v9M26 14v12M38 14v12'),
  guantes: P('M12 34V14q0-4 4-4t4 4v-4q0-4 4-4t4 4v4q0-4 4-4t4 4v22l6-6q5-3 7 1L36 50v8H14v-8q-2-6-2-16z', '#4f8f5b') + P('M14 50h22M20 14v12M28 14v12'),
  telefono: R(18, 4, 28, 56, '#3a3340', 6) + R(22, 11, 20, 38, '#bfe3f2', 2) + C(32, 54, 2.5, '#fff') + P('M10 18q-5 12 0 24M54 18q5 12 0 24'),
  bano: C(32, 12, 7, '#f4c79a') + P('M22 40V28q10-10 20 0v12z', '#3f7fbf') + P('M27 40l3 10-4 8M37 40l-3 10 4 8M20 34l8 4M44 34l-8 4') + P('M8 14l5 5M56 14l-5 5M6 28h5M58 28h-5'),
  audio: P('M4 12h56v32H28L16 56V44H4z', '#8fd694') + P('M14 20v16l12-8z', TINTA) + P('M32 24v8M38 20v16M44 25v6M50 22v12'),
  foto: R(6, 18, 52, 36, '#3a3340', 6) + P('M22 18l4-8h12l4 8', '#3a3340') + C(32, 36, 12, '#bfe3f2') + C(32, 36, 5, '#2f6fb3') + C(50, 25, 2.500, '#f7d046'),
};
export const DIBUJOS = Object.keys(D);

/** El dibujo solo, para meterlo en otro SVG (cuadro de 64 × 64). */
export function trazo(id: string): string {
  return `<g stroke="${TINTA}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none">${D[id] ?? D.maleta}</g>`;
}
export function dibujo(id: string, size = 64): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">${trazo(id)}</svg>`;
}
