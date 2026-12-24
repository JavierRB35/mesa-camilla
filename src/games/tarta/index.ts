/**
 * La tarta del saber en la tele: a la izquierda, la ruleta de barquillero; a su lado, la pregunta
 * con sus cuatro respuestas y el tiempo; abajo, la tarta de cada jugador. Se juega siempre con
 * móviles: todos contestan a la vez y la tele solo enseña quién ha contestado, nunca el qué, hasta
 * que se acaba el tiempo.
 */
import type { App } from '../../app';
import { seatName, type Seat } from '../../core/players';
import { frase, nombreLetra } from '../../core/relato';
import { MAX_PREGUNTAS, type SavedTable } from '../../core/save';
import { speak, spokenMs } from '../../core/voice';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, TartaPhoneView } from '../../remote/protocol';
import { bakeCanvas, bakeImg } from '../../ui/bake';
import { h } from '../../ui/dom';
import { hop, stars } from '../../ui/fx';
import { tokenSvg } from '../../ui/shapes';
import { GameView, pausedMsg, soleLast, type GameDef, type Voz } from '../base';
import { gameGuide } from '../guide';
import type { PanelButton, Summary, TableConfig } from '../types';
import { cakeSvg, pointerSvg, temaIconSvg, wheelAngle, wheelSvg } from './art';
import { BANCO, elegir, preguntaDe, respuestas, type Nivel } from './banco';
import {
  completa, contestar, create, elegirOpciones, empezar, esFinal, girar, haAcertado, letrasDe, mejores, pedirSeguir, porciones, POR_PORCION,
  preguntar, resolver, seguir, SEGUNDOS, todosHanContestado, type TState,
} from './rules';
import { TEMAS } from './temas';
import { paraVoz } from './voz';

const BW = 1728;
const LETRAS = 'ABCD';
/** Sin narrador, lo que se da para leer la pregunta antes de que empiece a correr el tiempo. */
const LEER_MS = 5000;
/** Lo que tarda en hacer caso a OK un botón al que el foco ha llegado solo, porque la partida ha avanzado. */
const CALMA_MS = 3000;
const TICK = '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#2B211B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 13l5 5L20 6"/></svg>';

const lista = (xs: string[]): string => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : (xs[0] ?? ''));
const punto = (t: string): string => (/[.!?…]$/.test(t) ? t : `${t}.`);
const plural = (n: number): string => `${n} ${n === 1 ? 'porción' : 'porciones'}`;

