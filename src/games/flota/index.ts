/**
 * Hundir la flota en la tele. Con móviles, la tele enseña las aguas de cada uno: agua, tocado y
 * hundido, nunca dónde están los barcos. Sin móviles solo se juega contra la máquina: a la
 * izquierda, en grande, las aguas de la máquina para apuntar con el mando; a la derecha, tu flota
 * con los disparos que te llegan. Al acabar se enseñan las dos flotas.
 */
import type { App } from '../../app';
import { IDENTITIES, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, FlotaPhoneView } from '../../remote/protocol';
import { h, morph } from '../../ui/dom';
import { tokenSvg } from '../../ui/shapes';
import { GameView, pausedMsg, type GameDef, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { cellName, COLS, create, fire, FLEET, machineShot, other, place, randomFleet, rng, shipsLeft, SIZE, unready, type FState, type Level, type Shot } from './rules';

const BW = 1100;
const HOW = [
  '1. Cada uno tiene una flota escondida en una rejilla de 10 por 10: un barco de 4, dos de 3, tres de 2 y cuatro de 1.',
  '2. Por turnos, se dispara a una casilla de las aguas del otro: agua, tocado o hundido.',
  '3. Con «Repetir al acertar», quien toca o hunde vuelve a disparar.',
  '4. Gana quien hunda antes toda la flota del otro.',
].join('\n');

const RES_TEXT: Record<Shot, string> = { agua: 'Agua', tocado: '¡Tocado!', hundido: '¡Hundido!' };

class FlotaView extends GameView<FState> implements RemoteGame {
  phones: PhoneTable | null = null;
  flowing = false;
  lastText = '';
  helped = false;
  aim = 44;
  boardBox: HTMLElement;
  people: HTMLElement;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'flota', BW);
    this.people = h('div', { class: 'fl-people' });
    this.boardBox = h('div', { class: 'fl-waters' });
    this.board.append(h('div', { class: 'fl-board' }, this.people, this.boardBox));
    if (table.cfg.variants.movil === 'si') this.phones = new PhoneTable(this as never);
    this.render();
  }

  get s(): FState {
    return this.state;
  }

  /** Sin móviles, la persona que juega con el mando (contra la máquina). */
  get local(): number | null {
    if (this.phones) return null;
    const i = this.cfg.seats.findIndex((x) => x.kind === 'persona');
    return i >= 0 ? i : null;
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (this.alive && !this.busy) this.showTurn();
  }

  commit(state: FState): void {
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
    return [...super.pauseExtras(), { label: 'Cómo jugar', key: 'como', onClick: () => void this.app.notice('Hundir la flota · Cómo jugar', HOW, 'Entendido') }];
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
    return `${this.s.seed}.${this.s.rev}`;
  }

  // ---------- Dibujo ----------

  /**
   * Las aguas de `owner`: los disparos que ha recibido. Con `ships`, también sus barcos (su propia
   * flota en la tele sin móviles, o todas al final). Con `aim`, las casillas se pueden elegir.
   */
  grid(owner: number, px: number, opt: { ships?: boolean; aim?: boolean; title: string; sub: string; active?: boolean }): HTMLElement {
    const s = this.s;
    const shots = s.shots[other(owner)];
    const shipOf = new Map<number, number[]>();
    for (const ship of s.fleets[owner]) for (const c of ship) shipOf.set(c, ship);
    const cells: HTMLElement[] = [h('span', { class: 'fl-lab' })];
    for (let c = 0; c < SIZE; c++) cells.push(h('span', { class: 'fl-lab' }, COLS[c]));
    for (let r = 0; r < SIZE; r++) {
      cells.push(h('span', { class: 'fl-lab' }, String(r + 1)));
      for (let c = 0; c < SIZE; c++) {
        const i = r * SIZE + c;
        const res = shots[i];
        const ship = shipOf.get(i);
        const showShip = ship && (opt.ships || res === 'hundido');
        let cls = 'fl-cell';
        if (showShip) {
          cls += ' ship';
          const hz = ship.length > 1 && ship[1] - ship[0] === 1;
          if (ship.length > 1) cls += i === ship[0] ? (hz ? ' l' : ' t') : i === ship[ship.length - 1] ? (hz ? ' r' : ' b') : hz ? ' mh' : ' mv';
        }
        if (res) cls += ` ${res}`;
        if (s.last && s.last.cell === i && s.last.seat === other(owner)) cls += ' last';
        const mark = res === 'agua' ? h('i', { class: 'dot' }) : res ? h('i', { class: 'x' }) : null;
        // Donde se apunta, las casillas son siempre botones: al disparar solo se apagan, no se rehacen.
        if (opt.aim !== undefined) {
          const on = opt.aim && !res;
          cells.push(h('button', { class: on ? `${cls} focusable` : cls, type: 'button', disabled: !on, 'data-cell': String(i), 'aria-label': cellName(i), onclick: () => void this.shoot(i), onfocus: () => (this.aim = i) }, mark));
        } else cells.push(h('span', { class: cls }, mark));
      }
    }
    const left = shipsLeft(s, owner);
    // Barcos que quedan, de mayor a menor; los hundidos, tachados.
    const gone = FLEET.map((n, k) => s.fleets[owner].length > 0 && FLEET.slice(0, k + 1).filter((x) => x === n).length > left.filter((x) => x === n).length);
    return h(
      'div',
      { class: `fl-side${opt.active ? ' active' : ''}`, style: `--px:${px}px` },
      h('div', { class: 'fl-title' }, opt.title, h('small', {}, opt.sub)),
      h('div', { class: 'fl-grid', 'data-cycle-root': 'grid' }, ...cells),
      h('div', { class: 'fl-left' }, ...FLEET.map((n, k) => h('span', { class: `fl-boat${gone[k] ? ' gone' : ''}`, style: `width:${n * 22 + (n - 1) * 3}px` }))),
    );
  }

  /** Como `replaceChildren`, pero si la forma no cambia solo retoca lo distinto. */
  fill(box: HTMLElement, ...kids: HTMLElement[]): void {
    const old = [...box.children];
    if (old.length !== kids.length) box.replaceChildren(...kids);
    else kids.forEach((k, i) => morph(old[i], k));
  }

  render(): void {
    const s = this.s;
    const name = (i: number) => this.name(i);
    this.fill(this.people, 
      ...this.cfg.seats.map((seat, i) =>
        h(
          'div',
          { class: `es-p${s.phase === 'play' && s.turn === i ? ' turn' : ''}`, style: `--c:${IDENTITIES[seat.identity].color}` },
          h('span', { class: 'es-tok', html: tokenSvg(seat.identity, 44) }),
          h('span', { class: 'es-name' }, this.slotName(i)),
          h('span', { class: 'ch-pts' }, s.phase === 'place' ? (s.ready[i] ? '✓' : '…') : `${shipsLeft(s, i).length}`),
        ),
      ),
    );
    const over = s.phase === 'over';
    const me = this.local;
    if (me !== null && s.phase === 'place') {
      this.boardBox.className = 'fl-waters solo';
      this.fill(this.boardBox, this.grid(me, 58, { ships: true, title: "Tu flota", sub: "Colocada al azar" }));
    } else if (me !== null && !over) {
      const foe = other(me);
      const aim = s.phase === 'play' && s.turn === me && !this.busy;
      this.boardBox.className = 'fl-waters solo';
      this.fill(this.boardBox, 
        this.grid(foe, 58, { aim, title: `Aguas de ${name(foe)}`, sub: aim ? 'Elige casilla y pulsa OK' : '', active: s.phase === 'play' && s.turn === me }),
        this.grid(me, 24, { ships: true, title: 'Tu flota', sub: '', active: s.phase === 'play' && s.turn === foe }),
      );
      if (aim) {
        // Si la casilla ya tiene disparo, el foco pasa a la libre más cercana.
        const dist = (c: number) => Math.abs(Math.floor(c / SIZE) - Math.floor(this.aim / SIZE)) + Math.abs((c % SIZE) - (this.aim % SIZE));
        const free = [...this.boardBox.querySelectorAll<HTMLElement>('button[data-cell]:not([disabled])')];
        const b = free.sort((x, y) => dist(Number(x.dataset.cell)) - dist(Number(y.dataset.cell)))[0];
        setTimeout(() => b?.isConnected && b.focus({ preventScroll: true }), 30);
      }
    } else {
      this.boardBox.className = 'fl-waters';
      this.fill(this.boardBox, 
        ...[0, 1].map((i) =>
          this.grid(i, 41, {
            ships: over,
            title: `Aguas de ${name(i)}`,
            sub: s.phase === 'place' ? (s.ready[i] ? 'Flota colocada' : 'Colocando barcos…') : over ? (s.winner === i ? '' : 'Hundida') : '',
            active: s.phase === 'play' && s.turn === other(i),
          }),
        ),
      );
    }
    this.setScores(
      this.cfg.seats.map((_, i) => ({ seat: i, name: name(i), score: s.phase === 'place' ? (s.ready[i] ? 'lista' : '…') : `${shipsLeft(s, i).length} barcos` })),
      s.phase === 'play' ? s.turn : -1,
    );
  }

  showTurn(): void {
    const s = this.s;
    if (s.phase !== 'play') {
      this.setTurn(null);
      return;
    }
    if (this.phones && !this.isMachine(s.turn)) {
      const st = this.phones.status(s.turn);
      this.setTurn(s.turn, st === 'Con su móvil' ? 'Dispara desde su móvil' : st);
    } else this.setTurn(s.turn, 'Dispara');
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
      if (ok && !this.helped && this.s.phase === 'place' && this.s.rev === 0) {
        this.helped = true;
        await this.app.notice('Hundir la flota · Cómo jugar', HOW, 'Entendido');
      }
    } finally {
      this.flowing = false;
    }
    if (!this.alive) return;
    if (!ok) {
      this.pause();
      return;
    }
    // La máquina coloca su flota al momento.
    let s = this.s;
    for (let i = 0; i < 2; i++)
      if (s.phase === 'place' && this.isMachine(i) && !s.ready[i]) {
        const r = place(s, i, randomFleet(rng(s.seed * 31 + i + 7), s.touch));
        if (typeof r !== 'string') s = r;
      }
    if (s !== this.s) this.commit(s);
    this.render();
    this.showTurn();
    this.prompt();
  }

  prompt(): void {
    const s = this.s;
    if (s.phase === 'over') {
      void this.end();
      return;
    }
    if (s.phase === 'place') {
      const me = this.local;
      if (me !== null) {
        if (!s.fleets[me].length) {
          // Sin móvil, la flota se coloca al azar y se puede cambiar antes de empezar.
          this.commitFleet(randomFleet(rng(Date.now() >>> 0), s.touch));
          return;
        }
        this.say('Esta es tu flota.', 'Si no te gusta, pide otra.', false);
        this.standardActions(
          [
            { label: '¡A jugar!', key: 'jugar', primary: true, onClick: () => this.go() },
            { label: 'Otra al azar', key: 'otra', onClick: () => this.commitFleet(randomFleet(rng(Date.now() >>> 0), this.s.touch)) },
          ],
          'jugar',
        );
        return;
      }
      this.say('Cada uno coloca su flota en el móvil.', 'Tocad la casilla y girad el barco, o al azar.', true);
      this.standardActions([]);
      return;
    }
    if (this.isMachine(s.turn)) {
      this.machine();
      return;
    }
    if (this.phones) {
      this.say(`Le toca a ${this.name(s.turn)}.`, 'Dispara desde el móvil.', false);
      this.callTurn(s.turn);
      this.standardActions([]);
      return;
    }
    this.say(`${this.name(s.turn)}, elige dónde disparar.`, '', false);
    this.standardActions([]);
  }

  /** Sin móviles: la flota de la persona, aún sin dar por buena. */
  commitFleet(ships: number[][]): void {
    const me = this.local!;
    const fleets = this.s.fleets.map((f, i) => (i === me ? ships : f));
    this.commit({ ...this.s, fleets, rev: this.s.rev + 1 });
    this.sfx('slide');
    this.render();
    this.prompt();
  }

  go(): void {
    const me = this.local!;
    const r = place(this.s, me, this.s.fleets[me]);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    this.commit(r);
    this.sfx('horn');
    this.render();
    this.showTurn();
    this.say('¡Empieza la batalla!', '', true);
    this.prompt();
  }

  async shoot(cell: number): Promise<void> {
    if (this.busy) return;
    const seat = this.s.turn;
    const r = fire(this.s, seat, cell);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    this.busy = true;
    this.standardActions([]);
    this.commit(r);
    this.render();
    const res = r.last!.res;
    const cellEl = this.boardBox.querySelector<HTMLElement>('.fl-cell.last');
    if (cellEl && this.dur(300)) void cellEl.animate([{ transform: 'scale(1.6)', opacity: 0.4 }, { transform: 'scale(1)', opacity: 1 }], { duration: this.dur(300) });
    this.sfx(res === 'agua' ? 'water' : res === 'tocado' ? 'clac' : 'zas');
    const size = r.last!.size;
    // El disparo y su resultado se ven en la tele; dónde están los demás barcos, no.
    const who = { jugador: this.name(seat) };
    const streak = this.racha(seat, res !== 'agua');
    const quip = streak ?? (res === 'hundido' ? null : this.chispa(res === 'agua' ? 'fallo' : 'acierto', who));
    this.say(`${this.name(seat)} dispara a ${cellName(cell)}: ${RES_TEXT[res]}`, [res === 'hundido' ? `Un barco de ${size}.` : '', quip?.texto].filter(Boolean).join(' '), res !== 'agua' ? true : 'jugada');
    await this.wait(this.dur(res === 'agua' ? 700 : 1100) || 150);
    this.busy = false;
    if (!this.alive) return;
    this.render();
    this.showTurn();
    this.prompt();
  }

  machine(): void {
    const seat = this.s.turn;
    const lvl = (this.seat(seat).level ?? 'tertulia') as Level;
    this.standardActions([]);
    this.say(`${this.name(seat)} apunta…`, '', false);
    this.later(this.thinkTime(), () => {
      if (this.s.turn !== seat || this.s.phase !== 'play') return;
      void this.shoot(machineShot(this.s, seat, lvl, Math.random));
    });
  }

  async end(): Promise<void> {
    const s = this.s;
    const w = s.winner ?? 0;
    this.busy = true;
    this.render();
    this.sfx('applause');
    this.say(`${this.name(w)} hunde la flota entera.`, '¡Victoria en el mar!');
    this.phones?.hub.publish();
    await this.wait(this.dur(4000) || 600);
    const fired = Object.keys(s.shots[w]).length;
    const hits = Object.values(s.shots[w]).filter((x) => x !== 'agua').length;
    await this.finish({ winner: this.name(w), identity: this.seat(w).identity, motto: 'Almirante de la mesa', facts: [`${fired} disparos, ${hits} en el blanco.`, `A ${this.name(other(w))} le quedaban ${shipsLeft(s, other(w)).length} barcos.`], winners: [w] });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones?.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    const s = this.s;
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la tele aún está moviendo.' };
    if (cmd.t === 'fleet') {
      const r = place(s, seat, cmd.ships as number[][]);
      if (typeof r === 'string') return { ok: false, msg: r };
      this.commit(r);
      this.sfx('slide');
      this.render();
      if (r.phase === 'play') {
        this.sfx('horn');
        this.showTurn();
        this.say('¡Empieza la batalla!', '', true);
        this.prompt();
      }
      return { ok: true };
    }
    if (cmd.t === 'unready') {
      const r = unready(s, seat);
      if (typeof r === 'string') return { ok: false, msg: r };
      this.commit(r);
      this.render();
      return { ok: true };
    }
    if (cmd.t === 'fire') {
      if (s.turn !== seat) return { ok: false, msg: `Ahora dispara ${this.name(s.turn)}.` };
      if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
      const r = fire(s, seat, Number(cmd.cell));
      if (typeof r === 'string') return { ok: false, msg: r };
      void this.shoot(Number(cmd.cell));
      return { ok: true };
    }
    return { ok: false };
  }

  viewFor(seat: number): FlotaPhoneView {
    const s = this.s;
    const foe = other(seat);
    const list = (m: Record<number, Shot>) => Object.entries(m).map(([c, r]) => [Number(c), r] as [number, Shot]);
    return {
      game: 'flota',
      key: this.key(),
      phase: s.phase,
      myTurn: s.phase === 'play' && s.turn === seat && !this.busy && !this.flowing,
      turnName: this.name(s.turn),
      rivalName: this.name(foe),
      ready: s.ready[seat],
      rivalReady: s.ready[foe],
      touch: s.touch,
      myShips: s.fleets[seat],
      received: list(s.shots[foe]),
      fired: list(s.shots[seat]),
      // La flota del otro solo se enseña al final.
      rivalShips: s.phase === 'over' ? s.fleets[foe] : [],
      leftMe: shipsLeft(s, seat),
      leftRival: s.phase === 'place' ? [...FLEET] : shipsLeft(s, foe),
      last: this.lastText,
      result: s.phase === 'over' ? (s.winner === seat ? '¡Has ganado!' : `Gana ${this.name(s.winner ?? 0)}`) : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones?.destroy();
  }
}

