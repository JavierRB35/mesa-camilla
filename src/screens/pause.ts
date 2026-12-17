/** Menú de pausa: seguir, guardar y salir, abandonar (con confirmación) y extras del juego. */
import type { App } from '../app';
import { IDENTITIES, LEVELS, MACHINE, NAMES, seatName, type Seat } from '../core/players';
import type { GameView } from '../games/base';
import type { PanelButton } from '../games/types';
import { tokenSvg } from '../ui/shapes';
import { meta } from '../games/meta';
import { gameGuide } from '../games/guide';

export async function openPause<S>(app: App, view: GameView<S>, extras: PanelButton[]): Promise<void> {
  const choice = await app.choose<string>('Pausa', [
    { value: 'seguir', label: 'Seguir jugando', selected: true },
    { value: 'como', label: 'Cómo jugar' },
    ...extras.filter((e) => e.key !== 'como').map((e) => ({ value: `x:${e.key}`, label: e.label })),
    ...(meta(view.table.game).humansOnly ? [] : [{ value: 'asientos', label: 'Cambiar quién juega', sub: 'persona o máquina' }]),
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
    extras.find((e) => `x:${e.key}` === choice)?.onClick();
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
  if (choice === 'asientos') await changeSeats(app, view);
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