class TartaView extends GameView<TState> implements RemoteGame {
  phones: PhoneTable;
  wheel: HTMLElement;
  card: HTMLElement;
  row: HTMLElement;
  players: { el: HTMLElement; cake: HTMLElement; status: HTMLElement; ok: HTMLElement; key: string }[] = [];
  angle = 0;
  /** Segundos que quedan (se ven en la cabecera de la pregunta). */
  left = SEGUNDOS;
  bars: HTMLElement[] = [];
  num: HTMLElement | null = null;
  /** Momento que ya tiene su reloj en marcha: volver de una pausa no arranca otro. */
  armed = '';
  flowing = false;
  lastText = '';
  cardKey = '';
  /** Botón que tiene el foco de serie, y hasta cuándo no se le hace caso a OK. */
  enfocado = '';
  calma = 0;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'tarta', BW);
    this.el.classList.add('tarta');
    this.wheel = h('div', { class: 'ta-wheel' }, bakeCanvas(wheelSvg(), 600, 600));
    this.card = h('div', { class: 'ta-card' });
    this.row = h('div', { class: `ta-row${this.cfg.seats.length > 4 ? ' many' : ''}` });
    this.board.style.cssText = 'left:0;top:0;width:1920px;height:1080px';
    this.board.append(h('div', { class: 'ta-wheel-shadow' }), this.wheel, h('div', { class: 'ta-pointer' }, bakeImg(pointerSvg())), this.card, this.row, this.actions);
    this.actions.classList.add('ta-actions');
    this.actions.addEventListener('keydown', (e) => this.sinQuerer(e), true);
    this.panel.style.display = 'none';
    this.setAngle(this.state.actual ? wheelAngle(this.state.actual.tema) : 0);
    this.buildRow();
    this.phones = new PhoneTable(this);
    this.render();
  }

  get s(): TState {
    return this.state;
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (!this.alive) return;
    this.paintRow();
    this.phones.hub.publish();
  }

  commit(state: TState): void {
    super.commit(state);
    this.phones.hub.publish();
  }

  say(text: string, saying = '', voice: Voz = true): void {
    super.say(text, saying, voice);
    if (!/^(Cada uno escanea|¡Todos conectados)/.test(text)) this.lastText = text;
    this.phones.hub.publish();
  }

  standardActions(extra: PanelButton[], focus?: string): void {
    this.undoState = null;
    // La partida avanza sola: quien iba a pulsar «Empezar» o «Seguir» se encontraría con «Menú».
    if (focus && focus !== this.enfocado) this.calma = focus === 'sig' ? 0 : performance.now() + CALMA_MS;
    if (focus) this.enfocado = focus;
    super.standardActions(extra, focus);
  }

  /** Un OK que llega tarde no abre la pausa ni empieza sin esperar. El ratón y Atrás van siempre, y mover el foco lo quita. */
  sinQuerer(e: KeyboardEvent): void {
    if (e.key.startsWith('Arrow')) this.calma = 0;
    else if (e.key === 'Enter' && performance.now() < this.calma) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  cancelSelection(): boolean {
    return false;
  }

  pauseExtras(): PanelButton[] {
    return [];
  }

  pause(): void {
    this.phones.pause(this.pauseExtras(), () => this.resume());
  }

  swapSeat(i: number, seat: Seat): void {
    this.phones.swapSeat(i, seat);
    super.swapSeat(i, seat);
  }

  key(): string {
    return `${this.s.num}.${this.s.fase}`;
  }

  setAngle(deg: number): void {
    this.angle = deg;
    this.wheel.style.transform = `rotate(${deg}deg)`;
  }

  // ---------- Dibujo ----------

  buildRow(): void {
    this.players = this.cfg.seats.map(() => {
      const cake = h('div', { class: 'ta-cake' });
      const ok = h('div', { class: 'ta-ok', html: TICK });
      const status = h('div', { class: 'ta-status' });
      return { el: h('div', { class: 'ta-player' }, cake, ok, h('div', { class: 'ta-name' }), status), cake, status, ok, key: '' };
    });
    this.row.replaceChildren(...this.players.map((p) => p.el));
  }

  status(i: number): string {
    const s = this.s;
    if (this.phones && s.fase !== 'solucion' && s.fase !== 'fin' && this.phones.status(i) !== 'Con su móvil') return this.phones.status(i);
    if (s.fase === 'quien') return s.opciones[i] ? `${s.opciones[i]} respuestas` : 'Eligiendo…';
    if (s.fase === 'pregunta') return s.dadas[i] === null ? 'Pensando…' : '¡Listo!';
    if (s.fase === 'solucion') {
      if (s.dadas[i] === null) return 'Sin contestar';
      return haAcertado(s, i) ? '¡Acierta!' : 'Falla';
    }
    return esFinal(s) && s.finalistas.includes(i) ? '¡A por la final!' : plural(porciones(s, i));
  }

  paintRow(): void {
    const s = this.s;
    this.players.forEach((p, i) => {
      // La tarta es un mapa de bits: solo se traza otra vez cuando cambia.
      const key = s.hits[i].join('');
      if (key !== p.key) {
        p.key = key;
        const w = s.n > 4 ? 238 : 278;
        const c = bakeCanvas(cakeSvg(s.hits[i], w), w, Math.round((w * 236) / 300), '', `Tarta de ${this.name(i)}: ${plural(porciones(s, i))}`);
        // La anterior se queda hasta que la nueva está trazada, para que no parpadee.
        void c.ready.then(() => p.key === key && p.cake.replaceChildren(c));
        if (!p.cake.childElementCount) p.cake.append(c);
      }
      const name = p.el.querySelector('.ta-name')!;
      const label = this.name(i);
      if (name.textContent !== label) name.replaceChildren(h('span', { html: tokenSvg(this.seat(i).identity, 44) }), h('span', { class: 'ta-nm' }, label));
      const st = this.status(i);
      if (p.status.textContent !== st) p.status.textContent = st;
      const done = s.fase === 'pregunta' ? s.dadas[i] !== null : s.fase === 'quien' ? s.opciones[i] > 0 : s.fase === 'solucion' && haAcertado(s, i);
      p.ok.classList.toggle('on', done);
      p.el.classList.toggle('bad', s.fase === 'solucion' && !haAcertado(s, i));
    });
  }

  /** «Pregunta 5 de 20», «Pregunta final»… */
  counter(): string {
    const s = this.s;
    if (esFinal(s) && s.fase !== 'solucion') return s.modo === 'corta' || s.desempates ? 'Desempate' : 'Pregunta final';
    const n = s.num + (s.fase === 'gira' ? 1 : 0);
    return s.modo === 'corta' && n <= s.total ? `Pregunta ${n} de ${s.total}` : `Pregunta ${n}`;
  }

  render(): void {
    const s = this.s;
    this.paintRow();
    const key = `${this.key()}`;
    if (key === this.cardKey) return;
    this.cardKey = key;
    this.bars = [];
    this.num = null;
    this.card.className = `ta-card ${s.fase}`;
    if (s.fase === 'quien') {
      this.card.replaceChildren(
        h('div', { class: 'ta-head plain' }, h('span', {}, 'La tarta del saber')),
        h('div', { class: 'ta-intro' },
          h('p', {}, h('b', {}, 'En tu móvil, elige cuántas respuestas quieres ver: '), 'cuatro, o dos si eres peque.'),
          // Sin el segundo paso: ya lo dicen el párrafo de arriba y el reloj.
          ...gameGuide('tarta').steps.filter((_, i) => i !== 1).map((t) => h('p', { class: 'ta-step' }, t)),
        ),
      );
      return;
    }
    if (s.fase === 'gira' || !s.actual) {
      const who = lista(s.finalistas.map((i) => this.name(i)));
      const text = !esFinal(s)
        ? '¿Qué tema toca?'
        : s.modo === 'corta' || s.desempates
          ? `Desempate: ${who}. Quien acierte en solitario se lleva la tarta.`
          : `${who} ${s.finalistas.length === 1 ? 'tiene' : 'tienen'} las seis porciones. Si ${s.finalistas.length === 1 ? 'acierta, gana' : 'solo uno acierta, gana'} la partida.`;
      this.card.replaceChildren(h('div', { class: 'ta-head plain' }, h('span', {}, this.counter())), h('div', { class: `ta-wait${esFinal(s) ? ' long' : ''}` }, text));
      return;
    }
    const q = preguntaDe(s.actual.id);
    const t = TEMAS[s.actual.tema];
    const res = q ? respuestas(q) : ['', '', '', ''];
    const solved = s.fase !== 'pregunta';
    const head = h('div', { class: 'ta-head', style: `background:${t.color};color:${t.ink}` }, h('span', { class: 'ta-ico', html: temaIconSvg(t.id, 64, t.ink) }), h('span', { class: 'ta-tema' }, t.short), h('span', { class: 'ta-count' }, this.counter()));
    if (!solved) {
      this.bars = Array.from({ length: SEGUNDOS }, () => h('i'));
      this.num = h('b', {}, String(this.left));
      head.append(h('span', { class: 'ta-time' }, h('span', { class: 'ta-bars' }, ...this.bars), this.num));
      this.paintClock();
    }
    this.card.replaceChildren(
      head,
      h('div', { class: `ta-q${(q?.pregunta.length ?? 0) > 72 ? ' long' : ''}` }, q?.pregunta ?? ''),
      h('div', { class: 'ta-as' },
        ...s.actual.orden.map((r, l) =>
          h('div', { class: `ta-a${solved ? (r === 0 ? ' good' : ' off') : ''}` },
            h('b', {}, LETRAS[l]),
            h('span', { class: res[r].length > 24 ? 'largo' : '' }, res[r]),
            solved ? h('div', { class: 'ta-who' }, ...s.dadas.flatMap((d, i) => (d === r ? [h('span', { html: tokenSvg(this.seat(i).identity, 48) })] : []))) : '',
          ),
        ),
      ),
      solved && q ? h('div', { class: 'ta-fact' }, q.curiosidad) : '',
    );
  }

  paintClock(): void {
    this.bars.forEach((b, i) => b.classList.toggle('o', i >= this.left));
    if (this.num) {
      this.num.textContent = String(this.left);
      this.num.parentElement!.classList.toggle('hurry', this.left <= 5);
    }
  }

  // ---------- Flujo ----------

  resume(): void {
    if (this.alive) void this.flow();
  }

  async flow(): Promise<void> {
    if (this.flowing || !this.alive) return;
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
    this.render();
    this.phones.hub.publish();
    const s = this.s;
    if (s.fase === 'quien') {
      this.standardActions([{ label: 'Empezar', key: 'ya', onClick: () => this.start() }], 'ya');
      return;
    }
    // Con el reloj de este momento ya en marcha (se vuelve de una pausa), basta con los botones.
    const armed = this.armed === this.key();
    if (s.fase === 'solucion') this.standardActions([{ label: 'Seguir', key: 'sig', onClick: () => this.next() }], 'sig');
    else this.standardActions([], 'menu');
    if (armed) return;
    this.armed = this.key();
    if (s.fase === 'gira') void this.spin();
    else if (s.fase === 'pregunta') this.ask();
    else if (s.fase === 'solucion') this.later(9000, () => this.next(s.num));
    else void this.end();
  }

  start(): void {
    if (this.s.fase !== 'quien') return;
    this.sfx('paper');
    this.commit(empezar(this.s));
    let hold = 0;
    if (this.relata() && this.fresh) {
      const f = this.momento('empieza');
      if (f) {
        speak(f.voz);
        hold = spokenMs(f.voz) - this.dur(3200);
      }
    }
    this.fresh = false;
    this.render();
    this.later(Math.max(0, hold), () => void this.flow());
  }

  /** Gira la ruleta hasta el tema y saca la pregunta. Una sola vuelta corta, solo con transform. */
  async spin(): Promise<void> {
    const s = this.s;
    const tema = girar(s, Math.random);
    const from = this.angle;
    // Cae dentro del sector, pero no siempre en el centro.
    const target = wheelAngle(tema) + (Math.random() - 0.5) * 34;
    const to = from - 1440 - ((((from - target) % 360) + 360) % 360);
    const ms = this.dur(3200);
    if (ms) {
      for (let i = 0; i < 16; i++) setTimeout(() => this.alive && this.sfx('clic'), ms * 0.92 * (1 - Math.sqrt(1 - (i + 1) / 17)));
      const a = this.wheel.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], { duration: ms, easing: 'cubic-bezier(.15,.6,.15,1)', fill: 'forwards' });
      await a.finished.catch(() => undefined);
      if (!this.alive) return;
      this.setAngle(to % 360);
      a.cancel();
    } else this.setAngle(to % 360);
    this.sfx('bell');
    await this.wait(this.dur(500));
    if (!this.alive || this.s.fase !== 'gira') return;
    const seen = this.app.save.data.preguntas;
    const q = elegir(BANCO, TEMAS[tema].id, s.nivel, seen, s.usadas, Math.random);
    this.app.save.update((d) => (d.preguntas = [...d.preguntas.filter((x) => x !== q.id), q.id].slice(-MAX_PREGUNTAS)));
    this.left = SEGUNDOS;
    this.commit(preguntar(this.s, tema, q.id, Math.random));
    void this.flow();
  }

  /** Lee la pregunta y, cuando acaba, pone en marcha los segundos. Se puede contestar desde el principio. */
  ask(): void {
    const s = this.s;
    const q = preguntaDe(s.actual!.id);
    // Pregunta de una versión anterior que ya no está: se gira otra vez.
    if (!q) {
      this.commit({ ...s, fase: 'gira', num: s.num - 1 });
      void this.flow();
      return;
    }
    const res = respuestas(q);
    const text = `${TEMAS[s.actual!.tema].short}. ${punto(paraVoz(q.pregunta))} ${s.actual!.orden.map((r, l) => `${nombreLetra(LETRAS[l])}, ${punto(paraVoz(res[r]))}`).join(' ')}`;
    this.lastText = '';
    const read = this.relata();
    if (read) speak(text);
    this.left = SEGUNDOS;
    this.paintClock();
    const num = s.num;
    this.later(read ? spokenMs(text) : LEER_MS, () => this.tick(num));
  }

  tick(num: number): void {
    if (this.s.fase !== 'pregunta' || this.s.num !== num) return;
    if (this.left <= 0) {
      this.reveal();
      return;
    }
    this.later(1000, () => {
      if (this.s.fase !== 'pregunta' || this.s.num !== num) return;
      this.left--;
      this.paintClock();
      if (this.left > 0 && this.left <= 5) this.sfx('toc');
      this.tick(num);
    });
  }

  /** Enseña la buena, reparte los aciertos y lo cuenta. */
  reveal(): void {
    if (this.s.fase !== 'pregunta') return;
    const before = this.s;
    const r = resolver(before);
    this.commit(r);
    this.armed = this.key();
    this.render();
    const good = this.cfg.seats.map((_, i) => i).filter((i) => haAcertado(r, i));
    const won = good.filter((i) => porciones(r, i) > porciones(before, i));
    this.sfx(good.length ? 'xylo' : 'nope');
    won.forEach((i) => {
      const p = this.players[i];
      stars(this.row.offsetLeft + p.el.offsetLeft + p.el.offsetWidth / 2, this.row.offsetTop + 110, completa(r, i));
      hop(p.cake);
    });
    if (won.length) this.sfx('bell');
    const text = this.tell(r, good, won);
    this.standardActions([{ label: r.ganadores.length ? 'Ver el diploma' : 'Seguir', key: 'sig', onClick: () => this.next() }], 'sig');
    this.later(Math.max(9000, this.relata() ? spokenMs(text) + 2000 : 0), () => this.next(r.num));
  }

  tell(r: TState, good: number[], won: number[]): string {
    const q = preguntaDe(r.actual!.id)!;
    const names = lista(good.map((i) => this.name(i)));
    const facts = [`La respuesta era: ${punto(q.correcta)}`, good.length ? `${good.length === 1 ? 'Acierta' : 'Aciertan'} ${names}.` : 'No acierta nadie.'];
    if (won.length) facts.push(`${won.length === good.length ? 'Y gana' : `${lista(won.map((i) => this.name(i)))} gana`}${won.length > 1 ? 'n' : ''} porción.`);
    const brief = facts.join(' ');
    if (!this.relata()) {
      this.say(brief);
      return brief;
    }
    // Un solo comentario del repertorio: el cambio de cabeza, una racha o el acierto en solitario.
    const standing = this.tabla(r.hits.map((h) => h.filter((x) => x >= POR_PORCION).length * 100 + h.reduce((a, b) => a + b, 0)));
    const streaks = this.cfg.seats.map((_, i) => this.racha(i, haAcertado(r, i))).filter((f) => !!f);
    const extra = standing ?? streaks[0] ?? (good.length === 1 && !won.length ? this.chispa('acierto', { jugador: names }) : null) ?? (won.some((i) => porciones(r, i) === 5) ? frase('casi', { jugador: this.name(won.find((i) => porciones(r, i) === 5)!) }, 'gracia', true) : null);
    // La curiosidad va pegada a la respuesta: detrás de los nombres o de la broma no se sabe de qué habla.
    const voice = [`La respuesta era: ${punto(paraVoz(q.correcta))}`, paraVoz(q.curiosidad), ...facts.slice(1), extra ? punto(extra.voz) : ''].filter(Boolean).join(' ');
    this.say(brief, '', false);
    speak(voice);
    return voice;
  }

  next(num = this.s.num): void {
    if (this.s.fase !== 'solucion' || this.s.num !== num) return;
    this.commit(seguir(this.s));
    void this.flow();
  }

  async end(): Promise<void> {
    const s = this.s;
    this.busy = true;
    const w = s.ganadores;
    const order = this.cfg.seats.map((_, i) => i).sort((a, b) => Number(w.includes(b)) - Number(w.includes(a)) || porciones(s, b) - porciones(s, a) || s.aciertos[b] - s.aciertos[a]);
    const best = Math.max(...s.aciertos);
    await this.finish({
      winner: w.map((i) => this.name(i)).join(' y '),
      identity: w.length > 1 ? -1 : this.seat(w[0]).identity,
      motto: w.length > 1 ? 'La tarta se reparte' : 'Se come la tarta',
      facts: [
        order.map((i) => `${this.name(i)} ${porciones(s, i)}`).join(' · '),
        `Más aciertos: ${lista(order.filter((i) => s.aciertos[i] === best).map((i) => this.name(i)))} (${best} de ${s.num}).`,
      ],
      winners: w,
      last: soleLast(s.hits.map((_, i) => (w.includes(i) ? 1e4 : 0) + porciones(s, i) * 100 + s.aciertos[i])),
    });
  }

  // ---------- Móviles ----------

  /** ¿Han contestado todos los que pueden? A un móvil sin conexión no se le espera. */
  allIn(): boolean {
    const s = this.s;
    return todosHanContestado(s) || (s.dadas.some((d) => d !== null) && s.dadas.every((d, i) => d !== null || this.phones.status(i) !== 'Con su móvil'));
  }

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || !this.seat(seat)) return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    const s = this.s;
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
    if (cmd.t === 'opciones') {
      const r = elegirOpciones(s, seat, Number(cmd.n));
      if (r === s) return { ok: false };
      this.commit(r);
      this.sfx('click');
      this.paintRow();
      if (r.opciones.every((x) => x > 0)) this.later(900, () => this.start());
      return { ok: true };
    }
    if (cmd.t === 'responde') {
      const r = contestar(s, seat, Number(cmd.l));
      if (typeof r === 'string') return { ok: false, msg: r };
      this.commit(r);
      this.sfx('toc');
      this.paintRow();
      const num = r.num;
      if (this.allIn()) this.later(500, () => this.s.num === num && this.reveal());
      return { ok: true };
    }
    if (cmd.t === 'seguir') {
      const r = pedirSeguir(s, seat);
      if (r === s) return { ok: true };
      this.commit(r);
      if (r.listos.every((x, i) => x || this.phones.status(i) !== 'Con su móvil')) this.next();
      return { ok: true };
    }
    return { ok: false };
  }

  viewFor(seat: number): TartaPhoneView {
    const s = this.s;
    const q = s.actual ? preguntaDe(s.actual.id) : undefined;
    const shown = !!q && (s.fase === 'pregunta' || s.fase === 'solucion');
    const solved = s.fase === 'solucion' || s.fase === 'fin';
    const res = q ? respuestas(q) : [];
    const t = shown ? TEMAS[s.actual!.tema] : null;
    const mine = s.dadas[seat];
    return {
      game: 'tarta',
      key: this.key(),
      fase: s.fase,
      opciones: s.opciones[seat],
      tema: t ? { name: t.name, color: t.color, ink: t.ink } : null,
      pregunta: shown ? q!.pregunta : '',
      respuestas: shown ? letrasDe(s, seat).map((l) => ({ letra: l, texto: res[s.actual!.orden[l]] })) : [],
      mia: shown && mine !== null ? s.actual!.orden.indexOf(mine) : null,
      // La buena solo viaja al móvil cuando ya se ve en la tele.
      buena: shown && solved ? s.actual!.orden.indexOf(0) : null,
      tarta: TEMAS.map((x, i) => ({ name: x.short, color: x.color, hits: s.hits[seat][i] })),
      porciones: porciones(s, seat),
      aviso: esFinal(s) && s.finalistas.includes(seat) && !solved ? '¡Te juegas la partida!' : solved ? this.lastText : '',
      listo: s.listos[seat],
      result: s.fase === 'fin' || s.ganadores.length ? (s.ganadores.includes(seat) ? '¡Has ganado la partida!' : `Gana ${lista(s.ganadores.map((i) => this.name(i)))}.`) : '',
    };
  }

  destroy(): void {
    super.destroy();
    this.phones.destroy();
  }
}

