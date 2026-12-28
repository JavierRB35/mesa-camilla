/**
 * A ciegas en la tele. Mientras se dibuja, la tele solo enseña quién ha entregado y el tiempo: los
 * dibujos y los objetos no se ven hasta que se repiten, trazo a trazo. En «El lápiz loco» el papel de
 * la tele se pinta en directo con lo que llega del móvil. Se juega siempre con el móvil de cada uno.
 */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import { MAX_DIBUJOS, type SavedTable } from '../../core/save';
import { speak, spokenMs } from '../../core/voice';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { CiegasPhoneView, Command, CommandReply } from '../../remote/protocol';
import { h, setText } from '../../ui/dom';
import { stars } from '../../ui/fx';
import { tokenSvg } from '../../ui/shapes';
import { GameView, pausedMsg, soleLast, type GameDef, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { papelSvg } from './art';
import { dibujoPath, Lienzo } from './lienzo';
import { era, saca, sinArticulo } from './palabras';
import {
  abrirLoco, acabar, actual, borra, candidatos, cerrarVotos, corregir, create, empezarLoco, especial, EXTRA_MS, gana, ganadores, listo, LOCO_SEG, marcar, miDibujo,
  otroObjeto, puntos, recoger, REFLEJOS_MS, repartir, repetirLoco, RETRASO_MS, seguir, traza, ultimo, valor, votar, type CState, type Truco,
} from './rules';
import { descodifica, gasta, mide, type Punto, type Tramo } from './trazos';

const BW = 1100;
/** Papel de la tele, y dónde cae en él el cuadrado del lápiz loco. */
const PW = 1060;
const PH = 700;
const CUADRO = { k: 0.68, dx: (PW - 680) / 2, dy: 10 };
/** Lo que se deja ver la respuesta: da tiempo a que el autor corrija. */
const RESPUESTA_MS = 7000;
/** Lo que tarda en hacer caso a OK un botón al que el foco ha llegado solo. */
const CALMA_MS = 2500;
/** Lo que tarda en salir, más o menos, la tinta que va llegando del lápiz loco. */
const GOTEO_MS = 140;

const TRUCO: Record<Truco, string> = {
  espejo: 'dibuja en espejo',
  retraso: 'llega con retraso',
  reves: 'dibuja boca abajo',
  giro: 'dibuja de lado',
};
const PASOS = [
  'Cada uno recibe en su móvil un objeto distinto y lo dibuja. La pantalla se queda en blanco: nadie ve lo que hace.',
  'Después, la tele enseña los dibujos y los demás dicen en voz alta qué son. Cuanto antes, más puntos.',
];

const PASOS_LOCO = [
  'Por turnos, uno dibuja en su móvil mirando la tele. Pero el lápiz va en espejo, boca abajo, de lado o con retraso.',
  'Los demás dicen en voz alta qué es. Cuanto antes, más puntos para quien acierta y para quien dibuja.',
];

const lista = (xs: string[]): string => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : (xs[0] ?? ''));
const pts = (n: number): string => `${n} ${n === 1 ? 'punto' : 'puntos'}`;

class CiegasView extends GameView<CState> implements RemoteGame {
  phones: PhoneTable;
  head: HTMLElement;
  body: HTMLElement;
  papel: Lienzo;
  /** Se escriben sin rehacer la cabecera. */
  num: HTMLElement;
  vale: HTMLElement;
  flowing = false;
  /** Momento que ya está en marcha: volver de una pausa no lo empieza otra vez. */
  armed = '';
  reloj: { t: number; total: number; para: () => void } | null = null;
  /** «¡Lápices arriba!»: se espera un instante a los últimos trazos. */
  cerrando = false;
  /** Lápiz loco: puntos que han llegado y aún no se han pintado. */
  tinta: (Tramo & { at: number })[] = [];
  punta: Punto | null = null;
  enfocado = '';
  calma = 0;
  galeria = false;

  constructor(app: App, table: SavedTable) {
    // Una partida guardada a medio dibujar con el lápiz loco repite ese turno.
    table.state = repetirLoco(table.state as CState);
    super(app, table, 'ciegas', BW);
    this.head = h('div', { class: 'cg-head paper' });
    this.body = h('div', { class: 'cg-body' });
    this.num = h('b', { class: 'cg-num' });
    this.vale = h('span', { class: 'cg-vale' });
    this.papel = new Lienzo(PW, PH, 12, 0.5);
    this.board.append(h('div', { class: 'cg-board' }, this.head, this.body));
    this.actions.addEventListener('keydown', (e) => this.sinQuerer(e), true);
    this.phones = new PhoneTable(this);
    this.render();
  }

