/**
 * Mando de la tele (técnicas de Enigma TV, encargo 3):
 *  - Flechas: navegación espacial por el ámbito activo (el diálogo de encima o la pantalla).
 *  - En los tableros no se usa la genérica: los elementos con `data-cycle` dentro de un
 *    `[data-cycle-root]` se recorren en el orden que decide el juego (`data-order`).
 *  - El foco nunca se pierde: si desaparece, vuelve al mismo puesto o al primero.
 */
const FOCUSABLE = 'button:not([disabled]), [role="button"][tabindex]:not([aria-disabled="true"]), [tabindex="0"]';
const DIRS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export type Box = { x: number; y: number; w: number; h: number };

export function scope(doc: Document = document): ParentNode {
  const modals = [...doc.querySelectorAll<HTMLElement>('[aria-modal="true"]')];
  return modals.length ? modals[modals.length - 1] : (doc.querySelector('.screen.active') ?? doc);
}

function visible(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
}

export function focusables(doc: Document = document): HTMLElement[] {
  return [...scope(doc).querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
}

/**
 * El siguiente en la dirección `d`: menor distancia en la dirección + 2 × desvío lateral. Lo que solo
 * roza de lado paga un poco: en las rejillas las casillas se tocan y la diagonal empataba con la de enfrente.
 */
export function pickNext(from: Box, d: [number, number], cands: { box: Box; id: number }[]): number | null {
  const cx = from.x + from.w / 2;
  const cy = from.y + from.h / 2;
  const horiz = d[0] !== 0;
  let best: number | null = null;
  let bestScore = Infinity;
  // Lo enfocado crece un 8 % y pisa a su vecina: eso no la saca de la lista.
  const overlap = -Math.max(8, 0.1 * (horiz ? from.w : from.h));
  for (const c of cands) {
    const b = c.box;
    const gap = horiz ? (d[0] > 0 ? b.x - (from.x + from.w) : from.x - (b.x + b.w)) : d[1] > 0 ? b.y - (from.y + from.h) : from.y - (b.y + b.h);
    if (gap < overlap) continue;
    const side = horiz ? Math.max(0, b.y - (from.y + from.h), from.y - (b.y + b.h)) : Math.max(0, b.x - (from.x + from.w), from.x - (b.x + b.w));
    const shared = horiz ? Math.min(from.y + from.h, b.y + b.h) - Math.max(from.y, b.y) : Math.min(from.x + from.w, b.x + b.w) - Math.max(from.x, b.x);
    const graze = shared < 0.15 * (horiz ? Math.min(from.h, b.h) : Math.min(from.w, b.w));
    const score = Math.max(0, gap) + 2 * side + (graze ? 8 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = c.id;
    }
  }
  if (best !== null) return best;
  for (const c of cands) {
    const x = c.box.x + c.box.w / 2;
    const y = c.box.y + c.box.h / 2;
    const along = (x - cx) * d[0] + (y - cy) * d[1];
    if (along <= 4) continue;
    const across = Math.abs((x - cx) * d[1] + (y - cy) * d[0]);
    const score = along + 2 * across;
    if (score < bestScore) {
      bestScore = score;
      best = c.id;
    }
  }
  return best;
}

export function show(el: HTMLElement): void {
  el.focus({ preventScroll: true });
  // Listas que se mueven con transform (el inicio): ellas deciden cómo enseñar el elemento.
  const rail = el.closest<HTMLElement>('[data-rail]');
  if (rail) rail.dispatchEvent(new CustomEvent('rail-show', { detail: el }));
  else el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}

/** Dónde poner el foco si no lo tiene nadie: lo marcado con data-autofocus, si no lo primero que no sea salir. */
export function initialTarget(els: HTMLElement[]): HTMLElement | undefined {
  const isExit = (el: HTMLElement) => /^(volver|cerrar|atrás|salir|abandonar)\b/i.test((el.getAttribute('aria-label') ?? el.textContent ?? '').trim());
  return els.find((el) => el.hasAttribute('data-autofocus')) ?? els.find((el) => el.closest('[data-cycle-root]')) ?? els.find((el) => !isExit(el)) ?? els[0];
}

function cycleItems(root: Element): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('[data-cycle]')]
    .filter((el) => !(el as HTMLButtonElement).disabled && visible(el))
    .sort((a, b) => Number(a.dataset.order ?? 0) - Number(b.dataset.order ?? 0));
}

export function focusFirst(): void {
  const t = initialTarget(focusables());
  if (t) show(t);
}

