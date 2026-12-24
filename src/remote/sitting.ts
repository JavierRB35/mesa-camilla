/**
 * La mesa fija (Javi, 23-12-2026): el móvil se conecta una vez y queda en la mesa. Al preparar una
 * partida, los móviles conectados aparecen solos en «¿Quién juega?», con su nombre, su color y su
 * forma, y al empezar entran sin códigos ni preguntas. Las bajas y los huecos se gestionan solo desde
 * la tele. Quien no está conectado sale en el aviso de la tele y entra en cuanto vuelve.
 */
import { getHub, sameName, type HubListener, type SittingPhone } from './hub';
import { startServer } from './transport';
import type { Seat } from '../core/players';

/**
 * ¿Es este el asiento de ese móvil? Por su identidad; un móvil sin identidad (un cliente que no la
 * manda) se reconoce por el nombre con el que se sentó, para no sentarlo dos veces ni darlo por sentado.
 */
function seatOf(s: Seat | null, p: { device: string; name: string }): boolean {
  if (!s) return false;
  return p.device ? s.device === p.device : !!s.fromPhone && !s.device && sameName(s.name, p.name);
}

/** La tele empieza a preparar `game`: pregunta a la sobremesa. Devuelve si hay a quién preguntar. */
export function callTable(game: string): boolean {
  const hub = getHub();
  hub.callTable(game);
  if (!hub.hasCarry() && !hub.hasKnownDevices()) return false;
  // Tras cerrar la app, la sobremesa sigue guardada pero el servidor no: se vuelve a abrir.
  void startServer(hub).catch(() => undefined);
  return true;
}

/** La tele deja de preparar partida (empieza una, o se vuelve al inicio). */
export function endCall(): void {
  getHub().callTable(null);
}

/** Avisa cuando cambia la mesa: alguien entra, vuelve, se queda sin conexión o la tele lo quita. */
export function onSitting(fn: () => void): () => void {
  const hub = getHub();
  const l: HubListener = { table: fn };
  hub.listeners.add(l);
  // Quedarse sin conexión no avisa: se mira cada pocos segundos y solo se repinta si cambia.
  const sig = () => hub.tablePhones().map((p) => `${p.device}${p.online ? 1 : 0}`).join();
  let last = sig();
  const timer = setInterval(() => {
    const now = sig();
    if (now === last) return;
    last = now;
    fn();
  }, 5000);
  return () => {
    clearInterval(timer);
    hub.listeners.delete(l);
  };
}

/**
 * Sienta en `seats` a los móviles de la mesa que están conectados. La primera vez que llega uno, los asientos
 * de personas puestos por defecto (sin móvil) se vacían: la mesa la forman los que se sientan. Las
 * máquinas se quedan. Devuelve true si ha cambiado algo.
 */
