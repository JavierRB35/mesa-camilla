import type { Pregunta } from '../src/games/tarta/banco';

export interface Pareja { tipo: 'igual' | 'parecida'; a: Pregunta; b: Pregunta }
export const TEMAS: Record<string, string>;
export const NIVELES: string[];
export function palabras(s: string): Set<string>;
export function fallos(p: Pregunta): string[];
export function parecido(a: Pregunta, b: Pregunta): 'igual' | 'parecida' | null;
export function parejas(lista: readonly Pregunta[], solo?: Set<string>): Pareja[];
export function leer(texto: string): { lista: Pregunta[]; rotas: string[] };
