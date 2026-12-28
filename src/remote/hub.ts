/**
 * Centro de «Cada uno con su móvil». Vive en la tele (WebView) y es la única autoridad:
 * invitaciones de un uso, vinculación con cuatro cifras, sesiones por asiento, vistas privadas con
 * espera larga y órdenes en cola con acuse repetible. Es independiente del transporte: el plugin
 * nativo (o el servidor de desarrollo) solo le pasa peticiones HTTP y devuelve sus respuestas.
 *
 * Sin dependencias del DOM: se prueba en `tests/remote.test.ts`.
 */
import { IDENTITIES } from '../core/players';
import type { Command, CommandReply, JoinReply, PhoneView, RemoteReq, RemoteRes, SeatInfo } from './protocol';

/** Lo que pone cada juego: sus órdenes y la vista privada de cada asiento. */
export interface RemoteGame {
  /** Procesa una orden del asiento (ya identificado por su sesión). Síncrona: la cola es el propio hilo. */
  onCommand(seat: number, cmd: Command): CommandReply;
  /** Vista privada del asiento: solo lo suyo y lo público. */
  viewFor(seat: number): unknown;
  /** ¿Se ve mejor en apaisado? El móvil lo pide al poner el nombre, que es un toque del usuario. */
  prefersLandscape?(seat: number): boolean;
}

export interface JoinRequest {
  requestId: string;
  seat: number;
  digits: string;
  /** Nombre con el que la tele recuerda este móvil (si ya jugó antes), o null. */
  known: string | null;
}

export interface HubListener {
  joinRequested?(r: JoinRequest): void;
  /** `same`: es el mismo móvil que ya tenía ese asiento (no otra persona). */
  linked?(seat: number, same?: boolean): void;
  named?(seat: number, name: string): void;
  connection?(seat: number, online: boolean): void;
  /** Alguien de la sobremesa ha dicho que se sienta (o que hoy no): cambia «¿Quién juega?». */
  table?(): void;
}

/** Quien ha dicho «Sí, me siento» a la partida que prepara la tele. */
export interface SittingPhone {
  device: string;
  name: string;
  /** Su color y forma (índice en IDENTITIES): le acompaña toda la tarde. */
  identity: number;
}

/** Cuánto espera como mucho una consulta de cambios (el móvil vuelve a preguntar después). */
export const POLL_MS = 20_000;
/** Sin noticias de un móvil durante este tiempo, se le considera desconectado. */
export const OFFLINE_MS = 30_000;
/** Una invitación sin usar deja de valer (la tele genera otra al volver a enseñar el QR). */
export const INVITE_MS = 10 * 60_000;
const ACKS_MAX = 300;
const NAME_MAX = 16;

function token(bytes = 16): string {
  const a = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

function digits(): string {
  const a = new Uint32Array(1);
  globalThis.crypto.getRandomValues(a);
  return String(a[0] % 10000).padStart(4, '0');
}

/**
 * Nombre escrito en el móvil: NFC, sin controles, espacios compactados, de 1 a 16 letras
 * (grafemas, para que «José» o un emoji cuenten como uno). null si no vale.
 */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const s = raw.normalize('NFC').replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  const n = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? [...new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(s)].length : Array.from(s).length;
  return n <= NAME_MAX ? s : null;
}

interface Pending {
  seat: number;
  requestId: string;
  digits: string;
  state: 'wait' | 'ok' | 'no';
  session?: string;
  device: string;
}

/** Fallos seguidos al escribir el número de la tele antes de anular los números (contra tanteos). */
const CODE_TRIES = 8;
const DEVICES_MAX = 40;
const DEVICES = 'mc.devices';
/** Móviles que ya han jugado aquí: su identificador (que guarda el propio móvil) y su nombre. */
type Known = { name: string; t: number; identity?: number };
function loadDevices(): Map<string, Known> {
  try {
    const raw = globalThis.localStorage?.getItem(DEVICES);
    const o = raw ? (JSON.parse(raw) as Record<string, Known>) : {};
    return new Map(Object.entries(o).filter(([k, v]) => /^[0-9a-f]{16,64}$/.test(k) && v && typeof v.name === 'string'));
  } catch {
    return new Map();
  }
}

interface Poll {
  seat: number;
  after: number;
  resolve: (r: RemoteRes) => void;
  timer: ReturnType<typeof setTimeout>;
}

// Las sesiones se guardan en la propia tele (nunca salen de ella) para sobrevivir a un cierre de la app.
const STORE = 'mc.hub.';
function loadSessions(tableId: string): [string, number][] {
  try {
    const raw = globalThis.localStorage?.getItem(STORE + tableId);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is [string, number] => Array.isArray(x) && typeof x[0] === 'string' && Number.isInteger(x[1])) : [];
  } catch {
    return [];
  }
}
function saveSessions(tableId: string, list: [string, number][]): void {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return;
    // Solo se guarda la mesa en curso.
    for (let i = ls.length - 1; i >= 0; i--) {
      const k = ls.key(i);
      // La mesa fija ('mc.hub.carry') no es una partida: no se borra (antes se perdía al cerrar la app).
      if (k?.startsWith(STORE) && k !== STORE + tableId && k !== CARRY) ls.removeItem(k);
    }
    if (list.length) ls.setItem(STORE + tableId, JSON.stringify(list));
    else ls.removeItem(STORE + tableId);
  } catch {
    /* sin almacenamiento: solo se pierde la reconexión tras cerrar la app */
  }
}