export function seatPhones(seats: (Seat | null)[]): boolean {
  const hub = getHub();
  if (!hub.calling) return false;
  let changed = false;
  // A quien la tele ha dado de baja se le quita el asiento.
  for (let i = 0; i < seats.length; i++) {
    const d = seats[i]?.device;
    if (d && seats[i]?.fromPhone && !hub.waitingPhone(d)) {
      seats[i] = null;
      changed = true;
    }
  }
  // Quien se queda sin conexión deja su asiento libre y sale en «Sin conexión»; al volver, se sienta solo.
  for (let i = 0; i < seats.length; i++) {
    const s = seats[i];
    if (s?.device && s.fromPhone && !hub.phoneOnline(s.device)) {
      hub.away(s.device);
      seats[i] = null;
      changed = true;
    }
  }
  const phones = hub.sittingPhones();
  if (!phones.length) return changed;
  const fresh = phones.filter((p) => !seats.some((s) => seatOf(s, p)));
  if (!fresh.length) return changed;
  if (!seats.some((s) => s?.device)) {
    for (let i = 0; i < seats.length; i++) {
      const s = seats[i];
      // Si un asiento por defecto ya tiene su nombre, se queda (y se le pone el móvil abajo).
      // Los que alguien puso a mano se quedan: solo se van los que la tele propuso sin preguntar.
      if (s?.kind === 'persona' && !s.fromPhone && !s.picked && !fresh.some((p) => sameName(p.name, s.name))) {
        seats[i] = null;
        changed = true;
      }
    }
  }
  const used = (skip: number) => new Set(seats.flatMap((x, j) => (x && j !== skip ? [x.identity] : [])));
  for (const p of fresh) {
    let i = seats.findIndex((s) => s?.kind === 'persona' && !s.device && sameName(s.name, p.name));
    // Sin identidad no se puede distinguir de otro: su asiento no lleva móvil y entra por el nombre.
    if (i < 0) i = seats.findIndex((s) => !s);
    if (i < 0) {
      // Mesa llena: su móvil le dice que esta vez no hay sitio y sigue en la mesa para la siguiente.
      hub.unsit(p.device);
      continue;
    }
    const taken = used(i);
    const identity = !taken.has(p.identity) ? p.identity : [0, 1, 2, 3, 4, 5].find((k) => !taken.has(k)) ?? 0;
    seats[i] = { kind: 'persona', name: p.name, identity, fromPhone: true, ...(p.device ? { device: p.device } : {}) };
    changed = true;
  }
  return changed;
}

/**
 * Al seguir una partida guardada: cada móvil de la mesa vuelve a SU asiento, y solo a ese: el que
 * lleva su móvil o, si la partida no lo sabe, el de una persona con su mismo nombre. Nadie ocupa el
 * asiento de otra persona (le pasó a Javi el 23-12: «Ana» se sentó en el de «Marta», que iba
 * ganando); eso se elige en la tele, desde la pausa. Devuelve true si ha cambiado algo.
 */
export function seatResumed(seats: Seat[]): boolean {
  const hub = getHub();
  if (!hub.calling) return false;
  let changed = false;
  for (const p of hub.sittingPhones()) {
    if (seats.some((s) => seatOf(s, p))) continue;
    const i = seats.findIndex((s) => s.kind === 'persona' && !s.device && sameName(s.name, p.name));
    if (i < 0) continue;
    seats[i] = { ...seats[i], name: p.name, fromPhone: true, ...(p.device ? { device: p.device } : {}) };
    changed = true;
  }
  return changed;
}

/** Móviles de la mesa conectados que no tienen asiento propio en estos asientos. */
export function strangers(seats: readonly Seat[]): SittingPhone[] {
  return getHub().sittingPhones().filter((p) => !seats.some((s) => seatOf(s, p)) && !seats.some((s) => s.kind === 'persona' && !s.device && sameName(s.name, p.name)));
}

/** El asiento `s` lo juega ahora el móvil `p`. Si era de otra persona, se guarda su nombre para devolvérselo. */
export function lendSeat(s: Seat, p: { device: string; name: string }): Seat {
  return { ...s, ...(sameName(s.name, p.name) ? {} : { was: s.was ?? s.name }), name: p.name, fromPhone: true, ...(p.device ? { device: p.device } : {}) };
}

/** El asiento vuelve al mando: sin móvil y con el nombre que tenía antes de prestarlo. */
export function remoteSeat(s: Seat): Seat {
  return s.kind === 'persona' ? { kind: 'persona', name: s.was ?? s.name, identity: s.identity } : s;
}

/** Personas de la partida que aún no tienen móvil: en una partida con móviles, cada una necesita el suyo. */
export const withoutPhone = (seats: readonly Seat[]): Seat[] => seats.filter((s) => s.kind === 'persona' && !s.device);

/**
 * Aviso al seguir una partida guardada. `movil`: si la partida ya se jugaba con móviles. Una partida
 * con el mando sigue con el mando salvo que todas sus personas tengan su móvil en la mesa.
 */
