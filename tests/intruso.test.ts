import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { dudas, FILAS, filaOf, GOAL, INTRUSO, intrusoBoard, keyOf, POR_QUE, RASGOS, type IntrusoLevel } from '../src/games/todos/intruso';
import { objects } from '../src/games/sopa/retos';
import { EXTRA, MAS, PROPIOS } from '../src/games/todos/dibujos';
import { claim, create, deal, machineTry, roundDone, type TState } from '../src/games/todos/rules';

describe('El intruso', () => {
  it('nadie puede decir «el único animal» o «lo único fabricado» contra el intruso', () => {
    // El pájaro entre un avión, un cohete y un martillo sería el único ser vivo: fila discutible.
    expect(dudas({ tema: 'vuela', nivel: 3, buenos: ['Avión', 'Pájaro', 'Cohete'], intruso: 'Martillo' })).toContain('«hecho»: sobraría Pájaro');
    expect(dudas({ tema: 'caliente', nivel: 3, buenos: ['Sopa', 'Fuego', 'Sol'], intruso: 'Copo de nieve' })).toContain('«natural»: sobraría Sopa');
  });

  it('tiene unas 120 filas y ninguna se puede discutir', () => {
    expect(FILAS.length).toBeGreaterThanOrEqual(115);
    const malas = FILAS.map((f) => [`${f.buenos.join(', ')} | ${f.intruso}`, dudas(f)] as const).filter(([, d]) => d.length);
    expect(malas).toEqual([]);
  });

  it('no repite filas y cada tema sabe decir por qué', () => {
    expect(new Set(FILAS.map((f) => keyOf([...f.buenos, f.intruso]))).size).toBe(FILAS.length);
    for (const f of FILAS) expect(POR_QUE[f.tema], f.tema).toBeTruthy();
  });

  it('todos los dibujos de las filas tienen rasgos', () => {
    for (const f of FILAS) for (const d of [...f.buenos, f.intruso]) expect(d in RASGOS, d).toBe(true);
    for (const d of Object.keys(RASGOS)) expect(objects.includes(d) || d in EXTRA || d in MAS || d in PROPIOS, `${d} sin dibujo`).toBe(true);
  });

  it('cada nivel da filas de cuatro, de temas distintos y sin dibujos repetidos', () => {
    for (const level of Object.keys(INTRUSO) as IntrusoLevel[]) {
      for (let seed = 1; seed < 60; seed++) {
        const b = intrusoBoard(level, 1, new Rng(seed));
        const L = INTRUSO[level];
        expect(b.cols).toBe(4);
        expect(b.rows).toBe(L.rows);
        expect(b.goal).toBe(GOAL);
        expect(new Set(b.tiles).size).toBe(b.tiles.length);
        const temas = new Set<string>();
        for (let r = 0; r < b.rows; r++) {
          const f = filaOf(b.tiles.slice(r * 4, r * 4 + 4));
          expect(f).toBeTruthy();
          expect(f!.nivel).toBeLessThanOrEqual(L.max);
          temas.add(f!.tema);
          expect(b.groups[r]).toEqual([r * 4 + b.tiles.slice(r * 4, r * 4 + 4).indexOf(f!.intruso)]);
        }
        expect(temas.size).toBe(b.rows);
        const hard = [...Array(b.rows).keys()].filter((r) => filaOf(b.tiles.slice(r * 4, r * 4 + 4))!.nivel === L.max).length;
        expect(hard).toBeGreaterThanOrEqual(L.hard);
      }
    }
  });

  it('un campeonato de cinco rondas no repite filas', () => {
    let s: TState = create('intruso', intrusoBoard, 2, { level: 'dificil', rounds: 5, gold: true }, 7);
    const vistas = new Set<string>();
    for (let r = 0; r < 5; r++) {
      for (let k = 0; k < s.rows; k++) {
        const key = keyOf(s.tiles.slice(k * 4, k * 4 + 4));
        expect(vistas.has(key)).toBe(false);
        vistas.add(key);
      }
      s = deal(s, intrusoBoard);
    }
  });

  it('resuelta una fila, sus otros dibujos ya no se pueden tocar', () => {
    const s = create('intruso', intrusoBoard, 2, { level: 'facil', rounds: 1, gold: false }, 3);
    const [bad] = s.pieces[0].cells;
    const mate = [0, 1, 2, 3].find((c) => c !== bad)!;
    expect(claim(s, 0, [mate]).kind).toBe('miss');
    const r = claim(s, 0, [bad]);
    expect(r.kind).toBe('found');
    if (r.kind !== 'found') return;
    expect(claim(r.state, 1, [mate])).toEqual({ kind: 'taken', index: 0 });
  });

  it('la máquina, cuando falla, toca uno de la misma fila, y acaba el tablero', () => {
    let s = create('intruso', intrusoBoard, 1, { level: 'media', rounds: 1, gold: false }, 11);
    let rnd = 0.2;
    for (let k = 0; k < 200 && !roundDone(s); k++) {
      rnd = (rnd * 9301 + 0.4927) % 1;
      const cells = machineTry(s, 'paseo', () => (rnd = (rnd * 9301 + 0.4927) % 1));
      const r = claim(s, 0, cells);
      if (r.kind === 'found') s = r.state;
      else {
        const row = Math.floor(cells[0] / 4);
        expect(s.pieces.some((p) => p.by === null && Math.floor(p.cells[0] / 4) === row)).toBe(true);
      }
    }
    expect(roundDone(s)).toBe(true);
  });
});
