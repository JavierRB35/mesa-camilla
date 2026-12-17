import { describe, expect, it } from 'vitest';
import type { Seat } from '../src/core/players';
import { DOMINO } from '../src/games/domino';
import { meta } from '../src/games/meta';
import { arrangeDomino, type DominoTable } from '../src/screens/dominoTables';

const profiles: (Seat | null)[] = [
  { kind: 'persona', name: 'Carmen', identity: 3 },
  { kind: 'persona', name: 'Antonio', identity: 0 },
  { kind: 'persona', name: 'Ana', identity: 5 },
  { kind: 'persona', name: 'José', identity: 1 },
  null, null,
];
const house = { modo: 'nueve', vista: 'cortinilla', meta: '150', cierrePropias: 'no' };

function start(table: DominoTable) {
  const draft = arrangeDomino(profiles, house, table);
  const seats = draft.seats.filter((s): s is Seat => s !== null);
  const { variants } = draft;
  const teams = meta('domino').teams!(seats.length, variants);
  const state = DOMINO.create({ game: 'domino', seats, variants, teams, quick: false }, 22);
  return { draft, seats, teams, state };
}

describe('Mesas de dominó en una tele', () => {
  it('solo contra tres reparte las 28 fichas entre cuatro rivales individuales', () => {
    const { seats, state, teams } = start('solo');
    expect(seats[0]).toEqual(profiles[0]);
    expect(seats.slice(1).map(s => s.level)).toEqual(['paseo', 'tertulia', 'maestro']);
    expect(teams).toBeNull();
    expect(state.teamOf).toEqual([0, 1, 2, 3]);
    expect(state.hands.map(h => h.length)).toEqual([7, 7, 7, 7]);
    expect(state.pool).toEqual([]);
  });

  it('el compañero virtual se sienta enfrente de la persona', () => {
    const { seats, state, teams } = start('pareja');
    expect(teams).toEqual([[0, 2], [1, 3]]);
    expect(state.teamOf).toEqual([0, 1, 0, 1]);
    expect(seats[2]).toMatchObject({ kind: 'maquina', level: 'tertulia' });
    expect(seats.filter(s => s.kind === 'persona')).toHaveLength(1);
  });

  it('los dos primeros perfiles forman pareja sin perder sus identidades', () => {
    const { seats, state } = start('familia');
    expect([seats[0], seats[2]]).toEqual(profiles.slice(0, 2));
    expect([seats[1].kind, seats[3].kind]).toEqual(['maquina', 'maquina']);
    expect(state.teamOf).toEqual([0, 1, 0, 1]);
    expect(new Set(seats.map(s => s.identity)).size).toBe(4);
  });

  it.each(['solo', 'pareja', 'familia'] as const)('%s mantiene los huecos y las reglas de puntuación de casa', (id) => {
    const { draft, state } = start(id);
    expect(draft.seats.slice(4)).toEqual([null, null]);
    expect(state.v).toMatchObject({ vista: 'abierta', meta: 150, cierrePropias: false });
    expect(house).toMatchObject({ modo: 'nueve', vista: 'cortinilla' });
    expect(profiles.slice(0, 4).every(s => s?.kind === 'persona')).toBe(true);
  });

  it('la preparación manual conserva perfiles, doble nueve y cortinilla', () => {
    const { draft, state } = start('manual');
    expect(draft.seats).toEqual(profiles);
    expect(state.v).toMatchObject({ modo: 'nueve', vista: 'cortinilla' });
  });
});
