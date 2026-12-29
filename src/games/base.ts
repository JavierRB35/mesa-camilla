/**
 * Lo común a todas las partidas: el armazón de la pantalla (tablero a la izquierda, panel a la
 * derecha, escena de fondo), el guardado tras cada turno, la máquina con su pausa de 1–2 s, el
 * «Deshacer jugada», la pausa y el diploma.
 */
import { recordRound } from '../core/tarde';
import type { App, Screen } from '../app';
import { play, tune, type Sfx } from '../core/audio';
import { IDENTITIES, MACHINE, seatName, type Seat } from '../core/players';
import type { SavedTable } from '../core/save';
import { frase, junta, tocaGracia, type Datos, type Frase, type Modo, type Sit } from '../core/relato';
import { relating, speak, stop as stopVoice } from '../core/voice';
import { h } from '../ui/dom';
import { confetti, setFxLayer } from '../ui/fx';
import { SceneLayer, nowScene, sceneSvg, type SceneState } from '../ui/scenes';
import { dieSvg, tokenSvg } from '../ui/shapes';
import { bakeImg, prebake, ready } from '../ui/bake';
import type { Diploma, GameId, PanelButton, Summary, TableConfig } from './types';
import { showDiploma } from '../screens/diploma';
import { openPause } from '../screens/pause';

/** Segundos sin jugar para que la voz recuerde de quién es el turno, y lo que deja entre dos recordatorios. */
const LONG_TURN_MS = 30000;
const WAIT_GAP_MS = 90000;
let lastWaitComment = 0;

/** Cómo se dice un mensaje del panel: siempre, nunca, o solo cuando se relata la partida. */
export type Voz = boolean | 'jugada';

/** El asiento que queda último en solitario (o nada si hay empate en la cola). `higher`: gana quien más tiene. */
export function soleLast(scores: number[], higher = true): number | undefined {
  const worst = higher ? Math.min(...scores) : Math.max(...scores);
  const who = scores.map((x, i) => (x === worst ? i : -1)).filter((i) => i >= 0);
  return who.length === 1 && scores.length > 1 ? who[0] : undefined;
}

export interface GameDef<S = unknown> {
  id: GameId;
  name: string;
  min: number;
  max: number;
  create(cfg: TableConfig, seed: number): S;
  summary(cfg: TableConfig, state: S): Summary;
  thumb(cfg: TableConfig, state: S): string;
  view: new (app: App, table: SavedTable) => GameView<S>;
  /** Ancho del tablero si no es el de 1100 (los cuadrados: 972). Lo usa la mesa de fondo. */
  boardW?: number;
  /** Dibujos grandes del tablero (SVG, ancho, alto), para trazarlos antes de entrar. */
  art?(cfg: TableConfig, state: S): [string, number, number][];
  /** Tableros a pantalla completa con imágenes propias: las va cargando en lugar de la mesa de fondo. */
  preload?(): void;
}

/**
 * Prepara la mesa y el tablero de una partida que está a punto de empezar (pantalla de reglas,
 * diploma con «Otra partida»). Poco a poco, para que el mando siga respondiendo mientras tanto.
 */
let warming = 0;
export function warmTable(def: GameDef<any>, cfg: TableConfig): void {
  const turn = ++warming;
  const jobs: (() => void)[] = def.preload ? [() => def.preload?.()] : [() => prebake(sceneSvg(def.id, nowScene(2, false), def.boardW ?? 1100), 1920, 1080)];
  if (def.art) {
    let art: [string, number, number][] = [];
    try {
      art = def.art(cfg, def.create(cfg, 1));
    } catch {
      // Una mesa a medio elegir (faltan jugadores): se trazará al entrar, como siempre.
    }
    for (const [svg, w, hh] of art) jobs.push(() => prebake(svg, w, hh));
  }
  const step = () => {
    if (turn !== warming) return;
    jobs.shift()?.();
    if (jobs.length) setTimeout(step, 250);
  };
  setTimeout(step, 350);
}

/**
 * Lo que oye el móvil cuando la tele no deja jugar. Si es un aviso abierto en la tele
 * («Cómo jugar», «¡Raya!»…), se dice: si no, nadie sabe que hay que pulsar OK con el mando.
 */
