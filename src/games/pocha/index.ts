/**
 * La Pocha en la tele. Arriba, cada jugador con lo que ha pedido y las bazas que lleva. En el
 * centro, la baza en juego (o, mientras se pide, el triunfo en grande). Debajo, la ronda, el triunfo
 * y la suma de lo pedido. Abajo, la mano de quien juega con el mando (con cortinilla o a la vista) y,
 * al pedir, los números para elegir. Con móviles, la mano solo está en el móvil.
 */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { cardName, cardSvg, SUIT_NAMES, type Card } from '../../cards/baraja';
import { cardImg } from '../../cards/img';
import { trickWinner } from '../../cards/bazas';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, PochaPhoneView } from '../../remote/protocol';
import { h } from '../../ui/dom';
import { tokenSvg } from '../../ui/shapes';
import { GameView, pausedMsg, type GameDef, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { bid, bidSum, cardsNow, collect, create, forbidden, leaders, legal, machineBid, machinePlay, nextRound, play, type Level, type PState } from './rules';

const BW = 1100;
const how = (s: PState) =>
  [
    '1. Cada ronda se reparte una carta más (y, si se juega así, luego una menos). Una carta descubierta marca el triunfo.',
    '2. Antes de jugar, cada uno dice cuántas bazas hará.' + (s.noSquare ? ' El último no puede pedir lo que haría que la suma cuadre con las cartas.' : ''),
    s.mount ? '3. Hay que asistir al palo y ganar si se puede; sin el palo, fallar con triunfo. La tele solo deja echar las que valen.' : '3. Hay que asistir al palo que sale; sin él, se echa cualquiera. Gana el triunfo más alto o, si no, la más alta del palo.',
    '4. Acertar da 10 puntos más 5 por baza; fallar resta 5 por cada baza de diferencia.',
  ].join('\n');

class PochaView extends GameView<PState> implements RemoteGame {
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
    super(app, table, 'pocha', BW);
    this.people = h('div', { class: 'po-people' });
    this.felt = h('div', { class: 'es-felt' });
    this.info = h('div', { class: 'es-info' });
    this.handBox = h('div', { class: 'ch-hand po-hand', 'data-cycle-root': 'lr' });
    this.board.append(h('div', { class: 'es-board' }, this.people, this.felt, this.info, this.handBox));
    if (table.cfg.variants.movil === 'si') this.phones = new PhoneTable(this as never);
    this.render();
  }

  get s(): PState {
    return this.state;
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

  pauseExtras(): PanelButton[] {
    return [...super.pauseExtras(), { label: 'Cómo jugar', key: 'como', onClick: () => void this.app.notice('La Pocha · Cómo jugar', how(this.s), 'Entendido') }];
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

  trumpName(): string {
    return SUIT_NAMES[this.s.trump].toLowerCase();
  }

  // ---------- Dibujo ----------

  render(): void {
    const s = this.s;
    const live = s.phase === 'bid' || (s.phase === 'play' && s.trick.length < s.n);
    const two = s.n >= 5;
    this.people.className = `po-people${two ? ' dos' : ''}`;
    this.people.style.gridTemplateColumns = `repeat(${two ? 3 : s.n}, minmax(0, 1fr))`;
    this.people.replaceChildren(
      ...this.cfg.seats.map((seat, i) => {
        const b = s.bids[i];
        // Quien pide 0 no se pinta de verde hasta acabar la ronda: «va justo» desde la primera baza confunde.
        const hit = s.phase !== 'bid' && b !== null && s.won[i] === b && (b > 0 || s.phase === 'round' || s.phase === 'over');
        const over = b !== null && s.won[i] > b;
        return h(
          'div',
          { class: `po-p${live && s.turn === i ? ' now' : ''}`, style: `--c:${IDENTITIES[seat.identity].color}` },
          h('div', { class: 'po-who' }, h('span', { class: 'es-tok', html: tokenSvg(seat.identity, 40) }), h('span', { class: 'es-name' }, this.slotName(i))),
          h(
            'div',
            { class: 'po-bw' },
            h('span', { class: 'po-chip' }, h('small', {}, 'Pide'), h('b', {}, b === null ? '·' : String(b))),
            h('span', { class: `po-chip${hit ? ' po-ok' : over ? ' po-bust' : ''}` }, h('small', {}, 'Lleva'), h('b', {}, s.phase === 'bid' ? '·' : String(s.won[i]))),
          ),
        );
      }),
    );
    if ((s.phase === 'round' || s.phase === 'over') && s.delta) this.felt.replaceChildren(this.endBox());
    else if (s.phase === 'bid') {
      this.felt.replaceChildren(
        h(
          'div',
          { class: 'po-bidding' },
          cardImg(s.trumpCard, 'po-trumpcard'),
          h(
            'div',
            { class: 'po-bidtext' },
            h('strong', {}, `${cardsNow(s)} ${cardsNow(s) === 1 ? 'carta' : 'cartas'}`),
            h('span', { class: 'po-trumpname' }, `Triunfo: ${this.trumpName()}`),
            s.trumpInHand ? h('small', {}, `Es la última carta de ${this.name(s.dealer)}`) : null,
            h('span', {}, `Pide ${this.name(s.turn)}`),
          ),
        ),
      );
    } else {
      const won = s.trick.length === s.n ? trickWinner(s.trick, s.trump) : null;
      this.felt.replaceChildren(
        s.trick.length
          ? h(
              'div',
              { class: `tu-trick po-trick${s.n > 4 ? ' many' : ''}` },
              ...s.trick.map((p) =>
                h(
                  'div',
                  { class: `tu-play${won === p.seat ? ' won' : ''}` },
                  cardImg(p.card, 'tu-card'),
                  // Con 5 o 6 no cabe el nombre: va la ficha de cada uno, la misma que en su recuadro.
                  s.n > 4
                    ? h('span', { class: 'po-tok', 'aria-label': this.name(p.seat), html: tokenSvg(this.seat(p.seat).identity, 52) })
                    : h('span', { style: `--c:${IDENTITIES[this.seat(p.seat).identity].color}` }, this.name(p.seat)),
                ),
              ),
            )
          : h('div', { class: 'es-empty' }, s.lastTrick ? `Sale ${this.name(s.turn)}` : `Reparte ${this.name(s.dealer)}. Sale ${this.name(s.turn)}.`),
      );
    }
    const sum = bidSum(s);
    this.info.replaceChildren(
      h('span', { class: 'es-pile' }, `Ronda ${s.round} de ${s.schedule.length}`),
      h('span', { class: 'es-deck' }, cardImg(s.trumpCard, 'po-trumpmini'), `Triunfo: ${this.trumpName()}`),
      h('span', { class: 'es-pile' }, s.phase === 'bid' && !s.bids.some((b) => b !== null) ? `${cardsNow(s)} ${cardsNow(s) === 1 ? 'carta' : 'cartas'}` : `Pedidas ${sum} de ${cardsNow(s)}`),
    );
    this.renderHand();
    this.setScores(
      this.cfg.seats.map((_, i) => ({ seat: i, name: this.name(i), score: String(s.scores[i]) })),
      live ? s.turn : -1,
    );
  }

  endBox(): HTMLElement {
    const s = this.s;
    const d = s.delta!;
    return h(
      'div',
      { class: 'es-result paper po-result' },
      h('h3', {}, s.phase === 'over' ? 'Última ronda' : `Fin de la ronda ${s.round}`),
      ...this.cfg.seats.map((_, i) =>
        h(
          'div',
          { class: 'es-line' },
          h('span', {}, this.name(i)),
          h('span', { class: 'es-detail' }, `pidió ${s.bids[i]} · hizo ${s.won[i]}`),
          h('strong', { class: d[i] > 0 ? 'po-plus' : 'po-minus' }, d[i] > 0 ? `+${d[i]}` : String(d[i])),
        ),
      ),
    );
  }

  /** Quien juega con el mando ve aquí su mano (y, al pedir, los números). */
  renderHand(): void {
    const s = this.s;
    const seat = s.turn;
    const live = s.phase === 'bid' || (s.phase === 'play' && s.trick.length < s.n);
    const show = !this.phones && live && !this.isMachine(seat) && (this.cfg.variants.vista !== 'cortinilla' || this.revealed);
    if (!show) {
      this.handBox.replaceChildren(this.phones && live && !this.isMachine(seat) ? h('div', { class: 'es-note' }, `${this.name(seat)} ${s.phase === 'bid' ? 'pide' : 'juega'} desde su móvil.`) : '');
      return;
    }
    const hand = s.hands[seat];
    if (s.phase === 'bid') {
      const k = cardsNow(s);
      const f = forbidden(s, seat);
      this.handBox.replaceChildren(
        h('div', { class: 'es-handlabel' }, `Cartas de ${this.name(seat)}: ¿cuántas bazas harás?`),
        h('div', { class: `po-hview${hand.length > 7 ? ' many' : ''}` }, ...hand.map((c) => cardImg(c, 'po-hcard'))),
        h(
          'div',
          { class: `po-bids${k > 6 ? ' many' : ''}` },
          ...Array.from({ length: k + 1 }, (_, b) =>
            h('button', { class: 'po-bidbtn focusable', type: 'button', disabled: this.busy || f === b, 'aria-label': f === b ? `${b}: no se puede, cuadraría` : `Pedir ${b}`, onclick: () => void this.doBid(b) }, String(b)),
          ),
        ),
      );
      return;
    }
    const ok = legal(s, seat);
    this.handBox.replaceChildren(
      h('div', { class: 'es-handlabel' }, `Cartas de ${this.name(seat)}`),
      h(
        'div',
        { class: `ch-hgroup loose tu-hgroup${hand.length > 6 ? ' many' : ''}` },
        ...hand.map((c) => h('button', { class: `ch-hcard focusable${ok.includes(c) ? '' : ' off'}`, type: 'button', disabled: this.busy || !ok.includes(c), 'aria-label': cardName(c), onclick: () => void this.doPlay(c) }, cardImg(c, ''))),
      ),
    );
  }

  showTurn(): void {
    const s = this.s;
    if ((s.phase !== 'play' && s.phase !== 'bid') || (s.phase === 'play' && s.trick.length === s.n)) {
      this.setTurn(null);
      return;
    }
    if (this.phones && !this.isMachine(s.turn)) {
      const st = this.phones.status(s.turn);
      this.setTurn(s.turn, st === 'Con su móvil' ? (s.phase === 'bid' ? 'Pide desde su móvil' : 'Juega desde su móvil') : st);
    } else this.setTurn(s.turn, s.phase === 'bid' ? 'Pide bazas' : s.trick.length ? 'Echa carta' : 'Sale');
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
      if (ok && !this.helped && this.s.round === 1 && this.s.phase === 'bid' && !this.s.bids.some((b) => b !== null)) {
        this.helped = true;
        await this.app.notice('La Pocha · Cómo jugar', how(this.s), 'Entendido');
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
      this.standardActions([{ label: 'Siguiente ronda', key: 'sig', primary: true, onClick: () => this.next() }], 'sig');
      return;
    }
    if (s.phase === 'play' && s.trick.length === s.n) {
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

  humanTurn(): void {
    const s = this.s;
    const who = this.name(s.turn);
    const bidding = s.phase === 'bid';
    if (this.phones) {
      this.say(bidding ? `${who}, ¿cuántas bazas harás?` : `Le toca a ${who}.`, bidding ? 'Dilo en tu móvil.' : 'Juega desde el móvil.', false);
      this.callTurn(s.turn, s.phase);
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
    if (bidding) {
      const f = forbidden(s, s.turn);
      this.say(`${who}, ¿cuántas bazas harás?`, f !== null ? `No puedes pedir ${f}: cuadraría.` : '', false);
    } else this.say(`${who}, ${s.trick.length ? 'echa una carta' : 'sales tú'}. Pediste ${s.bids[s.turn]}, llevas ${s.won[s.turn]}.`, '', false);
    this.standardActions([]);
    const b = this.handBox.querySelector<HTMLElement>('button:not([disabled])');
    setTimeout(() => b?.isConnected && b.focus({ preventScroll: true }), 30);
  }

  async doBid(k: number): Promise<void> {
    if (this.busy) return;
    const seat = this.s.turn;
    const r = bid(this.s, seat, k);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    this.busy = true;
    this.standardActions([]);
    this.revealed = false;
    this.commit(r);
    this.sfx('paper');
    this.render();
    this.say(`${this.name(seat)} pide ${k}.`, r.phase === 'play' ? `Entre todos, ${bidSum(r)} de ${cardsNow(r)}.` : '', 'jugada');
    await this.wait(this.dur(r.phase === 'play' ? 1100 : 500) || 120);
    this.busy = false;
    if (this.alive) void this.flow();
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
    if (this.alive) void this.flow();
  }

  /** Baza completa: se deja ver, se dice quién la gana y se recoge. */
  async gather(): Promise<void> {
    this.busy = true;
    const s = this.s;
    const w = trickWinner(s.trick, s.trump);
    this.render();
    if (!this.cuenta([this.jugada('cartas.recoge', { jugador: this.name(w) })])) this.say(`Baza para ${this.name(w)}.`, '', false);
    await this.wait(this.dur(1200) || 200);
    if (!this.alive) return;
    const r = collect(this.s);
    if (typeof r === 'string') {
      this.busy = false;
      return;
    }
    this.commit(r);
    this.sfx('shuffle');
    if (r.phase === 'round' || r.phase === 'over') {
      const hits = this.cfg.seats.map((_, i) => i).filter((i) => r.bids[i] === r.won[i]);
      this.sfx(hits.length ? 'stamp' : 'nope');
      // Lo pedido y lo hecho están a la vista de todos en el marcador.
      const off = this.cfg.seats.map((_, i) => Math.abs((r.bids[i] ?? 0) - r.won[i]));
      const worst = off.indexOf(Math.max(...off));
      const quip = !this.relata() ? null : hits.length === 1 ? this.momento('cartas.clavado', { jugador: this.name(hits[0]) }) : !hits.length && off[worst] >= 2 && off.filter((x) => x === off[worst]).length === 1 ? this.momento('cartas.desviado', { jugador: this.name(worst) }) : null;
      const moved = this.tabla(r.scores);
      this.say(hits.length ? `Aciertan: ${hits.map((i) => this.name(i)).join(', ')}.` : 'Nadie acierta esta ronda.', [quip?.texto, moved?.texto].filter(Boolean).join(' '));
    }
    this.busy = false;
    void this.flow();
  }

  machine(): void {
    const seat = this.s.turn;
    const lvl = (this.seat(seat).level ?? 'tertulia') as Level;
    const phase = this.s.phase;
    this.standardActions([]);
    this.later(this.thinkTime(), () => {
      const s = this.s;
      if (s.turn !== seat || s.phase !== phase) return;
      if (phase === 'bid') void this.doBid(machineBid(s, seat, lvl, Math.random));
      else void this.doPlay(machinePlay(s, seat, lvl, Math.random));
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
    const top = leaders(s);
    this.busy = true;
    this.standardActions([]);
    const winner = top.map((i) => this.name(i)).join(' y ');
    this.say(`${winner} gana${top.length > 1 ? 'n' : ''} la partida con ${s.scores[top[0]]} puntos.`, '¡Enhorabuena!');
    this.phones?.hub.publish();
    await this.wait(this.dur(2500) || 500);
    const sure = s.hits.indexOf(Math.max(...s.hits));
    const facts = [
      this.cfg.seats.map((_, i) => i).sort((a, b) => s.scores[b] - s.scores[a]).map((i) => `${this.name(i)} ${s.scores[i]}`).join(' · '),
      `Se jugaron ${s.schedule.length} rondas.`,
      `Más certero: ${this.name(sure)} (${s.hits[sure]} de ${s.schedule.length} acertadas).`,
    ];
    await this.finish({ winner, identity: top.length > 1 ? -1 : this.seat(top[0]).identity, motto: 'Dicho y hecho', facts, winners: top });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones?.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    const s = this.s;
    if (s.phase !== 'play' && s.phase !== 'bid') return { ok: false, msg: 'La ronda ha terminado: mira la tele.' };
    if (s.turn !== seat || (s.phase === 'play' && s.trick.length === s.n)) return { ok: false, msg: `Ahora le toca a ${this.name(s.turn)}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la tele aún está moviendo.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
    if (cmd.t === 'bid') {
      const k = Number(cmd.k);
      const r = bid(s, seat, k);
      if (typeof r === 'string') return { ok: false, msg: r };
      void this.doBid(k);
      return { ok: true };
    }
    if (cmd.t === 'play') {
      const c = Number(cmd.card);
      const r = play(s, seat, c);
      if (typeof r === 'string') return { ok: false, msg: r };
      void this.doPlay(c);
      return { ok: true };
    }
    return { ok: false };
  }

  viewFor(seat: number): PochaPhoneView {
    const s = this.s;
    const live = s.phase === 'bid' || (s.phase === 'play' && s.trick.length < s.n);
    const mine = live && s.turn === seat;
    return {
      game: 'pocha',
      key: this.key(),
      phase: s.phase,
      myTurn: mine && !this.busy && !this.flowing,
      turnName: this.name(s.turn),
      needBid: mine && s.phase === 'bid',
      forbid: mine ? forbidden(s, seat) : null,
      cards: cardsNow(s),
      round: s.round,
      rounds: s.schedule.length,
      hand: s.hands[seat] ?? [],
      legal: mine && s.phase === 'play' ? legal(s, seat) : [],
      trick: s.trick.map((p) => ({ card: p.card, name: this.name(p.seat) })),
      trumpCard: s.trumpCard,
      trumpName: this.trumpName(),
      mount: s.mount,
      players: this.cfg.seats.map((x, i) => ({ name: this.name(i), color: IDENTITIES[x.identity].color, bid: s.bids[i], won: s.won[i], score: s.scores[i], me: i === seat, turn: live && i === s.turn })),
      myBid: s.bids[seat] ?? null,
      myWon: s.won[seat] ?? 0,
      score: s.scores[seat] ?? 0,
      delta: s.delta ? s.delta[seat] : null,
      last: this.lastText,
      result: s.phase === 'over' ? `Gana ${leaders(s).map((i) => this.name(i)).join(' y ')}` : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones?.destroy();
  }
}

function summary(cfg: TableConfig, s: PState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const top = leaders(s);
  return {
    line: cfg.seats.map((_, i) => `${name(i)} ${s.scores[i]}`).join(', '),
    leader: top.length === 1 && s.scores[top[0]] !== 0 ? `Va ganando ${name(top[0])}` : null,
    facts: [`Ronda ${s.round} de ${s.schedule.length}`, `${cardsNow(s)} ${cardsNow(s) === 1 ? 'carta' : 'cartas'}`],
  };
}

function thumb(): string {
  const inner = (c: number) => cardSvg(c).replace(/<\/?svg[^>]*>/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#2F5D8A"/>${[0, 1, 2].map((k) => `<g transform="translate(${30 + k * 34} ${36 + k * 8}) rotate(${(k - 1) * 10} 40 60) scale(.52)">${inner([0, 12, 29][k])}</g>`).join('')}<circle cx="156" cy="154" r="30" fill="#F7D046" stroke="#2B211B" stroke-width="5"/><text x="156" y="168" font-size="40" font-family="Georgia,serif" font-weight="700" fill="#2B211B" text-anchor="middle">3</text></svg>`;
}

export const POCHA: GameDef<PState> = {
  id: 'pocha',
  name: 'La Pocha',
  min: 3,
  max: 6,
  create: (cfg, seed) => create(cfg.seats.length, { down: !cfg.quick && cfg.variants.rondas !== 'sube', noSquare: cfg.variants.cuadrar !== 'no', mount: cfg.variants.montar === 'si', top: cfg.quick ? Math.min(5, Math.floor(40 / cfg.seats.length)) : undefined }, seed),
  summary,
  thumb,
  view: PochaView,
};
