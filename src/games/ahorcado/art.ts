/** El dibujo del ahorcado, por partes. Las que faltan se ven apenas, para saber cuántas quedan. */

const INK = '#2B211B';
/** Las diez partes, en el orden en que se dibujan. */
const PARTS = [
  '<path d="M22 226H150"/>',
  '<path d="M56 226V22"/>',
  '<path d="M56 22H146M56 56L90 22"/>',
  '<path d="M146 22V48"/>',
  '<circle cx="146" cy="70" r="22"/>',
  '<path d="M146 92V152"/>',
  '<path d="M146 108L118 136"/>',
  '<path d="M146 108L174 136"/>',
  '<path d="M146 152L122 194"/>',
  '<path d="M146 152L170 194"/>',
];

/**
 * Con 6 o 8 fallos, la horca ya está puesta al empezar: solo se dibuja lo que queda.
 * `misses` son los fallos que lleva la palabra; `max`, los que se permiten.
 */
export function figureSvg(misses: number, max: number, paper = '#FFF5D9'): string {
  const pre = PARTS.length - max;
  const drawn = pre + misses;
  const parts = PARTS.map((p, i) => `<g opacity="${i < drawn ? 1 : 0.1}">${p}</g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" width="400" height="480"><rect width="200" height="240" rx="16" fill="${paper}"/><g fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${parts}</g></svg>`;
}
