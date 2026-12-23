/**
 * Juegos nuevos de «Todos a una» en la tele (hoja de ruta 9.5). Arriba lo que se busca («Suman
 * 20»), debajo el tablero de fichas. Con mando: por turnos, OK en una ficha y OK en su compañera
 * (o clic y clic); si no es, pasa el turno. Con móviles: todos a la vez y quien toca primero se la
 * lleva. La primera ficha de cada uno es privada y no reserva nada; si otro se adelanta, «¡Se te
 * han adelantado!» y se sigue sin espera.
 */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, TodosPhoneView } from '../../remote/protocol';
import { h } from '../../ui/dom';
import { stars } from '../../ui/fx';
import { tokenSvg } from '../../ui/shapes';
import { GameView, type GameDef, pausedMsg, type Voz } from '../base';
import { gameGuide } from '../guide';
import type { Summary, TableConfig } from '../types';
import { cuentaBoard, targetOf } from './cuenta';
import { dibujo, dibujoSvg } from './dibujos';
import { copies, ovejaBoard } from './oveja';
import { entendedorBoard, REFRANES, whole } from './refranes';
import { letterOf, nameOf, sceneOf, veoBoard } from './veo';
import { askOf, fichaHtml, INKS, parse, sampleHtml, SHAPES, tintaBoard, whatIs, wordOf } from './tinta';
import { filaOf, intrusoBoard, POR_QUE } from './intruso';
import { cambioBoard, LOOK_GOAL, sayChange } from './cambio';
import { stageScene } from '../sopa/escenas';
import { MOTTOS, claim, create, deal, doneCells, markReady, startSearch, gameOver, GOLD, leaders, machinePace, machineTry, passTurn, remaining, roundDone, type Generator, type Level, type TodosKind, type TState } from './rules';

const BW = 1100;
const BH = 972;
const BX = 96;
const BY = 54;
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

/** Lo propio de cada juego: su generador y cómo se dice un acierto o un fallo. */
interface KindSpec {
  gen: Generator;
  /** Texto de una pieza encontrada («7 y 13»). */
  label(s: TState, cells: number[]): string;
  /** Por qué no vale lo tocado. */
  miss(s: TState, cells: number[]): string;
  /** Qué hacer, con mando o con móvil. */
  how(s: TState, phone: boolean): string;
  /** Tras el primer toque con mando: «7… ¿y con cuál?». */
  first(tile: string): string;
  /** Para volver a empezar la jugada. */
  again: string;
  /** Mientras piensa la máquina. */
  thinking: string;
  /** Lo que se oye al acertar. */
  cheers: string[];
  motto: string;
  tie: string;
  /** Fichas con dibujo en vez de texto. */
  art?: boolean;
  /** Fichas con frases: anchas, en columnas. */
  words?: boolean;
  /** Cómo se llama la pieza de oro. */
  gold?: string;
  /** Cada pieza es una sola ficha: se toca y ya está. */
  single?: boolean;
  /** Las fichas van en los estantes de un escenario (los de la Sopa). */
  scene?: boolean;
  /** Fichas apaisadas, con su propio HTML (Al pie de la letra). */
  html?: (t: string) => string;
  /** Quien acierta se marca solo con su insignia, sin su color (para no confundirlo con tintas). */
  badge?: boolean;
  /** Cada fila es una pregunta (El intruso): resuelta la fila, se apaga entera. */
  rows?: boolean;
  /** Al tocar lo que ya es de otro, con mando. */
  taken?: (who: string) => string;
  /** Hay una fase de mirar, sin reloj, antes de buscar (¿Qué ha cambiado?). */
  look?: boolean;
}

/** Los cuatro dibujos de la fila de esa casilla (El intruso). */
const rowOf = (s: TState, cell: number) => s.tiles.slice(Math.floor(cell / s.cols) * s.cols, Math.floor(cell / s.cols) * s.cols + s.cols);

const isStart = (t: string) => REFRANES.some((r) => r.a === t);