export function pausedMsg(app: Pick<App, 'hasDialog'>): string {
  return app.hasDialog() ? 'Hay un aviso en la tele: pulsad OK con el mando para seguir.' : 'La mesa está en pausa.';
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export abstract class GameView<S> implements Screen {
  readonly partidaActiva = true;
  el: HTMLElement;
  board: HTMLElement;
  fx: HTMLElement;
  panel: HTMLElement;
  turnBox: HTMLElement;
  diceBox: HTMLElement;
  msgBox: HTMLElement;
  actions: HTMLElement;
  side: HTMLElement;
  scene: SceneLayer;
  state: S;
  cfg: TableConfig;
  /** Estado antes de la última decisión de una persona (para «Deshacer jugada»). */
  undoState: S | null = null;
  protected timers: ReturnType<typeof setTimeout>[] = [];
  protected alive = true;
  protected busy = false;
  private clockTimer: ReturnType<typeof setInterval> | null = null;
  private sceneLevel = 2;
  private sceneTension = false;
  private turnsSeen = 0;

  /**
   * `boardW`: ancho del tablero en el lienzo. Los juegos cuadrados (parchís, damas) ya ocupan
   * todo el alto útil (972); los anchos usan más pantalla (1100) y el panel se estrecha.
   */
  constructor(public app: App, public table: SavedTable, game: GameId, public boardW = 972) {
    this.cfg = table.cfg;
    this.state = table.state as S;
    this.fresh = table.updated - table.created < 1500;
    this.scene = new SceneLayer(game, boardW);
    this.board = h('div', { class: 'board-area', style: `width:${boardW}px` });
    this.fx = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.turnBox = h('div', { class: 'turn' });
    this.diceBox = h('div', { class: 'dice' });
    this.msgBox = h('div', { class: 'msg', 'aria-live': 'polite' });
    this.actions = h('div', { class: 'actions' });
    this.side = h('div', { class: 'side-in' });
    this.panel = h('div', { class: boardW > 972 ? 'panel paper narrow' : 'panel paper', style: `left:${96 + boardW + 28}px;width:${1824 - 96 - boardW - 28}px` }, this.turnBox, this.diceBox, this.msgBox, this.side, this.actions);
    if (game === 'oca' || game === 'parchis' || game === 'mentiroso' || game === 'poker' || game === 'escoba' || game === 'cinquillo' || game === 'siete' || game === 'burro' || game === 'pocha' || game === 'cuenta' || game === 'oveja' || game === 'entendedor' || game === 'veo' || game === 'tinta' || game === 'intruso' || game === 'cambio' || game === 'chinchon' || game === 'impostor' || game === 'ciegas' || game === 'ahorcado' || game === 'flota' || game === 'tute' || game === 'chinas') this.panel.classList.add('with-scores');
    this.el = h('div', { class: 'screen' }, this.scene.el, this.board, this.panel, this.fx);
    setFxLayer(this.fx);
    app.ambient(game);
    if (boardW >= 1920) {
      // Tablero a pantalla completa: la mesa de detrás no se vería, así que ni se dibuja ni ocupa memoria.
      this.scene.el.remove();
      return;
    }
    void this.scene.set(nowScene(2, false));
    // El reloj de la escena marca la hora real: se actualiza una vez por minuto.
    this.clockTimer = setInterval(() => this.updateScene(), 60_000);
  }

  // ---------- Panel ----------

  seat(i: number): Seat {
    return this.cfg.seats[i];
  }

  name(i: number): string {
    return seatName(this.seat(i), this.cfg.seats);
  }

  /** Nombre para sitios estrechos con la ficha al lado: sin el «(azul)» de las máquinas repetidas, que ya lo dice la ficha. */
  slotName(i: number): string {
    return this.isMachine(i) ? this.name(i).replace(/ \([^)]*\)$/, '') : this.name(i);
  }

  isMachine(i: number): boolean {
    return this.seat(i)?.kind === 'maquina';
  }

  setTurn(seat: number | null, sub = '', label?: string): void {
    this.turnBox.replaceChildren();
    if (seat === null) return;
    const s = this.seat(seat);
    const id = IDENTITIES[s.identity];
    const subline = sub || (s.kind === 'maquina' && s.level ? `${MACHINE[s.level].levelName} · ${id.shapeName}` : `${id.colorName} · ${id.shapeName}`);
    this.turnBox.append(h('span', { html: tokenSvg(s.identity, 120) }), h('div', {}, h('div', { class: 'who' }, label ?? `Turno de ${seatName(s, this.cfg.seats)}`), h('div', { class: 'sub' }, subline)));
  }

  /**
   * Mensaje del panel (y la voz, si está activa). `saying`: dicho o frase de humor, en cursiva.
   * `voice`: `true` lo dice siempre; `'jugada'` solo cuando se relata la partida (con móviles), y
   * sin cortar una frase importante; `false` lo deja solo escrito.
   */
  say(text: string, saying = '', voice: Voz = true): void {
    this.msgBox.replaceChildren(h('span', {}, text), saying ? h('span', { class: 'say' }, `«${saying}»`) : '');
    const full = saying ? `${text}${/[.!?…:]$/.test(text) ? '' : '.'} ${saying}` : text;
    if (voice === 'jugada') {
      if (this.relata()) speak(full, 'jugada');
    } else if (voice) speak(full);
  }

  // ---------- El narrador (solo cuando se relata la partida: con móviles y con el ajuste puesto) ----------

  /** ¿Se relata cada jugada? Solo con móviles: con el mando todos miran la tele. */
  relata(): boolean {
    return relating() && !!(this as { phones?: unknown }).phones;
  }

  /** Frase del repertorio para una jugada corriente: corta, y con gracia una de cada tres veces. */
  jugada(sit: Sit, d: Datos = {}): Frase | null {
    return frase(sit, d, tocaGracia('jugada') ? 'gracia' : 'frecuente');
  }

  /** Frase del repertorio para un momento señalado: de las largas o las favoritas. */
  momento(sit: Sit, d: Datos = {}, sinBroma = false): Frase | null {
    return frase(sit, d, 'señalado', sinBroma);
  }

  /** Un comentario con chispa para añadir a un aviso, solo una de cada tres veces (si no, nada). */
  chispa(sit: Sit, d: Datos = {}, modo: Modo = 'gracia'): Frase | null {
    return this.relata() && tocaGracia(`chispa:${sit}`) ? frase(sit, d, modo, true) : null;
  }

  /**
   * Lo cuenta: lo escribe en el panel y lo dice. Devuelve `false` sin hacer nada si no se relata la
   * partida (o no hay nada que decir), para que quien llama ponga su aviso de siempre.
   * `fuerte`: un resultado; se dice al momento. Si no, es una jugada: espera su hueco y puede saltarse.
   */
  cuenta(partes: (Frase | string | null | undefined | false)[], fuerte = false): boolean {
    if (!this.relata()) return false;
    const [first, ...rest] = partes.filter((p) => !!p);
    const f = junta([first]);
    if (!f) return false;
    const r = junta(rest);
    this.say(f.texto, r ? r.texto : '', false);
    speak(r ? `${f.voz} ${r.voz}` : f.voz, fuerte ? 'fuerte' : 'jugada');
    return true;
  }

  /**
   * Avisa de viva voz a quien le toca, por su nombre (a la máquina no se la llama). No repite el
   * aviso si ya se dio para ese asiento y ese momento (`moment`: algo que cambie con cada jugada),
   * así que volver de una pausa o reconectar un móvil no lo repite.
   * La primera vez de una partida recién empezada, antes da la bienvenida. Y si el turno se alarga,
   * lo recuerda una vez, sin agobiar.
   */
  callTurn(seat: number, moment = ''): void {
    if (!this.relata()) return;
    if (this.fresh) {
      this.fresh = false;
      const f = this.momento('empieza');
      if (f) speak(f.voz, 'fuerte');
    }
    if (this.isMachine(seat)) {
      // Tras la máquina, a la persona se la vuelve a llamar aunque sea la misma de antes.
      this.called = '';
      return;
    }
    const mark = `${seat}|${moment}`;
    // Cada vez que se pasa por aquí (también si sigue jugando el mismo) la espera vuelve a contar.
    const wait = ++this.waiting;
    const repeat = mark === this.called;
    this.called = mark;
    const who = this.name(seat);
    if (!repeat) {
      const f = frase('turno', { jugador: who }, tocaGracia('turno', 4) ? 'gracia' : 'frecuente');
      speak(f ? f.voz : `Le toca a ${who}.`, 'turno');
    }
    this.later(LONG_TURN_MS, () => {
      if (this.waiting !== wait || this.called !== mark || this.busy || this.app.hasDialog() || (this as { phones?: { hub?: { paused?: boolean } } }).phones?.hub?.paused) return;
      if (Date.now() - lastWaitComment < WAIT_GAP_MS) return;
      const w = this.relata() ? frase('turnoLargo', { jugador: who }, tocaGracia('espera', 2) ? 'gracia' : 'frecuente') : null;
      if (!w) return;
      lastWaitComment = Date.now();
      speak(w.voz, 'turno');
    });
  }
  called = '';
  waiting = 0;
  /** Partida recién creada (no una que se retoma): la voz le da la bienvenida. */
  fresh = false;

  /**
   * Lleva la cuenta de aciertos y fallos seguidos de cada asiento. Devuelve el comentario de racha
   * al tercero seguido y luego cada tres más, para no machacar a quien lleva mala tarde.
   */
  racha(seat: number, ok: boolean): Frase | null {
    const cur = this.streak[seat];
    const n = cur && cur.ok === ok ? cur.n + 1 : 1;
    this.streak[seat] = { ok, n };
    if (n < 3 || n % 3 !== 0 || !this.relata()) return null;
    return frase(ok ? 'rachaAciertos' : 'rachaFallos', { jugador: this.name(seat) }, 'gracia', true);
  }
  /**
   * Lo que dice la voz en el diploma cuando se relata la partida: la victoria (si gana una sola
   * persona; con parejas o empates vale el diploma de siempre), quien cierra la tabla si el juego lo
   * dice, y la invitación a la revancha.
   */
  farewell(d: Diploma): string | undefined {
    if (!this.relata()) return undefined;
    const solo = d.winners.length === 1 ? this.name(d.winners[0]) : '';
    const win = solo ? this.momento('victoria', { jugador: solo }) : null;
    const last = d.last !== undefined && d.last !== d.winners[0] && this.cfg.seats.length > 2 ? frase('ultimo', { jugador: this.name(d.last) }, 'frecuente', true) : null;
    const bye = frase('final', {}, win ? 'frecuente' : 'señalado');
    return junta([win ?? `${d.winner}. ${d.motto ?? ''}`, last, bye])?.voz;
  }
  streak: Record<number, { ok: boolean; n: number }> = {};

  /**
   * Juegos de rapidez, todos a la vez: el comentario de un hallazgo cuando es el primero de la ronda
   * o cuando deja uno solo por encontrar. En los demás, nada: no se narra cada pulsación.
   */
  quick(seat: number, left: number, total: number): Frase | null {
    if (!this.relata()) return null;
    if (left === total - 1) return this.momento('rapidez.primero', { jugador: this.name(seat) });
    return left === 1 ? frase('rapidez.ultimo', {}, 'gracia', true) : null;
  }

  /**
   * Mira la clasificación al acabar una ronda y devuelve lo más señalado que haya cambiado desde la
   * anterior: nuevo líder, empate en cabeza o alguien que deja el último puesto. `higher`: gana quien
   * más tiene. Los empates a cero del principio no cuentan.
   */
  tabla(scores: number[], higher = true): Frase | null {
    const v = scores.map((x) => (higher ? x : -x));
    const top = Math.max(...v);
    const low = Math.min(...v);
    const leaders = v.map((x, i) => (x === top ? i : -1)).filter((i) => i >= 0);
    const lasts = v.map((x, i) => (x === low ? i : -1)).filter((i) => i >= 0);
    const now = { leader: leaders.length === 1 ? leaders[0] : -1, last: lasts.length === 1 && top !== low ? lasts[0] : -1, tied: leaders.length > 1 && top !== low };
    const was = this.standing;
    this.standing = now;
    if (!was || !this.relata() || scores.length < 2) return null;
    if (now.leader >= 0 && was.leader >= 0 && now.leader !== was.leader) return this.momento('lider', { jugador: this.name(now.leader), rival: this.name(was.leader) });
    if (now.tied && !was.tied) return this.momento('empate');
    if (was.last >= 0 && scores.length > 2 && !lasts.includes(was.last)) return this.momento('remontada', { jugador: this.name(was.last) });
    return null;
  }
  standing: { leader: number; last: number; tied: boolean } | null = null;

  /** Datos del lateral del panel; con más de tres filas, a dos columnas. */
  setSide(...nodes: (Node | string)[]): void {
    this.side.replaceChildren(...nodes);
    this.side.classList.toggle('two', this.side.children.length > 3);
  }

  /** El nombre puede abreviarse, pero la casilla o el recuento siempre quedan a la vista. */
  protected setScores(rows: { seat: number; name: string; score: string }[], turn: number): void {
    this.setSide(
      ...rows.map(({ seat, name, score }, i) =>
        h('div', { class: 'score-row', 'aria-current': i === turn ? 'true' : undefined },
          h('span', { html: tokenSvg(this.seat(seat).identity, 44) }),
          h('span', { class: 'score-name' }, name),
          h('strong', {}, score),
        ),
      ),
    );
  }

  setActions(btns: PanelButton[], focus?: string): void {
    const els = btns.map((b) =>
      h(
        'button',
        {
          class: `btn${b.primary ? ' big' : ' sec'}`,
          type: 'button',
          disabled: b.disabled,
          'data-focus-key': `act-${b.key}`,
          'data-autofocus': b.key === focus ? true : undefined,
          onclick: () => {
            if (this.busy && b.key !== 'menu') return;
            play('click');
            b.onClick();
          },
        },
        b.label,
      ),
    );
    this.actions.replaceChildren(...els);
    if (focus) {
      const f = els[btns.findIndex((b) => b.key === focus)];
      if (f) setTimeout(() => f.isConnected && f.focus({ preventScroll: true }), 0);
    }
  }

  /** Botones habituales: los propios del juego + Deshacer (si toca) + Menú. */
  standardActions(extra: PanelButton[], focus?: string): void {
    const btns = [...extra];
    if (this.undoState && this.app.settings.undo) btns.push({ label: 'Deshacer jugada', key: 'undo', onClick: () => this.undo() });
    btns.push({ label: 'Menú', key: 'menu', onClick: () => this.pause() });
    this.setActions(btns, focus);
  }

  sfx(s: Sfx): void {
    play(s);
  }

  /** Dados del panel. Con `rolling`, una vuelta corta (solo transform) antes de enseñar el valor. */
  async showDice(values: number[], rolling = false, dim: boolean[] = []): Promise<void> {
    const imgs = values.map((v, i) => {
      const im = bakeImg(dieSvg(v, 120), 'die', `Dado: ${v}`);
      if (dim[i]) im.style.opacity = '0.35';
      return im;
    });
    // Se decodifican antes de mostrarlas: la animación empieza sin un fotograma largo.
    await Promise.all(imgs.map(ready));
    if (!this.alive) return;
    this.diceBox.replaceChildren(...imgs);
    if (!rolling || this.app.speed === 0) return;
    play('dice');
    await Promise.all(
      imgs.map((im, i) =>
        im
          .animate(
            [
              { transform: 'translateY(-40px) rotate(0deg) scale(.8)' },
              { transform: 'translateY(0) rotate(300deg) scale(1.05)', offset: 0.7 },
              { transform: 'translateY(0) rotate(360deg) scale(1)' },
            ],
            { duration: this.dur(450) + i * 60, easing: 'ease-out' },
          )
          .finished.catch(() => undefined),
      ),
    );
  }

  // ---------- Tiempo ----------

  later(ms: number, fn: () => void): void {
    const t = setTimeout(() => {
      if (!this.alive) return;
      // Con un diálogo abierto (pausa, elegir…) la partida espera.
      if (this.app.hasDialog()) {
        this.later(400, fn);
        return;
      }
      fn();
    }, ms);
    this.timers.push(t);
  }

  wait(ms: number): Promise<void> {
    return new Promise((r) => this.later(ms, r));
  }

  /** Duración de una animación según la velocidad elegida (0 con animaciones mínimas). */
  dur(ms: number): number {
    return Math.round(ms * this.app.speed);
  }

  /** La máquina tarda entre 1 y 2 s, para que se vea lo que hace. */
  thinkTime(): number {
    return 1000 + Math.random() * 900;
  }

  // ---------- Guardado ----------

  commit(state: S): void {
    if (!this.alive) return;
    // Cualquier cambio en la partida anula el recordatorio de turno pendiente (si sigue tocándole,
    // `callTurn` lo vuelve a armar): no se dice «seguimos en tu turno» sobre las cuentas de la ronda.
    this.waiting++;
    this.state = state;
    this.table.state = state;
    this.app.saveTable(this.table);
  }

  /** Al empezar el turno de alguien: avanza los detalles de la escena (la taza se vacía…). */
  turnTick(tension = false): void {
    this.turnsSeen++;
    const lvl = this.turnsSeen > 40 ? 0 : this.turnsSeen > 16 ? 1 : 2;
    if (lvl !== this.sceneLevel || tension !== this.sceneTension) {
      this.sceneLevel = lvl;
      this.sceneTension = tension;
      this.updateScene();
    }
  }

  updateScene(): void {
    if (this.boardW >= 1920) return;
    const st: SceneState = nowScene(this.sceneLevel, this.sceneTension);
    void this.scene.set(st);
  }

  // ---------- Deshacer, pausa, fin ----------

  undo(): void {
    if (!this.undoState || this.busy) return;
    // Lo que la máquina tuviera pendiente se anula: vuelve a ser el turno de la persona.
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    const s = this.undoState;
    this.undoState = null;
    this.commit(s);
    this.say('Jugada deshecha. Vuelve a elegir.', '', false);
    this.render();
    this.resume();
  }

  /** Atrás corto: cancela la selección en curso; si no hay nada que cancelar, abre la pausa. */
  back(): void {
    if (this.cancelSelection()) return;
    this.pause();
  }

  longBack(): void {
    this.pause();
  }

  pause(): void {
    void openPause(this.app, this, this.pauseExtras());
  }

  pauseExtras(): PanelButton[] {
    return [];
  }

  /** Lo usa la pausa: cambia una persona por la máquina (o al revés) y sigue. */
  swapSeat(i: number, seat: Seat): void {
    this.cfg.seats[i] = seat;
    this.app.saveTable(this.table);
    this.render();
    this.resume();
  }

  async finish(d: Diploma): Promise<void> {
    if (!this.alive) return;
    this.busy = true;
    const col = d.identity >= 0 ? [IDENTITIES[d.identity].color, IDENTITIES[d.identity].dark, '#F7D046', '#ffffff'] : undefined;
    confetti(col, undefined, true);
    tune('short');
    await this.wait(1500);
    this.app.removeTable(this.table.id);
    recordStats(this.app, this.cfg, d, this.table.game);
    tune(this.table.game === 'bingo' || this.table.game === 'domino' ? 'fanfare' : 'pasodoble');
    if (this.table.game === 'domino') play('applause');
    const voice = this.farewell(d);
    // Ronda de la tarde de juegos: se apunta y el diploma lleva a la clasificación.
    const tarde = this.app.save.data.tarde;
    if (tarde && tarde.tableId === this.table.id) {
      this.app.save.update((s) => s.tarde && (s.tarde = recordRound(s.tarde, d.winners)));
      showDiploma(this.app, this.cfg, this.table.game, d, { voice, next: { label: 'Ver la clasificación', go: () => void import('../screens/tarde').then((m) => this.app.show(m.hubScreen(this.app))) } });
      return;
    }
    const cfg = this.cfg;
    void import('./registry').then((m) => warmTable(m.REGISTRY[cfg.game], cfg));
    showDiploma(this.app, cfg, this.table.game, d, { voice, calma: cfg.game === 'aventura', again: { label: 'Otra partida', go: () => void import('../screens/setup').then((m) => m.playAgain(this.app, cfg)) } });
  }

  destroy(): void {
    this.alive = false;
    // Al salir o cambiar de mesa no se queda ninguna frase a medias ni esperando.
    void stopVoice();
    for (const t of this.timers) clearTimeout(t);
    if (this.clockTimer) clearInterval(this.clockTimer);
  }

  /** Cancela una selección a medias (ficha elegida…). true si había algo que cancelar. */
  abstract cancelSelection(): boolean;
  /** Dibuja todo a partir del estado. */
  abstract render(): void;
  /** Sigue el juego desde el estado actual (turno de persona o de máquina). */
  abstract resume(): void;
}

