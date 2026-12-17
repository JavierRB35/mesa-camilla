/** La Oca en pantalla: espiral de 63 casillas, dichos de siempre y festejos de plumas. */
import type { App } from '../../app';
import { IDENTITIES, seatName } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { bakeImg } from '../../ui/bake';
import { h } from '../../ui/dom';
import { bubble, cloud, feathers, hop, stars } from '../../ui/fx';
import { tokenSvg } from '../../ui/shapes';
import { arc, GameView, walk, type GameDef } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { create, DEFAULT_VARIANTS, OCAS, QUICK_VARIANTS, roll, SPECIAL, spiral, type OcaVariants, type OState, type OStep } from './rules';

const BX = 96;
const BY = 54;
/** Tablero ancho (1100 × 972): la espiral de 9 × 7 casillas ocupa todo lo posible. */
const BW = 1100;
const CELL = 120;
const TOP = 12;
const X0 = (BW - 9 * CELL) / 2;
const PS = 52;
const SP = spiral();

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
  if (n <= 0) return { x: X0 + CELL * 0.5, y: TOP + 7 * CELL + 30 };
  const [r, c] = SP[n - 1];
  return { x: X0 + c * CELL + CELL / 2, y: TOP + r * CELL + CELL / 2 };
}

const COLORS: Record<string, string> = {
  oca: '#7CCB8F', puente: '#4FA3E0', posada: '#F7D046', dados: '#F26B5B', pozo: '#26A69A', laberinto: '#E2557C', carcel: '#B9A58A', muerte: '#5C4A3C', jardin: '#F7D046',
};

function icon(kind: string, x: number, y: number): string {
  const t = `transform="translate(${x} ${y})"`;
  switch (kind) {
    case 'oca':
      return `<g ${t}><ellipse cx="4" cy="14" rx="22" ry="13" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M-12 8 Q-18 -14 -4 -20" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M-12 8 Q-18 -14 -4 -20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M-4 -24 L8 -19 L-3 -15 Z" fill="#F27A1F" stroke="${INK}" stroke-width="2"/><circle cx="-6" cy="-20" r="2" fill="${INK}"/></g>`;
    case 'puente':
      return `<g ${t}><path d="M-28 12 Q0 -22 28 12" fill="none" stroke="${INK}" stroke-width="8"/><path d="M-28 12 Q0 -22 28 12" fill="none" stroke="#B9763A" stroke-width="4"/><path d="M-30 18 Q-15 12 0 18 T30 18" fill="none" stroke="#2058C9" stroke-width="4"/></g>`;
    case 'posada':
      return `<g ${t}><rect x="-20" y="-6" width="40" height="28" fill="#F3E6C8" stroke="${INK}" stroke-width="3"/><path d="M-26 -4 L0 -24 L26 -4 Z" fill="#D7322B" stroke="${INK}" stroke-width="3"/><rect x="-6" y="6" width="12" height="16" fill="#8B5A2B" stroke="${INK}" stroke-width="2"/></g>`;
    case 'dados':
      return `<g ${t}><rect x="-18" y="-18" width="36" height="36" rx="7" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="-8" cy="-8" r="4" fill="${INK}"/><circle cx="0" cy="0" r="4" fill="${INK}"/><circle cx="8" cy="8" r="4" fill="${INK}"/></g>`;
    case 'pozo':
      return `<g ${t}><ellipse cx="0" cy="-4" rx="22" ry="8" fill="#123577" stroke="${INK}" stroke-width="3"/><path d="M-22 -4 L-22 18 Q0 28 22 18 L22 -4" fill="#B9A58A" stroke="${INK}" stroke-width="3"/></g>`;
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
  parts.push(`<rect x="0" y="${TOP - 10}" width="${BW}" height="${7 * CELL + 20}" rx="18" fill="#8B5A2B" stroke="${INK}" stroke-width="5"/>`);
  for (let n = 1; n <= 63; n++) {
    const [r, c] = SP[n - 1];
    const x = X0 + c * CELL;
    const y = TOP + r * CELL;
    const k = SPECIAL[n];
    const fill = k ? COLORS[k] : n % 2 ? '#FFF8E7' : '#F3E6C8';
    parts.push(`<rect x="${x + 3}" y="${y + 3}" width="${CELL - 6}" height="${CELL - 6}" rx="10" fill="${fill}" stroke="${INK}" stroke-width="3"/>`);
    parts.push(`<text x="${x + 12}" y="${y + 34}" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="30" fill="${k === 'muerte' ? '#FFF8E7' : INK}">${n}</text>`);
    if (k) parts.push(icon(k, x + CELL / 2 + 12, y + CELL / 2 + 14));
  }
  parts.push(`<text x="16" y="${TOP + 7 * CELL + 46}" font-family="Lora, serif" font-weight="700" font-size="40" fill="#FFF8E7">Salida</text>`);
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
    if (sq <= 0) return { x: 20 + side * (PS + 8), y: TOP + 7 * CELL + 56 };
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
  view: OcaView,
};
