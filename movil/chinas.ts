/**
 * Damas chinas en el móvil, como mando: con las flechas eliges ficha (la tele la señala),
 * «Elegir esta», con las flechas eliges destino (la tele dibuja el camino) y «Mover». Un mapa
 * pequeño de la estrella, girado para que tu punta de salida quede abajo, ayuda a no perderse.
 */
import type { ChinasPhoneView } from '../src/remote/protocol';
import { centerOf, starSvg, W } from '../src/games/chinas/board';
import { sendRetry, type GameCtx } from './ctx';
import { cycle, mapShown, mapToggle, pad } from './pad';

let selFrom: number | null = null;
let selMove: number | null = null;
let selKey = '';
let sending = false;
let bg = '';
let bgFor = '';

function mapSvg(g: ChinasPhoneView, sel: number | null, route: number[], dest: number | null): string {
  const tintKey = g.homes.map((p, i) => `${p}:${g.colors[i]}`).join('|');
  if (bgFor !== tintKey) {
    const tint: (string | null)[] = [null, null, null, null, null, null];
    g.homes.forEach((p, i) => (tint[p] = g.colors[i]));
    bg = starSvg(tint).replace(/<\/?svg[^>]*>/g, '');
    bgFor = tintKey;
  }
  const rot = (3 - g.homes[g.me]) * 60;
  const dots: string[] = [];
  const last = new Set(g.lastMove);
  g.board.forEach((o, i) => {
    const { x, y } = centerOf(i);
    if (o >= 0) dots.push(`<circle cx="${x}" cy="${y}" r="21" fill="${g.colors[o]}" stroke="#2B211B" stroke-width="5"/>`);
    if (o >= 0 && last.has(i)) dots.push(`<circle cx="${x}" cy="${y}" r="8" fill="#2B211B"/>`);
  });
  for (const i of route) {
    const { x, y } = centerOf(i);
    dots.push(`<circle cx="${x}" cy="${y}" r="${i === dest ? 26 : 15}" fill="#FFF5D9" stroke="#2B211B" stroke-width="6"/>`);
  }
  if (sel !== null) {
    const { x, y } = centerOf(sel);
    dots.push(`<circle cx="${x}" cy="${y}" r="36" fill="none" stroke="#2B211B" stroke-width="18"/><circle cx="${x}" cy="${y}" r="36" fill="none" stroke="#fff" stroke-width="10"/>`);
  }
  return `<svg viewBox="0 0 ${W} ${W}" aria-hidden="true"><g transform="rotate(${rot} ${W / 2} ${W / 2})">${bg}${dots.join('')}</g></svg>`;
}

export function renderChinas(g: ChinasPhoneView, c: GameCtx): void {
  const { el } = c;
  if (selKey !== g.key || !g.myTurn) {
    selFrom = null;
    selMove = null;
  }
  selKey = g.key;
  const can = g.myTurn && !c.paused && !sending;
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

  // Fichas que pueden mover, de la más atrasada a la más adelantada (como se suele jugar).
  const froms = [...new Set(g.legal.map((m) => m.from))];
  if (can && froms.length && (selFrom === null || !froms.includes(selFrom))) {
    selFrom = froms[0];
    selMove = null;
    void c.send({ t: 'look', key: g.key, i: -1, from: selFrom });
  }
  const mine = selFrom !== null ? g.legal.map((m, i) => ({ m, i })).filter((x) => x.m.from === selFrom) : [];
  const chosen = selMove !== null ? g.legal[selMove] : null;
  const route = chosen ? chosen.path : mine.map((x) => x.m.to);
  const map = mapShown() ? el('div', { class: 'cn-map', html: mapSvg(g, selFrom, route, chosen ? chosen.to : null) }) : null;

  let ctl: HTMLElement;
  let hint: string;
  if (!can) {
    ctl = pad(c, { can: false, count: 0, onStep: () => {}, action: g.myTurn ? 'Un momento…' : 'Espera tu turno', onAction: () => {} });
    hint = `${g.score} en su sitio`;
  } else if (selMove === null) {
    const k = froms.indexOf(selFrom!);
    hint = `Ficha ${k + 1} de ${froms.length}: mírala en la tele.`;
    ctl = pad(c, {
      can,
      count: froms.length,
      prevLabel: 'Ficha anterior',
      nextLabel: 'Ficha siguiente',
      onStep: (d) => {
        selFrom = froms[cycle(k, d, froms.length)];
        void c.send({ t: 'look', key: g.key, i: -1, from: selFrom });
        c.rerender();
      },
      action: 'Elegir esta',
      onAction: () => {
        c.buzz();
        // Primero el destino que más lejos llega.
        selMove = [...mine].sort((a, b) => b.m.path.length - a.m.path.length)[0].i;
        void c.send({ t: 'look', key: g.key, i: selMove });
        c.rerender();
      },
    });
  } else {
    const k = Math.max(0, mine.findIndex((x) => x.i === selMove));
    hint = mine.length > 1 ? `Destino ${k + 1} de ${mine.length}: cámbialo con las flechas.` : 'Mira en la tele adónde va.';
    const jumps = chosen!.path.length;
    ctl = pad(c, {
      can,
      count: mine.length,
      prevLabel: 'Destino anterior',
      nextLabel: 'Destino siguiente',
      onStep: (d) => {
        selMove = mine[cycle(k, d, mine.length)].i;
        void c.send({ t: 'look', key: g.key, i: selMove });
        c.rerender();
      },
      action: jumps > 1 ? `Mover (${jumps} saltos)` : 'Mover',
      onAction: () => void move(c, g, selMove!),
    });
  }
  const back =
    can && selMove !== null && froms.length > 1
      ? el('button', { type: 'button', class: 'btn sec damas-back', onclick: () => { c.buzz(); selMove = null; void c.send({ t: 'look', key: g.key, i: -1, from: selFrom }); c.rerender(); } }, 'Otra ficha')
      : null;
  const showMap = mapShown();
  const top = el('div', { class: `damas-top${showMap ? '' : ' no-map'}` }, showMap ? map : null, el('div', { class: 'damas-side' }, hint ? el('p', { class: 'dom-hint' }, hint) : null, back, mapToggle(c)));
  const right = el('div', { class: 'bar-right' }, el('span', { class: 'cn-me', style: `background:${g.colors[g.me]}` }));
  c.screen(c.header(c.seat, right), status, top, ctl);
  document.getElementById('app')!.className = 'raya mando chinas';
}

async function move(c: GameCtx, g: ChinasPhoneView, i: number): Promise<void> {
  if (sending) return;
  sending = true;
  selFrom = null;
  selMove = null;
  c.buzz(25);
  c.rerender();
  try {
    const r = await sendRetry(c, { t: 'move', key: g.key, i });
    if (!r.ok && r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}