/** Estadísticas de los perfiles (personas) al terminar una partida. */
export function recordStats(app: App, cfg: TableConfig, d: Diploma, game: GameId): void {
  app.save.update((data) => {
    cfg.seats.forEach((s, i) => {
      if (s.kind !== 'persona') return;
      let p = data.profiles.find((x) => x.name === s.name);
      if (!p) {
        p = { name: s.name, identity: s.identity, lastPlayed: 0, stats: {} };
        data.profiles.push(p);
      }
      p.identity = s.identity;
      p.lastPlayed = Date.now();
      const inc = (k: string, n = 1) => (p!.stats[k] = (p!.stats[k] ?? 0) + n);
      inc('partidas');
      inc(`partidas_${game}`);
      if (d.winners.includes(i)) {
        inc('victorias');
        inc(`victorias_${game}`);
      }
      const st = d.stats?.[i];
      if (st) for (const [k, n] of Object.entries(st)) inc(k, n);
    });
    // Notas de la tarde (para el humor de la siguiente partida del día).
    const day = new Date().toDateString();
    if (data.lastSession.day !== day) data.lastSession = { day, notes: {} };
    cfg.seats.forEach((s, i) => {
      const st = d.stats?.[i];
      if (!st || s.kind !== 'persona') return;
      for (const [k, n] of Object.entries(st)) {
        const key = `${k}:${s.name}`;
        data.lastSession.notes[key] = (data.lastSession.notes[key] ?? 0) + n;
      }
    });
    data.profiles.sort((a, b) => b.lastPlayed - a.lastPlayed);
  });
}

