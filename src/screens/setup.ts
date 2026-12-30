/**
 * Preparar la mesa sin escribir nada: asientos (persona, máquina o vacío), nombre de una lista,
 * color y forma, reglas con su frase y duración. Las reglas se pueden guardar como «de casa».
 */
import type { App, Screen } from '../app';
import { play } from '../core/audio';
import { IDENTITIES, initial, LEVELS, MACHINE, NAMES, seatName, type Seat } from '../core/players';
import { newSeed } from '../core/rng';
import { MAX_TABLES, relativeDate, type SavedTable } from '../core/save';
import { defaultVariants, meta, sinMaquina } from '../games/meta';
import { REGISTRY } from '../games/registry';
import { warmTable } from '../games/base';
import { gameGuide } from '../games/guide';
import type { GameId, TableConfig } from '../games/types';
import { h, setText } from '../ui/dom';
import { bakeImg } from '../ui/bake';
import { cardArt } from '../ui/cards';
import { show } from '../ui/nav';
import { tokenSvg } from '../ui/shapes';
import { openTable } from './home';
import { arrangeDomino, dominoTables, type DominoTable } from './dominoTables';
import { benchedPhones, callTable, keepSeats, offlinePhones, onSitting, phonesLine, readyToStart, seatPhones } from '../remote/sitting';
import { getHub, sameName } from '../remote/hub';
import { linkPhones } from '../remote/lobby';
import { startServer } from '../remote/transport';

interface Draft {
  game: GameId;
  seats: (Seat | null)[];
  variants: Record<string, string>;
  quick: boolean;
  dominoTable?: DominoTable;
}

/** Asientos de partida: los habituales primero, con su color, y sin repetir identidad. */
/** Un móvil pequeño, para la tarjeta de quien juega con el suyo. */
const PHONE_ICON = '<svg viewBox="0 0 40 60" width="40" height="60"><rect x="3" y="3" width="34" height="54" rx="7" fill="#173f34" stroke="#2B211B" stroke-width="4"/><rect x="8" y="10" width="24" height="34" rx="2" fill="#ffe9a8"/><circle cx="20" cy="50" r="3" fill="#ffe9a8"/></svg>';

export function defaultSeats(app: App, max: number, start: number): (Seat | null)[] {
  const profiles = app.save.data.profiles;
  const fallback = ['Abuela', 'Abuelo', 'Mamá', 'Papá', 'Tía', 'Tío'];
  const names = [...profiles.map((p) => p.name), ...fallback.filter((n) => !profiles.some((p) => p.name === n))];
  const seats: (Seat | null)[] = Array.from({ length: max }, (_, i) => {
    if (i >= start) return null;
    const p = profiles.find((x) => x.name === names[i]);
    return { kind: 'persona', name: names[i], identity: p?.identity ?? i };
  });
  // Identidades sin repetir.
  const used = new Set<number>();
  for (const s of seats) {
    if (!s) continue;
    if (used.has(s.identity)) s.identity = [0, 1, 2, 3, 4, 5].find((k) => !used.has(k))!;
    used.add(s.identity);
  }
  return seats;
}

export function startSetup(app: App, game: GameId, focus?: DominoTable): void {
  const m = meta(game);
  const seats = defaultSeats(app, m.max, m.start);
  const house = app.save.data.houseRules[game];
  const draft: Draft = { game, seats, variants: { ...defaultVariants(game), ...(house ?? {}) }, quick: false };
  // Los móviles de la partida anterior preguntan «¿Te sientas a jugar a…?».
  callTable(m.name);
  if (game === 'domino') {
    app.show(dominoTables(app, (table) => {
      const arranged = arrangeDomino(seats, draft.variants, table);
      app.show(playersScreen(app, { ...draft, ...arranged, dominoTable: table }));
    }, focus));
    return;
  }
  app.show(playersScreen(app, draft));
}

function showGuide(app: App, d: Draft): void {
  const guide = gameGuide(d.game, d.variants);
  void app.notice(`${guide.title} · Cómo jugar`, guide.steps.join('\n'), 'Entendido');
}

function filled(d: Pick<Draft, 'seats'>): Seat[] {
  return d.seats.filter((s): s is Seat => !!s);
}

