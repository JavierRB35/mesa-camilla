import { checker, finish, grain } from '../../ui/materials';
/** Damas en pantalla: tablero de madera, elegir ficha y luego destino, «hay que comer». */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, DamasPhoneView } from '../../remote/protocol';
import type { SavedTable } from '../../core/save';
import { bakeCanvas, bakeImg } from '../../ui/bake';
import { h } from '../../ui/dom';
import { confetti, hop, stars } from '../../ui/fx';
import { tokenSvg } from '../../ui/shapes';
import { arc, GameView, type GameDef, pausedMsg, type Voz } from '../base';
import { makeMatch, matchLine, matchResultText } from '../duel';
import { countMove, recordResult, seatFor, type Match } from '../match';
import type { PanelButton, Summary, TableConfig } from '../types';
import { chooseMove } from './ai';
import { agreeDraw, apply, coord, count, create, evaluate, legalMoves, sideOf, type DamasVariants, type DMove, type DState } from './rules';

const BX = 96;
const BY = 54;
const M = 30;
const INK = '#2B211B';

interface DamasState {
  m: Match;
  g: DState;
  v: DamasVariants;
}

function variantsOf(cfg: TableConfig): DamasVariants {
  const v = cfg.variants;
  return { dama: v.dama === 'corta' ? 'corta' : 'larga', tablero: v.tablero === '10' ? 10 : 8, captura: v.captura === 'libre' ? 'libre' : 'maxima', quick: cfg.quick };
}

const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const LINES = {
  capture: ['¡Zas! Una menos.', 'Esa no la vio venir.', 'Comida y bien comida.'],
  multi: ['¡Qué barrida!', '¡Racimo!', 'Como quien recoge la mesa.'],
  crown: ['¡Coronada! Ya es dama.', 'Llegó a palacio.'],
};

