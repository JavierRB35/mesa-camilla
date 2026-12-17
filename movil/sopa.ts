/**
 * Sopa de letras en el móvil: todos a la vez. Se arrastra el dedo de la primera a la última letra
 * (o se toca la primera y luego la última). En vertical, si la sopa es más ancha que alta, se
 * enseña girada para que las letras sean más grandes: las palabras siguen en línea recta.
 */
import type { SopaPhoneView } from '../src/remote/protocol';
import type { GameCtx } from './ctx';

let dragging = false;
let tapStart: number | null = null;
let sending = false;

export function renderSopa(g: SopaPhoneView, c: GameCtx): void {
  if (dragging) return;
  const { el } = c;
  const portrait = window.innerHeight > window.innerWidth;
  const turned = portrait && g.cols > g.rows;
  const dc = turned ? g.rows : g.cols;
  const dr = turned ? g.cols : g.rows;
  /** Casilla de la sopa que se ve en la fila r, columna k de la pantalla. */
  const at = (r: number, k: number) => (turned ? k * g.cols + r : r * g.cols + k);
  const pos = (i: number) => (turned ? { r: i % g.cols, k: Math.floor(i / g.cols) } : { r: Math.floor(i / g.cols), k: i % g.cols });
  const me = g.players.find((p) => p.me);
  const left = g.words.filter((w) => !w.cells).length;

  const status = el('div', { class: 'dom-status' }, el('strong', {}, g.over ? g.result : c.paused ? 'Mesa en pausa' : left === 1 ? "Queda 1 palabra" : `Quedan ${left} palabras`), el('span', {}, g.over ? '' : c.paused ? 'Esperad a que la tele siga.' : g.last || 'Arrastra el dedo de la primera a la última letra.'));

  // Rejilla y marcas de lo encontrado.
  const board = el('div', { class: 'sopa-board', style: `--c:${dc};--r:${dr}` });
  const cells: HTMLElement[] = [];
  for (let r = 0; r < dr; r++)
    for (let k = 0; k < dc; k++) {
      const i = at(r, k);
      const d = el('div', { class: `sopa-c${tapStart === i ? ' sel' : ''}`, 'data-i': String(i) }, g.grid[i]);
      cells.push(d);
      board.append(d);
    }
  const svgLines = g.words
    .filter((w) => w.cells)
    .map((w) => {
      const a = pos(w.cells![0]);
      const b = pos(w.cells![w.cells!.length - 1]);
      return `<line x1="${a.k * 10 + 5}" y1="${a.r * 10 + 5}" x2="${b.k * 10 + 5}" y2="${b.r * 10 + 5}" stroke="${w.color}" stroke-opacity=".5" stroke-width="8" stroke-linecap="round"/>`;
    })
    .join('');
  const live = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  live.setAttribute('stroke', '#F7D046');
  live.setAttribute('stroke-opacity', '.75');
  live.setAttribute('stroke-width', '8');
  live.setAttribute('stroke-linecap', 'round');
  const marks = el('div', { class: 'sopa-ov', html: `<svg viewBox="0 0 ${dc * 10} ${dr * 10}" preserveAspectRatio="none">${svgLines}</svg>` });
  marks.querySelector('svg')!.append(live);
  const wrap = el('div', { class: 'sopa-wrap' }, el('div', { class: 'sopa-frame', style: `--c:${dc};--r:${dr}` }, board, marks));

  // Arrastrar: la línea se ajusta a horizontal, vertical o diagonal.
  const cellAt = (x: number, y: number): number | null => {
    const rc = board.getBoundingClientRect();
    const k = Math.floor(((x - rc.left) / rc.width) * dc);
    const r = Math.floor(((y - rc.top) / rc.height) * dr);
    if (k < 0 || r < 0 || k >= dc || r >= dr) return null;
    return r * dc + k;
  };
  let start: number | null = null;
  let end: number | null = null;
  const snap = (d0: number, d1: number): number | null => {
    const r0 = Math.floor(d0 / dc);
    const k0 = d0 % dc;
    const r1 = Math.floor(d1 / dc);
    const k1 = d1 % dc;
    const dy = r1 - r0;
    const dx = k1 - k0;
    if (dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy)) return d1;
    // Fuera de línea: se lleva a la dirección más cercana.
    const n = Math.max(Math.abs(dx), Math.abs(dy));
    const ang = Math.atan2(dy, dx);
    const step = Math.round(ang / (Math.PI / 4)) * (Math.PI / 4);
    const sx = Math.round(Math.cos(step));
    const sy = Math.round(Math.sin(step));
    const rr = r0 + sy * n;
    const kk = k0 + sx * n;
    if (rr < 0 || kk < 0 || rr >= dr || kk >= dc) return null;
    return rr * dc + kk;
  };
  const draw = () => {
    if (start === null || end === null) {
      live.setAttribute('x1', '0');
      live.setAttribute('x2', '0');
      live.setAttribute('y1', '0');
      live.setAttribute('y2', '0');
      live.setAttribute('stroke-width', '0');
      return;
    }
    live.setAttribute('stroke-width', '8');
    live.setAttribute('x1', String((start % dc) * 10 + 5));
    live.setAttribute('y1', String(Math.floor(start / dc) * 10 + 5));
    live.setAttribute('x2', String((end % dc) * 10 + 5));
    live.setAttribute('y2', String(Math.floor(end / dc) * 10 + 5));
  };
  draw();
  const toGrid = (d: number) => at(Math.floor(d / dc), d % dc);
  if (!g.over && !c.paused) {
    board.addEventListener('pointerdown', (e) => {
      const d = cellAt(e.clientX, e.clientY);
      if (d === null) return;
      e.preventDefault();
      board.setPointerCapture(e.pointerId);
      dragging = true;
      start = d;
      end = d;
      draw();
    });
    board.addEventListener('pointermove', (e) => {
      if (!dragging || start === null) return;
      const d = cellAt(e.clientX, e.clientY);
      if (d === null) return;
      const s = snap(start, d);
      if (s !== null && s !== end) {
        end = s;
        draw();
      }
    });
    const up = () => {
      if (!dragging) return;
      dragging = false;
      const a = start;
      const b = end;
      start = end = null;
      draw();
      if (a === null || b === null) return;
      if (a === b) {
        // Toque: primera letra, y al siguiente toque, la última.
        const gi = toGrid(a);
        if (tapStart === null) {
          tapStart = gi;
          c.buzz(10);
          c.rerender();
          return;
        }
        const first = tapStart;
        tapStart = null;
        if (first === gi) {
          c.rerender();
          return;
        }
        void send(c, first, gi);
        return;
      }
      tapStart = null;
      void send(c, toGrid(a), toGrid(b));
    };
    board.addEventListener('pointerup', up);
    board.addEventListener('pointercancel', up);
  }

  const words = el('div', { class: 'sopa-list' }, ...g.words.map((w) => el('span', { class: w.cells ? `got${w.mine ? ' mine' : ''}` : '', style: w.color ? `--c:${w.color}` : '' }, w.w)));
  const people = el('div', { class: 'dom-people' }, ...g.players.map((p) => el('span', { class: 'dom-p', style: `--c:${p.color}` }, el('i'), `${p.me ? 'Tú' : p.name} · ${p.found}`)));
  c.screen(c.header(c.seat, me ? el('div', { class: 'bar-right' }, el('div', { class: 'pts' }, `${me.found} ${me.found === 1 ? 'palabra' : 'palabras'}`)) : undefined), status, wrap, words, people);
  document.getElementById('app')!.className = 'sopa';
}

async function send(c: GameCtx, a: number, b: number): Promise<void> {
  if (sending) return;
  sending = true;
  try {
    const r = await c.send({ t: 'claim', a, b });
    if (r.ok) {
      c.buzz(40);
      c.toast(`¡${String(r.word ?? '')}!`, 'good');
    } else if (r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}
