/** Pantalla de inicio: Seguir jugando, todos los juegos por grupos, Ajustes y Salir. */
import type { App, Screen } from '../app';
import { play, stopAmbient } from '../core/audio';
import { seatName } from '../core/players';
import { relativeDate, type SavedTable } from '../core/save';
import { availableUpdate, checkForUpdate, INSTALLED_VERSION } from '../core/updates';
import { CONDUCIR, CONDUCIR_GRUPO, type Conducir } from '../games/conducir';
import portada from '../games/aventura/img/portada.webp';
import { FAMILIES, GAMES, meta, sinMaquina } from '../games/meta';
import { REGISTRY } from '../games/registry';
import { bakeImg } from '../ui/bake';
import { cardArt } from '../ui/cards';
import { h, setText } from '../ui/dom';
import { tokenSvg } from '../ui/shapes';
import { AUTHOR } from './intro';
import { intoPhones } from './pause';
import { openSettings } from './settings';
import { startSetup } from './setup';
import { getHub } from '../remote/hub';
import { callTable, endCall, onSitting, resumeLine, seatResumed, withoutPhone } from '../remote/sitting';

/** El juego de conducir del que se vuelve: el inicio se abre en su ficha, que está al final, junto al otro. */
let vuelveDe = '';

export function homeScreen(app: App): Screen {
  const volvio = vuelveDe;
  vuelveDe = '';
  stopAmbient();
  const tables = [...app.save.data.tables].sort((a, b) => b.updated - a.updated);
  const settingsBtn = h(
    'button',
    { class: 'btn sec', type: 'button', 'data-focus-key': 'home-ajustes', onclick: () => void openSettings(app) },
    availableUpdate(app.save) ? h('span', { class: 'dot', 'aria-label': 'Hay una versión nueva' }) : null,
    'Ajustes',
  );
  // Consejo del juego con el foco, en la franja fija de abajo.
  const tip = h('div', { class: 'lobby-tip', 'aria-hidden': 'true' });
  settingsBtn.addEventListener('focus', () => setText(tip, 'Sonido, animaciones, velocidad y actualizaciones.'));
  type Ficha = { id: string; name: string; min: number; max: number; blurb: string };
  const players = (g: Ficha) => g.min === g.max ? `${g.min} jugadores` : `${g.min}–${g.max} jugadores`;
  const card = (g: Ficha, art: HTMLElement, open: () => void) =>
    h(
      'button',
      {
        class: 'gcard focusable',
        type: 'button',
        onfocus: () => setText(tip, g.blurb),
        'data-focus-key': `game-${g.id}`,
        'aria-label': `${g.name}. ${players(g)}. ${g.blurb}`,
        'data-autofocus': (volvio ? g.id === volvio : !tables.length && g.id === GAMES[0].id) || undefined,
        onclick: () => {
          play('click');
          open();
        },
      },
      h('span', { class: 'art' }, art),
      h('span', { class: 'caption' }, h('span', { class: 'name' }, g.name), h('span', { class: 'players' }, players(g)), g.id === 'aventura' ? h('span', { class: 'blurb' }, 'Ocho capítulos de misterio, enigmas y viajes. Se guarda sola.') : null),
    );
  // Una familia por pantalla, con portadas apaisadas en los grupos grandes. La lista baja con las flechas (scroll).
  const groups = [
    ...FAMILIES.map((f) => ({ name: f.name, list: GAMES.filter((g) => g.family === f.id).map((g) => card(g, g.id === 'aventura' ? h('img', { src: portada, alt: '' }) : bakeImg(cardArt(g.id)), () => startSetup(app, g.id))) })),
    { name: CONDUCIR_GRUPO, list: CONDUCIR.map((g) => card(g, h('img', { src: g.foto, alt: '' }), () => void abreConducir(app, g))) },
  ].filter((x) => x.list.length);
  const sections = groups.map(({ name, list }, i) =>
    h(
      'section',
      { class: 'gsec', 'aria-label': name },
      h(
        'h2',
        { class: 'gsec-h' },
        h('span', {}, name),
        h('span', { class: 'n' }, list.length === 1 ? '1 juego' : `${list.length} juegos`),
        groups[i + 1] ? h('span', { class: 'next' }, `↓  ${groups[i + 1].name}`) : null,
      ),
      i === groups.length - 1 ? h('div', { class: 'lobby-end' }, `La Mesa Camilla · versión ${INSTALLED_VERSION} · ${AUTHOR}`) : null,
      h('div', { class: `gsec-cards${name === FAMILIES[0].name ? ' aventura-sola' : list.length > 4 ? ' horizontal' : list.length <= 2 ? ' small-family' : ''}`, style: `--cols:${list.length > 4 ? 3 : list.length}` }, ...list),
    ),
  );
  const savedLabel = h('span', {}, 'Seguir jugando');
  const cont = tables.length
    ? h(
        'section',
        { class: 'gsec cont', 'aria-label': 'Seguir jugando' },
        h('h2', { class: 'gsec-h' }, savedLabel),
        h('div', { class: 'cont-row' }, ...tables.map((t, i) => {
          const c = contCard(app, t, i === 0 && !volvio);
          c.addEventListener('focus', () => setText(tip, 'Pulsa OK para retomar la partida o cambiar quién juega.'));
          if (tables.length > 3) {
            c.addEventListener('focus', () => setText(savedLabel, `Seguir jugando · ${i + 1} de ${tables.length}`));
          }
          return c;
        })),
      )
    : null;
  const tardeBtn = h(
    'button',
    { class: 'btn sec', type: 'button', 'data-focus-key': 'home-tarde', onclick: () => { play('click'); void import('./tarde').then((m) => m.openTarde(app)); } },
    app.save.data.tarde ? `La tarde · ronda ${Math.min(app.save.data.tarde.round + 1, app.save.data.tarde.games.length)} de ${app.save.data.tarde.games.length}` : 'La tarde de juegos',
  );
  tardeBtn.addEventListener('focus', () => setText(tip, 'Varios juegos seguidos, con clasificación y diploma.'));
  const rail = makeRail(cont, ...sections);
  const el = h(
    'div',
    { class: 'screen lobby' },
    h(
      'header',
      { class: 'lobby-head' },
      h('div', { class: 'lobby-brand' }, h('h1', {}, 'La Mesa Camilla'), h('span', { class: 'lema' }, 'Los juegos de siempre, en el sofá de siempre')),
      h(
        'div',
        { class: 'lobby-btns' },
        tardeBtn,
        settingsBtn,
        h('button', { class: 'btn sec', type: 'button', onfocus: () => setText(tip, 'Al salir, las partidas quedan guardadas.'), onclick: () => void askExit(app) }, 'Salir'),
      ),
    ),
    rail.view,
    h('footer', { class: 'lobby-foot' }, tip),
  );
  // Comprobación diaria de actualizaciones: solo enciende el punto en Ajustes.
  void checkForUpdate(app.save).then((r) => {
    if (r.latest && !settingsBtn.querySelector('.dot')) settingsBtn.prepend(h('span', { class: 'dot', 'aria-label': 'Hay una versión nueva' }));
  });
  return { el, back: () => void askExit(app) };
}

