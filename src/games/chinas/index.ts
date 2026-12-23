/**
 * Damas chinas en la tele: la estrella de madera con las puntas teñidas del color de quien sale de
 * ellas. Con el mando se elige ficha (la tele marca adónde puede ir) y luego destino. Con móviles,
 * el móvil hace de mando y la tele enseña lo que se está mirando.
 */
import type { App } from '../../app';
import { IDENTITIES, seatName } from '../../core/players';
import type { SavedTable } from '../../core/save';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { ChinasPhoneView, Command, CommandReply } from '../../remote/protocol';
import { bakeCanvas } from '../../ui/bake';
import { h } from '../../ui/dom';
import { tokenSvg } from '../../ui/shapes';
import { centerOf, PIECE, starSvg, W } from './board';
import { GameView, pausedMsg, type GameDef, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { apply, CELLS, create, dist, home, legalMoves, machineMove, pass, target, type CState, type Level, type Move } from './rules';

const HOW = [
  '1. Lleva tus diez fichas a la punta de enfrente. Gana quien antes la llene.',
  '2. En tu turno mueves una ficha a un agujero vecino libre…',
  '3. …o saltas por encima de una ficha vecina (tuya o de otro) a un agujero libre justo detrás. Se pueden encadenar saltos.',
  '4. Nada se come: las fichas saltadas se quedan. Una ficha que ya ha entrado en su punta no vuelve a salir.',
].join('\n');

/** La estrella con cada punta del color de quien sale de ella. */
function boardArt(cfg: TableConfig, s: CState): string {
  const tint: (string | null)[] = [null, null, null, null, null, null];
  s.homes.forEach((p, seat) => (tint[p] = IDENTITIES[cfg.seats[seat].identity].color));
  return starSvg(tint);
}

class ChinasView extends GameView<CState> implements RemoteGame {
  phones: PhoneTable | null = null;
  flowing = false;
  lastText = '';
  helped = false;
  selected: number | null = null;
  pieces: HTMLElement;
  marks: HTMLElement;
  hits: HTMLElement;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'chinas');
    this.panel.classList.add('cn-panel');
    this.board.append(bakeCanvas(boardArt(this.cfg, this.s), W, W, 'board-img', 'Tablero de damas chinas'));
    this.marks = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.pieces = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.hits = h('div', { class: 'layer cn-hits' });
    this.board.append(this.marks, this.pieces, this.hits);
    if (table.cfg.variants.movil === 'si') this.phones = new PhoneTable(this as never);
    this.render();
  }

  get s(): CState {
    return this.state;
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (this.alive && !this.busy) this.showTurn();
  }

  commit(state: CState): void {
    super.commit(state);
    this.phones?.hub.publish();
  }

  say(text: string, saying = '', voice: Voz = true): void {
    super.say(text, saying, voice);
    if (!/^(Le toca a|Turno de|Cada uno escanea)/.test(text)) this.lastText = saying ? `${text} «${saying}»` : text;
    this.phones?.hub.publish();
  }

  standardActions(extra: PanelButton[], focus?: string): void {
    if (this.phones) this.undoState = null;
    super.standardActions(extra, focus);
  }

  cancelSelection(): boolean {
    if (this.selected === null || this.busy) return false;
    this.selected = null;
    this.humanTurn();
    return true;
  }

  pauseExtras(): PanelButton[] {
    return [...super.pauseExtras(), { label: 'Cómo jugar', key: 'como', onClick: () => void this.app.notice('Damas chinas · Cómo jugar', HOW, 'Entendido') }];
  }

  pause(): void {
    if (this.phones) this.phones.pause(this.pauseExtras(), () => this.resume());
    else super.pause();
  }

  swapSeat(i: number, seat: import('../../core/players').Seat): void {
    this.phones?.swapSeat(i, seat);
    super.swapSeat(i, seat);
  }

  key(): string {
    return `${this.s.rev}`;
  }

  // ---------- Dibujo ----------

  render(): void {
    const s = this.s;
    const half = PIECE / 2;
    const svg: string[] = [];
    s.board.forEach((o, i) => {
      if (o < 0) return;
      const { x, y } = centerOf(i);
      svg.push(tokenSvg(this.seat(o).identity, PIECE).replace('<svg ', `<svg x="${(x - half).toFixed(1)}" y="${(y - half - 3).toFixed(1)}" `));
    });
    this.pieces.innerHTML = `<svg width="${W}" height="${W}" viewBox="0 0 ${W} ${W}" style="position:absolute;inset:0">${svg.join('')}</svg>`;
    this.markLast();
    this.setScores(
      this.cfg.seats.map((_, i) => ({ seat: i, name: this.name(i), score: `${home(s, i)} de 10` })),
      s.winner === null ? s.turn : -1,
    );
  }

  /** Dónde estaba y dónde quedó la última ficha que se movió. */
  markLast(): void {
    const m = this.s.last;
    if (!m) {
      this.marks.replaceChildren();
      return;
    }
    const a = centerOf(m.from);
    this.marks.replaceChildren(
      h('div', { class: 'cn-from', style: `transform:translate(${a.x}px, ${a.y}px)` }),
      ...m.path.slice(0, -1).map((i) => {
        const c = centerOf(i);
        return h('div', { class: 'pathdot cn-dot', style: `transform:translate(${c.x}px, ${c.y}px)` });
      }),
    );
  }

  ring(i: number): HTMLElement {
    const c = centerOf(i);
    return h('div', { class: 'cn-sel', style: `transform:translate(${c.x}px, ${c.y}px)` });
  }

  showTargets(from: number, moves: Move[]): void {
    this.marks.replaceChildren(
      this.ring(from),
      ...moves
        .filter((m) => m.from === from)
        .map((m) => {
          const c = centerOf(m.to);
          return h('div', { class: 'cn-to', style: `transform:translate(${c.x}px, ${c.y}px)` });
        }),
    );
  }

  showRoute(m: Move): void {
    this.marks.replaceChildren(
      this.ring(m.from),
      ...m.path.map((i, k) => {
        const c = centerOf(i);
        return h('div', { class: k === m.path.length - 1 ? 'cn-to on' : 'pathdot cn-dot', style: `transform:translate(${c.x}px, ${c.y}px)` });
      }),
    );
  }

  showTurn(): void {
    const s = this.s;
    if (s.winner !== null) {
      this.setTurn(null);
      return;
    }
    if (this.phones && !this.isMachine(s.turn)) {
      const st = this.phones.status(s.turn);
      this.setTurn(s.turn, st === 'Con su móvil' ? 'Juega desde su móvil' : st);
    } else this.setTurn(s.turn, `${home(s, s.turn)} de 10 en su sitio`);
  }

  // ---------- Flujo ----------

  resume(): void {
    if (!this.alive) return;
    void this.flow();
  }

  async flow(): Promise<void> {
    if (this.flowing || !this.alive) return;
    this.flowing = true;
    let ok = true;
    try {
      this.busy = false;
      if (this.phones) ok = await this.phones.ensure();
      if (ok && !this.helped && this.s.moves === 0) {
        this.helped = true;
        await this.app.notice('Damas chinas · Cómo jugar', HOW, 'Entendido');
      }
    } finally {
      this.flowing = false;
    }
    if (!this.alive) return;
    if (!ok) {
      this.pause();
      return;
    }
    this.render();
    this.showTurn();
    const s = this.s;
    if (s.winner !== null) {
      void this.end();
      return;
    }
    if (!legalMoves(s).length) {
      this.say(`${this.name(s.turn)} no puede mover y pasa.`, '', false);
      this.commit(pass(s));
      this.later(1200, () => void this.flow());
      return;
    }
    this.turnTick(false);
    if (this.isMachine(s.turn)) {
      this.machine();
      return;
    }
    this.humanTurn();
  }

  humanTurn(): void {
    const s = this.s;
    const who = this.name(s.turn);
    this.selected = null;
    this.hits.replaceChildren();
    this.markLast();
    if (this.phones) {
      this.say(`Le toca a ${who}.`, 'Elige ficha en el móvil.', false);
      this.callTurn(s.turn);
      this.standardActions([]);
      return;
    }
    const moves = legalMoves(s);
    const hint = this.app.settings.hints ? machineMove(s, 'tertulia', Math.random, 50) : null;
    const froms = [...new Set(moves.map((m) => m.from))];
    const size = PIECE + 6;
    const btns = froms.map((i) => {
      const c = centerOf(i);
      return h('button', {
        class: `hit focusable${hint && hint.from === i ? ' ring' : ''}`,
        type: 'button',
        'data-focus-key': `c-${i}`,
        'aria-label': 'Ficha',
        style: `left:${c.x - size / 2}px;top:${c.y - size / 2}px;width:${size}px;height:${size}px`,
        onfocus: () => this.showTargets(i, moves),
        onclick: () => this.select(i, moves.filter((m) => m.from === i)),
      });
    });
    this.hits.replaceChildren(...btns);
    this.say(`${who}, elige ficha y pulsa OK.`, '', false);
    this.standardActions([]);
    const first = btns.find((b) => b.classList.contains('ring')) ?? btns[0];
    setTimeout(() => first?.isConnected && first.focus({ preventScroll: true }), 30);
  }

  select(from: number, ms: Move[]): void {
    if (this.busy) return;
    this.selected = from;
    this.sfx('click');
    const size = PIECE + 6;
    const btns = ms.map((m) => {
      const c = centerOf(m.to);
      return h('button', {
        class: 'hit focusable',
        type: 'button',
        'data-focus-key': `t-${m.to}`,
        'aria-label': m.path.length > 1 ? `Saltar ${m.path.length} veces` : 'Mover aquí',
        style: `left:${c.x - size / 2}px;top:${c.y - size / 2}px;width:${size}px;height:${size}px`,
        onfocus: () => this.showRoute(m),
        onclick: () => {
          this.undoState = this.state;
          void this.doMove(m);
        },
      });
    });
    this.hits.replaceChildren(...btns);
    this.showTargets(from, ms);
    this.say('¿Adónde? Atrás para elegir otra ficha.', '', false);
    // Primero el destino que más adelanta.
    const best = [...btns].sort((a, b) => ms[btns.indexOf(b)].path.length - ms[btns.indexOf(a)].path.length)[0];
    setTimeout(() => best?.isConnected && best.focus({ preventScroll: true }), 30);
  }

  /** La ficha recorre su camino salto a salto (solo «transform»). */
  async glide(m: Move): Promise<void> {
    const seat = this.s.board[m.from];
    const a = centerOf(m.from);
    const g = h('div', { class: 'cn-fly', html: tokenSvg(this.seat(seat).identity, PIECE), style: `transform:translate(${a.x - PIECE / 2}px, ${a.y - PIECE / 2 - 3}px)` });
    this.fx.append(g);
    const step = this.dur(m.path.length > 1 ? 260 : 220);
    for (const i of m.path) {
      if (!this.alive) break;
      await this.wait(16);
      const c = centerOf(i);
      g.style.transition = `transform ${step}ms ease-in-out`;
      g.style.transform = `translate(${c.x - PIECE / 2}px, ${c.y - PIECE / 2 - 3}px)`;
      await this.wait(step || 1);
      if (m.path.length > 1) this.sfx('click');
    }
    g.remove();
  }

  async doMove(m: Move): Promise<void> {
    if (this.busy || !this.alive) return;
    const seat = this.s.turn;
    const r = apply(this.s, m);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    this.busy = true;
    this.hits.replaceChildren();
    this.selected = null;
    this.marks.replaceChildren();
    // La ficha se quita del tablero mientras vuela.
    const tmp: CState = { ...this.s, board: this.s.board.map((o, i) => (i === m.from ? -1 : o)) };
    const keep = this.state;
    this.state = tmp;
    this.render();
    this.state = keep;
    await this.glide(m);
    if (!this.alive) return;
    this.commit(r);
    this.sfx(m.path.length > 1 ? 'slide' : 'click');
    this.render();
    const jumps = dist(m.from, CELLS[m.path[0]]) === 2 ? m.path.length : 0;
    if (r.winner === null) this.say(jumps > 2 ? `¡${this.name(seat)} encadena ${jumps} saltos!` : `${this.name(seat)} mueve.`, '', false);
    this.busy = false;
    void this.flow();
  }

  machine(): void {
    const seat = this.s.turn;
    const lvl = (this.seat(seat).level ?? 'tertulia') as Level;
    this.standardActions([]);
    this.say(`${this.name(seat)} piensa…`, '', false);
    this.later(this.thinkTime(), () => {
      if (this.s.turn !== seat || this.s.winner !== null) return;
      const m = machineMove(this.s, lvl, Math.random, lvl === 'maestro' ? 400 : 100);
      if (m) void this.doMove(m);
    });
  }

  async end(): Promise<void> {
    const s = this.s;
    const w = s.winner ?? 0;
    this.busy = true;
    this.sfx('stamp');
    this.say(`¡${this.name(w)} ha llenado su punta!`, '¡Enhorabuena!');
    this.phones?.hub.publish();
    await this.wait(this.dur(3000) || 600);
    const per = Math.round(s.moves / s.n);
    await this.finish({ winner: this.name(w), identity: this.seat(w).identity, motto: 'Saltos de campeonato', facts: [`Unas ${per} jugadas cada uno.`, ...this.runnerUp(w)], winners: [w] });
  }

  /** El que más cerca se quedó, para el diploma. */
  runnerUp(w: number): string[] {
    const s = this.s;
    const rest = this.cfg.seats.map((_, i) => i).filter((i) => i !== w);
    if (!rest.length) return [];
    const best = rest.reduce((a, b) => (home(s, b) > home(s, a) ? b : a));
    return [`Más cerca se quedó ${this.name(best)}, con ${home(s, best)} de 10 en su sitio.`];
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones?.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    const s = this.s;
    if (s.winner !== null) return { ok: false, msg: 'La partida ha terminado.' };
    if (s.turn !== seat) return { ok: false, msg: `Ahora le toca a ${this.name(s.turn)}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la ficha aún se mueve.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Esa jugada ya no vale: mira el tablero.' };
    const moves = legalMoves(s);
    const m = moves[Number(cmd.i)];
    if (cmd.t === 'look') {
      if (m) this.showRoute(m);
      else if (moves.some((x) => x.from === Number(cmd.from))) this.showTargets(Number(cmd.from), moves);
      return { ok: true };
    }
    if (cmd.t !== 'move' || !m) return { ok: false, msg: 'Esa jugada ya no vale.' };
    void this.doMove(m);
    return { ok: true };
  }

  viewFor(seat: number): ChinasPhoneView {
    const s = this.s;
    const myTurn = s.winner === null && s.turn === seat && !this.busy && !this.flowing;
    const legal = myTurn ? legalMoves(s) : [];
    return {
      game: 'chinas',
      key: this.key(),
      phase: s.winner === null ? 'play' : 'over',
      board: [...s.board],
      homes: [...s.homes],
      colors: this.cfg.seats.map((x) => IDENTITIES[x.identity].color),
      me: seat,
      target: target(s, seat),
      myTurn,
      turnName: this.name(s.turn),
      legal: legal.map((m) => ({ from: m.from, to: m.to, path: [...m.path] })),
      lastMove: s.last ? [s.last.from, s.last.to] : [],
      last: this.lastText,
      result: s.winner !== null ? `Gana ${this.name(s.winner)}` : '',
      score: `${home(s, seat)} de 10`,
    };
  }

  destroy(): void {
    super.destroy();
    this.phones?.destroy();
  }
}

function summary(cfg: TableConfig, s: CState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  let lead = 0;
  for (let i = 1; i < s.n; i++) if (home(s, i) > home(s, lead)) lead = i;
  return {
    line: cfg.seats.map((_, i) => `${name(i)} ${home(s, i)}/10`).join(', '),
    leader: home(s, lead) > 0 ? name(lead) : null,
    facts: [`${Math.round(s.moves / s.n)} jugadas cada uno`],
  };
}

function thumb(): string {
  return starSvg(['#D7322B', null, '#2F6FB2', null, '#F2BE22', null], 200, 26);
}

export const CHINAS: GameDef<CState> = {
  id: 'chinas',
  name: 'Damas chinas',
  min: 2,
  max: 6,
  create: (cfg, seed) => create(cfg.seats.length, 0, seed),
  summary,
  thumb,
  view: ChinasView,
  boardW: 972,
  art: (cfg, s) => [[boardArt(cfg, s), W, W]],
};

