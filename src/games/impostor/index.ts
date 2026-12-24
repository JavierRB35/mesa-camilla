/**
 * El Impostor en la tele: la categoría, quién ha visto ya su palabra, a quién le toca decir su
 * pista en voz alta, quién ha votado (nunca a quién) y, al final, el recuento y la palabra. La tele
 * nunca enseña la palabra antes del final, ni quién es el impostor antes del recuento.
 * Se juega siempre con el móvil de cada uno.
 */
import type { App } from '../../app';
import { IDENTITIES, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, ImpostorPhoneView } from '../../remote/protocol';
import { h } from '../../ui/dom';
import { tokenSvg } from '../../ui/shapes';
import { GameView, pausedMsg, type GameDef, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { catOf, closeVote, cluesTotal, create, guess, markSeen, nextClue, nextRound, speaker, startClues, startVote, vote, winners, wordOf, type IState, type Result } from './rules';
import { CATEGORIES } from './words';

const BW = 1100;
const HOW = [
  '1. Cada uno mira su móvil a escondidas: todos tienen la misma palabra menos uno, el impostor, que solo sabe la categoría.',
  '2. Por turnos, decid en voz alta una pista corta sobre la palabra. Ni muy clara (el impostor la adivinaría) ni muy rara (sospecharán de ti).',
  '3. Después, cada uno vota en secreto desde su móvil a quien crea que es el impostor.',
  '4. Si el impostor se libra, gana 3 puntos. Si lo pillan, 1 punto para cada uno que le votó; y si aún adivina la palabra, 2 para él.',
].join('\n');

class ImpostorView extends GameView<IState> implements RemoteGame {
  phones: PhoneTable;
  flowing = false;
  lastText = '';
  helped = false;
  head: HTMLElement;
  ring: HTMLElement;
  foot: HTMLElement;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'impostor', BW);
    this.head = h('div', { class: 'im-head paper' });
    this.ring = h('div', { class: 'im-ring' });
    this.foot = h('div', { class: 'im-foot' });
    this.board.append(h('div', { class: 'im-board' }, this.head, this.ring, this.foot));
    this.phones = new PhoneTable(this);
    this.render();
  }

  get s(): IState {
    return this.state;
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (this.alive && !this.busy) this.showTurn();
  }

  commit(state: IState): void {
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
    return [{ label: 'Cómo jugar', key: 'como', onClick: () => void this.app.notice('El Impostor · Cómo jugar', HOW, 'Entendido') }];
  }

  pause(): void {
    this.phones.pause(this.pauseExtras(), () => this.resume());
  }

  swapSeat(i: number, seat: Seat): void {
    this.phones.swapSeat(i, seat);
    super.swapSeat(i, seat);
  }

  key(): string {
    return `${this.s.round}.${this.s.rev}`;
  }

  // ---------- Dibujo ----------

  render(): void {
    const s = this.s;
    const end = s.phase === 'reveal' || s.phase === 'over';
    const phaseText: Record<string, string> = {
      see: 'Mirad el móvil a escondidas.',
      clues: `Pistas en voz alta · ${Math.min(s.spoken + 1, cluesTotal(s))} de ${cluesTotal(s)}`,
      vote: 'Votad en secreto desde el móvil.',
      guess: `¡${this.name(s.impostor)} era el impostor! Ahora intenta adivinar la palabra.`,
      reveal: 'Fin de la ronda.',
      over: 'Fin de la partida.',
    };
    this.head.replaceChildren(
      h('div', { class: 'im-round' }, `Ronda ${s.round} de ${s.rounds}`),
      h('div', { class: 'im-cat' }, h('span', {}, 'Categoría'), h('strong', {}, catOf(s))),
      h('div', { class: 'im-phase' }, phaseText[s.phase]),
    );
    const r = s.result;
    this.ring.style.gridTemplateColumns = `repeat(${s.n <= 3 ? s.n : s.n === 4 ? 2 : 3}, 300px)`;
    this.ring.replaceChildren(
      ...this.cfg.seats.map((seat, i) => {
        let state = '';
        let cls = '';
        if (s.phase === 'see') state = s.seen[i] ? '✓ Ya lo ha visto' : 'Mirando…';
        else if (s.phase === 'clues') {
          if (i === speaker(s)) {
            state = 'Dice su pista';
            cls = ' speaking';
          } else state = '';
        } else if (s.phase === 'vote') state = s.votes[i] !== null ? '✓ Ha votado' : 'Pensando…';
        else if (s.phase === 'guess') {
          if (i === s.impostor) {
            state = 'Adivinando…';
            cls = ' impostor';
          }
        } else if (r) {
          state = `${r.counts[i]} voto${r.counts[i] === 1 ? '' : 's'}${r.gained[i] ? ` · +${r.gained[i]}` : ''}`;
          if (i === s.impostor) cls = ' impostor';
        }
        return h(
          'div',
          { class: `im-p${cls}${s.phase === 'see' && s.seen[i] ? ' done' : ''}${s.phase === 'vote' && s.votes[i] !== null ? ' done' : ''}`, style: `--c:${IDENTITIES[seat.identity].color}` },
          h('span', { class: 'im-tok', html: tokenSvg(seat.identity, 64) }),
          h('span', { class: 'im-name' }, this.slotName(i)),
          h('span', { class: 'im-state' }, state),
          end && i === s.impostor ? h('span', { class: 'im-badge' }, 'Impostor') : null,
        );
      }),
    );
    if (end && r) {
      const word = wordOf(s);
      const lines = [r.caught ? `Pillado: ${this.name(s.impostor)} era el impostor.` : r.accused === null ? `Empate: ${this.name(s.impostor)} se libra.` : `Votasteis a ${this.name(r.accused)}, pero el impostor era ${this.name(s.impostor)}.`];
      if (r.caught) lines.push(r.guessed ? 'Y adivinó la palabra.' : `No adivinó la palabra${s.guess !== null ? ` (dijo «${CATEGORIES[s.cat].words[s.guess]}»)` : ''}.`);
      this.foot.replaceChildren(h('div', { class: 'im-word paper' }, h('span', {}, 'La palabra era'), h('strong', {}, word), h('div', { class: 'im-lines' }, lines.join(' '))));
    } else this.foot.replaceChildren();
    this.setScores(
      this.cfg.seats.map((_, i) => ({ seat: i, name: this.name(i), score: `${s.scores[i]}` })),
      s.phase === 'clues' ? speaker(s) : -1,
    );
  }

  showTurn(): void {
    const s = this.s;
    if (s.phase === 'clues') {
      const sp = speaker(s);
      const st = this.phones.status(sp);
      this.setTurn(sp, st === 'Con su móvil' ? 'Dice su pista en voz alta' : st);
    } else if (s.phase === 'guess') this.setTurn(s.impostor, 'Adivina la palabra');
    else this.setTurn(null);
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
      if (ok && !this.helped && this.s.round === 1 && this.s.phase === 'see') {
        this.helped = true;
        await this.app.notice('El Impostor · Cómo jugar', HOW, 'Entendido');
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
    this.prompt(true);
  }

  /** Texto y botones de la fase en curso. */
  prompt(voice: boolean): void {
    const s = this.s;
    switch (s.phase) {
      case 'see':
        this.say(`Categoría: ${catOf(s)}.`, 'Cada uno mira su palabra en el móvil, sin que lo vean los demás.', voice);
        this.standardActions([{ label: 'Empezar las pistas', key: 'pistas', onClick: () => this.run(startClues(this.s), 'pistas') }]);
        break;
      case 'clues':
        this.say(`Le toca a ${this.name(speaker(s))}.`, 'Su pista, en voz alta.', voice);
        this.standardActions(
          [
            { label: 'Siguiente pista', key: 'sig', primary: true, onClick: () => this.run(nextClue(this.s, null), 'pista') },
            { label: 'Votar ya', key: 'votar', onClick: () => this.run(startVote(this.s), 'votar') },
          ],
          'sig',
        );
        break;
      case 'vote':
        this.say('¡A votar!', 'Cada uno, en secreto desde su móvil.', voice);
        this.standardActions([{ label: 'Cerrar la votación', key: 'cerrar', onClick: () => this.run(closeVote(this.s), 'cerrar') }]);
        break;
      case 'guess':
        this.standardActions([]);
        break;
      case 'reveal':
        this.standardActions([{ label: 'Siguiente ronda', key: 'ronda', primary: true, onClick: () => this.next() }], 'ronda');
        break;
      case 'over':
        void this.end();
        break;
    }
  }

  /** Aplica una orden de la tele o de un móvil y cuenta lo que ha pasado. */
  run(r: Result, what: string): string | null {
    if (typeof r === 'string') {
      this.say(r, '', false);
      return r;
    }
    if (this.busy) return 'Un momento…';
    const before = this.s;
    this.commit(r);
    this.render();
    this.showTurn();
    const s = this.s;
    if (before.phase !== s.phase && (s.phase === 'guess' || s.phase === 'reveal' || s.phase === 'over')) {
      void this.tally(before);
      return null;
    }
    if (what === 'visto' && s.phase === 'see') {
      this.sfx('slide');
      this.phones.hub.publish();
      return null;
    }
    if (what === 'voto' && s.phase === 'vote') {
      this.sfx('paper');
      this.phones.hub.publish();
      return null;
    }
    if (s.phase === 'clues' && before.phase === 'clues') this.sfx('swish');
    else this.sfx('stamp');
    this.prompt(true);
    return null;
  }

  /** El recuento: un silencio corto, los votos y quién era. */
  async tally(before: IState): Promise<void> {
    this.busy = true;
    this.standardActions([]);
    const s = this.s;
    try {
      if (before.phase === 'vote') {
        this.say('Se cuentan los votos…', '', true);
        await this.wait(this.dur(1200) || 200);
        if (!this.alive) return;
        this.sfx('stamp');
        const r = s.result!;
        if (s.phase === 'guess') this.say(`¡${this.name(s.impostor)} era el impostor!`, 'Aún puede salvarse si adivina la palabra en su móvil.');
        else if (r.accused === null) this.say(`Empate en los votos: ${this.name(s.impostor)}, el impostor, se libra.`, `La palabra era «${wordOf(s)}».`);
        else this.say(`¡Fallasteis! El impostor era ${this.name(s.impostor)}.`, `La palabra era «${wordOf(s)}».`);
      } else {
        this.sfx(s.result!.guessed ? 'stamp' : 'paper');
        this.say(s.result!.guessed ? `¡${this.name(s.impostor)} adivina la palabra!` : `${this.name(s.impostor)} no la adivina.`, `Era «${wordOf(s)}».`);
      }
    } finally {
      this.busy = false;
    }
    this.phones.hub.publish();
    if (!this.alive) return;
    if (s.phase === 'over') {
      await this.wait(this.dur(2200) || 400);
      void this.end();
    } else this.prompt(false);
  }

  next(): void {
    if (this.busy) return;
    const r = nextRound(this.s);
    if (typeof r === 'string') return;
    this.sfx('shuffle');
    this.commit(r);
    this.render();
    this.showTurn();
    this.prompt(true);
  }

  async end(): Promise<void> {
    const s = this.s;
    const w = winners(s);
    this.busy = true;
    this.phones.hub.publish();
    const facts = [this.cfg.seats.map((_, i) => `${this.name(i)} ${s.scores[i]}`).join(' · '), `Se jugaron ${s.rounds} rondas.`];
    await this.finish({ winner: w.map((i) => this.name(i)).join(' y '), identity: w.length === 1 ? this.seat(w[0]).identity : -1, motto: 'Buen olfato y mejor cara', facts, winners: w });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    const s = this.s;
    if (s.phase === 'over') return { ok: false, msg: 'La partida ha terminado.' };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento…' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
    let r: Result;
    let what = cmd.t;
    switch (cmd.t) {
      case 'seen':
        r = markSeen(s, seat);
        what = 'visto';
        break;
      case 'clue':
        r = nextClue(s, seat);
        what = 'pista';
        break;
      case 'vote':
        r = vote(s, seat, Number(cmd.target));
        what = 'voto';
        break;
      case 'guess':
        r = guess(s, seat, Number(cmd.word));
        break;
      case 'next':
        if (s.phase !== 'reveal') return { ok: false, msg: 'La ronda aún no ha terminado.' };
        this.next();
        return { ok: true };
      default:
        return { ok: false };
    }
    if (typeof r === 'string') return { ok: false, msg: r };
    this.run(r, what);
    return { ok: true };
  }

  viewFor(seat: number): ImpostorPhoneView {
    const s = this.s;
    const end = s.phase === 'reveal' || s.phase === 'over';
    const isImp = s.impostor === seat;
    const r = s.result;
    const sp = speaker(s);
    return {
      game: 'impostor',
      key: this.key(),
      phase: s.phase,
      round: s.round,
      rounds: s.rounds,
      cat: catOf(s),
      // La palabra solo va a quien no es impostor, o a todos al final.
      word: end || !isImp ? wordOf(s) : null,
      impostor: isImp,
      seen: !!s.seen[seat],
      speakerName: s.phase === 'clues' ? this.name(sp) : '',
      mySpeak: s.phase === 'clues' && sp === seat && !this.busy && !this.flowing,
      myVote: s.votes[seat] ?? null,
      busy: this.busy || this.flowing,
      players: this.cfg.seats.map((x, i) => ({ seat: i, name: this.name(i), color: IDENTITIES[x.identity].color, me: i === seat, speaking: s.phase === 'clues' && i === sp, score: s.scores[i] })),
      options: s.phase === 'guess' && isImp ? s.options.map((w) => ({ word: w, name: CATEGORIES[s.cat].words[w] })) : [],
      impostorName: s.phase === 'guess' || end ? this.name(s.impostor) : '',
      result:
        end && r
          ? {
              caught: r.caught,
              guessed: r.guessed,
              accusedName: r.accused !== null ? this.name(r.accused) : '',
              gained: r.gained[seat],
              votes: r.counts[seat],
            }
          : null,
      last: this.lastText,
      final: s.phase === 'over' ? `Gana ${winners(s).map((i) => this.name(i)).join(' y ')}` : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones.destroy();
  }
}

function summary(cfg: TableConfig, s: IState): Summary {
  const names = cfg.seats.map((x, i) => x.name.trim() || `Jugador ${i + 1}`);
  const best = s.scores.indexOf(Math.max(...s.scores));
  return {
    line: names.map((n, i) => `${n} ${s.scores[i]}`).join(', '),
    leader: Math.max(...s.scores) > 0 ? `Va ganando ${names[best]}` : null,
    facts: [`Ronda ${s.round} de ${s.rounds}`],
  };
}

/** Un antifaz sobre fondo morado: el dibujo del juego. */
export function maskSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120"><path d="M10 40 Q100 0 190 40 Q196 92 150 100 Q118 104 100 78 Q82 104 50 100 Q4 92 10 40Z" fill="#2B211B"/><ellipse cx="62" cy="58" rx="22" ry="15" fill="#F7D046"/><ellipse cx="138" cy="58" rx="22" ry="15" fill="#F7D046"/><circle cx="66" cy="60" r="7" fill="#2B211B"/><circle cx="134" cy="60" r="7" fill="#2B211B"/></svg>`;
}

function thumb(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#5E3D8F"/><g transform="translate(10 50) scale(.9)">${maskSvg().replace(/<\/?svg[^>]*>/g, '')}</g></svg>`;
}

export const IMPOSTOR: GameDef<IState> = {
  id: 'impostor',
  name: 'El Impostor',
  min: 3,
  max: 6,
  create: (cfg, seed) => create(cfg.seats.length, cfg.quick ? 3 : Number(cfg.variants.rondas ?? 5), Number(cfg.variants.vueltas ?? 1), seed),
  summary,
  thumb,
  view: ImpostorView,
};