/** La partida suelta y la tarde comparten los mismos asientos y el mismo mando. */
export function seatPicker(app: App, d: Pick<Draft, 'game' | 'seats'>, min: number) {
  const grid = h('div', { class: 'seats', 'data-count': d.seats.length });
  const count = h('div', { class: 'seat-count' });
  const draw = () => {
    grid.replaceChildren(
      ...d.seats.map((s, i) =>
        h(
          'button',
          {
            class: `seat paper focusable${s ? '' : ' empty'}`,
            type: 'button',
            'data-focus-key': `seat-${i}`,
            onclick: () => {
              play('click');
              // Si la tele quita el asiento de un móvil, su móvil lo sabe al momento (sigue en la mesa).
              const before = d.seats[i]?.device;
              void editSeat(app, d, i).then(() => {
                if (before && !d.seats.some((x) => x?.device === before)) getHub().unsit(before);
                draw();
              });
            },
          },
          s ? h('span', { class: 'tk', html: tokenSvg(s.identity, 140) }) : h('span', { class: 'tk', 'aria-hidden': true }, '+'),
          // Quién juega con su móvil se ve en la propia tarjeta, no solo en la línea de abajo.
          s?.device && s.fromPhone ? h('span', { class: 'seat-tel', role: 'img', 'aria-label': 'Con su móvil', html: PHONE_ICON }) : null,
          h(
            'span',
            {},
            h('div', { class: 'nm' }, s ? seatName(s, d.seats) : 'Asiento libre'),
            h('div', { class: 'kd' }, s ? (s.kind === 'maquina' && s.level ? `Máquina · ${MACHINE[s.level].levelName}` : `${IDENTITIES[s.identity].colorName} · ${IDENTITIES[s.identity].shapeName}`) : 'OK para añadir'),
          ),
        ),
      ),
    );
    const n = filled(d).length;
    const range = min === d.seats.length ? `Se necesitan ${min}` : `De ${min} a ${d.seats.length}`;
    count.textContent = `${n} ${n === 1 ? 'jugador' : 'jugadores'} · ${range}`;
  };
  draw();
  return { grid, count, draw };
}