  get s(): CState {
    return this.state;
  }

  live(): boolean {
    return this.alive;
  }

  phonesChanged(): void {
    if (!this.alive) return;
    if (this.s.fase === 'prep' || this.s.fase === 'dibuja') this.render();
    this.showTurn();
    this.phones.hub.publish();
    this.comprueba();
  }

  commit(state: CState): void {
    super.commit(state);
    this.phones.hub.publish();
  }

  say(text: string, saying = '', voice: Voz = true): void {
    super.say(text, saying, voice);
    this.phones?.hub.publish();
  }

  standardActions(extra: PanelButton[], focus?: string): void {
    this.undoState = null;
    // La partida avanza sola: un OK que iba para «Empezar» no puede acertarle a otro botón.
    if (focus && focus !== this.enfocado) this.calma = performance.now() + CALMA_MS;
    if (focus) this.enfocado = focus;
    super.standardActions(extra, focus);
  }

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

  pause(): void {
    this.phones.pause(this.pauseExtras(), () => this.resume());
  }

  swapSeat(i: number, seat: Seat): void {
    this.phones.swapSeat(i, seat);
    super.swapSeat(i, seat);
  }

  key(): string {
    return `${this.s.ronda}.${this.s.fase}.${this.s.pos}`;
  }

  color(seat: number): string {
    return IDENTITIES[this.seat(seat).identity].dark;
  }

  conMovil(i: number): boolean {
    return this.phones.status(i) === 'Con su móvil';
  }

  // ---------- Palabras ----------

  /** Una palabra que no haya salido en las últimas partidas; queda apuntada. */
  saco = (fuera: string[]): string => {
    const p = saca(this.s.nivel, fuera, this.app.save.data.dibujos, Math.random);
    this.app.save.update((d) => (d.dibujos = [...d.dibujos.filter((x) => x !== p), p].slice(-MAX_DIBUJOS)));
    return p;
  };

  // ---------- Pantalla ----------

  /** Sin rondas a ciegas: el lápiz loco no es la ronda especial, es la partida. */
  soloLoco(): boolean {
    return this.s.rondas === 0;
  }

  titulo(): string {
    const s = this.s;
    if (this.soloLoco()) return (s.vueltas ?? 1) > 1 ? `Ronda ${Math.floor(s.pos / s.n) + 1} de ${s.vueltas}` : 'Un turno cada uno';
    return especial(this.s) ? 'Ronda especial' : `Ronda ${this.s.ronda} de ${this.s.rondas}`;
  }

