/**
 * Lo mínimo para que la página abra en tabletas y móviles viejos (iPad con iOS 12-13, Android
 * con Chrome antiguo). Sin esto, el primer fallo paraba el programa y se quedaba la portada verde.
 * Va importado lo primero en main.ts.
 */
const EP = Element.prototype as Element & { replaceChildren?: (...n: (Node | string)[]) => void };
if (!EP.replaceChildren) {
  EP.replaceChildren = function (this: Element, ...nodes: (Node | string)[]) {
    while (this.lastChild) this.removeChild(this.lastChild);
    this.append(...nodes);
  };
}

// iOS < 14: las consultas de pantalla solo tienen addListener.
if (typeof MediaQueryList !== 'undefined' && typeof (MediaQueryList.prototype as { addEventListener?: unknown }).addEventListener !== 'function') {
  Object.defineProperty(MediaQueryList.prototype, 'addEventListener', {
    configurable: true,
    writable: true,
    value(this: MediaQueryList, _t: string, fn: (e: MediaQueryListEvent) => void) {
      this.addListener(fn);
    },
  });
}

// Safari < 12.1: sin AbortController. La espera no se puede cortar, pero acaba sola en 20 s.
if (typeof window.AbortController === 'undefined') {
  class Stub {
    signal = { aborted: false } as AbortSignal;
    abort(): void {
      (this.signal as { aborted: boolean }).aborted = true;
    }
  }
  (window as unknown as { AbortController: unknown }).AbortController = Stub;
}

const AP = Array.prototype as unknown as { flat?: unknown };
if (!AP.flat) {
  AP.flat = function (this: unknown[]) {
    return ([] as unknown[]).concat(...this);
  };
}

export {};
