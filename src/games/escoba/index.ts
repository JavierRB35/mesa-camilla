/**
 * Escoba en la tele. Arriba, cada jugador (o pareja) con las cartas que le quedan, su montón y sus
 * escobas. En el centro, la mesa. Abajo, la mano de quien juega con el mando (a la vista o con
 * cortinilla). Con «Cada uno con su móvil», la mano solo está en el móvil y la tele nunca la enseña.
 */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { cardName, cardShort, cardSvg, type Card } from '../../cards/baraja';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, EscobaPhoneView } from '../../remote/protocol';
import { bakeImg } from '../../ui/bake';
import { h } from '../../ui/dom';
import { tokenSvg } from '../../ui/shapes';
import { GameView, type GameDef } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { captures, create, machineMove, nextRound, play, value, winnerTeam, type EState, type Level } from './rules';

const BW = 1100;
const HOW = [
  '1. En tu turno tira una carta de tu mano.',
  '2. Si con cartas de la mesa suma 15, te las llevas. Si dejas la mesa vacía, es escoba.',
  '3. Valen lo que marcan; la sota 8, el caballo 9 y el rey 10.',
  '4. Al final de cada ronda: 1 punto por escoba, por más cartas, por más oros, por el siete de oros y, si se pacta, por más sietes.',
].join('\n');

const imgCache = new Map<string, HTMLImageElement>();
function cardImg(c: Card | null, cls: string): HTMLImageElement {
  // Cada carta se hornea una vez; después se clona la imagen ya decodificada.
  const k = String(c);
  let base = imgCache.get(k);
  if (!base) {
    base = bakeImg(cardSvg(c), '', c === null ? 'Carta boca abajo' : cardName(c));
    imgCache.set(k, base);
  }
  const img = base.cloneNode() as HTMLImageElement;
  img.className = cls;
  return img;
}

