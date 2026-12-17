import { goose } from '../../ui/materials';
/** La Oca en pantalla: espiral de 63 casillas, dichos de siempre y festejos de plumas. */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, OcaPhoneView } from '../../remote/protocol';
import type { SavedTable } from '../../core/save';
import { bakeImg } from '../../ui/bake';
import { h } from '../../ui/dom';
import { bubble, cloud, feathers, hop, stars } from '../../ui/fx';
import { tokenSvg } from '../../ui/shapes';
import { arc, GameView, walk, type GameDef } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { create, DEFAULT_VARIANTS, OCAS, QUICK_VARIANTS, roll, SPECIAL, type OcaVariants, type OState, type OStep } from './rules';

const BX = 96;
const BY = 54;
/**
 * Tablero ancho (1100 × 972): un circuito en espiral redondeada que entra hacia el jardín de la
 * oca, en el centro. Las casillas son losas a lo largo del camino, todas a la misma distancia.
 */
const BW = 1100;
const PS = 52;
const CX = BW / 2;
const CY = 486;
/** Medio ancho y medio alto de la vuelta exterior, cuánto se estrecha cada vuelta y cuántas vueltas. */
const RX = 492;
const RY = 432;
const LANE = 124;
const TURNS = 2.5;
/** Curvatura de las esquinas (1 = elipse; menos de 1 = más cuadrada). */
const ROUND = 0.62;
const STONE = 76;

function spiralAt(t: number): { x: number; y: number } {
  const shrink = (LANE * t) / (2 * Math.PI);
  const c = Math.cos(t);
  const s = Math.sin(t);
  const f = (v: number) => Math.sign(v) * Math.abs(v) ** ROUND;
  return { x: CX + (RX - shrink) * f(c), y: CY + (RY - shrink) * f(s) };
}

/** Puntos del camino (muy juntos) y las 63 casillas repartidas por igual; la 63 en el centro. */
const ROAD: { x: number; y: number }[] = [];
const SQ: { x: number; y: number }[] = [];
(() => {
  const T = TURNS * 2 * Math.PI;
  const N = 3000;
  const len: number[] = [0];
  for (let i = 0; i <= N; i++) {
    ROAD.push(spiralAt((T * i) / N));
    if (i) len.push(len[i - 1] + Math.hypot(ROAD[i].x - ROAD[i - 1].x, ROAD[i].y - ROAD[i - 1].y));
  }
  const step = len[N] / 62;
  let j = 0;
  for (let n = 0; n <= 62; n++) {
    const want = n * step;
    while (j < N && len[j + 1] < want) j++;
    SQ.push({ x: ROAD[j].x, y: ROAD[j].y });
  }
  SQ.push({ x: CX + 8, y: CY });
})();

const INK = '#2B211B';

function variantsOf(cfg: TableConfig): OcaVariants {
  const v = cfg.variants;
  const base: OcaVariants = {
    ...DEFAULT_VARIANTS,
    dados: v.dados === '1' ? 1 : 2,
    primera: v.primera === 'si',
    pozo: v.pozo === '2' ? '2' : 'rescate',
    carcel: v.carcel === '3' ? '3' : v.carcel === 'rescate' ? 'rescate' : '2',
    posada: v.posada === '2' ? '2' : '1',
    muerte: v.muerte === 'oca' ? 'oca' : 'uno',
    llegada: v.llegada === 'pasar' ? 'pasar' : 'rebote',
    puentes: v.puentes === 'doce' ? 'doce' : 'ida',
  };
  return cfg.quick ? { ...base, ...QUICK_VARIANTS } : base;
}

/** Lados (fichas): uno por equipo o uno por asiento. */
function sidesOf(cfg: TableConfig): number[][] {
  return cfg.teams ?? cfg.seats.map((_, i) => [i]);
}

function center(n: number): { x: number; y: number } {
  return SQ[Math.max(0, Math.min(63, n))];
}

const COLORS: Record<string, string> = {
  oca: '#7CCB8F', puente: '#4FA3E0', posada: '#F7D046', dados: '#F26B5B', pozo: '#26A69A', laberinto: '#E2557C', carcel: '#B9A58A', muerte: '#5C4A3C', jardin: '#F7D046',
};