/**
 * Sobremesa: los móviles de la mesa anterior siguen unidos a la tele, esperando. Al abrir otra mesa
 * (otra partida, la siguiente ronda de la tarde, otro juego), cada uno se sienta solo en el asiento
 * con su mismo nombre, sin escanear ni aceptar nada.
 *
 * Desde el 23-12-2026 (Javi) es la mesa fija: el móvil se conecta una vez y entra solo en cada juego,
 * sin preguntas; las bajas se dan solo desde la tele, y la tele recuerda la mesa aunque pasen días.
 * Solo se suelta un móvil que lleva dos meses sin aparecer.
 */
export const CARRY_MS = 60 * 24 * 60 * 60_000;
const CARRY = 'mc.hub.carry';
interface Carry {
  name: string;
  device: string;
  info: SeatInfo;
  t: number;
  /** Versión que el móvil debe confirmar en su consulta siguiente. */
  waitingRev?: number;
  /** Última vez que preguntó desde la sobremesa. */
  seen?: number;
  /** Su color y forma (índice en IDENTITIES). */
  identity?: number;
  /** Ha dicho «Sí, me siento» a la partida que prepara la tele. */
  sits?: boolean;
  /** Ha contestado (sí o no) a la partida que prepara la tele. */
  answered?: boolean;
  /** Cuándo y a qué juego dijo «Sí, me siento»: si la tele vuelve atrás y elige el mismo juego, no se le pregunta otra vez. */
  satAt?: number;
  satFor?: string;
  /** La tele empezó este juego sin él: sigue en la mesa para el siguiente. */
  missed?: string;
}

/** Índice en IDENTITIES de un asiento, por su forma (cada forma es de un solo color). */
function identityOf(info: SeatInfo): number | undefined {
  const k = IDENTITIES.findIndex((x) => x.shape === info.shape);
  return k >= 0 ? k : undefined;
}

function infoFor(seat: number, name: string, identity: number): SeatInfo {
  const id = IDENTITIES[identity] ?? IDENTITIES[0];
  return { seat, label: name || 'Jugador', name, color: id.color, dark: id.dark, colorName: id.colorName, shape: id.shape, shapeName: id.shapeName };
}
function loadCarry(now: number): Map<string, Carry> {
  try {
    const raw = globalThis.localStorage?.getItem(CARRY);
    const o = raw ? (JSON.parse(raw) as Record<string, Carry>) : {};
    return new Map(Object.entries(o).filter(([k, v]) => /^[0-9a-f]{16,64}$/.test(k) && v && typeof v.name === 'string' && v.info && /^[0-9a-f]{16,64}$/.test(v.device ?? '') && now - v.t < CARRY_MS).map(([k, v]) => [k, { ...v, waitingRev: undefined, sits: false, answered: false, seen: undefined }]));
  } catch {
    return new Map();
  }
}
/** Nombres comparables: sin mayúsculas, tildes ni espacios de más. */
export function sameName(a: string, b: string): boolean {
  const n = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
  return !!n(a) && n(a) === n(b);
}

export class RemoteHub {
  rev = 1;
  /** Mesa a la que pertenecen las sesiones (al cambiar de mesa se revocan todas). */
  tableId = '';
  phase: PhoneView['phase'] = 'lobby';
  paused = false;
  game: RemoteGame | null = null;
  seatInfo: (seat: number) => SeatInfo = (seat) => ({ seat, label: `Jugador ${seat + 1}`, name: '', color: '#888', dark: '#444', colorName: '', shape: '', shapeName: '' });
  /** Asientos que todavía no han puesto nombre desde su móvil. */
  needName = new Set<number>();
  listeners = new Set<HubListener>();
  /** Juego que la tele está preparando: los móviles de la sobremesa preguntan «¿Te sientas?». */
  calling: string | null = null;
  /** Página del volante mientras la tele tiene abierto un juego de conducir ('' si no). */
  private volante = '';

  private invites = new Map<string, { seat: number; t: number; code: string }>();
  /** Número de cuatro cifras de cada invitación, para entrar sin cámara (por ejemplo desde el icono). */
  private codes = new Map<string, string>();
  private codeFails = 0;
  private devices: Map<string, Known> = loadDevices();
  private seatDevice = new Map<number, string>();
  /** Móviles rechazados hace poco: no pueden volver a pedir sitio enseguida. */
  private refused = new Map<string, number>();
  private pending = new Map<string, Pending>();
  private sessions = new Map<string, number>();
  private seatSession = new Map<number, string>();
  private polls: Poll[] = [];
  private acks = new Map<string, { sig: string; res: RemoteRes }>();
  private seen = new Map<number, number>();
  private online = new Set<number>();
  private now: () => number;
  private carry: Map<string, Carry>;
  private carryPolls: { tok: string; resolve: (r: RemoteRes) => void; timer: ReturnType<typeof setTimeout> }[] = [];

  constructor(now: () => number = Date.now) {
    this.now = now;
    // Con mesa guardada, la numeración sigue por delante de la que recuerdan los móviles: si tras
    // reiniciar la tele coincidiera con la suya, se quedarían con la pantalla vieja.
    this.carry = loadCarry(now());
    if (this.carry.size) this.rev = Math.floor(now() / 1000);
  }

