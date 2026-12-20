import { paso } from './gestos';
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
  const control = el('div', { class: `raya-pad${o.can ? '' : ' off'}` }, left, mid, right);
  if (o.can) {
    // Deslizar solo selecciona, incluso sobre el botón de confirmar.
    let origin: PointerEvent | null = null;
    let moved = false;
    control.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      origin = e;
      moved = false;
    });
    control.addEventListener('pointermove', e => {
      if (origin?.pointerId !== e.pointerId) return;
      const dx = e.clientX - origin.clientX, dy = e.clientY - origin.clientY;
      if (Math.hypot(dx, dy) > 14) moved = true;
      if (arrows) control.dataset.direction = String(paso(dx, dy));
    });
    control.addEventListener('pointercancel', () => {
      origin = null;
      moved = true;
      delete control.dataset.direction;
    });
    control.addEventListener('pointerup', e => {
      if (origin?.pointerId !== e.pointerId) return;
      const dx = e.clientX - origin.clientX, dy = e.clientY - origin.clientY;
      const button = (origin.target as Element).closest('button');
      origin = null;
      delete control.dataset.direction;
      if (Math.hypot(dx, dy) > 14) moved = true;
      const direction = paso(dx, dy);
      if (direction && arrows) {
        c.buzz(12);
        o.onStep(direction);
      } else if (!moved && e.pointerType === 'touch' && button && control.contains(button)) {
        const rect = button.getBoundingClientRect();
        if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) button.click();
      }
    });
    // Evita el clic sintético posterior al toque. Ratón y teclado conservan el clic nativo.
    control.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    control.addEventListener('click', e => {
      if (moved && e.detail > 0) e.stopImmediatePropagation();
    }, true);
  }
  return control;
}

/** Siguiente posición en una lista circular. */
export function cycle(i: number, d: number, n: number): number {
  return (((i + d) % n) + n) % n;
}

/**
 * Mapa pequeño del tablero (Damas, Damas chinas), opcional. Directriz de Javi: si el móvil solo
 * hace de mando, los botones lo más grandes posible; el tablero se mira en la tele. Quien quiera el
 * mapa lo abre con «Ver mapa» y el móvil lo recuerda.
 */
const MAP_KEY = 'mc-mapa';
export function mapShown(): boolean {
  try {
    return localStorage.getItem(MAP_KEY) === '1';
  } catch {
    return false;
  }
}
export function mapToggle(c: GameCtx): HTMLElement {
  const on = mapShown();
  return c.el(
    'button',
    {
      type: 'button',
      class: 'btn sec damas-back map-btn',
      'aria-pressed': on ? 'true' : 'false',
      onclick: () => {
        c.buzz(12);
        try {
          localStorage.setItem(MAP_KEY, on ? '0' : '1');
        } catch {
          /* sin almacenamiento: no pasa nada */
        }
        c.rerender();
      },
    },
    on ? 'Ocultar mapa' : 'Ver mapa',
  );
}
