/**
 * Tute y Brisca en el móvil: la mano propia (las que se pueden echar, resaltadas), el triunfo y
 * la pareja. Se elige carta con las flechas o tocándola y se echa; cuando toca, también
 * cantar o cambiar el siete.
 */
import type { TutePhoneView } from '../src/remote/protocol';
import { cardName, cardSvg } from '../src/cards/baraja';
import { cycle, pad } from './pad';
import { sendRetry, type GameCtx } from './ctx';

let sel: number | null = null;
let selKey = '';
let sending = false;

const url = (c: number | null) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cardSvg(c))}`;

export function renderTute(g: TutePhoneView, c: GameCtx): void {
  const { el } = c;
  const hand = [...g.hand].sort((a, b) => a - b);
  const order = hand.filter(x => g.legal.includes(x));
  if (selKey !== g.key || sel === null || !g.legal.includes(sel)) sel = order[0] ?? null;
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
  const mate = g.players.find(p => p.mate);
  parts.push(el('div', { class: 'tu-mesa' },
    el('strong', {}, `Triunfo: ${g.trumpName}`),
    g.strict ? el('span', {}, 'Asistir y montar') : null,
    mate ? el('span', {}, `Pareja: ${mate.name}`) : null,
  ));
  parts.push(
    el(
      'div',
      { class: `tu-mano${hand.length > 8 ? ' many full' : hand.length > 6 ? ' many' : ''}` },
      ...hand.map((x) => {
        const ok = g.legal.includes(x);
        const b = el('button', { type: 'button', class: `tu-m${sel === x && g.myTurn ? ' sel' : ''}${g.myTurn && !ok ? ' off' : ''}`, disabled: !can || !ok, 'aria-label': cardName(x), 'aria-pressed': String(g.myTurn && sel === x) }, el('img', { src: url(x), alt: '' }));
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
    const chosen = sel;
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
        action: `Echar ${cardName(chosen)}`,
        onAction: () => void send(c, { t: 'play', key: g.key, card: chosen }),
      }),
    );
    const extra: HTMLElement[] = [];
    if (g.tute) extra.push(btn(c, '¡Cantar tute!', can, { t: 'sing', key: g.key, what: 'tute' }));
    for (const s of g.sing) extra.push(btn(c, s.label, can, { t: 'sing', key: g.key, what: s.suit }));
    if (g.swap) extra.push(btn(c, 'Cambiar el siete', can, { t: 'swap', key: g.key }));
    if (extra.length) parts.push(el('div', { class: 'tu-extra' }, ...extra));
  }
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
