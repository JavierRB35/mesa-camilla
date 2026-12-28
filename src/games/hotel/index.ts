/**
 * Pensión completa en la tele: el mapa de España ocupa toda la pantalla. Arriba, una fila con el
 * dinero de cada uno, la temporada y la vuelta; abajo a la derecha, un cartel con los dados y una
 * frase. Con «Cada uno con su móvil» se juega y se puja desde el móvil; con el mando, los botones
 * salen en el cartel, los pueblos se eligen sobre el mapa y las pujas se piden por turnos.
 */
import type { App } from '../../app';
import { IDENTITIES, seatName, type Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { lista } from '../../core/lista';
import { stop as stopVoice, talking } from '../../core/voice';
import type { RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { Command, CommandReply, HotelAsk, HotelPhoneView, HotelTownInfo } from '../../remote/protocol';
import { h, setText } from '../../ui/dom';
import { openPause } from '../../screens/pause';
import { cloud, confetti, firework, rainfall, snowfall, stars as starBurst } from '../../ui/fx';
import { tokenSvg } from '../../ui/shapes';
import { GameView, pausedMsg, soleLast, type GameDef, type Voz } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { decide } from './ai';
import { PROP_ART, propUrl, STAMP, vig, type Vig } from './dibujos';
import { aVeces, awards, BLAMES, CONCEJAL, DARES, POSTCARD_ART, proyecto, saca, STAY_ART, type Pila } from './gracias';
import { SITES, type XY } from './mapa';
import {
  act, alive, bankPrice, BLAME, buildable, buildShare, canBuild, cheapShare, climb, CRASH, FINE, HELP, sellable, TAX, tens, topPurse, create, finale, halfPrice, HEAD_START, holds, invested, isOut, leaders, night, pending, NEWS, POSTCARDS, PRIZE, r10, RISE_FROM, RISE_FROM_QUICK, ROUTES, routeBonus, routeOf, rulings, season, shut, soleOf, SQUARES, STAYS, stop, strides, STAR_NAMES, SUITCASE, TOWNS, scale, lateOf, bribes, bill, PER_STAR, townsOf,
  WEDDING_MAX, WEDDING_MIN, worth, type Act, type EventKind, type HState, type Offer, type Ruling, type Step,
} from './rules';
import { COIN, HotelMap, preloadMap, RAIN, SKY_ICON, SKY_NAME, SNOW, STAR, SUN, type Look, type Spot } from './tablero';
import { leccion, LEYENDA, paraQuien, rondasDeRepaso, repasos, type Caso, type Clave } from './lecciones';
import { BACKING, backs, BANK_RATE, bankLends, canOwe, debtOf, LOANS, lenders, pledged, quota, rescues, SMALL_PRINT, TERMS } from './rules';
import { AIRPORT, between, bigness, BRIDGE_NIGHTS, BUSTED, canCard, canScoop, COAST, coastBribe, envelope, FRONT, frontSaves, greasable, KEEPS, SCOOP_STARS, starCost, TRIPLE, doorsFor, doorShare, doorsOf, DOOR_SQUARES, elapse, hostOf, inSeason, MAX_DOORS, placeOf, RANKS, SEASON_MS, skyOf, warm, type Sky } from './rules';

/** Las reglas de «capitalismo descarnado», en su propia hoja del menú. */
const HOW_RAW = [
  '• Antes de tirar, en vez de obras o trato, puedes subastar un pueblo tuyo. Tú pones el precio de salida y, al abrirse los sobres, decides si vendes a la mejor puja. Si no se vende, no vuelve a subasta hasta la temporada siguiente.',
  `• Con becarios la obra cuesta la mitad, pero se tira un dado: con ${CRASH} o menos se cae y pierdes el dinero.`,
  `• Hacienda: cada uno declara en secreto lo que lleva y paga el ${TAX} %. Miran a uno al azar: si ha mentido, paga el doble de lo que escondió.`,
].join('\n');
/** Los préstamos, que van con «capitalismo descarnado». */
const HOW_LOANS = [
  `• En tu turno puedes pedir ${LOANS.map((k) => String(k).replace(/(\d)(\d{3})$/, '$1.$2')).join(' o ')} pesetas, uno cada vez, con un pueblo tuyo de aval. Se devuelven en ${TERMS === 5 ? 'cinco' : TERMS} turnos: el plazo se cobra solo al empezar el tuyo.`,
  `• El banco cobra un ${BANK_RATE} % y pide un aval que valga al menos la quinta parte. Otro jugador puede decir que no o poner el interés que quiera, del 10 al 100 %, y tú firmas o no.`,
  '• Si no puedes pagar un plazo, o te arruinas, pierdes el aval con todo lo construido y se perdona lo que falte. Se lo queda quien prestó; el banco lo subasta. Y ya no te fía más.',
  '• Lo que está de aval sigue cobrando noches, pero no se vende ni se cambia. En las últimas rondas no se presta, y al final las deudas se descuentan.',
].join('\n');
/** Lo que hace el inspector, en las dos partidas. */
const HOW_INSPECTOR = '• El inspector: ya no compra, no paga ni puede ganar. En su turno tira y visita el hotel donde cae. Allí le pasa algo, bueno o malo, y decide: sube el precio, lo baja o, si es grave, cierra el hotel.';
const HOW_BRIBE = '• Antes de que el inspector decida, el dueño le puede ofrecer dinero. Lo coge y luego hace lo que quiera.';
/** Las de «corrupción inmobiliaria», en la suya. */
const HOW_DIRTY = [
  `• El concejal: una vez por temporada le das un sobre y te regala una estrella. Con un ${BUSTED} en el dado sales en el periódico: ni estrella ni sobre, y multa.`,
  `• El soplo: a uno le dicen dónde harán algo grande, y puede comprar ese pueblo desde lejos. Si es verdad, el pueblo gana ${SCOOP_STARS} estrellas.`,
  '• Aeropuerto sin aviones: todos ponéis dinero y uno se lo queda en secreto. Si acertáis quién, devuelve el doble.',
  `• Tarjeta opaca: una vez por partida, la empresa te paga una estancia. Con un ${BUSTED} te pillan y pagas el triple.`,
  '• Y dos de estos sucesos: el cuñado, la Ley de Costas y la amnistía fiscal.',
].join('\n');

/** En partidas guardadas de antes se paga una sola noche, sin dado. */
const DADO = 'En el de otro tiras un dado: son las noches que te quedas, y las pagas todas.';
/** Lo que solo pasa en las partidas con entradas (las nuevas). */
const HOW_SKY = [
  '• Verano: la playa cobra un 50 % más y el interior, la mitad. Invierno: al revés.',
  `• La estación cambia cada ${SEASON_MS / 60_000} minutos de juego, al empezar un turno, y se avisa antes. En pausa, el reloj se para.`,
  '• El clima cambiático: a veces sale un invierno caluroso, y se llena la playa, o un verano lluvioso, y se llena el interior.',
].join('\n');
const HOW_DOORS = [
  `• Una entrada es otra casilla donde cobrar. Al pasar por la Salida puedes poner una de un hotel tuyo en una casilla de sucesos: quien caiga allí, después del suceso, duerme en tu hotel y te paga. Cabe una por casilla y ${MAX_DOORS} por pueblo.`,
  '• Hay tres categorías: sencillo, con encanto y de lujo. Las primeras estrellas suben poco la noche; la última, el doble.',
  '• En temporada alta se cobra un 20 % más y en baja, un 20 % menos: la playa en verano y el interior en invierno.',
  '• La moda: con cada temporada, un pueblo cobra el doble y otro de lujo, la mitad. Suele caer en desgracia el que más cobra.',
  '• Mantenimiento: al pasar por la Salida, cada hotel de lujo terminado cuesta lo que una noche normal.',
].join('\n');
/** En partidas guardadas de antes, en la corta no se arruina nadie. */
const NADIE = 'Nadie queda eliminado.';
const HOW = [
  '1. En tu turno puedes hacer dos obras en pueblos distintos, o un trato. Luego tiras con dos dados o con uno.',
  `2. Un pueblo libre se compra o sale a subasta. ${DADO} En el tuyo puedes hacer otra obra.`,
  '3. Los escudos marcan las rutas: con dos pueblos de la misma, sus noches suben un 25 %; con todos, un 50 %.',
  `4. Si no te llega, el banco te recompra lo que tengas a mitad de precio. ${NADIE} Todo se paga en pesetas.`,
  '5. Cuando alguien completa las vueltas y acaba la ronda, gana quien sume más entre dinero y hoteles.',
].join('\n');

/** La partida larga, hasta que quede uno. `from`: ronda en la que empieza la recta final. */
const howLong = (from: number): string =>
  [
    `1. En tu turno puedes hacer dos obras en pueblos distintos, o un trato. Luego tiras con dos dados o con uno, y compras o, en tu casa, haces otra obra. ${DADO}`,
    '2. Los escudos marcan las rutas: con dos pueblos de la misma, sus noches suben un 25 %; con todos, un 50 %.',
    `3. Hasta la ronda ${from - 1} nadie cae. En la ${from} empieza la recta final: la Salida ya no paga y las noches suben en cada ronda y cada vez que cae alguien.`,
    '4. Quien no pueda pagar cae y se hace inspector: visita el hotel donde para y sube el precio, lo baja o lo cierra.',
    '5. Gana el último en pie. En el menú podéis terminar antes.',
  ].join('\n');

/** 1240 → «1.240». */
export const money = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/** «1.240 pesetas»: en las frases. «1.240 ptas.»: donde no cabe. */
const pesetas = (n: number): string => `${money(n)} pesetas`;
const ptas = (n: number): string => `${money(n)} ptas.`;
/** Por cuánto se multiplican las noches en la recta final: 1,5 / 2 / 2,5… */
const times = (s: HState): string => `×${String(1 + climb(s)).replace('.', ',')}`;
const starsText = (k: number): string => (k ? ` (${k} estrella${k > 1 ? 's' : ''})` : '');

/** `x`: por cuánto se multiplica el dinero en esta partida. */
const events = (x: number): Record<EventKind, { title: string; phones: string; remote: string }> => ({
  maleta: { title: '¡Maleta perdida!', phones: `El primero que la recoja en su móvil se lleva ${SUITCASE * x} pesetas.`, remote: `¿Quién la ha visto primero? Se lleva ${SUITCASE * x} pesetas.` },
  puente: { title: 'Puente de mayo', phones: `Elegid destino en secreto. Donde coincidáis más, ${x > 1 ? 'se pagan tres noches' : 'se paga la noche'}.`, remote: `Elegid destino por turnos. Donde coincidáis más, ${x > 1 ? 'se pagan tres noches' : 'se paga la noche'}.` },
  boda: { title: 'La boda de la sobrina', phones: 'Los hoteleros ofrecen precio en secreto. El más barato se lleva el banquete.', remote: 'Los hoteleros ofrecen precio por turnos. El más barato se lleva el banquete.' },
  ola: { title: 'Ola de calor', phones: 'Hasta que acabe la próxima ronda, los hoteles con piscina cobran el doble.', remote: 'Hasta que acabe la próxima ronda, los hoteles con piscina cobran el doble.' },
  culpa: { title: '¿Quién ha sido?', phones: `Señalad en secreto en el móvil. El más señalado paga ${BLAME * x} pesetas a cada uno de los que le señalen.`, remote: `Señalad por turnos. El más señalado paga ${BLAME * x} pesetas a cada uno de los que le señalen.` },
  noticia: { title: 'Última hora', phones: '', remote: '' },
  hacienda: { title: 'Hacienda somos todos', phones: `Declarad en secreto cuánto dinero lleváis y pagad el ${TAX} %. Miran a uno al azar: si ha mentido, paga el doble de lo que escondió.`, remote: `Declarad por turnos cuánto dinero lleváis y pagad el ${TAX} %. Miran a uno al azar: si ha mentido, paga el doble de lo que escondió.` },
  reto: { title: 'Reto en la mesa', phones: `Primero, hacedlo todos. Luego votad al mejor en el móvil: se lleva ${PRIZE * x} pesetas.`, remote: `Primero, hacedlo todos. Luego votad al mejor por turnos: se lleva ${PRIZE * x} pesetas.` },
  aeropuerto: { title: 'Aeropuerto sin aviones', phones: `Cada uno pone ${AIRPORT} pesetas para la obra, y uno de vosotros se lo queda todo. Mirad el móvil y votad quién ha sido.`, remote: `Cada uno pone ${AIRPORT} pesetas para la obra, y uno de vosotros se lo queda todo. Votad por turnos quién ha sido.` },
  // Estos tres se explican con el pueblo o en su propio paso.
  testaferro: { title: 'A nombre del cuñado', phones: '', remote: '' },
  costas: { title: 'Ley de Costas', phones: '', remote: '' },
  amnistia: { title: 'Amnistía fiscal', phones: '', remote: '' },
});
const EVENT_ART: Record<EventKind, Vig> = { maleta: 'maleta', puente: 'atasco', boda: 'boda', ola: 'ola', culpa: 'culpa', reto: 'reto', noticia: 'noticia', hacienda: 'hacienda', aeropuerto: 'aeropuerto', testaferro: 'cunado', costas: 'costas', amnistia: 'amnistia' };
const pic = (k: Vig): HTMLElement => h('img', { class: 'ho-vig', src: vig(k), alt: '' });
const lower = (t: string): string => t.replace(/^([¿¡]?)(.)/, (_, a: string, b: string) => a + b.toLowerCase());
/** La postal, con el nombre de a quién salpica. */
const cardText = (card: number, other: string): string => POSTCARDS[card].text.replace('{otro}', other);

export class HotelView extends GameView<HState> implements RemoteGame {
  phones: PhoneTable | null = null;
  flowing = false;
  lastText = '';
  map: HotelMap;
  top: HTMLElement;
  box: HTMLElement;
  /** Dinero y mapa que se están enseñando: durante la animación van por detrás del estado. */
  cash: number[];
  look: Look;
  private chips: { el: HTMLElement; name: HTMLElement; cash: HTMLElement; rank: HTMLElement }[] = [];
  private seasonChip: HTMLElement;
  private stopPick: (() => void) | null = null;
  private asking = false;
  /** El pago cuyo dado ya ha rodado. */
  private thrown: Step | null = null;
  /** Lo que se está explicando, a quiénes, y en qué móviles han contestado ya. */
  private lesson: { key: Clave; who: number[]; title: string; text: string; ok: Set<number>; done: boolean; at: number } | null = null;
  /** Cuándo se quitó la última explicación. */
  private taughtAt = -1e9;
  private lastRound = 0;
  private asked = '';
  /** Orden en que ha caído cada uno, según lo que se está enseñando (va por detrás del estado). */
  private gone: number[];
  /** Han pedido terminar la partida larga y contar. */
  private wantStop = false;
  /** Se está preguntando si terminar. */
  private stopping = false;
  /** Ya se ha dicho con qué empieza cada uno. */
  private dealt = false;
  /** Reto con el mando por el que ya se ha pasado a votar. */
  private dared = -1;
  /** Cómo se llama el suceso de ahora: hay varios puentes y varias bodas. */
  private titulo = '';
  /** Lo último que le ha pasado a cada uno, para su móvil. */
  private news: string[] = [];
  /** Lo que ya ha contado la tele, mientras cuenta una jugada: el móvil no se adelanta. */
  private shown: HState | null = null;
  /** La tele ya ha dicho quién gana. */
  private told = false;
  /** Ronda que se está enseñando: los precios del mapa no se adelantan a lo que se cuenta. */
  private round = 1;
  /** El tiempo que se está viendo: durante una jugada, el de antes de que cambie. */
  private sky: Sky | undefined;
  /** Está abierto el menú de pausa: el reloj de las estaciones no corre. */
  private still = false;
  private pulse: ReturnType<typeof setInterval> | null = null;
  private beatAt = 0;
  /** Ya se ha explicado en la mesa qué hace un inspector. */
  private met = false;
  private blamed = 0;
  /** Hay coches de puente, fuera de su casilla. */
  private away: number[] = [];

  constructor(app: App, table: SavedTable) {
    super(app, table, 'hotel', 1920);
    this.board.classList.add('ho-board');
    this.panel.className = 'panel ho-sign';
    this.panel.removeAttribute('style');
    this.cash = [...this.state.cash];
    this.look = this.lookOf(this.state);
    this.gone = [...(this.state.out ?? [])];
    this.map = new HotelMap(this.look.ids);
    this.map.ms = (ms) => this.dur(ms);
    this.map.price = (t, L) => {
      const now = { ...this.s, round: this.round, sky: this.sky, owner: L.owner, half: L.half, stars: L.stars, ...(L.gates ? { gates: L.gates, vogue: L.vogue } : {}) };
      return { k: night(now, t), high: inSeason(now, t) };
    };
    this.box = h('div', { class: 'ho-box', hidden: true });
    this.seasonChip = h('div', { class: 'ho-chip ho-season' });
    this.top = h('div', { class: `ho-row${this.cfg.seats.length > 4 ? ' many' : ''}` });
    this.cfg.seats.forEach((s) => {
      const name = h('span', {});
      const cash = h('b', {});
      const rank = h('em', { class: 'ho-rank' });
      const el = h('div', { class: 'ho-chip' }, h('i', { html: tokenSvg(s.identity, 48) }), h('p', {}, name, h('span', { class: 'ho-money' }, cash, rank)));
      this.chips.push({ el, name, cash, rank });
      this.top.append(el);
    });
    this.top.append(this.seasonChip);
    this.board.append(this.map.el, this.top, this.map.veil, this.box);
    this.el.addEventListener('keydown', (e) => this.lateOk(e), true);
    if (table.cfg.variants.movil === 'si') this.phones = new PhoneTable(this as never);
    this.map.park(this.state.pos, this.gone, this.state.props);
    this.met = this.gone.some(Boolean);
    this.render();
    if (this.s.sky) {
      this.beatAt = Date.now();
      this.pulse = setInterval(() => this.tick(), 1000);
    }
  }

  /** Pasa el tiempo de juego: no cuenta en pausa, ni con una ventana abierta en la tele si se juega con móviles, ni si la tele está en otra cosa. */
  private tick(): void {
    const now = Date.now();
    const ms = Math.min(2000, now - this.beatAt);
    this.beatAt = now;
    const s = this.s;
    if (!s.sky || s.phase === 'over' || this.still || this.flowing || this.lesson || document.hidden) return;
    if (this.phones && (this.phones.hub.paused || this.app.hasDialog())) return;
    const was = Math.floor(s.sky.ms / 15_000);
    elapse(s, ms);
    if (!this.busy && Math.floor(s.sky.ms / 15_000) !== was) this.gauge();
  }
  /** Lo que queda de temporada, debajo del sol o de la nieve: se mueve de cuarto en cuarto de minuto. */
  private gauge(): void {
    const el = this.seasonChip.querySelector<HTMLElement>('.ho-left u');
    if (el && this.sky) el.style.transform = `scaleX(${Math.max(0, 1 - this.sky.ms / SEASON_MS).toFixed(3)})`;
  }

  get s(): HState {
    return this.state;
  }
  live(): boolean {
    return this.alive;
  }
  phonesChanged(): void {
    if (this.alive && !this.busy) this.render();
  }
  commit(state: HState): void {
    super.commit(state);
    this.phones?.hub.publish();
  }
  say(text: string, saying = '', voice: Voz = true): void {
    super.say(text, saying, voice);
    // Con dos nombres largos el letrero crecería hasta tapar Benidorm: letra algo menor y sin el remate, que ya lo dice la voz.
    this.msgBox.classList.toggle('largo', text.length > 68);
    if (voice !== false) this.lastText = saying ? `${text} «${saying}»` : text;
    this.phones?.hub.publish();
  }
  /** El detalle ya sale en la ficha grande: el letrero se queda en una línea y no tapa pueblos. */
  private short(text: string): void {
    this.msgBox.classList.remove('largo');
    this.msgBox.replaceChildren(h('span', {}, text));
  }
  standardActions(extra: PanelButton[], focus?: string): void {
    this.undoState = null;
    super.standardActions(extra, focus);
  }
  cancelSelection(): boolean {
    // El autobús hay que cogerlo, y en las entradas hay un botón para decir que no: Atrás solo abre la pausa y, al volver, los pueblos siguen ahí.
    if (!this.stopPick || this.s.phase === 'bus' || this.s.phase === 'door') return false;
    this.stopPick();
    this.stopPick = null;
    this.humanTurn();
    return true;
  }
  pauseExtras(): PanelButton[] {
    const end: PanelButton[] = this.s.rise && this.s.phase !== 'over' ? [{ label: 'Terminar y contar', key: 'contar', onClick: () => this.askStop() }] : [];
    const more = this.sheets();
    const rules: PanelButton[] = more.length > 1 ? [{ label: 'Más reglas', key: 'reglas', onClick: () => this.askRules() }] : more.map(({ title, text }) => ({ label: title, key: 'reglas', onClick: () => this.app.notice(title, text, 'Entendido') }));
    return [...super.pauseExtras(), ...end, { label: 'Cómo jugar', key: 'como', onClick: () => this.app.notice('Pensión completa · Cómo jugar', this.how(), 'Entendido') }, ...rules];
  }
  /** Las reglas que no caben en «Cómo jugar», cada tema en su hoja. */
  private sheets(): { title: string; text: string }[] {
    const s = this.s;
    return [
      ...(s.sky || s.out ? [{ title: s.sky && s.out ? 'Estaciones e inspector' : s.sky ? 'Estaciones' : 'El inspector', text: [...(s.sky ? [HOW_SKY] : []), ...(s.out ? [HOW_INSPECTOR, ...(s.raw ? [HOW_BRIBE] : [])] : [])].join('\n') }] : []),
      ...(s.gates ? [{ title: 'Entradas, moda y lujo', text: s.sky ? HOW_DOORS.split('\n').filter((x) => !x.startsWith('• En temporada')).join('\n') : HOW_DOORS }] : []),
      ...(s.raw ? [{ title: 'Capitalismo descarnado', text: HOW_RAW }] : []),
      ...(s.bank ? [{ title: 'Préstamos', text: HOW_LOANS }] : []),
      ...(s.dirty ? [{ title: 'Corrupción inmobiliaria', text: HOW_DIRTY }] : []),
    ];
  }
  private async askRules(): Promise<void> {
    const all = this.sheets();
    const k = await this.app.choose<number>('Más reglas', all.map(({ title }, value) => ({ value, label: title })), { cancel: 'Volver' });
    if (k !== null) await this.app.notice(all[k].title, all[k].text, 'Entendido');
  }
  private how(): string {
    const now = this.s.rise ? howLong(this.s.rise) : this.s.out ? HOW.replace(NADIE, 'Si ya no te queda nada, te haces inspector de hoteles.') : HOW;
    const how = this.s.perNight ? now : now.replace(DADO, 'En el de otro pagas la noche.');
    return this.s.raw ? `${how.replace(', o un trato.', ', un trato o subastar un pueblo tuyo.')}\n• ${this.s.gates ? 'Entradas, moda, becarios, Hacienda y demás: en el menú, «Más reglas».' : 'Becarios, Hacienda y demás: en el menú, «Capitalismo descarnado».'}` : this.s.gates ? `${how}\n• Entradas, moda y mantenimiento: en el menú.` : how;
  }
  /** La partida larga se puede dejar en cualquier momento: gana quien más tenga. */
  private async askStop(): Promise<void> {
    this.stopping = true;
    const yes = await this.app.confirm('¿Terminamos aquí?', 'Se cuentan el dinero y los hoteles, y gana quien más tenga de los que siguen en pie.', 'Terminar y contar', 'Seguir jugando');
    this.stopping = false;
    if (!this.alive) return;
    if (yes) this.wantStop = true;
    void this.flow();
  }
  /** Atrás en una pregunta de la tele (sobre, voto, broma): pausa y, al seguir, se vuelve a preguntar. */
  private async pauseAsk(): Promise<void> {
    this.still = true;
    await openPause(this.app, this, this.pauseExtras()).finally(() => (this.still = false));
    // Si ha elegido «Terminar y contar», ya sigue desde ahí.
    if (!this.stopping) this.resume();
  }
  pause(): void {
    if (this.phones) this.phones.pause(this.pauseExtras(), () => this.resume());
    else {
      this.still = true;
      void openPause(this.app, this, this.pauseExtras()).finally(() => (this.still = false));
    }
  }
  swapSeat(i: number, seat: Seat): void {
    this.phones?.swapSeat(i, seat);
    super.swapSeat(i, seat);
  }
  key(): string {
    return String(this.s.rev);
  }

  // ---------- Dibujo ----------

  lookOf(s: HState): Look {
    return { owner: [...s.owner], half: [...s.half], stars: [...s.stars], ids: this.cfg.seats.map((x) => x.identity), fame: s.verdicts?.map((v) => v?.pct ?? 0), ...(s.gates ? { gates: [...s.gates], vogue: { ...(s.vogue ?? { up: -1, down: -1 }) } } : {}), shut: TOWNS.map((_, t) => shut(s, t)), front: s.dirty?.front && s.round <= s.dirty.front.until ? s.dirty.front.town : -1, ...(s.bank ? { pawns: s.bank.debts.flatMap((d) => (d ? [d.town] : [])) } : {}), ...(s.plus ? { route: TOWNS.map((_, t) => routeBonus(s, t)) } : {}) };
  }

  render(): void {
    const s = this.s;
    if (!this.busy) {
      this.cash = [...s.cash];
      this.look = this.lookOf(s);
      this.gone = [...(s.out ?? [])];
      this.round = s.round;
      this.sky = s.sky;
      this.map.sky = skyOf(s);
      void this.map.zoom(null, 1, 0);
      this.map.turn(s.phase === 'over' ? -1 : s.turn);
      this.map.park(s.pos, this.gone, s.props);
      void this.map.sync(this.look);
    }
    this.renderChips();
    const lap = Math.min(s.laps, Math.max(...s.lap) + 1);
    // Corta: la vuelta. Larga: la ronda y, en la recta final, por cuánto van las noches.
    const [k, v, say] = s.laps ? ['Vuelta', `${lap}/${s.laps}`, `vuelta ${lap} de ${s.laps}`] : finale(s) ? ['Final', times(s), `recta final, noches ${times(s)}`] : ['Ronda', String(s.round), `ronda ${s.round}`];
    const look = skyOf({ round: s.round, sky: this.sky });
    this.seasonChip.innerHTML = SKY_ICON[look];
    this.seasonChip.append(h('p', {}, h('span', {}, k), h('b', { class: v.length > 4 ? 'largo' : '' }, v)));
    if (this.sky) this.seasonChip.append(h('div', { class: `ho-left${this.sky.warned ? ' poco' : ''}` }, h('u')));
    this.gauge();
    this.seasonChip.setAttribute('aria-label', `${SKY_NAME[look]}, ${say}`);
  }

  renderChips(): void {
    const who = this.s.phase === 'over' ? -1 : this.s.turn;
    // El puesto va por patrimonio, que es lo que decide quién gana; el número grande es el dinero para gastar.
    const now = { ...this.s, cash: this.cash, owner: this.look.owner, half: this.look.half, stars: this.look.stars, ...(this.look.gates ? { gates: this.look.gates } : {}) };
    // Quien ha caído va por detrás de todos, en el orden en que cayó.
    const total = this.cfg.seats.map((_, i) => (this.gone[i] ? this.gone[i] - 100 : worth(now, i)));
    const even = total.every((w) => w === total[0]);
    this.chips.forEach((c, i) => {
      const place = 1 + total.filter((w) => w > total[i]).length;
      setText(c.rank, even ? '' : `${place}.º`);
      c.rank.classList.toggle('first', place === 1);
      setText(c.name, this.slotName(i));
      setText(c.cash, this.gone[i] ? 'Inspector' : money(this.cash[i]));
      c.cash.classList.toggle('ptas', !this.gone[i]);
      c.el.classList.toggle('out', !!this.gone[i]);
      c.el.classList.toggle('on', i === who);
      c.el.classList.toggle('off', !!this.phones && !this.isMachine(i) && this.phones.status(i) !== 'Con su móvil');
    });
  }

  /** Los dados ruedan por el mapa y luego se quedan, pequeños, en el letrero. */
  async showDice(values: number[], rolling = false, dim: boolean[] = []): Promise<void> {
    const ms = rolling ? this.dur(780) : 0;
    if (ms > 0) {
      this.sfx('dice');
      await this.map.throwDice(values, ms);
      if (!this.alive) return;
    }
    await super.showDice(values, rolling && ms <= 0, dim);
  }

  chipAt(i: number): XY {
    const w = 1728 - 126;
    return [96 + (w / this.cfg.seats.length) * (i + 0.5), 130];
  }

  /**
   * Recuadro de postales y sucesos, en el centro del mapa. Con sobres se queda abierto un rato y hay
   * que pensar mirando los pueblos: entonces va a la izquierda, sobre el campo vacío. Sin nada, se quita.
   */
  showBox(...kids: (Node | string)[]): void {
    this.box.classList.remove('visita', 'pago', 'alto', 'postal', 'diario', 'cuenta', 'ascenso', 'leccion', 'ancha');
    this.box.style.left = this.box.style.top = '';
    this.box.classList.toggle('side', kids.some((k) => typeof k !== 'string' && (k as HTMLElement).classList?.contains('ho-envs')));
    this.box.hidden = !kids.length;
    this.box.replaceChildren(...kids);
  }
  popBox(...kids: (Node | string)[]): void {
    this.showBox(...kids);
    const ms = this.dur(260);
    if (ms) this.box.animate([{ transform: 'translate(-50%, -50%) scale(.85)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }], { duration: ms, easing: 'ease-out' });
  }

  /** Un sobre por jugador: vacío, entregado o abierto. */
  envelopes(text: (i: number) => string | null, win: number[] = []): HTMLElement {
    const s = this.s;
    return h(
      'div',
      { class: `ho-envs${this.cfg.seats.length === 4 ? ' cuatro' : ''}` },
      ...this.cfg.seats.map((x, i) => {
        const open = text(i);
        const state = open !== null ? 'open' : s.secret[i] === -1 ? 'wait' : s.secret[i] === -2 ? 'none' : 'sent';
        return h('div', { class: `ho-env ${state}${win.includes(i) ? ' win' : ''}` }, h('i', { html: tokenSvg(x.identity, 44) }), h('span', {}, open ?? (state === 'sent' ? 'Listo' : state === 'none' ? (s.lot?.seat === i ? 'Vende' : this.lost() === i ? 'Lo pierde' : 'No juega') : 'Piensa…')));
      }),
    );
  }

  /** Lo que se ve mientras todos ponen su sobre. */
  waitingBox(pop = false): void {
    const s = this.s;
    const kids: (Node | string)[] = [];
    const lost = this.lost();
    if (s.phase === 'auction') kids.push(h('h3', {}, `Subasta: ${TOWNS[s.town].name}`), h('p', {}, s.lot ? `Vende ${this.name(s.lot.seat)}, desde ${ptas(s.lot.min)}` : lost >= 0 ? `Era de ${this.name(lost)}. ${s.stars[s.town] ? `Con ${s.stars[s.town] === 1 ? 'su estrella' : `sus ${s.stars[s.town]} estrellas`} vale` : 'Vale'} ${ptas(invested(s, s.town))} Gana el más alto.` : `Vale ${ptas(TOWNS[s.town].price)} Gana el más alto.`), this.envelopes(() => null));
    else if (s.event && this.deal()) {
      const d = this.deal()!;
      kids.push(pic(EVENT_ART[s.event.kind]), h('h3', {}, this.eventTitle(s.event.kind)), h('p', {}, d.how));
    } else if (s.event) {
      const e = this.event(s.event.kind);
      const q = this.question();
      if (q) kids.push(h('p', { class: 'ho-tit' }, e.title), h('h3', { class: 'ho-quest' }, q));
      else kids.push(h('h3', {}, s.event.kind === 'hacienda' ? 'Hacienda' : e.title));
      if (s.event.kind === 'maleta') kids.unshift(pic('maleta'));
      if (s.event.kind === 'maleta') kids.push(h('p', {}, e.phones));
      if (s.event.kind === 'boda') kids.push(h('p', {}, 'Gana el más barato.'));
      if (s.event.kind === 'hacienda') kids.push(h('p', {}, '¿Cuánto dinero lleváis?'));
      if (s.event.kind === 'puente') kids.push(h('p', { class: 'ho-opts' }, s.event.options.map((t) => TOWNS[t].name).join(', ')));
      if (s.event.kind !== 'maleta') kids.push(this.envelopes(() => null));
    } else return;
    if (pop) this.popBox(...kids);
    else this.showBox(...kids);
  }

  /** De quién era el aval que subasta el banco (-1: no es esa clase de subasta). */
  private lost(): number {
    const b = this.s.bank;
    return b?.hammer && b.seized.length ? b.seized[0].from : -1;
  }
  private eventTitle(kind: EventKind): string {
    return this.titulo || events(1)[kind].title;
  }
  private event(kind: EventKind): { title: string; phones: string; remote: string } {
    return { ...events(scale(this.s))[kind], title: this.eventTitle(kind) };
  }
  /** Un suceso que es cosa de uno solo: su pueblo, lo que se juega y cómo se cuenta. */
  private deal(): { seat: number; town: number; k: number; how: string; you: string; ask: string; yes: string; no: string } | null {
    const s = this.s;
    const e = s.event;
    if (e?.kind !== 'testaferro' && e?.kind !== 'costas') return null;
    const town = e.options[0];
    const seat = s.owner[town];
    const [w, t] = [this.name(seat), this.town(town)];
    if (e.kind === 'testaferro') {
      const k = frontSaves(s, town);
      return { seat, town, k, how: `${w} puede poner ${t} a nombre de su cuñado y ahorrarse ${pesetas(k)} en impuestos. Con ${KEEPS} o menos en el dado, el cuñado se queda con lo que cobre hasta que acabe la próxima ronda.`, you: `Te ahorras ${pesetas(k)} en impuestos. Pero con ${KEEPS} o menos en el dado, tu cuñado se queda con lo que cobre el pueblo hasta que acabe la próxima ronda.`, ask: `¿Pones ${t} a nombre de tu cuñado?`, yes: `Sí, y me ahorro ${pesetas(k)}`, no: 'No me fío de él' };
    }
    const k = Math.min(coastBribe(town), s.cash[seat]);
    return { seat, town, k, how: `El hotel de ${t}, de ${w}, está demasiado cerca del agua. O derriba una estrella, o pasa un sobre de ${pesetas(k)}. Con ${COAST} o menos en el dado, cogen el sobre y derriban igual.`, you: `Derriba una estrella o pasa un sobre. Con ${COAST} o menos en el dado, cogen el sobre y derriban igual.`, ask: `Tu hotel de ${t} está demasiado cerca del agua`, yes: `Pasar un sobre de ${pesetas(k)}`, no: 'Derribar una estrella' };
  }
  /** La pregunta de «¿Quién ha sido?», la del aeropuerto o el reto que toca; vacío si es otro suceso. */
  private question(): string {
    const e = this.s.event;
    return e?.kind === 'culpa' ? (BLAMES[e.ask ?? 0] ?? '') : e?.kind === 'aeropuerto' ? '¿Quién se ha quedado el dinero del aeropuerto?' : e?.kind === 'reto' ? `${DARES[e.ask ?? 0] ?? ''}.` : '';
  }
  /** Lo que le ha pasado al inspector, mientras decide. */
  private stayBox(pop = false): void {
    const v = this.s.visit;
    if (!v) return;
    const t = v.town;
    const kids = [pic(STAY_ART[v.stay]), h('h3', {}, `${STAYS[v.stay].text}`), h('p', {}, `${STAR_NAMES[this.s.stars[t]]} de ${this.town(t)}, de ${this.name(this.s.owner[t])}. La noche cuesta ${pesetas(night(this.s, t))}.`)];
    if (v.bite) kids.push(h('p', { class: 'ho-tit' }, `Sobre recibido: ${pesetas(v.bite)}`));
    if (!pop && this.s.phase === 'inspect') kids.push(h('p', { class: 'ho-tit' }, `Subir a ${money(this.ruled('sube'))}${rulings(this.s).includes('cierra') ? ', ' : ' o '}bajar a ${pesetas(this.ruled('baja'))}${rulings(this.s).includes('cierra') ? ' o cerrar' : ''}`));
    if (pop) this.popBox(...kids);
    else this.showBox(...kids);
    this.box.classList.add('visita');
  }
  /** Lo que dice de su estancia quien acaba de pagar, en el libro de reclamaciones. */
  private complaint(x: Extract<Step, { t: 'pay' }>): string {
    const st = this.look.stars[x.town];
    const k: Pila = x.k >= 400 * bigness(this.s) ? 'carisima' : st === 0 ? 'noche0' : st < 3 ? 'noche1' : 'noche3';
    return x.k > 0 && !x.verdict ? aVeces(k, x.k >= 400 * bigness(this.s) ? 2 : 3) : '';
  }

  // ---------- Contar lo que ha pasado ----------

  /** Pausa entre pasos: la rapidez de los ajustes la acorta, pero siempre da tiempo a leer. */
  beat(ms: number): Promise<void> {
    return this.wait(Math.max(150, Math.round(ms * (this.app.speed || 0.6))));
  }

  async play(log: Step[]): Promise<void> {
    // Si no le llega, el banco le compra antes de que pague: el dado tiene que salir primero, que es el motivo.
    const stay = log.find((x) => x.t === 'pay' && x.rolled);
    for (let k = 0; k < log.length; k++) {
      const x = log[k];
      if (!this.alive) return;
      if (x.t === 'sell' && stay?.t === 'pay' && this.thrown !== stay) {
        await this.throwNights(stay);
        const n = stay.nights ?? 1;
        this.say(`Sale un ${n}: ${this.name(stay.seat)} se queda ${n === 1 ? 'una noche' : `${n} noches`} y debe ${pesetas(stay.due)}.`);
        await this.beat(1500);
      }
      // Varias ventas seguidas del mismo se cuentan de una vez.
      if (x.t === 'sell') {
        let to = k;
        while (log[to + 1]?.t === 'sell' && (log[to + 1] as typeof x).seat === x.seat) to++;
        if (to > k) {
          await this.sellAll(log.slice(k, to + 1) as (typeof x)[]);
          k = to;
          continue;
        }
      }
      // Lo importante corta lo que se esté diciendo: antes, un momento para que acabe la frase.
      if (['event', 'season', 'rise', 'stay', 'out', 'reveal', 'planes', 'amnesty'].includes(x.t) || (x.t === 'build' && x.stars === 4) || x.t === 'pay' || x.t === 'arrive') await this.wait(Math.min(2600, talking()));
      if (!this.alive) return;
      if (this.s.lessons) await this.teachBefore(x);
      if (!this.alive) return;
      await this.step(x, log[k - 1]?.t === x.t);
      if (this.s.lessons && this.alive && (x.t === 'roll' || x.t === 'bus')) await this.teachLanding(x.seat, x.to, x.t === 'roll');
      this.cash = [...x.c];
      this.renderChips();
    }
  }

  town(t: number): string {
    return TOWNS[t].name;
  }
  /** «con él, 2 de 3 de la Ruta del Norte»: lo que le haría un pueblo a la ruta de `i`. Vacío si no suma. */
  private routeNote(i: number, t: number): string {
    if (!this.s.plus) return '';
    const all = ROUTES[routeOf[t]].towns;
    const n = all.filter((x) => x !== t && holds(this.s, x, i)).length + 1;
    return n < 2 ? '' : n === all.length ? `Completa la ${ROUTES[routeOf[t]].name}` : `Con él, tienes ${n} de ${all.length} de la ${ROUTES[routeOf[t]].name}`;
  }

  /** El banco le compra varias cosas a la vez: caen todas y se dice una vez cuánto suman. */
  private async sellAll(all: Extract<Step, { t: 'sell' }>[]): Promise<void> {
    const L = this.look;
    const seat = all[0].seat;
    const at = new Map<number, number>();
    for (const x of all) {
      at.set(x.town, (at.get(x.town) ?? 0) + x.k);
      if (x.what === 'star') L.stars[x.town]--;
      else if (x.what === 'half') {
        if (L.owner[x.town] === seat) L.owner[x.town] = L.half[x.town];
        L.half[x.town] = -1;
      } else this.unsell(x.town);
    }
    this.sfx('clonc');
    // Como mucho, cuatro nubes a la vez.
    [...at].slice(0, 4).forEach(([t, k]) => {
      const [px, py] = this.map.roof(t, L);
      cloud(px, py + 90);
      this.map.amount(`+${ptas(k)}`, [px, py], this.dur(1300));
    });
    const stars = all.filter((x) => x.what === 'star').length;
    const lots = all.filter((x) => x.what === 'lot').map((x) => this.town(x.town));
    const halves = all.filter((x) => x.what === 'half').map((x) => `su mitad de ${this.town(x.town)}`);
    const things = lista([...(stars ? [`${stars} estrella${stars > 1 ? 's' : ''}`] : []), ...halves, ...(lots.length > 2 ? [`${lots.length} parcelas`] : lots.length ? [`${lots.length > 1 ? 'las parcelas' : 'la parcela'} de ${lista(lots)}`] : [])]);
    this.say(`A ${this.name(seat)} no le llega: el banco le compra ${things} por ${pesetas(all.reduce((a, x) => a + x.k, 0))}.`, '', 'jugada');
    this.cash = [...all[all.length - 1].c];
    this.renderChips();
    await this.map.sync(this.withRoutes());
    await this.beat(2000);
  }
  /** El banco se queda la parcela, y con ella se van sus entradas. */
  private unsell(t: number): void {
    const L = this.look;
    L.owner[t] = -1;
    if (L.gates) L.gates = L.gates.map((x) => (x === t ? -1 : x));
  }
  /** Pone al día lo que suben las rutas con lo que se está enseñando. */
  private withRoutes(): Look {
    const L = this.look;
    if (this.s.plus) L.route = TOWNS.map((_, t) => routeBonus({ plus: true, owner: L.owner, half: L.half }, t));
    return L;
  }

  /**
   * Llega un coche: el mapa se acerca a su casilla mientras frena, se queda un momento para que se vea dónde
   * ha caído y vuelve a verse entero (lo pidió Javi, 27-12-2026: «un zoom rápido»).
   */
  private async land(at: number, ms: number, move: (ms: number) => Promise<void>): Promise<void> {
    const near = Math.max(this.dur(440), ms * 0.65);
    const closer = async () => {
      await this.wait(Math.max(0, ms - near));
      if (this.alive) await this.map.zoom(this.map.square(at), 1.75, near);
    };
    await Promise.all([move(ms), closer()]);
    this.sfx('toc');
    if (!ms || !this.alive) return;
    await this.beat(480);
    if (this.alive) await this.map.zoom(null, 1, this.dur(300));
  }

  private async step(x: Step, again = false): Promise<void> {
    const L = this.look;
    const show = () => {
      this.cash = [...x.c];
      this.renderChips();
    };
    switch (x.t) {
      case 'roll': {
        await this.showDice(x.d, true);
        const n = x.d[0] + (x.d[1] ?? 0);
        this.say(`${this.name(x.seat)} saca ${n}.`, '', false);
        this.sfx('move');
        await this.land(x.to, this.dur(Math.min(900, 260 + n * 70)), (ms) => this.map.drive(x.seat, x.from, x.to, ms));
        break;
      }
      case 'salary':
        this.sfx('cascade');
        this.map.amount(`+${ptas(x.k)}`, this.map.carAt(x.seat), this.dur(1100));
        this.say(x.help ? `${this.name(x.seat)} cobra ${pesetas(x.k - HELP * scale(this.s))} en la Salida y ${HELP * scale(this.s)} de subsidio.` : `${this.name(x.seat)} pasa por la Salida y cobra ${pesetas(x.k)}.`, x.help ? saca('subsidio') : '', 'jugada');
        if (x.help) this.news[x.seat] = `Has cobrado ${pesetas(x.k)}: ${HELP * scale(this.s)} son el subsidio por ir en último lugar.`;
        show();
        await this.beat(x.help ? 2200 : 1000);
        break;
      case 'upkeep': {
        const names = lista(x.towns.map((t) => this.town(t)));
        this.sfx('stamp');
        this.map.amount(`−${ptas(x.k)}`, this.map.carAt(x.seat), this.dur(1500), true);
        this.say(`${this.name(x.seat)} paga ${pesetas(x.k)} por mantener ${names}.`, aVeces('mantiene', 2), 'jugada');
        this.news[x.seat] = `Has pagado ${pesetas(x.k)} de mantenimiento por ${names}.`;
        show();
        await this.beat(1700);
        break;
      }
      case 'door': {
        const spot = this.map.square(x.at);
        const own = lista(this.owners(x.town).map((i) => this.name(i)));
        // La primera de la partida se cuenta entera, que no todos saben para qué sirve.
        const first = L.gates!.every((t) => t < 0) && !this.s.lessons?.includes('entrada');
        this.sfx('stamp');
        await this.map.coins(this.map.carAt(x.seat), spot, 3, this.dur(600));
        L.gates![x.at] = x.town;
        show();
        this.say(`${own} ${this.owners(x.town).length > 1 ? 'ponen' : 'pone'} una entrada de ${this.town(x.town)} en ${placeOf(x.at)}, por ${pesetas(x.k)}.${first ? ` Quien caiga ahí duerme en ${this.town(x.town)} y paga las noches.` : ''}`, first ? '' : aVeces('puerta', 2));
        this.short(`Nueva entrada de ${this.town(x.town)}.`);
        this.sfx('slide');
        await this.map.unroll(x.at, L, this.dur(600));
        await this.beat(500);
        // Son cuatro o cinco por partida y casi siempre las ponen las máquinas: sin cartel no se enteraba nadie.
        this.popBox(
          h('h3', {}, `Nueva entrada de ${this.town(x.town)}`),
          h('p', { class: 'ho-por' }, h('span', {}, `${own} ${this.owners(x.town).length > 1 ? 'cobran' : 'cobra'} también en ${placeOf(x.at)}`)),
          h('p', { class: 'ho-foot' }, `Quien caiga ahí duerme en ${this.town(x.town)}: ${pesetas(night(this.s, x.town))} la noche.`),
        );
        this.payStyle(x.town, x.seat, spot[1]);
        await this.beat(first ? 3600 : 2400);
        this.showBox();
        break;
      }
      case 'vogue':
        await this.trends(x);
        break;
      case 'gain':
        this.sfx('bell');
        this.map.amount(`+${ptas(x.k)}`, this.map.carAt(x.seat), this.dur(1100));
        this.say(x.why === 'F' ? `Día de feria: ${this.name(x.seat)} cobra ${pesetas(x.k)}.` : `¡Lotería! ${this.name(x.seat)} cobra ${pesetas(x.k)}.`, '', 'jugada');
        show();
        await this.beat(1300);
        break;
      case 'lose':
        this.sfx(x.k ? 'stamp' : 'bell');
        if (x.k) this.map.amount(`−${ptas(x.k)}`, this.map.carAt(x.seat), this.dur(1100), true);
        this.say(x.k ? `Tasa turística: ${this.name(x.seat)} paga ${pesetas(x.k)}, ${PER_STAR * scale(this.s)} por estrella.` : `Tasa turística: ${this.name(x.seat)} no tiene estrellas y no paga nada.`, '', 'jugada');
        show();
        await this.beat(1500);
        break;
      case 'postal': {
        const other = x.other === undefined ? '' : this.name(x.other);
        const text = cardText(x.card, other);
        const all = POSTCARDS[x.card].who === 'todos';
        const sum = x.k > 0 ? `Cobras ${pesetas(x.k)}${all ? ' entre todos' : other ? ` de ${other}` : ''}` : x.k < 0 ? `Pagas ${pesetas(-x.k)}${all ? ' entre todos' : other ? ` a ${other}` : ''}` : POSTCARDS[x.card].swap ? '¡Cambio de coches!' : 'Ni frío ni calor';
        this.sfx('paper');
        this.popBox(pic(POSTCARD_ART[x.card]), h('div', { class: 'ho-write' }, h('img', { class: 'ho-stamp', src: STAMP, alt: '' }), h('p', {}, `${text}.`), h('strong', { class: x.k < 0 ? 'bad' : '' }, sum)));
        this.box.classList.add('postal');
        this.say(`Postal para ${this.name(x.seat)}: ${lower(text)}. ${x.k > 0 ? `Cobra ${pesetas(x.k)}.` : x.k < 0 ? `Paga ${pesetas(-x.k)}.` : ''}`.trim(), '', 'jugada');
        this.short(`Postal para ${this.name(x.seat)}.`);
        this.news[x.seat] = `${text}. ${sum}${sum.endsWith('!') ? '' : '.'}`;
        if (x.other !== undefined && x.k) this.news[x.other] = `Por la postal de ${this.name(x.seat)}, ${x.k > 0 ? 'pagas' : 'cobras'} ${pesetas(Math.abs(x.k))}.`;
        show();
        if (POSTCARD_ART[x.card] === 'gaviota') {
          await this.beat(900);
          this.showBox();
          this.sfx('swish');
          const [cx, cy] = this.map.carAt(x.seat);
          await this.map.gull([cx, cy], this.dur(1500));
          this.map.amount(`−${ptas(-x.k)}`, [cx, cy], this.dur(1000), true);
          await this.beat(900);
          break;
        }
        await this.beat(Math.max(3000, (text.length + sum.length) * 50));
        this.showBox();
        if (POSTCARDS[x.card].swap && x.other !== undefined) {
          this.sfx('horn');
          await Promise.all([x.seat, x.other].map((i) => this.map.hop(i, this.s.pos[i], this.dur(1000))));
          this.sfx('toc');
        }
        break;
      }
      case 'rest':
        this.say(x.town === null ? `Siesta: ${this.name(x.seat)} descansa.` : `${this.name(x.seat)} duerme gratis en su ${STAR_NAMES[L.stars[x.town]].toLowerCase()} de ${this.town(x.town)}.`, '', 'jugada');
        await this.beat(1200);
        break;
      case 'arrive':
        await this.arrive(x);
        break;
      case 'pay':
        await this.pay(x, again);
        break;
      case 'sell': {
        const at = this.map.roof(x.town, L);
        this.sfx('clonc');
        if (x.what === 'star') L.stars[x.town]--;
        else if (x.what === 'half') {
          if (L.owner[x.town] === x.seat) L.owner[x.town] = L.half[x.town];
          L.half[x.town] = -1;
        } else this.unsell(x.town);
        cloud(at[0], at[1] + 90);
        this.map.amount(`+${ptas(x.k)}`, at, this.dur(1100));
        this.say(`A ${this.name(x.seat)} no le llega: el banco le compra ${x.what === 'star' ? `una estrella de ${this.town(x.town)}` : x.what === 'half' ? `su mitad de ${this.town(x.town)}` : `la parcela de ${this.town(x.town)}`} por ${pesetas(x.k)}.`, '', 'jugada');
        show();
        await this.map.sync(this.withRoutes());
        await this.beat(1400);
        break;
      }
      case 'out':
        this.gone[x.seat] = 1 + Math.max(...this.gone);
        this.sfx('slam');
        show();
        this.say(`A ${this.name(x.seat)} no le llega, no le queda nada que vender y se arruina.`);
        this.short(`${this.name(x.seat)} queda en el puesto ${x.place}.`);
        this.news[x.seat] = `Has quedado en el puesto ${x.place}.${x.place === 2 ? '' : ' Ahora eres inspector: que tiemblen los hoteles.'}`;
        if (x.place > 2) {
          await this.beat(700);
          this.sfx('whistle');
          await this.map.promote(x.seat, this.dur(650), this.s.props?.[x.seat] ?? -1);
        }
        this.popBox(h('h3', {}, `${this.name(x.seat)} se arruina`), h('p', {}, `Le faltaban ${pesetas(x.k)} y ya no tiene nada que vender. ${x.place === 2 ? 'Se queda en segundo lugar.' : `Queda en el puesto ${x.place}.`}`), this.s.rise && this.s.plus && x.place > 2 ? h('p', { class: 'ho-tit' }, 'Y las noches suben otro escalón.') : '');
        await this.beat(3000);
        await this.wait(talking());
        if (x.place > 2 && this.alive) await this.appoint(x.seat);
        this.showBox();
        break;
      case 'idle':
        this.say(`${this.name(x.seat)} no encuentra ningún hotel abierto que inspeccionar.`, '', 'jugada');
        await this.beat(1400);
        break;
      case 'route': {
        const { name, towns } = ROUTES[x.route];
        await this.map.sync(this.withRoutes());
        const mine = towns.filter((t) => L.owner[t] === x.seat || L.half[t] === x.seat);
        this.sfx(x.all ? 'applause' : 'xylo');
        for (const t of mine) this.map.amount(x.all ? '+50 %' : '+25 %', this.map.roof(t, L), this.dur(2200));
        this.say(x.all ? `¡${this.name(x.seat)} completa la ${name}! Sus noches cuestan un 50 % más.` : `${this.name(x.seat)} ya tiene ${mine.length} pueblos de la ${name}: sus noches cuestan un 25 % más.`, '', x.all ? true : 'jugada');
        this.news[x.seat] = x.all ? `¡Has completado la ${name}! Sus noches cuestan un 50 % más.` : `Tienes ${mine.length} de ${towns.length} de la ${name}: sus noches cuestan un 25 % más.`;
        await this.beat(2400);
        break;
      }
      case 'last':
        this.sfx('horn');
        this.say(x.seat < 0 ? 'Empieza la última ronda: cuando acabe, contamos.' : `¡${this.name(x.seat)} completa las vueltas! Cuando acabe esta ronda, contamos.`);
        await this.beat(2200);
        break;
      case 'cruise':
        this.say(`Ahí no hay nada que inspeccionar: ${this.name(x.seat)} sigue hasta ${this.town(this.s.visit?.town ?? 0)}.`, '', false);
        await this.land(x.to, this.dur(Math.min(900, 260 + ((x.to - x.from + 36) % 36) * 70)), (ms) => this.map.drive(x.seat, x.from, x.to, ms));
        break;
      case 'stay':
        this.map.mark(x.town);
        this.sfx('door');
        this.say(`${this.name(x.seat)} inspecciona ${this.town(x.town)}.`, '', false);
        await this.beat(900);
        this.sfx(STAYS[x.stay].good ? 'xylo' : 'nope');
        this.stayBox(true);
        this.say(`Inspección de ${this.name(x.seat)} en ${this.town(x.town)}: ${lower(STAYS[x.stay].text)}.`);
        this.short(`${this.name(x.seat)} inspecciona ${this.town(x.town)}.`);
        await this.beat(2300);
        break;
      case 'verdict': {
        const good = !!STAYS[x.stay].good;
        const w = this.name(x.seat);
        const t = this.town(x.town);
        const o = this.name(L.owner[x.town]);
        this.showBox();
        this.map.mark(x.town);
        L.fame![x.town] = x.pct;
        if (x.what === 'cierra') {
          L.shut![x.town] = true;
          this.sfx('slam');
          this.say(`¡${w} cierra ${t}! Hasta que acabe la próxima ronda, allí no paga nadie.`, saca(x.bite ? 'traidor' : 'cierra'));
          this.news[L.owner[x.town]] = `${w} te ha cerrado ${t}. Abre cuando acabe la próxima ronda.`;
          await this.map.seal(x.town, L, this.dur(520));
          await this.beat(2600);
        } else {
          const up = x.what === 'sube';
          this.sfx('stamp');
          this.map.amount(`${up ? '+' : '−'}${Math.abs(x.pct)} %`, this.map.roof(x.town, L), this.dur(1800), !up);
          // Hace lo contrario de lo que pedía el suceso: eso siempre se comenta.
          const quip = x.bite && !up ? saca('traidor') : !x.bite && up !== good ? saca(up ? 'regalo' : 'ingrato') : aVeces(up ? 'sube' : 'baja');
          this.say(`${w} ${up ? 'sube' : 'baja'} un ${Math.abs(x.pct)} % el precio de ${t}.`, quip);
          this.news[L.owner[x.town]] = `${w} te ${up ? 'sube' : 'baja'} un ${Math.abs(x.pct)} % el precio de ${t}.`;
          await this.map.sync(this.withRoutes());
          await this.beat(quip ? 2300 : 1700);
        }
        this.news[x.seat] = x.what === 'cierra' ? `Has cerrado ${t}, de ${o}.` : `Has ${x.what === 'sube' ? 'subido' : 'bajado'} un ${Math.abs(x.pct)} % el precio de ${t}, de ${o}. A ver quién duerme allí.`;
        this.map.mark(null);
        break;
      }
      case 'shut':
        this.sfx('door');
        this.say(`${this.town(x.town)} está cerrado: ${this.name(x.seat)} no paga.`, saca('cerrado'), 'jugada');
        this.news[x.seat] = `${this.town(x.town)} estaba cerrado: duermes gratis.`;
        await this.beat(2300);
        break;
      case 'nap': {
        const dream = saca('sueno');
        this.sfx('water');
        this.popBox(pic('luna'), h('h3', {}, `${this.name(x.seat)} se echa la siesta`), h('p', {}, `${dream}.`));
        this.say(`${this.name(x.seat)} se echa la siesta. ${dream}.`, '', 'jugada');
        this.short(`${this.name(x.by)} va a gastarle una broma.`);
        await this.beat(3600);
        this.showBox();
        break;
      }
      case 'prank': {
        this.sfx('swish');
        this.map.dress(x.seat, !!this.gone[x.seat], x.prop);
        await this.map.drop(x.seat, this.dur(700));
        this.sfx('quack');
        const name = PROP_ART[x.prop].name;
        this.say(`${this.name(x.by)} le planta ${name} en el coche a ${this.name(x.seat)}.`, '', 'jugada');
        this.news[x.seat] = `${this.name(x.by)} te ha puesto ${name} en el coche. Se lo pegas a quien pilles en tu casilla.`;
        await this.beat(1900);
        break;
      }
      case 'stick': {
        const name = PROP_ART[x.prop].name;
        this.sfx('quack');
        this.map.dress(x.seat, !!this.gone[x.seat], -1);
        this.map.dress(x.to, !!this.gone[x.to], x.prop);
        void this.map.drop(x.to, this.dur(500));
        this.say(`¡Choque! ${this.name(x.seat)} le pega ${name} a ${this.name(x.to)}.`, '', 'jugada');
        this.news[x.to] = `${this.name(x.seat)} te ha pegado ${name}.`;
        await this.beat(1700);
        break;
      }
      case 'blame': {
        this.sfx('drum');
        const hit = this.cfg.seats.map((_, i) => i).filter((i) => x.guilty.includes(x.picks[i]));
        this.showBox(h('h3', { class: 'ho-quest' }, BLAMES[x.ask] ?? ''), this.envelopes((i) => (x.picks[i] >= 0 ? this.name(x.picks[i]) : 'No juega'), hit));
        await this.beat(1500);
        const g = lista(x.guilty.map((i) => this.name(i)));
        this.sfx(x.guilty.length ? 'slam' : 'nope');
        this.say(x.guilty.length ? `¡${x.guilty.length > 1 ? 'Han sido' : 'Ha sido'} ${g}! Paga${x.guilty.length > 1 ? 'n' : ''} ${BLAME * scale(this.s)} pesetas a cada uno de los que le${x.guilty.length > 1 ? 's' : ''} han señalado.` : 'Nadie se pone de acuerdo: caso archivado.');
        for (const i of x.guilty) this.map.shake(i, this.dur(700));
        x.paid.forEach((k, i) => {
          if (k > 0) void this.map.coins(this.chipAt(x.guilty[0]), this.chipAt(i), 2, this.dur(700));
          if (x.guilty.includes(i)) this.news[i] = `Te han echado la culpa. ${k < 0 ? `Pagas ${pesetas(-k)}.` : ''}`.trim();
          else if (k > 0) this.news[i] = `Has acertado a señalar: cobras ${pesetas(k)}.`;
        });
        await this.beat(900);
        show();
        await this.beat(2200);
        this.showBox();
        break;
      }
      case 'contest': {
        this.sfx('drum');
        const w = lista(x.winners.map((i) => this.name(i)));
        this.showBox(h('h3', { class: 'ho-quest' }, `${DARES[x.ask] ?? ''}.`), this.envelopes((i) => (x.picks[i] >= 0 ? this.name(x.picks[i]) : 'No vota'), this.cfg.seats.map((_, i) => i).filter((i) => x.winners.includes(x.picks[i]))));
        await this.beat(1500);
        this.sfx('applause');
        confetti(undefined, { x: 420, y: 120, w: 1100, h: 700 }, false, 14);
        this.say(x.winners.length > 1 ? `Empate de artistas: ${w} se reparten el premio, ${pesetas(x.k)} cada uno.` : `¡Ovación para ${w}! Gana el reto y ${this.gone[x.winners[0]] ? 'la gloria' : pesetas(x.k)}.`);
        for (const i of x.winners) this.news[i] = `¡Has ganado el reto!${this.gone[i] ? '' : ` Cobras ${pesetas(x.k)}.`}`;
        await this.beat(900);
        show();
        await this.beat(2200);
        this.showBox();
        break;
      }
      case 'rise':
        this.render();
        if (!x.first) {
          this.say(`Suben las noches: ya cuestan ${times(this.s).slice(1)} veces lo normal.`, '', 'jugada');
          await this.beat(1200);
          break;
        }
        this.sfx('horn');
        this.popBox(h('h3', {}, '¡Recta final!'), h('p', {}, 'La Salida ya no paga, las noches suben en cada ronda y quien no pueda pagar, cae.'));
        this.say('¡Recta final! La Salida ya no paga, las noches suben en cada ronda y quien no pueda pagar, cae.');
        this.short('Desde aquí, solo puede quedar uno.');
        await this.beat(4200);
        this.showBox();
        break;
      case 'plea':
      case 'snub':
      case 'terms':
      case 'loan':
      case 'quota':
      case 'seize':
      case 'cede':
      case 'short':
        await this.credit(x);
        break;
      case 'dishes':
        this.sfx('water');
        this.say(`${this.name(x.seat)} friega platos: se le perdonan ${pesetas(x.k)}.`, saca('platos'));
        await this.beat(2000);
        break;
      case 'buy':
        this.sfx('stamp');
        await this.map.coins(this.map.carAt(x.seat), this.map.roof(x.town, L), 3, this.dur(600));
        L.owner[x.town] = x.seat;
        show();
        this.say(`${this.name(x.seat)} compra ${this.town(x.town)} por ${pesetas(x.k)}.`, '', 'jugada');
        await this.map.sync(this.withRoutes());
        await this.beat(900);
        break;
      case 'crash': {
        // Los becarios lo levantan, parece que aguanta… y no.
        await this.showDice([x.die], true);
        this.sfx('knock');
        show();
        this.map.mark(x.town);
        this.say(`${this.name(x.seat)} hace obra en ${this.town(x.town)} con becarios.`, '', false);
        const was = L.stars[x.town];
        L.stars[x.town] = was + 1;
        await this.map.raise(x.town, L, this.dur(700));
        await this.beat(500);
        const [cx, cy] = this.map.roof(x.town, L);
        this.sfx('slam');
        cloud(cx - 40, cy + 70);
        cloud(cx + 45, cy + 100);
        L.stars[x.town] = was;
        await this.map.sync(this.withRoutes());
        this.map.amount(`−${ptas(x.k)}`, [cx, cy + 40], this.dur(1500), true);
        this.say(`Sale un ${x.die}: la obra de ${this.town(x.town)} se cae y ${this.name(x.seat)} pierde ${pesetas(x.k)}.`, saca('becarios'), 'jugada');
        this.news[x.seat] = `La obra de ${this.town(x.town)} se ha caído. Has perdido ${pesetas(x.k)}.`;
        await this.beat(2600);
        this.map.mark(null);
        break;
      }
      case 'lot':
        this.sfx('bell');
        this.map.mark(x.town);
        this.say(`${this.name(x.seat)} saca a subasta ${this.town(x.town)}${starsText(L.stars[x.town])}, desde ${pesetas(x.min)}.`, aVeces('vende', 2));
        await this.beat(1800);
        break;
      case 'tax':
        await this.taxes(x);
        break;
      case 'grease':
        await this.grease(x);
        break;
      case 'tip': {
        // Con móviles, el soplo es secreto: la tele no dice a quién ni de qué pueblo.
        const w = this.name(x.seat);
        const what = `${proyecto(x.town)} junto a ${this.town(x.town)}`;
        const text = this.phones ? 'Van a construir algo grande junto a un pueblo en venta. Quien lo sabe lo tiene en su móvil.' : `Dicen que harán ${what}. Si es verdad, el pueblo ganará ${SCOOP_STARS} estrellas. En su turno puede comprarlo desde lejos.`;
        this.sfx('bell');
        this.popBox(pic('concejal'), h('h3', {}, this.phones ? 'Alguien tiene un soplo' : `Un soplo para ${w}`), h('p', {}, text));
        this.box.classList.add('visita');
        this.say(`${this.phones ? 'A alguien le ha llegado un soplo.' : `A ${w} le han dado un soplo.`} ${text}`, saca('soplo'));
        this.short(this.phones ? 'Alguien sabe algo.' : `${w} sabe algo.`);
        if (!this.phones) this.map.mark(x.town);
        await this.beat(4000);
        this.showBox();
        this.map.mark(null);
        break;
      }
      case 'scoop':
        this.sfx('stamp');
        await this.map.coins(this.chipAt(x.seat), this.map.roof(x.town, L), 4, this.dur(700));
        L.owner[x.town] = x.seat;
        show();
        this.say(`${this.name(x.seat)} compra ${this.town(x.town)} por ${pesetas(x.k)}, sin haber pasado por allí. Alguien sabe algo.`);
        await this.map.sync(this.withRoutes());
        await this.beat(1800);
        break;
      case 'reveal':
        await this.reveal(x);
        break;
      case 'airport': {
        const all = alive(this.s);
        this.sfx('cascade');
        await Promise.all(all.map((i) => this.map.coins(this.chipAt(i), [960, 540], 2, this.dur(700))));
        show();
        this.say(`Ya hay ${pesetas(x.k)} para el aeropuerto. Y han volado.`, '', 'jugada');
        await this.beat(1500);
        break;
      }
      case 'planes':
        await this.planes(x);
        break;
      case 'card': {
        const w = this.name(x.seat);
        this.sfx('paper');
        this.popBox(pic('tarjeta'), h('h3', {}, 'Tarjeta opaca'), h('p', {}, `${w} quiere que lo pague la empresa. Con un ${BUSTED}, le pillan.`));
        this.box.classList.add('visita');
        this.say(`${w} saca la tarjeta de la empresa.`, '', 'jugada');
        await this.beat(1700);
        this.showBox();
        await this.showDice([x.die], true);
        this.sfx(x.ok ? 'bell' : 'slam');
        this.say(x.ok ? `Sale un ${x.die} y cuela: paga la empresa.` : `¡Sale un ${x.die}! Le han pillado: ${w} pagará el triple.`, saca(x.ok ? 'opaca' : 'triple'));
        if (!x.ok) this.map.shake(x.seat, this.dur(700));
        await this.beat(2300);
        break;
      }
      case 'fine':
        this.sfx('stamp');
        this.map.amount(`−${ptas(x.k)}`, this.chipAt(x.seat), this.dur(1700), true, true);
        this.say(`Y por la tarjeta, ${this.name(x.seat)} paga ${pesetas(x.k)} más.`);
        this.news[x.seat] = `Te han pillado con la tarjeta opaca: ${pesetas(x.k)} de multa.`;
        show();
        await this.beat(2000);
        break;
      case 'front':
        await this.front(x);
        break;
      case 'coast':
        await this.coast(x);
        break;
      case 'amnesty':
        await this.amnesty(x);
        break;
      case 'bribe': {
        const w = this.name(x.seat);
        const o = this.name(x.by);
        if (!x.k) {
          this.say(`${o} no le ofrece nada a ${w}.`, aVeces('tacano'), 'jugada');
          await this.beat(1100);
          break;
        }
        this.sfx('paper');
        this.say(`${o} le pasa un sobre a ${w}: ${pesetas(x.k)}.`, saca('sobre'), 'jugada');
        this.news[x.seat] = `${o} te ha dado ${pesetas(x.k)}. Haz lo que quieras.`;
        this.showBox(pic('mordida'), h('h3', {}, pesetas(x.k)), h('p', {}, `De ${o} para ${w}, por debajo de la mesa.`));
        this.box.classList.add('visita');
        show();
        await this.beat(2300);
        break;
      }
      case 'build': {
        if (x.die) await this.showDice([x.die], true);
        L.stars[x.town] = x.stars;
        this.sfx('knock');
        show();
        this.say(x.stars === 4 ? `¡${this.town(x.town)} ya es un Gran Hotel!${x.die ? ' Y lo han hecho los becarios.' : ''}` : x.die ? `Sale un ${x.die} y la obra aguanta: ${STAR_NAMES[x.stars].toLowerCase()} en ${this.town(x.town)}, por la mitad.` : `${this.name(x.seat)} hace obra: ${STAR_NAMES[x.stars].toLowerCase()} en ${this.town(x.town)}.`, x.stars === 4 ? '' : aVeces('obra'), x.stars === 4 ? true : 'jugada');
        await this.lift(x.town);
        break;
      }
      case 'bids':
        await this.openBids(x);
        break;
      case 'sold':
        await this.sold(x);
        break;
      case 'bus':
        this.sfx('horn');
        this.say(`${this.name(x.seat)} coge el autobús a ${this.town(x.town)}.`, '', 'jugada');
        await this.land(x.to, this.dur(850), (ms) => this.map.hop(x.seat, x.to, ms));
        break;
      case 'trade': {
        const o = x.offer;
        if (!x.ok) {
          this.sfx('nope');
          this.say(`${this.name(o.to)} dice que ni hablar.`, aVeces('calabazas', 2), 'jugada');
          await this.beat(1300);
          break;
        }
        this.sfx('stamp');
        if (o.give !== null) L.owner[o.give] = o.to;
        if (o.get !== null) L.owner[o.get] = o.from;
        this.say(`Trato hecho entre ${this.name(o.from)} y ${this.name(o.to)}.`, saca('trato'));
        if (o.cash) await this.map.coins(this.chipAt(o.cash > 0 ? o.from : o.to), this.chipAt(o.cash > 0 ? o.to : o.from), 4, this.dur(700));
        show();
        await this.map.sync(this.withRoutes());
        await this.beat(1200);
        break;
      }
      case 'half':
        if (!x.ok) {
          this.say(`${this.name(x.owner)} prefiere no tener socios.`, '', 'jugada');
          await this.beat(1200);
          break;
        }
        this.sfx('stamp');
        L.half[x.town] = x.seat;
        this.say(`${this.name(x.seat)} y ${this.name(x.owner)} van a medias en ${this.town(x.town)}.`, saca('medias'));
        show();
        await this.map.sync(this.withRoutes());
        await this.beat(1700);
        break;
      case 'event': {
        // Lo cuenta entero su propio paso.
        if (x.kind === 'noticia' || x.kind === 'amnistia') break;
        this.titulo = x.kind === 'puente' ? saca('puentes') : x.kind === 'boda' ? saca('bodas') : '';
        const e = this.event(x.kind);
        this.sfx('whistle');
        const q = this.question();
        const how = `${x.kind === 'maleta' ? `${saca('maletas')}. ` : ''}${this.deal()?.how ?? (this.phones ? e.phones : e.remote)}`;
        this.popBox(pic(EVENT_ART[x.kind]), q ? h('p', { class: 'ho-tit' }, e.title) : '', h('h3', {}, q || e.title), h('p', {}, how));
        this.say(`${e.title.replace(/[¡!]/g, '').replace(/([^?])$/, '$1.')} ${q ? `${q} ` : ''}${how}`);
        const d = this.deal();
        this.short(d ? `Suceso para ${this.name(d.seat)}.` : this.phones ? 'Suceso para todos.' : 'Suceso para todos, por turnos.');
        if (d) this.map.mark(d.town);
        await this.beat(x.kind === 'maleta' ? 1200 : x.kind === 'reto' ? 5200 : d ? 5600 : q ? 4000 : 3600);
        break;
      }
      case 'news': {
        const { text, per } = NEWS[x.ask];
        const k = NEWS[x.ask].k * scale(this.s);
        const who = x.paid.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
        const verb = k > 0 ? 'cobra' : 'paga';
        const names = lista(who.map((i) => this.name(i)));
        const each = { cabeza: `Cada uno ${verb} ${pesetas(Math.abs(k))}`, pueblo: `Cada uno ${verb} ${pesetas(Math.abs(k))} por pueblo`, estrella: `Cada uno ${verb} ${pesetas(Math.abs(k))} por estrella`, primero: '', ultimo: '' }[per] || `${names} ${verb}${who.length > 1 ? 'n' : ''} ${pesetas(Math.abs(k))}${who.length > 1 ? ' cada uno' : ''}`;
        const sum = k ? (who.length ? `${each}.` : 'Esta vez no le toca a nadie.') : 'Ni para bien ni para mal.';
        this.paper(`Última hora. Ronda ${this.round}. Precio: veinticinco pesetas`, h('h3', {}, `${text}.`), h('p', { class: 'ho-sum' }, sum));
        this.say(`Última hora. ${text}. ${sum}`);
        this.short('Última hora.');
        x.paid.forEach((p, i) => {
          if (p) this.news[i] = `${text}. ${p > 0 ? 'Cobras' : 'Pagas'} ${pesetas(Math.abs(p))}.`;
        });
        await this.beat(1200);
        for (const i of who) if (x.paid[i] > 0) void this.map.coins([960, 540], this.chipAt(i), 2, this.dur(700));
        show();
        await this.beat(Math.max(2800, (text.length + sum.length) * 40));
        this.showBox();
        break;
      }
      case 'suitcase':
        this.sfx('applause');
        this.showBox();
        this.map.amount(`+${ptas(SUITCASE * scale(this.s))}`, this.map.carAt(x.seat), this.dur(1200));
        this.say(`¡La maleta es de ${this.name(x.seat)}! Se lleva ${pesetas(SUITCASE * scale(this.s))}.`);
        show();
        await this.beat(1500);
        break;
      case 'bridge': {
        this.sfx('slide');
        const crowded = this.cfg.seats.map((_, i) => i).filter((i) => x.crowd.includes(x.picks[i]));
        this.showBox(h('h3', {}, this.eventTitle('puente')), this.envelopes((i) => this.town(x.picks[i]), crowded));
        const free = x.crowd.every((t) => L.owner[t] < 0);
        this.say(x.crowd.length ? `¡Atasco en ${lista(x.crowd.map((t) => this.town(t)))}!${free ? (x.crowd.length > 1 ? ' Como están en venta, acampáis gratis.' : ' Como está en venta, acampáis gratis.') : ''}` : 'Cada uno se ha ido por su lado: nadie paga.');
        if (x.crowd.length) {
          // Atasco: los coches se van de verdad al pueblo y pitan.
          this.away = crowded;
          const n = new Map<number, number>();
          await Promise.all(crowded.map((i) => {
            const t = x.picks[i];
            const k = n.get(t) ?? 0;
            n.set(t, k + 1);
            return this.map.visit(i, t, k, crowded.filter((j) => x.picks[j] === t).length, this.dur(800));
          }));
          this.sfx('horn');
          for (const i of crowded) this.map.shake(i, this.dur(800));
          await this.beat(1600);
        } else await this.beat(3000);
        this.showBox();
        break;
      }
      case 'wedding': {
        const title = h('h3', {}, this.eventTitle('boda'));
        await this.allIn(title, (i) => (x.offers[i] > 0 ? null : 'No juega'));
        this.sfx('bell');
        this.showBox(title, this.envelopes((i) => (x.offers[i] > 0 ? ptas(x.offers[i]) : 'No juega'), x.winners));
        this.say(x.winners.length > 1 ? `Empate: ${lista(x.winners.map((i) => this.name(i)))} se reparten la boda, ${pesetas(x.k)} cada uno.` : `El banquete es para ${this.name(x.winners[0])} por ${pesetas(x.k)}.`, saca('boda'));
        for (const i of x.winners) {
          void this.map.coins([266, 640], this.chipAt(i), 3, this.dur(700));
          const t = townsOf(this.s, i)[0];
          // Lluvia de arroz sobre el hotel del banquete.
          if (t !== undefined) confetti(['#FFFFFF', '#FFF6DC', '#E2557C'], { x: SITES[t].c[0] - 130, y: Math.max(130, SITES[t].c[1] - 260), w: 260, h: 260 }, false, Math.ceil(14 / x.winners.length));
        }
        await this.beat(1200);
        show();
        await this.beat(1800);
        this.showBox();
        break;
      }
      case 'heat':
        this.showBox();
        break;
      case 'soon': {
        // Aviso corto, sin cartel: la partida sigue y el cambio llega en otro turno.
        this.sfx('bell');
        this.seasonChip.querySelector('.ho-left')?.classList.add('poco');
        const next = x.season ? 'invierno' : 'verano';
        this.say(`Se acaba el ${x.season ? 'verano' : 'invierno'}: en un ratito llega el ${next}.`, saca(x.season ? 'finVerano' : 'finInvierno'));
        this.news = this.news.map((k) => k || `Queda poco para el ${next}: cambian los precios.`);
        const ms = this.dur(900);
        if (ms) this.seasonChip.animate([{ transform: 'none' }, { transform: 'scale(1.18)' }, { transform: 'none' }, { transform: 'scale(1.18)' }, { transform: 'none' }], { duration: ms });
        await this.beat(2600);
        break;
      }
      case 'season':
        this.sfx('organ');
        this.render();
        this.round = this.s.round;
        this.sky = this.s.sky;
        if (this.sky) {
          await this.newSeason(x);
          break;
        }
        // La moda de antes se acaba con la temporada; la nueva la cuenta el paso siguiente.
        if (L.vogue) L.vogue = { up: -1, down: -1 };
        this.short(x.season ? 'Llega el invierno.' : 'Llega el verano.');
        if (x.season) snowfall();
        await this.map.turnSeason(x.season ? 'nieve' : 'sol', L, this.dur(1300));
        this.popBox(h('div', { class: 'ho-sea', html: x.season ? SNOW : SUN }), h('h3', {}, x.season ? 'Llega el invierno' : 'Llega el verano'), h('p', {}, this.s.gates ? `Los pueblos de ${x.season ? 'interior' : 'playa'} cobran un 20 % más, y los de ${x.season ? 'playa' : 'interior'}, un 20 % menos.` : !this.s.perNight ? `Los pueblos de ${x.season ? 'interior' : 'playa'} cobran un 50 % más.` : x.season ? 'Los pueblos de interior cobran más del doble que en verano, y los de playa, menos.' : 'Los pueblos de playa cobran más del doble que en invierno, y los de interior, menos.'));
        this.say(x.season ? 'Llega el invierno: temporada alta en el interior.' : 'Llega el verano: temporada alta en la playa.');
        await this.beat(2400);
        this.showBox();
        break;
    }
  }

  /** Llega una estación (con el reloj): qué tiempo hace, dónde se cobra más y, si ha salido rara, a quién echarle la culpa. */
  private async newSeason(x: Extract<Step, { t: 'season' }>): Promise<void> {
    const L = this.look;
    if (L.vogue) L.vogue = { up: -1, down: -1 };
    const look = skyOf(this.s);
    const beach = warm(this.s);
    const title = x.odd ? (x.season ? 'Invierno caluroso' : 'Verano lluvioso') : x.season ? 'Llega el invierno' : 'Llega el verano';
    // La culpa es del cambio climático, que a veces se lía con el nombre.
    const joke = x.odd ? saca(x.season ? 'climaCalor' : 'climaLluvia') : '';
    const who = x.odd && this.blamed++ % 2 ? 'clima cambiático' : 'cambio climático';
    this.short(`${title}.`);
    this.render();
    if (look === 'nieve') snowfall();
    if (look === 'lluvia') rainfall();
    await this.map.turnSeason(look, L, this.dur(1300));
    const [up, down] = beach ? ['la playa', 'el interior'] : ['el interior', 'la playa'];
    this.popBox(
      x.odd ? pic(x.season ? 'calor' : 'lluvia') : h('div', { class: 'ho-sea', html: SKY_ICON[look] }),
      h('h3', {}, title),
      x.odd ? h('p', { class: 'ho-clima' }, `El ${who}: ${lower(joke)}.`) : '',
      h('p', {}, `Temporada alta en ${up}: sus noches cuestan un 50 % más. En ${down}, la mitad.`),
    );
    this.say(x.odd ? `${title}. Es el ${who}: ${lower(joke)}. Temporada alta en ${up}.` : `${title}: temporada alta en ${up}. En ${down}, a mitad de precio.`);
    this.short(`${title}: temporada alta en ${up}.`);
    await this.beat(x.odd ? 4600 : 3200);
    await this.wait(talking());
    this.showBox();
  }

  /** Alguien pasa a ser inspector: la primera vez se cuenta entero lo que puede hacer; las demás, solo se recuerda. */
  private async appoint(seat: number): Promise<void> {
    // Si ya no queda ninguna persona en pie, en la larga se cuenta y se acaba: no hay nada que explicar.
    const people = this.cfg.seats.map((_, i) => i).filter((i) => !this.isMachine(i));
    if (this.s.phase === 'over' || (this.s.rise && people.length && people.every((i) => isOut(this.s, i)))) return;
    const who = this.name(seat);
    const first = !this.met;
    this.met = true;
    const bribe = this.s.raw ? 'Antes, el dueño le puede ofrecer un sobre.' : '';
    this.popBox(
      pic('inspector'),
      h('h3', {}, `${who}, inspector de hoteles`),
      h('p', {}, 'Ya no compra, no paga ni puede ganar.'),
      h('p', {}, 'En su turno tira y visita el hotel donde cae. Allí le pasa algo, bueno o malo.'),
      h('p', {}, 'Luego decide: sube el precio, lo baja o, si es grave, cierra el hotel.'),
      bribe ? h('p', { class: 'ho-tit' }, bribe) : '',
    );
    this.box.classList.add('ascenso');
    this.say(
      first
        ? `Pero la partida sigue para ${who}: ahora es inspector de hoteles. Ya no compra, no paga ni puede ganar. En su turno tira y visita el hotel donde cae. Allí le pasa algo, bueno o malo, y decide: sube el precio, lo baja o, si es grave, lo cierra. ${bribe}`.trim()
        : `${who} también es inspector de hoteles. ${saca('ascenso')}.`,
    );
    this.short(`${who} ya es inspector de hoteles.`);
    await this.beat(first ? 7000 : 4200);
    await this.wait(talking());
  }

  /** Sube la estrella que se acaba de ganar. La cuarta se inaugura. */
  private async lift(t: number): Promise<void> {
    const L = this.look;
    const full = L.stars[t] === 4;
    await this.map.raise(t, L, this.dur(800));
    const [x, y] = this.map.roof(t, L);
    this.sfx(full ? 'xylo' : 'bell');
    // Inauguración: cae la noche, se encienden las ventanas y hay fuegos artificiales.
    if (full && this.dur(400)) return this.gala(t, 3);
    starBurst(x, y + 50, full);
    await this.beat(1100);
  }
  /** Se cae una estrella, con su polvareda. */
  private async drop(t: number): Promise<void> {
    const L = this.look;
    const [x, y] = this.map.roof(t, L);
    this.sfx('slam');
    cloud(x - 40, y + 70);
    cloud(x + 45, y + 100);
    L.stars[t]--;
    await this.map.sync(this.withRoutes());
  }
  /** Portada de El Eco del Hostelero. */
  private paper(date: string, ...kids: (Node | string)[]): void {
    this.sfx('paper');
    this.popBox(h('p', { class: 'ho-mast' }, 'El Eco del Hostelero'), h('p', { class: 'ho-date' }, date), ...kids);
    this.box.classList.add('diario');
  }

  // ---------- Corrupción inmobiliaria ----------

  /** Un café con el concejal: el sobre, el dado y la estrella o la portada. */
  private async grease(x: Extract<Step, { t: 'grease' }>): Promise<void> {
    const [w, t] = [this.name(x.seat), this.town(x.town)];
    this.map.mark(x.town);
    this.sfx('paper');
    this.popBox(pic('concejal'), h('h3', {}, 'Un café con el concejal'), h('p', {}, `${CONCEJAL}, de Urbanismo, se guarda ${pesetas(x.k)}. Con un ${BUSTED} en el dado, sale en el periódico.`));
    this.box.classList.add('visita');
    this.say(`${w} le pasa un sobre a ${CONCEJAL}, concejal de Urbanismo: ${pesetas(x.k)} por una estrella en ${t}.`, '', 'jugada');
    this.short(`${w} invita al concejal.`);
    this.map.amount(`−${ptas(x.k)}`, this.chipAt(x.seat), this.dur(1700), true, true);
    await this.beat(3000);
    if (!this.alive) return;
    this.showBox();
    await this.showDice([x.die], true);
    if (x.ok) {
      this.cash = [...x.c];
      this.renderChips();
      this.look.stars[x.town]++;
      this.sfx('knock');
      const full = this.look.stars[x.town] === 4;
      this.say(full ? `Sale un ${x.die} y cuela: ¡${t} ya es un Gran Hotel!` : `Sale un ${x.die} y cuela: ${STAR_NAMES[this.look.stars[x.town]].toLowerCase()} en ${t}.`, saca('concejal'));
      this.news[x.seat] = `El concejal te ha regalado una estrella en ${t}.`;
      await this.lift(x.town);
      if (!full) await this.beat(700);
    } else {
      const sum = `Ni estrella ni sobre${x.fine ? `, y ${pesetas(x.fine)} de multa` : ''}.`;
      this.paper(`Escándalo en ${t}. Edición especial`, h('h3', {}, `Cazan a ${w} con el concejal`), h('p', { class: 'ho-sum' }, sum));
      this.say(`¡Sale un ${x.die}! ${w} y el concejal, en la portada del periódico. ${sum}`, saca('cazado'));
      this.short(`${w} sale en el periódico.`);
      this.news[x.seat] = `Te han cazado con el concejal en ${t}. ${sum}`;
      this.map.shake(x.seat, this.dur(700));
      if (x.fine) this.map.amount(`−${ptas(x.fine)}`, this.chipAt(x.seat), this.dur(1700), true, true);
      this.cash = [...x.c];
      this.renderChips();
      await this.beat(4200);
      this.showBox();
    }
    this.map.mark(null);
  }

  /** Cambia la temporada y se sabe si el soplo era verdad. */
  private async reveal(x: Extract<Step, { t: 'reveal' }>): Promise<void> {
    const t = this.town(x.town);
    const own = this.look.owner[x.town];
    const what = proyecto(x.town);
    const head = x.real ? `Construirán ${what} junto a ${t}` : `No harán ${what} junto a ${t}`;
    const lucky = own < 0 ? 'Y nadie compró el pueblo a tiempo.' : x.stars ? `${this.name(own)} gana ${x.stars === 1 ? 'una estrella' : `${x.stars} estrellas`} de golpe.` : 'Pero el hotel ya estaba terminado.';
    const sum = x.real ? lucky : own === x.seat ? `El soplo que le dieron a ${this.name(own)} era mentira.` : 'El soplo era mentira.';
    this.map.mark(x.town);
    this.paper(x.real ? 'Pelotazo. Primera página' : 'Desmentido. Página catorce', h('h3', {}, head), h('p', { class: 'ho-sum' }, sum));
    this.say(`${head}. ${sum}`, x.real && !x.stars ? '' : saca(x.real ? 'pelotazo' : 'humo'));
    this.short(x.real ? 'El soplo era verdad.' : 'El soplo era mentira.');
    this.news[x.seat] = x.real ? `Tu soplo era verdad: ${what} junto a ${t}.` : `Tu soplo era mentira: no harán ${what} junto a ${t}.`;
    if (own >= 0 && x.stars) this.news[own] = `${head}: tu hotel gana ${x.stars === 1 ? 'una estrella' : `${x.stars} estrellas`}.`;
    await this.beat(4200);
    this.showBox();
    if (x.stars && this.alive) {
      this.look.stars[x.town] += x.stars;
      this.sfx('knock');
      await this.lift(x.town);
    }
    this.map.mark(null);
  }

  /** Aeropuerto sin aviones: se abren los votos y se descubre quién tenía el dinero. */
  private async planes(x: Extract<Step, { t: 'planes' }>): Promise<void> {
    const w = this.name(x.seat);
    const hit = this.cfg.seats.map((_, i) => i).filter((i) => x.picks[i] === x.seat);
    const title = () => h('h3', { class: 'ho-quest' }, '¿Quién se ha quedado el dinero del aeropuerto?');
    await this.allIn(title(), (i) => (x.picks[i] >= 0 ? null : 'No juega'));
    this.sfx('drum');
    this.showBox(title(), this.envelopes((i) => (x.picks[i] >= 0 ? this.name(x.picks[i]) : 'No juega')));
    await this.beat(2300);
    if (!this.alive) return;
    this.sfx(x.caught ? 'slam' : 'swish');
    const back = Math.max(...x.paid);
    const sum = x.caught ? `Devuelve el dinero y pone otro tanto: ${pesetas(back)} para cada uno.` : `${hit.length ? `${lista(hit.map((i) => this.name(i)))} ${hit.length > 1 ? 'han acertado, pero no basta' : 'ha acertado, pero no basta'}.` : 'Nadie ha caído en la cuenta.'} Se queda con ${pesetas(x.k)}.`;
    this.popBox(pic('aeropuerto'), h('h3', {}, x.caught ? `¡Pillado! Ha sido ${w}` : `Ha sido ${w}`), h('p', {}, sum));
    this.say(`${x.caught ? `¡Habéis acertado! Ha sido ${w}.` : `Ha sido ${w}, y se va de rositas.`} ${sum}`, saca(x.caught ? 'devuelve' : 'yate'));
    this.short(x.caught ? `Han pillado a ${w}.` : `${w} se queda el dinero.`);
    if (x.caught) this.map.shake(x.seat, this.dur(700));
    x.paid.forEach((k, i) => {
      if (k > 0) void this.map.coins(x.caught ? this.chipAt(x.seat) : [960, 540], this.chipAt(i), 3, this.dur(800));
      if (i === x.seat) this.news[i] = x.caught ? `Te han pillado con el dinero del aeropuerto. Pagas ${pesetas(-k)}.` : `Nadie te ha pillado: te quedas ${pesetas(k)}.`;
      else if (x.picks[i] >= 0) this.news[i] = x.caught ? `Habéis pillado a ${w}: cobras ${pesetas(k)}.` : `El dinero del aeropuerto lo tenía ${w}.${hit.includes(i) ? ' Tú habías acertado.' : ''}`;
    });
    await this.beat(900);
    this.cash = [...x.c];
    this.renderChips();
    await this.beat(3300);
    this.showBox();
  }

  /** El cuñado: firma, dado y, si sale mal, se cree el dueño. */
  private async front(x: Extract<Step, { t: 'front' }>): Promise<void> {
    const [w, t] = [this.name(x.seat), this.town(x.town)];
    if (!x.yes) {
      this.showBox();
      this.say(`${w} no se fía de su cuñado: ${t} sigue a su nombre.`, '', 'jugada');
      await this.beat(1500);
      this.map.mark(null);
      return;
    }
    this.sfx('stamp');
    this.say(`${w} pone ${t} a nombre de su cuñado y se ahorra ${pesetas(x.k)}.`, '', 'jugada');
    this.showBox();
    this.map.amount(`+${ptas(x.k)}`, this.chipAt(x.seat), this.dur(1700), false, true);
    this.cash = [...x.c];
    this.renderChips();
    await this.beat(1300);
    await this.showDice([x.die], true);
    this.sfx(x.kept ? 'nope' : 'bell');
    if (x.kept) {
      this.look.front = x.town;
      void this.map.sync(this.withRoutes());
      this.popBox(pic('cunado'), h('h3', {}, 'El cuñado se cree el dueño'), h('p', {}, `Hasta que acabe la próxima ronda, lo que cobre ${t} es para él.`));
      this.box.classList.add('visita');
    }
    this.say(x.kept ? `Sale un ${x.die}: el cuñado se cree el dueño. Hasta que acabe la próxima ronda, lo que cobre ${t} es para él.` : `Sale un ${x.die}: el cuñado se porta bien y ${t} sigue cobrando para ${w}.`, saca(x.kept ? 'cunadoMalo' : 'cunado'));
    this.short(x.kept ? `${t}, en manos del cuñado.` : 'El cuñado se porta bien.');
    this.news[x.seat] = x.kept ? `Tu cuñado se queda lo que cobre ${t} hasta que acabe la próxima ronda.` : `Te has ahorrado ${pesetas(x.k)} con ${t}. Tu cuñado se porta bien.`;
    await this.beat(x.kept ? 4000 : 2400);
    this.showBox();
    this.map.mark(null);
  }

  /** Ley de Costas: derribo o sobre, que a veces no sirve de nada. */
  private async coast(x: Extract<Step, { t: 'coast' }>): Promise<void> {
    const [w, t] = [this.name(x.seat), this.town(x.town)];
    this.showBox();
    if (x.die) {
      this.sfx('paper');
      this.say(`${w} pasa un sobre de ${pesetas(x.bribe)} para que nadie mida la playa.`, '', 'jugada');
      this.map.amount(`−${ptas(x.bribe)}`, this.chipAt(x.seat), this.dur(1700), true, true);
      this.cash = [...x.c];
      this.renderChips();
      await this.beat(1500);
      await this.showDice([x.die], true);
    }
    if (x.down) await this.drop(x.town);
    else this.sfx('bell');
    this.say(x.down ? `${x.die ? `Sale un ${x.die}: cogen el sobre y derriban igual.` : `${w} derriba una estrella.`} ${t} se queda en ${STAR_NAMES[this.look.stars[x.town]].toLowerCase()}.` : `Sale un ${x.die} y cuela: ${t} no se toca.`, saca(x.down ? 'derribo' : 'costero'));
    this.news[x.seat] = x.down ? `La Ley de Costas ha derribado una estrella de ${t}.${x.die ? ' Y se han quedado el sobre.' : ''}` : `El sobre ha funcionado: ${t} no se toca.`;
    await this.beat(2600);
    this.map.mark(null);
  }

  /** Amnistía fiscal: sale en el periódico quién escondía dinero, y no pasa nada. */
  private async amnesty(x: Extract<Step, { t: 'amnesty' }>): Promise<void> {
    const seats = this.cfg.seats.map((_, i) => i);
    const hid = seats.filter((i) => x.hid[i] > 0).sort((a, b) => x.hid[b] - x.hid[a]);
    const back = seats.filter((i) => x.back[i] > 0);
    const list = lista(hid.map((i) => `${this.name(i)} ${money(x.hid[i])}`));
    const sum = back.length ? `Se devuelven las multas: ${lista(back.map((i) => `${pesetas(x.back[i])} a ${this.name(i)}`))}.` : 'Y no pasa nada: todo perdonado.';
    this.paper('Amnistía fiscal. Edición de madrugada', h('h3', {}, hid.length ? 'Escondían dinero y quedan perdonados' : 'Todo el mundo queda perdonado'), hid.length ? h('p', { class: 'ho-hid' }, `${list} pesetas.`) : '', h('p', { class: 'ho-sum' }, sum));
    this.say(`Amnistía fiscal. ${hid.length ? `Escondían dinero ${lista(hid.map((i) => `${this.name(i)} ${pesetas(x.hid[i])}`))}. ` : ''}${sum}`, saca('amnistia'));
    this.short('Amnistía fiscal: todo perdonado.');
    for (const i of hid) this.news[i] = `Amnistía fiscal: te perdonan ${pesetas(x.hid[i])} que escondiste.`;
    for (const i of back) this.news[i] = `Amnistía fiscal: te devuelven ${pesetas(x.back[i])} de multas.`;
    await this.beat(1500);
    for (const i of back) void this.map.coins([960, 540], this.chipAt(i), 3, this.dur(700));
    this.cash = [...x.c];
    this.renderChips();
    await this.beat(Math.max(3600, (list.length + sum.length) * 45));
    this.showBox();
  }

  /** El periódico cuenta qué pueblo se pone de moda y cuál cae en desgracia hasta la temporada siguiente. */
  private async trends(x: Extract<Step, { t: 'vogue' }>): Promise<void> {
    const line = (t: number, pile: Pila) => saca(pile).replace('{p}', this.town(t));
    const up = x.up < 0 ? '' : line(x.up, 'moda');
    const down = x.down < 0 ? '' : line(x.down, TOWNS[x.down].kind === 'p' ? 'desgraciaMar' : 'desgraciaMonte');
    const item = (t: number, text: string, good: boolean) => h('div', { class: `ho-trend ${good ? 'sube' : 'baja'}` }, h('i', { html: good ? STAR : RAIN }), h('div', {}, h('h3', {}, `${text}.`), h('p', {}, `${this.town(t)}, de ${lista(this.owners(t).map((i) => this.name(i)))}, cobra ${good ? 'el doble' : 'la mitad'}.`)));
    this.paper(`La moda de este ${SKY_NAME[skyOf(this.s)].toLowerCase()}`, up ? item(x.up, up, true) : '', down ? item(x.down, down, false) : '');
    this.say([up && `${up}: cobra el doble.`, down && `${down}: cobra la mitad.`].filter(Boolean).join(' '));
    this.short('Cambia la moda.');
    if (up) for (const i of this.owners(x.up)) this.news[i] = `${up}: tu ${this.town(x.up)} cobra el doble hasta la próxima temporada.`;
    if (down) for (const i of this.owners(x.down)) this.news[i] = `${down}: tu ${this.town(x.down)} cobra la mitad hasta la próxima temporada.`;
    this.look.vogue = { up: x.up, down: x.down };
    await this.map.sync(this.withRoutes());
    await this.beat(Math.max(4200, (up.length + down.length) * 55 + 1500));
    this.showBox();
  }

  /** De noche y de cerca: el hotel con las ventanas encendidas y fuegos artificiales. */
  private async gala(t: number, n: number): Promise<void> {
    const L = this.look;
    const roof = this.map.roof(t, L);
    this.map.mark(t);
    await Promise.all([this.map.nightfall(L, this.dur(520)), this.map.zoom([SITES[t].c[0], SITES[t].c[1] - 70], 1.7, this.dur(700))]);
    const [x, y] = this.map.onScreen(roof);
    for (const [k, [dx, dy]] of [[-230, 0], [210, -60], [0, -110], [-150, -90], [170, 20]].slice(0, n).entries()) {
      if (!this.alive) return;
      this.sfx('zas');
      firework(Math.max(230, Math.min(1690, x + dx)), Math.max(330, y + dy), k);
      await this.beat(520);
    }
    await this.beat(800);
    await Promise.all([this.map.sunrise(this.dur(420)), this.map.zoom(null, 1, this.dur(600))]);
    this.map.mark(null);
  }

  /** El dado de las noches rueda por el mapa: mientras, sin cartel. */
  private async throwNights(x: Extract<Step, { t: 'pay' }>): Promise<void> {
    this.thrown = x;
    this.showBox();
    await this.showDice([x.nights ?? 1], true);
  }

  /**
   * Cae en el pueblo de otro: se hace de noche y sale un cartel grande con de quién es, cuánto se paga y
   * las monedas pasando de uno a otro. Se dice siempre en voz alta, juegue quien juegue (lo pidió Javi).
   * `again`: viene detrás de otro pago (un atasco), y va más deprisa.
   */
  private async pay(x: Extract<Step, { t: 'pay' }>, again = false): Promise<void> {
    const L = this.look;
    const n = x.nights ?? 0;
    const each = x.each ?? 0;
    const early = this.thrown === x;
    if (x.rolled && !early) await this.throwNights(x);
    if (!this.alive) return;
    this.map.mark(x.town);
    // Las noches caras se ven de cerca antes del cartel.
    const m = bigness(this.s);
    const near = x.k >= 300 * m && !again && !x.rolled;
    const car = this.map.carAt(x.seat);
    if (near) void this.map.zoom([(car[0] + SITES[x.town].c[0]) / 2, (car[1] + SITES[x.town].c[1]) / 2 - 40], 1.45, this.dur(620));
    await this.map.nightfall(L, this.dur(420));
    if (near) await this.beat(500);
    if (!this.alive) return;
    if (near) void this.map.zoom(null, 1, this.dur(420));
    this.sfx('door');
    const who = this.name(x.seat);
    // Si el cuñado se ha quedado el pueblo, el dueño no ve ni un duro; con la tarjeta opaca paga la empresa.
    const boss = lista(this.owners(x.town).map((i) => this.name(i)));
    const owners = x.kept ? `la caja del cuñado de ${boss}` : boss;
    const payer = x.free ? 'la empresa' : '';
    const poor = x.k < x.due ? `Solo puede pagar ${money(x.k)} de ${pesetas(x.due)}.` : '';
    const quip = this.complaint(x);
    // Si ha entrado por una entrada, se dice: es para lo que sirve (Javi no lo veía).
    const door = this.doorIn(x);
    const by = door >= 0 && x.k > 0 && !x.kept;
    const purse = this.payCard(x, owners, poor || (quip ? `«${quip}»` : ''), door);
    const stay = n === 1 ? 'una noche' : `${n} noches a ${pesetas(each)}`;
    const told = payer ? `Sale un ${n}: ${who} se queda ${stay}, y la empresa paga ${pesetas(x.k)} a ${owners}.` : early ? `${who} paga ${pesetas(x.k)} a ${owners} por ${n === 1 ? 'una noche' : `${n} noches`}.` : x.rolled ? `Sale un ${n}: ${who} se queda ${stay} y paga ${pesetas(x.k)} a ${owners}.` : n ? `${who} se queda ${stay} en ${this.town(x.town)}, que es de ${boss}, y paga ${pesetas(x.k)}${x.kept ? ` a ${owners}` : ''}.` : `${who} cae en ${this.town(x.town)}, que es de ${boss}, y paga ${pesetas(x.k)}.`;
    this.say(`${told}${by ? ` ${boss} ${x.to.length > 1 ? 'cobran' : 'cobra'} gracias a su entrada.` : ''}${poor ? ` ${poor}` : ''}`, quip);
    this.short(`${payer ? 'La empresa' : who} paga ${pesetas(x.k)} a ${owners}.`);
    this.news[x.seat] = n ? `${n === 1 ? 'Una noche' : `${n} noches`} en ${this.town(x.town)}, de ${boss}, a ${money(each)}: ${payer ? 'paga la empresa' : 'pagas'} ${pesetas(x.k)}.` : `Has caído en ${this.town(x.town)}, de ${boss}: pagas ${pesetas(x.k)}.`;
    for (const [i, k] of x.to) if (k > 0) this.news[i] = `${who} se queda ${n > 1 ? `${n} noches` : 'una noche'} en tu ${this.town(x.town)}: cobras ${pesetas(k)}${by ? ' gracias a tu entrada' : ''}.`;
    if (x.kept) for (const i of this.owners(x.town)) this.news[i] = `${who} ha pagado ${pesetas(x.k)} en tu ${this.town(x.town)}, y se las queda tu cuñado.`;
    await this.beat(again ? 300 : 700);
    if (x.k > 0) {
      this.sfx('cascade');
      if (!payer) this.map.amount(`−${ptas(x.k)}`, this.chipAt(x.seat), this.dur(2000), true, true);
      for (const [i, k] of x.to) if (k > 0) this.map.amount(`+${ptas(k)}`, this.chipAt(i), this.dur(2000), false, true);
      await purse(x.k >= 300 * m ? 7 : x.k >= 100 * m ? 5 : 3, this.dur(900));
    }
    this.cash = [...x.c];
    this.renderChips();
    await this.beat(again ? 1100 : quip || poor ? 2600 : 1900);
    this.showBox();
    await this.critique(x);
    await this.map.sunrise(this.dur(420));
    this.map.mark(null);
  }

  private face(i: number, what: string): HTMLElement {
    return h('div', { class: 'ho-face' }, h('i', { html: tokenSvg(this.seat(i).identity, 130) }), h('b', {}, this.name(i)), h('span', {}, what));
  }
  /** El cuñado, en el sitio de quien cobra. */
  private inLaw(): HTMLElement {
    return h('div', { class: 'ho-face' }, h('i', {}, pic('cunado')), h('b', {}, 'El cuñado'), h('span', {}, 'se lo queda'));
  }
  /** ¿Se lo ha quedado un cuñado, esta ronda? */
  private kept(t: number): boolean {
    const f = this.s.dirty?.front;
    return f?.town === t && this.round <= f.until;
  }
  /** El cartel grande, con el marco del color del dueño y sin tapar el pueblo: arriba si está abajo, y abajo si está arriba. */
  private payStyle(t: number, owner: number, y = SITES[t].c[1]): void {
    this.box.classList.add('pago');
    this.box.classList.toggle('alto', y >= 520);
    this.box.style.setProperty('--c', IDENTITIES[this.seat(owner).identity].color);
  }
  /** Los dueños de un pueblo: uno, o dos si van a medias. */
  private owners(t: number): number[] {
    return [this.look.owner[t], this.look.half[t]].filter((i) => i >= 0);
  }

  /** Ha caído en el pueblo de otro: de quién es y a cuánto la noche. El dado dirá cuántas se queda. */
  private async arrive(x: Extract<Step, { t: 'arrive' }>): Promise<void> {
    this.map.mark(x.town);
    const [cx, cy] = this.map.carAt(x.seat);
    // Los pueblos caros se ven de cerca antes del cartel.
    if (x.door === undefined && bill({ ...this.s, round: this.round, sky: this.sky }, x.town) >= 300 * bigness(this.s)) {
      await this.map.zoom([(cx + SITES[x.town].c[0]) / 2, (cy + SITES[x.town].c[1]) / 2 - 40], 1.45, this.dur(620));
      await this.beat(400);
      if (!this.alive) return;
      void this.map.zoom(null, 1, this.dur(420));
    }
    if (x.door !== undefined) {
      // Por una entrada: primero se ve la alfombra, que es por donde se cuela.
      this.map.knock(x.door);
      this.sfx('whistle');
      await this.beat(700);
      if (!this.alive) return;
    }
    this.sfx('door');
    this.arriveBox(x.seat, x.town, x.k, true, x.door);
    const owners = lista(this.owners(x.town).map((i) => this.name(i)));
    this.say(x.door === undefined ? `${this.name(x.seat)} cae en ${this.town(x.town)}, que es de ${owners}. La noche cuesta ${pesetas(x.k)}.` : `${this.name(x.seat)} pisa la entrada de ${this.town(x.town)} que ${owners} ${this.owners(x.town).length > 1 ? 'tienen' : 'tiene'} en ${placeOf(x.door)}: duerme allí y paga. La noche cuesta ${pesetas(x.k)}.`);
    this.short(x.door === undefined ? `${this.name(x.seat)} duerme en ${this.town(x.town)}.` : `${this.name(x.seat)} pisa una entrada de ${this.town(x.town)}.`);
    this.news[x.seat] = `${x.door === undefined ? 'Has caído' : `Por la entrada de ${placeOf(x.door)}, duermes`} en ${this.town(x.town)}, de ${owners}, a ${pesetas(x.k)} la noche.`;
    await this.beat(1300);
  }
  private arriveBox(seat: number, t: number, k = night(this.s, t), pop = false, door = -1): void {
    const own = this.owners(t);
    const kids = [
      h('h3', {}, `${this.town(t)} es de ${lista(own.map((i) => this.name(i)))}`),
      // Si se lo ha quedado el cuñado, cobra él: no se dice que cobre el dueño.
      this.kept(t) ? '' : this.doorNote(door, own.length > 1),
      h('div', { class: `ho-from-to${own.length > 1 ? ' dos' : ''}` }, this.face(seat, 'duerme aquí'), h('div', { class: 'ho-lane noches' }, h('em', {}, 'Cada noche'), h('strong', {}, money(k)), h('span', {}, 'pesetas')), h('div', { class: 'ho-owners' }, ...(this.kept(t) ? [this.inLaw()] : own.map((i) => this.face(i, own.length > 1 ? 'a medias' : 'cobra'))))),
      // Con dos socios y entrada el cartel ya es alto, y el letrero dice lo del dado.
      door >= 0 && own.length > 1 ? '' : h('p', { class: 'ho-foot' }, 'El dado dice cuántas noches se queda.'),
    ];
    if (pop) this.popBox(...kids);
    else this.showBox(...kids);
    this.payStyle(t, own[0]);
  }

  /** La casilla de la entrada por la que ha dormido quien paga (-1: ha caído en el pueblo mismo, o es un puente). */
  private doorIn(x: Extract<Step, { t: 'pay' }>): number {
    const at = x.rolled ? this.through(x.seat) : -1;
    return at >= 0 && this.look.gates?.[at] === x.town ? at : -1;
  }
  /** «Cobra por su entrada en la feria», con el color del dueño: así se ve para qué sirve. */
  private doorNote(door: number, two = false): HTMLElement | string {
    return door >= 0 ? h('p', { class: 'ho-por' }, h('span', {}, `${two ? 'Cobran' : 'Cobra'} por su entrada en ${placeOf(door)}`)) : '';
  }

  /** El cartel del pago. Devuelve cómo hacer volar las monedas de quien paga a quien cobra. */
  private payCard(x: Extract<Step, { t: 'pay' }>, owners: string, foot: string, door = -1): (n: number, ms: number) => Promise<void> {
    const lane = h('div', { class: `ho-lane${x.nights ? ' noches' : ''}` }, x.nights ? h('em', {}, `${x.nights === 1 ? '1 noche' : `${x.nights} noches`} a ${money(x.each ?? 0)}`) : '', h('strong', { class: x.k >= 10000 ? 'largo' : '' }, money(x.k)), h('span', {}, 'pesetas'), h('i', { class: 'ho-arrow' }));
    this.popBox(
      h('h3', {}, x.kept ? `${this.town(x.town)}, del cuñado` : `${this.town(x.town)} es de ${owners}`),
      x.kept ? '' : this.doorNote(door, x.to.length > 1),
      h('div', { class: `ho-from-to${x.to.length > 1 ? ' dos' : ''}` }, this.face(x.seat, x.free ? 'paga la empresa' : 'paga'), lane, h('div', { class: 'ho-owners' }, ...x.to.map(([i, k]) => this.face(i, x.to.length > 1 ? `cobra ${money(k)}` : 'cobra')), ...(x.kept ? [this.inLaw()] : []))),
      // Con dos socios el cartel ya es alto: la frase solo se dice.
      foot && x.to.length < 2 ? h('p', { class: 'ho-foot' }, foot) : '',
    );
    this.payStyle(x.town, x.to[0]?.[0] ?? this.look.owner[x.town]);
    return async (n, ms) => {
      if (ms <= 0) return;
      const wide = lane.offsetWidth;
      await Promise.all(
        Array.from({ length: n }, (_, k) => {
          const el = h('img', { class: 'ho-coin', src: COIN, alt: '' });
          lane.append(el);
          const at = (t: number) => `translate(${Math.round(-90 + (wide + 180) * t)}px, ${Math.round(-40 * t * (1 - t))}px) rotate(${Math.round(t * 260 + k * 40)}deg)`;
          const done = () => el.remove();
          return el.animate([0, 0.25, 0.5, 0.75, 1].map((t) => ({ transform: at(t), opacity: t === 1 ? 0.2 : 1 })), { duration: ms, delay: k * 80, easing: 'ease-in-out', fill: 'both' }).finished.then(done, done);
        }),
      );
    };
  }

  /** Lo que ha cambiado la cuenta por el inspector, y por qué: así se ve que cuenta. */
  private async critique(x: Extract<Step, { t: 'pay' }>): Promise<void> {
    const v = x.verdict;
    if (!v || !this.alive || x.plain === undefined) return;
    const diff = r10(v.pct > 0 ? x.k - x.plain : x.plain - x.due);
    if (diff <= 0) return;
    const more = v.pct > 0 ? 'más' : 'menos';
    this.news[v.by] = `Por tu inspección de ${this.town(x.town)}, ${this.name(x.seat)} ha pagado ${pesetas(diff)} ${more}.`;
    this.say(`Por la inspección de ${this.name(v.by)}, ${pesetas(diff)} ${more}: ${lower(STAYS[v.stay].text)}.`, '', 'jugada');
    await this.beat(2000);
  }

  /**
   * Ya han confirmado todos: se dice y se ven los sobres cerrados un momento. Las cifras salen después,
   * todas a la vez; si se abren de una en una, parece que alguien sigue sin confirmar (lo pidió Javi).
   */
  private async allIn(title: HTMLElement, plays: (i: number) => string | null): Promise<void> {
    this.showBox(title, h('p', {}, 'Ya estáis todos.'), this.envelopes((i) => plays(i) ?? 'Listo'));
    this.short('Ya estáis todos. Se abren los sobres.');
    await this.beat(1100);
    this.sfx('paper');
  }

  // ---------- Préstamos ----------

  /** Quién pide, cuánto, a quién y con qué condiciones: se queda mientras el otro decide. */
  private pleaBox(from: number, to: number, k: number, town: number, foot: string, pop = false, signed = false): void {
    const kids = [
      h('h3', {}, signed ? `${this.name(to)} le hace un préstamo a ${this.name(from)}` : `${this.name(from)} le pide un préstamo a ${this.name(to)}`),
      h('div', { class: 'ho-from-to' }, this.face(from, signed ? 'recibe' : 'pide'), h('div', { class: 'ho-lane noches' }, h('em', {}, `De aval, ${this.town(town)}`), h('strong', {}, money(k)), h('span', {}, 'pesetas')), this.face(to, 'presta')),
      h('p', { class: 'ho-foot' }, foot),
    ];
    if (pop) this.popBox(...kids);
    else this.showBox(...kids);
    this.payStyle(town, to);
  }
  /** «Cinco plazos de 500 pesetas». */
  private terms(k: number, pct: number): string {
    return `${TERMS === 5 ? 'Cinco' : TERMS} plazos de ${pesetas(quota(k, pct))}`;
  }
  /** Qué ha dejado de aval: «Cuenca, con 2 estrellas». */
  private pawnText(t: number, L = this.look): string {
    return `${this.town(t)}${L.stars[t] ? `, con ${L.stars[t] === 1 ? 'una estrella' : `${L.stars[t]} estrellas`}` : ''}`;
  }
  /** El del maletín, cuando a alguien no le llega. */
  private shortBox(due: number, pop = false): void {
    const s = this.s;
    const kids = [pic('banco'), h('h3', {}, `A ${this.name(s.turn)} no le llega`), h('p', {}, `Debe ${pesetas(due)} y lleva ${money(s.cash[s.turn])}. El banco le ofrece un préstamo o comprarle cosas a mitad de precio.`)];
    if (pop) this.popBox(...kids);
    else this.showBox(...kids);
    this.box.classList.add('visita');
  }
  /** Lo que se debe por las noches, mientras se decide cómo pagarlo. */
  private due(): number {
    const s = this.s;
    return s.bank?.short ? night(s, s.town) * s.bank.short.nights : 0;
  }
  private async credit(x: Extract<Step, { t: 'plea' | 'snub' | 'terms' | 'loan' | 'quota' | 'seize' | 'cede' | 'short' }>): Promise<void> {
    const L = this.look;
    const w = this.name(x.seat);
    const show = () => {
      this.cash = [...x.c];
      this.renderChips();
    };
    switch (x.t) {
      case 'plea': {
        const o = this.name(x.to);
        this.sfx('knock');
        this.map.mark(x.town);
        this.pleaBox(x.seat, x.to, x.k, x.town, `Se devuelve en ${TERMS === 5 ? 'cinco' : TERMS} turnos. ${this.town(x.town)} vale ${money(invested(this.s, x.town))}.`, true);
        this.say(`${w} le pide ${pesetas(x.k)} a ${o}. De aval, ${this.pawnText(x.town)}.`, saca('pide'));
        this.short(`${w} le pide dinero a ${o}.`);
        await this.beat(2600);
        break;
      }
      case 'terms': {
        const o = this.name(x.to);
        const p = this.s.bank?.plea;
        this.sfx('paper');
        if (p) this.pleaBox(x.seat, x.to, x.k, p.town, `Al ${x.pct} %. ${this.terms(x.k, x.pct)}.`, true);
        this.say(`${o} se lo presta al ${x.pct} %: ${lower(this.terms(x.k, x.pct))}.`, x.pct >= 60 ? saca('usura') : x.pct <= 20 ? saca('ganga') : '');
        this.news[x.seat] = `${o} te presta ${pesetas(x.k)} al ${x.pct} %.`;
        await this.beat(2400);
        break;
      }
      case 'snub': {
        const o = this.name(x.to);
        this.sfx('nope');
        this.say(x.pct ? `${w} no firma: al ${x.pct} %, ni hablar.` : `${o} no le presta nada a ${w}.`, saca(x.pct ? 'nofirma' : 'niega'));
        this.news[x.pct ? x.to : x.seat] = x.pct ? `${w} no ha querido tu préstamo al ${x.pct} %.` : `${o} no te presta nada. Prueba con el banco.`;
        await this.beat(1700);
        this.showBox();
        this.map.mark(null);
        break;
      }
      case 'loan': {
        const o = x.by < 0 ? 'El banco' : this.name(x.by);
        const small = x.print === undefined ? null : SMALL_PRINT[x.print];
        const from: XY = x.by < 0 ? [960, 540] : this.chipAt(x.by);
        L.pawns = [...(L.pawns ?? []), x.town];
        this.map.mark(x.town);
        this.sfx('stamp');
        if (x.by < 0) {
          this.popBox(pic('banco'), h('h3', {}, `El banco le presta ${pesetas(x.k)} a ${w}`), h('p', {}, `${this.terms(x.k, x.pct)}. De aval, ${this.pawnText(x.town)}.`));
          this.box.classList.add('visita');
        } else this.pleaBox(x.seat, x.by, x.k, x.town, `Firmado al ${x.pct} %. ${this.terms(x.k, x.pct)}.`, true, true);
        this.say(`${o} le presta ${pesetas(x.k)} a ${w}: ${lower(this.terms(x.k, x.pct))}. De aval, ${this.pawnText(x.town)}.`, x.by < 0 ? '' : saca('presta'));
        this.short(`${o} le presta ${pesetas(x.k)} a ${w}.`);
        this.news[x.seat] = `${o} te ha prestado ${pesetas(x.k)}.${small?.k ? ` Letra pequeña: ${small.k > 0 ? '+' : '−'}${money(Math.abs(small.k))}.` : ''} El primer plazo, en tu próximo turno.`;
        if (x.by >= 0) this.news[x.by] = `Le has prestado ${pesetas(x.k)} a ${w}. Te pagará ${pesetas(x.each)} en cada turno.`;
        await this.map.coins(from, this.chipAt(x.seat), 5, this.dur(800));
        this.cash = x.c.map((c, i) => c - (i === x.seat && small ? small.k : 0));
        this.renderChips();
        await this.map.sync(this.withRoutes());
        await this.beat(2300);
        if (small && this.alive) {
          await this.wait(Math.min(4000, talking()));
          const k = small.k ? `${small.k > 0 ? 'Le dan' : 'Paga'} ${pesetas(Math.abs(small.k))}.` : '';
          this.sfx('paper');
          this.popBox(pic('banco'), h('p', { class: 'ho-tit' }, 'Letra pequeña'), h('h3', {}, `${small.text}.`), k ? h('p', {}, k) : '');
          this.box.classList.add('visita');
          if (small.k) this.map.amount(`${small.k > 0 ? '+' : '−'}${ptas(Math.abs(small.k))}`, this.chipAt(x.seat), this.dur(1700), small.k < 0, true);
          this.say(`Y en la letra pequeña: ${lower(small.text)}.${k ? ` ${k}` : ''}`);
          show();
          await this.beat(2800);
        }
        this.showBox();
        this.map.mark(null);
        break;
      }
      case 'quota': {
        const o = x.by < 0 ? 'al banco' : `a ${this.name(x.by)}`;
        this.sfx('cascade');
        this.map.amount(`−${ptas(x.k)}`, this.chipAt(x.seat), this.dur(1500), true, true);
        if (x.by >= 0) void this.map.coins(this.chipAt(x.seat), this.chipAt(x.by), 3, this.dur(700));
        this.say(x.left ? `${w} paga ${o} un plazo de ${pesetas(x.k)}. ${x.left === 1 ? 'Le queda uno' : `Le quedan ${x.left}`}.` : `${w} paga ${o} el último plazo. ¡Préstamo devuelto!`, x.left ? aVeces('plazo', 4) : saca('saldado'), x.left ? 'jugada' : true);
        this.news[x.seat] = x.left ? `Has pagado ${o} un plazo de ${pesetas(x.k)}.` : 'Has devuelto el préstamo entero.';
        if (x.by >= 0) this.news[x.by] = `${w} te ha pagado un plazo de ${pesetas(x.k)}.`;
        show();
        if (!x.left) {
          L.pawns = this.lookOf(this.s).pawns;
          void this.map.sync(this.withRoutes());
        }
        await this.beat(1500);
        break;
      }
      case 'seize': {
        const t = this.town(x.town);
        const o = x.by < 0 ? '' : this.name(x.by);
        await this.wait(Math.min(2600, talking()));
        if (!this.alive) return;
        this.map.mark(x.town);
        this.sfx('slam');
        this.popBox(pic('banco'), h('h3', {}, `${w} pierde ${t}`), h('p', {}, `${x.ruin ? 'Se ha arruinado sin devolver el préstamo' : 'No puede pagar el plazo'}, y ${t} era el aval. ${o ? `Se lo queda ${o}` : 'El banco lo saca a subasta'}, y se perdona lo que faltaba.`));
        this.box.classList.add('visita');
        this.say(`${x.ruin ? `${w} no ha devuelto el préstamo` : `${w} no puede pagar el plazo`} y pierde ${this.pawnText(x.town)}. ${o ? `Se lo queda ${o}.` : 'El banco lo saca a subasta.'}`, saca(o ? 'embargoAmigo' : 'embargo'));
        this.short(`${w} pierde ${t}.`);
        this.news[x.seat] = `Has perdido ${t}, que era el aval. Ya no debes nada${x.ruin ? '' : ', pero el banco no te fía más'}.`;
        if (x.by >= 0) this.news[x.by] = `${w} no te ha pagado: te quedas con ${t}.`;
        L.pawns = (L.pawns ?? []).filter((p) => p !== x.town);
        if (x.by >= 0) L.owner[x.town] = x.by;
        show();
        await this.map.sync(this.withRoutes());
        await this.beat(3200);
        this.showBox();
        this.map.mark(null);
        break;
      }
      case 'cede':
        this.sfx('paper');
        this.say(`Lo que ${this.name(x.from)} le debía a ${w} se lo pagará ahora al banco.`, '', 'jugada');
        this.news[x.from] = `${w} se ha arruinado: los plazos que faltan se los pagas al banco.`;
        await this.beat(1800);
        break;
      case 'short': {
        this.showBox();
        await this.showDice([x.nights], true);
        this.sfx('nope');
        this.say(`Sale un ${x.nights}: ${w} se queda ${x.nights === 1 ? 'una noche' : `${x.nights} noches`} y debe ${pesetas(x.due)}. No le llega.`, saca('apuro'));
        await this.beat(1300);
        this.shortBox(x.due, true);
        await this.beat(1500);
        break;
      }
    }
  }

  /** Los sobres se abren todos a la vez, cuando ya no falta nadie. */
  private async openBids(x: Extract<Step, { t: 'bids' }>): Promise<void> {
    const title = h('h3', {}, `Subasta: ${this.town(x.town)}`);
    const out = (i: number) => (x.bids[i] < 0 ? (x.lot?.seat === i ? 'Vende' : x.seized === i ? 'Lo pierde' : 'No juega') : null);
    await this.allIn(title, out);
    this.showBox(title, this.envelopes((i) => out(i) ?? (x.bids[i] > 0 ? ptas(x.bids[i]) : 'Pasa'), x.winner >= 0 ? [x.winner] : []));
    await this.beat(900);
    if (x.winner < 0 && x.seized !== undefined) {
      const built = this.look.stars[x.town] > 0;
      this.look.stars[x.town] = 0;
      this.unsell(x.town);
      this.say(`Nadie puja: ${built ? `el banco derriba lo que había en ${this.town(x.town)} y` : this.town(x.town)} queda en venta.`, '', 'jugada');
      void this.map.sync(this.withRoutes());
    } else if (x.winner < 0) this.say(x.lot ? `Nadie lo quiere: ${this.town(x.town)} sigue siendo de ${this.name(x.lot.seat)}.` : `Nadie puja: ${this.town(x.town)} sigue en venta.`, x.lot ? saca('nadie') : '', 'jugada');
    else {
      if (x.lot) {
        // Decide quien vende, con las pujas a la vista: el recuadro se queda.
        this.sfx('bell');
        this.say(`La mejor puja por ${this.town(x.town)} es de ${this.name(x.winner)}: ${pesetas(x.k)}. ¿Vende ${this.name(x.lot.seat)}?`);
        this.short(`¿Vende ${this.name(x.lot.seat)} por ${pesetas(x.k)}?`);
        this.news[x.winner] = `Tu puja de ${pesetas(x.k)} por ${this.town(x.town)} es la mejor. Falta que ${this.name(x.lot.seat)} quiera vender.`;
        await this.beat(1500);
        return;
      }
      this.sfx('slam');
      this.look.owner[x.town] = x.winner;
      this.say(`${this.name(x.winner)} se lleva ${this.town(x.town)} por ${pesetas(x.k)}.`, saca('martillo'));
      void this.map.sync(this.withRoutes());
    }
    this.cash = [...x.c];
    this.renderChips();
    await this.beat(1600);
    this.showBox();
  }

  /** Las pujas de un pueblo con dueño, mientras decide si vende. */
  private sellBox(): void {
    const b = this.s.best;
    if (!b) return;
    this.showBox(h('h3', {}, `Subasta: ${this.town(this.s.town)}`), h('p', {}, `¿Vende ${this.name(this.s.turn)}? Le costó ${ptas(invested(this.s, this.s.town))}`), this.envelopes((i) => (i === this.s.turn ? 'Decide' : b.bids[i] < 0 ? 'No juega' : b.bids[i] ? ptas(b.bids[i]) : 'Pasa'), [b.seat]));
  }
  /** Quien vende ha dicho que sí o que no. */
  private async sold(x: Extract<Step, { t: 'sold' }>): Promise<void> {
    const [seller, buyer, t] = [this.name(x.seat), this.name(x.to), this.town(x.town)];
    this.map.mark(x.town);
    if (!x.ok) {
      this.sfx('nope');
      this.say(`${seller} no vende: ${t} sigue siendo suyo.`, saca('novende'));
      this.news[x.seat] = `Te quedas con ${t}. No vuelve a subasta hasta la próxima temporada.`;
      this.news[x.to] = `${seller} no ha querido vender ${t} por ${pesetas(x.k)}.`;
      await this.beat(1800);
    } else {
      this.sfx('slam');
      void this.map.coins(this.chipAt(x.to), this.chipAt(x.seat), 5, this.dur(800));
      this.look.owner[x.town] = x.to;
      this.say(`¡Vendido! ${buyer} se lleva ${t} por ${pesetas(x.k)}.`, saca('martillo'));
      this.news[x.seat] = `Has vendido ${t} a ${buyer} por ${pesetas(x.k)}.`;
      this.news[x.to] = `${t} es tuyo por ${pesetas(x.k)}.`;
      void this.map.sync(this.withRoutes());
      this.cash = [...x.c];
      this.renderChips();
      await this.beat(1800);
    }
    this.showBox();
    this.map.mark(null);
  }

  /** Hacienda abre las declaraciones, la lupa va de uno a otro y se para. Los que han mentido salen también. */
  private async taxes(x: Extract<Step, { t: 'tax' }>): Promise<void> {
    const all = this.cfg.seats.map((_, i) => i).filter((i) => x.said[i] >= 0);
    const liars = all.filter((i) => x.said[i] < x.real[i]);
    const title = h('h3', {}, 'Hacienda');
    const said = (i: number) => (x.said[i] < 0 ? 'No juega' : x.said[i] ? ptas(x.said[i]) : 'Ni un duro');
    await this.allIn(title, (i) => (x.said[i] < 0 ? 'No juega' : null));
    this.showBox(title, h('p', {}, 'Han declarado'), this.envelopes(said));
    this.say(`Todos pagan el ${TAX} % de lo que han declarado. Y ahora, la inspección.`, '', 'jugada');
    await this.beat(2400);
    // La lupa da una vuelta y se queda en quien toca.
    const round = [...all, ...all].slice(0, all.indexOf(x.who) + all.length + 1).slice(-Math.min(8, all.length + 2));
    for (const i of round) {
      if (!this.alive) return;
      this.sfx('click');
      this.showBox(title, h('p', {}, 'Le toca a…'), this.envelopes(said, [i]));
      await this.beat(230);
    }
    const w = this.name(x.who);
    const free = liars.filter((i) => i !== x.who);
    this.sfx(x.fine ? 'slam' : 'bell');
    this.showBox(title, h('p', {}, 'En pesetas: dicho y real'), this.envelopes((i) => (x.said[i] < 0 ? 'No juega' : liars.includes(i) ? `${money(x.said[i])} de ${money(x.real[i])}` : 'La verdad'), [x.who]));
    this.say(x.fine ? `¡Pillado! ${w} escondía ${pesetas(x.hidden)} y paga ${pesetas(x.fine)} de multa.` : `Hacienda mira a ${w}: todo en regla.`, x.fine ? saca('multa') : saca('honrado'));
    if (x.fine) {
      this.map.shake(x.who, this.dur(700));
      this.map.amount(`−${ptas(x.fine)}`, this.chipAt(x.who), this.dur(1700), true);
    }
    x.paid.forEach((k, i) => {
      if (x.said[i] >= 0) this.news[i] = i === x.who && x.fine ? `Hacienda te ha pillado: ${pesetas(k)} entre impuesto y multa.` : `Has pagado ${pesetas(k)} a Hacienda${liars.includes(i) ? ' y has colado lo que escondías' : ''}.`;
    });
    this.cash = [...x.c];
    this.renderChips();
    await this.beat(3000);
    if (free.length && this.alive) {
      this.say(`${lista(free.map((i) => this.name(i)))} ${free.length > 1 ? 'han' : 'ha'} mentido y se ${free.length > 1 ? 'van' : 'va'} de rositas.`, aVeces('rositas', 2), 'jugada');
      await this.beat(2400);
    }
    this.showBox();
  }

  /** Casilla de la entrada por la que se ha colado (-1: ha caído en el pueblo mismo). */
  private through(i: number): number {
    const at = this.s.pos[i];
    return typeof SQUARES[at] === 'number' ? -1 : at;
  }

  // ---------- Flujo ----------

  resume(): void {
    if (this.alive) void this.flow();
  }

  async flow(): Promise<void> {
    if (this.flowing || this.busy || !this.alive) return;
    this.flowing = true;
    let ok = true;
    try {
      if (this.phones) ok = await this.phones.ensure();
      if (ok && this.s.rev === 0) await this.intro();
    } finally {
      this.flowing = false;
    }
    if (!this.alive) return;
    if (!ok) {
      this.pause();
      return;
    }
    if (this.s.plus && this.s.rev === 0 && !this.dealt) {
      // Lo que tiene cada uno al empezar no es igual: se dice por qué.
      this.dealt = true;
      this.busy = true;
      const k = HEAD_START[this.s.n] ?? 0;
      this.render();
      this.say(`${k ? `Cada uno empieza con ${k === 1 ? 'un pueblo' : 'dos pueblos'}. ` : ''}Quien tira más tarde empieza con ${pesetas(lateOf(this.s))} más por puesto.`);
      await this.map.sync(this.lookOf(this.s));
      await this.beat(3400);
      this.busy = false;
      if (!this.alive) return;
    }
    if (this.s.lessons) {
      // Lo que toca explicar antes de que alguien decida: con las máquinas también se oye.
      this.busy = true;
      await this.teachPhase();
      this.busy = false;
      if (!this.alive) return;
    }
    this.phones?.hub.publish();
    this.stopPick?.();
    this.stopPick = null;
    this.map.ahead.show(-1);
    // En la corta se sigue hasta el final: queda poco, y los inspectores también juegan.
    if (this.s.rise && this.s.phase !== 'over') {
      // Si ya solo quedan máquinas en pie, no hay que esperar a que se arruinen entre ellas.
      const people = this.cfg.seats.map((_, i) => i).filter((i) => !this.isMachine(i));
      if (people.length && people.every((i) => isOut(this.s, i))) {
        this.wantStop = true;
        this.say('Ya solo quedan máquinas: se cuenta lo que tienen.');
        this.busy = true;
        await this.beat(2600);
        this.busy = false;
        if (!this.alive) return;
      }
      if (this.wantStop) this.commit(stop(this.s));
    }
    const s = this.s;
    this.render();
    this.map.mark(s.phase === 'buy' || s.phase === 'auction' || s.phase === 'partner' || s.phase === 'nights' || s.phase === 'sell' || s.phase === 'short' ? s.town : (s.bank?.plea?.town ?? this.deal()?.town ?? null));
    if (s.phase === 'over') {
      void this.end();
      return;
    }
    if (s.phase === 'auction' || s.phase === 'event') {
      this.together();
      return;
    }
    if (s.phase === 'inspect' || s.phase === 'bribe') {
      this.stayBox();
      this.map.mark(s.visit?.town ?? null);
    } else if (s.phase === 'nights') this.arriveBox(s.turn, s.town, undefined, false, this.through(s.turn));
    else if (s.phase === 'sell') this.sellBox();
    else if (s.phase === 'short') this.shortBox(this.due());
    else if (s.bank?.plea && (s.phase === 'credit' || s.phase === 'terms')) {
      const { from, to, k, town, pct } = s.bank.plea;
      this.pleaBox(from, to, k, town, pct ? `Al ${pct} %. ${this.terms(k, pct)}.` : `Se devuelve en ${TERMS === 5 ? 'cinco' : TERMS} turnos. ${this.town(town)} vale ${money(invested(s, town))}.`);
    }
    else this.showBox();
    if (s.phase === 'turn' && s.round !== this.lastRound) {
      // Al empezar cada ronda, un vistazo a la clasificación (si se relata la partida).
      this.lastRound = s.round;
      const c = alive(s).length === s.n ? this.tabla(this.cfg.seats.map((_, i) => worth(s, i))) : null;
      if (c) this.cuenta([c]);
    }
    const seat = pending(s)[0];
    if (seat === undefined) return;
    if (this.isMachine(seat)) {
      this.standardActions([]);
      if (s.phase === 'turn') this.say(`Le toca a ${this.name(seat)}.`, '', false);
      else if (s.phase === 'trade' && s.offer) this.say(this.offerText(s.offer), '', false);
      this.machine(seat);
      return;
    }
    this.turnTick();
    this.humanTurn();
  }

  machine(seat: number, delay = this.thinkTime()): void {
    const rev = this.s.rev;
    this.later(delay, () => {
      if (this.busy || this.s.rev !== rev || !pending(this.s).includes(seat) || !this.isMachine(seat)) return;
      void this.perform(seat, decide(this.s, seat, this.seat(seat).level ?? 'tertulia', Math.random));
    });
  }

  /** Subastas y sucesos: juegan todos a la vez. */
  together(): void {
    const s = this.s;
    this.waitingBox();
    const race = s.event?.kind === 'maleta';
    for (const i of pending(s))
      if (this.isMachine(i)) this.machine(i, race ? 1100 + Math.random() * (this.seat(i).level === 'maestro' ? 1500 : 3200) : 500 + Math.random() * 1500);
    const people = pending(s).filter((i) => !this.isMachine(i));
    this.standardActions(race && !this.phones ? people.map((i) => ({ label: this.name(i), key: `m${i}`, onClick: () => void this.perform(i, { t: 'grab' }) })) : [], race && !this.phones && people.length ? `m${people[0]}` : undefined);
    if (!people.length) return;
    if (this.phones) {
      const text = s.phase === 'auction' ? (s.lot ? 'Pujad en vuestro móvil.' : `${this.lost() >= 0 ? `El banco subasta ${this.town(s.town)}` : `${this.town(s.town)} sale a subasta`}. Pujad en vuestro móvil.`) : s.event?.kind === 'hacienda' ? 'Declarad en vuestro móvil.' : s.event?.kind === 'maleta' ? '¡Corred, que la maleta es del primero!' : s.event?.kind === 'boda' ? 'Hoteleros, poned precio en vuestro móvil.' : s.event?.kind === 'culpa' ? 'Señalad en vuestro móvil.' : s.event?.kind === 'reto' ? 'Hacedlo todos y luego votad al mejor en el móvil.' : s.event?.kind === 'aeropuerto' ? 'Mirad el móvil y votad quién se lo ha quedado.' : this.deal() ? `${this.name(people[0])} decide en su móvil.` : 'Elegid destino en vuestro móvil.';
      const mark = `${s.rev}`;
      this.say(text, '', mark !== this.asked && s.phase === 'auction' ? 'jugada' : false);
      this.asked = mark;
      return;
    }
    if (!race) void this.askInTurn();
  }

  /** Sin móviles: la tele va preguntando a cada persona por su sobre. */
  private async askInTurn(): Promise<void> {
    if (this.asking) return;
    this.asking = true;
    const rev = this.s.rev;
    let quit = false;
    try {
      for (;;) {
        const s = this.s;
        const i = pending(s).find((k) => !this.isMachine(k));
        if (i === undefined || s.rev !== rev || !this.alive) break;
        const name = this.name(i);
        if (s.event?.kind === 'reto' && this.dared !== rev) {
          // Con el mando no hay prisa: se vota cuando todos lo han hecho.
          this.dared = rev;
          await this.app.notice(this.question(), 'Hacedlo todos, por turnos o a la vez. Cuando acabéis, id pasando el mando para votar al mejor.', 'Ya está, a votar');
          if (!this.alive || this.s.rev !== rev) break;
        }
        let a: Act | null = null;
        if (s.phase === 'auction') {
          const k = await this.askAmount(`${name}, ¿cuánto das por ${this.town(s.town)}?`, `${s.lot ? `Vende ${this.name(s.lot.seat)} y sale desde ${pesetas(s.lot.min)}.` : this.lost() >= 0 ? `Lo subasta el banco y vale ${pesetas(invested(s, s.town))}.` : `La parcela vale ${pesetas(TOWNS[s.town].price)}.`} Tienes ${money(s.cash[i])}. Los demás no miréis.`, { min: s.lot?.min ?? 0, max: tens(s, i), start: s.lot?.min ?? Math.min(Math.floor(s.cash[i] / 20) * 10, Math.round(invested(s, s.town) * 0.07) * 10), ok: 'Cerrar el sobre', ...(s.lot ? { zero: 'Paso' } : {}), label: (v) => (v ? ptas(v) : 'Paso') });
          if (k !== null) a = { t: 'bid', k };
        } else if (s.event?.kind === 'boda') {
          const k = await this.askAmount(`${name}, ¿por cuánto haces el banquete?`, 'Se lo lleva el más barato. Los demás no miréis.', { min: WEDDING_MIN * scale(s), max: WEDDING_MAX * scale(s), start: 200 * scale(s), ok: 'Cerrar el sobre', label: ptas });
          if (k !== null) a = { t: 'price', k };
        } else if (s.event?.kind === 'hacienda') {
          const k = await this.askAmount(`${name}, ¿cuánto dinero declaras?`, `Llevas ${pesetas(s.cash[i])} y pagas el ${TAX} % de lo que digas. Si mientes y te toca, el doble de lo escondido. Los demás no miréis.`, { min: 0, max: tens(s, i), start: tens(s, i), ok: 'Firmar la declaración', label: (v) => (v ? ptas(v) : 'Ni un duro') });
          if (k !== null) a = { t: 'declare', k };
        } else if (s.event?.kind === 'puente') {
          const t = await this.app.choose<number>(`${name}, ¿adónde vas de puente?`, s.event.options.map((t) => ({ value: t, label: this.town(t), sub: this.nightNote(t, i) })), { text: 'Los demás no miréis.' });
          if (t !== null) a = { t: 'pick', town: t };
        } else if (this.deal()) {
          const d = this.deal()!;
          const yes = await this.app.choose<boolean>(`${name}: ${lower(d.ask)}`, [{ value: true, label: d.yes }, { value: false, label: d.no }], { text: d.you });
          if (yes !== null) a = { t: 'deal', yes };
        } else if (s.event?.kind === 'culpa' || s.event?.kind === 'reto' || s.event?.kind === 'aeropuerto') {
          // El aeropuerto enseña un secreto nada más abrirse: antes, un aviso para que los demás no miren.
          if (s.event.kind === 'aeropuerto' && (await this.app.choose<boolean>(`${name}, coge el mando`, [{ value: true, label: 'Ya no mira nadie' }], { text: 'Los demás, no miréis la tele. Ahora sabrás si el dinero lo tienes tú.' })) === null) {
            quit = true;
            break;
          }
          if (!this.alive || this.s.rev !== s.rev) break;
          const mine = s.dirty?.pot?.seat === i;
          const who = await this.app.choose<number>(s.event.kind === 'aeropuerto' ? `${name}, ¿quién se lo ha quedado?` : s.event.kind === 'culpa' ? `${name}: ${lower(this.question())}` : `${name}, ¿quién lo ha hecho mejor?`, s.event.options.filter((j) => j !== i).map((j) => ({ value: j, label: this.name(j), icon: tokenSvg(this.seat(j).identity, 64) })), { text: s.event.kind === 'aeropuerto' ? `Los demás no miréis. ${mine ? `Has sido tú: tienes ${pesetas(s.dirty!.pot!.k)}. Señala a otro y disimula.` : 'Tú no has sido. Señala a quien te parezca sospechoso.'}` : s.event.kind === 'culpa' ? 'Los demás no miréis.' : this.question() });
          if (who !== null) a = { t: 'vote', who };
        }
        if (!a) {
          quit = true;
          break;
        }
        await this.perform(i, a);
      }
    } finally {
      this.asking = false;
    }
    if (quit && this.alive) void this.pauseAsk();
  }

  nightNote(t: number, i: number): string {
    const s = this.s;
    return s.owner[t] < 0 ? 'en venta' : holds(s, t, i) ? 'tuyo' : `${this.name(s.owner[t])}, noche ${ptas(night(s, t))}`;
  }

  /** Diálogo con flechas para poner una cantidad. */
  askAmount(title: string, text: string, o: { min: number; max: number; start: number; ok: string; back?: boolean; /** Otro botón que contesta cero. */ zero?: string; /** Lo que suman los botones, si no va según la cantidad. */ step?: [number, number]; label: (v: number) => string }): Promise<number | null> {
    let v = Math.max(o.min, Math.min(o.max, o.start));
    const [small, big] = o.step ?? strides(o.min, o.max);
    return this.app.dialog<number>((close) => {
      const out = h('output', { class: 'ho-count', 'aria-live': 'polite' }, o.label(v));
      const add = (d: number) => {
        v = Math.max(o.min, Math.min(o.max, v + d));
        setText(out, o.label(v));
        this.sfx('click');
      };
      const b = (d: number) => h('button', { type: 'button', class: 'btn sec', 'aria-label': `${d > 0 ? 'Sumar' : 'Quitar'} ${Math.abs(d)}`, onclick: () => add(d) }, `${d > 0 ? '+' : '−'}${Math.abs(d)}`);
      return h(
        'div',
        { class: 'ho-ask' },
        h('h2', {}, title),
        h('p', {}, text),
        h('div', { class: 'ho-steps' }, b(-big), b(-small), out, b(small), b(big)),
        h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn big', 'data-autofocus': true, onclick: () => close(v) }, o.ok), o.zero ? h('button', { type: 'button', class: 'btn sec', onclick: () => close(0) }, o.zero) : '', o.back ? h('button', { type: 'button', class: 'btn sec', onclick: () => close(null) }, 'Volver') : ''),
      );
    });
  }

  offerText(o: Offer): string {
    const s = this.s;
    const list = (t: number | null, k: number) => [t !== null ? `${this.town(t)}${starsText(s.stars[t])}` : '', k > 0 ? `${money(k)} pesetas` : ''].filter(Boolean).join(' y ');
    const gives = list(o.give, o.cash);
    const wants = list(o.get, -o.cash);
    return `${this.name(o.from)} ofrece a ${this.name(o.to)} ${gives || 'las gracias'} por ${wants || 'nada'}.`;
  }

  /** Turno de una persona: en el móvil o con los botones del cartel. */
  humanTurn(focus?: string): void {
    const s = this.s;
    const i = pending(s)[0];
    const who = this.name(i);
    const p = !!this.phones;
    const t = s.town;
    const go = (a: Act) => () => void this.perform(i, a);
    let text = '';
    let btns: PanelButton[] = [];
    let voice: Voz = false;
    switch (s.phase) {
      case 'turn': {
        if (p) this.callTurn(i, `${s.round}`);
        btns = [{ label: 'Tirar', key: 'tirar', primary: true, onClick: go({ t: 'roll' }) }];
        if (s.plus && !isOut(s, i)) {
          btns = [{ label: '2 dados', key: 'tirar', primary: true, onClick: go({ t: 'roll', n: 2 }) }, { label: '1 dado', key: 'uno', onClick: go({ t: 'roll', n: 1 }) }];
          this.map.ahead.show(s.pos[i]);
        }
        if (isOut(s, i)) {
          text = p ? `Turno del inspector ${who}.` : `Inspector ${who}, tira a ver qué hotel te toca.`;
          focus ??= 'tirar';
          break;
        }
        if (!s.done && buildable(s, i).length) btns.push({ label: 'Obra', key: 'obra', onClick: () => this.pickBuild(i) });
        const trade = !s.done && !s.offered && this.canTrade(i);
        const sale = sellable(s, i).length > 0;
        const deals = this.deals(i, trade, sale);
        // Seis botones taparían Marbella: si se puede hacer más de una cosa, van juntas.
        if (deals.length > 1) btns.push({ label: 'Negocios', key: 'trato', onClick: () => void this.askDeal(i, deals) });
        else if (deals.length) btns.push({ label: deals[0].short, key: 'trato', onClick: deals[0].on });
        text = p ? `Turno de ${who}.` : s.plus ? `${who}, ¿dos dados, o uno y a los amarillos?` : btns.length > 1 ? `${who}, tira o haz antes una obra o un trato.` : `${who}, tira los dados.`;
        focus ??= 'tirar';
        break;
      }
      case 'buy':
        text = `${who}, ¿compras ${this.town(t)}${s.gates ? `, ${RANKS[TOWNS[t].rank].toLowerCase()},` : ''} por ${pesetas(TOWNS[t].price)}?${this.routeNote(i, t) ? ` ${this.routeNote(i, t)}.` : ''}`;
        btns = [{ label: 'Comprar', key: 'si', primary: true, onClick: go({ t: 'buy', yes: true }) }, { label: 'A subasta', key: 'no', onClick: go({ t: 'buy', yes: false }) }];
        focus ??= 'si';
        break;
      case 'home':
        text = p ? `${who} está en su casa de ${this.town(t)}: puede hacer una obra.` : `${who}, estás en tu ${STAR_NAMES[s.stars[t]].toLowerCase()} de ${this.town(t)}. ¿Otra estrella ${!canBuild(s, i, t) ? `con becarios, por ${pesetas(cheapShare(s, t))}` : `por ${pesetas(buildShare(s, t))}${canBuild(s, i, t, true) ? `, o ${cheapShare(s, t)} con becarios` : ''}`}?`;
        btns = [...(canBuild(s, i, t) ? [{ label: s.raw ? 'Obra' : 'Hacer obra', key: 'si', primary: true, onClick: go({ t: 'home', yes: true }) }] : []), ...(canBuild(s, i, t, true) ? [{ label: 'Becarios', key: 'beca', onClick: go({ t: 'home', yes: true, cheap: true }) }] : []), { label: 'Descansar', key: 'no', onClick: go({ t: 'home', yes: false }) }];
        focus ??= canBuild(s, i, t) ? 'si' : 'beca';
        break;
      case 'bus':
        text = `${who}, ¿adónde te lleva el autobús?`;
        break;
      case 'inspect': {
        const v = s.visit;
        text = p ? `${who} decide qué hace con ${this.town(v?.town ?? 0)}.` : `${who}, ¿qué haces con ${this.town(v?.town ?? 0)}?`;
        if (v) btns = rulings(s).map((w): PanelButton => ({ label: w === 'cierra' ? 'Cerrar' : w === 'sube' ? 'Subir' : 'Bajar', key: w, primary: w === (STAYS[v.stay].good ? 'sube' : 'baja'), onClick: go({ t: 'rule', what: w }) }));
        focus ??= v && STAYS[v.stay].good ? 'sube' : 'baja';
        break;
      }
      case 'bribe': {
        const v = s.visit;
        const w = this.name(s.turn);
        text = p ? `${who} se lo piensa: ¿le ofrece algo a ${w}?` : `${who}, ¿le pasas un sobre a ${w} antes de que decida?`;
        if (v) btns = bribes(s).filter((k) => k <= s.cash[i]).map((k): PanelButton => ({ label: k ? money(k) : 'Nada', key: `m${k}`, onClick: go({ t: 'bribe', k }) }));
        focus ??= 'm0';
        break;
      }
      case 'door':
        text = p ? `${who} mira en su móvil si pone una entrada.` : `${who}, ¿pones una entrada? Quien caiga ahí dormirá en tu hotel.`;
        btns = [{ label: 'Ahora no', key: 'no', onClick: go({ t: 'door', at: -1, town: -1 }) }];
        break;
      case 'nights':
        text = p ? `${who} tira el dado de las noches en su móvil.` : `${who}, tira el dado: ¿cuántas noches te quedas?`;
        btns = [{ label: 'Tirar el dado', key: 'tirar', primary: true, onClick: go({ t: 'nights' }) }, ...(canCard(s, i) ? [{ label: 'Tarjeta opaca', key: 'opaca', onClick: () => void this.askCard(i) }] : [])];
        focus ??= 'tirar';
        break;
      case 'sell': {
        const b = s.best;
        text = p ? `${who} decide en su móvil si vende.` : b ? `${who}, ¿vendes por ${pesetas(b.k)}?` : '';
        btns = [{ label: 'Vender', key: 'si', primary: true, onClick: go({ t: 'sell', yes: true }) }, { label: 'No vender', key: 'no', onClick: go({ t: 'sell', yes: false }) }];
        focus ??= 'no';
        break;
      }
      case 'credit': {
        const l = s.bank?.plea;
        if (!l) break;
        text = `${who}, ¿le prestas ${pesetas(l.k)} a ${this.name(l.from)}? Si no te paga, te quedas con ${this.town(l.town)}.`;
        btns = [{ label: 'Prestar', key: 'si', primary: true, onClick: () => void this.askRate(i) }, { label: 'No', key: 'no', onClick: go({ t: 'lend', pct: 0 }) }];
        focus ??= 'si';
        break;
      }
      case 'terms': {
        const l = s.bank?.plea;
        if (!l?.pct) break;
        text = `${who}, ¿firmas con ${this.name(l.to)} al ${l.pct} %? Devuelves ${pesetas(quota(l.k, l.pct) * TERMS)} en total.`;
        btns = [{ label: 'Firmar', key: 'si', primary: true, onClick: go({ t: 'accept', yes: true }) }, { label: 'No firmar', key: 'no', onClick: go({ t: 'accept', yes: false }) }];
        focus ??= l.pct > 50 ? 'no' : 'si';
        break;
      }
      case 'short':
        text = p ? `${who} decide en su móvil cómo paga.` : `${who}, ¿pides un préstamo o vendes a mitad de precio?`;
        btns = [{ label: 'Préstamo', key: 'si', primary: true, onClick: () => void this.askRescue(i) }, { label: 'Vender', key: 'no', onClick: go({ t: 'rescue', k: 0, town: -1 }) }];
        focus ??= 'si';
        break;
      case 'prank':
        text = p ? `${who} le está preparando una broma a ${this.name(s.turn)}.` : `${who}, ¿qué le pones en el coche a ${this.name(s.turn)}?`;
        break;
      case 'trade':
        text = s.offer ? this.offerText(s.offer) : '';
        voice = 'jugada';
        btns = [{ label: 'Hecho', key: 'si', primary: true, onClick: go({ t: 'answer', yes: true }) }, { label: 'Ni hablar', key: 'no', onClick: go({ t: 'answer', yes: false }) }];
        focus ??= 'no';
        break;
      case 'partner':
        text = s.ask ? `${who}, ¿vendes a ${this.name(s.turn)} la mitad de ${this.town(t)} por ${pesetas(halfPrice(s, t))}?` : `${who}, ¿propones comprar la mitad de ${this.town(t)} por ${pesetas(halfPrice(s, t))}?`;
        btns = [{ label: s.ask ? 'A medias' : 'Proponer', key: 'si', primary: true, onClick: go({ t: 'half', yes: true }) }, { label: 'No', key: 'no', onClick: go({ t: 'half', yes: false }) }];
        focus ??= 'si';
        break;
    }
    this.say(text, '', voice);
    if (p) {
      this.standardActions([]);
      return;
    }
    if (s.phase === 'bus') {
      this.standardActions([]);
      this.stopPick = this.map.pick(TOWNS.map((_, k) => ({ town: k, note: s.owner[k] < 0 ? `En venta, ${ptas(TOWNS[k].price)}` : holds(s, k, i) ? 'Tuyo' : `Noche ${ptas(night(s, k))}` })), (k) => {
        this.stopPick?.();
        this.stopPick = null;
        void this.perform(i, { t: 'bus', town: k });
      });
      return;
    }
    if (s.phase === 'door') {
      this.setActions(btns);
      this.pickDoor(i);
      return;
    }
    if (s.phase === 'prank') {
      this.standardActions([]);
      void this.askPrank(i);
      return;
    }
    this.standardActions(btns, focus);
  }

  /** La noche del hotel que se inspecciona si el inspector sube o baja el precio. */
  private ruled(w: Ruling): number {
    const v = this.s.visit;
    return v ? night(this.s, v.town, this.s.stars[v.town], STAYS[v.stay].pct * (w === 'sube' ? 1 : -1)) : 0;
  }

  private async askPrank(i: number): Promise<void> {
    const s = this.s;
    if (this.asking || !s.prank) return;
    this.asking = true;
    const prop = await this.app.choose<number>(`${this.name(i)}, ¿qué le pones en el coche a ${this.name(s.turn)}?`, s.prank.options.map((k) => ({ value: k, label: PROP_ART[k].name.replace(/^una? /, '').replace(/^./, (c) => c.toUpperCase()), icon: `<img src="${propUrl[k]}" alt="" width="72" height="72">` })), { text: 'Está durmiendo y no se entera.' });
    this.asking = false;
    if (!this.alive || this.s.rev !== s.rev) return;
    if (prop === null) void this.pauseAsk();
    else await this.perform(i, { t: 'prank', prop });
  }

  /** Al pasar por la Salida: en qué casilla pone la entrada, sobre el mapa, y de qué pueblo si puede ser de varios. */
  private pickDoor(i: number): void {
    const s = this.s;
    const all = doorsFor(s, i);
    const spots = DOOR_SQUARES.map((at) => ({ at, towns: all.filter((x) => x.at === at).map((x) => x.town) })).filter((x) => x.towns.length);
    const cost = (t: number) => ptas(doorShare(s, t));
    this.stopPick = this.map.pick(spots.map(({ at, towns }) => ({ at, town: towns[0], note: towns.length > 1 ? `${towns.length} pueblos` : `${this.town(towns[0])}, ${cost(towns[0])}` })), (at) => {
      this.stopPick?.();
      this.stopPick = null;
      void this.askDoor(i, at, spots.find((x) => x.at === at)!.towns);
    });
  }
  private async askDoor(i: number, at: number, towns: number[]): Promise<void> {
    const s = this.s;
    const rev = s.rev;
    const town = towns.length === 1 ? towns[0] : await this.app.choose<number>(`¿De qué pueblo es la entrada?`, towns.map((t) => ({ value: t, label: this.town(t), sub: `${ptas(doorShare(s, t))} Noche: ${money(night(s, t))}` })), { text: `Va en ${placeOf(at)}, ${between(at)}.`, cancel: 'Volver' });
    if (!this.alive || this.s.rev !== rev) return;
    if (town === null) return this.humanTurn();
    await this.perform(i, { t: 'door', at, town });
  }

  pickBuild(i: number): void {
    const s = this.s;
    this.say(`${this.name(i)}, ¿en qué pueblo haces la obra?`, '', false);
    this.setActions([{ label: 'Volver', key: 'volver', onClick: () => void this.cancelSelection() }]);
    this.stopPick = this.map.pick(buildable(s, i).map((t) => ({ town: t, note: canBuild(s, i, t) ? `${'★'.repeat(s.stars[t] + 1)} ${ptas(buildShare(s, t))}` : `Becarios ${ptas(cheapShare(s, t))}` })), (t) => {
      this.stopPick?.();
      this.stopPick = null;
      if (s.raw) void this.askCrew(i, t);
      else void this.perform(i, { t: 'build', town: t });
    });
  }

  /** Albañiles o becarios. */
  private async askCrew(i: number, t: number): Promise<void> {
    const s = this.s;
    const rev = s.rev;
    const crew = [...(canBuild(s, i, t) ? [{ value: false, label: 'Albañiles', sub: ptas(buildShare(s, t)) }] : []), ...(canBuild(s, i, t, true) ? [{ value: true, label: 'Becarios', sub: `${ptas(cheapShare(s, t))} Con 1 o 2 en el dado, se cae` }] : [])];
    const cheap = await this.app.choose<boolean>(`¿Quién hace la obra de ${this.town(t)}?`, crew, { cancel: 'Volver' });
    if (!this.alive || this.s.rev !== rev) return;
    if (cheap === null) return this.humanTurn('obra');
    await this.perform(i, { t: 'build', town: t, ...(cheap ? { cheap } : {}) });
  }

  /** Negocios que puede hacer antes de tirar: el soplo, un trato, subastar un pueblo o el concejal. */
  private deals(i: number, trade: boolean, sale: boolean): { short: string; label: string; sub: string; on: () => void }[] {
    const s = this.s;
    const tip = canScoop(s, i) ? s.dirty!.tip!.town : -1;
    return [
      ...(tip >= 0 ? [{ short: 'Soplo', label: `Comprar ${this.town(tip)} por el soplo`, sub: `${ptas(TOWNS[tip].price)} Dicen que harán ${proyecto(tip)}`, on: () => void this.askScoop(i) }] : []),
      ...(sale ? [{ short: 'Subasta', label: 'Subastar un pueblo mío', sub: 'puja quien quiera', on: () => this.pickSale(i) }] : []),
      ...(trade ? [{ short: 'Trato', label: 'Proponer un trato', sub: 'a uno solo', on: () => void this.askTrade(i) }] : []),
      ...(this.canBorrow(i) ? [{ short: 'Préstamo', label: 'Pedir un préstamo', sub: 'con un pueblo de aval', on: () => void this.askLoan(i) }] : []),
      ...(this.canGrease(i) ? [{ short: 'Concejal', label: 'Un café con el concejal', sub: 'un sobre por una estrella, si no te pillan', on: () => this.pickGrease(i) }] : []),
    ];
  }
  private async askDeal(i: number, deals: { label: string; sub: string; on: () => void }[]): Promise<void> {
    const rev = this.s.rev;
    const what = await this.app.choose<number>(`${this.name(i)}, ¿qué negocio te traes?`, deals.map(({ label, sub }, value) => ({ value, label, sub })), { cancel: 'Volver' });
    if (!this.alive || this.s.rev !== rev) return;
    if (what === null) this.humanTurn('trato');
    else deals[what].on();
  }
  /** A quién se le puede pedir ahora: el banco (-1) y los jugadores que lleven bastante. */
  private sources(i: number): number[] {
    const s = this.s;
    if (s.phase !== 'turn' || !canOwe(s, i)) return [];
    return [...(bankLends(s, i) ? [-1] : []), ...(s.bank?.asked ? [] : lenders(s, i, LOANS[0]))];
  }
  private canBorrow(i: number): boolean {
    return this.sources(i).length > 0;
  }
  /** Un préstamo con el mando: a quién, cuánto y qué pueblo se deja de aval. */
  private async askLoan(i: number): Promise<void> {
    const s = this.s;
    const rev = s.rev;
    const gone = () => !this.alive || this.s.rev !== rev;
    const from = await this.app.choose<number>('¿A quién le pides dinero?', this.sources(i).map((j) => (j < 0 ? { value: j, label: 'Al banco', sub: `${BANK_RATE} % de interés`, icon: `<img src="${vig('banco')}" alt="" width="104" height="60">` } : { value: j, label: `A ${this.name(j)}`, sub: `lleva ${ptas(s.cash[j])} Pone el interés`, icon: tokenSvg(this.seat(j).identity, 64) })), { text: s.bank?.bad[i] ? 'El banco ya no te fía: estás en la lista de morosos.' : !bankLends(s, i) ? `El banco no te presta: quiere un aval que valga al menos ${pesetas(LOANS[0] / BACKING)}.` : '', cancel: 'Volver' });
    if (gone()) return;
    if (from === null) return this.humanTurn('trato');
    const ks = LOANS.filter((k) => (from < 0 ? bankLends(s, i, k) : s.cash[from] >= k));
    const k = await this.app.choose<number>('¿Cuánto pides?', ks.map((v) => ({ value: v, label: pesetas(v), sub: from < 0 ? lower(this.terms(v, BANK_RATE)) : `en ${TERMS === 5 ? 'cinco' : TERMS} plazos` })), { cancel: 'Volver' });
    if (gone()) return;
    if (k === null) return this.humanTurn('trato');
    this.pickPawn(i, 'trato', from < 0 ? backs(s, i, k) : soleOf(s, i), from < 0 ? k : 0, (t) => (from < 0 ? this.sure(i, 'trato', `¿Firmas con el banco por ${pesetas(k)}?`, this.pact(k, t), 'Firmar', { t: 'borrow', from, k, town: t }) : this.sure(i, 'trato', `¿Le pides ${pesetas(k)} a ${this.name(from)}?`, `Te dirá que no o con qué interés, y entonces decides si firmas. Si algún turno no puedes pagar, se queda con ${this.town(t)}.`, 'Pedírselo', { t: 'borrow', from, k, town: t })));
  }
  /** A lo que se compromete quien firma con el banco. */
  private pact(k: number, t: number): string {
    return `Pagas ${pesetas(quota(k, BANK_RATE))} al empezar cada uno de tus ${TERMS === 5 ? 'cinco' : TERMS} próximos turnos. Si alguno no puedes, pierdes ${this.town(t)}${this.s.stars[t] ? ' con sus estrellas' : ''}. Hasta entonces sigue siendo tuyo y cobra noches.`;
  }
  /** Qué pueblo se deja de aval, sobre el mapa. `k`: lo que presta el banco, que no acepta cualquiera. */
  private pickPawn(i: number, back: string, towns: number[], k: number, on: (t: number) => Promise<void>): void {
    const s = this.s;
    this.say(`${this.name(i)}, ¿qué pueblo dejas de aval?${k ? ` Al banco le vale desde ${money(k / BACKING)}.` : ''}`, '', false);
    this.setActions([{ label: 'Volver', key: 'volver', onClick: () => void (s.phase === 'short' ? this.backTo(back) : this.cancelSelection()) }]);
    this.stopPick = this.map.pick(towns.map((t) => ({ town: t, note: `Vale ${ptas(invested(s, t))}` })), (t) => {
      this.stopPick?.();
      this.stopPick = null;
      void on(t);
    });
  }
  private backTo(focus: string): void {
    this.stopPick?.();
    this.stopPick = null;
    if (this.s.phase === 'short') this.shortBox(this.due());
    this.humanTurn(focus);
  }
  /** No le llega para la cuenta: cuánto le pide al banco y con qué aval. */
  private async askRescue(i: number): Promise<void> {
    const s = this.s;
    const rev = s.rev;
    const ks = rescues(s, i, this.due());
    const k = ks.length === 1 ? ks[0] : await this.app.choose<number>('¿Cuánto le pides al banco?', ks.map((v) => ({ value: v, label: pesetas(v), sub: lower(this.terms(v, BANK_RATE)) })), { cancel: 'Volver' });
    if (!this.alive || this.s.rev !== rev) return;
    if (k === null) return this.backTo('si');
    this.showBox();
    this.pickPawn(i, 'si', backs(s, i, k), k, async (t) => {
      const yes = await this.app.confirm(`¿Firmas con el banco por ${pesetas(k)}?`, this.pact(k, t), 'Firmar', 'Volver');
      if (!this.alive || this.s.rev !== rev) return;
      if (yes) await this.perform(i, { t: 'rescue', k, town: t });
      else this.backTo('si');
    });
  }
  /** Con qué interés se lo presta. */
  private async askRate(i: number): Promise<void> {
    const s = this.s;
    const rev = s.rev;
    const l = s.bank?.plea;
    if (!l) return;
    const pct = await this.askAmount(`${this.name(i)}, ¿con qué interés se lo prestas?`, `Le das ${pesetas(l.k)} ahora. ${this.name(l.from)} verá el interés y dirá si firma. El banco cobra un ${BANK_RATE} %.`, { min: 10, max: 100, start: 30, step: [10, 50], ok: 'Proponerlo', back: true, label: (v) => `${v} %: te devuelve ${money(quota(l.k, v) * TERMS)}` });
    if (!this.alive || this.s.rev !== rev) return;
    if (pct === null) return this.humanTurn('si');
    await this.perform(i, { t: 'lend', pct });
  }
  private canGrease(i: number): boolean {
    const s = this.s;
    return !s.done && (s.works ?? -1) < 0 && greasable(s, i).length > 0;
  }
  /** Una estrella por un sobre: en qué pueblo, sobre el mapa. */
  private pickGrease(i: number): void {
    const s = this.s;
    this.say(`${this.name(i)}, ¿para qué pueblo es el sobre?`, '', false);
    this.setActions([{ label: 'Volver', key: 'volver', onClick: () => void this.cancelSelection() }]);
    this.stopPick = this.map.pick(greasable(s, i).map((t) => ({ town: t, note: `Sobre: ${ptas(envelope(t))}` })), (t) => {
      this.stopPick?.();
      this.stopPick = null;
      void this.sure(i, 'trato', `¿Un sobre de ${pesetas(envelope(t))} al concejal?`, `${this.town(t)} gana una estrella. Pero si en el dado sale un ${BUSTED}, sales en el periódico: ni estrella ni sobre, y hasta ${pesetas(starCost(t))} de multa.`, 'Pasar el sobre', { t: 'grease', town: t });
    });
  }
  private askScoop(i: number): Promise<void> {
    const t = this.s.dirty!.tip!.town;
    return this.sure(i, 'trato', `¿Compras ${this.town(t)} por ${pesetas(TOWNS[t].price)}?`, `Dicen que harán ${proyecto(t)}. Si es verdad, al cambiar la temporada gana ${SCOOP_STARS} estrellas. Si no, te quedas con la parcela.`, 'Comprar', { t: 'scoop' });
  }
  private askCard(i: number): Promise<void> {
    return this.sure(i, 'opaca', '¿Pagas con la tarjeta opaca?', `Solo vale una vez por partida. Paga la empresa todas las noches que salgan. Pero si te pillan, con un ${BUSTED} en el dado, pagas el triple.`, 'Sacar la tarjeta', { t: 'nights', card: true });
  }
  /** Antes de algo arriesgado, se dice lo que puede pasar. */
  private async sure(i: number, back: string, title: string, text: string, ok: string, a: Act): Promise<void> {
    const rev = this.s.rev;
    const yes = await this.app.confirm(title, text, ok, 'Volver');
    if (!this.alive || this.s.rev !== rev) return;
    if (yes) await this.perform(i, a);
    else this.humanTurn(back);
  }

  /** Subastar un pueblo propio: cuál, sobre el mapa, y desde cuánto. */
  private pickSale(i: number): void {
    const s = this.s;
    this.say(`${this.name(i)}, ¿qué pueblo sacas a subasta?`, '', false);
    this.setActions([{ label: 'Volver', key: 'volver', onClick: () => void this.cancelSelection() }]);
    this.stopPick = this.map.pick(sellable(s, i).map((t) => ({ town: t, note: `Desde ${ptas(bankPrice(s, t))}` })), (t) => {
      this.stopPick?.();
      this.stopPick = null;
      void this.askSale(i, t);
    });
  }
  private async askSale(i: number, t: number): Promise<void> {
    const s = this.s;
    const rev = s.rev;
    const top = topPurse(s, i);
    const k = await this.askAmount(`¿Desde cuánto sale ${this.town(t)}?`, `Con todo lo que lleva vale ${pesetas(invested(s, t))}. Quien más lleva encima tiene ${money(top)}. Cuando se abran los sobres, decides si vendes.`, { min: bankPrice(s, t), max: top, start: Math.min(top, invested(s, t)), ok: 'Que empiece la subasta', back: true, label: ptas });
    if (!this.alive || this.s.rev !== rev) return;
    if (k === null) return this.humanTurn('trato');
    await this.perform(i, { t: 'auction', town: t, k });
  }

  canTrade(i: number): boolean {
    const s = this.s;
    if (isOut(s, i)) return false;
    return this.cfg.seats.some((_, j) => j !== i && this.loose(j).length > 0) || this.loose(i).length > 0;
  }

  /** Los pueblos con los que puede hacer un trato: solo suyos y sin estar de aval. */
  private loose(i: number): number[] {
    return soleOf(this.s, i).filter((t) => !pledged(this.s, t));
  }

  /** Trato con el mando: con quién, qué pide, qué da y cuánto dinero. */
  async askTrade(i: number): Promise<void> {
    const s = this.s;
    const rev = s.rev;
    const list = (j: number, none: boolean) => [...this.loose(j).map((t) => ({ value: t, label: this.town(t), sub: `${s.stars[t] ? '★'.repeat(s.stars[t]) : 'parcela'}, vale ${ptas(invested(s, t))}` })), ...(none ? [{ value: -1, label: 'Ninguno', sub: '' }] : [])];
    const others = this.cfg.seats.map((_, j) => j).filter((j) => j !== i && (this.loose(i).length || this.loose(j).length));
    const to = others.length === 1 ? others[0] : await this.app.choose<number>('¿Con quién quieres tratar?', others.map((j) => ({ value: j, label: this.name(j), sub: `${pesetas(s.cash[j])}, ${townsOf(s, j).length} ${townsOf(s, j).length === 1 ? 'pueblo' : 'pueblos'}`, icon: tokenSvg(this.seat(j).identity, 64) })), { cancel: 'Volver' });
    if (to === null) return this.humanTurn('trato');
    const get = this.loose(to).length ? await this.app.choose<number>(`¿Qué pueblo pides a ${this.name(to)}?`, list(to, this.loose(i).length > 0), { cancel: 'Volver' }) : -1;
    if (get === null) return this.humanTurn('trato');
    const give = this.loose(i).length ? await this.app.choose<number>('¿Qué pueblo das?', list(i, get >= 0), { cancel: 'Volver' }) : -1;
    if (give === null) return this.humanTurn('trato');
    const fair = Math.round(((get >= 0 ? invested(s, get) : 0) - (give >= 0 ? invested(s, give) : 0)) / 10) * 10;
    const ten = (k: number) => Math.floor(k / 10) * 10;
    const cash = await this.askAmount('¿Y el dinero?', `Tienes ${pesetas(s.cash[i])}. ${this.name(to)}, ${money(s.cash[to])}.`, { min: -ten(s.cash[to]), max: ten(s.cash[i]), start: fair, ok: 'Proponer el trato', back: true, label: (v) => (v > 0 ? `Pones ${ptas(v)}` : v < 0 ? `Pides ${ptas(-v)}` : 'Sin dinero') });
    if (cash === null) return this.humanTurn('trato');
    if (this.s.rev !== rev) return;
    await this.perform(i, { t: 'offer', offer: { from: i, to, get: get < 0 ? null : get, give: give < 0 ? null : give, cash } });
  }

  /** Juega: aplica la regla, guarda, lo enseña y sigue. */
  async perform(seat: number, a: Act): Promise<void> {
    if (this.busy || !this.alive) return;
    const before = this.s;
    const r = act(before, seat, a);
    if (typeof r === 'string') {
      this.say(r, '', false);
      return;
    }
    if (r.rev === before.rev) {
      // Un sobre más: solo cambia el recuento.
      this.commit(r);
      this.waitingBox();
      return;
    }
    this.busy = true;
    this.standardActions([]);
    this.map.ahead.show(-1);
    this.shown = before;
    this.commit(r);
    try {
      await this.play(r.log);
      if (this.away.length && this.alive) await Promise.all(this.away.map((i) => this.map.hop(i, r.pos[i], this.dur(700))));
    } finally {
      this.away = [];
      this.shown = null;
      this.busy = false;
    }
    if (this.alive) void this.flow();
  }

  /** Recuento final: patrimonio de cada uno, de menos a más, y el diploma. */
  async end(): Promise<void> {
    if (this.busy) return;
    const s = this.s;
    this.busy = true;
    this.standardActions([]);
    this.renderChips();
    // Quien cayó va detrás de los que siguen, en el orden en que cayó.
    const total = this.cfg.seats.map((_, i) => (s.out?.[i] ? s.out[i] - 100 : worth(s, i)));
    const order = total.map((_, i) => i).sort((a, b) => total[a] - total[b]);
    const top = leaders(s);
    const last1 = alive(s).length === 1;
    const place = (i: number) => `${1 + total.filter((w) => w > total[i]).length}.º`;
    this.told = last1;
    this.say(last1 ? `Solo queda ${this.name(top[0])}. Fin de la partida.` : `Fin de la partida. Contamos dinero y hoteles${s.bank?.debts.some((d) => d) ? ', y descontamos lo que se debe' : ''}.`);
    const rows: HTMLElement[] = [];
    const most = Math.max(...total);
    for (const i of order) {
      // La barra separa lo que lleva en el bolsillo de lo que tiene en hoteles.
      const bars = isOut(s, i) ? [] : [['plata', Math.min(s.cash[i], total[i])], ['casas', total[i] - s.cash[i]]].filter(([, k]) => Number(k) > 0).map(([c, k]) => h('u', { class: String(c), style: `width:${((100 * Number(k)) / most).toFixed(1)}%` }));
      const bar = h('div', { class: 'ho-bar' }, ...bars);
      const sum = h('b', {}, isOut(s, i) ? place(i) : money(total[i]));
      rows.unshift(h('div', { class: `ho-total${top.includes(i) ? ' win' : ''}` }, h('i', { html: tokenSvg(this.seat(i).identity, 48) }), h('span', {}, this.slotName(i)), last1 ? '' : bar, sum));
      this.showBox(h('h3', {}, last1 ? 'Así habéis quedado' : 'Patrimonio, en pesetas'), last1 ? '' : h('p', { class: 'ho-key' }, h('u', { class: 'plata' }), 'Dinero', h('u', { class: 'casas' }), 'Hoteles'), h('div', { class: 'ho-totals' }, ...rows));
      if (!last1) this.box.classList.add('cuenta');
      this.sfx('ball');
      const ms = this.dur(650);
      if (ms && !last1) bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: ms, easing: 'ease-out' });
      if (ms) sum.animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: ms });
      await this.beat(last1 ? 700 : 950);
    }
    const winner = lista(top.map((i) => this.name(i)));
    this.told = true;
    this.say(`${winner} gana${top.length > 1 ? 'n' : ''} con ${pesetas(total[top[0]])}.`, '¡Enhorabuena!');
    await this.beat(2300);
    // El mejor hotel de quien gana, de noche y con fuegos artificiales.
    const best1 = townsOf(s, top[0]).sort((a, b) => s.stars[b] - s.stars[a] || invested(s, b) - invested(s, a))[0];
    if (best1 !== undefined && s.stars[best1] && this.dur(400)) {
      this.showBox();
      this.short(`${winner} gana${top.length > 1 ? 'n' : ''}. ${STAR_NAMES[s.stars[best1]]} de ${this.town(best1)}.`);
      await this.gala(best1, 5);
    }
    const prizes = awards(s);
    for (const a of prizes) {
      if (!this.alive) return;
      this.sfx('xylo');
      this.popBox(pic('premio'), h('p', { class: 'ho-tit' }, 'Premios de la casa'), h('h3', {}, a.title), h('p', {}, `${this.name(a.seat)}. ${a.why}.`));
      this.say(`${a.title}: ${this.name(a.seat)}. ${a.why}.`);
      this.short(`${a.title}: ${this.name(a.seat)}.`);
      await this.beat(2900);
    }
    const facts = [[...order].reverse().map((i) => `${this.name(i)} ${isOut(s, i) ? place(i) : ptas(total[i])}`).join(' · ')];
    if (s.top) facts.push(`${s.perNight ? 'La estancia' : 'La noche'} más cara: ${this.name(s.top.seat)} pagó ${pesetas(s.top.k)} en ${this.town(s.top.town)}.`);
    const best = Math.max(...s.earned);
    if (prizes.length && s.n < 5) facts.push(`${prizes[0].title}: ${this.name(prizes[0].seat)}.`);
    else if (best > 0 && s.n < 5) facts.push(`Quien más ha cobrado por noches: ${this.name(s.earned.indexOf(best))}, ${pesetas(best)}.`);
    await this.finish({ winner, identity: top.length > 1 ? -1 : this.seat(top[0]).identity, motto: last1 ? 'El último hotelero en pie' : 'Completo hasta la bandera', facts, winners: top, last: soleLast(total) });
  }

  // ---------- El tutorial ----------

  /** Antes de empezar: a qué se juega, qué dicen los rótulos y qué son los dibujos. */
  private async intro(): Promise<void> {
    const own = this.s.owner.findIndex((o) => o >= 0);
    const free = this.s.owner.findIndex((o, t) => o < 0 && t !== own);
    await this.teach('meta', 'todos', []);
    await this.teach('rotulos', 'todos', [free, own].filter((t) => t >= 0).flatMap((t) => this.map.shape(t)));
    await this.teach('casillas', 'todos', LEYENDA.flatMap(({ at }) => SQUARES.flatMap((q, k) => (q === SQUARES[at] ? [this.map.cell(k)] : []))));
  }
  /** Lo que hay que saber antes de decidir. */
  private async teachPhase(): Promise<void> {
    const s = this.s;
    const seat = pending(s)[0] ?? s.turn;
    const phones = !!this.phones;
    if (s.phase === 'turn' && !isOut(s, s.turn)) {
      await this.teach('turno', s.turn, [this.map.around(s.turn)]);
      // A quien va justo de dinero le interesa saber que se puede pedir prestado.
      if (this.alive && s.round > 1 && !this.isMachine(s.turn) && s.cash[s.turn] < LOANS[0] && this.canBorrow(s.turn)) await this.teach('prestamo', s.turn, soleOf(s, s.turn).flatMap((t) => this.map.shape(t)));
    }
    else if (s.phase === 'auction') await this.teach('subasta', 'todos', this.map.shape(s.town), { phones });
    else if (s.phase === 'trade') await this.teach('trato', seat, []);
    else if (s.phase === 'partner') await this.teach('socios', seat, this.map.shape(s.town));
    else if (s.phase === 'door' && !this.isMachine(seat)) {
      const all = doorsFor(s, seat);
      if (!all.length) return;
      const { town } = all.reduce((a, b) => (night(s, b.town) > night(s, a.town) ? b : a));
      await this.teach('entrada', seat, [...new Set(all.map(({ at }) => at))].map((at) => this.map.cell(at)), { town });
    }
  }
  /** Lo que se entiende mejor justo antes de verlo. */
  private async teachBefore(x: Step): Promise<void> {
    if (x.t === 'salary') await this.teach('salida', x.seat, [this.map.cell(0)]);
    else if (x.t === 'plea' || (x.t === 'loan' && x.by < 0)) await this.teach('prestamo', x.seat, this.map.shape(x.town));
    else if (x.t === 'seize') await this.teach('aval', x.seat, this.map.shape(x.town));
    else if (x.t === 'upkeep') await this.teach('mantenimiento', x.seat, x.towns.flatMap((t) => this.map.shape(t)));
    else if (x.t === 'crash' || (x.t === 'build' && x.die)) await this.teach('becarios', x.seat, this.map.shape(x.town));
    else if (x.t === 'build') await this.teach('obra', x.seat, this.map.shape(x.town));
  }
  /**
   * Ha caído en una casilla: se le explica, si aún no ha dicho que la sabe. Si no hace falta, en la primera
   * ronda (`fill`) se aprovecha la tirada para contar otra cosa.
   */
  private async teachLanding(seat: number, at: number, fill: boolean): Promise<void> {
    if (this.gone[seat]) return;
    const q = SQUARES[at];
    const L = this.look;
    if (q === 'S') return;
    const mine = typeof q === 'number' && this.owners(q).includes(seat);
    const k: Clave = typeof q !== 'number' ? q : L.owner[q] < 0 ? 'libre' : mine ? 'obra' : 'noches';
    const c: Caso = { who: this.name(seat), ...(typeof q === 'number' ? { town: q, owner: lista(this.owners(q).map((i) => this.name(i))) } : {}) };
    const spots = [this.map.cell(at), ...(typeof q === 'number' ? this.map.shape(q) : [])];
    if (await this.teach(k, seat, spots, c)) return;
    if (!fill || !this.alive || !this.s.lessons || this.round > rondasDeRepaso(this.s)) return;
    const next = repasos(this.s, at, typeof q === 'number' ? L.owner[q] : -1).find((r) => !this.s.lessons!.includes(r) && this.cfg.seats.some((_, i) => !this.isMachine(i) && !this.gone[i] && !this.knows(i, r)));
    if (!next) return;
    const same = ROUTES[routeOf[typeof q === 'number' ? q : 0]].towns;
    const over = (el: Element) => this.map.over(el);
    await this.teach(next, 'todos', next === 'estacion' ? [over(this.seasonChip)] : next === 'puesto' ? this.chips.map(({ el }) => over(el)) : next === 'rutas' ? same.flatMap((t) => this.map.shape(t)) : next === 'precios' ? TOWNS.flatMap((t, i) => (t.rank === 2 ? this.map.shape(i) : [])) : [], c);
  }

  /** Lo que cada persona ha dicho que ya sabe, en esta partida o en otra. */
  private knows(seat: number, k: Clave): boolean {
    return !!this.app.save.data.sabidas[this.seat(seat).name]?.includes(k);
  }
  /** «Ya lo sé»: esa explicación, y solo esa, no le vuelve a salir. */
  private learn(seats: number[], k: Clave): void {
    this.app.save.update(({ sabidas }) => {
      for (const { name } of seats.map((i) => this.seat(i))) {
        const had = sabidas[name] ?? [];
        // Se vuelve a poner al final: si hay que olvidar a alguien, que sea a quien hace más que no juega.
        delete sabidas[name];
        sabidas[name] = [...new Set([...had, k])];
      }
    });
  }
  private byPhone(seat: number): boolean {
    return this.phones?.status(seat) === 'Con su móvil';
  }

  /**
   * Una explicación: cartel, voz y, en el mapa, solo se ve claro lo que se explica. Se quita con OK, cuando
   * han contestado en su móvil todos a los que les sale o al acabar la voz; la primera espera. Con «Entendido»
   * volverá a salir la próxima vez que le pase; con «Ya lo sé», no. `at`: a quién le pasa.
   */
  private async teach(k: Clave, at: number | 'todos', spots: Spot[], c: Caso = {}): Promise<boolean> {
    const s = this.s;
    if (!s.lessons || !this.alive) return false;
    const people = this.cfg.seats.map((_, i) => i).filter((i) => !this.isMachine(i) && !this.gone[i]);
    const turn = (this.shown ? this.round : s.round) * s.n + (at === 'todos' ? s.turn : at);
    const mine = paraQuien(k, s, at, turn, people, (i) => this.knows(i, k));
    if (!mine.length) return false;
    // La primera vez de la partida sale en los móviles de todos los que no lo saben; después, solo en el suyo.
    const again = s.lessons.includes(k);
    const who = again ? mine : people.filter((i) => !this.knows(i, k));
    if (!again) s.lessons.push(k);
    s.taught = { ...s.taught, [k]: [turn, ...(s.taught?.[k] ?? []).slice(1), ...mine] };
    await this.wait(Math.min(2600, talking()));
    if (!this.alive) return true;
    const { title, text } = leccion(k, this.s, c);
    const now = { key: k, who, title, text, ok: new Set<number>(), done: false, at: performance.now() };
    this.lesson = now;
    this.standardActions([]);
    this.map.spotlight(spots);
    const square = SQUARES.indexOf(k as (typeof SQUARES)[number]);
    const ok = h('button', { class: 'btn big', type: 'button', 'data-autofocus': true, onclick: () => this.closeLesson(now) }, k === 'meta' ? 'Empezar' : 'Entendido');
    // El botón de la tele vale por quien no tiene su móvil: con el mando, por quien juega o por toda la mesa.
    const here = mine.filter((i) => !this.byPhone(i));
    const known = here.length
      ? h('button', { class: 'btn sec', type: 'button', onclick: () => {
          if (now.done || performance.now() - now.at < 500) return;
          this.learn(here, k);
          this.closeLesson(now);
        } }, here.length > 1 ? 'Ya lo sabemos' : 'Ya lo sé')
      : '';
    this.popBox(
      // De quién es, para que se sepa quién contesta. Si es de todos, no hace falta.
      typeof at === 'number' && mine.length === 1 && people.length > 1 ? h('p', { class: 'ho-para' }, h('i', { html: tokenSvg(this.seat(mine[0]).identity, 48) }), `Para ${this.name(mine[0])}`) : '',
      square >= 0 ? this.map.tile(square) : '',
      h('h3', {}, title),
      h('p', {}, text),
      k === 'casillas' ? h('div', { class: 'ho-leyenda' }, ...LEYENDA.map((x) => h('div', {}, this.map.tile(x.at), h('p', {}, h('b', {}, x.name), x.what)))) : '',
      h('div', { class: 'actions' }, ok, known),
    );
    this.box.classList.add('leccion');
    this.box.classList.toggle('ancha', k === 'casillas');
    this.clear(spots);
    ok.focus({ preventScroll: true });
    // En los móviles se queda lo último que ha pasado, no la explicación ya leída.
    const last = this.lastText;
    // Repetida, que no pese: la voz solo dice de qué va y se quita antes.
    this.say(again ? `${title}.` : `${title}. ${text}`);
    this.short(title);
    this.lastText = last;
    // La voz marca el ritmo; callada, lo que se tarda en leer.
    let left = Math.max(talking() + 700, 1800 + text.length * (again ? 27 : 48) + (k === 'casillas' ? 5000 : 0));
    while (!now.done && this.alive && (k === 'meta' || left > 0)) {
      await this.wait(100);
      left -= 100;
    }
    this.lesson = null;
    this.taughtAt = performance.now();
    if (!this.alive) return true;
    this.map.spotlight([]);
    this.showBox();
    this.phones?.hub.publish();
    return true;
  }
  /** El cartel se aparta de lo que se está explicando. */
  private clear(spots: Spot[]): void {
    const w = this.box.offsetWidth / 2 + 14;
    const hh = this.box.offsetHeight / 2 + 14;
    // Cuánto taparía de lo señalado, y del letrero de abajo a la derecha.
    const hides = ([x, y]: XY) => [...spots.map((o) => ({ ...o, k: 3 })), { x: 1105, y: 860, w: 720, h: 165, k: 1 }].reduce((a, o) => a + o.k * Math.max(0, Math.min(x + w, o.x + o.w) - Math.max(x - w, o.x)) * Math.max(0, Math.min(y + hh, o.y + o.h) - Math.max(y - hh, o.y)), 0);
    // De muchas cosas a la vez, solo se señalan las que quedan enteras a la vista.
    const at = ([[905, 545], [905, 440], [700, 700], [1180, 480], [560, 620], [1290, 600], [560, 420]] as XY[]).map(([x, y]): XY => [Math.max(96 + w, Math.min(1824 - w, x)), Math.max(150 + hh, Math.min(1026 - hh, y))]).reduce((a, b) => (hides(b) < hides(a) ? b : a));
    this.box.style.left = `${Math.round(at[0])}px`;
    this.box.style.top = `${Math.round(at[1])}px`;
    if (spots.length < 10) return;
    const seen = spots.filter((o) => Math.min(at[0] + w, o.x + o.w) <= Math.max(at[0] - w, o.x) || Math.min(at[1] + hh, o.y + o.h) <= Math.max(at[1] - hh, o.y));
    if (seen.length < spots.length) this.map.spotlight(seen);
  }
  /** Un OK que iba para el cartel recién quitado no contesta a lo siguiente ni abre la pausa. Mover el foco lo anula. */
  private lateOk(e: KeyboardEvent): void {
    if (e.key.startsWith('Arrow')) this.taughtAt = -1e9;
    else if (e.key === 'Enter' && performance.now() - this.taughtAt < ((e.target as HTMLElement).textContent === 'Menú' ? 3000 : 600)) {
      e.preventDefault();
      e.stopPropagation();
    }
  }
  private closeLesson(l: { done: boolean; at: number }): void {
    // Recién salido no se quita: sería el segundo toque del cartel anterior.
    if (l.done || performance.now() - l.at < 500) return;
    l.done = true;
    this.sfx('click');
    void stopVoice();
  }
  /** «Entendido» o «Ya lo sé» en un móvil: la explicación se quita cuando han contestado todos a los que les sale. */
  private understood(seat: number, known: boolean): void {
    const l = this.lesson;
    if (!l || !l.who.includes(seat) || performance.now() - l.at < 500) return;
    if (known) this.learn([seat], l.key);
    l.ok.add(seat);
    if (l.who.every((i) => l.ok.has(i) || !this.byPhone(i))) this.closeLesson(l);
    else this.phones?.hub.publish();
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    if (!this.alive || this.seat(seat)?.kind !== 'persona') return { ok: false, msg: 'Este asiento no está en la partida.' };
    if (this.phones?.hub.paused || this.app.hasDialog()) return { ok: false, msg: pausedMsg(this.app) };
    // La maleta se decide al momento, aunque la tele aún esté contando de quién es. Quien la cogió puede tocar dos veces.
    if (cmd.t === 'grab' && cmd.key !== this.key()) return this.s.log.some((x) => x.t === 'suitcase' && x.seat === seat) ? { ok: true } : { ok: false, msg: 'Se te han adelantado.' };
    if (cmd.t === 'entendido') {
      this.understood(seat, cmd.known === true);
      return { ok: true };
    }
    if (this.busy || this.flowing) return { ok: false, retry: cmd.t !== 'grab', msg: 'Un momento, que la tele aún lo está enseñando.' };
    if (cmd.key !== this.key()) return { ok: false, msg: 'Eso ya pasó: mira la tele.' };
    const a = this.parse(seat, cmd);
    if (!a) return { ok: false, msg: 'No te he entendido.' };
    const r = act(this.s, seat, a);
    if (typeof r === 'string') return { ok: false, msg: r };
    void this.perform(seat, a);
    return { ok: true };
  }

  /** De la orden del móvil a una acción, sin fiarse de lo que llega. */
  private parse(seat: number, c: Command): Act | null {
    const town = (v: unknown): number | null => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < TOWNS.length ? (v as number) : null);
    const t = town(c.town);
    switch (c.t) {
      case 'roll':
        return { t: 'roll', n: c.n === 1 ? 1 : 2 };
      case 'grab':
        return { t: 'grab' };
      case 'nights':
        return { t: 'nights', ...(c.card === true ? { card: true } : {}) };
      case 'grease':
        return t === null ? null : { t: 'grease', town: t };
      case 'scoop':
        return { t: 'scoop' };
      case 'borrow':
        return t === null || typeof c.k !== 'number' || !Number.isInteger(c.from) ? null : { t: 'borrow', from: c.from as number, k: c.k, town: t };
      case 'lend':
        return typeof c.pct === 'number' ? { t: 'lend', pct: c.pct } : null;
      case 'accept':
        return { t: 'accept', yes: c.yes === true };
      case 'rescue':
        return typeof c.k !== 'number' || (c.k && t === null) ? null : { t: 'rescue', k: c.k, town: t ?? -1 };
      case 'deal':
        return { t: 'deal', yes: c.yes === true };
      case 'sell':
        return { t: 'sell', yes: c.yes === true };
      case 'door':
        if (c.at === -1) return { t: 'door', at: -1, town: -1 };
        return t === null || !Number.isInteger(c.at) ? null : { t: 'door', at: c.at as number, town: t };
      case 'home':
        return { t: 'home', yes: c.yes === true, ...(c.cheap === true ? { cheap: true } : {}) };
      case 'build':
        return t === null ? null : { t: 'build', town: t, ...(c.cheap === true ? { cheap: true } : {}) };
      case 'auction':
        return t === null || typeof c.k !== 'number' ? null : { t: 'auction', town: t, k: c.k };
      case 'bus':
      case 'pick':
        return t === null ? null : { t: c.t, town: t };
      case 'rule':
        return c.what === 'sube' || c.what === 'baja' || c.what === 'cierra' ? { t: 'rule', what: c.what } : null;
      case 'prank':
        return { t: 'prank', prop: Number(c.prop) };
      case 'vote':
        return { t: 'vote', who: Number(c.who) };
      case 'buy':
      case 'answer':
      case 'half':
        return { t: c.t, yes: c.yes === true };
      case 'bid':
      case 'declare':
      case 'bribe':
      case 'price':
        return typeof c.k === 'number' ? { t: c.t, k: c.k } : null;
      case 'offer': {
        const offer: Offer = { from: seat, to: Number(c.to), give: town(c.give), get: town(c.get), cash: Number(c.cash) };
        return { t: 'offer', offer };
      }
    }
    return null;
  }

  private info(t: number): HotelTownInfo {
    const s = this.shown ?? this.s;
    const o = s.owner[t];
    return { t, name: this.town(t), price: TOWNS[t].price, kind: TOWNS[t].kind, rank: s.gates ? RANKS[TOWNS[t].rank] : '', trend: s.vogue?.up === t ? 'sube' : s.vogue?.down === t ? 'baja' : '', stars: s.stars[t], night: night(s, t), owner: o < 0 ? '' : this.name(o), color: o < 0 ? '' : IDENTITIES[this.seat(o).identity].color, route: s.plus ? ROUTES[routeOf[t]].name : '', bonus: routeBonus(s, t) };
  }

  /** Los pueblos que alcanza con los dados: a cuántas casillas, qué cuesta y de quién es. */
  private ahead(seat: number): HotelPhoneView['ahead'] {
    const s = this.s;
    return Array.from({ length: 12 }, (_, k) => k + 1).flatMap((n) => {
      const at = (s.pos[seat] + n) % SQUARES.length;
      const t = hostOf(s, at);
      if (t < 0) return [];
      const by = typeof SQUARES[at] === 'number' ? '' : `, ${placeOf(at).replace(/^\S+ /, '')}`;
      const o = s.owner[t];
      return [{ n, name: this.town(t), what: o < 0 ? `libre, ${ptas(TOWNS[t].price)}` : `${holds(s, t, seat) ? 'tuyo' : shut(s, t) ? 'cerrado' : by ? money(night(s, t)) : ptas(night(s, t))}${by}`, color: o < 0 ? '' : IDENTITIES[this.seat(o).identity].color, bad: o >= 0 && !holds(s, t, seat) && !shut(s, t) }];
    });
  }

  viewFor(seat: number): HotelPhoneView {
    const s = this.shown ?? this.s;
    const over = s.phase === 'over' && this.told;
    const still = !this.busy && !this.flowing;
    const mineNow = still && pending(s).includes(seat);
    const ask: HotelAsk | '' = !mineNow ? '' : s.phase === 'partner' ? (s.ask ? 'owner' : 'partner') : s.phase === 'event' ? ((s.event?.kind ?? '') as HotelAsk) : (s.phase as HotelAsk);
    const deal = (i: number) => soleOf(s, i).filter((t) => !pledged(s, t)).map((t) => ({ t, name: this.town(t), stars: s.stars[t], value: invested(s, t) }));
    const label = (t: number | null) => (t === null ? '' : `${this.town(t)}${s.stars[t] ? ` ${'★'.repeat(s.stars[t])}` : ''}`);
    const together = s.phase === 'auction' || s.phase === 'event';
    const sent = still && together && s.secret[seat] >= 0;
    const turnName = s.turn < s.n ? this.name(s.turn) : '';
    const o = s.offer;
    const v = ask === 'inspect' || ask === 'bribe' ? s.visit : null;
    const sale = ask === 'turn' ? sellable(s, seat) : [];
    const can = rulings(s);
    const voting = ask === 'culpa' || ask === 'reto' || ask === 'aeropuerto';
    const tip = s.dirty?.tip?.seat === seat ? s.dirty.tip.town : -1;
    const grease = ask === 'turn' && this.canGrease(seat) ? greasable(s, seat) : [];
    const plea = ask === 'credit' || ask === 'terms' ? s.bank?.plea : null;
    const debt = debtOf(s, seat);
    const from = ask === 'turn' ? this.sources(seat) : [];
    const due = ask === 'short' && s.bank?.short ? night(s, s.town) * s.bank.short.nights : 0;
    const d = ask === 'testaferro' || ask === 'costas' ? this.deal() : null;
    return {
      game: 'hotel',
      key: this.key(),
      ask,
      sent,
      over,
      title: over ? 'Fin de la partida' : sent ? 'Sobre entregado' : !still ? 'Mira la tele' : together ? (s.phase === 'auction' ? `Subasta de ${this.town(s.town)}` : this.eventTitle(s.event!.kind)) : s.phase === 'trade' && o ? `${this.name(o.to)} se lo piensa` : s.phase === 'inspect' || s.phase === 'bribe' ? `Inspección de ${this.town(s.visit?.town ?? 0)}` : s.phase === 'prank' ? `${this.name(s.turn)} duerme la siesta` : s.phase === 'sell' ? `${this.name(s.turn)} decide si vende` : s.phase === 'credit' && s.bank?.plea ? `${this.name(s.bank.plea.to)} piensa si presta` : s.phase === 'terms' ? `${this.name(s.turn)} piensa si firma` : s.phase === 'short' ? `A ${this.name(s.turn)} no le llega` : `Juega ${this.name(pending(s)[0] ?? s.turn) || turnName}`,
      cash: this.cash[seat],
      worth: Math.round(worth(s, seat)),
      lap: s.lap[seat],
      laps: s.laps,
      round: s.round,
      finale: finale(s) ? times(s).slice(1) : '',
      out: !!this.gone[seat],
      news: over && this.gone[seat] ? `Has quedado en el puesto ${s.n + 1 - this.gone[seat]}.` : (this.news[seat] ?? ''),
      people: voting ? s.event!.options.filter((i) => i !== seat).map((i) => ({ seat: i, name: this.name(i), color: IDENTITIES[this.seat(i).identity].color })) : [],
      question: voting ? this.question() : ask === 'prank' ? this.name(s.turn) : '',
      props: ask === 'prank' ? (s.prank?.options ?? []) : [],
      visit: v ? { town: this.town(v.town), owner: this.name(s.owner[v.town]), text: STAYS[v.stay].text, art: STAY_ART[v.stay], night: night(s, v.town), up: this.ruled('sube'), down: this.ruled('baja'), close: can.includes('cierra'), by: this.name(s.turn), bite: v.bite ?? 0 } : null,
      bribes: ask === 'bribe' ? bribes(s).filter((k) => k <= s.cash[seat]) : [],
      lot: ask === 'auction' && s.lot ? { from: this.name(s.lot.seat), min: s.lot.min } : null,
      purse: sale.length ? topPurse(s, seat) : 0,
      season: SKY_NAME[skyOf(s)],
      beach: warm(s),
      soon: !!s.sky?.warned && !over,
      mine: townsOf(s, seat).map((t) => ({ ...this.info(t), build: ask === 'turn' && !s.done && canBuild(s, seat, t) ? buildShare(s, t) : 0, cheap: ask === 'turn' && !s.done && canBuild(s, seat, t, true) ? cheapShare(s, t) : 0, sale: sale.includes(t) ? bankPrice(s, t) : 0, value: invested(s, t), next: s.stars[t] < 4 ? night(s, t, s.stars[t] + 1) : 0, half: s.half[t] >= 0, doors: doorsOf(s, t).length, grease: grease.includes(t) ? envelope(t) : 0, pawn: pledged(s, t) })),
      loan: from.length || due ? { bank: due > 0 || from.includes(-1), people: from.filter((j) => j >= 0).map((j) => ({ seat: j, name: this.name(j), color: IDENTITIES[this.seat(j).identity].color, cash: s.cash[j] })), ks: due ? rescues(s, seat, due) : LOANS, bad: !!s.bank?.bad[seat], pawns: soleOf(s, seat).map((t) => ({ t, name: this.town(t), stars: s.stars[t], value: invested(s, t) })), due } : null,
      plea: plea ? { who: this.name(ask === 'credit' ? plea.from : plea.to), k: plea.k, town: this.town(plea.town), stars: s.stars[plea.town], value: invested(s, plea.town), pct: plea.pct ?? 0 } : null,
      debt: debt ? { to: debt.by < 0 ? '' : this.name(debt.by), each: debt.each, left: debt.left, town: this.town(debt.town) } : null,
      seized: ask === 'auction' && this.lost() >= 0 ? this.name(this.lost()) : '',
      dirty: !!s.dirty && !this.gone[seat],
      tip: tip >= 0 ? { town: this.town(tip), price: TOWNS[tip].price, plan: proyecto(tip), can: ask === 'turn' && canScoop(s, seat), gone: s.owner[tip] >= 0 } : null,
      card: ask === 'nights' && canCard(s, seat),
      pot: ask === 'aeropuerto' && s.dirty?.pot?.seat === seat ? s.dirty.pot.k : 0,
      plot: d ? { town: this.town(d.town), k: d.k, stars: s.stars[d.town] } : null,
      canOffer: ask === 'turn' && !s.done && !s.offered && this.canTrade(seat),
      rivals: ask === 'turn' ? this.cfg.seats.map((x, i) => ({ seat: i, name: this.name(i), color: IDENTITIES[x.identity].color, cash: s.cash[i], towns: deal(i) })).filter((r) => r.seat !== seat && (r.towns.length || deal(seat).length)) : [],
      deal: ask === 'turn' ? deal(seat) : [],
      choice: ask === 'turn' && !!s.plus && !this.gone[seat],
      ahead: ask === 'turn' && s.plus && !this.gone[seat] ? this.ahead(seat) : [],
      note: ask === 'buy' || ask === 'auction' ? this.routeNote(seat, s.town) : ask === 'trade' && o ? [o.give === null ? '' : this.routeNote(seat, o.give), o.get !== null && routeBonus(s, o.get) ? `Si lo das, pierdes la ${ROUTES[routeOf[o.get]].name}` : ''].filter(Boolean).join('. ') : '',
      town: s.town >= 0 && ask ? { ...this.info(s.town), price: s.phase === 'sell' ? invested(s, s.town) : s.phase === 'partner' ? halfPrice(s, s.town) : s.phase === 'home' ? (canBuild(s, seat, s.town) ? buildShare(s, s.town) : 0) : s.phase === 'auction' ? invested(s, s.town) : TOWNS[s.town].price, cheap: s.phase === 'home' && canBuild(s, seat, s.town, true) ? cheapShare(s, s.town) : 0 } : null,
      lesson: this.lesson?.who.includes(seat) ? { title: this.lesson.title, text: this.lesson.text, ok: this.lesson.ok.has(seat) } : null,
      doors: ask === 'door' ? doorsFor(s, seat).map(({ at, town }) => ({ at, town, name: this.town(town), place: placeOf(at), where: between(at), k: doorShare(s, town), night: night(s, town) })) : [],
      options: ask === 'bus' ? TOWNS.map((_, t) => this.info(t)) : ask === 'puente' ? s.event!.options.map((t) => this.info(t)) : [],
      offer: ask === 'trade' && o ? { from: this.name(o.from), give: label(o.give), get: label(o.get), cash: o.cash } : null,
      range: [WEDDING_MIN * scale(s), WEDDING_MAX * scale(s)],
      stake: ask === 'maleta' ? SUITCASE * scale(s) : ask === 'culpa' ? BLAME * scale(s) : ask === 'puente' ? (s.perNight ? BRIDGE_NIGHTS : 1) : 0,
      best: ask === 'sell' && s.best ? { from: this.name(s.best.seat), k: s.best.k } : null,
      last: this.gone[seat] && still && together && !ask ? (s.phase === 'auction' ? 'Los inspectores no pujan.' : 'Esta vez los inspectores solo miran.') : this.lastText,
      result: over ? `${leaders(s).length > 1 ? 'Ganan' : 'Gana'} ${lista(leaders(s).map((i) => this.name(i)))}` : '',
    };
  }

  prefersLandscape(): boolean {
    return false;
  }
  destroy(): void {
    super.destroy();
    if (this.pulse) clearInterval(this.pulse);
    this.phones?.destroy();
  }
}