function summary(cfg: TableConfig, s: FState): Summary {
  const names = cfg.seats.map((x, i) => x.name.trim() || (x.kind === 'maquina' ? 'Máquina' : `Jugador ${i + 1}`));
  return {
    line: s.phase === 'place' ? 'Colocando barcos' : names.map((n, i) => `${n}: ${shipsLeft(s, i).length} barcos`).join(', '),
    leader: null,
    facts: [s.repeat ? 'Repite al acertar' : 'Un disparo por turno', s.touch ? 'Los barcos se pueden tocar' : 'Los barcos no se tocan'],
  };
}

export function fleetArt(): string {
  return `<g fill="#cfd8dc" stroke="#2B211B" stroke-width="4"><path d="M40 150 L250 150 L228 186 L62 186Z"/><rect x="104" y="118" width="70" height="32" rx="4"/><rect x="128" y="92" width="26" height="26"/></g><circle cx="230" cy="80" r="14" fill="#B3261E"/><path d="M216 66 L244 94 M244 66 L216 94" stroke="#fff" stroke-width="5"/>`;
}

function thumb(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 260"><rect width="300" height="260" rx="20" fill="#1F4E79"/>${fleetArt()}</svg>`;
}

export const FLOTA: GameDef<FState> = {
  id: 'flota',
  name: 'Hundir la flota',
  min: 2,
  max: 2,
  create: (cfg, seed) => create(cfg.variants.tocar === 'si', cfg.variants.repetir !== 'no', seed),
  summary,
  thumb,
  view: FlotaView,
};