function icon(kind: string, x: number, y: number): string {
  const t = `transform="translate(${x} ${y})"`;
  switch (kind) {
    case 'oca':
      return `<g ${t}><g transform="scale(.78)">${goose()}</g></g>`;
    case 'puente':
      return `<g ${t}><path d="M-34 21Q-26 14 -17 21T0 21T17 21T34 21" fill="none" stroke="#16649c" stroke-width="5"/><path d="M-32 12V-9Q0 -32 32 -9V12H18Q0 -22 -18 12Z" fill="#ca733d" stroke="${INK}" stroke-width="3"/><path d="M-6 -19L-4 -6H4L6 -19Z" fill="#ffe4a0" stroke="${INK}" stroke-width="2"/></g>`;
    case 'posada':
      return `<g ${t}><rect x="-20" y="-6" width="40" height="28" fill="#F3E6C8" stroke="${INK}" stroke-width="3"/><path d="M-26 -4 L0 -24 L26 -4 Z" fill="#D7322B" stroke="${INK}" stroke-width="3"/><rect x="-6" y="6" width="12" height="16" fill="#8B5A2B" stroke="${INK}" stroke-width="2"/></g>`;
    case 'dados':
      return `<g ${t}><rect x="-18" y="-18" width="36" height="36" rx="7" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="-8" cy="-8" r="4" fill="${INK}"/><circle cx="0" cy="0" r="4" fill="${INK}"/><circle cx="8" cy="8" r="4" fill="${INK}"/></g>`;
    case 'pozo':
      return `<g ${t}><path d="M-19 0V-22H19V0M0 -22V-2" stroke="${INK}" stroke-width="5" fill="none"/><path d="M-25 0V20Q0 31 25 20V0Z" fill="#bb8661" stroke="${INK}" stroke-width="3"/><path d="M-24 10Q0 20 24 10M0 15V24" fill="none" stroke="${INK}" stroke-width="2"/><ellipse rx="25" ry="8" fill="#24507a" stroke="${INK}" stroke-width="3"/></g>`;
    case 'laberinto':
      return `<g ${t} fill="none" stroke="${INK}" stroke-width="4"><rect x="-20" y="-20" width="40" height="40"/><path d="M-12 -12 H12 V12 H-4 V-4 H4"/></g>`;
    case 'carcel':
      return `<g ${t}><rect x="-20" y="-20" width="40" height="40" fill="#E9DDC4" stroke="${INK}" stroke-width="3"/><path d="M-10 -20 V20 M0 -20 V20 M10 -20 V20" stroke="${INK}" stroke-width="4"/></g>`;
    case 'muerte':
      return `<g ${t}><path d="M-18 0 A18 18 0 1 1 18 0 L14 10 L14 20 L-14 20 L-14 10 Z" fill="#FFF8E7" stroke="${INK}" stroke-width="3"/><circle cx="-7" cy="-1" r="5" fill="${INK}"/><circle cx="7" cy="-1" r="5" fill="${INK}"/></g>`;
    case 'jardin':
      return `<g ${t}>${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-12" rx="8" ry="13" fill="#E2557C" stroke="${INK}" stroke-width="2" transform="rotate(${a})"/>`).join('')}<circle r="7" fill="#F7D046" stroke="${INK}" stroke-width="2"/></g>`;
  }
  return '';
}

function boardSvg(): string {
  const parts: string[] = [`<rect x="0" y="0" width="${BW}" height="972" rx="30" fill="#2E6B47"/>`];
  // Hierba moteada y el camino de tierra con su borde.
  for (let i = 0; i < 70; i++) {
    const x = (i * 157) % BW;
    const y = (i * 263) % 972;
    parts.push(`<path d="M${x} ${y}q4 -12 8 0M${x + 6} ${y}q4 -9 8 0" fill="none" stroke="#3f8a5d" stroke-width="3" stroke-linecap="round"/>`);
  }
  const d = ROAD.filter((_, i) => i % 6 === 0 || i === ROAD.length - 1).map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
  parts.push(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="${STONE + 26}" stroke-linecap="round" stroke-linejoin="round"/>`);
  parts.push(`<path d="${d}" fill="none" stroke="#B9874F" stroke-width="${STONE + 18}" stroke-linecap="round" stroke-linejoin="round"/>`);
  parts.push(`<path d="${d}" fill="none" stroke="#D2A66B" stroke-width="${STONE - 6}" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>`);
  // El jardín del centro.
  const g = SQ[63];
  parts.push(`<circle cx="${g.x}" cy="${g.y}" r="92" fill="${INK}"/><circle cx="${g.x}" cy="${g.y}" r="86" fill="#7CCB8F"/><circle cx="${g.x}" cy="${g.y}" r="70" fill="#F7D046" stroke="${INK}" stroke-width="3"/>`);
  for (let n = 1; n <= 62; n++) {
    const { x, y } = SQ[n];
    const k = SPECIAL[n];
    const fill = k ? COLORS[k] : n % 2 ? '#FFF8E7' : '#F3E6C8';
    const r = STONE / 2;
    parts.push(`<rect x="${x - r}" y="${y - r + 4}" width="${STONE}" height="${STONE}" rx="22" fill="#6b4524"/><rect x="${x - r}" y="${y - r}" width="${STONE}" height="${STONE}" rx="22" fill="${fill}" stroke="${INK}" stroke-width="3"/><path d="M${x - r + 16} ${y - r + 8}h${STONE - 40}" stroke="white" opacity=".55" stroke-width="5" stroke-linecap="round"/>`);
    if (k) {
      parts.push(`<g transform="translate(${x} ${y + 10}) scale(.62)">${icon(k, 0, 0)}</g>`);
      parts.push(`<text x="${x}" y="${y - 14}" text-anchor="middle" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="26" fill="${k === 'muerte' ? '#FFF8E7' : INK}">${n}</text>`);
    } else parts.push(`<text x="${x}" y="${y + 13}" text-anchor="middle" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="34" fill="${INK}">${n}</text>`);
  }
  parts.push(`<g transform="translate(${g.x} ${g.y - 12}) scale(1.25)">${icon('jardin', 0, 0)}</g><text x="${g.x}" y="${g.y + 48}" text-anchor="middle" font-family="Lora, serif" font-weight="700" font-size="34" fill="${INK}">63</text>`);
  const s0 = SQ[0];
  parts.push(`<text x="${s0.x}" y="${s0.y - 62}" text-anchor="middle" font-family="Lora, serif" font-weight="700" font-size="34" fill="#FFF8E7" stroke="${INK}" stroke-width="2" paint-order="stroke">Salida</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="972" viewBox="0 0 ${BW} 972">${parts.join('')}</svg>`;
}