function boardSvg(n: number): string {
  const cell = (972 - 2 * M) / n;
  const parts: string[] = [`<rect x="0" y="0" width="972" height="972" rx="26" fill="#6B4423" stroke="${INK}" stroke-width="6"/>`];
  parts.push(finish('walnut', '#995835', '#824528', '#69361f'), finish('maple', '#ffeec5', '#f4d6a5', '#dfb479'), grain());
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const dark = (r + c) % 2 === 1;
      parts.push(`<rect x="${M + c * cell}" y="${M + r * cell}" width="${cell}" height="${cell}" fill="${dark ? 'url(#walnut)' : 'url(#maple)'}"/>`);
    }
  parts.push(`<rect x="${M}" y="${M}" width="${n * cell}" height="${n * cell}" fill="url(#grain)"/>
<rect x="5" y="5" width="962" height="962" rx="21" fill="none" stroke="#e1ae61" stroke-width="3"/>`);
  parts.push(`<rect x="${M}" y="${M}" width="${n * cell}" height="${n * cell}" fill="none" stroke="${INK}" stroke-width="4"/>`);
  for (let i = 0; i < n; i++) {
    parts.push(`<text x="${M + i * cell + cell / 2}" y="${972 - 7}" text-anchor="middle" font-family="Atkinson Hyperlegible, sans-serif" font-size="22" font-weight="700" fill="#F3E6C8">${'ABCDEFGHIJ'[i]}</text>`);
    parts.push(`<text x="${M / 2}" y="${M + i * cell + cell / 2 + 8}" text-anchor="middle" font-family="Atkinson Hyperlegible, sans-serif" font-size="22" font-weight="700" fill="#F3E6C8">${n - i}</text>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="972" height="972" viewBox="0 0 972 972">${parts.join('')}</svg>`;
}

function crownSvg(x: number, y: number, s: number, fill: string): string {
  return `<path transform="translate(${x} ${y}) scale(${s})" d="M-14 6 L-16 -8 L-7 -1 L0 -12 L7 -1 L16 -8 L14 6 Z" fill="${fill}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
}

function pieceSvg(p: number, size: number, identity: number | null): string {
  const king = Math.abs(p) === 2;
  if (identity !== null) {
    const base = tokenSvg(identity, size);
    return king ? base.replace('</svg>', `${crownSvg(50, 50, 1.4, '#F7D046')}</svg>`) : base;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${checker(p > 0)}${king ? crownSvg(50, 50, 1.5, '#F7D046') : ''}</svg>`;
}

class DamasView extends GameView<DamasState> {
  n: number;
  cell: number;
  ps: number;
  pieces: HTMLElement;
  hits: HTMLElement;
  marks: HTMLElement;
  /** Encima de las fichas: las cruces de las que se comen (debajo no se veían). */
  over: HTMLElement;
  selected: number | null = null;
  imgCache = new Map<string, string>();

  constructor(app: App, table: SavedTable) {
    super(app, table, 'damas');
    this.panel.classList.add('duelo');
    this.n = this.state.g.n;
    this.cell = (972 - 2 * M) / this.n;
    this.ps = Math.round(this.cell * 0.82);
    this.board.append(bakeCanvas(boardSvg(this.n), 972, 972, 'board-img', 'Tablero de damas'));
    this.marks = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.pieces = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.over = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.hits = h('div', { class: 'layer' });
    this.board.append(this.marks, this.pieces, this.over, this.hits);
  }

  get g(): DState {
    return this.state.g;
  }

  /** Lado del encuentro que lleva las claras (0) o las oscuras (1). */
  matchSide(color: 0 | 1): number {
    return color === 0 ? this.state.m.starter : 1 - this.state.m.starter;
  }

  seatOf(color: 0 | 1): number {
    return seatFor(this.state.m, this.matchSide(color));
  }

  sideName(color: 0 | 1): string {
    return this.state.m.sides[this.matchSide(color)].map((i) => this.name(i)).join(' y ');
  }

  identityFor(color: 0 | 1): number | null {
    if (this.cfg.variants.formas !== 'si') return null;
    return this.seat(this.state.m.sides[this.matchSide(color)][0]).identity;
  }

  center(sq: number): { x: number; y: number } {
    const r = Math.floor(sq / this.n);
    const c = sq % this.n;
    return { x: M + c * this.cell + this.cell / 2, y: M + r * this.cell + this.cell / 2 };
  }

  tl(sq: number): { x: number; y: number } {
    const c = this.center(sq);
    return { x: c.x - this.ps / 2, y: c.y - this.ps / 2 };
  }

  pieceUrl(p: number): string {
    const id = this.identityFor(p > 0 ? 0 : 1);
    const k = `${p}:${id}`;
    let u = this.imgCache.get(k);
    if (!u) {
      u = pieceSvg(p, this.ps, id);
      this.imgCache.set(k, u);
    }
    return u;
  }

  render(): void {
    const g = this.g;
    const els: HTMLElement[] = [];
    g.board.forEach((p, sq) => {
      if (!p) return;
      const el = h('div', { class: 'piece', 'data-sq': sq });
      el.append(bakeImg(this.pieceUrl(p)));
      const q = this.tl(sq);
      el.style.transform = `translate(${q.x}px, ${q.y}px)`;
      els.push(el);
    });
    this.pieces.replaceChildren(...els);
    this.marks.replaceChildren();
    this.over.replaceChildren();
    this.hits.replaceChildren();
    const light = count(g, 0);
    const dark = count(g, 1);
    const ml = matchLine(this.state.m, (i) => this.name(i));
    this.setSide(
      h('div', { style: g.turn === 0 ? 'font-weight:700' : '' }, `Claras: ${this.sideName(0)} · ${light.men + light.kings} fichas${light.kings ? ` (${light.kings} damas)` : ''}`),
      h('div', { style: g.turn === 1 ? 'font-weight:700' : '' }, `Oscuras: ${this.sideName(1)} · ${dark.men + dark.kings} fichas${dark.kings ? ` (${dark.kings} damas)` : ''}`),
      ml ? h('div', { class: 'muted' }, ml) : '',
    );
    const seat = this.seatOf(g.turn);
    this.setTurn(seat, g.turn === 0 ? 'Juega con las claras' : 'Juega con las oscuras');
    this.diceBox.replaceChildren();
  }

  cancelSelection(): boolean {
    if (this.selected === null) return false;
    this.selected = null;
    this.render();
    this.humanTurn();
    return true;
  }

  pauseExtras(): PanelButton[] {
    if (this.isMachine(this.seatOf(this.g.turn)) || this.g.result !== -1) return [];
    return [{ label: 'Ofrecer tablas', key: 'tablas', onClick: () => void this.offerDraw() }];
  }

  async offerDraw(): Promise<void> {
    const other = (1 - this.g.turn) as 0 | 1;
    const seat = this.seatOf(other);
    let ok: boolean;
    if (this.isMachine(seat)) {
      ok = evaluate(this.g, other) <= 40;
      await this.app.notice(ok ? 'Tablas aceptadas' : 'Tablas rechazadas', ok ? `${this.name(seat)} acepta las tablas.` : `${this.name(seat)} dice que no: «todavía tengo partida».`);
    } else ok = await this.app.confirm('¿Tablas?', `${this.name(this.seatOf(this.g.turn))} ofrece tablas a ${this.name(seat)}.`, 'Aceptar tablas', 'Seguir jugando');
    if (ok) await this.gameOver(agreeDraw(this.g));
  }

  resume(): void {
    if (!this.alive) return;
    this.busy = false;
    this.selected = null;
    if (this.state.m.over) {
      void this.end();
      return;
    }
    const g = this.g;
    if (g.result !== -1) {
      void this.gameOver(g);
      return;
    }
    this.turnTick(count(g, 0).men + count(g, 0).kings <= 3 || count(g, 1).men + count(g, 1).kings <= 3);
    const seat = this.seatOf(g.turn);
    if (this.isMachine(seat)) {
      this.standardActions([]);
      this.say(`${this.name(seat)} piensa…`, '', false);
      this.later(this.thinkTime(), () => {
        const lvl = this.seat(seat).level ?? 'tertulia';
        const m = chooseMove(this.g, lvl, Date.now(), lvl === 'maestro' ? 1200 : 500);
        if (m) void this.doMove(m);
      });
      return;
    }
    this.humanTurn();
  }

  humanTurn(): void {
    const g = this.g;
    const moves = legalMoves(g);
    const froms = [...new Set(moves.map((m) => m.from))].sort((a, b) => a - b);
    const mustEat = moves.some((m) => m.caps.length);
    const hint = this.app.settings.hints ? chooseMove(g, 'tertulia', 1) : null;
    const size = this.cell;
    const btns = froms.map((sq) => {
      const c = this.center(sq);
      return h('button', {
        class: `hit focusable${hint && hint.from === sq ? ' ring' : ''}`,
        type: 'button',
        'data-focus-key': `d-${sq}`,
        'aria-label': `Ficha de la ${coord(this.n, sq)}`,
        style: `left:${c.x - size / 2}px;top:${c.y - size / 2}px;width:${size}px;height:${size}px;border-radius:14px`,
        onfocus: () => this.showTargets(moves.filter((m) => m.from === sq)),
        onclick: () => this.select(sq, moves.filter((m) => m.from === sq)),
      });
    });
    this.hits.replaceChildren(...btns);
    this.say(mustEat ? 'Hay que comer.' : `${this.name(this.seatOf(g.turn))}: elige ficha y pulsa OK.`, mustEat ? (moves[0].caps.length > 1 ? `La que más come: ${moves[0].caps.length} fichas.` : '') : '', false);
    this.standardActions([]);
    const first = btns.find((b) => b.classList.contains('ring')) ?? btns[0];
    setTimeout(() => first?.isConnected && first.focus({ preventScroll: true }), 30);
  }

  showTargets(ms: DMove[]): void {
    this.over.replaceChildren();
    this.marks.replaceChildren(
      ...ms.map((m) => {
        const c = this.center(m.path[m.path.length - 1]);
        return h('div', { class: 'pathdot', style: `transform:translate(${c.x}px, ${c.y}px) scale(1.6)` });
      }),
    );
  }

  select(sq: number, ms: DMove[]): void {
    if (this.busy) return;
    this.selected = sq;
    this.sfx('click');
    const byDest = new Map<number, DMove[]>();
    for (const m of ms) {
      const d = m.path[m.path.length - 1];
      byDest.set(d, [...(byDest.get(d) ?? []), m]);
    }
    const size = this.cell;
    const btns = [...byDest].map(([d, list]) => {
      const c = this.center(d);
      return h('button', {
        class: 'hit focusable',
        type: 'button',
        'data-focus-key': `t-${d}`,
        'aria-label': `Mover a la ${coord(this.n, d)}`,
        style: `left:${c.x - size / 2}px;top:${c.y - size / 2}px;width:${size}px;height:${size}px;border-radius:14px`,
        onfocus: () => this.showRoute(list[0]),
        onclick: () => void this.chooseRoute(list),
      });
    });
    const back = this.center(sq);
    this.hits.replaceChildren(...btns);
    this.over.replaceChildren();
    this.marks.replaceChildren(this.selBox(sq));
    this.say('¿Adónde? Atrás para elegir otra ficha.', '', false);
    setTimeout(() => btns[0]?.isConnected && btns[0].focus({ preventScroll: true }), 30);
  }

  /** Marco dorado en la casilla de la ficha elegida (con el mando o desde el móvil). */
  selBox(sq: number): HTMLElement {
    const c = this.center(sq);
    const size = this.cell;
    return h('div', { class: 'ghost', style: `left:${c.x - size / 2}px;top:${c.y - size / 2}px;width:${size}px;height:${size}px;border:6px solid var(--oro);border-radius:14px;opacity:1` });
  }

  showRoute(m: DMove): void {
    const keep = this.marks.firstElementChild;
    const dots = [m.from, ...m.path].slice(1).map((sq) => {
      const c = this.center(sq);
      return h('div', { class: 'pathdot', style: `transform:translate(${c.x}px, ${c.y}px) scale(1.6)` });
    });
    const caps = m.caps.map((sq) => {
      const c = this.center(sq);
      return h('div', { class: 'badge', style: `transform:translate(${c.x}px, ${c.y}px)`, html: '<svg viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r="26" fill="#D7322B" stroke="#2B211B" stroke-width="4"/><path d="M20 20 L44 44 M44 20 L20 44" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>' });
    });
    this.marks.replaceChildren(...(keep ? [keep] : []), ...dots);
    this.over.replaceChildren(...caps);
  }

  async chooseRoute(list: DMove[]): Promise<void> {
    let m = list[0];
    if (list.length > 1) {
      const i = await this.app.choose<number>(
        '¿Por dónde?',
        list.map((x, k) => ({ value: k, label: `Camino ${k + 1}`, sub: `come en ${x.caps.map((c) => coord(this.n, c)).join(', ')}` })),
        { cancel: 'Volver' },
      );
      if (i === null) return;
      m = list[i];
    }
    this.undoState = this.state;
    void this.doMove(m);
  }

  async doMove(mv: DMove): Promise<void> {
    if (!this.alive) return;
    this.busy = true;
    this.selected = null;
    this.hits.replaceChildren();
    this.marks.replaceChildren();
    this.over.replaceChildren();
    const g = this.g;
    const side = this.matchSide(g.turn);
    const seat = this.seatOf(g.turn);
    if (this.isMachine(seat)) this.undoState = null;
    const el = this.pieces.querySelector<HTMLElement>(`[data-sq="${mv.from}"]`);
    let from = mv.from;
    this.sfx(mv.caps.length ? 'clac' : 'slide');
    for (const sq of mv.path) {
      if (el) await arc(el, this.tl(from), this.tl(sq), this.dur(mv.caps.length ? 320 : 380), mv.caps.length ? 60 : 16);
      from = sq;
      if (mv.caps.length) this.sfx('clac');
    }
    for (const c of mv.caps) {
      const victim = this.pieces.querySelector<HTMLElement>(`[data-sq="${c}"]`);
      if (victim) await victim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: this.dur(220) || 1, fill: 'forwards' }).finished.catch(() => undefined);
    }
    const g2 = apply(g, mv);
    const to = mv.path[mv.path.length - 1];
    const ct = this.center(to);
    if (mv.crown) {
      this.sfx('crown');
      stars(BX + ct.x, BY + ct.y);
    }
    this.state = { ...this.state, m: countMove(this.state.m, side), g: g2 };
    this.commit(this.state);
    this.render();
    const who = this.name(seat);
    if (mv.crown) this.say(`${who} corona en la ${coord(this.n, to)}.`, pick(LINES.crown));
    else if (mv.caps.length > 1) this.say(`${who} come ${mv.caps.length} de una vez.`, pick(LINES.multi));
    else if (mv.caps.length) this.say(`${who} come en la ${coord(this.n, mv.caps[0])}.`, pick(LINES.capture));
    else this.say(`${who} mueve a la ${coord(this.n, to)}.`, '', this.isMachine(seat));
    if (g2.result !== -1) {
      await this.wait(this.dur(600));
      await this.gameOver(g2);
      return;
    }
    await this.wait(this.dur(250));
    this.resume();
  }

  async gameOver(g: DState): Promise<void> {
    this.busy = true;
    const winnerSide = g.result === 2 ? -1 : this.matchSide(g.result as 0 | 1);
    const text = g.result === 2 ? `Tablas (${g.reason}).` : `Gana ${this.state.m.sides[winnerSide].map((i) => this.name(i)).join(' y ')} (${g.reason === 'sin fichas' ? 'el rival se ha quedado sin fichas' : 'el rival no puede mover'}).`;
    if (g.result !== 2) {
      this.pieces.querySelectorAll<HTMLElement>('.piece').forEach((el, i) => {
        const sq = Number(el.dataset.sq);
        if (sideOf(g.board[sq]) === g.result) hop(el, i * 40, 26, true);
      });
    }
    const m2 = recordResult(this.state.m, winnerSide);
    this.state = { ...this.state, m: m2, g: create(this.state.v) };
    this.undoState = null;
    this.commit(this.state);
    if (m2.over) {
      this.say(text, '', true);
      await this.wait(1200);
      await this.end();
      return;
    }
    confetti(undefined, undefined, false, 10);
    const next = `Siguiente partida: ${m2.sides.map((s) => s.map((i) => this.name(i)).join(' y ')).join(' contra ')}.`;
    await this.app.notice(g.result === 2 ? 'Tablas' : '¡Partida!', `${text} ${next}`, 'Seguir', { aside: true });
    this.render();
    this.resume();
  }

  async end(): Promise<void> {
    const m = this.state.m;
    const r = matchResultText(m, (i) => this.name(i));
    const facts: string[] = [];
    const ml = matchLine(m, (i) => this.name(i));
    if (ml) facts.push(ml);
    facts.push(`${m.results.length} ${m.results.length === 1 ? 'partida' : 'partidas'} jugadas`);
    if (m.mode === 'rey' && m.bestStreak[0] >= 0) facts.push(`Mejor racha: ${this.name(m.bestStreak[0])}, ${m.bestStreak[1]} seguidas`);
    const id = r.winners.length ? this.seat(r.winners[0]).identity : -1;
    await this.finish({ winner: r.winner, identity: id, motto: r.winners.length ? undefined : 'Nadie pierde, nadie gana', facts, winners: r.winners });
  }
}

