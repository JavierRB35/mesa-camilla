/** Escoba preparada: con las cartas de la mano hay que dejar la mesa limpia. */
import { cardSvg, type Card } from '../../../cards/baraja';
import { captures, value } from '../../escoba/rules';
import type { Mecanica } from '../tipos';
import { bot, dib, num } from './util';

export interface DEscoba {
  mesa: Card[];
  mano: Card[];
}
export interface SEscoba {
  mesa: Card[];
  mano: Card[];
  carta: number;
  sel: Card[];
}
/** Todas las maneras de limpiar la mesa: qué carta y qué se lleva, en orden. */
export function limpia(mesa: Card[], mano: Card[]): { c: Card; lleva: Card[] }[][] {
  if (!mano.length) return mesa.length ? [] : [[]];
  return mano.flatMap((c) =>
    captures(mesa, c).flatMap((lleva) =>
      limpia(
        mesa.filter((x) => !lleva.includes(x)),
        mano.filter((x) => x !== c),
      ).map((r) => [{ c, lleva }, ...r]),
    ),
  );
}
export const escoba: Mecanica<DEscoba, SEscoba> = {
  crea: (d) => ({ mesa: [...d.mesa], mano: [...d.mano], carta: -1, sel: [] }),
  toca(d, s, a) {
    const c = num(a);
    if (a === 'vuelve') return { s: escoba.crea(d), son: 'shuffle' };
    if (a[0] === 'm') return s.mano.includes(c) ? { s: { ...s, carta: s.carta === c ? -1 : c, sel: [] }, son: 'slide' } : { s };
    if (!s.mesa.includes(c)) return { s };
    if (s.carta < 0) return { s, dice: 'Primero elige una carta de las vuestras.' };
    if (s.sel.includes(c)) return { s: { ...s, sel: s.sel.filter((x) => x !== c) }, son: 'slide' };
    const sel = [...s.sel, c];
    const t = value(s.carta) + sel.reduce((x, k) => x + value(k), 0);
    if (t < 15) return { s: { ...s, sel }, son: 'slide' };
    if (t > 15) return { s: { ...s, sel: [] }, mal: `Eso suma ${t}, y la escoba es del quince de toda la vida.` };
    const mesa = s.mesa.filter((x) => !sel.includes(x));
    const mano = s.mano.filter((x) => x !== s.carta);
    if (!limpia(mesa, mano).length) return { s: escoba.crea(d), mal: 'Suma quince, pero lo que queda ya no hay quien lo barra. Se vuelve a empezar.' };
    return { s: { mesa, mano, carta: -1, sel: [] }, dice: mesa.length ? 'Quince justos.' : '¡Escoba!', son: 'swish' };
  },
  hecha: (_d, s) => !s.mesa.length,
  pinta(_d, s) {
    const carta = (c: Card, k: string, on: boolean) => bot(`${k}:${c}`, dib(cardSvg(c)), `av-carta${on ? ' on' : ''}`);
    const t = s.carta < 0 ? 0 : value(s.carta) + s.sel.reduce((x, k) => x + value(k), 0);
    return `<div class="av-pide">En la mesa</div><div class="av-cartas">${s.mesa.map((c) => carta(c, 't', s.sel.includes(c))).join('')}</div>
      <div class="av-pide">En vuestra mano <span class="av-n">${t ? `Suma ${t} de 15` : 'Elige una'}</span></div><div class="av-cartas">${s.mano.map((c) => carta(c, 'm', s.carta === c)).join('')}${bot('vuelve', 'Volver a empezar', 'av-t')}</div>`;
  },
  solucion: (d) => (limpia(d.mesa, d.mano)[0] ?? []).flatMap((j) => [`m:${j.c}`, ...j.lleva.map((x) => `t:${x}`)]),
  repasa(d) {
    const todas = limpia(d.mesa, d.mano);
    // La misma limpieza en otro orden es la misma solución.
    const firmas = new Set(todas.map((r) => r.map((j) => `${j.c}>${[...j.lleva].sort((x, y) => x - y)}`).sort().join('|')));
    return firmas.size === 1 ? [] : [`la escoba sale de ${firmas.size} maneras`];
  },
};