  private saveCarry(): void {
    try {
      const ls = globalThis.localStorage;
      if (!ls) return;
      if (this.carry.size) ls.setItem(CARRY, JSON.stringify(Object.fromEntries(this.carry)));
      else ls.removeItem(CARRY);
    } catch {
      /* sin almacenamiento: tras cerrar la app habrá que escanear otra vez */
    }
  }

  /** Los móviles de la mesa que se deja pasan a la sobremesa (siguen unidos, esperando). */
  private stash(): void {
    for (const [tok, seat] of this.sessions) {
      const info = this.seatInfo(seat);
      const device = this.seatDevice.get(seat) ?? '';
      // Sin identidad válida no se puede reconocer ni dar de baja: ese móvil no queda en la mesa
      // (tendrá que escanear otra vez). Los móviles de verdad siempre la mandan.
      if (!device) continue;
      const identity = identityOf(info);
      this.carry.set(tok, { name: info.name || info.label, device, info, t: this.now(), identity, ...(this.online.has(seat) ? { seen: this.now() } : {}) });
      // Su color y forma le siguen a la siguiente partida aunque no vuelva hasta mañana.
      if (device && this.devices.has(device)) this.rememberDevice(device, this.deviceName(device) ?? info.name, identity);
    }
    // Sus esperas se contestan «sin cambios»: vuelven a preguntar y ven la sobremesa.
    for (const p of [...this.polls]) this.endPoll(p, { status: 204 });
    this.saveCarry();
  }

  hasKnownDevices(): boolean { return this.devices.size > 0; }

  /** ¿Hay móviles esperando la siguiente partida? */
  hasCarry(): boolean {
    for (const [k, c] of this.carry) if (this.now() - c.t >= CARRY_MS) this.carry.delete(k);
    return this.carry.size > 0;
  }

  /**
   * Sienta solos a los móviles de la sobremesa en los asientos libres con su mismo nombre (el de la
   * mesa anterior o el que la tele recuerda de ese móvil). Devuelve los asientos ocupados así.
   */
  adopt(seats: { seat: number; name: string; device?: string }[]): number[] {
    const done: number[] = [];
    if (!this.hasCarry()) return done;
    for (const { seat, name, device } of seats) {
      if (this.seatSession.has(seat) || (!name && !device)) continue;
      let best: [string, Carry] | null = null;
      // Primero por el móvil (no falla aunque el nombre cambie); si el asiento no lo sabe, por el nombre.
      if (device) for (const e of this.carry) if (e[1].device === device && (!best || e[1].t > best[1].t)) best = e;
      if (!best && name) for (const e of this.carry) if ((sameName(e[1].name, name) || sameName(this.deviceName(e[1].device) ?? '', name)) && (!device || !e[1].device) && (!best || e[1].t > best[1].t)) best = e;
      if (!best) continue;
      const [tok, c] = best;
      this.carry.delete(tok);
      this.sessions.set(tok, seat);
      this.seatSession.set(seat, tok);
      if (c.device) this.seatDevice.set(seat, c.device);
      this.touch(seat);
      // Venía preguntando hasta ahora mismo: se le da por conectado (no hace falta la sala).
      if (this.now() - (c.seen ?? c.t) < POLL_MS * 2) this.online.add(seat);
      done.push(seat);
      for (const p of this.carryPolls.filter((x) => x.tok === tok)) this.endCarryPoll(p, { status: 204 });
    }
    if (done.length) {
      this.saveCarry();
      this.persist();
      for (const s of done) for (const l of this.listeners) l.linked?.(s, true);
    }
    return done;
  }

  private endCarryPoll(p: { tok: string; resolve: (r: RemoteRes) => void; timer: ReturnType<typeof setTimeout> }, res: RemoteRes): void {
    const i = this.carryPolls.indexOf(p);
    if (i < 0) return;
    this.carryPolls.splice(i, 1);
    clearTimeout(p.timer);
    p.resolve(res);
  }

  /** Espera de un móvil en la sobremesa: «esperando la siguiente partida». */
  private carryPoll(tok: string, after: number): RemoteRes | Promise<RemoteRes> | null {
    const c = this.carry.get(tok);
    if (!c) return null;
    if (this.now() - c.t >= CARRY_MS) {
      this.carry.delete(tok);
      this.saveCarry();
      return null;
    }
    const back = !this.carryOnline(c);
    c.seen = this.now();
    c.t = this.now();
    if (back) {
      // Entra solo en lo que la tele esté preparando, salvo que la tele le haya quitado el asiento.
      if (this.calling && !c.answered) c.sits = c.answered = true;
      queueMicrotask(() => {
        for (const l of this.listeners) l.table?.();
      });
    }
    c.waitingRev ??= ++this.rev;
    if (after !== c.waitingRev) {
      const v: PhoneView = { rev: c.waitingRev, seat: c.info, phase: 'lobby', askName: false, paused: false, game: null, waiting: true, ...(this.volante ? { volante: this.volante } : this.calling ? (c.sits ? { sitting: true, next: this.calling } : { next: this.calling, benched: true }) : c.missed ? { missed: c.missed } : c.sits ? { sitting: true } : {}) };
      return { status: 200, body: v };
    }
    for (const p of this.carryPolls.filter((x) => x.tok === tok)) this.endCarryPoll(p, { status: 204 });
    return new Promise<RemoteRes>((resolve) => {
      const p = { tok, resolve, timer: setTimeout(() => this.endCarryPoll(p, { status: 204 }), POLL_MS) };
      this.carryPolls.push(p);
    });
  }