const SAYING_SFX: Record<string, Parameters<GameView<OState>['sfx']>[0]> = {
  oca: 'quack', puente: 'water', posada: 'tavern', dados: 'dice', pozo: 'well', laberinto: 'organ', carcel: 'slam', muerte: 'bolt', jardin: 'applause',
};

const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

class OcaView extends GameView<OState> {
  sides: number[][];
  els: HTMLElement[] = [];

  constructor(app: App, table: SavedTable) {
    super(app, table, 'oca', BW);
    this.sides = sidesOf(this.cfg);
    this.board.append(bakeImg(boardSvg(), 'board-img', 'Tablero de la oca'));
    const layer = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.board.append(layer);
    this.els = this.sides.map((m) => {
      const el = h('div', { class: 'piece' });
      el.append(bakeImg(tokenSvg(this.seat(m[0]).identity, PS), '', ''));
      layer.append(el);
      return el;
    });
  }

  /** Quién tira ahora dentro del lado (los equipos se turnan). */
  member(side: number, s = this.state): number {
    const m = this.sides[side];
    return m[s.stats[side].tiradas % m.length];
  }

  sideName(side: number): string {
    return this.sides[side].map((i) => this.name(i)).join(' y ');
  }

  /** Frases cortas incluso con dos equipos de tres nombres largos. */
  private sideLabel(side: number): string {
    return this.sides[side].length > 1 ? `Equipo ${side + 1}` : this.sideName(side);
  }

  slotPos(side: number, sq: number, s = this.state): { x: number; y: number } {
    const c = center(sq);
    const here = s.pos.map((p, i) => (p === sq ? i : -1)).filter((i) => i >= 0);
    const k = Math.max(0, here.indexOf(side));
    const n = Math.max(1, here.length);
    const cols = n <= 2 ? n : 3;
    const rows = Math.ceil(n / cols);
    const dx = (k % cols) - (cols - 1) / 2;
    const dy = Math.floor(k / cols) - (rows - 1) / 2;
    return { x: c.x - PS / 2 + dx * 34, y: c.y - PS / 2 + dy * 34 + 6 };
  }

