/**
 * El juego 53, el de Amparo: un montón de garbanzos, se quitan uno, dos o tres por turno y quien coja el último
 * friega. Ella hizo la primera jugada hace cincuenta años. Las siguientes van escritas en su cuaderno: juega
 * perfecto, pero quien empieza contestando bien gana.
 */
import type { Mecanica } from '../tipos';
import { bot, num } from './util';

export interface DGarbanzos {
  hay: number;
}
export interface SGarbanzos {
  n: number;
  /** Lo que quitó Amparo la última vez. */
  ella: number;
}
/** Quien deja 1, 5, 9, 13… gana. */
const buena = (n: number) => (n - 1) % 4;
export const garbanzos: Mecanica<DGarbanzos, SGarbanzos> = {
  crea: (d) => ({ n: d.hay, ella: 0 }),
  toca(d, s, a) {
    const q = num(a);
    if (q < 1 || q > 3 || q > s.n) return { s };
    const n = s.n - q;
    if (n === 0) return { s: garbanzos.crea(d), mal: 'Habéis cogido el último: os toca fregar. Amparo no perdona. Otra vez.' };
    if (n === 1) return { s: { n: 1, ella: 0 }, son: 'applause' };
    const ella = Math.min(buena(n) || 1, n);
    if (n - ella === 1) return { s: garbanzos.crea(d), mal: `Amparo quita ${ella} y os deja el último. A fregar, y otra partida.` };
    return { s: { n: n - ella, ella }, dice: `Amparo ya lo sabía: quita ${ella}.`, son: 'toc' };
  },
  hecha: (_d, s) => s.n === 1,
  pinta: (_d, s) =>
    `<div class="av-pide">${s.n > 1 ? `Quedan ${s.n} garbanzos.` : 'Queda uno, y le toca a ella.'} ${s.ella ? `Amparo ha quitado ${s.ella}.` : ''}</div><div class="av-garb">${'<b></b>'.repeat(s.n)}</div><div class="av-pie">${[1, 2, 3].map((k) => bot(`q:${k}`, k === 1 ? 'Quitar uno' : k === 2 ? 'Quitar dos' : 'Quitar tres', 'av-t', s.n >= k ? '' : 'disabled')).join('')}</div>`,
  solucion(d) {
    const out: string[] = [];
    let s = garbanzos.crea(d);
    for (let k = 0; k < 20 && s.n > 1; k++) {
      const a = `q:${buena(s.n) || 1}`;
      out.push(a);
      s = garbanzos.toca(d, s, a).s;
    }
    return out;
  },
  repasa: (d) => (buena(d.hay) ? [] : ['Amparo ganaría siempre']),
};
