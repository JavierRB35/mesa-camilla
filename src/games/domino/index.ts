import { felt, finish } from '../../ui/materials';
/** Dominó en pantalla: la fila crece desde la primera ficha, la mano abajo, pasar y robar. */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, DominoPhoneView } from '../../remote/protocol';
import type { SavedTable } from '../../core/save';
import { bakeCanvas, bakeImg, svgUrl } from '../../ui/bake';
import { h } from '../../ui/dom';
import { bubble, confetti, hop } from '../../ui/fx';
import { tokenSvg } from '../../ui/shapes';
import { arc, GameView, type GameDef, pausedMsg, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { chooseMove } from './ai';
import { END_TAGS } from './endTags';
import { apply, create, ends, isDouble, legalMoves, nextHand, teamPips, tileA, tileB, winnerTeam, type DominoVariants, type DomMove, type MState, type Placed } from './rules';

const BX = 96;
const BY = 54;
const INK = '#2B211B';

function variantsOf(cfg: TableConfig): DominoVariants {
  const v = cfg.variants;
  const meta = cfg.quick ? 50 : v.meta === '150' ? 150 : v.meta === '50' ? 50 : 100;
  return { modo: v.modo === 'individual' ? 'individual' : v.modo === 'nueve' ? 'nueve' : 'parejas', meta, cierrePropias: v.cierrePropias !== 'no', vista: v.vista === 'cortinilla' ? 'cortinilla' : 'abierta' };
}

const PIPS: Record<number, [number, number][]> = {
  0: [],
  1: [[0.5, 0.5]],
  2: [[0.25, 0.25], [0.75, 0.75]],
  3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
  4: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]],
  5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
  6: [[0.25, 0.2], [0.75, 0.2], [0.25, 0.5], [0.75, 0.5], [0.25, 0.8], [0.75, 0.8]],
  7: [[0.25, 0.2], [0.75, 0.2], [0.25, 0.5], [0.5, 0.5], [0.75, 0.5], [0.25, 0.8], [0.75, 0.8]],
  8: [[0.2, 0.2], [0.5, 0.2], [0.8, 0.2], [0.2, 0.5], [0.8, 0.5], [0.2, 0.8], [0.5, 0.8], [0.8, 0.8]],
  9: [[0.2, 0.2], [0.5, 0.2], [0.8, 0.2], [0.2, 0.5], [0.5, 0.5], [0.8, 0.5], [0.2, 0.8], [0.5, 0.8], [0.8, 0.8]],
};

const tileCache = new Map<string, string>();
function tileUrl(a: number, b: number, vertical: boolean, w: number, hh: number): string {
  return svgUrl(tileSvg(a, b, vertical, w, hh));
}
/** Ficha de hueso: `a` a la izquierda (o arriba si es vertical). */
function tileSvg(a: number, b: number, vertical: boolean, w: number, hh: number, back = false): string {
  const k = `${a}${b}${vertical}${w}${hh}${back}`;
  let u = tileCache.get(k);
  if (u) return u;
  const half = (v: number, x: number, y: number, s: number) => PIPS[v].map(([px, py]) => `<circle cx="${x + px * s}" cy="${y + py * s}" r="${s * 0.09}" fill="${INK}"/>`).join('');
  let inner = '';
  if (back) inner = `<rect x="3" y="3" width="${w - 6}" height="${hh - 6}" rx="${Math.min(w, hh) * 0.14}" fill="#8E1C24" stroke="${INK}" stroke-width="3"/><circle cx="${w / 2}" cy="${hh / 2}" r="${Math.min(w, hh) * 0.16}" fill="#D9A441"/>`;
  else {
    const s = Math.min(w, hh) - 6;
    inner = `${finish('ivory', '#ffffff', '#fff6db', '#e3c395')}
<rect x="3" y="5" width="${w - 6}" height="${hh - 6}" rx="${s * 0.16}" fill="#85532b"/>
<rect x="3" y="2" width="${w - 6}" height="${hh - 7}" rx="${s * 0.16}" fill="url(#ivory)" stroke="${INK}" stroke-width="3"/>`;
    if (vertical) inner += `<path d="M${w * 0.18} ${hh / 2} H${w * 0.82}" stroke="${INK}" stroke-width="2.5"/>${half(a, 3, 3, s)}${half(b, 3, hh / 2, s)}`;
    else inner += `<path d="M${w / 2} ${hh * 0.18} V${hh * 0.82}" stroke="${INK}" stroke-width="2.5"/>${half(a, 3, 3, s)}${half(b, w / 2, 3, s)}`;
    inner += `<circle cx="${w / 2}" cy="${hh / 2}" r="${s * .063}" fill="#efb84c" stroke="${INK}" stroke-width="1.5"/>`;
  }
  u = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}">${inner}</svg>`;
  tileCache.set(k, u);
  return u;
}

