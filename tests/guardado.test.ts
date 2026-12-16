import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, MAX_TABLES, SAVE_VERSION, sanitizeSave } from '../src/core/save';
import { checkDue, isNewer, parseLatest } from '../src/core/updatePolicy';

const table = (id: string) => ({
  id,
  game: 'oca',
  cfg: { game: 'oca', seats: [{ kind: 'persona', name: 'Abuela', identity: 0 }], teams: null, variants: {}, quick: false },
  state: { x: 1 },
  created: 1,
  updated: 2,
});

describe('guardado', () => {
  it('un guardado vacío o roto da uno nuevo', () => {
    expect(sanitizeSave(null).version).toBe(SAVE_VERSION);
    expect(sanitizeSave('basura').tables).toEqual([]);
    expect(sanitizeSave({ version: SAVE_VERSION + 5, tables: [table('a')] }).tables).toEqual([]);
  });

  it('migra un guardado sin versión conservando ajustes, perfiles y mesas', () => {
    const d = sanitizeSave({
      settings: { speed: 'rapida', sfx: false, party: 'raro' },
      profiles: [{ name: 'Carmen', identity: 3, stats: { victorias: 2 } }],
      tables: [table('a')],
    });
    expect(d.version).toBe(SAVE_VERSION);
    expect(d.settings.speed).toBe('rapida');
    expect(d.settings.sfx).toBe(false);
    expect(d.settings.party).toBe(DEFAULT_SETTINGS.party);
    expect(d.profiles[0]).toMatchObject({ name: 'Carmen', identity: 3, stats: { victorias: 2 } });
    expect(d.tables.map((t) => t.id)).toEqual(['a']);
  });

  it('como mucho 6 mesas y se descartan las que no son de ningún juego', () => {
    const tables = [...Array.from({ length: 9 }, (_, i) => table(`t${i}`)), { ...table('x'), game: 'mus' }];
    const d = sanitizeSave({ version: SAVE_VERSION, tables });
    expect(d.tables.length).toBe(MAX_TABLES);
    expect(d.tables.some((t) => t.id === 'x')).toBe(false);
  });
});

describe('canal de actualizaciones', () => {
  const ok = {
    packageName: 'app.mesacamilla.tv',
    versionName: '1.0.1',
    versionCode: 10001,
    apkUrl: 'https://github.com/JavierRB35/mesa-camilla-updates/releases/download/v1.0.1/LaMesaCamilla-v1.0.1.apk',
    apkSha256: 'a'.repeat(64),
    apkSize: 5_000_000,
    notes: 'Arreglos',
  };

  it('acepta un latest.json correcto y lo ofrece si es más nuevo', () => {
    const l = parseLatest(ok);
    expect(l).not.toBeNull();
    expect(isNewer(l, 10000)).toBe(true);
    expect(isNewer(l, 10001)).toBe(false);
  });

  it('rechaza URL fuera del canal, otro paquete o huella rara', () => {
    expect(parseLatest({ ...ok, apkUrl: 'https://example.com/x.apk' })).toBeNull();
    expect(parseLatest({ ...ok, packageName: 'app.enigma.cajas' })).toBeNull();
    expect(parseLatest({ ...ok, apkSha256: 'xyz' })).toBeNull();
    expect(parseLatest({ ...ok, apkSize: 900e6 })).toBeNull();
  });

  it('comprueba como mucho una vez al día', () => {
    const day = 24 * 3600e3;
    expect(checkDue(0, 1000)).toBe(true);
    expect(checkDue(1000, 1000 + day / 2)).toBe(false);
    expect(checkDue(1000, 1000 + day)).toBe(true);
  });
});
