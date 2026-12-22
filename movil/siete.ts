/**
 * Siete y media en el móvil: tus cartas grandes (la tapada solo se ve aquí) y lo que llevas. En tu
 * turno, primero «¿Cuántos garbanzos pones?» con tres botones grandes y luego «Otra» y «Me planto».
 * Directriz de Javi: las cartas ocupan lo que sobra y los botones, lo justo pero grandes.
 */
import type { SietePhoneView } from '../src/remote/protocol';
import { cardSvg } from '../src/cards/baraja';
import { sendRetry, type GameCtx } from './ctx';

let sending = false;

const url = (c: number) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cardSvg(c))}`;

function pointsText(h: number): string {
  const whole = Math.floor(h / 2);
  if (h % 2 === 0) return String(whole);
  return whole ? `${whole} y media` : 'media';
}

const PEA = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4 C30 4 36 12 36 21 C36 31 29 37 20 37 C11 37 4 31 4 22 C4 16 7 12 10 10 L7 4 L14 7 C16 5 18 4 20 4Z" fill="#E9C77B" stroke="#7A5524" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 9 Q25 18 19 30" stroke="#B98A42" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M27 11 Q31 15 31 20" stroke="#FFF1C9" stroke-width="3" fill="none" stroke-linecap="round"/></svg>';

export function renderSiete(g: SietePhoneView, c: GameCtx): void {
  const { el } = c;
  const can = g.myTurn && !c.paused && !sending;
  const playing = g.phase === 'play' || g.phase === 'bank';
  // Mientras la tele enseña la carta que has pedido, sigue siendo tu turno: los botones esperan, no se van.
  const mine = g.myTurn || (playing && g.status === 'play' && !!g.players.find((p) => p.me)?.turn);

  let title: string;
  // En tu turno, solo lo que hace falta para decidir: el resto ya está en la tele.
  let sub = !mine ? g.last : g.needBet ? '' : g.isBank ? 'Ganas los empates.' : '';
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase === 'over') {
    title = 'Fin de la partida';
    sub = g.result;
  } else if (g.phase === 'hand') {
    title = g.delta > 0 ? `¡Ganas ${g.delta} garbanzo${g.delta > 1 ? 's' : ''}!` : g.delta < 0 ? `Pierdes ${-g.delta} garbanzo${g.delta < -1 ? 's' : ''}` : 'Fin de la mano';
  } else if (mine) title = g.needBet ? '¿Cuántos garbanzos pones?' : g.isBank ? 'Juegas la banca' : '¡Te toca!';
  else if (g.status === 'out') title = 'Sin garbanzos: esta mano miras';
  else title = `Juega ${g.turnName}`;
  const status = el('div', { class: `dom-status${mine && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  const parts: HTMLElement[] = [status];
  if (g.cards.length) {
    const bust = g.points > 15;
    const ended = g.phase === 'hand' || g.phase === 'over';
    const put = g.bet && !ended && !bust ? ` · pones ${g.bet}` : '';
    const label = bust ? `Te has pasado: ${pointsText(g.points)}` : g.points === 15 ? '¡Siete y media!' : `Llevas ${pointsText(g.points)}`;
    parts.push(
      el(
        'div',
        { class: 'sm-tray', style: `--k:${Math.max(2, g.cards.length)}` },
        el(
          'div',
          { class: 'sm-mcards' },
          ...g.cards.map((card, k) =>
            el('div', { class: `sm-mcard${k === 0 ? ' hidden' : ''}` }, el('img', { src: url(card), alt: k === 0 ? 'Tu carta tapada' : '' }), k === 0 ? el('span', { class: 'sm-tag' }, 'Tapada') : null),
          ),
        ),
        el('div', { class: `sm-pts${bust ? ' bust' : ''}` }, label + put),
      ),
    );
  } else if (playing) parts.push(el('div', { class: 'pk-wait' }, el('p', {}, g.status === 'out' ? 'Te has quedado sin garbanzos. Mira la tele.' : 'Repartiendo…')));

  if (playing && g.myTurn && g.needBet) {
    parts.push(
      el(
        'div',
        { class: 'sm-bets' },
        ...[1, 2, 3].map((k) => {
          const b = el('button', { type: 'button', class: 'btn claim gold sm-betbtn', disabled: !can || k > g.maxBet, 'aria-label': `Poner ${k} garbanzo${k > 1 ? 's' : ''}` }, el('span', { class: 'sm-peas', html: PEA.repeat(k) }), el('strong', {}, String(k)));
          b.addEventListener('click', () => void send(c, { t: 'bet', key: g.key, k }));
          return b;
        }),
      ),
    );
  } else if (playing && mine) {
    const otra = el('button', { type: 'button', class: 'btn claim gold sm-otra', disabled: !can }, sending ? 'Un momento…' : 'Otra');
    otra.addEventListener('click', () => void send(c, { t: 'draw', key: g.key }));
    const planto = el('button', { type: 'button', class: 'btn sec sm-planto', disabled: !can }, 'Me planto');
    planto.addEventListener('click', () => void send(c, { t: 'stand', key: g.key }));
    parts.push(el('div', { class: 'sm-btns' }, otra, planto));
  } else if (g.phase === 'hand') {
    parts.push(el('div', { class: 'sm-wait' }, 'La siguiente mano se reparte en la tele.'));
  } else if (playing && g.status !== 'out') {
    parts.push(el('div', { class: 'sm-wait' }, g.isBank ? 'Llevas la banca: juegas la última.' : g.status === 'stand' ? 'Te has plantado. Mira la tele.' : g.status === 'bust' ? 'Esta mano ya está perdida.' : 'Mira la tele: cuando te toque, pides aquí.'));
  }

  const right = el('div', { class: 'bar-right' }, el('div', { class: 'pts sm-chipbar' }, el('span', { html: PEA }), String(g.chips)));
  c.screen(c.header(c.seat, right), ...parts);
  document.getElementById('app')!.className = 'oca siete';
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
