/** Parchís en pantalla: tablero horneado, fichas que caminan casilla a casilla, premios y humor. */
import type { App } from '../../app';
import { IDENTITIES, MACHINE, seatName, type Seat } from '../../core/players';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, ParchisPhoneMove, ParchisPhoneView } from '../../remote/protocol';
import type { SavedTable } from '../../core/save';
import { bakeCanvas, bakeImg } from '../../ui/bake';
import { h } from '../../ui/dom';
import { bubble, hop, stars } from '../../ui/fx';
import { tokenSvg } from '../../ui/shapes';
import { arc, GameView, walk, type GameDef, pausedMsg, type Voz } from '../base';
import type { Diploma, PanelButton, Summary, TableConfig } from '../types';
import { chooseMove } from './ai';
import { boardSvg, geom, type Geom, type Pt } from './board';
import { apply, create, inMeta, atHome, legalMoves, locOf, metaOf, pass, piecesPerSeat, progressScore, roll, tickBarriers, type Move, type ParchisVariants, type PEvent, type PState } from './rules';

const BX = 96;
const BY = 54;

function variantsOf(cfg: TableConfig): ParchisVariants {
  const v = cfg.variants;
  const n = cfg.seats.length;
  return {
    board: n > 4 || v.tablero === '6' ? 6 : 4,
    seisSiete: v.seisSiete !== 'no',
    tresSeises: v.tresSeises === 'turno' ? 'turno' : 'casa',
    meta: v.meta === 'rebote' ? 'rebote' : 'exacta',
    abrirBarrera: v.abrirBarrera !== 'no',
    seguroBarrera: v.seguroBarrera === 'si',
    premios: v.premios !== 'no',
    dados: v.dados === '2' ? 2 : 1,
    parejas: v.parejas === 'si' && (n === 4 || n === 6),
    quick: cfg.quick,
  };
}

const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const LINES = {
  capture: ['¡Para casa, que hace frío!', 'Lo siento… bueno, no tanto.', 'Una menos.', '¡Zas! Y a empezar.', 'Eso no se le hace a la familia.'],
  revenge: ['Donde las dan, las toman.', 'Quien la hace, la paga.'],
  six: ['Seis: repite.', '¡Seis! Otra vez.', 'Qué mano tiene.'],
  noMove: ['Hoy los dados no quieren.', 'Paciencia, que todo llega.', 'Nada que hacer.'],
  three: ['Tres seises: tanta suerte trae mala suerte.', 'El tercer seis castiga.'],
  meta: ['¡Una en casa grande!', 'A meta, a descansar.'],
  barrierOld: ['Ahí no pasa ni el cartero.', 'Esa barrera ya tiene raíces.'],
};

/** El tablero con cada brazo del color de quien lo ocupa. */
function boardArt(cfg: TableConfig, s: PState): string {
  const colors: (string | null)[] = Array.from({ length: s.v.board }, () => null);
  s.arms.forEach((a, seat) => (colors[a] = IDENTITIES[cfg.seats[seat].identity].color));
  return boardSvg(s.v.board, colors);
}

