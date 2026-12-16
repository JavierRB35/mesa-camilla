/** Bingo de salón en pantalla: cartones, bola grande con su canto, «¡a una!» y premios compartidos. */
import type { App } from '../../app';
import { IDENTITIES, seatName } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { bakeImg, svgUrl } from '../../ui/bake';
import { h } from '../../ui/dom';
import { confetti, stars } from '../../ui/fx';
import { GameView, type GameDef } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { CALLS, checkPrizes, create, draw, drawnBalls, finalWinners, FORFEITS, lastBall, mark, missingFor, nextCaller, pendingMarks, startNextRound, type BingoVariants, type BState, type Card, type Prize } from './rules';

const BX = 96;
const BY = 54;
/** Mesa ancha (1100 × 972): los cartones crecen todo lo que caben. */
const BW = 1100;
const INK = '#2B211B';
const BALL_COLORS = ['#26A69A', '#F26B5B', '#F7D046', '#4FA3E0', '#E2557C', '#7CCB8F', '#F27A1F', '#8A3FC2', '#2F9A45'];

function variantsOf(cfg: TableConfig): BingoVariants {
  const v = cfg.variants;
  return {
    cartones: v.cartones === '2' ? 2 : 1,
    premios: v.premios === 'linea-dos-bingo' && !cfg.quick ? 'linea-dos-bingo' : 'linea-bingo',
    marcar: v.marcar === 'ok' ? 'ok' : 'auto',
    cantos: v.cantos !== 'no',
    prendas: v.prendas !== 'no',
    rondas: 1,
  };
}

