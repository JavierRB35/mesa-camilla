/**
 * Chinchón en la tele. Arriba, cada jugador con sus cartas, sus puntos y si está fuera. En el centro,
 * el mazo y el descarte. Abajo, la mano de quien juega con el mando, ya ordenada en jugadas (la tele
 * las calcula) y lo suelto aparte. Al cerrar, la tele enseña cómo quedó la mano de todos.
 */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { cardName, cardShort, type Card } from '../../cards/baraja';
import { cardImg } from '../../cards/img';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { ChinchonPhoneView, Command, CommandReply } from '../../remote/protocol';
import { h } from '../../ui/dom';
import { tokenSvg } from '../../ui/shapes';
import { GameView, pausedMsg, type GameDef, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { arrange, canClose, CLOSE_MAX, create, discard, draw, looseAfter, machineDiscard, machineDraw, nextRound, type HState, type Level, type Melded } from './rules';

const BW = 1100;
const HOW = [
  '1. En tu turno, roba una carta (del mazo o la de arriba del descarte) y tira otra.',
  '2. Se juntan tríos o cuartetos del mismo número y escaleras de tres o más del mismo palo. La tele las ordena sola.',
  `3. Si lo que te queda suelto suma ${CLOSE_MAX} o menos, puedes cerrar al tirar. Cada uno suma lo suelto; quien cierra sin nada suelto resta 10.`,
  '4. Quien pase del límite de puntos queda fuera. Siete en escalera del mismo palo es chinchón: gana la partida.',
].join('\n');

/** La mano en el orden que se enseña: jugadas primero, lo suelto al final. */
export function shown(hand: Card[]): { m: Melded; groups: Card[][] } {
  const m = arrange(hand);
  return { m, groups: [...m.melds.map((g) => [...g].sort((a, b) => a - b)), [...m.loose].sort((a, b) => a - b)] };
}

class ChinchonView extends GameView<HState> implements RemoteGame {
  phones: PhoneTable | null = null;
  flowing = false;
  lastText = '';
  helped = false;
  revealed = false;
  sel: Card | null = null;
  people: HTMLElement;
  center: HTMLElement;
  handBox: HTMLElement;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'chinchon', BW);
    this.people = h('div', { class: 'es-people' });
    this.center = h('div', { class: 'ch-center' });
    this.handBox = h('div', { class: 'ch-hand', 'data-cycle-root': 'lr' });
    this.board.append(h('div', { class: 'es-board' }, this.people, this.center, this.handBox));
    if (table.cfg.variants.movil === 'si') this.phones = new PhoneTable(this as never);
    this.render();
  }

  get s(): HState {
    return this.state;
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (this.alive && !this.busy) this.showTurn();
  }

  commit(state: HState): void {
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
    if (this.sel === null) return false;
    this.sel = null;
    this.renderHand();
    this.humanTurn();
    return true;
  }

  pauseExtras(): PanelButton[] {
    return [...super.pauseExtras(), { label: 'Cómo jugar', key: 'como', onClick: () => void this.app.notice('Chinchón · Cómo jugar', HOW, 'Entendido') }];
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
          { class: `es-p${i === s.turn && (s.phase === 'draw' || s.phase === 'discard') ? ' turn' : ''}${s.out[i] ? ' out' : ''}`, style: `--c:${IDENTITIES[seat.identity].color}` },
          h('span', { class: 'es-tok', html: tokenSvg(seat.identity, 44) }),
          h('span', { class: 'es-name' }, this.slotName(i)),
          h('span', { class: 'ch-pts' }, s.out[i] ? 'Fuera' : `${s.scores[i]}`),
        ),
      ),
    );
    if ((s.phase === 'round' || s.phase === 'over') && s.end) this.center.replaceChildren(this.endBox());
    else {
      const top = s.discard[s.discard.length - 1];
      this.center.replaceChildren(
        h('div', { class: 'ch-pile' }, cardImg(null, 'ch-card'), h('span', {}, `Mazo · ${s.deck.length}`)),
        h('div', { class: 'ch-pile' }, top !== undefined ? cardImg(top, 'ch-card top') : h('span', { class: 'ch-card empty' }), h('span', {}, 'Descarte')),
        h('div', { class: 'ch-limit' }, `Límite ${s.limit} · ronda ${s.round}`),
      );
    }
    this.renderHand();
    this.setScores(
      this.cfg.seats.map((_, i) => ({ seat: i, name: this.name(i), score: s.out[i] ? 'fuera' : `${s.scores[i]}` })),
      s.phase === 'draw' || s.phase === 'discard' ? s.turn : -1,
    );
  }

  endBox(): HTMLElement {
    const s = this.s;
    const e = s.end!;
    return h(
      'div',
      { class: 'ch-end paper' },
      h('h3', {}, e.chinchon ? `¡Chinchón de ${this.name(e.closer)}!` : `${this.name(e.closer)} cierra`),
      ...e.hands.map((m, i) => {
        if (!m) return null;
        const groups = [...m.melds, m.loose];
        return h(
          'div',
          { class: 'ch-endrow' },
          h('span', { class: 'ch-endname' }, this.name(i)),
          h('span', { class: 'ch-endcards' }, ...groups.map((g, k) => h('span', { class: `ch-group${k === groups.length - 1 ? ' loose' : ''}` }, ...g.map((c) => cardImg(c, 'ch-mini'))))),
          h('strong', {}, e.chinchon ? '' : `${e.gained[i] > 0 ? '+' : ''}${e.gained[i]} → ${s.scores[i]}`),
        );
      }),
      e.outNow.length ? h('div', { class: 'ch-note' }, `Quedan fuera: ${e.outNow.map((i) => this.name(i)).join(', ')}.`) : null,
      e.back.length ? h('div', { class: 'ch-note' }, `Se reenganchan: ${e.back.map((i) => this.name(i)).join(', ')}.`) : null,
    );
  }

  renderHand(): void {
    const s = this.s;
    const seat = s.turn;
    const playing = s.phase === 'draw' || s.phase === 'discard';
    const show = !this.phones && playing && !this.isMachine(seat) && (this.cfg.variants.vista !== 'cortinilla' || this.revealed);
    if (!show) {
      this.handBox.replaceChildren(this.phones && playing && !this.isMachine(seat) ? h('div', { class: 'es-note' }, `${this.name(seat)} juega desde su móvil.`) : '');
      return;
    }
    const { m, groups } = shown(s.hands[seat]);
    const can = s.phase === 'discard' && !this.busy && this.sel === null;
    // La recién robada (va al final de la mano) se marca para encontrarla.
    const fresh = s.phase === 'discard' ? s.hands[seat][s.hands[seat].length - 1] : null;
    this.handBox.replaceChildren(
      h('div', { class: 'es-handlabel' }, `Cartas de ${this.name(seat)} · suelto: ${m.points}`),
      ...groups.filter((g) => g.length).map((g, k, all) =>
        h(
              'div',
              { class: `ch-hgroup${k === all.length - 1 && !m.melds.includes(g) && m.loose.length ? ' loose' : ''}` },
              ...g.map((c) => h('button', { class: `ch-hcard focusable${this.sel === c ? ' sel' : ''}${fresh === c ? ' new' : ''}`, type: 'button', disabled: !can && this.sel !== c, 'aria-label': cardName(c), onclick: () => this.pick(c) }, cardImg(c, ''))),
            ),
      ),
    );
  }

  showTurn(): void {
    const s = this.s;
    if (s.phase !== 'draw' && s.phase !== 'discard') {
      this.setTurn(null);
      return;
    }
    if (this.phones && !this.isMachine(s.turn)) {
      const st = this.phones.status(s.turn);
      this.setTurn(s.turn, st === 'Con su móvil' ? 'Juega desde su móvil' : st);
    } else this.setTurn(s.turn, s.phase === 'draw' ? 'Roba una carta' : 'Tira una carta');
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
        await this.app.notice('Chinchón · Cómo jugar', HOW, 'Entendido');
      }
    } finally {
      this.flowing = false;
    }
    if (!this.alive) return;
    if (!ok) {
      this.pause();
      return;
    }
    this.sel = null;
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
    if (s.phase === 'draw') {
      const top = s.discard[s.discard.length - 1];
      this.say(`${who}, roba una carta.`, '', false);
      const btns: PanelButton[] = [{ label: 'Robar del mazo', key: 'mazo', primary: true, onClick: () => void this.doDraw('mazo') }];
      if (top !== undefined) btns.push({ label: `Coger ${cardShort(top)}`, key: 'desc', onClick: () => void this.doDraw('descarte') });
      this.standardActions(btns, 'mazo');
      return;
    }
    this.say(`${who}, elige la carta que tiras.`, '', false);
    this.standardActions([]);
    // Se empieza en la carta que menos suelto deja (la que tiraría casi cualquiera).
    const hand = s.hands[s.turn];
    const took = s.last?.took ?? null;
    const best = [...hand].filter((c) => c !== took).sort((a, b) => looseAfter(hand, a) - looseAfter(hand, b) || b - a)[0];
    const btn = [...this.handBox.querySelectorAll<HTMLElement>('button')].find((b) => b.getAttribute('aria-label') === cardName(best)) ?? this.handBox.querySelector<HTMLElement>('button:not([disabled])');
    setTimeout(() => btn?.isConnected && btn.focus({ preventScroll: true }), 30);
  }

  pick(c: Card): void {
    if (this.busy || this.s.phase !== 'discard') return;
    const hand = this.s.hands[this.s.turn];
    this.sel = c;
    this.renderHand();
    const close = canClose(hand, c);
    const left = looseAfter(hand, c);
    const btns: PanelButton[] = [{ label: `Tirar ${cardShort(c)}`, key: 'tirar', primary: !close, onClick: () => void this.doDiscard(c, false) }];
    if (close) btns.unshift({ label: `Tirar y cerrar`, key: 'cerrar', primary: true, onClick: () => void this.doDiscard(c, true) });
    btns.push({ label: 'Otra carta', key: 'otra', onClick: () => this.cancelSelection() });
    this.say(close ? `Tirando ${cardName(c)} te queda ${left} suelto: puedes cerrar.` : `Tirando ${cardName(c)} te quedan ${left} puntos sueltos.`, '', false);
    this.setActions(btns, close ? 'cerrar' : 'tirar');
  }

  async doDraw(from: 'mazo' | 'descarte'): Promise<void> {
    if (this.busy) return;
    const seat = this.s.turn;
    const r = draw(this.s, seat, from);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    this.busy = true;
    this.standardActions([]);
    this.commit(r);
    this.sfx('slide');
    this.render();
    if (from === 'descarte') this.say(`${this.name(seat)} coge ${cardName(r.last!.took!)} del descarte.`, '', 'jugada');
    else this.say(`${this.name(seat)} roba del mazo.`, '', 'jugada');
    await this.wait(this.dur(450) || 100);
    this.busy = false;
    if (!this.alive) return;
    void this.flow();
  }

  async doDiscard(c: Card, close: boolean): Promise<void> {
    if (this.busy) return;
    const seat = this.s.turn;
    const r = discard(this.s, seat, c, close);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    this.busy = true;
    this.standardActions([]);
    this.revealed = false;
    this.sel = null;
    this.commit(r);
    this.sfx(close ? 'stamp' : 'slide');
    this.render();
    if (close && r.end) {
      const e = r.end;
      this.say(e.chinchon ? `¡Chinchón de ${this.name(seat)}!` : `${this.name(seat)} tira ${cardName(c)} y cierra.`, e.chinchon ? '¡Siete en escalera!' : 'Se cuentan los puntos.');
      await this.wait(this.dur(1500) || 300);
    } else {
      this.say(`${this.name(seat)} tira ${cardName(c)}.`, '', 'jugada');
      await this.wait(this.dur(500) || 100);
    }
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
      if (this.s.turn !== seat) return;
      if (this.s.phase === 'draw') void this.doDraw(machineDraw(this.s, lvl));
      else if (this.s.phase === 'discard') {
        const m = machineDiscard(this.s, lvl, Math.random);
        void this.doDiscard(m.card, m.close);
      }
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
    const w = s.winner ?? 0;
    this.busy = true;
    this.say(`${this.name(w)} gana el Chinchón.`, s.end?.chinchon ? '¡Con chinchón!' : '¡El último en pie!');
    this.phones?.hub.publish();
    await this.wait(this.dur(3000) || 600);
    const facts = [this.cfg.seats.map((_, i) => `${this.name(i)} ${s.out[i] ? 'fuera' : s.scores[i]}`).join(' · '), `Se jugaron ${s.round} rondas.`];
    await this.finish({ winner: this.name(w), identity: this.seat(w).identity, motto: s.end?.chinchon ? '¡Chinchón!' : 'Cerró la mesa', facts, winners: [w] });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones?.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    const s = this.s;
    if (s.phase !== 'draw' && s.phase !== 'discard') return { ok: false, msg: 'La ronda ha terminado: mira la tele.' };
    if (s.turn !== seat) return { ok: false, msg: `Ahora le toca a ${this.name(s.turn)}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la tele aún está moviendo.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
    if (cmd.t === 'draw') {
      const from = cmd.from === 'descarte' ? 'descarte' : 'mazo';
      const r = draw(s, seat, from);
      if (typeof r === 'string') return { ok: false, msg: r };
      void this.doDraw(from);
      return { ok: true };
    }
    if (cmd.t === 'discard') {
      const c = Number(cmd.card);
      const r = discard(s, seat, c, !!cmd.close);
      if (typeof r === 'string') return { ok: false, msg: r };
      void this.doDiscard(c, !!cmd.close);
      return { ok: true };
    }
    return { ok: false };
  }

  viewFor(seat: number): ChinchonPhoneView {
    const s = this.s;
    const playing = s.phase === 'draw' || s.phase === 'discard';
    const mine = playing && s.turn === seat;
    const hand = s.hands[seat] ?? [];
    const { m, groups } = shown(hand);
    const top = s.discard[s.discard.length - 1];
    return {
      game: 'chinchon',
      key: this.key(),
      phase: s.phase,
      myTurn: mine && !this.busy && !this.flowing,
      turnName: this.name(s.turn),
      out: s.out[seat],
      groups,
      loose: m.points,
      options: mine && s.phase === 'discard' ? hand.map((c) => ({ card: c, name: cardShort(c), left: looseAfter(hand, c), close: canClose(hand, c) })) : [],
      top: top ?? null,
      topName: top !== undefined ? cardShort(top) : '',
      took: s.phase === 'discard' && s.last?.seat === seat ? s.last.took : null,
      deck: s.deck.length,
      limit: s.limit,
      players: this.cfg.seats.map((x, i) => ({ name: this.name(i), color: IDENTITIES[x.identity].color, me: i === seat, turn: i === s.turn && playing, score: s.scores[i], out: s.out[i] })),
      last: this.lastText,
      result: s.phase === 'over' ? `Gana ${this.name(s.winner ?? 0)}` : s.phase === 'round' ? 'Fin de la ronda: mira las cuentas en la tele.' : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones?.destroy();
  }
}

function summary(cfg: TableConfig, s: HState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const alive = cfg.seats.map((_, i) => i).filter((i) => !s.out[i]);
  const best = alive.length ? alive.reduce((a, i) => (s.scores[i] < s.scores[a] ? i : a)) : 0;
  return {
    line: cfg.seats.map((_, i) => `${name(i)} ${s.out[i] ? 'fuera' : s.scores[i]}`).join(', '),
    leader: s.round > 1 ? `Va mejor ${name(best)}` : null,
    facts: [`Ronda ${s.round}`, `Límite ${s.limit} puntos`],
  };
}

function thumb(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#1F5A44"/>${[0, 1, 2, 3, 4, 5, 6].map((k) => `<rect x="${22 + k * 22}" y="${60 + Math.abs(k - 3) * 6}" width="40" height="60" rx="6" fill="#FFFBF0" stroke="#2B211B" stroke-width="3" transform="rotate(${(k - 3) * 7} ${42 + k * 22} 120)"/>`).join('')}</svg>`;
}

export const CHINCHON: GameDef<HState> = {
  id: 'chinchon',
  name: 'Chinchón',
  min: 2,
  max: 4,
  create: (cfg, seed) => create(cfg.seats.length, cfg.quick ? 50 : Number(cfg.variants.limite ?? 100), cfg.variants.comodines === 'si', cfg.variants.reenganche !== 'no', seed),
  summary,
  thumb,
  view: ChinchonView,
};
