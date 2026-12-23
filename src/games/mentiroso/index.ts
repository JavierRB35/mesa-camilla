/**
 * El Mentiroso en la tele: la mesa y el árbitro. La tele enseña el anuncio, los dados que están a
 * la vista, el cubilete con los que quedan dentro y las letras de cada uno. Las caras tapadas
 * nunca salen en la tele: solo las ve en su móvil quien ha mirado. Se juega siempre con móviles.
 */
import type { App } from '../../app';
import { IDENTITIES, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, MentirosoPhoneView } from '../../remote/protocol';
import { h } from '../../ui/dom';
import { GameView, type GameDef, pausedMsg, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { cupSvg, pokerDie } from './art';
import { challenge, claimText, confirm, correct, create, expose, hide, hiddenCount, isMax, look, MAX_LETTERS, nextRound, propose, roll, rollAll, verdict, word, type MState, type Result } from './rules';

const BW = 1100;
const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const BLUFF = ['¡Qué bien sonaba mientras estaba tapado!', 'Ese farol tenía las patas muy cortas.', 'A la próxima, con más cara.'];
const TRUE = ['Esta vez era verdad.', 'Quien dice la verdad, duerme tranquilo.', 'Hay que fiarse más de la gente.'];
const HOW = [
  '1. Antes de mirar, acusa o acepta. También puedes pasar a ciegas.',
  '2. Si miras, aceptas. Puedes tirar cada dado una vez y dejar de uno a cinco dentro.',
  '3. Di en voz alta una jugada superior. Márcala en el móvil, comprueba la tele y confirma. Puedes mentir.',
  '4. Al destapar cuenta la jugada exacta. Si era cierta, la letra es para quien acusó; si no, para quien habló.',
  '5. Pierde quien complete MENTIROSO.',
].join('\n');

class MentirosoView extends GameView<MState> implements RemoteGame {
  phones: PhoneTable;
  flowing = false;
  lastText = '';
  helped = false;
  claimBox: HTMLElement;
  table_: HTMLElement;
  statusBox: HTMLElement;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'mentiroso', BW);
    this.claimBox = h('div', { class: 'ment-claim paper' });
    this.table_ = h('div', { class: 'ment-felt' });
    this.statusBox = h('div', { class: 'ment-status' });
    this.board.append(h('div', { class: 'ment-board' }, this.claimBox, this.table_, this.statusBox));
    this.phones = new PhoneTable(this);
    this.render();
  }

  get s(): MState {
    return this.state;
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (this.alive && !this.busy) this.showTurn();
  }

  commit(state: MState): void {
    super.commit(state);
    this.phones?.hub.publish();
  }

  say(text: string, saying = '', voice: Voz = true): void {
    super.say(text, saying, voice);
    if (!/^(Le toca a|Cada uno escanea)/.test(text)) this.lastText = saying ? `${text} «${saying}»` : text;
    this.phones?.hub.publish();
  }

  cancelSelection(): boolean {
    return false;
  }

  pauseExtras(): PanelButton[] {
    return [{ label: 'Cómo jugar', key: 'como', onClick: () => void this.app.notice('El Mentiroso · Cómo jugar', HOW, 'Entendido') }];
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
    const nm = (i: number) => this.name(i);
    // Anuncio: el confirmado, o el que se está enseñando para comprobar.
    if (s.proposal) {
      this.claimBox.className = 'ment-claim paper pending';
      this.claimBox.replaceChildren(h('div', { class: 'who' }, `${nm(s.turn)} propone${s.proposal.blind ? ' (sin mirar)' : ''}`), h('div', { class: 'what' }, claimText(s.proposal.claim)), h('div', { class: 'hint' }, '¿Es lo que ha dicho? Si no, que lo corrija en su móvil.'));
    } else if (s.claim && s.claimer !== null && s.phase !== 'open') {
      this.claimBox.className = 'ment-claim paper';
      this.claimBox.replaceChildren(h('div', { class: 'who' }, `${nm(s.claimer)} dijo`), h('div', { class: 'what' }, claimText(s.claim)));
    } else {
      this.claimBox.className = 'ment-claim paper';
      this.claimBox.replaceChildren(h('div', { class: 'who' }, `Ronda ${s.round}`), h('div', { class: 'what' }, `Abre ${nm(s.turn)}`));
    }
    // Tapete: dados a la vista y el cubilete con los de dentro; al destapar, los cinco.
    const reveal = s.phase === 'reveal' || s.phase === 'over';
    const dice = s.dice.map((d, i) => ({ d, i }));
    const shown = reveal ? dice : dice.filter((x) => x.d.visible);
    const left = shown.slice(0, Math.ceil(shown.length / 2));
    const right = shown.slice(left.length);
    const dieEl = (x: { d: { face: number }; i: number }) => h('span', { class: 'ment-die', 'data-i': String(x.i), html: pokerDie(x.d.face), 'aria-label': `Dado a la vista` });
    const hidden = hiddenCount(s);
    const cup = reveal || (s.phase === 'open' && !s.dice.some((d) => d.rolled)) ? null : h('span', { class: 'ment-cup', html: cupSvg() });
    if (reveal) this.table_.replaceChildren(h('div', { class: 'ment-row reveal' }, ...shown.map(dieEl)));
    else if (!cup) this.table_.replaceChildren(h('div', { class: 'ment-row' }, h('span', { class: 'ment-cup', html: cupSvg() })));
    else this.table_.replaceChildren(h('div', { class: 'ment-row' }, ...left.map(dieEl), cup, ...right.map(dieEl)));
    // Debajo: cuántos quedan dentro, o el veredicto.
    if (reveal && s.reveal) {
      const v = verdict(s.reveal, nm);
      this.statusBox.replaceChildren(h('div', {}, `${v.said} ${v.found}`), h('strong', {}, v.outcome));
    } else if (s.phase === 'open') this.statusBox.replaceChildren(h('div', {}, `${nm(s.turn)} tira los cinco dentro.`));
    else this.statusBox.replaceChildren(h('div', {}, hidden === 5 ? 'Cinco dentro.' : `${['', 'Uno', 'Dos', 'Tres', 'Cuatro'][hidden]} dentro, ${5 - hidden} a la vista.`));
    // Panel: letras de cada uno.
    this.setScores(
      this.cfg.seats.map((_, i) => ({ seat: i, name: nm(i), score: s.letters[i] ? word(s.letters[i]) : '—' })),
      s.phase === 'reveal' || s.phase === 'over' ? -1 : s.turn,
    );
  }

  showTurn(): void {
    const s = this.s;
    if (s.phase === 'reveal' || s.phase === 'over') {
      this.setTurn(null);
      return;
    }
    const st = this.phones.status(s.turn);
    this.setTurn(s.turn, st === 'Con su móvil' ? (s.phase === 'receive' ? 'Recibe el cubilete' : s.phase === 'open' ? 'Abre la ronda' : 'Mira sus dados') : st);
  }

  turnText(): string {
    const s = this.s;
    const who = this.name(s.turn);
    if (s.phase === 'open') return `${who}, abres tú: tira los cinco dentro desde el móvil.`;
    if (s.phase === 'receive' && s.claim && s.claimer !== null) return `${who}, te toca. ${this.name(s.claimer)} ha dicho ${claimText(s.claim).toLowerCase()}.`;
    return `Le toca a ${who}.`;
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
      if (ok && !this.helped && this.s.rev === 0) {
        this.helped = true;
        await this.app.notice('El Mentiroso · Cómo jugar', HOW, 'Entendido');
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
    if (this.s.phase === 'over') {
      void this.end();
      return;
    }
    this.showTurn();
    if (this.s.phase === 'reveal') {
      this.betweenRounds();
      return;
    }
    this.say(this.turnText(), '', false);
    this.standardActions([]);
  }

  betweenRounds(): void {
    this.standardActions([{ label: 'Siguiente ronda', key: 'sig', primary: true, onClick: () => this.next() }], 'sig');
  }

  next(): void {
    const r = nextRound(this.s);
    if (typeof r === 'string' || this.busy) return;
    this.commit(r);
    this.render();
    this.showTurn();
    this.sfx('shuffle');
    // Al abrir ronda, justo después de una acusación resuelta, el aviso espera: dicho al momento
    // cortaba «Era mentira. La letra es para…», que es lo que más importa oír.
    this.say(this.turnText(), '', this.s.phase === 'open' && this.relata() ? 'jugada' : true);
    this.standardActions([]);
  }

  async end(): Promise<void> {
    const s = this.s;
    const loser = s.loser ?? 0;
    this.busy = true;
    this.say(`${this.name(loser)} ha completado MENTIROSO.`, '¿Otra partida?');
    this.phones.hub.publish();
    await this.wait(this.dur(2500) || 600);
    const winners = this.cfg.seats.map((_, i) => i).filter((i) => i !== loser);
    const best = (arr: number[]) => {
      const m = Math.max(...arr);
      return m > 0 ? arr.indexOf(m) : -1;
    };
    const facts = [`${this.name(loser)} completó MENTIROSO en ${s.round} rondas.`];
    const b = best(s.stats.bluffs);
    if (b >= 0) facts.push(`Mejor farol: ${this.name(b)}.`);
    const d = best(s.stats.detective);
    if (d >= 0) facts.push(`Detective de la mesa: ${this.name(d)}.`);
    const bl = best(s.stats.blind);
    if (bl >= 0) facts.push(`A ciegas: ${this.name(bl)}.`);
    await this.finish({ winner: winners.map((i) => this.name(i)).join(' y '), identity: winners.length === 1 ? this.seat(winners[0]).identity : -1, motto: 'Se salvan de la palabra', facts, winners });
  }

  // ---------- Órdenes de los móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    const s = this.s;
    if (this.phones.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    if (s.phase === 'over') return { ok: false, msg: 'La partida ha terminado.' };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento…' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya no vale: mira la mesa.' };
    if (cmd.t === 'next') {
      if (s.phase !== 'reveal') return { ok: false, msg: 'La ronda aún no ha terminado.' };
      this.next();
      return { ok: true };
    }
    if (s.turn !== seat) return { ok: false, msg: `Ahora le toca a ${this.name(s.turn)}.` };
    let r: Result;
    switch (cmd.t) {
      case 'rollAll':
        r = rollAll(s);
        break;
      case 'look':
        r = look(s);
        break;
      case 'challenge':
        r = challenge(s);
        break;
      case 'expose':
        r = expose(s, cmd.ids);
        break;
      case 'hide':
        r = hide(s, cmd.ids);
        break;
      case 'rollIn':
      case 'rollOut':
        r = roll(s, cmd.ids, cmd.t === 'rollIn');
        break;
      case 'propose':
        r = propose(s, cmd.claim, cmd.blind === true);
        break;
      case 'correct':
        r = correct(s);
        break;
      case 'confirm':
        r = confirm(s);
        break;
      default:
        r = 'Orden desconocida.';
    }
    if (typeof r === 'string') return { ok: false, msg: r };
    void this.apply(cmd.t, s, r);
    return { ok: true };
  }

  /** Guarda el estado nuevo y lo cuenta en la tele, con su pequeño movimiento. */
  async apply(t: string, before: MState, s: MState): Promise<void> {
    this.busy = true;
    this.commit(s);
    const who = this.name(before.turn);
    try {
      if (t === 'challenge' || ((s.phase === 'reveal' || s.phase === 'over') && before.phase !== 'reveal')) {
        await this.lift(t === 'challenge' ? `¡${who} dice que es mentira!` : `${who} dice repóquer de ases. Vamos a verlo.`);
        return;
      }
      this.render();
      this.showTurn();
      switch (t) {
        case 'rollAll':
          this.sfx('dice');
          await this.shake();
          this.say(before.phase === 'open' ? `${who} tira los cinco dentro.` : `${who} vuelve a tirar los cinco dentro.`, '', 'jugada');
          break;
        case 'look':
          this.sfx('slide');
          this.say(`${who} mira los dados: se lo cree.`, '', 'jugada');
          break;
        case 'expose':
        case 'hide':
          this.sfx('slide');
          this.say(t === 'expose' ? `${who} saca dados a la vista.` : `${who} vuelve a guardar dados.`, '', 'jugada');
          break;
        case 'rollIn':
          this.sfx('dice');
          await this.shake();
          this.say(`${who} tira dentro del cubilete.`, '', 'jugada');
          break;
        case 'rollOut':
          this.sfx('dice');
          this.say(`${who} tira a la vista.`, '', 'jugada');
          break;
        case 'propose':
          this.sfx('paper');
          this.say(`${who} propone: ${claimText(s.proposal!.claim).toLowerCase()}.`, '¿Es lo que ha dicho?', false);
          break;
        case 'correct':
          this.say(`${who} corrige su anuncio.`, '', false);
          break;
        case 'confirm':
          this.sfx('swish');
          await this.nudge();
          this.say(this.turnText(), before.proposal?.blind ? '¡Y sin levantar el cubilete!' : '');
          break;
      }
    } finally {
      this.busy = false;
      this.phones.hub.publish();
    }
  }

  cupEl(): HTMLElement | null {
    return this.table_.querySelector<HTMLElement>('.ment-cup');
  }

  async shake(): Promise<void> {
    const c = this.cupEl();
    if (!c || !this.dur(320)) return;
    await c.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(0)' }], { duration: this.dur(320) }).finished.catch(() => undefined);
  }

  async nudge(): Promise<void> {
    const c = this.cupEl();
    if (!c || !this.dur(300)) return;
    await c.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(18px)' }, { transform: 'translateX(0)' }], { duration: this.dur(300) }).finished.catch(() => undefined);
  }

  /** Levantar el cubilete: silencio corto, el cubilete sube y se va, y aparecen los cinco. */
  async lift(text: string): Promise<void> {
    this.say(text, '', true);
    const c = this.cupEl();
    if (c && this.dur(450)) {
      await this.wait(this.dur(180));
      this.sfx('swish');
      await c.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-52px)', opacity: 0 }], { duration: this.dur(300), fill: 'forwards' }).finished.catch(() => undefined);
    }
    this.render();
    this.sfx('clac');
    const r = this.s.reveal!;
    // El valor que falla queda señalado; el resto, quieto.
    if (this.dur(260)) await this.wait(this.dur(500));
    const v = verdict(r, (i) => this.name(i));
    this.sfx('stamp');
    // La acusación ya está resuelta y los dados a la vista: solo ahora se dice quién mentía.
    const quip = this.relata() && r.accuser !== null ? this.momento(r.truth ? 'mentiroso.verdad' : 'mentiroso.pillado', { jugador: this.name(r.accuser), rival: this.name(r.claimer) }) : null;
    this.say(`${v.found} ${v.outcome}`, quip ? quip.texto : r.truth ? pick(TRUE) : pick(BLUFF));
    this.setTurn(r.loser, `Lleva ${word(this.s.letters[r.loser])}`, `Letra para ${this.name(r.loser)}`);
    if (this.s.phase === 'over') {
      this.busy = false;
      void this.end();
      return;
    }
    this.betweenRounds();
  }

  viewFor(seat: number): MentirosoPhoneView {
    const s = this.s;
    const nm = (i: number) => this.name(i);
    const reveal = s.phase === 'reveal' || s.phase === 'over';
    const mine = s.turn === seat;
    // Solo quien ha mirado (o ha tirado) ve las caras de dentro.
    const sees = reveal || (mine && s.phase === 'accepted');
    const v = s.reveal ? verdict(s.reveal, nm) : null;
    return {
      game: 'mentiroso',
      key: this.key(),
      phase: s.phase,
      myTurn: mine && !reveal && !this.busy,
      turnName: nm(s.turn),
      dice: s.dice.map((d) => ({ face: d.visible || sees ? d.face : null, visible: d.visible, rolled: d.rolled })),
      claim: s.claim ? { ...s.claim } : null,
      claimText: s.claim ? claimText(s.claim) : '',
      claimerName: s.claimer !== null ? nm(s.claimer) : '',
      proposal: mine && s.proposal ? { text: claimText(s.proposal.claim), blind: s.proposal.blind, max: isMax(s.proposal.claim) } : null,
      blind: s.via === 'blind',
      locked: s.locked,
      canRollAll: s.phase === 'open' || (s.phase === 'accepted' && !s.locked && s.dice.every((d) => !d.rolled)),
      players: this.cfg.seats.map((x, i) => ({ name: nm(i), color: IDENTITIES[x.identity].color, letters: word(s.letters[i]), me: i === seat, turn: i === s.turn && !reveal })),
      reveal: s.reveal && reveal ? { faces: [...s.reveal.faces], said: v!.said, found: v!.found, outcome: v!.outcome, mine: s.reveal.loser === seat } : null,
      opensNext: s.phase === 'reveal' && s.reveal?.loser === seat,
      last: this.lastText,
      result: s.phase === 'over' && s.loser !== null ? `${nm(s.loser)} ha completado MENTIROSO.` : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones.destroy();
  }
}

