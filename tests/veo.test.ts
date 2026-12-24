import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { objects } from '../src/games/sopa/retos';
import { EXTRA } from '../src/games/todos/dibujos';
import { claim, create, deal, gameOver, machineTry, passTurn, roundDone } from '../src/games/todos/rules';
import { COSAS, fits, initial, letterOf, letters, nameOf, sceneOf, VEO, veoBoard, type VeoLevel } from '../src/games/todos/veo';

const mk = (n = 2, level = 'media', rounds = 1, seed = 7) => create('veo', veoBoard, n, { level, rounds, gold: true }, seed);

describe('Veo, veo · cosas y letras', () => {
  it('cada cosa tiene dibujo y un nombre único', () => {
    for (const c of COSAS) expect(objects.includes(c[0]) || c[0] in EXTRA, c[0]).toBe(true);
    expect(new Set(COSAS.map((c) => c[0])).size).toBe(COSAS.length);
    for (const k of Object.keys(EXTRA)) expect(COSAS.some((c) => c[0] === k), k).toBe(true);
  });

  it('las cosas que admiten otro nombre con otra letra no salen con ninguna de las dos', () => {
    expect(fits(nameOf('Plátano'), 'P')).toBe('duda');
    expect(fits(nameOf('Plátano'), 'B')).toBe('duda');
    expect(fits(nameOf('Pájaro'), 'A')).toBe('duda');
    expect(fits(nameOf('Palmera'), 'P')).toBe('duda');
    expect(COSAS.some((c) => ['Tortuga', 'Gusano', 'Trébol'].includes(c[0]))).toBe(false);
  });

  it('las letras: sin tildes, y «Ll» y «Ch» aparte', () => {
    expect(initial('Árbol')).toBe('A');
    expect(initial('Llave')).toBe('LL');
    expect(initial('Chupachups')).toBe('CH');
    expect(initial('Imán')).toBe('I');
    expect(fits(['Tarta', 'Pastel'], 'T')).toBe('duda');
    expect(fits(['Pescado', 'Pez'], 'P')).toBe('si');
    expect(fits(['Llave'], 'L')).toBe('no');
  });

  it('hay letras de sobra en cada nivel', () => {
    for (const k of Object.keys(VEO) as VeoLevel[]) expect(letters(VEO[k].find).length).toBeGreaterThanOrEqual(6);
  });
});

describe('Veo, veo · tableros', () => {
  it('justo las cosas pedidas con la letra, y ninguna dudosa', () => {
    for (const level of Object.keys(VEO) as VeoLevel[]) {
      for (let seed = 1; seed <= 200; seed++) {
        const b = veoBoard(level, 1, new Rng(seed));
        const L = letterOf(b.goal);
        expect(b.cols).toBe(VEO[level].n);
        expect(b.tiles.length).toBe(VEO[level].n ** 2);
        expect(new Set(b.tiles).size).toBe(b.tiles.length);
        expect(b.groups.length).toBe(VEO[level].find);
        const yes = new Set(b.groups.map((g) => g[0]));
        b.tiles.forEach((t, i) => expect(fits(nameOf(t), L)).toBe(yes.has(i) ? 'si' : 'no'));
      }
    }
  });

  it('el escenario es el mismo para el mismo tablero', () => {
    const b = veoBoard('media', 1, new Rng(3));
    expect(sceneOf(b.tiles)).toBe(sceneOf([...b.tiles]));
  });

  it('un campeonato no repite letra', () => {
    for (let seed = 1; seed < 30; seed++) {
      let s = mk(2, 'dificil', 5, seed);
      const seen: string[] = [];
      for (let r = 1; r <= 5; r++) {
        seen.push(letterOf(s.goal));
        for (const p of s.pieces) {
          const x = claim(s, 0, p.cells);
          if (x.kind === 'found') s = x.state;
        }
        if (r < 5) s = deal(s, veoBoard);
      }
      expect(new Set(seen).size).toBe(5);
      expect(gameOver(s)).toBe(true);
    }
  });
});

describe('Veo, veo · reglas', () => {
  it('se toca una sola cosa; la que no empieza por la letra falla', () => {
    const s = mk();
    const yes = s.pieces[0].cells[0];
    const no = s.tiles.findIndex((_, i) => !s.pieces.some((p) => p.cells[0] === i));
    expect(claim(s, 0, [no]).kind).toBe('miss');
    const r = claim(s, 1, [yes]);
    expect(r.kind).toBe('found');
    if (r.kind === 'found') expect(claim(r.state, 0, [yes]).kind).toBe('taken');
  });

  it('la máquina se equivoca tocando una que no es, y acaba el estante', () => {
    let misses = 0;
    for (let seed = 1; seed < 30; seed++) {
      let s = mk(3, 'dificil', 1, seed);
      let guard = 0;
      while (!roundDone(s) && guard++ < 400) {
        const cells = machineTry(s, 'paseo', Math.random);
        expect(cells.length).toBe(1);
        const r = claim(s, s.turn, cells);
        if (r.kind === 'miss') misses++;
        s = r.kind === 'found' ? passTurn(r.state) : passTurn(s);
      }
      expect(roundDone(s)).toBe(true);
    }
    expect(misses).toBeGreaterThan(0);
  });
});