  /**
   * La tele empieza (o deja) de preparar una partida: cada móvil de la sobremesa pregunta al momento
   * «¿Te sientas a jugar a…?» (Javi la quiere conservar, 22-12). Con null se deja de preguntar.
   */
  callTable(game: string | null): void {
    // La preparación puede adelantarse al minuto de resultados o seguir a «Guardar y salir».
    if (game && this.tableId) this.close();
    if (this.calling === game) return;
    this.calling = game;
    for (const c of this.carry.values()) {
      c.waitingRev = undefined;
      // Volver atrás en la tele no borra el «Sí» al mismo juego; otro juego se pregunta otra vez (Javi).
      if (!game) continue;
      c.missed = undefined;
      // La mesa fija: todos entran solos, sin contestar nada. Quien no está conectado entra al volver.
      c.sits = this.carryOnline(c);
      c.answered = c.sits;
    }
    for (const p of [...this.carryPolls]) this.endCarryPoll(p, { status: 204 });
    for (const l of this.listeners) l.table?.();
  }

  /** La tele abre (o cierra, con '') un juego de conducir: los móviles de la mesa pasan solos a ser volante. */
  alVolante(url: string): void {
    if (this.volante === url) return;
    this.volante = url;
    for (const c of this.carry.values()) c.waitingRev = undefined;
    for (const p of [...this.carryPolls]) this.endCarryPoll(p, { status: 204 });
  }

  /**
   * Empieza la partida que se preparaba. Los móviles que van a sentarse (`devices`) siguen esperando
   * un instante a que la partida los recoja; a los demás se les dice que esta vez juegan sin ellos.
   */
  begin(game: string, devices: string[]): void {
    const was = this.calling;
    this.calling = null;
    for (const c of this.carry.values()) {
      const joins = !!c.device && devices.includes(c.device);
      c.missed = was && !joins ? game : undefined;
      c.sits = joins;
      c.waitingRev = undefined;
    }
    for (const p of [...this.carryPolls]) this.endCarryPoll(p, { status: 204 });
    for (const l of this.listeners) l.table?.();
  }

  /** Los móviles de la mesa mientras la tele prepara partida, para enseñarlo en la tele. */
  tablePhones(): { id: string; device: string; name: string; state: 'pregunta' | 'si' | 'fuera'; online: boolean }[] {
    if (!this.calling) return [];
    return [...this.carry].map(([id, c]) => ({ id, device: c.device, name: c.name, state: c.sits ? 'si' : c.answered ? 'fuera' : 'pregunta', online: this.carryOnline(c) }));
  }

  /** ¿Ha preguntado hace poco este móvil de la mesa? Si no, la tele lo enseña sin conexión. */
  private carryOnline(c: Carry): boolean {
    return this.now() - (c.seen ?? 0) < POLL_MS * 2;
  }

  /** ¿Está conectado ahora el móvil de la mesa con esta identidad? */
  phoneOnline(device: string): boolean {
    return !!device && [...this.carry.values()].some((c) => c.device === device && this.carryOnline(c));
  }

  /** La tele vuelve a sentar a un móvil de la mesa al que había dejado fuera de esta partida. */
  resit(device: string): void {
    for (const [tok, c] of this.carry) {
      if (c.device !== device) continue;
      c.sits = c.answered = true;
      c.waitingRev = undefined;
      for (const p of this.carryPolls.filter((x) => x.tok === tok)) this.endCarryPoll(p, { status: 204 });
    }
    for (const l of this.listeners) l.table?.();
  }

  /**
   * Baja desde la tele: el móvil sale de la mesa y la tele lo olvida. Para volver tendrá que escanear
   * el código como la primera vez. Es la única forma de dejar la mesa (Javi, 23-12).
   */
  dropPhone(device: string): void {
    if (!device) return;
    for (const [tok, c] of [...this.carry]) {
      // También por su `id` de tablePhones: así se quita a uno que no está conectado o no tiene identidad.
      if (tok === device) device = c.device || device;
      if (c.device !== device && tok !== device) continue;
      this.carry.delete(tok);
      for (const p of this.carryPolls.filter((x) => x.tok === tok)) this.endCarryPoll(p, { status: 401, body: { error: 'baja' } });
    }
    this.devices.delete(device);
    try {
      globalThis.localStorage?.setItem(DEVICES, JSON.stringify(Object.fromEntries(this.devices)));
    } catch {
      /* sin almacenamiento */
    }
    this.saveCarry();
    for (const l of this.listeners) l.table?.();
  }

  /** Los móviles de la mesa que entran en la partida que prepara la tele. */
  sittingPhones(): SittingPhone[] {
    if (!this.calling) return [];
    return [...this.carry.values()]
      .filter((c) => c.sits)
      .map((c) => ({ device: c.device, name: c.name, identity: c.identity ?? identityOf(c.info) ?? 0 }))
      // Siempre en el mismo orden (el de los colores), para que cada uno salga en el mismo sitio en todos los juegos.
      .sort((a, b) => a.identity - b.identity || a.name.localeCompare(b.name));
  }

