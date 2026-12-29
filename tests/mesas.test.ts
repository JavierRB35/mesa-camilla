import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/app';
import { MAX_TABLES, SaveStore, type SavedTable } from '../src/core/save';
import { aMedias, saveNewTable } from '../src/screens/setup';

function table(id: string, updated = 10): SavedTable {
  return {
    id, game: 'oca', created: 1, updated, state: {},
    cfg: { game: 'oca', seats: [], variants: {}, teams: null, quick: false },
  };
}

function full() {
  const write = vi.fn();
  const save = new SaveStore({ getItem: () => null, setItem: write });
  save.data.tables = Array.from({ length: MAX_TABLES }, (_, i) => table(String(i), i === 2 ? 1 : 5));
  return { save, write };
}

describe('Conservar las mesas guardadas', () => {
  it('con sitio empieza sin preguntar', async () => {
    const { save } = full();
    save.data.tables.pop();
    const confirm = vi.fn();
    expect(await saveNewTable({ save, confirm }, table('nueva'))).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    expect(save.data.tables).toHaveLength(MAX_TABLES);
  });

  it('volver en la confirmación no escribe ni cambia el orden de las seis partidas', async () => {
    const { save, write } = full();
    const before = structuredClone(save.data.tables);
    expect(await saveNewTable({ save, confirm: async () => false }, table('nueva'))).toBe(false);
    expect(save.data.tables).toEqual(before);
    expect(write).not.toHaveBeenCalled();
  });

  it('sustituye solo la más antigua en una única escritura', async () => {
    const { save, write } = full();
    expect(await saveNewTable({ save, confirm: async () => true }, table('nueva'))).toBe(true);
    expect(write).toHaveBeenCalledOnce();
    expect(save.data.tables.map(t => t.id)).toEqual(['0', '1', 'nueva', '3', '4', '5']);
  });

  it('una actualización tardía no recupera una partida eliminada', () => {
    const { save, write } = full();
    const app = Object.assign(Object.create(App.prototype) as App, { save });
    app.saveTable(table('eliminada'));
    expect(save.data.tables).toHaveLength(MAX_TABLES);
    expect(write).not.toHaveBeenCalled();
  });

  it('la aventura empezada se encuentra con la misma gente, y solo con ella', () => {
    const gente = (...xs: string[]) => xs.map((x, i) => ({ kind: 'persona' as const, name: x.split(':')[0], identity: i, ...(x.includes(':') && { device: x.split(':')[1] }) }));
    const av = (id: string, updated: number, ...xs: string[]): SavedTable => ({ ...table(id, updated), game: 'aventura', cfg: { game: 'aventura', seats: gente(...xs), variants: {}, teams: null, quick: false } });
    const ts = [table('oca'), av('vieja', 1, 'Javi:a', 'Mar:b'), av('ultima', 9, 'Javi:a', 'Mar:b'), av('otra', 20, 'Javi:a', 'Lola:c')];
    expect(aMedias(ts, 'aventura', gente('Mar:b', 'Javi:a'))?.id).toBe('ultima');
    // Sin móvil, por el nombre; y con el mismo móvil aunque haya cambiado de nombre.
    expect(aMedias(ts, 'aventura', gente('javi', 'Mar'))?.id).toBe('ultima');
    expect(aMedias(ts, 'aventura', gente('Javier:a', 'Mar:b'))?.id).toBe('ultima');
    expect(aMedias(ts, 'aventura', gente('Javi:a'))).toBeUndefined();
    expect(aMedias(ts, 'aventura', gente('Javi:a', 'Teo:d'))).toBeUndefined();
  });
});
