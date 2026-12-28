/**
 * La aventura en el móvil. Quien lleva el mando tiene las flechas y OK a toda pantalla; los demás, su parte de
 * los datos, que hay que contar en voz alta. El cuaderno está siempre a mano, sin molestar a la tele.
 */
import { PAGINAS } from '../src/games/aventura/cuaderno';
import { signo } from '../src/games/aventura/letras';
import type { AventuraPhoneView } from '../src/remote/protocol';
import { sendRetry, type GameCtx } from './ctx';

type V = AventuraPhoneView;
const TECLAS = [['up', 'M12 5 4 15h16Z', 'Arriba'], ['left', 'M5 12 15 4v16Z', 'Izquierda'], ['ok', '', 'OK'], ['right', 'M19 12 9 4v16Z', 'Derecha'], ['down', 'M12 19 4 9h16Z', 'Abajo']] as const;

/** Lo que se mira: el mando, los datos o el cuaderno. Cambia solo al cambiar de prueba. */
let ver: 'juego' | 'datos' | 'cuaderno' = 'juego';
let clave = '';

const abc = (c: GameCtx, letras: string) =>
  c.el('div', { class: 'av-mabc' }, ...[...letras].sort((a, b) => a.localeCompare(b, 'es')).map((l) => c.el('span', { html: `${signo(l)}<b>${l}</b>` })));

function cruceta(c: GameCtx): HTMLElement {
  return c.el(
    'div',
    { class: 'av-mcruz' },
    ...TECLAS.map(([k, d, nombre]) => {
      const b = c.el('button', { type: 'button', class: `btn ${k}${k === 'ok' ? ' claim gold' : ''}`, disabled: c.paused, 'aria-label': nombre, ...(d ? { html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="currentColor"/></svg>` } : {}) }, d ? null : 'OK');
      const pulsa = () => {
        c.buzz(12);
        void manda(c, { t: 'aventura', que: 'tecla', k });
      };
      // Al tocar, no al soltar: la tele repinta el móvil y un clic a medias se perdería.
      b.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || c.paused) return;
        e.preventDefault();
        pulsa();
      });
      b.addEventListener('click', (e) => {
        if (e.detail === 0) pulsa();
      });
      return b;
    }),
  );
}

function datos(c: GameCtx, g: V): HTMLElement {
  const { el } = c;
  const hay = g.aviso || g.datos.length || g.letras;
  return el(
    'div',
    { class: 'av-mdatos' },
    g.aviso ? el('p', { class: 'fuerte' }, g.aviso) : null,
    ...g.datos.map((x) => el('p', {}, x)),
    g.letras ? el('h2', {}, 'Signos que conocéis') : null,
    g.letras ? abc(c, g.letras) : null,
    hay ? null : el('p', { class: 'nada' }, g.reparto ? 'Esta vez no te ha tocado ningún dato.' : 'En esta prueba está todo en la tele.'),
    ...g.pistas.map((x, i) => el('p', { class: 'pista' }, `Pista ${i + 1}: ${x}`)),
  );
}

function cuaderno(c: GameCtx, g: V): HTMLElement {
  const { el } = c;
  return el(
    'div',
    { class: 'av-mdatos' },
    ...(g.jugando ? [] : [g.letras ? abc(c, g.letras) : null]),
    ...[...g.cuaderno].reverse().flatMap((id) => (PAGINAS[id] ? [el('p', {}, el('b', {}, PAGINAS[id].t), PAGINAS[id].x)] : [])),
    g.cuaderno.length ? null : el('p', { class: 'nada' }, 'El cuaderno está en blanco. Aquí irá saliendo lo que encontréis.'),
  );
}

export function renderAventura(g: V, c: GameCtx): void {
  const { el } = c;
  if (g.fin) {
    c.screen(
      c.header(c.seat),
      el('div', { class: 'dom-status' }, el('strong', {}, '¡Caso cerrado!'), el('span', {}, 'El diploma está en la tele. El cuaderno, de recuerdo:')),
      cuaderno(c, g),
    );
    document.getElementById('app')!.className = 'oca aventura';
    return;
  }
  if (clave !== g.key + g.lleva) {
    clave = g.key + g.lleva;
    ver = 'juego';
  }
  // Quien no lleva el mando ve sus datos en lugar de las flechas.
  const vista = ver === 'juego' && !g.mando ? 'datos' : ver;
  const boton = (v: typeof ver, t: string) => {
    const b = el('button', { type: 'button', class: `btn sec${vista === v ? ' on' : ''}`, 'aria-pressed': vista === v ? 'true' : 'false' }, t);
    b.addEventListener('click', () => {
      ver = v;
      c.rerender();
    });
    return b;
  };
  const cojo = el('button', { type: 'button', class: 'btn sec', disabled: c.paused }, 'Cojo yo el mando');
  cojo.addEventListener('click', () => void manda(c, { t: 'aventura', que: 'llevo' }));
  const conDatos = g.jugando && !!(g.aviso || g.datos.length || g.letras || g.pistas.length);
  const titulo = c.paused ? 'Mesa en pausa' : !g.jugando ? (g.globo?.q || g.titulo) : g.lleva ? 'Llevas el mando' : `Lleva el mando ${g.quien}`;
  const sub = c.paused ? 'La tele sigue cuando queráis.' : !g.jugando ? (g.globo?.x ?? g.capitulo) : g.lleva ? (g.reparto ? 'Mira la tele. Los demás tienen los datos: pregúntales.' : 'Mira la tele y ve probando.') : g.aviso ? '¡Canta el aviso en voz alta!' : g.datos.length || g.letras ? 'Cuenta en voz alta lo que tienes.' : 'Mira la tele y ayuda en voz alta.';
  c.screen(
    c.header(c.seat, el('div', { class: 'bar-right' }, el('div', { class: 'pts' }, g.capitulo))),
    el('div', { class: `dom-status${g.jugando && g.lleva ? ' mine' : ''}` }, el('strong', {}, titulo), el('span', {}, sub)),
    vista === 'juego' ? cruceta(c) : vista === 'datos' ? datos(c, g) : cuaderno(c, g),
    el('nav', { class: 'av-mnav' }, g.mando ? boton('juego', 'Mando') : cojo, conDatos || !g.mando ? boton('datos', 'Datos') : null, boton('cuaderno', 'Cuaderno')),
  );
  document.getElementById('app')!.className = 'oca aventura';
}

async function manda(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<void> {
  const r = await sendRetry(c, cmd);
  if (!r.ok && r.msg) c.toast(r.msg, 'bad');
}
