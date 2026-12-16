/**
 * Voz narradora (opcional): plugin nativo con el motor de voz de Android. En el navegador, la
 * speechSynthesis (solo para probar). Lo que dice la voz siempre está también escrito en el panel.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { duck } from './audio';

interface VozPlugin {
  decir(o: { texto: string; volumen: number }): Promise<{ ok: boolean }>;
  callar(): Promise<void>;
}
const Voz = registerPlugin<VozPlugin>('Voz');

let enabled = false;
let loud = false;
let unduck: ReturnType<typeof setTimeout> | null = null;

export function setVoice(on: boolean, clear: boolean): void {
  enabled = on;
  loud = clear;
  if (!on) void stop();
}

export function speak(text: string): void {
  if (!enabled || !text) return;
  const clean = text.replace(/[«»"]/g, '');
  duck(true);
  if (unduck) clearTimeout(unduck);
  // Duración aproximada para volver a subir el ambiente.
  unduck = setTimeout(() => duck(false), 900 + clean.length * 70);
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
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Voz')) await Voz.callar().catch(() => undefined);
  else
    try {
      speechSynthesis.cancel();
    } catch {
      /* nada */
    }
}
