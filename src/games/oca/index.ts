import { goose } from '../../ui/materials';
/** La Oca en pantalla: espiral de 63 casillas, dichos de siempre y festejos de plumas. */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, OcaPhoneView } from '../../remote/protocol';
import type { SavedTable } from '../../core/save';
import { bakeCanvas, bakeImg } from '../../ui/bake';
import { h } from '../../ui/dom';
import { bubble, cloud, feathers, hop, stars } from '../../ui/fx';
import { tokenSvg } from '../../ui/shapes';
import { arc, GameView, walk, type GameDef, pausedMsg } from '../base';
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
  // Salida en la esquina inferior izquierda. Las primeras losas avanzan hacia la derecha.
  const angle = 3 * Math.PI / 4 - t;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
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
  // Dar espacio al rótulo y a seis fichas sin invadir la primera losa.
  SQ[0] = { x: 104, y: 832 };
  ROAD.unshift(SQ[0]);
  SQ.push({ x: CX, y: CY });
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

/** Ilustración estática compartida entre el tablero y la miniatura. */
function gardenFrame(): string {
  const corner = `<path d="M37 169Q34 42 177 37" fill="none" stroke="#9bb878" stroke-width="4"/>
<path d="M45 115Q16 94 32 70Q51 85 45 115M57 89Q88 83 92 60Q66 60 57 89M102 51Q88 32 60 37Q65 53 102 51M120 45Q149 45 154 65Q130 67 120 45" fill="#9abb78"/>
<path d="M37 149Q37 116 68 113Q63 136 37 149M144 40Q162 21 192 32Q178 48 144 40" fill="#71a474"/>
<g transform="translate(53 53)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cy="-13" rx="8" ry="12" fill="#fff1bf" transform="rotate(${a})"/>`).join('')}<circle r="8" fill="#efac40"/></g>
<circle cx="87" cy="95" r="7" fill="#f3b55d"/><circle cx="76" cy="105" r="5" fill="#f09363"/>`;
  return `<defs>
<radialGradient id="meadow" cx=".47" cy=".4" r=".78"><stop stop-color="#42785a"/><stop offset="1" stop-color="#10412f"/></radialGradient>
<linearGradient id="rim" x2=".28" y2="1"><stop stop-color="#f9dc91"/><stop offset=".5" stop-color="#c18142"/><stop offset="1" stop-color="#f1bc64"/></linearGradient>
<linearGradient id="ivory" x2=".2" y2="1"><stop stop-color="#fffff4"/><stop offset="1" stop-color="#f7dfb4"/></linearGradient>
</defs>
<rect x="3" y="3" width="${BW - 6}" height="966" rx="37" fill="#58341c" stroke="${INK}" stroke-width="6"/>
<rect x="12" y="12" width="${BW - 24}" height="948" rx="29" fill="url(#meadow)" stroke="url(#rim)" stroke-width="6"/>
<rect x="22" y="22" width="${BW - 44}" height="928" rx="22" fill="none" stroke="#eddba2" stroke-opacity=".65" stroke-width="2" stroke-dasharray="9 7"/>
${[[1, 1], [-1, 1], [-1, -1]].map(([a, b]) => `<g transform="translate(${a < 0 ? BW : 0} ${b < 0 ? 972 : 0}) scale(${a} ${b})">${corner}</g>`).join('')}`;
}

/** Medallón final. El 63 se lee en una cartela propia. */
function pond(x: number, y: number): string {
  return `<g transform="translate(${x} ${y})">