function summary(cfg: TableConfig, s: HState): Summary {
  const name = (i: number) => seatName(cfg.seats[i], cfg.seats);
  const top = leaders(s);
  return {
    line: cfg.seats.map((_, i) => i).sort((a, b) => worth(s, b) - worth(s, a) || (s.out?.[b] ?? 0) - (s.out?.[a] ?? 0)).map((i) => `${name(i)} ${isOut(s, i) ? 'inspector' : ptas(worth(s, i))}`).join(', '),
    leader: null,
    facts: [...(top.length === 1 ? [`Va ganando ${name(top[0])}`] : []), s.laps ? `Vuelta ${Math.min(s.laps, Math.max(...s.lap) + 1)} de ${s.laps}` : finale(s) ? `Recta final: quedan ${alive(s).length}` : `Ronda ${s.round}, hasta que quede uno`, `${s.owner.filter((o) => o < 0).length} pueblos en venta`, season(s) ? 'Es invierno' : 'Es verano'],
  };
}

/** Un hotel de playa con cuatro estrellas. */
export function facade(): string {
  const win = (x: number, y: number, on: boolean) => `<rect x="${x}" y="${y}" width="16" height="20" rx="2" fill="${on ? '#FFD473' : '#8FC3E0'}" stroke="#2B211B" stroke-width="2.5"/>`;
  return `<circle cx="162" cy="40" r="19" fill="#F7D046" stroke="#2B211B" stroke-width="3.5"/><path d="M0 146Q50 134 100 146T200 146V200H0Z" fill="#1F86B8"/><ellipse cx="96" cy="162" rx="84" ry="24" fill="#F4DFA8" stroke="#2B211B" stroke-width="3.5"/>
<rect x="48" y="62" width="60" height="98" fill="#fff" stroke="#2B211B" stroke-width="4"/><path d="M42 64Q78 24 114 64Z" fill="#2260B8" stroke="#2B211B" stroke-width="4"/><path d="M78 43V30" stroke="#2B211B" stroke-width="4"/>
<rect x="102" y="94" width="52" height="66" fill="#FFF3DC" stroke="#2B211B" stroke-width="4"/><path d="M96 96H160V86H96Z" fill="#D0663A" stroke="#2B211B" stroke-width="4"/>
${win(58, 72, true)}${win(82, 72, false)}${win(58, 100, false)}${win(82, 100, true)}${win(110, 104, true)}${win(132, 104, false)}${win(132, 130, true)}<rect x="66" y="130" width="22" height="30" rx="3" fill="#8E1C24" stroke="#2B211B" stroke-width="3"/><rect x="108" y="134" width="16" height="26" rx="3" fill="#2F7D6A" stroke="#2B211B" stroke-width="3"/>
<path d="M36 160Q32 134 26 122" stroke="#9B7349" stroke-width="6" fill="none"/><path d="M26 122Q10 112 4 126Q16 122 26 122Q14 130 14 142Q24 134 26 122Q40 128 42 140Q42 124 26 122Q36 108 46 114Q38 112 26 122Q22 106 10 106Q22 112 26 122" fill="#3F9150" stroke="#2B211B" stroke-width="2.5" stroke-linejoin="round"/>`;
}