const KINDS: Record<TodosKind, KindSpec> = {
  cuenta: {
    gen: cuentaBoard,
    label: (s, cells) => cells.map((c) => s.tiles[c]).join(' y '),
    miss: (s, cells) => {
      const [a, b] = cells.map((c) => Number(s.tiles[c]));
      return cells.length === 2 && cells[0] !== cells[1] ? `${a} y ${b} suman ${a + b}, no ${targetOf(s.goal)}.` : 'Toca dos números distintos.';
    },
    how: (s, phone) => `${phone ? 'Toca' : 'OK en'} dos números que juntos ${s.goal.toLowerCase().replace('suman', 'sumen')}.`,
    first: (t) => `${t}… ¿y con cuál? Atrás para cambiarlo.`,
    again: 'Elige otra vez el primer número.',
    thinking: 'hace cuentas…',
    cheers: ['¡Bien sumado!', '¡Cuentas claras!', '¡Qué rapidez!', '¡De cabeza!'],
    motto: MOTTOS.cuenta,
    tie: 'Empate a cuentas',
  },
  oveja: {
    gen: ovejaBoard,
    art: true,
    label: (s, cells) => `pareja de ${s.tiles[cells[0]].toLowerCase()}`,
    miss: (s, cells) => {
      if (cells.length !== 2 || cells[0] === cells[1]) return 'Toca dos dibujos distintos.';
      const [a, b] = cells.map((c) => s.tiles[c]);
      const alone = [a, b].find((t) => copies(s.tiles, t) === 1);
      return alone ? `Ese dibujo va suelto: ${alone.toLowerCase()} no tiene pareja.` : `${a} y ${b.toLowerCase()} no son iguales.`;
    },
    how: (_s, phone) => `${phone ? 'Toca' : 'OK en'} los dos dibujos iguales. Ojo, que hay alguno suelto.`,
    first: (t) => `${t}… ¿y su pareja? Atrás para cambiarlo.`,
    again: 'Elige otra vez el primer dibujo.',
    thinking: 'mira con lupa…',
    cheers: ['¡Cada oveja con su pareja!', '¡Qué vista!', '¡Bien visto!', '¡Al vuelo!'],
    motto: MOTTOS.oveja,
    tie: 'Empate a vista de pájaro',
  },
  entendedor: {
    gen: entendedorBoard,
    words: true,
    gold: 'el refrán de oro',
    label: (s, cells) => `«${whole(s.tiles[cells.find((c) => c % 2 === 0) ?? cells[0]])}»`,
    miss: (s, cells) => {
      if (cells.length !== 2 || cells[0] % 2 === cells[1] % 2) return 'Une un principio (izquierda) con un final (derecha).';
      const [a, b] = [...cells].sort((x, y) => (x % 2) - (y % 2)).map((c) => s.tiles[c]);
      return `«${a}, ${b}»: así no dice el refrán.`;
    },
    how: (_s, phone) => `${phone ? 'Toca' : 'OK en'} un principio y luego su final.`,
    first: (t) => (isStart(t) ? `«${t}…» ¿y cómo acaba? Atrás para cambiarlo.` : `«…${t}» ¿y cómo empieza? Atrás para cambiarlo.`),
    again: 'Elige otra vez por dónde empezar.',
    thinking: 'hace memoria…',
    cheers: ['¡Sabiduría popular!', '¡Eso decía mi abuela!', '¡Bien dicho!', '¡Como dice el refrán!'],
    motto: MOTTOS.entendedor,
    tie: 'Empate de refranero',
  },
  veo: {
    gen: veoBoard,
    art: true,
    single: true,
    scene: true,
    gold: 'la cosa de oro',
    label: (s, cells) => `${s.tiles[cells[0]]}, con la ${letterOf(s.goal)}`,
    miss: (s, cells) => {
      const names = nameOf(s.tiles[cells[0]] ?? '');
      return `${names.join(' o ')} no empieza por la ${letterOf(s.goal)}.`;
    },
    how: (s, phone) => `${phone ? 'Toca' : 'OK en'} las cosas que empiezan por la ${letterOf(s.goal)}.`,
    first: (t) => t,
    again: 'Elige otra cosa.',
    thinking: 'echa un vistazo…',
    cheers: ['¡Veo, veo!', '¡Bien visto!', '¡Ahí estaba!', '¡Qué buena vista!'],
    motto: MOTTOS.veo,
    tie: 'Empate a la vista',
  },
  cambio: {
    gen: cambioBoard,
    art: true,
    single: true,
    scene: true,
    look: true,
    gold: 'el cambio de oro',
    label: (s, cells) => sayChange(s.before?.[cells[0]] ?? '', s.tiles[cells[0]] ?? ''),
    miss: (s, cells) => (s.tiles[cells[0]] ? `${s.tiles[cells[0]]} no ha cambiado.` : 'Ese hueco ya estaba vacío.'),
    how: (s, phone) => `${phone ? 'Toca' : 'OK en'} lo que ha cambiado: ${s.pieces.length === 1 ? 'hay un cambio' : `hay ${s.pieces.length} cambios`}.`,
    first: (t) => t,
    again: 'Elige otra cosa.',
    thinking: 'repasa la estantería…',
    cheers: ['¡Eso ha cambiado!', '¡Qué memoria!', '¡Bien visto!', '¡Pillado!'],
    motto: MOTTOS.cambio,
    tie: 'Empate de memoria',
    taken: (who) => `Ese cambio ya lo ha encontrado ${who}.`,
  },
  intruso: {
    gen: intrusoBoard,
    art: true,
    single: true,
    rows: true,
    gold: 'el intruso de oro',
    label: (s, cells) => {
      const f = filaOf(rowOf(s, cells[0]));
      return `${s.tiles[cells[0]]}. Los demás ${f ? POR_QUE[f.tema] : 'van juntos'}`;
    },
    miss: (s, cells) => `${s.tiles[cells[0]] ?? 'Ese'} no sobra en su fila.`,
    how: (_s, phone) => `${phone ? 'Toca' : 'OK en'} el dibujo que sobra en cada fila.`,
    first: (t) => t,
    again: 'Elige otro dibujo.',
    thinking: 'compara los dibujos…',
    cheers: ['¡Pillado!', '¡Ese sobraba!', '¡Bien visto!', '¡Fuera de la fila!'],
    motto: MOTTOS.intruso,
    tie: 'Empate de detectives',
    taken: (who) => `Esa fila ya la ha resuelto ${who}.`,
  },
  tinta: {
    gen: tintaBoard,
    single: true,
    badge: true,
    html: fichaHtml,
    gold: 'la ficha de oro',
    label: (s, cells) => {
      const f = parse(s.tiles[cells[0]]);
      return `«${wordOf(f)}» ${whatIs(f)}`;
    },
    miss: (s, cells) => {
      const f = parse(s.tiles[cells[0]] ?? 'c|rojo|rojo');
      return `Dice «${wordOf(f)}», pero está ${whatIs(f)}.`;
    },
    how: (s, phone) => `${phone ? 'Toca' : 'OK en'} ${askOf(s.goal)}, digan lo que digan.`,
    first: (t) => t,
    again: 'Elige otra ficha.',
    thinking: 'lee despacio…',
    cheers: ['¡Al pie de la letra!', '¡No te ha engañado!', '¡Buen ojo!', '¡Eso es!'],
    motto: MOTTOS.tinta,
    tie: 'Empate sin trampas',
  },
};

