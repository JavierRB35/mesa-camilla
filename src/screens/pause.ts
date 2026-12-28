/** Menú de pausa: seguir, guardar y salir, abandonar (con confirmación) y extras del juego. */
import type { App } from '../app';
import type { SavedTable } from '../core/save';
import { IDENTITIES, LEVELS, MACHINE, NAMES, seatName, type Seat } from '../core/players';
import type { GameView } from '../games/base';
import type { PanelButton } from '../games/types';
import { tokenSvg } from '../ui/shapes';
import { meta, sinMaquina } from '../games/meta';
import { gameGuide } from '../games/guide';
import { getHub } from '../remote/hub';
import { callTable, endCall, lendSeat, remoteSeat, seatResumed, strangers, withoutPhone } from '../remote/sitting';

export async function openPause<S>(app: App, view: GameView<S>, extras: PanelButton[]): Promise<void> {
  const m = meta(view.table.game);
  const canPhones = m.variants.some((v) => v.key === 'movil') && view.cfg.variants.movil !== 'si' && getHub().hasCarry();
  const choice = await app.choose<string>('Pausa', [
    { value: 'seguir', label: 'Seguir jugando', selected: true },
    { value: 'como', label: 'Cómo jugar' },
    ...extras.filter((e) => e.key !== 'como').map((e) => ({ value: `x:${e.key}`, label: e.label })),
    // Partida que se juega con el mando y hay móviles en la mesa: pueden entrar sin salir de ella.
    ...(canPhones ? [{ value: 'moviles', label: 'Jugar con los móviles', sub: 'entran los de la mesa; después, cada persona juega con el suyo' }] : []),
    // Y al revés: si alguien no tiene móvil, la partida puede seguir con el mando.
    ...(view.cfg.variants.movil === 'si' && remoteOk(view.table) ? [{ value: 'mando', label: 'Jugar con el mando', sub: 'sin móviles: todos juegan desde la tele' }] : []),
    ...(sinMaquina(view.table.game) ? [] : [{ value: 'asientos', label: 'Cambiar quién juega', sub: 'persona o máquina' }]),
    { value: 'guardar', label: 'Guardar y salir', sub: 'la partida queda en «Seguir jugando»' },
    { value: 'abandonar', label: 'Abandonar la partida' },
  ]);
  if (!choice || choice === 'seguir') return;
  if (choice === 'como') {
    const guide = gameGuide(view.table.game, view.cfg.variants);
    await app.notice(`${guide.title} · Cómo jugar`, guide.steps.join('\n'), 'Volver a la partida');
    return;
  }
  if (choice.startsWith('x:')) {
    // Si abre otra ventana y lo dice (devuelve una promesa), la partida no sigue hasta que se cierre.
    await (extras.find((e) => `x:${e.key}` === choice)?.onClick() as void | Promise<void>);
    return;
  }
  if (choice === 'guardar') {
    app.saveTable(view.table);
    app.goHome();
    return;
  }
  if (choice === 'abandonar') {
    const ok = await app.confirm('¿Abandonar la partida?', 'Se borrará y no se podrá seguir.', 'Abandonar', 'Seguir jugando');
    if (ok) {
      app.removeTable(view.table.id);
      app.goHome();
    }
    return;
  }
  if (choice === 'mando') {
    await toRemote(app, view);
    return;
  }
  if (choice === 'moviles') {
    await phonesIn(app, view, m.name);
    return;
  }
  if (choice === 'asientos') await changeSeats(app, view);
}

/**
 * Una partida pasa a jugarse con los móviles que acaban de sentarse. Si es la ronda en curso de La
 * tarde de juegos (o La sobremesa), la tarde entera pasa a móviles con esos mismos asientos: si no,
 * la ronda siguiente volvía al mando y dejaba otra vez fuera a los móviles.
 */
export function intoPhones(app: App, t: SavedTable): void {
  if (meta(t.game).variants.some((v) => v.key === 'movil')) t.cfg.variants.movil = 'si';
  app.saveTable(t);
  app.save.update((s) => {
    if (s.tarde?.tableId === t.id) s.tarde = { ...s.tarde, movil: true, seats: t.cfg.seats.map((x) => ({ ...x })) };
  });
}

/**
 * Desde la pausa de una partida que se juega con el mando: pasa a jugarse con los móviles de la mesa,
 * en el mismo punto. Cada móvil va a su asiento (su nombre); para los demás se pregunta en la tele en
 * qué asiento se sientan: nadie ocupa el sitio de otra persona sin que se elija. Si alguna persona se
 * queda sin móvil, se avisa antes de cambiar (tendrá que escanear su código).
 */
