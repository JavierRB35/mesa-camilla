import { describe, expect, it } from 'vitest';
import * as oca from '../src/games/oca/rules';
import { chooseMove as ocaAi } from '../src/games/oca/ai';
import * as damas from '../src/games/damas/rules';
import { chooseMove as damasAi } from '../src/games/damas/ai';
import * as dom from '../src/games/domino/rules';
import { chooseMove as domAi } from '../src/games/domino/ai';
import * as raya from '../src/games/raya/rules';
import { chooseMove as rayaAi } from '../src/games/raya/ai';
import * as bingo from '../src/games/bingo/rules';
import { Rng } from '../src/core/rng';
import type { Level } from '../src/core/players';

describe('oca', () => {
  it('la espiral tiene 63 casillas distintas y acaba en el centro', () => {
    const sp = oca.spiral();
    expect(new Set(sp.map(([r, c]) => `${r},${c}`)).size).toBe(63);
    expect(sp[62][0]).toBe(3);
  });
  it('de oca a oca y tiro porque me toca', () => {
    const s = oca.create(2, oca.DEFAULT_VARIANTS, 1);
    s.turn = 0;
    const r = oca.play(s, [2, 3]);
    expect(r.state.pos[0][0]).toBe(9);
    expect(r.state.turn).toBe(0);
    expect(r.state.phase).toBe('roll');
  });
  it('tirar no mueve la ficha: primero se ve adónde va y luego se mueve', () => {
    const s = oca.create(2, oca.DEFAULT_VARIANTS, 1);
    s.turn = 0;
    const r = oca.roll(s, [3, 4]).state;
    expect(r.phase).toBe('move');
    expect(r.pos[0][0]).toBe(0);
    expect(oca.moves(r)).toEqual([{ piece: 0, from: 0, to: 7, path: [1, 2, 3, 4, 5, 6, 7], hits: [] }]);
    const m = oca.move(r, 0).state;
    expect(m.pos[0][0]).toBe(7);
    expect(m.turn).toBe(1);
    expect(m.phase).toBe('roll');
  });
  it('rebote al pasarse de la 63', () => {
    const s = oca.create(2, oca.DEFAULT_VARIANTS, 1);
    s.turn = 0;
    s.pos[0][0] = 60;
    const r = oca.play(s, [3, 3]);
    expect(r.state.pos[0][0]).toBe(60);
  });
  it('el pozo: no sale hasta que otro lo rescata', () => {
    let s = oca.create(2, oca.DEFAULT_VARIANTS, 1);
    s.turn = 0;
    s.pos = [[29], [27]];
    s = oca.play(s, [1, 1]).state;
    expect(s.pos[0][0]).toBe(31);
    expect(s.wait[0][0]).toBe(-1);
    expect(s.turn).toBe(1);
    s = oca.play(s, [2, 2]).state; // 27 + 4 = 31 → rescata
    expect(s.wait[0][0]).toBe(0);
    expect(s.wait[1][0]).toBe(-1);
  });
  it('la cárcel de dos turnos se cumple entera', () => {
    let s = oca.create(2, oca.DEFAULT_VARIANTS, 1);
    s.turn = 0;
    s.pos = [[49], [33]];
    s = oca.play(s, [1, 2]).state; // a la 52
    expect(s.wait[0][0]).toBe(2);
    s = oca.play(s, [1, 1]).state; // tira el otro; al primero le queda 1
    expect(s.turn).toBe(1);
    s = oca.play(s, [1, 1]).state;
    expect(s.turn).toBe(1);
    s = oca.play(s, [1, 1]).state;
    expect(s.turn).toBe(0);
  });
  it('la muerte lleva a la casilla 1', () => {
    const s = oca.create(2, oca.DEFAULT_VARIANTS, 1);
    s.turn = 0;
    s.pos[0][0] = 55;
    expect(oca.play(s, [1, 2]).state.pos[0][0]).toBe(1);
  });
  it('una partida guardada con una casilla por lado se sigue pudiendo jugar', () => {
    const old = { ...oca.create(2, oca.DEFAULT_VARIANTS, 1), pos: [4, 7], wait: [0, 0], trap: ['', ''], turn: 0 } as unknown as oca.OState;
    const s = oca.upgrade(old);
    expect(s.pos).toEqual([[4], [7]]);
    expect(oca.play(s, [1, 2]).state.pos[0][0]).toBe(7);
  });
  it('partidas completas terminan', () => {
    for (let seed = 1; seed < 200; seed++) {
      let s = oca.create(2 + (seed % 5), { ...oca.DEFAULT_VARIANTS, ...(seed % 2 ? oca.QUICK_VARIANTS : {}) }, seed);
      for (let i = 0; i < 5000 && s.phase !== 'over'; i++) s = oca.play(s).state;
      expect(s.phase).toBe('over');
    }
  });
});

