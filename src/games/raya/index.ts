import { finish } from '../../ui/materials';
/** Cuatro en raya (y tres, cinco y grande para tres) en pantalla: columnas, caída y raya de tiza. */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, RayaPhoneView } from '../../remote/protocol';
import type { SavedTable } from '../../core/save';
import { bakeCanvas, bakeImg } from '../../ui/bake';
import { h } from '../../ui/dom';
import { confetti, stars } from '../../ui/fx';
import { tokenSvg } from '../../ui/shapes';
import { GameView, type GameDef, pausedMsg, type Voz } from '../base';
import { makeMatch, matchLine, matchResultText } from '../duel';
import { countMove, recordResult, seatFor, type Match } from '../match';
import type { PanelButton, Summary, TableConfig } from '../types';
import { chooseMove } from './ai';
import { apply, create, dropRow, legalMoves, threats, type RayaVariants, type RState } from './rules';

const BX = 96;
const BY = 54;
const INK = '#2B211B';

interface RayaState {
  m: Match;
  g: RState;
  modo: RayaVariants['modo'];
}

function modoOf(cfg: TableConfig): RayaVariants['modo'] {
  const v = cfg.variants.modo;
  return v === 'tres' || v === 'cinco' || v === 'grande' ? v : 'cuatro';
}

/** Tablero ancho (1100 × 972): el marco crece hasta tocar el alto o el ancho. */
const BW = 1100;

function geo(g: RState): { cell: number; x0: number; y0: number } {
  const top = g.gravity ? 1 : 0;
  const cell = Math.floor(Math.min((BW - 70) / g.cols, (940 - (top ? 100 : 0)) / g.rows));
  const x0 = (BW - cell * g.cols) / 2;
  const y0 = top ? 972 - 16 - cell * g.rows : (972 - cell * g.rows) / 2;
  return { cell, x0, y0 };
}

