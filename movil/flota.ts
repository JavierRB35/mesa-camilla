/**
 * Hundir la flota en el móvil. Antes de empezar, cada uno coloca su flota: se toca una casilla
 * para poner el barco que toca (de mayor a menor), «Girar» cambia entre tumbado y de pie, tocar un
 * barco puesto lo quita, y «Al azar» la pone entera. En la partida, las aguas del otro para elegir
 * dónde disparar y, cuando dispara el otro, tu flota con lo que te llega.
 */
import type { FlotaPhoneView } from '../src/remote/protocol';
import { cellName, COLS, FLEET, fits, randomFleet, rng, shipCells, SIZE } from '../src/games/flota/rules';
import { sendRetry, type GameCtx } from './ctx';

let ships: number[][] = [];
let vertical = false;
let sel: number | null = null;
let selKey = '';
let view: 'auto' | 'mine' | 'theirs' = 'auto';
let lastTurn: boolean | null = null;
let sending = false;

/** Tamaños que faltan por poner, de mayor a menor. */
function missing(): number[] {
  const left = [...FLEET];
  for (const s of ships) left.splice(left.indexOf(s.length), 1);
  return left;
}

function board(c: GameCtx, opt: { ships: number[][]; shots: [number, string][]; pick?: (cell: number) => void; sel?: number | null; ghost?: number[] | null; small?: boolean }): HTMLElement {
  const { el } = c;
  const shipAt = new Map<number, boolean>();
  for (const s of opt.ships) for (const x of s) shipAt.set(x, true);
  const shot = new Map(opt.shots);
  const kids: HTMLElement[] = [el('span', { class: 'fl-l' })];
  for (let k = 0; k < SIZE; k++) kids.push(el('span', { class: 'fl-l' }, COLS[k]));
  for (let r = 0; r < SIZE; r++) {
    kids.push(el('span', { class: 'fl-l' }, String(r + 1)));
    for (let k = 0; k < SIZE; k++) {
      const i = r * SIZE + k;
      const res = shot.get(i);
      const cls = `fl-c${shipAt.get(i) ? ' ship' : ''}${res ? ` ${res}` : ''}${opt.sel === i ? ' sel' : ''}${opt.ghost?.includes(i) ? ' ghost' : ''}`;
      const mark = res === 'agua' ? el('i', { class: 'dot' }) : res ? el('i', { class: 'x' }) : null;
      if (opt.pick) {
        const b = el('button', { type: 'button', class: cls, 'aria-label': cellName(i) }, mark);
        b.addEventListener('click', () => opt.pick!(i));
        kids.push(b);
      } else kids.push(el('span', { class: cls }, mark));
    }
  }
  return el('div', { class: `fl-m${opt.small ? ' small' : ''}` }, ...kids);
}

