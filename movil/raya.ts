/**
 * Cuatro en raya (y cinco) en el móvil: el móvil es el mando. Tres botones grandes (izquierda,
 * echar la ficha y derecha) y la ficha se mueve en la tele, encima del tablero. Arriba, una tira
 * pequeña dice en qué columna estás. En el tres en raya, igual: las flechas pasan por las casillas
 * libres y un mapa pequeño las enseña.
 */
import type { RayaPhoneView } from '../src/remote/protocol';
import { sendRetry, type GameCtx } from './ctx';
import { cycle, pad } from './pad';

let selected: number | null = null;
let selKey = '';
let sending = false;
let aimTimer: ReturnType<typeof setTimeout> | null = null;

function piece(c: GameCtx, side: RayaPhoneView['sides'][number], ghost = false): string {
  const inner = c.shape(side.shape, '#FFF8E7', side.dark, 100).replace('<svg ', '<svg x="24" y="24" width="52" height="52" ');
  return `<svg viewBox="0 0 100 100" aria-hidden="true"${ghost ? ' opacity=".45"' : ''}><circle cx="50" cy="53" r="44" fill="#000" opacity=".25"/><circle cx="50" cy="50" r="44" fill="${side.color}" stroke="${side.dark}" stroke-width="6"/>${inner}</svg>`;
}


export function renderRaya(g: RayaPhoneView, c: GameCtx): void {
  const { el } = c;
  const fresh = selKey !== g.key;
  if (fresh || !g.myTurn) selected = null;
  selKey = g.key;
  const can = g.myTurn && !c.paused && !sending;
  const mySide = g.sides.findIndex((s) => s.me);
  // Mando: al empezar tu turno, la ficha sale en la columna del medio (o la libre más cercana).
  if (can && selected === null && g.legal.length) {
    if (g.gravity) {
      const mid = (g.cols - 1) / 2;
      selected = [...g.legal].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
    } else selected = g.legal.includes(4) ? 4 : g.legal[0];
    aim(c, g);
  }
  const line = new Set(g.line);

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
  const status = el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), can ? el('span', {}, g.gravity ? 'Toca una columna o desliza en el mando.' : 'Toca una casilla y pulsa «Poner ficha».') : sub ? el('span', {}, sub) : null);

  const me = mySide >= 0 ? g.sides[mySide] : null;
  const right = me ? el('div', { class: 'bar-right' }, el('span', { class: 'raya-mine', html: piece(c, me) })) : undefined;

  // Mando (directriz: si se puede, el juego se ve en la tele). Cuatro y cinco: una tira con las
  // columnas; tres en raya: un mapa pequeño de las nueve casillas. Las flechas pasan por las jugadas
  // posibles y la ficha se mueve en la tele.
  const strip = el('div', { class: `raya-strip${g.gravity ? '' : ' map'}`, style: `--cols:${g.cols}` });
  const shown = g.gravity ? g.cols : g.cells.length;
  for (let m = 0; m < shown; m++) {
    const v = g.gravity ? 0 : g.cells[m];
    const full = g.gravity ? !!g.cells[m] : false;
    const html = v ? piece(c, g.sides[v - 1]) : m === selected && me ? piece(c, me) : '';
    const pick = el('button', {
      type: 'button', disabled: !can || !g.legal.includes(m),
      'aria-label': (g.gravity ? 'Columna ' : 'Casilla ') + (m + 1),
      'aria-pressed': String(m === selected),
      class: `${m === selected ? 'on' : ''}${full ? ' full' : ''}${line.has(m) ? ' win' : ''}`, html,
    });
    pick.addEventListener('click', () => {
      if (selected === m) return;
      selected = m;
      c.buzz(12);
      aim(c, g);
      c.rerender();
    });
    strip.append(pick);
  }
  const order = [...g.legal].sort((a, b) => a - b);
  const k = selected === null ? -1 : order.indexOf(selected);
  const ctl = pad(c, {
    can: can && selected !== null,
    count: order.length,
    prevLabel: g.gravity ? 'Mover a la izquierda' : 'Casilla anterior',
    nextLabel: g.gravity ? 'Mover a la derecha' : 'Casilla siguiente',
    onStep: (d) => {
      // En cuatro en raya la ficha se para en los bordes; en tres en raya da la vuelta.
      const next = g.gravity ? order[Math.min(order.length - 1, Math.max(0, k + d))] : order[cycle(k, d, order.length)];
      if (next === selected) {
        c.buzz(60);
        return;
      }
      selected = next;
      aim(c, g);
      c.rerender();
    },
    action: g.gravity && can && selected !== null ? `Echar en ${selected + 1}` : g.gravity ? 'Echar ficha' : 'Poner ficha',
    onAction: () => {
      if (selected !== null) void move(c, g, selected);
    },
  });
  const foot = !can && g.score ? el('p', { class: 'dom-hint' }, g.score) : null;
  c.screen(c.header(c.seat, right), status, strip, ctl, foot);
  document.getElementById('app')!.className = 'raya mando';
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