class ParchisView extends GameView<PState> {
  g: Geom;
  ps: number;
  pieceEls: HTMLElement[][] = [];
  hits: HTMLElement;
  marks: HTMLElement;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'parchis');
    const s = this.state;
    this.g = geom(s.v.board);
    this.ps = Math.round(this.g.c * 0.8);
    this.board.append(bakeCanvas(boardArt(this.cfg, s), 972, 972, 'board-img', 'Tablero de parchís'));
    this.marks = h('div', { class: 'layer', style: 'pointer-events:none' });
    const pieces = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.hits = h('div', { class: 'layer', 'data-cycle-root': 'lr' });
    this.board.append(this.marks, pieces, this.hits);
    s.pieces.forEach((arr, seat) => {
      this.pieceEls[seat] = arr.map(() => {
        const el = h('div', { class: 'piece' });
        el.append(bakeImg(tokenSvg(this.seat(seat).identity, this.ps), '', ''));
        pieces.append(el);
        return el;
      });
    });
  }

  // ---------- Posiciones ----------

  basePos(owner: number, piece: number, prog: number, s = this.state): Pt {
    const arm = s.arms[owner];
    const loc = locOf(arm, prog, s.R);
    if (loc === 'h') {
      const k = piecesPerSeat(s.v);
      return this.g.slot(this.g.home(arm), piece, k, this.g.c * (s.v.board === 4 ? 1.15 : 0.95));
    }
    if (loc === 'm') return this.g.slot(this.g.meta(arm), piece, piecesPerSeat(s.v), this.g.c * 0.55);
    if (loc.startsWith('r')) return this.g.square(Number(loc.slice(1)));
    const [a, i] = loc.slice(1).split('_').map(Number);
    return this.g.lane(a, i);
  }

  /** Posición final teniendo en cuenta las dos fichas de una casilla. */
  layout(s = this.state): Pt[][] {
    const byLoc = new Map<string, [number, number][]>();
    s.pieces.forEach((arr, o) =>
      arr.forEach((p, i) => {
        const loc = locOf(s.arms[o], p, s.R);
        if (loc === 'h' || loc === 'm') return;
        const l = byLoc.get(loc) ?? [];
        l.push([o, i]);
        byLoc.set(loc, l);
      }),
    );
    return s.pieces.map((arr, o) =>
      arr.map((p, i) => {
        const b = this.basePos(o, i, p, s);
        const loc = locOf(s.arms[o], p, s.R);
        const l = byLoc.get(loc);
        if (!l || l.length < 2) return b;
        const k = l.findIndex(([a, c]) => a === o && c === i);
        const arm = loc.startsWith('r') ? this.g.square(Number(loc.slice(1))).a : Number(loc.slice(1).split('_')[0]);
        const d = this.g.dir(arm);
        const off = (k === 0 ? -1 : 1) * this.g.c * 0.24;
        return { x: b.x + d.x * off, y: b.y + d.y * off };
      }),
    );
  }

  tl(p: Pt): Pt {
    return { x: p.x - this.ps / 2, y: p.y - this.ps / 2 };
  }

  place(): void {
    const L = this.layout();
    this.pieceEls.forEach((arr, o) =>
      arr.forEach((el, i) => {
        const p = this.tl(L[o][i]);
        el.style.transform = `translate(${p.x}px, ${p.y}px)`;
      }),
    );
  }

  // ---------- Dibujo ----------

  render(): void {
    const s = this.state;
    this.place();
    this.clearMarks();
    this.hits.replaceChildren();
    const k = piecesPerSeat(s.v);
    this.setScores(
      s.arms.map((_, seat) => ({ seat, name: this.name(seat), score: `${inMeta(s, seat)}/${k}` })),
      s.turn,
    );
    this.setTurn(s.turn);
    if (s.phase === 'move' && s.bonus) this.diceBox.replaceChildren(h('div', { style: 'font-size:56px;font-weight:700;font-family:var(--serif)' }, `Premio: ${s.bonus}`));
    else if (s.rolled.length && s.phase === 'move') {
      const left = [...s.dice];
      const dim = s.rolled.map((v) => {
        const i = left.indexOf(v);
        if (i >= 0) {
          left.splice(i, 1);
          return false;
        }
        return true;
      });
      void this.showDice(s.rolled, false, dim);
    } else this.diceBox.replaceChildren();
  }

  clearMarks(): void {
    this.marks.replaceChildren();
  }

  preview(m: Move): void {
    this.clearMarks();
    const s = this.state;
    for (const p of m.path.slice(0, -1)) {
      const pt = this.basePos(m.owner, m.piece, p);
      this.marks.append(h('div', { class: 'pathdot', style: `transform:translate(${pt.x}px, ${pt.y}px)` }));
    }
    const dest = this.tl(this.basePos(m.owner, m.piece, m.to));
    this.marks.append(h('div', { class: 'ghost', style: `transform:translate(${dest.x}px, ${dest.y}px)`, html: tokenSvg(this.seat(m.owner).identity, this.ps) }));
    if (m.capture) {
      const c = this.layout()[m.capture[0]][m.capture[1]];
      this.marks.append(h('div', { class: 'badge', style: `transform:translate(${c.x}px, ${c.y}px)`, html: '<svg viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r="28" fill="#D7322B" stroke="#2B211B" stroke-width="4"/><text x="32" y="44" font-size="34" text-anchor="middle" fill="#fff" font-weight="700">!</text></svg>' }));
    }
    void s;
  }

  cancelSelection(): boolean {
    return false;
  }

  // ---------- Turnos ----------

  resume(): void {
    if (!this.alive) return;
    const s = this.state;
    this.busy = false;
    if (s.phase === 'over') {
      void this.end();
      return;
    }
    this.turnTick(s.arms.some((_, i) => inMeta(s, i) >= piecesPerSeat(s.v) - 1));
    const machine = this.isMachine(s.turn);
    if (s.phase === 'roll') {
      if (machine) {
        this.standardActions([]);
        this.later(this.thinkTime(), () => void this.doRoll());
      } else if (this.app.settings.autoRoll) {
        this.standardActions([]);
        this.later(700, () => void this.doRoll());
      } else {
        this.standardActions([{ label: 'Tirar el dado', key: 'roll', primary: true, onClick: () => void this.doRoll() }], 'roll');
        if (!this.msgBox.textContent) this.say(`${this.name(s.turn)}, tira.`, '', false);
      }
      return;
    }
    const moves = legalMoves(s);
    if (!moves.length) {
      this.standardActions([]);
      this.later(2000, () => this.applyResult(pass(this.state)));
      return;
    }
    if (machine) {
      this.standardActions([]);
      this.later(this.thinkTime(), () => {
        const m = chooseMove(this.state, this.seat(this.state.turn).level ?? 'tertulia', Date.now());
        if (m) void this.doMove(m);
        else void this.applyResult(pass(this.state));
      });
      return;
    }
    this.humanChoose(moves);
  }

  humanChoose(moves: Move[]): void {
    const s = this.state;
    const groups = new Map<string, Move[]>();
    for (const m of moves) {
      const k = `${m.owner}:${m.piece}`;
      groups.set(k, [...(groups.get(k) ?? []), m]);
    }
    const L = this.layout();
    const hint = this.app.settings.hints ? chooseMove(s, 'tertulia', 1) : null;
    const size = this.g.c * 1.05;
    const btns: HTMLElement[] = [];
    let order = 0;
    for (const [, ms] of [...groups].sort((a, b) => s.pieces[b[1][0].owner][b[1][0].piece] - s.pieces[a[1][0].owner][a[1][0].piece])) {
      const m0 = ms[0];
      const p = L[m0.owner][m0.piece];
      const where = m0.from < 0 ? 'en casa' : m0.from >= metaOf(s) ? 'en meta' : 'en el tablero';
      const b = h('button', {
        class: `hit focusable${hint && hint.owner === m0.owner && hint.piece === m0.piece ? ' ring' : ''}`,
        type: 'button',
        'data-cycle': true,
        'data-order': order++,
        'data-focus-key': `p-${m0.owner}-${m0.piece}`,
        'aria-label': `Ficha ${where}: ${ms.map((m) => `contar ${m.steps}`).join(' o ')}`,
        style: `left:${p.x - size / 2}px;top:${p.y - size / 2}px;width:${size}px;height:${size}px`,
        onfocus: () => this.preview(m0),
        onclick: () => void this.pickMove(ms),
      });
      btns.push(b);
    }
    this.hits.replaceChildren(...btns);
    const bonus = s.bonus ? `Cuenta ${s.bonus} con la ficha que quieras.` : moves.some((m) => m.exit) && moves.every((m) => m.exit) ? '¡Un 5! Sal de casa.' : 'Elige ficha con las flechas y pulsa OK.';
    this.say(`${this.name(s.turn)}: ${bonus}`, '', false);
    this.standardActions([]);
    const first = btns.find((b) => b.classList.contains('ring')) ?? btns[0];
    setTimeout(() => first?.isConnected && first.focus({ preventScroll: true }), 30);
  }

  async pickMove(ms: Move[]): Promise<void> {
    if (this.busy) return;
    let m = ms[0];
    if (ms.length > 1) {
      const v = await this.app.choose<number>(
        '¿Cuánto cuentas?',
        ms.map((x, i) => ({ value: i, label: `Contar ${x.steps}${x.use.length === 2 ? ' (los dos dados)' : ''}`, sub: x.capture ? '¡come!' : x.meta ? 'entra en meta' : undefined })),
        { cancel: 'Volver' },
      );
      if (v === null) return;
      m = ms[v];
    }
    this.undoState = this.state;
    void this.doMove(m);
  }

  async doRoll(): Promise<void> {
    if (this.busy || this.state.phase !== 'roll') return;
    this.busy = true;
    this.undoState = null;
    this.setActions([{ label: 'Menú', key: 'menu', onClick: () => this.pause() }]);
    const old = tickBarriers(this.state);
    const r = roll(this.state);
    await this.showDice(r.state.rolled, true);
    const seat = this.state.turn;
    this.commit(r.state);
    // Los dados ya están en pantalla. Solo el tercer seis (o doble) cambia
    // el turno y puede devolver una ficha a casa durante la propia tirada.
    if (r.state.phase !== 'move') this.render();
    for (const e of r.events) {
      if (e.t === 'roll') {
        const total = e.dice.join(' y ');
        const lucky = this.state.v.dados === 2 ? e.dice[0] === e.dice[1] : e.dice[0] === 6;
        // Si no puede mover, se dice todo en una frase (dos seguidas se pisaban y no se oía la tirada).
        if (r.events.some((x) => x.t === 'noMove')) this.say(`${this.name(seat)} saca ${total} y no puede mover.`, pick(LINES.noMove));
        else this.say(`${this.name(seat)} saca ${total}.`, lucky ? pick(LINES.six) : old ? pick(LINES.barrierOld) : '', true);
      } else if (e.t === 'threeSixes') {
        this.sfx('nope');
        this.say(`¡Tres ${this.state.v.dados === 2 ? 'dobles' : 'seises'} seguidos!`, e.piece ? `${pick(LINES.three)} Esa ficha vuelve a casa.` : 'Pierde el turno.');
        if (e.piece) await this.sendHome(e.piece[0], e.piece[1], this.state);
        await this.wait(1600);
      }
    }
    this.resume();
  }

  async sendHome(o: number, i: number, s: PState): Promise<void> {
    const el = this.pieceEls[o][i];
    const L = this.layout(s);
    const cur = el.style.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px\)/);
    const from = cur ? { x: Number(cur[1]), y: Number(cur[2]) } : this.tl(L[o][i]);
    await arc(el, from, this.tl(L[o][i]), this.dur(700), 160);
  }

  async doMove(m: Move): Promise<void> {
    if (!this.alive) return;
    this.busy = true;
    this.hits.replaceChildren();
    this.clearMarks();
    const r = apply(this.state, m);
    // Animación: la ficha camina por su camino.
    const el = this.pieceEls[m.owner][m.piece];
    const pts = m.path.map((p) => this.tl(this.basePos(m.owner, m.piece, p)));
    const per = this.dur(m.path.length > 12 ? 60 : 130);
    this.sfx(m.exit ? 'door' : 'move');
    await walk(el, pts, per, (k) => k % 2 === 0 && this.sfx('toc'));
    this.applyResult(r);
  }

  /** Guarda el estado nuevo, cuenta lo que pasó y sigue. */
  applyResult(r: { state: PState; events: PEvent[] }): void {
    void this.tell(r);
  }

  async tell(r: { state: PState; events: PEvent[] }): Promise<void> {
    const seat = this.state.turn;
    const wasMachine = this.isMachine(seat);
    if (wasMachine) this.undoState = null;
    this.commit(r.state);
    let msg = '';
    let saying = '';
    let pauseMs = 0;
    let quiet = false;
    for (const e of r.events) {
      if (e.t === 'capture') {
        const [vs, vi] = e.victim;
        const L = this.layout();
        const p = L[vs][vi];
        this.sfx('zas');
        bubble('¡ZAS!', BX + p.x, BY + p.y - 50);
        stars(BX + p.x, BY + p.y);
        await this.sendHome(vs, vi, this.state);
        msg = `¡${this.name(e.seat)} se come una de ${this.name(vs)}!`;
        saying = e.revenge ? pick(LINES.revenge) : pick(LINES.capture);
        pauseMs = 900;
      } else if (e.t === 'meta') {
        const L = this.layout();
        const p = L[e.owner][e.piece];
        this.sfx('crown');
        stars(BX + p.x, BY + p.y);
        msg = `¡${this.name(e.seat)} mete una ficha en meta!`;
        saying = pick(LINES.meta);
        pauseMs = 700;
      } else if (e.t === 'bonus') {
        msg += ` Cuenta ${e.amount}.`;
      } else if (e.t === 'bonusLost') {
        msg = `No se pueden contar los ${e.amount}: se pierden.`;
        pauseMs = 1200;
      } else if (e.t === 'barrier') {
        msg = msg || `${this.name(e.seat)} hace barrera.`;
      } else if (e.t === 'extraRoll') {
        // Solo en el panel: la voz ya lo ha dicho con la tirada («Seis: repite»).
        if (!msg) quiet = true;
        msg = msg || `${this.name(e.seat)} vuelve a tirar.`;
      } else if (e.t === 'win') {
        this.render();
        await this.celebrate(e.seats);
        return;
      }
    }
    this.render();
    if (msg) this.say(msg.trim(), saying, !quiet);
    else if (r.state.turn !== seat) this.say('', '', false);
    if (pauseMs) await this.wait(this.dur(pauseMs) || 300);
    this.resume();
  }

  async celebrate(seats: number[]): Promise<void> {
    const s = this.state;
    seats.forEach((o) => this.pieceEls[o].forEach((el, i) => hop(el, i * 90, 34, true)));
    await this.wait(700);
    await this.end();
  }

  async end(): Promise<void> {
    const s = this.state;
    const winners = s.winners.length ? s.winners : [0];
    const w = winners[0];
    const names = winners.map((i) => this.name(i)).join(' y ');
    const st = s.stats[w];
    const facts: string[] = [];
    if (st.comidas) facts.push(`Se comió ${st.comidas} ${st.comidas === 1 ? 'ficha' : 'fichas'}`);
    if (st.seises) facts.push(`Sacó ${st.seises} ${s.v.dados === 2 ? 'dobles' : 'seises'}`);
    facts.push(`${st.turnos} tiradas`);
    const tiburon = s.stats.reduce((b, x, i) => (x.comidas > s.stats[b].comidas ? i : b), 0);
    if (s.stats[tiburon].comidas >= 3 && tiburon !== w) facts.push(`El tiburón de la tarde: ${this.name(tiburon)}`);
    const stats: Diploma['stats'] = {};
    s.stats.forEach((x, i) => (stats[i] = { comidas: x.comidas, comido: x.comido, seises: x.seises }));
    await this.finish({ winner: names, identity: this.seat(w).identity, motto: winners.length > 1 ? 'Por parejas, como debe ser' : undefined, facts, winners, stats });
  }
}

