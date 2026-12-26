import { describe, expect, it } from 'vitest';
import { lista } from '../src/core/lista';

describe('listas de nombres', () => {
  it('pone comas, «y» y «e» como se dicen', () => {
    expect(lista([])).toBe('');
    expect(lista(['Mar'])).toBe('Mar');
    expect(lista(['Mar', 'Javi'])).toBe('Mar y Javi');
    expect(lista(['Abuela Carmen', 'Javi', 'Mar'])).toBe('Abuela Carmen, Javi y Mar');
    expect(lista(['Mar', 'Inés'])).toBe('Mar e Inés');
    expect(lista(['Mar', 'Hilario'])).toBe('Mar e Hilario');
    expect(lista(['Mar', 'Íñigo'])).toBe('Mar e Íñigo');
    expect(lista(['Mar', 'Iago'])).toBe('Mar y Iago');
  });
});