function frameSvg(g: RState): string {
  const { cell, x0, y0 } = geo(g);
  const w = cell * g.cols;
  const hh = cell * g.rows;
  if (!g.gravity) {
    const lines: string[] = [];
    for (let i = 1; i < 3; i++) {
      lines.push(`<path d="M${x0 + i * cell} ${y0 + 20} V${y0 + hh - 20}" stroke="#FFF8E7" stroke-width="12" stroke-linecap="round"/>`);
      lines.push(`<path d="M${x0 + 20} ${y0 + i * cell} H${x0 + w - 20}" stroke="#FFF8E7" stroke-width="12" stroke-linecap="round"/>`);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="972" viewBox="0 0 ${BW} 972">${finish('oak', '#c58d54', '#94602f', '#643b1c')}${finish('slate', '#35705a', '#265a47', '#1a4537')}<rect x="${x0 - 14}" y="${y0 - 14}" width="${w + 28}" height="${hh + 28}" rx="26" fill="url(#oak)" stroke="${INK}" stroke-width="5"/><rect x="${x0 + 8}" y="${y0 + 8}" width="${w - 16}" height="${hh - 16}" rx="10" fill="url(#slate)" stroke="#3a2213" stroke-width="5"/><path d="M${x0 + 60} ${y0 + 90}q${w * 0.3} -50 ${w * 0.62} 6M${x0 + w * 0.3} ${y0 + hh - 70}q${w * 0.3} 40 ${w * 0.55} -30" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" opacity=".05"/>${lines.join('')}</svg>`;
  }
  let holes = '';
  let rims = '';
  for (let r = 0; r < g.rows; r++)
    for (let c = 0; c < g.cols; c++) {
      const cx = x0 + c * cell + cell / 2;
      const cy = y0 + r * cell + cell / 2;
      const rr = cell * 0.4;
      const radius = rr + 4;
      rims += `<g transform="translate(${cx} ${cy})" fill="none" stroke-width="5">
<path d="M${-radius} 0a${radius} ${radius} 0 0 1 ${2 * radius} 0" stroke="#102d6f"/>
<path d="M${-radius} 0a${radius} ${radius} 0 0 0 ${2 * radius} 0" stroke="#83caff"/></g>`;
      holes += ` M${cx - rr} ${cy} a${rr} ${rr} 0 1 0 ${2 * rr} 0 a${rr} ${rr} 0 1 0 ${-2 * rr} 0 Z`;
    }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="972" viewBox="0 0 ${BW} 972">${finish('blue', '#418be9', '#1d5bc8', '#123782')}<path fill-rule="evenodd" d="M${x0 + 10} ${y0 - 14} h${w - 20} q24 0 24 24 v${hh - 20} q0 24 -24 24 h${20 - w} q-24 0 -24 -24 v${20 - hh} q0 -24 24 -24Z${holes}" fill="url(#blue)" stroke="${INK}" stroke-width="5"/><path d="M${x0 + 4} ${y0 + hh - 30}V${y0 + 14}q0 -20 20 -20H${x0 + w - 30}" fill="none" stroke="#b9dcff" stroke-width="5" stroke-linecap="round" opacity=".75"/>${rims}<rect x="${x0 - 30}" y="${y0 + hh - 2}" width="${w + 60}" height="16" rx="8" fill="#123577" stroke="${INK}" stroke-width="4"/><path d="M${x0 - 20} ${y0 + hh + 3}H${x0 + w + 20}" stroke="#6fa8f0" stroke-width="3" stroke-linecap="round"/></svg>`;
}

function backSvg(g: RState): string {
  if (!g.gravity) return `<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="972"></svg>`;
  const { cell, x0, y0 } = geo(g);
  // Fondo de cada hueco: arriba, la sombra que echa el marco; el resto, crema.
  let wells = '';
  for (let r = 0; r < g.rows; r++)
    for (let c = 0; c < g.cols; c++) {
      const cx = x0 + (c + 0.5) * cell;
      const cy = y0 + (r + 0.5) * cell;
      wells += `<circle cx="${cx}" cy="${cy + cell * 0.045}" r="${cell * 0.4}" fill="#dfcba0"/><circle cx="${cx}" cy="${cy + cell * 0.09}" r="${cell * 0.4}" fill="#F6EACF"/>`;
    }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="972" viewBox="0 0 ${BW} 972"><rect x="${x0}" y="${y0}" width="${cell * g.cols}" height="${cell * g.rows}" fill="#b89b68"/>${wells}</svg>`;
}

const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

class RayaView extends GameView<RayaState> {
  pieces!: HTMLElement;
  frame!: HTMLElement;
  backImg!: HTMLElement;
  hits: HTMLElement;
  marks: HTMLElement;
  over: HTMLElement;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'raya', BW);
    this.panel.classList.add('duelo');
    this.hits = h('div', { class: 'layer', 'data-cycle-root': 'lr' });
    this.marks = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.over = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.build();
  }

  build(): void {
    const g = this.g;
    this.backImg = bakeCanvas(backSvg(g), BW, 972, 'board-img');
    this.frame = bakeCanvas(frameSvg(g), BW, 972, 'board-img', 'Tablero');
    this.pieces = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.board.replaceChildren(this.backImg, this.marks, this.pieces, this.frame, this.over, this.hits);
  }

  get g(): RState {
    return this.state.g;
  }

  matchSide(gs: number): number {
    return (gs + this.state.m.starter) % this.state.m.sides.length;
  }

  seatOfSide(gs: number): number {
    return seatFor(this.state.m, this.matchSide(gs));
  }

  identity(gs: number): number {
    return this.seat(this.state.m.sides[this.matchSide(gs)][0]).identity;
  }

  sideName(gs: number): string {
    return this.state.m.sides[this.matchSide(gs)].map((i) => this.name(i)).join(' y ');
  }

  pos(cell: number): { x: number; y: number; size: number } {
    const { cell: cs, x0, y0 } = geo(this.g);
    const size = Math.round(cs * (this.g.gravity ? 0.78 : 0.7));
    const r = Math.floor(cell / this.g.cols);
    const c = cell % this.g.cols;
    return { x: x0 + c * cs + (cs - size) / 2, y: y0 + r * cs + (cs - size) / 2, size };
  }

  token(gs: number, cell: number): HTMLElement {
    const p = this.pos(cell);
    const el = h('div', { class: 'piece' });
    el.append(bakeImg(tokenSvg(this.identity(gs), p.size)));
    el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    return el;
  }

  render(): void {
    const g = this.g;
    this.pieces.replaceChildren(...g.cells.map((v, i) => (v ? this.token(v - 1, i) : null)).filter((x): x is HTMLElement => !!x));
    this.marks.replaceChildren();
    this.over.replaceChildren();
    this.hits.replaceChildren();
    const ml = matchLine(this.state.m, (i) => this.name(i));
    this.setSide(
      ...Array.from({ length: g.sides }, (_, k) =>
        h('div', { style: `display:flex;align-items:center;gap:14px;${k === g.turn ? 'font-weight:700' : ''}` }, h('span', { html: tokenSvg(this.identity(k), 44) }), h('span', {}, this.sideName(k))),
      ),
      ml ? h('div', { class: 'muted' }, ml) : '',
    );
    this.setTurn(this.seatOfSide(g.turn), `${IDENTITIES[this.identity(g.turn)].colorName} · ${IDENTITIES[this.identity(g.turn)].shapeName}`);
    this.diceBox.replaceChildren();
  }

  cancelSelection(): boolean {
    return false;
  }

  resume(): void {
    if (!this.alive) return;
    this.busy = false;
    if (this.state.m.over) {
      void this.end();
      return;
    }
    const g = this.g;
    if (g.winner !== -1) {
      void this.gameOver(g);
      return;
    }
    this.turnTick(threats(g, g.turn).length > 0 || g.moves.length > g.cells.length * 0.6);
    const seat = this.seatOfSide(g.turn);
    if (this.isMachine(seat)) {
      this.standardActions([]);
      this.say(`${this.name(seat)} piensa…`, '', false);
      this.later(this.thinkTime(), () => {
        const lvl = this.seat(seat).level ?? 'tertulia';
        const m = chooseMove(this.g, lvl, Date.now(), lvl === 'maestro' ? 1200 : 500);
        if (m !== null) void this.doMove(m);
      });
      return;
    }
    this.humanTurn();
  }

  humanTurn(): void {
    const g = this.g;
    const { cell, x0, y0 } = geo(g);
    const moves = legalMoves(g);
    const hint = this.app.settings.hints ? chooseMove(g, 'tertulia', 1) : null;
    const btns = moves.map((m, k) => {
      const style = g.gravity
        ? `left:${x0 + m * cell}px;top:${y0 - 110}px;width:${cell}px;height:${cell * g.rows + 110}px;border-radius:18px`
        : `left:${x0 + (m % 3) * cell + 10}px;top:${y0 + Math.floor(m / 3) * cell + 10}px;width:${cell - 20}px;height:${cell - 20}px;border-radius:18px`;
      return h('button', {
        class: `hit focusable${hint === m ? ' ring' : ''}`,
        type: 'button',
        'data-cycle': g.gravity ? true : undefined,
        'data-order': k,
        'data-focus-key': `c-${m}`,
        'aria-label': g.gravity ? `Columna ${m + 1}` : `Casilla ${m + 1}`,
        style,
        onfocus: () => this.preview(m),
        onclick: () => {
          if (this.busy) return;
          this.undoState = this.state;
          void this.doMove(m);
        },
      });
    });
    this.hits.replaceChildren(...btns);
    this.say(`${this.name(this.seatOfSide(g.turn))}: ${g.gravity ? 'elige columna con las flechas y pulsa OK.' : 'elige casilla y pulsa OK.'}`, '', false);
    this.standardActions([]);
    const mid = btns[Math.floor(btns.length / 2)];
    const first = btns.find((b) => b.classList.contains('ring')) ?? mid;
    setTimeout(() => first?.isConnected && first.focus({ preventScroll: true }), 30);
  }

  preview(m: number): void {
    const g = this.g;
    const cell = g.gravity ? dropRow(g, m) : m;
    if (cell < 0) return;
    const p = this.pos(cell);
    const ghost = h('div', { class: 'ghost', style: `transform:translate(${p.x}px, ${p.y}px)`, html: tokenSvg(this.identity(g.turn), p.size, { ghost: true }) });
    const els: HTMLElement[] = [ghost];
    if (g.gravity) {
      const top = this.pos(m);
      els.push(h('div', { class: 'ghost', style: `transform:translate(${top.x}px, ${Math.max(0, top.y - geo(g).cell - 4)}px);opacity:1`, html: tokenSvg(this.identity(g.turn), p.size) }));
    }
    this.over.replaceChildren(...els);
  }

  async doMove(m: number): Promise<void> {
    if (!this.alive) return;
    this.busy = true;
    this.hits.replaceChildren();
    this.over.replaceChildren();
    const g = this.g;
    const gs = g.turn;
    const seat = this.seatOfSide(gs);
    if (this.isMachine(seat)) this.undoState = null;
    const cell = g.gravity ? dropRow(g, m) : m;
    const el = this.token(gs, cell);
    this.pieces.append(el);
    const p = this.pos(cell);
    if (g.gravity && this.app.speed > 0) {
      const startY = Math.max(0, this.pos(m).y - geo(g).cell - 4);
      this.sfx('swish');
      await el
        .animate(
          [
            { transform: `translate(${p.x}px, ${startY}px)` },
            { transform: `translate(${p.x}px, ${p.y}px)`, offset: 0.8, easing: 'ease-out' },
            { transform: `translate(${p.x}px, ${p.y - 14}px)`, offset: 0.9 },
            { transform: `translate(${p.x}px, ${p.y}px)` },
          ],
          { duration: this.dur(260 + Math.floor(cell / g.cols) * 50), easing: 'ease-in' },
        )
        .finished.catch(() => undefined);
    }
    this.sfx(g.gravity ? 'clonc' : 'chalk');
    const g2 = apply(g, m);
    this.state = { ...this.state, g: g2, m: countMove(this.state.m, this.matchSide(gs)) };
    this.commit(this.state);
    if (g2.winner !== -1) {
      this.render();
      await this.gameOver(g2);
      return;
    }
    this.render();
    const danger = threats(g2, gs).length >= 2;
    this.say(`${this.name(seat)} juega ${g.gravity ? `en la columna ${m + 1}` : 'su ficha'}.`, danger ? pick(['Doble amenaza… esto huele a raya.', '¡Ojo, que vienen dos!']) : '', this.isMachine(seat));
    await this.wait(this.dur(200));
    this.resume();
  }

  drawLine(g: RState): void {
    if (!g.line.length) return;
    const a = this.pos(g.line[0]);
    const b = this.pos(g.line[g.line.length - 1]);
    const s = a.size / 2;
    this.over.replaceChildren(
      h('div', {
        style: 'position:absolute;inset:0',
        html: `<svg width="${BW}" height="972" viewBox="0 0 ${BW} 972"><path d="M${a.x + s} ${a.y + s} L${b.x + s} ${b.y + s}" stroke="#FFF8E7" stroke-width="22" stroke-linecap="round" opacity=".92"/><path d="M${a.x + s} ${a.y + s} L${b.x + s} ${b.y + s}" stroke="${INK}" stroke-width="4" stroke-dasharray="2 14" stroke-linecap="round"/></svg>`,
      }),
    );
    this.sfx('chalk');
    const mid = this.pos(g.line[Math.floor(g.line.length / 2)]);
    stars(BX + mid.x + s, BY + mid.y + s, true);
  }

  async gameOver(g: RState): Promise<void> {
    this.busy = true;
    this.hits.replaceChildren();
    const winnerSide = g.winner >= 0 ? this.matchSide(g.winner) : -1;
    this.drawLine(g);
    const text = g.winner >= 0 ? `¡${this.sideName(g.winner)} hace ${g.need === 3 ? 'tres' : g.need === 5 ? 'cinco' : 'cuatro'} en raya!` : 'Tablero lleno: empate.';
    this.say(text, g.winner >= 0 ? pick(['¡Raya!', 'Y con tiza, para que conste.']) : 'Nadie cede.');
    await this.wait(1400);
    const m2 = recordResult(this.state.m, winnerSide);
    const sides = m2.over ? this.state.g.sides : m2.sides.length;
    this.state = { ...this.state, m: m2, g: create(this.state.modo, sides) };
    this.undoState = null;
    this.commit(this.state);
    if (m2.over) {
      await this.end();
      return;
    }
    confetti(undefined, undefined, false, 10);
    const next = `Siguiente: ${m2.sides.map((s) => s.map((i) => this.name(i)).join(' y ')).join(' contra ')}.`;
    await this.app.notice(g.winner >= 0 ? '¡Raya!' : 'Empate', `${text} ${next}`, 'Seguir', { aside: true });
    this.build();
    this.render();
    this.resume();
  }

  async end(): Promise<void> {
    const m = this.state.m;
    const r = matchResultText(m, (i) => this.name(i));
    const facts: string[] = [];
    const ml = matchLine(m, (i) => this.name(i));
    if (ml) facts.push(ml);
    facts.push(`${m.results.length} ${m.results.length === 1 ? 'partida' : 'partidas'}`);
    if (m.mode === 'rey' && m.bestStreak[0] >= 0) facts.push(`Mejor racha: ${this.name(m.bestStreak[0])}, ${m.bestStreak[1]} seguidas`);
    await this.finish({ winner: r.winner, identity: r.winners.length ? this.seat(r.winners[0]).identity : -1, motto: r.winners.length ? undefined : 'Tablas, y todos amigos', facts, winners: r.winners });
  }
}