  render(): void {
    const s = this.s;
    if (s.fase === 'galeria' || s.fase === 'premio' || s.fase === 'fin') {
      this.colgar();
      return;
    }
    const p = puntos(s);
    this.setScores(this.cfg.seats.map((_, i) => ({ seat: i, name: this.name(i), score: `${p[i]}` })), actual(s)?.autor ?? -1);
    if (s.fase === 'prep' || s.fase === 'dibuja') {
      const text = s.fase === 'dibuja' ? 'Cada uno dibuja en su móvil, sin ver lo que hace.' : especial(s) ? 'Por turnos, uno dibuja mirando la tele, pero el lápiz no le obedece.' : 'Cuando estéis listos, pulsadlo en el móvil.';
      this.head.replaceChildren(h('div', { class: 'cg-tit' }, h('span', {}, this.titulo()), h('strong', {}, s.fase === 'dibuja' ? '¡A dibujar!' : especial(s) ? 'El lápiz loco' : 'A ciegas'), h('span', {}, text)), s.fase === 'dibuja' ? this.num : '');
      this.body.replaceChildren(
        s.fase === 'prep' && s.ronda === 1 ? h('div', { class: 'cg-pasos paper' }, ...(this.soloLoco() ? PASOS_LOCO : PASOS).map((t) => h('p', {}, t))) : '',
        h('div', { class: `cg-ring${s.n === 4 ? ' dos' : ''}` },
          ...this.cfg.seats.map((seat, i) =>
            h('div', { class: `cg-p${s.listos[i] ? ' done' : ''}`, style: `--c:${IDENTITIES[seat.identity].color}` },
              h('span', { html: tokenSvg(seat.identity, 64) }),
              h('span', { class: 'cg-nm' }, this.slotName(i)),
              h('span', { class: 'cg-st' }, this.phones && !this.conMovil(i) ? this.phones.status(i) : s.listos[i] ? '✓ Listo' : s.fase === 'dibuja' ? 'Dibujando…' : 'Preparándose…'),
            ),
          ),
        ),
      );
      return;
    }
    const d = actual(s)!;
    const seat = this.seat(d.autor);
    const who = this.name(d.autor);
    if (s.fase === 'turno') {
      this.head.replaceChildren(h('div', { class: 'cg-tit' }, h('span', {}, this.titulo()), h('strong', {}, 'El lápiz loco'), h('span', {}, `Turno ${(s.pos % s.n) + 1} de ${s.n}`)));
      this.body.replaceChildren(
        h('div', { class: 'cg-cartel paper' },
          h('span', { html: tokenSvg(seat.identity, 150) }),
          h('strong', {}, `Le toca a ${who}`),
          h('p', {}, `Hoy el lápiz ${TRUCO[d.truco ?? 'espejo']}.`),
          h('p', { class: 'muted' }, `${who}, dibuja en el móvil mirando la tele. Los demás, a adivinar desde el primer trazo.`),
        ),
      );
      return;
    }
    const fin = s.fase === 'solucion';
    this.head.replaceChildren(
      h('span', { class: 'cg-tok', html: tokenSvg(seat.identity, 84) }),
      h('div', { class: 'cg-de' }, h('strong', {}, who), h('span', {}, d.truco ? `El lápiz ${TRUCO[d.truco]}` : `Dibujo ${s.pos + 1} de ${s.cola.length}`)),
      ...(fin ? [] : [this.vale, this.num]),
    );
    const g = gana(s, d);
    if (this.papel.el.parentElement?.parentElement !== this.body) this.body.replaceChildren(h('div', { class: 'cg-papel' }, this.papel.el), h('div', { class: 'cg-pie paper' }));
    const pie = this.body.lastElementChild!;
    pie.className = `cg-pie paper${fin ? ' fin' : ''}`;
    if (fin) pie.replaceChildren(h('strong', {}, `${era(d.palabra)}`), h('span', {}, d.quien.length ? `+${d.vale} para ${lista(this.cfg.seats.flatMap((_, i) => (g[i] ? [this.name(i)] : [])))}` : 'Nadie lo ha acertado'));
    else pie.replaceChildren(h('span', {}, `¿Qué es? Decidlo en voz alta.`));
  }

  /** La galería, a todo lo ancho: el panel se esconde y sus botones suben a la cabecera. */
  colgar(): void {
    const s = this.s;
    const ids = candidatos(s);
    const premio = s.fase !== 'galeria';
    if (!this.galeria) {
      this.galeria = true;
      this.board.style.width = '1728px';
      this.panel.style.display = 'none';
      // Las columnas que dejan los cuadros más grandes.
      const W = 1696;
      const H = 796;
      let best = { cols: 1, w: 0, hh: 0 };
      for (let cols = 1; cols <= Math.min(ids.length, 8); cols++) {
        const rows = Math.ceil(ids.length / cols);
        const w = Math.min(520, Math.floor((W - 12 * (cols - 1)) / cols));
        const hh = Math.floor((H - 12 * (rows - 1)) / rows) - 60;
        if (Math.min(w / 1.25, hh) > Math.min(best.w / 1.25, best.hh)) best = { cols, w, hh };
      }
      const { cols, w, hh } = best;
      this.head.parentElement!.classList.add('muro');
      this.head.classList.add('ancha');
      this.head.replaceChildren(h('div', { class: 'cg-tit' }, h('strong', {}, 'La galería')), this.msgBox, this.actions);
      this.body.replaceChildren(
        h('div', { class: 'cg-gal', style: `grid-template-columns:repeat(${cols},${w}px)` },
          ...ids.map((i, k) => {
            const d = s.dibujos[i];
            const l = new Lienzo(w - 8, hh - 4, Math.max(5, hh / 50));
            l.todo(d.trazos, this.color(d.autor));
            return h('div', { class: 'cg-cuadro', 'data-i': i }, l.el, h('b', { class: 'cg-n' }, String(k + 1)), h('span', { class: 'cg-quien', html: tokenSvg(this.seat(d.autor).identity, 46) }), h('div', { class: 'cg-cap' }, sinArticulo(d.palabra)));
          }),
        ),
      );
    }
    for (const el of this.body.querySelectorAll<HTMLElement>('.cg-cuadro')) {
      const win = premio && s.desastres.includes(Number(el.dataset.i));
      el.classList.toggle('win', win);
      el.classList.toggle('off', premio && s.desastres.length > 0 && !win);
    }
  }