/** Lo de dentro de una ficha: el número o el dibujo. */
function face(spec: KindSpec, t: string): HTMLElement {
  if (spec.html) return h('span', { class: 'tu-face', html: spec.html(t) });
  const art = spec.art ? dibujo(t) : null;
  return art ? h('span', { class: 'tu-pic' }, art) : h('span', {}, t);
}

class TodosView extends GameView<TState> implements RemoteGame {
  phones: PhoneTable | null = null;
  goalBox: HTMLElement;
  gridBox: HTMLElement;
  cells: HTMLElement[] = [];
  start: number | null = null;
  lastPick = 0;
  lastText = '';
  flowing = false;
  cooldown = new Map<number, number>();
  bots = new Set<number>();

  constructor(app: App, table: SavedTable) {
    super(app, table, table.game, BW);
    this.goalBox = h('div', { class: 'tu-goal' });
    this.gridBox = h('div', { class: 'tu-grid' });
    this.board.append(h('div', { class: 'tu-board' }, this.goalBox, this.gridBox));
    this.panel.classList.add('sopa-panel');
    if (this.remote) this.phones = new PhoneTable(this);
    this.buildCells();
    this.render();
  }

  get spec(): KindSpec {
    return KINDS[this.state.kind];
  }

  get remote(): boolean {
    return this.cfg.variants.movil === 'si';
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (this.alive) this.phones?.hub.publish();
  }

  commit(state: TState): void {
    super.commit(state);
    this.phones?.hub.publish();
  }

  say(text: string, saying = '', voice: Voz = true): void {
    super.say(text, saying, voice);
    if (!/^(Cada uno escanea)/.test(text)) this.lastText = saying ? `${text} «${saying}»` : text;
    this.phones?.hub.publish();
  }

  color(seat: number): string {
    return IDENTITIES[this.seat(seat).identity].color;
  }

  /** Lo que se ve: en ¿Qué ha cambiado?, mientras se mira, la estantería de antes. */
  shown(): string[] {
    const s = this.state;
    return s.phase === 'mira' && s.before ? s.before : s.tiles;
  }

