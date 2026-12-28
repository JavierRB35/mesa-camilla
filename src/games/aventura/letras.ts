/** Los 27 signos de la Orden del Brasero, dibujados aquí. Se distinguen por la forma, sin color. */
const S: Record<string, string> = {
  A: '<circle cx="50" cy="50" r="17"/><path d="M50 10v14M50 76v14M10 50h14M76 50h14M22 22l10 10M68 68l10 10M78 22L68 32M32 68L22 78"/>',
  B: '<path d="M12 52a38 38 0 0 1 76 0ZM50 14V8M50 52v28a9 9 0 0 1-18 0"/>',
  C: '<path d="M14 50h64M56 26l24 24-24 24"/>',
  D: '<path d="M8 50Q50 8 92 50Q50 92 8 50Z"/><circle cx="50" cy="50" r="12" class="ll"/>',
  E: '<path d="M8 36q14-18 28 0t28 0 28 0M8 66q14-18 28 0t28 0 28 0"/>',
  F: '<path d="M50 90V50M50 50C20 50 18 24 18 12 40 12 50 26 50 50ZM50 62c26 0 32-18 32-32-20 0-32 12-32 32Z"/>',
  G: '<path d="M30 12h40v26H30ZM30 38v50M70 38v50M30 60h40"/>',
  H: '<path d="M16 34h52v26a22 22 0 0 1-22 22h-8a22 22 0 0 1-22-22ZM68 42h8a11 11 0 0 1 0 22h-9M32 12v10M50 12v10"/>',
  I: '<circle cx="30" cy="30" r="17"/><path d="M42 42l42 42M66 66l12-12M76 76l10-10"/>',
  J: '<path d="M20 14h60M20 86h60M26 14c0 30 48 42 48 72M74 14c0 30-48 42-48 72"/>',
  K: '<path d="M50 8l38 22v40L50 92 12 70V30Z"/><path d="M12 30l38 22 38-22M50 52v40"/>',
  L: '<path d="M10 50Q40 14 70 50 40 86 10 50ZM70 50l20-20v40Z"/><circle cx="30" cy="45" r="4" class="ll"/>',
  M: '<path d="M50 8l12 28 30 3-23 20 7 30-26-16-26 16 7-30L8 39l30-3Z"/>',
  N: '<path d="M12 48L50 14l38 34M22 42v46h56V42M42 88V62h16v26"/>',
  Ñ: '<path d="M14 82h72M22 82V46h56v36M22 46c0-14 56-14 56 0M50 34V14M50 14l22 7-22 7"/>',
  O: '<path d="M60 6L22 56h26l-10 38 42-54H52Z"/>',
  P: '<path d="M30 8v84M70 8v84M30 26h40M30 50h40M30 74h40"/>',
  Q: '<circle cx="50" cy="50" r="38"/><path d="M50 26v24l18 12"/>',
  R: '<path d="M50 8C30 38 22 50 22 64a28 28 0 0 0 56 0C78 50 70 38 50 8Z"/>',
  S: '<path d="M50 92V60M50 8L20 48h60ZM50 28L14 68h72Z"/>',
  T: '<path d="M64 12A40 40 0 1 0 88 66 32 32 0 0 1 64 12Z"/>',
  U: '<path d="M18 74c10-8 10-18 10-32a22 22 0 0 1 44 0c0 14 0 24 10 32ZM42 82a8 8 0 0 0 16 0M50 20v-10"/>',
  V: '<path d="M50 88C10 58 8 40 14 26c8-16 28-14 36 4 8-18 28-20 36-4 6 14 4 32-36 62Z"/>',
  W: '<path d="M8 84L34 28l16 30 14-22 28 48ZM34 28l-8 18"/>',
  X: '<circle cx="28" cy="74" r="14"/><circle cx="72" cy="74" r="14"/><path d="M36 62L68 10M64 62L32 10"/>',
  Y: '<path d="M26 10h48c0 30-8 42-24 42S26 40 26 10ZM50 52v32M30 88h40"/>',
  Z: '<path d="M50 50c0-8 12-8 12 2 0 14-24 14-24-4 0-22 38-22 38 6 0 32-52 30-52-8 0-34 46-40 62-20"/>',
};
export const TODAS = Object.keys(S);
/** El signo de una letra, como dibujo suelto. */
export const signo = (l: string, color = '#2b211b'): string =>
  `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${(S[l] ?? '').replaceAll('class="ll"', `fill="${color}" stroke="none"`)}</svg>`;
