/**
 * Parchís en el móvil, como mando: en tu turno tiras el dado con un botón grande; luego, con las
 * flechas pasas de una ficha a otra (la tele la señala en el tablero) y con «Mover» echa a andar.
 * Una tarjeta dice qué hará la ficha elegida («Sale de casa», «Cuenta 5», «¡Come!»).
 */
import type { ParchisPhoneView } from '../src/remote/protocol';
import { sendRetry, type GameCtx } from './ctx';
import { dieSvg } from './oca';
import { cycle, pad } from './pad';

let selected: number | null = null;
let selKey = '';
let sending = false;

export function renderParchis(g: ParchisPhoneView, c: GameCtx): void {
  const { el } = c;
  if (selKey !== g.key || g.phase !== 'move') selected = null;
  selKey = g.key;
  const can = g.myTurn && !c.paused && !sending;
  const me = g.players.find((p) => p.me);

  let title: string;
  let sub = g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase === 'over') {
    title = 'Fin de la partida';
    sub = g.result;
  } else if (g.phase === 'roll') title = '¡Te toca tirar!';
  else if (g.phase === 'move') title = g.moves.length ? '¿Qué ficha mueves?' : 'No puedes mover';
  else title = `Le toca a ${g.turnName}`;
  const status = el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  // Si te toca tirar, el dado que se ve es el del anterior: va apagado para no confundir.
  const dice = el('div', { class: `oca-dice${g.phase === 'move' ? ' small' : ''}` }, ...(g.rolled.length ? g.rolled : Array(g.dice).fill(5)).map((n) => el('span', { class: `oca-die${g.rolled.length && !(g.myTurn && g.phase === 'roll') ? '' : ' off'}`, html: dieSvg(n) })));

  const parts: HTMLElement[] = [status, dice];
  if (g.phase === 'move' && g.moves.length) {
    // Mando: la primera ficha sale elegida y la tele la señala.
    let k = g.moves.findIndex((m) => m.i === selected);
    if (k < 0) {
      k = 0;
      selected = g.moves[0].i;
      if (can) void c.send({ t: 'look', key: g.key, i: selected });
    }
    const m = g.moves[k];
    parts.push(
      el(
        'div',
        { class: 'par-move sel', style: `--c:${m.color}` },
        el('i', {}, String(m.piece)),
        el('span', {}, el('strong', {}, m.what), el('small', {}, `${m.owner}, ${m.where}`)),
        m.capture ? el('em', { class: 'par-tag bad' }, '¡Come!') : m.meta ? el('em', { class: 'par-tag' }, 'A meta') : null,
      ),
      el('p', { class: 'dom-hint' }, g.moves.length > 1 ? `Ficha ${k + 1} de ${g.moves.length}: mírala en la tele y cambia con las flechas.` : 'Solo puedes mover esta: mírala en la tele.'),
      pad(c, {
        can,
        count: g.moves.length,
        prevLabel: 'Ficha anterior',
        nextLabel: 'Ficha siguiente',
        onStep: (d) => {
          selected = g.moves[cycle(k, d, g.moves.length)].i;
          void c.send({ t: 'look', key: g.key, i: selected });
          c.rerender();
        },
        action: m.capture ? 'Mover y comer' : 'Mover',
        onAction: () => void send(c, { t: 'move', key: g.key, i: selected! }),
      }),
    );
  } else {
    const rollBtn = el('button', { type: 'button', class: 'btn claim gold oca-roll big-roll', disabled: !(can && g.phase === 'roll') }, can && g.phase === 'roll' ? '¡Tirar el dado!' : sending ? 'Un momento…' : g.phase === 'over' ? '¡Se acabó!' : 'Espera tu turno');
    rollBtn.addEventListener('click', () => void send(c, { t: 'roll', key: g.key }));
    parts.push(rollBtn);
  }
  // Cómo va cada uno, en pequeño: el tablero se mira en la tele.
  parts.push(el('div', { class: 'dom-people' }, ...g.players.map((p) => el('span', { class: `dom-p${p.turn ? ' is-turn' : ''}`, style: `--c:${p.color}` }, el('i'), `${p.me ? 'Tú' : p.name} · meta ${p.meta}`))));
  c.screen(c.header(c.seat, me ? el('div', { class: 'bar-right' }, el('div', { class: 'pts' }, `Meta ${me.meta}`)) : undefined), ...parts);
  document.getElementById('app')!.className = 'oca mando';
}

async function send(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<void> {
  if (sending) return;
  sending = true;
  selected = null;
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
