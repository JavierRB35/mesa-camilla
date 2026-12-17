/**
 * Cuatro en raya (y tres y cinco) en el móvil: el tablero entero. En tu turno tocas una columna
 * (o una casilla), se ve dónde caería tu ficha y confirmas con «Poner aquí». Cabe sin desplazarse.
 */
import type { RayaPhoneView } from '../src/remote/protocol';
import { sendRetry, type GameCtx } from './ctx';

let selected: number | null = null;
let selKey = '';
let sending = false;

function piece(c: GameCtx, side: RayaPhoneView['sides'][number], ghost = false): string {
  const inner = c.shape(side.shape, '#FFF8E7', side.dark, 100).replace('<svg ', '<svg x="24" y="24" width="52" height="52" ');
  return `<svg viewBox="0 0 100 100" aria-hidden="true"${ghost ? ' opacity=".45"' : ''}><circle cx="50" cy="53" r="44" fill="#000" opacity=".25"/><circle cx="50" cy="50" r="44" fill="${side.color}" stroke="${side.dark}" stroke-width="6"/>${inner}</svg>`;
}

/** Casilla donde caería la ficha en esa columna (o la propia casilla sin gravedad). */
function landing(g: RayaPhoneView, m: number): number {
  if (!g.gravity) return m;
  for (let r = g.rows - 1; r >= 0; r--) if (!g.cells[r * g.cols + m]) return r * g.cols + m;
  return -1;
}

export function renderRaya(g: RayaPhoneView, c: GameCtx): void {
  const { el } = c;
  if (selKey !== g.key || !g.myTurn) selected = null;
  selKey = g.key;
  const can = g.myTurn && !c.paused && !sending;
  const mySide = g.sides.findIndex((s) => s.me);

  let title: string;
  let sub = g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase === 'over') {
    title = 'Fin del encuentro';
    sub = g.result;
  } else if (g.phase === 'between') title = '¡Raya!';
  else if (g.myTurn) title = '¡Te toca!';
  else if (!g.playing) title = 'Esta partida la miras';
  else title = `Le toca a ${g.sides[g.turn]?.name ?? ''}`;
  const status = el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  const target = selected !== null ? landing(g, selected) : -1;
  const line = new Set(g.line);
  const board = el('div', { class: `raya-board${g.gravity ? '' : ' tres'}`, style: `--cols:${g.cols};--rows:${g.rows}` });
  for (let i = 0; i < g.cells.length; i++) {
    const v = g.cells[i];
    const col = i % g.cols;
    const playable = can && g.legal.includes(g.gravity ? col : i);
    const cell = el('button', {
      type: 'button',
      class: `raya-cell${playable ? ' ok' : ''}${selected !== null && (g.gravity ? col === selected : i === selected) ? ' sel' : ''}${line.has(i) ? ' win' : ''}`,
      disabled: !playable,
      'aria-label': v ? `Ficha de ${g.sides[v - 1]?.name}` : g.gravity ? `Columna ${col + 1}` : `Casilla ${i + 1}`,
      html: v ? piece(c, g.sides[v - 1]) : i === target && mySide >= 0 ? piece(c, g.sides[g.turn], true) : '',
    });
    cell.addEventListener('click', () => {
      c.buzz();
      selected = g.gravity ? col : i;
      c.rerender();
    });
    board.append(cell);
  }
  const wrap = el('div', { class: 'raya-wrap' }, board);

  const act = el('div', { class: 'dom-act' });
  if (can && selected !== null) {
    const b = el('button', { type: 'button', class: 'btn claim gold' }, g.gravity ? `Poner en la columna ${selected + 1}` : 'Poner aquí');
    b.addEventListener('click', () => void move(c, g, selected!));
    act.append(b);
  } else if (can) act.append(el('p', { class: 'dom-hint' }, g.gravity ? 'Toca la columna donde quieras echar tu ficha.' : 'Toca la casilla donde quieras poner tu ficha.'));
  else if (g.score) act.append(el('p', { class: 'dom-hint' }, g.score));

  const me = mySide >= 0 ? g.sides[mySide] : null;
  const right = me ? el('div', { class: 'bar-right' }, el('span', { class: 'raya-mine', html: piece(c, me) })) : undefined;
  c.screen(c.header(c.seat, right), status, wrap, act);
  document.getElementById('app')!.className = 'raya';
}

async function move(c: GameCtx, g: RayaPhoneView, at: number): Promise<void> {
  if (sending) return;
  sending = true;
  selected = null;
  c.buzz(25);
  c.rerender();
  try {
    const r = await sendRetry(c, { t: 'move', key: g.key, at });
    if (!r.ok && r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}
