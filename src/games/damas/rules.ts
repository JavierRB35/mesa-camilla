/**
 * Damas españolas (y variantes), como funciones puras.
 * Tablero N × N en un array: 0 vacío, 1 peón claro, 2 dama clara, −1 peón oscuro, −2 dama oscura.
 * Las claras (lado 0) empiezan abajo y suben. Se juega en las casillas con (fila + columna) impar.
 */

export interface DamasVariants {
  dama: 'larga' | 'corta';
  tablero: 8 | 10;
  captura: 'maxima' | 'libre';
  quick: boolean;
}

export const DEFAULT_VARIANTS: DamasVariants = { dama: 'larga', tablero: 8, captura: 'maxima', quick: false };

export interface DMove {
  from: number;
  /** Casillas por las que pasa (la última es el destino). */
  path: number[];
  /** Casillas de las fichas que caen (en orden). */
  caps: number[];
  /** Cuántas de las que caen son damas. */
  kingsCaptured: number;
  crown: boolean;
}

export interface DState {
  v: DamasVariants;
  n: number;
  board: number[];
  /** 0 = claras, 1 = oscuras. */
  turn: 0 | 1;
  /** Medias jugadas seguidas sin capturas ni movimientos de peón. */
  quiet: number;
  history: string[];
  /** Fichas comidas por cada lado (para la columna del panel). */
  captured: [number[], number[]];
  result: -1 | 0 | 1 | 2; // −1 en juego, 0/1 gana ese lado, 2 tablas
  reason: string;
  plies: number;
}

export function sideOf(p: number): 0 | 1 | -1 {
  return p > 0 ? 0 : p < 0 ? 1 : -1;
}

export function create(v: DamasVariants): DState {
  const n = v.tablero;
  const rows = n === 10 ? 4 : 3;
  const board = Array(n * n).fill(0);
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      if ((r + c) % 2 === 0) continue;
      if (r < rows) board[r * n + c] = -1;
      if (r >= n - rows) board[r * n + c] = 1;
    }
  const s: DState = { v, n, board, turn: 0, quiet: 0, history: [], captured: [[], []], result: -1, reason: '', plies: 0 };
  s.history.push(key(s));
  return s;
}

export function key(s: DState): string {
  return s.turn + s.board.map((p) => '.xXoO'[p === 1 ? 1 : p === 2 ? 2 : p === -1 ? 3 : p === -2 ? 4 : 0]).join('');
}

const DIRS: [number, number][] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

function inside(n: number, r: number, c: number): boolean {
  return r >= 0 && r < n && c >= 0 && c < n;
}

/** Capturas desde `sq` (recursivo). `taken`: casillas ya saltadas (no se repiten y siguen ocupadas). */
function captures(s: DState, board: number[], from: number, sq: number, piece: number, taken: number[], kings: number, path: number[], out: DMove[]): void {
  const n = s.n;
  const side = sideOf(piece);
  const king = Math.abs(piece) === 2;
  const longKing = king && s.v.dama === 'larga';
  const r = Math.floor(sq / n);
  const c = sq % n;
  const fwd = side === 0 ? -1 : 1;
  const menBack = s.v.tablero === 10;
  let found = false;
  for (const [dr, dc] of DIRS) {
    if (!king && dr !== fwd && !menBack) continue;
    let rr = r + dr;
    let cc = c + dc;
    // La dama larga se acerca por casillas vacías.
    if (longKing) while (inside(n, rr, cc) && board[rr * n + cc] === 0) {
      rr += dr;
      cc += dc;
    }
    if (!inside(n, rr, cc)) continue;
    const mid = rr * n + cc;
    const victim = board[mid];
    if (victim === 0 || sideOf(victim) === side || taken.includes(mid)) continue;
    let lr = rr + dr;
    let lc = cc + dc;
    const landings: number[] = [];
    while (inside(n, lr, lc) && board[lr * n + lc] === 0) {
      landings.push(lr * n + lc);
      if (!longKing) break;
      lr += dr;
      lc += dc;
    }
    for (const land of landings) {
      found = true;
      const nt = [...taken, mid];
      const nk = kings + (Math.abs(victim) === 2 ? 1 : 0);
      const np = [...path, land];
      const lrow = Math.floor(land / n);
      const crowns = !king && lrow === (side === 0 ? 0 : n - 1);
      // Un peón que llega a la última fila corona y termina (no sigue comiendo como dama).
      if (crowns) {
        out.push({ from, path: np, caps: nt, kingsCaptured: nk, crown: true });
        continue;
      }
      const before = out.length;
      const b2 = [...board];
      b2[sq] = 0;
      b2[land] = piece;
      captures(s, b2, from, land, piece, nt, nk, np, out);
      if (out.length === before) out.push({ from, path: np, caps: nt, kingsCaptured: nk, crown: false });
    }
  }
  void found;
}

