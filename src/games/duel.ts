/** Lo común a damas y cuatro en raya: el encuentro (serie, equipos, rey de la mesa, liguilla). */
import { createMatch, matchWinners, type Match } from './match';
import type { TableConfig } from './types';

export function makeMatch(cfg: TableConfig): Match {
  const n = cfg.seats.length;
  const v = cfg.variants;
  const damas = cfg.game === 'damas';
  const series = damas ? 1 : cfg.quick ? 1 : 3;
  if (!damas && v.modo === 'grande' && n === 3) return createMatch(3, 'serie', { sidesCount: 3, bestOf: series });
  if (n === 2) return createMatch(2, 'serie', { bestOf: series });
  const mode = damas ? (v.modo === 'equipos' ? 'equipos' : 'rey') : v.reparto === 'equipos' ? 'equipos' : v.reparto === 'rey' ? 'rey' : 'liguilla';
  if (mode === 'equipos') {
    const all = Array.from({ length: n }, (_, i) => i);
    return createMatch(n, 'equipos', { teams: [all.filter((i) => i % 2 === 0), all.filter((i) => i % 2 === 1)], bestOf: series });
  }
  return createMatch(n, mode, { quick: cfg.quick });
}

/** Una línea para el panel: cómo va el encuentro. */
export function matchLine(m: Match, name: (i: number) => string): string {
  if (m.mode === 'liguilla') {
    const tab = m.points.map((p, i) => `${name(i)} ${p}`).join(', ');
    return `Liguilla, partido ${Math.min(m.fixture + 1, m.fixtures.length)} de ${m.fixtures.length}. Puntos: ${tab}`;
  }
  // Al acabar, gameNo ya apunta a la partida siguiente: se dice cuántas se jugaron.
  const played = `${m.gameNo - 1} ${m.gameNo === 2 ? 'partida' : 'partidas'}`;
  if (m.over && m.mode === 'rey') return `Rey de la mesa: ${played}.`;
  if (m.mode === 'rey') {
    // Con seis jugadores la cola entera no cabe en el panel: los dos siguientes y cuántos más.
    const wait = m.queue.map(name);
    const cola = wait.length > 3 ? `${wait.slice(0, 2).join(', ')} y ${wait.length - 2} más` : wait.join(', ');
    return `Rey de la mesa (partida ${m.gameNo} de ${m.maxGames}). Esperan: ${cola || 'nadie'}`;
  }
  if (m.bestOf <= 1) return '';
  const sides = m.sides.map((s, i) => `${s.map(name).join(' y ')} ${m.sideWins[i]}`).join(', ');
  return m.over ? `${played}: ${sides}` : `Partida ${m.gameNo} de ${m.bestOf}: ${sides}`;
}

export function matchResultText(m: Match, name: (i: number) => string): { winner: string; winners: number[] } {
  const w = matchWinners(m);
  if (!w.length) return { winner: 'Empate', winners: [] };
  return { winner: w.map(name).join(' y '), winners: w };
}