export function renderFlota(g: FlotaPhoneView, c: GameCtx): void {
  const { el } = c;
  const can = !c.paused && !sending;
  const parts: HTMLElement[] = [];
  let title = '';
  let sub = g.last;
  if (selKey !== g.key) {
    selKey = g.key;
    if (sel !== null && g.fired.some(([x]) => x === sel)) sel = null;
  }
  if (lastTurn !== g.myTurn) {
    lastTurn = g.myTurn;
    view = 'auto';
  }

  if (g.phase === 'place' && !g.ready) {
    const next = missing()[0];
    title = next ? `Coloca un barco de ${next}` : '¡Flota lista!';
    sub = next ? `Toca la casilla donde empieza. ${vertical ? 'De pie (hacia abajo).' : 'Tumbado (hacia la derecha).'} Toca un barco para quitarlo.` : 'Pulsa «Ya está» para empezar.';
    parts.push(el('div', { class: 'dom-status mine' }, el('strong', {}, title), el('span', {}, sub)));
    parts.push(
      board(c, {
        ships,
        shots: [],
        pick: (cell) => {
          const hit = ships.findIndex((s) => s.includes(cell));
          if (hit >= 0) {
            ships.splice(hit, 1);
            c.buzz(15);
            c.rerender();
            return;
          }
          if (!next) return;
          const cells = shipCells(cell, next, vertical);
          if (!cells) return c.toast('Ahí no cabe: se sale de la rejilla.', 'bad');
          if (!fits(ships, cells, g.touch)) return c.toast(g.touch ? 'Ahí ya hay otro barco.' : 'Los barcos no se pueden tocar, ni en diagonal.', 'bad');
          ships.push(cells);
          c.buzz(20);
          c.rerender();
        },
      }),
    );
    const turn = el('button', { type: 'button', class: 'btn sec fl-b' }, vertical ? 'Tumbar' : 'Poner de pie');
    turn.addEventListener('click', () => {
      vertical = !vertical;
      c.rerender();
    });
    const rand = el('button', { type: 'button', class: 'btn sec fl-b' }, 'Al azar');
    rand.addEventListener('click', () => {
      ships = randomFleet(rng((Date.now() ^ (Math.random() * 1e9)) >>> 0), g.touch);
      c.buzz(20);
      c.rerender();
    });
    const clear = el('button', { type: 'button', class: 'btn sec fl-b', disabled: !ships.length }, 'Borrar');
    clear.addEventListener('click', () => {
      ships = [];
      c.rerender();
    });
    parts.push(el('div', { class: 'fl-row' }, turn, rand, clear));
    const done = el('button', { type: 'button', class: 'btn claim gold fl-go', disabled: !can || missing().length > 0 }, 'Ya está');
    done.addEventListener('click', () => void act(c, { t: 'fleet', ships }));
    parts.push(done);
  } else if (g.phase === 'place') {
    parts.push(el('div', { class: 'dom-status' }, el('strong', {}, g.rivalReady ? '¡A jugar!' : `Esperando a ${g.rivalName}`), el('span', {}, 'Esta es tu flota.')));
    parts.push(board(c, { ships: g.myShips, shots: [] }));
    const back = el('button', { type: 'button', class: 'btn sec fl-go', disabled: !can }, 'Cambiar mi flota');
    back.addEventListener('click', () => {
      ships = g.myShips.map((s) => [...s]);
      void act(c, { t: 'unready' });
    });
    parts.push(back);
  } else {
    const over = g.phase === 'over';
    const showTheirs = view === 'theirs' || (view === 'auto' && (g.myTurn || over));
    if (over) {
      title = g.result;
      sub = 'Así estaban las flotas.';
    } else if (g.myTurn) {
      title = '¡Te toca! Elige dónde disparar';
      sub = sel !== null ? `Apuntando a ${cellName(sel)}.` : g.last;
    } else title = `Dispara ${g.turnName}`;
    parts.push(el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null));
    const tabs = el('div', { class: 'fl-tabs' });
    const t1 = el('button', { type: 'button', class: `fl-tab${showTheirs ? ' on' : ''}` }, `Aguas de ${g.rivalName}`);
    const t2 = el('button', { type: 'button', class: `fl-tab${!showTheirs ? ' on' : ''}` }, 'Mi flota');
    t1.addEventListener('click', () => {
      view = 'theirs';
      c.rerender();
    });
    t2.addEventListener('click', () => {
      view = 'mine';
      c.rerender();
    });
    tabs.append(t1, t2);
    parts.push(tabs);
    if (showTheirs)
      parts.push(
        board(c, {
          ships: g.rivalShips,
          shots: g.fired,
          sel: g.myTurn ? sel : null,
          pick: g.myTurn
            ? (cell) => {
                if (g.fired.some(([x]) => x === cell)) return c.toast(`Ya disparaste a ${cellName(cell)}.`, 'bad');
                sel = cell;
                c.buzz(15);
                c.rerender();
              }
            : undefined,
        }),
      );
    else parts.push(board(c, { ships: g.myShips, shots: g.received }));
    parts.push(el('div', { class: 'fl-left-m' }, el('span', {}, `Te quedan ${g.leftMe.length} barcos`), el('span', {}, `A ${g.rivalName}: ${g.leftRival.length}`)));
    if (g.myTurn && showTheirs) {
      const b = el('button', { type: 'button', class: 'btn claim gold fl-go', disabled: !can || sel === null }, sel === null ? 'Toca una casilla' : `Disparar a ${cellName(sel)}`);
      b.addEventListener('click', () => {
        const target = sel;
        sel = null;
        if (target !== null) void act(c, { t: 'fire', key: g.key, cell: target });
      });
      parts.push(b);
    }
  }
  if (g.phase !== 'place') ships = [];
  c.screen(c.header(c.seat), ...parts);
  document.getElementById('app')!.className = 'oca flota';
}

async function act(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<void> {
  if (sending) return;
  sending = true;
  c.buzz(30);
  c.rerender();
  try {
    const r = await sendRetry(c, cmd);
    if (!r.ok && r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}
