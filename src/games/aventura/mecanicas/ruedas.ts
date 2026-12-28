/** La cerradura de una caja: girar el objeto para mirar sus caras y poner las ruedas como toca. */
import { signo } from '../letras';
import type { Mecanica } from '../tipos';
import { bot, dib, num } from './util';

export interface DRuedas {
  /** Las caras del objeto: lo que se ve en cada una. */
  caras: { nombre: string; txt: string; img?: string }[];
  ruedas: { nombre: string; ops: string[] }[];
  clave: number[];
  /** El nombre de lo que se acciona. */
  abre: string;
  malo: string;
  /** Las opciones son letras, y se enseñan con su signo. */
  signos?: true;
}
export interface SRuedas {
  v: number[];
  cara: number;
  ya?: true;
}
export const ruedas: Mecanica<DRuedas, SRuedas> = {
  crea: (d) => ({ v: d.ruedas.map(() => 0), cara: 0 }),
  toca(d, s, a) {
    if (a.startsWith('k:')) return { s: { ...s, cara: num(a) }, son: 'slide' };
    if (a.startsWith('r:')) {
      const i = num(a);
      if (!d.ruedas[i]) return { s };
      const v = [...s.v];
      v[i] = (v[i] + 1) % d.ruedas[i].ops.length;
      return { s: { ...s, v }, son: 'clic' };
    }
    if (a !== 'abre') return { s };
    const bien = s.v.filter((x, i) => x === d.clave[i]).length;
    if (bien === d.clave.length) return { s: { ...s, ya: true }, son: 'bolt' };
    return { s, mal: `${d.malo} ${bien ? `Se ${bien === 1 ? 'ha oído un clic' : `han oído ${bien} clics`} de ${d.clave.length}.` : 'No se ha oído ni un clic.'}` };
  },
  hecha: (_d, s) => !!s.ya,
  pinta(d, s, v) {
    const c = d.caras[s.cara];
    return `<div class="av-caja"><div class="av-cara">${c.img ? `<img src="${v.img(c.img)}" alt="" draggable="false">` : ''}<p><b>${c.nombre}.</b> ${c.txt}</p></div><div class="av-caras">${d.caras
      .map((x, i) => bot(`k:${i}`, x.nombre, `av-t${s.cara === i ? ' on' : ''}`))
      .join('')}</div></div><div class="av-ruedas">${d.ruedas.map((r, i) => bot(`r:${i}`, `<small>${r.nombre}</small>${d.signos ? dib(signo(r.ops[s.v[i]])) : `<b>${r.ops[s.v[i]]}</b>`}`, 'av-ru', `aria-label="${r.nombre}. OK para girar"`)).join('')}${bot('abre', d.abre, 'av-t av-abre')}</div>`;
  },
  solucion: (d) => [...d.clave.flatMap((k, i) => Array<string>(k).fill(`r:${i}`)), 'abre'],
  repasa: (d) => [...(d.clave.length === d.ruedas.length && d.clave.every((k, i) => d.ruedas[i].ops[k] !== undefined) ? [] : ['clave imposible']), ...(d.clave.every((k) => !k) ? ['ya está abierta'] : [])],
};
