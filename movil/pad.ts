/**
 * El móvil como mando (directriz de Javi: siempre que se pueda, el juego se ve en la tele y el
 * móvil solo manda). Tres botones que ocupan la pantalla: anterior, la acción y siguiente. Encima,
 * una tarjeta corta dice qué está elegido; la tele lo señala en grande.
 */
import type { GameCtx } from './ctx';

export const ARROW_L = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const ARROW_R = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4 8 8-8 8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export interface PadOpts {
  can: boolean;
  /** Cuántas opciones hay (si es una, las flechas no hacen nada). */
  count: number;
  prevLabel?: string;
  nextLabel?: string;
  onStep(d: -1 | 1): void;
  action: string;
  onAction(): void;
  actionDisabled?: boolean;
}

export function pad(c: GameCtx, o: PadOpts): HTMLElement {
  const { el } = c;
  const arrows = o.can && o.count > 1;
  const left = el('button', { type: 'button', class: 'btn pad', disabled: !arrows, 'aria-label': o.prevLabel ?? 'Anterior', html: ARROW_L });
  const mid = el('button', { type: 'button', class: 'btn claim gold pad drop', disabled: !o.can || o.actionDisabled }, o.action);
  const right = el('button', { type: 'button', class: 'btn pad', disabled: !arrows, 'aria-label': o.nextLabel ?? 'Siguiente', html: ARROW_R });
  left.addEventListener('click', () => {
    c.buzz(12);
    o.onStep(-1);
  });
  right.addEventListener('click', () => {
    c.buzz(12);
    o.onStep(1);
  });
  mid.addEventListener('click', () => o.onAction());
  return el('div', { class: `raya-pad${o.can ? '' : ' off'}` }, left, mid, right);
}

/** Siguiente posición en una lista circular. */
export function cycle(i: number, d: number, n: number): number {
  return (((i + d) % n) + n) % n;
}
