/**
 * El Burro en la tele: las letras de cada uno, cuántos han pasado ya y, cuando alguien junta cuatro
 * iguales, el aviso del primer «¡Burro!» y el orden en que van pulsando los demás. Nunca las manos:
 * cada uno ve las suyas en su móvil (se juega siempre con móvil; la máquina puede rellenar asientos).
 *
 * El orden de los toques es el de llegada a la tele, como los cantos del bingo.
 */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Level, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { cardImg } from '../../cards/img';
import { cardSvg } from '../../cards/baraja';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { BurroPhoneView, Command, CommandReply } from '../../remote/protocol';
import { h } from '../../ui/dom';
import { tokenSvg } from '../../ui/shapes';
import { GameView, pausedMsg, type GameDef, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { burroOf, call, choose, create, hasFour, lettersText, machinePick, nextHand, picked, winners, WORD, type BState, type CallKind } from './rules';

const BW = 1100;
const HOW = [
  '1. Cada uno tiene cuatro cartas en su móvil. Se trata de juntar cuatro iguales: cuatro reyes, cuatro sotas…',
  '2. A la vez, todos tocan la carta que pasan al de su derecha. Cuando han pasado todos, llegan las nuevas.',
  '3. Quien junta cuatro iguales pulsa «¡Burro!» en su móvil. Entonces, todos a pulsarlo cuanto antes.',
  '4. El último se lleva una letra de B-U-R-R-O. Pulsar sin tener cuatro iguales también cuesta una letra. Quien completa la palabra es el burro.',
].join('\n');

/** Lo que tarda la máquina en darse cuenta de que tiene cuatro iguales, y en seguir a otro (ms). */
const NOTICE: Record<Level, [number, number]> = { paseo: [2600, 1600], tertulia: [1600, 1000], maestro: [800, 600] };
const FOLLOW: Record<Level, [number, number]> = { paseo: [1900, 1200], tertulia: [1100, 800], maestro: [550, 450] };

const ORD = ['', '1.º', '2.º', '3.º', '4.º', '5.º', '6.º'];

class BurroView extends GameView<BState> implements RemoteGame {
  phones: PhoneTable;
  flowing = false;
  helped = false;
  lastText = '';
  head: HTMLElement;
  ring: HTMLElement;
  /** Lo que ya tiene la máquina programado en este momento de la mano (para no repetirlo). */
  planned = new Set<string>();

  constructor(app: App, table: SavedTable) {
    super(app, table, 'burro', BW);
    this.head = h('div', { class: 'bu-head paper' });
    this.ring = h('div', { class: 'bu-ring' });
    this.board.append(h('div', { class: 'bu-board' }, this.head, this.ring));
    this.phones = new PhoneTable(this);
    this.render();
  }

  get s(): BState {
    return this.state;
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (this.alive && !this.busy) this.showTurn();
  }

  commit(state: BState): void {
    super.commit(state);
    this.phones.hub.publish();
  }

  say(text: string, saying = '', voice: Voz = true): void {
    super.say(text, saying, voice);
    if (!/^(Le toca a|Turno de|Cada uno escanea)/.test(text)) this.lastText = saying ? `${text} «${saying}»` : text;
    this.phones.hub.publish();
  }

  standardActions(extra: PanelButton[], focus?: string): void {
    this.undoState = null;
    super.standardActions(extra, focus);
  }

  cancelSelection(): boolean {
    return false;
  }

  pauseExtras(): PanelButton[] {
    return [{ label: 'Cómo jugar', key: 'como', onClick: () => void this.app.notice('El Burro · Cómo jugar', HOW, 'Entendido') }];
  }

  pause(): void {
    this.phones.pause(this.pauseExtras(), () => this.resume());
  }

  swapSeat(i: number, seat: Seat): void {
    this.phones.swapSeat(i, seat);
    super.swapSeat(i, seat);
  }

  /** Momento de la mano: cambia con cada pase y con el «¡Burro!». */
  stage(): string {
    const s = this.s;
    return `${s.round}.${s.passes}.${s.phase}`;
  }

  levelOf(i: number): Level {
    return (this.seat(i).level ?? 'tertulia') as Level;
  }

  // ---------- Dibujo ----------

  letterBoxes(i: number): HTMLElement {
    const k = this.s.letters[i];
    return h('div', { class: 'bu-word', 'aria-label': k ? `Tiene ${lettersText(k)}` : 'Sin letras' }, ...[...WORD].map((l, j) => h('span', { class: j < k ? 'on' : '' }, l)));
  }

  render(): void {
    const s = this.s;
    const first = s.calls[0];
    let line: HTMLElement;
    if (s.phase === 'pass') line = h('div', { class: 'bu-phase' }, `Pase ${s.passes + 1} · Ya han pasado `, h('strong', {}, `${picked(s)} de ${s.n}`));
    else if (s.phase === 'burro') line = h('div', { class: 'bu-phase bu-alert' }, '¡Burro! ', h('span', {}, `Lo ha cantado ${this.name(first)}. ¡Todos a pulsar!`));
    else if (s.lost) line = h('div', { class: 'bu-phase' }, `${this.name(s.lost.seat)} se lleva la ${WORD[s.letters[s.lost.seat] - 1]}${s.lost.why === 'falso' ? ' por pulsar sin tener cuatro iguales' : ' por llegar el último'}.`);
    else line = h('div', { class: 'bu-phase' }, 'Fin de la mano.');
    this.head.replaceChildren(h('div', { class: 'bu-round' }, `Mano ${s.round}`), line);

    // Con pocos, cada uno ocupa más: se lee de lejos.
    this.ring.className = `bu-ring${s.n <= 4 ? ' pocos' : ''}`;
    this.ring.style.gridTemplateColumns = `repeat(${s.n <= 4 ? 2 : 3}, ${s.n <= 4 ? 440 : 336}px)`;
    this.ring.replaceChildren(
      ...this.cfg.seats.map((seat, i) => {
        const pos = s.calls.indexOf(i) + 1;
        let state = '';
        let cls = '';
        if (s.phase === 'pass') {
          state = s.pick[i] !== null ? '✓ Ya ha pasado' : this.isMachine(i) ? 'Pensando…' : 'Eligiendo…';
          if (s.pick[i] !== null) cls = ' done';
        } else if (s.phase === 'burro') {
          state = pos ? `${ORD[pos]} ¡Burro!` : '…';
          if (pos === 1) cls = ' first';
          else if (pos) cls = ' done';
        } else if (s.lost?.seat === i) {
          state = `Se lleva la ${WORD[s.letters[i] - 1]}`;
          cls = ' lost';
        } else if (pos) state = `${ORD[pos]} ¡Burro!`;
        // Las cartas, siempre de espaldas: la que ya ha elegido sube un poco.
        const backs = h('div', { class: 'bu-backs' }, ...[0, 1, 2, 3].map((k) => cardImg(null, `bu-back${s.phase === 'pass' && s.pick[i] !== null && k === 3 ? ' up' : ''}`)));
        return h(
          'div',
          { class: `bu-p${cls}`, style: `--c:${IDENTITIES[seat.identity].color}` },
          h('div', { class: 'bu-p-head' }, h('span', { class: 'bu-tok', html: tokenSvg(seat.identity, 52) }), h('span', { class: 'bu-name' }, this.slotName(i))),
          backs,
          this.letterBoxes(i),
          h('span', { class: 'bu-state' }, state),
        );
      }),
    );
    this.setScores(
      this.cfg.seats.map((_, i) => ({ seat: i, name: this.name(i), score: lettersText(s.letters[i]) || '—' })),
      -1,
    );
  }

  showTurn(): void {
    const s = this.s;
    if (s.phase === 'hand' || s.phase === 'over') {
      this.setTurn(null);
      return;
    }
    const off = this.phones.humans().filter((i) => this.phones.status(i) !== 'Con su móvil');
    this.turnBox.replaceChildren(
      h('span', { class: 'bu-turn-ico', html: thumbArt(120) }),
      h('div', {}, h('div', { class: 'who' }, s.phase === 'burro' ? '¡A pulsar!' : 'Todos a la vez'), h('div', { class: 'sub' }, off.length ? `${off.map((i) => this.name(i)).join(', ')}: sin móvil` : 'Cada uno desde su móvil')),
    );
  }

  // ---------- Flujo ----------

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
      if (ok && !this.helped && this.s.round === 1 && this.s.passes === 0 && this.s.phase === 'pass') {
        this.helped = true;
        await this.app.notice('El Burro · Cómo jugar', HOW, 'Entendido');
      }
    } finally {
      this.flowing = false;
    }
    if (!this.alive) return;
    if (!ok) {
      this.pause();
      return;
    }
    this.planned.clear();
    this.render();
    this.showTurn();
    this.prompt(true);
  }

  prompt(voice: boolean): void {
    const s = this.s;
    switch (s.phase) {
      case 'pass':
        this.say(s.passes === 0 ? 'Cada uno toca en su móvil la carta que pasa a su derecha.' : 'Otra vez: cada uno pasa una carta.', s.passes === 0 ? '¡A juntar cuatro iguales!' : '', voice && s.passes === 0);
        this.standardActions([]);
        break;
      case 'burro':
        this.say(`¡${this.name(s.calls[0])} canta «¡Burro!»!`, '¡Todos a pulsar!', voice);
        this.standardActions([]);
        break;
      case 'hand':
        this.standardActions([{ label: 'Siguiente mano', key: 'sig', primary: true, onClick: () => this.next() }], 'sig');
        break;
      case 'over':
        void this.end();
        return;
    }
    this.plan();
  }

  /** Programa lo que hacen las máquinas en este momento de la mano. */
  plan(): void {
    const s = this.s;
    if (s.phase !== 'pass' && s.phase !== 'burro') return;
    const stage = this.stage();
    for (let i = 0; i < s.n; i++) {
      if (!this.isMachine(i)) continue;
      const lv = this.levelOf(i);
      if (s.phase === 'pass') {
        if (hasFour(s.hands[i])) {
          const tag = `${stage}:${i}:burro`;
          if (this.planned.has(tag)) continue;
          this.planned.add(tag);
          const [a, b] = NOTICE[lv];
          this.later(a + Math.random() * b, () => {
            if (this.s.phase === 'pass' && hasFour(this.s.hands[i])) this.doCall(i);
          });
        } else if (s.pick[i] === null) {
          const tag = `${stage}:${i}:pasa`;
          if (this.planned.has(tag)) continue;
          this.planned.add(tag);
          this.later(500 + Math.random() * 900, () => {
            const cur = this.s;
            if (this.stage() !== stage || cur.pick[i] !== null || hasFour(cur.hands[i])) return;
            this.doChoose(i, machinePick(cur, i, Math.random));
          });
        }
      } else if (!s.calls.includes(i)) {
        const tag = `${stage}:${i}:sigue`;
        if (this.planned.has(tag)) continue;
        this.planned.add(tag);
        const [a, b] = FOLLOW[lv];
        this.later(a + Math.random() * b, () => {
          if (this.stage() === stage && !this.s.calls.includes(i)) this.doCall(i);
        });
      }
    }
  }

  doChoose(seat: number, c: number): string | null {
    const before = this.s;
    const r = choose(before, seat, c);
    if (typeof r === 'string') return r;
    this.commit(r);
    this.render();
    if (r.passes > before.passes) {
      this.sfx('shuffle');
      this.say(`¡Pasan las cartas! Pase ${r.passes + 1}.`, '', false);
      const backs = this.board.querySelectorAll<HTMLElement>('.bu-backs');
      if (this.app.speed) backs.forEach((b) => b.animate([{ transform: 'translateX(-24px)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: this.dur(360), easing: 'ease-out' }));
    } else this.sfx('paper');
    this.plan();
    return null;
  }

  doCall(seat: number): string | null {
    const r = call(this.s, seat);
    if (typeof r === 'string') return r;
    this.commit(r.s);
    this.render();
    this.react(r.kind, seat);
    return null;
  }

  /** Lo que se ve y se oye tras cada «¡Burro!». Los festejos, 1,5 s como mucho. */
  react(kind: CallKind, seat: number): void {
    const s = this.s;
    const name = this.name(seat);
    if (kind === 'primero') {
      this.sfx('horn');
      this.say(`¡${name} canta «¡Burro!»!`, '¡Todos a pulsar!');
      const alert = this.head.querySelector<HTMLElement>('.bu-alert');
      if (alert && this.app.speed) alert.animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: this.dur(500), easing: 'ease-out' });
      this.showTurn();
      this.plan();
      return;
    }
    if (kind === 'sigue') {
      this.sfx('clic');
      this.plan();
      return;
    }
    const lost = s.lost!.seat;
    const letter = WORD[s.letters[lost] - 1];
    this.sfx('rebuzno');
    const card = this.ring.children[lost] as HTMLElement | undefined;
    if (card && this.app.speed) card.animate([{ transform: 'rotate(-3deg)' }, { transform: 'rotate(3deg)' }, { transform: 'none' }], { duration: this.dur(600), easing: 'ease-in-out' });
    if (kind === 'falso') this.say(`¡Iii-aaa! ${name} ha pulsado sin tener cuatro iguales.`, `Se lleva la ${letter}.`);
    else this.say(`${this.name(lost)} ha sido el último: se lleva la ${letter}.`, s.letters[lost] >= s.goal ? '¡Burro!' : (this.relata() ? this.momento('cartas.burro', { jugador: this.name(lost) })?.texto : '') || '');
    if (s.phase === 'over') {
      this.busy = true;
      this.standardActions([]);
      void this.wait(this.dur(1500) || 400).then(() => {
        this.busy = false;
        if (this.alive) void this.end();
      });
      return;
    }
    if (s.phase === 'hand') {
      this.showTurn();
      this.prompt(false);
    } else this.plan();
  }

  next(): void {
    if (this.busy) return;
    const r = nextHand(this.s);
    if (typeof r === 'string') return;
    this.sfx('shuffle');
    this.commit(r);
    this.planned.clear();
    this.render();
    this.showTurn();
    this.prompt(true);
  }

  async end(): Promise<void> {
    const s = this.s;
    const w = winners(s);
    const b = burroOf(s);
    this.busy = true;
    this.standardActions([]);
    this.phones.hub.publish();
    const facts = [this.cfg.seats.map((_, i) => i).sort((x, y) => s.letters[x] - s.letters[y]).map((i) => `${this.name(i)} ${lettersText(s.letters[i]) || 'sin letras'}`).join(' · ')];
    if (b >= 0) facts.push(`${this.name(b)} completa B-U-R-R-O.`);
    const fast = s.firsts.indexOf(Math.max(...s.firsts));
    if (s.firsts[fast] > 0) facts.push(`Más rápido en juntar cuatro: ${this.name(fast)} (${s.firsts[fast]} ${s.firsts[fast] === 1 ? 'vez' : 'veces'}).`);
    const total = s.falses.reduce((a, x) => a + x, 0);
    if (total) facts.push(`Rebuznos de más: ${total}.`);
    await this.finish({ winner: w.map((i) => this.name(i)).join(' y '), identity: w.length === 1 ? this.seat(w[0]).identity : -1, motto: 'Más listo que el hambre', facts, winners: w });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    const s = this.s;
    if (s.phase === 'over') return { ok: false, msg: 'La partida ha terminado.' };
    if (this.flowing) return { ok: false, retry: true, msg: 'Un momento…' };
    const key = String(cmd.key ?? '');
    if (cmd.t === 'pass') {
      if (key !== `${s.round}.${s.passes}`) return { ok: false, msg: 'Ya han llegado tus cartas nuevas: mira el móvil.' };
      const err = this.doChoose(seat, Number(cmd.card));
      return err ? { ok: false, msg: err } : { ok: true };
    }
    if (cmd.t === 'burro') {
      if (key.split('.')[0] !== String(s.round)) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
      if (this.busy) return { ok: false, msg: 'Un momento…' };
      const err = this.doCall(seat);
      return err ? { ok: false, msg: err } : { ok: true };
    }
    return { ok: false };
  }

  viewFor(seat: number): BurroPhoneView {
    const s = this.s;
    const hand = s.hands[seat] ?? [];
    const playing = s.phase === 'pass' || s.phase === 'burro';
    return {
      game: 'burro',
      key: `${s.round}.${s.passes}`,
      phase: s.phase,
      cards: hand,
      fresh: playing && s.passes > 0 ? hand[hand.length - 1] ?? null : null,
      picked: s.phase === 'pass' ? s.pick[seat] ?? null : null,
      passed: picked(s),
      players: this.cfg.seats.map((x, i) => ({ name: this.name(i), color: IDENTITIES[x.identity].color, letters: s.letters[i], me: i === seat, called: s.calls.indexOf(i) + 1 })),
      letters: s.letters[seat] ?? 0,
      word: WORD,
      called: s.calls.indexOf(seat) + 1,
      firstName: s.calls.length ? this.name(s.calls[0]) : '',
      // En plena mano, solo el «¡Burro!» falso de este mismo pase (el aviso no se queda para siempre).
      lostName: s.lost && (!playing || (s.lost.why === 'falso' && s.lost.at === s.passes)) ? this.name(s.lost.seat) : '',
      lostWhy: s.lost && (!playing || (s.lost.why === 'falso' && s.lost.at === s.passes)) ? s.lost.why : '',
      lostMe: s.lost?.seat === seat,
      busy: this.flowing,
      last: this.lastText,
      result: s.phase === 'over' ? `${this.name(burroOf(s))} es el burro. Gana ${winners(s).map((i) => this.name(i)).join(' y ')}.` : '',
    };
  }

  prefersLandscape(): boolean {
    return false;
  }

  destroy(): void {
    super.destroy();
    this.phones.destroy();
  }
}

function summary(cfg: TableConfig, s: BState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const w = winners(s);
  return {
    line: cfg.seats.map((_, i) => `${name(i)} ${lettersText(s.letters[i]) || '—'}`).join(', '),
    leader: w.length === 1 ? `Va ganando ${name(w[0])}` : null,
    facts: [`Mano ${s.round}`],
  };
}

/** Cuatro reyes en abanico: el dibujo del juego. */
export function thumbArt(size: number): string {
  const inner = (c: number) => cardSvg(c).replace(/<\/?svg[^>]*>/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}" aria-hidden="true">${[0, 1, 2, 3].map((k) => `<g transform="translate(${36 + k * 22} ${40 + Math.abs(k - 1.5) * 6}) rotate(${(k - 1.5) * 12} 40 60) scale(.5)">${inner(9 + k * 10)}</g>`).join('')}</svg>`;
}

function thumb(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#8A5A33"/>${thumbArt(200).replace(/<\/?svg[^>]*>/g, '')}<rect x="30" y="150" width="140" height="36" rx="10" fill="#FFF5D9" stroke="#2B211B" stroke-width="4"/><text x="100" y="178" font-size="28" font-family="Georgia,serif" font-weight="700" fill="#8E1C24" text-anchor="middle">BURRO</text></svg>`;
}

export const BURRO: GameDef<BState> = {
  id: 'burro',
  name: 'El Burro',
  min: 3,
  max: 6,
  create: (cfg, seed) => create(cfg.seats.length, { start: cfg.quick || cfg.variants.partida === 'corta' ? 2 : 0 }, seed),
  summary,
  thumb,
  view: BurroView,
};
