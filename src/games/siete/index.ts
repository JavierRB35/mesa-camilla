/**
 * Siete y media en la tele: arriba la banca, debajo un hueco por jugador con sus garbanzos, lo que
 * ha puesto y sus cartas (la tapada siempre de espaldas hasta que se pasa o acaba la mano). Con
 * «Cada uno con su móvil», cada uno ve su carta tapada en el móvil y pide desde ahí. Sin móviles,
 * quien juega mira su carta con «Mirar mi carta» (y los demás apartan la vista).
 */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { cardName, type Card } from '../../cards/baraja';
import { cardImg } from '../../cards/img';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, SietePhoneView } from '../../remote/protocol';
import { h } from '../../ui/dom';
import { tokenSvg } from '../../ui/shapes';
import { GameView, type GameDef, pausedMsg } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { bankPoints, bet, cardsOf, create, draw, isNatural, leaders, MACHINE_BANK, machineBet, machineDraws, maxBet, needsBet, nextHand, order, pointsText, stand, total, TOP, type Level, type SState } from './rules';

const BW = 1100;
const BANK_LEVEL: Level = 'tertulia';
const HOW = [
  '1. Del as al siete, cada carta vale lo que marca. La sota, el caballo y el rey valen medio punto.',
  '2. Cada uno recibe una carta tapada y dice cuántos garbanzos pone, de 1 a 3.',
  '3. Pide «Otra» para sumar más o «Me planto». Si pasas de siete y media, pierdes tus garbanzos.',
  '4. La banca juega la última y gana los empates. Siete y media con dos cartas cobra el doble.',
].join('\n');

/** Un garbanzo dibujado (de mentira: aquí no se juega dinero). */
export function garbanzoSvg(size = 40): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true"><path d="M20 4 C30 4 36 12 36 21 C36 31 29 37 20 37 C11 37 4 31 4 22 C4 16 7 12 10 10 L7 4 L14 7 C16 5 18 4 20 4Z" fill="#E9C77B" stroke="#7A5524" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 9 Q25 18 19 30" stroke="#B98A42" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M27 11 Q31 15 31 20" stroke="#FFF1C9" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
}

