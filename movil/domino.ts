/**
 * Dominó en el móvil: tus fichas, los dos extremos de la mesa y qué puedes hacer. Tocas una ficha
 * que brille y eliges por qué lado ponerla; la tele lo comprueba y la coloca. Todo cabe en la
 * pantalla sin desplazarse.
 */
import type { CommandReply, DominoPhoneMove, DominoPhoneView, SeatInfo } from '../src/remote/protocol';

type Kids = (Node | string | null | undefined | false)[];
export interface DominoCtx {
  el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: Record<string, unknown>, ...kids: Kids): HTMLElementTagNameMap[K];
  screen(...kids: Kids): void;
  header(s: SeatInfo, right?: Node): HTMLElement;
  send(cmd: Record<string, unknown> & { t: string }): Promise<CommandReply>;
  toast(text: string, kind?: 'info' | 'bad' | 'good'): void;
  buzz(ms?: number): void;
  seat: SeatInfo;
  paused: boolean;
  rerender(): void;
}

const INK = '#2B211B';
const PIPS: Record<number, [number, number][]> = {
  0: [],
  1: [[0.5, 0.5]],
  2: [[0.25, 0.25], [0.75, 0.75]],
  3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
  4: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]],
  5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
  6: [[0.25, 0.2], [0.75, 0.2], [0.25, 0.5], [0.75, 0.5], [0.25, 0.8], [0.75, 0.8]],
  7: [[0.25, 0.2], [0.75, 0.2], [0.25, 0.5], [0.5, 0.5], [0.75, 0.5], [0.25, 0.8], [0.75, 0.8]],
  8: [[0.2, 0.2], [0.5, 0.2], [0.8, 0.2], [0.2, 0.5], [0.8, 0.5], [0.2, 0.8], [0.5, 0.8], [0.8, 0.8]],
  9: [[0.2, 0.2], [0.5, 0.2], [0.8, 0.2], [0.2, 0.5], [0.5, 0.5], [0.8, 0.5], [0.2, 0.8], [0.5, 0.8], [0.8, 0.8]],
};

/** Ficha de hueso en SVG: `a` arriba (o a la izquierda si es horizontal). */
export function tileSvg(a: number, b: number, horizontal = false): string {
  const w = horizontal ? 100 : 50;
  const hh = horizontal ? 50 : 100;
  const s = 44;
  const half = (v: number, x: number, y: number) => PIPS[v].map(([px, py]) => `<circle cx="${x + px * s}" cy="${y + py * s}" r="${s * 0.1}" fill="${INK}"/>`).join('');
  const mid = horizontal ? `<path d="M50 8 V42" stroke="${INK}" stroke-width="2"/>` : `<path d="M8 50 H42" stroke="${INK}" stroke-width="2"/>`;
  const pips = horizontal ? half(a, 3, 3) + half(b, 53, 3) : half(a, 3, 3) + half(b, 3, 53);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hh}" preserveAspectRatio="xMidYMid meet"><defs><linearGradient id="iv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf4"/><stop offset=".6" stop-color="#f6ead0"/><stop offset="1" stop-color="#e3c99c"/></linearGradient></defs><rect x="1.5" y="2.5" width="${w - 3}" height="${hh - 3}" rx="7" fill="#8a5a30"/><rect x="1.5" y="1" width="${w - 3}" height="${hh - 3}" rx="7" fill="url(#iv)" stroke="${INK}" stroke-width="2"/>${mid}${pips}<circle cx="${w / 2}" cy="${hh / 2}" r="2.6" fill="#e2ad48" stroke="${INK}" stroke-width=".8"/></svg>`;
}

const A = (t: number) => Math.floor(t / 10);
const B = (t: number) => t % 10;

let selected: number | null = null;
let selKey = '';
let sending = false;

