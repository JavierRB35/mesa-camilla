/**
 * El Burro en el móvil: tus cuatro cartas, grandes, y aparte el botón «¡Burro!». Tocar una carta la
 * pasa al de tu derecha (la tele espera a que hayan pasado todos). El botón queda lejos de las cartas
 * para no pulsarlo sin querer: hacerlo sin tener cuatro iguales cuesta una letra.
 * Directriz de Javi: las cartas ocupan lo que sobra y el botón, lo justo pero grande.
 */
import type { BurroPhoneView } from '../src/remote/protocol';
import { cardSvg } from '../src/cards/baraja';
import { sendRetry, type GameCtx } from './ctx';

let sending = false;

const url = (c: number) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cardSvg(c))}`;

export function renderBurro(g: BurroPhoneView, c: GameCtx): void {
  const { el } = c;
  const playing = g.phase === 'pass' || g.phase === 'burro';
  const n = g.players.length;
  const letter = (k: number) => g.word[k - 1] ?? '';

  let title: string;
  let sub = '';
  let urgent = false;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase === 'over') {
    title = 'Fin de la partida';
    sub = g.result;
  } else if (g.phase === 'hand') {
    title = g.lostName && g.lostMe ? `Te llevas la ${letter(g.letters)}` : g.lostName ? `${g.lostName} se lleva una letra` : 'Fin de la mano';
    sub = 'La siguiente mano se reparte en la tele.';
  } else if (g.phase === 'burro') {
    if (g.called === 1) {
      title = '¡Has cantado Burro!';
      sub = 'Ahora pulsan los demás.';
    } else if (g.called) {
      title = `Has pulsado el ${g.called}.º`;
      sub = 'Mira la tele: el último se lleva la letra.';
    } else {
      title = `¡${g.firstName} ha cantado Burro!`;
      sub = '¡Pulsa ya!';
      urgent = true;
    }
  } else if (g.picked !== null) {
    title = 'Pasada';
    sub = `Esperando a los demás: ${g.passed} de ${n}.`;
  } else {
    title = 'Toca la carta que pasas';
    sub = g.lostWhy === 'falso' && g.lostName ? (g.lostMe ? `Sin cuatro iguales: te llevas la ${letter(g.letters)}.` : `${g.lostName} pulsó sin tener cuatro iguales.`) : 'Junta cuatro iguales.';
  }
  const status = el('div', { class: `dom-status${urgent ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  const canPass = g.phase === 'pass' && g.picked === null && !c.paused && !sending && !g.busy;
  const hand = el(
    'div',
    { class: 'bu-mhand' },
    ...g.cards.map((card) => {
      const isPicked = g.picked === card;
      const b = el(
        'button',
        { type: 'button', class: `bu-mcard${isPicked ? ' picked' : ''}${g.fresh === card && g.phase === 'pass' && g.picked === null ? ' fresh' : ''}`, disabled: !canPass, 'aria-label': isPicked ? 'La que pasas' : 'Pasar esta carta' },
        el('img', { src: url(card), alt: '' }),
        isPicked ? el('span', { class: 'bu-tag' }, 'La pasas') : g.fresh === card && g.phase === 'pass' && g.picked === null ? el('span', { class: 'bu-tag new' }, 'Nueva') : null,
      );
      b.addEventListener('click', () => void send(c, { t: 'pass', key: g.key, card }));
      return b;
    }),
  );

  const parts: HTMLElement[] = [status, hand];
  if (playing) {
    const can = !c.paused && !sending && !g.busy && !g.called;
    const burro = el('button', { type: 'button', class: `btn claim bu-burro${urgent ? ' now' : ''}`, disabled: !can }, g.called ? '✓ Pulsado' : '¡Burro!');
    burro.addEventListener('click', () => void send(c, { t: 'burro', key: g.key }));
    parts.push(el('div', { class: 'bu-gap' }), burro);
  }

  const right = el('div', { class: 'bar-right' }, el('div', { class: 'pts bu-mword', 'aria-label': g.letters ? `Llevas ${g.word.slice(0, g.letters)}` : 'Sin letras' }, ...[...g.word].map((l, k) => el('span', { class: k < g.letters ? 'on' : '' }, l))));
  c.screen(c.header(c.seat, right), ...parts);
  document.getElementById('app')!.className = 'oca burro';
}

async function send(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<void> {
  if (sending) return;
  sending = true;
  c.buzz(cmd.t === 'burro' ? 60 : 25);
  c.rerender();
  try {
    const r = await sendRetry(c, cmd);
    if (!r.ok && r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}
