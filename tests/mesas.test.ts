import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/app';
import { MAX_TABLES, SaveStore, type SavedTable } from '../src/core/save';
import { saveNewTable } from '../src/screens/setup';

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
});