  buildCells(): void {
    const s = this.state;
    const gap = 18;
    if (this.spec.scene) {
      // El estante de la Sopa, cuadrado y tan grande como quepa bajo el objetivo.
      const side = Math.floor(Math.min(BW - 60, BH - 190));
      this.gridBox.className = 'tu-grid tu-scene';
      this.gridBox.style.cssText = `width:${side}px;height:${side}px`;
    } else if (this.spec.html) {
      // Fichas apaisadas: caben palabras largas («TRIÁNGULO») con letra grande.
      const w = Math.floor((BW - 60 - gap * (s.cols - 1)) / s.cols);
      // Con figuras, casi cuadradas: la figura es lo que hay que mirar.
      const ht = Math.floor(Math.min((BH - 230 - gap * (s.rows - 1)) / s.rows, w * (s.tiles[0]?.startsWith('f|') ? 0.95 : 0.66)));
      this.gridBox.style.cssText = `--cw:${w}px;--ch:${ht}px;--gap:${gap}px;grid-template-columns:repeat(${s.cols},var(--cw));grid-auto-rows:var(--ch)`;
    } else if (this.spec.words) {
      // Frases: dos columnas anchas y filas tan altas como quepan (dos líneas de letra grande).
      const w = Math.floor((BW - 60 - gap * (s.cols - 1)) / s.cols);
      const ht = Math.floor(Math.min((BH - 200 - 14 * (s.rows - 1)) / s.rows, 130));
      this.gridBox.style.cssText = `--cw:${w}px;--ch:${ht}px;--gap:14px;grid-template-columns:repeat(${s.cols},var(--cw));grid-auto-rows:var(--ch);column-gap:${gap}px`;
    } else if (this.spec.rows) {
      // Filas bien separadas: cada una es una pregunta.
      // El cartel va en una línea (ver .tu-board:has(.in-filas)): con 5 filas los dibujos ganan un 15 %.
      const rowGap = 30;
      const cell = Math.floor(Math.min((BW - 60 - gap * (s.cols - 1)) / s.cols, (BH - 160 - rowGap * (s.rows - 1)) / s.rows, 220));
      this.gridBox.style.cssText = `--cell:${cell}px;--gap:${gap}px;grid-template-columns:repeat(${s.cols},var(--cell));column-gap:${gap}px;row-gap:${rowGap}px`;
    } else {
      const cell = Math.floor(Math.min((BW - 60 - gap * (s.cols - 1)) / s.cols, (BH - 230 - gap * (s.rows - 1)) / s.rows, 230));
      this.gridBox.style.cssText = `--cell:${cell}px;--gap:${gap}px;grid-template-columns:repeat(${s.cols},var(--cell))`;
    }
    const shown = this.shown();
    this.cells = shown.map((t, i) => {
      const cls = `tu-tile${this.spec.art ? ' art' : ''}${this.spec.words ? ` words ${i % 2 ? 'fin' : 'ini'}` : ''}${this.spec.html ? ' ink' : ''}${this.spec.badge ? ' insignia' : ''}`;
      if (this.remote) return h('div', { class: cls, 'aria-label': t || 'Hueco' }, face(this.spec, t));
      return h('button', { class: `${cls} focusable`, type: 'button', 'data-focus-key': `t-${i}`, 'aria-label': t || 'Hueco', onclick: () => this.pickCell(i) }, face(this.spec, t));
    });
    if (this.spec.scene) {
      this.cells.forEach((el, i) => {
        el.classList.add('reto');
        const pic = shown[i] ? dibujo(shown[i], true) : null;
        el.replaceChildren(...(pic ? [pic] : []));
      });
      this.gridBox.replaceChildren(...this.cells);
      stageScene(this.gridBox, sceneOf(s.before ?? s.tiles), false, false, 600, s.rows);
      return;
    }
    this.gridBox.className = `tu-grid${this.spec.rows ? ' in-filas' : ''}`;
    this.gridBox.replaceChildren(...this.cells);
  }

  render(): void {
    const s = this.state;
    // ¿Qué ha cambiado?: cartel de una línea al mirar y al buscar, para que la estantería no se mueva.
    this.goalBox.classList.toggle('una', !!s.phase);
    this.goalBox.replaceChildren(
      h('span', { class: 'tu-goal-txt' }, s.phase === 'mira' ? LOOK_GOAL : s.goal),
      this.spec.badge ? h('span', { class: 'tu-goal-muestra', html: sampleHtml(s.goal) }) : '',
      s.rounds > 1 ? h('span', { class: 'tu-round' }, `Ronda ${s.round} de ${s.rounds}`) : '',
    );
    const owner = new Map<number, { by: number; gold: boolean }>();
    for (const p of s.pieces) if (p.by !== null) for (const c of p.cells) owner.set(c, { by: p.by, gold: p.gold });
    const settled = this.spec.rows ? doneCells(s) : null;
    this.cells.forEach((el, i) => {
      const o = owner.get(i);
      // El intruso: los otros tres de una fila resuelta se apagan.
      el.classList.toggle('in-hecha', !o && !!settled?.has(i));
      el.classList.toggle('done', !!o);
      el.classList.toggle('gold', !!o?.gold);
      el.classList.toggle('sel', this.start === i);
      el.style.setProperty('--c', o ? this.color(o.by) : '');
      el.querySelector('.tu-who')?.remove();
      if (o) el.append(h('span', { class: 'tu-who', html: tokenSvg(this.seat(o.by).identity, 44) }));
      if (el instanceof HTMLButtonElement) el.disabled = !!o || !!settled?.has(i) || s.phase === 'mira';
    });
    this.setScores(
      this.cfg.seats.map((_, i) => ({ seat: i, name: this.name(i), score: String(s.scores[i]) })),
      this.remote ? -1 : s.turn,
    );
  }

  count(): string {
    const s = this.state;
    const n = remaining(s);
    return (s.rounds > 1 ? `Ronda ${s.round}/${s.rounds} · ` : '') + (n === 0 ? '¡Todo encontrado!' : n === 1 ? 'Falta 1' : `Faltan ${n}`);
  }