function summary(cfg: TableConfig, s: TState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const top = mejores(s);
  return {
    line: cfg.seats.map((_, i) => `${name(i)} ${porciones(s, i)}/6`).join(', '),
    leader: top.length === 1 ? `Va ganando ${name(top[0])}` : null,
    facts: [s.modo === 'corta' ? `Pregunta ${Math.max(1, s.num)} de ${s.total}` : `${s.num} ${s.num === 1 ? 'pregunta' : 'preguntas'}`, s.modo === 'corta' ? 'Partida corta' : 'Tarta completa'],
  };
}

function thumb(_cfg: TableConfig, s: TState): string {
  // La tarta de quien va en cabeza.
  const cake = cakeSvg(s.hits[mejores(s)[0]]).replace(/<\/?svg[^>]*>/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#a8325a"/><g transform="translate(100 108) scale(.62)">${cake}</g></svg>`;
}

export const TARTA: GameDef<TState> = {
  id: 'tarta',
  name: 'La tarta del saber',
  min: 2,
  max: 6,
  boardW: BW,
  art: () => [[wheelSvg(), 600, 600]],
  create: (cfg) => {
    const v = cfg.variants;
    return create(cfg.seats.length, {
      modo: v.partida === 'completa' ? 'completa' : 'corta',
      total: v.partida === '12' ? 12 : 20,
      nivel: v.nivel === 'facil' || v.nivel === 'dificil' ? (v.nivel as Nivel) : 'mezcla',
    });
  },
  summary,
  thumb,
  view: TartaView,
};