function summary(cfg: TableConfig, s: MState): Summary {
  const names = cfg.seats.map((x, i) => x.name.trim() || `Jugador ${i + 1}`);
  const worst = s.letters.indexOf(Math.max(...s.letters));
  return {
    line: names.map((n, i) => `${n} ${word(s.letters[i]) || '—'}`).join(', '),
    leader: Math.max(...s.letters) > 0 ? `Cerca de perder: ${names[worst]}` : null,
    facts: [`Ronda ${s.round}`, `Pierde quien llegue a ${MAX_LETTERS} letras`],
  };
}

function thumb(_cfg: TableConfig, _s: MState): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#104339"/><g transform="translate(60 30) scale(.4)">${cupSvg().replace(/<\/?svg[^>]*>/g, '')}</g><g transform="translate(20 120) scale(.6)">${pokerDie(4).replace(/<\/?svg[^>]*>/g, '')}</g><g transform="translate(120 120) scale(.6)">${pokerDie(4).replace(/<\/?svg[^>]*>/g, '')}</g></svg>`;
}

export const MENTIROSO: GameDef<MState> = {
  id: 'mentiroso',
  name: 'El Mentiroso',
  min: 2,
  max: 6,
  create: (cfg, seed) => create(cfg.seats.length, seed),
  summary,
  thumb,
  view: MentirosoView,
};

