/**
 * Voz narradora (opcional): plugin nativo con el motor de voz de Android. En el navegador, la
 * speechSynthesis (solo para probar). Lo que dice la voz siempre está también escrito en el panel.
 *
 * Dos clases de frase. Las «fuertes» (una escoba, un final de ronda) se dicen al momento y cortan lo
 * que hubiera. Las de «jugada» (el relato de cada jugada y el aviso de turno) nunca cortan a nadie:
 * esperan a que acabe la frase en curso, y solo espera una; si llega otra, sustituye a la que
 * esperaba, porque una jugada contada tarde ya no ayuda.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { duck } from './audio';
import { paraLaVoz } from './cifras';

interface VozPlugin {
  decir(o: { texto: string; volumen: number }): Promise<{ ok: boolean }>;
  callar(): Promise<void>;
}
const Voz = registerPlugin<VozPlugin>('Voz');

/** «relata»: cada jugada cuando se juega con móviles; «importante»: solo lo señalado; «no»: callada. */
export type VoiceLevel = 'relata' | 'importante' | 'no';
/** «turno»: como una jugada, pero nunca le quita el sitio a una jugada que espera (se dice detrás). */
export type VoiceKind = 'fuerte' | 'jugada' | 'turno';

/** Una jugada que lleva más de esto esperando ya no se dice. */
const STALE_MS = 8000;

let level: VoiceLevel = 'no';
let loud = false;
let unduck: ReturnType<typeof setTimeout> | null = null;
let busyUntil = 0;
let waiting: { text: string; at: number; turno: boolean } | null = null;
let waitTimer: ReturnType<typeof setTimeout> | null = null;
let sink: ((text: string) => void) | null = null;

export function setVoice(lvl: VoiceLevel, clear: boolean): void {
  level = lvl;
  loud = clear;
  if (lvl === 'no') void stop();
}

/** ¿Está puesto el relato de cada jugada? (Cada partida decide además si se juega con móviles.) */
export function relating(): boolean {
  return level === 'relata';
}

/** Solo para las pruebas: recibe cada frase en vez de mandarla al motor de voz. */
export function setVoiceSink(fn: ((text: string) => void) | null): void {
  sink = fn;
  dropWaiting();
  busyUntil = 0;
}

/** Lo que le queda a la frase que se está diciendo, en milisegundos (0: callado). */
export function talking(): number {
  return level === 'no' ? 0 : Math.max(0, busyUntil - Date.now());
}

/** Lo que tarda, más o menos, en decirse una frase. */
export function spokenMs(text: string): number {
  return 500 + text.length * 68;
}

function dropWaiting(): void {
  waiting = null;
  if (waitTimer) clearTimeout(waitTimer);
  waitTimer = null;
}

export function speak(text: string, kind: VoiceKind = 'fuerte'): void {
  if (level === 'no' || !text) return;
  const clean = paraLaVoz(text.replace(/[«»"]/g, '').replace(/\s+/g, ' ').trim());
  if (!clean) return;
  const now = Date.now();
  if (kind !== 'fuerte') {
    if (level !== 'relata') return;
    if (now < busyUntil) {
      // Una jugada que espera vale más que el aviso de turno que llega detrás: se dicen las dos, en
      // su orden («Mari deja el rey de copas. Le toca a Paco.»). Antes el aviso borraba la jugada y,
      // de oído, faltaban cartas. Una jugada nueva sí sustituye a lo que esperaba.
      if (kind === 'turno' && waiting && !waiting.turno) waiting = { text: `${waiting.text} ${clean}`, at: waiting.at, turno: false };
      else waiting = { text: clean, at: now, turno: kind === 'turno' };
      if (!waitTimer) waitTimer = setTimeout(flushWaiting, busyUntil - now);
      return;
    }
  }
  dropWaiting();
  emit(clean);
}

function flushWaiting(): void {
  waitTimer = null;
  const w = waiting;
  waiting = null;
  if (!w || level !== 'relata') return;
  const now = Date.now();
  if (now - w.at > STALE_MS) return;
  if (now < busyUntil) {
    waiting = w;
    waitTimer = setTimeout(flushWaiting, busyUntil - now);
    return;
  }
  emit(w.text);
}

function emit(clean: string): void {
  const ms = spokenMs(clean);
  busyUntil = Date.now() + ms;
  if (sink) {
    sink(clean);
    return;
  }
  duck(true);
  if (unduck) clearTimeout(unduck);
  // Duración aproximada para volver a subir el ambiente.
  unduck = setTimeout(() => duck(false), ms + 400);
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Voz')) {
    void Voz.decir({ texto: clean, volumen: loud ? 1 : 0.85 }).catch(() => undefined);
    return;
  }
  try {
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = 'es-ES';
    u.volume = loud ? 1 : 0.85;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch {
    /* sin voz en este navegador */
  }
}

export async function stop(): Promise<void> {
  dropWaiting();
  busyUntil = 0;
  // Si se corta una frase, el ambiente vuelve a su volumen ya, sin esperar al temporizador.
  if (unduck) {
    clearTimeout(unduck);
    unduck = null;
    duck(false);
  }
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Voz')) await Voz.callar().catch(() => undefined);
  else
    try {
      speechSynthesis.cancel();
    } catch {
      /* nada */
    }
}
