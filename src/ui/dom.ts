/** Utilidades mínimas de DOM (sin frameworks). */

type Attrs = Record<string, string | number | boolean | undefined | null | ((e: Event) => void)>;
type Child = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'html') el.innerHTML = String(v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

/** Elemento desde una cadena HTML/SVG de confianza (generada por el propio juego). */
export function fromHtml<T extends Element = HTMLElement>(html: string): T {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild as T;
}

export function svg(inner: string, viewBox = '0 0 1000 750', cls = ''): string {
  return `<svg class="${cls}" viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">${inner}</svg>`;
}

/** Botón accesible con icono opcional y texto siempre visible. */
export function button(label: string, onClick: () => void, opts: { icon?: string; cls?: string; aria?: string; disabled?: boolean } = {}): HTMLButtonElement {
  return h(
    'button',
    { class: `btn ${opts.cls ?? ''}`, type: 'button', 'aria-label': opts.aria ?? label, disabled: opts.disabled, onclick: () => onClick() },
    opts.icon ? fromHtml(`<span class="btn-icon" aria-hidden="true">${opts.icon}</span>`) : null,
    label ? h('span', { class: 'btn-label' }, label) : null,
  );
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function prefersReducedMotion(): boolean {
  return document.documentElement.classList.contains('reduce-motion');
}

/** Cambia el texto solo si es distinto (cada escritura, aunque sea igual, obliga a repintar). */
export function setText(el: Node, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

/**
 * Deja `old` igual que `next` tocando solo lo que cambia (clases, atributos, textos). Rehacer un
 * tablero entero para cambiar una casilla obliga a la tele a recolocar y repintar las doscientas.
 * Los elementos que siguen en su sitio conservan sus escuchas: `next` debe traer las mismas.
 */
export function morph(old: Element, next: Element): void {
  if (old.tagName !== next.tagName) {
    old.replaceWith(next);
    return;
  }
  for (const a of [...old.attributes]) if (!next.hasAttribute(a.name)) old.removeAttribute(a.name);
  for (const a of [...next.attributes]) if (old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value);
  const a = old.childNodes;
  const b = next.childNodes;
  let same = a.length === b.length;
  for (let i = 0; same && i < a.length; i++) same = a[i].nodeType === b[i].nodeType;
  if (!same) {
    old.replaceChildren(...b);
    return;
  }
  const pairs = [...a].map((x, i) => [x, b[i]] as const);
  for (const [x, y] of pairs) {
    if (x instanceof Element) morph(x, y as Element);
    else if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue;
  }
}