function thumb(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="20" fill="#9ED3EA"/>${facade()}<text x="100" y="194" font-size="24" fill="#F7D046" stroke="#2B211B" stroke-width="4" paint-order="stroke" text-anchor="middle" font-family="sans-serif">★★★★</text></svg>`;
}

export const HOTEL: GameDef<HState> = {
  id: 'hotel',
  name: 'Pensión completa',
  min: 2,
  max: 6,
  create: (cfg, seed) => create(cfg.seats.length, { laps: cfg.variants.partida === 'uno' ? 0 : cfg.quick ? 2 : Number(cfg.variants.vueltas ?? 3), rise: cfg.quick ? RISE_FROM_QUICK : RISE_FROM, partners: cfg.variants.socios !== 'no', race: cfg.variants.movil === 'si', plus: true, perNight: true, doors: true, inspector: true, clock: true, dear: true, raw: cfg.variants.crudo !== 'no', loans: cfg.variants.crudo !== 'no', dirty: cfg.variants.corrupcion !== 'no', teach: cfg.variants.lecciones !== 'no', folk: cfg.variants.retos === 'no' ? undefined : cfg.seats.flatMap((x, i) => (x.kind === 'persona' ? [i] : [])) }, seed),
  summary,
  thumb,
  view: HotelView,
  boardW: 1920,
  preload: preloadMap,
};