  /** «Sí, me siento» o «Hoy no» desde un móvil de la sobremesa. «Hoy no» lo suelta de la mesa. */
  private sit(req: RemoteReq): RemoteRes {
    const tok = this.bearer(req);
    const c = this.carry.get(tok);
    if (!c) return { status: 401, body: { error: 'sesión' } };
    const yes = this.body(req).sit === true;
    if (yes) {
      c.sits = !!this.calling;
      c.answered = !!this.calling;
      c.satAt = this.now();
      c.satFor = this.calling ?? undefined;
      c.missed = undefined;
      c.seen = this.now();
      c.waitingRev = undefined;
    }
    // Un «no» (de una página antigua del móvil) ya no lo suelta: las bajas se dan solo desde la tele.
    this.saveCarry();
    for (const p of this.carryPolls.filter((x) => x.tok === tok)) this.endCarryPoll(p, { status: 204 });
    for (const l of this.listeners) l.table?.();
    return { status: 200, body: { ok: true } };
  }

  /**
   * La tele ha quitado el asiento de este móvil (o no le cabe): esta partida no juega, pero sigue en
   * la mesa. Su móvil le deja pedir sitio con «Quiero jugar».
   */
  unsit(device: string): void {
    for (const [tok, c] of this.carry) {
      if (c.device !== device || !c.sits) continue;
      c.sits = false;
      c.answered = true;
      c.waitingRev = undefined;
      for (const p of this.carryPolls.filter((x) => x.tok === tok)) this.endCarryPoll(p, { status: 204 });
      for (const l of this.listeners) l.table?.();
    }
  }

  /**
   * Un móvil sentado se ha quedado sin conexión mientras la tele prepara la partida: pierde el asiento,
   * pero no por decisión de la tele, así que al volver se sienta solo otra vez.
   */
  away(device: string): void {
    for (const c of this.carry.values()) {
      if (c.device !== device || !c.sits) continue;
      c.sits = false;
      c.answered = false;
      c.waitingRev = undefined;
    }
  }

  /** ¿Sigue este móvil en la sobremesa? (No, si ha dicho «Me levanto».) */
  waitingPhone(device: string): boolean {
    return [...this.carry.values()].some((c) => c.device === device);
  }

  /** Móvil unido ahora a un asiento ('' si ninguno). */
  deviceAt(seat: number): string {
    return this.seatDevice.get(seat) ?? '';
  }

  // ---------- Desde la tele ----------

  /** Prepara el centro para una mesa. Si es otra mesa, revoca todo lo anterior. */
  open(tableId: string): void {
    if (this.tableId !== tableId) {
      this.stash();
      this.reset();
      this.tableId = tableId;
      // Si la app se cerró a mitad de partida, los móviles siguen valiendo al volver.
      for (const [s, seat] of loadSessions(tableId)) {
        this.sessions.set(s, seat);
        this.seatSession.set(seat, s);
      }
    }
  }

  private persist(): void {
    if (this.tableId) saveSessions(this.tableId, [...this.sessions]);
  }

  /** Pasa los móviles a la sobremesa y libera la partida. */
  close(): void {
    this.game = null;
    this.stash();
    this.reset();
    if (this.tableId) saveSessions(this.tableId, []);
    this.tableId = '';
    this.phase = 'lobby';
  }

  private reset(): void {
    for (const p of this.polls) {
      clearTimeout(p.timer);
      p.resolve({ status: 401, body: { error: 'cerrada' } });
    }
    this.paused = false;
    this.phase = 'lobby';
    this.polls = [];
    this.invites.clear();
    this.codes.clear();
    this.pending.clear();
    this.seatDevice.clear();
    this.sessions.clear();
    this.seatSession.clear();
    this.acks.clear();
    this.seen.clear();
    this.online.clear();
    this.needName.clear();
  }

  /** Invitación nueva para un asiento (anula las anteriores de ese asiento). Devuelve el código. */
  invite(seat: number): string {
    for (const [k, v] of this.invites)
      if (v.seat === seat) {
        this.invites.delete(k);
        this.codes.delete(v.code);
      }
    const t = token();
    let code = digits();
    while (this.codes.has(code)) code = digits();
    this.invites.set(t, { seat, t: this.now(), code });
    this.codes.set(code, t);
    this.codeFails = 0;
    return t;
  }

  /** Número de cuatro cifras que vale lo mismo que el QR de este asiento ('' si no hay). */
  codeFor(seat: number): string {
    for (const v of this.invites.values()) if (v.seat === seat) return v.code;
    return '';
  }

  /** Nombre con el que la tele recuerda un móvil. */
  deviceName(device: string): string | null {
    return this.devices.get(device)?.name || null;
  }

  private rememberDevice(device: string, name: string, identity?: number): void {
    if (!device) return;
    this.devices.set(device, { name, t: this.now(), identity: identity ?? this.devices.get(device)?.identity });
    const list = [...this.devices].sort((a, b) => b[1].t - a[1].t).slice(0, DEVICES_MAX);
    this.devices = new Map(list);
    try {
      globalThis.localStorage?.setItem(DEVICES, JSON.stringify(Object.fromEntries(list)));
    } catch {
      /* sin almacenamiento: el móvil tendrá que escribir su nombre otra vez */
    }
  }

