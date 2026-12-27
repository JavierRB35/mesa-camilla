/**
 * Banco de pruebas del trazo, solo para esta rama: la pantalla real de «A ciegas» repitiendo un
 * dibujo sin parar, con una forma de pintar distinta cada vez. OK pasa a la siguiente.
 */
import type { App } from '../../app';
import { meta } from '../meta';
import { openTable } from '../../screens/home';
import { PhoneTable } from '../../remote/phones';
import { h } from '../../ui/dom';
import { REGISTRY } from '../registry';
import { guionDe, Lienzo } from './lienzo';
import { LienzoGL } from './lienzogl';
import { codifica, encaja, type Punto } from './trazos';

const W = 1060;
const H = 700;
const COLOR = '#a97f10';

/** Nombre, con qué se pinta, cada cuánto (0: en cada refresco) y si se esconde el resto de la pantalla. */
const CASOS: [string, '2d' | 'gl' | 'punto' | 'nada', number, boolean][] = [
  ['0 · Quieto', 'nada', 0, false],
  ['1 · Lienzo 2D, 40 ms (como ahora)', '2d', 40, false],
  ['2 · Lienzo 2D, cada refresco', '2d', 0, false],
  ['3 · WebGL, 40 ms', 'gl', 40, false],
  ['4 · WebGL, cada refresco', 'gl', 0, false],
  ['5 · Solo mover un punto, 40 ms', 'punto', 40, false],
  ['6 · Solo mover un punto, cada refresco', 'punto', 0, false],
  ['7 · Lienzo 2D, 40 ms, sin nada más', '2d', 40, true],
  ['8 · WebGL, cada refresco, sin nada más', 'gl', 0, true],
];

const garabato = (k: number): string =>
  codifica(Array.from({ length: 90 }, (_, i): Punto => [500 + (120 + 55 * k) * Math.cos(i / 13 + k), 500 + (120 + 55 * k) * Math.sin(i / 11 + k)]));

export function abreBanco(app: App): void {
  const variants: Record<string, string> = {};
  for (const v of meta('ciegas').variants) variants[v.key] = v.def;
  const cfg = { game: 'ciegas' as const, seats: ['Ana', 'Luis', 'Eva', 'Paco'].map((name, i) => ({ kind: 'persona' as const, name, identity: i })), teams: null, variants, quick: false };
  const trazos = [0, 1, 2, 3, 4, 5].map(garabato);
  const state = { ...(REGISTRY.ciegas.create(cfg, 7) as object), fase: 'ensena', cola: [0], pos: 0, dibujos: [{ autor: 0, palabra: 'un ovillo', trazos, truco: null, quien: [], vale: 0 }] };
  // Sin móviles: aquí no se conecta nadie.
  PhoneTable.prototype.ensure = async () => true;
  const ahora = Date.now();
  openTable(app, { id: 'banco', game: 'ciegas', cfg, state, created: ahora, updated: ahora });
  const view = app.current as unknown as { body: HTMLElement; para: () => void };

  const guion = guionDe(trazos);
  const e = encaja(trazos, W, H, 36);
  const rotulo = h('div', { style: 'position:absolute;left:0;top:0;z-index:99;padding:6px 20px;background:#000;color:#fff;font:700 38px/1.3 sans-serif' });
  const tapa = h('div', { style: 'position:absolute;inset:0;z-index:98;background:#fffdf4;display:none' });
  document.getElementById('stage')!.append(tapa, rotulo);
  let caso = -1;
  let para = () => {};

  const pon = (): void => {
    para();
    caso = (caso + 1) % CASOS.length;
    const [nombre, con, cada, solo] = CASOS[caso];
    rotulo.textContent = nombre;
    tapa.style.display = solo ? 'block' : 'none';
    const hueco = solo ? tapa : view.body.querySelector<HTMLElement>('.cg-papel')!;
    if (con === 'nada') return hueco.replaceChildren();
    let paso: (t: number) => void;
    if (con === 'punto') {
      const p = h('div', { style: `position:absolute;left:0;top:0;width:24px;height:24px;background:${COLOR};will-change:transform` });
      hueco.replaceChildren(p);
      paso = (t) => (p.style.transform = `translate(${(500 + 300 * Math.cos(t / 700)).toFixed(1)}px,${(340 + 250 * Math.sin(t / 700)).toFixed(1)}px)`);
    } else {
      const l = con === 'gl' ? new LienzoGL(W, H, 12) : new Lienzo(W, H, 12, 0.5);
      hueco.replaceChildren(l.el);
      l.limpia(COLOR, e);
      let i = 0;
      let desde = 0;
      let punta: Punto | null = null;
      // Al ritmo del juego: 330 unidades de papel por segundo, y vuelta a empezar.
      paso = (t) => {
        if (i >= guion.pasos.length) {
          l.limpia(COLOR, e);
          i = 0;
          desde = t;
        }
        const va = ((t - desde) / 1000) * 330;
        const nuevos: { a: Punto | null; b: Punto }[] = [];
        for (; i < guion.pasos.length && guion.pasos[i].hasta <= va; i++) {
          const { a, b } = guion.pasos[i];
          nuevos.push({ a: a && (punta ?? a), b });
          punta = null;
        }
        // La punta avanza justo lo que toca, sin esperar a completar el tramo.
        const s = guion.pasos[i];
        if (s?.a) {
          const largo = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
          const f = 1 - (s.hasta - va) / largo;
          if (f > 0) {
            const q: Punto = [s.a[0] + (s.b[0] - s.a[0]) * f, s.a[1] + (s.b[1] - s.a[1]) * f];
            nuevos.push({ a: punta ?? s.a, b: q });
            punta = q;
          }
        }
        l.une(nuevos);
      };
    }
    const t0 = performance.now();
    if (cada) {
      const id = setInterval(() => paso(performance.now() - t0), cada);
      para = () => clearInterval(id);
    } else {
      let id = 0;
      const otra = (): void => {
        id = requestAnimationFrame(otra);
        paso(performance.now() - t0);
      };
      otra();
      para = () => cancelAnimationFrame(id);
    }
  };
  // Se queda con el mando: aquí no se juega.
  window.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && !ev.key.startsWith('Arrow')) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (ev.key === 'Enter' && !ev.repeat) pon();
  }, true);
  setTimeout(() => {
    // El reloj del juego, parado: solo se mueve lo que se mide.
    view.para();
    pon();
  }, 1500);
}
