/**
 * Tute y Brisca en el móvil: la mano propia (las que se pueden echar, resaltadas), la baza en la
 * mesa y el triunfo. Se elige carta con las flechas o tocándola y se echa; cuando toca, también
 * cantar o cambiar el siete.
 */
import type { TutePhoneView } from '../src/remote/protocol';
import { cardShort, cardSvg } from '../src/cards/baraja';
import { cycle, pad } from './pad';
import { sendRetry, type GameCtx } from './ctx';

let sel: number | null = null;
let selKey = '';
let sending = false;

const url = (c: number | null) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cardSvg(c))}`;

export function renderTute(g: TutePhoneView, c: GameCtx): void {
  const { el } = c;
  if (selKey !== g.key || (sel !== null && !g.legal.includes(sel))) sel = g.legal[0] ?? null;
  selKey = g.key;
  const can = g.myTurn && !c.paused && !sending;
  let title: string;
  let sub = g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase !== 'play') {
    title = g.phase === 'over' ? 'Fin de la partida' : 'Fin de la mano';
    sub = g.result;
  } else if (g.myTurn) title = g.trick.length ? '¡Te toca! Echa una carta' : '¡Te toca! Sales tú';
  else title = `Juega ${g.turnName}`;
  const parts: HTMLElement[] = [el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null)];
  parts.push(
    el(
      'div',
      { class: 'tu-mesa' },
      el('div', { class: 'tu-triunfo' }, g.trumpCard !== null ? el('img', { src: url(g.trumpCard), alt: '' }) : null, el('span', {}, `Triunfo: ${g.trumpName}`), el('small', {}, g.deck ? `Mazo: ${g.deck}` : g.strict ? 'Asistir y montar' : 'Sin mazo')),
      ...g.trick.map((t) => el('div', { class: 'tu-baza' }, el('img', { src: url(t.card), alt: '' }), el('span', {}, t.name))),
    ),
  );
  parts.push(
    el(
      'div',
      { class: `tu-mano${g.hand.length > 6 ? ' many' : ''}` },
      ...g.hand.map((x) => {
        const ok = g.legal.includes(x);
        const b = el('button', { type: 'button', class: `tu-m${sel === x && g.myTurn ? ' sel' : ''}${g.myTurn && !ok ? ' off' : ''}`, disabled: !can || !ok, 'aria-label': cardShort(x) }, el('img', { src: url(x), alt: '' }));
        b.addEventListener('click', () => {
          c.buzz(15);
          sel = x;
          c.rerender();
        });
        return b;
      }),
    ),
  );
  if (g.myTurn && sel !== null) {
    const order = g.legal;
    parts.push(
      pad(c, {
        can,
        count: order.length,
        prevLabel: 'Carta anterior',
        nextLabel: 'Carta siguiente',
        onStep: (d) => {
          sel = order[cycle(order.indexOf(sel!), d, order.length)];
          c.rerender();
        },
        action: `Echar ${cardShort(sel)}`,
        onAction: () => void send(c, { t: 'play', key: g.key, card: sel }),
      }),
    );
    const extra: HTMLElement[] = [];
    if (g.tute) extra.push(btn(c, '¡Cantar tute!', can, { t: 'sing', key: g.key, what: 'tute' }));
    for (const s of g.sing) extra.push(btn(c, s.label, can, { t: 'sing', key: g.key, what: s.suit }));
    if (g.swap) extra.push(btn(c, 'Cambiar el siete', can, { t: 'swap', key: g.key }));
    if (extra.length) parts.push(el('div', { class: 'tu-extra' }, ...extra));
  }
  parts.push(el('div', { class: 'dom-people' }, ...g.players.map((p) => el('span', { class: `dom-p${p.turn ? ' is-turn' : ''}`, style: `--c:${p.color}` }, el('i'), p.me ? 'Tú' : p.mate ? `${p.name} (pareja)` : p.name))));
  c.screen(c.header(c.seat, el('div', { class: 'bar-right' }, el('div', { class: 'pts' }, g.score))), ...parts);
  document.getElementById('app')!.className = 'oca tute';
}

function btn(c: GameCtx, label: string, can: boolean, cmd: Record<string, unknown> & { t: string }): HTMLElement {
  const b = c.el('button', { type: 'button', class: 'btn sec tu-x', disabled: !can }, label);
  b.addEventListener('click', () => void send(c, cmd));
  return b;
}

async function send(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<void> {
  if (sending) return;
  sending = true;
  c.buzz(30);
  c.rerender();
  try {
    const r = await sendRetry(c, cmd);
    if (!r.ok && r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}
