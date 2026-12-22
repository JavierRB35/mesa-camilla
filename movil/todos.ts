/**
 * Juegos nuevos de «Todos a una» en el móvil (La cuenta de la vieja…): todos a la vez sobre el
 * mismo tablero que la tele. Se toca una ficha (solo se marca aquí: no reserva nada) y luego su
 * pareja. Directriz de Javi: el tablero ocupa casi toda la pantalla y arriba va lo justo.
 */
import { stageScene } from '../src/games/sopa/escenas';
import { dibujo } from '../src/games/todos/dibujos';
import { sceneOf } from '../src/games/todos/veo';
import { fichaHtml } from '../src/games/todos/tinta';
import type { TodosPhoneView } from '../src/remote/protocol';
import { sendRetry, type GameCtx } from './ctx';

let boardKey = '';
let first: number | null = null;
let sending = false;

export function renderTodos(g: TodosPhoneView, c: GameCtx): void {
  const { el } = c;
  const key = `${g.round}:${g.tiles.join(',')}`;
  if (key !== boardKey || g.over || c.paused) first = null;
  boardKey = key;
  if (first !== null && g.taken[first]) first = null;
  const me = g.players.find((p) => p.me);

  const title = g.over ? g.result : c.paused ? 'Mesa en pausa' : g.goal;
  const sub = g.over
    ? ''
    : c.paused
      ? 'Esperad a que la tele siga.'
      : first !== null
        ? g.kind === 'oveja'
          ? `${g.tiles[first]}… ¿y su pareja?`
          : g.kind === 'entendedor'
            ? first % 2 === 0
              ? `«${g.tiles[first]}…» ¿y cómo acaba?`
              : `«…${g.tiles[first]}» ¿y cómo empieza?`
            : `${g.tiles[first]} y… ¿cuál?`
        : (g.rounds > 1 ? `Ronda ${g.round} de ${g.rounds} · ` : '') + (g.kind === 'veo' ? (g.left === 1 ? 'Queda 1 cosa' : `Quedan ${g.left} cosas`) : g.kind === 'tinta' ? (g.left === 1 ? 'Queda 1 ficha' : `Quedan ${g.left} fichas`) : g.kind === 'entendedor' ? (g.left === 1 ? 'Queda 1 refrán' : `Quedan ${g.left} refranes`) : g.left === 1 ? 'Queda 1 pareja' : `Quedan ${g.left} parejas`);
  const status = el('div', { class: 'dom-status tu-status' }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  // En vertical, un tablero apaisado se enseña girado (filas por columnas): fichas más grandes.
  const turned = window.innerHeight > window.innerWidth && g.cols > g.rows;
  const dc = turned ? g.rows : g.cols;
  const dr = turned ? g.cols : g.rows;
  const words = g.kind === 'entendedor';
  const board = el('div', { class: `tu-mgrid${words ? ' words' : ''}`, style: `--c:${dc};--r:${dr}` });
  const order = Array.from({ length: g.tiles.length }, (_, k) => (turned ? (k % dc) * g.cols + Math.floor(k / dc) : k));
  const scene = g.kind === 'veo';
  const ink = g.kind === 'tinta';
  const art = g.kind === 'oveja' || scene;
  order.forEach((i) => {
    const t = g.tiles[i];
    const o = g.taken[i];
    const pic = art ? dibujo(t, scene) : null;
    const b = el(
      'button',
      {
        type: 'button',
        class: `tu-m${art ? ' art' : ''}${words ? ` words ${i % 2 ? 'fin' : 'ini'}` : ''}${o ? ' done' : ''}${o?.mine ? ' mine' : ''}${o?.gold ? ' gold' : ''}${first === i ? ' sel' : ''}`,
        // Al pie de la letra: quien acierta no deja su color (se confundiría con las tintas).
        style: o && !ink ? `--c:${o.color}` : '',
        disabled: !!o || g.over || c.paused,
        'aria-label': t,
      },
      scene ? pic : pic ? el('span', { class: 'tu-pic' }, pic) : el('span', {}, t),
    );
    if (scene) b.classList.add('reto');
    if (ink) {
      b.classList.add('ink');
      b.replaceChildren(el('span', { class: 'tu-face' }));
      (b.firstChild as HTMLElement).innerHTML = fichaHtml(t);
      if (o?.mine) b.append(el('span', { class: 'tu-mine' }, '✓'));
    }
    b.addEventListener('click', () => tap(g, c, i));
    board.append(b);
  });

  if (scene) {
    // Los estantes de la tele, tal cual: el móvil no gira el tablero.
    board.className = 'tu-mgrid scene';
    stageScene(board, sceneOf(g.tiles), false, false, 600, g.rows);
    // El escenario reescribe el estilo de cada ficha: el color de quien la encontró va después.
    board.querySelectorAll<HTMLElement>('.tu-m').forEach((b, i) => {
      const o = g.taken[i];
      if (o) b.style.setProperty('--c', o.color);
    });
  }

  const people = el(
    'div',
    { class: 'dom-people' },
    // Los demás: tus puntos ya están arriba y así el tablero gana sitio.
    ...g.players.filter((p) => !p.me).map((p) => el('span', { class: 'dom-p', style: `--c:${p.color}` }, el('i'), `${p.name} · ${p.score}`)),
  );
  c.screen(
    c.header(c.seat, me ? el('div', { class: 'bar-right' }, el('div', { class: 'pts' }, `${me.score} ${me.score === 1 ? 'punto' : 'puntos'}`)) : undefined),
    status,
    el('div', { class: 'tu-mwrap' }, board),
    people,
  );
  document.getElementById('app')!.className = 'oca todos';
}

function tap(g: TodosPhoneView, c: GameCtx, i: number): void {
  if (sending || g.taken[i]) return;
  if (g.kind === 'veo' || g.kind === 'tinta') {
    void send(c, { t: 'claim', cells: [i], round: g.round });
    return;
  }
  if (first === null || first === i) {
    first = first === i ? null : i;
    c.buzz(15);
    c.rerender();
    return;
  }
  const cells = [first, i];
  first = null;
  void send(c, { t: 'claim', cells, round: g.round });
}

async function send(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<void> {
  sending = true;
  c.rerender();
  try {
    const r = await sendRetry(c, cmd);
    if (r.ok) {
      c.buzz(40);
      c.toast('¡Bien!', 'good');
    } else if (r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}