export function resumeLine(seats: readonly Seat[], movil = true): string {
  const list = getHub().tablePhones();
  if (!list.length) return '';
  const copy = seats.map((s) => ({ ...s }));
  seatResumed(copy);
  const back = copy.filter((s, i) => s.device && !seats[i].device).map((s) => s.name);
  if (!movil && (!back.length || withoutPhone(copy).length)) return list.some((p) => p.online) ? 'Esta partida se juega con el mando. Para pasarla a los móviles: Menú y «Jugar con los móviles».' : '';
  const sat = back.length ? `${back.length === 1 ? 'Entra' : 'Entran'} con su móvil: ${back.join(', ')}.` : '';
  const off = list.filter((p) => !p.online && copy.some((s) => seatOf(s, p))).map((p) => p.name);
  return [sat, off.length ? fit('Sin conexión: ', off) : ''].filter(Boolean).join(' ');
}

/** Letras que caben en las dos líneas del aviso de la tele (36 px, entre los botones de abajo). */
const LINE_MAX = 64;

/** «Marta», «Marta y Lucía», «Marta, Lucía y 3 más»: los nombres que quepan tras `head`. */
function fit(head: string, names: string[]): string {
  const join = (list: string[], more: number) => {
    const all = more ? [...list, `${more} más`] : list;
    return all.length === 1 ? all[0] : `${all.slice(0, -1).join(', ')} y ${all.at(-1)}`;
  };
  for (let n = names.length; n > 0; n--) {
    const text = head + join(names.slice(0, n), names.length - n);
    if (text.length <= LINE_MAX || n === 1) return text;
  }
  return '';
}

/**
 * Aviso para la tele mientras prepara partida: qué móviles de la mesa no están conectados (entrarán
 * solos al volver) o, si están todos, a quién ha dejado la tele fuera de esta partida. Quien juega se
 * ve en su asiento. Dos líneas como mucho; si no caben los nombres, «y 3 más». Nunca se corta.
 */
export function phonesLine(seats: readonly (Seat | null)[]): string {
  const list = getHub().tablePhones();
  if (!list.length) return '';
  const out = list.filter((p) => !seats.some((s) => seatOf(s, p)));
  const off = out.filter((p) => !p.online).map((p) => p.name);
  if (off.length) return fit('Sin conexión: ', off);
  const benched = out.map((p) => p.name);
  if (benched.length) return fit('Esta partida no juega: ', benched);
  return 'Móviles: todos en la mesa ✓';
}

/**
 * Quien pide en la tele sentar un móvil en un asiento libre ya ha visto quién más hay: esas personas
 * se quedan, aunque la tele las hubiera propuesto por defecto (en Damas, «Móvil nuevo» quitó a dos).
 */
export function keepSeats(seats: readonly (Seat | null)[]): void {
  for (const s of seats) if (s?.kind === 'persona' && !s.device) s.picked = true;
}

/** Móviles de la mesa que no están conectados ahora. */
export function pendingPhones(): string[] {
  return getHub().tablePhones().filter((p) => !p.online).map((p) => p.name);
}

/** Móviles de la mesa conectados a los que la tele ha dejado fuera de esta partida (para volver a sentarlos). */
export function benchedPhones(seats: readonly (Seat | null)[]): { device: string; name: string }[] {
  return getHub().tablePhones().filter((p) => p.online && p.device && !seats.some((s) => seatOf(s, p)));
}

/** Móviles de la mesa sin conexión: desde la tele se les puede quitar de la mesa (no van a contestar). */
export function offlinePhones(): { id: string; name: string }[] {
  return getHub().tablePhones().filter((p) => !p.online).map((p) => ({ id: p.id, name: p.name }));
}

/**
 * Antes de empezar ya no se pregunta nada: quien no está conectado no tiene asiento y se juega sin
 * esperarle (lo aprobó Javi el 23-12); su móvil entra solo en el siguiente juego.
 */
export async function readyToStart(_app?: unknown, _seats?: unknown): Promise<boolean> {
  return true;
}