describe('oca con varias fichas', () => {
  const V = (fichas: 1 | 2 | 3 | 4): oca.OcaVariants => ({ ...oca.DEFAULT_VARIANTS, fichas });
  it('cada uno tiene sus fichas y elige cuál mueve', () => {
    let s = oca.create(2, V(3), 1);
    s.turn = 0;
    s.pos[0] = [10, 20, 0];
    s = oca.roll(s, [1, 2]).state;
    expect(oca.moves(s).map((m) => [m.piece, m.to])).toEqual([[0, 13], [1, 23], [2, 3]]);
    s = oca.move(s, 1).state; // 23 es oca: salta a la 27 y repite
    expect(s.pos[0]).toEqual([10, 27, 0]);
    expect(s.turn).toBe(0);
  });
  it('dos fichas juntas hacen barrera: el otro rebota y cuenta hacia atrás', () => {
    let s = oca.create(2, V(2), 1);
    s.turn = 1;
    s.pos = [[10, 10], [7, 0]];
    expect([...oca.barriers(s)]).toEqual([[10, 0]]);
    s = oca.roll(s, [2, 3]).state;
    const m = oca.moves(s)[0];
    // 8, 9, barrera en la 10: vuelve 8, 7, 6.
    expect(m.path).toEqual([8, 9, 8, 7, 6]);
    expect(m.hits).toEqual([10]);
    expect(m.to).toBe(6);
    // Acaba en el puente de la 6, que la lleva volando a la 12, por encima de la barrera.
    s = oca.move(s, 0).state;
    expect(s.pos[1][0]).toBe(12);
  });
  it('la barrera propia no estorba y una ficha sola no cierra el paso', () => {
    let s = oca.create(2, V(2), 1);
    s.turn = 0;
    s.pos = [[10, 10], [11, 0]];
    s = oca.roll(s, [1, 2]).state;
    expect(oca.moves(s)).toEqual([{ piece: 0, from: 10, to: 13, path: [11, 12, 13], hits: [] }]);
  });
  it('quien no cabe hacia atrás se queda en la salida', () => {
    let s = oca.create(2, V(2), 1);
    s.turn = 1;
    s.pos = [[2, 2], [0, 0]];
    s = oca.roll(s, [6, 6]).state;
    const m = oca.moves(s)[0];
    expect(m.path).toEqual([1, 0]);
    expect(oca.move(s, 0).state.pos[1]).toEqual([0, 0]);
  });
  it('gana quien mete todas en el jardín; al meter una, sigue la partida', () => {
    let s = oca.create(2, V(2), 1);
    s.turn = 0;
    s.pos = [[61, 62], [3, 4]];
    s = oca.play(s, [1, 1], 0).state;
    expect(s.pos[0]).toEqual([63, 62]);
    expect(s.phase).toBe('roll');
    expect(s.turn).toBe(1);
    s = oca.play(s, [1, 2], 0).state; // 3 + 3 = 6 → puente a la 12 y repite
    s = oca.play(s, [1, 2], 1).state;
    expect(s.turn).toBe(0);
    s = oca.roll(s, [1]).state;
    expect(oca.moves(s).map((m) => m.piece)).toEqual([1]);
    s = oca.move(s, 1).state;
    expect(s.phase).toBe('over');
    expect(s.winner).toBe(0);
  });
  it('con una ficha en el pozo se sigue jugando con la otra', () => {
    let s = oca.create(2, V(2), 1);
    s.turn = 0;
    s.pos = [[29, 3], [1, 1]];
    s = oca.play(s, [1, 1], 0).state;
    expect(s.wait[0]).toEqual([-1, 0]);
    s = oca.play(s, [1, 1]).state;
    expect(s.turn).toBe(0);
    s = oca.roll(s, [1, 1]).state;
    expect(oca.moves(s).map((m) => m.piece)).toEqual([1]);
  });
  it('partidas completas terminan, con la máquina eligiendo ficha', () => {
    for (let seed = 1; seed < 120; seed++) {
      let s = oca.create(2 + (seed % 5), { ...V((1 + (seed % 4)) as 1 | 2 | 3 | 4), ...(seed % 2 ? oca.QUICK_VARIANTS : {}) }, seed);
      const level = (['paseo', 'tertulia', 'maestro'] as const)[seed % 3];
      let i = 0;
      for (; i < 20000 && s.phase !== 'over'; i++) {
        s = oca.roll(s).state;
        const m = ocaAi(s, level, seed + i);
        expect(m).not.toBeNull();
        s = oca.move(s, m!.piece).state;
      }
      expect(s.phase).toBe('over');
      expect(s.pos[s.winner].every((p) => p === 63)).toBe(true);
    }
  });
});

