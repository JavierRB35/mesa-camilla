import { describe, expect, it } from 'vitest';
import { burroOf, call, choose, create, hasFour, machinePick, nextHand, rankKey, winners, type BState } from '../src/games/burro/rules';

/** Un generador de azar fijo para las pruebas. */
function rnd(seed: number): () => number {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

describe('El Burro', () => {
  it('reparte cuatro cartas a cada uno, de N grupos de cuatro iguales, y nadie empieza con cuatro', () => {
    for (let seed = 1; seed < 60; seed++) {
      for (const n of [3, 4, 5, 6]) {
        const s = create(n, {}, seed);
        expect(s.hands).toHaveLength(n);
        expect(s.hands.every((h) => h.length === 4)).toBe(true);
        const all = s.hands.flat();
        expect(new Set(all).size).toBe(4 * n);
        for (const r of s.ranks) expect(all.filter((c) => rankKey(c) === r)).toHaveLength(4);
        expect(s.hands.some(hasFour)).toBe(false);
      }
    }
  });

  it('las cartas se pasan a la derecha solo cuando han elegido todos', () => {
    let s = create(3, {}, 7);
    const before = s.hands.map((h) => [...h]);
    const give = s.hands.map((h) => h[0]);
    s = choose(s, 0, give[0]) as BState;
    s = choose(s, 2, give[2]) as BState;
    expect(s.hands).toEqual(before);
    expect(choose(s, 0, give[0])).toBe('Ya has pasado: espera a los demás.');
    s = choose(s, 1, give[1]) as BState;
    expect(s.passes).toBe(1);
    expect(s.pick.every((p) => p === null)).toBe(true);
    // El 0 recibe la del 2 (su izquierda), el 1 la del 0 y el 2 la del 1.
    expect(s.hands[0]).toContain(give[2]);
    expect(s.hands[1]).toContain(give[0]);
    expect(s.hands[2]).toContain(give[1]);
    expect(s.hands.every((h) => h.length === 4)).toBe(true);
  });

  it('pulsar «¡Burro!» sin cuatro iguales cuesta una letra y la mano sigue', () => {
    const s = create(4, {}, 3);
    const r = call(s, 2);
    if (typeof r === 'string') throw new Error(r);
    expect(r.kind).toBe('falso');
    expect(r.s.letters).toEqual([0, 0, 1, 0]);
    expect(r.s.phase).toBe('pass');
    expect(r.s.falses[2]).toBe(1);
  });

  it('el primero con cuatro iguales abre la ronda y el último en pulsar se lleva la letra', () => {
    let s = create(4, {}, 5);
    const r0 = s.ranks[0];
    // Se le dan cuatro iguales al asiento 1 a mano.
    const four = [r0, 10 + r0, 20 + r0, 30 + r0];
    const rest = s.hands.flat().filter((c) => !four.includes(c));
    s = { ...s, hands: [rest.slice(0, 4), four, rest.slice(4, 8), rest.slice(8, 12)] };
    const a = call(s, 1);
    if (typeof a === 'string') throw new Error(a);
    expect(a.kind).toBe('primero');
    // Durante la ronda ya no se pasan cartas.
    expect(choose(a.s, 0, a.s.hands[0][0])).toBe('¡Ya han cantado Burro! Pulsa el botón.');
    const b = call(a.s, 3);
    if (typeof b === 'string') throw new Error(b);
    expect(b.kind).toBe('sigue');
    expect(call(b.s, 3)).toBe('Ya lo has pulsado.');
    const c = call(b.s, 0);
    if (typeof c === 'string') throw new Error(c);
    expect(c.kind).toBe('ultimo');
    expect(c.s.lost).toEqual({ seat: 2, why: 'ultimo', at: 0 });
    expect(c.s.letters).toEqual([0, 0, 1, 0]);
    expect(c.s.phase).toBe('hand');
    const d = nextHand(c.s) as BState;
    expect(d.round).toBe(2);
    expect(d.phase).toBe('pass');
    expect(d.letters).toEqual([0, 0, 1, 0]);
  });

  it('quien completa B-U-R-R-O es el burro y la partida acaba; la corta empieza con B-U', () => {
    let s = create(3, { start: 2 }, 9);
    expect(s.letters).toEqual([2, 2, 2]);
    for (let k = 0; k < 3; k++) {
      const r = call(s, 0);
      if (typeof r === 'string') throw new Error(r);
      s = r.s;
    }
    expect(s.phase).toBe('over');
    expect(burroOf(s)).toBe(0);
    expect(winners(s)).toEqual([1, 2]);
  });

  it('la máquina se queda con lo que más tiene y pasa una carta suelta', () => {
    const s = create(3, {}, 11);
    const r = s.ranks;
    const hand = [r[0], 10 + r[0], 20 + r[0], r[1]];
    const t = { ...s, hands: [hand, s.hands[1], s.hands[2]] };
    expect(machinePick(t, 0, rnd(1))).toBe(r[1]);
  });

  it('una mesa de máquinas acaba siempre: alguien junta cuatro iguales', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const n of [3, 4, 6]) {
        let s = create(n, {}, seed);
        const R = rnd(seed);
        let guard = 0;
        while (!s.hands.some(hasFour)) {
          for (let i = 0; i < n; i++) s = choose(s, i, machinePick(s, i, R)) as BState;
          if (++guard > 400) throw new Error(`no acaba: semilla ${seed}, ${n} jugadores`);
        }
      }
    }
  });
});
