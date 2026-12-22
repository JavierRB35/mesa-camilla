import { describe, expect, it } from 'vitest';
import { GAMES } from '../src/games/meta';
import { sceneKey, sceneSvg, type SceneState } from '../src/ui/scenes';

const st: SceneState = { night: false, level: 2, tension: false, hour: 17, minute: 5 };

describe('escenas de fondo', () => {
  it('solo el parchís, que tiene reloj, se repinta al pasar un minuto', () => {
    for (const { id } of GAMES) {
      const later = { ...st, minute: 6 };
      expect(sceneSvg(id, st) === sceneSvg(id, later), id).toBe(id !== 'parchis');
      expect(sceneKey(id, st) === sceneKey(id, later), id).toBe(id !== 'parchis');
    }
  });
  it('se repintan al anochecer y no llevan filtros ni animaciones', () => {
    for (const { id } of GAMES) {
      expect(sceneKey(id, { ...st, night: true }), id).not.toBe(sceneKey(id, st));
      expect(sceneSvg(id, st, 1100), id).not.toMatch(/<filter|feGaussian|<animate/);
    }
  });
});
