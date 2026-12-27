/**
 * El tablero del Hotel a pantalla completa: una maqueta de España fotografiada. Todo lo quieto (mar,
 * casillas, peanas y hoteles) se pinta una vez en un <canvas>; otro igual, de noche y con las ventanas
 * encendidas, aparece por encima solo con opacidad cuando alguien paga. Encima solo se mueven los
 * coches, las monedas y el hotel que crece, siempre con transform y opacity.
 */
import { IDENTITIES } from '../../core/players';
import { h, setText } from '../../ui/dom';
import { ready, svgUrl } from '../../ui/bake';
import { dieSvg, tokenSvg } from '../../ui/shapes';
import { GULL, propUrl, TAPE } from './dibujos';
import { CELL_FRAMES, SITES, SPRITES, TRACK, type XY } from './mapa';
import { NC, PLACES, SQUARES, TOWNS, type Weather } from './rules';
import { Ahead, shield } from './rutas';

const FILES = import.meta.glob<string>('./arte/*.webp', { eager: true, query: '?url', import: 'default' });
export const art = (name: string): string => FILES[`./arte/${name}.webp`];
const W = 1920;
const H = 1080;
const CAR_W = 104;
const CAR_H = 84;
const FLAG_W = 72;
const FLAG_H = 84;
const PER = TRACK.length / NC;
/** Dado que rueda por el mapa. */
const DIE = 150;

export interface Look {
  owner: number[];
  half: number[];
  stars: number[];
  /** Color de cada asiento. */
  ids: number[];
  /** Lo que ha cambiado el precio el inspector en cada pueblo (en tanto por ciento) y si lo ha cerrado; solo en la larga. */
  fame?: number[];
  shut?: boolean[];
  /** Lo que sube la ruta en cada pueblo (en tanto por ciento); no está en partidas de antes de las rutas. */
  route?: number[];
  /** De qué pueblo es la entrada de cada casilla (-1: ninguna); no está en partidas de antes de las entradas. */
  gates?: number[];
  /** El pueblo de moda y el que ha caído en desgracia (-1: ninguno). */
  vogue?: { up: number; down: number };
  /** El pueblo que se ha quedado un cuñado (-1: ninguno). */
  front?: number;
  /** Los que están de aval en un préstamo. */
  pawns?: number[];
}

/** Benidorm sube: con las estrellas debajo, el letrero de los dados se las taparía. Marbella se aparta: el letrero le taparía el precio.
 * Cudillero sube: los coches parados en la Salida taparían «Se vende». Hondarribia, también: su cartela tapaba los números de las casillas. */
const TAG_OFF: Record<number, XY> = { 1: [-14, -20], 2: [0, -28], 7: [0, -26], 10: [-40, 0] };
/** Los rótulos de elegir son más altos: Albarracín se aparta de Pedraza; Consuegra sube; Cazorla baja y se aparta del coche parado en el autobús. */
const PICK_OFF: Record<number, XY> = { 6: [0, 14], 8: [0, -4], 9: [-78, 14] };
/** Los rótulos de las casillas de sucesos que quedarían encima de otro. */
const SPOT_OFF: Record<number, XY> = { 3: [-50, 0], 6: [20, -30], 8: [10, 36], 11: [20, -20], 15: [40, 0], 18: [-30, 0], 27: [-40, 0], 32: [-30, 0] };

/**
 * Alfombras de las entradas: dónde empieza cada una (el borde de su casilla que da al campo libre) y hacia
 * dónde se desenrolla, en grados (0, hacia abajo; 90, hacia la izquierda).
 */
const RUGS: Record<number, [number, number, number]> = {
  3: [677, 316, 3], 6: [946, 330, 5], 8: [1120, 354, 14], 11: [1398, 396, 12], 15: [1417, 502, -19],
  18: [1291, 648, -90], 24: [759, 860, 0], 27: [447, 780, 88], 30: [499, 541, 104], 32: [502, 434, 37],
};

/** De atrás hacia delante: lo de abajo tapa a lo de arriba. */
const ORDER = TOWNS.map((_, t) => t).sort((a, b) => SITES[a].c[1] - SITES[b].c[1]);

function load(name: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = art(name);
  return img.decode().then(
    () => img,
    () => img,
  );
}

/** Carga y decodifica de antemano lo más pesado (mientras se eligen las reglas). */
let early: Promise<HTMLImageElement>[] | null = null;
export function preloadMap(): void {
  early = [load('dia'), ...TOWNS.map((_, t) => load(`${t}-s-d`))];
  // Si al final no se juega, no se queda en memoria.
  setTimeout(() => (early = null), 60_000);
}

/** Miles con punto, como en el resto del juego. */
const miles = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const mix = (hex: string, night: boolean): string => {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255];
  const k = night ? [0.34, 0.38, 0.62] : [1, 1, 1];
  return `rgb(${c.map((v, i) => Math.round(v * k[i])).join(',')})`;
};
function trace(g: CanvasRenderingContext2D, pts: XY[], back = false): void {
  const p = back ? [...pts].reverse() : pts;
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
}

function frames(g: CanvasRenderingContext2D, L: Look, night: boolean): void {
  SQUARES.forEach((x, i) => {
    // También las de sucesos que tienen una entrada.
    const q = typeof x === 'number' ? x : (L.gates?.[i] ?? -1);
    if (q < 0 || L.owner[q] < 0) return;
    const f = CELL_FRAMES[i];
    const paint = (who: number, half: 0 | 1 | 2) => {
      g.save();
      if (half) {
        // A medias: cada socio, un lado del marco.
        const [a, b, c, d] = f.o;
        const m1: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const m2: XY = [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2];
        g.beginPath();
        trace(g, half === 1 ? [a, m1, m2, d] : [m1, b, c, m2]);
        g.clip();
      }
      g.beginPath();
      trace(g, f.o);
      g.closePath();
      trace(g, f.i, true);
      g.closePath();
      g.fillStyle = mix(IDENTITIES[L.ids[who]].color, night);
      g.fill('evenodd');
      g.restore();
    };
    const two = L.half[q] >= 0;
    paint(L.owner[q], two ? 1 : 0);
    if (two) paint(L.half[q], 2);
    g.lineWidth = 2;
    g.strokeStyle = night ? '#0c1026' : '#2B211B';
    for (const p of [f.o, f.i]) {
      g.beginPath();
      trace(g, p);
      g.closePath();
      g.stroke();
    }
  });
}

/** Pueblos con la peana al aire, sobre el mar: a los demás el terreno les tapa el canto. */
const COASTAL = new Set([0, 4, 5, 7, 10, 11, 12]);

