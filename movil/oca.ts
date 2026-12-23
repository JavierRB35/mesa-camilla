/**
 * La Oca en el móvil: el móvil es el cubilete y el mando. En tu turno, un botón grande para tirar;
 * la tele enseña dónde cae la ficha y con otro botón la mueves tú. Con varias fichas, las flechas
 * pasan de una a otra (la tele la señala) antes de mover.
 */
import type { OcaPhoneView } from '../src/remote/protocol';
import { sendRetry, type GameCtx } from './ctx';
import { cycle, pad } from './pad';

type OcaCtx = GameCtx;

const INK = '#2B211B';
const DOTS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

/** Dado de marfil en SVG. */
export function dieSvg(n: number): string {
  const dots = (DOTS[n] ?? []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${n === 1 ? '#C62828' : INK}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 104"><rect x="4" y="8" width="92" height="92" rx="20" fill="#b48c5a"/><rect x="4" y="4" width="92" height="92" rx="20" fill="#FFFDF4" stroke="${INK}" stroke-width="4"/>${dots}</svg>`;
}

let sending = false;
let selected: number | null = null;
let selKey = '';

export function renderOca(g: OcaPhoneView, c: OcaCtx): void {
  const { el } = c;
  const mine = g.sides.find((s) => s.me);
  const spot = (p: number) => (p === 0 ? 'Salida' : p === 63 ? 'Jardín' : String(p));
  const pts = el('div', { class: 'pts' }, !mine ? '' : mine.all.length > 1 ? mine.all.map(spot).join(' · ') : mine.pos ? `Casilla ${mine.pos}` : 'Salida');
  const moving = g.phase === 'play' && g.stage === 'move' && g.myTurn && g.moves.length > 0;
  if (selKey !== g.key || !moving) selected = null;
  selKey = g.key;
  let title: string;
  let sub = g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase === 'over') {
    title = 'Fin de la partida';
    sub = g.result;
  } else if (moving) title = g.moves.length > 1 ? '¿Qué ficha mueves?' : 'Mueve tu ficha';
  else if (g.myTurn) title = '¡Te toca!';
  else title = `Le toca a ${g.turnName}`;
  const status = el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  // En tu turno, los dados que se ven son los del anterior: van apagados y dicen de quién son,
  // para que nadie crea que ya ha tirado.
  const others = g.rolled.length > 0 && !!g.rolledBy && g.rolledBy !== 'tú';
  const dim = !g.rolled.length || (g.myTurn && !moving && others && !c.paused);
  const by = g.rolled.length && g.rolledBy ? el('small', { class: 'oca-by' }, g.rolledBy === 'tú' ? 'Tu tirada' : `Tirada de ${g.rolledBy}`) : null;
  const dice = el('div', { class: `oca-dice${moving ? ' small' : ''}`, 'aria-label': g.rolled.length ? `Última tirada${g.rolledBy ? ` (${g.rolledBy})` : ''}: ${g.rolled.join(' y ')}` : 'Aún no ha tirado nadie' }, ...(g.rolled.length ? g.rolled : Array(g.dice).fill(6)).map((n) => el('span', { class: `oca-die${dim ? ' off' : ''}`, html: dieSvg(n) })), by);

  const can = g.myTurn && !c.paused && !sending && g.phase === 'play';
  const cup = el('button', { type: 'button', class: 'btn claim gold oca-roll', disabled: !can }, can ? (g.again ? '¡Y tiro porque me toca!' : '¡Tirar los dados!') : sending ? 'Tirando…' : g.phase === 'over' ? '¡Se acabó!' : 'Espera tu turno');
  cup.addEventListener('click', () => void roll(c, g));

  // Cómo va cada uno se mira en la tele (directriz de Javi: el móvil es mando, botones grandes).
  // Aquí solo lo tuyo: la casilla arriba y, si estás castigado, cuántos turnos te quedan.
  const wait = mine?.wait ? el('p', { class: 'dom-hint oca-wait' }, `Castigo: ${mine.wait}`) : null;

  if (moving) {
    // Mando: la primera ficha sale elegida y la tele enseña adónde va.
    const ok = !c.paused && !sending;
    let k = g.moves.findIndex((m) => m.i === selected);
    if (k < 0) {
      k = 0;
      selected = g.moves[0].i;
      if (ok && g.moves.length > 1) void c.send({ t: 'look', key: g.key, i: selected });
    }
    const m = g.moves[k];
    const card = el(
      'div',
      { class: 'par-move sel', style: `--c:${g.color}` },
      el('i', {}, String(m.to === 63 ? '★' : m.to)),
      el('span', {}, el('strong', {}, m.what), el('small', {}, `Tu ficha: ${m.from}`)),
      m.tag ? el('em', { class: `par-tag${m.bad ? ' bad' : ''}` }, m.tag) : null,
    );
    const go = () => void move(c, g.key, m.i);
    const parts: (HTMLElement | null)[] = [status, dice, card];
    if (g.moves.length > 1) {
      parts.push(
        el('p', { class: 'dom-hint' }, `Ficha ${k + 1} de ${g.moves.length}: mírala en la tele y cambia con las flechas.`),
        pad(c, {
          can: ok,
          count: g.moves.length,
          prevLabel: 'Ficha anterior',
          nextLabel: 'Ficha siguiente',
          onStep: (d) => {
            selected = g.moves[cycle(k, d, g.moves.length)].i;
            void c.send({ t: 'look', key: g.key, i: selected });
            c.rerender();
          },
          action: 'Mover',
          onAction: go,
        }),
      );
    } else {
      const btn = el('button', { type: 'button', class: 'btn claim gold oca-roll big-roll', disabled: !ok }, sending ? 'Un momento…' : 'Mover la ficha');
      btn.addEventListener('click', go);
      parts.push(el('p', { class: 'dom-hint' }, 'Mira en la tele dónde cae y muévela.'), btn);
    }
    c.screen(c.header(c.seat, el('div', { class: 'bar-right' }, pts)), ...parts);
    document.getElementById('app')!.className = 'oca mando';
    return;
  }

  c.screen(c.header(c.seat, el('div', { class: 'bar-right' }, pts)), status, dice, wait, cup);
  document.getElementById('app')!.className = 'oca';
}

async function move(c: OcaCtx, key: string, i: number): Promise<void> {
  if (sending) return;
  sending = true;
  selected = null;
  c.buzz(30);
  c.rerender();
  try {
    const r = await sendRetry(c, { t: 'move', key, i });
    if (!r.ok && r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}

async function roll(c: OcaCtx, g: OcaPhoneView): Promise<void> {
  if (sending) return;
  sending = true;
  c.buzz(40);
  c.rerender();
  try {
    let r = await c.send({ t: 'roll', key: g.key });
    for (let i = 0; i < 3 && !r.ok && r.retry; i++) {
      await new Promise((res) => setTimeout(res, 700));
      r = await c.send({ t: 'roll', key: g.key });
    }
    if (!r.ok && r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}
