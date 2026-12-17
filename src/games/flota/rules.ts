/**
 * Hundir la flota: dos flotas en rejillas de 10×10 (casillas 0–99, fila*10+columna). Cada flota
 * tiene un barco de 4, dos de 3, tres de 2 y cuatro de 1. Se dispara por turnos; con la variante
 * de repetir, quien acierta vuelve a disparar. Gana quien hunde la flota entera del otro.
 */
export const SIZE = 10;
export const FLEET = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];
export const COLS = 'ABCDEFGHIJ';

export type Shot = 'agua' | 'tocado' | 'hundido';
export type Level = 'paseo' | 'tertulia' | 'maestro';

export interface FState {
  phase: 'place' | 'play' | 'over';
  /** Barcos de cada lado: lista de casillas por barco (vacía hasta colocar). */
  fleets: number[][][];
  ready: boolean[];
  /** Disparos de cada lado sobre el otro: casilla → resultado. */
  shots: Record<number, Shot>[];
  touch: boolean;
  repeat: boolean;
  turn: number;
  /** Quién disparó primero (para alternar en la revancha). */
  first: number;
  last: { seat: number; cell: number; res: Shot; size: number } | null;
  winner: number | null;
  seed: number;
  rev: number;
}

export type Result = FState | string;

export const cellName = (c: number) => `${COLS[c % SIZE]}${Math.floor(c / SIZE) + 1}`;
export const other = (s: number) => 1 - s;

export function rng(seed: number): () => number {
  let x = seed >>> 0 || 0x9e3779b9;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  };
}

/** Casillas de un barco con su primera casilla y orientación (null si se sale). */
export function shipCells(start: number, size: number, vertical: boolean): number[] | null {
  const r = Math.floor(start / SIZE);
  const c = start % SIZE;
  if (vertical ? r + size > SIZE : c + size > SIZE) return null;
  return Array.from({ length: size }, (_, i) => (vertical ? start + i * SIZE : start + i));
}

export function neighbours(cell: number, diagonal: boolean): number[] {
  const r = Math.floor(cell / SIZE);
  const c = cell % SIZE;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      if (!diagonal && dr && dc) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE) out.push(rr * SIZE + cc);
    }
  return out;
}

/** ¿Se puede poner este barco junto a los que ya hay? */
export function fits(ships: number[][], cells: number[], touch: boolean): boolean {
  const used = new Set(ships.flat());
  if (cells.some((c) => used.has(c))) return false;
  if (!touch && cells.some((c) => neighbours(c, true).some((n) => used.has(n)))) return false;
  return true;
}

/** ¿Es una flota completa y bien puesta? */
export function validFleet(ships: number[][], touch: boolean): boolean {
  if (!Array.isArray(ships) || ships.length !== FLEET.length) return false;
  const sizes = ships.map((s) => (Array.isArray(s) ? s.length : 0)).sort((a, b) => b - a);
  if (sizes.join() !== FLEET.join()) return false;
  const placed: number[][] = [];
  for (const s of ships) {
    if (!s.every((c) => Number.isInteger(c) && c >= 0 && c < SIZE * SIZE)) return false;
    const sorted = [...s].sort((a, b) => a - b);
    const line = shipCells(sorted[0], sorted.length, false)?.join() === sorted.join() || shipCells(sorted[0], sorted.length, true)?.join() === sorted.join();
    if (!line || !fits(placed, sorted, touch)) return false;
    placed.push(sorted);
  }
  return true;
}

/** Una flota al azar que respeta la regla de tocarse. */
export function randomFleet(r: () => number, touch: boolean): number[][] {
  for (;;) {
    const ships: number[][] = [];
    let ok = true;
    for (const size of FLEET) {
      let done = false;
      for (let k = 0; k < 300 && !done; k++) {
        const cells = shipCells(Math.floor(r() * SIZE * SIZE), size, r() < 0.5);
        if (cells && fits(ships, cells, touch)) {
          ships.push(cells);
          done = true;
        }
      }
      if (!done) {
        ok = false;
        break;
      }
    }
    if (ok) return ships;
  }
}

export function create(touch: boolean, repeat: boolean, seed: number, first = 0): FState {
  return { phase: 'place', fleets: [[], []], ready: [false, false], shots: [{}, {}], touch, repeat, turn: first, first, last: null, winner: null, seed, rev: 0 };
}

export function place(s: FState, seat: number, ships: number[][]): Result {
  if (s.phase !== 'place') return 'La partida ya ha empezado.';
  if (!validFleet(ships, s.touch)) return s.touch ? 'Faltan barcos o hay alguno mal puesto.' : 'Faltan barcos, o hay barcos que se tocan.';
  const fleets = s.fleets.map((f, i) => (i === seat ? ships.map((x) => [...x].sort((a, b) => a - b)) : f));
  const ready = s.ready.map((r, i) => r || i === seat);
  return { ...s, fleets, ready, phase: ready.every(Boolean) ? 'play' : 'place', rev: s.rev + 1 };
}

