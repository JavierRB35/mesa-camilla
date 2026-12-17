/**
 * Damas en el móvil, como mando: con las flechas eliges ficha (la tele la señala), «Elegir esta»,
 * con las flechas eliges camino (la tele lo dibuja) y «Mover». Un mapa pequeño, girado para que
 * tus fichas queden abajo, ayuda a no perderse.
 */
import type { DamasPhoneView } from '../src/remote/protocol';
import { sendRetry, type GameCtx } from './ctx';
import { cycle, mapShown, mapToggle, pad } from './pad';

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

  // Mando (directriz: si se puede, el juego se ve en la tele). Primero las flechas pasan por las
  // fichas que pueden mover; «Elegir esta» y luego pasan por los caminos de esa ficha; «Mover».
  const froms = [...new Set(g.legal.map((m) => m.from))];
  if (can && froms.length && (selFrom === null || !froms.includes(selFrom))) {
    selFrom = froms[0];
    selMove = null;
    void c.send({ t: 'look', key: g.key, i: -1, from: selFrom });
  }
  const mine = selFrom !== null ? g.legal.map((m, i) => ({ m, i })).filter((x) => x.m.from === selFrom) : [];
  // Con un solo camino posible no hace falta el segundo paso.
  if (can && selMove === null && froms.length === 1 && mine.length === 1) {
    selMove = mine[0].i;
    void c.send({ t: 'look', key: g.key, i: selMove });
  }
  const chosen = selMove !== null ? g.legal[selMove] : null;
  const route = new Set(chosen ? chosen.path : []);
  const caps = new Set(chosen ? chosen.caps : []);
  const lastM = new Set(g.lastMove);

  // Mapa pequeño del tablero: lo grande está en la tele.
  const board = el('div', { class: 'damas-board mini', style: `--n:${N}` });
  for (let k = 0; k < N * N; k++) {
    const sq = flip ? N * N - 1 - k : k;
    const dark = (Math.floor(sq / N) + (sq % N)) % 2 === 1;
    const p = g.board[sq];
    const cls = ['damas-sq', dark ? 'dark' : 'light', selFrom === sq ? 'sel' : '', route.has(sq) ? 'route' : '', caps.has(sq) ? 'cap' : '', lastM.has(sq) ? 'lastm' : ''].filter(Boolean).join(' ');
    board.append(el('span', { class: cls, html: p ? pieceSvg(p) : '' }));
  }

  let ctl: HTMLElement;
  let hint: string;
  if (!can) {
    ctl = pad(c, { can: false, count: 0, onStep: () => {}, action: g.myTurn ? 'Un momento…' : 'Espera tu turno', onAction: () => {} });
    hint = g.score;
  } else if (selMove === null) {
    const k = froms.indexOf(selFrom!);
    hint = g.mustEat ? `Hay que comer. Ficha ${k + 1} de ${froms.length}: mírala en la tele.` : `Ficha ${k + 1} de ${froms.length}: mírala en la tele.`;
    ctl = pad(c, {
      can,
      count: froms.length,
      prevLabel: 'Ficha anterior',
      nextLabel: 'Ficha siguiente',
      onStep: (d) => {
        selFrom = froms[cycle(k, d, froms.length)];
        void c.send({ t: 'look', key: g.key, i: -1, from: selFrom });
        c.rerender();
      },
      action: 'Elegir esta',
      onAction: () => {
        c.buzz();
        selMove = mine[0].i;
        void c.send({ t: 'look', key: g.key, i: selMove });
        c.rerender();
      },
    });
  } else {
    const k = Math.max(0, mine.findIndex((x) => x.i === selMove));
    const n = chosen!.caps.length;
    hint = mine.length > 1 ? `Camino ${k + 1} de ${mine.length}: cámbialo con las flechas.` : 'Mira en la tele adónde va.';
    ctl = pad(c, {
      can,
      count: mine.length,
      prevLabel: 'Camino anterior',
      nextLabel: 'Camino siguiente',
      onStep: (d) => {
        selMove = mine[cycle(k, d, mine.length)].i;
        void c.send({ t: 'look', key: g.key, i: selMove });
        c.rerender();
      },
      action: n ? `Mover y comer ${n === 1 ? 'una' : n}` : 'Mover',
      onAction: () => void move(c, g, selMove!),
    });
  }
  const back =
    can && selMove !== null && froms.length > 1
      ? el('button', { type: 'button', class: 'btn sec damas-back', onclick: () => { c.buzz(); selMove = null; void c.send({ t: 'look', key: g.key, i: -1, from: selFrom }); c.rerender(); } }, 'Otra ficha')
      : null;
  const showMap = mapShown();
  const top = el('div', { class: `damas-top${showMap ? '' : ' no-map'}` }, showMap ? board : null, el('div', { class: 'damas-side' }, hint ? el('p', { class: 'dom-hint' }, hint) : null, back, mapToggle(c)));

  const right = g.me >= 0 ? el('div', { class: 'bar-right' }, el('span', { class: 'raya-mine', html: pieceSvg(g.me === 0 ? 1 : -1) })) : undefined;
  c.screen(c.header(c.seat, right), status, top, ctl);
  document.getElementById('app')!.className = 'raya mando';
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
