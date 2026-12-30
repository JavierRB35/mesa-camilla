/** Señalar cosas en un dibujo: veo veo, las siete diferencias y «¿qué tienen igual?». */
import type { Mecanica } from '../tipos';
import { bot } from './util';

export interface DBusca {
  /** Imagen (o imágenes, una al lado de otra) donde se señala. */
  lienzos: string[];
  /** Zonas, en tantos por ciento de cada lienzo. `en`: en qué lienzo, si hay varios (si no, en todos). */
  cosas: { id: string; nombre: string; en?: number; x: number; y: number; w: number; h: number }[];
  /** Lo que se pregunta, en orden. Con `libre`, valen en cualquier orden y no se pregunta nada. */
  rondas: { dice: string; id: string }[];
  libre?: true;
  /** Cómo estaba antes: se cambia de una foto a otra con un botón. */
  antes?: string;
}
export interface SBusca {
  bien: string[];
  antes?: boolean;
}
export const busca: Mecanica<DBusca, SBusca> = {
  crea: () => ({ bien: [] }),
  toca(d, s, a) {
    if (a === 'gira') return { s: { ...s, antes: !s.antes }, son: 'slide' };
    const id = a.slice(2);
    const c = d.cosas.find((x) => x.id === id);
    if (!c || s.bien.includes(id)) return { s };
    const vale = d.libre ? d.rondas.some((r) => r.id === id) : d.rondas[s.bien.length]?.id === id;
    if (!vale) return { s, mal: d.libre ? `${c.nombre}: eso está como siempre.` : `Eso es ${c.nombre}. No es lo que buscamos.` };
    return { s: { ...s, bien: [...s.bien, id] }, dice: `¡${c.nombre[0].toUpperCase()}${c.nombre.slice(1)}!`, son: 'bell' };
  },
  hecha: (d, s) => s.bien.length >= d.rondas.length,
  pinta(d, s, v) {
    // El foco no empieza encima de una respuesta.
    const inicio = d.cosas.find((c) => !d.rondas.some((r) => r.id === c.id))?.id;
    const pide = d.libre ? `Encontradas: ${s.bien.length} de ${d.rondas.length}` : (d.rondas[s.bien.length]?.dice ?? '');
    return `<div class="av-pide">${pide}${d.antes ? ` ${bot('gira', s.antes ? 'Estáis viendo: ANTES' : 'Estáis viendo: AHORA', 'av-t focus-no-grow')}` : ''}</div><div class="av-lienzos n${d.lienzos.length}">${d.lienzos
      .map(
        (l, i) =>
          `<div class="av-lienzo">${v.capas(s.antes && d.antes ? d.antes : l).map((u) => `<img src="${u}" alt="" draggable="false">`).join('')}${d.cosas
            .filter((c) => c.en === undefined || c.en === i)
            .map((c) => {
              const ok = s.bien.includes(c.id);
              return bot(`o:${c.id}`, ok ? '<b>✓</b>' : '', `av-zona focus-no-grow${ok ? ' bien' : ''}`, `aria-label="Zona del dibujo" ${c.id === inicio && !i ? 'data-autofocus' : ''} style="left:${c.x}%;top:${c.y}%;width:${c.w}%;height:${c.h}%"`, d.lienzos.length > 1 ? `av-${c.id}-${i}` : undefined);
            })
            .join('')}</div>`,
      )
      .join('')}</div>`;
  },
  solucion: (d) => d.rondas.map((r) => `o:${r.id}`),
  repasa(d) {
    const mal: string[] = [];
    for (const r of d.rondas) if (!d.cosas.some((c) => c.id === r.id)) mal.push(`no existe ${r.id}`);
    if (new Set(d.rondas.map((r) => r.id)).size !== d.rondas.length) mal.push('una cosa se pide dos veces');
    for (const [i, a] of d.cosas.entries())
      for (const b of d.cosas.slice(i + 1)) {
        if (a.en !== undefined && b.en !== undefined && a.en !== b.en) continue;
        if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) mal.push(`se pisan ${a.id} y ${b.id}`);
      }
    return mal;
  },
};