/**
 * Cuatro en raya «Cada uno con su móvil»: en tu turno, el móvil enseña el tablero y tocas la
 * columna (o la casilla, en el tres en raya). La ficha cae en la tele.
 */
class RayaRemoteView extends RayaView implements RemoteGame {
  phones: PhoneTable;
  flowing = false;
  lastText = '';
  between = false;

  constructor(app: App, table: SavedTable) {
    super(app, table);
    this.phones = new PhoneTable(this);
    this.undoState = null;
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (this.alive && !this.busy) this.showTurn();
  }

  commit(state: RayaState): void {
    super.commit(state);
    this.phones?.hub.publish();
  }

  standardActions(extra: PanelButton[], focus?: string): void {
    this.undoState = null;
    super.standardActions(extra, focus);
  }

  say(text: string, saying = '', voice: Voz = true): void {
    super.say(text, saying, voice);
    if (!/^(Le toca a|Cada uno escanea)/.test(text) && !text.endsWith('piensa…')) this.lastText = text;
    this.phones?.hub.publish();
  }

  pause(): void {
    this.phones.pause([], () => this.resume());
  }

  swapSeat(i: number, seat: Seat): void {
    this.phones.swapSeat(i, seat);
    super.swapSeat(i, seat);
  }

  key(): string {
    return `${this.state.m.gameNo}.${this.g.moves.length}.${this.g.turn}`;
  }

