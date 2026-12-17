/**
 * Centro de «Cada uno con su móvil». Vive en la tele (WebView) y es la única autoridad:
 * invitaciones de un uso, vinculación con cuatro cifras, sesiones por asiento, vistas privadas con
 * espera larga y órdenes en cola con acuse repetible. Es independiente del transporte: el plugin
 * nativo (o el servidor de desarrollo) solo le pasa peticiones HTTP y devuelve sus respuestas.
 *
 * Sin dependencias del DOM: se prueba en `tests/remote.test.ts`.
 */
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
}

export interface HubListener {
  joinRequested?(r: JoinRequest): void;
  linked?(seat: number): void;
  named?(seat: number, name: string): void;
  connection?(seat: number, online: boolean): void;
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
      if (k?.startsWith(STORE) && k !== STORE + tableId) ls.removeItem(k);
    }
    if (list.length) ls.setItem(STORE + tableId, JSON.stringify(list));
    else ls.removeItem(STORE + tableId);
  } catch {
    /* sin almacenamiento: solo se pierde la reconexión tras cerrar la app */
  }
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

  private invites = new Map<string, { seat: number; t: number }>();
  private pending = new Map<string, Pending>();
  private sessions = new Map<string, number>();
  private seatSession = new Map<number, string>();
  private polls: Poll[] = [];
  private acks = new Map<string, { sig: string; res: RemoteRes }>();
  private seen = new Map<number, number>();
  private online = new Set<number>();
  private now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  // ---------- Desde la tele ----------

  /** Prepara el centro para una mesa. Si es otra mesa, revoca todo lo anterior. */
  open(tableId: string): void {
    if (this.tableId !== tableId) {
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

  /** Cierra la mesa: los móviles ven «la mesa se ha cerrado» y sus sesiones dejan de valer. */
  close(): void {
    this.phase = 'closed';
    this.game = null;
    this.publish();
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
    this.polls = [];
    this.invites.clear();
    this.pending.clear();
    this.sessions.clear();
    this.seatSession.clear();
    this.acks.clear();
    this.seen.clear();
    this.online.clear();
    this.needName.clear();
  }

  /** Invitación nueva para un asiento (anula las anteriores de ese asiento). Devuelve el código. */
  invite(seat: number): string {
    for (const [k, v] of this.invites) if (v.seat === seat) this.invites.delete(k);
    const t = token();
    this.invites.set(t, { seat, t: this.now() });
    return t;
  }

  /** Retira las invitaciones sin usar (al quitar el QR de la pantalla). */
  dropInvites(): void {
    this.invites.clear();
  }

  /** La tele acepta o rechaza una solicitud tras comparar las cuatro cifras. */
  decide(requestId: string, approve: boolean): boolean {
    const p = [...this.pending.values()].find((x) => x.requestId === requestId && x.state === 'wait');
    if (!p) return false;
    if (!approve) {
      p.state = 'no';
      return true;
    }
    this.revoke(p.seat);
    const s = token();
    p.state = 'ok';
    p.session = s;
    this.sessions.set(s, p.seat);
    this.seatSession.set(p.seat, s);
    this.needName.add(p.seat);
    this.persist();
    this.touch(p.seat);
    for (const l of this.listeners) l.linked?.(p.seat);
    return true;
  }

  /** Quita el acceso de un asiento (cambio de móvil, paso a máquina). */
  revoke(seat: number): void {
    const old = this.seatSession.get(seat);
    if (!old) return;
    this.sessions.delete(old);
    this.seatSession.delete(seat);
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
  publish(): void {
    this.rev++;
    for (const p of [...this.polls]) this.endPoll(p, { status: 200, body: this.view(p.seat) });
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
      case 'POST /v1/claim':
        return this.claim(req);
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

  private join(req: RemoteReq): RemoteRes {
    const inv = this.body(req).invite;
    const v = typeof inv === 'string' ? this.invites.get(inv) : undefined;
    if (!v || this.now() - v.t > INVITE_MS) return { status: 410, body: { error: 'Este código ya no vale. Pide otro en la tele.' } };
    // Un solo uso: un segundo escaneo del mismo QR ya no puede apropiarse del asiento.
    this.invites.delete(inv as string);
    for (const [k, p] of this.pending) if (p.seat === v.seat && p.state === 'wait') this.pending.delete(k);
    const pend: Pending = { seat: v.seat, requestId: token(8), digits: digits(), state: 'wait' };
    const key = token();
    this.pending.set(key, pend);
    for (const l of this.listeners) l.joinRequested?.({ requestId: pend.requestId, seat: pend.seat, digits: pend.digits });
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
    if (seat === null) return { status: 401, body: { error: 'sesión' } };
    const after = Number(new URLSearchParams(req.query).get('after') ?? 0) || 0;
    this.setOnline(seat, true);
    if (after < this.rev) return { status: 200, body: this.view(seat) };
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
