import { describe, expect, it } from 'vitest';
import type { Seat } from '../src/core/players';
import { sanitizeSave } from '../src/core/save';
import { eligibleGames, finished, honors, isSobremesaGame, newTarde, pickSobremesa, recordRound, roundPoints, SOBREMESA_GAMES, SOBREMESA_SIZE, standings, whyNot } from '../src/core/tarde';

const P = (name: string, identity: number): Seat => ({ kind: 'persona', name, identity });
const M = (identity: number): Seat => ({ kind: 'maquina', name: '', identity, level: 'tertulia' });

describe('La tarde de juegos', () => {
  it('puntos por ronda: ganar 100, empate total 50, ganadores empatados a medias', () => {
    expect(roundPoints(4, [2])).toEqual([33, 33, 100, 33]);
    expect(roundPoints(2, [0])).toEqual([100, 0]);
    expect(roundPoints(3, [])).toEqual([50, 50, 50]);
    expect(roundPoints(4, [0, 1])).toEqual([83, 83, 17, 17]);
    expect(roundPoints(3, [0, 1, 2])).toEqual([50, 50, 50]);
  });

  it('clasificación con puestos compartidos', () => {
    let t = newTarde([P('Ana', 0), P('Luis', 1), M(2)], ['oca', 'poker'], true, false, 1);
    t = recordRound(t, [0]);
    expect(finished(t)).toBe(false);
    t = recordRound(t, [1]);
    expect(finished(t)).toBe(true);
    const s = standings(t);
    expect(s.map((r) => r.place)).toEqual([1, 1, 3]);
    expect(s[0].total).toBe(125);
  });

  it('solo juegos individuales que admiten a estos jugadores', () => {
    const four = [P('Ana', 0), P('Luis', 1), P('Pepa', 2), M(3)];
    const g = eligibleGames(four, false);
    expect(g).toContain('parchis');
    expect(g).toContain('escoba');
    expect(g).toContain('domino');
    expect(g).not.toContain('tute');
    expect(g).not.toContain('impostor');
    expect(g).not.toContain('flota');
    expect(whyNot('chinas', [...four, P('Mar', 4)], false)).not.toBeNull();
    expect(eligibleGames([P('Ana', 0), P('Luis', 1), P('Pepa', 2)], true)).toContain('impostor');
  });

  it('se guarda y se limpia al leer', () => {
    const t = recordRound(newTarde([P('Ana', 0), M(1)], ['raya', 'damas', 'chinas'], true, false, 5), [1]);
    const back = sanitizeSave({ version: 2, tarde: JSON.parse(JSON.stringify(t)) });
    expect(back.tarde).toEqual(t);
    expect(sanitizeSave({ version: 2, tarde: { ...t, games: ['nada'] } }).tarde).toBeNull();
    expect(sanitizeSave({ version: 2 }).tarde).toBeNull();
  });

  it('La sobremesa: juegos de «Todos a una» al azar, sin repetir, y cada tarde distintos', () => {
    const four = [P('Ana', 0), P('Luis', 1), M(2), M(3)];
    const a = pickSobremesa(four, false, () => 0.1);
    expect(a).toHaveLength(SOBREMESA_SIZE);
    expect(new Set(a).size).toBe(a.length);
    expect(a.every(isSobremesaGame)).toBe(true);
    expect(a.every((g) => !whyNot(g, four, false))).toBe(true);
    expect(pickSobremesa(four, false, () => 0.9)).not.toEqual(a);
    expect(SOBREMESA_GAMES).toEqual(expect.arrayContaining(['cuenta', 'veo', 'entendedor']));
    expect(isSobremesaGame('parchis')).toBe(false);
  });

  it('reconocimientos: el título de cada juego para quien lo gana; empates compartidos y sin ganador, nada', () => {
    let t = newTarde([P('Ana', 0), P('Luis', 1), M(2)], ['cuenta', 'veo', 'parchis', 'entendedor'], true, false, 1, true);
    t = recordRound(t, [0]);
    t = recordRound(t, [1, 2]);
    t = recordRound(t, [1]);
    t = recordRound(t, []);
    expect(honors(t)).toEqual([
      { title: 'Calculadora humana', game: 'cuenta', seats: [0] },
      { title: 'Vista de lince', game: 'veo', seats: [1, 2] },
    ]);
  });

  it('La sobremesa se guarda; una tarde vieja sin la marca sigue siendo tarde normal', () => {
    const t = newTarde([P('Ana', 0), M(1)], ['cuenta', 'tinta'], true, false, 5, true);
    expect(sanitizeSave({ version: 2, tarde: JSON.parse(JSON.stringify(t)) }).tarde?.sobremesa).toBe(true);
    const { sobremesa: _, ...old } = t;
    expect(sanitizeSave({ version: 2, tarde: old }).tarde?.sobremesa).toBe(false);
  });
});
