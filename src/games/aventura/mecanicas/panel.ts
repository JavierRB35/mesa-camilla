/**
 * El mostrador del aeropuerto: seis mandos y unos cuantos avisos. Cada aviso lo ve otra persona en su móvil y
 * tiene que decirlo en voz alta; quien juega solo lo lee en la tele. Sin reloj.
 */
import type { Mecanica } from '../tipos';
import { bot } from './util';

export interface DPanel {
  mandos: { nombre: string; ops: string[] }[];
  avisos: { dice: string; m: number; op: number; mal?: string }[];
}
export interface SPanel {
  n: number;
  v: number[];
}
export const panel: Mecanica<DPanel, SPanel> = {
  crea: (d) => ({ n: 0, v: d.mandos.map(() => 0) }),
  toca(d, s, a) {
    const [, m, op] = a.split(':').map(Number);
    const x = d.avisos[s.n];
    if (!x || !d.mandos[m]?.ops[op]) return { s };
    if (x.m !== m || x.op !== op) return { s, mal: x.mal ?? `${d.mandos[m].nombre}, «${d.mandos[m].ops[op]}». Se ha oído un «¡eeeh!» en todo el aeropuerto.` };
    const v = [...s.v];
    v[m] = op;
    return { s: { n: s.n + 1, v }, dice: 'Arreglado. Que pase el siguiente.', son: 'stamp' };
  },
  hecha: (d, s) => s.n >= d.avisos.length,
  aviso: (d, s) => d.avisos[s.n]?.dice ?? null,
  pinta: (d, s) =>
    `<div class="av-pide"><span class="av-n">Aviso ${Math.min(s.n + 1, d.avisos.length)} de ${d.avisos.length}</span></div><div class="av-panel">${d.mandos
      .map((m, i) => `<div class="av-mando"><b>${m.nombre}</b><div>${m.ops.map((o, k) => bot(`m:${i}:${k}`, o, `av-t${s.v[i] === k ? ' on' : ''}`)).join('')}</div></div>`)
      .join('')}</div>`,
  solucion: (d) => d.avisos.map((x) => `m:${x.m}:${x.op}`),
  repasa(d) {
    const v = d.mandos.map(() => 0);
    return d.avisos.flatMap((x, i) => {
      const ya = v[x.m] === x.op;
      v[x.m] = x.op;
      return !d.mandos[x.m]?.ops[x.op] ? [`aviso ${i + 1} sin mando`] : ya ? [`aviso ${i + 1}: eso ya estaba así`] : [];
    });
  },
};
