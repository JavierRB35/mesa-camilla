/**
 * Las cantidades, en letra y en femenino, para el narrador. El motor de voz lee la cifra suelta en
 * masculino («quinientos veinte pesetas»), así que se le da ya escrita: «quinientas veinte pesetas».
 * En pantalla se siguen viendo los números.
 */
const HASTA_29 = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuna', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CIENTOS = ['', 'ciento', 'doscientas', 'trescientas', 'cuatrocientas', 'quinientas', 'seiscientas', 'setecientas', 'ochocientas', 'novecientas'];

function hastaMil(n: number): string {
  if (n === 100) return 'cien';
  const c = CIENTOS[Math.floor(n / 100)];
  const r = n % 100;
  const resto = r < 30 ? (r ? HASTA_29[r] : '') : `${DECENAS[Math.floor(r / 10)]}${r % 10 ? ` y ${HASTA_29[r % 10]}` : ''}`;
  return [c, resto].filter(Boolean).join(' ');
}

/** 520 → «quinientas veinte»; 21.001 → «veintiuna mil una». Hasta 999.999; más allá, la cifra tal cual. */
export function enFemenino(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999) return String(n);
  if (n === 0) return HASTA_29[0];
  const miles = Math.floor(n / 1000);
  return [miles > 1 ? hastaMil(miles) : '', miles ? 'mil' : '', hastaMil(n % 1000)].filter(Boolean).join(' ');
}

const N = String.raw`(?<![\d.,])(\d{1,3}(?:\.\d{3})+|\d+)`;
const aLetra = (x: string): string => enFemenino(Number(x.replace(/\./g, '')));
/** «300 de 500 pesetas»: la primera cifra también son pesetas. */
const DE_TANTAS = new RegExp(String.raw`${N}(?= de [\d.]+ (?:pesetas?|ptas)\b)`, 'g');
const CON_NOMBRE = new RegExp(String.raw`${N} (pesetas?|estrellas?)\b`, 'g');
/** «cobra 300 pesetas en la Salida y 200 de subsidio». */
const SIN_NOMBRE = new RegExp(String.raw`${N}(?= de (?:subsidio|multa)\b)`, 'g');

const SUELTA = new RegExp(String.raw`${N}(?![\d.,]*\d|\s?%)`, 'g');

/** Pone en letra las cantidades femeninas (y el «por ciento») de una frase que se va a decir en voz alta. */
export function paraLaVoz(text: string): string {
  if (!/\d/.test(text)) return text;
  return text
    .replace(/(\d) ptas\.(?=$|\s+[A-ZÁÉÍÓÚÑ¡¿])/g, '$1 pesetas.')
    .replace(/(\d) ptas\b\.?/g, '$1 pesetas')
    .replace(DE_TANTAS, (_, x: string) => aLetra(x))
    .replace(CON_NOMBRE, (_, x: string, que: string) => `${aLetra(x)} ${que}`)
    .replace(SIN_NOMBRE, (_, x: string) => aLetra(x))
    // Si se habla de pesetas, las demás cantidades grandes de la frase también lo son («de 300 a 500 pesetas»).
    .replace(SUELTA, (x: string) => (/peseta|\d ptas/.test(text) && Number(x.replace(/\./g, '')) >= 200 ? aLetra(x) : x))
    .replace(/(\d)\s?%/g, '$1 por ciento');
}
