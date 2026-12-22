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
import { speak } from '../core/voice';
import { h } from '../ui/dom';
import { confetti, setFxLayer } from '../ui/fx';
import { SceneLayer, nowScene, sceneSvg, type SceneState } from '../ui/scenes';
import { dieSvg, tokenSvg } from '../ui/shapes';
import { bakeImg, prebake, ready } from '../ui/bake';
import type { Diploma, GameId, PanelButton, Summary, TableConfig } from './types';
import { showDiploma } from '../screens/diploma';
import { openPause } from '../screens/pause';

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
}

/**
 * Prepara la mesa y el tablero de una partida que está a punto de empezar (pantalla de reglas,
 * diploma con «Otra partida»). Poco a poco, para que el mando siga respondiendo mientras tanto.
 */
let warming = 0;
export function warmTable(def: GameDef<any>, cfg: TableConfig): void {
  const turn = ++warming;
  const jobs: (() => void)[] = [() => prebake(sceneSvg(def.id, nowScene(2, false), def.boardW ?? 1100), 1920, 1080)];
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
    this.scene = new SceneLayer(game, boardW);
    this.board = h('div', { class: 'board-area', style: `width:${boardW}px` });
    this.fx = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.turnBox = h('div', { class: 'turn' });
    this.diceBox = h('div', { class: 'dice' });
    this.msgBox = h('div', { class: 'msg', 'aria-live': 'polite' });
    this.actions = h('div', { class: 'actions' });
    this.side = h('div', { class: 'side-in' });
    this.panel = h('div', { class: boardW > 972 ? 'panel paper narrow' : 'panel paper', style: `left:${96 + boardW + 28}px;width:${1824 - 96 - boardW - 28}px` }, this.turnBox, this.diceBox, this.msgBox, this.side, this.actions);
    if (game === 'oca' || game === 'parchis' || game === 'mentiroso' || game === 'poker' || game === 'escoba' || game === 'cinquillo' || game === 'siete' || game === 'burro' || game === 'pocha' || game === 'cuenta' || game === 'oveja' || game === 'entendedor' || game === 'veo' || game === 'tinta' || game === 'intruso' || game === 'cambio' || game === 'chinchon' || game === 'impostor' || game === 'ahorcado' || game === 'flota' || game === 'tute' || game === 'chinas') this.panel.classList.add('with-scores');
    this.el = h('div', { class: 'screen' }, this.scene.el, this.board, this.panel, this.fx);
    setFxLayer(this.fx);
    void this.scene.set(nowScene(2, false));
    app.ambient(game);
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

  /** Mensaje del panel (y la voz, si está activa). `saying`: dicho o frase de humor, en cursiva. */
  say(text: string, saying = '', voice = true): void {
    this.msgBox.replaceChildren(h('span', {}, text), saying ? h('span', { class: 'say' }, `«${saying}»`) : '');
    if (voice) speak(saying ? `${text}. ${saying}` : text);
  }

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
    // Ronda de la tarde de juegos: se apunta y el diploma lleva a la clasificación.
    const tarde = this.app.save.data.tarde;
    if (tarde && tarde.tableId === this.table.id) {
      this.app.save.update((s) => s.tarde && (s.tarde = recordRound(s.tarde, d.winners)));
      showDiploma(this.app, this.cfg, this.table.game, d, { next: { label: 'Ver la clasificación', go: () => void import('../screens/tarde').then((m) => this.app.show(m.hubScreen(this.app))) } });
      return;
    }
    const cfg = this.cfg;
    void import('./registry').then((m) => warmTable(m.REGISTRY[cfg.game], cfg));
    showDiploma(this.app, cfg, this.table.game, d, { again: { label: 'Otra partida', go: () => void import('../screens/setup').then((m) => m.playAgain(this.app, cfg)) } });
  }

  destroy(): void {
    this.alive = false;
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