/** Volver a colocar (antes de empezar). */
export function unready(s: FState, seat: number): Result {
  if (s.phase !== 'place') return 'La partida ya ha empezado.';
  return { ...s, ready: s.ready.map((r, i) => (i === seat ? false : r)), rev: s.rev + 1 };
}

export const sunkShips = (s: FState, shooter: number) => s.fleets[other(shooter)].filter((ship) => ship.every((c) => s.shots[shooter][c]));
export const shipsLeft = (s: FState, owner: number) => s.fleets[owner].filter((ship) => !ship.every((c) => s.shots[other(owner)][c])).map((x) => x.length);

export function fire(s: FState, seat: number, cell: number): Result {
  if (s.phase !== 'play') return 'Aún no se dispara.';
  if (s.turn !== seat) return 'No es tu turno.';
  if (!(Number.isInteger(cell) && cell >= 0 && cell < SIZE * SIZE)) return 'Esa casilla no existe.';
  if (s.shots[seat][cell]) return `Ya disparaste a ${cellName(cell)}.`;
  const ship = s.fleets[other(seat)].find((x) => x.includes(cell));
  const mine = { ...s.shots[seat], [cell]: 'agua' as Shot };
  let res: Shot = 'agua';
  if (ship) {
    res = ship.every((c) => mine[c]) ? 'hundido' : 'tocado';
    for (const c of ship) if (mine[c]) mine[c] = res === 'hundido' ? 'hundido' : 'tocado';
  }
  const shots = s.shots.map((x, i) => (i === seat ? mine : x));
  const next: FState = { ...s, shots, last: { seat, cell, res, size: ship?.length ?? 0 }, rev: s.rev + 1 };
  if (s.fleets[other(seat)].every((x) => x.every((c) => mine[c]))) return { ...next, phase: 'over', winner: seat };
  const again = res !== 'agua' && s.repeat;
  return { ...next, turn: again ? seat : other(seat) };
}

/** Revancha: misma regla, se colocan otra vez y empieza el otro. */
export function rematch(s: FState, seed: number): FState {
  return create(s.touch, s.repeat, seed, other(s.first));
}

/**
 * Disparo de la máquina. Paseo: al azar. Tertulia: al azar hasta tocar y luego remata. Maestro:
 * remata y, mientras busca, dispara en cuadrícula alterna (no puede quedar ningún barco sin tocar).
 */
export function machineShot(s: FState, seat: number, level: Level, r: () => number): number {
  const shots = s.shots[seat];
  const free = Array.from({ length: SIZE * SIZE }, (_, i) => i).filter((c) => !shots[c]);
  const pickOf = (a: number[]) => a[Math.floor(r() * a.length)];
  if (level === 'paseo') return pickOf(free);
  // Sin tocarse, alrededor de un barco hundido todo es agua: no se gasta un disparo ahí.
  const banned = new Set<number>();
  if (!s.touch) for (const ship of sunkShips(s, seat)) for (const c of ship) for (const n of neighbours(c, true)) banned.add(n);
  const open = free.filter((c) => !banned.has(c));
  const hits = Object.keys(shots)
    .map(Number)
    .filter((c) => shots[c] === 'tocado');
  if (hits.length) {
    // Si hay dos tocados en línea, se sigue la línea; si no, las cuatro de alrededor.
    const target = new Set<number>();
    for (const h of hits) {
      const sameRow = hits.filter((x) => Math.floor(x / SIZE) === Math.floor(h / SIZE) && Math.abs(x - h) === 1);
      const sameCol = hits.filter((x) => Math.abs(x - h) === SIZE);
      for (const n of neighbours(h, false)) {
        const horiz = Math.floor(n / SIZE) === Math.floor(h / SIZE);
        if (sameRow.length && !horiz) continue;
        if (sameCol.length && horiz) continue;
        if (!shots[n] && !banned.has(n)) target.add(n);
      }
    }
    // Sin tocarse, tampoco hay barco en diagonal a un tocado.
    const t = [...target].filter((c) => s.touch || !hits.some((h) => neighbours(h, true).includes(c) && !neighbours(h, false).includes(c)));
    if (t.length) return pickOf(t);
    if (target.size) return pickOf([...target]);
  }
  const pool = open.length ? open : free;
  if (level === 'maestro') {
    const min = Math.min(...shipsLeft(s, other(seat)));
    const grid = pool.filter((c) => (Math.floor(c / SIZE) + (c % SIZE)) % Math.max(2, min) === 0);
    if (grid.length) return pickOf(grid);
  }
  return pickOf(pool);
}