  /** Retira las invitaciones sin usar (al quitar el QR de la pantalla). */
  dropInvites(): void {
    this.invites.clear();
    this.codes.clear();
  }

  /** La tele acepta o rechaza una solicitud tras comparar las cuatro cifras. */
  decide(requestId: string, approve: boolean): boolean {
    const p = [...this.pending.values()].find((x) => x.requestId === requestId && x.state === 'wait');
    if (!p) return false;
    if (!approve) {
      p.state = 'no';
      if (p.device) this.refused.set(p.device, this.now());
      return true;
    }
    // ¿Vuelve el mismo móvil o se sienta otro en ese sitio? Otro escribe su propio nombre.
    const same = !!p.device && this.seatDevice.get(p.seat) === p.device;
    this.revoke(p.seat);
    const s = token();
    p.state = 'ok';
    p.session = s;
    this.sessions.set(s, p.seat);
    this.seatSession.set(p.seat, s);
    this.needName.add(p.seat);
    if (p.device) {
      // Al volver por QR no debe quedar una segunda sesión esperando para el mismo móvil.
      for (const [tok, c] of this.carry) {
        if (c.device !== p.device) continue;
        this.carry.delete(tok);
        for (const poll of this.carryPolls.filter((x) => x.tok === tok)) this.endCarryPoll(poll, { status: 401 });
        this.saveCarry();
      }
      this.seatDevice.set(p.seat, p.device);
      // Se recuerda aunque aún no tenga nombre: así puede volver con «Sentarme».
      this.rememberDevice(p.device, this.deviceName(p.device) ?? '');
    }
    else this.seatDevice.delete(p.seat);
    this.persist();
    this.touch(p.seat);
    for (const l of this.listeners) l.linked?.(p.seat, same);
    // Un móvil conocido no tiene que volver a escribir su nombre.
    const known = p.device ? this.deviceName(p.device) : null;
    if (known && this.needName.has(p.seat)) {
      this.needName.delete(p.seat);
      for (const l of this.listeners) l.named?.(p.seat, known);
      this.publish();
    }
    return true;
  }

  /** Quita el acceso de un asiento (cambio de móvil, paso a máquina). */
  revoke(seat: number): void {
    const old = this.seatSession.get(seat);
    if (!old) return;
    this.sessions.delete(old);
    this.seatSession.delete(seat);
    this.seatDevice.delete(seat);
    this.persist();
    for (const p of this.polls.filter((x) => x.seat === seat)) this.endPoll(p, { status: 401, body: { error: 'revocada' } });
    this.setOnline(seat, false);
  }

  isLinked(seat: number): boolean {
    return this.seatSession.has(seat);
  }

  isOnline(seat: number): boolean {
    return this.online.has(seat);
  }

  /** Repasa quién sigue conectado (lo llama la tele de vez en cuando). */
  sweep(): void {
    const t = this.now();
    for (const seat of this.seatSession.keys()) {
      const live = this.polls.some((p) => p.seat === seat) || t - (this.seen.get(seat) ?? 0) < OFFLINE_MS;
      this.setOnline(seat, live);
    }
    for (const [k, v] of this.invites) if (t - v.t > INVITE_MS) this.invites.delete(k);
  }

  /** Hay cambios: todos los móviles que esperan reciben su vista nueva. */
  /** Manda la vista nueva a los móviles que esperan. `solo`: a quién le interesa ya; los demás la verán en su siguiente consulta. */
  publish(solo?: readonly number[]): void {
    this.rev++;
    for (const p of [...this.polls]) if (!solo || solo.includes(p.seat)) this.endPoll(p, { status: 200, body: this.view(p.seat) });
  }

  view(seat: number): PhoneView {
    return {
      rev: this.rev,
      seat: this.seatInfo(seat),
      phase: this.phase,
      askName: this.needName.has(seat),
      paused: this.paused,
      game: this.phase === 'game' && this.game ? this.game.viewFor(seat) : null,
      landscape: this.game?.prefersLandscape?.(seat) ?? false,
    };
  }

  // ---------- Desde los móviles ----------

  async handle(req: RemoteReq): Promise<RemoteRes> {
    try {
      return await this.route(req);
    } catch {
      return { status: 400, body: { error: 'petición' } };
    }
  }

  private route(req: RemoteReq): RemoteRes | Promise<RemoteRes> {
    const route = `${req.method} ${req.path}`;
    switch (route) {
      case 'POST /v1/join':
        return this.join(req);
      case 'POST /v1/back':
        return this.back(req);
      case 'POST /v1/hello':
        return this.hello(req);
      case 'POST /v1/claim':
        return this.claim(req);
      case 'POST /v1/sit':
        return this.sit(req);
      case 'GET /v1/view':
        return this.poll(req);
      case 'POST /v1/cmd':
        return this.command(req);
      case 'POST /v1/leave': {
        const seat = this.auth(req);
        if (seat === null) return { status: 401, body: { error: 'sesión' } };
        this.revoke(seat);
        return { status: 200, body: { ok: true } };
      }
      default:
        return { status: 404, body: { error: 'ruta' } };
    }
  }

  private body(req: RemoteReq): Record<string, unknown> {
    if (req.body.length > 4096) throw new Error('grande');
    const b: unknown = req.body ? JSON.parse(req.body) : {};
    if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Error('forma');
    return b as Record<string, unknown>;
  }

