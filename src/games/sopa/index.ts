/**
 * Sopa de letras en la tele. Con mando: por turnos, OK en la primera letra y OK en la última (o
 * clic y clic con el ratón); si no es una palabra de la lista, pasa el turno. Con móviles: todos a
 * la vez, cada uno en su móvil marcando con el dedo; quien la encuentra primero se la lleva.
 */
import { dibujoSvg } from '../todos/dibujos';
import type { App } from '../../app';
import { IDENTITIES, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, SopaPhoneView } from '../../remote/protocol';
import { h } from '../../ui/dom';
import { stars } from '../../ui/fx';
import { tokenSvg } from '../../ui/shapes';
import { GameView, type GameDef, pausedMsg, type Voz } from '../base';
import type { Summary, TableConfig } from '../types';
import { claim, create, finished, line, remaining, type Level, type SState } from './rules';
import { challenge } from './retos';
import { stageScene } from './escenas';
import { decorate } from './arte';
import { cardArt } from '../../ui/cards';
import { gameGuide } from '../guide';
import { THEMES } from './words';

const BW = 1100;
const BX = 96;
const BY = 54;
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const MISS = [
  'Ahí no pone nada… o eso dice el diccionario.',
  'Casi, casi. Pero no.',
  'Esa palabra no está en la lista.',
  'Las letras bailan, ¿verdad?',
];
const FOUND = ['¡Bien visto!', '¡Qué vista!', 'Ni con gafas se encuentra tan rápido.', '¡Esa estaba escondida!'];

/** Qué hacer con el mando de la tele (en el móvil se toca). */
const CON_MANDO = {
  partidas: 'OK en una mitad y OK en la otra.',
  mercado: 'OK en un objeto de la lista.',
  diferencias: 'OK en un dibujo que no sea igual en los dos lados.',
} as const;

/** Lo encontrado, dicho con palabras: en las diferencias, los dos dibujos que no coinciden. */
const label = (s: SState, w: SState['words'][number]) => (s.mode === 'diferencias' ? `${s.grid[w.cells[0]]} y ${s.grid[w.cells[1]]}` : w.w);

class SopaView extends GameView<SState> implements RemoteGame {
  phones: PhoneTable | null = null;
  grid: HTMLElement;
  marks: SVGSVGElement;
  cells: HTMLElement[] = [];
  cell = 60;
  ox = 0;
  oy = 0;
  /** Alto del dibujo. Las diferencias son dos láminas de pie que aprovechan todo el alto de la tele. */
  tall = 0;
  start: number | null = null;
  /** Última casilla que pulsó una persona: el cursor sigue por ahí en el turno siguiente. */
  lastPick = 0;
  lastText = '';
  flowing = false;
  cooldown = new Map<number, number>();
  botTimer = 0;

