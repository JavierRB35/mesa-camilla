/**
 * Cuatro en raya (y cinco) en el móvil: el móvil es el mando. Tres botones grandes (izquierda,
 * echar la ficha y derecha) y la ficha se mueve en la tele, encima del tablero. Arriba, una tira
 * pequeña dice en qué columna estás. El tres en raya, que tiene nueve casillas, se toca en el
 * propio tablero, a todo lo que da la pantalla.
 */
import type { RayaPhoneView } from '../src/remote/protocol';
import { sendRetry, type GameCtx } from './ctx';

let selected: number | null = null;
let selKey = '';
let sending = false;
let aimTimer: ReturnType<typeof setTimeout> | null = null;

function piece(c: GameCtx, side: RayaPhoneView['sides'][number], ghost = false): string {
  const inner = c.shape(side.shape, '#FFF8E7', side.dark, 100).replace('<svg ', '<svg x="24" y="24" width="52" height="52" ');
  return `<svg viewBox="0 0 100 100" aria-hidden="true"${ghost ? ' opacity=".45"' : ''}><circle cx="50" cy="53" r="44" fill="#000" opacity=".25"/><circle cx="50" cy="50" r="44" fill="${side.color}" stroke="${side.dark}" stroke-width="6"/>${inner}</svg>`;
}

const ARROW_L = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ARROW_R = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4 8 8-8 8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function renderRaya(g: RayaPhoneView, c: GameCtx): void {
  const { el } = c;
  const fresh = selKey !== g.key;
  if (fresh || !g.myTurn) selected = null;
  selKey = g.key;
  const can = g.myTurn && !c.paused && !sending;
  const mySide = g.sides.findIndex((s) => s.me);
  // Mando: al empezar tu turno, la ficha sale en la columna del medio (o la libre más cercana).
  if (g.gravity && can && selected === null && g.legal.length) {
    const mid = (g.cols - 1) / 2;
    selected = [...g.legal].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
    aim(c, g);
  }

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
  const status = el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), can && g.gravity ? el('span', {}, 'Mira la tele: mueve tu ficha y échala.') : sub ? el('span', {}, sub) : null);

  const me = mySide >= 0 ? g.sides[mySide] : null;
  const right = me ? el('div', { class: 'bar-right' }, el('span', { class: 'raya-mine', html: piece(c, me) })) : undefined;

  if (g.gravity) {
    // Tira de columnas: dónde está tu ficha y qué columnas están llenas.
    const strip = el('div', { class: 'raya-strip', style: `--cols:${g.cols}` });
    for (let m = 0; m < g.cols; m++) {
      const full = !!g.cells[m];
      strip.append(el('span', { class: `${m === selected ? 'on' : ''}${full ? ' full' : ''}`, html: m === selected && me ? piece(c, me) : '' }));
    }
    const step = (d: number) => {
      if (!can || selected === null) return;
      const order = [...g.legal].sort((a, b) => a - b);
      const i = order.indexOf(selected);
      const next = order[Math.min(order.length - 1, Math.max(0, (i < 0 ? 0 : i) + d))];
      if (next === selected) {
        c.buzz(60);
        return;
      }
      selected = next;
      c.buzz(12);
      aim(c, g);
      c.rerender();
    };
    const left = el('button', { type: 'button', class: 'btn pad', disabled: !can, 'aria-label': 'Mover a la izquierda', html: ARROW_L });
    const drop = el('button', { type: 'button', class: 'btn claim gold pad drop', disabled: !can || selected === null }, 'Echar ficha');
    const rightB = el('button', { type: 'button', class: 'btn pad', disabled: !can, 'aria-label': 'Mover a la derecha', html: ARROW_R });
    left.addEventListener('click', () => step(-1));
    rightB.addEventListener('click', () => step(1));
    drop.addEventListener('click', () => {
      if (selected !== null) void move(c, g, selected);
    });
    const pad = el('div', { class: `raya-pad${can ? '' : ' off'}` }, left, drop, rightB);
    const foot = !can && g.score ? el('p', { class: 'dom-hint' }, g.score) : null;
    c.screen(c.header(c.seat, right), status, strip, pad, foot);
    document.getElementById('app')!.className = 'raya mando';
    return;
  }

  // Tres en raya: el tablero ocupa todo lo que puede; se toca la casilla y se confirma.
  const line = new Set(g.line);
  const board = el('div', { class: 'raya-board tres', style: `--cols:${g.cols};--rows:${g.rows}` });
  for (let i = 0; i < g.cells.length; i++) {
    const v = g.cells[i];
    const playable = can && g.legal.includes(i);
    const cell = el('button', {
      type: 'button',
      class: `raya-cell${playable ? ' ok' : ''}${selected === i ? ' sel' : ''}${line.has(i) ? ' win' : ''}`,
      disabled: !playable,
      'aria-label': v ? `Ficha de ${g.sides[v - 1]?.name}` : `Casilla ${i + 1}`,
      html: v ? piece(c, g.sides[v - 1]) : i === selected && mySide >= 0 ? piece(c, g.sides[g.turn], true) : '',
    });
    cell.addEventListener('click', () => {
      c.buzz();
      selected = i;
      c.rerender();
    });
    board.append(cell);
  }
  const wrap = el('div', { class: 'raya-wrap' }, board);
  const act = el('div', { class: 'dom-act' });
  if (can && selected !== null) {
    const b = el('button', { type: 'button', class: 'btn claim gold' }, 'Poner aquí');
    b.addEventListener('click', () => void move(c, g, selected!));
    act.append(b);
  } else if (can) act.append(el('p', { class: 'dom-hint' }, 'Toca la casilla donde quieras poner tu ficha.'));
  else if (g.score) act.append(el('p', { class: 'dom-hint' }, g.score));
  c.screen(c.header(c.seat, right), status, wrap, act);
  document.getElementById('app')!.className = 'raya';
}

/** Avisa a la tele de la columna elegida (si se pulsa muy seguido, solo la última). */
function aim(c: GameCtx, g: RayaPhoneView): void {
  if (aimTimer) clearTimeout(aimTimer);
  const at = selected;
  aimTimer = setTimeout(() => {
    aimTimer = null;
    if (at !== null && at === selected && selKey === g.key) void c.send({ t: 'aim', key: g.key, at });
  }, 60);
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
