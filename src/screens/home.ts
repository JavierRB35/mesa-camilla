/** Pantalla de inicio: Seguir jugando, todos los juegos por grupos, Ajustes y Salir. */
import type { App, Screen } from '../app';
import { play, stopAmbient } from '../core/audio';
import { seatName } from '../core/players';
import { relativeDate, type SavedTable } from '../core/save';
import { availableUpdate, checkForUpdate, INSTALLED_VERSION } from '../core/updates';
import { FAMILIES, GAMES, meta, type GameMeta } from '../games/meta';
import { REGISTRY } from '../games/registry';
import { bakeImg } from '../ui/bake';
import { cardArt } from '../ui/cards';
import { h, setText } from '../ui/dom';
import { tokenSvg } from '../ui/shapes';
import { AUTHOR } from './intro';
import { openSettings } from './settings';
import { startSetup } from './setup';

export function homeScreen(app: App): Screen {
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
  const card = (g: GameMeta) =>
    h(
      'button',
      {
        class: 'gcard focusable',
        type: 'button',
        onfocus: (e: Event) => {
          setText(tip, g.blurb);
          // En el último grupo se baja del todo, para que se vea también la línea final.
          const sc = (e.currentTarget as HTMLElement).closest('.lobby-scroll');
          if (sc && (e.currentTarget as HTMLElement).closest('.gsec') === sc.querySelector('.gsec:last-of-type')) sc.scrollTop = sc.scrollHeight;
        },
        'data-focus-key': `game-${g.id}`,
        'aria-label': `${g.name}. ${g.blurb}`,
        'data-autofocus': !tables.length && g.id === 'parchis' ? true : undefined,
        onclick: () => {
          play('click');
          startSetup(app, g.id);
        },
      },
      h('span', { class: 'art' }, bakeImg(cardArt(g.id))),
      h('span', { class: 'name' }, g.name),
    );
  // Portadas grandes, cuatro por fila y por grupos. La lista baja con las flechas (scroll).
  const groups = FAMILIES.map((f) => ({ f, list: GAMES.filter((g) => g.family === f.id) })).filter((x) => x.list.length);
  const sections = groups.map(({ f, list }) =>
    h(
      'section',
      { class: 'gsec', 'aria-label': f.name },
      h('h2', { class: 'gsec-h' }, h('span', {}, f.name), h('span', { class: 'n' }, list.length === 1 ? '1 juego' : `${list.length} juegos`)),
      h('div', { class: 'gsec-cards' }, ...list.map(card)),
    ),
  );
  const savedLabel = h('span', {}, 'Seguir jugando');
  const cont = tables.length
    ? h(
        'section',
        { class: 'gsec cont', 'aria-label': 'Seguir jugando' },
        h('h2', { class: 'gsec-h' }, savedLabel),
        h('div', { class: 'cont-row' }, ...tables.map((t, i) => {
          const c = contCard(app, t, i === 0);
          c.addEventListener('focus', () => setText(tip, ''));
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
        h('button', { class: 'btn sec', type: 'button', onclick: () => void askExit(app) }, 'Salir'),
      ),
    ),
    h(
      'div',
      { class: 'lobby-scroll' },
      cont,
      ...sections,
      h('div', { class: 'lobby-end' }, `La Mesa Camilla · versión ${INSTALLED_VERSION} · ${AUTHOR}`),
    ),
    h('footer', { class: 'lobby-foot' }, tip),
  );
  // Comprobación diaria de actualizaciones: solo enciende el punto en Ajustes.
  void checkForUpdate(app.save).then((r) => {
    if (r.latest && !settingsBtn.querySelector('.dot')) settingsBtn.prepend(h('span', { class: 'dot', 'aria-label': 'Hay una versión nueva' }));
  });
  return { el, back: () => void askExit(app) };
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
  for (;;) {
    const v = await app.dialog<string>((close) =>
      h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:24px;min-width:1100px' },
        h('h2', {}, `${def.name}: seguimos`),
        h('div', { style: 'display:flex;flex-wrap:wrap;gap:18px 34px' }, ...t.cfg.seats.map((s) => h('span', { class: 'chip' }, h('span', { html: tokenSvg(s.identity, 56) }), seatName(s, t.cfg.seats)))),
        ...facts.slice(0, 3).map((f) => h('p', {}, `· ${f}`)),
        h(
          'div',
          { class: 'actions' },
          h('button', { class: 'btn big', type: 'button', 'data-autofocus': true, onclick: () => close('go') }, 'Seguir jugando'),
          meta(t.game).humansOnly ? null : h('button', { class: 'btn sec', type: 'button', onclick: () => close('seats') }, 'Cambiar quién juega'),
          h('button', { class: 'btn sec', type: 'button', onclick: () => close(null) }, 'Volver'),
        ),
      ),
    );
    if (v === 'go') break;
    if (v === null) return;
    if (v === 'seats') {
      const { changeSeatsCfg } = await import('./setup');
      await changeSeatsCfg(app, t);
    }
  }
  openTable(app, t);
}

export function openTable(app: App, t: SavedTable): void {
  const def = REGISTRY[t.game];
  const view = new def.view(app, t);
  app.show(view);
  view.render();
  view.resume();
}
