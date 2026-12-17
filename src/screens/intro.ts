/**
 * Portada al abrir la app: abanico de juegos, el nombre y la firma del autor.
 * Entra una sola vez (sin bucles) y pasa sola al inicio; OK, Atrás o un clic la saltan.
 */
import type { App, Screen } from '../app';
import { play } from '../core/audio';
import type { GameId } from '../games/types';
import { bakeImg } from '../ui/bake';
import { cardArt } from '../ui/cards';
import { h } from '../ui/dom';

/** Juegos del abanico, de izquierda a derecha. */
const FAN: GameId[] = ['oca', 'domino', 'parchis', 'escoba', 'bingo'];
/** Tiempo que se queda la portada si nadie toca nada. */
const STAY_MS = 6500;

export const AUTHOR = 'Carlos Javier Ruiz Bermúdez';

export function introScreen(app: App): Screen {
  let gone = false;
  const go = () => {
    if (gone) return;
    gone = true;
    clearTimeout(timer);
    app.goHome();
  };
  const timer = setTimeout(go, app.settings.minimal ? 3000 : STAY_MS);
  const fan = h(
    'div',
    { class: 'intro-fan', 'aria-hidden': 'true' },
    ...FAN.map((g, i) =>
      h('span', { class: 'intro-card', style: `--i:${i - (FAN.length - 1) / 2};z-index:${10 - Math.abs(i - (FAN.length - 1) / 2)}` }, bakeImg(cardArt(g))),
    ),
  );
  const el = h(
    'div',
    { class: 'screen intro' },
    h('div', { class: 'intro-frame', 'aria-hidden': 'true' }),
    fan,
    h(
      'div',
      { class: 'intro-title' },
      h('h1', {}, 'La Mesa Camilla'),
      h('div', { class: 'intro-rule', 'aria-hidden': 'true' }, h('i'), h('b'), h('i')),
      h('p', { class: 'lema' }, 'Los juegos de siempre, en el sofá de siempre'),
    ),
    h(
      'div',
      { class: 'intro-sign' },
      h('span', { class: 'by' }, 'Aplicación desarrollada por'),
      h('span', { class: 'author' }, AUTHOR),
    ),
    h(
      'button',
      {
        class: 'intro-go focus-no-grow',
        type: 'button',
        'data-autofocus': true,
        onclick: () => {
          play('click');
          go();
        },
      },
      h('span', { class: 'key' }, 'OK'),
      'Empezar',
    ),
  );
  return { el, back: go, destroy: () => clearTimeout(timer) };
}
