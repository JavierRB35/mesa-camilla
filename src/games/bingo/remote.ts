/**
 * Bingo «Cada uno con su móvil». La tele canta y enseña el tablero de bolas; cada persona tiene su
 * cartón en el móvil, tacha a mano, canta «¡Línea!» o «¡Bingo!» y pulsa OK. La siguiente bola sale
 * sola cuando todos han pulsado OK: sin prisas ni cuentas atrás. Gana el primer canto correcto
 * que llega a la tele; quien canta mal oye al pato y se queda sin cantar hasta la próxima bola.
 */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { getHub, type HubListener, type RemoteGame } from '../../remote/hub';
import { linkPhones } from '../../remote/lobby';
import { keepSeat } from '../../remote/phones';
import type { BingoPhoneView, Command, CommandReply, SeatInfo } from '../../remote/protocol';
import { startServer, stopServer } from '../../remote/transport';
import { bakeCanvas, bakeImg } from '../../ui/bake';
import { h } from '../../ui/dom';
import { confetti, stars } from '../../ui/fx';
import { bingoBall, felt } from '../../ui/materials';
import { tokenSvg } from '../../ui/shapes';
import { openPause } from '../../screens/pause';
import { GameView } from '../base';
import type { PanelButton } from '../types';
import { BALL_COLORS, ballSvg, STAGE_NAME } from './art';
import { allReady, CALLS, drawnBalls, finalWinners, FORFEITS, lastBall, machineHasPrize, fakeMarks, forgottenMarks, missedMarks, remoteClaim, remoteDraw, remoteMark, remoteReady, type BState, type Prize, type Stage } from './rules';

const BW = 1100;
const INK = '#2B211B';
const BALL_X = 46;
const BALL_Y = 40;
const BALL = 270;
const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const plain = (st: string) => STAGE_NAME[st].replace(/[¡!]/g, '');

const DUCK = [
  'Ese pato se ha adelantado al bombo.',
  'Mucho cantar y poco tachar.',
  'Las prisas no son buenas, que lo dice la abuela.',
  'Cuac, cuac… y a esperar.',
  'Ese cartón todavía está muy verde.',
];

/** Reprimendas para el móvil de quien canta mal. */
const DUCK_PHONE = [
  'Eso no es una línea, es una ilusión.',
  'El pato de la vergüenza te acompaña.',
  'Aquí se canta con el cartón, no con el corazón.',
  'Ni la abuela se lo cree.',
  'Has cantado más que en una boda.',
];