  private bearer(req: RemoteReq): string {
    const m = /^Bearer ([0-9a-f]{16,64})$/.exec(req.auth.trim());
    return m ? m[1] : '';
  }

  private auth(req: RemoteReq): number | null {
    const seat = this.sessions.get(this.bearer(req));
    if (seat === undefined) return null;
    this.touch(seat);
    return seat;
  }

  private deviceOf(b: Record<string, unknown>): string {
    return typeof b.device === 'string' && /^[0-9a-f]{16,64}$/.test(b.device) ? b.device : '';
  }

  private join(req: RemoteReq): RemoteRes {
    const b = this.body(req);
    let inv = b.invite;
    if (typeof b.code === 'string') {
      // El número de la tele: pocos intentos, y si se tantea demasiado se anulan los números.
      if (this.codeFails >= CODE_TRIES) return { status: 429, body: { error: 'Demasiados intentos. En la tele, pulsa «Otro código».' } };
      inv = this.codes.get(b.code.trim());
      if (!inv) {
        this.codeFails++;
        return { status: 410, body: { error: 'Ese número no es el de la tele. Míralo otra vez.' } };
      }
    }
    return this.start(inv, this.deviceOf(b));
  }

  /**
   * Lo que ya es de este móvil: su asiento en la partida en curso o su sitio en la sobremesa. Sirve
   * para volver tras perder la sesión (memoria del navegador borrada, pestaña recargada…) sin que
   * nadie toque la tele.
   */
  private reclaim(device: string, carry = true): RemoteRes | null {
    for (const [seat, dev] of this.seatDevice) {
      const tok = this.seatSession.get(seat);
      if (dev === device && tok) return { status: 200, body: { session: tok, seat: this.seatInfo(seat) } };
    }
    if (carry) for (const [tok, c] of this.carry) if (c.device === device) return { status: 200, body: { session: tok, seat: c.info } };
    return null;
  }

  /**
   * Vuelta automática de un móvil conocido: recupera lo suyo o, si la tele está preparando partida,
   * se sienta. Nunca ocupa el asiento que la tele está llamando para otra persona.
   */
  private back(req: RemoteReq): RemoteRes {
    const device = this.deviceOf(this.body(req));
    if (!device || !this.devices.has(device)) return { status: 404, body: { error: 'La tele no conoce este móvil todavía.' } };
    const mine = this.reclaim(device);
    if (mine) return mine;
    // Conocido y sin sitio: vuelve a la mesa (y entra solo en lo que la tele esté preparando).
    return this.sitDown(device);
  }

  /** Un móvil que ya jugó aquí pide sitio con un toque: ocupa el asiento que la tele está llamando. */
  private hello(req: RemoteReq): RemoteRes {
    const device = this.deviceOf(this.body(req));
    if (!device || !this.devices.has(device)) return { status: 404, body: { error: 'La tele no conoce este móvil todavía: escribe el número que sale en la tele.' } };
    if (this.now() - (this.refused.get(device) ?? 0) < 60_000) return { status: 403, body: { error: 'La tele ha rechazado este móvil. Espera un momento.' } };
    // Si ya tiene asiento en la partida, vuelve a él (no ocupa el de otro). Desde la sobremesa sí
    // puede ocupar el asiento que la tele está llamando.
    const mine = this.reclaim(device, false);
    if (mine) return mine;
    let best: [string, { seat: number; t: number }] | null = null;
    for (const e of this.invites) if (this.now() - e[1].t <= INVITE_MS && (!best || e[1].t > best[1].t)) best = e;
    // Un móvil conocido entra sin cuatro cifras (decisión de Javi): directo al asiento que se llama…
    if (best) return this.start(best[0], device, true);
    // …o, si la tele está preparando una partida, a «¿Quién juega?».
    return this.sitDown(device);
  }

  /** Un móvil conocido se sienta a la partida que prepara la tele, sin códigos. */
  private sitDown(device: string): RemoteRes {
    let tok = [...this.carry].find(([, c]) => c.device === device)?.[0];
    if (!tok) {
      tok = token();
      const known = this.devices.get(device);
      const identity = known?.identity ?? 0;
      const name = known?.name || 'Jugador';
      this.carry.set(tok, { name, device, info: infoFor(0, name, identity), t: this.now(), identity });
    }
    const c = this.carry.get(tok)!;
    c.sits = !!this.calling;
    c.answered = c.sits;
    c.satAt = this.now();
    c.satFor = this.calling ?? undefined;
    c.seen = this.now();
    c.waitingRev = undefined;
    this.saveCarry();
    for (const l of this.listeners) l.table?.();
    return { status: 200, body: { session: tok, seat: c.info } };
  }

  private start(inv: unknown, device: string, auto = false): RemoteRes {
    const v = typeof inv === 'string' ? this.invites.get(inv) : undefined;
    if (!v || this.now() - v.t > INVITE_MS) return { status: 410, body: { error: 'Este código ya no vale. Pide otro en la tele.' } };
    // Un solo uso: un segundo escaneo del mismo QR ya no puede apropiarse del asiento.
    this.invites.delete(inv as string);
    this.codes.delete(v.code);
    for (const [k, p] of this.pending) if (p.seat === v.seat && p.state === 'wait') this.pending.delete(k);
    const pend: Pending = { seat: v.seat, requestId: token(8), digits: digits(), state: 'wait', device };
    const key = token();
    this.pending.set(key, pend);
    const known = device ? this.deviceName(device) : null;
    if (auto && device) {
      // Móvil conocido: se sienta sin comparar cifras.
      this.decide(pend.requestId, true);
      this.pending.delete(key);
      return { status: 200, body: { session: pend.session, seat: this.seatInfo(v.seat) } };
    }
    for (const l of this.listeners) l.joinRequested?.({ requestId: pend.requestId, seat: pend.seat, digits: pend.digits, known });
    const reply: JoinReply = { pending: key, digits: pend.digits, seat: this.seatInfo(v.seat) };
    return { status: 200, body: reply };
  }