  render(): void {
    this.updatePositions();
    if (this.state.rolled.length) void this.showDice(this.state.rolled);
  }

  private updatePositions(): void {
    const s = this.state;
    s.pos.forEach((p, i) => {
      const q = this.slotPos(i, p);
      this.els[i].style.transform = `translate(${q.x}px, ${q.y}px)`;
    });
    this.setScores(
      s.pos.map((p, i) => {
        let score = p ? `Casilla ${p}` : 'Salida';
        if (s.wait[i] < 0) score = `${p} · ${s.trap[i] === 'pozo' ? 'Pozo' : 'Cárcel'}`;
        if (s.wait[i] > 0) score = `${p} · ${s.wait[i]} sin tirar`;
        const members = this.sides[i];
        const names = members.map((m) => seatName(this.seat(m))).join(' y ');
        const name = members.length > 1 ? `${i + 1} · ${names}` : names;
        return { seat: members[0], name, score };
      }),
      s.turn,
    );
    const m = this.member(s.turn);
    this.setTurn(m, '', `Turno de ${this.name(m)}`);
  }

  cancelSelection(): boolean {
    return false;
  }

  pauseExtras(): PanelButton[] {
    return [{ label: 'Ver qué hace cada casilla', key: 'leyenda', onClick: () => void this.legend() }];
  }

  async legend(): Promise<void> {
    await this.app.notice(
      'Las casillas',
      'Oca: saltas a la siguiente y vuelves a tirar. Puentes (6 y 12): saltas y tiras. Posada (19): pierdes turno. Dados (26 y 53): saltas al otro y tiras. Pozo (31) y cárcel (52): esperas. Laberinto (42): vuelves a la 30. Muerte (58): a empezar. Jardín de la oca (63): ¡gana!',
    );
  }

  resume(): void {
    if (!this.alive) return;
    const s = this.state;
    this.busy = false;
    if (s.phase === 'over') {
      void this.end();
      return;
    }
    this.turnTick(s.pos.some((p) => p >= 50));
    const m = this.member(s.turn);
    if (this.isMachine(m)) {
      this.standardActions([]);
      this.later(this.thinkTime(), () => void this.doRoll());
    } else if (this.app.settings.autoRoll) {
      this.standardActions([]);
      this.later(800, () => void this.doRoll());
    } else {
      this.standardActions([{ label: 'Tirar los dados', key: 'roll', primary: true, onClick: () => void this.doRoll() }], 'roll');
    }
  }

  async doRoll(): Promise<void> {
    if (this.busy || this.state.phase !== 'roll') return;
    this.busy = true;
    this.setActions([{ label: 'Menú', key: 'menu', onClick: () => this.pause() }]);
    const r = roll(this.state);
    await this.showDice(r.state.rolled, true);
    const side = this.state.turn;
    const who = this.name(this.member(side));
    const total = r.state.rolled.reduce((a, b) => a + b, 0);
    this.say(`${who} saca ${total}.`, '', false);
    await this.play(r.steps, r.state);
    this.commit(r.state);
    this.updatePositions(); // Conserva los dados que se acaban de animar.
    if (r.state.phase === 'over') {
      await this.end();
      return;
    }
    if (r.state.turn === side) this.say(`${this.sideLabel(side)} vuelve a tirar.`, r.steps.some((x) => x.t === 'special' && x.kind === 'oca') ? 'De oca a oca y tiro porque me toca' : '', false);
    await this.wait(this.dur(500));
    this.resume();
  }