async function phonesIn<S>(app: App, view: GameView<S>, name: string): Promise<void> {
  const hub = getHub();
  callTable(name);
  const seats = view.cfg.seats.map((x) => ({ ...x }));
  seatResumed(seats);
  const left: string[] = [];
  for (const p of strangers(seats)) {
    const free = seats.flatMap((x, k) => (x.kind === 'persona' && !x.device ? [k] : []));
    if (!free.length) {
      left.push(p.device);
      continue;
    }
    const k = await app.choose<number>(
      `¿En qué asiento juega ${p.name}?`,
      [...free.map((v) => ({ value: v, label: `En el de ${seats[v].name}`, sub: 'sigue con sus fichas y sus puntos', icon: tokenSvg(seats[v].identity, 64) })), { value: -1, label: 'Esta partida no juega', sub: 'su móvil sigue en la mesa para el siguiente juego' }],
      { cancel: 'Volver' },
    );
    if (k === null) {
      endCall();
      return;
    }
    if (k < 0) left.push(p.device);
    else seats[k] = lendSeat(seats[k], p);
  }
  if (!seats.some((x, k) => x.device && !view.cfg.seats[k].device)) {
    endCall();
    await app.notice('No hay móviles para esta partida', 'Ningún móvil de la mesa está conectado ahora, o no se ha sentado ninguno. Abrid la mesa en el móvil y probad otra vez.', 'Volver a la partida');
    return;
  }
  const alone = withoutPhone(seats).map((x) => x.name);
  if (alone.length) {
    const who = alone.length === 1 ? alone[0] : `${alone.slice(0, -1).join(', ')} y ${alone.at(-1)}`;
    const ok = await app.confirm(`${who} ${alone.length === 1 ? 'necesitará' : 'necesitarán'} su móvil`, 'Con móviles, cada persona juega con el suyo: la tele enseñará su código para que lo escanee. Si no tiene, se puede volver al mando desde Menú y «Jugar con el mando».', 'Pasar a los móviles', 'Seguir con el mando');
    if (!ok) {
      endCall();
      return;
    }
  }
  for (const d of left) hub.unsit(d);
  view.cfg.seats.splice(0, seats.length, ...seats);
  intoPhones(app, view.table);
  const { openTable } = await import('./home');
  openTable(app, view.table);
}

/** ¿Se puede jugar esta partida con el mando? (Hundir la flota entre dos personas, por ejemplo, no.) */
function remoteOk(t: SavedTable): boolean {
  const m = meta(t.game);
  if (m.humansOnly || !m.variants.some((v) => v.key === 'movil')) return false;
  return !m.check?.(t.cfg.seats.length, { ...t.cfg.variants, movil: 'no' }, t.cfg.seats);
}

/**
 * Desde la pausa de una partida con móviles: sigue, en el mismo punto, con el mando de la tele. Es la
 * salida cuando alguien no tiene móvil y la tele se queda esperando su código. Los móviles siguen en
 * la mesa para el siguiente juego.
 */
async function toRemote<S>(app: App, view: GameView<S>): Promise<void> {
  const t = view.table;
  // Primero los móviles dejan la partida y quedan en la mesa con SU nombre (no con el del asiento
  // que se les prestó), esperando el siguiente juego.
  if (getHub().tableId) getHub().close();
  t.cfg.variants.movil = 'no';
  t.cfg.seats.forEach((x, k) => (t.cfg.seats[k] = remoteSeat(x)));
  app.saveTable(t);
  app.save.update((s) => {
    if (s.tarde?.tableId === t.id) s.tarde = { ...s.tarde, movil: false, seats: t.cfg.seats.map((x) => ({ ...x })) };
  });
  const { openTable } = await import('./home');
  openTable(app, t);
}

/** Al reanudar o desde la pausa: cambiar una persona por la máquina (o al revés). */
export async function changeSeats<S>(app: App, view: GameView<S>): Promise<void> {
  const seats = view.cfg.seats;
  const i = await app.choose<number>(
    '¿Quién cambia?',
    seats.map((s, k) => ({ value: k, label: seatName(s, seats), sub: s.kind === 'maquina' && s.level ? `máquina, ${MACHINE[s.level].levelName}` : 'persona', icon: tokenSvg(s.identity, 64) })),
    { cancel: 'Volver' },
  );
  if (i === null) return;
  const s = seats[i];
  const opts = [
    ...LEVELS.map((l) => ({ value: `m:${l}`, label: `Máquina: ${MACHINE[l].name}`, sub: MACHINE[l].levelName, selected: s.kind === 'maquina' && s.level === l })),
    { value: 'p', label: 'Persona', sub: 'elige el nombre', selected: s.kind === 'persona' },
  ];
  const what = await app.choose<string>(`Asiento ${IDENTITIES[s.identity].shapeName.toLowerCase()}`, opts, { cancel: 'Volver' });
  if (!what) return;
  let seat: Seat;
  if (what.startsWith('m:')) {
    seat = { kind: 'maquina', name: '', identity: s.identity, level: what.slice(2) as Seat['level'] };
  } else {
    const name = s.kind === 'persona' ? s.name : await pickNameSimple(app);
    if (!name) return;
    seat = { kind: 'persona', name, identity: s.identity };
  }
  view.swapSeat(i, seat);
}

async function pickNameSimple(app: App): Promise<string | null> {
  const { pickName } = await import('./setup');
  return pickName(app, NAMES[0]);
}
