/** Lo primero que sale en la aplicación de conducir: el autobús o la carrera. */
import './menu.css';
import type { App, Screen } from '../app';
import { carreraScreen } from '../carrera/pantalla';
import { play } from '../core/audio';
import { button, h, setText } from '../ui/dom';
import { moviles } from './moviles';
import { autobusScreen } from './pantalla';
import fotoAutobus from './foto-autobus.webp';
import fotoCarrera from './foto-carrera.webp';

/** El último que se ha elegido, para que salga ya señalado. */
const ULTIMO = 'mc.conducir.ultimo';
const IDO_MS = 3000;

export function menuScreen(app: App): Screen {
  const dentro = new Map<string, { nombre: string; visto: number }>();
  const quienes = h('p', {});
  const pinta = () => {
    const t = performance.now();
    for (const [i, x] of dentro) if (t - x.visto > IDO_MS) dentro.delete(i);
    const l = [...dentro.values()].map((x) => x.nombre);
    setText(quienes, l.length ? `Ya están: ${l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0]}` : 'Se juega con el móvil de volante. El código sale al elegir.');
  };
  const juego = (clave: string, foto: string, titulo: string, texto: string, abre: (app: App) => Screen) =>
    h(
      'button',
      {
        class: 'juego focusable',
        type: 'button',
        'data-autofocus': localStorage.getItem(ULTIMO) === clave,
        onclick: () => {
          play('click');
          localStorage.setItem(ULTIMO, clave);
          app.show(abre(app));
        },
      },
      h('img', { src: foto, alt: '' }),
      h('div', {}, h('b', {}, titulo), h('span', {}, texto)),
    );
  const salir = async () => {
    if (await app.confirm('¿Salir del juego?', '', 'Salir', 'Me quedo')) app.exit();
  };
  const el = h(
    'div',
    { class: 'eleccion' },
    h('h1', {}, '¿A qué jugamos?'),
    h(
      'div',
      { class: 'juegos' },
      juego('autobus', fotoAutobus, 'España sin frenos', 'En autobús y por turnos: lleva a los pasajeros mientras los demás te lo ponen difícil.', autobusScreen),
      juego('carrera', fotoCarrera, 'La carrera de cacharros', 'Todos a la vez: que no te deje atrás la pantalla.', carreraScreen),
    ),
    h('div', { class: 'abajo' }, quienes, button('Salir', () => void salir(), { cls: 'sec' })),
  );
  pinta();
  let cerrar: (() => void) | null = null;
  moviles((e) => {
    if (!e.q) return;
    dentro.set(e.i, { nombre: e.q, visto: performance.now() });
  }).then(
    (r) => {
      if (!el.isConnected) return r.cerrar();
      cerrar = r.cerrar;
      r.cuenta({ f: 'menu', v: 0, id: '', n: '', p: {}, g: 0, d: 0, o: {} });
    },
    // Al elegir juego se vuelve a intentar, y allí se dice lo que pasa.
    () => undefined,
  );
  const reloj = setInterval(pinta, 1000);
  return {
    el,
    back: () => void salir(),
    destroy: () => {
      clearInterval(reloj);
      cerrar?.();
    },
  };
}