describe('damas', () => {
  it('12 fichas por bando y empiezan las claras', () => {
    const s = damas.create(damas.DEFAULT_VARIANTS);
    expect(damas.count(s, 0).men).toBe(12);
    expect(damas.count(s, 1).men).toBe(12);
    expect(s.turn).toBe(0);
    expect(damas.legalMoves(s)).toHaveLength(7);
  });
  it('captura obligatoria de la que más come', () => {
    const s = damas.create(damas.DEFAULT_VARIANTS);
    s.board.fill(0);
    const n = 8;
    const at = (r: number, c: number) => r * n + c;
    s.board[at(7, 0)] = 1;
    s.board[at(6, 1)] = -1; // la de (7,0) come tres: (6,1), (4,3) y (2,3)
    s.board[at(5, 4)] = 1;
    s.board[at(4, 3)] = -1;
    s.board[at(2, 3)] = -1;
    s.board[at(0, 7)] = -1;
    const ms = damas.legalMoves(s);
    expect(ms.length).toBe(1);
    expect(ms[0].caps.length).toBe(3);
  });
  it('la dama larga come a distancia', () => {
    const s = damas.create(damas.DEFAULT_VARIANTS);
    s.board.fill(0);
    const at = (r: number, c: number) => r * 8 + c;
    s.board[at(7, 0)] = 2;
    s.board[at(3, 4)] = -1;
    s.board[at(0, 1)] = -1;
    const ms = damas.legalMoves(s);
    expect(ms.every((m) => m.caps.length === 1)).toBe(true);
    expect(ms.map((m) => m.path[0]).sort()).toEqual([at(2, 5), at(1, 6), at(0, 7)].sort());
  });
  it('partidas máquina contra máquina terminan', () => {
    const levels: Level[] = ['paseo', 'tertulia'];
    for (let seed = 1; seed <= 6; seed++) {
      let s = damas.create({ ...damas.DEFAULT_VARIANTS, quick: seed % 2 === 0, tablero: seed === 5 ? 10 : 8, dama: seed === 3 ? 'corta' : 'larga' });
      for (let i = 0; i < 400 && s.result === -1; i++) {
        const m = damasAi(s, levels[(i + seed) % 2], seed * 1000 + i, 50);
        if (!m) break;
        s = damas.apply(s, m);
      }
      expect(s.result === -1 && s.plies >= 400).toBe(false);
    }
  });
});

