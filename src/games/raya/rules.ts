/**
 * Cuatro en raya (y cinco en raya, grande para tres, y tres en raya sin gravedad), funciones puras.
 * Rejilla de `cols` × `rows`; celda = fila·cols + columna, fila 0 arriba. 0 vacío, k+1 = lado k.
 */

export interface RayaVariants {
  /** 'cuatro' 7×6, 'grande' 9×7 para tres, 'cinco' 9×7 alineando 5, 'tres' 3×3 sin gravedad. */
  modo: 'cuatro' | 'grande' | 'cinco' | 'tres';
}

export interface RState {
  cols: number;
  rows: number;
  need: number;
  gravity: boolean;
  /** Lados que juegan esta partida (2 o 3). */
  sides: number;
  cells: number[];
  turn: number;
  winner: number; // −1 en juego, k lado, −2 empate
  line: number[];
  moves: number[];
}

export function dims(modo: RayaVariants['modo']): { cols: number; rows: number; need: number; gravity: boolean } {
  switch (modo) {
    case 'grande':
      return { cols: 9, rows: 7, need: 4, gravity: true };
    case 'cinco':
      return { cols: 9, rows: 7, need: 5, gravity: true };
    case 'tres':
      return { cols: 3, rows: 3, need: 3, gravity: false };
    default:
      return { cols: 7, rows: 6, need: 4, gravity: true };
  }
}

export function create(modo: RayaVariants['modo'], sides: number, first = 0): RState {
  const d = dims(modo);
  return { ...d, sides, cells: Array(d.cols * d.rows).fill(0), turn: first, winner: -1, line: [], moves: [] };
}

/** Jugadas legales: columnas con hueco (con gravedad) o celdas vacías (tres en raya). */
export function legalMoves(s: RState): number[] {
  if (s.winner !== -1) return [];
  if (!s.gravity) return s.cells.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  const out: number[] = [];
  for (let c = 0; c < s.cols; c++) if (s.cells[c] === 0) out.push(c);
  return out;
}

/** Celda donde caería la ficha al soltarla en la columna `c` (−1 si está llena). */
export function dropRow(s: RState, c: number): number {
  for (let r = s.rows - 1; r >= 0; r--) if (s.cells[r * s.cols + c] === 0) return r * s.cols + c;
  return -1;
}

export function lineAt(s: RState, cells: number[], cell: number): number[] {
  const v = cells[cell];
  if (!v) return [];
  const r0 = Math.floor(cell / s.cols);
  const c0 = cell % s.cols;
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const line = [cell];
    for (const sgn of [1, -1]) {
      let r = r0 + dr * sgn;
      let c = c0 + dc * sgn;
      while (r >= 0 && r < s.rows && c >= 0 && c < s.cols && cells[r * s.cols + c] === v) {
        line.push(r * s.cols + c);
        r += dr * sgn;
        c += dc * sgn;
      }
    }
    if (line.length >= s.need) return line.sort((a, b) => a - b);
  }
  return [];
}

/** `m`: columna (con gravedad) o celda (sin gravedad). */
export function apply(s: RState, m: number): RState {
  const cell = s.gravity ? dropRow(s, m) : m;
  if (cell < 0 || s.cells[cell] !== 0 || s.winner !== -1) return s;
  const cells = [...s.cells];
  cells[cell] = s.turn + 1;
  const t: RState = { ...s, cells, moves: [...s.moves, cell], turn: (s.turn + 1) % s.sides };
  const line = lineAt(s, cells, cell);
  if (line.length) {
    t.winner = s.turn;
    t.line = line;
  } else if (cells.every((v) => v)) t.winner = -2;
  return t;
}

/** Amenazas: celdas que darían la victoria a `side` en su próxima jugada (para «doble amenaza»). */
export function threats(s: RState, side: number): number[] {
  const t: RState = { ...s, turn: side, winner: -1 };
  const out: number[] = [];
  for (const m of legalMoves(t)) {
    const a = apply(t, m);
    if (a.winner === side) out.push(m);
  }
  return out;
}

function windowScore(vals: number[], side: number, need: number): number {
  const mine = vals.filter((v) => v === side + 1).length;
  const other = vals.filter((v) => v && v !== side + 1).length;
  if (mine && other) return 0;
  if (mine === need - 1) return 50;
  if (mine === need - 2) return 6;
  if (other === need - 1) return -60;
  if (other === need - 2) return -5;
  return mine;
}

export function evaluate(s: RState, side: number): number {
  if (s.winner === side) return 1e6 - s.moves.length;
  if (s.winner >= 0) return -1e6 + s.moves.length;
  if (s.winner === -2) return 0;
  let v = 0;
  const { cols, rows, need, cells } = s;
  // Columna central.
  const mid = Math.floor(cols / 2);
  for (let r = 0; r < rows; r++) if (cells[r * cols + mid] === side + 1) v += 4;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const er = r + dr * (need - 1);
        const ec = c + dc * (need - 1);
        if (er < 0 || er >= rows || ec < 0 || ec >= cols) continue;
        const w: number[] = [];
        for (let k = 0; k < need; k++) w.push(cells[(r + dr * k) * cols + c + dc * k]);
        v += windowScore(w, side, need);
      }
  return v;
}
