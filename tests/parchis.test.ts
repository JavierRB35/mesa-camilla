import { describe, expect, it } from 'vitest';
import { chooseMove } from '../src/games/parchis/ai';
import { apply, create, DEFAULT_VARIANTS, exitSquare, isSafe, legalMoves, locOf, metaOf, pass, roll, type PState, type ParchisVariants } from '../src/games/parchis/rules';
import type { Level } from '../src/core/players';

const V = (o: Partial<ParchisVariants> = {}): ParchisVariants => ({ ...DEFAULT_VARIANTS, ...o });

function withDice(s: PState, d: number[]): PState {
  return roll({ ...s, phase: 'roll' }, d).state;
}

describe('parchís: tablero', () => {
  it('seguros y salidas del tablero de 4', () => {
    const safes = Array.from({ length: 68 }, (_, i) => i + 1).filter((q) => isSafe(q, 68));
    expect(safes).toEqual([5, 12, 17, 22, 29, 34, 39, 46, 51, 56, 63, 68]);
    expect([0, 1, 2, 3].map((a) => exitSquare(a, 68))).toEqual([5, 22, 39, 56]);
  });
  it('el de 6 tiene 102 casillas y 18 seguros', () => {
    expect(Array.from({ length: 102 }, (_, i) => i + 1).filter((q) => isSafe(q, 102))).toHaveLength(18);
  });
  it('la casilla de entrada al pasillo es la punta del brazo', () => {
    expect(locOf(0, 68 - 5, 68)).toBe('r68');
    expect(locOf(1, 68 - 5, 68)).toBe('r17');
    expect(locOf(0, 64, 68)).toBe('p0_1');
    expect(locOf(0, 71, 68)).toBe('m');
  });
});