describe('dominó', () => {
  it('28 fichas en doble seis y 55 en doble nueve', () => {
    expect(dom.fullSet(6)).toHaveLength(28);
    expect(dom.fullSet(9)).toHaveLength(55);
  });
  it('en la primera mano sale el doble seis', () => {
    const s = dom.create(4, dom.DEFAULT_VARIANTS, 3);
    expect(s.hands[s.turn]).toContain(66);
    expect(dom.legalMoves(s)).toEqual([{ t: 'play', tile: 66, end: 'L' }]);
  });
  it('cierre: gana la pareja con menos puntos', () => {
    let s = dom.create(4, dom.DEFAULT_VARIANTS, 3);
    s = { ...s, firstOfMatch: false, line: [{ a: 1, b: 1, by: 0, tile: 11 }], hands: [[22], [33], [44], [55]], turn: 0 };
    for (let k = 0; k < 4; k++) s = dom.apply(s, { t: 'pass' });
    expect(s.last?.reason).toBe('cierre');
    expect(s.last?.team).toBe(0);
    expect(s.last?.points).toBe(4 + 6 + 8 + 10);
  });
  it('partidas completas terminan (parejas, individual con pozo, doble nueve)', () => {
    const cases: [number, Partial<dom.DominoVariants>][] = [[4, {}], [2, { modo: 'individual' }], [3, { modo: 'individual' }], [6, { modo: 'nueve' }], [5, { modo: 'nueve' }]];
    const levels: Level[] = ['paseo', 'tertulia', 'maestro'];
    for (const [n, o] of cases)
      for (let seed = 1; seed <= 10; seed++) {
        let s = dom.create(n, { ...dom.DEFAULT_VARIANTS, ...o, meta: 50 }, seed);
        for (let i = 0; i < 20000 && s.phase !== 'over'; i++) {
          if (s.phase === 'hand') {
            s = dom.nextHand(s);
            continue;
          }
          s = dom.apply(s, domAi(s, levels[s.turn % 3], i));
        }
        expect(s.phase).toBe('over');
      }
  });
});

describe('cuatro en raya', () => {
  it('cuatro en vertical gana', () => {
    let s = raya.create('cuatro', 2);
    for (const c of [0, 1, 0, 1, 0, 1, 0]) s = raya.apply(s, c);
    expect(s.winner).toBe(0);
    expect(s.line).toHaveLength(4);
  });
  it('tres en raya sin gravedad', () => {
    let s = raya.create('tres', 2);
    for (const c of [0, 3, 1, 4, 2]) s = raya.apply(s, c);
    expect(s.winner).toBe(0);
  });
  it('la máquina tapa una raya de tres', () => {
    let s = raya.create('cuatro', 2);
    for (const c of [0, 6, 1, 6, 2]) s = raya.apply(s, c);
    expect(rayaAi(s, 'tertulia', 1)).toBe(3);
  });
  it('partidas completas terminan (también para tres)', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const modo = (['cuatro', 'grande', 'cinco', 'tres'] as const)[seed % 4];
      let s = raya.create(modo, modo === 'grande' ? 3 : 2);
      const lv: Level[] = ['paseo', 'tertulia'];
      for (let i = 0; i < 100 && s.winner === -1; i++) s = raya.apply(s, rayaAi(s, lv[i % 2], seed + i, 30)!);
      expect(s.winner).not.toBe(-1);
    }
  });
});

describe('bingo', () => {
  it('cartones de 15 números, 5 por fila, columnas por decena', () => {
    const rng = new Rng(9);
    for (let k = 0; k < 200; k++) {
      const c = bingo.makeCard(rng);
      expect(c.filter(Boolean)).toHaveLength(15);
      for (let r = 0; r < 3; r++) expect(c.slice(r * 9, r * 9 + 9).filter(Boolean)).toHaveLength(5);
      for (let col = 0; col < 9; col++) {
        const vals = [0, 1, 2].map((r) => c[r * 9 + col]).filter(Boolean);
        expect(vals.length).toBeGreaterThan(0);
        for (const v of vals) expect(Math.min(8, Math.floor(v / 10))).toBe(col);
        expect([...vals].sort((a, b) => a - b)).toEqual(vals);
      }
    }
  });
  it('línea y luego bingo; la partida termina', () => {
    for (let seed = 1; seed < 30; seed++) {
      let s = bingo.create(2 + (seed % 5), { ...bingo.DEFAULT_VARIANTS, cartones: seed % 2 ? 1 : 2, premios: seed % 3 ? 'linea-bingo' : 'linea-dos-bingo', rondas: seed % 4 ? 1 : 3 }, seed);
      const stages: string[] = [];
      for (let i = 0; i < 400 && s.phase !== 'over'; i++) {
        if (s.phase === 'round') s = bingo.startNextRound(s);
        s = bingo.draw(s);
        const r = bingo.checkPrizes(s);
        s = bingo.nextCaller(r.state);
        if (r.prize) stages.push(r.prize.stage);
      }
      expect(s.phase).toBe('over');
      expect(stages[0]).toBe('linea');
      expect(stages[stages.length - 1]).toBe('bingo');
    }
  });
});