/** Tablero de las 90 bolas con las que han salido encendidas, la bola actual y el premio en juego. */
function boardSvg(s: BState, canto: string): string {
  const out = new Set(drawnBalls(s));
  const cur = lastBall(s);
  const p: string[] = [];
  const tx = BALL_X + BALL + 40;
  const st = s.stages[s.stage];
  if (s.drawn) {
    p.push(`<text x="${tx}" y="128" font-family="Lora, serif" font-weight="700" font-size="104" fill="#FFF8E7" stroke="${INK}" stroke-width="3" paint-order="stroke">¡El ${cur}!</text>`);
    if (canto) p.push(`<text x="${tx + 4}" y="182" font-family="Lora, serif" font-style="italic" font-size="40" fill="#FFE9A8">«${canto}»</text>`);
  } else p.push(`<text x="${tx}" y="128" font-family="Lora, serif" font-weight="700" font-size="76" fill="#FFF8E7">El bombo está listo</text>`);
  // Premio en juego y cuenta de bolas.
  p.push(`<g transform="translate(${tx} 214)"><rect width="330" height="56" rx="28" fill="#F7D046" stroke="${INK}" stroke-width="3"/><text x="165" y="39" text-anchor="middle" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="32" fill="${INK}">Se juega: ${s.phase === 'over' ? 'fin' : plain(st)}</text></g>`);
  p.push(`<text x="${tx + 352}" y="252" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="32" fill="#FFF8E7">Bola ${s.drawn} de 90</text>`);
  // Tablero de números.
  const X0 = 34;
  const Y0 = 330;
  const W = BW - 68;
  const H = 972 - Y0 - 34;
  const cw = W / 10;
  const ch = H / 9;
  p.push(`<rect x="${X0}" y="${Y0}" width="${W}" height="${H}" rx="22" fill="#FFF8E7" stroke="${INK}" stroke-width="4"/>`);
  for (let n = 1; n <= 90; n++) {
    const r = Math.floor((n - 1) / 10);
    const c = (n - 1) % 10;
    const cx = X0 + c * cw + cw / 2;
    const cy = Y0 + r * ch + ch / 2;
    const rad = Math.min(cw, ch) / 2 - 5;
    if (out.has(n)) {
      const col = BALL_COLORS[Math.min(8, Math.floor(n / 10))];
      p.push(`<circle cx="${cx}" cy="${cy + 2}" r="${rad}" fill="#000" opacity=".18"/><circle cx="${cx}" cy="${cy}" r="${rad}" fill="${col}" stroke="${INK}" stroke-width="2.5"/><circle cx="${cx}" cy="${cy}" r="${rad * 0.66}" fill="#FFFDF6"/>`);
      if (n === cur) p.push(`<circle cx="${cx}" cy="${cy}" r="${rad + 4}" fill="none" stroke="#D7322B" stroke-width="5"/>`);
      p.push(`<text x="${cx}" y="${cy + 12}" text-anchor="middle" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="34" fill="${INK}">${n}</text>`);
    } else p.push(`<text x="${cx}" y="${cy + 12}" text-anchor="middle" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="32" fill="${INK}" opacity=".28">${n}</text>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="972" viewBox="0 0 ${BW} 972">${p.join('')}</svg>`;
}

function recentSvg(balls: number[]): string {
  const sz = 64;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${balls.length * (sz + 8)}" height="${sz}" viewBox="0 0 ${balls.length * (sz + 8)} ${sz}">${balls
    .map((n, i) => `<g transform="translate(${i * (sz + 8)} 0) scale(${sz / 100})">${bingoBall(n, BALL_COLORS[Math.min(8, Math.floor(n / 10))])}</g>`)
    .join('')}</svg>`;
}

export class BingoRemoteView extends GameView<BState> implements RemoteGame {
  hub = getHub();
  base = '';
  boardImg: HTMLImageElement | null = null;
  ballEl: HTMLElement;
  recentEl: HTMLElement;
  canto = '';
  flowing = false;
  advancing = false;
  celebrating = false;
  machineDone = new Set<string>();
  sweepTimer: ReturnType<typeof setInterval>;
  listener: HubListener;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'bingo', BW);
    this.panel.classList.add('with-scores');
    this.board.append(bakeCanvas(`<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="972" viewBox="0 0 ${BW} 972">${felt(BW)}</svg>`, BW, 972, 'board-img'));
    this.ballEl = h('div', { class: 'layer', style: `left:${BALL_X}px;top:${BALL_Y}px;width:${BALL}px;height:${BALL}px` });
    this.recentEl = h('div', { class: 'layer', style: `left:${BALL_X + BALL + 40}px;top:262px;height:66px;width:700px` });
    this.board.append(this.ballEl, this.recentEl);
    this.undoState = null;
    this.hub.open(table.id);
    this.hub.seatInfo = (i) => this.info(i);
    this.hub.game = this;
    this.listener = {
      linked: (seat, same) => {
        // Quien ya puso nombre en esta mesa no tiene que volver a escribirlo al reconectar.
        if (this.seat(seat)?.fromPhone && same) this.hub.needName.delete(seat);
        keepSeat(this.app, this.table.id, this.cfg, seat, this.hub.deviceAt(seat));
        this.app.saveTable(this.table);
        this.refreshPanel();
      },
      named: (seat, name) => this.setName(seat, name),
      connection: () => this.refreshPanel(),
    };
    this.hub.listeners.add(this.listener);
    this.sweepTimer = setInterval(() => {
      this.hub.sweep();
      this.watchdog();
    }, 5000);
  }

  // ---------- Asientos ----------

  humans(): number[] {
    return this.cfg.seats.map((s, i) => (s.kind === 'persona' ? i : -1)).filter((i) => i >= 0);
  }

  machines(): number[] {
    return this.cfg.seats.map((s, i) => (s.kind === 'maquina' ? i : -1)).filter((i) => i >= 0);
  }

  info(i: number): SeatInfo {
    const s = this.seat(i);
    const id = IDENTITIES[s.identity];
    return { seat: i, label: s.name.trim() || `Jugador ${i + 1}`, name: s.fromPhone ? s.name : '', color: id.color, dark: id.dark, colorName: id.colorName, shape: id.shape, shapeName: id.shapeName };
  }

  setName(seat: number, raw: string): void {
    const s = this.seat(seat);
    if (!s) return;
    let name = raw || s.name.trim() || `Jugador ${seat + 1}`;
    // Dos con el mismo nombre: se distinguen por el color de su asiento.
    if (this.cfg.seats.some((o, i) => i !== seat && seatName(o, this.cfg.seats).toLowerCase() === name.toLowerCase())) name = `${name} (${IDENTITIES[s.identity].colorName.toLowerCase()})`;
    this.cfg.seats[seat] = { ...s, name, fromPhone: true };
    keepSeat(this.app, this.table.id, this.cfg, seat, this.hub.deviceAt(seat));
    this.app.saveTable(this.table);
    this.refreshPanel();
  }

  // ---------- Pantalla ----------

  render(): void {
    const s = this.state;
    const im = bakeImg(boardSvg(s, this.canto), 'board-img', `Tablero de bolas: han salido ${s.drawn}`);
    if (this.boardImg) this.boardImg.replaceWith(im);
    else this.ballEl.before(im);
    this.boardImg = im;
    const b = lastBall(s);
    this.ballEl.replaceChildren(b ? bakeImg(ballSvg(b, BALL), '', `Bola ${b}`) : '');
    const rec = drawnBalls(s).slice(-7, -1).reverse();
    this.recentEl.replaceChildren(rec.length ? bakeImg(recentSvg(rec), '', `Antes: ${rec.join(', ')}`) : '');
    this.refreshPanel();
  }

  /** Panel: cuántos están listos, quién falta y el estado de cada móvil (siempre con texto). */
  refreshPanel(): void {
    if (!this.alive) return;
    const s = this.state;
    const q = s.q ?? { ready: [], muted: [] };
    const all = this.cfg.seats.map((_, i) => i);
    const missing = all.filter((i) => !q.ready.includes(i));
    this.turnBox.replaceChildren(
      h('div', {}, h('div', { class: 'who' }, s.drawn ? `Listos: ${q.ready.length} de ${all.length}` : 'Cada uno con su móvil'), h('div', { class: 'sub' }, !s.drawn ? 'La tele canta, vosotros tacháis' : missing.length ? `Falta: ${missing.map((i) => this.name(i)).join(', ')}` : '¡Todos listos!')),
    );
    this.diceBox.replaceChildren();
    this.setSide(
      ...all.map((i) => {
        const seat = this.seat(i);
        let st: string;
        if (seat.kind === 'maquina') st = q.ready.includes(i) || !s.drawn ? '✓ Lista' : 'Mirando…';
        else if (!this.hub.isLinked(i)) st = 'Sin móvil';
        else if (!this.hub.isOnline(i)) st = 'Sin conexión';
        else if (q.muted.includes(i)) st = '🦆 Calladito';
        else if (q.ready.includes(i)) st = '✓ Listo';
        else st = s.drawn ? 'Tachando…' : '✓ Conectado';
        const d = s.ducks?.[i] ?? 0;
        return h('div', { class: 'score-row', 'aria-current': s.drawn && !q.ready.includes(i) ? 'true' : undefined }, h('span', { html: tokenSvg(seat.identity, 44) }), h('span', { class: 'score-name' }, `${this.name(i)} · ${s.points[i]}${d ? ` · 🦆${d}` : ''}`), h('strong', {}, st));
      }),
    );
  }

  cancelSelection(): boolean {
    return false;
  }

  pauseExtras(): PanelButton[] {
    return [{ label: 'Conectar un móvil', key: 'movil', onClick: () => void this.relink() }];
  }

  pause(): void {
    this.hub.paused = true;
    this.hub.publish();
    void openPause(this.app, this, this.pauseExtras()).finally(() => {
      this.hub.paused = false;
      if (!this.alive) return;
      this.hub.publish();
      // Si alguien se quedó sin móvil (o se cambió una máquina por persona), a la sala.
      if (this.humans().some((i) => !this.hub.isLinked(i))) void this.flow();
      else this.maybeAdvance();
    });
  }

  /** Cambiar de móvil o recuperar a alguien: QR nuevo solo para ese asiento. */
  async relink(): Promise<void> {
    const seats = this.humans();
    const i = await this.app.choose<number>('¿Qué móvil conectamos?', seats.map((k) => ({ value: k, label: this.name(k), sub: this.hub.isOnline(k) ? 'conectado' : 'sin conexión', icon: tokenSvg(this.seat(k).identity, 64) })), { cancel: 'Volver' });
    if (i === null) return;
    // El móvil de antes sigue valiendo hasta que la tele acepte el nuevo.
    if (this.base) await linkPhones(this.app, this.hub, this.base, [{ seat: i, identity: this.seat(i).identity }], (k) => this.info(k), [i], true);
    await this.flow();
  }

  /** La sala por móviles inactivos sale una vez al abrir la mesa. */
  private idleOnce = false;

  swapSeat(i: number, seat: Seat): void {
    if (seat.kind === 'maquina') this.hub.revoke(i);
    super.swapSeat(i, seat);
  }

  // ---------- Desarrollo de la partida ----------

  resume(): void {
    if (!this.alive) return;
    void this.flow();
  }

  async flow(): Promise<void> {
    if (this.flowing || !this.alive) return;
    this.flowing = true;
    try {
      this.render();
      if (!this.base) {
        try {
          this.base = await startServer(this.hub);
        } catch (e) {
          await this.app.notice('No puedo conectar con los móviles', `${(e as Error).message} Comprobad que la tele está en la wifi o el cable de casa.`, 'Volver');
          this.flowing = false;
          this.pause();
          return;
        }
      }
      // Los móviles de la partida anterior se sientan solos en el asiento con su nombre.
      if (this.hub.adopt(this.humans().map((seat) => ({ seat, name: this.info(seat).label, device: this.seat(seat).device }))).length) this.hub.publish();
      const unlinked = this.humans().filter((i) => !this.hub.isLinked(i));
      // Regla de Javi: un móvil inactivo sigue vinculado, pero su asiento libre lo puede ocupar otro.
      const idle = this.idleOnce ? [] : this.humans().filter((i) => this.hub.isLinked(i) && !this.hub.isOnline(i));
      this.idleOnce = true;
      if (unlinked.length || idle.length) {
        this.hub.phase = this.state.drawn ? 'game' : 'lobby';
        this.hub.publish();
        this.standardActions([]);
        this.say('Cada uno escanea su código con el móvil.', '', false);
        const ok = await linkPhones(this.app, this.hub, this.base, this.humans().map((seat) => ({ seat, identity: this.seat(seat).identity })), (i) => this.info(i), idle);
        if (!this.alive) return;
        if (!ok) {
          this.flowing = false;
          this.pause();
          return;
        }
      }
      this.hub.phase = 'game';
      this.hub.publish();
      this.render();
      const s = this.state;
      if (s.phase === 'over') {
        await this.end();
        return;
      }
      if (!s.drawn) {
        this.standardActions([{ label: 'Sacar la primera bola', key: 'bola', primary: true, onClick: () => void this.doDraw() }], 'bola');
        this.say('Cuando tengáis el cartón en el móvil, saca la primera bola.', '', false);
        return;
      }
      this.playActions();
      this.machinesAct();
      this.maybeAdvance();
    } finally {
      this.flowing = false;
    }
  }

  playActions(): void {
    this.standardActions(
      [
        { label: 'Repetir', key: 'rep', primary: true, onClick: () => this.repeat() },
        // Sin cronómetros: si alguien se despista, la tele decide no esperarle.
        { label: 'Sacar bola', key: 'next', onClick: () => this.forceNext() },
      ],
      'rep',
    );
  }

  forceNext(): void {
    const s = this.state;
    if (!this.alive || this.celebrating || this.busy || s.phase !== 'play' || !s.drawn || s.drawn >= 90) return;
    void this.doDraw();
  }

  repeat(): void {
    const b = lastBall(this.state);
    if (b) this.say(`¡El ${b}!`, this.canto);
  }

  /**
   * Red de seguridad: si todos han dado OK y la bola no ha salido (un aviso se cruzó con la
   * animación, un menú cerrado a destiempo…), se desatasca sola. No es un cronómetro de juego.
   */
  watchdog(): void {
    const now = Date.now();
    if (this.busy && now - this.busyAt > 8000) this.busy = false;
    if (this.advancing && now - this.advancingAt > 8000) this.advancing = false;
    if (this.celebrating && now - this.celebratingAt > 15000) this.celebrating = false;
    if (!this.app.hasDialog() && this.state.drawn < 90) this.maybeAdvance();
  }

  busyAt = 0;
  celebratingAt = 0;
  advancingAt = 0;

  async doDraw(): Promise<void> {
    if (this.busy || !this.alive || this.state.phase !== 'play' || this.state.drawn >= 90) return;
    this.busy = true;
    this.busyAt = Date.now();
    this.advancing = false;
    const s = remoteDraw(this.state, this.machines());
    this.commit(s);
    const b = lastBall(s);
    this.canto = s.v.cantos ? CALLS[b] ?? this.cantoFor(b) : '';
    this.sfx('ball');
    this.render();
    this.hub.publish();
    const im = this.ballEl.firstElementChild as HTMLElement | null;
    if (im && this.app.speed > 0)
      await im
        .animate([{ transform: 'translateY(-160px) scale(.3) rotate(-200deg)', opacity: 0 }, { transform: 'translateY(0) scale(1.06) rotate(10deg)', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 1 }], { duration: this.dur(650), easing: 'ease-out' })
        .finished.catch(() => undefined);
    this.say(`¡El ${b}!`, this.canto);
    this.busy = false;
    this.playActions();
    this.machinesAct();
    this.maybeAdvance();
  }

  cantoFor(b: number): string {
    if (b < 10) return `solo el ${b}`;
    const a = Math.floor(b / 10);
    const c = b % 10;
    if (a === c) return `${['', 'once', 'los dos patitos', 'treinta y tres', 'cuarenta y cuatro', 'cincuenta y cinco', 'sesenta y seis', 'setenta y siete', 'ochenta y ocho'][a]}, repetido`;
    return Math.random() < 0.3 ? `${a} y ${c}, el ${b}` : '';
  }

  /** Las máquinas miran su cartón (ya tachado), cantan si tienen premio y dan su OK. */
  machinesAct(): void {
    const s = this.state;
    for (const m of this.machines()) {
      const key = `${s.round}:${s.drawn}:${m}`;
      if (this.machineDone.has(key) || s.q?.ready.includes(m)) continue;
      this.machineDone.add(key);
      this.later(1400 + Math.random() * 1800, () => {
        const now = this.state;
        if (now.drawn !== s.drawn || now.round !== s.round || now.phase !== 'play') return;
        if (machineHasPrize(now, m)) this.claim(m, now.stages[now.stage]);
        const r = remoteReady(this.state, m, this.state.drawn);
        if (r.res === 'ok') {
          this.commit(r.state);
          this.hub.publish();
          this.refreshPanel();
          this.maybeAdvance();
        }
      });
    }
  }

  maybeAdvance(): void {
    const s = this.state;
    if (!this.alive || this.celebrating || this.busy || this.advancing || s.phase !== 'play' || !s.drawn || !allReady(s)) return;
    if (s.drawn >= 90) {
      this.say('¡No quedan bolas en el bombo!', 'Quien tenga premio, que lo cante.');
      return;
    }
    this.advancing = true;
    this.advancingAt = Date.now();
    // Un respiro antes de la siguiente bola; si hay un menú abierto, espera a que se cierre.
    this.later(this.dur(900) + 300, () => {
      this.advancing = false;
      if (allReady(this.state)) void this.doDraw();
    });
  }

  // ---------- Órdenes de los móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    const s = this.state;
    switch (cmd.t) {
      case 'mark': {
        const r = remoteMark(s, seat, Number(cmd.card), Number(cmd.cell), cmd.on !== false);
        if (r.res === 'ok') {
          this.commit(r.state);
          this.hub.publish();
          return { ok: true };
        }
        if (r.res === 'dup') return { ok: true };
        return { ok: false };
      }
      case 'ready': {
        const r = remoteReady(s, seat, Number(cmd.drawId));
        if (r.res === 'ok') {
          const missed = missedMarks(s, seat).length;
          this.commit(r.state);
          this.sfx('clic');
          if (missed) {
            this.hub.publish();
            this.refreshPanel();
            this.maybeAdvance();
            return { ok: true, msg: 'Vale. Ojo, que algo se te ha escapado en el cartón 👀' };
          }
          this.hub.publish();
          this.refreshPanel();
          this.maybeAdvance();
          return { ok: true };
        }
        if (r.res === 'dup') return { ok: true };
        return { ok: false, msg: 'Esa bola ya pasó: mira la nueva.' };
      }
      case 'claim': {
        const st = String(cmd.stage) as Stage;
        return this.claim(seat, st);
      }
      default:
        return { ok: false };
    }
  }

  claim(seat: number, stage: Stage): CommandReply {
    const r = remoteClaim(this.state, seat, stage);
    switch (r.res) {
      case 'won':
        this.commit(r.state);
        this.hub.publish();
        void this.celebrate(r.prize!, seat);
        return { ok: true, msg: `¡${plain(stage)}! La tele lo está cantando.` };
      case 'wrong': {
        const fakes = fakeMarks(this.state, seat).sort((a, b) => a - b);
        this.commit(r.state);
        this.sfx('quack');
        const n = r.state.ducks?.[seat] ?? 1;
        const who = this.name(seat);
        const joke = fakes.length ? `Tachó ${fakes.length === 1 ? 'el' : 'los'} ${fakes.join(', ')}… ¡y no ${fakes.length === 1 ? 'ha' : 'han'} salido!` : pick(DUCK);
        this.say(`¡Cuac! ${who} ha cantado ${plain(stage).toLowerCase()} sin tenerla.${n > 1 ? ` Ya van ${n} patos.` : ''}`, joke);
        this.hub.publish();
        this.refreshPanel();
        const until = this.state.drawn >= 90 ? '' : ' Castigo: calladito hasta la próxima bola.';
        return { ok: false, duck: true, fakes, msg: `${pick(DUCK_PHONE)}${until}${n > 1 ? ` Llevas ${n} patos.` : ''}` };
      }
      case 'late':
        return { ok: false, msg: '¡Se te adelantaron!' };
      case 'muted':
        return { ok: false, msg: 'Calladito hasta la próxima bola.' };
      case 'early':
        return { ok: false, msg: `Ahora se juega ${plain(this.state.stages[this.state.stage]).toLowerCase()}.` };
      default:
        return { ok: false, msg: 'Esta ronda ya ha terminado.' };
    }
  }

  async celebrate(p: Prize, seat: number): Promise<void> {
    this.celebrating = true;
    this.celebratingAt = Date.now();
    const big = p.stage === 'bingo';
    const name = this.name(seat);
    this.sfx(big ? 'horn' : 'bell');
    if (big) this.sfx('applause');
    const col = IDENTITIES[this.seat(seat).identity].color;
    confetti([col, '#F7D046', '#FFFFFF'], undefined, big, big ? 16 : 10);
    stars(96 + BW / 2, 54 + 300, big);
    this.say(`¡${plain(p.stage)} de ${name}!`, pick(['¡Qué suerte!', 'Cantado y bien cantado.', `¡Y con la bola ${p.ball}!`]));
    this.refreshPanel();
    this.render();
    await this.wait(this.dur(2600) + 600);
    this.celebrating = false;
    if (!this.alive) return;
    if (this.state.phase === 'over') {
      await this.end();
      return;
    }
    this.say(`Seguimos: ahora se juega ${plain(this.state.stages[this.state.stage]).toLowerCase()}.`, '');
    this.render();
    this.maybeAdvance();
  }

  async end(): Promise<void> {
    const s = this.state;
    const winners = finalWinners(s);
    const bingo = [...s.prizes].reverse().find((p) => p.stage === 'bingo');
    const owner = (p: Prize) => this.name(s.cards[p.cards[0]].owner);
    const facts: string[] = [];
    if (bingo) facts.push(`Bingo de ${owner(bingo)} con la bola ${bingo.ball}, tras ${bingo.balls} bolas`);
    const linea = s.prizes.find((p) => p.stage === 'linea');
    if (linea) facts.push(`Línea: ${owner(linea)}`);
    facts.push(`Puntos: ${s.points.map((p, i) => `${this.name(i)} ${p}`).join(', ')}`);
    const most = Math.max(0, ...(s.ducks ?? []));
    if (most) facts.push(`Rey de los patos: ${(s.ducks ?? []).flatMap((d, i) => (d === most ? [this.name(i)] : [])).join(' y ')} (${most} ${most === 1 ? 'cuac' : 'cuacs'})`);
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
    this.hub.publish();
    await this.finish({ winner: winners.map((i) => this.name(i)).join(' y '), identity: this.seat(winners[0]).identity, motto: '¡Bingo!', facts, winners, forfeits, stats });
  }

  // ---------- Vista de cada móvil ----------

  /** Con un cartón, el móvil en apaisado lo enseña más grande; con dos, mejor en vertical. */
  prefersLandscape(seat: number): boolean {
    return this.state.cards.filter((c) => c.owner === seat).length === 1;
  }

  viewFor(seat: number): BingoPhoneView {
    const s = this.state;
    const q = s.q ?? { ready: [], muted: [] };
    const drawn = drawnBalls(s);
    const over = s.phase === 'over';
    const bingo = [...s.prizes].reverse().find((p) => p.stage === 'bingo');
    return {
      game: 'bingo',
      round: s.round,
      drawId: s.drawn,
      ball: lastBall(s),
      recent: drawn.slice(-6, -1).reverse(),
      drawn,
      stage: s.stages[s.stage],
      stages: s.stages,
      cards: s.cards.map((c, idx) => ({ idx, owner: c.owner, nums: c.nums, marked: c.marked })).filter((c) => c.owner === seat).map(({ idx, nums, marked }) => ({ idx, nums, marked })),
      ready: q.ready.includes(seat),
      readyCount: q.ready.length,
      readyTotal: s.seats,
      muted: q.muted.includes(seat),
      ducks: s.ducks?.[seat] ?? 0,
      // Solo bolas anteriores: el aviso no puede delatar si la bola de ahora está en el cartón.
      missed: forgottenMarks(s, seat).length,
      prizes: s.prizes.map((p) => {
        const owners = [...new Set(p.cards.map((i) => s.cards[i].owner))];
        return { stage: p.stage, names: owners.map((o) => this.name(o)).join(' y '), mine: owners.includes(seat) };
      }),
      phase: over ? 'over' : s.drawn ? 'play' : 'wait',
      result: over && bingo ? `¡Bingo de ${[...new Set(bingo.cards.map((i) => this.name(s.cards[i].owner)))].join(' y ')}!` : '',
      points: s.points[seat] ?? 0,
    };
  }

  destroy(): void {
    super.destroy();
    clearInterval(this.sweepTimer);
    this.hub.listeners.delete(this.listener);
    const id = this.table.id;
    if (this.app.save.data.tables.some((t) => t.id === id)) {
      // Guardar y salir: los móviles siguen unidos y ven la pausa hasta volver a esta mesa.
      this.hub.game = null;
      this.hub.phase = 'lobby';
      this.hub.paused = true;
      this.hub.publish();
      return;
    }
    // Partida terminada o abandonada: los móviles ven el resultado un minuto y se cierra todo.
    const last = new Map(this.humans().map((i) => [i, this.viewFor(i)]));
    this.hub.game = { onCommand: () => ({ ok: false, msg: 'La partida ha terminado.' }), viewFor: (i) => last.get(i) ?? null };
    this.hub.publish();
    setTimeout(() => {
      if (this.hub.tableId !== id) return;
      this.hub.close();
      // Con móviles en la sobremesa el servidor sigue: así se sientan solos en la siguiente partida.
      if (!this.hub.hasCarry()) void stopServer();
    }, 60_000);
  }
}
