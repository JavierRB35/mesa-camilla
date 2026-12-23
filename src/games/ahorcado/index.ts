/**
 * Ahorcado en la tele: arriba el tema y la palabra con huecos grandes; en medio la figura y lo que
 * acaba de pasar; abajo el abecedario, con las letras usadas apagadas (verdes si estaban, tachadas
 * si no). Con el mando se elige la letra en el abecedario de la tele; con móviles, cada uno la elige
 * en el suyo cuando le toca y el abecedario de la tele solo enseña lo usado.
 */
import type { App } from '../../app';
import { seatName, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { bakeImg } from '../../ui/bake';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { AhorcadoPhoneView, Command, CommandReply } from '../../remote/protocol';
import { frase } from '../../core/relato';
import { h } from '../../ui/dom';
import { GameView, pausedMsg, soleLast, type GameDef, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { figureSvg } from './art';
import { ALPHABET, BONUS, create, guess, leaders, letters, machineGuess, nextWord, shown, VOWELS, type HState, type Length, type Level } from './rules';

const BW = 1100;

const how = (s: HState) =>
  [
    '1. La tele elige una palabra del tema. Cada uno, en su turno, dice una letra.',
    s.mode === 'turnos'
      ? '2. Si está, se descubre y suma un punto por cada vez que sale, y sigues. Si no, se dibuja una parte de la figura y le toca al siguiente.'
      : '2. Jugáis todos contra la figura, por turnos. Si la letra no está, se dibuja una parte.',
    s.mode === 'turnos' ? `3. Las vocales cuestan un punto. Quien descubre la última letra gana la palabra y ${BONUS} puntos más.` : '3. Si descubrís la palabra antes de acabar la figura, la salváis.',
    `4. La figura se completa con ${s.maxMiss} fallos. La Ñ es una letra aparte y las tildes no cuentan.`,
  ].join('\n');

class AhorcadoView extends GameView<HState> implements RemoteGame {
  phones: PhoneTable | null = null;
  flowing = false;
  helped = false;
  lastText = '';
  head: HTMLElement;
  wordBox: HTMLElement;
  figBox: HTMLElement;
  news: HTMLElement;
  abc: HTMLElement;
  figKey = '';

  constructor(app: App, table: SavedTable) {
    super(app, table, 'ahorcado', BW);
    this.head = h('div', { class: 'ah-head' });
    this.wordBox = h('div', { class: 'ah-word' });
    this.figBox = h('div', { class: 'ah-fig' });
    this.news = h('div', { class: 'ah-news' });
    this.abc = h('div', { class: 'ah-abc', 'data-cycle-root': 'grid' });
    this.board.append(h('div', { class: 'ah-board' }, this.head, this.wordBox, h('div', { class: 'ah-mid' }, this.figBox, this.news), this.abc));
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
    if (!/^(Le toca a|Turno de|Cada uno escanea|¡Todos conectados)/.test(text)) this.lastText = text;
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
    return [...super.pauseExtras(), { label: 'Cómo jugar', key: 'como', onClick: () => void this.app.notice('Ahorcado · Cómo jugar', how(this.s), 'Entendido') }];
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

  /** ¿Elige letra con el mando quien tiene el turno? */
  remoteTurn(): boolean {
    const s = this.s;
    return s.phase === 'play' && !this.phones && !this.isMachine(s.turn) && !this.busy;
  }

  // ---------- Dibujo ----------

  render(): void {
    const s = this.s;
    const missed = s.used.filter((l) => !letters(s.word).includes(l));
    this.head.replaceChildren(
      h('span', { class: 'ah-theme' }, `Tema: ${s.themeName}`),
      h('span', { class: 'es-pile' }, `Palabra ${s.round} de ${s.rounds}`),
      h('span', { class: 'es-pile' }, s.mode === 'juntos' ? `Salvadas ${s.wins[0]} · Perdidas ${s.lost}` : `${letters(s.word).length} letras`),
    );
    const view = shown(s);
    const long = s.word.length > 9;
    this.wordBox.className = `ah-word${long ? ' long' : ''}${s.phase !== 'play' ? (s.solvedBy === null ? ' lost' : ' won') : ''}`;
    this.wordBox.replaceChildren(
      ...view.map((ch, i) => {
        const hidden = ch === null;
        const fresh = !hidden && s.phase === 'play' && s.last?.hits && letters(s.word[i]).join('') === s.last.letter;
        return h('span', { class: `ah-tile${hidden ? '' : ' on'}${fresh ? ' new' : ''}`, 'aria-label': hidden ? 'hueco' : ch! }, hidden ? '' : ch!);
      }),
    );
    // La figura solo se redibuja cuando cambia: es un mapa de bits.
    const fk = `${s.misses}/${s.maxMiss}`;
    if (fk !== this.figKey) {
      this.figKey = fk;
      this.figBox.replaceChildren(bakeImg(figureSvg(s.misses, s.maxMiss), 'ah-figimg', `Figura: ${s.misses} de ${s.maxMiss} fallos`));
    }
    this.news.replaceChildren(
      h('div', { class: 'ah-count' }, h('strong', {}, `${s.misses}`), h('span', {}, ` de ${s.maxMiss} fallos`)),
      missed.length ? h('div', { class: 'ah-missed' }, h('span', {}, 'No están:'), ...missed.map((l) => h('b', {}, l))) : h('div', { class: 'ah-missed none' }, 'Ningún fallo todavía'),
      this.lastLine() ?? '',
    );
    const mine = this.remoteTurn();
    this.abc.className = `ah-abc${mine ? ' live' : ''}`;
    this.abc.replaceChildren(
      ...ALPHABET.map((l) => {
        const used = s.used.includes(l);
        const hit = used && letters(s.word).includes(l);
        const cls = `ah-key${used ? (hit ? ' ah-ok' : ' ah-ko') : ''}${VOWELS.has(l) && s.mode === 'turnos' ? ' vowel' : ''}`;
        if (!mine) return h('span', { class: cls }, l);
        return h('button', { class: `${cls} focusable`, type: 'button', disabled: used, 'aria-label': used ? `${l}, ya ha salido` : VOWELS.has(l) && s.mode === 'turnos' ? `${l}, cuesta un punto` : l, onclick: () => void this.doGuess(l) }, l);
      }),
    );
    this.setScores(
      this.cfg.seats.map((_, i) => ({ seat: i, name: this.name(i), score: s.mode === 'juntos' ? '' : String(s.scores[i]) })),
      s.phase === 'play' ? s.turn : -1,
    );
  }

  lastLine(): HTMLElement | null {
    const s = this.s;
    if (s.phase !== 'play') {
      if (s.solvedBy === null) return h('div', { class: 'ah-last bad' }, `¡Ganó la figura! Era ${s.word}.`);
      return h('div', { class: 'ah-last good' }, s.mode === 'juntos' ? '¡Palabra salvada!' : `¡${this.name(s.solvedBy)} la descubre! +${BONUS}`);
    }
    const l = s.last;
    if (!l) return null;
    const who = this.name(l.seat);
    if (!l.hits) return h('div', { class: 'ah-last bad' }, `${who}: la ${l.letter} no está.`);
    const pts = s.mode === 'turnos' ? (l.delta < 0 ? ' (−1 por vocal)' : ` (+${l.delta})`) : '';
    return h('div', { class: 'ah-last good' }, `${who}: ${l.hits === 1 ? 'una' : l.hits} ${l.letter}${pts}`);
  }

  showTurn(): void {
    const s = this.s;
    if (s.phase !== 'play') {
      this.setTurn(null);
      return;
    }
    if (this.phones && !this.isMachine(s.turn)) {
      const st = this.phones.status(s.turn);
      this.setTurn(s.turn, st === 'Con su móvil' ? 'Elige en su móvil' : st);
    } else this.setTurn(s.turn, 'Dice una letra');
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
      if (ok && !this.helped && this.s.round === 1 && !this.s.used.length) {
        this.helped = true;
        await this.app.notice('Ahorcado · Cómo jugar', how(this.s), 'Entendido');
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
      this.standardActions([{ label: 'Siguiente palabra', key: 'sig', primary: true, onClick: () => this.next() }], 'sig');
      return;
    }
    if (this.isMachine(s.turn)) {
      this.machine();
      return;
    }
    this.turnTick(false);
    const who = this.name(s.turn);
    if (this.phones) {
      // El panel conserva la última jugada relatada; el turno ya está en su recuadro y lo dice la voz.
      if (!this.relata() || !s.last) this.say(`Le toca a ${who}.`, 'Elige la letra en tu móvil.', false);
      // Aunque no se escriba nada, los móviles tienen que enterarse de que ya pueden jugar: sin esto,
      // con el relato puesto, el segundo jugador se quedaba con las letras apagadas y la partida se paraba.
      else this.phones.hub.publish();
      this.callTurn(s.turn);
    }
    else this.say(`${who}, di una letra.`, s.mode === 'turnos' ? 'Las vocales cuestan un punto.' : '', false);
    this.standardActions([]);
    if (!this.phones) {
      const b = this.abc.querySelector<HTMLElement>('button:not([disabled])');
      setTimeout(() => b?.isConnected && b.focus({ preventScroll: true }), 30);
    }
  }

  async doGuess(letter: string): Promise<void> {
    if (this.busy) return;
    const seat = this.s.turn;
    const r = guess(this.s, seat, letter);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    this.busy = true;
    this.standardActions([]);
    this.commit(r);
    const l = r.last!;
    const ended = r.phase !== 'play';
    if (ended) this.sfx(r.solvedBy === null ? 'nope' : 'applause');
    else this.sfx(l.hits ? 'chalk' : 'clonc');
    this.render();
    this.tell(r, seat);
    // Sin reloj: una pausa breve para que se vea, y algo más al acabar la palabra (como mucho 1,5 s).
    await this.wait(this.dur(ended ? 1500 : 700) || 150);
    this.busy = false;
    if (this.alive) void this.flow();
  }

  /**
   * Cuenta la jugada. Con móviles y relato, con las frases del narrador: la letra, si está, y lo que
   * importa de cómo queda la palabra (último fallo, pocas letras, quién pasa a mandar). La palabra
   * solo se nombra cuando ha terminado.
   */
  tell(r: HState, seat: number): void {
    const l = r.last!;
    const who = this.name(seat);
    const d = { jugador: who, letra: l.letter };
    const ended = r.phase !== 'play';
    if (ended) {
      const lost = r.solvedBy === null;
      const told =
        this.relata() &&
        this.cuenta(
          [
            !lost && r.mode === 'turnos' ? `¡${who} la descubre!` : null,
            this.momento(lost ? 'ahorcado.sinResolver' : 'ahorcado.adivinada', { palabra: r.word }),
            !lost && r.mode === 'turnos' ? `${BONUS} puntos más.` : null,
            r.mode === 'turnos' ? this.tabla(r.scores) : null,
          ],
          true,
        );
      if (told) return;
      if (lost) this.say(`¡Ganó la figura! La palabra era ${r.word}.`, '');
      else this.say(r.mode === 'juntos' ? `¡Salvada! Era ${r.word}.` : `¡${who} descubre ${r.word}!`, r.mode === 'turnos' ? `${BONUS} puntos más.` : '');
      return;
    }
    const streak = this.racha(seat, !!l.hits);
    if (l.hits) {
      const left = new Set(letters(r.word).filter((x) => !r.used.includes(x))).size;
      const few = left <= 2 && !this.fewTold;
      if (few) this.fewTold = true;
      if (this.cuenta([this.jugada(l.hits > 1 ? 'ahorcado.varias' : 'ahorcado.esta', d), l.hits > 1 ? `Salen ${l.hits}.` : null, few ? frase('ahorcado.pocas', {}, 'frecuente', true) : null, streak])) return;
      this.say(`${who} dice la ${l.letter}: ${l.hits === 1 ? 'sale una' : `salen ${l.hits}`}.`, '', false);
      return;
    }
    const lastOne = r.misses === r.maxMiss - 1;
    if (this.cuenta([this.jugada('ahorcado.noEsta', d), lastOne ? frase('ahorcado.ultimoFallo', {}, 'gracia', true) : r.misses === 1 ? 'Primer fallo.' : null, streak])) return;
    this.say(`${who} dice la ${l.letter}: no está.`, '', false);
  }
  /** «Quedan pocas letras» se dice una vez por palabra. */
  fewTold = false;

  machine(): void {
    const seat = this.s.turn;
    const lvl = (this.seat(seat).level ?? 'tertulia') as Level;
    this.standardActions([]);
    this.later(this.thinkTime(), () => {
      const s = this.s;
      if (s.turn !== seat || s.phase !== 'play') return;
      void this.doGuess(machineGuess(s, seat, lvl, Math.random));
    });
  }

  next(): void {
    if (this.busy) return;
    const r = nextWord(this.s);
    if (typeof r === 'string') return;
    this.sfx('paper');
    this.commit(r);
    this.fewTold = false;
    this.cuenta([`Palabra ${r.round} de ${r.rounds}. Tema: ${r.themeName}. ${letters(r.word).length} letras.`]);
    void this.flow();
  }

  async end(): Promise<void> {
    const s = this.s;
    this.busy = true;
    this.standardActions([]);
    this.phones?.hub.publish();
    await this.wait(this.dur(1500) || 300);
    if (s.mode === 'juntos') {
      const all = this.cfg.seats.map((_, i) => i);
      await this.finish({
        winner: s.wins[0] > s.lost ? 'Todos a una' : 'La figura',
        identity: -1,
        motto: s.wins[0] > s.lost ? 'Con todas las letras' : 'Otra vez será',
        facts: [`Salvasteis ${s.wins[0]} de ${s.rounds} palabras.`, s.lost ? `La figura ganó ${s.lost}.` : '¡Ninguna para la figura!'],
        winners: s.wins[0] > s.lost ? all : [],
      });
      return;
    }
    const top = leaders(s);
    const winner = top.map((i) => this.name(i)).join(' y ');
    const best = s.wins.indexOf(Math.max(...s.wins));
    await this.finish({
      winner,
      identity: top.length > 1 ? -1 : this.seat(top[0]).identity,
      motto: 'Con todas las letras',
      facts: [
        this.cfg.seats.map((_, i) => i).sort((a, b) => s.scores[b] - s.scores[a]).map((i) => `${this.name(i)} ${s.scores[i]}`).join(' · '),
        s.wins[best] ? `Más palabras descubiertas: ${this.name(best)} (${s.wins[best]}).` : 'Ninguna palabra descubierta.',
        `La figura ganó ${s.lost} de ${s.rounds}.`,
      ],
      winners: top,
      last: soleLast(s.scores),
    });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones?.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    const s = this.s;
    if (s.phase !== 'play') return { ok: false, msg: 'La palabra ha terminado: mira la tele.' };
    if (s.turn !== seat) return { ok: false, msg: `Ahora le toca a ${this.name(s.turn)}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la tele aún está moviendo.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
    if (cmd.t === 'letra') {
      const l = String(cmd.l ?? '');
      const r = guess(s, seat, l);
      if (typeof r === 'string') return { ok: false, msg: r };
      void this.doGuess(l);
      return { ok: true };
    }
    return { ok: false };
  }

  viewFor(seat: number): AhorcadoPhoneView {
    const s = this.s;
    const mine = s.phase === 'play' && s.turn === seat;
    return {
      game: 'ahorcado',
      key: this.key(),
      phase: s.phase,
      mode: s.mode,
      myTurn: mine && !this.busy && !this.flowing,
      turnName: this.name(s.turn),
      shown: shown(s),
      themeName: s.themeName,
      used: s.used,
      hits: s.used.filter((l) => letters(s.word).includes(l)),
      misses: s.misses,
      maxMiss: s.maxMiss,
      score: s.scores[seat] ?? 0,
      round: s.round,
      rounds: s.rounds,
      last: this.lastText,
      result: s.phase === 'play' ? '' : s.solvedBy === null ? `Ganó la figura: era ${s.word}.` : s.mode === 'juntos' ? `¡Salvada! Era ${s.word}.` : `${this.name(s.solvedBy)} descubre ${s.word}.`,
    };
  }

  destroy(): void {
    super.destroy();
    this.phones?.destroy();
  }
}

function summary(cfg: TableConfig, s: HState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  if (s.mode === 'juntos') return { line: `Salvadas ${s.wins[0]}, perdidas ${s.lost}`, leader: null, facts: [`Palabra ${s.round} de ${s.rounds}`, 'Todos a una'] };
  const top = leaders(s);
  return {
    line: cfg.seats.map((_, i) => `${name(i)} ${s.scores[i]}`).join(', '),
    leader: top.length === 1 && s.scores[top[0]] !== 0 ? `Va ganando ${name(top[0])}` : null,
    facts: [`Palabra ${s.round} de ${s.rounds}`, s.themeName],
  };
}

function thumb(): string {
  const fig = figureSvg(4, 6, '#FFF5D9').replace(/<\/?svg[^>]*>/g, '');
  const tiles = ['O', '', 'A']
    .map((c, i) => `<rect x="126" y="${36 + i * 46}" width="50" height="40" rx="6" fill="#FFF5D9"/><text x="151" y="${66 + i * 46}">${c}</text>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#3D6B8C"/><g transform="translate(14 22) scale(.62)">${fig}</g><g font-family="Georgia,serif" font-weight="700" font-size="30" fill="#2B211B" text-anchor="middle">${tiles}</g></svg>`;
}

export const AHORCADO: GameDef<HState> = {
  id: 'ahorcado',
  name: 'Ahorcado',
  min: 1,
  max: 6,
  create: (cfg, seed) =>
    create(
      cfg.seats.length,
      {
        mode: cfg.variants.modo === 'juntos' ? 'juntos' : 'turnos',
        maxMiss: Number(cfg.variants.fallos ?? 8) || 8,
        theme: cfg.variants.tema ?? 'variado',
        length: (cfg.variants.largo ?? 'todas') as Length,
        rounds: cfg.quick ? 3 : Number(cfg.variants.palabras ?? 5) || 5,
      },
      seed,
    ),
  summary,
  thumb,
  view: AhorcadoView,
};
