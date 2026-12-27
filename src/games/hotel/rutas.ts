/**
 * Las rutas y las casillas de delante, sobre el mapa: un escudo por ruta en el rótulo de cada pueblo (se
 * enciende cuando la ruta sube las noches) y, antes de tirar, los números de lo que se alcanza con los
 * dados. Todo está quieto: solo se cambia de clase o de sitio al empezar cada turno.
 */
import { h } from '../../ui/dom';
import { TRACK } from './mapa';
import { NC, ROUTES, routeOf } from './rules';

const draw = (body: string, bg: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" aria-hidden="true"><path d="M4 4H36V22Q36 33 20 38Q4 33 4 22Z" fill="${bg}" stroke="#2B211B" stroke-width="3.5" stroke-linejoin="round"/>${body}</svg>`;
/** Escudo de cada ruta, en el orden de `ROUTES`: hórreo, montes, vela, palmera y torre. */
export const SHIELDS: string[] = [
  draw('<path d="M9 17L20 9L31 17Z" fill="#fff"/><path d="M11 18H29V24H11Z" fill="#fff"/><path d="M13 24V31M27 24V31" stroke="#fff" stroke-width="3.4"/>', '#2A7F8E'),
  draw('<path d="M7 29L16 13L21 21L25 16L33 29Z" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>', '#5C7A3A'),
  draw('<path d="M21 8V26H33Q31 14 21 8ZM18 13V26H9Q11 18 18 13Z" fill="#fff"/><path d="M9 29H31" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>', '#C2512E'),
  draw('<path d="M20 32Q18 23 20 16" stroke="#fff" stroke-width="3.6" fill="none"/><path d="M20 16Q12 8 7 16Q14 14 20 16Q9 18 10 25Q14 18 20 16Q31 18 30 25Q26 18 20 16Q28 8 33 16Q26 14 20 16Z" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>', '#B8801A'),
  draw('<path d="M10 10H15V14H18V10H22V14H25V10H30V20H28V31H12V20H10Z" fill="#fff"/><path d="M17 31V26Q20 22 23 26V31Z" fill="#7B4A86"/>', '#7B4A86'),
];

/** El escudo de un pueblo, para su rótulo. */
export const shield = (t: number): HTMLElement => h('u', { class: 'ho-shield', title: ROUTES[routeOf[t]].name, html: SHIELDS[routeOf[t]] });

/** Casillas con el rótulo de un pueblo a su izquierda o encima (La Pobla de Vallbona y Cazorla): lo que se aparta su número. */
const APART: Record<number, [number, number]> = { 17: [54, 0], 21: [54, 46] };
/** Números de las casillas de delante: del 1 al 6 en amarillo (con un dado) y hasta el 12 en blanco (con dos). */
export class Ahead {
  el = h('div', { class: 'ho-over ho-ahead', hidden: true });
  private from = -1;
  constructor() {
    for (let k = 1; k <= 12; k++) this.el.append(h('span', { class: k > 6 ? 'dos' : '' }, String(k)));
  }
  /** Desde la casilla `from`; con -1, se quitan. */
  show(from: number): void {
    this.el.hidden = from < 0;
    if (from < 0 || from === this.from) return;
    this.from = from;
    const per = TRACK.length / NC;
    [...this.el.children].forEach((x, k) => {
      const cell = (from + k + 1) % NC;
      const [dx, dy] = APART[cell] ?? [0, 0];
      const [px, py] = [TRACK[cell * per][0] + dx, TRACK[cell * per][1] + dy];
      (x as HTMLElement).style.transform = `translate(${Math.round(px)}px, ${Math.round(py)}px)`;
    });
  }
}
