import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SPRITES } from '../src/games/hotel/mapa';
import { TOWNS } from '../src/games/hotel/rules';

const ARTE = join(__dirname, '../src/games/hotel/arte');

describe('Pensión completa: dibujos del mapa', () => {
  it('cada pueblo tiene su solar y sus cinco hoteles, de día y de noche, y con nieve si es de interior', () => {
    const faltan: string[] = [];
    TOWNS.forEach((town, t) => {
      for (const n of ['s', 0, 1, 2, 3, 4])
        for (const v of town.kind === 'i' ? ['d', 'n', 'di', 'ni'] : ['d', 'n']) {
          const key = `${t}-${n}-${v}`;
          if (!(key in SPRITES) || !existsSync(join(ARTE, `${key}.webp`))) faltan.push(key);
        }
    });
    expect(faltan).toEqual([]);
  });

  it('el campo de invierno está de día y de noche', () => {
    for (const f of ['invierno-d', 'invierno-n']) expect(existsSync(join(ARTE, `${f}.webp`))).toBe(true);
  });
});
