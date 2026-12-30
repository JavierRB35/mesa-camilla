/**
 * El móvil en el juego del avión: inclinando, o con el dedo en un cuadro. Se mira la tele, así que lo demás
 * es un botón enorme que hace lo que toque en cada momento.
 */
import type { Broma } from '../src/avion/viaje';
import { el } from './dom';

/** El avión visto desde atrás, como en la tele. */
export const AVION = '<svg viewBox="-60 -44 120 88" aria-hidden="true"><g stroke="#2b211b" stroke-width="2.5" stroke-linejoin="round"><path d="M-56 -3L0 4L56 -3L56 2L0 13L-56 2Z" fill="#f3e9d2"/><path d="M-4 -34H4L6 -8H-6Z" fill="#c22f35"/><path d="M-22 -14L0 -11L22 -14V-10L0 -5L-22 -10Z" fill="#c22f35"/><circle r="15" cy="3" fill="#fbf1dc"/><path d="M-14 7a15 15 0 0 0 28 0z" fill="#c22f35"/><circle cx="-30" cy="4" r="7" fill="#c22f35"/><circle cx="30" cy="4" r="7" fill="#c22f35"/></g></svg>';

export const BROMA_ES: Record<Broma, string> = { gansos: 'Gansos', nube: 'Nube negra', viento: 'Viento', loro: 'El loro' };
export const DIBUJO_BROMA: Record<Broma, string> = {
  gansos: '<path d="M8 40q10 14 30 10q12 -3 12 -14V20q0 -8 -7 -8t-7 8q2 12 -6 14q-12 2 -22 -2z" fill="#fbf7ee"/><path d="M50 18l12 3l-12 4z" fill="#f08a2c"/><circle cx="45" cy="18" r="2.6" fill="#34302f"/><path d="M14 38q12 -4 20 2q-8 8 -20 -2z" fill="#d9d3c4"/><path d="M24 50v9M32 50v9" stroke="#f08a2c" stroke-width="4"/>',
  nube: '<path d="M16 40a11 11 0 0 1 1 -22a15 15 0 0 1 28 -1a12 12 0 0 1 3 23z" fill="#59607a"/><path d="M36 34L24 48h8l-5 13l15 -18h-8l6 -9z" fill="#f7d046"/>',
  viento: '<g fill="none" stroke="#cfe6f2" stroke-width="6" stroke-linecap="round"><path d="M6 22h32q9 0 9 -8t-8 -8q-6 0 -7 5"/><path d="M6 34h44q9 0 9 8t-8 8q-6 0 -7 -5"/><path d="M6 46h22q8 0 8 7t-7 6"/></g>',
  loro: '<path d="M22 14q4 -10 16 -8q12 2 12 16q0 18 -12 26L20 62q4 -14 2 -26z" fill="#3fae5a"/><path d="M30 24q14 4 10 24q-14 -4 -14 -16z" fill="#2b7fc4"/><path d="M48 14q10 2 6 14q-6 -2 -8 -6z" fill="#f7d046"/><circle cx="40" cy="15" r="5" fill="#fff"/><circle cx="41" cy="15" r="2.4" fill="#34302f"/>',
};

/** Lo que hace el botón, y si corre prisa. */
const BOTON: Record<string, readonly [string, string]> = {
  '': ['', ''],
  PIRUETA: ['¡Pirueta!', 'Toca para dar la vuelta'],
  TREN: ['¡Las ruedas!', 'Toca para sacarlas'],
  FRENO: ['¡Frena!', 'Toca muchas veces'],
  ARRANCA: ['¡Dale!', 'Toca muchas veces'],
};

export interface MandoAvion {
  vista: HTMLElement;
  /** Ladea el dibujo como el avión. */
  ladea(grados: number, morro: number): void;
  quita(): void;
}
/** `toca` se llama en cuanto el dedo toca, sin esperar a que suelte. */
export function mandoAvion(m: 'inclina' | 'dedo', toca: () => void, lee: () => { boton: string; sin: boolean }): MandoAvion {
  const dibujo = el('div', 'dibujo');
  dibujo.innerHTML = AVION;
  const svg = dibujo.firstElementChild as SVGElement;
  const titulo = el('h1');
  const texto = el('p');
  const accion = el('div', 'accion', dibujo, titulo, texto);
  const vista = el('div', `conduce avion ${m}`, accion);
  accion.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (lee().boton) toca();
  });
  let antes: string | null = null;
  const pinta = () => {
    const { boton, sin } = lee();
    const estado = sin ? 'sin' : boton;
    if (estado === antes) return;
    antes = estado;
    vista.dataset.boton = estado;
    [titulo.textContent, texto.textContent] = sin ? ['No llego a la tele', 'Mira que el móvil siga en el wifi.'] : (BOTON[boton] ?? BOTON['']);
  };
  pinta();
  const t = setInterval(pinta, 60);
  return { vista, ladea: (g, a) => (svg.style.transform = `translateY(${(a * 14).toFixed(1)}%) rotate(${g.toFixed(1)}deg)`), quita: () => clearInterval(t) };
}

/** Arrastrar este trozo de pantalla, a los lados o arriba y abajo, manda a tope. */
const TOPE = 120;
/** El cuadro del dedo: el avión va hacia donde se arrastra. `pon` da giro y morro (abajo, positivo). */
export function zonaVuelo(pon: (g: number, a: number) => void): HTMLElement {
  const bola = el('i');
  const zona = el('div', 'zona', el('span', 'iz', '◀'), el('span', 'de', '▶'), el('span', 'ar', '▲'), el('span', 'ab', '▼'), bola);
  let desde: { id: number; x: number; y: number } | null = null;
  // Progresivo: cerca del centro, fino.
  const fino = (v: number) => Math.sign(v) * Math.abs(v) ** 1.3;
  zona.addEventListener('pointerdown', (e) => {
    if (desde) return;
    desde = { id: e.pointerId, x: e.clientX, y: e.clientY };
    zona.setPointerCapture(e.pointerId);
  });
  zona.addEventListener('pointermove', (e) => {
    if (desde?.id !== e.pointerId) return;
    const tope = Math.min(TOPE, Math.min(zona.clientWidth, zona.clientHeight) * 0.38);
    // Si el dedo se pasa del tope, el centro lo sigue: al volver, el avión contesta enseguida.
    const lleva = (d: number, eje: 'x' | 'y') => {
      if (Math.abs(d) <= tope) return d;
      desde![eje] += d - Math.sign(d) * tope;
      return Math.sign(d) * tope;
    };
    const [dx, dy] = [lleva(e.clientX - desde.x, 'x'), lleva(e.clientY - desde.y, 'y')];
    bola.style.transform = `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px)`;
    pon(fino(dx / tope), fino(dy / tope));
  });
  const suelta = (e: PointerEvent) => {
    if (desde?.id !== e.pointerId) return;
    desde = null;
    bola.style.transform = '';
    pon(0, 0);
  };
  zona.addEventListener('pointerup', suelta);
  zona.addEventListener('pointercancel', suelta);
  return zona;
}
