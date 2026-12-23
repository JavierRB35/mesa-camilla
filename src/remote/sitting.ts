/**
 * La mesa de la tarde: al preparar una partida, los móviles que siguen en la sobremesa preguntan al
 * momento «¿Te sientas a jugar a…?». Quien dice «Sí» aparece solo en «¿Quién juega?», con su nombre,
 * su color y su forma, y al empezar entra sin códigos. Quien dice «Hoy no» se levanta de la mesa (la
 * tele recuerda su móvil: la próxima vez entra con «Sentarme»). La tele enseña quién falta por
 * contestar y avisa antes de empezar sin esperar a alguien.
 */
import { getHub, sameName, type HubListener } from './hub';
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

/** Avisa cuando alguien de la sobremesa contesta. Devuelve cómo dejar de escuchar. */
export function onSitting(fn: () => void): () => void {
  const hub = getHub();
  const l: HubListener = { table: fn };
  hub.listeners.add(l);
  return () => hub.listeners.delete(l);
}

/**
 * Sienta en `seats` a quienes han dicho «Sí, me siento». La primera vez que llega uno, los asientos
 * de personas puestos por defecto (sin móvil) se vacían: la mesa la forman los que se sientan. Las
 * máquinas se quedan. Devuelve true si ha cambiado algo.
 */
export function seatPhones(seats: (Seat | null)[]): boolean {
  const hub = getHub();
  if (!hub.calling) return false;
  let changed = false;
  // Quien se ha levantado desde su móvil deja libre su asiento.
  for (let i = 0; i < seats.length; i++) {
    const d = seats[i]?.device;
    if (d && seats[i]?.fromPhone && !hub.waitingPhone(d)) {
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
      if (s?.kind === 'persona' && !s.fromPhone && !fresh.some((p) => sameName(p.name, s.name))) {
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

/** Letras que caben en las dos líneas del aviso de la tele (36 px, entre los botones de abajo). */
const LINE_MAX = 64;

/**
 * Aviso para la tele mientras prepara partida: a quién se espera todavía. Quien ya juega se ve en su
 * asiento, así que aquí solo salen los nombres que faltan; si no caben, «y 3 más». Nunca se corta.
 */
export function phonesLine(seats: readonly (Seat | null)[]): string {
  const list = getHub().tablePhones();
  if (!list.length) return '';
  const waiting = list.filter((p) => p.state === 'pregunta' && !seats.some((s) => seatOf(s, p))).map((p) => p.name);
  if (!waiting.length) return 'Móviles: todos han contestado ✓';
  const head = 'Contestando en su móvil: ';
  const join = (names: string[], more: number) => {
    const all = more ? [...names, `${more} más`] : names;
    return all.length === 1 ? all[0] : `${all.slice(0, -1).join(', ')} y ${all.at(-1)}`;
  };
  for (let n = waiting.length; n > 0; n--) {
    const text = head + join(waiting.slice(0, n), waiting.length - n);
    if (text.length <= LINE_MAX || n === 1) return text;
  }
  return '';
}

/** Nombres de quienes aún no han contestado a «¿Te sientas?». */
export function pendingPhones(): string[] {
  return getHub().tablePhones().filter((p) => p.state === 'pregunta').map((p) => p.name);
}

/** Antes de empezar: si alguien no ha contestado, la tele pregunta si se empieza sin esperar. */
export async function readyToStart(app: { confirm(title: string, text: string, yes: string, no: string): Promise<boolean>; closeAllDialogs(): void }): Promise<boolean> {
  const names = pendingPhones();
  if (!names.length) return true;
  const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`;
  // Si contestan todos mientras se pregunta, el aviso se cierra solo y la pantalla ya los enseña.
  const off = onSitting(() => {
    if (!pendingPhones().length) app.closeAllDialogs();
  });
  return app.confirm(`${who} aún no ${names.length === 1 ? 'ha' : 'han'} contestado`, 'Su móvil está preguntando «¿Te sientas?». Si empezáis ya, esta partida será sin ' + (names.length === 1 ? 'esa persona, que sigue' : 'esas personas, que siguen') + ' en la mesa para la siguiente.', 'Empezar ya', 'Esperar').finally(off);
}
