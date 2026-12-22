import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { objects } from '../src/games/sopa/retos';
import { copies, OVEJA, ovejaBoard, type OvejaLevel } from '../src/games/todos/oveja';
import { claim, create, deal, gameOver, machineTry, passTurn, roundDone, type TState } from '../src/games/todos/rules';

const mk = (n = 2, level = 'media', rounds = 1, gold = true, seed = 7) => create('oveja', ovejaBoard, n, { level, rounds, gold }, seed);

describe('Cada oveja con su pareja · tableros', () => {
  it('cada dibujo sale una vez (suelto) o dos (pareja), y todo cabe en la rejilla', () => {
    for (const level of Object.keys(OVEJA) as OvejaLevel[]) {
      const L = OVEJA[level];
      for (let seed = 1; seed <= 200; seed++) {
        const b = ovejaBoard(level, 1, new Rng(seed));
        expect(b.tiles.length).toBe(L.cols * L.rows);
        expect(b.tiles.length).toBe(L.pairs * 2 + L.loose);
        for (const t of b.tiles) expect(objects).toContain(t);
        const twice = [...new Set(b.tiles)].filter((t) => copies(b.tiles, t) === 2);
        const once = [...new Set(b.tiles)].filter((t) => copies(b.tiles, t) === 1);
        expect(twice.length).toBe(L.pairs);
        expect(once.length).toBe(L.loose);
        expect(b.groups.length).toBe(L.pairs);
        for (const [a, z] of b.groups) {
          expect(a).not.toBe(z);
          expect(b.tiles[a]).toBe(b.tiles[z]);
        }
        // Los sueltos no están en ninguna pareja.
        const inPairs = new Set(b.groups.flat());
        for (let i = 0; i < b.tiles.length; i++) expect(inPairs.has(i)).toBe(copies(b.tiles, b.tiles[i]) === 2);
      }
    }
  });

  it('el tablero media es el de la ficha: 4 × 4 con seis parejas y cuatro sueltos', () => {
    expect(OVEJA.media).toMatchObject({ cols: 4, rows: 4, pairs: 6, loose: 4 });
  });
});

describe('Cada oveja con su pareja · reglas', () => {
  const pairOf = (s: TState, k = 0) => s.pieces[k].cells;
  const loose = (s: TState) => s.tiles.findIndex((t) => copies(s.tiles, t) === 1);

  it('se lleva la pareja quien la toca primero; un suelto nunca vale', () => {
    let s = mk();
    const [a, b] = pairOf(s);
    const r = claim(s, 1, [b, a]);
    expect(r.kind).toBe('found');
    if (r.kind !== 'found') return;
    s = r.state;
    expect(claim(s, 0, [a, b]).kind).toBe('taken');
    const l = loose(s);
    const other = pairOf(s, 1)[0];
    expect(claim(s, 0, [l, other]).kind).toBe('miss');
    expect(claim(s, 0, [other, other]).kind).toBe('miss');
  });

  it('la máquina acaba siempre el tablero, también con los sueltos de por medio', () => {
    for (let seed = 1; seed < 40; seed++) {
      let s = mk(3, 'dificil', 1, true, seed);
      let guard = 0;
      while (!roundDone(s) && guard++ < 500) {
        const r = claim(s, s.turn, machineTry(s, 'paseo', Math.random));
        s = r.kind === 'found' ? passTurn(r.state) : passTurn(s);
      }
      expect(roundDone(s)).toBe(true);
      expect(s.scores.reduce((x, y) => x + y, 0)).toBe(OVEJA.dificil.pairs - 1 + 3);
    }
  });

  it('un campeonato de tres rondas trae tableros nuevos y acaba en la tercera', () => {
    let s = mk(2, 'facil', 3, false);
    for (let r = 1; r <= 3; r++) {
      expect(s.round).toBe(r);
      for (const p of s.pieces) {
        const x = claim(s, 0, p.cells);
        if (x.kind === 'found') s = x.state;
      }
      expect(roundDone(s)).toBe(true);
      if (r < 3) {
        expect(gameOver(s)).toBe(false);
        s = deal(s, ovejaBoard);
      }
    }
    expect(gameOver(s)).toBe(true);
    expect(s.scores[0]).toBe(OVEJA.facil.pairs * 3);
  });
});
