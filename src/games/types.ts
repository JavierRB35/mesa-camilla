/** Interfaz común de los juegos (sección 7 del encargo). */
import type { Seat } from '../core/players';

export type GameId = 'parchis' | 'oca' | 'damas' | 'domino' | 'raya' | 'bingo' | 'mentiroso' | 'partidas' | 'mercado' | 'diferencias' | 'cuenta' | 'oveja' | 'entendedor' | 'veo' | 'tinta' | 'intruso' | 'cambio' | 'sopa' | 'poker' | 'escoba' | 'cinquillo' | 'siete' | 'burro' | 'pocha' | 'chinchon' | 'impostor' | 'ahorcado' | 'tarta' | 'ciegas' | 'aeropuerto' | 'aventura' | 'flota' | 'tute' | 'chinas' | 'hotel';

export interface VariantOption {
  value: string;
  label: string;
}

export interface VariantDef {
  key: string;
  label: string;
  /** Frase corta que explica qué cambia. */
  help: string;
  options: VariantOption[];
  def: string;
  /** Solo se muestra si devuelve true (p. ej. «por parejas» solo con 4 o 6 asientos). */
  when?: (seats: number, v: Record<string, string>) => boolean;
  /** Lo elegido se recuerda para la próxima partida, sin guardarlo como regla de casa. */
  keep?: true;
}

export interface TableConfig {
  game: GameId;
  seats: Seat[];
  /** Equipos: índices de asiento. null = cada uno por su cuenta. */
  teams: number[][] | null;
  variants: Record<string, string>;
  quick: boolean;
}

export interface Summary {
  /** «Carmen 3/4, Pepe 1/4» */
  line: string;
  /** Quién va ganando (texto corto) o null. */
  leader: string | null;
  /** 2 o 3 datos clave para el resumen al reanudar. */
  facts: string[];
}

export interface Diploma {
  /** Nombre(s) del ganador o pareja. «Empate» si no hay. */
  winner: string;
  /** Identidad de la ficha del ganador (o -1). */
  identity: number;
  /** Frase grande opcional («Por la mínima»). */
  motto?: string;
  facts: string[];
  /** Asientos ganadores (para estadísticas). */
  winners: number[];
  /** Asiento que cierra la clasificación, si el juego la tiene y no hay empate en la cola. */
  last?: number;
  /** Tarjeta de prendas (bingo). */
  forfeits?: { name: string; task: string }[];
  /** Estadísticas por asiento para los perfiles: claves libres (comidas, pozo…). */
  stats?: Record<number, Record<string, number>>;
}

export interface PanelButton {
  label: string;
  key: string;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
}
