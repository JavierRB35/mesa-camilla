/**
 * La Pocha en el móvil: tu mano (las que se pueden echar, resaltadas), el triunfo y lo que llevas.
 * Al pedir, números grandes de 0 a las cartas de la ronda (el que haría cuadrar, apagado). Al jugar,
 * se elige carta tocándola o con las flechas y se echa con el botón grande.
 */
import type { PochaPhoneView } from '../src/remote/protocol';
import { cardName, cardSvg } from '../src/cards/baraja';
import { cycle, pad } from './pad';
import { sendRetry, type GameCtx } from './ctx';

let sel: number | null = null;
let selKey = '';
let sending = false;

const url = (c: number) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cardSvg(c))}`;

export function renderPocha(g: PochaPhoneView, c: GameCtx): void {
  const { el } = c;
  const hand = g.hand;
  const order = hand.filter((x) => g.legal.includes(x));
  if (selKey !== g.key || sel === null || !g.legal.includes(sel)) sel = order[0] ?? null;
  selKey = g.key;
  const can = g.myTurn && !c.paused && !sending;
  const playing = g.phase === 'play';

  let title: string;
  let sub = g.myTurn ? '' : g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase === 'over') {
    title = 'Fin de la partida';
    sub = g.result;
  } else if (g.phase === 'round') {
    title = g.delta === null ? 'Fin de la ronda' : g.delta > 0 ? `¡Aciertas! +${g.delta}` : `Fallas: ${g.delta}`;
    sub = 'La siguiente ronda se reparte en la tele.';
  } else if (g.needBid && g.myTurn) {
    title = '¿Cuántas bazas harás?';
    sub = g.forbid !== null ? `${g.forbid} no puede ser: la suma cuadraría.` : '';
  } else if (g.myTurn) title = g.trick.length ? '¡Te toca! Echa una carta' : '¡Te toca! Sales tú';
  else title = g.phase === 'bid' ? `Pide ${g.turnName}` : `Juega ${g.turnName}`;
  const parts: HTMLElement[] = [el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null)];

  parts.push(
    el(
      'div',
      { class: 'po-mmesa' },
      el('span', { class: 'po-mtrump' }, el('img', { src: url(g.trumpCard), alt: '' }), el('span', {}, 'Triunfo', el('br'), el('b', {}, g.trumpName))),
      el('span', { class: 'po-mme' }, el('small', {}, `Ronda ${g.round} de ${g.rounds}`), el('b', {}, g.myBid === null ? `${g.cards} ${g.cards === 1 ? 'carta' : 'cartas'}` : `Pides ${g.myBid} · llevas ${g.myWon}`)),
    ),
  );
  if (playing && g.trick.length) parts.push(el('div', { class: 'po-mtrick' }, ...g.trick.map((t) => el('span', { class: 'po-mplay' }, el('img', { src: url(t.card), alt: '' }), el('span', {}, t.name)))));

  parts.push(
    el(
      'div',
      { class: `po-mhand${hand.length > 8 ? ' many' : hand.length > 4 ? ' mid' : ''}` },
      ...hand.map((x) => {
        const ok = g.legal.includes(x);
        const b = el('button', { type: 'button', class: `po-mcard${sel === x && playing && g.myTurn ? ' sel' : ''}${playing && g.myTurn && !ok ? ' off' : ''}`, disabled: !can || !playing || !ok, 'aria-label': cardName(x), 'aria-pressed': String(playing && g.myTurn && sel === x) }, el('img', { src: url(x), alt: '' }));
        b.addEventListener('click', () => {
          c.buzz(15);
          sel = x;
          c.rerender();
        });
        return b;
      }),
    ),
  );

  if (g.needBid && g.myTurn) {
    parts.push(
      el(
        'div',
        { class: `po-mbids${g.cards > 5 ? ' many' : ''}` },
        ...Array.from({ length: g.cards + 1 }, (_, k) => {
          const no = g.forbid === k;
          const b = el('button', { type: 'button', class: 'btn claim gold po-mbid', disabled: !can || no, 'aria-label': no ? `${k}: no se puede` : `Pedir ${k}` }, String(k));
          b.addEventListener('click', () => void send(c, { t: 'bid', key: g.key, k }));
          return b;
        }),
      ),
    );
  } else if (playing && g.myTurn && sel !== null) {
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
  }

  c.screen(c.header(c.seat, el('div', { class: 'bar-right' }, el('div', { class: 'pts' }, `${g.score} ${Math.abs(g.score) === 1 ? 'punto' : 'puntos'}`))), ...parts);
  document.getElementById('app')!.className = 'oca pocha';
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