/**
 * La lista de juegos baja moviendo una capa con transform, no con scroll: en la Xiaomi el scroll
 * repintaba la pantalla entera en cada paso (110-150 ms), y así solo se recoloca la capa (como el
 * resto de animaciones: solo transform). Las flechas encuadran el grupo entero y la rueda permite desplazarse libremente.
 */
function makeRail(...kids: (HTMLElement | null)[]): { view: HTMLElement } {
  const rail = h('div', { class: 'lobby-rail' }, ...kids);
  const view = h('div', { class: 'lobby-scroll', 'data-rail': '' }, rail);
  const margin = 30;
  let y = 0;
  const max = () => Math.max(0, rail.offsetHeight - view.clientHeight);
  const set = (v: number) => {
    y = Math.round(Math.min(max(), Math.max(0, v)));
    rail.style.transform = `translate3d(0, ${-y}px, 0)`;
  };
  view.addEventListener('rail-show', (e) => {
    const target = (e as CustomEvent<HTMLElement>).detail;
    // «Seguir jugando» con más de tres partidas: esa fila sí corre de lado.
    const row = target.closest<HTMLElement>('.cont-row');
    if (row) {
      const k0 = row.getBoundingClientRect().width / row.clientWidth || 1;
      const left = (target.getBoundingClientRect().left - row.getBoundingClientRect().left) / k0;
      const right = left + target.offsetWidth;
      if (left < 32) row.scrollLeft += left - 32;
      else if (right > row.clientWidth - 32) row.scrollLeft += right - (row.clientWidth - 32);
    }
    const sec = target.closest<HTMLElement>('.gsec');
    if (sec && sec.offsetHeight <= view.clientHeight + 1) return set(sec.offsetTop);
    // Posición dentro de la capa (no en pantalla: la capa puede estar a mitad de su transición).
    // El escenario de 1920 puede ir escalado: se pasa a píxeles de CSS.
    const r = target.getBoundingClientRect();
    const g = rail.getBoundingClientRect();
    const k = g.height / rail.offsetHeight || 1;
    const top = (r.top - g.top) / k - y;
    const bottom = (r.bottom - g.top) / k - y;
    if (top < margin) set(y + top - margin);
    else if (bottom > view.clientHeight - margin) set(y + bottom - view.clientHeight + margin);
  });
  view.addEventListener('wheel', (e) => {
    e.preventDefault();
    set(y + e.deltaY);
  }, { passive: false });
  // Nada debe desplazar la vista de verdad (un focus sin preventScroll, por ejemplo).
  view.addEventListener('scroll', () => {
    if (view.scrollTop) view.scrollTop = 0;
  });
  return { view };
}