export class SieteView extends GameView<SState> implements RemoteGame {
  phones: PhoneTable | null = null;
  flowing = false;
  helped = false;
  /** Sin móviles: la carta tapada de quien juega se ve mientras la pide mirar. */
  peek = false;
  lastText = '';
  bankBox: HTMLElement;
  seatsBox: HTMLElement;
  handBox: HTMLElement;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'siete', BW);
    this.bankBox = h('div', { class: 'sm-bank' });
    this.seatsBox = h('div', { class: 'sm-seats' });
    this.handBox = h('div', { class: 'sm-hand' });
    this.board.append(h('div', { class: 'es-board sm-board' }, this.bankBox, this.seatsBox, this.handBox));
    if (table.cfg.variants.movil === 'si') this.phones = new PhoneTable(this as never);
    this.render();
  }

  get s(): SState {
    return this.state;
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (this.alive && !this.busy) this.showTurn();
  }

  commit(state: SState): void {
    super.commit(state);
    this.phones?.hub.publish();
  }

  say(text: string, saying = '', voice = true): void {
    super.say(text, saying, voice);
    if (!/^(Le toca a|Turno de|Cada uno escanea)|móvil\.$/.test(text)) this.lastText = saying ? `${text} «${saying}»` : text;
    this.phones?.hub.publish();
  }

  standardActions(extra: PanelButton[], focus?: string): void {
    this.undoState = null;
    super.standardActions(extra, focus);
  }

  cancelSelection(): boolean {
    return false;
  }

  pauseExtras(): PanelButton[] {
    return [...super.pauseExtras(), { label: 'Cómo jugar', key: 'como', onClick: () => void this.app.notice('Siete y media · Cómo jugar', HOW, 'Entendido') }];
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
    return `${this.s.hand}.${this.s.rev}`;
  }

  /** Nombre de quien juega: un asiento o «La banca» de la máquina. */
  who(i: number): string {
    return i === MACHINE_BANK ? 'La banca' : this.name(i);
  }

  machineAt(i: number): boolean {
    return i === MACHINE_BANK || this.isMachine(i);
  }

  levelOf(i: number): Level {
    return i === MACHINE_BANK ? BANK_LEVEL : ((this.seat(i).level ?? 'tertulia') as Level);
  }

  // ---------- Dibujo ----------

  /** ¿Se ve la carta tapada de este asiento en la tele? */
  shows(i: number): boolean {
    const s = this.s;
    if (s.phase === 'hand' || s.phase === 'over') return true;
    // La banca de la máquina juega a cartas vistas; la de una persona guarda su tapada hasta el final.
    if (i === s.bank && this.machineAt(i)) return s.phase === 'bank';
    if (s.status[i] === 'bust') return true;
    // Con siete y media se planta solo y la tele ya lo ha cantado: se enseña.
    if (s.status[i] === 'stand' && total(s.cards[i]) === TOP) return true;
    // Sin móviles, la banca de una persona juega la última: ya no tiene a quién esconder la carta.
    if (!this.phones && s.phase === 'bank' && i === s.bank) return true;
    return !this.phones && this.peek && i === s.turn && !this.isMachine(i);
  }

  cardsRow(i: number, cls: string): HTMLElement {
    const cs = cardsOf(this.s, i);
    return h('div', { class: 'sm-cards', style: `--k:${Math.max(2, cs.length)}` }, ...cs.map((c, k) => (k === 0 && !this.shows(i) ? cardImg(null, `${cls} sm-back`) : cardImg(c, `${cls}${k === cs.length - 1 && this.s.last?.card === c ? ' last' : ''}`))));
  }

  /** «Se ven 4» o, con la tapada a la vista, «Tiene 6 y media». */
  pointsLine(i: number): string {
    const cs = cardsOf(this.s, i);
    if (!cs.length) return '';
    const t = total(cs);
    if (this.shows(i)) return t > TOP ? `Se pasa: ${pointsText(t).replace(' y media', '½')}` : t === TOP ? '¡Siete y media!' : `Tiene ${pointsText(t)}`;
    const shown = total(cs.slice(1));
    return cs.length > 1 ? `Se ve ${pointsText(shown)}` : '';
  }

  /** Nombre en el hueco: sin el «(azul)» de las máquinas repetidas, que ya lo dicen la ficha y el borde. */
  slotName(i: number): string {
    return this.isMachine(i) ? this.name(i).replace(/ \([^)]*\)$/, '') : this.name(i);
  }

  render(): void {
    const s = this.s;
    const bankTurn = s.phase === 'bank';
    const B = this.bankShown();
    const bankSeat = B === MACHINE_BANK ? null : B;
    this.bankBox.className = `sm-bank${bankTurn ? ' now' : ''}`;
    this.bankBox.replaceChildren(
      h(
        'div',
        { class: 'sm-bank-who' },
        bankSeat === null ? h('span', { class: 'sm-bank-ico', html: garbanzoSvg(56) }) : h('span', { class: 'es-tok', html: tokenSvg(this.seat(bankSeat).identity, 56) }),
        h('div', {}, h('strong', {}, 'La banca'), h('span', {}, bankSeat === null ? 'La lleva la mesa' : this.slotName(bankSeat))),
        bankSeat === null ? '' : this.chipsBox(bankSeat),
      ),
      this.cardsRow(B, 'sm-card'),
      h('div', { class: 'sm-bank-pts' }, this.pointsLine(B)),
    );
    const ord = order(s);
    const players = this.cfg.seats.map((_, i) => i).filter((i) => i !== B);
    this.seatsBox.className = `sm-seats${players.length <= 2 ? ' pocos' : players.length > 4 ? ' muchos' : ''}`;
    this.seatsBox.style.setProperty('--cols', String(players.length <= 2 ? Math.max(1, players.length) : players.length <= 4 ? 2 : 3));
    this.seatsBox.replaceChildren(
      ...players.map((i) => {
        const seat = this.seat(i);
        const out = s.status[i] === 'out' || (!ord.includes(i) && !(s.phase === 'hand' || s.phase === 'over'));
        const d = s.delta[i];
        const result = (s.phase === 'hand' || s.phase === 'over') && !out ? (d > 0 ? `Gana ${d}${isNatural(s.cards[i]) && d > s.bets[i] ? ', ¡doble!' : ''}` : d < 0 ? `Pierde ${-d}` : 'Ni gana ni pierde') : '';
        return h(
          'div',
          { class: `sm-p${s.turn === i && s.phase === 'play' ? ' now' : ''}${out ? ' out' : ''}${s.status[i] === 'bust' ? ' bust' : ''}`, style: `--c:${IDENTITIES[seat.identity].color}` },
          h(
            'div',
            { class: 'sm-p-head' },
            h('span', { class: 'es-tok', html: tokenSvg(seat.identity, 44) }),
            h('span', { class: 'es-name' }, this.slotName(i)),
            this.chipsBox(i),
            players.length > 4 && !out && s.bets[i] ? this.betBox(i) : '',
          ),
          out ? h('div', { class: 'sm-out' }, 'Sin garbanzos: mira esta mano') : this.cardsRow(i, 'sm-card'),
          out
            ? ''
            : h(
                'div',
                { class: 'sm-p-foot' },
                s.bets[i] ? (players.length > 4 ? '' : this.betBox(i)) : h('span', { class: 'sm-bet none' }, s.turn === i && s.phase === 'play' ? (this.isMachine(i) ? 'Pensando…' : 'Elige garbanzos') : ''),
                h('span', { class: `sm-state${d > 0 ? ' win' : d < 0 ? ' lose' : ''}` }, result || this.pointsLine(i)),
              ),
        );
      }),
    );
    this.renderHand();
    this.setScores(
      this.cfg.seats.map((_, i) => ({ seat: i, name: this.name(i) + (i === s.bank ? ' (banca)' : ''), score: String(s.chips[i]) })),
      s.phase === 'play' ? s.turn : s.phase === 'bank' && s.bank !== MACHINE_BANK ? s.bank : -1,
    );
  }

  chipsBox(i: number): HTMLElement {
    return h('span', { class: 'sm-chips', 'aria-label': `${this.s.chips[i]} garbanzos` }, h('span', { html: garbanzoSvg(34) }), String(this.s.chips[i]));
  }

  betBox(i: number): HTMLElement {
    return h('span', { class: 'sm-bet' }, h('span', { html: garbanzoSvg(30) }), `pone ${this.s.bets[i]}`);
  }

  /** Aviso bajo la mesa, solo sin móviles: con ellos ya lo dice el panel y las cartas ganan sitio. */
  renderHand(): void {
    const s = this.s;
    const i = s.turn;
    const playing = (s.phase === 'play' || s.phase === 'bank') && i >= 0 && !this.isMachine(i);
    if (!playing || this.phones || s.phase === 'bank') {
      this.handBox.replaceChildren();
      return;
    }
    const cs = cardsOf(s, i);
    this.handBox.replaceChildren(
      h('div', { class: 'es-note' }, this.peek ? `${this.name(i)} lleva ${pointsText(total(cs))}.` : 'Al pulsar «Mirar mi carta», los demás no miréis la tele.'),
    );
  }

  showTurn(): void {
    const s = this.s;
    if (s.phase === 'hand' || s.phase === 'over') {
      this.setTurn(null);
      return;
    }
    if (s.turn === MACHINE_BANK) {
      this.turnBox.replaceChildren(h('span', { class: 'sm-bank-ico', html: garbanzoSvg(120) }), h('div', {}, h('div', { class: 'who' }, 'Juega la banca'), h('div', { class: 'sub' }, `Mano ${s.hand} de ${s.hands}`)));
      return;
    }
    const sub = this.phones && !this.isMachine(s.turn) ? (this.phones.status(s.turn) === 'Con su móvil' ? 'Juega desde su móvil' : this.phones.status(s.turn)) : `Mano ${s.hand} de ${s.hands}`;
    this.setTurn(s.turn, sub, s.phase === 'bank' ? `Juega la banca: ${this.name(s.turn)}` : undefined);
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
      if (ok && !this.helped && this.s.hand === 1 && this.s.last === null) {
        this.helped = true;
        await this.app.notice('Siete y media · Cómo jugar', HOW, 'Entendido');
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
    if (s.phase === 'hand') {
      this.announce();
      this.standardActions([{ label: 'Siguiente mano', key: 'sig', primary: true, onClick: () => this.next() }], 'sig');
      return;
    }
    if (this.machineAt(s.turn)) {
      this.machine();
      return;
    }
    this.turnTick(s.phase === 'bank');
    this.humanTurn();
  }

  /** Quien llevó la banca en la mano que se está viendo (al acabar puede haber pasado a otro). */
  bankShown(): number {
    const s = this.s;
    return (s.phase === 'hand' || s.phase === 'over') && s.played ? s.played.bank : s.bank;
  }

  /** Resumen de la mano: la banca y quién gana o pierde. */
  announce(): void {
    const s = this.s;
    const p = s.played;
    if (!p) return;
    const head = p.allBust ? 'Todos se han pasado: la banca gana sin jugar.' : p.points < 0 ? 'La banca se pasa.' : `La banca se queda con ${pointsText(p.points)}.`;
    const winners = this.cfg.seats.map((_, i) => i).filter((i) => s.delta[i] > 0 && i !== p.bank);
    const tail = winners.length ? ` Ganan garbanzos: ${winners.map((i) => `${this.name(i)} (${s.delta[i]})`).join(', ')}.` : '';
    const passed = s.newBank !== null && s.phase !== 'over' ? ` La banca pasa a ${this.name(s.newBank)}.` : '';
    this.say(`${head}${tail}${passed}`, winners.length ? '' : '¡La banca gana esta mano!');
  }

  /** `focus`: botón que se queda marcado (al mirar la carta, el mismo, para taparla sin pedir otra). */
  humanTurn(focus?: string): void {
    const s = this.s;
    const i = s.turn;
    const who = this.name(i);
    const bankTurn = s.phase === 'bank';
    if (this.phones) {
      this.say(needsBet(s) ? `${who}, ¿cuántos garbanzos pones? Dilo en tu móvil.` : bankTurn ? `${who} juega la banca desde su móvil.` : `${who} pide desde su móvil.`, '', false);
      this.standardActions([]);
      return;
    }
    if (needsBet(s)) {
      this.say(`${who}, ¿cuántos garbanzos pones?`, '', true);
      const m = maxBet(s, i);
      const btns: PanelButton[] = [1, 2, 3].filter((k) => k <= m).map((k) => ({ label: String(k), key: `g${k}`, primary: k === 1, onClick: () => void this.doBet(i, k) }));
      btns.push(this.peekButton());
      this.standardActions(btns, focus ?? 'g1');
      return;
    }
    const t = total(cardsOf(s, i));
    this.say(bankTurn ? `${who}, juegas la banca. Llevas ${pointsText(t)}.` : this.peek ? `${who}, llevas ${pointsText(t)}. ¿Otra o te plantas?` : `${who}, ¿otra o te plantas?`, '', false);
    const btns: PanelButton[] = [{ label: 'Otra', key: 'otra', primary: true, onClick: () => void this.doDraw(i) }, { label: 'Me planto', key: 'planto', onClick: () => void this.doStand(i) }];
    if (!bankTurn) btns.push(this.peekButton());
    this.standardActions(btns, focus ?? 'otra');
  }

  peekButton(): PanelButton {
    return {
      label: this.peek ? 'Tapar mi carta' : 'Mirar mi carta',
      key: 'mirar',
      onClick: () => {
        this.peek = !this.peek;
        this.sfx('slide');
        this.render();
        this.humanTurn('mirar');
      },
    };
  }

  async doBet(seat: number, k: number): Promise<void> {
    if (this.busy) return;
    const r = bet(this.s, seat, k);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    this.busy = true;
    this.standardActions([]);
    this.commit(r);
    this.render();
    this.sfx('ball');
    this.say(`${this.name(seat)} pone ${k} garbanzo${k > 1 ? 's' : ''}.`, '', false);
    await this.wait(this.dur(500) || 120);
    this.busy = false;
    if (this.alive) void this.flow();
  }

  async doDraw(who: number): Promise<void> {
    if (this.busy) return;
    const r = draw(this.s, who);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    await this.after(r, who);
  }

  async doStand(who: number): Promise<void> {
    if (this.busy) return;
    const r = stand(this.s, who);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    await this.after(r, who);
  }

  /** Tras pedir o plantarse: se dibuja, se cuenta y, si cambia el turno, se tapa la carta. */
  async after(r: SState, who: number): Promise<void> {
    const before = this.s;
    const cs = cardsOf(r, who).length ? cardsOf(r, who) : cardsOf(before, who);
    this.busy = true;
    this.standardActions([]);
    const turnChanged = r.turn !== before.turn || r.phase !== before.phase;
    if (turnChanged) this.peek = false;
    this.commit(r);
    this.render();
    const name = this.who(who);
    const last = r.last;
    if (last?.what === 'stand') {
      this.sfx('click');
      this.say(`${name} se planta${who === before.bank || who === MACHINE_BANK ? '' : '.'}${who === before.bank || who === MACHINE_BANK ? ` con ${pointsText(total(cs))}.` : ''}`, '', false);
    } else if (last?.card !== undefined) {
      this.sfx('slide');
      const el = [...this.board.querySelectorAll<HTMLElement>('.sm-card.last')].pop();
      if (el && this.app.speed) el.animate([{ transform: 'translateY(-60px) rotate(-8deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: this.dur(320), easing: 'ease-out' });
      const t = total(cs);
      if (last.what === 'bust') {
        this.sfx('nope');
        const lost = who === MACHINE_BANK || who === before.bank ? '' : ` Pierde ${before.bets[who]} garbanzo${before.bets[who] > 1 ? 's' : ''}.`;
        this.say(`${name} saca ${cardName(last.card)} y se pasa con ${pointsText(t)}.${lost}`, '¡Te has pasado!');
      } else if (last.what === 'top') {
        this.sfx('xylo');
        this.say(`${name} saca ${cardName(last.card)}: ¡siete y media!`, isNatural(cs) ? '¡Con dos cartas!' : '');
      } else this.say(`${name} pide otra: ${cardName(last.card)}.`, '', false);
    }
    await this.wait(this.dur(last?.what === 'draw' ? 700 : 1300) || 200);
    this.busy = false;
    if (this.alive) void this.flow();
  }

  machine(): void {
    const s = this.s;
    const who = s.turn;
    const lvl = this.levelOf(who);
    this.standardActions([]);
    this.say(`${this.who(who)} piensa…`, '', false);
    this.later(this.thinkTime(), () => {
      const cur = this.s;
      if (cur.turn !== who || (cur.phase !== 'play' && cur.phase !== 'bank')) return;
      if (needsBet(cur)) void this.doBet(who, machineBet(cur, who, lvl, Math.random));
      else if (machineDraws(cur, lvl, Math.random)) void this.doDraw(who);
      else void this.doStand(who);
    });
  }

  next(): void {
    if (this.busy) return;
    const r = nextHand(this.s);
    if (typeof r === 'string') return;
    this.sfx('shuffle');
    this.peek = false;
    this.commit(r);
    void this.flow();
  }

  async end(): Promise<void> {
    const s = this.s;
    const top = leaders(s);
    this.busy = true;
    this.announce();
    await this.wait(this.dur(2500) || 500);
    const w = top[0];
    const winner = top.length > 1 ? top.map((i) => this.name(i)).join(' y ') : this.name(w);
    this.say(`${winner} acaba${top.length > 1 ? 'n' : ''} con más garbanzos.`, '¡Enhorabuena!');
    this.phones?.hub.publish();
    await this.wait(this.dur(1500) || 300);
    const facts = [this.cfg.seats.map((_, i) => i).sort((a, b) => s.chips[b] - s.chips[a]).map((i) => `${this.name(i)} ${s.chips[i]}`).join(' · ') + ' garbanzos', s.hand === 1 ? 'Se jugó una mano.' : `Se jugaron ${s.hand} manos.`];
    await this.finish({ winner, identity: top.length > 1 ? -1 : this.seat(w).identity, motto: 'Ni un garbanzo de más', facts, winners: top });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones?.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    const s = this.s;
    if (s.phase !== 'play' && s.phase !== 'bank') return { ok: false, msg: 'La mano ha terminado: mira la tele.' };
    if (s.turn !== seat) return { ok: false, msg: `Ahora le toca a ${this.who(s.turn)}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la tele aún está repartiendo.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
    if (cmd.t === 'bet') {
      const r = bet(s, seat, Number(cmd.k));
      if (typeof r === 'string') return { ok: false, msg: r };
      void this.doBet(seat, Number(cmd.k));
      return { ok: true };
    }
    if (cmd.t === 'draw' || cmd.t === 'stand') {
      const r = cmd.t === 'draw' ? draw(s, seat) : stand(s, seat);
      if (typeof r === 'string') return { ok: false, msg: r };
      void (cmd.t === 'draw' ? this.doDraw(seat) : this.doStand(seat));
      return { ok: true };
    }
    return { ok: false };
  }

  viewFor(seat: number): SietePhoneView {
    const s = this.s;
    const mine = s.cards[seat] ?? [];
    const myTurn = (s.phase === 'play' || s.phase === 'bank') && s.turn === seat && !this.busy && !this.flowing;
    const ended = s.phase === 'hand' || s.phase === 'over';
    return {
      game: 'siete',
      key: this.key(),
      phase: s.phase,
      myTurn,
      needBet: myTurn && needsBet(s, seat),
      maxBet: s.chips[seat] > 0 ? maxBet(s, seat) : 0,
      isBank: s.bank === seat,
      turnName: s.turn >= 0 || s.turn === MACHINE_BANK ? this.who(s.turn) : '',
      cards: mine,
      points: mine.length ? total(mine) : 0,
      status: s.status[seat] ?? 'out',
      bet: s.bets[seat] ?? 0,
      chips: s.chips[seat] ?? 0,
      delta: ended ? s.delta[seat] ?? 0 : 0,
      bankName: s.bank === MACHINE_BANK ? 'La mesa' : this.name(s.bank),
      hand: s.hand,
      hands: s.hands,
      players: this.cfg.seats.map((x, i) => ({ name: this.name(i), color: IDENTITIES[x.identity].color, chips: s.chips[i], bet: s.bets[i], me: i === seat, turn: i === s.turn, bank: i === s.bank })),
      last: this.lastText,
      result: s.phase === 'over' ? `Gana ${leaders(s).map((i) => this.name(i)).join(' y ')}` : '',
    };
  }

  prefersLandscape(): boolean {
    return false;
  }

  destroy(): void {
    super.destroy();
    this.phones?.destroy();
  }
}

function summary(cfg: TableConfig, s: SState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const top = leaders(s);
  return {
    line: cfg.seats.map((_, i) => `${name(i)} ${s.chips[i]}`).join(', '),
    leader: top.length === 1 ? `Va ganando ${name(top[0])}` : null,
    facts: [`Mano ${s.hand} de ${s.hands}`, s.bank === MACHINE_BANK ? 'La banca la lleva la mesa' : `Banca: ${name(s.bank)}`],
  };
}

function thumb(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#1F5A44"/><rect x="40" y="36" width="70" height="104" rx="10" fill="#FFF5D9" stroke="#2B211B" stroke-width="4" transform="rotate(-10 75 88)"/><text x="72" y="104" font-size="54" font-family="Georgia,serif" font-weight="700" fill="#C08A16" text-anchor="middle" transform="rotate(-10 75 88)">7</text><rect x="92" y="40" width="70" height="104" rx="10" fill="#FFF5D9" stroke="#2B211B" stroke-width="4" transform="rotate(8 127 92)"/><text x="127" y="110" font-size="40" font-family="Georgia,serif" font-weight="700" fill="#B3261E" text-anchor="middle" transform="rotate(8 127 92)">½</text>${[[60, 168], [84, 172], [108, 166], [132, 172], [96, 152]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="11" ry="10" fill="#E9C77B" stroke="#7A5524" stroke-width="2"/>`).join('')}</svg>`;
}

export const SIETE: GameDef<SState> = {
  id: 'siete',
  name: 'Siete y media',
  min: 2,
  max: 6,
  create: (cfg, seed) => create(cfg.seats.length, { chips: Number(cfg.variants.garbanzos ?? 20), rotate: cfg.variants.banca === 'pasa', hands: cfg.quick ? 4 : Number(cfg.variants.manos ?? 8) }, seed),
  summary,
  thumb,
  view: SieteView,
};