  async play(steps: OStep[], after: OState): Promise<void> {
    const cur = (i: number) => {
      const m = this.els[i].style.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px\)/);
      return m ? { x: Number(m[1]), y: Number(m[2]) } : { x: 0, y: 0 };
    };
    const tmp: OState = { ...this.state, pos: [...this.state.pos] };
    for (const st of steps) {
      if (st.t === 'walk') {
        tmp.pos[st.side] = st.to;
        const pts = st.path.map((p) => ({ x: center(p).x - PS / 2, y: center(p).y - PS / 2 + 6 }));
        await walk(this.els[st.side], pts, this.dur(110), () => this.sfx('toc'));
        const q = this.slotPos(st.side, st.to, tmp);
        this.els[st.side].style.transform = `translate(${q.x}px, ${q.y}px)`;
      } else if (st.t === 'special') {
        const c = center(st.square);
        this.sfx(SAYING_SFX[st.kind] ?? 'bell');
        if (st.kind === 'oca') feathers(BX + c.x, BY + c.y);
        else if (st.kind === 'pozo' || st.kind === 'muerte') cloud(BX + c.x - 60, BY + c.y - 40);
        else if (st.kind === 'jardin') stars(BX + c.x, BY + c.y, true);
        else bubble(st.kind === 'carcel' ? '¡Clonc!' : st.kind === 'posada' ? '¡Zzz!' : '¡Hala!', BX + c.x, BY + c.y - 60);
        this.say(`${this.sideLabel(st.side)}: casilla ${st.square}.`, st.saying);
        await this.wait(this.dur(900) || 400);
      } else if (st.t === 'jump') {
        tmp.pos[st.side] = st.to;
        const q = this.slotPos(st.side, st.to, tmp);
        await arc(this.els[st.side], cur(st.side), q, this.dur(700), 140);
      } else if (st.t === 'rescue') {
        this.say(`¡${this.sideLabel(st.side)} rescata a ${this.sideLabel(st.rescued)}!`, pick(['Gracias, que ya hacía frío.', 'Uno sale, otro entra.']));
        await this.wait(this.dur(900) || 400);
      } else if (st.t === 'skip') {
        this.say(`${this.sideLabel(st.side)} no tira esta vez.`, st.left ? `Le queda ${st.left} ${st.left === 1 ? 'turno' : 'turnos'}.` : 'Ya puede salir.', false);
        await this.wait(this.dur(800) || 300);
      }
    }
    void after;
  }

  async end(): Promise<void> {
    const s = this.state;
    const w = s.winner >= 0 ? s.winner : 0;
    hop(this.els[w], 0, 40, true);
    const st = s.stats[w];
    const facts = [`${st.tiradas} tiradas`, `${st.ocas} ${st.ocas === 1 ? 'oca' : 'ocas'} por el camino`];
    if (st.percances) facts.push(`Y ${st.percances} ${st.percances === 1 ? 'percance' : 'percances'}`);
    const stats: Record<number, Record<string, number>> = {};
    s.stats.forEach((x, i) => this.sides[i].forEach((seat) => (stats[seat] = { ocas: x.ocas, pozo: x.pozo, muerte: x.muerte })));
    await this.finish({ winner: this.sideName(w), identity: this.seat(this.sides[w][0]).identity, motto: '¡Al jardín de la oca!', facts, winners: this.sides[w], stats });
  }
}

/**
 * La Oca «Cada uno con su móvil»: el móvil es el cubilete. Quien tiene el turno pulsa «¡Tirar!» en
 * su móvil y la ficha avanza sola en la tele. Desde la tele también se puede tirar por alguien.
 */
class OcaRemoteView extends OcaView implements RemoteGame {
  phones: PhoneTable;
  flowing = false;
  lastText = '';

  constructor(app: App, table: SavedTable) {
    super(app, table);
    this.phones = new PhoneTable(this);
    this.undoState = null;
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (this.alive && !this.busy) this.showTurn();
  }

  commit(state: OState): void {
    super.commit(state);
    this.phones?.hub.publish();
  }

  standardActions(extra: PanelButton[], focus?: string): void {
    this.undoState = null;
    super.standardActions(extra, focus);
  }

  say(text: string, saying = '', voice = true): void {
    super.say(text, saying, voice);
    if (!/^(Le toca a|Cada uno escanea)/.test(text)) this.lastText = saying ? `${text} «${saying}»` : text;
    this.phones?.hub.publish();
  }

  pause(): void {
    this.phones.pause(this.pauseExtras(), () => this.resume());
  }

  swapSeat(i: number, seat: Seat): void {
    this.phones.swapSeat(i, seat);
    super.swapSeat(i, seat);
  }

  key(): string {
    const s = this.state;
    return `${s.stats.reduce((a, x) => a + x.tiradas, 0)}.${s.turn}.${s.pos.join('-')}`;
  }

