/** Mesas de dominó para compartir una sola tele. Los asientos siguen siendo editables. */
import type { App, Screen } from '../app';
import { play } from '../core/audio';
import { MACHINE, type Level, type Seat } from '../core/players';
import { h } from '../ui/dom';

const tables = [
  { id: 'solo', title: 'Solo contra tres', detail: 'Juegas por tu cuenta contra tres máquinas. Solo se ve tu mano.' },
  { id: 'pareja', title: 'Con pareja virtual', detail: `${MACHINE.tertulia.name} juega contigo. Os enfrentáis a otras dos máquinas.` },
  { id: 'familia', title: 'Dos contra la máquina', detail: 'Jugáis en pareja contra dos máquinas. Podéis mirar y decidir juntos.' },
  { id: 'manual', title: 'Preparar la mesa', detail: 'De 2 a 6 jugadores. Elegid los asientos, las reglas y si queréis cortinilla.' },
] as const;

export type DominoTable = typeof tables[number]['id'];

/** Recibe los cuatro perfiles iniciales con identidades distintas, seguidos de dos huecos. */
export function arrangeDomino(seats: (Seat | null)[], variants: Record<string, string>, table: DominoTable) {
  if (table === 'manual') return { seats, variants };
  const [first, second, third, fourth] = seats;
  if (!first || !second || !third || !fourth) throw new Error('Faltan asientos iniciales de dominó');
  const machine = (seat: Seat, level: Level): Seat => ({ kind: 'maquina', name: '', identity: seat.identity, level });
  // Las parejas se sientan enfrente (0 y 2). La segunda persona conserva su ficha y su perfil.
  const family = table === 'familia';
  return {
    seats: [
      first,
      machine(family ? third : second, 'paseo'),
      family ? second : machine(third, 'tertulia'),
      machine(fourth, 'maestro'),
      ...seats.slice(4),
    ],
    variants: { ...variants, modo: table === 'solo' ? 'individual' : 'parejas', vista: 'abierta' },
  };
}

export function dominoTables(app: App, choose: (table: DominoTable) => void, focus: DominoTable = 'solo'): Screen {
  const back = () => app.goHome();
  const el = h('div', { class: 'domino-tables' },
    h('div', { class: 'safe' },
      h('h1', {}, 'Dominó · ¿Cómo jugamos?'),
      h('div', { class: 'table-options' }, ...tables.map(({ id, title, detail }) =>
        h('button', {
          type: 'button', class: 'paper focusable', 'data-focus-key': `domino-${id}`, 'data-autofocus': id === focus,
          onclick: () => { play('click'); choose(id); },
        }, h('strong', {}, title), h('span', {}, detail)),
      )),
      h('div', { class: 'setup-bottom' },
        h('button', { type: 'button', class: 'btn sec', onclick: back }, 'Volver'),
        h('span', {}, 'Después puedes cambiar los nombres y el nivel de cada máquina.'),
      ),
    ),
  );
  return { el, back };
}
