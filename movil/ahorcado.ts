/**
 * Ahorcado en el móvil: un mando. Arriba, la palabra en pequeño y los fallos; el resto, un
 * abecedario grande. Las letras usadas se apagan (verdes si estaban, tachadas si no) y, por
 * turnos, las vocales llevan su «−1».
 */
import type { AhorcadoPhoneView } from '../src/remote/protocol';
import { sendRetry, type GameCtx } from './ctx';

const ABC = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');
const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
let sending = false;

export function renderAhorcado(g: AhorcadoPhoneView, c: GameCtx): void {
  const { el } = c;
  const can = g.myTurn && !c.paused && !sending && g.phase === 'play';
  let title: string;
  let sub = g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase !== 'play') {
    title = g.phase === 'over' ? 'Fin de la partida' : 'Fin de la palabra';
    sub = g.result;
  } else if (g.myTurn) title = '¡Te toca! Elige una letra';
  else title = `Le toca a ${g.turnName}`;
  const parts: HTMLElement[] = [el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null)];
  parts.push(
    el(
      'div',
      { class: 'ah-mtop' },
      el('div', { class: `ah-mword${g.shown.length > 8 ? ' long' : ''}` }, ...g.shown.map((ch) => el('span', { class: ch === null ? '' : 'on' }, ch ?? ''))),
      el('div', { class: 'ah-minfo' }, el('span', {}, g.themeName), el('b', { class: g.maxMiss - g.misses <= 2 ? 'warn' : '' }, `Fallos ${g.misses} de ${g.maxMiss}`)),
    ),
  );
  parts.push(
    el(
      'div',
      { class: 'ah-mabc' },
      ...ABC.map((l) => {
        const used = g.used.includes(l);
        const hit = g.hits.includes(l);
        const cost = g.mode === 'turnos' && VOWELS.has(l) && !used;
        const b = el(
          'button',
          { type: 'button', class: `ah-mkey${used ? (hit ? ' ah-ok' : ' ah-ko') : ''}`, disabled: !can || used, 'aria-label': used ? `${l}, ya ha salido` : cost ? `${l}, cuesta un punto` : l },
          l,
          cost ? el('small', {}, '−1') : null,
        );
        b.addEventListener('click', () => void send(c, { t: 'letra', key: g.key, l }));
        return b;
      }),
    ),
  );
  const right = g.mode === 'turnos' ? el('div', { class: 'pts' }, `${g.score} ${Math.abs(g.score) === 1 ? 'punto' : 'puntos'}`) : el('div', { class: 'pts' }, `Palabra ${g.round} de ${g.rounds}`);
  c.screen(c.header(c.seat, el('div', { class: 'bar-right' }, right)), ...parts);
  document.getElementById('app')!.className = 'oca ahorcado';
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
