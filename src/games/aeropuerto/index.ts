/**
 * Última llamada en la tele: el aeropuerto entero, con cada persona en su puesto, los vuelos y la
 * paciencia de los pasajeros. Los avisos salen en los móviles; aquí se ve cómo acaban. Cuando a un
 * aviso le queda poco, su dibujo aparece encima del puesto, para que alguien lo vea y grite.
 */
import type { App } from '../../app';
import { IDENTITIES, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { speak, spokenMs } from '../../core/voice';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { AeropuertoPhoneView, Command, CommandReply } from '../../remote/protocol';
import { bakeCanvas, bakeImg, prebake, svgUrl, type Baked } from '../../ui/bake';
import { h, setText } from '../../ui/dom';
import { bubble, cloud, hop, stars } from '../../ui/fx';
import { tokenSvg } from '../../ui/shapes';
import { GameView, pausedMsg, type GameDef, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { dibujo } from './dibujos';
import { avion, EN_EL_AIRE, EN_TIERRA, fondo, humorSvg, nieblaSvg, sala, SITIO, trabajador } from './escena';
import { ABREN, AMBIENTE, APURO, BALDE, Baraja, CAMPAMENTO, CIERRE, FIN_TURNO, GRUPO, HORAS, LIO, LLEGA_FINO, LLEGA_MAL, MEDALLA, MEJORA, NOTA, PERRO, RAPIDO, SALE_FINO, SALE_MAL, textoApuro, VUELTA } from './frases';
import { mando, PUESTO, PUESTOS, type Puesto } from './mandos';
import {
  acabar, aprieta, avanza, comprar, contesta, create, empezar, estrellas, golpes, GRUPO_MS, lio, listo, masVotada, medallas, panelDe, peque, puestosDe, usa, votar,
  type Dificultad, type Suceso, type UState, type Vuelo,
} from './rules';

const CALMA_MS = 2500;
/** Lo mínimo que se queda escrita una frase, según lo que pesa. */
const LEER_MS = [1800, 2600, 3800, 5000];
/** Silencio entre dos frases dichas en voz alta: las voces que cuentan son las de la mesa. */
const CALLA_MS = 9000;
const AMBIENTE_MS = 11000;
const BALANCE_MS = 30000;
const PASOS = [
  'Cada uno lleva uno o varios puestos en su móvil, con sus botones.',
  'Pero los avisos te salen casi siempre a ti y los arregla otro. ¡Decidlos en voz alta!',
  'Lo que no se arregla gasta la paciencia de los pasajeros. A cero, se cierra.',
];

const lista = (xs: string[]): string => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : (xs[0] ?? ''));
const reloj = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
/** Cara de la paciencia (0 a 3) y escalón del campamento (0 a 4). */
const humor = (p: number): number => (p > 70 ? 0 : p > 45 ? 1 : p > 22 ? 2 : 3);
const campamento = (p: number): number => CAMPAMENTO.filter((c) => p <= c.hasta).length;

const PASO: Record<Puesto, string> = { factura: 'Factura', control: 'Control', pista: 'Aparca', maletas: 'Maletas', embarque: 'Embarca', torre: 'Pide pista' };
const pasoDe = (v: Vuelo): string => (!v.sale && v.pasos[v.paso] === 'torre' ? (v.vueltas ? `Vuelta ${v.vueltas + 1}` : 'Da vueltas') : PASO[v.pasos[v.paso]]);
const enElAire = (v: Vuelo): boolean => !v.sale && v.pasos[v.paso] === 'torre';

interface Persona {
  el: HTMLElement;
  cuerpo: HTMLImageElement;
  globo: HTMLElement;
  icono: HTMLImageElement;
  placa: HTMLElement;
  cara: string;
  dib: string;
  dueno: string;
}

class AeropuertoView extends GameView<UState> implements RemoteGame {
  phones: PhoneTable;
  baraja = new Baraja();
  cielo: Baked | null = null;
  hora = -1;
  capa: HTMLElement;
  niebla: HTMLElement;
  barra: HTMLElement;
  humorImg: HTMLImageElement;
  humorN = -1;
  lleno: HTMLElement;
  tit: HTMLElement;
  sub: HTMLElement;
  num: HTMLElement;
  tablon: HTMLElement;
  filas: { el: HTMLElement; ciudad: HTMLElement; paso: HTMLElement; flecha: HTMLElement; id: number }[] = [];
  salaImg: HTMLImageElement;
  salaN = -1;
  gente: Record<Puesto, Persona>;
  aviones = new Map<number, { el: HTMLImageElement; aire: boolean }>();
  carta: HTMLElement;
  cartaKey = '';
  huecoMenu: HTMLElement;
  flowing = false;
  armed = '';
  enfocado = '';
  calma = 0;
  private crono: { para(): void } | null = null;
  /** Narrador: hasta cuándo se queda lo escrito, cuánto pesa y lo que espera. */
  private dicho = { hasta: 0, peso: 0, ultimo: 0 };
  private pendiente: { txt: string; peso: number } | null = null;
  private callada = 0;
  private escalon = 0;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'aeropuerto', 1920);
    this.board.classList.add('ae-board');
    this.panel.className = 'panel ae-pie';
    this.panel.removeAttribute('style');
    this.capa = h('div', { class: 'ae-capa' });
    this.niebla = h('div', { class: 'ae-niebla', hidden: true });
    this.humorImg = bakeImg(humorSvg(0), 'ae-humor', 'Paciencia de los pasajeros');
    this.lleno = h('i');
    this.tit = h('strong');
    this.sub = h('span');
    this.num = h('b', { class: 'ae-num' });
    this.huecoMenu = h('div', { class: 'ae-menu' });
    this.barra = h('div', { class: 'ae-barra' }, this.humorImg, h('div', { class: 'ae-pac', role: 'img', 'aria-label': 'Paciencia' }, this.lleno), h('div', { class: 'ae-tit' }, this.tit, this.sub), this.num, this.huecoMenu);
    this.tablon = h('div', { class: 'ae-tablon' }, h('div', { class: 'ae-tt' }, 'Vuelos'));
    for (let i = 0; i < 6; i++) {
      const f = { ciudad: h('span', { class: 'ae-ciu' }), paso: h('span', { class: 'ae-paso' }), flecha: h('i'), el: h('div', { class: 'ae-vuelo' }), id: -1 };
      f.el.append(f.flecha, f.ciudad, f.paso);
      this.filas.push(f);
      this.tablon.append(f.el);
    }
    this.salaImg = bakeImg(sala(0), 'ae-sala');
    this.gente = Object.fromEntries(PUESTOS.map((p) => [p, this.persona(p)])) as Record<Puesto, Persona>;
    this.carta = h('div', { class: 'ae-carta paper', hidden: true });
    this.board.append(this.capa, this.niebla, this.tablon, this.salaImg, ...PUESTOS.map((p) => this.gente[p].el), this.barra, this.carta);
    this.el.addEventListener('keydown', (e) => this.sinQuerer(e), true);
    this.escalon = campamento(this.s.paciencia);
    this.phones = new PhoneTable(this);
    this.render();
  }

  get s(): UState {
    return this.state;
  }

  live(): boolean {
    return this.alive;
  }

  persona(p: Puesto): Persona {
    const { x, y, bx, by, px, py, pw } = SITIO[p];
    const cuerpo = h('img', { class: 'ae-yo', alt: '', style: `left:${x - 75}px;top:${y - 194}px` });
    const icono = h('img', { alt: '' });
    const globo = h('div', { class: 'ae-globo', hidden: true, style: `left:${bx - 55}px;top:${by - 55}px` }, icono);
    const placa = h('div', { class: 'ae-placa', style: `left:${px}px;top:${py}px;max-width:${pw}px` });
    return { el: h('div', {}, cuerpo, placa, globo), cuerpo, globo, icono, placa, cara: '', dib: '', dueno: '' };
  }

  phonesChanged(): void {
    if (!this.alive) return;
    this.render();
    this.phones.hub.publish();
    this.comprueba();
  }

  commit(state: UState): void {
    super.commit(state);
    this.phones.hub.publish();
  }

  /** Cambio pequeño en mitad del turno: no se guarda en el disco hasta el siguiente momento (o la pausa). */
  pon(state: UState): void {
    this.state = state;
    this.table.state = state;
  }

  say(text: string, saying = '', voice: Voz = true): void {
    super.say(text, saying, voice);
    this.dicho = { hasta: performance.now() + 2500, peso: 2, ultimo: performance.now() };
  }

  standardActions(extra: PanelButton[], focus?: string): void {
    this.undoState = null;
    // La partida avanza sola: un OK que iba para «Empezar» no puede abrir el menú.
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
    return `${this.s.turno}.${this.s.fase}`;
  }

  /** Los puestos de cada uno. En la huelga, quien llevaba la torre se queda con botones de todos. */
  puestos(seat: number): string[] {
    const suyos = puestosDe(this.s, seat).filter((p) => p !== 'torre' || lio(this.s) !== 'huelga');
    return suyos.length ? suyos.map((p) => PUESTO[p].nombre) : ['De todo un poco'];
  }

  color(seat: number): string {
    return IDENTITIES[this.seat(seat).identity].color;
  }

  conMovil(i: number): boolean {
    return this.phones?.status(i) === 'Con su móvil';
  }

  /**
   * En pleno turno pasan cosas varias veces por segundo. Solo se manda la vista a los móviles a los que
   * les cambia algo que no sea el tiempo, que cada uno ya cuenta por su lado.
   */
  avisa(): void {
    const cambia = this.cfg.seats.flatMap((_, i) => {
      const v = this.viewFor(i);
      const firma = JSON.stringify({ ...v, restan: 0, aviso: v.aviso && { ...v.aviso, queda: 0 }, panel: v.panel.map((m) => [m.id, m.golpes, m.atasco > 0]) });
      if (this.firmas[i] === firma) return [];
      this.firmas[i] = firma;
      return [i];
    });
    if (cambia.length) this.phones.hub.publish(cambia);
  }
  private firmas: string[] = [];

  // ---------- Pantalla ----------

  render(): void {
    const s = this.s;
    const hora = this.horaDe(s);
    if (hora !== this.hora) {
      this.hora = hora;
      const nuevo = bakeCanvas(fondo(hora), 1920, 1080, 'ae-cielo', '', true);
      const viejo = this.cielo;
      this.cielo = nuevo;
      this.capa.prepend(nuevo);
      void nuevo.ready.then(() => viejo?.remove());
    }
    const conNiebla = s.fase === 'turno' && lio(s) === 'niebla';
    if (conNiebla && !this.niebla.firstChild) this.niebla.append(bakeCanvas(nieblaSvg(), 670, 760));
    this.niebla.hidden = !conNiebla;
    this.pinta();
    this.ponCarta();
  }

  /** La hora del cielo: el último turno siempre es de noche, aunque la jornada sea corta. */
  horaDe(s: UState): number {
    return s.turnos === 1 ? 1 : Math.round(((s.turno - 1) * 4) / (s.turnos - 1));
  }

  /** Lo que cambia durante el turno. Solo se toca lo que de verdad ha cambiado. */
  pinta(): void {
    const s = this.s;
    const hm = humor(s.paciencia);
    if (hm !== this.humorN) {
      this.humorN = hm;
      this.humorImg.src = svgUrl(humorSvg(hm));
      this.lleno.style.background = ['#6fae4a', '#e2b32e', '#e07a3a', '#d23a2e'][hm];
    }
    const esc = `scaleX(${(Math.max(0, s.paciencia) / 100).toFixed(3)})`;
    if (this.lleno.style.transform !== esc) this.lleno.style.transform = esc;
    setText(this.tit, `Turno ${s.turno} de ${s.turnos}`);
    setText(this.sub, LIO[lio(s)].nombre);
    setText(this.num, reloj(s.t));
    this.num.classList.toggle('prisa', s.fase === 'turno' && s.t <= 15000);
    const sn = campamento(s.paciencia);
    if (sn !== this.salaN) {
      if (this.salaN >= 0) hop(this.salaImg, 0, 12);
      this.salaN = sn;
      this.salaImg.src = svgUrl(sala(sn));
    }
    for (const p of PUESTOS) this.pintaPuesto(p);
    this.pintaVuelos();
  }

  pintaPuesto(p: Puesto): void {
    const s = this.s;
    const g = this.gente[p];
    // En la huelga, la torre no la lleva nadie: hay una pancarta.
    const huelga = p === 'torre' && lio(s) === 'huelga' && s.fase !== 'mejora' && s.fase !== 'balance';
    const seat = s.duenos[p];
    const dueno = huelga ? 'huelga' : `${seat}|${this.slotName(seat)}|${this.conMovil(seat)}`;
    if (g.dueno !== dueno) {
      g.dueno = dueno;
      g.placa.replaceChildren(huelga ? h('span', {}, 'En huelga') : h('i', { html: tokenSvg(this.seat(seat).identity, 36) }), huelga ? '' : h('span', {}, this.slotName(seat)));
      g.placa.classList.toggle('off', !huelga && !this.conMovil(seat));
    }
    const suyos = s.avisos.filter((a) => mando(a.m).puesto === p).sort((a, b) => a.queda / a.total - b.queda / b.total);
    const parte = s.dif === 'tranquilo' ? 0.7 : s.dif === 'normal' ? 0.45 : 0.3;
    const a = suyos.find((x) => x.queda / x.total <= parte);
    const cara = `${huelga ? '#d9a441' : this.color(seat)}|${huelga ? 0 : Math.min(3, s.nervios[seat] + (a ? 1 : 0))}`;
    if (cara !== g.cara) {
      g.cara = cara;
      const [c, n] = cara.split('|');
      g.cuerpo.src = svgUrl(trabajador(c, Number(n)));
    }
    const dib = a ? mando(a.m).dib : '';
    if (dib !== g.dib) {
      g.dib = dib;
      g.globo.hidden = !dib;
      if (dib) {
        g.icono.src = svgUrl(dibujo(dib));
        this.asoma(g.globo);
      }
    }
    g.globo.classList.toggle('prisa', !!a && a.queda < 4000);
  }

  asoma(el: HTMLElement): void {
    if (this.app.speed === 0) return;
    el.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)', opacity: 1 }], { duration: 280, easing: 'ease-out' });
  }

  pintaVuelos(): void {
    const s = this.s;
    for (let i = 0; i < 6; i++) {
      const f = this.filas[i];
      const v = s.vuelos.find((x) => x.sitio === i);
      if ((v?.id ?? -1) !== f.id) {
        f.id = v?.id ?? -1;
        f.el.classList.toggle('on', !!v);
        f.el.classList.toggle('llega', !!v && !v.sale);
        setText(f.ciudad, v?.ciudad ?? '');
        setText(f.flecha, v ? (v.sale ? '↗' : '↘') : '');
      }
      setText(f.paso, v ? pasoDe(v) : '');
      const a = v && s.avisos.find((x) => x.vuelo === v.id);
      f.el.classList.toggle('mal', !!a && a.queda < 6000);
    }
    for (const [id, a] of this.aviones) if (!s.vuelos.some((v) => v.id === id)) {
      a.el.remove();
      this.aviones.delete(id);
    }
    for (const v of s.vuelos) {
      const aire = enElAire(v);
      const a = this.aviones.get(v.id);
      if (a && a.aire === aire) continue;
      const [x, y] = (aire ? EN_EL_AIRE : EN_TIERRA)[v.sitio];
      if (a) {
        // Ha aterrizado: baja de su nube a la plaza.
        const [x0, y0] = EN_EL_AIRE[v.sitio];
        a.aire = aire;
        a.el.style.left = `${x}px`;
        a.el.style.top = `${y}px`;
        if (this.app.speed) a.el.animate([{ transform: `translate(${x0 - x}px, ${y0 - y}px)` }, { transform: `translate(${(x0 - x) / 3}px, ${830 - y}px) rotate(-6deg)`, offset: 0.6 }, { transform: 'none' }], { duration: 900, easing: 'ease-in-out' });
        continue;
      }
      const el = bakeImg(avion(v.sitio, !v.sale), 'ae-avion');
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      this.capa.append(el);
      this.aviones.set(v.id, { el, aire });
      if (this.app.speed) el.animate([{ transform: aire ? 'translate(500px, -120px)' : 'translate(330px, 0)' }, { transform: 'none' }], { duration: 800, easing: 'ease-out' });
    }
  }

  /** Un avión se va (o acaba y se lo llevan). El de la fila se suelta ya: su sitio es para otro. */
  despega(id: number, sale: boolean): void {
    const a = this.aviones.get(id);
    if (!a) return;
    this.aviones.delete(id);
    if (!this.app.speed || !sale) {
      a.el.remove();
      return;
    }
    const y = parseFloat(a.el.style.top);
    const x = parseFloat(a.el.style.left);
    a.el
      .animate([{ transform: 'none' }, { transform: `translate(${1262 - x}px, ${815 - y}px)`, offset: 0.35 }, { transform: `translate(${1560 - x}px, ${800 - y}px)`, offset: 0.65 }, { transform: `translate(${2000 - x}px, ${420 - y}px) rotate(-22deg)` }], { duration: 1400, easing: 'ease-in' })
      .finished.then(() => a.el.remove(), () => a.el.remove());
  }

  daVuelta(id: number): void {
    const a = this.aviones.get(id);
    if (!a || !this.app.speed) return;
    a.el.animate([{ transform: 'none' }, { transform: 'translate(-60px, -30px) rotate(-90deg)' }, { transform: 'translate(10px, -70px) rotate(-180deg)' }, { transform: 'translate(60px, -20px) rotate(-270deg)' }, { transform: 'rotate(-360deg)' }], { duration: 900, easing: 'ease-in-out' });
  }

  // ---------- Las cartas: preparar, momento de todos, mejora y balance ----------

  ponCarta(): void {
    const s = this.s;
    const que = s.fase === 'turno' ? (s.grupo ? 'grupo' : '') : s.fase === 'fin' ? 'balance' : s.fase;
    const key = que ? `${s.turno}.${que}` : '';
    const antes = this.cartaKey;
    this.cartaKey = key;
    this.carta.hidden = !que;
    // Los botones van dentro de la carta; en pleno turno, arriba solo queda «Menú».
    const hueco = que && que !== 'grupo' ? null : this.huecoMenu;
    if (hueco && this.actions.parentElement !== hueco) hueco.append(this.actions);
    if (!que) return;
    this.carta.className = `ae-carta paper ${que}`;
    if (antes !== key) this.dedos = '';
    if (que === 'prep') this.cartaPrep();
    else if (que === 'grupo') this.cartaGrupo();
    else if (que === 'mejora') this.cartaMejora();
    else this.cartaBalance();
    if (que !== 'grupo') this.carta.append(this.actions);
    if (antes !== key) this.asoma(this.carta);
  }

  cartaPrep(): void {
    const s = this.s;
    const l = LIO[lio(s)];
    this.carta.replaceChildren(
      h('div', { class: 'ae-ct' }, h('span', {}, `Turno ${s.turno} de ${s.turnos}. ${HORAS[this.horaDe(s)]}`), h('strong', {}, s.turno === 1 ? 'Última llamada' : l.nombre), s.turno === 1 ? '' : h('p', {}, l.que)),
      s.turno === 1 ? h('ol', { class: 'ae-pasos' }, ...PASOS.map((t) => h('li', {}, t))) : '',
      h('div', { class: `ae-eq${s.n > 2 ? ' dos' : ''}` },
        ...this.cfg.seats.map((x, i) =>
          h('div', { class: `ae-m${s.listos[i] ? ' ok' : ''}` }, h('i', { html: tokenSvg(x.identity, 60) }), h('div', {}, h('b', {}, this.slotName(i)), h('span', {}, lista(this.puestos(i)))), h('em', {}, this.phones && !this.conMovil(i) ? this.phones.status(i) : s.listos[i] ? '✓' : '')),
        ),
      ),
    );
  }

  cartaGrupo(): void {
    const s = this.s;
    const g = s.grupo!;
    const G = GRUPO[g.id];
    const dedo = (i: number) => g.dedos[i] || !this.conMovil(i);
    const firma = `${s.turno}${this.cfg.seats.map((_, i) => `${g.dedos[i]}${dedo(i)}`).join()}`;
    const junto = `scaleX(${Math.min(1, g.juntos / GRUPO_MS).toFixed(2)})`;
    if (firma === this.dedos) {
      this.junto.style.transform = junto;
      return;
    }
    this.dedos = firma;
    this.junto.style.transform = junto;
    this.carta.replaceChildren(
      h('div', { class: 'ae-gt' }, bakeImg(dibujo(G.dib), 'ae-gi'), h('div', { class: 'ae-ct' }, h('strong', {}, G.titulo), h('p', {}, G.que))),
      h('div', { class: 'ae-dedos' }, ...this.cfg.seats.map((x, i) => h('div', { class: dedo(i) ? 'ok' : '' }, h('i', { html: tokenSvg(x.identity, 64) }), h('b', {}, this.slotName(i)), h('span', {}, g.dedos[i] ? '¡Apretando!' : dedo(i) ? 'Sin móvil' : 'Falta')))),
      h('div', { class: 'ae-junto' }, this.junto),
    );
  }

  private dedos = '';
  private junto = h('i');

  cartaMejora(): void {
    const s = this.s;
    const d = s.delTurno;
    const gana = masVotada(s);
    const hay = s.votos.some((v) => v !== null);
    this.carta.replaceChildren(
      h('div', { class: 'ae-ct' }, h('span', {}, `Avisos: ${d.bien} arreglados y ${d.mal} perdidos. ${d.vuelos} ${d.vuelos === 1 ? 'vuelo' : 'vuelos'}`), h('strong', {}, '¿Qué mejoramos?'), h('p', {}, 'Votadlo en el móvil. Los pasajeros descansan un poco.')),
      h('div', { class: 'ae-mejoras' },
        ...s.oferta.map((m, i) =>
          h('div', { class: hay && i === gana ? 'on' : '' }, bakeImg(dibujo(MEJORA[m].dib), ''), h('b', {}, MEJORA[m].nombre), h('span', {}, MEJORA[m].que), h('div', { class: 'ae-votos' }, ...s.votos.flatMap((v, k) => (v === i ? [h('i', { html: tokenSvg(this.seat(k).identity, 48) })] : [])))),
        ),
      ),
    );
  }

  cartaBalance(): void {
    const s = this.s;
    const e = estrellas(s);
    this.carta.replaceChildren(
      h('div', { class: 'ae-ct' }, h('span', {}, 'El Diario de la Pista'), h('strong', {}, NOTA[e].titular), h('div', { class: 'ae-est', role: 'img', 'aria-label': `${e} de 5 estrellas` }, ...[1, 2, 3, 4, 5].map((i) => h('i', { class: i <= e ? 'on' : '' }, '★')))),
      h('div', { class: `ae-med${s.n > 2 ? ' dos' : ''}` }, ...medallas(s).map((m) => h('div', {}, h('i', { html: tokenSvg(this.seat(m.seat).identity, 60) }), h('div', {}, h('b', {}, this.slotName(m.seat)), h('span', {}, MEDALLA[m.id](m.n)))))),
      h('p', { class: 'ae-res' }, `${s.volados} ${s.volados === 1 ? 'vuelo' : 'vuelos'}${s.finos ? `, ${s.finos} sin un solo fallo` : ''}. Avisos: ${s.arreglados} arreglados y ${s.perdidos} perdidos.`),
    );
  }

  // ---------- El narrador ----------

  /**
   * Escribe una frase abajo, y a veces la dice. `peso`: 0 ambiente, 1 jugada, 2 algo gordo, 3 momento.
   * Lo que pesa más quita a lo que pesa menos; lo que pesa igual espera su turno (solo lo último).
   */
  dice(txt: string, peso: 0 | 1 | 2 | 3): void {
    const now = performance.now();
    if (now < this.dicho.hasta && peso <= this.dicho.peso) {
      if (peso >= 1 && (!this.pendiente || peso >= this.pendiente.peso)) this.pendiente = { txt, peso };
      return;
    }
    this.dicho = { hasta: now + LEER_MS[peso], peso, ultimo: now };
    this.msgBox.className = `msg p${peso}`;
    this.msgBox.replaceChildren(peso === 0 ? h('em', {}, `Por megafonía: ${txt.charAt(0).toLowerCase()}${txt.slice(1)}`) : h('span', {}, txt));
    // En pleno turno la mesa está gritando: la voz solo cuenta lo gordo, y de tarde en tarde.
    if (peso >= 2 && this.relata() && (peso === 3 || now > this.callada)) {
      this.callada = now + spokenMs(txt) + CALLA_MS;
      speak(txt, peso === 3 ? 'fuerte' : 'jugada');
    }
  }

  silencio(): void {
    const now = performance.now();
    if (now < this.dicho.hasta) return;
    const p = this.pendiente;
    this.pendiente = null;
    if (p) {
      this.dicho.peso = 0;
      this.dicho.hasta = 0;
      this.dice(p.txt, p.peso as 1);
    } else if (now - this.dicho.ultimo > AMBIENTE_MS) this.dice(this.baraja.saca(AMBIENTE), 0);
  }

  /** Cuenta lo que ha pasado: dibujo, ruido y frase. */
  cuentaSucesos(ev: Suceso[]): void {
    const s = this.s;
    const J = (i: number) => this.name(i);
    for (const e of ev) {
      switch (e.k) {
        case 'bien': {
          const m = mando(e.m);
          const g = this.gente[m.puesto];
          this.sfx('stamp');
          hop(g.cuerpo, 0, 18);
          if (e.rapido && Math.random() < 0.25) this.dice(this.baraja.saca(RAPIDO, { j: J(e.seat) }), 1);
          break;
        }
        case 'mal': {
          const m = mando(e.m);
          const p = SITIO[m.puesto];
          this.sfx('nope');
          bubble(m.grito, Math.min(1700, p.x + 40), p.y - 214);
          cloud(p.bx, p.by);
          this.dice(e.gratis ? `${e.txt}. Pero hay un cartel de disculpas` : e.txt, 2);
          break;
        }
        case 'vuelta':
          this.sfx('swish');
          this.daVuelta(e.vuelo);
          this.dice(this.baraja.saca(VUELTA[Math.min(e.n, 2) - 1], { c: e.ciudad }), 2);
          break;
        case 'perro':
          this.sfx('toc');
          this.dice(this.baraja.saca(PERRO, { b: mando(e.m).nombre }), 1);
          break;
        case 'balde':
          this.sfx('clonc');
          if (Math.random() < 0.5) this.dice(this.baraja.saca(BALDE, { j: J(e.seat), b: mando(e.m).nombre }), 1);
          break;
        case 'nuevo':
          this.sfx('bell');
          break;
        case 'vuela':
          this.sfx(e.sale ? 'swish' : 'slide');
          this.despega(e.vuelo, e.sale);
          if (e.fino) stars(e.sale ? 1700 : 1500, 760);
          this.dice(this.baraja.saca(e.sale ? (e.fino ? SALE_FINO : SALE_MAL) : e.fino ? LLEGA_FINO : LLEGA_MAL, { c: e.ciudad }), 1);
          break;
        case 'apuro':
          this.sfx(e.id === 'cafe' ? 'glass' : e.id === 'madre' || e.id === 'jefe' ? 'bell' : 'knock');
          // La segunda llamada o la vuelta del señor solo se ven en su móvil.
          if (!s.apuros[e.seat]?.n || e.id === 'cafe') this.dice(this.baraja.saca(APURO[e.id].tele, { j: J(e.seat) }), 2);
          break;
        case 'apuroFin': {
          const f = APURO[e.id].fin[e.como];
          if (f && s.fase === 'turno') this.dice(this.baraja.saca(f, { j: J(e.seat) }), 1);
          break;
        }
        case 'grupo':
          this.sfx('horn');
          this.dicho.hasta = 0;
          this.dice(`${GRUPO[e.id].titulo} ${GRUPO[e.id].que}`, 3);
          break;
        case 'grupoFin':
          this.sfx(e.bien ? 'applause' : 'nope');
          if (e.bien) stars(960, 480, true);
          this.dicho.hasta = 0;
          this.dice(this.baraja.saca(e.bien ? GRUPO[e.id].bien : GRUPO[e.id].mal), 3);
          break;
        case 'cambio':
          this.sfx('whistle');
          this.dice(e.de === 'relevo' ? '¡Cambio de turno! Mirad el móvil: los botones son otros' : 'Los botones de la torre cambian de manos', 3);
          break;
        case 'finTurno':
          break;
      }
    }
    const c = campamento(s.paciencia);
    if (c > this.escalon && s.fase === 'turno') this.dice(CAMPAMENTO[c - 1].txt, 2);
    this.escalon = c;
  }

  // ---------- El reloj ----------

  /** Llama a `fn` cada `cada` ms de juego. Con la pausa o un aviso abierto, el tiempo se para. */
  corre(cada: number, fn: (dt: number) => void): void {
    this.para();
    let last = performance.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let vivo = true;
    const paso = (): void => {
      if (!vivo) return;
      const now = performance.now();
      const dt = Math.min(now - last, 500);
      last = now;
      timer = setTimeout(paso, cada);
      if (!this.alive || this.flowing || this.phones.hub.paused || this.app.hasDialog()) return;
      fn(dt);
    };
    this.crono = {
      para: () => {
        vivo = false;
        clearTimeout(timer);
      },
    };
    timer = setTimeout(paso, cada);
  }

  para(): void {
    this.crono?.para();
    this.crono = null;
  }

  tic(dt: number): void {
    const s = this.s;
    if (s.fase !== 'turno') return;
    const vivos = this.cfg.seats.map((_, i) => this.conMovil(i));
    // Si no queda ningún móvil, el aeropuerto espera.
    if (!vivos.some((x) => x)) return;
    const antes = Math.ceil(s.t / 1000);
    const [n, ev] = avanza(s, dt, vivos);
    this.pon(n);
    const seg = Math.ceil(n.t / 1000);
    if (seg !== antes && seg > 0 && seg <= 5) this.sfx('toc');
    this.tras(ev);
    if (n.fase === 'turno') this.silencio();
  }

  /** Después de cualquier cambio en pleno turno. */
  tras(ev: Suceso[]): void {
    const fin = ev.find((e) => e.k === 'finTurno');
    if (ev.length) this.cuentaSucesos(ev);
    if (fin) {
      this.pasa(this.s, true);
      return;
    }
    if (this.s.grupo || this.cartaKey.endsWith('grupo')) this.ponCarta();
    this.pinta();
    this.avisa();
  }

  // ---------- Flujo ----------

  resume(): void {
    if (this.alive) void this.flow();
  }

  pasa(s: UState, igual = false): void {
    if (s === this.s && !igual) return;
    this.para();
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
    this.botones();
    if (nuevo) this.empieza();
    this.phones.hub.publish();
    this.comprueba();
  }

  botones(): void {
    switch (this.s.fase) {
      case 'prep':
        return this.standardActions([{ label: 'Empezar', key: 'ya', primary: true, onClick: () => this.arranca() }], 'ya');
      case 'mejora':
        return this.standardActions([{ label: 'Elegir la más votada', key: 'compra', primary: true, onClick: () => this.compra() }], 'compra');
      case 'balance':
        return this.standardActions([{ label: 'Seguir', key: 'sig', primary: true, onClick: () => this.pasa(acabar(this.s)) }], 'sig');
      default:
        return this.standardActions([], 'menu');
    }
  }

  empieza(): void {
    const s = this.s;
    this.pendiente = null;
    this.dicho.hasta = 0;
    switch (s.fase) {
      case 'prep': {
        const l = LIO[lio(s)];
        const text = s.turno === 1 ? 'Pasajeros y tripulación, a sus puestos. Mirad en el móvil qué os ha tocado.' : `Turno ${s.turno}. ${l.voz}`;
        const f = this.fresh && this.relata() ? this.momento('empieza') : null;
        this.fresh = false;
        this.sfx('bell');
        this.say(s.turno === 1 ? text : l.voz, '', false);
        speak(f ? `${f.voz} ${text}` : text);
        if (s.turno < s.turnos) prebake(fondo(this.horaDe({ ...s, turno: s.turno + 1 })), 1920, 1080);
        break;
      }
      case 'turno':
        this.sfx('whistle');
        this.dice(s.turno === s.turnos ? '¡Se abren las puertas! Todas. A la vez' : s.turno === 1 ? '¡Se abren las puertas! Leed vuestro aviso en voz alta' : this.baraja.saca(ABREN), 3);
        this.corre(200, (dt) => this.tic(dt));
        break;
      case 'mejora': {
        const d = s.delTurno;
        const parte = d.bien / Math.max(1, d.bien + d.mal);
        this.sfx('applause');
        this.dice(`${this.baraja.saca(FIN_TURNO.find((x) => parte >= x.min)!.txt)}. Votad en el móvil una mejora`, 3);
        break;
      }
      case 'balance': {
        const e = estrellas(s);
        this.sfx(s.cerrado ? 'rebuzno' : 'applause');
        if (e >= 4) stars(960, 300, true);
        this.dice(s.cerrado ? this.baraja.saca(CIERRE) : `Fin de la jornada: ${e} ${e === 1 ? 'estrella' : 'estrellas'}. ${NOTA[e].lema}`, 3);
        let t = 0;
        this.corre(500, (dt) => (t += dt) >= BALANCE_MS && this.pasa(acabar(this.s)));
        break;
      }
      case 'fin':
        void this.end();
    }
  }

  arranca(): void {
    if (this.s.fase === 'prep') this.pasa(empezar(this.s));
  }

  compra(): void {
    if (this.s.fase !== 'mejora') return;
    this.sfx('cascade');
    this.pasa(comprar(this.s));
  }

  /** ¿Están todos? A un móvil sin conexión no se le espera. */
  comprueba(): void {
    const s = this.s;
    if (this.flowing || this.phones.hub.paused || this.armed !== this.key()) return;
    const ya = (hecho: boolean[]) => hecho.some((x) => x) && hecho.every((x, i) => x || !this.conMovil(i));
    const key = this.key();
    const luego = (ms: number, fn: () => void, sigue: () => boolean) => this.later(ms, () => this.key() === key && sigue() && fn());
    if (s.fase === 'prep' && ya(s.listos)) luego(700, () => this.arranca(), () => ya(this.s.listos));
    // Un momento más que en otras votaciones: da tiempo a ver qué ha salido y a cambiar de idea.
    else if (s.fase === 'mejora' && ya(s.votos.map((v) => v !== null))) luego(1800, () => this.compra(), () => true);
  }

  async end(): Promise<void> {
    const s = this.s;
    const e = estrellas(s);
    const todos = this.cfg.seats.map((_, i) => i);
    const med = medallas(s);
    // Un titular que no se vaya a tres líneas; no siempre el más corto, que sería siempre el mismo.
    const caben = s.titulares.filter((t) => t.length > 24 && t.length <= 60);
    const peor = caben[s.semilla % Math.max(1, caben.length)];
    await this.finish({
      winner: s.cerrado ? 'Ha ganado la paella' : `${'★'.repeat(e)}${'☆'.repeat(5 - e)}`,
      identity: -1,
      motto: NOTA[e].lema,
      facts: [`${s.volados} ${s.volados === 1 ? 'vuelo' : 'vuelos'} y ${s.arreglados} avisos arreglados entre todos`, `${this.name(med[0].seat)}: ${MEDALLA[med[0].id](med[0].n)}`, ...(peor ? [`Lo que se recordará: ${peor.charAt(0).toLowerCase()}${peor.slice(1)}`] : [])],
      winners: s.cerrado ? [] : todos,
    });
  }

  farewell(): string | undefined {
    if (!this.relata()) return undefined;
    // Las estrellas y el lema se acaban de decir con el periódico.
    const bye = this.momento('final');
    return `${this.s.cerrado ? 'Ha ganado la paella.' : 'Se apagan las luces de la pista.'} ${bye ? bye.voz : ''}`;
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    const suelta = cmd.t === 'grupo' && cmd.si === false;
    if (!suelta && (this.phones.hub.paused || this.app.hasDialog())) return { ok: false, msg: pausedMsg(this.app) };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
    const s = this.s;
    const juega = (r: [UState, Suceso[]] | string): CommandReply => {
      if (typeof r === 'string') return { ok: false, msg: r };
      this.pon(r[0]);
      this.tras(r[1]);
      return { ok: true };
    };
    switch (cmd.t) {
      case 'usa':
        return juega(usa(s, seat, String(cmd.m), Number(cmd.v ?? -1)));
      case 'apuro':
        return juega(contesta(s, seat, Number(cmd.v)));
      case 'grupo':
        if (!s.grupo) return { ok: false };
        this.pon(aprieta(s, seat, cmd.si !== false));
        this.ponCarta();
        this.avisa();
        return { ok: true };
      case 'listo':
      case 'peque': {
        const r = cmd.t === 'listo' ? listo(s, seat, cmd.si !== false) : peque(s, seat, cmd.si === true);
        if (r === s) return { ok: true };
        this.commit(r);
        this.sfx('click');
        this.ponCarta();
        this.comprueba();
        return { ok: true };
      }
      case 'voto': {
        const r = votar(s, seat, Number(cmd.i));
        if (typeof r === 'string') return { ok: false, msg: r };
        this.commit(r);
        this.sfx('paper');
        this.ponCarta();
        this.comprueba();
        return { ok: true };
      }
      default:
        return { ok: false };
    }
  }

  viewFor(seat: number): AeropuertoPhoneView {
    const s = this.s;
    const a = s.fase === 'turno' ? s.avisos.find((x) => x.para === seat) : undefined;
    const ap = s.fase === 'turno' ? s.apuros[seat] : null;
    const A = ap && APURO[ap.id];
    const T = ap && ((ap.id !== 'cafe' && ap.n > 0 && A!.otra?.[ap.n - 1]) || textoApuro(ap.id, ap.cual));
    const L = LIO[lio(s)];
    const final = s.fase === 'balance' || s.fase === 'fin';
    const med = final ? medallas(s).find((m) => m.seat === seat)! : null;
    return {
      game: 'aeropuerto',
      key: this.key(),
      fase: s.fase,
      turno: s.turno,
      turnos: s.turnos,
      restan: s.t,
      humor: humor(s.paciencia),
      lio: lio(s),
      lioNombre: L.nombre,
      lioQue: L.que,
      puestos: this.puestos(seat),
      listo: s.listos[seat],
      peque: s.peques[seat],
      aviso: a ? { id: a.id, txt: a.txt, queda: a.queda, total: a.total } : null,
      panel: panelDe(s, seat).map((m) => ({ id: m.id, nombre: m.nombre, puesto: PUESTO[m.puesto].nombre, dib: m.dib, tipo: m.tipo, ops: [...(m.ops ?? [])], golpes: golpes(s, m), atasco: s.atasco[m.id] ?? 0 })),
      apuro: ap ? { id: ap.id, titulo: T!.titulo, que: T!.que, ops: A!.ops ? [...A!.ops] : [], dib: A!.dib, n: ap.n, oyendo: ap.oyendo > 0 } : null,
      grupo: s.grupo ? { titulo: GRUPO[s.grupo.id].titulo, que: GRUPO[s.grupo.id].que, boton: GRUPO[s.grupo.id].boton, dib: GRUPO[s.grupo.id].dib, mio: s.grupo.dedos[seat], faltan: this.cfg.seats.flatMap((_, i) => (s.grupo!.dedos[i] || !this.conMovil(i) ? [] : [this.name(i)])) } : null,
      mejoras: s.fase === 'mejora' ? s.oferta.map((m) => ({ nombre: MEJORA[m].nombre, que: MEJORA[m].que, dib: MEJORA[m].dib })) : [],
      voto: s.votos[seat],
      estrellas: final ? estrellas(s) : 0,
      medalla: med ? MEDALLA[med.id](med.n) : '',
      lema: final ? NOTA[estrellas(s)].lema : '',
    };
  }

  destroy(): void {
    this.para();
    super.destroy();
    this.phones.destroy();
  }
}

function summary(_cfg: TableConfig, s: UState): Summary {
  return { line: `Paciencia de los pasajeros: ${Math.round(s.paciencia)} de 100`, leader: null, facts: [`Turno ${s.turno} de ${s.turnos}`, `${s.volados} ${s.volados === 1 ? 'vuelo' : 'vuelos'}`] };
}

export const AEROPUERTO: GameDef<UState> = {
  id: 'aeropuerto',
  name: 'Última llamada',
  min: 2,
  max: 6,
  boardW: 1920,
  create: (cfg, seed) => {
    const corta = cfg.quick || cfg.variants.jornada === 'media';
    return create(cfg.seats.length, { dif: (cfg.variants.dificultad ?? 'normal') as Dificultad, turnos: corta ? 3 : 5, seg: cfg.quick ? 90 : 120 }, seed);
  },
  summary,
  thumb: (_cfg, s) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="320" height="180">${fondo(Math.min(4, s.turno - 1)).replace(/<\/?svg[^>]*>/g, '')}</svg>`,
  view: AeropuertoView,
  preload: () => prebake(fondo(0), 1920, 1080),
};