  showTurn(): void {
    const s = this.state;
    if (s.phase === 'over') return;
    const m = this.member(s.turn);
    if (this.isMachine(m)) return;
    const st = this.phones.status(m);
    this.setTurn(m, st === 'Con su móvil' ? 'Tira desde su móvil' : st);
  }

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
      this.render();
      ok = await this.phones.ensure();
    } finally {
      this.flowing = false;
    }
    if (!this.alive) return;
    if (!ok) {
      this.pause();
      return;
    }
    const s = this.state;
    if (s.phase === 'over') {
      void this.end();
      return;
    }
    const m = this.member(s.turn);
    if (this.isMachine(m)) {
      super.resume();
      return;
    }
    this.busy = false;
    this.turnTick(s.pos.some((p) => p >= 50));
    this.showTurn();
    this.say(`Le toca a ${this.name(m)}.`, '¡A tirar desde el móvil!', false);
    // Por si el móvil se queda sin batería: también se puede tirar desde la tele.
    this.standardActions([{ label: 'Tirar desde la tele', key: 'roll', onClick: () => void this.doRoll() }]);
  }

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (cmd.t !== 'roll') return { ok: false };
    const s = this.state;
    if (this.phones.hub.paused || this.app.hasDialog()) return { ok: false, msg: 'La mesa está en pausa.' };
    if (s.phase !== 'roll') return { ok: false, msg: 'La partida ha terminado.' };
    if (this.member(s.turn) !== seat) return { ok: false, msg: `Ahora le toca a ${this.name(this.member(s.turn))}.` };
    if (this.busy || this.flowing) return { ok: false, retry: true, msg: 'Un momento, que la ficha aún va andando.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Esa tirada ya pasó.' };
    void this.doRoll();
    return { ok: true };
  }

  viewFor(seat: number): OcaPhoneView {
    const s = this.state;
    const m = this.member(s.turn);
    const myTurn = s.phase === 'roll' && m === seat && !this.busy;
    const winner = s.winner >= 0 ? this.sideName(s.winner) : '';
    return {
      game: 'oca',
      key: this.key(),
      phase: s.phase === 'over' ? 'over' : 'play',
      myTurn,
      turnName: this.name(m),
      rolled: [...s.rolled],
      dice: s.v.dados ?? 2,
      sides: this.sides.map((mm, i) => ({
        name: this.sideName(i),
        pos: s.pos[i],
        me: mm.includes(seat),
        turn: i === s.turn && s.phase === 'roll',
        color: IDENTITIES[this.seat(mm[0]).identity].color,
        wait: s.wait[i] < 0 ? (s.trap[i] === 'pozo' ? 'En el pozo' : 'En la cárcel') : s.wait[i] > 0 ? `${s.wait[i]} sin tirar` : '',
      })),
      last: this.lastText,
      result: s.phase === 'over' ? `¡${winner} llega al jardín de la oca!` : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones.destroy();
  }
}

/** La mesa con mando o la de móviles, según la variante elegida al preparar la partida. */
const OcaAnyView = function (this: unknown, app: App, table: SavedTable) {
  return table.cfg.variants.movil === 'si' ? new OcaRemoteView(app, table) : new OcaView(app, table);
} as unknown as new (app: App, table: SavedTable) => GameView<OState>;

function summary(cfg: TableConfig, s: OState): Summary {
  const sides = sidesOf(cfg);
  const nm = (i: number) => sides[i].map((k) => seatName(cfg.seats[k], cfg.seats)).join(' y ');
  const line = s.pos.map((p, i) => `${nm(i)} ${p}`).join(', ');
  const best = s.pos.indexOf(Math.max(...s.pos));
  return { line, leader: `Va primero ${nm(best)}`, facts: [line.replace(/(\d+)/g, 'en la $1'), `Le toca a ${nm(s.turn)}`] };
}

function thumb(cfg: TableConfig, s: OState): string {
  const sides = sidesOf(cfg);
  const dots = s.pos
    .map((p, i) => {
      const c = center(p);
      return `<circle cx="${c.x}" cy="${c.y}" r="34" fill="${IDENTITIES[cfg.seats[sides[i][0]].identity].color}" stroke="${INK}" stroke-width="6"/>`;
    })
    .join('');
  return boardSvg().replace(`width="${BW}" height="972"`, 'width="200" height="200"').replace('</svg>', `${dots}</svg>`);
}

void OCAS;

export const OCA: GameDef<OState> = {
  id: 'oca',
  name: 'La Oca',
  min: 2,
  max: 6,
  create: (cfg, seed) => create(sidesOf(cfg).length, variantsOf(cfg), seed),
  summary,
  thumb,
  view: OcaAnyView,
};
