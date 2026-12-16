/**
 * Clics de más (sobre todo en la tele, con ratón o mando de aire).
 *
 * - El botón OK de un mando llega como Intro; si se queda pulsado un instante, Android repite la
 *   tecla y cada repetición «pulsaba» otra vez el botón (en un candado saltaban varios números).
 * - Algunos ratones y mandos mandan dos clics casi a la vez.
 *
 * - Algunas teles convierten el botón del ratón también en la tecla OK (Intro): el clic pulsaba el
 *   botón bajo el puntero y, además, el que tuviera el foco.
 *
 * Aquí se ignoran las teclas repetidas que activan botones, un Intro que llega pegado a un clic de
 * ratón o toque (< `POINTER_KEY_MS`) y un segundo clic sobre el mismo elemento en menos de
 * `DOUBLE_MS` (nadie pulsa a propósito tan deprisa; en una tablet no cambia nada).
 */
export const POINTER_KEY_MS = 400;
export const DOUBLE_MS = 140;

export function installClickGuard(target: Pick<EventTarget, 'addEventListener'> = window): void {
  let lastPointer = -Infinity;
  const onPointer = (e: Event) => { lastPointer = e.timeStamp; };
  target.addEventListener('pointerdown', onPointer, true);
  target.addEventListener('pointerup', onPointer, true);
  target.addEventListener('keydown', (ev) => {
    const e = ev as KeyboardEvent;
    const activates = e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar';
    if (activates && (e.repeat || e.timeStamp - lastPointer < POINTER_KEY_MS)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  let lastEl: EventTarget | null = null;
  let lastT = -Infinity;
  target.addEventListener('click', (e) => {
    const el = (e.target as Element | null)?.closest?.('button, [role="button"], .hs, a') ?? e.target;
    if (el === lastEl && e.timeStamp - lastT < DOUBLE_MS) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    lastEl = el;
    lastT = e.timeStamp;
  }, true);
}