export function legalMoves(s: DState): DMove[] {
  if (s.result !== -1) return [];
  const n = s.n;
  const caps: DMove[] = [];
  const quiet: DMove[] = [];
  const mine = s.turn;
  for (let sq = 0; sq < n * n; sq++) {
    const p = s.board[sq];
    if (p === 0 || sideOf(p) !== mine) continue;
    const b = [...s.board];
    captures(s, b, sq, sq, p, [], 0, [], caps);
    if (caps.length) continue;
    const king = Math.abs(p) === 2;
    const fwd = mine === 0 ? -1 : 1;
    const r = Math.floor(sq / n);
    const c = sq % n;
    for (const [dr, dc] of DIRS) {
      if (!king && dr !== fwd) continue;
      let rr = r + dr;
      let cc = c + dc;
      while (inside(n, rr, cc) && s.board[rr * n + cc] === 0) {
        const to = rr * n + cc;
        quiet.push({ from: sq, path: [to], caps: [], kingsCaptured: 0, crown: !king && rr === (mine === 0 ? 0 : n - 1) });
        if (!king || s.v.dama === 'corta') break;
        rr += dr;
        cc += dc;
      }
    }
  }
  if (!caps.length) return quiet;
  if (s.v.captura === 'libre') return dedupe(caps);
  // Captura obligatoria: la que más fichas come; a igualdad, la que más damas.
  const most = Math.max(...caps.map((m) => m.caps.length));
  let best = caps.filter((m) => m.caps.length === most);
  const kmost = Math.max(...best.map((m) => m.kingsCaptured));
  best = best.filter((m) => m.kingsCaptured === kmost);
  return dedupe(best);
}

function dedupe(ms: DMove[]): DMove[] {
  const seen = new Set<string>();
  return ms.filter((m) => {
    const k = `${m.from}-${m.path.join('.')}-${[...m.caps].sort().join('.')}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function apply(s: DState, m: DMove): DState {
  const board = [...s.board];
  const piece = board[m.from];
  board[m.from] = 0;
  const to = m.path[m.path.length - 1];
  const captured: [number[], number[]] = [[...s.captured[0]], [...s.captured[1]]];
  for (const c of m.caps) {
    captured[s.turn].push(board[c]);
    board[c] = 0;
  }
  board[to] = m.crown ? (piece > 0 ? 2 : -2) : piece;
  const manMove = Math.abs(piece) === 1;
  const t: DState = {
    ...s,
    board,
    turn: (1 - s.turn) as 0 | 1,
    quiet: m.caps.length || manMove ? 0 : s.quiet + 1,
    captured,
    plies: s.plies + 1,
    history: s.history,
  };
  const k = key(t);
  t.history = [...s.history, k];
  // Fin: el rival sin fichas o sin movimientos.
  if (!legalMoves(t).length) {
    t.result = s.turn;
    t.reason = board.some((p) => sideOf(p) === t.turn) ? 'sin movimientos' : 'sin fichas';
    return t;
  }
  if (t.history.filter((h) => h === k).length >= 3) {
    t.result = 2;
    t.reason = 'la misma posición tres veces';
  } else if (t.quiet >= (s.v.quick ? 50 : 80)) {
    t.result = 2;
    t.reason = s.v.quick ? '25 jugadas sin capturas' : '40 jugadas sin capturas ni movimientos de peón';
  }
  return t;
}

export function agreeDraw(s: DState): DState {
  return { ...s, result: 2, reason: 'de mutuo acuerdo' };
}

export function count(s: DState, side: 0 | 1): { men: number; kings: number } {
  let men = 0;
  let kings = 0;
  for (const p of s.board) {
    if (sideOf(p) !== side) continue;
    if (Math.abs(p) === 2) kings++;
    else men++;
  }
  return { men, kings };
}

/** Evaluación para la máquina, desde el punto de vista del lado `side`. */
export function evaluate(s: DState, side: 0 | 1): number {
  if (s.result === side) return 100000 - s.plies;
  if (s.result === 1 - side) return -100000 + s.plies;
  if (s.result === 2) return 0;
  const n = s.n;
  let v = 0;
  for (let sq = 0; sq < n * n; sq++) {
    const p = s.board[sq];
    if (!p) continue;
    const ps = sideOf(p);
    const sign = ps === side ? 1 : -1;
    const r = Math.floor(sq / n);
    const c = sq % n;
    let val = Math.abs(p) === 2 ? (s.v.dama === 'larga' ? 330 : 220) : 100;
    if (Math.abs(p) === 1) {
      const adv = ps === 0 ? n - 1 - r : r;
      val += adv * 6;
      // Fila de atrás: defensa.
      if (adv === 0) val += 8;
    }
    // Centro.
    const center = n / 2 - 0.5;
    val += 10 - (Math.abs(r - center) + Math.abs(c - center)) * 2;
    v += sign * val;
  }
  return v;
}

/** Coordenadas para decir «la de la C3»: columnas A…, filas 1… desde abajo. */
export function coord(n: number, sq: number): string {
  const r = Math.floor(sq / n);
  const c = sq % n;
  return `${'ABCDEFGHIJ'[c]}${n - r}`;
}