  showTurn(): void {
    const s = this.s;
    const d = actual(s);
    if (!d) this.setTurn(null);
    else this.setTurn(d.autor, this.conMovil(d.autor) ? (s.fase === 'turno' || s.fase === 'loco' ? 'El lápiz loco' : 'A ciegas') : this.phones.status(d.autor), s.fase === 'turno' || s.fase === 'loco' ? undefined : `Dibujo de ${this.name(d.autor)}`);
  }

  // ---------- El reloj ----------

  /**
   * Cuenta el tiempo de este momento; con la pausa o un aviso abierto, se para. `fn` devuelve `true`
   * mientras haya algo que pintar seguido: entonces se la llama en cada refresco de la pantalla y, si
   * no, cada `cada` ms. En la tele, un dibujo que avanza con un reloj propio (cada 40 ms) llega tarde
   * en 6 de cada 10 fotogramas; al compás de la pantalla, en menos de 1 de cada 100.
   */
  corre(total: number, cada: number, fn: (t: number, dt: number) => unknown): void {
    this.para();
    let last = performance.now();
    let vivo = true;
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sigue = (seguido: boolean): void => {
      if (!vivo) return;
      if (seguido) raf = requestAnimationFrame(paso);
      else timer = setTimeout(paso, cada);
    };
    const r = {
      t: 0,
      total,
      para: () => {
        vivo = false;
        cancelAnimationFrame(raf);
        clearTimeout(timer);
      },
    };
    const paso = (): void => {
      const now = performance.now();
      const dt = Math.min(now - last, 400);
      last = now;
      if (!this.alive || this.flowing || this.phones.hub.paused || this.app.hasDialog()) return sigue(false);
      r.t += dt;
      let seguido = false;
      try {
        seguido = fn(r.t, dt) === true;
      } finally {
        sigue(seguido);
      }
    };
    this.reloj = r;
    sigue(false);
  }

  para(): void {
    this.reloj?.para();
    this.reloj = null;
  }

  restan(): number {
    return this.reloj ? Math.max(0, Math.ceil((this.reloj.total - this.reloj.t) / 1000)) : 0;
  }

  pintaReloj(vale?: number): void {
    const left = this.restan();
    if (this.num.textContent !== String(left)) {
      this.num.textContent = String(left);
      this.num.classList.toggle('prisa', left <= 5);
      if (left > 0 && left <= 5) this.sfx('toc');
    }
    if (vale) setText(this.vale, `Vale ${pts(vale)}`);
  }

  /** Lo que vale acertar en este instante. */
  valeAhora(perdon = 0): number {
    const r = this.reloj;
    if (!r) return 1;
    const dibujando = this.s.fase === 'loco' ? r.total : r.total - EXTRA_MS;
    return valor(Math.max(0, r.t - perdon) / dibujando);
  }

  // ---------- Flujo ----------

  resume(): void {
    if (this.alive) void this.flow();
  }

  /** Pasa a otro momento de la partida. */
  pasa(s: CState): void {
    if (s === this.s) return;
    this.para();
    this.cerrando = false;
    this.commit(s);
    void this.flow();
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
    const nuevo = this.armed !== this.key();
    this.armed = this.key();
    this.render();
    this.showTurn();
    this.botones();
    if (nuevo) this.empieza();
    this.phones.hub.publish();
    this.comprueba();
  }

  botones(): void {
    const s = this.s;
    const acierto: PanelButton[] = [
      { label: 'Acierta', key: 'quien', onClick: () => void this.preguntaQuien() },
      { label: 'Nadie', key: 'nadie', onClick: () => this.respuesta(null) },
    ];
    switch (s.fase) {
      case 'prep':
        return this.standardActions([{ label: 'Empezar', key: 'ya', primary: true, onClick: () => this.arranca() }], 'ya');
      case 'dibuja':
        return this.standardActions([{ label: 'Terminar ya', key: 'fin', onClick: () => this.lapicesArriba() }], 'menu');
      case 'ensena':
      case 'loco':
        return this.standardActions(acierto, 'quien');
      case 'solucion':
        return this.standardActions([{ label: 'Seguir', key: 'sig', primary: true, onClick: () => this.siguiente() }], 'sig');
      case 'turno':
        return this.standardActions([
          { label: 'Empezar', key: 'ya', primary: true, onClick: () => this.pasa(empezarLoco(this.s)) },
          { label: 'Saltar', key: 'salta', onClick: () => this.pasa(seguir(this.s, this.saco)) },
        ], 'ya');
      case 'galeria':
        return this.standardActions([{ label: 'Cerrar votación', key: 'cerrar', onClick: () => this.pasa(cerrarVotos(this.s)) }], 'menu');
      default:
        return this.standardActions([]);
    }
  }

