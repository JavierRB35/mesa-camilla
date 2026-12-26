import { describe, expect, it } from 'vitest';
import { gameGuide, hasGameGuide } from '../src/games/guide';
import { GAMES } from '../src/games/meta';

describe('Instrucciones de juego', () => {
  it('cada juego del catálogo tiene una guía pública legible', () => {
    for (const { id } of GAMES) {
      expect(hasGameGuide(id)).toBe(true);
      const guide = gameGuide(id);
      expect(guide.title.trim()).not.toBe('');
      expect(guide.steps.length).toBeGreaterThanOrEqual(3);
      expect(guide.steps.length).toBeLessThanOrEqual(5);
      expect(guide.steps.every((step) => step.trim().length > 0 && step.length <= 160)).toBe(true);
    }
  });

  it('distingue Brisca de Tute y tres y cinco en raya', () => {
    expect(gameGuide('tute', { modo: 'brisca' }).title).toBe('Brisca');
    expect(gameGuide('tute', { modo: 'tute' }).title).toBe('Tute');
    expect(gameGuide('raya', { modo: 'tres' }).steps.join(' ')).toContain('tres fichas');
    expect(gameGuide('raya', { modo: 'cinco' }).steps.join(' ')).toContain('cinco fichas');
    expect(gameGuide('raya', { modo: 'grande' }).steps.join(' ')).toContain('cuatro fichas');
  });

  it('la partida larga del Hotel tiene su propia guía, igual de breve', () => {
    const g = gameGuide('hotel', { partida: 'uno' });
    expect(g.steps.join(' ')).toContain('inspector');
    expect(g.steps.length).toBeLessThanOrEqual(5);
    expect(g.steps.every((x) => x.length <= 160)).toBe(true);
    for (const partida of ['uno', 'vueltas'])
      for (const crudo of ['si', 'no']) {
        const { steps } = gameGuide('hotel', { partida, crudo });
        expect(steps.length).toBeLessThanOrEqual(5);
        expect(steps.every((x) => x.length <= 160)).toBe(true);
        expect(steps.join(' ').includes('Hacienda')).toBe(crudo === 'si');
      }
    expect(gameGuide('hotel', { partida: 'vueltas' }).steps.join(' ')).toContain('Nadie queda eliminado');
  });

  it('no admite identificadores desconocidos ni propiedades heredadas', () => {
    for (const id of [null, undefined, 'damas-chinas', '__proto__', 'constructor', 3]) {
      expect(hasGameGuide(id)).toBe(false);
    }
  });
});