interface Slot {
  x: number;
  y: number;
  w: number;
  h: number;
  a: number;
  b: number;
  vertical: boolean;
}

/** Fila en serpiente desde la primera ficha: hacia la derecha baja, hacia la izquierda sube. */
/** Mesa ancha (1100 × 972): la fila de fichas y la mano usan todo el ancho. */
const BW = 1100;
const MID = BW / 2;

function snake(line: Placed[], left: number, big: boolean): Slot[] {
  const W = big ? 124 : 84;
  const H = W / 2;
  const GAP = 4;
  const X0 = 30;
  const X1 = BW - 30;
  const Y0 = 340;
  const ROW = W + 10;
  const out: Slot[] = Array(line.length);
  if (!line.length) return [];
  const anchor = Math.min(Math.max(0, left), line.length - 1);
  const dims = (p: Placed) => (p.a === p.b ? { w: H, h: W, v: true } : { w: W, h: H, v: false });
  const d0 = dims(line[anchor]);
  out[anchor] = { x: MID - d0.w / 2, y: Y0 - d0.h / 2, w: d0.w, h: d0.h, a: line[anchor].a, b: line[anchor].b, vertical: d0.v };
  // Derecha.
  let dir = 1;
  let cur = MID + d0.w / 2 + GAP;
  let y = Y0;
  let lastL = out[anchor].x;
  let lastR = out[anchor].x + d0.w;
  for (let i = anchor + 1; i < line.length; i++) {
    const d = dims(line[i]);
    if (dir > 0 && cur + d.w > X1) {
      dir = -1;
      y += ROW;
      cur = lastR;
    } else if (dir < 0 && cur - d.w < X0) {
      dir = 1;
      y += ROW;
      cur = lastL;
    }
    const x = dir > 0 ? cur : cur - d.w;
    const flip = dir < 0;
    out[i] = { x, y: y - d.h / 2, w: d.w, h: d.h, a: flip ? line[i].b : line[i].a, b: flip ? line[i].a : line[i].b, vertical: d.v };
    lastL = x;
    lastR = x + d.w;
    cur = dir > 0 ? x + d.w + GAP : x - GAP;
  }
  // Izquierda.
  dir = -1;
  cur = MID - d0.w / 2 - GAP;
  y = Y0;
  lastL = out[anchor].x;
  lastR = out[anchor].x + d0.w;
  for (let i = anchor - 1; i >= 0; i--) {
    const d = dims(line[i]);
    if (dir < 0 && cur - d.w < X0) {
      dir = 1;
      y -= ROW;
      cur = lastL;
    } else if (dir > 0 && cur + d.w > X1) {
      dir = -1;
      y -= ROW;
      cur = lastR;
    }
    const x = dir > 0 ? cur : cur - d.w;
    const flip = dir > 0;
    out[i] = { x, y: y - d.h / 2, w: d.w, h: d.h, a: flip ? line[i].b : line[i].a, b: flip ? line[i].a : line[i].b, vertical: d.v };
    lastL = x;
    lastR = x + d.w;
    cur = dir > 0 ? x + d.w + GAP : x - GAP;
  }
  return out;
}

const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

