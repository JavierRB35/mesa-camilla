import { expect, it } from 'vitest';
import { matchLine } from '../src/games/duel';
import { createMatch, recordResult } from '../src/games/match';

const name = (i: number) => ['Ana', 'Luis', 'Mar'][i];

it('al mejor de tres, el diploma dice las partidas jugadas de verdad', () => {
  let m = createMatch(2, 'equipos', { teams: [[0], [1]], bestOf: 3 });
  expect(matchLine(m, name)).toBe('Partida 1 de 3: Ana 0, Luis 0');
  m = recordResult(m, 0);
  m = recordResult(m, 0);
  expect(m.over).toBe(true);
  expect(matchLine(m, name)).toBe('2 partidas: Ana 2, Luis 0');
});

it('el rey de la mesa no acaba en una partida que no existe', () => {
  let m = createMatch(3, 'rey', { quick: true });
  while (!m.over) m = recordResult(m, 0);
  expect(matchLine(m, name)).toBe(`Rey de la mesa: ${m.maxGames} partidas.`);
});