  /** Lo que pasa una sola vez al entrar en cada momento. */
  empieza(): void {
    const s = this.s;
    const d = actual(s);
    switch (s.fase) {
      case 'prep': {
        const text = especial(s) ? `${this.soloLoco() ? 'El' : 'Ronda especial: el'} lápiz loco. Uno dibuja mirando la tele, pero el lápiz no le obedece. Los demás, a adivinar.` : s.ronda === 1 ? 'Preparad los móviles. En cuanto estéis listos, cada uno verá lo que le toca dibujar.' : `Ronda ${s.ronda}. ¿Listos para dibujar otra vez a ciegas?`;
        const f = this.fresh && this.relata() ? this.momento('empieza') : null;
        this.fresh = false;
        this.say(text, '', false);
        speak(f ? `${f.voz} ${text}` : text);
        break;
      }
      case 'dibuja':
        this.sfx('whistle');
        this.say(`¡A dibujar! Tenéis ${s.seg} segundos.`, 'Mira tu móvil: es un secreto.');
        this.corre(s.seg * 1000, 200, () => {
          this.pintaReloj();
          if (!this.restan()) this.lapicesArriba();
        });
        this.pintaReloj();
        break;
      case 'ensena': {
        const g = this.papel.prepara(d!.trazos, this.color(d!.autor));
        // A velocidad de mano: ni un garabato eterno ni un dibujo que sale de golpe.
        const ms = Math.min(16000, Math.max(9000, (g.total / 330) * 1000));
        this.say(`Esto lo ha dibujado ${this.name(d!.autor)}. ¿Qué es?`);
        let va = -1;
        this.corre(ms + EXTRA_MS, 40, (t) => {
          const k = this.papel.avanza(Math.min(1, t / ms), this.app.speed === 0);
          if (k !== va) {
            va = k;
            this.sfx('chalk');
          }
          this.pintaReloj(this.valeAhora());
          if (!this.restan()) this.respuesta(null);
          return t < ms;
        });
        this.pintaReloj(3);
        break;
      }
      case 'turno':
        this.say(`Le toca a ${this.name(d!.autor)}. El lápiz ${TRUCO[d!.truco ?? 'espejo']}.`, 'Dibuja en el móvil, pero mirando la tele.');
        break;
      case 'loco':
        this.sfx('whistle');
        this.tinta = [];
        this.punta = null;
        this.papel.limpia(this.color(d!.autor), CUADRO, true);
        this.say(`¡Dibuja ${this.name(d!.autor)}! ¿Qué es?`);
        this.corre(LOCO_SEG * 1000, 40, (_, dt) => {
          const queda = this.gotea(dt);
          this.pintaReloj(this.valeAhora());
          if (!this.restan()) this.respuesta(null);
          return queda;
        });
        this.pintaReloj(3);
        break;
      case 'solucion':
        this.papel.todo(d!.trazos, this.color(d!.autor), d!.truco ? CUADRO : undefined);
        this.cuentaRespuesta();
        break;
      case 'galeria':
        this.sfx('bell');
        this.say('Votad en el móvil el dibujo más desastroso.', 'Suma 1 punto. El vuestro no vale.', false);
        speak('Se abre la galería. Votad en el móvil el dibujo más desastroso, que suma un punto. El vuestro no vale.');
        break;
      case 'premio': {
        const who = s.desastres.map((i) => `${this.name(s.dibujos[i].autor)} (${sinArticulo(s.dibujos[i].palabra).toLowerCase()})`);
        this.sfx(who.length ? 'horn' : 'paper');
        const text = who.length > 2 ? `Empate en el desastre entre ${who.length} dibujos: 1 punto para cada autor.` : who.length ? `${who.length > 1 ? 'Empate en el desastre' : 'El más desastroso'}: ${lista(who)}. Suma${who.length > 1 ? 'n' : ''} 1 punto.` : 'Nadie ha votado: ningún dibujo se lleva el premio.';
        this.say(text);
        this.corre(6500, 200, (t) => t >= 6500 && this.pasa(acabar(this.s)));
        break;
      }
      case 'fin':
        void this.end();
    }
  }

