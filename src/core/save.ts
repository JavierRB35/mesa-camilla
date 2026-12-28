/**
 * Guardado: una sola clave fija en localStorage, con versión y migraciones n → n+1. Todo lo que
 * se lee se sanea: un guardado roto nunca impide arrancar. Copia nativa con @capacitor/preferences
 * por si el sistema vacía el almacenamiento web.
 */
import type { Latest } from './updatePolicy';
import type { GameId, TableConfig } from '../games/types';
import { sanitizeTarde, type Tarde } from './tarde';

export const SAVE_KEY = 'mesacamilla.save.v1';
export const SAVE_VERSION = 3;
export const MAX_TABLES = 6;
/** Preguntas ya vistas que se recuerdan (de sobra para todo el banco). */
export const MAX_PREGUNTAS = 4000;
/** Objetos de A ciegas que se recuerdan para no repetirlos: menos que los que hay en cada nivel. */
export const MAX_DIBUJOS = 100;
/** Personas de las que se recuerda qué explicaciones ya saben. */
export const MAX_SABIDAS = 60;

export interface Settings {
  speed: 'tranquila' | 'normal' | 'rapida';
  minimal: boolean;
  autoRoll: boolean;
  undo: boolean;
  party: 'muchos' | 'pocos' | 'ninguno';
  sfx: boolean;
  ambient: boolean;
  music: boolean;
  /** La voz: relata cada jugada con móviles, solo lo importante, o callada. */
  voice: 'relata' | 'importante' | 'no';
  clearVoices: boolean;
  hints: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  speed: 'normal',
  minimal: false,
  autoRoll: false,
  undo: true,
  party: 'muchos',
  sfx: true,
  ambient: true,
  music: false,
  voice: 'relata',
  clearVoices: false,
  hints: false,
};

export interface Profile {
  name: string;
  identity: number;
  lastPlayed: number;
  stats: Record<string, number>;
}

export interface SavedTable {
  id: string;
  game: GameId;
  cfg: TableConfig;
  state: unknown;
  created: number;
  updated: number;
}

export interface SaveData {
  version: number;
  settings: Settings;
  profiles: Profile[];
  tables: SavedTable[];
  houseRules: Partial<Record<GameId, Record<string, string>>>;
  update: { lastCheck: number; latest: Latest | null };
  /** Récords de la tarde para el humor («la tiburona de la tarde»). */
  lastSession: { day: string; notes: Record<string, number> };
  /** La tarde de juegos en curso, si la hay. */
  tarde: Tarde | null;
  /** Preguntas de La tarta del saber que ya han salido, de la más antigua a la más reciente. */
  preguntas: string[];
  /** Objetos de A ciegas que han salido en las últimas partidas, del más antiguo al más reciente. */
  dibujos: string[];
  /** Explicaciones de Pensión completa que cada uno ha dicho que ya sabe, por su nombre. */
  sabidas: Record<string, string[]>;
}

export function emptySave(): SaveData {
  return {
    version: SAVE_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    profiles: [],
    tables: [],
    houseRules: {},
    update: { lastCheck: 0, latest: null },
    lastSession: { day: '', notes: {} },
    tarde: null,
    preguntas: [],
    dibujos: [],
    sabidas: {},
  };
}

/** Migraciones: MIGRATIONS[n] convierte un guardado de la versión n a la n+1. */
export const MIGRATIONS: Record<number, (d: Record<string, unknown>) => Record<string, unknown>> = {
  // 0 → 1: guardados de pruebas sin versión. Se conservan los ajustes y los perfiles.
  0: (d) => ({ ...d, version: 1, tables: Array.isArray(d.tables) ? d.tables : [] }),
  // 1 → 2: la voz que canta pasa a venir encendida (Javi la pidió para el bingo).
  1: (d) => ({ ...d, version: 2, settings: isObj(d.settings) ? { ...d.settings, voice: true } : d.settings }),
  // 2 → 3: la voz pasa de Sí/No a tres valores. Quien la tenía puesta gana el relato; quien no, sigue callada.
  2: (d) => ({ ...d, version: 3, settings: isObj(d.settings) ? { ...d.settings, voice: d.settings.voice === false ? 'no' : 'relata' } : d.settings }),
};

const GAMES: GameId[] = ['parchis', 'oca', 'damas', 'domino', 'raya', 'bingo', 'mentiroso', 'partidas', 'mercado', 'diferencias', 'cuenta', 'oveja', 'entendedor', 'veo', 'tinta', 'intruso', 'cambio', 'sopa', 'poker', 'escoba', 'cinquillo', 'siete', 'burro', 'pocha', 'chinchon', 'impostor', 'ahorcado', 'tarta', 'ciegas', 'aeropuerto', 'aventura', 'flota', 'tute', 'chinas', 'hotel'];

function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

