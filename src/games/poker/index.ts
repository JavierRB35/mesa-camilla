/**
 * Póker de dados en la tele. Arriba, los cinco dados grandes (los apartados, subidos y con aro
 * dorado) y cuántas tiradas quedan. Debajo, la mesa: lo que ha sacado cada uno en esta mano y las
 * manos que lleva ganadas. Todo es público, así que se juega con el mando o con el móvil como
 * cubilete (variante «Cada uno con su móvil»).
 */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, PokerPhoneView } from '../../remote/protocol';
import { h } from '../../ui/dom';
import { tokenSvg } from '../../ui/shapes';
import { GameView, type GameDef, pausedMsg } from '../base';
import { cupSvg, pokerDie } from '../mentiroso/art';
import type { PanelButton, Summary, TableConfig } from '../types';
import { bestSoFar, champion, create, evaluate, handText, keepPlan, roll, shouldStand, stand, toggle, type PState, type Result } from './rules';

const BW = 1100;
const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const GOOD = ['¡Qué mano!', 'Eso no lo tiene cualquiera.', 'Así se tira.'];
const MEH = ['Algo es algo.', 'A ver los demás.', 'Con esto hay que pelear.'];
const HOW = [
  '1. En cada mano, todos tiran por turnos los cinco dados.',
  '2. Hasta tres tiradas: aparta los dados que quieras guardar y vuelve a tirar los demás. Te puedes plantar antes.',
  '3. De menos a más: pareja, doble pareja, trío, escalera, full, póquer y repóquer.',
  '4. La mejor jugada gana la mano. Gana la partida quien llegue antes a las manos pactadas.',
].join('\n');