function rim(g: CanvasRenderingContext2D, t: number, L: Look, night: boolean): void {
  if (L.owner[t] < 0) return;
  const s = SITES[t];
  const two = L.half[t] >= 0;
  const paint = (who: number, side: 0 | 1 | 2) => {
    const id = IDENTITIES[L.ids[who]];
    g.save();
    if (side) {
      g.beginPath();
      g.rect(side === 1 ? 0 : s.c[0], 0, side === 1 ? s.c[0] : W, H);
      g.clip();
    }
    // Canto de delante (medio anillo) y borde de arriba.
    if (COASTAL.has(t)) {
      g.beginPath();
      trace(g, s.t.slice(0, 25));
      for (let k = 24; k >= 0; k--) g.lineTo(s.b[k][0], s.b[k][1]);
      g.closePath();
      g.fillStyle = mix(id.dark, night);
      g.fill();
    }
    g.beginPath();
    trace(g, s.t);
    g.closePath();
    trace(g, s.i, true);
    g.closePath();
    g.fillStyle = mix(id.color, night);
    g.fill('evenodd');
    g.restore();
  };
  paint(L.owner[t], two ? 1 : 0);
  if (two) paint(L.half[t], 2);
}

export const stateOf = (L: Pick<Look, 'owner' | 'stars'>, t: number): string => (L.owner[t] < 0 ? 's' : String(L.stars[t]));

/** Verano lluvioso: la lluvia va pintada en el mapa, quieta. Así no le cuesta nada a la tele. */
function downpour(g: CanvasRenderingContext2D): void {
  g.save();
  g.fillStyle = 'rgba(38, 62, 104, .26)';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(226, 242, 255, .5)';
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.beginPath();
  for (let k = 0; k < 330; k++) {
    // Reparto fijo y desigual, sin que se vean filas.
    const x = (k * 379) % (W + 60);
    const y = (k * 227 + ((k * k) % 97)) % H;
    const len = 20 + (k % 4) * 7;
    g.moveTo(x, y);
    g.lineTo(x - len * 0.34, y + len);
  }
  g.stroke();
  g.restore();
}
/** Invierno caluroso: el mapa sin nieve y con luz de verano. */
function heatwave(g: CanvasRenderingContext2D): void {
  g.save();
  g.fillStyle = 'rgba(255, 158, 30, .17)';
  g.fillRect(0, 0, W, H);
  g.restore();
}

/** Un trozo de pantalla que se señala: un recuadro o, si es una casilla, su contorno (`p`). */
export interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  p?: XY[];
}

export class HotelMap {
  /** Números de las casillas que se alcanzan al tirar. */
  ahead = new Ahead();
  el: HTMLElement;
  private day = h('canvas', { class: 'ho-layer', width: W, height: H, role: 'img', 'aria-label': 'Mapa de España con dieciséis pueblos' });
  private night = h('canvas', { class: 'ho-layer ho-night', width: W, height: H, 'aria-hidden': 'true' });
  private labels = h('div', { class: 'ho-over' });
  private cars: { el: HTMLElement; strip: HTMLImageElement; prop: HTMLImageElement; here: HTMLImageElement; x: number; y: number; k: number }[] = [];
  private tapes: (HTMLImageElement | null)[] = TOWNS.map(() => null);
  private grow = h('div', { class: 'ho-over' });
  private floor = h('div', { class: 'ho-over' });
  private rugs = new Map<number, { el: HTMLElement; key: string }>();
  overlay = h('div', { class: 'ho-over ho-top-over' });
  private tags: { el: HTMLElement; name: HTMLElement; cost: HTMLElement; stars: HTMLElement; fame: HTMLElement; mode: HTMLElement; key: string }[] = [];
  private painted = '';
  private paintedNight = '';
  private job = 0;
  /** El tiempo que hace: en un invierno de los de siempre, el interior sale nevado. */
  sky: Weather = 'sol';
  private get winter(): boolean {
    return this.sky === 'nieve';
  }
  /** Lo que cuesta ahora la noche en un pueblo, y si está en temporada alta. Lo sabe la pantalla del juego. */
  price: (t: number, L: Look) => { k: number; high: boolean } = () => ({ k: 0, high: false });
  /** Duración de una animación según la rapidez elegida; 0, sin animar. */
  ms: (ms: number) => number = () => 0;
  /** Dueños que se están viendo: así se sabe cuándo plantar una bandera. */
  private owners: number[] | null = null;
  /** De quién es el turno: su coche va delante, entero y con una flecha encima. */
  private who = -1;
  /** El velo que deja a la vista solo lo que se explica. Va por encima de los marcadores. */
  veil = h('div', { class: 'ho-veil', hidden: true });
  private ring = h('div', { class: 'ho-ring', hidden: true });
  private busy: Promise<void> = Promise.resolve();

  // ---------- Señalar ----------