/**
 * Damas «Cada uno con su móvil»: el móvil enseña el tablero girado para que tus fichas queden
 * abajo. Tocas ficha, luego destino, y «Mover». Si hay que comer, solo brillan las que comen.
 */
class DamasRemoteView extends DamasView implements RemoteGame {
  phones: PhoneTable;
  flowing = false;
  lastText = '';
  between = false;
  lastMove: number[] = [];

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

  commit(state: DamasState): void {
    super.commit(state);
    this.phones?.hub.publish();
  }

  standardActions(extra: PanelButton[], focus?: string): void {
    this.undoState = null;
    super.standardActions(extra, focus);
  }

  say(text: string, saying = '', voice: Voz = true): void {
    super.say(text, saying, voice);
    if (!/^(Le toca a|Cada uno escanea|Hay que comer|¿Adónde)/.test(text) && !text.endsWith('piensa…') && !text.endsWith('pulsa OK.')) this.lastText = text;
    this.phones?.hub.publish();
  }

  pause(): void {
    this.phones.pause(this.pauseExtras(), () => this.resume());
  }

  swapSeat(i: number, seat: Seat): void {
    this.phones.swapSeat(i, seat);
    super.swapSeat(i, seat);
  }

  key(): string {
    return `${this.state.m.gameNo}.${this.g.plies}.${this.g.turn}`;
  }