  cancelSelection(): boolean {
    if (this.start === null) return false;
    this.start = null;
    this.render();
    this.say(this.spec.again, '', false);
    return true;
  }

  // ---------- Flujo ----------

  resume(): void {
    if (!this.alive) return;
    void this.flow();
  }

  async flow(): Promise<void> {
    if (this.flowing || !this.alive) return;
    const s = this.state;
    if (roundDone(s)) {
      void this.nextRound();
      return;
    }
    if (s.phase === 'mira') {
      await this.lookFlow();
      return;
    }
    if (this.phones) {
      this.flowing = true;
      let ok = false;
      try {
        ok = await this.phones.ensure();
      } finally {
        this.flowing = false;
      }
      if (!this.alive) return;
      if (!ok) {
        this.pause();
        return;
      }
      this.setTurn(null);
      this.turnBox.replaceChildren(h('div', {}, h('div', { class: 'who' }, 'Todos a la vez'), h('div', { class: 'sub' }, this.count())));
      this.say(this.spec.how(s, true), '', false);
      this.standardActions([]);
      this.scheduleBots();
      return;
    }
    this.turnTick(remaining(s) <= 1);
    this.setTurn(s.turn, this.count());
    if (this.isMachine(s.turn)) {
      this.standardActions([]);
      this.say(`${this.name(s.turn)} ${this.spec.thinking}`, '', false);
      this.later(this.thinkTime() + 800, () => this.machineTurn());
      return;
    }
    this.standardActions([]);
    // Si ya ha elegido la primera mientras se leía el acierto anterior, no se le borra.
    if (this.start !== null) {
      // Pero el foco no se queda fuera del tablero: con él en «Menú», OK abría la pausa.
      const keep = this.start;
      setTimeout(() => {
        if (!this.alive || this.cells.includes(document.activeElement as HTMLElement)) return;
        (this.nextFocus(keep) ?? this.cells[keep])?.focus({ preventScroll: true });
      }, 30);
      return;
    }
    this.render();
    this.say(`${this.name(s.turn)}: ${this.spec.how(s, false)}`, '', false);
    const next = this.nextFocus();
    setTimeout(() => next?.isConnected && next.focus({ preventScroll: true }), 30);
  }

  // ---------- ¿Qué ha cambiado?: mirar sin reloj ----------

  /** Quiénes tienen que decir «Ya lo tengo»: las personas (las máquinas no hacen esperar). */
  lookers(): number[] {
    return this.cfg.seats.map((x, i) => (x.kind === 'persona' ? i : -1)).filter((i) => i >= 0);
  }

  async lookFlow(): Promise<void> {
    const s = this.state;
    this.render();
    if (this.phones) {
      this.flowing = true;
      let ok = false;
      try {
        ok = await this.phones.ensure();
      } finally {
        this.flowing = false;
      }
      if (!this.alive) return;
      if (!ok) {
        this.pause();
        return;
      }
      const need = this.lookers();
      const done = need.filter((i) => s.ready?.[i]).length;
      this.setTurn(null);
      this.turnBox.replaceChildren(h('div', {}, h('div', { class: 'who' }, 'A mirar'), h('div', { class: 'sub' }, `${s.rounds > 1 ? `Ronda ${s.round}/${s.rounds} · ` : ''}Ya lo tienen ${done} de ${need.length}`)));
      this.say('Mirad bien la estantería, sin prisa. Cuando lo tengáis, pulsad «Ya lo tengo» en el móvil.', '', false);
      // Si alguien no encuentra el botón en su móvil, desde la tele se puede seguir (sin foco: no se pulsa sin querer).
      this.standardActions([{ label: 'Empezar ya', key: 'qc-ya', onClick: () => void this.lookDone() }], 'menu');
      return;
    }
    this.setTurn(null);
    this.turnBox.replaceChildren(h('div', {}, h('div', { class: 'who' }, 'A mirar'), h('div', { class: 'sub' }, `${s.rounds > 1 ? `Ronda ${s.round}/${s.rounds} · ` : ''}Sin prisa: no hay reloj`)));
    this.say('Mirad bien la estantería. Cuando todos lo tengáis, «Ya lo tengo».', '', false);
    this.standardActions([{ label: 'Ya lo tengo', key: 'qc-listo', primary: true, onClick: () => void this.lookDone() }], 'qc-listo');
  }

  /** Se acabó mirar: la estantería cambia y a buscar. */
  async lookDone(): Promise<void> {
    if (this.busy || this.state.phase !== 'mira') return;
    this.busy = true;
    this.commit(startSearch(this.state));
    this.sfx('shuffle');
    this.buildCells();
    this.render();
    this.say(`¡A buscar! ${this.state.goal}.`, '', true);
    await this.wait(this.dur(900) || 200);
    this.busy = false;
    if (this.alive) void this.flow();
  }