/** El tapete con el atril de madera. */
const tableArt = (): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="972" viewBox="0 0 ${BW} 972">${felt(BW)}${finish('atril', '#8d5a34', '#66391f', '#432314')}<rect x="40" y="764" width="${BW - 80}" height="186" rx="22" fill="#0c2c23" opacity=".5"/><rect x="40" y="758" width="${BW - 80}" height="186" rx="20" fill="url(#atril)" stroke="${INK}" stroke-width="4"/><rect x="54" y="772" width="${BW - 108}" height="158" rx="12" fill="#2b150c" opacity=".38"/><path d="M58 764H${BW - 58}" stroke="#e2ad75" stroke-width="4" stroke-linecap="round" opacity=".7"/></svg>`;

class DominoView extends GameView<MState> {
  table2: HTMLElement;
  hand: HTMLElement;
  revealed = false;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'domino', BW);
    this.panel.classList.add('domino-panel');
    this.board.append(bakeCanvas(tableArt(), BW, 972, 'board-img'));
    this.table2 = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.hand = h('div', { class: 'layer', 'data-cycle-root': 'lr' });
    this.board.append(this.table2, this.hand);
  }

  big(): boolean {
    return this.state.top === 6;
  }

  teamName(t: number): string {
    return this.cfg.seats.map((_, i) => i).filter((i) => this.state.teamOf[i] === t).map((i) => this.name(i)).join(' y ');
  }

  render(): void {
    const s = this.state;
    const slots = snake(s.line, s.left ?? 0, this.big() && s.line.length < 24);
    this.table2.replaceChildren(
      ...slots.map((sl) => {
        const im = bakeImg(tileSvg(sl.a, sl.b, sl.vertical, sl.w, sl.h), 'piece');
        im.style.transform = `translate(${sl.x}px, ${sl.y}px)`;
        return im;
      }),
      ...this.endBadges(slots),
    );
    this.hand.replaceChildren();
    // Una sola fila por jugador en el individual. Deja sitio para Menú y Deshacer.
    const rows: HTMLElement[] = [];
    const pairs = s.teams < s.n;
    for (let team = 0; team < s.teams; team++) {
      const score = `${s.scores[team]}/${s.v.meta}`;
      if (pairs) rows.push(h('div', { class: 'domino-pair' }, `Pareja ${team + 1} · ${score} puntos`));
      s.hands.forEach((hand, i) => {
        if (s.teamOf[i] !== team) return;
        rows.push(h('div', { class: 'domino-row', 'aria-current': i === s.turn ? 'true' : undefined },
          h('span', { html: tokenSvg(this.seat(i).identity, 40) }),
          h('span', { class: 'domino-name' }, this.slotName(i)),
          h('span', {}, `${hand.length} ${hand.length === 1 ? 'ficha' : 'fichas'}`),
          pairs ? null : h('strong', { 'aria-label': `${score} puntos` }, score),
        ));
      });
    }
    if (s.pool.length) rows.push(h('div', { class: 'muted' }, `Pozo: ${s.pool.length}`));
    this.setSide(...rows);
    this.setTurn(s.turn, '');
    const e = ends(s);
    this.diceBox.replaceChildren(e ? h('div', { class: 'dom-ends' }, ...[0, 1].map((k) => h('span', { class: 'dom-endtag inline', style: `--c:${END_TAGS[k].color}` }, `${END_TAGS[k].name} ${e[k]}`))) : h('div', { style: 'font-size:40px' }, s.phase === 'play' ? 'Mesa vacía' : ''));
  }

  /** Etiquetas «Roja» y «Azul» junto a las fichas de cada punta (la de la roja encima, la azul debajo). */
  endBadges(slots: Slot[]): HTMLElement[] {
    const e = ends(this.state);
    if (!e || !slots.length) return [];
    const one = slots.length === 1;
    return [0, 1].map((k) => {
      const sl = k === 0 ? slots[0] : slots[slots.length - 1];
      const t = END_TAGS[k];
      const cx = one ? (k === 0 ? sl.x - 70 : sl.x + sl.w + 70) : sl.x + sl.w / 2;
      const cy = one ? sl.y + sl.h / 2 : k === 0 ? sl.y - 34 : sl.y + sl.h + 34;
      return h('div', { class: 'dom-endtag', style: `--c:${t.color};transform:translate(${Math.round(cx)}px, ${Math.round(cy)}px) translate(-50%, -50%)` }, `${t.name} ${e[k]}`);
    });
  }

  handSlots(n: number): { x: number; w: number; h: number; y: number } {
    const w = Math.min(88, Math.floor((BW - 120) / Math.max(1, n)) - 8);
    return { x: MID - (n * (w + 8)) / 2, w, h: w * 2, y: 950 - w * 2 };
  }

  showHand(seat: number, active: DomMove[] | null): HTMLElement[] {
    const s = this.state;
    const hand = s.hands[seat];
    const g = this.handSlots(hand.length);
    const btns: HTMLElement[] = [];
    const els = hand.map((t, i) => {
      const moves = active?.filter((m) => m.t === 'play' && m.tile === t) ?? [];
      const x = g.x + i * (g.w + 8);
      const img = bakeImg(tileSvg(tileA(t), tileB(t), true, g.w, g.h));
      if (!moves.length) {
        img.style.cssText = `position:absolute;left:${x}px;top:${g.y}px;${active ? 'opacity:.45' : ''}`;
        return img;
      }
      const b = h(
        'button',
        {
          class: 'hit focusable',
          type: 'button',
          'data-cycle': true,
          'data-order': i,
          'data-focus-key': `t-${t}`,
          'aria-label': `Ficha ${tileA(t)} y ${tileB(t)}`,
          style: `left:${x}px;top:${g.y}px;width:${g.w}px;height:${g.h}px;border-radius:10px`,
          onfocus: () => this.previewTile(moves),
          onclick: () => void this.pickTile(moves),
        },
        img,
      );
      btns.push(b);
      return b;
    });
    this.hand.replaceChildren(...els);
    return btns;
  }

  previewTile(moves: DomMove[]): void {
    this.table2.querySelectorAll('.ghost').forEach((x) => x.remove());
    const e = ends(this.state);
    if (!e || moves.length !== 1) return;
    const m = moves[0];
    if (m.t !== 'play') return;
    const after = apply(this.state, m);
    const slots = snake(after.line, after.left ?? 0, this.big() && after.line.length < 24);
    const idx = m.end === 'L' ? 0 : slots.length - 1;
    const sl = slots[idx];
    const g = bakeImg(tileSvg(sl.a, sl.b, sl.vertical, sl.w, sl.h), 'ghost');
    g.style.cssText = `left:0;top:0;transform:translate(${sl.x}px, ${sl.y}px)`;
    this.table2.append(g);
  }

  cancelSelection(): boolean {
    return false;
  }

  pauseExtras(): PanelButton[] {
    return [];
  }

  resume(): void {
    if (!this.alive) return;
    this.busy = false;
    const s = this.state;
    if (s.phase === 'over') {
      void this.end();
      return;
    }
    if (s.phase === 'hand') {
      void this.handOver();
      return;
    }
    this.turnTick(s.scores.some((x) => x >= s.v.meta * 0.8) || s.hands.some((hh) => hh.length === 1));
    const moves = legalMoves(s);
    if (this.isMachine(s.turn)) {
      // A solas se puede pensar la siguiente jugada sin habilitar los botones.
      const people = this.cfg.seats.filter((seat) => seat.kind === 'persona');
      const solo = s.v.vista === 'abierta' && people.length === 1;
      if (solo) {
        this.showHand(this.cfg.seats.indexOf(people[0]), null);
      } else {
        this.hand.replaceChildren();
      }
      this.standardActions([]);
      this.say(`${this.name(s.turn)} piensa…`, solo ? 'Abajo están tus fichas' : '', false);
      this.later(this.thinkTime(), () => void this.doMove(chooseMove(this.state, this.seat(this.state.turn).level ?? 'tertulia', Date.now())));
      return;
    }
    // Persona.
    if (s.v.vista === 'cortinilla' && !this.revealed) {
      this.hand.replaceChildren();
      this.say(`Turno de ${this.name(s.turn)}.`, 'Que no miren los demás.', true);
      this.standardActions([{ label: 'Ver mis fichas', key: 'ver', primary: true, onClick: () => { this.revealed = true; this.resume(); } }], 'ver');
      return;
    }
    if (moves[0].t === 'draw') {
      this.showHand(s.turn, []);
      this.say(`${this.name(s.turn)} no tiene ficha que poner.`, 'Al pozo a por una.', false);
      this.standardActions([{ label: 'Robar del pozo', key: 'robar', primary: true, onClick: () => void this.doMove({ t: 'draw' }) }], 'robar');
      return;
    }
    if (moves[0].t === 'pass') {
      this.showHand(s.turn, []);
      this.say(`${this.name(s.turn)} no puede poner.`, '', false);
      this.standardActions([{ label: 'Paso', key: 'paso', primary: true, onClick: () => void this.doMove({ t: 'pass' }) }], 'paso');
      return;
    }
    const btns = this.showHand(s.turn, moves);
    const hint = this.app.settings.hints ? chooseMove(s, 'tertulia', 1) : null;
    if (hint && hint.t === 'play') btns.find((b) => b.dataset.focusKey === `t-${hint.tile}`)?.classList.add('ring');
    this.say(`${this.name(s.turn)}: elige ficha y pulsa OK.`, s.line.length ? '' : 'Sales tú.', false);
    this.standardActions([]);
    const first = btns.find((b) => b.classList.contains('ring')) ?? btns[0];
    setTimeout(() => first?.isConnected && first.focus({ preventScroll: true }), 30);
  }

  async pickTile(moves: DomMove[]): Promise<void> {
    if (this.busy) return;
    let m = moves[0];
    if (moves.length > 1) {
      const e = ends(this.state)!;
      const v = await this.app.choose<number>(
        '¿Por qué lado?',
        moves.map((x, i) => ({ value: i, label: x.t === 'play' && x.end === 'L' ? `Por la ${END_TAGS[0].long} (el ${e[0]})` : `Por la ${END_TAGS[1].long} (el ${e[1]})` })),
        { cancel: 'Volver' },
      );
      if (v === null) return;
      m = moves[v];
    }
    this.undoState = this.state;
    void this.doMove(m);
  }

  async doMove(m: DomMove): Promise<void> {
    if (!this.alive) return;
    this.busy = true;
    const s = this.state;
    const seat = s.turn;
    if (this.isMachine(seat)) this.undoState = null;
    this.table2.querySelectorAll('.ghost').forEach((x) => x.remove());
    const after = apply(s, m);
    if (m.t === 'play') {
      const slots = snake(after.line, after.left ?? 0, this.big() && after.line.length < 24);
      const sl = slots[m.end === 'L' ? 0 : slots.length - 1];
      const im = bakeImg(tileSvg(sl.a, sl.b, sl.vertical, sl.w, sl.h), 'piece');
      this.table2.append(im);
      this.hand.replaceChildren();
      const from = this.isMachine(seat) ? { x: MID - sl.w / 2, y: -80 } : { x: MID - sl.w / 2, y: 820 };
      await arc(im, from, { x: sl.x, y: sl.y }, this.dur(420), 60);
      this.sfx(after.phase !== 'play' && after.last?.reason === 'domino' ? 'slam' : 'clac');
    } else if (m.t === 'pass') {
      this.sfx('knock');
      bubble('¡Paso!', BX + MID, BY + 640);
    } else this.sfx('slide');
    this.commit(after);
    if (m.t !== 'draw') this.revealed = false;
    this.render();
    if (m.t === 'play') {
      const dbl = isDouble(m.tile);
      this.say(`${this.name(seat)} pone el ${tileA(m.tile)}-${tileB(m.tile)}.`, dbl && Math.random() < 0.4 ? pick(['¡Doble!', 'Ahí va un doble.', 'Con doble, que pesa.']) : '', this.isMachine(seat) ? true : 'jugada');
    } else if (m.t === 'pass') this.say(`${this.name(seat)} pasa.`, pick(['Toc, toc.', 'Paso, y no digo más.', '']), this.isMachine(seat) ? true : 'jugada');
    else this.say(`${this.name(seat)} roba del pozo.`, '', 'jugada');
    if (after.phase !== 'play') {
      await this.wait(this.dur(700) || 300);
      await this.handOver();
      return;
    }
    await this.wait(this.dur(250));
    this.resume();
  }

  async handOver(): Promise<void> {
    this.busy = true;
    const s = this.state;
    const r = s.last;
    if (!r) return;
    const who = this.name(r.by);
    let title = '';
    let text = '';
    if (r.reason === 'domino') {
      title = `¡Dominó de ${who}!`;
      text = `${r.points} puntos para ${this.teamName(r.team)}.${r.withDouble ? ' ¡Y con doble!' : ''}`;
      this.sfx('applause');
      if (r.withDouble) confetti(undefined, undefined, false, 12);
      this.table2.querySelectorAll<HTMLElement>('.piece').forEach((el, i) => hop(el, i * 25, 12));
    } else {
      title = 'Cierre';
      text = r.team >= 0 ? `Nadie puede jugar. Gana ${this.teamName(r.team)} con menos puntos: ${r.points}.` : 'Nadie puede jugar y hay empate: no se apunta nadie.';
      this.sfx('knock');
    }
    const pipsText = Array.from({ length: s.teams }, (_, t) => `${this.teamName(t)}: ${teamPips(s, t)} en mano`).join(' · ');
    if (s.phase === 'over') {
      this.say(title, text);
      await this.wait(1500);
      await this.end();
      return;
    }
    if (r.hangingDouble) text += ` El doble ${s.top} se ha quedado colgado.`;
    await this.app.notice(title, `${text} ${pipsText}. Marcador: ${Array.from({ length: s.teams }, (_, t) => `${this.teamName(t)} ${s.scores[t]}`).join(', ')}.`, 'Siguiente mano', { aside: true });
    this.sfx('shuffle');
    this.undoState = null;
    this.commit(nextHand(this.state));
    this.revealed = false;
    this.render();
    this.resume();
  }

  async end(): Promise<void> {
    const s = this.state;
    const t = winnerTeam(s);
    const winners = this.cfg.seats.map((_, i) => i).filter((i) => s.teamOf[i] === t);
    const facts = [`${s.scores[t]} puntos de ${s.v.meta}`, `${s.handNo} ${s.handNo === 1 ? 'mano' : 'manos'}`, `La fila más larga: ${s.longest} fichas`];
    const stats: Record<number, Record<string, number>> = {};
    s.passCount.forEach((p, i) => (stats[i] = { pases: p }));
    await this.finish({ winner: this.teamName(t), identity: this.seat(winners[0]).identity, motto: winners.length > 1 ? 'La pareja del bar' : undefined, facts, winners, stats });
  }
}

/**
 * Dominó «Cada uno con su móvil»: la tele enseña la mesa y el marcador; cada persona ve sus fichas
 * solo en su móvil y juega desde ahí. La tele valida la jugada con las mismas reglas y nunca
 * enseña una mano. Sin deshacer (alguien podría haber visto ya una ficha robada).
 */
class DominoRemoteView extends DominoView implements RemoteGame {
  phones: PhoneTable;
  flowing = false;
  lastText = '';

  constructor(app: App, table: SavedTable) {
    super(app, table);
    this.phones = new PhoneTable(this);
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (this.alive) this.render();
  }

  commit(state: MState): void {
    super.commit(state);
    this.phones?.hub.publish();
  }

  standardActions(extra: PanelButton[], focus?: string): void {
    this.undoState = null;
    super.standardActions(extra, focus);
  }

  say(text: string, saying = '', voice: Voz = true): void {
    super.say(text, saying, voice);
    if (/ pone el | pasa\.| roba del pozo/.test(text)) this.lastText = text;
  }

  render(): void {
    super.render();
    const s = this.state;
    if (!this.phones || s.phase !== 'play') return;
    const who = s.turn;
    const st = this.phones.status(who);
    this.setTurn(who, this.isMachine(who) ? '' : st === 'Con su móvil' ? 'Elige en su móvil' : st);
    // El hueco de la mano nunca enseña fichas: solo quién está eligiendo.
    if (!this.isMachine(who) && !this.busy) this.hand.replaceChildren(h('div', { class: 'domino-wait' }, h('span', { html: tokenSvg(this.seat(who).identity, 72) }), h('span', {}, st === 'Con su móvil' ? `${this.name(who)} está eligiendo en su móvil…` : `${this.name(who)}: ${st.toLowerCase()}. Menú → «Conectar un móvil».`)));
  }

  pauseExtras(): PanelButton[] {
    return [];
  }

  pause(): void {
    this.phones.pause([], () => this.resume());
  }

  swapSeat(i: number, seat: Seat): void {
    this.phones.swapSeat(i, seat);
    super.swapSeat(i, seat);
  }

  resume(): void {
    if (!this.alive) return;
    void this.flow();
  }

  async flow(): Promise<void> {
    if (this.flowing || !this.alive) return;
    this.flowing = true;
    let ok = false;
    try {
      this.busy = false;
      this.render();
      ok = await this.phones.ensure();
    } finally {
      this.flowing = false;
    }
    if (!this.alive) return;
    if (!ok) {
      this.pause();
      return;
    }
    this.render();
    const s = this.state;
    if (s.phase === 'over') {
      void this.end();
      return;
    }
    if (s.phase === 'hand') {
      void this.handOver();
      return;
    }
    this.turnTick(s.scores.some((x) => x >= s.v.meta * 0.8) || s.hands.some((hh) => hh.length === 1));
    this.standardActions([]);
    if (this.isMachine(s.turn)) {
      this.hand.replaceChildren();
      this.say(`${this.name(s.turn)} piensa…`, '', false);
      const key = this.moveKey();
      this.later(this.thinkTime(), () => {
        if (this.moveKey() !== key || this.busy) return;
        void this.doMove(chooseMove(this.state, this.seat(this.state.turn).level ?? 'tertulia', Date.now()));
      });
      return;
    }
    const name = this.name(s.turn);
    const moves = legalMoves(s);
    const hint = moves[0].t === 'draw' ? 'No tiene ficha: le toca robar.' : moves[0].t === 'pass' ? 'No puede poner: le toca pasar.' : s.line.length ? '' : 'Sale.';
    this.say(`Le toca a ${name}.`, hint, false);
    this.callTurn(s.turn);
    this.phones.hub.publish();
  }

  /** Identifica el momento exacto de la mano: una jugada pensada para otro momento no vale. */
  moveKey(): string {
    const s = this.state;
    return `${s.handNo}.${s.line.length}.${s.pool.length}.${s.passCount.reduce((a, b) => a + b, 0)}.${s.turn}`;
  }

  async handOver(): Promise<void> {
    this.phones.hub.publish();
    await super.handOver();
  }

  // ---------- Órdenes de los móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (cmd.t !== 'move') return { ok: false };
    const s = this.state;
    if (this.phones.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    if (s.phase !== 'play') return { ok: false, msg: 'La mano ha terminado.' };
    if (s.turn !== seat) return { ok: false, msg: `Ahora le toca a ${this.name(s.turn)}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la tele va colocando.' };
    if (cmd.key !== this.moveKey()) return { ok: false, stale: true, msg: 'Esa jugada ya no vale: mira la mesa.' };
    const want = cmd.move as DomMove | undefined;
    const m = legalMoves(s).find((x) => want && x.t === want.t && (x.t !== 'play' || (want.t === 'play' && x.tile === want.tile && x.end === want.end)));
    if (!m) return { ok: false, stale: true, msg: 'Esa ficha ya no se puede poner.' };
    let msg = '';
    if (m.t === 'draw' && s.pool.length) msg = `Has robado el ${tileA(s.pool[0])}-${tileB(s.pool[0])}.`;
    void this.doMove(m);
    return { ok: true, msg };
  }

  viewFor(seat: number): DominoPhoneView {
    const s = this.state;
    const e = ends(s);
    const myTurn = s.phase === 'play' && s.turn === seat && !this.busy;
    const last = s.last;
    let result = '';
    if (s.phase !== 'play' && last) {
      const who = this.name(last.by);
      result = last.reason === 'domino' ? `¡Dominó de ${who}! ${last.points} puntos para ${this.teamName(last.team)}.` : last.team >= 0 ? `Cierre: gana ${this.teamName(last.team)} (${last.points} puntos).` : 'Cierre con empate: no se apunta nadie.';
      if (s.phase === 'over') result += ` Gana la partida ${this.teamName(winnerTeam(s))}.`;
    }
    const first = s.line[0];
    const lastT = s.line[s.line.length - 1];
    return {
      game: 'domino',
      key: this.moveKey(),
      phase: s.phase,
      hand: [...(s.hands[seat] ?? [])],
      legal: myTurn ? legalMoves(s) : [],
      myTurn,
      turnName: this.name(s.turn),
      ends: e,
      endTiles: first && lastT ? [[first.a, first.b], [lastT.a, lastT.b]] : null,
      onTable: s.line.length,
      pool: s.pool.length,
      players: this.cfg.seats.map((_, i) => ({ name: this.name(i), tiles: s.hands[i].length, turn: s.phase === 'play' && s.turn === i, me: i === seat, partner: i !== seat && s.teamOf[i] === s.teamOf[seat], color: IDENTITIES[this.seat(i).identity].color })),
      scores: Array.from({ length: s.teams }, (_, t) => ({ label: this.teamName(t), points: s.scores[t], mine: s.teamOf[seat] === t })),
      meta: s.v.meta,
      handNo: s.handNo,
      result,
      last: this.lastText,
    };
  }

  destroy(): void {
    super.destroy();
    this.phones.destroy();
  }
}