/**
 * Parchís «Cada uno con su móvil»: el dado se tira desde el móvil y el móvil enseña qué fichas se
 * pueden mover y cuánto; al tocar una, la tele la señala, y con «Mover» echa a andar. El mando
 * sigue sirviendo de reserva (por si un móvil se queda sin batería).
 */
class ParchisRemoteView extends ParchisView implements RemoteGame {
  phones: PhoneTable;
  flowing = false;
  lastText = '';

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

  commit(state: PState): void {
    super.commit(state);
    this.phones?.hub.publish();
  }

  standardActions(extra: PanelButton[], focus?: string): void {
    this.undoState = null;
    super.standardActions(extra, focus);
  }

  say(text: string, saying = '', voice: Voz = true): void {
    super.say(text, saying, voice);
    if (!/^(Le toca a|Cada uno escanea)/.test(text) && !/: (Elige|Cuenta|¡Un 5)/.test(text) && !text.endsWith(', tira.')) this.lastText = saying ? `${text} «${saying}»` : text;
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
    const s = this.state;
    return `${s.turn}.${s.phase}.${s.dice.join('')}.${s.bonus}.${s.pieces.map((p) => p.join(',')).join('/')}`;
  }

  showTurn(): void {
    const s = this.state;
    if (s.phase === 'over' || this.isMachine(s.turn)) return;
    const st = this.phones.status(s.turn);
    this.setTurn(s.turn, st === 'Con su móvil' ? (s.phase === 'roll' ? 'Tira desde su móvil' : 'Elige en su móvil') : st);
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
    const s = this.state;
    if (s.phase === 'over' || this.isMachine(s.turn)) {
      super.resume();
      return;
    }
    if (s.phase === 'roll') {
      this.busy = false;
      this.turnTick(s.arms.some((_, i) => inMeta(s, i) >= piecesPerSeat(s.v) - 1));
      this.showTurn();
      this.say(`Le toca a ${this.name(s.turn)}.`, '¡A tirar desde el móvil!', false);
      this.callTurn(s.turn);
      this.standardActions([{ label: 'Tirar desde la tele', key: 'roll', onClick: () => void this.doRoll() }]);
      return;
    }
    super.resume();
    if (s.phase === 'move' && legalMoves(s).length) this.showTurn();
  }