  /**
   * Pinta lo que ha llegado del lápiz loco, repartido para que la línea no vaya a saltos: cuanta más
   * tinta espera, más corre. Devuelve si queda algo por pintar ya.
   */
  gotea(dt: number): boolean {
    const now = performance.now();
    const listos = this.tinta.findIndex((x) => x.at > now);
    const due = this.tinta.splice(0, listos < 0 ? this.tinta.length : listos);
    if (!due.length) return false;
    this.papel.une(gasta(due, Math.max(dt * 0.12, mide(due) * (1 - Math.exp(-dt / GOTEO_MS)))));
    this.tinta.unshift(...(due as typeof this.tinta));
    return due.length > 0;
  }

  arranca(): void {
    if (this.s.fase !== 'prep') return;
    this.pasa(especial(this.s) ? abrirLoco(this.s, this.saco) : repartir(this.s, this.saco));
  }

  lapicesArriba(): void {
    if (this.s.fase !== 'dibuja' || this.cerrando) return;
    this.cerrando = true;
    this.para();
    this.sfx('bell');
    this.say('¡Lápices arriba!', '', false);
    speak('¡Lápices arriba!');
    const key = this.key();
    this.later(1500, () => {
      if (this.key() !== key || !this.cerrando) return;
      this.cerrando = false;
      const r = recoger(this.s);
      if (r.fase !== 'ensena') this.say('Esta vez nadie ha dibujado nada.');
      this.pasa(r);
    });
  }

  /** Se para el dibujo y se enseña qué era. */
  respuesta(who: number | null): string | null {
    const r = marcar(this.s, who, who === null ? 1 : this.valeAhora(REFLEJOS_MS));
    if (typeof r === 'string') return r;
    this.pasa(r);
    return null;
  }

  async preguntaQuien(): Promise<void> {
    const d = actual(this.s);
    const key = this.key();
    if (!d) return;
    // El tiempo se para con la lista abierta: se cuenta lo que valía al pulsar.
    const i = await this.app.choose<number>('¿Quién ha acertado?', this.cfg.seats.flatMap((x, k) => (k === d.autor ? [] : [{ value: k, label: this.name(k), icon: tokenSvg(x.identity, 64) }])), { cancel: 'Nadie todavía' });
    if (i !== null && this.alive && this.key() === key) this.respuesta(i);
  }

  textoRespuesta(): string {
    const d = actual(this.s)!;
    const q = d.quien.map((i) => this.name(i));
    const autor = this.name(d.autor);
    if (!q.length) return `Nadie lo acierta. ${era(d.palabra)}.`;
    const premio = q.length > 1 ? `${d.vale === 1 ? 'Un punto' : pts(d.vale)} para cada uno, y también para ${autor}` : d.vale === 1 ? `Un punto, y otro para ${autor}` : `${pts(d.vale)}, y otros ${d.vale} para ${autor}`;
    return `¡${lista(q)} lo ${q.length > 1 ? 'aciertan' : 'acierta'}! ${era(d.palabra)}. ${premio}.`;
  }

  cuentaRespuesta(): void {
    const s = this.s;
    const d = actual(s)!;
    this.sfx(d.quien.length ? 'xylo' : 'nope');
    if (d.quien.length) stars(96 + BW / 2, 480, d.vale === 3);
    const text = this.textoRespuesta();
    // Un comentario del repertorio como mucho: cómo queda la tabla al cerrar la ronda o el acierto.
    const extra = (ultimo(s) ? this.tabla(puntos(s)) : null) ?? (d.quien.length === 1 ? this.chispa('acierto', { jugador: this.name(d.quien[0]) }) : null);
    const voz = extra ? `${text} ${extra.voz}` : text;
    this.say(text, '', false);
    speak(voz);
    this.espera(Math.max(RESPUESTA_MS, this.relata() ? spokenMs(voz) + 1500 : 0));
  }

  espera(ms: number): void {
    this.corre(ms, 200, (t) => t >= ms && this.siguiente());
  }

  siguiente(): void {
    if (this.s.fase === 'solucion') this.pasa(seguir(this.s, this.saco));
  }

  /** ¿Están todos? A un móvil sin conexión no se le espera. */
  comprueba(): void {
    const s = this.s;
    if (this.flowing || this.phones.hub.paused || this.armed !== this.key()) return;
    const ya = (hecho: boolean[]) => hecho.some((x) => x) && hecho.every((x, i) => x || !this.conMovil(i));
    const key = this.key();
    const luego = (fn: () => void, sigue: () => boolean) => this.later(600, () => this.key() === key && sigue() && fn());
    if (s.fase === 'prep' && ya(s.listos)) luego(() => this.arranca(), () => ya(this.s.listos));
    else if (s.fase === 'dibuja' && ya(s.listos)) luego(() => this.lapicesArriba(), () => ya(this.s.listos));
    else if (s.fase === 'galeria' && ya(s.votos.map((v) => v !== null))) luego(() => this.pasa(cerrarVotos(this.s)), () => true);
  }