<circle cy="4" r="95" fill="#302114"/>
<circle r="92" fill="url(#rim)" stroke="${INK}" stroke-width="4"/>
<circle r="80" fill="#195b54" stroke="#ffedba" stroke-width="3"/>
<circle r="71" fill="#9adbd3"/>
<path d="M-70 2Q-22 -8 2 0T70 2A70 70 0 0 1 -70 2" fill="#2b919a"/>
<circle cx="-32" cy="-33" r="20" fill="#ffe18b"/>
<path d="M-58 14h25M33 21h19M-43 27h51" stroke="#e0fff3" stroke-width="5" stroke-linecap="round"/>
<g transform="translate(0 -14) scale(1.19)">${goose()}</g>
<rect x="-47" y="29" width="94" height="56" rx="22" fill="#fff2c3" stroke="${INK}" stroke-width="4"/>
<text y="73" font-family="sans-serif" font-size="46" font-weight="700" text-anchor="middle" fill="${INK}">63</text></g>`;
}

function boardSvg(): string {
  const parts: string[] = [gardenFrame()];
  const d = ROAD.filter((_, i) => i % 6 === 0 || i === ROAD.length - 1).map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
  parts.push(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="${STONE + 26}" stroke-linecap="round" stroke-linejoin="round"/>`);
  parts.push(`<path d="${d}" fill="none" stroke="#B9874F" stroke-width="${STONE + 18}" stroke-linecap="round" stroke-linejoin="round"/>`);
  parts.push(`<path d="${d}" fill="none" stroke="#D2A66B" stroke-width="${STONE - 6}" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>`);
  const g = SQ[63];
  // El tramo desde la última losa hasta el jardín quedaba sin señalizar.
  const last = SQ[62];
  const angle = Math.atan2(g.y - last.y, g.x - last.x) * 180 / Math.PI;
  parts.push(`<path transform="translate(${last.x} ${last.y}) rotate(${angle})" d="M52 0h22m-10 -11 11 11-11 11" stroke="#ffe2a1" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
  parts.push(pond(g.x, g.y));
  for (let n = 1; n <= 62; n++) {
    const { x, y } = SQ[n];
    const k = SPECIAL[n];
    const fill = k ? COLORS[k] : 'url(#ivory)';
    const r = STONE / 2;
    parts.push(`<rect x="${x - r}" y="${y - r + 4}" width="${STONE}" height="${STONE}" rx="22" fill="#6b4524"/><rect x="${x - r}" y="${y - r}" width="${STONE}" height="${STONE}" rx="22" fill="${fill}" stroke="${INK}" stroke-width="3"/><path d="M${x - r + 7} ${y - r + 24}q0 -13 10 -15" stroke="white" opacity=".55" stroke-width="5" stroke-linecap="round"/>`);
    if (k) {
      parts.push(`<g transform="translate(${x} ${y + 15}) scale(.57)">${icon(k, 0, 0)}</g>`);
      parts.push(`<text x="${x}" y="${y - 6}" text-anchor="middle" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="36" fill="${k === 'muerte' ? '#FFF8E7' : INK}">${n}</text>`);
    } else parts.push(`<text x="${x}" y="${y + 13}" text-anchor="middle" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="38" fill="${INK}">${n}</text>`);
  }
  const s0 = SQ[0];
  parts.push(`<g transform="translate(${s0.x} ${s0.y})">
<circle r="49" stroke="${INK}" stroke-width="4" fill="url(#rim)"/>
<circle r="40" fill="#693a20" stroke="#fff1ba" stroke-width="3"/>
<path d="M-72 55H56L80 82L56 109H-72Z" fill="#862522" stroke="#fddc91" stroke-width="4" stroke-linejoin="round"/>
<text x="-6" y="95" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="36" fill="#FFF8E7">Salida</text></g>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="972" viewBox="0 0 ${BW} 972">${parts.join('')}</svg>`;
}

const SQUARE_NAME: Record<string, string> = {
  oca: 'Oca', puente: 'Puente', posada: 'Posada', dados: 'Dados', pozo: 'Pozo',
  laberinto: 'Laberinto', carcel: 'Cárcel', muerte: 'Calavera', jardin: 'Jardín',
};

const SAYING_SFX: Record<string, Parameters<GameView<OState>['sfx']>[0]> = {
  oca: 'quack', puente: 'water', posada: 'tavern', dados: 'dice', pozo: 'well', laberinto: 'organ', carcel: 'slam', muerte: 'bolt', jardin: 'applause',
};

const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

class OcaView extends GameView<OState> {
  sides: number[][];
  els: HTMLElement[] = [];
  private tokens: HTMLImageElement[] = [];
  private total = h('strong', { class: 'oca-total' });

  constructor(app: App, table: SavedTable) {
    super(app, table, 'oca', BW);
    this.panel.classList.add('oca-panel');
    this.sides = sidesOf(this.cfg);
    this.board.append(bakeCanvas(boardSvg(), BW, 972, 'board-img', 'Tablero de la oca'));
    const layer = h('div', { class: 'layer oca-pieces', style: 'pointer-events:none' });
    this.board.append(layer);
    this.els = this.sides.map((m) => {
      const el = h('div', { class: 'piece' });
      const token = bakeImg(tokenSvg(this.seat(m[0]).identity, PS));
      this.tokens.push(token);
      el.append(token);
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
    const cols = n === 4 ? 2 : Math.min(n, 3);
    const rows = Math.ceil(n / cols);
    const dx = (k % cols) - (cols - 1) / 2;
    const dy = Math.floor(k / cols) - (rows - 1) / 2;
    const step = n <= 2 ? 36 : 24;
    const inset = SPECIAL[sq] && sq !== 63 ? (rows === 1 ? 14 : 11) : 0;
    return { x: c.x - PS / 2 + dx * step, y: c.y - PS / 2 + dy * step + inset };
  }

  async showDice(values: number[], rolling = false, dim: boolean[] = []): Promise<void> {
    await super.showDice(values, rolling, dim);
    if (!this.alive || values.length !== 2) return;
    this.total.textContent = `= ${values[0] + values[1]}`;
    this.diceBox.append(this.total);
  }

  render(): void {
    this.updatePositions();
    if (this.state.rolled.length) void this.showDice(this.state.rolled);
  }

  private updatePositions(): void {
    const s = this.state;
    s.pos.forEach((p, i) => {
      const q = this.slotPos(i, p);
      // Mantener la traslación del contenedor independiente de la escala del dibujo.
      const count = s.pos.filter((pos) => pos === p).length;
      const scale = count > 2 ? .46 : count === 2 ? .69 : SPECIAL[p] && p !== 63 ? .83 : 1;
      this.tokens[i].style.transform = `scale(${scale})`;
      this.tokens[i].classList.toggle('on-turn', i === s.turn && s.phase === 'roll');
      this.els[i].style.transform = `translate(${q.x}px, ${q.y}px)`;
    });
    this.setScores(
      s.pos.map((p, i) => {
        let score = p ? `Casilla ${p}` : 'Salida';
        if (SPECIAL[p]) score = `${p} · ${SQUARE_NAME[SPECIAL[p]]}`;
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

  /** La tirada que viene es la de premio por caer en una oca. */
  againOca = false;
  /** Quién hizo la última tirada (asiento), para que el móvil diga de quién son los dados. */
  rolledBy = -1;

  async doRoll(): Promise<void> {
    if (this.busy || this.state.phase !== 'roll') return;
    this.busy = true;
    this.setActions([{ label: 'Menú', key: 'menu', onClick: () => this.pause() }]);
    const r = roll(this.state);
    await this.showDice(r.state.rolled, true);
    const side = this.state.turn;
    this.rolledBy = this.member(side);
    const who = this.name(this.member(side));
    const total = r.state.rolled.reduce((a, b) => a + b, 0);
    this.say(`${who} saca ${total}.`, '', false);
    await this.play(r.steps, r.state);
    // Tras caer en una oca, el móvil remata el dicho con el botón de la tirada siguiente.
    this.againOca = r.state.turn === side && r.steps.some((x) => x.t === 'special' && x.kind === 'oca');
    this.commit(r.state);
    this.updatePositions(); // Conserva los dados que se acaban de animar.
    if (r.state.phase === 'over') {
      await this.end();
      return;
    }
    if (r.state.turn === side) this.say(`${this.sideLabel(side)} vuelve a tirar.`, this.againOca ? 'De oca a oca y tiro porque me toca' : '', false);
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
        // Al salir de un grupo, la ficha recupera su tamaño para poder seguirla.
        this.tokens[st.side].style.transform = '';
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
    if (this.phones.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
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
      rolledBy: this.rolledBy >= 0 && s.rolled.length ? (this.rolledBy === seat ? 'tú' : this.name(this.rolledBy)) : '',
      dice: s.v.dados ?? 2,
      again: myTurn && this.againOca,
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
  art: () => [[boardSvg(), BW, 972]],
};
