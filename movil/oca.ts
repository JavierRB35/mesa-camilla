/**
 * La Oca en el móvil: el móvil es el cubilete. En tu turno, un botón grande para tirar; la ficha
 * avanza en la tele. Debajo, por dónde va cada uno.
 */
import type { OcaPhoneView } from '../src/remote/protocol';
import type { GameCtx } from './ctx';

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

export function renderOca(g: OcaPhoneView, c: OcaCtx): void {
  const { el } = c;
  const mine = g.sides.find((s) => s.me);
  const pts = el('div', { class: 'pts' }, mine ? (mine.pos ? `Casilla ${mine.pos}` : 'Salida') : '');
  let title: string;
  let sub = g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase === 'over') {
    title = 'Fin de la partida';
    sub = g.result;
  } else if (g.myTurn) title = '¡Te toca!';
  else title = `Le toca a ${g.turnName}`;
  const status = el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  // En tu turno, los dados que se ven son los del anterior: van apagados y dicen de quién son,
  // para que nadie crea que ya ha tirado.
  const others = g.rolled.length > 0 && !!g.rolledBy && g.rolledBy !== 'tú';
  const dim = !g.rolled.length || (g.myTurn && others && !c.paused);
  const by = g.rolled.length && g.rolledBy ? el('small', { class: 'oca-by' }, g.rolledBy === 'tú' ? 'Tu tirada' : `Tirada de ${g.rolledBy}`) : null;
  const dice = el('div', { class: 'oca-dice', 'aria-label': g.rolled.length ? `Última tirada${g.rolledBy ? ` (${g.rolledBy})` : ''}: ${g.rolled.join(' y ')}` : 'Aún no ha tirado nadie' }, ...(g.rolled.length ? g.rolled : Array(g.dice).fill(6)).map((n) => el('span', { class: `oca-die${dim ? ' off' : ''}`, html: dieSvg(n) })), by);

  const can = g.myTurn && !c.paused && !sending && g.phase === 'play';
  const cup = el('button', { type: 'button', class: 'btn claim gold oca-roll', disabled: !can }, can ? (g.again ? '¡Y tiro porque me toca!' : '¡Tirar los dados!') : sending ? 'Tirando…' : g.phase === 'over' ? '¡Se acabó!' : 'Espera tu turno');
  cup.addEventListener('click', () => void roll(c, g));

  const track = el(
    'div',
    { class: 'oca-track' },
    ...g.sides.map((s) =>
      el(
        'div',
        { class: `oca-row${s.turn ? ' is-turn' : ''}${s.me ? ' oca-me' : ''}`, style: `--c:${s.color}` },
        el('i'),
        el('span', { class: 'oca-name' }, s.me ? `Tú${s.name.includes(' y ') ? ` (${s.name})` : ''}` : s.name),
        el('span', { class: 'oca-bar' }, el('b', { style: `width:${Math.round((s.pos / 63) * 100)}%` })),
        el('strong', {}, s.pos ? String(s.pos) : 'Salida'),
        s.wait ? el('em', {}, s.wait) : null,
      ),
    ),
  );

  c.screen(c.header(c.seat, el('div', { class: 'bar-right' }, pts)), status, dice, cup, track);
  document.getElementById('app')!.className = 'oca';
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
