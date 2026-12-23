/** Los seis temas, en el orden de la ruleta. Cada tema es un sabor de la tarta: color + dibujo. */
export type Tema = 'geografia' | 'historia' | 'ciencia' | 'letras' | 'espectaculos' | 'costumbres';

export interface TemaInfo {
  id: Tema;
  /** Nombre entero, para la cabecera de la pregunta. */
  name: string;
  /** Una palabra, para la ruleta. */
  short: string;
  color: string;
  dark: string;
  light: string;
  /** Texto que se lee bien encima de `color`. */
  ink: string;
}

export const TEMAS: readonly TemaInfo[] = [
  { id: 'geografia', name: 'Geografía y viajes', short: 'Geografía', color: '#14857b', dark: '#0a4d47', light: '#8fd6cc', ink: '#FFF8E7' },
  { id: 'espectaculos', name: 'Cine, música y tele', short: 'Espectáculos', color: '#f4bd27', dark: '#a37409', light: '#ffe8a3', ink: '#2B211B' },
  { id: 'historia', name: 'Historia', short: 'Historia', color: '#b9262f', dark: '#6d1118', light: '#f0a9a4', ink: '#FFF8E7' },
  { id: 'letras', name: 'Arte, letras y lengua', short: 'Letras', color: '#6b3fa3', dark: '#3d2063', light: '#cbb2e8', ink: '#FFF8E7' },
  { id: 'costumbres', name: 'Deportes, cocina y costumbres', short: 'Costumbres', color: '#f08a3c', dark: '#9c4a0f', light: '#ffd0a6', ink: '#2B211B' },
  { id: 'ciencia', name: 'Ciencia y naturaleza', short: 'Ciencia', color: '#2462b5', dark: '#123a70', light: '#a9c9f2', ink: '#FFF8E7' },
];

export const temaOf = (id: Tema): TemaInfo => TEMAS.find((t) => t.id === id)!;