  /** Ficha libre más cercana a la última pulsada. */
  nextFocus(skip = -1): HTMLElement | undefined {
    const { cols } = this.state;
    const done = doneCells(this.state);
    if (skip >= 0) done.add(skip);
    const far = (i: number) => Math.abs((i % cols) - (this.lastPick % cols)) + Math.abs(Math.floor(i / cols) - Math.floor(this.lastPick / cols));
    let best = -1;
    this.cells.forEach((_, i) => {
      if (done.has(i)) return;
      if (best < 0 || far(i) < far(best)) best = i;
    });
    return skip >= 0 && best < 0 ? undefined : this.cells[Math.max(0, best)];
  }

  pickCell(i: number): void {
    const s = this.state;
    if (this.busy || this.remote || this.isMachine(s.turn) || doneCells(s).has(i) || s.phase === 'mira') return;
    this.lastPick = i;
    if (this.spec.single) {
      this.tryClaim(s.turn, [i], true);
      return;
    }
    if (this.start === null) {
      this.start = i;
      this.sfx('click');
      this.render();
      this.say(this.spec.first(s.tiles[i]), '', false);
      // Si solo queda otra ficha libre, el foco va a ella: con las flechas podía acabar en «Menú».
      const done = doneCells(s);
      const free = this.cells.filter((_, k) => k !== i && !done.has(k));
      if (free.length === 1) free[0].focus({ preventScroll: true });
      return;
    }
    const a = this.start;
    this.start = null;
    if (a === i) {
      this.render();
      this.say(this.spec.again, '', false);
      return;
    }
    this.tryClaim(s.turn, [a, i], true);
  }

  /** Comprueba lo tocado. Con turnos, si falla pasa al siguiente. */
  tryClaim(seat: number, cells: number[], turns: boolean): CommandReply {
    const before = this.state;
    const r = claim(before, seat, cells);
    if (r.kind === 'found') {
      const label = this.spec.label(before, before.pieces[r.index].cells);
      // Con mando, una pareja por turno: así la máquina no se lleva el tablero de un tirón.
      this.commit(turns && !roundDone(r.state) ? passTurn(r.state) : r.state);
      this.render();
      this.sfx(r.points > 1 ? 'bell' : 'xylo');
      for (const c of before.pieces[r.index].cells) {
        const el = this.cells[c];
        if (el) stars(BX + this.gridBox.offsetLeft + el.offsetLeft + el.offsetWidth / 2, BY + this.gridBox.offsetTop + el.offsetTop + el.offsetHeight / 2, r.points > 1);
      }
      const gold = r.points > 1 ? ` ¡Era ${this.spec.gold ?? 'la pareja de oro'}: ${GOLD} puntos!` : '';
      this.say(`${this.name(seat)}: ${label}.${gold}`, gold ? '' : (turns ? null : this.quick(seat, r.state.pieces.filter((x) => x.by === null).length, r.state.pieces.length))?.texto ?? pick(this.spec.cheers));
      this.turnBox.querySelector('.sub')?.replaceChildren(this.count());
      if (roundDone(r.state)) void this.nextRound();
      // Tiempo para leer el acierto (un refrán entero es largo) antes de que el panel cambie.
      else if (turns) this.later(this.dur(Math.min(2600, 900 + label.length * 30)) || 100, () => void this.flow());
      return { ok: true, found: true, word: label };
    }
    if (r.kind === 'taken') {
      const who = this.name(before.pieces[r.index].by!);
      if (turns) this.say(this.spec.taken?.(who) ?? `Esa pareja ya es de ${who}.`, 'Busca otra.', false);
      return { ok: false, msg: '¡Se te han adelantado!' };
    }
    const why = this.spec.miss(before, cells);
    if (turns) {
      this.sfx('nope');
      this.commit(passTurn(before));
      this.render();
      this.say(why, this.cfg.seats.length > 1 ? 'Pasa el turno.' : 'Prueba otra vez.');
      this.later(this.dur(1300) || 200, () => void this.flow());
    }
    else this.cuenta([this.chispa('rapidez.precipitado', { jugador: this.name(seat) })]);
    return { ok: false, msg: why };
  }

  machineTurn(): void {
    if (!this.alive || this.busy) return;
    const s = this.state;
    const seat = s.turn;
    if (!this.isMachine(seat) || roundDone(s)) return;
    const cells = machineTry(s, (this.seat(seat).level ?? 'tertulia') as Level, Math.random);
    if (!cells.length) return;
    this.start = cells[0];
    this.render();
    this.later(this.dur(600) || 60, () => {
      this.start = null;
      this.tryClaim(seat, cells, true);
    });
  }