/** Más de esto cargando un juego de conducir es que algo va mal. */
const CARGA_MS = 20000;
/** Los de conducir traen su propia sala. Si mientras se cargan ya se ha ido a otra pantalla, no se abren. */
async function abreConducir(app: App, g: Conducir): Promise<void> {
  const desde = app.current;
  let tarda = 0;
  try {
    const limite = new Promise<never>((_, no) => (tarda = window.setTimeout(() => no(new Error('Tarda demasiado en cargarse')), CARGA_MS)));
    const pantalla = await Promise.race([g.carga(), limite]);
    if (app.current !== desde) return;
    // También puede fallar al montarse: si la gráfica de la tele no puede con algo, se nota aquí.
    app.show(pantalla(app));
    vuelveDe = g.id;
  } catch (e) {
    console.error('Al volante', g.id, e);
    if (app.current !== desde) return;
    const por = (e instanceof Error ? e.message : String(e)).replace(/\s+/g, ' ').trim().slice(0, 160);
    void app.notice(g.name, `No se ha podido abrir. Prueba otra vez.\nSi vuelve a pasar, haz una foto a esto: ${por || 'sin detalle'}`);
  } finally {
    clearTimeout(tarda);
  }
}

async function askExit(app: App): Promise<void> {
  if (await app.confirm('¿Salir de La Mesa Camilla?', 'Las partidas quedan guardadas.', 'Salir', 'Seguir aquí')) app.exit();
}

function contCard(app: App, t: SavedTable, first: boolean): HTMLElement {
  const def = REGISTRY[t.game];
  let sum = { line: '', leader: null as string | null, facts: [] as string[] };
  let thumb = '';
  try {
    sum = def.summary(t.cfg, t.state);
    thumb = def.thumb(t.cfg, t.state);
  } catch {
    /* partida rara: se muestra igual */
  }
  const who = t.cfg.seats.map((s) => seatName(s, t.cfg.seats)).join(', ');
  return h(
    'button',
    {
      class: 'cont-card paper focusable',
      type: 'button',
      'data-focus-key': `cont-${t.id}`,
      'data-autofocus': first ? true : undefined,
      onclick: () => {
        play('click');
        void resumeTable(app, t);
      },
    },
    h('span', { class: 'thumb' }, thumb ? bakeImg(thumb) : null),
    h(
      'span',
      { class: 'info' },
      h('span', { class: 'g' }, def.name),
      h('span', { class: 'w' }, sum.line || who),
      h('span', { class: 'd' }, relativeDate(t.updated)),
      sum.leader ? h('span', { class: 'd' }, sum.leader) : null,
    ),
  );
}