  private claim(req: RemoteReq): RemoteRes {
    const key = this.bearer(req);
    const p = this.pending.get(key);
    if (!p) return { status: 410, body: { error: 'Este código ya no vale. Pide otro en la tele.' } };
    if (p.state === 'wait') return { status: 202, body: { wait: true } };
    this.pending.delete(key);
    if (p.state === 'no' || !p.session || this.seatSession.get(p.seat) !== p.session) return { status: 410, body: { error: 'La tele no ha aceptado este móvil. Pide otro código.' } };
    return { status: 200, body: { session: p.session, seat: this.seatInfo(p.seat) } };
  }

  private poll(req: RemoteReq): RemoteRes | Promise<RemoteRes> {
    const seat = this.auth(req);
    const after = Number(new URLSearchParams(req.query).get('after') ?? 0) || 0;
    if (seat === null) return this.carryPoll(this.bearer(req), after) ?? { status: 401, body: { error: 'sesión' } };
    this.setOnline(seat, true);
    // Si el móvil trae un número mayor, la tele se ha reiniciado (la cuenta empieza otra vez):
    // se le contesta ya, o se quedaría esperando para siempre en «Conectando…».
    if (after !== this.rev) return { status: 200, body: this.view(seat) };
    // Una sola espera por móvil: la anterior se contesta «sin cambios».
    for (const p of this.polls.filter((x) => x.seat === seat)) this.endPoll(p, { status: 204 });
    return new Promise<RemoteRes>((resolve) => {
      const p: Poll = { seat, after, resolve, timer: setTimeout(() => this.endPoll(p, { status: 204 }), POLL_MS) };
      this.polls.push(p);
    });
  }

  private endPoll(p: Poll, res: RemoteRes): void {
    const i = this.polls.indexOf(p);
    if (i < 0) return;
    this.polls.splice(i, 1);
    clearTimeout(p.timer);
    this.seen.set(p.seat, this.now());
    p.resolve(res);
  }

  private command(req: RemoteReq): RemoteRes {
    const seat = this.auth(req);
    // Una orden en vuelo de la partida anterior no invalida una sesión en espera.
    if (seat === null && this.carry.has(this.bearer(req))) return { status: 409, body: { ok: false, msg: 'La partida ha terminado.' } };
    if (seat === null) return { status: 401, body: { error: 'sesión' } };
    const b = this.body(req);
    const id = b.commandId;
    const cmd = b.cmd as Command | undefined;
    if (typeof id !== 'string' || id.length > 40 || !cmd || typeof cmd !== 'object' || typeof cmd.t !== 'string') return { status: 400, body: { error: 'orden' } };
    // Acuse repetible: la misma orden repetida (reintento tras perder la respuesta) no se aplica dos veces.
    const ackKey = `${this.bearer(req)}:${id}`;
    const sig = JSON.stringify(cmd);
    const prev = this.acks.get(ackKey);
    if (prev) return prev.sig === sig ? prev.res : { status: 409, body: { ok: false, msg: 'Orden repetida con otro contenido.' } };
    let res: RemoteRes;
    if (cmd.t === 'name') res = this.setName(seat, cmd.name);
    else if (this.phase !== 'game' || !this.game) res = { status: 200, body: { ok: false, msg: 'La partida aún no ha empezado.' } satisfies CommandReply };
    else res = { status: 200, body: this.game.onCommand(seat, cmd) };
    this.acks.set(ackKey, { sig, res });
    if (this.acks.size > ACKS_MAX) this.acks.delete(this.acks.keys().next().value as string);
    return res;
  }

  private setName(seat: number, raw: unknown): RemoteRes {
    const name = raw === null ? '' : cleanName(raw);
    if (name === null) return { status: 200, body: { ok: false, msg: `Escribe un nombre de 1 a ${NAME_MAX} letras.` } satisfies CommandReply };
    this.needName.delete(seat);
    const dev = this.seatDevice.get(seat);
    if (dev && name) this.rememberDevice(dev, name);
    for (const l of this.listeners) l.named?.(seat, name);
    this.publish();
    return { status: 200, body: { ok: true } satisfies CommandReply };
  }

  private touch(seat: number): void {
    this.seen.set(seat, this.now());
  }

  private setOnline(seat: number, on: boolean): void {
    if (this.online.has(seat) === on) return;
    if (on) this.online.add(seat);
    else this.online.delete(seat);
    for (const l of this.listeners) l.connection?.(seat, on);
  }
}

/** Un solo centro para toda la app: sobrevive al salir al menú y volver a la misma mesa. */
let hub: RemoteHub | null = null;
export function getHub(): RemoteHub {
  hub ??= new RemoteHub();
  return hub;
}