  /** Con móviles, las máquinas también juegan, cada una a su ritmo. */
  scheduleBots(): void {
    this.cfg.seats.forEach((x, seat) => {
      if (x.kind !== 'maquina' || this.bots.has(seat)) return;
      this.bots.add(seat);
      const lvl = (x.level ?? 'tertulia') as Level;
      const tick = () => {
        if (!this.alive || gameOver(this.state)) return;
        if (!this.phones?.hub.paused && !this.busy && !roundDone(this.state)) {
          const cells = machineTry(this.state, lvl, Math.random);
          if (cells.length) this.tryClaim(seat, cells, false);
        }
        this.later(machinePace(lvl) * (0.7 + Math.random() * 0.6), tick);
      };
      this.later(machinePace(lvl) * (0.8 + Math.random() * 0.6), tick);
    });
  }

  async nextRound(): Promise<void> {
    if (this.busy) return;
    const s = this.state;
    if (gameOver(s)) {
      void this.end();
      return;
    }
    this.busy = true;
    this.phones?.hub.publish();
    await this.wait(this.dur(1400) || 300);
    if (!this.alive) return;
    const next = deal(s, this.spec.gen);
    this.commit({ ...next, turn: s.turn });
    this.buildCells();
    this.render();
    this.sfx('shuffle');
    const goal = next.phase === 'mira' ? LOOK_GOAL : next.goal;
    this.say(`Ronda ${next.round} de ${next.rounds}: ${goal[0].toLowerCase()}${goal.slice(1)}.`, '', true);
    await this.wait(this.dur(900) || 200);
    this.busy = false;
    if (this.alive) void this.flow();
  }

  pause(): void {
    if (this.phones) this.phones.pause([], () => this.resume());
    else super.pause();
  }

  swapSeat(i: number, seat: Seat): void {
    this.phones?.swapSeat(i, seat);
    super.swapSeat(i, seat);
  }

  async end(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const s = this.state;
    this.phones?.hub.publish();
    await this.wait(this.dur(1500) || 300);
    const winners = leaders(s);
    const order = this.cfg.seats.map((_, i) => i).sort((a, b) => s.scores[b] - s.scores[a]);
    // El diploma enseña tres líneas como mucho: con más de tres, todos en una sola.
    const facts =
      order.length > 3
        ? [order.map((i) => `${this.name(i)} ${s.scores[i]}`).join(' · ') + ' puntos']
        : order.map((i) => `${this.name(i)} · ${s.scores[i]} ${s.scores[i] === 1 ? 'punto' : 'puntos'}`);
    await this.finish({
      winner: winners.map((i) => this.name(i)).join(' y '),
      identity: winners.length === 1 ? this.seat(winners[0]).identity : -1,
      motto: winners.length > 1 ? this.spec.tie : this.spec.motto,
      facts,
      winners,
    });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones?.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    if (gameOver(this.state)) return { ok: false, msg: 'La partida ha terminado.' };
    if (this.busy) return { ok: false, msg: 'Un momento, que llega otro tablero.' };
    if (cmd.t === 'ready') {
      if (Number(cmd.round) !== this.state.round || this.state.phase !== 'mira') return { ok: true };
      this.commit(markReady(this.state, seat));
      if (this.lookers().every((i) => this.state.ready?.[i])) void this.lookDone();
      else void this.lookFlow();
      return { ok: true };
    }
    if (cmd.t !== 'claim') return { ok: false, msg: 'Orden desconocida.' };
    if (Number(cmd.round) !== this.state.round) return { ok: false, msg: 'Ya ha empezado otra ronda.' };
    if (this.state.phase === 'mira') return { ok: false, msg: 'Primero, a mirar: pulsa «Ya lo tengo».' };
    const now = Date.now();
    if ((this.cooldown.get(seat) ?? 0) > now) return { ok: false, msg: 'Despacio, que no se escapan.' };
    const cells = Array.isArray(cmd.cells) ? (cmd.cells as unknown[]).map(Number) : [];
    const r = this.tryClaim(seat, cells, false);
    // Adelantarse no castiga: solo un fallo de verdad espera un segundo.
    if (!r.ok && r.msg !== '¡Se te han adelantado!') this.cooldown.set(seat, now + 1000);
    return r;
  }