/** Ruta de animación por puntos (solo transform). Devuelve cuando termina. */
export async function walk(el: HTMLElement, pts: { x: number; y: number }[], perStep: number, onStep?: (i: number) => void): Promise<void> {
  if (!pts.length) return;
  const last = pts[pts.length - 1];
  if (perStep <= 0) {
    el.style.transform = `translate(${last.x}px, ${last.y}px)`;
    return;
  }
  el.style.willChange = 'transform';
  const frames = pts.map((p) => ({ transform: `translate(${p.x}px, ${p.y}px)` }));
  const start = el.style.transform || frames[0].transform;
  const total = Math.min(900, perStep * pts.length);
  const a = el.animate([{ transform: start }, ...frames], { duration: total, easing: 'linear', fill: 'forwards' });
  if (onStep) {
    const step = total / pts.length;
    pts.forEach((_, i) => setTimeout(() => onStep(i), step * (i + 1) - 10));
  }
  await a.finished.catch(() => undefined);
  el.style.transform = `translate(${last.x}px, ${last.y}px)`;
  a.cancel();
  el.style.willChange = '';
}

/** Salto en arco de un punto a otro (oca, damas, cambio de sitio). */
export async function arc(el: HTMLElement, from: { x: number; y: number }, to: { x: number; y: number }, ms: number, height = 120): Promise<void> {
  if (ms <= 0) {
    el.style.transform = `translate(${to.x}px, ${to.y}px)`;
    return;
  }
  el.style.willChange = 'transform';
  const frames = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * height;
    return { transform: `translate(${x}px, ${y}px)` };
  });
  const a = el.animate(frames, { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
  await a.finished.catch(() => undefined);
  el.style.transform = `translate(${to.x}px, ${to.y}px)`;
  a.cancel();
  el.style.willChange = '';
}