function ballSvg(n: number, size: number): string {
  const col = BALL_COLORS[Math.min(8, Math.floor(n / 10))];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100"><defs><radialGradient id="g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".25" stop-color="${col}"/><stop offset="1" stop-color="${col}"/></radialGradient></defs><circle cx="50" cy="52" r="46" fill="${INK}" opacity=".25"/><circle cx="50" cy="48" r="46" fill="url(#g)" stroke="${INK}" stroke-width="3"/><circle cx="50" cy="48" r="28" fill="#FFF8E7" stroke="${INK}" stroke-width="2"/><text x="50" y="${n >= 10 ? 59 : 60}" text-anchor="middle" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="${n >= 10 ? 32 : 36}" fill="${INK}">${n}</text></svg>`;
}

function cardSvg(c: Card, cell: number, color: string, label: string, aUna: boolean, highlight: number): string {
  const W = cell * 9;
  const top = 38;
  const H = cell * 3 + top;
  const p: string[] = [`<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="12" fill="#FFF8E7" stroke="${INK}" stroke-width="4"/>`];
  p.push(`<rect x="2" y="2" width="${W - 4}" height="${top}" rx="12" fill="${color}" stroke="${INK}" stroke-width="4"/>`);
  p.push(`<text x="14" y="${top - 9}" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="26" fill="${INK}">${label}</text>`);
  if (aUna) p.push(`<g transform="translate(${W - 132} 6)"><rect width="122" height="${top - 10}" rx="12" fill="#D7322B" stroke="${INK}" stroke-width="2.5"/><text x="61" y="${top - 18}" text-anchor="middle" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="22" fill="#fff">¡A UNA!</text></g>`);
  for (let i = 0; i < 27; i++) {
    const r = Math.floor(i / 9);
    const col = i % 9;
    const x = col * cell;
    const y = top + r * cell;
    const n = c.nums[i];
    p.push(`<rect x="${x + 3}" y="${y + 3}" width="${cell - 6}" height="${cell - 6}" rx="6" fill="${n ? '#FFFFFF' : '#E9DDC4'}" stroke="${INK}" stroke-opacity=".35" stroke-width="1.5"/>`);
    if (!n) continue;
    if (c.marked[i]) p.push(`<circle cx="${x + cell / 2}" cy="${y + cell / 2}" r="${cell * 0.4}" fill="${color}" fill-opacity=".85" stroke="${INK}" stroke-width="2"/>`);
    if (n === highlight) p.push(`<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="6" fill="none" stroke="#D7322B" stroke-width="5"/>`);
    p.push(`<text x="${x + cell / 2}" y="${y + cell / 2 + cell * 0.2}" text-anchor="middle" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="${Math.round(cell * 0.58)}" fill="${INK}">${n}</text>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${p.join('')}</svg>`;
}

const STAGE_NAME: Record<string, string> = { linea: 'Línea', dos: 'Dos líneas', bingo: '¡Bingo!' };
const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

class BingoView extends GameView<BState> {
  cardsLayer: HTMLElement;
  hits: HTMLElement;
  cardEls: HTMLImageElement[] = [];
  cardKeys: string[] = [];
  paused = false;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'bingo', BW);
    this.board.append(bakeImg(`<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="972" viewBox="0 0 ${BW} 972"><rect width="${BW}" height="972" rx="30" fill="#2E6B47" stroke="${INK}" stroke-width="6"/></svg>`, 'board-img'));
    this.cardsLayer = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.hits = h('div', { class: 'layer' });
    this.board.append(this.cardsLayer, this.hits);
  }

  geo(): { cols: number; cell: number; w: number; hgt: number; x0: number; y0: number } {
    const n = this.state.cards.length;
    // Se prueba con 1, 2 y 3 columnas y se queda la que deja los números más grandes.
    const size = (c: number) => Math.floor(Math.min(110, ((BW - 30) / c - 16) / 9, (940 / Math.ceil(n / c) - 16 - 38) / 3));
    const cols = [1, 2, 3].reduce((best, c) => (size(c) > size(best) ? c : best), 1);
    const rows = Math.ceil(n / cols);
    const cell = size(cols);
    const w = cell * 9;
    const hgt = cell * 3 + 38;
    const gapX = (BW - cols * w) / (cols + 1);
    const gapY = (972 - rows * hgt) / (rows + 1);
    return { cols, cell, w, hgt, x0: gapX, y0: gapY };
  }

  cardPos(i: number): { x: number; y: number } {
    const g = this.geo();
    const col = i % g.cols;
    const row = Math.floor(i / g.cols);
    const gapX = g.x0;
    const gapY = g.y0;
    return { x: gapX + col * (g.w + gapX), y: gapY + row * (g.hgt + gapY) };
  }

  cardLabel(i: number): string {
    const c = this.state.cards[i];
    const mine = this.state.cards.filter((x) => x.owner === c.owner);
    return mine.length > 1 ? `${this.name(c.owner)} (${mine.indexOf(c) + 1})` : this.name(c.owner);
  }

  drawCards(highlight = 0): void {
    const s = this.state;
    const g = this.geo();
    const st = s.stages[s.stage];
    s.cards.forEach((c, i) => {
      const aUna = s.phase === 'play' && missingFor(c, st).length === 1;
      const hl = c.nums.includes(highlight) && !c.marked[c.nums.indexOf(highlight)] ? highlight : 0;
      const key = `${c.marked.join('')}${aUna}${hl}${c.nums[0]}${c.nums[1]}${c.nums[2]}`;
      if (this.cardKeys[i] === key && this.cardEls[i]) return;
      this.cardKeys[i] = key;
      const im = bakeImg(cardSvg(c, g.cell, IDENTITIES[this.seat(c.owner).identity].color, this.cardLabel(i), aUna, hl), 'piece', `Cartón de ${this.cardLabel(i)}`);
      const p = this.cardPos(i);
      im.style.transform = `translate(${p.x}px, ${p.y}px)`;
      if (this.cardEls[i]) this.cardEls[i].replaceWith(im);
      else this.cardsLayer.append(im);
      this.cardEls[i] = im;
    });
  }

  render(): void {
    const s = this.state;
    this.cardsLayer.replaceChildren();
    this.cardEls = [];
    this.cardKeys = [];
    this.drawCards();
    this.hits.replaceChildren();
    this.sideInfo();
    this.setTurn(s.caller, 'Canta las bolas', `Canta ${this.name(s.caller)}`);
    const b = lastBall(s);
    this.diceBox.replaceChildren(b ? bakeImg(ballSvg(b, 170), '', `Bola ${b}`) : h('div', { style: 'font-size:40px' }, 'El bombo está listo'));
  }

  sideInfo(): void {
    const s = this.state;
    const last = drawnBalls(s).slice(-6, -1).reverse();
    this.setSide(
      h('div', { style: 'font-weight:700' }, `Bolas: ${s.drawn} de 90 · Se juega: ${STAGE_NAME[s.stages[s.stage]]}`),
      last.length ? h('div', {}, `Antes: ${last.join(' · ')}`) : '',
      h('div', { class: 'muted' }, `Puntos: ${s.points.map((p, i) => `${this.name(i)} ${p}`).join(', ')}`),
    );
  }

  cancelSelection(): boolean {
    return false;
  }

  pauseExtras(): PanelButton[] {
    return [{ label: 'Ver las bolas que han salido', key: 'bolas', onClick: () => void this.showBalls() }];
  }

  async showBalls(): Promise<void> {
    const out = new Set(drawnBalls(this.state));
    await this.app.dialog<boolean>((close) =>
      h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:20px;align-items:center' },
        h('h2', {}, `Han salido ${out.size}`),
        h(
          'div',
          { style: 'display:grid;grid-template-columns:repeat(10, 92px);gap:8px' },
          ...Array.from({ length: 90 }, (_, i) =>
            h('div', { style: `height:62px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:700;border:2px solid #2B211B;background:${out.has(i + 1) ? '#F7D046' : '#FFF8E7'};opacity:${out.has(i + 1) ? 1 : 0.5}` }, String(i + 1)),
          ),
        ),
        h('button', { class: 'btn big', type: 'button', 'data-autofocus': true, onclick: () => close(true) }, 'Cerrar'),
      ),
    );
  }

  resume(): void {
    if (!this.alive) return;
    this.busy = false;
    const s = this.state;
    if (s.phase === 'over') {
      void this.end();
      return;
    }
    if (s.phase === 'round') {
      this.commit(startNextRound(s));
      this.render();
    }
    // Marcado con OK pendiente.
    if (s.v.marcar === 'ok' && s.drawn && pendingMarks(s).some((i) => !this.isMachine(s.cards[i].owner))) {
      this.askMarks();
      return;
    }
    this.turnTick(s.cards.some((c) => missingFor(c, s.stages[s.stage]).length <= 1));
    const auto = this.cfg.variants.cantor === 'auto';
    if (auto) {
      if (this.paused) {
        this.standardActions([{ label: 'Seguir sacando bolas', key: 'seguir', primary: true, onClick: () => { this.paused = false; this.resume(); } }], 'seguir');
        return;
      }
      this.standardActions([{ label: 'Pausar el bombo', key: 'pausa', primary: true, onClick: () => { this.paused = true; this.resume(); } }], 'pausa');
      this.later(s.drawn ? 8000 : 1500, () => {
        if (!this.paused && !this.busy) void this.doDraw();
      });
      return;
    }
    if (this.isMachine(s.caller)) {
      this.standardActions([]);
      this.later(this.thinkTime(), () => void this.doDraw());
      return;
    }
    this.standardActions([{ label: 'Sacar bola', key: 'bola', primary: true, onClick: () => void this.doDraw() }], 'bola');
    if (!s.drawn) this.say(`${this.name(s.caller)}, saca la primera bola.`, '', false);
  }

  askMarks(): void {
    const s = this.state;
    const pend = pendingMarks(s).filter((i) => !this.isMachine(s.cards[i].owner));
    const g = this.geo();
    const real = pend.map((i) => {
      const p = this.cardPos(i);
      const btn: HTMLButtonElement = h('button', {
        class: 'hit focusable',
        type: 'button',
        'data-focus-key': `card-${i}`,
        'aria-label': `Marcar el ${lastBall(s)} en el cartón de ${this.cardLabel(i)}`,
        style: `left:${p.x}px;top:${p.y}px;width:${g.w}px;height:${g.hgt}px;border-radius:14px`,
        onclick: () => {
          this.sfx('stamp');
          this.commit(mark(this.state, i));
          this.drawCards(lastBall(this.state));
          btn.remove();
          if (!this.hits.children.length) void this.afterMarks();
        },
      });
      return btn;
    });
    this.hits.replaceChildren(...real);
    this.say(`¡El ${lastBall(s)}! Pulsa OK en cada cartón que lo tenga.`, '', false);
    this.standardActions([]);
    setTimeout(() => real[0]?.isConnected && real[0].focus({ preventScroll: true }), 30);
  }

  async doDraw(): Promise<void> {
    if (this.busy || this.state.phase !== 'play') return;
    this.busy = true;
    this.undoState = null;
    this.setActions([{ label: 'Menú', key: 'menu', onClick: () => this.pause() }]);
    let s = draw(this.state);
    // Los cartones de la máquina se marcan solos.
    if (s.v.marcar === 'ok') for (const i of pendingMarks(s)) if (this.isMachine(s.cards[i].owner)) s = mark(s, i);
    this.commit(s);
    const b = lastBall(s);
    this.sfx('ball');
    const im = bakeImg(ballSvg(b, 170), '', `Bola ${b}`);
    this.diceBox.replaceChildren(im);
    if (this.app.speed > 0)
      await im
        .animate([{ transform: 'translateY(-120px) scale(.3) rotate(-200deg)', opacity: 0 }, { transform: 'translateY(0) scale(1.08) rotate(10deg)', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 1 }], { duration: this.dur(650), easing: 'ease-out' })
        .finished.catch(() => undefined);
    const canto = s.v.cantos ? CALLS[b] ?? this.canto(b) : '';
    this.say(`¡El ${b}!`, canto);
    this.drawCards(b);
    this.sideInfo();
    if (s.v.marcar === 'ok' && pendingMarks(s).length) {
      this.busy = false;
      this.askMarks();
      return;
    }
    await this.afterMarks();
  }

  canto(b: number): string {
    if (b < 10) return `solo el ${b}`;
    const a = Math.floor(b / 10);
    const c = b % 10;
    if (a === c) return `${['', 'once', 'los dos patitos', 'treinta y tres', 'cuarenta y cuatro', 'cincuenta y cinco', 'sesenta y seis', 'setenta y siete', 'ochenta y ocho'][a]}, repetido`;
    return Math.random() < 0.3 ? `${a} y ${c}, el ${b}` : '';
  }

  async afterMarks(): Promise<void> {
    this.busy = true;
    const r = checkPrizes(this.state);
    let s = r.state;
    // Humor: alguien lleva mucho «a una».
    const waiter = s.waiting.findIndex((w) => w === 9);
    if (!r.prize && waiter >= 0) {
      const miss = missingFor(s.cards[waiter], s.stages[s.stage])[0];
      this.say(this.msgBox.firstElementChild?.textContent ?? '', `El ${miss} se ha ido de vacaciones.`, false);
    }
    if (!this.cfg.variants.cantor || this.cfg.variants.cantor === 'manual') s = nextCaller(s);
    this.commit(s);
    this.drawCards(0);
    if (r.prize) {
      await this.celebrate(r.prize);
      if (this.state.phase === 'over') {
        await this.end();
        return;
      }
      this.render();
    } else {
      this.setTurn(s.caller, 'Canta las bolas', `Canta ${this.name(s.caller)}`);
      await this.wait(this.dur(500));
    }
    this.resume();
  }

  async celebrate(p: Prize): Promise<void> {
    const s = this.state;
    const big = p.stage === 'bingo';
    const owners = [...new Set(p.cards.map((i) => s.cards[i].owner))];
    const names = owners.map((o) => this.name(o)).join(' y ');
    this.sfx(big ? 'horn' : 'bell');
    if (big) this.sfx('applause');
    const cols = owners.map((o) => IDENTITIES[this.seat(o).identity].color);
    confetti([...cols, '#F7D046', '#FFFFFF'], undefined, big, big ? 16 : 10);
    for (const i of p.cards) {
      const c = this.cardPos(i);
      stars(BX + c.x + this.geo().w / 2, BY + c.y + 40, big);
    }
    this.say(`¡${STAGE_NAME[p.stage].replace(/[¡!]/g, '')} de ${names}!`, owners.length > 1 ? 'Se comparte el premio.' : pick(['¡Qué suerte!', 'Cantado y bien cantado.', '¡Y con la bola ' + p.ball + '!']));
    await this.wait(1500);
    if (!big && this.state.phase === 'play') await this.app.notice(`¡${STAGE_NAME[p.stage].replace(/[¡!]/g, '')}!`, `${names} con la bola ${p.ball}. Seguimos: ahora se juega ${STAGE_NAME[s.stages[s.stage]].replace(/[¡!]/g, '').toLowerCase()}.`, 'Seguir');
  }

  async end(): Promise<void> {
    const s = this.state;
    const winners = finalWinners(s);
    const bingo = [...s.prizes].reverse().find((p) => p.stage === 'bingo');
    const facts: string[] = [];
    if (bingo) facts.push(`Bingo con la bola ${bingo.ball}, tras ${bingo.balls} bolas`);
    const linea = s.prizes.find((p) => p.stage === 'linea');
    if (linea) facts.push(`Línea: ${[...new Set(linea.cards.map((i) => this.name(s.cards[i].owner)))].join(' y ')}`);
    facts.push(`Puntos: ${s.points.map((p, i) => `${this.name(i)} ${p}`).join(', ')}`);
    let forfeits: { name: string; task: string }[] | undefined;
    if (s.v.prendas) {
      const tasks = [...FORFEITS].sort(() => Math.random() - 0.5);
      forfeits = this.cfg.seats
        .map((seat, i) => ({ seat, i }))
        .filter(({ seat, i }) => seat.kind === 'persona' && !winners.includes(i))
        .slice(0, 4)
        .map(({ i }, k) => ({ name: this.name(i), task: tasks[k % tasks.length] }));
    }
    const stats: Record<number, Record<string, number>> = {};
    s.points.forEach((p, i) => (stats[i] = { puntos: p }));
    await this.finish({ winner: winners.map((i) => this.name(i)).join(' y '), identity: this.seat(winners[0]).identity, motto: '¡Bingo!', facts, winners, forfeits, stats });
  }
}

function summary(cfg: TableConfig, s: BState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const line = s.points.map((p, i) => `${name(i)} ${p}`).join(', ');
  const max = Math.max(...s.points);
  const lead = s.points.indexOf(max);
  return { line: `${s.drawn} bolas · ${line}`, leader: max ? `Va ganando ${name(lead)}` : null, facts: [`Han salido ${s.drawn} bolas`, `Se juega: ${STAGE_NAME[s.stages[s.stage]].replace(/[¡!]/g, '')}`, `Puntos: ${line}`] };
}

function thumb(_cfg: TableConfig, s: BState): string {
  const b = lastBall(s) || 15;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" rx="16" fill="#2E6B47"/><image href="${svgUrl(ballSvg(b, 160))}" x="20" y="20" width="160" height="160"/></svg>`;
}

export const BINGO: GameDef<BState> = {
  id: 'bingo',
  name: 'Bingo',
  min: 2,
  max: 6,
  create: (cfg, seed) => create(cfg.seats.length, variantsOf(cfg), seed),
  summary,
  thumb,
  view: BingoView,
};