export function installNav(doc: Document = document): void {
  // OK sin nada enfocado: enfoca lo que toca (sin pulsarlo).
  doc.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.defaultPrevented) return;
    const a = doc.activeElement;
    if (a && a !== doc.body && scope(doc).contains(a)) return;
    e.preventDefault();
    focusFirst();
  });
  doc.addEventListener('keydown', (e) => {
    const d = DIRS[e.key];
    if (!d || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const active = doc.activeElement as HTMLElement | null;
    if (active?.closest('[data-own-keys]')) return;
    e.preventDefault();
    const els = focusables(doc);
    if (!els.length) return;
    if (!active || active === doc.body || !els.includes(active)) {
      focusFirst();
      return;
    }
    // Tableros: recorrido propio del juego.
    const root = active.hasAttribute('data-cycle') ? active.closest<HTMLElement>('[data-cycle-root]') : null;
    if (root) {
      const keys = root.dataset.cycleRoot || 'lr';
      const horiz = d[0] !== 0;
      if (horiz || keys === 'all') {
        const items = cycleItems(root);
        const i = items.indexOf(active);
        const step = d[0] + d[1] > 0 ? 1 : -1;
        const wrap = root.dataset.wrap !== 'no';
        let j = i + step;
        if (wrap) j = (j + items.length) % items.length;
        if (j >= 0 && j < items.length && items[j] !== active) {
          show(items[j]);
          root.dispatchEvent(new CustomEvent('cyclefocus', { detail: items[j] }));
        }
        return;
      }
    }
    const box = (el: Element): Box => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    };
    const from = box(active);
    const candidates = els.map((el, id) => ({ box: box(el), id })).filter((c) => els[c.id] !== active);
    // Al subir, la cabecera fija puede estar más cerca que la fila anterior, oculta tras ella.
    // Recorre primero la lista y sal a la cabecera solo desde la primera fila.
    const rail = d[1] < 0 && active.closest('[data-rail]');
    const above = rail && candidates.filter((c) => rail.contains(els[c.id]) && c.box.y + c.box.h <= from.y + 8);
    const i = pickNext(from, d, above && above.length ? above : candidates);
    if (i !== null) show(els[i]);
  });
  keepFocusAlive(doc);
}

/** Siempre hay uno, y solo uno, con foco: si se pierde al redibujar, vuelve al mismo puesto. */
function keepFocusAlive(doc: Document): void {
  let lastEl: HTMLElement | null = null;
  let lastKey = '';
  let lastIndex = -1;
  let lastRoot: Element | null = null;
  doc.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement;
    if (!(el instanceof HTMLElement) || el === doc.body) return;
    lastEl = el;
    lastKey = el.dataset.focusKey ?? '';
    lastRoot = el.closest('[data-cycle-root], [aria-modal="true"], .screen');
    lastIndex = lastRoot ? [...lastRoot.querySelectorAll(FOCUSABLE)].indexOf(el) : -1;
  });
  let pending: ReturnType<typeof setTimeout> | null = null;
  const check = () => {
    pending = null;
    const a = doc.activeElement as HTMLElement | null;
    const sc = scope(doc);
    if (a && a !== doc.body && a.isConnected && sc.contains(a) && visible(a)) return;
    const els = focusables(doc);
    if (!els.length) return;
    let target: HTMLElement | undefined;
    if (lastKey) target = els.find((x) => x.dataset.focusKey === lastKey);
    if (!target && lastEl?.isConnected && els.includes(lastEl)) target = lastEl;
    if (!target && lastRoot?.isConnected && sc.contains(lastRoot)) {
      const inRoot = [...lastRoot.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => els.includes(x));
      target = inRoot[Math.min(Math.max(0, lastIndex), inRoot.length - 1)];
    }
    target ??= initialTarget(els);
    target?.focus({ preventScroll: true });
  };
  const schedule = () => {
    if (!pending) pending = setTimeout(check, 0);
    setTimeout(check, 250);
  };
  new MutationObserver(schedule).observe(doc.body, { childList: true, subtree: true });
  doc.addEventListener('focusout', schedule);
}

/** El ratón: el foco sigue al puntero (mismo recuadro que con el mando). */
export function installPointerFocus(doc: Document = document): void {
  doc.addEventListener('pointerover', (e) => {
    if ((e as PointerEvent).pointerType === 'touch') return;
    const el = (e.target as HTMLElement | null)?.closest?.<HTMLElement>(FOCUSABLE);
    if (!el || el === doc.activeElement || !scope(doc).contains(el)) return;
    el.focus({ preventScroll: true });
    el.closest('[data-cycle-root]')?.dispatchEvent(new CustomEvent('cyclefocus', { detail: el }));
  });
}
