/** Cartas horneadas para la tele: cada una se convierte en imagen una vez y luego se clona. */
import { bakeImg } from '../ui/bake';
import { cardName, cardSvg, type Card } from './baraja';

const imgCache = new Map<string, HTMLImageElement>();

export function cardImg(c: Card | null, cls: string): HTMLImageElement {
  const k = String(c);
  let base = imgCache.get(k);
  if (!base) {
    base = bakeImg(cardSvg(c), '', c === null ? 'Carta boca abajo' : cardName(c));
    imgCache.set(k, base);
  }
  const img = base.cloneNode() as HTMLImageElement;
  img.className = cls;
  return img;
}