describe('parchís: reglas', () => {
  it('con un 5 y fichas en casa es obligatorio sacar', () => {
    let s = create(4, V(), 1);
    s.turn = 0;
    s.pieces[0] = [3, -1, -1, -1];
    s = withDice(s, [5]);
    const ms = legalMoves(s);
    expect(ms.every((m) => m.exit)).toBe(true);
  });
  it('al sacar con dos fichas en la salida (una ajena) se come la ajena y se cuentan 20', () => {
    let s = create(4, V(), 1);
    s.turn = 0;
    const R = 68;
    // Ficha propia en la salida y una del asiento 1 que ha llegado a la casilla 5.
    s.pieces[0] = [0, -1, -1, -1];
    const prog1 = (5 - exitSquare(1, R) + R) % R; // avance del asiento 1 hasta la 5
    s.pieces[1] = [prog1, -1, -1, -1];
    s = withDice(s, [5]);
    const m = legalMoves(s).find((x) => x.exit)!;
    expect(m.capture).toEqual([1, 0]);
    const r = apply(s, m);
    expect(r.state.pieces[1][0]).toBe(-1);
    expect(r.events.some((e) => e.t === 'bonus' && e.amount === 20)).toBe(true);
  });
  it('una barrera no deja pasar a nadie, tampoco a su dueño', () => {
    let s = create(4, V(), 2);
    s.turn = 0;
    s.pieces[0] = [3, 3, 1, -1];
    s.pieces[0][3] = 70;
    s = withDice(s, [4]);
    const ms = legalMoves(s);
    expect(ms.find((m) => m.piece === 2)).toBeUndefined();
  });
  it('con un 6 hay que abrir la barrera', () => {
    let s = create(4, V(), 3);
    s.turn = 0;
    s.pieces[0] = [10, 10, 20, 71];
    s = withDice(s, [6]);
    const ms = legalMoves(s);
    expect(ms.length).toBeGreaterThan(0);
    expect(ms.every((m) => m.piece === 0 || m.piece === 1)).toBe(true);
  });
  it('sin fichas en casa el 6 cuenta 7', () => {
    let s = create(4, V({ abrirBarrera: false }), 4);
    s.turn = 0;
    s.pieces[0] = [10, 20, 30, 40];
    s = withDice(s, [6]);
    expect(legalMoves(s).every((m) => m.steps === 7)).toBe(true);
  });
  it('a la meta se entra con la cuenta exacta; con rebote se vuelve', () => {
    let s = create(4, V(), 5);
    s.turn = 0;
    s.pieces[0] = [69, 71, 71, 71];
    const meta = metaOf(s);
    s = withDice(s, [4]);
    expect(legalMoves(s)).toHaveLength(0);
    let r = create(4, V({ meta: 'rebote' }), 5);
    r.turn = 0;
    r.pieces[0] = [69, 71, 71, 71];
    r = withDice(r, [4]);
    const m = legalMoves(r)[0];
    expect(m.to).toBe(meta - 2);
  });
  it('si el premio de 10 no se puede usar entero, se pierde', () => {
    let s = create(2, V(), 6);
    s.turn = 0;
    // Una ficha a 3 de la meta y otra que, con 10, se pasaría.
    s.pieces[0] = [68, 66, 71, 71];
    s = withDice(s, [3]);
    const m = legalMoves(s).find((x) => x.piece === 0)!;
    const r = apply(s, m);
    expect(r.events.some((e) => e.t === 'bonusLost' && e.amount === 10)).toBe(true);
  });
  it('al comer con el dado, los 20 se cuentan con otra ficha', () => {
    let s = create(2, V(), 6);
    s.turn = 0;
    const R = 68;
    // La ficha 0 cae con un 3 sobre una ajena en casilla normal; la ficha 1 puede contar 20.
    s.pieces[0] = [1, 30, -1, -1];
    const target = Number(locOf(s.arms[0], 4, R).slice(1));
    s.pieces[1] = [(target - exitSquare(s.arms[1], R) + R) % R, -1, -1, -1];
    s = withDice(s, [3]);
    const m = legalMoves(s).find((x) => x.piece === 0)!;
    expect(m.capture).toEqual([1, 0]);
    const r = apply(s, m);
    expect(r.events.some((e) => e.t === 'bonusLost')).toBe(false);
    expect(r.state.turn).toBe(0);
    expect(r.state.bonus).toBe(20);
    const ms = legalMoves(r.state);
    expect(ms.map((x) => x.steps)).toEqual([20, 20]);
    const r2 = apply(r.state, ms.find((x) => x.piece === 1)!);
    expect(r2.state.pieces[0][1]).toBe(50);
    expect(r2.state.bonus).toBe(0);
    expect(r2.state.turn).toBe(1);
  });
  it('al meter una ficha, los 10 se cuentan con otra', () => {
    let s = create(2, V(), 6);
    s.turn = 0;
    s.pieces[0] = [68, 20, 71, 71];
    s = withDice(s, [3]);
    const r = apply(s, legalMoves(s).find((x) => x.piece === 0)!);
    expect(r.events.some((e) => e.t === 'bonusLost')).toBe(false);
    expect(r.state.bonus).toBe(10);
    const ms = legalMoves(r.state);
    expect(ms).toHaveLength(1);
    expect(apply(r.state, ms[0]).state.pieces[0][1]).toBe(30);
  });
  it('con dos dados, el premio se cuenta antes del dado que queda', () => {
    let s = create(2, V({ dados: 2 }), 6);
    s.turn = 0;
    s.pieces[0] = [68, 20, 71, 71];
    s = withDice(s, [3, 2]);
    const r = apply(s, legalMoves(s).find((x) => x.piece === 0 && x.steps === 3)!);
    expect(r.state.bonus).toBe(10);
    const r2 = apply(r.state, legalMoves(r.state)[0]);
    expect(r2.state.pieces[0][1]).toBe(30);
    expect(r2.state.dice).toEqual([2]);
    expect(r2.state.turn).toBe(0);
  });
  it('tres seises: la última ficha movida vuelve a casa', () => {
    let s = create(4, V({ abrirBarrera: false }), 7);
    s.turn = 0;
    s.pieces[0] = [10, 20, 30, 40];
    for (let k = 0; k < 2; k++) {
      s = withDice(s, [6]);
      const m = legalMoves(s).find((x) => x.piece === 0)!;
      s = apply(s, m).state;
      expect(s.turn).toBe(0);
    }
    const r = roll(s, [6]);
    expect(r.events.some((e) => e.t === 'threeSixes')).toBe(true);
    expect(r.state.pieces[0][0]).toBe(-1);
    expect(r.state.turn).not.toBe(0);
  });
});

function playOut(n: number, v: ParchisVariants, seed: number, levels: Level[]): PState {
  let s = create(n, v, seed);
  for (let i = 0; i < 20000 && s.phase !== 'over'; i++) {
    if (s.phase === 'roll') {
      s = roll(s).state;
      continue;
    }
    const m = chooseMove(s, levels[s.turn % levels.length], seed + i);
    s = m ? apply(s, m).state : pass(s).state;
  }
  return s;
}

describe('parchís: partidas completas máquina contra máquina', () => {
  it('terminan con ganador (4, 6, parejas, dos dados, rápida)', () => {
    const cases: [number, Partial<ParchisVariants>][] = [
      [4, {}],
      [2, {}],
      [3, { meta: 'rebote' }],
      [6, { board: 6 }],
      [5, { board: 6 }],
      [4, { parejas: true }],
      [6, { board: 6, parejas: true }],
      [4, { dados: 2 }],
      [4, { quick: true }],
      [4, { premios: false, seguroBarrera: true, tresSeises: 'turno', abrirBarrera: false, seisSiete: false }],
    ];
    let k = 0;
    for (const [n, o] of cases) {
      for (let seed = 1; seed <= 8; seed++) {
        const s = playOut(n, V(o), seed * 97 + k, ['paseo', 'tertulia', 'maestro']);
        expect(s.phase, `caso ${k} semilla ${seed}`).toBe('over');
        expect(s.winners.length).toBeGreaterThan(0);
      }
      k++;
    }
  });
});