class EscobaView extends GameView<EState> implements RemoteGame {
  phones: PhoneTable | null = null;
  flowing = false;
  lastText = '';
  helped = false;
  revealed = false;
  sel: Card | null = null;
  /** Cartas de la mesa que se resaltan (la jugada que se está mirando). */
  glow: Card[] = [];
  /** Carta de la mano que se está mirando (con mando o desde el móvil). */
  looking: Card | null = null;
  people: HTMLElement;
  felt: HTMLElement;
  handBox: HTMLElement;
  info: HTMLElement;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'escoba', BW);
    this.people = h('div', { class: 'es-people' });
    this.felt = h('div', { class: 'es-felt' });
    this.info = h('div', { class: 'es-info' });
    this.handBox = h('div', { class: 'es-hand', 'data-cycle-root': 'lr' });
    this.board.append(h('div', { class: 'es-board' }, this.people, this.felt, this.info, this.handBox));
    if (table.cfg.variants.movil === 'si') this.phones = new PhoneTable(this as never);
    this.render();
  }

  get s(): EState {
    return this.state;
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (this.alive && !this.busy) this.showTurn();
  }

  commit(state: EState): void {
    super.commit(state);
    this.phones?.hub.publish();
  }

  say(text: string, saying = '', voice = true): void {
    super.say(text, saying, voice);
    if (!/^(Le toca a|Turno de)/.test(text)) this.lastText = saying ? `${text} «${saying}»` : text;
    this.phones?.hub.publish();
  }

  standardActions(extra: PanelButton[], focus?: string): void {
    if (this.phones) this.undoState = null;
    super.standardActions(extra, focus);
  }

  cancelSelection(): boolean {
    if (this.sel === null) return false;
    this.sel = null;
    this.glow = [];
    this.render();
    this.humanTurn();
    return true;
  }

  pauseExtras(): PanelButton[] {
    return [...super.pauseExtras(), { label: 'Cómo jugar', key: 'como', onClick: () => void this.app.notice('Escoba · Cómo jugar', HOW, 'Entendido') }];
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

  teamName(t: number): string {
    const seats = this.cfg.seats.map((_, i) => i).filter((i) => this.s.team[i] === t);
    return seats.map((i) => this.name(i)).join(' y ');
  }

  // ---------- Dibujo ----------

  render(): void {
    const s = this.s;
    // Jugadores: cartas en mano (dorsos), montón y escobas.
    this.people.replaceChildren(
      ...this.cfg.seats.map((seat, i) =>
        h(
          'div',
          { class: `es-p${i === s.turn && s.phase === 'play' ? ' turn' : ''}`, style: `--c:${IDENTITIES[seat.identity].color}` },
          h('span', { class: 'es-tok', html: tokenSvg(seat.identity, 44) }),
          h('span', { class: 'es-name' }, this.name(i)),
          h('span', { class: 'es-backs', 'aria-label': `${s.hands[i].length} cartas en la mano` }, ...s.hands[i].map(() => cardImg(null, 'es-back'))),
        ),
      ),
    );
    // Mesa.
    if (s.phase !== 'play' && s.result) this.felt.replaceChildren(this.resultBox());
    else {
      const cards = s.table.map((c) => {
        const el = cardImg(c, `es-card${this.glow.includes(c) ? ' glow' : ''}`);
        el.dataset.c = String(c);
        return el;
      });
      this.felt.replaceChildren(cards.length ? h('div', { class: 'es-table' }, ...cards) : h('div', { class: 'es-empty' }, s.last?.escoba ? '¡Escoba! Mesa limpia.' : 'Mesa vacía'));
    }
    // Montones y escobas de cada equipo; mazo.
    this.info.replaceChildren(
      h('span', { class: 'es-deck' }, s.deck.length ? cardImg(null, 'es-deckimg') : null, `Mazo: ${s.deck.length}`),
      ...Array.from({ length: s.nTeams }, (_, t) => h('span', { class: 'es-pile' }, h('strong', {}, this.teamName(t)), ` ${s.piles[t].length} cartas${s.escobas[t] ? ` · ${s.escobas[t]} ${s.escobas[t] === 1 ? 'escoba' : 'escobas'}` : ''}`)),
    );
    this.renderHand();
    this.setScores(
      Array.from({ length: s.nTeams }, (_, t) => ({ seat: this.cfg.seats.findIndex((_, i) => s.team[i] === t), name: this.teamName(t), score: `${s.scores[t]}/${s.target}` })),
      s.phase === 'play' ? s.team[s.turn] : -1,
    );
  }

  /** La mano solo se enseña con el mando, a quien juega, y si no hay cortinilla echada. */
  renderHand(): void {
    const s = this.s;
    const seat = s.turn;
    const show = !this.phones && s.phase === 'play' && !this.isMachine(seat) && (this.cfg.variants.vista !== 'cortinilla' || this.revealed);
    if (!show) {
      this.handBox.replaceChildren(this.phones && s.phase === 'play' && !this.isMachine(seat) ? h('div', { class: 'es-note' }, `${this.name(seat)} juega desde su móvil.`) : '');
      return;
    }
    const can = !this.busy && this.sel === null;
    this.handBox.replaceChildren(
      h('div', { class: 'es-handlabel' }, `Cartas de ${this.name(seat)}`),
      ...s.hands[seat].map((c) => {
        const n = captures(s.table, c).length;
        const b = h('button', { class: `es-hcard focusable${this.sel === c ? ' sel' : ''}`, type: 'button', disabled: !can && this.sel !== c, 'aria-label': `${cardName(c)}${n ? `, se lleva cartas` : ''}`, onclick: () => this.pick(c) }, cardImg(c, ''), n ? h('span', { class: 'es-can' }, '15') : null);
        b.addEventListener('focus', () => this.lookAt(c));
        return b;
      }),
    );
  }

  resultBox(): HTMLElement {
    const s = this.s;
    const r = s.result!;
    return h(
      'div',
      { class: 'es-result paper' },
      h('h3', {}, s.phase === 'over' ? '¡Fin de la partida!' : `Cuentas de la ronda ${s.round}`),
      ...r.lines.map((l) => h('div', { class: 'es-line' }, h('span', {}, l.label), h('span', { class: 'es-detail' }, l.detail), h('strong', {}, l.team === null ? 'Empate' : `${this.teamName(l.team)} +${l.points}`))),
      h('div', { class: 'es-line total' }, h('span', {}, 'Total'), h('span', {}, ''), h('strong', {}, Array.from({ length: s.nTeams }, (_, t) => `${this.teamName(t)} ${s.scores[t]}`).join(' · '))),
    );
  }

  setGlow(cards: Card[]): void {
    this.glow = cards;
    for (const el of this.felt.querySelectorAll<HTMLElement>('.es-card')) el.classList.toggle('glow', cards.includes(Number(el.dataset.c)));
  }

  lookAt(c: Card): void {
    if (this.sel !== null) return;
    this.looking = c;
    this.setGlow(captures(this.s.table, c)[0] ?? []);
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
    } else this.setTurn(s.turn, `Ronda ${s.round} · ${s.hands[s.turn].length} cartas`);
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
      if (ok && !this.helped && this.s.round === 1 && this.s.rev <= 1) {
        this.helped = true;
        await this.app.notice('Escoba · Cómo jugar', HOW, 'Entendido');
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
    this.glow = [];
    this.render();
    this.showTurn();
    const s = this.s;
    if (s.phase === 'over') {
      void this.end();
      return;
    }
    if (s.phase === 'round') {
      this.say(`Fin de la ronda ${s.round}.`, 'Se cuentan los puntos.', false);
      this.standardActions([{ label: 'Siguiente ronda', key: 'sig', primary: true, onClick: () => this.next() }], 'sig');
      return;
    }
    if (s.dealt && s.last === null) {
      this.say(`La mesa sumaba ${s.dealt * 15}: ${this.name(s.dealer)} se la lleva.`, s.dealt === 2 ? '¡Dos escobas de reparto!' : '¡Escoba de reparto!');
    }
    if (this.isMachine(s.turn)) {
      this.machine();
      return;
    }
    this.turnTick(Math.max(...s.scores) >= s.target - 3);
    this.humanTurn();
  }

  humanTurn(): void {
    const s = this.s;
    const who = this.name(s.turn);
    if (this.phones) {
      this.say(`Le toca a ${who}.`, 'Juega desde el móvil.', false);
      this.standardActions([]);
      return;
    }
    if (this.cfg.variants.vista === 'cortinilla' && !this.revealed) {
      this.renderHand();
      this.say(`Turno de ${who}.`, 'Que no miren los demás.', true);
      this.standardActions([{ label: 'Ver mis cartas', key: 'ver', primary: true, onClick: () => { this.revealed = true; this.render(); this.humanTurn(); } }], 'ver');
      return;
    }
    this.say(`${who}, elige carta. Las marcadas con 15 se llevan algo de la mesa.`, '', false);
    this.standardActions([]);
    const first = this.handBox.querySelector<HTMLElement>('button:not([disabled])');
    setTimeout(() => first?.isConnected && first.focus({ preventScroll: true }), 30);
  }

  /** Carta elegida con el mando: las maneras de llevarse cartas, o dejarla en la mesa. */
  pick(c: Card): void {
    if (this.busy) return;
    const s = this.s;
    this.sel = c;
    const opts = captures(s.table, c);
    this.renderHand();
    const btns: PanelButton[] = opts.slice(0, 5).map((t, k) => ({ label: `Llevarse ${t.map(cardShort).join(' + ')}`, key: `cap${k}`, primary: k === 0, onClick: () => void this.doPlay(c, t) }));
    btns.push({ label: 'Dejarla en la mesa', key: 'dejar', primary: !opts.length, onClick: () => void this.doPlay(c, []) });
    btns.push({ label: 'Otra carta', key: 'otra', onClick: () => this.cancelSelection() });
    this.say(opts.length ? `Con ${cardName(c)} puedes llevarte cartas. Elige cuáles.` : `Con ${cardName(c)} no sumas 15: se queda en la mesa.`, '', false);
    this.setActions(btns, opts.length ? 'cap0' : 'dejar');
    // Al pasar por cada opción se resaltan en la mesa sus cartas.
    opts.slice(0, 5).forEach((t, k) => {
      const b = this.panel.querySelector<HTMLElement>(`[data-key="cap${k}"]`);
      b?.addEventListener('focus', () => this.setGlow(t));
      b?.addEventListener('mouseenter', () => this.setGlow(t));
    });
    this.setGlow(opts[0] ?? []);
  }

  async doPlay(c: Card, take: Card[]): Promise<void> {
    if (this.busy) return;
    const before = this.s;
    const seat = before.turn;
    const r = play(before, seat, c, take);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    this.busy = true;
    this.standardActions([]);
    // La carta jugada cae en la mesa y se ven las que se lleva.
    this.handBox.replaceChildren();
    const el = cardImg(c, 'es-card played');
    const row = this.felt.querySelector('.es-table') ?? this.felt.appendChild(h('div', { class: 'es-table' }));
    this.felt.querySelector('.es-empty')?.remove();
    row.append(el);
    this.setGlow(take);
    this.sfx('slide');
    if (this.app.speed) el.animate([{ transform: 'translateY(160px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: this.dur(350), easing: 'ease-out' });
    await this.wait(this.dur(take.length ? 1100 : 600) || 150);
    if (!this.alive) return;
    this.revealed = false;
    this.commit(r);
    const who = this.name(seat);
    if (r.last?.escoba) {
      this.sfx('stamp');
      this.say(`¡Escoba de ${who}!`, `Con ${cardName(c)}.`);
    } else if (take.length) {
      this.sfx('swish');
      this.say(`${who} se lleva ${take.length + 1} cartas con ${cardName(c)}.`, '', false);
    } else this.say(`${who} deja ${cardName(c)} en la mesa.`, '', false);
    if (r.deck.length !== before.deck.length) this.sfx('shuffle');
    await this.wait(this.dur(r.last?.escoba ? 1400 : 500) || 100);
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
      const m = machineMove(this.s, lvl, Math.random);
      void this.doPlay(m.card, m.take);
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
    const w = winnerTeam(s);
    this.busy = true;
    this.say(`${this.teamName(w)} ${s.team.filter((t) => t === w).length > 1 ? 'ganan' : 'gana'} la partida.`, '¡Buena escoba!');
    this.phones?.hub.publish();
    await this.wait(this.dur(3000) || 600);
    const winners = this.cfg.seats.map((_, i) => i).filter((i) => s.team[i] === w);
    const facts = [Array.from({ length: s.nTeams }, (_, t) => `${this.teamName(t)}: ${s.scores[t]}`).join(' · '), `Se jugaron ${s.round} rondas.`];
    await this.finish({ winner: this.teamName(w), identity: winners.length === 1 ? this.seat(winners[0]).identity : -1, motto: 'Mesa limpia', facts, winners });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones?.hub.paused || this.app.hasDialog()) return { ok: false, msg: 'La mesa está en pausa.' };
    const s = this.s;
    if (s.phase !== 'play') return { ok: false, msg: 'La ronda ha terminado: mira la tele.' };
    if (s.turn !== seat) return { ok: false, msg: `Ahora le toca a ${this.name(s.turn)}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la tele aún está moviendo.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
    const c = Number(cmd.card);
    if (!s.hands[seat].includes(c)) return { ok: false, msg: 'Esa carta ya no está en tu mano.' };
    if (cmd.t === 'look') {
      const opts = captures(s.table, c);
      const k = Number(cmd.opt ?? 0);
      this.setGlow(k >= 0 ? opts[k] ?? [] : []);
      return { ok: true };
    }
    if (cmd.t === 'play') {
      const take = Array.isArray(cmd.take) ? (cmd.take as unknown[]).map(Number) : [];
      const r = play(s, seat, c, take);
      if (typeof r === 'string') return { ok: false, msg: r };
      void this.doPlay(c, take);
      return { ok: true };
    }
    return { ok: false };
  }

  viewFor(seat: number): EscobaPhoneView {
    const s = this.s;
    const mine = s.phase === 'play' && s.turn === seat;
    const hand = s.hands[seat] ?? [];
    return {
      game: 'escoba',
      key: this.key(),
      phase: s.phase,
      myTurn: mine && !this.busy,
      turnName: this.name(s.turn),
      hand: hand.map((c) => ({ card: c, name: cardShort(c), takes: captures(s.table, c).slice(0, 5).map((t) => ({ cards: t, text: t.map(cardShort).join(' + ') })) })),
      table: s.table.map((c) => ({ card: c, value: value(c) })),
      deck: s.deck.length,
      players: this.cfg.seats.map((x, i) => ({ name: this.name(i), color: IDENTITIES[x.identity].color, cards: s.hands[i].length, me: i === seat, turn: i === s.turn && s.phase === 'play', score: s.scores[s.team[i]] })),
      target: s.target,
      last: this.lastText,
      result: s.phase === 'over' ? `Ganan ${this.teamName(winnerTeam(s))}` : s.phase === 'round' ? `Fin de la ronda ${s.round}: mira las cuentas en la tele.` : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones?.destroy();
  }
}

function summary(cfg: TableConfig, s: EState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const tn = (t: number) => cfg.seats.map((_, i) => i).filter((i) => s.team[i] === t).map(name).join(' y ');
  const max = Math.max(...s.scores);
  const lead = s.scores.filter((x) => x === max).length === 1 && max > 0 ? tn(s.scores.indexOf(max)) : null;
  return {
    line: Array.from({ length: s.nTeams }, (_, t) => `${tn(t)} ${s.scores[t]}`).join(', '),
    leader: lead ? `Va ganando ${lead}` : null,
    facts: [`Ronda ${s.round}`, `A ${s.target} puntos`],
  };
}

function thumb(): string {
  const inner = (c: Card | null) => cardSvg(c).replace(/<\/?svg[^>]*>/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#1F5A44"/><g transform="translate(18 40) rotate(-12 50 75) scale(.5)">${inner(6)}</g><g transform="translate(58 30) scale(.5)">${inner(14)}</g><g transform="translate(98 40) rotate(12 50 75) scale(.5)">${inner(37)}</g></svg>`;
}

export const ESCOBA: GameDef<EState> = {
  id: 'escoba',
  name: 'Escoba',
  min: 2,
  max: 4,
  create: (cfg, seed) => create(cfg.seats.length, cfg.variants.parejas !== 'no', cfg.quick ? 11 : Number(cfg.variants.meta ?? 15), cfg.variants.sietes !== 'no', seed),
  summary,
  thumb,
  view: EscobaView,
};
