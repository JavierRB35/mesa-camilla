/**
 * La tarta del saber en el móvil: las respuestas, tan grandes como quepan. La pregunta se repite
 * arriba en pequeño para quien no llegue a leer la tele. Una vez contestado no se puede cambiar.
 */
import type { TartaPhoneView } from '../src/remote/protocol';
import { sendRetry, type GameCtx } from './ctx';

let sending = false;
/** Lo que se acaba de tocar, para marcarlo sin esperar a la tele. */
let tapped: { key: string; l: number } | null = null;

/** La tarta vista desde arriba: porción entera, a medias o vacía. */
function pie(g: TartaPhoneView): string {
  const p = (r: number, a: number) => `${(50 + r * Math.cos((a * Math.PI) / 180)).toFixed(1)} ${(50 + r * Math.sin((a * Math.PI) / 180)).toFixed(1)}`;
  const w = (r: number, i: number, fill: string) => `<path d="M50 50L${p(r, i * 60 - 88)}A${r} ${r} 0 0 1 ${p(r, i * 60 - 32)}Z" fill="${fill}"/>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="#fffaf0" stroke="#2b211b" stroke-width="2"/>${g.tarta.map((t, i) => w(45, i, '#e4d8bb') + (t.hits ? w(t.hits > 1 ? 45 : 27, i, t.color) : '')).join('')}</svg>`;
}

export function renderTarta(g: TartaPhoneView, c: GameCtx): void {
  const { el } = c;
  const can = !c.paused && !sending;
  const parts: HTMLElement[] = [];
  let title = '';
  let sub = '';
  let mine = false;
  // Las claves se repiten de una partida a otra: lo tocado solo vale mientras dura su pregunta.
  if (g.fase !== 'pregunta') tapped = null;
  const picked = g.mia ?? (tapped?.key === g.key ? tapped.l : null);
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.fase === 'quien') {
    title = g.opciones ? 'Esperando a los demás' : '¿Cuántas respuestas quieres ver?';
    sub = g.opciones ? 'Aún puedes cambiarlo.' : 'Con dos es más fácil: para los peques.';
    mine = !g.opciones;
  } else if (g.fase === 'gira') {
    title = 'Gira la ruleta…';
    sub = g.aviso || 'Mira la tele: ¿qué tema toca?';
  } else if (g.fase === 'pregunta') {
    title = picked === null ? g.pregunta : 'Respuesta enviada';
    sub = picked === null ? g.aviso : 'Que no se te note en la cara.';
    mine = picked === null;
  } else if (g.fase === 'solucion') {
    title = g.mia === null ? 'No has contestado' : g.mia === g.buena ? '¡Has acertado!' : 'Esta vez no';
    sub = g.result || g.aviso;
    mine = g.mia !== null && g.mia === g.buena;
  } else {
    title = 'Fin de la partida';
    sub = g.result;
  }
  parts.push(el('div', { class: `dom-status${mine && !c.paused ? ' mine' : ''}${g.fase === 'pregunta' && picked === null ? ' ask' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null));

  if (g.fase === 'quien') {
    parts.push(
      el('div', { class: 'ta-mas two' },
        ...[4, 2].map((n) => {
          const b = el('button', { type: 'button', class: `ta-ma who${g.opciones === n ? ' on' : ''}`, disabled: !can }, el('b', {}, String(n)), el('span', {}, n === 4 ? 'Cuatro respuestas' : 'Dos respuestas (peques)'));
          b.addEventListener('click', () => void send(c, { t: 'opciones', key: g.key, n }));
          return b;
        }),
      ),
    );
  } else if (g.respuestas.length) {
    parts.push(
      el('div', { class: `ta-mas${g.respuestas.length === 2 ? ' two' : ''}` },
        ...g.respuestas.map(({ letra, texto }) => {
          const cls = g.fase === 'pregunta' ? (picked === letra ? ' on' : '') : letra === g.buena ? ' good' : letra === g.mia ? ' bad' : ' off';
          const b = el('button', { type: 'button', class: `ta-ma${cls}`, disabled: !can || g.fase !== 'pregunta' || picked !== null }, el('b', {}, 'ABCD'[letra]), el('span', {}, texto));
          b.addEventListener('click', () => {
            tapped = { key: g.key, l: letra };
            void send(c, { t: 'responde', key: g.key, l: letra });
          });
          return b;
        }),
      ),
    );
  } else {
    parts.push(el('div', { class: 'ta-mpie', html: pie(g) }), el('div', { class: 'ta-mleg' }, ...g.tarta.map((t) => el('span', { style: `--c:${t.color}` }, el('i'), `${t.name} ${t.hits}/2`))));
  }
  if (g.fase === 'solucion') {
    const b = el('button', { type: 'button', class: 'btn claim gold ta-mgo', disabled: !can || g.listo }, g.listo ? 'Esperando a los demás' : 'Seguir');
    b.addEventListener('click', () => void send(c, { t: 'seguir', key: g.key }));
    parts.push(b);
  }
  c.screen(c.header(c.seat, el('div', { class: 'bar-right' }, el('div', { class: 'pts' }, `${g.porciones} de 6`))), ...parts);
  document.getElementById('app')!.className = `oca tarta ${g.fase}`;
}

async function send(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<void> {
  if (sending) return;
  sending = true;
  c.buzz(30);
  c.rerender();
  try {
    const r = await sendRetry(c, cmd);
    if (!r.ok) {
      tapped = null;
      if (r.msg) c.toast(r.msg, 'bad');
    }
  } finally {
    sending = false;
    c.rerender();
  }
}
