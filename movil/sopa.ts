import { stageScene } from '../src/games/sopa/escenas';
import { decorate } from '../src/games/sopa/arte';
/**
 * Sopa de letras en el móvil: todos a la vez. Se arrastra el dedo de la primera a la última letra
 * (o se toca la primera y luego la última). En vertical, si la sopa es más ancha que alta, se
 * enseña girada para que las letras sean más grandes: las palabras siguen en línea recta.
 */
import type { SopaPhoneView } from '../src/remote/protocol';
import type { GameCtx } from './ctx';
import { trazo } from './gestos';

/** Una línea corta: el sitio es para el tablero. La explicación entera sale en la tele y en «Cómo jugar». */
const PISTA = { partidas: 'Une las dos mitades', mercado: 'Toca lo de la lista', diferencias: 'Toca lo que cambia' } as const;

let active: HTMLElement | null = null;
let gridKey = '';
let tapStart: number | null = null;
let sending = false;
let zoom: { x: number; y: number } | null = null;

export function renderSopa(g: SopaPhoneView, c: GameCtx): void {
  const key = g.cols + ':' + g.grid.join('');
  if (active?.isConnected && key === gridKey && !g.over && !c.paused) return;
  active = null;
  if (key !== gridKey || g.over || c.paused) tapStart = null;
  if (key !== gridKey || g.over) zoom = null;
  gridKey = key;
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

  const status = el(
    'div',
    { class: 'dom-status' },
    el('strong', {}, g.over ? g.result : c.paused ? 'Mesa en pausa' : left === 1 ? 'Queda 1 palabra' : `Quedan ${left} palabras`),
    el('span', {}, g.over ? '' : c.paused ? 'Esperad a que la tele siga.' : g.last || 'Arrastra o toca la primera y la última letra.'),
  );

  // Rejilla y marcas de lo encontrado.
  const board = el('div', { class: 'sopa-board', style: `--c:${dc};--r:${dr}` });

  for (let r = 0; r < dr; r++)
    for (let k = 0; k < dc; k++) {
      const i = at(r, k);
      const d = el('div', { class: `sopa-c${tapStart === i ? ' sel' : ''}`, 'data-i': String(i) }, g.grid[i]);
      board.append(d);
    }
  if (g.mode) {
    const mode = g.mode;
    board.classList.add(mode);
    const used = new Set<number>();
    for (const w of g.words) w.cells?.forEach((i) => used.add(i));
    if (tapStart !== null && used.has(tapStart)) tapStart = null;
    status.querySelector('strong')!.textContent = g.over ? g.result : c.paused ? 'En pausa' : left === 1 ? 'Falta 1' : `Faltan ${left}`;
    status.classList.add('corta');
    status.querySelector('span')!.textContent = g.over || c.paused ? '' : mode === 'partidas' && tapStart !== null ? `${g.grid[tapStart]}… ¿y qué más?` : PISTA[mode];
    board.querySelectorAll<HTMLElement>('.sopa-c').forEach((cell) => {
      const i = Number(cell.dataset.i);
      decorate(cell, g.grid[i], i, mode);
      if (used.has(i)) cell.classList.add('done');
      if (g.over || c.paused || used.has(i)) return;
      cell.onclick = () => {
        if (sending) return;
        const a = tapStart;
        if (mode === 'partidas' && (a === null || a === i || used.has(a))) {
          tapStart = a === i ? null : i;
          c.rerender();
          return;
        }
        tapStart = null;
        void send(c, mode === 'partidas' ? a! : i, i);
      };
    });
  }
  if (g.mode === 'mercado' || g.mode === 'diferencias') {
    // Conserva exactamente la disposición de la tele al apilar los dos dibujos.
    if (turned) board.replaceChildren(...Array.from(board.children).sort((a,b)=>Number(a.getAttribute('data-i'))-Number(b.getAttribute('data-i'))));
    stageScene(board,g.scene ?? 'plaza',g.mode==='diferencias',turned);
  }
  const svgLines = g.words
    .filter((w) => !g.mode && w.cells)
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
  const wrap = el('div', { class: 'sopa-wrap' }, el('div', { class: 'sopa-frame', style: `--c:${dc};--r:${dr}` }, board, marks));

  // Arrastrar: la línea se ajusta a horizontal, vertical o diagonal.
  const toGrid = (d: number) => at(Math.floor(d / dc), d % dc);
  const toScreen = (i: number) => pos(i).r * dc + pos(i).k;
  const hint = status.querySelector('span')!;
  const cellAt = (e: PointerEvent) => {
    const rc = board.getBoundingClientRect();
    const k = Math.max(0, Math.min(dc - 1, Math.floor(((e.clientX - rc.left) / rc.width) * dc)));
    const r = Math.max(0, Math.min(dr - 1, Math.floor(((e.clientY - rc.top) / rc.height) * dr)));
    return r * dc + k;
  };
  let pointer: number | null = null;
  let x = 0,
    y = 0,
    start = 0;
  let path: number[] = [];
  const preview = (a: number, b: number) => {
    if (path[0] === a && path[path.length - 1] === b) return;
    path = trazo(a, b, dc, dr);
    // Hasta que se marca algo no hay línea: sin coordenadas se veía un punto amarillo en la esquina.
    if (!live.isConnected) marks.querySelector('svg')!.append(live);
    const end = path[path.length - 1];
    live.setAttribute('x1', String((a % dc) * 10 + 5));
    live.setAttribute('y1', String(Math.floor(a / dc) * 10 + 5));
    live.setAttribute('x2', String((end % dc) * 10 + 5));
    live.setAttribute('y2', String(Math.floor(end / dc) * 10 + 5));
    hint.textContent = path.map((d) => g.grid[toGrid(d)]).join('') + (path.length === 1 ? ' · Toca la última letra' : ' · ' + path.length);
    hint.className = 'sopa-preview';
  };
  if (!g.mode && tapStart !== null) preview(toScreen(tapStart), toScreen(tapStart));
  if (!g.mode && !g.over && !c.paused) {
    const update = (e: PointerEvent) => {
      const tap = Math.hypot(e.clientX - x, e.clientY - y) < 9;
      const d = tap ? start : cellAt(e);
      if (tapStart !== null && d === start) preview(toScreen(tapStart), start);
      else preview(start, d);
    };
    board.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || pointer !== null || e.button !== 0 || sending) return;
      e.preventDefault();
      board.setPointerCapture(e.pointerId);
      active = board;
      pointer = e.pointerId;
      x = e.clientX;
      y = e.clientY;
      // El texto de la vista previa no debe desplazar el tablero bajo el dedo.
      status.style.height = status.getBoundingClientRect().height + 'px';
      start = cellAt(e);
      update(e);
    });
    board.addEventListener('pointermove', (e) => {
      if (active === board && pointer === e.pointerId) update(e);
    });
    const cancel = (e: PointerEvent) => {
      if (active !== board || pointer !== e.pointerId) return;
      active = pointer = tapStart = null;
      c.rerender();
    };
    board.addEventListener('pointercancel', cancel);
    board.addEventListener('lostpointercapture', cancel);
    board.addEventListener('pointerup', (e) => {
      if (active !== board || pointer !== e.pointerId) return;
      update(e);
      active = pointer = null;
      const a = toGrid(path[0]),
        b = toGrid(path[path.length - 1]);
      if (a === b) {
        tapStart = tapStart === a ? null : a;
        c.buzz(10);
        c.rerender();
        return;
      }
      tapStart = null;
      void send(c, a, b, g.round);
    });
  }

  const words = el(
    'div',
    { class: 'sopa-list' },
    ...g.words.map((w) => el('span', { class: w.cells ? `got${w.mine ? ' mine' : ''}` : '', style: w.color ? `--c:${w.color}` : '' }, w.w)),
  );
  const people = el(
    'div',
    { class: 'dom-people' },
    ...g.players.map((p) => el('span', { class: 'dom-p', style: `--c:${p.color}` }, el('i'), `${p.me ? 'Tú' : p.name} · ${p.score}`)),
  );
  if (!g.over && (g.mode === 'mercado' || g.mode === 'diferencias')) {
    const toggle = el('button', { class: 'zoom-scene', type: 'button' }, zoom ? 'Ajustar' : 'Ampliar');
    toggle.onclick = () => {
      zoom = zoom ? null : { x: 0, y: 0 };
      c.rerender();
    };
    status.append(toggle);
    if (zoom) {
      wrap.classList.add('ampliada');
      wrap.onscroll = () => {
        if (wrap.isConnected && zoom) zoom = { x: wrap.scrollLeft, y: wrap.scrollTop };
      };
    }
  }
  c.screen(
    c.header(c.seat, me ? el('div', { class: 'bar-right' }, el('div', { class: 'pts' }, `${me.score} ${me.score === 1 ? 'punto' : 'puntos'}`)) : undefined),
    status,
    wrap,
    g.mode === 'diferencias' ? null : words,
    people,
  );
  document.getElementById('app')!.className = 'sopa';
  if (zoom) wrap.scrollTo(zoom.x, zoom.y);
}

async function send(c: GameCtx, a: number, b: number, round?: number): Promise<void> {
  if (sending) return;
  sending = true;
  try {
    const r = await c.send({ t: 'claim', a, b, round });
    if (r.ok) {
      c.buzz(40);
      c.toast(`¡${String(r.word ?? '')}!`, 'good');
    } else if (r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}