  showTurn(): void {
    const g = this.g;
    if (g.winner !== -1 || this.state.m.over) return;
    const seat = this.seatOfSide(g.turn);
    if (this.isMachine(seat)) return;
    const st = this.phones.status(seat);
    this.setTurn(seat, st === 'Con su móvil' ? 'Elige en su móvil' : st);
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
      ok = await this.phones.ensure();
    } finally {
      this.flowing = false;
    }
    if (!this.alive) return;
    if (!ok) {
      this.pause();
      return;
    }
    const g = this.g;
    const seat = this.seatOfSide(g.turn);
    if (this.state.m.over || g.winner !== -1 || this.isMachine(seat)) {
      super.resume();
      return;
    }
    this.busy = false;
    this.turnTick(threats(g, g.turn).length > 0 || g.moves.length > g.cells.length * 0.6);
    this.hits.replaceChildren();
    this.showTurn();
    this.say(`Le toca a ${this.name(seat)}.`, 'Elige en el móvil.', false);
    this.callTurn(seat);
    this.standardActions([]);
  }

  async gameOver(g: RState): Promise<void> {
    this.between = true;
    this.phones.hub.publish();
    try {
      await super.gameOver(g);
    } finally {
      this.between = false;
    }
  }

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (cmd.t !== 'move' && cmd.t !== 'aim') return { ok: false };
    const g = this.g;
    if (this.phones.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    if (this.state.m.over || g.winner !== -1) return { ok: false, msg: 'Esta partida ha terminado.' };
    if (this.seatOfSide(g.turn) !== seat) return { ok: false, msg: `Ahora le toca a ${this.name(this.seatOfSide(g.turn))}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la ficha aún va cayendo.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Esa jugada ya no vale: mira el tablero.' };
    const m = Number(cmd.at);
    if (!legalMoves(g).includes(m)) return { ok: false, msg: g.gravity ? 'Esa columna está llena.' : 'Esa casilla está ocupada.' };
    // El móvil como mando: mueve la ficha por encima del tablero de la tele, sin echarla.
    if (cmd.t === 'aim') {
      this.sfx('click');
      this.preview(m);
      return { ok: true };
    }
    void this.doMove(m);
    return { ok: true };
  }

  viewFor(seat: number): RayaPhoneView {
    const g = this.g;
    const st = this.state;
    const sides = Array.from({ length: g.sides }, (_, gs) => {
      const id = IDENTITIES[this.identity(gs)];
      return { name: this.sideName(gs), color: id.color, dark: id.dark, shape: id.shape, me: st.m.sides[this.matchSide(gs)].includes(seat) };
    });
    const playing = sides.some((x) => x.me);
    const myTurn = !st.m.over && g.winner === -1 && this.seatOfSide(g.turn) === seat && !this.busy;
    const r = st.m.over ? matchResultText(st.m, (i) => this.name(i)) : null;
    return {
      game: 'raya',
      key: this.key(),
      phase: st.m.over ? 'over' : this.between ? 'between' : 'play',
      cols: g.cols,
      rows: g.rows,
      need: g.need,
      gravity: g.gravity,
      cells: [...g.cells],
      sides,
      turn: g.turn,
      myTurn,
      legal: myTurn ? legalMoves(g) : [],
      playing,
      line: [...g.line],
      last: this.lastText,
      result: r ? (r.winners.length ? `Gana ${r.winner}` : 'Tablas') : '',
      score: matchLine(st.m, (i) => this.name(i)) ?? '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones.destroy();
  }
}

/** La mesa con mando o la de móviles, según la variante elegida al preparar la partida. */
const RayaAnyView = function (this: unknown, app: App, table: SavedTable) {
  return table.cfg.variants.movil === 'si' ? new RayaRemoteView(app, table) : new RayaView(app, table);
} as unknown as new (app: App, table: SavedTable) => GameView<RayaState>;

function summary(cfg: TableConfig, s: RayaState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const ml = matchLine(s.m, name);
  const sides = s.m.sides.map((x) => x.map(name).join(' y ')).join(' contra ');
  return { line: sides, leader: null, facts: [sides, ml || `${s.g.moves.length} fichas puestas`].filter(Boolean) };
}

function thumb(cfg: TableConfig, s: RayaState): string {
  const g = s.g;
  const { cell, x0, y0 } = geo(g);
  const dots = g.cells
    .map((v, i) => {
      if (!v) return '';
      const side = (v - 1 + s.m.starter) % s.m.sides.length;
      const col = IDENTITIES[cfg.seats[s.m.sides[side][0]].identity].color;
      return `<circle cx="${x0 + (i % g.cols) * cell + cell / 2}" cy="${y0 + Math.floor(i / g.cols) * cell + cell / 2}" r="${cell * 0.38}" fill="${col}"/>`;
    })
    .join('');
  return frameSvg(g).replace(`width="${BW}" height="972"`, 'width="200" height="200"').replace('<path fill-rule', `<rect x="0" y="0" width="${BW}" height="972" fill="#F3E6C8"/>${dots}<path fill-rule`);
}

export const RAYA: GameDef<RayaState> = {
  id: 'raya',
  name: 'Cuatro en raya',
  min: 2,
  max: 6,
  create: (cfg) => {
    const modo = modoOf(cfg);
    const m = makeMatch(cfg);
    return { m, g: create(modo, m.sides.length), modo };
  },
  summary,
  thumb,
  view: RayaAnyView,
  art: (_cfg, s) => [[backSvg(s.g), BW, 972], [frameSvg(s.g), BW, 972]],
};