  async end(): Promise<void> {
    const s = this.s;
    const p = puntos(s);
    const w = ganadores(s);
    const nada = Math.max(...p) === 0;
    const order = p.map((_, i) => i).sort((a, b) => p[b] - p[a]);
    const mal = s.desastres.map((i) => `${sinArticulo(s.dibujos[i].palabra)}, de ${this.name(s.dibujos[i].autor)}`);
    await this.finish({
      winner: nada ? 'Empate' : w.map((i) => this.name(i)).join(' y '),
      identity: w.length === 1 ? this.seat(w[0]).identity : -1,
      motto: nada ? 'Ni uno se ha entendido' : 'Arte con los ojos cerrados',
      facts: [order.map((i) => `${this.name(i)} ${p[i]}`).join(' · '), ...(mal.length > 2 ? [`El más desastroso: empate entre ${mal.length} dibujos.`] : mal.length ? [`El más desastroso: ${lista(mal)}.`] : []), `En la galería, ${candidatos(s).length} dibujos.`],
      winners: nada ? [] : w,
      last: soleLast(p),
    });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    // Los trazos esperan en el móvil y llegan al seguir.
    if (this.phones.hub.paused || this.app.hasDialog()) return cmd.t === 'traza' ? { ok: false, retry: true } : { ok: false, msg: pausedMsg(this.app) };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
    const s = this.s;
    const d = actual(s);
    switch (cmd.t) {
      case 'traza': {
        const r = traza(s, seat, Number(cmd.s), cmd.p);
        if (typeof r === 'string') return { ok: false, msg: r };
        // Sin guardar ni avisar a los móviles en cada trozo: se guarda con el siguiente cambio.
        this.state = r;
        this.table.state = r;
        if (s.fase === 'loco') this.moja(s, r);
        return { ok: true };
      }
      case 'borra': {
        const r = borra(s, seat);
        if (r === s) return { ok: false };
        this.commit(r);
        if (s.fase === 'loco') {
          this.tinta = [];
          this.punta = null;
          this.papel.limpia(this.color(seat), CUADRO, true);
        }
        this.sfx('paper');
        return { ok: true };
      }
      case 'listo': {
        if (this.cerrando) return { ok: false, msg: 'Se acabó el tiempo.' };
        const r = listo(s, seat, cmd.si !== false);
        if (r === s) return { ok: true };
        this.commit(r);
        this.sfx('click');
        this.render();
        this.comprueba();
        return { ok: true };
      }
      case 'otro': {
        const r = otroObjeto(s, seat, this.saco);
        if (typeof r === 'string') return { ok: false, msg: r };
        this.commit(r);
        return { ok: true };
      }
      case 'empieza':
        if (s.fase !== 'turno' || d?.autor !== seat) return { ok: false };
        this.pasa(empezarLoco(s));
        return { ok: true };
      case 'marca': {
        if (d?.autor !== seat) return { ok: false, msg: 'Eso lo dice quien ha hecho el dibujo.' };
        if (s.fase !== 'solucion') {
          const no = this.respuesta(cmd.quien === null ? null : Number(cmd.quien));
          return no ? { ok: false, msg: no } : { ok: true };
        }
        const r = corregir(s, Number(cmd.quien));
        if (typeof r === 'string') return { ok: false, msg: r };
        this.commit(r);
        this.render();
        this.say(this.textoRespuesta(), '', false);
        this.espera(RESPUESTA_MS);
        return { ok: true };
      }
      case 'voto': {
        const r = votar(s, seat, Number(cmd.i));
        if (typeof r === 'string') return { ok: false, msg: r };
        this.commit(r);
        this.sfx('paper');
        const n = r.votos.filter((v) => v !== null).length;
        this.say(`Votad en el móvil el dibujo más desastroso. ${n === 1 ? 'Ha votado 1' : `Han votado ${n}`} de ${s.n}.`, '', false);
        this.comprueba();
        return { ok: true };
      }
      default:
        return { ok: false };
    }
  }

  /** Apunta en la cola de pintar lo nuevo del lápiz loco (ya torcido por las reglas). */
  moja(antes: CState, ahora: CState): void {
    const a = actual(antes)!.trazos;
    const b = actual(ahora)!;
    const k = b.trazos.length - 1;
    const nuevo = b.trazos.length > a.length;
    if (nuevo) this.punta = null;
    const at = performance.now() + (b.truco === 'retraso' ? RETRASO_MS : 0);
    for (const p of descodifica(b.trazos[k].slice(nuevo ? 0 : a[k].length))) {
      this.tinta.push({ a: this.punta, b: p, at });
      this.punta = p;
    }
  }