class PokerView extends GameView<PState> implements RemoteGame {
  phones: PhoneTable | null = null;
  flowing = false;
  lastText = '';
  helped = false;
  top: HTMLElement;
  diceRow: HTMLElement;
  info: HTMLElement;
  rows: HTMLElement;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'poker', BW);
    this.info = h('div', { class: 'pk-info' });
    this.diceRow = h('div', { class: 'pk-dice', 'data-cycle-root': 'lr' });
    this.top = h('div', { class: 'pk-top' }, this.diceRow, this.info);
    this.rows = h('div', { class: 'pk-rows' });
    this.board.append(h('div', { class: 'pk-board' }, this.top, this.rows));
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

  say(text: string, saying = '', voice = true): void {
    super.say(text, saying, voice);
    if (!/^(Le toca a|Cada uno escanea)/.test(text)) this.lastText = saying ? `${text} «${saying}»` : text;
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
    return [...super.pauseExtras(), { label: 'Cómo jugar', key: 'como', onClick: () => void this.app.notice('Póker de dados · Cómo jugar', HOW, 'Entendido') }];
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
    const s = this.s;
    return `${s.mano}.${s.turn}.${s.rolls}`;
  }

  // ---------- Dibujo ----------

  render(): void {
    const s = this.s;
    const showDice = s.rolls > 0;
    const human = !this.isMachine(s.turn) && !this.phones;
    const canHold = human && s.phase === 'play' && s.rolls > 0 && s.rolls < s.maxRolls && !this.busy;
    if (!showDice) this.diceRow.replaceChildren(h('span', { class: 'pk-cup', html: cupSvg() }));
    else
      this.diceRow.replaceChildren(
        ...s.dice.map((f, i) => {
          const label = `Dado ${i + 1}: ${['negro', 'rojo', 'jota', 'dama', 'rey', 'as'][f]}${s.held[i] ? ', apartado' : ''}`;
          if (!canHold) return h('span', { class: `pk-die${s.held[i] ? ' held' : ''}`, html: pokerDie(f), 'aria-label': label });
          return h('button', { class: `pk-die focusable${s.held[i] ? ' held' : ''}`, type: 'button', html: pokerDie(f), 'aria-label': label, 'data-i': String(i), onclick: () => this.flip(i) });
        }),
      );
    const left = s.maxRolls - s.rolls;
    this.info.replaceChildren(
      h('div', { class: 'pk-hand' }, showDice ? handText(s.dice) : s.phase === 'over' ? '¡Partida terminada!' : `Mano ${s.mano}: tira ${this.name(s.turn)}`),
      h('div', { class: 'pk-left' }, s.phase === 'over' ? '' : showDice ? (left ? `Le ${left === 1 ? 'queda 1 tirada' : `quedan ${left} tiradas`}. Los dados con aro dorado se guardan.` : 'Sin tiradas: se queda con esto.') : `Hasta ${s.maxRolls} tiradas.`),
    );
    // La mesa: lo de cada uno en esta mano (o en la anterior, al empezar otra).
    const showLast = s.last && s.hands.every((x) => x === null) && s.rolls === 0;
    const hands = showLast ? s.last!.hands : s.hands;
    const winners = showLast ? s.last!.winners : [];
    const best = bestSoFar(s);
    this.rows.replaceChildren(
      showLast ? h('div', { class: 'pk-cap' }, `Así quedó la mano ${s.last!.mano}`) : h('div', { class: 'pk-cap' }, `Mano ${s.mano} · gana quien llegue a ${s.target}`),
      ...this.cfg.seats.map((seat, i) => {
        const f = hands[i];
        const id = IDENTITIES[seat.identity];
        const lead = !showLast && best?.seat === i;
        return h(
          'div',
          { class: `pk-row${i === s.turn && !showLast && s.phase === 'play' ? ' turn' : ''}${winners.includes(i) ? ' won' : ''}${lead ? ' lead' : ''}` },
          h('span', { class: 'pk-tok', html: tokenSvg(seat.identity, 52) }),
          h('span', { class: 'pk-name' }, this.slotName(i)),
          h('span', { class: 'pk-mini' }, ...(f ? f.map((x) => h('span', { html: pokerDie(x) })) : [])),
          h('span', { class: 'pk-what' }, f ? handText(f) : i === s.turn && s.phase === 'play' ? 'Tirando…' : '—'),
          h('span', { class: 'pk-wins', 'aria-label': `${s.wins[i]} manos ganadas`, style: `--c:${id.color}` }, ...Array.from({ length: s.target }, (_, k) => h('i', { class: k < s.wins[i] ? 'on' : '' }))),
        );
      }),
    );
    this.setScores(
      this.cfg.seats.map((_, i) => ({ seat: i, name: this.name(i), score: `${s.wins[i]}/${s.target}` })),
      s.phase === 'over' ? -1 : s.turn,
    );
    this.diceBox.replaceChildren();
  }

  showTurn(): void {
    const s = this.s;
    if (s.phase === 'over') {
      this.setTurn(null);
      return;
    }
    if (this.phones && !this.isMachine(s.turn)) {
      const st = this.phones.status(s.turn);
      this.setTurn(s.turn, st === 'Con su móvil' ? 'Tira desde su móvil' : st);
    } else this.setTurn(s.turn, `Mano ${s.mano} · ${s.rolls ? `tirada ${s.rolls} de ${s.maxRolls}` : 'aún no ha tirado'}`);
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
      if (ok && !this.helped && this.s.mano === 1 && this.s.rolls === 0 && this.s.hands.every((x) => x === null)) {
        this.helped = true;
        await this.app.notice('Póker de dados · Cómo jugar', HOW, 'Entendido');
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
    if (this.s.phase === 'over') {
      void this.end();
      return;
    }
    const seat = this.s.turn;
    if (this.isMachine(seat)) {
      this.machine();
      return;
    }
    this.turnTick(Math.max(...this.s.wins) === this.s.target - 1);
    this.humanTurn();
  }

  humanTurn(): void {
    const s = this.s;
    const who = this.name(s.turn);
    if (this.phones) {
      this.say(s.rolls ? `${who} mira sus dados.` : `Le toca a ${who}.`, s.rolls ? '' : 'Tira desde el móvil.', false);
      this.standardActions([]);
      return;
    }
    const btns: PanelButton[] = [];
    if (s.rolls < s.maxRolls) btns.push({ label: s.rolls ? 'Tirar otra vez' : 'Tirar los dados', key: 'tirar', primary: true, onClick: () => void this.doRoll(), disabled: s.rolls > 0 && s.held.every(Boolean) });
    if (s.rolls > 0) btns.push({ label: 'Me planto', key: 'planto', primary: s.rolls >= s.maxRolls, onClick: () => void this.doStand() });
    this.say(s.rolls ? `${who}: elige los dados que guardas (OK sobre el dado) y vuelve a tirar, o plántate.` : `Le toca a ${who}: tira los dados.`, '', false);
    this.standardActions(btns, s.rolls ? (s.rolls >= s.maxRolls ? 'planto' : undefined) : 'tirar');
    if (s.rolls > 0 && s.rolls < s.maxRolls) {
      // Con el mando se empieza en el primer dado: OK lo aparta o lo suelta.
      const first = this.diceRow.querySelector<HTMLElement>('button');
      if (first && !document.activeElement?.closest('.pk-dice')) setTimeout(() => first.isConnected && first.focus({ preventScroll: true }), 30);
    }
  }

  flip(i: number): void {
    if (this.busy) return;
    const r = toggle(this.s, i);
    if (typeof r === 'string') return;
    this.sfx('click');
    this.commit(r);
    this.render();
    const b = this.diceRow.querySelector<HTMLElement>(`[data-i="${i}"]`);
    b?.focus({ preventScroll: true });
    this.humanTurnButtonsOnly();
  }

  /** Tras apartar un dado solo cambian los botones (el foco se queda en los dados). */
  humanTurnButtonsOnly(): void {
    const s = this.s;
    if (this.phones) return;
    const btns: PanelButton[] = [];
    if (s.rolls < s.maxRolls) btns.push({ label: 'Tirar otra vez', key: 'tirar', primary: true, onClick: () => void this.doRoll(), disabled: s.held.every(Boolean) });
    btns.push({ label: 'Me planto', key: 'planto', onClick: () => void this.doStand() });
    const keep = document.activeElement as HTMLElement | null;
    this.standardActions(btns);
    keep?.focus({ preventScroll: true });
  }

  async doRoll(): Promise<void> {
    if (this.busy) return;
    const before = this.s;
    const r = roll(before);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    this.busy = true;
    this.standardActions([]);
    this.commit(r);
    this.render();
    this.showTurn();
    await this.animateRoll(before);
    this.busy = false;
    if (!this.alive) return;
    const s = this.s;
    const hand = evaluate(s.dice);
    this.say(`${this.name(s.turn)}: ${handText(s.dice).toLowerCase()}.`, hand.kind >= 5 ? pick(GOOD) : '', hand.kind >= 5);
    this.render();
    if (s.rolls >= s.maxRolls && !this.isMachine(s.turn)) {
      // Sin tiradas: se queda con esto tras un momento para verlo.
      await this.wait(this.dur(900) || 300);
      await this.doStand();
      return;
    }
    if (!this.isMachine(s.turn)) this.humanTurn();
  }

  async animateRoll(before: PState): Promise<void> {
    if (this.app.speed === 0) return;
    this.sfx('dice');
    const moving = [...this.diceRow.querySelectorAll<HTMLElement>('.pk-die')].filter((_, i) => before.rolls === 0 || !before.held[i]);
    await Promise.all(
      moving.map((el, i) =>
        el
          .animate(
            [
              { transform: 'translateY(-60px) rotate(0deg) scale(.8)', opacity: 0.3 },
              { transform: 'translateY(0) rotate(320deg) scale(1.05)', opacity: 1, offset: 0.7 },
              { transform: 'translateY(0) rotate(360deg) scale(1)', opacity: 1 },
            ],
            { duration: this.dur(500) + i * 60, easing: 'ease-out' },
          )
          .finished.catch(() => undefined),
      ),
    );
  }

  async doStand(): Promise<void> {
    if (this.busy) return;
    const before = this.s;
    const r = stand(before);
    if (typeof r === 'string') return;
    this.busy = true;
    this.standardActions([]);
    const who = this.name(before.turn);
    this.commit(r);
    if (r.mano !== before.mano) {
      // Se cierra la mano: quién la gana.
      this.render();
      const w = r.last!.winners;
      this.sfx(w.length === 1 ? 'stamp' : 'clac');
      const best = handText(r.last!.hands[w[0]]!);
      this.say(w.length === 1 ? `${this.name(w[0])} gana la mano ${before.mano} con ${best.toLowerCase()}.` : `Empate en la mano ${before.mano}: ${w.map((i) => this.name(i)).join(' y ')}, con ${best.toLowerCase()}.`, w.length === 1 ? '' : 'Se apunta para todos.');
      await this.wait(this.dur(2600) || 600);
    } else {
      this.say(`${who} se planta con ${handText(before.dice).toLowerCase()}.`, evaluate(before.dice).kind >= 3 ? '' : pick(MEH), false);
      await this.wait(this.dur(900) || 200);
    }
    this.busy = false;
    if (!this.alive) return;
    void this.flow();
  }

  machine(): void {
    const seat = this.s.turn;
    const lvl = this.seat(seat).level ?? 'tertulia';
    this.standardActions([]);
    this.say(`${this.name(seat)} ${this.s.rolls ? 'piensa…' : 'coge el cubilete…'}`, '', false);
    this.later(this.thinkTime(), async () => {
      if (this.s.turn !== seat || this.s.phase !== 'play') return;
      if (this.s.rolls === 0) {
        await this.doRoll();
        if (this.alive) this.machine();
        return;
      }
      if (shouldStand(this.s, lvl)) {
        await this.doStand();
        return;
      }
      const plan = keepPlan(this.s.dice, lvl, Math.random);
      let s = this.s;
      for (let i = 0; i < 5; i++) if (s.held[i] !== plan[i]) s = toggle(s, i) as PState;
      if (s.held.every(Boolean)) {
        await this.doStand();
        return;
      }
      this.commit(s);
      this.render();
      const kept = plan.filter(Boolean).length;
      this.say(`${this.name(seat)} ${kept ? `guarda ${kept === 1 ? 'un dado' : `${kept} dados`}` : 'lo tira todo'} y vuelve a tirar.`, '', false);
      await this.wait(this.dur(900) || 200);
      if (!this.alive || this.s.turn !== seat) return;
      await this.doRoll();
      if (this.alive && this.s.turn === seat && this.s.phase === 'play') this.machine();
    });
  }

  async end(): Promise<void> {
    const s = this.s;
    const w = champion(s);
    this.busy = true;
    this.say(`${this.name(w)} gana la partida.`, '¿Otra?');
    this.phones?.hub.publish();
    await this.wait(this.dur(2200) || 500);
    const facts = [`${s.wins.map((x, i) => `${this.name(i)} ${x}`).join(', ')} manos.`, `Se jugaron ${s.mano - 1} manos.`];
    await this.finish({ winner: this.name(w), identity: this.seat(w).identity, motto: 'Mano de hierro', facts, winners: [w] });
  }

  // ---------- Móviles (cubilete) ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones?.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    const s = this.s;
    if (s.phase !== 'play') return { ok: false, msg: 'La partida ha terminado.' };
    if (s.turn !== seat) return { ok: false, msg: `Ahora le toca a ${this.name(s.turn)}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que los dados aún ruedan.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
    let r: Result;
    if (cmd.t === 'hold') {
      r = toggle(s, cmd.i);
      if (typeof r === 'string') return { ok: false, msg: r };
      this.sfx('click');
      this.commit(r);
      this.render();
      return { ok: true };
    }
    if (cmd.t === 'roll') {
      r = roll(s);
      if (typeof r === 'string') return { ok: false, msg: r };
      void this.doRoll();
      return { ok: true };
    }
    if (cmd.t === 'stand') {
      r = stand(s);
      if (typeof r === 'string') return { ok: false, msg: r };
      void this.doStand();
      return { ok: true };
    }
    return { ok: false };
  }

  viewFor(seat: number): PokerPhoneView {
    const s = this.s;
    const mine = s.turn === seat && s.phase === 'play';
    return {
      game: 'poker',
      key: this.key(),
      phase: s.phase,
      myTurn: mine && !this.busy && !this.flowing,
      turnName: this.name(s.turn),
      dice: s.rolls > 0 ? [...s.dice] : [],
      held: [...s.held],
      rolls: s.rolls,
      maxRolls: s.maxRolls,
      hand: s.rolls > 0 ? handText(s.dice) : '',
      mano: s.mano,
      target: s.target,
      players: this.cfg.seats.map((x, i) => ({ name: this.name(i), color: IDENTITIES[x.identity].color, wins: s.wins[i], me: i === seat, turn: i === s.turn && s.phase === 'play', hand: s.hands[i] ? handText(s.hands[i]!) : '' })),
      last: this.lastText,
      result: s.phase === 'over' ? `Gana ${this.name(champion(s))}` : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones?.destroy();
  }
}

function summary(cfg: TableConfig, s: PState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const max = Math.max(...s.wins);
  const lead = s.wins.filter((w) => w === max).length === 1 && max > 0 ? name(s.wins.indexOf(max)) : null;
  return {
    line: cfg.seats.map((_, i) => `${name(i)} ${s.wins[i]}/${s.target}`).join(', '),
    leader: lead ? `Va ganando ${lead}` : null,
    facts: [`Mano ${s.mano}`, `Gana quien llegue a ${s.target} manos`],
  };
}

function thumb(_cfg: TableConfig, s: PState): string {
  const faces = s.rolls ? s.dice : [5, 5, 5, 4, 4];
  const die = (f: number, x: number, y: number) => `<g transform="translate(${x} ${y}) scale(.56)">${pokerDie(f).replace(/<\/?svg[^>]*>/g, '')}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#14523F"/>${die(faces[0], 14, 30)}${die(faces[1], 72, 30)}${die(faces[2], 130, 30)}${die(faces[3], 43, 100)}${die(faces[4], 101, 100)}</svg>`;
}

export const POKER: GameDef<PState> = {
  id: 'poker',
  name: 'Póker de dados',
  min: 2,
  max: 6,
  create: (cfg, seed) => create(cfg.seats.length, Number(cfg.variants.manos ?? 3), Number(cfg.variants.tiradas ?? 3), seed, 0),
  summary,
  thumb,
  view: PokerView,
};