  showTurn(): void {
    const g = this.g;
    if (g.result !== -1 || this.state.m.over) return;
    const seat = this.seatOf(g.turn);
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
    const seat = this.seatOf(g.turn);
    if (this.state.m.over || g.result !== -1 || this.isMachine(seat)) {
      super.resume();
      return;
    }
    this.busy = false;
    this.selected = null;
    this.turnTick(count(g, 0).men + count(g, 0).kings <= 3 || count(g, 1).men + count(g, 1).kings <= 3);
    this.hits.replaceChildren();
    this.marks.replaceChildren();
    this.over.replaceChildren();
    this.showTurn();
    const mustEat = legalMoves(g).some((m) => m.caps.length);
    this.say(`Le toca a ${this.name(seat)}.`, mustEat ? 'Hay que comer. Elige en el móvil.' : 'Elige en el móvil.', false);
    this.callTurn(seat);
    this.standardActions([]);
  }

  async doMove(mv: DMove): Promise<void> {
    this.lastMove = [mv.from, ...mv.path];
    await super.doMove(mv);
  }

  async gameOver(g: DState): Promise<void> {
    this.between = true;
    this.phones.hub.publish();
    try {
      await super.gameOver(g);
    } finally {
      this.between = false;
      this.lastMove = [];
    }
  }

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    const g = this.g;
    if (this.phones.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    if (this.state.m.over || g.result !== -1) return { ok: false, msg: 'Esta partida ha terminado.' };
    if (this.seatOf(g.turn) !== seat) return { ok: false, msg: `Ahora le toca a ${this.name(this.seatOf(g.turn))}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la ficha aún se mueve.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Esa jugada ya no vale: mira el tablero.' };
    const moves = legalMoves(g);
    const m = moves[Number(cmd.i)];
    if (cmd.t === 'look') {
      // Señala en la tele la ficha (y el camino) que se está mirando en el móvil.
      // El marco dorado dice desde el sofá qué ficha es; los puntos, adónde va; la cruz, cuál se come.
      if (m) {
        this.marks.replaceChildren(this.selBox(m.from));
        this.showRoute(m);
      } else if (moves.some((x) => x.from === Number(cmd.from))) {
        this.showTargets(moves.filter((x) => x.from === Number(cmd.from)));
        this.marks.prepend(this.selBox(Number(cmd.from)));
      }
      return { ok: true };
    }
    if (cmd.t !== 'move' || !m) return { ok: false, msg: 'Esa jugada ya no vale.' };
    void this.doMove(m);
    return { ok: true };
  }

  viewFor(seat: number): DamasPhoneView {
    const g = this.g;
    const st = this.state;
    const colorOf = (c: 0 | 1) => st.m.sides[this.matchSide(c)].includes(seat);
    const me: -1 | 0 | 1 = colorOf(0) ? 0 : colorOf(1) ? 1 : -1;
    const myTurn = !st.m.over && g.result === -1 && this.seatOf(g.turn) === seat && !this.busy;
    const legal = myTurn ? legalMoves(g) : [];
    const r = st.m.over ? matchResultText(st.m, (i) => this.name(i)) : null;
    return {
      game: 'damas',
      key: this.key(),
      phase: st.m.over ? 'over' : this.between ? 'between' : 'play',
      n: g.n,
      board: [...g.board],
      me,
      turn: g.turn,
      myTurn,
      legal: legal.map((m) => ({ from: m.from, path: [...m.path], caps: [...m.caps] })),
      mustEat: legal.some((m) => m.caps.length > 0),
      names: [this.sideName(0), this.sideName(1)],
      lastMove: this.lastMove,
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
const DamasAnyView = function (this: unknown, app: App, table: SavedTable) {
  return table.cfg.variants.movil === 'si' ? new DamasRemoteView(app, table) : new DamasView(app, table);
} as unknown as new (app: App, table: SavedTable) => GameView<DamasState>;

function summary(cfg: TableConfig, s: DamasState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const light = count(s.g, 0);
  const dark = count(s.g, 1);
  const ls = s.m.sides[s.m.starter].map(name).join(' y ');
  const ds = s.m.sides[1 - s.m.starter].map(name).join(' y ');
  const a = light.men + light.kings;
  const b = dark.men + dark.kings;
  const line = `${ls} ${a}, ${ds} ${b}`;
  return { line, leader: a === b ? 'Van igualados' : `Va ganando ${a > b ? ls : ds}`, facts: [`Claras (${ls}): ${a} fichas`, `Oscuras (${ds}): ${b} fichas`, matchLine(s.m, name)].filter(Boolean) };
}

function thumb(_cfg: TableConfig, s: DamasState): string {
  const n = s.g.n;
  const cell = (972 - 2 * M) / n;
  const dots = s.g.board
    .map((p, sq) => {
      if (!p) return '';
      const x = M + (sq % n) * cell + cell / 2;
      const y = M + Math.floor(sq / n) * cell + cell / 2;
      return `<circle cx="${x}" cy="${y}" r="${cell * 0.38}" fill="${p > 0 ? '#F2E3C0' : '#5C3A21'}" stroke="${INK}" stroke-width="5"/>`;
    })
    .join('');
  void IDENTITIES;
  return boardSvg(n).replace('width="972" height="972"', 'width="200" height="200"').replace('</svg>', `${dots}</svg>`);
}

export const DAMAS: GameDef<DamasState> = {
  id: 'damas',
  name: 'Damas',
  min: 2,
  max: 6,
  create: (cfg) => {
    const v = variantsOf(cfg);
    return { m: makeMatch(cfg), g: create(v), v };
  },
  summary,
  thumb,
  view: DamasAnyView,
  boardW: 972,
  art: (_cfg, s) => [[boardSvg(s.g.n), 972, 972]],
};
