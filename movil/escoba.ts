/**
 * Escoba en el móvil: la mano propia (solo aquí). Se toca una carta; si suma 15 con la mesa salen
 * las maneras de llevársela (la tele resalta cada una) y se confirma, o se deja en la mesa.
 */
import type { EscobaPhoneView } from '../src/remote/protocol';
import { cardSvg } from '../src/cards/baraja';
import { pad, cycle } from './pad';
import { sendRetry, type GameCtx } from './ctx';

let sel: number | null = null;
let opt = 0;
let selKey = '';
let sending = false;

const url = (c: number | null) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cardSvg(c))}`;

export function renderEscoba(g: EscobaPhoneView, c: GameCtx): void {
  const { el } = c;
  if (selKey !== g.key) {
    sel = null;
    opt = 0;
  }
  selKey = g.key;
  const can = g.myTurn && !c.paused && !sending;
  const cur = g.hand.find((x) => x.card === sel) ?? null;
  // Opciones de la carta elegida: cada manera de sumar 15 y, al final, dejarla en la mesa.
  const opts = cur ? [...cur.takes.map((t) => ({ text: `Llevarse ${t.text}`, take: t.cards })), { text: 'Dejarla en la mesa', take: [] as number[] }] : [];
  if (opt >= opts.length) opt = 0;

  let title: string;
  let sub = g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase !== 'play') {
    title = g.phase === 'over' ? 'Fin de la partida' : 'Fin de la ronda';
    sub = g.result;
  } else if (g.myTurn) {
    title = cur ? (cur.takes.length ? '¿Qué te llevas?' : 'No suma 15') : '¡Te toca!';
    if (!cur) sub = 'Toca una carta. Las que tienen 15 se llevan algo de la mesa.';
  } else title = `Juega ${g.turnName}`;
  const status = el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  // La mesa en pequeño, para saber qué hay sin mirar la tele.
  const take = opts[opt]?.take ?? [];
  const table = el(
    'div',
    { class: 'es-mesa' },
    ...(g.table.length ? g.table.map((t) => el('img', { src: url(t.card), alt: '', class: take.includes(t.card) ? 'on' : '' })) : [el('span', { class: 'es-vacia' }, 'Mesa vacía')]),
  );

  const hand = el(
    'div',
    { class: 'es-mano' },
    ...g.hand.map((x) => {
      const b = el('button', { type: 'button', class: `es-mcard${sel === x.card ? ' sel' : ''}`, disabled: !can, 'aria-label': x.name }, el('img', { src: url(x.card), alt: '' }), x.takes.length ? el('span', { class: 'es-15' }, '15') : null);
      b.addEventListener('click', () => {
        c.buzz(15);
        sel = sel === x.card ? null : x.card;
        opt = 0;
        c.rerender();
        if (sel !== null) void c.send({ t: 'look', key: g.key, card: sel, opt: x.takes.length ? 0 : -1 });
      });
      return b;
    }),
  );

  const parts: (HTMLElement | null)[] = [status, table, hand];
  if (cur && g.myTurn) {
    parts.push(
      pad(c, {
        can,
        count: opts.length,
        prevLabel: 'Opción anterior',
        nextLabel: 'Opción siguiente',
        onStep: (d) => {
          opt = cycle(opt, d, opts.length);
          c.rerender();
          void c.send({ t: 'look', key: g.key, card: cur.card, opt: opt < cur.takes.length ? opt : -1 });
        },
        action: opts[opt].text,
        onAction: () => void send(c, { t: 'play', key: g.key, card: cur.card, take: opts[opt].take }),
      }),
    );
  }
  parts.push(el('div', { class: 'dom-people' }, ...g.players.map((p) => el('span', { class: `dom-p${p.turn ? ' is-turn' : ''}`, style: `--c:${p.color}` }, el('i'), `${p.me ? 'Tú' : p.name} · ${p.score}/${g.target}`))));
  const me = g.players.find((p) => p.me);
  c.screen(c.header(c.seat, me ? el('div', { class: 'bar-right' }, el('div', { class: 'pts' }, `${me.score}/${g.target}`)) : undefined), ...parts.filter(Boolean));
  document.getElementById('app')!.className = 'oca escoba';
}

async function send(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<void> {
  if (sending) return;
  sending = true;
  c.buzz(30);
  c.rerender();
  try {
    const r = await sendRetry(c, cmd);
    if (!r.ok && r.msg) c.toast(r.msg, 'bad');
    else {
      sel = null;
      opt = 0;
    }
  } finally {
    sending = false;
    c.rerender();
  }
}
