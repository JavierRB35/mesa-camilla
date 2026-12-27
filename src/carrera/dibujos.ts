/** Lo que se lanza, dibujado para verlo de un vistazo: en la tira de la tele y a toda pantalla en el móvil. */
import type { Objeto } from './objetos';

const D: Record<Objeto | 'cesta' | 'empujon', string> = {
  botijo:
    '<path d="M20 20Q32 2 44 20" fill="none" stroke="#a8542c" stroke-width="6"/><path d="M44 22L56 13L59 19L47 30Z" fill="#c96f3f"/><path d="M12 24L20 18L26 26Z" fill="#a8542c"/><ellipse cx="32" cy="40" rx="22" ry="20" fill="#d9854f"/><path d="M12 48Q32 66 52 48Q46 61 32 61Q18 61 12 48Z" fill="#b8622f"/><path d="M11 36Q32 45 53 36" fill="none" stroke="#f6e8c9" stroke-width="4"/>',
  abanico:
    '<path d="M32 58L4 26Q32 -4 60 26Z" fill="#d8342c"/><path d="M8 30Q32 6 56 30L52 35Q32 14 12 35Z" fill="#f6e8c9"/><g stroke="#8e1c24" stroke-width="2.4"><path d="M32 58L12 20M32 58L22 14M32 58V11M32 58L42 14M32 58L52 20"/></g><circle cx="32" cy="57" r="5" fill="#f3c02b"/>',
  banderilla:
    '<path d="M8 56L46 18" stroke="#8a5a34" stroke-width="5"/><path d="M44 10L60 4L54 20Z" fill="#c9ccd0"/><g stroke-width="7"><path d="M10 45L19 54" stroke="#d8342c"/><path d="M16 39L25 48" stroke="#f3c02b"/><path d="M22 33L31 42" stroke="#d8342c"/><path d="M28 27L37 36" stroke="#f3c02b"/></g>',
  porron:
    '<path d="M27 4H37V18Q56 26 55 46Q55 60 32 60Q9 60 9 46Q8 26 27 18Z" fill="#dff1ee"/><path d="M46 28L62 12L58 9L40 24Z" fill="#dff1ee"/><path d="M11 38Q32 44 53 38Q56 46 54 50Q50 57 32 57Q14 57 10 50Q8 46 11 38Z" fill="#8e1c24"/><path d="M18 30Q22 24 28 22" stroke="#fff" stroke-width="4" fill="none"/>',
  abuela:
    '<path d="M50 6L42 60" stroke="#8a5a34" stroke-width="4"/><path d="M36 50L52 52L50 63L30 61Z" fill="#e2b650"/><path d="M12 62Q10 34 24 32Q38 34 38 62Z" fill="#4b4f8a"/><path d="M17 62Q17 42 24 41Q32 42 32 62Z" fill="#f6e8c9"/><circle cx="24" cy="20" r="11" fill="#eab892"/><path d="M12 20Q12 6 24 6Q36 6 36 20Q30 13 24 13Q18 13 12 20Z" fill="#dcdce0"/><circle cx="24" cy="5" r="5" fill="#dcdce0"/><g fill="none" stroke="#1d1b1c" stroke-width="1.8"><circle cx="20" cy="21" r="3.6"/><circle cx="29" cy="21" r="3.6"/></g><path d="M34 40L46 38" stroke="#eab892" stroke-width="5"/>',
  paella:
    '<path d="M2 30H12M52 30H62" stroke="#2b2b2e" stroke-width="6"/><ellipse cx="32" cy="32" rx="26" ry="16" fill="#2b2b2e"/><ellipse cx="32" cy="29" rx="23" ry="12.5" fill="#f3b72b"/><g fill="#d8342c"><path d="M18 26q6 -5 10 1q-5 4 -10 -1zM36 33q7 -4 10 2q-5 3 -10 -2z"/></g><g fill="#2c8f49"><circle cx="34" cy="23" r="2.4"/><circle cx="26" cy="35" r="2.4"/><circle cx="44" cy="26" r="2.4"/></g><path d="M12 54Q18 48 24 54M28 60Q34 54 40 60M44 53Q50 47 56 53" fill="none" stroke="#fff" stroke-width="4"/>',
  cartel:
    '<path d="M22 34V62M42 34V62" stroke="#8a5a34" stroke-width="6"/><path d="M3 8H46L62 23L46 38H3Z" fill="#f3c02b" stroke="#1d1b1c" stroke-width="4" stroke-linejoin="round"/><path d="M11 19H33V11L48 23L33 35V27H11Z" fill="#1d1b1c"/>',
  empujon:
    '<path d="M44 4L48 17L61 12L54 24L63 32L52 36L56 49L44 42L36 54L34 40L22 44L30 33L20 24L33 23Z" fill="#f3c02b"/><path d="M2 24H20V12L44 32L20 52V40H2Z" fill="#d8342c" stroke="#1d1b1c" stroke-width="3.5" stroke-linejoin="round"/>',
  cesta:
    '<path d="M14 30Q32 -8 50 30" fill="none" stroke="#8a5a34" stroke-width="6"/><path d="M6 28H58L51 58H13Z" fill="#d9a25a"/><path d="M8 37H56M10 47H54" stroke="#a8713a" stroke-width="4"/><path d="M27 34q0 -8 6 -8t6 7q0 5 -6 7v4" fill="none" stroke="#fff" stroke-width="5"/><circle cx="33" cy="52" r="3" fill="#fff"/>',
};
export const dibujo = (x: Objeto | 'cesta' | 'empujon'): string => `<svg viewBox="0 0 64 64" aria-hidden="true">${D[x]}</svg>`;
