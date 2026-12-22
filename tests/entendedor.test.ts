import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { ENTENDEDOR, entendedorBoard, pickRefranes, REFRANES, whole, type RefranLevel } from '../src/games/todos/refranes';
import { claim, create, deal, gameOver, machineTry, passTurn, roundDone } from '../src/games/todos/rules';

const mk = (n = 2, level = 'media', rounds = 1, gold = true, seed = 7) => create('entendedor', entendedorBoard, n, { level, rounds, gold }, seed);

describe('A buen entendedor · refranes', () => {
  it('hay unos 150, sin principios ni finales repetidos', () => {
    expect(REFRANES.length).toBeGreaterThanOrEqual(140);
    expect(new Set(REFRANES.map((r) => r.a)).size).toBe(REFRANES.length);
    expect(new Set(REFRANES.map((r) => r.b)).size).toBe(REFRANES.length);
    for (const r of REFRANES) {
      expect(r.a[0]).toBe(r.a[0].toUpperCase());
      expect(r.a.trim()).toBe(r.a);
      expect(r.b.trim()).toBe(r.b);
      expect(r.a.length + r.b.length).toBeLessThanOrEqual(72);
    }
  });

  it('los que empiezan igual llevan la misma marca y nunca salen juntos', () => {
    // Dos principios con las mismas dos primeras palabras se podrían cruzar: deben compartir tema.
    const lead = (a: string) => a.split(' ').slice(0, 2).join(' ').toLowerCase();
    for (const x of REFRANES)
      for (const y of REFRANES) if (x !== y && lead(x.a) === lead(y.a)) expect(x.tema && x.tema === y.tema, `${x.a} / ${y.a}`).toBe(true);
    for (let seed = 1; seed <= 300; seed++) {
      const rs = pickRefranes(7, new Rng(seed));
      expect(rs.length).toBe(7);
      const temas = rs.map((r) => r.tema).filter(Boolean);
      expect(new Set(temas).size).toBe(temas.length);
    }
  });

  it('el refrán entero se dice con su coma', () => {
    expect(whole('A quien madruga')).toBe('A quien madruga, Dios le ayuda');
  });
});

describe('A buen entendedor · tableros', () => {
  it('principios a la izquierda, finales a la derecha, cada uno con su único compañero', () => {
    for (const level of Object.keys(ENTENDEDOR) as RefranLevel[]) {
      for (let seed = 1; seed <= 200; seed++) {
        const b = entendedorBoard(level, 1, new Rng(seed));
        expect(b.cols).toBe(2);
        expect(b.rows).toBe(ENTENDEDOR[level].n);
        expect(b.tiles.length).toBe(b.rows * 2);
        expect(b.groups.length).toBe(b.rows);
        for (const [a, z] of b.groups) {
          expect(a % 2).toBe(0);
          expect(z % 2).toBe(1);
          expect(REFRANES.some((r) => r.a === b.tiles[a] && r.b === b.tiles[z])).toBe(true);
        }
        expect(b.groups.flat().sort((x, y) => x - y)).toEqual(b.tiles.map((_, i) => i));
      }
    }
  });

  it('un campeonato no repite refranes entre rondas', () => {
    for (let seed = 1; seed < 30; seed++) {
      let s = mk(2, 'dificil', 5, false, seed);
      const seen = new Set<string>();
      for (let r = 1; r <= 5; r++) {
        for (let i = 0; i < s.tiles.length; i += 2) {
          expect(seen.has(s.tiles[i])).toBe(false);
          seen.add(s.tiles[i]);
        }
        for (const p of s.pieces) {
          const x = claim(s, 0, p.cells);
          if (x.kind === 'found') s = x.state;
        }
        if (r < 5) s = deal(s, entendedorBoard);
      }
      expect(gameOver(s)).toBe(true);
    }
  });
});

describe('A buen entendedor · reglas', () => {
  it('dos principios o dos finales no valen; el par bueno en cualquier orden, sí', () => {
    const s = mk();
    const [a, z] = s.pieces[0].cells;
    expect(claim(s, 0, [0, 2]).kind).toBe('miss');
    expect(claim(s, 0, [1, 3]).kind).toBe('miss');
    const r = claim(s, 1, [z, a]);
    expect(r.kind).toBe('found');
    if (r.kind === 'found') expect(claim(r.state, 0, [a, z]).kind).toBe('taken');
  });

  it('la máquina acaba el tablero', () => {
    for (let seed = 1; seed < 30; seed++) {
      let s = mk(3, 'dificil', 1, true, seed);
      let guard = 0;
      while (!roundDone(s) && guard++ < 400) {
        const r = claim(s, s.turn, machineTry(s, 'paseo', Math.random));
        s = r.kind === 'found' ? passTurn(r.state) : passTurn(s);
      }
      expect(roundDone(s)).toBe(true);
    }
  });
});

describe('A buen entendedor · cómo se dice', () => {
  it('coma donde se hace pausa y de corrido donde no', () => {
    expect(whole('Contigo pan')).toBe('Contigo pan y cebolla');
    expect(whole('Más vale tarde')).toBe('Más vale tarde que nunca');
    expect(whole('Zapatero')).toBe('Zapatero, a tus zapatos');
    expect(whole('No hay mal que por bien')).toBe('No hay mal que por bien no venga');
    expect(whole('La avaricia')).toBe('La avaricia rompe el saco');
    expect(whole('Lo prometido')).toBe('Lo prometido es deuda');
    expect(whole('Dios aprieta')).toBe('Dios aprieta, pero no ahoga');
    expect(whole('Obras son amores')).toBe('Obras son amores, que no buenas razones');
  });

  it('los principios sin coma existen todos', () => {
    for (const r of REFRANES) expect(whole(r.a).startsWith(r.a)).toBe(true);
    expect(whole('Poco a poco')).toBe('Poco a poco se va lejos');
  });

  it('los que se cruzarían entre grupos distintos tampoco salen juntos', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const as = pickRefranes(7, new Rng(seed)).map((r) => r.a);
      expect(as.includes('Al mal paso') && as.includes('A mal tiempo')).toBe(false);
      expect(as.includes('Barriga llena') && as.includes('Ojos que no ven')).toBe(false);
      expect(as.includes('El hábito') && as.includes('La práctica')).toBe(false);
      expect(as.includes('El que la sigue') && as.includes('Quien la hace')).toBe(false);
    }
  });
});
