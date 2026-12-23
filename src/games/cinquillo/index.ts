/**
 * Cinquillo en la tele: las cuatro filas de palos, cada una con sus diez huecos (del as al rey) y
 * las cartas puestas creciendo desde el cinco. Arriba, cuántas cartas le quedan a cada uno. Abajo,
 * la mano de quien juega con el mando, con las cartas que se pueden poner marcadas. Con «Cada uno
 * con su móvil», la mano solo se ve en el móvil.
 */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { cardName, cardShort, SUIT_NAMES, type Card } from '../../cards/baraja';
import { cardImg } from '../../cards/img';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { CinquilloPhoneView, Command, CommandReply } from '../../remote/protocol';
import { h } from '../../ui/dom';
import { tokenSvg } from '../../ui/shapes';
import { GameView, type GameDef, pausedMsg, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { create, legal, machineMove, nextRound, play, type CState, type Level } from './rules';

const BW = 1100;
const HOW = [
  '1. Se reparten todas las cartas. Empieza quien tiene el cinco de oros.',
  '2. Un cinco abre su palo. Las demás cartas van pegadas a su fila: el 4 y el 6 junto al 5, y así hasta el as y el rey.',
  '3. Si puedes poner, tienes que poner. Si no, pasas.',
  '4. Gana la ronda quien se queda antes sin cartas.',
].join('\n');

export class CinquilloView extends GameView<CState> implements RemoteGame {
  phones: PhoneTable | null = null;
  flowing = false;
  lastText = '';
  helped = false;
  revealed = false;
  /** Carta que se señala en las filas (la que se mira con mando o desde el móvil). */
  ghost: Card | null = null;
  people: HTMLElement;
  rowsBox: HTMLElement;
  handBox: HTMLElement;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'cinquillo', BW);
    this.people = h('div', { class: 'es-people' });
    this.rowsBox = h('div', { class: 'ci-rows' });
    this.handBox = h('div', { class: 'ci-hand', 'data-cycle-root': 'lr' });
    this.board.append(h('div', { class: 'es-board' }, this.people, this.rowsBox, this.handBox));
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
    return false;
  }

  pauseExtras(): PanelButton[] {
    return [...super.pauseExtras(), { label: 'Cómo jugar', key: 'como', onClick: () => void this.app.notice('Cinquillo · Cómo jugar', HOW, 'Entendido') }];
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

  // ---------- Dibujo ----------

  render(): void {
    const s = this.s;
    this.people.replaceChildren(
      ...this.cfg.seats.map((seat, i) =>
        h(
          'div',
          { class: `es-p${i === s.turn && s.phase === 'play' ? ' turn' : ''}`, style: `--c:${IDENTITIES[seat.identity].color}` },
          h('span', { class: 'es-tok', html: tokenSvg(seat.identity, 44) }),
          h('span', { class: 'es-name' }, this.slotName(i)),
          h('span', { class: 'ci-count', 'aria-label': `${s.hands[i].length} cartas` }, String(s.hands[i].length)),
        ),
      ),
    );
    this.renderRows();
    this.renderHand();
    this.setScores(
      this.cfg.seats.map((_, i) => ({ seat: i, name: this.name(i), score: `${s.wins[i]}/${s.target}` })),
      s.phase === 'play' ? s.turn : -1,
    );
  }

  renderRows(): void {
    const s = this.s;
    this.rowsBox.replaceChildren(
      ...s.rows.map((r, suit) =>
        h(
          'div',
          { class: 'ci-row', 'aria-label': r ? `${SUIT_NAMES[suit]}: del ${r.lo + 1} al ${r.hi + 1}` : `${SUIT_NAMES[suit]}: sin abrir` },
          ...Array.from({ length: 10 }, (_, p) => {
            const c = suit * 10 + p;
            if (r && p >= r.lo && p <= r.hi) return cardImg(c, `ci-card${s.last?.card === c ? ' last' : ''}`);
            if (this.ghost === c) return cardImg(c, 'ci-card ci-ghost');
            return h('span', { class: `ci-slot${p === 4 ? ' five' : ''}` });
          }),
        ),
      ),
    );
  }

  renderHand(): void {
    const s = this.s;
    const seat = s.turn;
    const show = !this.phones && s.phase === 'play' && !this.isMachine(seat) && (this.cfg.variants.vista !== 'cortinilla' || this.revealed);
    if (!show) {
      this.handBox.replaceChildren(this.phones && s.phase === 'play' && !this.isMachine(seat) ? h('div', { class: 'es-note' }, `${this.name(seat)} juega desde su móvil.`) : '');
      return;
    }
    const ok = legal(s, seat);
    this.handBox.replaceChildren(
      ...s.hands[seat].map((c) => {
        const can = ok.includes(c) && !this.busy;
        const b = h('button', { class: `ci-hcard focusable${can ? ' can' : ''}`, type: 'button', disabled: !can, 'aria-label': `${cardName(c)}${can ? ', se puede poner' : ''}`, onclick: () => void this.doPlay(c) }, cardImg(c, ''));
        b.addEventListener('focus', () => this.setGhost(c));
        b.addEventListener('mouseenter', () => this.setGhost(c));
        return b;
      }),
    );
  }

  setGhost(c: Card | null): void {
    if (this.ghost === c) return;
    this.ghost = c;
    this.renderRows();
  }

  showTurn(): void {
    const s = this.s;
    if (s.phase !== 'play') {
      this.setTurn(null);
      return;
    }
    if (this.phones && !this.isMachine(s.turn)) {
      const st = this.phones.status(s.turn);
      this.setTurn(s.turn, st === 'Con su móvil' ? 'Juega desde su móvil' : st);
    } else this.setTurn(s.turn, `Ronda ${s.round} · le quedan ${s.hands[s.turn].length}`);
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
      if (ok && !this.helped && this.s.round === 1 && this.s.last === null) {
        this.helped = true;
        await this.app.notice('Cinquillo · Cómo jugar', HOW, 'Entendido');
      }
    } finally {
      this.flowing = false;
    }
    if (!this.alive) return;
    if (!ok) {
      this.pause();
      return;
    }
    this.ghost = null;
    this.render();
    this.showTurn();
    const s = this.s;
    if (s.phase === 'over') {
      void this.end();
      return;
    }
    if (s.phase === 'round') {
      this.say(`${this.name(s.roundWinner!)} se queda sin cartas y gana la ronda ${s.round}.`, '¡A barajar!');
      this.standardActions([{ label: 'Siguiente ronda', key: 'sig', primary: true, onClick: () => this.next() }], 'sig');
      return;
    }
    const seat = s.turn;
    if (!legal(s).length) {
      // Sin jugada: la tele pasa sola, tras un momento para que se vea.
      this.say(`${this.name(seat)} no tiene carta para poner y pasa.`, '', 'jugada');
      this.standardActions([]);
      this.busy = true;
      await this.wait(this.dur(1300) || 300);
      this.busy = false;
      if (!this.alive || this.s.turn !== seat) return;
      this.commit(play(this.s, seat, null) as CState);
      void this.flow();
      return;
    }
    if (this.isMachine(seat)) {
      this.machine();
      return;
    }
    this.turnTick(Math.min(...s.hands.map((x) => x.length)) <= 2);
    this.humanTurn();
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
    const first = this.s.rows.every((r) => r === null);
    this.say(first ? `${who}, empiezas con el cinco de oros.` : `${who}, pon una carta. Las que se pueden poner están levantadas.`, '', false);
    this.standardActions([]);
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
    this.ghost = null;
    this.commit(r);
    this.render();
    this.sfx('slide');
    const el = this.rowsBox.querySelector<HTMLElement>('.ci-card.last');
    if (el && this.app.speed) el.animate([{ transform: 'translateY(-40px) scale(1.15)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: this.dur(320), easing: 'ease-out' });
    const left = r.hands[seat].length;
    const near = left === 1 && this.relata() ? this.momento('casi', { jugador: this.name(seat) }) : null;
    this.say(`${this.name(seat)} pone ${cardName(c)}.`, left === 1 ? `¡Le queda una!${near ? ` ${near.texto}` : ''}` : '', left <= 1 ? true : 'jugada');
    await this.wait(this.dur(700) || 150);
    this.busy = false;
    if (!this.alive) return;
    void this.flow();
  }

  machine(): void {
    const seat = this.s.turn;
    const lvl = (this.seat(seat).level ?? 'tertulia') as Level;
    this.standardActions([]);
    this.say(`${this.name(seat)} piensa…`, '', false);
    this.later(this.thinkTime(), () => {
      if (this.s.turn !== seat || this.s.phase !== 'play') return;
      const c = machineMove(this.s, lvl, Math.random);
      if (c !== null) void this.doPlay(c);
    });
  }

  next(): void {
    const r = nextRound(this.s);
    if (typeof r === 'string' || this.busy) return;
    this.sfx('shuffle');
    this.commit(r);
    void this.flow();
  }

  async end(): Promise<void> {
    const s = this.s;
    const w = s.roundWinner ?? s.wins.indexOf(Math.max(...s.wins));
    this.busy = true;
    this.say(`${this.name(w)} gana el Cinquillo.`, '¡Enhorabuena!');
    this.phones?.hub.publish();
    await this.wait(this.dur(2500) || 500);
    const facts = [this.cfg.seats.map((_, i) => `${this.name(i)} ${s.wins[i]}`).join(' · ') + ' rondas', `Se jugaron ${s.round} rondas.`];
    await this.finish({ winner: this.name(w), identity: this.seat(w).identity, motto: 'Sin una carta en la mano', facts, winners: [w] });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones?.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    const s = this.s;
    if (s.phase !== 'play') return { ok: false, msg: 'La ronda ha terminado: mira la tele.' };
    if (s.turn !== seat) return { ok: false, msg: `Ahora le toca a ${this.name(s.turn)}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la tele aún está moviendo.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
    const c = Number(cmd.card);
    if (!legal(s, seat).includes(c)) return { ok: false, msg: 'Esa carta no se puede poner ahora.' };
    // Los mandos antiguos aún envían «look». No proyectar una elección privada.
    if (cmd.t === 'look') return { ok: true };
    if (cmd.t === 'play') {
      void this.doPlay(c);
      return { ok: true };
    }
    return { ok: false };
  }

  viewFor(seat: number): CinquilloPhoneView {
    const s = this.s;
    const ok = s.phase === 'play' && s.turn === seat ? legal(s, seat) : [];
    return {
      game: 'cinquillo',
      key: this.key(),
      phase: s.phase,
      myTurn: s.phase === 'play' && s.turn === seat && !this.busy && !this.flowing,
      turnName: this.name(s.turn),
      hand: (s.hands[seat] ?? []).map((c) => ({ card: c, name: cardShort(c), can: ok.includes(c) })),
      rows: s.rows.map((r) => (r ? [r.lo, r.hi] : null)),
      players: this.cfg.seats.map((x, i) => ({ name: this.name(i), color: IDENTITIES[x.identity].color, cards: s.hands[i].length, me: i === seat, turn: i === s.turn && s.phase === 'play', wins: s.wins[i] })),
      target: s.target,
      last: this.lastText,
      result: s.phase === 'over' ? `Gana ${this.name(s.roundWinner ?? 0)}` : s.phase === 'round' ? `${this.name(s.roundWinner ?? 0)} gana la ronda.` : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones?.destroy();
  }
}

function summary(cfg: TableConfig, s: CState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const max = Math.max(...s.wins);
  const lead = s.wins.filter((x) => x === max).length === 1 && max > 0 ? name(s.wins.indexOf(max)) : null;
  return {
    line: cfg.seats.map((_, i) => `${name(i)} ${s.wins[i]}`).join(', '),
    leader: lead ? `Va ganando ${lead}` : null,
    facts: [`Ronda ${s.round}`, `Gana quien llegue a ${s.target} rondas`],
  };
}

function thumb(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#1F5A44"/>${[0, 1, 2, 3].map((r) => `<rect x="30" y="${30 + r * 36}" width="140" height="26" rx="6" fill="#2E6B47"/><rect x="${80 - r * 8}" y="${30 + r * 36}" width="${40 + r * 16}" height="26" rx="6" fill="${['#C08A16', '#B3261E', '#2F5D8A', '#3E7D32'][r]}"/>`).join('')}</svg>`;
}

export const CINQUILLO: GameDef<CState> = {
  id: 'cinquillo',
  name: 'Cinquillo',
  min: 3,
  max: 5,
  create: (cfg, seed) => create(cfg.seats.length, cfg.quick ? 1 : Number(cfg.variants.rondas ?? 3), seed),
  summary,
  thumb,
  view: CinquilloView,
};

