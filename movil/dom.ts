type Hijo = Node | string;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', ...hijos: Hijo[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  e.append(...hijos);
  return e;
}
export function boton(texto: string, clase: string, fn: () => void): HTMLButtonElement {
  const b = el('button', clase, texto);
  b.type = 'button';
  b.addEventListener('click', fn);
  return b;
}
