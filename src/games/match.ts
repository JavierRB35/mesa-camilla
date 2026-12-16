/**
 * Encuentros de los juegos de dos lados (damas, cuatro en raya) con 2 a 6 personas:
 *  - serie: al mejor de N, alternando quién empieza;
 *  - equipos: dos equipos que se turnan cada jugada (un miembro distinto cada vez);
 *  - rey: «Rey de la mesa», el ganador sigue y el que pierde cede el sitio (cola a la vista);
 *  - liguilla: todos contra todos, 2 puntos por victoria y 1 por empate.
 */
export type MatchMode = 'serie' | 'equipos' | 'rey' | 'liguilla';

export interface Match {
  mode: MatchMode;
  n: number;
  sides: number[][];
  bestOf: number;
  /** Puntos por asiento. */
  points: number[];
  /** Victorias por lado en la serie/equipos. */
  sideWins: number[];
  queue: number[];
  streak: number;
  bestStreak: [number, number];
  fixtures: [number, number][];
  fixture: number;
  gameNo: number;
  starter: number;
  /** Jugadas hechas por cada lado en la partida actual (para rotar a los miembros del equipo). */
  moves: number[];
  results: { sides: number[][]; winner: number }[];
  maxGames: number;
  over: boolean;
}

export function createMatch(n: number, mode: MatchMode, opts: { bestOf?: number; teams?: number[][]; sidesCount?: number; quick?: boolean } = {}): Match {
  let sides: number[][] = [];
  let queue: number[] = [];
  let fixtures: [number, number][] = [];
  if (mode === 'equipos') sides = opts.teams ?? [Array.from({ length: n }, (_, i) => i).filter((i) => i % 2 === 0), Array.from({ length: n }, (_, i) => i).filter((i) => i % 2 === 1)];
  else if (mode === 'rey') {
    sides = [[0], [1]];
    queue = Array.from({ length: n - 2 }, (_, i) => i + 2);
  } else if (mode === 'liguilla') {
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) fixtures.push([a, b]);
    // Orden que reparte los descansos.
    fixtures = fixtures.sort((x, y) => (x[0] + x[1]) % n - (y[0] + y[1]) % n || x[0] - y[0]);
    sides = [[fixtures[0][0]], [fixtures[0][1]]];
  } else sides = Array.from({ length: opts.sidesCount ?? Math.min(n, 2) }, (_, i) => [i]);
  const bestOf = opts.bestOf ?? 3;
  return {
    mode,
    n,
    sides,
    bestOf,
    points: Array(n).fill(0),
    sideWins: Array(sides.length).fill(0),
    queue,
    streak: 0,
    bestStreak: [-1, 0],
    fixtures,
    fixture: 0,
    gameNo: 1,
    starter: 0,
    moves: Array(sides.length).fill(0),
    results: [],
    maxGames: mode === 'rey' ? (n - 1) * (opts.quick ? 2 : 3) : mode === 'liguilla' ? fixtures.length : bestOf,
    over: false,
  };
}

/** Asiento que juega ahora por el lado `side` (con equipos, rota en cada jugada). */
export function seatFor(m: Match, side: number): number {
  const list = m.sides[side];
  return list[m.moves[side] % list.length];
}

export function countMove(m: Match, side: number): Match {
  const moves = [...m.moves];
  moves[side]++;
  return { ...m, moves };
}

/** Anota el resultado de una partida (winner = lado, −1 empate) y prepara la siguiente. */
export function recordResult(m0: Match, winner: number): Match {
  const m: Match = { ...m0, points: [...m0.points], sideWins: [...m0.sideWins], queue: [...m0.queue], results: [...m0.results, { sides: m0.sides.map((s) => [...s]), winner }] };
  const played = m.results.length;
  if (m.mode === 'liguilla') {
    const [a, b] = [m.sides[0][0], m.sides[1][0]];
    if (winner === 0) m.points[a] += 2;
    else if (winner === 1) m.points[b] += 2;
    else {
      m.points[a]++;
      m.points[b]++;
    }
    m.fixture++;
    if (m.fixture >= m.fixtures.length) m.over = true;
    else m.sides = [[m.fixtures[m.fixture][0]], [m.fixtures[m.fixture][1]]];
  } else if (m.mode === 'rey') {
    const king = m.sides[0][0];
    const chall = m.sides[1][0];
    if (winner >= 0) {
      const w = m.sides[winner][0];
      const l = m.sides[1 - winner][0];
      m.points[w]++;
      m.streak = w === king ? m.streak + 1 : 1;
      if (m.streak > m.bestStreak[1]) m.bestStreak = [w, m.streak];
      m.queue.push(l);
      m.sides = [[w], [m.queue.shift()!]];
    } else {
      // Empate: el aspirante vuelve a la cola.
      m.queue.push(chall);
      m.sides = [[king], [m.queue.shift()!]];
    }
    if (played >= m.maxGames) m.over = true;
  } else {
    if (winner >= 0) {
      m.sideWins[winner]++;
      for (const s of m.sides[winner]) m.points[s]++;
    }
    const need = Math.floor(m.bestOf / 2) + 1;
    if (m.sideWins.some((w) => w >= need) || played >= m.bestOf) m.over = true;
  }
  m.gameNo = played + 1;
  // En un encuentro se alterna quién empieza.
  m.starter = (m0.starter + 1) % m.sides.length;
  m.moves = Array(m.sides.length).fill(0);
  return m;
}

/** Ganadores del encuentro (asientos). */
export function matchWinners(m: Match): number[] {
  if (m.mode === 'serie' || m.mode === 'equipos') {
    const max = Math.max(...m.sideWins);
    const best = m.sideWins.map((w, i) => (w === max ? i : -1)).filter((i) => i >= 0);
    return best.length === 1 ? m.sides[best[0]] : [];
  }
  const max = Math.max(...m.points);
  const best = m.points.map((p, i) => (p === max ? i : -1)).filter((i) => i >= 0);
  if (best.length > 1 && m.mode === 'rey' && best.includes(m.bestStreak[0])) return [m.bestStreak[0]];
  return best;
}
