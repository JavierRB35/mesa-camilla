/**
 * La mesa de la tarde: al preparar una partida, los móviles que siguen en la sobremesa preguntan
 * «¿Te sientas a jugar a…?». Quien dice «Sí» aparece solo en «¿Quién juega?», con su nombre, su
 * color y su forma, y al empezar entra sin códigos. Quien dice «Hoy no» se levanta de la mesa (la
 * tele recuerda su móvil: la próxima vez entra con «Sentarme»).
 */
import { getHub, sameName, type HubListener } from './hub';
import { startServer } from './transport';
import type { Seat } from '../core/players';

/** La tele empieza a preparar `game`: pregunta a la sobremesa. Devuelve si hay a quién preguntar. */
export function callTable(game: string): boolean {
  const hub = getHub();
  if (!hub.hasCarry()) {
    hub.callTable(null);
    return false;
  }
  hub.callTable(game);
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
  const fresh = phones.filter((p) => !seats.some((s) => s?.device && s.device === p.device));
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
    if (i < 0) i = seats.findIndex((s) => !s);
    if (i < 0) continue; // Mesa llena: espera en su móvil a la siguiente.
    const taken = used(i);
    const identity = !taken.has(p.identity) ? p.identity : [0, 1, 2, 3, 4, 5].find((k) => !taken.has(k)) ?? 0;
    seats[i] = { kind: 'persona', name: p.name, identity, fromPhone: true, device: p.device };
    changed = true;
  }
  return changed;
}
