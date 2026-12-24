import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { CAMBIO, cambioBoard, kindOf, sayChange, type CambioLevel } from '../src/games/todos/cambio';
import { claim, create, deal, machineTry, markReady, roundDone, startSearch } from '../src/games/todos/rules';

describe('¿Qué ha cambiado?', () => {
  it('cada nivel cambia justo los huecos que dice, y solo esos', () => {
    for (const level of Object.keys(CAMBIO) as CambioLevel[]) {
      const L = CAMBIO[level];
      for (let seed = 1; seed < 80; seed++) {
        const b = cambioBoard(level, 1, new Rng(seed));
        expect(b.tiles.length).toBe(L.n * L.n);
        expect(b.before!.filter((t) => !t).length).toBe(L.empty);
        const changed = b.tiles.map((t, i) => (t !== b.before![i] ? i : -1)).filter((i) => i >= 0);
        expect(b.groups.map((g) => g[0]).sort((x, y) => x - y)).toEqual(changed);
        expect(changed.length).toBe(L.changes);
        expect(b.goal).toBe(`¿Qué ha cambiado? Hay ${L.changes} cambios`);
        // Ninguna cosa sale dos veces, ni antes ni después, ni lo nuevo estaba ya en la estantería.
        const antes = b.before!.filter(Boolean);
        const ahora = b.tiles.filter(Boolean);
        expect(new Set(antes).size).toBe(antes.length);
        expect(new Set(ahora).size).toBe(ahora.length);
        for (const i of changed) if (b.tiles[i]) expect(antes.includes(b.tiles[i])).toBe(false);
        // Como mucho una que aparece y una que desaparece.
        const kinds = changed.map((i) => kindOf(b.before![i], b.tiles[i]));
        expect(kinds.filter((k) => k === 'aparece').length).toBeLessThanOrEqual(1);
        expect(kinds.filter((k) => k === 'desaparece').length).toBeLessThanOrEqual(1);
      }
    }
  });

  it('dice bien cada cambio', () => {
    expect(sayChange('Cama', 'Pluma')).toBe('Antes había cama; ahora, pluma');
    expect(sayChange('Gato', '')).toBe('Gato, que ya no está');
    expect(sayChange('', 'Perro')).toBe('Perro, que antes no estaba');
  });

  it('mientras se mira no se puede buscar, ni la máquina tampoco', () => {
    const s = create('cambio', cambioBoard, 2, { level: 'media', rounds: 1, gold: false }, 5);
    expect(s.phase).toBe('mira');
    expect(s.ready).toEqual([false, false]);
    expect(claim(s, 0, s.pieces[0].cells).kind).toBe('miss');
    expect(machineTry(s, 'maestro', () => 0.5)).toEqual([]);
    const r = markReady(s, 0);
    expect(r.ready).toEqual([true, false]);
    expect(markReady(r, 0)).toBe(r);
    const b = startSearch(r);
    expect(b.phase).toBe('busca');
    expect(claim(b, 1, b.pieces[0].cells).kind).toBe('found');
  });

  it('tocar lo que no ha cambiado es fallo, y la máquina acaba encontrándolo todo', () => {
    let s = startSearch(create('cambio', cambioBoard, 1, { level: 'dificil', rounds: 1, gold: true }, 9));
    const quieto = s.tiles.findIndex((_, i) => !s.pieces.some((p) => p.cells[0] === i));
    expect(claim(s, 0, [quieto]).kind).toBe('miss');
    let x = 0.3;
    for (let k = 0; k < 300 && !roundDone(s); k++) {
      const r = claim(s, 0, machineTry(s, 'paseo', () => (x = (x * 9301 + 0.4927) % 1)));
      if (r.kind === 'found') s = r.state;
    }
    expect(roundDone(s)).toBe(true);
  });

  it('cada ronda vuelve a empezar mirando, con otra estantería', () => {
    const s = startSearch(create('cambio', cambioBoard, 2, { level: 'facil', rounds: 3, gold: true }, 4));
    const t = deal(s, cambioBoard);
    expect(t.round).toBe(2);
    expect(t.phase).toBe('mira');
    expect(t.ready).toEqual([false, false]);
    expect(t.before).not.toEqual(s.before);
  });
});
