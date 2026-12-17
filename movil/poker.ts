/**
 * Póker de dados en el móvil: el cubilete. En tu turno, un botón grande para tirar, los cinco dados
 * grandes para apartar con un toque (la tele los sube con aro dorado) y «Me planto». Lo demás se
 * mira en la tele.
 */
import type { PokerPhoneView } from '../src/remote/protocol';
import { pokerDie } from '../src/games/mentiroso/art';
import { sendRetry, type GameCtx } from './ctx';

let sending = false;
/** Apartados que este móvil ya ha pedido y la tele aún no ha confirmado. */
const pending = new Map<number, boolean>();
let pendKey = '';

export function renderPoker(g: PokerPhoneView, c: GameCtx): void {
  const { el } = c;
  if (pendKey !== g.key) pending.clear();
  pendKey = g.key;
  const can = g.myTurn && !c.paused && !sending;
  const held = g.held.map((x, i) => pending.get(i) ?? x);
  const left = g.maxRolls - g.rolls;

  let title: string;
  let sub = g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase === 'over') {
    title = 'Fin de la partida';
    sub = g.result;
  } else if (g.myTurn) title = g.rolls ? g.hand : '¡Te toca tirar!';
  else title = `Tira ${g.turnName}`;
  if (can && g.rolls > 0 && left > 0) sub = 'Toca los dados que guardas y vuelve a tirar.';
  const status = el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  const parts: HTMLElement[] = [status];
  if (g.myTurn && g.dice.length) {
    const canHold = can && left > 0;
    parts.push(
      el(
        'div',
        { class: 'pk-phone-dice' },
        ...g.dice.map((f, i) => {
          const b = el('button', { type: 'button', class: `pk-pdie${held[i] ? ' held' : ''}`, disabled: !canHold, 'aria-pressed': held[i] ? 'true' : 'false', 'aria-label': `Dado ${i + 1}${held[i] ? ', guardado' : ''}`, html: pokerDie(f) });
          b.addEventListener('click', () => {
            c.buzz(15);
            pending.set(i, !held[i]);
            c.rerender();
            void c.send({ t: 'hold', key: g.key, i }).then((r) => {
              pending.delete(i);
              if (!r.ok && r.msg) c.toast(r.msg, 'bad');
              c.rerender();
            });
          });
          return b;
        }),
      ),
    );
  }
  if (g.phase === 'play') {
    const rollLabel = !g.myTurn ? 'Espera tu turno' : sending ? 'Un momento…' : g.rolls === 0 ? '¡Tirar los dados!' : left > 0 ? `Volver a tirar (${left === 1 ? 'última' : `quedan ${left}`})` : 'Sin tiradas';
    const allHeld = held.every(Boolean) && g.rolls > 0;
    const rollBtn = el('button', { type: 'button', class: `btn claim gold pk-roll${g.rolls ? '' : ' first'}`, disabled: !can || left === 0 || allHeld }, rollLabel);
    rollBtn.addEventListener('click', () => void send(c, { t: 'roll', key: g.key }));
    parts.push(rollBtn);
    if (g.myTurn && g.rolls > 0) {
      const st = el('button', { type: 'button', class: 'btn sec pk-stand', disabled: !can }, 'Me planto');
      st.addEventListener('click', () => void send(c, { t: 'stand', key: g.key }));
      parts.push(st);
    }
  }
  parts.push(el('div', { class: 'dom-people' }, ...g.players.map((p) => el('span', { class: `dom-p${p.turn ? ' is-turn' : ''}`, style: `--c:${p.color}` }, el('i'), `${p.me ? 'Tú' : p.name} · ${p.wins}/${g.target}`))));
  const me = g.players.find((p) => p.me);
  c.screen(c.header(c.seat, me ? el('div', { class: 'bar-right' }, el('div', { class: 'pts' }, `${me.wins}/${g.target}`)) : undefined), ...parts);
  document.getElementById('app')!.className = 'oca poker';
}

async function send(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<void> {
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
