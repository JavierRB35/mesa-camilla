/**
 * Damas en el móvil: el tablero girado para que tus fichas queden abajo. Tocas una ficha que
 * brille, luego la casilla adonde va (se ve el camino y las que caen) y pulsas «Mover».
 */
import type { DamasPhoneView } from '../src/remote/protocol';
import { sendRetry, type GameCtx } from './ctx';

const INK = '#2B211B';
let selFrom: number | null = null;
let selMove: number | null = null;
let selKey = '';
let sending = false;

function pieceSvg(p: number): string {
  const light = p > 0;
  const king = Math.abs(p) === 2;
  const fill = light ? '#F3E6C8' : '#5a3a26';
  const ring = light ? '#d6c39a' : '#3b2618';
  const crown = king ? `<path transform="translate(50 52) scale(1.6)" d="M-14 6 L-16 -8 L-7 -1 L0 -12 L7 -1 L16 -8 L14 6 Z" fill="#F7D046" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="55" r="42" fill="#000" opacity=".3"/><circle cx="50" cy="50" r="42" fill="${fill}" stroke="${INK}" stroke-width="5"/><circle cx="50" cy="50" r="28" fill="none" stroke="${ring}" stroke-width="5"/>${crown}</svg>`;
}

export function renderDamas(g: DamasPhoneView, c: GameCtx): void {
  const { el } = c;
  if (selKey !== g.key || !g.myTurn) {
    selFrom = null;
    selMove = null;
  }
  selKey = g.key;
  const can = g.myTurn && !c.paused && !sending;
  const flip = g.me === 1;
  const N = g.n;

  let title: string;
  let sub = g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase === 'over') {
    title = 'Fin del encuentro';
    sub = g.result;
  } else if (g.phase === 'between') title = 'Partida terminada';
  else if (g.myTurn) title = g.mustEat ? '¡Te toca comer!' : '¡Te toca!';
  else if (g.me < 0) title = 'Esta partida la miras';
  else title = `Le toca a ${g.names[g.turn]}`;
  const status = el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  const froms = new Set(g.legal.map((m) => m.from));
  const mine = selFrom !== null ? g.legal.map((m, i) => ({ m, i })).filter((x) => x.m.from === selFrom) : [];
  const chosen = selMove !== null ? g.legal[selMove] : null;
  const dests = new Map<number, number[]>();
  for (const x of mine) {
    const d = x.m.path[x.m.path.length - 1];
    dests.set(d, [...(dests.get(d) ?? []), x.i]);
  }
  const route = new Set(chosen ? chosen.path : []);
  const caps = new Set(chosen ? chosen.caps : []);
  const lastM = new Set(g.lastMove);

  const board = el('div', { class: 'damas-board', style: `--n:${N}` });
  for (let k = 0; k < N * N; k++) {
    const sq = flip ? N * N - 1 - k : k;
    const r = Math.floor(sq / N);
    const col = sq % N;
    const dark = (r + col) % 2 === 1;
    const p = g.board[sq];
    const isFrom = can && froms.has(sq);
    const isDest = can && dests.has(sq);
    const cls = ['damas-sq', dark ? 'dark' : 'light', isFrom ? 'ok' : '', selFrom === sq ? 'sel' : '', isDest ? 'dest' : '', route.has(sq) ? 'route' : '', caps.has(sq) ? 'cap' : '', lastM.has(sq) ? 'lastm' : ''].filter(Boolean).join(' ');
    const b = el('button', { type: 'button', class: cls, disabled: !(isFrom || isDest), html: p ? pieceSvg(p) : isDest ? '<i></i>' : '' });
    b.addEventListener('click', () => {
      c.buzz();
      if (isDest) {
        const list = dests.get(sq)!;
        // Si hay varios caminos al mismo sitio, cada toque enseña el siguiente.
        selMove = selMove !== null && list.includes(selMove) ? list[(list.indexOf(selMove) + 1) % list.length] : list[0];
        void c.send({ t: 'look', key: g.key, i: selMove });
      } else {
        selFrom = sq;
        selMove = null;
        void c.send({ t: 'look', key: g.key, i: -1, from: sq });
      }
      c.rerender();
    });
    board.append(b);
  }
  const wrap = el('div', { class: 'raya-wrap' }, board);

  const act = el('div', { class: 'dom-act' });
  if (can && chosen) {
    const n = chosen.caps.length;
    const go = el('button', { type: 'button', class: 'btn claim gold' }, n ? `Mover y comer ${n === 1 ? 'una' : n}` : 'Mover');
    go.addEventListener('click', () => void move(c, g, selMove!));
    act.append(go);
    if ((dests.get(chosen.path[chosen.path.length - 1]) ?? []).length > 1) act.append(el('p', { class: 'dom-hint' }, 'Hay otro camino: vuelve a tocar el destino.'));
  } else if (can) act.append(el('p', { class: 'dom-hint' }, selFrom === null ? (g.mustEat ? 'Hay que comer: toca una ficha que brille.' : 'Toca una ficha que brille.') : 'Ahora toca adónde va.'));
  else if (g.score) act.append(el('p', { class: 'dom-hint' }, g.score));

  const right = g.me >= 0 ? el('div', { class: 'bar-right' }, el('span', { class: 'raya-mine', html: pieceSvg(g.me === 0 ? 1 : -1) })) : undefined;
  c.screen(c.header(c.seat, right), status, wrap, act);
  document.getElementById('app')!.className = 'raya';
}

async function move(c: GameCtx, g: DamasPhoneView, i: number): Promise<void> {
  if (sending) return;
  sending = true;
  selFrom = null;
  selMove = null;
  c.buzz(25);
  c.rerender();
  try {
    const r = await sendRetry(c, { t: 'move', key: g.key, i });
    if (!r.ok && r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}