  /** El mapa vacío, mientras dura la explicación. */
  private blank: Promise<HTMLImageElement> | null = null;
  /** El recuadro de una casilla. */
  cell(at: number): Spot {
    const p = CELL_FRAMES[at].o;
    const [xs, ys] = [p.map(([x]) => x), p.map(([, y]) => y)];
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), p };
  }
  /** Un pueblo: su maqueta y su rótulo. */
  shape(t: number): Spot[] {
    const [x, y] = SITES[t].c;
    const { el, stars } = this.tags[t];
    return [{ x: x - 104, y: y - 118, w: 208, h: 178, r: 60 }, this.over(el), ...(stars.childNodes.length ? [this.over(stars)] : [])];
  }
  /** El coche de `i`. */
  around(i: number): Spot {
    const [x, y] = this.carAt(i);
    return { x: x - 70, y: y - 70, w: 140, h: 120, r: 50 };
  }
  /** Lo que ocupa en la pantalla algo que va encima del mapa: un rótulo, la ficha de un jugador… */
  over(el: Element): Spot {
    const k = this.el.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const z = k.width / W || 1;
    return { x: (r.left - k.left) / z - 8, y: (r.top - k.top) / z - 8, w: r.width / z + 16, h: r.height / z + 16, r: 18 };
  }
  /** Oscurece el mapa menos lo señalado. Sin nada, se quita. Está quieto: solo entra con un fundido. */
  spotlight(spots: Spot[]): void {
    this.veil.hidden = !spots.length;
    if (!spots.length) {
      this.blank = null;
      this.veil.replaceChildren();
      return;
    }
    const holes = spots.map((o) => (o.p ? `<path d="M${o.p.map((q) => q.join(' ')).join('L')}Z"/>` : `<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" rx="${o.r ?? 0}"/>`)).join('');
    this.veil.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><mask id="ho-luz"><rect width="${W}" height="${H}" fill="#fff"/><g fill="#000">${holes}</g></mask><rect width="${W}" height="${H}" fill="#120c22" fill-opacity=".58" mask="url(#ho-luz)"/>${spots.map((o) => (o.p ? `<path d="M${o.p.map((q) => q.join(' ')).join('L')}Z" class="aro"/>` : '')).join('')}</svg>`;
    const ms = this.ms(260);
    if (ms) this.veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-out' });
  }
  /** El dibujo de una casilla, recortado del mapa vacío: sin hoteles que lo tapen. */
  tile(at: number): HTMLElement {
    const { x, y, w, h: hh } = this.cell(at);
    const c = h('canvas', { class: 'ho-tile', width: Math.round(w), height: Math.round(hh), 'aria-hidden': 'true' });
    void (this.blank ??= load('dia')).then((img) => c.getContext('2d')?.drawImage(img, x, y, w, hh, 0, 0, c.width, c.height));
    return c;
  }

  constructor(private ids: number[]) {
    TOWNS.forEach((town, t) => {
      const name = h('b', {}, town.name);
      const cost = h('i', {});
      const stars = h('s', {});
      const fame = h('em', {});
      const mode = h('q', { hidden: true, ...(t === 9 ? { style: 'left:78%' } : {}) });
      const el = h('div', { class: 'ho-tag', style: `left:${SITES[t].label[0] + (TAG_OFF[t]?.[0] ?? 0)}px;top:${SITES[t].label[1] + (TAG_OFF[t]?.[1] ?? 0)}px` }, mode, name, cost, fame, stars);
      this.tags.push({ el, name, cost, stars, fame, mode, key: '' });
      this.labels.append(el);
    });
    const layer = h('div', { class: 'ho-over ho-cars' });
    ids.forEach((id) => {
      const strip = new Image();
      strip.src = art(`coche-${id}`);
      strip.alt = '';
      strip.draggable = false;
      const prop = new Image();
      prop.className = 'ho-prop';
      prop.alt = '';
      prop.hidden = true;
      // La tira de rumbos va recortada en su ventana; lo del techo, fuera, para que asome.
      const here = new Image();
      here.src = HERE(IDENTITIES[id].color, false);
      here.className = 'ho-here';
      here.alt = '';
      const el = h('div', { class: 'ho-car' }, h('div', { class: 'ho-win' }, strip), prop, here);
      layer.append(el);
      this.cars.push({ el, strip, prop, here, x: 0, y: 0, k: 1 });
    });
    this.el = h('div', { class: 'ho-map' }, this.day, this.night, this.floor, this.ring, this.grow, layer, this.labels, this.overlay);
  }

  /** Pone el escudo de su ruta a cada pueblo y enciende los que ya suben las noches. */
  private routes(L: Look): void {
    if (!L.route) return;
    if (!this.ahead.el.parentElement) this.day.after(this.ahead.el);
    this.tags.forEach(({ el }, t) => {
      if (!el.querySelector('.ho-shield')) el.prepend(shield(t));
      el.classList.toggle('ruta', L.route![t] > 0);
      el.classList.toggle('entera', L.route![t] >= 50);
    });
  }

  // ---------- Lo quieto ----------

  /** Nombre del dibujo de un pueblo: en invierno, los de interior tienen nieve en los tejados. */
  private sprite(L: Look, t: number, n: 'd' | 'n' = 'd'): string {
    return `${t}-${stateOf(L, t)}-${n}${this.winter && TOWNS[t].kind === 'i' ? 'i' : ''}`;
  }
  private keyOf(L: Look): string {
    return JSON.stringify([L.owner, L.half, L.stars, L.gates, this.sky]);
  }

  private async paint(c: HTMLCanvasElement, L: Look, night: boolean): Promise<void> {
    const n = night ? 'n' : 'd';
    const first = !night && !this.painted ? early : null;
    early = null;
    const names = TOWNS.map((_, t) => this.sprite(L, t, n));
    const [base, flags, ...towns] = await Promise.all([this.winter ? load(`invierno-${n}`) : (first?.[0] ?? load(night ? 'noche' : 'dia')), load(`bandera-${n}`), ...names.map((x, t) => (first && x === `${t}-s-d` ? first[t + 1] : load(x)))]);
    const g = c.getContext('2d', { alpha: false });
    if (!g) return;
    g.drawImage(base, 0, 0, W, H);
    for (const t of ORDER) rim(g, t, L, night);
    // La carretera pasa por delante de algunas peanas: se vuelve a poner encima.
    g.save();
    g.beginPath();
    for (const f of CELL_FRAMES) {
      trace(g, f.o);
      g.closePath();
    }
    g.clip();
    g.drawImage(base, 0, 0, W, H);
    g.restore();
    frames(g, L, night);
    for (const t of ORDER) {
      const [x, y] = SPRITES[names[t]];
      g.drawImage(towns[t], x, y);
      const flag = (who: number, fx: number) => g.drawImage(flags, L.ids[who] * FLAG_W, 0, FLAG_W, FLAG_H, Math.round(fx - FLAG_W / 2), Math.round(SITES[t].flag[1] - 78), FLAG_W, FLAG_H);
      if (L.owner[t] >= 0) flag(L.owner[t], SITES[t].flag[0]);
      if (L.half[t] >= 0) flag(L.half[t], 2 * SITES[t].c[0] - SITES[t].flag[0]);
    }
    if (this.sky === 'lluvia') downpour(g);
    if (this.sky === 'calor') heatwave(g);
  }

  /** Pone el mapa como dice `L`. La copia de noche solo se pinta cuando va a hacer falta. */
  sync(L: Look): Promise<void> {
    this.routes(L);
    TOWNS.forEach((_, t) => {
      this.tag(t, L);
      this.tape(t, L);
    });
    this.carpets(L);
    const key = this.keyOf(L);
    const news = this.owners ? TOWNS.map((_, t) => t).filter((t) => L.owner[t] >= 0 && L.owner[t] !== this.owners![t]) : [];
    this.owners = [...L.owner];
    if (key === this.painted) return this.busy;
    const job = ++this.job;
    this.busy = this.busy.then(async () => {
      if (job !== this.job) return;
      // Pueblo recién comprado: el dueño planta su bandera y luego se queda pintada en el mapa.
      const flags = news.length <= 2 ? await Promise.all(news.map((t) => this.plant(t, L))) : [];
      await this.paint(this.day, L, false);
      this.painted = key;
      flags.forEach((el) => el?.remove());
    });
    return this.busy;
  }

  /** La bandera del dueño cae del cielo y se clava en su parcela. */
  private async plant(t: number, L: Look): Promise<HTMLElement | null> {
    const ms = this.ms(620);
    if (ms <= 0) return null;
    const strip = await load('bandera-d');
    strip.style.transform = `translateX(${-L.ids[L.owner[t]] * FLAG_W}px)`;
    const el = h('div', { class: 'ho-plant', style: `left:${Math.round(SITES[t].flag[0] - FLAG_W / 2)}px;top:${Math.round(SITES[t].flag[1] - 78)}px` }, strip);
    this.grow.append(el);
    const tag = this.tags[t].el;
    tag.animate([{ transform: 'translate(-50%, -50%)' }, { transform: 'translate(-50%, -50%) scale(1.22)' }, { transform: 'translate(-50%, -50%)' }], { duration: ms * 0.6, delay: ms * 0.62, easing: 'ease-out' });
    await el
      .animate([{ transform: 'translateY(-330px) scale(1.7) rotate(-16deg)', opacity: 0 }, { transform: 'translateY(-150px) scale(1.5) rotate(-8deg)', opacity: 1, offset: 0.3 }, { transform: 'translateY(5px) scale(1.15,.8)', opacity: 1, offset: 0.68 }, { transform: 'translateY(0) scale(.94,1.12)', opacity: 1, offset: 0.84 }, { transform: 'none', opacity: 1 }], { duration: ms, easing: 'ease-in' })
      .finished.catch(() => undefined);
    return el;
  }

  /** Cambia la estación: el mapa nuevo aparece poco a poco encima del viejo (con el lienzo de la noche, que está libre). */
  async turnSeason(sky: Weather, L: Look, ms: number): Promise<void> {
    if (sky === this.sky) return;
    await this.busy;
    this.sky = sky;
    TOWNS.forEach((_, t) => this.tag(t, L));
    if (ms > 0) {
      await this.paint(this.night, L, false);
      this.paintedNight = '';
      this.night.style.visibility = 'visible';
      await this.fade(1, ms);
    }
    await this.sync(L);
    this.night.style.opacity = '0';
    this.night.style.visibility = '';
  }

  private tag(t: number, L: Look): void {
    const g = this.tags[t];
    const fame = L.shut?.[t] ? 0 : (L.fame?.[t] ?? 0);
    const mine = L.owner[t] >= 0;
    // En venta, lo que vale la parcela; con dueño, lo que cuesta dormir hoy.
    const now = this.price(t, L);
    const text = mine ? (L.shut?.[t] ? '' : miles(now.k)) : `${TOWNS[t].price}`;
    const stars = mine ? '★'.repeat(L.stars[t]) : '';
    const note = fame ? `${fame > 0 ? '+' : '−'}${Math.abs(fame)} %` : '';
    const trend = L.front === t ? 'cunado' : L.vogue?.up === t ? 'sube' : L.vogue?.down === t ? 'baja' : L.pawns?.includes(t) ? 'aval' : '';
    const key = `${L.owner[t]}|${L.half[t]}|${text}|${stars}|${now.high}|${note}|${trend}`;
    if (g.key === key) return;
    g.key = key;
    setText(g.cost, text);
    // En la cartela, la figura del dueño y las estrellas: se ve de quién es sin fiarlo todo al color.
    const who = [L.owner[t], L.half[t]].filter((i) => i >= 0);
    // Debajo del importe, qué es: lo que cuesta comprarlo o lo que se paga por noche (Javi no lo entendía, 27-12-2026).
    g.stars.replaceChildren(...(mine ? [h('span', { class: who.length > 1 ? 'de dos' : 'de' }, ...who.map((i) => h('u', { html: tokenSvg(L.ids[i], 34) })), stars), text ? h('small', {}, '/noche') : ''] : ['Se vende']));
    g.el.classList.toggle('alta', mine && now.high);
    // La moda, encima del rótulo (en Cazorla, a la derecha: Consuegra tiene ahí sus estrellas): se ve de lejos qué pueblo cobra el doble y cuál la mitad.
    g.mode.hidden = !trend;
    g.mode.className = trend;
    if (trend === 'cunado') g.mode.replaceChildren('Del cuñado');
    else if (trend === 'aval') g.mode.replaceChildren('De aval');
    else if (trend) g.mode.replaceChildren(h('u', { html: trend === 'sube' ? STAR : RAIN }), trend === 'sube' ? 'De moda' : 'En desgracia');
    setText(g.fame, note);
    g.fame.classList.toggle('mal', fame < 0);
    g.el.classList.toggle('libre', L.owner[t] < 0);
    const c = L.owner[t] >= 0 ? IDENTITIES[L.ids[L.owner[t]]].color : '';
    const c2 = L.half[t] >= 0 ? IDENTITIES[L.ids[L.half[t]]].color : c;
    g.el.style.setProperty('--c', c || '#c9b48a');
    g.el.style.setProperty('--c2', c2 || '#c9b48a');
  }

  /** Cinta de «cerrado» sobre un hotel precintado. */
  private tape(t: number, L: Look): void {
    const on = !!L.shut?.[t];
    if (on === !!this.tapes[t]) return;
    this.tapes[t]?.remove();
    this.tapes[t] = null;
    if (!on) return;
    const el = new Image();
    el.src = TAPE;
    el.alt = 'Cerrado';
    el.className = 'ho-tape';
    el.style.left = `${SITES[t].c[0]}px`;
    el.style.top = `${SITES[t].c[1] - 26}px`;
    this.labels.prepend(el);
    this.tapes[t] = el;
  }
  /** El precinto cae sobre el hotel. */
  async seal(t: number, L: Look, ms: number): Promise<void> {
    await this.sync(L);
    const el = this.tapes[t];
    if (el && ms > 0)
      await el.animate([{ transform: 'translate(-50%, -50%) scale(2.4) rotate(-14deg)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(.92) rotate(3deg)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%, -50%)', opacity: 1 }], { duration: ms, easing: 'ease-in' }).finished.catch(() => undefined);
  }

  /** Una alfombra en cada casilla con entrada, con el color y la figura del dueño (de los dos, si van a medias). */
  private carpets(L: Look): void {
    for (const [k, [x, y, turn]] of Object.entries(RUGS)) {
      const at = Number(k);
      const t = L.gates?.[at] ?? -1;
      const who = t < 0 ? [] : [L.owner[t], L.half[t]].filter((i) => i >= 0);
      const key = who.join();
      const old = this.rugs.get(at);
      if ((old?.key ?? '') === key) continue;
      old?.el.remove();
      this.rugs.delete(at);
      if (!who.length) continue;
      const el = h('div', { class: `ho-rug${who.length > 1 ? ' dos' : ''}`, style: `left:${x}px;top:${y}px;--turn:${turn}deg;--c:${IDENTITIES[L.ids[who[0]]].color};--c2:${IDENTITIES[L.ids[who[who.length - 1]]].color}` }, h('div', {}, ...who.map((i) => h('u', { html: tokenSvg(L.ids[i], 46) }))));
      this.floor.append(el);
      this.rugs.set(at, { el, key });
    }
  }
  /** Se desenrolla la alfombra de una entrada recién puesta. */
  async unroll(at: number, L: Look, ms: number): Promise<void> {
    void this.sync(L);
    const rug = this.rugs.get(at)?.el.firstElementChild;
    if (rug && ms > 0) await rug.animate([{ transform: 'scaleY(.05)', opacity: 0.4 }, { transform: 'scaleY(1.15)', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 1 }], { duration: ms, easing: 'ease-out' }).finished.catch(() => undefined);
  }
  /** Alguien ha entrado por esta casilla: la alfombra da un bote. */
  knock(at: number): void {
    const ms = this.ms(700);
    if (ms > 0) this.rugs.get(at)?.el.firstElementChild?.animate([{ transform: 'none' }, { transform: 'scale(1.35)' }, { transform: 'none' }], { duration: ms, easing: 'ease-in-out' });
  }
  /** Centro de una casilla. */
  square(at: number): XY {
    return [TRACK[at * PER][0], TRACK[at * PER][1]];
  }

  // ---------- La noche ----------

  async nightfall(L: Look, ms: number): Promise<void> {
    const key = this.keyOf(L);
    if (key !== this.paintedNight) {
      await this.paint(this.night, L, true);
      this.paintedNight = key;
    }
    this.night.style.visibility = 'visible';
    await this.fade(1, ms);
  }
  async sunrise(ms: number): Promise<void> {
    await this.fade(0, ms);
    this.night.style.visibility = '';
  }
  private async fade(to: 0 | 1, ms: number): Promise<void> {
    if (ms > 0) {
      const a = this.night.animate([{ opacity: 1 - to }, { opacity: to }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
      await a.finished.catch(() => undefined);
      this.night.style.opacity = String(to);
      a.cancel();
    } else this.night.style.opacity = String(to);
  }

  // ---------- Un hotel que crece ----------

  /** El hotel nuevo sale del suelo encima del viejo y luego se queda pintado en el tablero. */
  async raise(t: number, L: Look, ms: number): Promise<void> {
    const name = this.sprite(L, t);
    if (ms > 0) {
      const [x, y, w, hh] = SPRITES[name];
      const img = await load(name);
      img.className = 'ho-grow';
      img.alt = '';
      img.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${hh}px;transform-origin:${SITES[t].c[0] - x}px ${SITES[t].c[1] - y + 30}px`;
      this.grow.append(img);
      await img
        .animate(
          [
            { transform: 'scale(.9,.12)', opacity: 0 },
            { transform: 'scale(.96,.5)', opacity: 1, offset: 0.3 },
            { transform: 'scale(1.03,1.12)', opacity: 1, offset: 0.7 },
            { transform: 'scale(1)', opacity: 1 },
          ],
          { duration: ms, easing: 'ease-out', fill: 'forwards' },
        )
        .finished.catch(() => undefined);
      await this.sync(L);
      img.remove();
    } else await this.sync(L);
  }

  // ---------- Coches ----------

  /** Sitio de cada coche en una casilla compartida: en fila o en dos filas, más pequeños. */
  private slot(n: number, i: number): [number, number, number] {
    if (n <= 1) return [0, 0, 1];
    if (n === 2) return [i ? 20 : -20, i ? 9 : -9, 0.86];
    const cols = n > 4 ? 3 : 2;
    const row = Math.floor(i / cols);
    return [(i % cols) * (cols === 3 ? 33 : 38) - (cols === 3 ? 33 : 19), row ? 17 : -17, n > 4 ? 0.6 : 0.7];
  }

  private set(i: number, x: number, y: number, k: number, cell: number): void {
    const c = this.cars[i];
    Object.assign(c, { x, y, k });
    c.el.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    c.el.style.zIndex = String(Math.round(y));
    const below = BELOW.includes(cell);
    if (below !== c.el.classList.contains('abajo')) {
      c.el.classList.toggle('abajo', below);
      c.here.src = HERE(IDENTITIES[this.ids[i]].color, below);
    }
    c.strip.style.transform = `translate(${-(cell % 9) * CAR_W}px, ${-Math.floor(cell / 9) * CAR_H}px)`;
  }

  /** Coloca todos los coches en su casilla (sin animar). `gone`: quienes se han arruinado, que van en el coche del inspector. */
  park(pos: number[], gone: number[] = [], props: number[] = []): void {
    pos.forEach((p, i) => {
      this.dress(i, !!gone[i], props[i] ?? -1);
      const same = pos.map((q, j) => (q === p ? j : -1)).filter((j) => j >= 0);
      let [dx, dy, k] = this.slot(same.length, same.indexOf(i));
      if (same.length > 1 && same.includes(this.who)) {
        // Quien juega, delante y a su tamaño; los demás, detrás.
        const rest = same.filter((j) => j !== this.who);
        [dx, dy, k] = i === this.who ? [0, 17, 1] : this.slot(rest.length, rest.indexOf(i));
        if (i !== this.who) [dy, k] = [dy - 21, Math.min(k, 0.7)];
      }
      const [x, y] = TRACK[p * PER];
      this.set(i, Math.round(x + dx), Math.round(y + dy), k, p);
    });
  }

  /** Señala de quién es el turno: la flecha da un par de botes y se queda quieta. */
  turn(who: number): void {
    if (who === this.who) return;
    this.who = who;
    this.cars.forEach((c, i) => c.el.classList.toggle('juega', i === who));
    const ms = this.ms(900);
    if (who >= 0 && ms > 0) this.cars[who].here.animate([0, -26, 0, -14, 0].map((y) => ({ transform: `translateY(${y}px)` })), { duration: ms, easing: 'ease-in-out' });
  }

  /** Qué coche lleva y qué hay en el techo (-1: nada). */
  dress(i: number, inspector: boolean, prop: number): void {
    const c = this.cars[i];
    const src = art(`${inspector ? 'inspector' : 'coche'}-${this.ids[i]}`);
    if (c.strip.getAttribute('src') !== src) c.strip.setAttribute('src', src);
    c.prop.hidden = prop < 0;
    if (prop >= 0 && c.prop.getAttribute('src') !== propUrl[prop]) c.prop.setAttribute('src', propUrl[prop]);
    c.prop.classList.toggle('alto', inspector);
  }
  /** Le cae del cielo lo que le han puesto en el techo. */
  async drop(i: number, ms: number): Promise<void> {
    const { prop } = this.cars[i];
    if (ms > 0) await prop.animate([{ transform: 'translateY(-260px) rotate(-50deg)', opacity: 0 }, { transform: 'translateY(6px) rotate(8deg)', opacity: 1, offset: 0.7 }, { transform: 'translateY(-14px) rotate(-5deg)', opacity: 1, offset: 0.85 }, { transform: 'none', opacity: 1 }], { duration: ms, easing: 'ease-in' }).finished.catch(() => undefined);
  }

  /** El coche `i` recorre la carretera de `from` a `to` (siempre hacia delante). */
  async drive(i: number, from: number, to: number, ms: number): Promise<void> {
    const c = this.cars[i];
    const steps = ((to - from + NC) % NC) * PER;
    const end = TRACK[to * PER];
    if (ms > 0 && steps) {
      const path = Array.from({ length: steps + 1 }, (_, k) => TRACK[(from * PER + k) % TRACK.length]);
      const start = `translate(${c.x}px, ${c.y}px) scale(${c.k})`;
      // Un aro en la casilla de llegada: se ve adónde va antes de que llegue.
      this.ring.style.left = `${end[0]}px`;
      this.ring.style.top = `${end[1]}px`;
      this.ring.style.setProperty('--c', IDENTITIES[this.ids[i]].color);
      this.ring.hidden = false;
      c.el.style.zIndex = '2000';
      const a = c.el.animate([{ transform: start }, ...path.slice(3).map(([x, y]) => ({ transform: `translate(${x}px, ${y}px) scale(1)` }))], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
      const n = steps / PER;
      const turn = Array.from({ length: n + 1 }, (_, k) => {
        const cell = (from + k) % NC;
        return { transform: `translate(${-(cell % 9) * CAR_W}px, ${-Math.floor(cell / 9) * CAR_H}px)`, offset: k === 0 ? 0 : Math.min(1, (k - 0.5) / n), easing: 'steps(1, end)' };
      });
      const b = c.strip.animate(turn, { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
      await Promise.all([a.finished, b.finished]).catch(() => undefined);
      this.set(i, end[0], end[1], 1, to);
      a.cancel();
      b.cancel();
      void this.ring.animate([{ transform: 'translate(-50%, -50%)', opacity: 1 }, { transform: 'translate(-50%, -50%) scale(1.7)', opacity: 0 }], { duration: this.ms(320) || 1, easing: 'ease-out' }).finished.then(() => (this.ring.hidden = true), () => (this.ring.hidden = true));
    } else this.set(i, end[0], end[1], 1, to);
  }

  /** El coche de quien se arruina gira, se encoge y vuelve a salir convertido en el del inspector. */
  async promote(i: number, ms: number, prop: number): Promise<void> {
    const c = this.cars[i];
    const at = (k: number, r: number) => `translate(${c.x}px, ${c.y}px) scale(${c.k * k}) rotate(${r}deg)`;
    if (ms <= 0) return this.dress(i, true, prop);
    // Se carga antes de girar, para que no salga un hueco.
    await load(`inspector-${this.ids[i]}`);
    await c.el.animate([{ transform: at(1, 0) }, { transform: at(1.5, -20), offset: 0.3 }, { transform: at(0, 380) }], { duration: ms, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => undefined);
    this.dress(i, true, prop);
    c.el.getAnimations().forEach((a) => a.cancel());
    await c.el.animate([{ transform: at(0, -200) }, { transform: at(1.9, 12), offset: 0.55 }, { transform: at(1, 0) }], { duration: ms, easing: 'ease-out' }).finished.catch(() => undefined);
  }

  /** Bocinazo: el coche da saltitos en el sitio. */
  shake(i: number, ms: number): void {
    const c = this.cars[i];
    if (ms <= 0) return;
    const at = (dx: number, dy: number, r: number) => ({ transform: `translate(${c.x + dx}px, ${c.y + dy}px) scale(${c.k}) rotate(${r}deg)` });
    c.el.animate([at(0, 0, 0), at(-5, -9, -5), at(5, 0, 4), at(-4, -8, -4), at(4, 0, 4), at(0, -6, 0), at(0, 0, 0)], { duration: ms, easing: 'ease-in-out' });
  }

  /** Atasco: el coche `i` se va de puente a un pueblo; al acabar, `park` lo devuelve a su casilla. */
  async visit(i: number, t: number, n: number, of: number, ms: number): Promise<void> {
    const c = this.cars[i];
    const x = Math.round(SITES[t].c[0] + (n - (of - 1) / 2) * 52);
    const y = Math.round(SITES[t].c[1] + 34 + (n % 2) * 14);
    const a = c.el.animate([{ transform: `translate(${c.x}px, ${c.y}px) scale(${c.k})` }, { transform: `translate(${(c.x + x) / 2}px, ${Math.min(c.y, y) - 120}px) scale(1.2)` }, { transform: `translate(${x}px, ${y}px) scale(.8)` }], { duration: Math.max(1, ms), delay: ms > 0 ? n * 110 : 0, easing: 'ease-in-out', fill: 'forwards' });
    c.el.style.zIndex = '2000';
    await a.finished.catch(() => undefined);
    Object.assign(c, { x, y, k: 0.8 });
    c.el.style.transform = `translate(${x}px, ${y}px) scale(.8)`;
    a.cancel();
  }

  /** Una gaviota cruza el mapa, se lanza a por algo y se va. */
  async gull([x, y]: XY, ms: number): Promise<void> {
    if (ms <= 0) return;
    const el = new Image();
    el.src = GULL;
    el.alt = '';
    el.className = 'ho-gull';
    this.overlay.append(el);
    const at = (px: number, py: number, r: number, f = 1) => `translate(${px}px, ${py}px) rotate(${r}deg) scaleY(${f})`;
    await el
      .animate([{ transform: at(x - 700, 60, 10) }, { transform: at(x - 420, y - 230, 14, 0.7) }, { transform: at(x - 160, y - 110, 24) }, { transform: at(x, y - 20, 0, 0.6) }, { transform: at(x + 190, y - 170, -24) }, { transform: at(x + 480, y - 300, -18, 0.7) }, { transform: at(x + 800, 20, -14) }], { duration: ms, easing: 'ease-in-out', fill: 'both' })
      .finished.catch(() => undefined);
    el.remove();
  }

  /** El autobús: un salto de una casilla a otra. */
  async hop(i: number, to: number, ms: number): Promise<void> {
    const c = this.cars[i];
    const [x, y] = TRACK[to * PER];
    if (ms > 0) {
      const up = Math.min(c.y, y) - 150;
      const at = (t: number): XY => [(1 - t) ** 2 * c.x + 2 * t * (1 - t) * ((c.x + x) / 2) + t * t * x, (1 - t) ** 2 * c.y + 2 * t * (1 - t) * up + t * t * y];
      c.el.style.zIndex = '2000';
      const a = c.el.animate([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => ({ transform: `translate(${at(t)[0]}px, ${at(t)[1]}px) scale(${1 + 0.35 * Math.sin(Math.PI * t)})` })), { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
      await a.finished.catch(() => undefined);
      this.set(i, x, y, 1, to);
      a.cancel();
    } else this.set(i, x, y, 1, to);
  }

  // ---------- Los dados ----------

  /** Los dados salen del coche, ruedan por el centro del mapa y se paran con su número. */
  async throwDice(values: number[], ms: number): Promise<void> {
    if (ms <= 0) return;
    const from: XY = this.who >= 0 ? this.carAt(this.who) : [960, 300];
    const dice = values.map((v, i) => {
      // Tres caras cualesquiera y, debajo de todas, la buena: solo cambia la opacidad.
      const faces = [v, ((v + 1 + i) % 6) + 1, ((v + 3) % 6) + 1, ((v + 4 - i) % 6) + 1].map((n) => {
        const im = new Image();
        im.src = face(n);
        im.alt = '';
        return im;
      });
      return { faces, el: h('div', { class: 'ho-die' }, ...faces), to: [905 + (i - (values.length - 1) / 2) * 200, 545 + (i % 2 ? 26 : -10)] as XY, spin: i % 2 ? 11 : -9 };
    });
    await Promise.all(dice.flatMap((d) => d.faces.map(ready)));
    const at = ([x, y]: XY, r: number, k: number) => `translate(${x - DIE / 2}px, ${y - DIE / 2}px) rotate(${r}deg) scale(${k})`;
    await Promise.all(
      dice.map(({ el, faces, to, spin }, i) => {
        this.overlay.append(el);
        const dx = to[0] - from[0];
        const mid: XY = [from[0] + dx * 0.6, Math.min(from[1], to[1]) - 150];
        const side = dx < 0 ? -1 : 1;
        const opt = { duration: ms + i * 90, fill: 'both' as const };
        faces.slice(1).forEach((f, k) => f.animate([{ opacity: 1 }, { opacity: 0 }], { ...opt, duration: opt.duration * (0.78 - k * 0.24), easing: 'steps(1, end)' }));
        return el.animate(
          [
            { transform: at(from, 0, 0.25), opacity: 0.6 },
            { transform: at(mid, side * 330, 1.25), opacity: 1, offset: 0.42, easing: 'ease-in' },
            { transform: at([to[0] - side * 90, to[1] + 8], side * 610, 1), offset: 0.7 },
            { transform: at([to[0] - side * 32, to[1] - 34], side * 690, 1.04), offset: 0.84 },
            { transform: at(to, side * 720 + spin, 1), opacity: 1 },
          ],
          { ...opt, easing: 'ease-out' },
        ).finished.catch(() => undefined);
      }),
    );
    // Se quedan un momento a la vista y se quitan mientras arranca el coche.
    await new Promise((r) => setTimeout(r, ms * 0.55));
    for (const { el, to, spin } of dice)
      void el.animate([{ transform: at(to, spin, 1), opacity: 1 }, { transform: at(to, spin, 0.7), opacity: 0 }], { duration: ms * 0.3, easing: 'ease-in', fill: 'forwards' }).finished.then(() => el.remove(), () => el.remove());
  }

  // ---------- Acercarse ----------

  private view = { x: 0, y: 0, k: 1 };
  /** Un punto del mapa, en la pantalla (cuenta con el acercamiento). */
  onScreen([x, y]: XY): XY {
    return [x * this.view.k + this.view.x, y * this.view.k + this.view.y];
  }
  /** Se acerca a un punto sin enseñar nunca el borde del mapa (a la derecha, por encima del letrero). Sin punto, vuelve a verse entero. */
  async zoom(to: XY | null, k: number, ms: number): Promise<void> {
    const clamp = (v: number, size: number) => Math.min(0, Math.max(size - size * k, v));
    const next = to && ms > 0 ? { x: clamp(960 - to[0] * k, W), y: clamp((to[0] > 1000 ? 480 : 600) - to[1] * k, H), k } : { x: 0, y: 0, k: 1 };
    const css = (v: typeof next) => (v.k === 1 ? 'none' : `translate(${v.x}px, ${v.y}px) scale(${v.k})`);
    const was = this.view;
    this.view = next;
    if (css(was) === css(next)) return;
    const long = (v: typeof next) => `translate(${v.x}px, ${v.y}px) scale(${v.k})`;
    if (ms > 0) {
      const a = this.el.animate([{ transform: long(was) }, { transform: long(next) }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
      await a.finished.catch(() => undefined);
      this.el.style.transform = css(next);
      a.cancel();
    } else this.el.style.transform = css(next);
  }

  carAt(i: number): XY {
    return [this.cars[i].x, this.cars[i].y - 26];
  }
  roof(t: number, L: Look): XY {
    const s = SPRITES[this.sprite(L, t)];
    return [SITES[t].c[0], Math.max(190, L.stars[t] ? s[1] : SITES[t].c[1] - 60)];
  }

  // ---------- Monedas y cantidades ----------

  /** Monedas que vuelan en arco de un sitio a otro. */
  async coins(from: XY, to: XY, n: number, ms: number): Promise<void> {
    if (ms <= 0) return;
    const up = Math.min(from[1], to[1]) - 170;
    const mid: XY = [(from[0] + to[0]) / 2, Math.max(60, up)];
    const at = (t: number): string => {
      const x = (1 - t) ** 2 * from[0] + 2 * t * (1 - t) * mid[0] + t * t * to[0];
      const y = (1 - t) ** 2 * from[1] + 2 * t * (1 - t) * mid[1] + t * t * to[1];
      return `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    };
    await Promise.all(
      Array.from({ length: n }, (_, k) => {
        const el = new Image();
        el.src = COIN;
        el.className = 'ho-coin';
        this.overlay.append(el);
        const fr = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map((t, j, all) => ({ transform: `${at(t)} rotate(${t * 200 + k * 40}deg)`, opacity: j === all.length - 1 ? 0.2 : 1 }));
        return el
          .animate([{ transform: at(0), opacity: 0, offset: 0 }, ...fr.map((f, j) => ({ ...f, offset: 0.02 + (j / 7) * 0.98 }))], { duration: ms, delay: k * 70, easing: 'ease-in-out', fill: 'both' })
          .finished.then(
            () => el.remove(),
            () => el.remove(),
          );
      }),
    );
  }

  /** «+580» sobre un hotel o un coche. Se queda a la vista `ms` y se va. */
  amount(text: string, [x, y]: XY, ms: number, bad = false, small = false): void {
    const el = h('div', { class: `ho-amount${bad ? ' bad' : ''}${small ? ' ficha' : ''}` }, text);
    const px = Math.max(190, Math.min(1730, x));
    const py = Math.max(200, y);
    el.style.transform = `translate(${px}px, ${py}px) translate(-50%, -100%)`;
    this.overlay.append(el);
    const b = `translate(${px}px, ${py}px) translate(-50%, -100%)`;
    if (ms > 0)
      el.animate([{ transform: `${b} scale(.4)`, opacity: 0 }, { transform: `${b} scale(1.12)`, opacity: 1, offset: 0.6 }, { transform: b, opacity: 1 }], { duration: 320, easing: 'ease-out' });
    setTimeout(() => el.remove(), Math.max(ms, 900));
  }

  // ---------- Elegir un pueblo con el mando o el ratón ----------

  /** Rótulos que se pueden pulsar: pueblos o casillas de sucesos (`at`). Las flechas saltan de uno a otro por el mapa. `from`: el que empieza marcado. */
  pick(options: { town: number; note: string; at?: number }[], done: (t: number) => void, from = -1): () => void {
    const first = Math.max(0, options.findIndex((o) => o.town === from));
    this.labels.classList.add('picking');
    const spot = (at: number): XY => {
      const [x, y] = this.square(at);
      const [dx, dy] = SPOT_OFF[at] ?? [0, 0];
      return [x + dx, y + dy];
    };
    const btns = options.map(({ town, note, at }, i) =>
      h('button', { type: 'button', class: 'ho-pick focusable', style: `left:${at !== undefined ? spot(at)[0] : Math.max(200, Math.min(1720, SITES[town].label[0] + (PICK_OFF[town]?.[0] ?? 0)))}px;top:${at !== undefined ? spot(at)[1] : Math.min(980, SITES[town].label[1] + (PICK_OFF[town]?.[1] ?? 0))}px`, 'data-autofocus': i === first ? true : undefined, onclick: () => done(at ?? town) }, h('b', {}, at !== undefined ? title(at) : TOWNS[town].name), h('i', {}, note)),
    );
    options.forEach(({ town, at }) => at === undefined && (this.tags[town].el.style.visibility = 'hidden'));
    this.overlay.append(...btns);
    setTimeout(() => btns[first]?.isConnected && btns[first].focus({ preventScroll: true }), 0);
    return () => {
      this.labels.classList.remove('picking');
      this.tags.forEach((g) => (g.el.style.visibility = ''));
      btns.forEach((b) => b.remove());
    };
  }

  /** Señala un pueblo del que se está hablando (compra, subasta). */
  mark(t: number | null): void {
    this.tags.forEach((g, i) => g.el.classList.toggle('on', i === t));
  }
}

/** «Postal», «Feria»…: el nombre de una casilla, sin artículo. */
const title = (at: number): string => PLACES[SQUARES[at] as keyof typeof PLACES].replace(/^\S+ /, '').replace(/^./, (c) => c.toUpperCase());

const face = (n: number): string => (FACES[n] ??= svgUrl(dieSvg(n, DIE)));
const FACES: Record<number, string> = {};
/** Flecha sobre el coche de quien juega. */
/** Casillas pegadas al rótulo de un pueblo (Cudillero, Hondarribia, Albarracín y Cazorla): encima, la flecha taparía el nombre o el precio. */
const BELOW = [0, 1, 4, 5, 6, 18, 21, 22];
const HERE = (c: string, below: boolean): string => svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 46" width="56" height="46"><g${below ? ' transform="rotate(180 28 23)"' : ''}><path d="M6 6H50L28 40Z" fill="${c}" stroke="#fff" stroke-width="11" stroke-linejoin="round"/><path d="M6 6H50L28 40Z" fill="${c}" stroke="#2b211b" stroke-width="5" stroke-linejoin="round"/></g></svg>`);
export const COIN = svgUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 52" width="48" height="52"><circle cx="24" cy="28" r="21" fill="#9a6a14"/><circle cx="24" cy="23" r="21" fill="#f7d046" stroke="#2b211b" stroke-width="3"/><circle cx="24" cy="23" r="14.5" fill="none" stroke="#c48a1b" stroke-width="2.5"/><path d="M19.5 32V14.5h7a4.5 4.5 0 0 1 0 9h-7" fill="none" stroke="#8a5a10" stroke-width="3.6"/></svg>');

/** De moda y en desgracia: una estrella y un nubarrón. */
export const STAR = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3L25.4 14.2L37.6 15.8L28.7 24.3L30.9 36.5L20 30.6L9.1 36.5L11.3 24.3L2.4 15.8L14.6 14.2Z" fill="#ffd24a" stroke="#2b211b" stroke-width="3" stroke-linejoin="round"/></svg>';
export const RAIN = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M12 30L9 37M21 30L18 37M30 30L27 37" stroke="#8fc3e0" stroke-width="4" stroke-linecap="round"/><path d="M11 27A8 8 0 0 1 11 11A10 10 0 0 1 29 10A8.500 8.500 0 0 1 30 27Z" fill="#fff" stroke="#2b211b" stroke-width="3" stroke-linejoin="round"/></svg>';

export const SUN = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="24" fill="#f7d046" stroke="#2b211b" stroke-width="5"/>${Array.from({ length: 8 }, (_, i) => `<path d="M50 6v13" stroke="#f07f23" stroke-width="9" stroke-linecap="round" transform="rotate(${i * 45} 50 50)"/>`).join('')}</svg>`;
export const SNOW = `<svg viewBox="0 0 100 100" aria-hidden="true"><g stroke="#2f73b8" stroke-width="8" stroke-linecap="round">${[0, 60, 120].map((a) => `<g transform="rotate(${a} 50 50)"><path d="M50 8v84M38 18l12 12 12-12M38 82l12-12 12 12" fill="none"/></g>`).join('')}</g></svg>`;
export const token = (id: number, size: number): string => tokenSvg(id, size);

/** Cómo se enseña y se llama cada tiempo. El invierno caluroso, un sol con bufanda. */
const HOT = SUN.replace('</svg>', '<path d="M26 66Q50 84 74 66L78 78Q50 96 22 78Z" fill="#d93636" stroke="#2b211b" stroke-width="4" stroke-linejoin="round"/><path d="M62 80L68 98L80 94L74 76Z" fill="#d93636" stroke="#2b211b" stroke-width="4" stroke-linejoin="round"/></svg>');
export const SKY_ICON: Record<Weather, string> = { sol: SUN, nieve: SNOW, calor: HOT, lluvia: RAIN };
export const SKY_NAME: Record<Weather, string> = { sol: 'Verano', nieve: 'Invierno', calor: 'Invierno caluroso', lluvia: 'Verano lluvioso' };