function playersScreen(app: App, d: Draft): Screen {
  const m = meta(d.game);
  /** Quien dice «Sí, me siento» en su móvil aparece solo; con alguien así, se juega con móvil. */
  const sitPhones = () => {
    if (!seatPhones(d.seats)) return false;
    if (m.variants.some((v) => v.key === 'movil')) d.variants.movil = 'si';
    return true;
  };
  sitPhones();
  const back = () => d.dominoTable ? startSetup(app, d.game, d.dominoTable) : app.goHome();
  const { grid, count, draw } = seatPicker(app, d, m.min);
  const line = h('div', { class: 'mesa-moviles', 'aria-live': 'polite' });
  const showLine = () => setText(line, phonesLine(d.seats));
  showLine();
  const el = h(
    'div',
    {},
    h(
      'div',
      { class: 'safe setup-page' },
      h('div', { class: 'setup-head' }, h('h1', {}, m.name), h('h2', {}, '¿Quién juega?'), count),
      grid,
      h(
        'div',
        { class: 'setup-bottom' },
        h('button', { class: 'btn sec', type: 'button', onclick: back }, 'Volver'),
        h('button', { class: 'btn sec', type: 'button', onclick: () => showGuide(app, d) }, 'Cómo jugar'),
        line,
        h(
          'button',
          {
            class: 'btn big',
            type: 'button',
            'data-autofocus': true,
            onclick: () => {
              const n = filled(d).length;
              if (n < m.min) {
                void app.notice('Falta gente', `Para jugar hacen falta al menos ${m.min}. Pulsa en un asiento libre.`);
                return;
              }
              play('click');
              app.show(rulesScreen(app, d));
            },
          },
          'Seguir: las reglas',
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

export async function editSeat(app: App, d: Pick<Draft, 'game' | 'seats'>, i: number): Promise<void> {
  const s = d.seats[i];
  const phone = !!s?.device && !!s.fromPhone;
  const kinds = [
    { value: 'persona', label: 'Persona', sub: phone ? 'jugará con el mando; elige el nombre de la lista' : 'con el mando; elige el nombre de la lista', selected: s?.kind === 'persona' && !phone },
    ...(sinMaquina(d.game) ? [] : LEVELS).map((l) => ({ value: `m:${l}`, label: `Máquina: ${MACHINE[l].name}`, sub: `${MACHINE[l].levelName}. ${MACHINE[l].desc}`, selected: s?.kind === 'maquina' && s.level === l })),
  ];
  const opts = [
    // El asiento de un móvil: primero lo que se hace con esa persona (dejarla fuera o darla de baja).
    ...(phone
      ? [
          { value: 'vacio', label: 'Esta partida no juega', sub: 'su móvil sigue en la mesa para el siguiente juego' },
          { value: 'baja', label: 'Dar de baja de la mesa', sub: 'su móvil sale de la mesa; para volver, escaneará el código' },
          { value: 'id', label: 'Cambiar color y forma' },
        ]
      : []),
    // Asiento libre: primero los móviles (uno nuevo, o los de la mesa que quedaron fuera de esta partida).
    ...(s ? [] : benchedPhones(d.seats).map((p) => ({ value: `tel:${p.device}`, label: `${p.name}, con su móvil`, sub: 'ya está en la mesa' }))),
    ...(s ? [] : [{ value: 'nuevo', label: 'Móvil nuevo', sub: 'escanea el código de la tele y queda en la mesa' }]),
    ...kinds,
    // Quien no está conectado no tiene asiento: se le da de baja desde cualquier asiento libre.
    ...(s ? [] : offlinePhones().map((p) => ({ value: `quita:${p.id}`, label: `Quitar de la mesa a ${p.name}`, sub: 'su móvil está sin conexión; para volver, escaneará el código' }))),
    ...(s && !phone ? [{ value: 'id', label: 'Cambiar color y forma' }, { value: 'vacio', label: 'Dejar el asiento vacío' }] : []),
  ];
  const v = await app.choose<string>(s ? seatName(s, d.seats) : 'Asiento libre', opts, { cancel: 'Volver' });
  if (!v) return;
  const free = () => [0, 1, 2, 3, 4, 5].find((k) => !d.seats.some((x, j) => j !== i && x?.identity === k)) ?? 0;
  if (v === 'vacio') {
    d.seats[i] = null;
    return;
  }
  if (v === 'baja') {
    if (!s?.device || !(await app.confirm(`¿Dar de baja a ${s.name}?`, 'Su móvil sale de la mesa y su asiento queda libre para otra persona. Si quiere volver, tendrá que escanear el código de la tele.', 'Dar de baja', 'Volver'))) return;
    getHub().dropPhone(s.device);
    d.seats[i] = null;
    return;
  }
  if (v === 'nuevo') {
    keepSeats(d.seats);
    await addPhone(app, d, i);
    return;
  }
  if (v.startsWith('quita:')) {
    const who = offlinePhones().find((p) => p.id === v.slice(6));
    if (who && (await app.confirm(`¿Quitar de la mesa a ${who.name}?`, 'La tele deja de esperarle. Si quiere volver, tendrá que escanear el código de la tele.', 'Quitar', 'Volver'))) getHub().dropPhone(who.id);
    return;
  }
  if (v.startsWith('tel:')) {
    // seatPhones lo sienta en el primer asiento libre, con su nombre, su color y su forma.
    keepSeats(d.seats);
    getHub().resit(v.slice(4));
    return;
  }
  if (v === 'id') {
    const id = await pickIdentity(app, d, i);
    if (id !== null && s) s.identity = id;
    return;
  }
  if (v.startsWith('m:')) {
    d.seats[i] = { kind: 'maquina', name: '', identity: s?.identity ?? free(), level: v.slice(2) as Seat['level'] };
    return;
  }
  const name = await pickName(app, s?.kind === 'persona' ? s.name : 'Abuela');
  if (!name) return;
  const prof = app.save.data.profiles.find((p) => p.name === name);
  let identity = s?.identity ?? free();
  if (prof && !d.seats.some((x, j) => j !== i && x?.identity === prof.identity)) identity = prof.identity;
  d.seats[i] = { kind: 'persona', name, identity, picked: true };
  if (!s) {
    const id = await pickIdentity(app, d, i);
    if (id !== null) d.seats[i]!.identity = id;
  }
}

/**
 * Asiento libre → «Móvil nuevo»: la tele enseña el código, el móvil lo escanea, escribe su nombre y
 * queda en la mesa (para esta partida y las siguientes). Así dejar un hueco y conectar a otra persona
 * se hace sin salir de «¿Quién juega?» (Javi, 23-12).
 */
async function addPhone(app: App, d: Pick<Draft, 'game' | 'seats'>, i: number): Promise<void> {
  const hub = getHub();
  let base: string;
  try {
    base = await startServer(hub);
  } catch (e) {
    await app.notice('No puedo conectar con los móviles', `${(e as Error).message} Comprobad que la tele está en la wifi o el cable de casa.`, 'Volver');
    return;
  }
  const identity = [0, 1, 2, 3, 4, 5].find((k) => !d.seats.some((x) => x?.identity === k)) ?? 0;
  const id = IDENTITIES[identity];
  let name = '';
  const info = (seat: number) => ({ seat, label: name || 'Móvil nuevo', name, color: id.color, dark: id.dark, colorName: id.colorName, shape: id.shape, shapeName: id.shapeName });
  const before = hub.seatInfo;
  const l = { named: (_seat: number, n: string) => void (name = n) };
  // Una sala de paso solo para vincularlo: al cerrarla, el móvil queda en la mesa como los demás.
  hub.seatInfo = info;
  hub.open(`alta-${Date.now().toString(36)}`);
  hub.listeners.add(l);
  let device = '';
  try {
    await linkPhones(app, hub, base, [{ seat: i, identity }], info, [], false, 'Listo');
    device = hub.deviceAt(i);
    name ||= hub.deviceName(device) ?? '';
  } finally {
    hub.listeners.delete(l);
    hub.close();
    hub.seatInfo = before;
  }
  // seatPhones lo sienta al momento, con su nombre, su color y su forma.
  if (device) hub.resit(device);
}

async function pickIdentity(app: App, d: Pick<Draft, 'seats'>, i: number): Promise<number | null> {
  const cur = d.seats[i]?.identity;
  return app.choose<number>(
    'Color y forma',
    IDENTITIES.map((id, k) => {
      const taken = d.seats.some((x, j) => j !== i && x?.identity === k);
      return { value: k, label: `${id.colorName} · ${id.shapeName}`, sub: taken ? 'ocupado' : `grabado: ${id.engravingName.toLowerCase()}`, disabled: taken, selected: k === cur, icon: tokenSvg(k, 70) };
    }),
    { cancel: 'Volver' },
  );
}

/** Lista de nombres: arriba los habituales; Arriba/Abajo de uno en uno, Izquierda/Derecha saltan de letra. */
export function pickName(app: App, current: string): Promise<string | null> {
  const habituales = app.save.data.profiles.slice(0, 8).map((p) => p.name);
  const all = [...habituales.map((n) => ({ n, hab: true })), ...NAMES.map((n) => ({ n, hab: false }))];
  return app.dialog<string>((close) => {
    const letter = h('b', {}, '');
    const list = h('div', { class: 'list', 'data-own-keys': true });
    const btns = all.map((x, k) =>
      h(
        'button',
        {
          class: 'opt focusable focus-no-grow',
          type: 'button',
          'data-k': k,
          'data-autofocus': x.n === current && (x.hab || !habituales.includes(current)) ? true : undefined,
          onclick: () => close(x.n),
          onfocus: () => {
            letter.textContent = x.hab ? '★' : initial(x.n);
          },
        },
        h('span', {}, x.n),
        x.hab ? h('span', { class: 'sub' }, ' · habitual') : null,
      ),
    );
    list.append(...btns);
    list.addEventListener('keydown', (e) => {
      const k = Number((document.activeElement as HTMLElement)?.dataset.k ?? -1);
      if (k < 0) return;
      let j = -1;
      if (e.key === 'ArrowDown') j = Math.min(all.length - 1, k + 1);
      else if (e.key === 'ArrowUp') j = Math.max(0, k - 1);
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const cur = all[k].hab ? '★' : initial(all[k].n);
        if (e.key === 'ArrowRight') {
          j = all.findIndex((x, q) => q > k && !x.hab && initial(x.n) !== cur);
          if (j < 0) j = k;
        } else {
          // Primera del grupo de letras anterior.
          let q = k;
          while (q > 0 && (all[q - 1].hab ? '★' : initial(all[q - 1].n)) === cur) q--;
          if (q === k || q === 0) {
            q = Math.max(0, q - 1);
            const prev = all[q].hab ? '★' : initial(all[q].n);
            while (q > 0 && (all[q - 1].hab ? '★' : initial(all[q - 1].n)) === prev) q--;
          }
          j = q;
        }
      } else return;
      e.preventDefault();
      play('move');
      show(btns[j]);
    });
    list.addEventListener('wheel', (e) => {
      const k = Number((document.activeElement as HTMLElement)?.dataset.k ?? 0);
      show(btns[Math.max(0, Math.min(all.length - 1, k + (e.deltaY > 0 ? 1 : -1)))]);
      e.preventDefault();
    });
    return h(
      'div',
      { style: 'display:flex;flex-direction:column;gap:20px;width:1300px' },
      h('h2', {}, '¿Cómo se llama?'),
      h('div', { class: 'names' }, list, h('div', { class: 'letters' }, letter, 'Arriba y Abajo: de uno en uno.', h('br'), 'Izquierda y Derecha: saltan de letra.', h('br'), 'OK: elegir.')),
    );
  });
}

/** Se confirma al pulsar «¡A jugar!». Salir de la preparación nunca borra una partida. */
/** «Otra partida»: misma mesa (juego, jugadores, reglas) con todo a cero. Los móviles se sientan solos. */
export async function playAgain(app: App, cfg0: TableConfig): Promise<void> {
  const cfg = JSON.parse(JSON.stringify(cfg0)) as TableConfig;
  const t: SavedTable = { id: `t${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`, game: cfg.game, cfg, state: REGISTRY[cfg.game].create(cfg, newSeed()), created: Date.now(), updated: Date.now() };
  if (await saveNewTable(app, t)) openTable(app, t);
  else app.goHome();
}

/** La partida guardada de `game` con esta misma gente (por su móvil o por su nombre), la última que se tocó. */
export function aMedias(tables: readonly SavedTable[], game: GameId, seats: readonly Seat[]): SavedTable | undefined {
  const es = (a: Seat, b: Seat) => (a.device && b.device ? a.device === b.device : sameName(a.name, b.name));
  return [...tables]
    .sort((a, b) => b.updated - a.updated)
    .find((t) => t.game === game && t.cfg.seats.length === seats.length && seats.every((s) => t.cfg.seats.some((x) => es(s, x))));
}

/**
 * La aventura dura varias tardes: si esta gente ya tiene una empezada, se ofrece seguirla en vez de
 * abrir otra desde el principio sin avisar. Devuelve true si aquí ya se ha decidido (se sigue o se vuelve).
 */
async function sigueLaDeAntes(app: App, cfg: TableConfig): Promise<boolean> {
  const t = aMedias(app.save.data.tables, cfg.game, cfg.seats);
  if (!t) return false;
  const v = await app.choose<'sigue' | 'otra'>(
    'Ya tenéis una aventura empezada',
    [
      { value: 'sigue', label: 'Seguir donde la dejasteis', sub: REGISTRY[t.game].summary(t.cfg, t.state).line },
      { value: 'otra', label: 'Empezar otra desde el principio' },
    ],
    { text: 'Si empezáis otra, la de antes no se borra.', cancel: 'Volver' },
  );
  if (v === 'otra') return false;
  if (v === 'sigue') {
    // Mismos asientos, con los móviles y el modo que se acaban de elegir.
    t.cfg.seats = t.cfg.seats.map((x) => {
      const s = cfg.seats.find((y) => (x.device && y.device ? x.device === y.device : sameName(x.name, y.name)));
      return s ? { ...x, name: s.name, device: s.device, fromPhone: s.fromPhone } : x;
    });
    t.cfg.variants = { ...t.cfg.variants, ...cfg.variants };
    app.saveTable(t);
    openTable(app, t);
  }
  return true;
}

export async function saveNewTable(app: Pick<App, 'save' | 'confirm'>, table: SavedTable): Promise<boolean> {
  const { tables } = app.save.data;
  if (tables.length >= MAX_TABLES) {
    const oldest = [...tables].sort((a, b) => a.updated - b.updated)[0];
    const ok = await app.confirm(
      'Las seis mesas están ocupadas',
      `¿Sustituimos la partida más antigua (${REGISTRY[oldest.game].name}, ${relativeDate(oldest.updated)})? Se borrará al empezar la nueva.`,
      'Sustituir y jugar',
      'Volver',
    );
    if (!ok) return false;
    // Un único guardado, sin pasar por una copia intermedia con cinco mesas.
    const index = app.save.data.tables.indexOf(oldest);
    if (index < 0) return false;
    app.save.update((d) => (d.tables[index] = table));
  } else {
    app.save.update((d) => d.tables.unshift(table));
  }
  return true;
}

function rulesScreen(app: App, d: Draft): Screen {
  const m = meta(d.game);
  const n = filled(d).length;
  if (n > 4 && d.game === 'parchis') d.variants.tablero = '6';
  const list = h('div', { class: 'rules' });
  const hint = h('p', { class: 'rule-hint' });
  const layout = h('div', { class: 'rule-layout' }, list, hint);
  // En las listas largas, la explicación sigue al foco para que quepan todas las reglas.
  const prompt = 'Usa las flechas para ver la explicación de cada regla.';
  const updateHint = () => {
    hint.textContent = list.querySelector('.rule:focus .help')?.textContent ?? prompt;
  };
  list.addEventListener('focusin', updateHint);
  list.addEventListener('focusout', () => { hint.textContent = prompt; });
  const draw = () => {
    const rows: HTMLElement[] = [];
    const row = (key: string, label: string, value: string, help: string, onClick: () => void) =>
      h('button', { class: 'rule paper focusable', type: 'button', 'data-focus-key': `rule-${key}`, onclick: onClick }, h('span', { style: 'font-weight:700' }, label), h('span', { class: 'val' }, value), h('span', { class: 'help' }, help));
    // Solo donde cambia algo: en los demás juegos no hacía nada.
    if (m.quick !== false) rows.push(
      row('dur', 'Duración', d.quick ? 'Partida rápida' : 'Partida completa', d.quick ? (m.quickHelp?.(d.variants) ?? 'Unos 15 minutos.') : 'La de toda la vida.', () => {
        play('click');
        d.quick = !d.quick;
        draw();
      }),
    );
    for (const v of m.variants) {
      if (v.when && !v.when(n, d.variants)) continue;
      const cur = v.options.find((o) => o.value === d.variants[v.key]) ?? v.options[0];
      rows.push(
        row(v.key, v.label, cur.label + (cur.value === v.def ? '' : ' *'), v.help, () => {
          play('click');
          const i = v.options.indexOf(cur);
          d.variants[v.key] = v.options[(i + 1) % v.options.length].value;
          draw();
        }),
      );
    }
    layout.classList.toggle('compact', rows.length > 5);
    layout.classList.toggle('short', rows.length <= 3);
    if (rows.length <= 3 && !layout.querySelector('img')) layout.prepend(bakeImg(cardArt(m.id)));
    list.replaceChildren(...rows);
    updateHint();
  };
  draw();
  // Mientras se leen las reglas, la tele va trazando la mesa y el tablero: entrar tarda menos.
  const warmNow = () => {
    const seats = filled(d);
    warmTable(REGISTRY[d.game], { game: d.game, seats: seats.map((s) => ({ ...s })), teams: m.teams?.(seats.length, d.variants) ?? null, variants: { ...d.variants }, quick: d.quick });
  };
  warmNow();
  list.addEventListener('click', warmNow);
  const start = async () => {
    // Si alguien contestó mientras se elegían las reglas, revisar el reparto antes de crear la partida.
    if (seatPhones(d.seats)) {
      if (m.variants.some((v) => v.key === 'movil')) d.variants.movil = 'si';
      app.show(playersScreen(app, d));
      return;
    }
    const seats = filled(d);
    const warn = m.humansOnly && seats.some((s) => s.kind === 'maquina') ? `${m.name} se juega con el móvil de cada uno: aquí no juega la máquina.` : m.check?.(seats.length, d.variants, seats);
    if (warn) {
      void app.notice('Así no se puede', warn);
      return;
    }
    // Alguien de la mesa no ha contestado en su móvil: ¿empezar sin esperarle?
    if (!(await readyToStart(app))) return;
    play('click');
    const keep = m.variants.filter((v) => v.keep && d.variants[v.key] !== undefined);
    if (keep.length) app.save.update((s) => (s.houseRules[d.game] = { ...s.houseRules[d.game], ...Object.fromEntries(keep.map((v) => [v.key, d.variants[v.key]])) }));
    const cfg: TableConfig = { game: d.game, seats: seats.map((s) => ({ ...s })), teams: m.teams?.(seats.length, d.variants) ?? null, variants: { ...d.variants }, quick: d.quick };
    if (d.game === 'aventura' && (await sigueLaDeAntes(app, cfg))) return;
    const def = REGISTRY[d.game];
    const t: SavedTable = { id: `t${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`, game: d.game, cfg, state: def.create(cfg, newSeed()), created: Date.now(), updated: Date.now() };
    if (await saveNewTable(app, t)) openTable(app, t);
  };
  const el = h(
    'div',
    {},
    h(
      'div',
      { class: 'safe setup-page' },
      h('div', { class: 'setup-head' }, h('h1', {}, m.name), h('h2', {}, 'Reglas'), h('span', {}, 'OK para cambiar · * Regla modificada')),
      layout,
      h(
        'div',
        { class: 'setup-bottom' },
        h('button', { class: 'btn sec', type: 'button', onclick: () => app.show(playersScreen(app, d)) }, 'Volver'),
        h('button', { class: 'btn sec', type: 'button', onclick: () => showGuide(app, d) }, 'Cómo jugar'),
        h(
          'button',
          {
            class: 'btn sec',
            type: 'button',
            onclick: () => {
              app.save.update((s) => (s.houseRules[d.game] = { ...d.variants }));
              void app.notice('Reglas de casa', 'Guardadas. La próxima vez saldrán así.');
            },
          },
          'Guardar como reglas de casa',
        ),
        h('button', { class: 'btn big', type: 'button', 'data-autofocus': true, onclick: start }, '¡A jugar!'),
      ),
    ),
  );
  return { el, back: () => app.show(playersScreen(app, d)), refresh: draw };
}

/** Desde el resumen al reanudar: cambiar una persona por la máquina (o al revés). */
export async function changeSeatsCfg(app: App, t: SavedTable): Promise<void> {
  const seats = t.cfg.seats;
  const i = await app.choose<number>(
    '¿Quién cambia?',
    seats.map((s, k) => ({ value: k, label: seatName(s, seats), sub: s.kind === 'maquina' && s.level ? `máquina, ${MACHINE[s.level].levelName}` : 'persona', icon: tokenSvg(s.identity, 64) })),
    { cancel: 'Volver' },
  );
  if (i === null) return;
  const s = seats[i];
  const what = await app.choose<string>(
    seatName(s),
    [
      ...(sinMaquina(t.game) ? [] : LEVELS).map((l) => ({ value: `m:${l}`, label: `Máquina: ${MACHINE[l].name}`, sub: MACHINE[l].levelName, selected: s.kind === 'maquina' && s.level === l })),
      { value: 'p', label: 'Persona', selected: s.kind === 'persona' },
    ],
    { cancel: 'Volver' },
  );
  if (!what) return;
  if (what.startsWith('m:')) seats[i] = { kind: 'maquina', name: '', identity: s.identity, level: what.slice(2) as Seat['level'] };
  else {
    const name = s.kind === 'persona' ? s.name : await pickName(app, 'Abuela');
    if (!name) return;
    seats[i] = { kind: 'persona', name, identity: s.identity };
  }
  app.saveTable(t);
}