export function renderDomino(g: DominoPhoneView, c: DominoCtx): void {
  const { el } = c;
  if (selKey !== g.key || !g.myTurn) selected = null;
  selKey = g.key;
  const can = g.myTurn && !c.paused && !sending;
  const playsFor = (t: number) => g.legal.filter((m): m is Extract<DominoPhoneMove, { t: 'play' }> => m.t === 'play' && m.tile === t);

  const mine = g.scores.find((s) => s.mine);
  const pts = el('div', { class: 'pts' }, `${mine?.points ?? 0} de ${g.meta}`);

  // Estado: de quién es el turno, en grande.
  let title: string;
  let sub = g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase === 'over') {
    title = 'Fin de la partida';
    sub = g.result;
  } else if (g.phase === 'hand') {
    title = 'Mano terminada';
    sub = `${g.result} La tele reparte la siguiente.`;
  } else if (g.myTurn) title = '¡Te toca!';
  else title = `Le toca a ${g.turnName}`;
  const status = el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  // La mesa: las dos puntas abiertas.
  let table: HTMLElement;
  if (g.ends && g.endTiles) {
    const [l, r] = g.endTiles;
    const end = (side: string, n: number, t: [number, number]) => el('div', { class: 'dom-end' }, el('span', { class: 'dom-end-lbl' }, side), el('span', { class: 'dom-end-tile', html: tileSvg(t[0], t[1], true) }), el('span', { class: 'dom-end-n', 'aria-label': `${side}: ${n}` }, String(n)));
    table = el('div', { class: 'dom-table' }, end('Izquierda', g.ends[0], l), el('div', { class: 'dom-mid' }, `${g.onTable} en mesa`, g.pool ? el('br') : null, g.pool ? `Pozo: ${g.pool}` : null), end('Derecha', g.ends[1], r));
  } else table = el('div', { class: 'dom-table empty' }, g.phase === 'play' ? (g.myTurn ? 'Mesa vacía: sales tú' : 'Mesa vacía') : '');

  // La mano: rejilla que se ajusta al número de fichas.
  const n = g.hand.length;
  const cols = n <= 4 ? n || 1 : n <= 8 ? 4 : n <= 10 ? 5 : n <= 12 ? 6 : 7;
  const rows = Math.max(1, Math.ceil(n / cols));
  const hand = el('div', { class: 'dom-hand', style: `--cols:${cols};--rows:${rows}` });
  for (const t of g.hand) {
    const plays = playsFor(t);
    const ok = can && plays.length > 0;
    const b = el('button', { type: 'button', class: `dom-tile${ok ? ' ok' : ''}${g.myTurn && !ok ? ' dim' : ''}${selected === t ? ' sel' : ''}`, disabled: !ok, 'aria-label': `${A(t)} y ${B(t)}${ok ? ', se puede poner' : ''}`, html: tileSvg(A(t), B(t)) });
    b.addEventListener('click', () => {
      c.buzz();
      // Si solo cabe por un lado, se pone directamente al tocarla una segunda vez.
      selected = selected === t ? null : t;
      c.rerender();
    });
    hand.append(b);
  }

  // Lo que se puede hacer ahora.
  const act = el('div', { class: 'dom-act' });
  if (can) {
    const only = g.legal[0];
    if (only?.t === 'draw') act.append(btn(el, 'Robar del pozo', 'claim gold', () => void move(c, g, { t: 'draw' })));
    else if (only?.t === 'pass') act.append(btn(el, 'Paso', 'claim gold', () => void move(c, g, { t: 'pass' })));
    else if (selected !== null) {
      const plays = playsFor(selected);
      const e = g.ends;
      if (!e) act.append(btn(el, `Salir con el ${A(selected)}-${B(selected)}`, 'claim gold', () => void move(c, g, plays[0])));
      else
        for (const m of plays) act.append(btn(el, m.end === 'L' ? `◀ Izquierda (${e[0]})` : `Derecha (${e[1]}) ▶`, 'claim gold', () => void move(c, g, m)));
      act.append(btn(el, 'Otra ficha', 'sec', () => { selected = null; c.rerender(); }));
    } else act.append(el('p', { class: 'dom-hint' }, 'Toca una de las fichas que brillan.'));
  } else if (g.phase === 'play' && !c.paused) act.append(el('p', { class: 'dom-hint' }, sending ? 'Colocando…' : 'Mira tus fichas mientras juegan los demás.'));

  const people = el(
    'div',
    { class: 'dom-people' },
    ...g.players.map((p) => el('span', { class: `dom-p${p.turn ? ' turn' : ''}${p.me ? ' me' : ''}`, style: `--c:${p.color}` }, el('i'), `${p.me ? 'Tú' : p.name} · ${p.tiles}`)),
  );

  c.screen(c.header(c.seat, el('div', { class: 'bar-right' }, pts)), status, table, hand, act, people);
  document.getElementById('app')!.className = 'domino';
}

function btn(el: DominoCtx['el'], label: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', { type: 'button', class: `btn ${cls}` }, label);
  b.addEventListener('click', onClick);
  return b;
}

async function move(c: DominoCtx, g: DominoPhoneView, m: DominoPhoneMove): Promise<void> {
  if (sending) return;
  sending = true;
  selected = null;
  c.buzz(25);
  c.rerender();
  try {
    let r = await c.send({ t: 'move', key: g.key, move: m });
    // La tele aún estaba colocando la jugada anterior: se reintenta un par de veces.
    for (let i = 0; i < 3 && !r.ok && r.retry; i++) {
      await new Promise((res) => setTimeout(res, 700));
      r = await c.send({ t: 'move', key: g.key, move: m });
    }
    if (r.msg) c.toast(r.msg, r.ok ? 'good' : 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}