/** Resumen al reanudar: jugadores y 2–3 datos clave; se puede cambiar una persona por la máquina. */
export async function resumeTable(app: App, t: SavedTable): Promise<void> {
  const def = REGISTRY[t.game];
  let facts: string[] = [];
  try {
    facts = def.summary(t.cfg, t.state).facts;
  } catch {
    facts = [];
  }
  // Al reanudar, los móviles de la mesa entran también: antes, uno que no estaba en la partida
  // guardada se quedaba en «Sigues en la mesa» sin poder entrar (le pasó a Javi el 23-12).
  const phones = !!meta(t.game).humansOnly || meta(t.game).variants.some((x) => x.key === 'movil');
  if (phones) callTable(def.name);
  const line = h('p', { 'aria-live': 'polite' });
  const paint = () => setText(line, phones ? resumeLine(t.cfg.seats, t.cfg.variants.movil === 'si' || !!meta(t.game).humansOnly) : '');
  const off = onSitting(paint);
  try {
    await resumeDialog(app, t, def.name, facts, line, paint);
  } finally {
    off();
  }
}

async function resumeDialog(app: App, t: SavedTable, name: string, facts: string[], line: HTMLElement, paint: () => void): Promise<void> {
  for (;;) {
    paint();
    const v = await app.dialog<string>((close) =>
      h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:24px;min-width:1100px' },
        h('h2', {}, `${name}: seguimos`),
        h('div', { style: 'display:flex;flex-wrap:wrap;gap:18px 34px' }, ...t.cfg.seats.map((s) => h('span', { class: 'chip' }, h('span', { html: tokenSvg(s.identity, 56) }), seatName(s, t.cfg.seats)))),
        ...facts.slice(0, 3).map((f) => h('p', {}, `· ${f}`)),
        line,
        h(
          'div',
          { class: 'actions' },
          h('button', { class: 'btn big', type: 'button', 'data-autofocus': true, onclick: () => close('go') }, 'Seguir jugando'),
          sinMaquina(t.game) ? null : h('button', { class: 'btn sec', type: 'button', onclick: () => close('seats') }, 'Cambiar quién juega'),
          h('button', { class: 'btn sec', type: 'button', onclick: () => close(null) }, 'Volver'),
        ),
      ),
    );
    if (v === 'go') {
      // Cada móvil vuelve a su asiento. Una partida que se jugaba con el mando sigue con el mando,
      // salvo que todas sus personas tengan ya su móvil en la mesa: así nunca se queda pidiendo
      // códigos a quien no tiene móvil. Pasarla a móviles se elige en la pausa.
      const seats = t.cfg.seats.map((x) => ({ ...x }));
      const wasPhones = t.cfg.variants.movil === 'si' || !!meta(t.game).humansOnly;
      if (seatResumed(seats) && (wasPhones || !withoutPhone(seats).length)) {
        t.cfg.seats.splice(0, seats.length, ...seats);
        intoPhones(app, t);
      }
      break;
    }
    if (v === null) {
      endCall();
      return;
    }
    if (v === 'seats') {
      const { changeSeatsCfg } = await import('./setup');
      await changeSeatsCfg(app, t);
    }
  }
  openTable(app, t);
}

export function openTable(app: App, t: SavedTable): void {
  // Empieza la partida: los móviles que juegan entran solos; a los demás se les dice que esta vez no.
  const phones = t.cfg.variants.movil === 'si' || !!meta(t.game).humansOnly;
  getHub().begin(meta(t.game).name, phones ? t.cfg.seats.flatMap((s) => (s.device ? [s.device] : [])) : []);
  const def = REGISTRY[t.game];
  const view = new def.view(app, t);
  app.show(view);
  view.render();
  view.resume();
}
