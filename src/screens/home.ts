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
  // Cada tarjeta ya da la misma descripción a los lectores de pantalla.
  const tip = tables.length ? null : h('div', { class: 'game-tip', 'aria-hidden': 'true' });
  const card = (g: GameMeta) =>
      h(
        'button',
        {
          class: `game-card focusable${tables.length ? ' small' : ''}`,
          type: 'button',
          onfocus: () => { if (tip) setText(tip, g.blurb); },
          'data-focus-key': `game-${g.id}`,
          'aria-label': `${g.name}. ${g.blurb}`,
          'data-autofocus': !tables.length && g.id === 'parchis' ? true : undefined,
          onclick: () => {
            play('click');
            startSetup(app, g.id);
          },
        },
        h('span', { class: 'art' }, bakeImg(cardArt(g.id, tables.length > 0))),
        // Una palabra larga («Mentiroso») baja un poco la letra para caber sin cortarse.
        h('span', { class: `name${g.name.split(' ').some((w) => w.length > 8) ? ' long' : ''}` }, g.name),
      );
  // Todos los juegos a la vista, por grupos. Dos filas; con muchos juegos, tres y tarjetas más pequeñas.
  const groups = FAMILIES.map((f) => ({ f, list: GAMES.filter((g) => g.family === f.id) })).filter((x) => x.list.length);
  // Dos filas mientras quepan en cuatro columnas; si no, tres (las portadas no se estrechan tanto).
  const cols2 = groups.reduce((a, g) => a + Math.ceil(g.list.length / 2), 0);
  const rows = cols2 > 4 ? 3 : 2;
  const games = h(
    'div',
    { class: `games-grid rows-${rows}`, style: `--rows:${rows}` },
    ...groups.map(({ f, list }) =>
      h(
        'section',
        { class: 'game-family', style: `--cols:${Math.ceil(list.length / rows)}`, 'aria-label': f.name },
        h('div', { class: 'fam-label' }, f.name),
        h('div', { class: 'fam-cards' }, ...list.map(card)),
      ),
    ),
  );
  const savedLabel = h('div', { class: 'row-label' }, 'Seguir jugando');
  const cont = tables.length
    ? [
        savedLabel,
        h('div', { class: 'cont-row' }, ...tables.map((t, i) => {
          const card = contCard(app, t, i === 0);
          if (tables.length > 3) {
            card.addEventListener('focus', () => setText(savedLabel, `Seguir jugando · ${i + 1} de ${tables.length}`));
          }
          return card;
        })),
      ]
    : [];
  const el = h(
    'div',
    { class: tables.length ? 'screen salon saved' : 'screen salon' },
    h(
      'div',
      { class: 'safe' },
      h('div', { class: 'home-title' }, h('h1', {}, 'La Mesa Camilla'), h('span', { class: 'lema' }, 'Los juegos de siempre, en el sofá de siempre')),
      ...cont,
      h('div', { class: 'row-label' }, tables.length ? 'O una partida nueva' : '¿A qué jugamos?'),
      games,
      tip,
      h(
        'div',
        { class: 'home-bottom' },
        h('span', { class: 'ver' }, `Versión ${INSTALLED_VERSION}`),
        h(
          'button',
          { class: 'btn sec', type: 'button', 'data-focus-key': 'home-tarde', onclick: () => { play('click'); void import('./tarde').then((m) => m.openTarde(app)); } },
          app.save.data.tarde ? `La tarde · ronda ${Math.min(app.save.data.tarde.round + 1, app.save.data.tarde.games.length)} de ${app.save.data.tarde.games.length}` : 'La tarde de juegos',
        ),
        settingsBtn,
        h('button', { class: 'btn sec', type: 'button', onclick: () => void askExit(app) }, 'Salir'),
      ),
    ),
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