/** La mesa con mando o la de móviles, según la variante elegida al preparar la partida. */
const DominoAnyView = function (this: unknown, app: App, table: SavedTable) {
  return table.cfg.variants.movil === 'si' ? new DominoRemoteView(app, table) : new DominoView(app, table);
} as unknown as new (app: App, table: SavedTable) => GameView<MState>;

function summary(cfg: TableConfig, s: MState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const tn = (t: number) => cfg.seats.map((_, i) => i).filter((i) => s.teamOf[i] === t).map(name).join(' y ');
  const line = Array.from({ length: s.teams }, (_, t) => `${tn(t)} ${s.scores[t]}`).join(', ');
  const best = winnerTeam(s);
  return { line, leader: s.scores.every((x) => x === s.scores[0]) ? 'Van igualados' : `Va ganando ${tn(best)}`, facts: [line, `A ${s.v.meta} puntos · mano ${s.handNo}`] };
}

function thumb(cfg: TableConfig, s: MState): string {
  const slots = snake(s.line, s.left ?? 0, s.top === 6 && s.line.length < 24);
  const tiles = slots.map((sl) => `<image href="${tileUrl(sl.a, sl.b, sl.vertical, sl.w, sl.h)}" x="${sl.x}" y="${sl.y}" width="${sl.w}" height="${sl.h}"/>`).join('');
  void IDENTITIES;
  void cfg;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 ${BW} 972"><rect width="${BW}" height="972" rx="30" fill="#2E6B47"/>${tiles}</svg>`;
}

export const DOMINO: GameDef<MState> = {
  id: 'domino',
  name: 'Dominó',
  min: 2,
  max: 6,
  create: (cfg, seed) => {
    const v = variantsOf(cfg);
    const pairs = v.modo === 'parejas' || (v.modo === 'nueve' && cfg.variants.parejasNueve !== 'no' && (cfg.seats.length === 4 || cfg.seats.length === 6));
    return create(cfg.seats.length, v, seed, pairs);
  },
  summary,
  thumb,
  view: DominoAnyView,
  art: () => [[tableArt(), BW, 972]],
};