  humanChoose(moves: Move[]): void {
    super.humanChoose(moves);
    // Sin quitar el foco del mando: se puede elegir aquí o en el móvil.
    this.say(`Le toca a ${this.name(this.state.turn)}.`, 'Elige ficha en el móvil.', false);
    this.phones.hub.publish();
  }

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    const s = this.state;
    if (this.phones.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    if (s.phase === 'over') return { ok: false, msg: 'La partida ha terminado.' };
    if (s.turn !== seat) return { ok: false, msg: `Ahora le toca a ${this.name(s.turn)}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la ficha aún va andando.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira el tablero.' };
    if (cmd.t === 'roll') {
      if (s.phase !== 'roll') return { ok: false, msg: 'Ahora toca mover.' };
      void this.doRoll();
      return { ok: true };
    }
    const m = legalMoves(s)[Number(cmd.i)];
    if (s.phase !== 'move' || !m) return { ok: false, msg: 'Esa ficha ya no se puede mover.' };
    if (cmd.t === 'look') {
      // Señala en la tele la ficha que se está mirando en el móvil.
      this.preview(m);
      return { ok: true };
    }
    if (cmd.t !== 'move') return { ok: false };
    void this.doMove(m);
    return { ok: true };
  }

  viewFor(seat: number): ParchisPhoneView {
    const s = this.state;
    const myTurn = s.turn === seat && s.phase !== 'over' && !this.busy;
    const meta = metaOf(s);
    const moves = myTurn && s.phase === 'move' ? legalMoves(s) : [];
    const describe = (m: Move, i: number): ParchisPhoneMove => {
      const where = m.from < 0 ? 'en casa' : m.from >= meta - 7 ? 'en el pasillo de meta' : `a ${m.from} pasos de la salida`;
      return {
        i,
        owner: m.owner === seat ? 'Tuya' : `De ${this.name(m.owner)}`,
        color: IDENTITIES[this.seat(m.owner).identity].color,
        piece: m.piece + 1,
        where,
        what: m.exit ? 'Sale de casa' : `Cuenta ${m.steps}${m.use.length === 2 ? ' (los dos dados)' : ''}`,
        capture: !!m.capture,
        meta: m.meta,
      };
    };
    const winners = s.winners.map((w) => this.name(w)).join(' y ');
    return {
      game: 'parchis',
      key: this.key(),
      phase: s.phase === 'over' ? 'over' : !myTurn ? 'wait' : s.phase,
      myTurn,
      turnName: this.name(s.turn),
      rolled: [...s.rolled],
      dice: s.v.dados,
      moves: moves.map(describe),
      players: s.arms.map((_, i) => ({ name: this.name(i), color: IDENTITIES[this.seat(i).identity].color, home: s.pieces[i].filter((p) => p < 0).length, meta: inMeta(s, i), me: i === seat, turn: i === s.turn && s.phase !== 'over' })),
      last: this.lastText,
      result: s.phase === 'over' ? `¡Gana ${winners}!` : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones.destroy();
  }
}

/** La mesa con mando o la de móviles, según la variante elegida al preparar la partida. */
const ParchisAnyView = function (this: unknown, app: App, table: SavedTable) {
  return table.cfg.variants.movil === 'si' ? new ParchisRemoteView(app, table) : new ParchisView(app, table);
} as unknown as new (app: App, table: SavedTable) => GameView<PState>;

function summary(cfg: TableConfig, s: PState): Summary {
  const k = piecesPerSeat(s.v);
  const line = s.arms.map((_, i) => `${seatName(cfg.seats[i], cfg.seats)} ${inMeta(s, i)}/${k}`).join(', ');
  const best = s.arms.map((_, i) => i).sort((a, b) => progressScore(s, b) - progressScore(s, a))[0];
  const turn = cfg.seats[s.turn];
  return {
    line,
    leader: s.phase === 'over' ? null : `Va ganando ${seatName(cfg.seats[best], cfg.seats)}`,
    facts: [line, `Le toca a ${seatName(turn, cfg.seats)}${turn.kind === 'maquina' && turn.level ? ` (${MACHINE[turn.level].levelName})` : ''}`, `Tablero de ${s.v.board}${s.v.parejas ? ', por parejas' : ''}`],
  };
}

function thumb(cfg: TableConfig, s: PState): string {
  const colors: (string | null)[] = Array.from({ length: s.v.board }, () => null);
  s.arms.forEach((a, seat) => (colors[a] = IDENTITIES[cfg.seats[seat].identity].color));
  return boardSvg(s.v.board, colors).replace('width="972" height="972"', 'width="200" height="200"');
}

export const PARCHIS: GameDef<PState> = {
  id: 'parchis',
  name: 'Parchís',
  min: 2,
  max: 6,
  create: (cfg, seed) => create(cfg.seats.length, variantsOf(cfg), seed),
  summary,
  thumb,
  view: ParchisAnyView,
  boardW: 972,
  art: (cfg, s) => [[boardArt(cfg, s), 972, 972]],
};
