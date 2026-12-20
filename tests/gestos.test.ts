import { describe, expect, it } from 'vitest';
import { paso, trazo } from '../movil/gestos';

describe('Selección en la sopa del móvil', () => {
  it('conserva los ocho sentidos y los extremos al invertir el gesto', () => {
    for (const delta of [1, 8, 9, 10, -1, -8, -9, -10]) {
      const expected = [40, 40 + delta, 40 + 2 * delta, 40 + 3 * delta];
      expect(trazo(40, expected[3], 9, 9)).toEqual(expected);
      expect(trazo(expected[3], 40, 9, 9)).toEqual(expected.reverse());
    }
  });
  it('admite una desviación de una fila y permite un toque sin arrastre', () => {
    expect(trazo(0, 15, 10, 7)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(trazo(3, 3, 10, 7)).toEqual([3]);
  });
  it('no salta de fila al ajustar una diagonal junto al borde', () => {
    expect(trazo(7, 49, 10, 8)).toEqual([7, 18, 29]);
    expect(trazo(0, 53, 10, 8)).toEqual([0, 11, 22, 33, 44]);
  });
});
describe('Mando táctil', () => {
  it('separa la selección horizontal del temblor del dedo y del scroll', () => {
    expect(paso(-48, 7)).toBe(-1);
    expect(paso(48, -7)).toBe(1);
    expect(paso(12, 0)).toBe(0);
    expect(paso(41, 55)).toBe(0);
    expect(paso(0, -80)).toBe(0);
  });
});
