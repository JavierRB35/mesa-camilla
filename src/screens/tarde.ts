/**
 * La tarde de juegos: quién juega, qué juegos y en qué orden, y entre ronda y ronda la
 * clasificación común. Al final, diploma de la tarde. Cada ronda es una mesa normal (se guarda,
 * se pausa y se sigue desde «Seguir jugando»); al acabarla, su diploma lleva a la clasificación.
 */
import type { App, Screen } from '../app';
import { play } from '../core/audio';
import { seatName, type Seat } from '../core/players';
import { newSeed } from '../core/rng';
import type { SavedTable } from '../core/save';
import { eligibleGames, finished, honors, isSobremesaGame, MAX_GAMES, MIN_GAMES, newTarde, pickSobremesa, standings, tardeVariants, type Tarde } from '../core/tarde';
import { meta } from '../games/meta';
import { REGISTRY } from '../games/registry';
import type { GameId, TableConfig } from '../games/types';
import { bakeImg } from '../ui/bake';
import { cardArt } from '../ui/cards';
import { h } from '../ui/dom';
import { tokenSvg } from '../ui/shapes';
import { showDiploma } from './diploma';
import { openTable } from './home';
import { defaultSeats, saveNewTable, seatPicker } from './setup';
import { callTable, onSitting, phonesLine, readyToStart, seatPhones } from '../remote/sitting';

interface TDraft {
  game: GameId;
  seats: (Seat | null)[];
  games: GameId[];
  quick: boolean;
  movil: boolean;
  /** La sobremesa: solo juegos de «Todos a una», con reconocimientos en el diploma. */
  sobremesa: boolean;
}

/** Cómo se llama la tarde en pantalla. */
const tardeName = (sobremesa: boolean) => (sobremesa ? 'La sobremesa' : 'La tarde de juegos');

