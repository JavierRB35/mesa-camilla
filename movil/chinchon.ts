/**
 * Chinchón en el móvil: la mano propia, ya ordenada en jugadas (con marco) y lo suelto aparte.
 * Primero se roba con dos botones grandes (mazo o descarte); luego se elige qué tirar con las
 * flechas o tocando la carta, y se tira o se cierra.
 */
import type { ChinchonPhoneView } from '../src/remote/protocol';
import { cardSvg } from '../src/cards/baraja';
import { cycle, pad } from './pad';
import { sendRetry, type GameCtx } from './ctx';

let sel: number | null = null;
let selKey = '';
let sending = false;

const url = (c: number | null) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cardSvg(c))}`;

export function renderChinchon(g: ChinchonPhoneView, c: GameCtx): void {
  const { el } = c;
  const opts = g.options;
  if (selKey !== g.key || (sel !== null && !opts.some((o) => o.card === sel))) {
    // Se propone la que deja menos suelto (sin tirar la que se acaba de coger).
    const pick = [...opts].filter((o) => o.card !== g.took).sort((a, b) => a.left - b.left)[0];
    sel = pick?.card ?? null;
  }
  selKey = g.key;
  const can = g.myTurn && !c.paused && !sending;

  let title: string;
  let sub = g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.out) {
    title = 'Estás fuera';
    sub = 'Mira la partida en la tele.';
  } else if (g.phase === 'round' || g.phase === 'over') {
    title = g.phase === 'over' ? 'Fin de la partida' : 'Fin de la ronda';
    sub = g.result;
  } else if (g.myTurn) title = g.phase === 'draw' ? '¡Te toca! Roba una carta' : '¿Qué carta tiras?';
  else title = `Juega ${g.turnName}`;
  const status = el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  const cur = opts.find((o) => o.card === sel) ?? null;
  const hand = el(
    'div',
    { class: 'ch-mano' },
    ...g.groups
      .filter((gr) => gr.length)
      .map((gr, k, all) =>
        el(
          'div',
          { class: `ch-grupo${k === all.length - 1 && g.loose > 0 ? ' suelto' : ''}` },
          ...gr.map((x) => {
            const b = el('button', { type: 'button', class: `ch-mcard${sel === x && g.phase === 'discard' && g.myTurn ? ' sel' : ''}${g.took === x ? ' nueva' : ''}`, disabled: !can || g.phase !== 'discard', 'aria-label': opts.find((o) => o.card === x)?.name ?? '' }, el('img', { src: url(x), alt: '' }));
            b.addEventListener('click', () => {
              c.buzz(15);
              sel = x;
              c.rerender();
            });
            return b;
          }),
        ),
      ),
  );
  const info = el('div', { class: 'ch-info' }, `Suelto: ${g.loose} puntos`);

  const parts: HTMLElement[] = [status, info, hand];
  if (g.myTurn && g.phase === 'draw') {
    const a = el('button', { type: 'button', class: 'btn claim gold ch-draw', disabled: !can }, 'Robar del mazo');
    a.addEventListener('click', () => void send(c, { t: 'draw', key: g.key, from: 'mazo' }));
    const row = el('div', { class: 'ch-draws' }, a);
    if (g.top !== null) {
      const b = el('button', { type: 'button', class: 'btn sec ch-draw desc', disabled: !can }, el('img', { src: url(g.top), alt: '' }), el('span', {}, `Coger ${g.topName}`));
      b.addEventListener('click', () => void send(c, { t: 'draw', key: g.key, from: 'descarte' }));
      row.append(b);
    }
    parts.push(row);
  }
  if (g.myTurn && g.phase === 'discard' && cur) {
    const order = g.groups.flat();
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
        action: `Tirar ${cur.name}`,
        onAction: () => void send(c, { t: 'discard', key: g.key, card: cur.card, close: false }),
      }),
    );
    if (cur.close) {
      const cl = el('button', { type: 'button', class: 'btn claim ch-close', disabled: !can }, `Tirar y cerrar (quedan ${cur.left})`);
      cl.addEventListener('click', () => void send(c, { t: 'discard', key: g.key, card: cur.card, close: true }));
      parts.push(cl);
    } else parts.push(el('div', { class: 'ch-hint' }, `Tirando esta te quedan ${cur.left} sueltos. Para cerrar, 5 o menos.`));
  }
  parts.push(el('div', { class: 'dom-people' }, ...g.players.map((p) => el('span', { class: `dom-p${p.turn ? ' is-turn' : ''}`, style: `--c:${p.color}` }, el('i'), `${p.me ? 'Tú' : p.name} · ${p.out ? 'fuera' : p.score}`))));
  const me = g.players.find((p) => p.me);
  c.screen(c.header(c.seat, me ? el('div', { class: 'bar-right' }, el('div', { class: 'pts' }, me.out ? 'Fuera' : `${me.score}/${g.limit}`)) : undefined), ...parts);
  document.getElementById('app')!.className = 'oca chinchon';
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
