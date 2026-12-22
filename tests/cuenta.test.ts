import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { CUENTA, cuentaBoard, targetOf, type CuentaLevel } from '../src/games/todos/cuenta';
import { claim, create, deal, gameOver, GOLD, leaders, machineTry, passTurn, remaining, roundDone, type TState } from '../src/games/todos/rules';

const mk = (n = 2, level = 'media', rounds = 1, gold = true, seed = 7) => create('cuenta', cuentaBoard, n, { level, rounds, gold }, seed);

describe('La cuenta de la vieja · tableros', () => {
  it('cada número tiene un único compañero y el tablero se resuelve entero', () => {
    for (const level of Object.keys(CUENTA) as CuentaLevel[]) {
      for (let seed = 1; seed <= 200; seed++) {
        const b = cuentaBoard(level, 1 + (seed % 5), new Rng(seed));
        const L = CUENTA[level];
        const t = targetOf(b.goal);
        const nums = b.tiles.map(Number);
        expect(nums.length).toBe(L.cols * L.rows);
        expect(new Set(nums).size).toBe(nums.length);
        expect(nums).not.toContain(t / 2);
        expect(L.targets).toContain(t);
        for (const v of nums) expect(nums.filter((w) => w + v === t).length).toBe(1);
        expect(b.groups.length).toBe(L.pairs);
        const covered = b.groups.flat().sort((a, z) => a - z);
        expect(covered).toEqual(nums.map((_, i) => i));
        for (const [a, z] of b.groups) expect(nums[a] + nums[z]).toBe(t);
      }
    }
  });
});

describe('La cuenta de la vieja · reglas', () => {
  it('se lleva la pareja quien la toca primero, en cualquier orden', () => {
    const s = mk();
    const [a, b] = s.pieces[0].cells;
    const r = claim(s, 1, [b, a]);
    expect(r.kind).toBe('found');
    if (r.kind !== 'found') return;
    expect(r.state.pieces[0].by).toBe(1);
    expect(r.state.scores[1]).toBe(s.pieces[0].gold ? GOLD : 1);
    expect(claim(r.state, 0, [a, b]).kind).toBe('taken');
  });

  it('dos que no suman, o la misma casilla dos veces, no valen', () => {
    const s = mk();
    const [a] = s.pieces[0].cells;
    const [, c] = s.pieces[1].cells;
    expect(claim(s, 0, [a, c]).kind).toBe('miss');
    expect(claim(s, 0, [a, a]).kind).toBe('miss');
    expect(claim(s, 0, [a, 999]).kind).toBe('miss');
  });

  it('una sola pieza de oro por ronda, y vale el triple', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = mk(2, 'facil', 1, true, seed);
      expect(s.pieces.filter((p) => p.gold).length).toBe(1);
      const g = s.pieces.findIndex((p) => p.gold);
      const r = claim(s, 0, s.pieces[g].cells);
      expect(r.kind === 'found' && r.points).toBe(GOLD);
    }
    expect(mk(2, 'facil', 1, false).pieces.some((p) => p.gold)).toBe(false);
  });

  it('campeonato: al acabar una ronda se reparte otra y los puntos siguen', () => {
    let s: TState = mk(2, 'facil', 3, false);
    for (let round = 1; round <= 3; round++) {
      expect(s.round).toBe(round);
      for (const p of s.pieces) {
        const r = claim(s, round % 2, p.cells);
        if (r.kind !== 'found') throw new Error('debería valer');
        s = r.state;
      }
      expect(roundDone(s)).toBe(true);
      expect(gameOver(s)).toBe(round === 3);
      if (round < 3) s = deal(s, cuentaBoard);
    }
    expect(s.scores).toEqual([5, 10]);
    expect(leaders(s)).toEqual([1]);
  });

  it('cada ronda pide una suma distinta de la anterior', () => {
    for (let seed = 1; seed < 60; seed++) {
      let s = mk(2, 'media', 5, false, seed);
      for (let r = 2; r <= 5; r++) {
        const prev = s.goal;
        s = deal(s, cuentaBoard);
        expect(s.goal).not.toBe(prev);
      }
    }
  });

  it('con mando, fallar pasa el turno', () => {
    const s = mk(3);
    expect(passTurn(s).turn).toBe(1);
    expect(passTurn(passTurn(passTurn(s))).turn).toBe(0);
  });

  it('la máquina siempre acaba el tablero y el Maestro casi no falla', () => {
    for (const lvl of ['paseo', 'tertulia', 'maestro'] as const) {
      let misses = 0;
      let tries = 0;
      for (let seed = 1; seed <= 30; seed++) {
        let s = mk(1, 'dificil', 1, true, seed);
        let k = seed;
        const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
        for (let i = 0; i < 500 && remaining(s) > 0; i++) {
          tries++;
          const r = claim(s, 0, machineTry(s, lvl, rnd));
          if (r.kind === 'found') s = r.state;
          else misses++;
        }
        expect(remaining(s)).toBe(0);
      }
      const rate = misses / tries;
      if (lvl === 'maestro') expect(rate).toBeLessThan(0.12);
      if (lvl === 'paseo') expect(rate).toBeGreaterThan(0.2);
    }
  });
});