  constructor(app: App, table: SavedTable) {
    super(app, table, table.game, BW);
    const s = this.state;
    this.cell = Math.floor(Math.min((BW - 40) / s.cols, (972 - 40) / s.rows));
    this.ox = Math.round((BW - this.cell * s.cols) / 2);
    this.tall = s.mode === 'diferencias' ? 900 : this.cell * s.rows;
    this.oy = Math.round((972 - this.tall) / 2);
    this.marks = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.marks.setAttribute('class', 'sopa-marks');
    this.marks.setAttribute('width', String(BW));
    this.marks.setAttribute('height', '972');
    this.grid = h('div', { class: 'sopa-grid' });
    this.board.append(
      h('div', {
        class: 'sopa-paper',
        style: `left:${this.ox - 14}px;top:${this.oy - 14}px;width:${this.cell * s.cols + 28}px;height:${this.tall + 28}px`,
      }),
      this.marks,
      this.grid,
    );
    this.panel.classList.add('sopa-panel');
    if (this.remote) this.phones = new PhoneTable(this);
    this.buildCells();
    this.render();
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

  commit(state: SState): void {
    super.commit(state);
    this.phones?.hub.publish();
  }

  say(text: string, saying = '', voice: Voz = true): void {
    super.say(text, saying, voice);
    if (!/^(Cada uno escanea)/.test(text)) this.lastText = saying ? `${text} «${saying}»` : text;
    this.phones?.hub.publish();
  }

  center(i: number): { x: number; y: number } {
    const s = this.state;
    return { x: this.ox + (i % s.cols) * this.cell + this.cell / 2, y: this.oy + Math.floor(i / s.cols) * this.cell + this.cell / 2 };
  }

  buildCells(): void {
    const s = this.state;
    const fs = Math.round(this.cell * (s.mode === 'partidas' ? 0.29 : 0.72));
    this.cells = s.grid.map((ch, i) => {
      const c = this.center(i);
      const style = `left:${c.x - this.cell / 2}px;top:${c.y - this.cell / 2}px;width:${this.cell}px;height:${this.cell}px;font-size:${fs}px`;
      if (this.remote) return h('div', { class: 'sopa-cell', style }, ch);
      return h(
        'button',
        {
          class: 'sopa-cell focusable',
          type: 'button',
          style,
          'data-focus-key': `s-${i}`,
          'aria-label': `Letra ${ch}`,
          onclick: () => this.pickCell(i),
        },
        ch,
      );
    });
    if (s.mode) this.grid.classList.add(s.mode);
    if (s.mode) this.cells.forEach((cell, i) => decorate(cell, s.grid[i], i, s.mode!));
    this.grid.replaceChildren(...this.cells);
    if (s.mode === 'mercado' || s.mode === 'diferencias') {
      this.grid.style.cssText = `left:${this.ox}px;top:${this.oy}px;width:${s.cols*this.cell}px;height:${this.tall}px`;
      stageScene(this.grid, s.scene ?? 'plaza', s.mode === 'diferencias', false, s.mode === 'diferencias' ? Math.round((600 * this.tall) / (s.cols * this.cell * 0.495)) : 600);
    }
  }

  color(seat: number): string {
    return IDENTITIES[this.seat(seat).identity].color;
  }

  render(): void {
    const s = this.state;
    const r = this.cell * 0.42;
    const caps = s.words
      .filter((w) => w.by !== null)
      .map((w) => {
        const a = this.center(w.cells[0]);
        const b = this.center(w.cells[w.cells.length - 1]);
        return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${this.color(w.by!)}" stroke-opacity=".55" stroke-width="${r * 2}" stroke-linecap="round"/>`;
      })
      .join('');
    this.marks.innerHTML = s.mode ? '' : caps;
    for (const w of s.words) if (w.by !== null) for (const i of w.cells) this.cells[i]?.classList.add('done');
    // Panel: quién va ganando y la lista de palabras.
    const order = this.cfg.seats.map((_, i) => i);
    const scores = h(
      'div',
      { class: 'sopa-scores' },
      ...order.map((i) =>
        h(
          'span',
          { class: `sopa-score${!this.remote && i === s.turn ? ' on' : ''}` },
          h('span', { html: tokenSvg(this.seat(i).identity, 36) }),
          h('span', { class: 'sopa-name' }, this.name(i)),
          h('strong', {}, String(s.scores[i])),
        ),
      ),
    );
    const words = h(
      'div',
      { class: 'sopa-words' },
      ...s.words.map((w, i) =>
        h('span', { class: w.by !== null ? 'got' : '', style: w.by !== null ? `--c:${this.color(w.by)}` : '' }, s.gold && !i ? '★ ' + w.w : w.w),
      ),
    );
    if (s.mode === 'diferencias') {
      // Siete huecos: cada uno se llena con la ficha de quien encuentra la diferencia.
      const found = s.words.filter((w) => w.by !== null);
      words.className = 'sopa-huecos';
      words.replaceChildren(...s.words.map((_, i) => h('span', found[i] ? { html: tokenSvg(this.seat(found[i].by!).identity, 64) } : {})));
    }
    this.setSide(scores, words);
    this.side.classList.remove('two');
  }

  count(): string {
    const s = this.state;
    const rounds = Number(this.cfg.variants.rondas ?? 1);
    const n = remaining(s);
    return (rounds > 1 ? `Ronda ${s.round ?? 1}/${rounds} · ` : '') + (n === 0 ? '¡Todo encontrado!' : n === 1 ? 'Falta 1' : `Faltan ${n}`);
  }

  /** Casilla libre más cercana a la última pulsada (y no siempre la primera del tablero). */
  nextFocus(): HTMLElement | undefined {
    const { cols } = this.state;
    const far = (i: number) => Math.abs((i % cols) - (this.lastPick % cols)) + Math.abs(Math.floor(i / cols) - Math.floor(this.lastPick / cols));
    let best = -1;
    // En la sopa las letras se cruzan: una casilla ya usada también sirve.
    this.cells.forEach((c, i) => {
      if (this.state.mode && c.classList.contains('done')) return;
      if (best < 0 || far(i) < far(best)) best = i;
    });
    return this.cells[Math.max(0, best)];
  }

  cancelSelection(): boolean {
    if (this.start === null) return false;
    this.cells[this.start]?.classList.remove('sel');
    this.start = null;
    this.say(this.state.mode ? 'Elige el primer fragmento.' : `${this.name(this.state.turn)}: OK en la primera letra.`, '', false);
    return true;
  }

  // ---------- Flujo ----------

  resume(): void {
    if (!this.alive) return;
    void this.flow();
  }

  async flow(): Promise<void> {
    if (this.flowing) return;
    if (finished(this.state)) {
      void this.end();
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
      this.say(
        this.state.mode
          ? gameGuide(this.state.mode).steps[0]
          : '¡A buscar! Cada uno en su móvil: se marca con el dedo de la primera a la última letra.',
        '',
        false,
      );
      this.standardActions([]);
      this.scheduleBots();
      return;
    }
    const s = this.state;
    this.turnTick(remaining(s) <= 2);
    this.setTurn(s.turn, this.count());
    if (this.isMachine(s.turn)) {
      this.standardActions([]);
      this.say(`${this.name(s.turn)} busca…`, '', false);
      this.later(this.thinkTime() + 1500, () => this.machineTry());
      return;
    }
    this.start = null;
    this.say(s.mode ? `${this.name(s.turn)}: ${CON_MANDO[s.mode]}` : `${this.name(s.turn)}: OK en la primera letra de una palabra y OK en la última.`, '', false);
    this.standardActions([]);
    const first = this.nextFocus();
    setTimeout(() => first?.isConnected && first.focus({ preventScroll: true }), 30);
  }

  pickCell(i: number): void {
    if (this.busy || this.remote || this.isMachine(this.state.turn)) return;
    this.lastPick = i;
    if (this.state.mode && this.state.mode !== 'partidas') {
      this.tryClaim(this.state.turn, i, i, true);
      return;
    }
    if (this.start === null) {
      this.start = i;
      this.cells[i].classList.add('sel');
      this.sfx('click');
      this.say(this.state.mode ? 'Elige el otro fragmento.' : 'OK en la última letra. Atrás para cancelar.', '', false);
      return;
    }
    const a = this.start;
    this.cells[a].classList.remove('sel');
    this.start = null;
    if (a === i) {
      this.say('Selección cancelada.', '', false);
      return;
    }
    this.tryClaim(this.state.turn, a, i, true);
  }

  /** Comprueba una línea; con turnos, si falla pasa al siguiente. */
  tryClaim(seat: number, a: number, b: number, turns: boolean): CommandReply {
    const r = claim(this.state, seat, a, b);
    if (r.kind === 'found') {
      const w = r.state.words[r.index];
      const rounds = Number(this.cfg.variants.rondas ?? 1);
      const round = r.state.round ?? 1;
      if (finished(r.state) && round < rounds && !r.state.mode) {
        const next = create(this.cfg.seats.length, r.state.level, r.state.theme, r.state.rng);
        this.commit({
          ...next,
          round: round + 1,
          gold: r.state.gold,
          scores: r.state.scores,
          found: r.state.found,
          turn: r.state.turn,
          rev: r.state.rev,
        });
        this.buildCells();
        this.render();
        this.sfx('bell');
        void this.flow();
        return { ok: true, found: true, word: w.w };
      }
      this.commit(r.state);
      this.render();
      this.sfx('xylo');
      const c = this.center(w.cells[Math.floor(w.cells.length / 2)]);
      const hit = this.cells[a];
      if (hit.parentElement?.classList.contains('escena')) stars(BX + this.ox + hit.parentElement!.offsetLeft + hit.offsetLeft + hit.offsetWidth/2, BY + this.oy + hit.parentElement!.offsetTop + hit.offsetTop + hit.offsetHeight/2);
      else stars(BX + c.x, BY + c.y);
      this.say(`${this.name(seat)} encuentra ${label(r.state, w)}.`, (turns ? null : this.quick(seat, r.state.words.filter((x) => x.by === null).length, r.state.words.length))?.texto ?? pick(FOUND));
      this.turnBox.querySelector('.sub')?.replaceChildren(this.count());
      if (finished(r.state)) void this.end();
      else if (turns) this.later(this.dur(700) || 100, () => this.flow());
      return { ok: true, found: true, word: label(r.state, w) };
    }
    if (r.kind === 'taken') {
      const w = this.state.words[r.index];
      const msg = `${this.name(w.by!)} ya encontró ${label(this.state, w)}.`;
      if (turns) this.say(msg, 'Busca otra.', false);
      return { ok: false, msg };
    }
    if (turns) {
      this.sfx('nope');
      const s = { ...this.state, turn: (this.state.turn + 1) % this.cfg.seats.length, misses: this.state.misses + 1, rev: this.state.rev + 1 };
      this.commit(s);
      this.render();
      this.say(`Ahí no hay un acierto.`, this.state.mode ? 'Prueba otra vez.' : pick(MISS));
      this.later(this.dur(1200) || 200, () => this.flow());
    } else this.cuenta([this.chispa('rapidez.precipitado', { jugador: this.name(seat) })]);
    return { ok: false, msg: this.state.mode ? 'Prueba otra vez.' : pick(MISS) };
  }

  /** La máquina: elige una palabra pendiente; en Paseo a veces se equivoca. */
  machineTry(): void {
    if (!this.alive || this.busy) return;
    const s = this.state;
    const seat = s.turn;
    const lvl = this.seat(seat).level ?? 'tertulia';
    const open = s.words.filter((w) => w.by === null);
    if (!open.length) return;
    const w = pick(open);
    const miss = Math.random() < (lvl === 'paseo' ? 0.35 : lvl === 'tertulia' ? 0.15 : 0.05);
    const end = s.mode === 'diferencias' ? w.cells[0] : miss && !s.mode ? w.cells[Math.max(1, w.cells.length - 2)] : w.cells[w.cells.length - 1];
    this.cells[w.cells[0]]?.classList.add('sel');
    this.later(this.dur(500) || 50, () => {
      this.cells[w.cells[0]]?.classList.remove('sel');
      this.tryClaim(seat, w.cells[0], end, true);
    });
  }

  /** Con móviles, las máquinas también buscan: cada cierto tiempo encuentran una. */
  scheduleBots(): void {
    const bots = this.cfg.seats.map((x, i) => (x.kind === 'maquina' ? i : -1)).filter((i) => i >= 0);
    if (!bots.length || this.botTimer) return;
    const tick = () => {
      this.botTimer = 0;
      if (!this.alive || finished(this.state)) return;
      if (this.phones?.hub.paused) {
        this.botTimer = 1;
        this.later(2000, tick);
        return;
      }
      const seat = pick(bots);
      const open = this.state.words.filter((w) => w.by === null);
      if (open.length) {
        const w = pick(open);
        this.tryClaim(seat, w.cells[0], this.state.mode === 'diferencias' ? w.cells[0] : w.cells[w.cells.length - 1], false);
      }
      const lvl = this.seat(seat).level ?? 'tertulia';
      this.botTimer = 1;
      this.later((lvl === 'paseo' ? 50000 : lvl === 'tertulia' ? 35000 : 22000) * (0.7 + Math.random() * 0.6), tick);
    };
    this.botTimer = 1;
    this.later(30000, tick);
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
    const best = Math.max(...s.scores);
    const winners = this.cfg.seats.map((_, i) => i).filter((i) => s.scores[i] === best);
    // En una línea y por orden: el diploma enseña tres datos como mucho y con seis faltaba gente.
    const order = this.cfg.seats.map((_, i) => i).sort((a, b) => s.scores[b] - s.scores[a]);
    const facts = ['Puntos: ' + order.map((i) => `${this.name(i)} ${s.scores[i]}`).join(' · ')];
    await this.finish({
      winner: winners.map((i) => this.name(i)).join(' y '),
      identity: winners.length === 1 ? this.seat(winners[0]).identity : -1,
      motto: winners.length > 1 ? 'Empate de lince' : 'Vista de lince',
      facts,
      winners,
    });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones?.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    if (this.busy || finished(this.state)) return { ok: false, msg: 'La partida ha terminado.' };
    if (cmd.t !== 'claim') return { ok: false, msg: 'Orden desconocida.' };
    const now = Date.now();
    if ((this.cooldown.get(seat) ?? 0) > now) return { ok: false, msg: 'Despacio, que no se escapan.' };
    const a = Number(cmd.a);
    const b = Number(cmd.b);
    if ((cmd.round ?? 1) !== (this.state.round ?? 1)) return { ok: false, msg: 'Ya ha empezado otra ronda.' };
    if (!this.state.mode && !line(this.state, a, b)) return { ok: false, msg: 'Tiene que ser en línea recta.' };
    const r = this.tryClaim(seat, a, b, false);
    if (!r.ok) this.cooldown.set(seat, now + 1200);
    return r;
  }

  viewFor(seat: number): SopaPhoneView {
    const s = this.state;
    const over = finished(s);
    const best = Math.max(...s.scores);
    return {
      game: 'sopa',
      mode: s.mode,
      scene: s.scene,
      round: s.round,
      cols: s.cols,
      rows: s.rows,
      grid: s.grid,
      words: s.words.map((w, i) => ({
        w: s.gold && !i ? '★ ' + w.w : w.w,
        cells: w.by !== null ? w.cells : null,
        color: w.by !== null ? this.color(w.by) : null,
        name: w.by !== null ? this.name(w.by) : '',
        mine: w.by === seat,
      })),
      players: this.cfg.seats.map((_, i) => ({ name: this.name(i), color: this.color(i), score: s.scores[i], found: s.found[i], me: i === seat })),
      last: this.lastText,
      over,
      result: over
        ? `${s.scores.filter((x) => x === best).length > 1 ? 'Ganan' : 'Gana'} ${this.cfg.seats
            .map((_, i) => i)
            .filter((i) => s.scores[i] === best)
            .map((i) => this.name(i))
            .join(' y ')}`
        : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones?.destroy();
  }
}

function summary(cfg: TableConfig, s: SState): Summary {
  const names = cfg.seats.map((x, i) => x.name.trim() || `Jugador ${i + 1}`);
  const best = Math.max(...s.scores);
  return {
    line: names.map((n, i) => `${n} ${s.scores[i]}`).join(', '),
    leader: best > 0 ? `Va primero ${names[s.scores.indexOf(best)]}` : null,
    facts: [s.mode ? gameGuide(cfg.game).title : (THEMES[s.theme]?.name ?? 'Variado') + ' · ' + s.level, `Faltan ${remaining(s)}`],
  };
}

function thumb(_cfg: TableConfig, s: SState): string {
  const c = 200 / Math.max(s.cols, s.rows);
  const ox = (200 - c * s.cols) / 2;
  const oy = (200 - c * s.rows) / 2;
  // En los retos cada casilla lleva una palabra entera, no una letra: se pinta su dibujo
  // (mercadillo, diferencias) o la sílaba en pequeño (palabras partidas).
  const size = s.mode ? Math.min(c * 0.7, (c * 1.2) / Math.max(...s.grid.map((g) => [...g].length))) : c * 0.7;
  const txt = s.grid
    .map((ch, i) => {
      const x = ox + (i % s.cols) * c;
      const y = oy + Math.floor(i / s.cols) * c;
      const pic = s.mode && s.mode !== 'partidas' ? dibujoSvg(ch, x + c * 0.1, y + c * 0.1, c * 0.8) : '';
      if (pic) return pic;
      if (s.mode && s.mode !== 'partidas') return `<circle cx="${x + c / 2}" cy="${y + c / 2}" r="${c * 0.28}" fill="#F7D046" stroke="#2B211B" stroke-width="2"/>`;
      return `<text x="${x + c / 2}" y="${y + c / 2 + size * 0.36}" font-size="${size}" text-anchor="middle" font-family="sans-serif" font-weight="700" fill="#2B211B">${ch}</text>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#FFF8E7"/>${txt}</svg>`;
}

export const SOPA: GameDef<SState> = {
  id: 'sopa',
  name: 'Sopa de letras',
  min: 1,
  max: 6,
  create: (cfg, seed) =>
    cfg.game === 'sopa'
      ? {
          gold: cfg.variants.oro === 'si',
          ...create(
            cfg.seats.length,
            (['facil', 'media', 'dificil'].includes(cfg.variants.nivel) ? cfg.variants.nivel : 'facil') as Level,
            cfg.variants.tema ?? 'variado',
            seed,
          ),
        }
      : challenge(cfg.game as import('./retos').Challenge, cfg.seats.length, seed, cfg.variants.escena),
  summary,
  thumb,
  view: SopaView,
};
