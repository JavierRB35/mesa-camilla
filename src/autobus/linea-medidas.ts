import { h } from '../ui/dom';
import type { Medidas, Tamano } from './medidas';

/**
 * La línea técnica de la pausa (fluidez, tamaño del dibujo y retraso del móvil). No la ve la familia: sale y se
 * quita con la tecla 0, que el mando de la tele no tiene (`adb shell input keyevent KEYCODE_0`).
 */
export function lineaMedidas(medidas: Medidas, tamano: Tamano, alto: number): HTMLElement | '' {
  const r = medidas.resumen();
  if (!r.fps) return '';
  return h('p', { class: 'medido', hidden: true }, `${r.fps} fps · ${String(r.lentos).replace('.', ',')} % lentos · peor ${r.peor} ms · ${tamano.pasos.join(' › ')} × ${alto}${r.envios ? ` · móvil ${r.retraso} ms (${r.retrasoMalo})` : ''}`);
}
export function conTecla0(el: HTMLElement): void {
  el.addEventListener('keydown', (e) => {
    if (e.key !== '0' || e.repeat) return;
    for (const p of el.querySelectorAll<HTMLElement>('.medido')) p.hidden = !p.hidden;
  });
}