/** «Ana», «Ana y Luis», «Ana, Luis y Mar». */
const andList = (names: string[]) => (names.length < 3 ? names.join(' y ') : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`);

/** Desde el inicio: la tarde en curso o una nueva. */
export function openTarde(app: App): void {
  if (app.save.data.tarde) {
    app.show(hubScreen(app));
    return;
  }
  const d: TDraft = { game: 'parchis', seats: defaultSeats(app, 6, 3), games: [], quick: true, movil: false, sobremesa: false };
  // Los móviles de la partida anterior preguntan «¿Te sientas a jugar a la tarde de juegos?».
  callTable('la tarde de juegos');
  app.show(playersScreen(app, d));
}

const filled = (d: TDraft): Seat[] => d.seats.filter((s): s is Seat => !!s);

function playersScreen(app: App, d: TDraft): Screen {
  // Quien dice «Sí, me siento» en su móvil aparece solo, y entonces la tarde va con móviles.
  const sitPhones = () => {
    if (!seatPhones(d.seats)) return false;
    d.movil = true;
    return true;
  };
  sitPhones();
  const { grid, count, draw } = seatPicker(app, d, 2);
  const line = h('div', { class: 'mesa-moviles', 'aria-live': 'polite' });
  const showLine = () => (line.textContent = phonesLine(d.seats));
  showLine();
  const back = () => app.goHome();
  const el = h(
    'div',
    {},
    h(
      'div',
      { class: 'safe setup-page' },
      h('div', { class: 'setup-head' }, h('h1', {}, 'La tarde de juegos'), h('h2', {}, '¿Quién juega?'), count),
      grid,
      h(
        'div',
        { class: 'setup-bottom' },
        h('button', { class: 'btn sec', type: 'button', onclick: back }, 'Volver'),
        line,
        h(
          'button',
          {
            class: 'btn big',
            type: 'button',
            'data-autofocus': true,
            onclick: () => {
              if (filled(d).length < 2) {
                void app.notice('Falta gente', 'Para la tarde hacen falta al menos 2. Pulsa en un asiento libre.');
                return;
              }
              play('click');
              app.show(gamesScreen(app, d));
            },
          },
          'Seguir: los juegos',
        ),
      ),
    ),
  );
  const off = onSitting(() => {
    sitPhones();
    draw();
    showLine();
  });
  return { el, back, refresh: () => (draw(), showLine()), destroy: off };
}

function gamesScreen(app: App, d: TDraft): Screen {
  const seats = filled(d);
  const grid = h('div', { class: 'tarde-games' });
  const opts = h('div', { class: 'tarde-opts' });
  const note = h('div', { class: 'light tarde-note' });
  const startBtn = h('button', { class: 'btn big', type: 'button', 'data-autofocus': true }, '');
  const draw = () => {
    startBtn.textContent = d.sobremesa ? '¡Empieza la sobremesa!' : '¡Empieza la tarde!';
    const ok = eligibleGames(seats, d.movil).filter((g) => !d.sobremesa || isSobremesaGame(g));
    d.games = d.games.filter((g) => ok.includes(g));
    const row = (key: string, label: string, value: string, onClick: () => void) =>
      h('button', { class: 'rule paper focusable tarde-opt', type: 'button', 'data-focus-key': `opt-${key}`, onclick: onClick }, h('span', { style: 'font-weight:700' }, label), h('span', { class: 'val' }, value));
    opts.replaceChildren(
      row('sobremesa', 'La sobremesa', d.sobremesa ? 'Sí' : 'No', () => {
        play('click');
        d.sobremesa = !d.sobremesa;
        // Ya preparada: unos juegos de «Todos a una» al azar, que se pueden cambiar.
        if (d.sobremesa) d.games = pickSobremesa(seats, d.movil);
        draw();
      }),
      row('dur', 'Partidas', d.quick ? 'Rápidas' : 'Completas', () => {
        play('click');
        d.quick = !d.quick;
        draw();
      }),
      row('movil', 'Con el móvil de cada uno', d.movil ? 'Sí' : 'No', () => {
        play('click');
        d.movil = !d.movil;
        draw();
      }),
    );
    grid.replaceChildren(
      ...ok.map((g) => {
        const k = d.games.indexOf(g);
        return h(
          'button',
          {
            class: `tarde-game paper focusable${k >= 0 ? ' on' : ''}`,
            type: 'button',
            'data-focus-key': `tg-${g}`,
            'aria-pressed': k >= 0 ? 'true' : 'false',
            onclick: () => {
              play('click');
              if (k >= 0) d.games.splice(k, 1);
              else if (d.games.length < MAX_GAMES) d.games.push(g);
              else void app.notice('Ya hay bastantes', `La tarde lleva como mucho ${MAX_GAMES} juegos. Quita uno para poner otro.`);
              draw();
            },
          },
          h('span', { class: 'art' }, bakeImg(cardArt(g, true))),
          h('span', { class: 'nm' }, REGISTRY[g].name),
          k >= 0 ? h('span', { class: 'ord' }, `${k + 1}º`) : null,
        );
      }),
    );
    const order = `Orden: ${d.games.map((g) => REGISTRY[g].name).join(' → ')}`;
    // El orden ya se ve en las fichas (1º, 2º…): con seis nombres largos va en una línea, sin pisar los botones.
    note.classList.toggle('una', !d.sobremesa && d.games.length > 0);
    note.textContent = d.sobremesa
      ? `${d.games.length ? `${order}. ` : ''}Quien gana cada juego se lleva su título en el diploma: Calculadora humana, Vista de lince…`
      : d.games.length
        ? order
        : `Elige de ${MIN_GAMES} a ${MAX_GAMES} juegos, en el orden en que se jugarán. Solo salen los que valen para ${seats.length}, cada uno por su cuenta.`;
  };
  draw();
  const back = () => app.show(playersScreen(app, d));
  const start = async () => {
    if (d.games.length < MIN_GAMES) {
      void app.notice('Faltan juegos', `Elige al menos ${MIN_GAMES} juegos para la tarde.`);
      return;
    }
    if (!(await readyToStart(app))) return;
    play('click');
    app.save.update((s) => (s.tarde = newTarde(seats, d.games, d.quick, d.movil, Date.now(), d.sobremesa && d.games.every(isSobremesaGame))));
    app.show(hubScreen(app));
  };
  startBtn.onclick = () => void start();
  const el = h(
    'div',
    {},
    h(
      'div',
      { class: 'safe setup-page' },
      h('div', { class: 'setup-head' }, h('h1', {}, 'La tarde de juegos'), h('h2', {}, '¿A qué jugamos?')),
      opts,
      grid,
      note,
      h('div', { class: 'setup-bottom' }, h('button', { class: 'btn sec', type: 'button', onclick: back }, 'Volver'), startBtn),
    ),
  );
  return { el, back, refresh: draw };
}

function currentTable(app: App, t: Tarde): SavedTable | null {
  return t.tableId ? (app.save.data.tables.find((x) => x.id === t.tableId) ?? null) : null;
}

/** Entre ronda y ronda: los juegos de la tarde, la clasificación y el siguiente paso. */
export function hubScreen(app: App): Screen {
  const t = app.save.data.tarde;
  if (!t) return { el: h('div'), back: () => app.goHome() };
  const done = finished(t);
  const name = (i: number) => seatName(t.seats[i], t.seats);
  const who = (seats: number[]) => andList(seats.map(name));
  const titles = new Map(honors(t).map((x) => [x.game, x.title]));
  const games = h(
    'div',
    { class: `tarde-list${t.games.length > 4 ? ' many' : ''}` },
    ...t.games.map((g, i) => {
      const r = t.results[i];
      const state = r ? 'done' : i === t.round ? 'now' : '';
      const title = r && t.sobremesa && r.winners.length ? titles.get(r.game) : undefined;
      // En La sobremesa, el título y las fichas de quien lo gana (sus nombres están en la tabla): cabe en una línea.
      const line = title
        ? h('span', { class: 'w sm-honor', 'aria-label': `${title}: ${who(r!.winners)}` }, title, ...r!.winners.map((k) => h('span', { html: tokenSvg(t.seats[k].identity, 44) })))
        : h('span', { class: 'w' }, r ? (r.winners.length ? `Gana ${who(r.winners)}` : 'Sin ganador') : i === t.round ? (currentTable(app, t) ? 'A medias' : 'La siguiente') : '');
      return h('div', { class: `tarde-round paper ${state}` }, h('span', { class: 'n' }, `${i + 1}`), h('span', { class: 'g' }, REGISTRY[g].name), line);
    }),
  );
  const rows = standings(t);
  const table = h(
    'div',
    { class: 'tarde-table paper' },
    h('div', { class: 'tarde-th' }, h('span', {}, ''), h('span', {}, 'Jugador'), h('span', {}, 'Ganadas'), h('span', {}, 'Puntos')),
    ...rows.map((r) =>
      h(
        'div',
        { class: `tarde-tr${r.place === 1 && t.results.length ? ' top' : ''}` },
        h('span', { class: 'p' }, t.results.length ? `${r.place}º` : '—'),
        h('span', { class: 'who' }, h('span', { html: tokenSvg(t.seats[r.seat].identity, 64) }), name(r.seat)),
        h('span', {}, `${r.wins}`),
        h('strong', {}, `${r.total}`),
      ),
    ),
  );
  const next = done ? null : t.games[t.round];
  const live = done ? null : currentTable(app, t);
  const primary = done
    ? h('button', { class: 'btn big', type: 'button', 'data-autofocus': true, onclick: () => tardeDiploma(app) }, t.sobremesa ? 'Ver el diploma de la sobremesa' : 'Ver el diploma de la tarde')
    : h(
        'button',
        {
          class: 'btn big',
          type: 'button',
          'data-autofocus': true,
          onclick: () => {
            play('click');
            void playRound(app);
          },
        },
        live ? `Seguir: ${REGISTRY[next!].name}` : `Jugar: ${REGISTRY[next!].name}`,
      );
  const end = done
    ? null
    : h(
        'button',
        {
          class: 'btn sec',
          type: 'button',
          onclick: async () => {
            const ok = await app.confirm(t.sobremesa ? '¿Terminamos la sobremesa aquí?' : '¿Terminamos la tarde aquí?', t.results.length ? 'Se da el diploma con las rondas jugadas.' : 'Aún no se ha jugado ninguna ronda: la tarde se borra.', t.sobremesa ? 'Terminar la sobremesa' : 'Terminar la tarde', 'Seguir');
            if (!ok) return;
            if (!t.results.length) {
              app.save.update((s) => (s.tarde = null));
              app.goHome();
              return;
            }
            app.save.update((s) => s.tarde && (s.tarde = { ...s.tarde, games: s.tarde.games.slice(0, s.tarde.results.length), round: s.tarde.results.length, tableId: null }));
            tardeDiploma(app);
          },
        },
        t.sobremesa ? 'Terminar la sobremesa' : 'Terminar la tarde',
      );
  const sub = done ? 'Clasificación final' : t.results.length ? `Ronda ${t.round + 1} de ${t.games.length}` : `${t.games.length} juegos · ${t.quick ? 'partidas rápidas' : 'partidas completas'}`;
  const el = h(
    'div',
    {},
    h(
      'div',
      { class: 'safe setup-page' },
      h('div', { class: 'setup-head' }, h('h1', {}, tardeName(t.sobremesa)), h('h2', {}, sub)),
      h(
        'div',
        { class: 'tarde-hub' },
        games,
        h('div', {}, table, h('div', { class: 'light tarde-note' }, t.sobremesa ? 'Ganar un juego da 100 puntos y su título para el diploma; los demás se reparten lo que queda.' : 'Ganar una partida da 100 puntos; los demás se reparten lo que queda según cuántos sean.')),
      ),
      h('div', { class: 'setup-bottom' }, h('button', { class: 'btn sec', type: 'button', onclick: () => app.goHome() }, 'Volver al inicio'), end, primary),
    ),
  );
  return { el, back: () => app.goHome() };
}

/** Empieza (o sigue) la ronda en juego: una mesa normal con los jugadores de la tarde. */
async function playRound(app: App): Promise<void> {
  const t = app.save.data.tarde;
  if (!t || finished(t)) return;
  const live = currentTable(app, t);
  if (live) {
    openTable(app, live);
    return;
  }
  const game = t.games[t.round];
  const seats = t.seats.map((s) => ({ ...s }));
  const m = meta(game);
  const variants = tardeVariants(game, seats.length, t.movil, app.save.data.houseRules[game] ?? {});
  const cfg: TableConfig = { game, seats, teams: m.teams?.(seats.length, variants) ?? null, variants, quick: t.quick };
  const table: SavedTable = { id: `t${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`, game, cfg, state: REGISTRY[game].create(cfg, newSeed()), created: Date.now(), updated: Date.now() };
  if (!(await saveNewTable(app, table))) return;
  app.save.update((s) => s.tarde && (s.tarde = { ...s.tarde, tableId: table.id }));
  openTable(app, table);
}

/** Diploma final: los primeros (empates compartidos) y cómo quedó cada uno. */
function tardeDiploma(app: App): void {
  const t = app.save.data.tarde;
  if (!t) {
    app.goHome();
    return;
  }
  const rows = standings(t);
  const top = rows.filter((r) => r.place === 1);
  const name = (i: number) => seatName(t.seats[i], t.seats);
  const winner = andList(top.map((r) => name(r.seat)));
  const score = rows.map((r) => `${name(r.seat)} ${r.total}`).join(' · ');
  const facts = t.sobremesa ? [score] : [`${t.results.length} juegos: ${t.results.map((r) => REGISTRY[r.game].name).join(', ')}.`, score];
  // Reconocimientos de La sobremesa: el título de cada juego para quien lo ganó.
  const list = t.sobremesa ? honors(t).map((x) => ({ title: x.title, who: andList(x.seats.map(name)), identity: x.seats.length === 1 ? t.seats[x.seats[0]].identity : -1 })) : undefined;
  app.save.update((s) => (s.tarde = null));
  play('applause');
  showDiploma(
    app,
    { game: t.games[0], seats: t.seats, teams: null, variants: {}, quick: t.quick },
    t.games[0],
    { winner, identity: top.length === 1 ? t.seats[top[0].seat].identity : -1, motto: top.length === 1 ? (t.sobremesa ? 'Primer puesto de la sobremesa' : 'Primer puesto de la tarde') : 'Empate en el primer puesto', facts, winners: top.map((r) => r.seat) },
    { title: t.sobremesa ? 'LA SOBREMESA' : 'LA TARDE DE JUEGOS', honors: list, next: { label: 'Volver al inicio', go: () => app.goHome() } },
  );
}
