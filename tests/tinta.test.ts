import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { claim, create, deal, gameOver, machineTry, passTurn, roundDone } from '../src/games/todos/rules';
import { contrast, distance, goalFor, INKS, parse, SHAPES, targetOf, TINTA, tintaBoard, type TintaLevel } from '../src/games/todos/tinta';

const mk = (level = 'media', rounds = 1, seed = 7) => create('tinta', tintaBoard, 2, { level, rounds, gold: true }, seed);

describe('Al pie de la letra · tintas', () => {
  it('todas se leen bien sobre la ficha clara y ninguna es amarilla', () => {
    for (const k of Object.keys(INKS)) {
      expect(contrast(INKS[k].color, '#FFF8E7'), k).toBeGreaterThanOrEqual(4.5);
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(INKS[k].color.slice(i, i + 2), 16));
      expect(r > 150 && g > 150 && b < 120, `${k} parece amarillo`).toBe(false);
    }
  });

  it('las seis tintas se separan entre sí, también para quien confunde rojo y verde', () => {
    const ks = Object.keys(INKS);
    for (const a of ks)
      for (const b of ks) {
        if (a >= b) continue;
        expect(distance(INKS[a].color, INKS[b].color), `${a}-${b}`).toBeGreaterThanOrEqual(40);
        expect(distance(INKS[a].color, INKS[b].color, 'deutan'), `${a}-${b} deutan`).toBeGreaterThanOrEqual(11);
        expect(distance(INKS[a].color, INKS[b].color, 'protan'), `${a}-${b} protan`).toBeGreaterThanOrEqual(11);
      }
  });

  it('el objetivo dice qué se pide y se puede leer al revés', () => {
    for (const k of Object.keys(INKS)) expect(targetOf(goalFor(false, k))).toBe(k);
    for (const k of Object.keys(SHAPES)) expect(targetOf(goalFor(true, k))).toBe(k);
  });
});

describe('Al pie de la letra · tableros', () => {
  for (const shapes of [false, true]) {
    it(`${shapes ? 'figuras' : 'colores'}: las pedidas son justo las piezas, ninguna dice lo que es y hay trampas`, () => {
      for (const level of Object.keys(TINTA) as TintaLevel[]) {
        for (let seed = 1; seed <= 150; seed++) {
          const b = tintaBoard(shapes ? `${level}-formas` : level, 1, new Rng(seed));
          const L = TINTA[level];
          const target = targetOf(b.goal);
          expect(b.tiles.length).toBe(L.cols * L.rows);
          expect(b.groups.length).toBe(L.find);
          const fichas = b.tiles.map(parse);
          for (const f of fichas) {
            expect(f.shapes).toBe(shapes);
            expect(f.says).not.toBe(f.is);
          }
          const pieces = new Set(b.groups.map((g) => g[0]));
          fichas.forEach((f, i) => expect(f.is === target).toBe(pieces.has(i)));
          expect(fichas.filter((f) => f.says === target).length).toBeGreaterThanOrEqual(L.lures);
        }
      }
    });
  }

  it('un campeonato no repite lo que se pide', () => {
    for (let seed = 1; seed < 30; seed++) {
      let s = mk('dificil', 5, seed);
      const seen: string[] = [];
      for (let r = 1; r <= 5; r++) {
        seen.push(s.goal);
        for (const p of s.pieces) {
          const x = claim(s, 0, p.cells);
          if (x.kind === 'found') s = x.state;
        }
        if (r < 5) s = deal(s, tintaBoard);
      }
      expect(new Set(seen).size).toBe(5);
      expect(gameOver(s)).toBe(true);
    }
  });
});

describe('Al pie de la letra · reglas', () => {
  it('una trampa (dice la tinta pedida) falla; la tinta buena acierta', () => {
    const s = mk();
    const target = targetOf(s.goal);
    const lure = s.tiles.findIndex((t) => parse(t).says === target);
    expect(claim(s, 0, [lure]).kind).toBe('miss');
    expect(claim(s, 0, s.pieces[0].cells).kind).toBe('found');
  });

  it('la máquina acaba el tablero', () => {
    for (let seed = 1; seed < 20; seed++) {
      let s = mk('dificil-formas', 1, seed);
      let guard = 0;
      while (!roundDone(s) && guard++ < 400) {
        const r = claim(s, s.turn, machineTry(s, 'tertulia', Math.random));
        s = r.kind === 'found' ? passTurn(r.state) : passTurn(s);
      }
      expect(roundDone(s)).toBe(true);
    }
  });
});
