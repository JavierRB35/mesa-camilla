/**
 * Juegos nuevos de «Todos a una» en el móvil (La cuenta de la vieja…): todos a la vez sobre el
 * mismo tablero que la tele. Se toca una ficha (solo se marca aquí: no reserva nada) y luego su
 * pareja. Directriz de Javi: el tablero ocupa casi toda la pantalla y arriba va lo justo.
 */
import { stageScene } from '../src/games/sopa/escenas';
import { dibujo } from '../src/games/todos/dibujos';
import { sceneOf } from '../src/games/todos/veo';
import { fichaHtml, sampleHtml } from '../src/games/todos/tinta';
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

  const looking = g.phase === 'mira' && !g.over && !c.paused;
  const title = g.over ? g.result : c.paused ? 'Mesa en pausa' : g.goal;
  const sub = g.over
    ? ''
    : c.paused
      ? 'Esperad a que la tele siga.'
      : looking
        ? g.ready
          ? `Esperando a los demás · ${g.readyCount ?? 0} de ${g.readyNeed ?? 0}`
          : 'Sin prisa: no hay reloj'
      : first !== null
        ? g.kind === 'oveja'
          ? `${g.tiles[first]}… ¿y su pareja?`
          : g.kind === 'entendedor'
            ? first % 2 === 0
              ? `«${g.tiles[first]}…» ¿y cómo acaba?`
              : `«…${g.tiles[first]}» ¿y cómo empieza?`
            : `${g.tiles[first]} y… ¿cuál?`
        : (g.rounds > 1 ? `Ronda ${g.round} de ${g.rounds} · ` : '') + (g.kind === 'veo' ? (g.left === 1 ? 'Queda 1 cosa' : `Quedan ${g.left} cosas`) : g.kind === 'tinta' ? (g.left === 1 ? 'Queda 1 ficha' : `Quedan ${g.left} fichas`) : g.kind === 'intruso' ? (g.left === 1 ? 'Queda 1 fila' : `Quedan ${g.left} filas`) : g.kind === 'cambio' ? (g.left === 1 ? 'Queda 1 cambio' : `Quedan ${g.left} cambios`) : g.kind === 'entendedor' ? (g.left === 1 ? 'Queda 1 refrán' : `Quedan ${g.left} refranes`) : g.left === 1 ? 'Queda 1 pareja' : `Quedan ${g.left} parejas`);
  const status = el('div', { class: 'dom-status tu-status' }, el('strong', {}, title), sub ? el('span', {}, sub) : null);
  // Al pie de la letra: una muestra de la tinta (o la figura) pedida, para comparar a ojo.
  if (g.kind === 'tinta' && !g.over && !c.paused) {
    const m = document.createElement('span');
    m.className = 'tu-muestra-m';
    m.innerHTML = sampleHtml(g.goal);
    status.firstElementChild?.append(m);
  }

  // En vertical, un tablero apaisado se enseña girado (filas por columnas): fichas más grandes.
  const turned = window.innerHeight > window.innerWidth && g.cols > g.rows && g.kind !== 'intruso'; // El intruso: las filas son las preguntas.
  let dc = turned ? g.rows : g.cols;
  let dr = turned ? g.cols : g.rows;
  // Veo, veo con el móvil tumbado: los estantes cuadrados dejan fichas diminutas (6 × 6 en 250 px
  // de alto). Ahí las cosas van en una rejilla apaisada, sin estantes, del tamaño que más cunda.
  const shelf = g.kind === 'veo' || g.kind === 'cambio';
  const flat = shelf && window.innerWidth > window.innerHeight;
  const fit = (w: number, hgt: number) => {
    // ¿Qué ha cambiado? es de recordar sitios: la misma rejilla que la tele (5 × 5), si las cosas
    // siguen siendo cómodas de tocar (unos 44 px, con el hueco entre fichas). En un móvil pequeño
    // tumbado, las 25 del nivel difícil no caben así y van en la rejilla que más cunda.
    if (g.kind === 'cambio' && Math.min(w / g.cols, hgt / g.rows) >= 52) {
      [dc, dr] = [g.cols, g.rows];
      return;
    }
    let best = 0;
    for (let cc = 1; cc <= g.tiles.length; cc++) {
      const rr = Math.ceil(g.tiles.length / cc);
      const size = Math.min(w / cc, hgt / rr);
      if (size > best) [best, dc, dr] = [size, cc, rr];
    }
  };
  if (flat) fit(window.innerWidth * 0.66, window.innerHeight - 70);
  const words = g.kind === 'entendedor';
  const board = el('div', { class: `tu-mgrid${words ? ' words' : ''}${g.kind === 'intruso' ? ' in-filas' : ''}`, style: `--c:${dc};--r:${dr}` });
  const order = Array.from({ length: g.tiles.length }, (_, k) => (turned ? (k % dc) * g.cols + Math.floor(k / dc) : k));
  const scene = shelf && !flat;
  const ink = g.kind === 'tinta';
  const art = g.kind === 'oveja' || shelf || g.kind === 'intruso';
  order.forEach((i) => {
    const t = g.tiles[i];
    const settled = !!g.taken[i]?.settled;
    // El intruso: los otros tres de una fila resuelta solo se apagan; no son de nadie.
    const o = settled ? null : g.taken[i];
    const pic = art && t ? dibujo(t, scene) : null;
    const b = el(
      'button',
      {
        type: 'button',
        class: `tu-m${settled ? ' in-hecha' : ''}${art ? ' art' : ''}${words ? ` words ${i % 2 ? 'fin' : 'ini'}` : ''}${o ? ' done' : ''}${o?.mine ? ' mine' : ''}${o?.gold ? ' gold' : ''}${first === i ? ' sel' : ''}`,
        // Al pie de la letra: quien acierta no deja su color (se confundiría con las tintas).
        style: o && !ink ? `--c:${o.color}` : '',
        disabled: !!o || settled || looking || g.over || c.paused,
        'aria-label': t || 'Hueco',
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
    stageScene(board, sceneOf(g.before ?? g.tiles), false, false, 600, g.rows);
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
    looking ? readyButton(g, c) : null,
    people,
  );
  if (flat) {
    // Ya colocada la pantalla, se reparte la rejilla con el hueco de verdad.
    const r = board.parentElement!.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      fit(r.width, r.height);
      board.style.setProperty('--c', String(dc));
      board.style.setProperty('--r', String(dr));
    }
  }
  document.getElementById('app')!.className = 'oca todos';
}

function tap(g: TodosPhoneView, c: GameCtx, i: number): void {
  if (sending || g.taken[i]) return;
  if (g.kind === 'veo' || g.kind === 'tinta' || g.kind === 'intruso' || g.kind === 'cambio') {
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

/** ¿Qué ha cambiado?: el botón de «Ya lo tengo», grande y aparte de la estantería. */
function readyButton(g: TodosPhoneView, c: GameCtx): HTMLElement {
  const b = c.el('button', { type: 'button', class: 'qc-listo', disabled: !!g.ready || sending }, g.ready ? 'Esperando a los demás…' : 'Ya lo tengo');
  b.addEventListener('click', async () => {
    if (sending || g.ready) return;
    sending = true;
    c.buzz(30);
    c.rerender();
    try {
      const r = await sendRetry(c, { t: 'ready', round: g.round });
      if (!r.ok && r.msg) c.toast(r.msg, 'bad');
    } finally {
      sending = false;
      c.rerender();
    }
  });
  return b;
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