  viewFor(seat: number): CiegasPhoneView {
    const s = this.s;
    const d = actual(s);
    const mio = miDibujo(s, seat);
    const p = puntos(s);
    const visto = s.fase === 'solucion' && !!d;
    const w = s.fase === 'fin' ? ganadores(s) : [];
    return {
      game: 'ciegas',
      key: this.key(),
      fase: s.fase,
      ronda: this.titulo(),
      especial: especial(s),
      // El objeto solo viaja a su autor; a los demás, cuando ya se ve en la tele.
      objeto: mio ? mio.palabra : visto ? d.palabra : null,
      era: visto ? `${era(d.palabra)}.` : '',
      autor: d ? this.name(d.autor) : '',
      soyAutor: d?.autor === seat,
      truco: d?.truco ? TRUCO[d.truco] : '',
      listo: s.listos[seat],
      cambiar: s.fase === 'dibuja' && !s.cambiado[seat],
      trazos: mio?.trazos.length ?? 0,
      cerrando: this.cerrando,
      restan: s.fase === 'dibuja' || s.fase === 'loco' ? this.restan() : 0,
      acertantes: visto ? d.quien : [],
      gana: visto ? gana(s, d)[seat] : 0,
      rivales: this.cfg.seats.flatMap((x, i) => (i === seat ? [] : [{ seat: i, name: this.name(i), color: IDENTITIES[x.identity].color }])),
      cuadros: s.fase === 'galeria' ? candidatos(s).flatMap((i, k) => (s.dibujos[i].autor === seat ? [] : [{ i, num: k + 1, que: sinArticulo(s.dibujos[i].palabra) }])) : [],
      voto: s.votos[seat],
      puntos: p[seat],
      final: s.fase === 'fin' ? (Math.max(...p) === 0 ? 'Empate: nadie ha puntuado.' : w.includes(seat) ? '¡Has ganado la partida!' : `Gana${w.length > 1 ? 'n' : ''} ${lista(w.map((i) => this.name(i)))}.`) : '',
    };
  }

  destroy(): void {
    this.para();
    super.destroy();
    this.phones.destroy();
  }
}

function summary(cfg: TableConfig, s: CState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const p = puntos(s);
  const w = ganadores(s);
  return {
    line: p.map((x, i) => `${name(i)} ${x}`).join(', '),
    leader: w.length === 1 ? `Va ganando ${name(w[0])}` : null,
    facts: [especial(s) ? 'El lápiz loco' : `Ronda ${s.ronda} de ${s.rondas}`],
  };
}

function thumb(cfg: TableConfig, s: CState): string {
  // El último dibujo ya resuelto; si aún no hay, el del juego.
  const d = s.dibujos.filter((x) => x.vale > 0 && x.trazos.length).pop();
  const art = d
    ? `<rect x="16" y="16" width="168" height="168" rx="14" fill="#fffaf0" stroke="#2B211B" stroke-width="4"/><path transform="translate(24 24)" d="${dibujoPath(d.trazos, 152)}" fill="none" stroke="${IDENTITIES[cfg.seats[d.autor].identity].dark}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<g transform="translate(4 14) scale(.64)">${papelSvg().replace(/<\/?svg[^>]*>/g, '')}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#2E7D86"/>${art}</svg>`;
}

export const CIEGAS: GameDef<CState> = {
  id: 'ciegas',
  name: 'A ciegas',
  min: 3,
  max: 6,
  boardW: BW,
  create: (cfg, seed) => {
    const v = cfg.variants;
    const rondas = cfg.quick ? 1 : v.rondas === '1' ? 1 : v.rondas === '2' ? 2 : 3;
    return create(cfg.seats.length, {
      // Solo el lápiz loco: las rondas son turnos, y cada uno tiene los mismos.
      ...(v.modo === 'loco' ? { rondas: 0, loco: true, vueltas: rondas } : { rondas, loco: v.modo !== 'ciegas' }),
      nivel: v.nivel === 'facil' || v.nivel === 'dificil' ? v.nivel : 'mezcla',
      seg: v.tiempo === '30' ? 30 : v.tiempo === '60' ? 60 : 45,
    }, seed);
  },
  summary,
  thumb,
  view: CiegasView,
};