export function sanitizeSave(raw: unknown): SaveData {
  const out = emptySave();
  if (!isObj(raw)) return out;
  let d: Record<string, unknown> = raw;
  let v = typeof d.version === 'number' && Number.isInteger(d.version) ? d.version : 0;
  if (v > SAVE_VERSION) return out;
  while (v < SAVE_VERSION) {
    const m = MIGRATIONS[v];
    if (!m) return out;
    try {
      d = m(d);
    } catch {
      return out;
    }
    v++;
  }
  if (isObj(d.settings)) {
    const s = d.settings;
    const S = out.settings as unknown as Record<string, unknown>;
    for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
      const def = DEFAULT_SETTINGS[k];
      const val = s[k];
      if (typeof def === 'boolean' && typeof val === 'boolean') S[k] = val;
      if (typeof def === 'string' && typeof val === 'string') {
        const allowed: Record<string, string[]> = { speed: ['tranquila', 'normal', 'rapida'], party: ['muchos', 'pocos', 'ninguno'], voice: ['relata', 'importante', 'no'] };
        if (allowed[k]?.includes(val)) S[k] = val;
      }
    }
  }
  if (Array.isArray(d.profiles)) {
    for (const p of d.profiles.slice(0, 60)) {
      if (!isObj(p) || typeof p.name !== 'string' || !p.name) continue;
      const stats: Record<string, number> = {};
      if (isObj(p.stats)) for (const [k, n] of Object.entries(p.stats)) if (typeof n === 'number' && Number.isFinite(n)) stats[k] = n;
      out.profiles.push({
        name: p.name.slice(0, 30),
        identity: typeof p.identity === 'number' && p.identity >= 0 && p.identity < 6 ? Math.floor(p.identity) : 0,
        lastPlayed: typeof p.lastPlayed === 'number' ? p.lastPlayed : 0,
        stats,
      });
    }
  }
  if (Array.isArray(d.tables)) {
    for (const t of d.tables) {
      if (out.tables.length >= MAX_TABLES) break;
      if (!isObj(t) || typeof t.id !== 'string' || !GAMES.includes(t.game as GameId) || !isObj(t.cfg) || t.state === undefined) continue;
      const cfg = t.cfg as unknown as TableConfig;
      if (!Array.isArray(cfg.seats) || cfg.seats.length < 1 || !isObj(cfg.variants)) continue;
      out.tables.push({
        id: t.id,
        game: t.game as GameId,
        cfg,
        state: t.state,
        created: typeof t.created === 'number' ? t.created : 0,
        updated: typeof t.updated === 'number' ? t.updated : 0,
      });
    }
  }
  if (isObj(d.houseRules)) {
    for (const g of GAMES) {
      const r = d.houseRules[g];
      if (!isObj(r)) continue;
      const clean: Record<string, string> = {};
      for (const [k, val] of Object.entries(r)) if (typeof val === 'string') clean[k] = val;
      out.houseRules[g] = clean;
    }
  }
  if (isObj(d.update)) {
    out.update.lastCheck = typeof d.update.lastCheck === 'number' ? d.update.lastCheck : 0;
    out.update.latest = isObj(d.update.latest) ? (d.update.latest as unknown as Latest) : null;
  }
  if (isObj(d.lastSession) && typeof d.lastSession.day === 'string' && isObj(d.lastSession.notes)) {
    const notes: Record<string, number> = {};
    for (const [k, n] of Object.entries(d.lastSession.notes)) if (typeof n === 'number') notes[k] = n;
    out.lastSession = { day: d.lastSession.day, notes };
  }
  if (Array.isArray(d.preguntas)) out.preguntas = d.preguntas.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 24).slice(-MAX_PREGUNTAS);
  if (Array.isArray(d.dibujos)) out.dibujos = d.dibujos.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 24).slice(-MAX_DIBUJOS);
  if (isObj(d.sabidas)) {
    for (const [name, keys] of Object.entries(d.sabidas).slice(-MAX_SABIDAS)) {
      if (name && name.length <= 30 && Array.isArray(keys)) out.sabidas[name] = [...new Set(keys.filter((k): k is string => typeof k === 'string' && k.length > 0 && k.length <= 20))].slice(0, 60);
    }
  }
  out.tarde = sanitizeTarde(d.tarde, (g): g is GameId => GAMES.includes(g as GameId));
  return out;
}

export interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export class SaveStore {
  data: SaveData;
  private timer: ReturnType<typeof setTimeout> | null = null;
  constructor(private storage: Storage, private onNativeWrite?: (json: string) => void) {
    let raw: unknown = null;
    try {
      const s = storage.getItem(SAVE_KEY);
      raw = s ? JSON.parse(s) : null;
    } catch {
      raw = null;
    }
    this.data = sanitizeSave(raw);
  }

  /** Sustituye por la copia nativa si la web está vacía. */
  adoptNative(json: string | null): boolean {
    if (!json || this.data.tables.length || this.data.profiles.length) return false;
    try {
      this.data = sanitizeSave(JSON.parse(json));
      this.flush();
      return true;
    } catch {
      return false;
    }
  }

  update(fn: (d: SaveData) => void): void {
    fn(this.data);
    this.flush();
  }

  flush(): void {
    const json = JSON.stringify(this.data);
    try {
      this.storage.setItem(SAVE_KEY, json);
    } catch {
      /* lleno: la copia nativa sigue */
    }
    if (this.onNativeWrite) {
      if (this.timer) clearTimeout(this.timer);
      this.timer = setTimeout(() => this.onNativeWrite?.(json), 400);
    }
  }
}

export function relativeDate(ts: number, now = Date.now()): string {
  const d = new Date(ts);
  const n = new Date(now);
  const hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  const day = (x: Date) => Math.floor(new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime() / 864e5);
  const diff = day(n) - day(d);
  if (diff <= 0) return `hoy, ${hm}`;
  if (diff === 1) return `ayer, ${hm}`;
  if (diff < 7) return `hace ${diff} días`;
  const M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return `${d.getDate()} de ${M[d.getMonth()]}`;
}