  viewFor(seat: number): TodosPhoneView {
    const s = this.state;
    const over = gameOver(s);
    const settled = doneCells(s);
    const owner = new Map<number, { by: number; gold: boolean }>();
    for (const p of s.pieces) if (p.by !== null) for (const c of p.cells) owner.set(c, { by: p.by, gold: p.gold });
    const top = leaders(s);
    return {
      game: 'todos',
      kind: s.kind,
      round: s.round,
      rounds: s.rounds,
      cols: s.cols,
      rows: s.rows,
      tiles: this.shown(),
      goal: s.phase === 'mira' ? LOOK_GOAL : s.goal,
      before: s.before,
      phase: s.phase,
      ready: !!s.ready?.[seat],
      readyCount: this.lookers().filter((i) => s.ready?.[i]).length,
      readyNeed: this.lookers().length,
      taken: s.tiles.map((_, i) => {
        const o = owner.get(i);
        if (!o && settled.has(i)) return { color: '', mine: false, gold: false, settled: true };
        return o ? { color: this.color(o.by), mine: o.by === seat, gold: o.gold } : null;
      }),
      left: remaining(s),
      players: this.cfg.seats.map((_, i) => ({ name: this.name(i), color: this.color(i), score: s.scores[i], me: i === seat })),
      last: this.lastText,
      over,
      result: over ? `${top.length > 1 ? 'Ganan' : 'Gana'} ${top.map((i) => this.name(i)).join(' y ')}` : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones?.destroy();
  }
}

function summary(cfg: TableConfig, s: TState): Summary {
  const names = cfg.seats.map((x) => seatName(x, cfg.seats));
  const best = Math.max(...s.scores);
  return {
    line: names.map((n, i) => `${n} ${s.scores[i]}`).join(', '),
    leader: best > 0 ? `Va primero ${names[s.scores.indexOf(best)]}` : null,
    facts: [gameGuide(cfg.game).title + (s.rounds > 1 ? ` · ronda ${s.round} de ${s.rounds}` : ''), s.goal],
  };
}

function thumb(_cfg: TableConfig, s: TState): string {
  const c = 200 / Math.max(s.cols, s.rows + 1);
  const ox = (200 - c * s.cols) / 2;
  const tiles = s.tiles
    .map((t, i) => {
      const x = ox + (i % s.cols) * c;
      const y = 40 + Math.floor(i / s.cols) * c;
      const box = `<rect x="${x + 3}" y="${y + 3}" width="${c - 6}" height="${c - 6}" rx="8" fill="#FFF8E7" stroke="#2B211B" stroke-width="2"/>`;
      if (KINDS[s.kind].words) return `<rect x="${12 + (i % 2) * 92}" y="${44 + Math.floor(i / 2) * (150 / s.rows)}" width="84" height="${150 / s.rows - 6}" rx="6" fill="#FFF8E7" stroke="#2B211B" stroke-width="2"/><rect x="${20 + (i % 2) * 92}" y="${44 + Math.floor(i / 2) * (150 / s.rows) + (150 / s.rows - 6) / 2 - 2}" width="${40 + (t.length % 5) * 7}" height="4" rx="2" fill="#2B211B" opacity=".5"/>`;
      if (KINDS[s.kind].html) {
        const f = parse(t);
        if (f.shapes) return `${box}<path d="${SHAPES[f.is].path}" transform="translate(${x + c * 0.18} ${y + c * 0.18}) scale(${(c * 0.64) / 100})" fill="#F3E3C0" stroke="#2B211B" stroke-width="7"/>`;
        return `${box}<text x="${x + c / 2}" y="${y + c * 0.6}" font-size="${c * 0.22}" text-anchor="middle" font-family="sans-serif" font-weight="700" fill="${INKS[f.is].color}">${INKS[f.says].word}</text>`;
      }
      if (KINDS[s.kind].art)
        return box + (dibujoSvg(t, x + c * 0.16, y + c * 0.16, c * 0.68) || `<circle cx="${x + c / 2}" cy="${y + c / 2}" r="${c * 0.22}" fill="#F7D046" stroke="#2B211B" stroke-width="1.5"/>`);
      return `${box}<text x="${x + c / 2}" y="${y + c * 0.66}" font-size="${c * 0.42}" text-anchor="middle" font-family="sans-serif" font-weight="700" fill="#2B211B">${t}</text>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#2F6B55"/><text x="100" y="30" font-size="${Math.min(22, 330 / s.goal.length)}" text-anchor="middle" font-family="sans-serif" font-weight="700" fill="#F7D046">${s.goal}</text>${tiles}</svg>`;
}

/** Definición de un juego de este motor (el id del juego es su `kind`). */
function todosGame(kind: TodosKind, name: string): GameDef<TState> {
  return {
    id: kind,
    name,
    min: 1,
    max: 6,
    create: (cfg, seed) =>
      create(kind, KINDS[kind].gen, cfg.seats.length, { level: (cfg.variants.nivel ?? 'facil') + (cfg.variants.tipo === 'formas' ? '-formas' : ''), rounds: Number(cfg.quick ? 1 : (cfg.variants.rondas ?? 1)), gold: cfg.variants.oro !== 'no' }, seed),
    summary,
    thumb,
    view: TodosView,
  };
}

export const CUENTA_GAME = todosGame('cuenta', 'La cuenta de la vieja');
export const OVEJA_GAME = todosGame('oveja', 'Cada oveja con su pareja');
export const ENTENDEDOR_GAME = todosGame('entendedor', 'A buen entendedor');
export const VEO_GAME = todosGame('veo', 'Veo, veo');
export const TINTA_GAME = todosGame('tinta', 'Al pie de la letra');
export const INTRUSO_GAME = todosGame('intruso', 'El intruso');
export const CAMBIO_GAME = todosGame('cambio', '¿Qué ha cambiado?');
