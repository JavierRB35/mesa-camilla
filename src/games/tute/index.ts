/**
 * Tute y Brisca en la tele. Arriba, los jugadores (o parejas) con sus cartas y sus puntos. En el
 * centro, la baza en juego, y al lado la carta que marca el triunfo con el mazo. Abajo, la mano de
 * quien juega con el mando (a la vista o con cortinilla). Con móviles, la mano solo está en el móvil.
 */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { cardName, SUIT_NAMES, type Card } from '../../cards/baraja';
import { cardImg } from '../../cards/img';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, TutePhoneView } from '../../remote/protocol';
import { h } from '../../ui/dom';
import { tokenSvg } from '../../ui/shapes';
import { GameView, pausedMsg, type GameDef, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { canSwap, collect, create, legal, machineMove, matchWinner, nextRound, play, points, sing, singable, strict, swap, teamOf, trickWinner, type Level, type TState } from './rules';

const BW = 1100;
const HOW_BRISCA = [
  '1. Cada uno tiene tres cartas. Se tira una por turno y se puede tirar cualquiera.',
  '2. Gana la baza el triunfo más alto o, si no hay triunfo, la más alta del palo que salió. Quien la gana roba primero y sale.',
  '3. Valen: as 11, tres 10, rey 4, caballo 3, sota 2. Gana quien pase de 60.',
  '4. Con el 7 del triunfo puedes cambiarlo por la carta que marca el triunfo, mientras quede mazo.',
].join('\n');
const HOW_TUTE = [
  '1. Gana la baza el triunfo más alto o, si no, la más alta del palo que salió. Valen: as 11, tres 10, rey 4, caballo 3, sota 2.',
  '2. Cuando ya no queda mazo hay que asistir al palo y ganar si se puede; si no tienes el palo, fallar con triunfo. La tele solo deja tirar las que valen.',
  '3. Quien gana una baza puede cantar rey y caballo del mismo palo: 20, o 40 en el triunfo. Con los cuatro reyes o los cuatro caballos: ¡tute!, y gana la mano.',
  '4. La última baza vale 10 más. Gana la mano quien más sume.',
].join('\n');

class TuteView extends GameView<TState> implements RemoteGame {
  phones: PhoneTable | null = null;
  flowing = false;
  lastText = '';
  helped = false;
  revealed = false;
  people: HTMLElement;
  felt: HTMLElement;
  info: HTMLElement;
  handBox: HTMLElement;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'tute', BW);
    this.people = h('div', { class: 'es-people tu-people' });
    this.felt = h('div', { class: 'es-felt' });
    this.info = h('div', { class: 'es-info' });
    this.handBox = h('div', { class: 'ch-hand tu-hand', 'data-cycle-root': 'lr' });
    this.board.append(h('div', { class: 'es-board' }, this.people, this.felt, this.info, this.handBox));
    if (table.cfg.variants.movil === 'si') this.phones = new PhoneTable(this as never);
    this.render();
  }

  get s(): TState {
    return this.state;
  }

  get title(): string {
    return this.s.mode === 'tute' ? 'Tute' : 'Brisca';
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (this.alive && !this.busy) this.showTurn();
  }

  commit(state: TState): void {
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
    return false;
  }

  how(): string {
    return this.s.mode === 'tute' ? HOW_TUTE : HOW_BRISCA;
  }

  pauseExtras(): PanelButton[] {
    return [...super.pauseExtras(), { label: 'Cómo jugar', key: 'como', onClick: () => void this.app.notice(`${this.title} · Cómo jugar`, this.how(), 'Entendido') }];
  }

  pause(): void {
    if (this.phones) this.phones.pause(this.pauseExtras(), () => this.resume());
    else super.pause();
  }

  swapSeat(i: number, seat: Seat): void {
    this.phones?.swapSeat(i, seat);
    super.swapSeat(i, seat);
  }

  key(): string {
    return `${this.s.round}.${this.s.rev}`;
  }

  /** Nombre del lado: el jugador, o «Javier y Mar» por parejas. */
  sideName(t: number): string {
    return this.s.n === 4 ? `${this.name(t)} y ${this.name(t + 2)}` : this.name(t);
  }

  sidePoints(t: number): number {
    return this.s.won[t].reduce((a, c) => a + points(c), 0) + this.s.cantes[t];
  }

  // ---------- Dibujo ----------

  render(): void {
    const s = this.s;
    const playing = s.phase === 'play';
    this.people.replaceChildren(
      ...this.cfg.seats.map((seat, i) =>
        h(
          'div',
          { class: `es-p${playing && s.turn === i && s.trick.length < s.n ? ' turn' : ''}`, style: `--c:${IDENTITIES[seat.identity].color}` },
          h('span', { class: 'es-tok', html: tokenSvg(seat.identity, 44) }),
          h('span', { class: 'es-name' }, this.slotName(i)),
          h('span', { class: 'ci-count' }, `${s.hands[i].length}`),
        ),
      ),
    );
    if (s.phase !== 'play' && s.end) this.felt.replaceChildren(this.endBox());
    else {
      const won = s.trick.length === s.n ? trickWinner(s.trick, s.trump) : null;
      this.felt.replaceChildren(
        s.trick.length
          ? h(
              'div',
              { class: 'tu-trick' },
              ...s.trick.map((p) => h('div', { class: `tu-play${won === p.seat ? ' won' : ''}` }, cardImg(p.card, 'tu-card'), h('span', { style: `--c:${IDENTITIES[this.seat(p.seat).identity].color}` }, this.name(p.seat)))),
            )
          : h('div', { class: 'es-empty' }, s.lastTrick ? `Sale ${this.name(s.turn)}` : `Reparte ${this.name(s.dealer)}. Sale ${this.name(s.turn)}.`),
      );
    }
    this.info.replaceChildren(
      h('span', { class: 'es-deck' }, s.trumpCard !== null ? cardImg(s.trumpCard, 'tu-trump') : null, `Triunfo: ${SUIT_NAMES[s.trump].toLowerCase()}`),
      h('span', { class: 'es-pile' }, s.deck.length || s.trumpCard !== null ? `Mazo: ${s.deck.length + (s.trumpCard !== null ? 1 : 0)}` : strict(s) ? 'Arrastre' : 'Sin mazo'),
      h('span', { class: 'es-pile' }, `Puntos ${Array.from({ length: s.n === 4 ? 2 : s.n }, (_, t) => this.sidePoints(t)).join(' – ')}`),
    );
    this.renderHand();
    this.setScores(
      this.cfg.seats.map((_, i) => ({ seat: i, name: this.name(i), score: `${s.wins[teamOf(s, i)]} de ${s.target}` })),
      playing ? s.turn : -1,
    );
  }

  endBox(): HTMLElement {
    const s = this.s;
    const e = s.end!;
    const T = s.n === 4 ? 2 : s.n;
    const head = e.tute !== null ? `¡Tute de ${this.sideName(e.tute)}!` : e.winner === null ? 'Empate en la mano' : `Mano para ${this.sideName(e.winner)}`;
    return h(
      'div',
      { class: 'es-result paper' },
      h('h3', {}, head),
      ...Array.from({ length: T }, (_, t) =>
        h(
          'div',
          { class: 'es-line' },
          h('span', {}, this.sideName(t)),
          h('span', { class: 'es-detail' }, [`cartas ${e.cards[t]}`, e.cantes[t] ? `cantes ${e.cantes[t]}` : '', e.last[t] ? 'últimas 10' : ''].filter(Boolean).join(' · ')),
          h('strong', {}, `${e.total[t]}`),
        ),
      ),
      h('div', { class: 'es-line total' }, h('span', {}, 'Manos ganadas'), h('span', {}), h('strong', {}, s.wins.join(' – '))),
    );
  }

  renderHand(): void {
    const s = this.s;
    const seat = s.turn;
    const playing = s.phase === 'play' && s.trick.length < s.n;
    const show = !this.phones && playing && !this.isMachine(seat) && (this.cfg.variants.vista !== 'cortinilla' || this.revealed);
    if (!show) {
      this.handBox.replaceChildren(this.phones && playing && !this.isMachine(seat) ? h('div', { class: 'es-note' }, `${this.name(seat)} juega desde su móvil.`) : '');
      return;
    }
    const ok = legal(s, seat);
    this.handBox.replaceChildren(
      h('div', { class: 'es-handlabel' }, `Cartas de ${this.name(seat)}`),
      h(
        'div',
        { class: `ch-hgroup loose tu-hgroup${s.hands[seat].length > 6 ? ' many' : ''}` },
        ...s.hands[seat].map((c) => h('button', { class: `ch-hcard focusable${ok.includes(c) ? '' : ' off'}`, type: 'button', disabled: this.busy || !ok.includes(c), 'aria-label': cardName(c), onclick: () => void this.doPlay(c) }, cardImg(c, ''))),
      ),
    );
  }

  showTurn(): void {
    const s = this.s;
    if (s.phase !== 'play' || s.trick.length === s.n) {
      this.setTurn(null);
      return;
    }
    if (this.phones && !this.isMachine(s.turn)) {
      const st = this.phones.status(s.turn);
      this.setTurn(s.turn, st === 'Con su móvil' ? 'Juega desde su móvil' : st);
    } else this.setTurn(s.turn, s.trick.length ? 'Echa carta' : 'Sale');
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
      if (ok && !this.helped && this.s.round === 1 && this.s.lastTrick === null && !this.s.trick.length) {
        this.helped = true;
        await this.app.notice(`${this.title} · Cómo jugar`, this.how(), 'Entendido');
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
    if (s.phase === 'over') {
      void this.end();
      return;
    }
    if (s.phase === 'round') {
      this.standardActions([{ label: 'Siguiente mano', key: 'sig', primary: true, onClick: () => this.next() }], 'sig');
      return;
    }
    if (s.trick.length === s.n) {
      void this.gather();
      return;
    }
    if (this.isMachine(s.turn)) {
      this.machine();
      return;
    }
    this.turnTick(false);
    this.humanTurn();
  }

  /** Botones de cantar y de cambiar el siete para quien juega con el mando. */
  extras(seat: number): PanelButton[] {
    const s = this.s;
    const out: PanelButton[] = [];
    const can = singable(s, seat);
    if (can.tute) out.push({ label: '¡Cantar tute!', key: 'tute', primary: true, onClick: () => void this.doSing('tute') });
    for (const x of can.suits) out.push({ label: `Cantar las ${x === s.trump ? 40 : 20} en ${SUIT_NAMES[x].toLowerCase()}`, key: `canta${x}`, onClick: () => void this.doSing(x) });
    if (canSwap(s, seat)) out.push({ label: 'Cambiar el siete', key: 'siete', onClick: () => void this.doSwap() });
    return out;
  }

  humanTurn(): void {
    const s = this.s;
    const who = this.name(s.turn);
    if (this.phones) {
      this.say(`Le toca a ${who}.`, 'Juega desde el móvil.', false);
      this.callTurn(s.turn);
      this.standardActions([]);
      return;
    }
    if (this.cfg.variants.vista === 'cortinilla' && !this.revealed) {
      this.renderHand();
      this.say(`Turno de ${who}.`, 'Que no miren los demás.', true);
      this.standardActions([{ label: 'Ver mis cartas', key: 'ver', primary: true, onClick: () => { this.revealed = true; this.render(); this.humanTurn(); } }], 'ver');
      return;
    }
    this.renderHand();
    this.say(`${who}, ${s.trick.length ? 'echa una carta' : 'sales tú'}.`, strict(s) && s.trick.length ? 'Hay que asistir y montar.' : '', false);
    this.standardActions(this.extras(s.turn));
    const b = this.handBox.querySelector<HTMLElement>('button:not([disabled])');
    setTimeout(() => b?.isConnected && b.focus({ preventScroll: true }), 30);
  }

  async doPlay(c: Card): Promise<void> {
    if (this.busy) return;
    const seat = this.s.turn;
    const r = play(this.s, seat, c);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    this.busy = true;
    this.standardActions([]);
    this.revealed = false;
    this.commit(r);
    this.sfx('slide');
    this.render();
    this.say(`${this.name(seat)} echa ${cardName(c)}.`, '', 'jugada');
    await this.wait(this.dur(500) || 100);
    this.busy = false;
    if (!this.alive) return;
    void this.flow();
  }

  /** Baza completa: se deja ver, se dice quién la gana y se recoge. */
  async gather(): Promise<void> {
    this.busy = true;
    const s = this.s;
    const w = trickWinner(s.trick, s.trump);
    const pts = s.trick.reduce((a, p) => a + points(p.card), 0);
    this.render();
    if (!this.cuenta([this.jugada('cartas.recoge', { jugador: this.name(w) }), pts ? `${pts} puntos.` : null])) this.say(`Baza para ${this.name(w)}${pts ? `: ${pts} puntos` : ''}.`, '', false);
    await this.wait(this.dur(1300) || 200);
    if (!this.alive) return;
    const r = collect(this.s);
    if (typeof r === 'string') {
      this.busy = false;
      return;
    }
    this.commit(r);
    this.sfx('shuffle');
    if (r.phase !== 'play') {
      this.sfx('stamp');
      const e = r.end!;
      this.say(e.winner === null ? 'Empate en la mano.' : `Mano para ${this.sideName(e.winner)}.`, `${e.total.join(' a ')}.`);
    }
    this.busy = false;
    void this.flow();
  }

  async doSing(what: number | 'tute'): Promise<void> {
    if (this.busy) return;
    const seat = this.s.turn;
    const r = sing(this.s, seat, what);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    this.busy = true;
    this.commit(r);
    this.sfx('bell');
    if (what === 'tute') this.say(`¡${this.name(seat)} canta tute!`, '¡Mano ganada!');
    else this.say(`${this.name(seat)} canta las ${what === r.trump ? 40 : 20} en ${SUIT_NAMES[what].toLowerCase()}.`, '');
    this.render();
    await this.wait(this.dur(1200) || 200);
    this.busy = false;
    if (!this.alive) return;
    void this.flow();
  }

  async doSwap(): Promise<void> {
    if (this.busy) return;
    const seat = this.s.turn;
    const r = swap(this.s, seat);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    this.busy = true;
    this.commit(r);
    this.sfx('slide');
    this.say(`${this.name(seat)} cambia el siete por ${cardName(r.event && r.event.kind === 'swap' ? r.event.card : 0)}.`, '');
    this.render();
    await this.wait(this.dur(900) || 150);
    this.busy = false;
    if (!this.alive) return;
    void this.flow();
  }

  machine(): void {
    const seat = this.s.turn;
    const lvl = (this.seat(seat).level ?? 'tertulia') as Level;
    this.standardActions([]);
    this.later(this.thinkTime(), () => {
      if (this.s.turn !== seat || this.s.phase !== 'play') return;
      const m = machineMove(this.s, seat, lvl, Math.random);
      if (m.sing !== undefined) void this.doSing(m.sing);
      else if (m.swap) void this.doSwap();
      else if (m.card !== undefined) void this.doPlay(m.card);
    });
  }

  next(): void {
    if (this.busy) return;
    const r = nextRound(this.s);
    if (typeof r === 'string') return;
    this.sfx('shuffle');
    this.commit(r);
    void this.flow();
  }

  async end(): Promise<void> {
    const s = this.s;
    const t = matchWinner(s) ?? 0;
    const winners = s.n === 4 ? [t, t + 2] : [t];
    this.busy = true;
    this.say(`${this.sideName(t)} gana${s.n === 4 ? 'n' : ''} la partida.`, '¡Enhorabuena!');
    this.phones?.hub.publish();
    await this.wait(this.dur(3000) || 600);
    await this.finish({ winner: this.sideName(t), identity: winners.length === 1 ? this.seat(t).identity : -1, motto: s.mode === 'tute' ? 'Maestro del tute' : 'Brisca de campeonato', facts: [`Manos: ${s.wins.join(' – ')}`, `Se jugaron ${s.round} manos.`], winners });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones?.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    const s = this.s;
    if (s.phase !== 'play') return { ok: false, msg: 'La mano ha terminado: mira la tele.' };
    if (s.turn !== seat || s.trick.length === s.n) return { ok: false, msg: `Ahora le toca a ${this.name(s.turn)}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la tele aún está moviendo.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
    if (cmd.t === 'play') {
      const c = Number(cmd.card);
      const r = play(s, seat, c);
      if (typeof r === 'string') return { ok: false, msg: r };
      void this.doPlay(c);
      return { ok: true };
    }
    if (cmd.t === 'sing') {
      const what = cmd.what === 'tute' ? 'tute' : Number(cmd.what);
      const r = sing(s, seat, what);
      if (typeof r === 'string') return { ok: false, msg: r };
      void this.doSing(what);
      return { ok: true };
    }
    if (cmd.t === 'swap') {
      const r = swap(s, seat);
      if (typeof r === 'string') return { ok: false, msg: r };
      void this.doSwap();
      return { ok: true };
    }
    return { ok: false };
  }

  viewFor(seat: number): TutePhoneView {
    const s = this.s;
    const mine = s.phase === 'play' && s.turn === seat && s.trick.length < s.n;
    const can = mine ? singable(s, seat) : { suits: [], tute: false };
    return {
      game: 'tute',
      key: this.key(),
      mode: s.mode,
      phase: s.phase,
      myTurn: mine && !this.busy && !this.flowing,
      turnName: this.name(s.turn),
      hand: s.hands[seat] ?? [],
      legal: mine ? legal(s, seat) : [],
      trick: s.trick.map((p) => ({ card: p.card, name: this.name(p.seat) })),
      trump: s.trump,
      trumpName: SUIT_NAMES[s.trump].toLowerCase(),
      trumpCard: s.trumpCard,
      deck: s.deck.length + (s.trumpCard !== null ? 1 : 0),
      strict: strict(s),
      sing: can.suits.map((x) => ({ suit: x, label: `Cantar las ${x === s.trump ? 40 : 20} en ${SUIT_NAMES[x].toLowerCase()}` })),
      tute: can.tute,
      swap: mine && canSwap(s, seat),
      players: this.cfg.seats.map((x, i) => ({ name: this.name(i), color: IDENTITIES[x.identity].color, me: i === seat, turn: i === s.turn && s.phase === 'play', mate: s.n === 4 && i !== seat && i % 2 === seat % 2 })),
      score: `${s.wins[teamOf(s, seat)]} de ${s.target}`,
      last: this.lastText,
      result: s.phase === 'over' ? `Gana ${this.sideName(matchWinner(s) ?? 0)}` : s.phase === 'round' ? 'Fin de la mano: mira las cuentas en la tele.' : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones?.destroy();
  }
}

function summary(cfg: TableConfig, s: TState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const side = (t: number) => (s.n === 4 ? `${name(t)} y ${name(t + 2)}` : name(t));
  return {
    line: s.wins.map((w, t) => `${side(t)} ${w}`).join(', '),
    leader: null,
    facts: [s.mode === 'tute' ? 'Tute' : 'Brisca', `Mano ${s.round}`, `A ${s.target} manos`],
  };
}

function thumb(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#2E6B47"/>${[0, 1, 2].map((k) => `<rect x="${40 + k * 42}" y="${50 + k * 6}" width="60" height="90" rx="8" fill="#FFFBF0" stroke="#2B211B" stroke-width="3" transform="rotate(${(k - 1) * 12} ${70 + k * 42} 140)"/>`).join('')}</svg>`;
}

export const TUTE: GameDef<TState> = {
  id: 'tute',
  name: 'Tute y Brisca',
  min: 2,
  max: 4,
  create: (cfg, seed) => create(cfg.variants.modo === 'brisca' ? 'brisca' : 'tute', cfg.seats.length, cfg.quick ? 1 : Number(cfg.variants.manos ?? 2), seed),
  summary,
  thumb,
  view: TuteView,
};
