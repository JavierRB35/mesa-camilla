/** Cartas para la tele: cada una se traza una vez, se guarda como mapa de bits y luego se clona. */
import { bakeCanvas, bakeImg, ready } from '../ui/bake';
import { cardName, cardSvg, DECK, type Card } from './baraja';

/** Mayor tamaño al que se ve una carta en la tele (184 × 276), con algo de margen. */
const PW = 200;
const PH = 300;

interface Entry {
  base: HTMLImageElement;
  /** Clones que aún enseñan el SVG: se cambian cuando el mapa de bits está listo. */
  waiting: HTMLImageElement[] | null;
}
const cache = new Map<string, Entry>();

/**
 * Trazar el dibujo de una carta (figuras, cenefas) cada vez que algo se mueve a su lado cuesta mucho
 * en la Xiaomi. Se pasa a mapa de bits; mientras tanto, o si no se pudiera, sigue valiendo el SVG.
 */
async function toBitmap(e: Entry, svg: string): Promise<void> {
  const c = bakeCanvas(svg, PW, PH);
  await c.ready;
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r));
  if (blob) {
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    await ready(img);
    if (img.naturalWidth) for (const el of [e.base, ...(e.waiting ?? [])]) el.src = img.src;
  }
  e.waiting = null;
}

export function cardImg(c: Card | null, cls: string): HTMLImageElement {
  const k = String(c);
  let e = cache.get(k);
  if (!e) {
    const svg = cardSvg(c);
    e = { base: bakeImg(svg, '', c === null ? 'Carta boca abajo' : cardName(c)), waiting: [] };
    cache.set(k, e);
    void toBitmap(e, svg);
  }
  const img = e.base.cloneNode() as HTMLImageElement;
  img.className = cls;
  e.waiting?.push(img);
  return img;
}

/**
 * La baraja entera, preparada de antemano y de carta en carta (pantalla de reglas): así, al
 * repartir, las cartas ya son mapas de bits. `go` deja de valer si se elige otro juego.
 */
export function warmCards(go: () => boolean): void {
  const todo: (Card | null)[] = [null, ...DECK];
  const step = () => {
    if (!go()) return;
    let c = todo.shift();
    while (c !== undefined && cache.has(String(c))) c = todo.shift();
    if (c === undefined) return;
    cardImg(c, '');
    setTimeout(step, 60);
  };
  step();
}
