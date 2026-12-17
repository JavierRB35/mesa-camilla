/**
 * Cinquillo en el móvil: la mano propia, con las cartas que se pueden poner levantadas. Las flechas
 * recorren solo esas (la tele las señala en su fila) y el botón grande la pone. Si no hay jugada, la
 * tele pasa sola.
 */
import type { CinquilloPhoneView } from '../src/remote/protocol';
import { cardSvg, SUIT_COLOR } from '../src/cards/baraja';
import { cycle, pad } from './pad';
import { sendRetry, type GameCtx } from './ctx';

let sel: number | null = null;
let selKey = '';
let sending = false;

const url = (c: number) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cardSvg(c))}`;

export function renderCinquillo(g: CinquilloPhoneView, c: GameCtx): void {
  const { el } = c;
  const playable = g.hand.filter((x) => x.can).map((x) => x.card);
  if (selKey !== g.key || (sel !== null && !playable.includes(sel))) sel = playable[0] ?? null;
  selKey = g.key;
  const can = g.myTurn && !c.paused && !sending;

  let title: string;
  let sub = g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase !== 'play') {
    title = g.phase === 'over' ? 'Fin de la partida' : 'Fin de la ronda';
    sub = g.result;
  } else if (g.myTurn) title = playable.length ? '¡Te toca!' : 'No tienes carta para poner';
  else title = `Juega ${g.turnName}`;
  const status = el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  // Las cuatro filas en pequeño: qué va abierto en cada palo.
  const rows = el(
    'div',
    { class: 'ci-mini' },
    ...g.rows.map((r, suit) => el('div', { class: 'ci-mrow' }, ...Array.from({ length: 10 }, (_, p) => el('i', { class: r && p >= r[0] && p <= r[1] ? 'on' : '', style: `--c:${SUIT_COLOR[suit]}` })))),
  );

  const look = (card: number) => void c.send({ t: 'look', key: g.key, card });
  const hand = el(
    'div',
    { class: `ci-mano${g.hand.length > 10 ? ' many' : ''}` },
    ...g.hand.map((x) => {
      const b = el('button', { type: 'button', class: `ci-mcard${x.can && g.myTurn ? ' can' : ''}${sel === x.card && g.myTurn ? ' sel' : ''}`, disabled: !can || !x.can, 'aria-label': x.name }, el('img', { src: url(x.card), alt: '' }));
      b.addEventListener('click', () => {
        c.buzz(15);
        sel = x.card;
        c.rerender();
        look(x.card);
      });
      return b;
    }),
  );

  const parts: HTMLElement[] = [status, rows, hand];
  if (g.myTurn && playable.length && sel !== null) {
    const cur = g.hand.find((x) => x.card === sel)!;
    parts.push(
      pad(c, {
        can,
        count: playable.length,
        prevLabel: 'Carta anterior',
        nextLabel: 'Carta siguiente',
        onStep: (d) => {
          sel = playable[cycle(playable.indexOf(sel!), d, playable.length)];
          c.rerender();
          look(sel);
        },
        action: `Poner ${cur.name}`,
        onAction: () => void send(c, { t: 'play', key: g.key, card: sel }),
      }),
    );
  }
  parts.push(el('div', { class: 'dom-people' }, ...g.players.map((p) => el('span', { class: `dom-p${p.turn ? ' is-turn' : ''}`, style: `--c:${p.color}` }, el('i'), `${p.me ? 'Tú' : p.name} · ${p.cards} cartas`))));
  const me = g.players.find((p) => p.me);
  c.screen(c.header(c.seat, me ? el('div', { class: 'bar-right' }, el('div', { class: 'pts' }, `${me.wins}/${g.target}`)) : undefined), ...parts);
  document.getElementById('app')!.className = 'oca cinquillo';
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
