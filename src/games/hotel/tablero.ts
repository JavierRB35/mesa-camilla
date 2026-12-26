/**
 * El tablero del Hotel a pantalla completa: una maqueta de España fotografiada. Todo lo quieto (mar,
 * casillas, peanas y hoteles) se pinta una vez en un <canvas>; otro igual, de noche y con las ventanas
 * encendidas, aparece por encima solo con opacidad cuando alguien paga. Encima solo se mueven los
 * coches, las monedas y el hotel que crece, siempre con transform y opacity.
 */
import { IDENTITIES } from '../../core/players';
import { h, setText } from '../../ui/dom';
import { svgUrl } from '../../ui/bake';
import { tokenSvg } from '../../ui/shapes';
import { GULL, propUrl, TAPE } from './dibujos';
import { CELL_FRAMES, SITES, SPRITES, TRACK, type XY } from './mapa';
import { NC, SQUARES, TOWNS } from './rules';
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
}

/** Los rótulos de elegir son más altos: Consuegra sube; Cazorla baja y se aparta del coche parado en el autobús. */
const PICK_OFF: Record<number, XY> = { 8: [0, -22], 9: [-78, 14] };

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
  SQUARES.forEach((q, i) => {
    if (typeof q !== 'number' || L.owner[q] < 0) return;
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

export class HotelMap {
  /** Números de las casillas que se alcanzan al tirar. */
  ahead = new Ahead();
  el: HTMLElement;
  private day = h('canvas', { class: 'ho-layer', width: W, height: H, role: 'img', 'aria-label': 'Mapa de España con dieciséis pueblos' });
  private night = h('canvas', { class: 'ho-layer ho-night', width: W, height: H, 'aria-hidden': 'true' });
  private labels = h('div', { class: 'ho-over' });
  private cars: { el: HTMLElement; strip: HTMLImageElement; prop: HTMLImageElement; x: number; y: number; k: number }[] = [];
  private tapes: (HTMLImageElement | null)[] = TOWNS.map(() => null);
  private grow = h('div', { class: 'ho-over' });
  overlay = h('div', { class: 'ho-over ho-top-over' });
  private tags: { el: HTMLElement; name: HTMLElement; stars: HTMLElement; fame: HTMLElement; key: string }[] = [];
  private painted = '';
  private paintedNight = '';
  private job = 0;
  private busy: Promise<void> = Promise.resolve();

  constructor(private ids: number[]) {
    TOWNS.forEach((town, t) => {
      const name = h('b', {}, town.name);
      const stars = h('i', {});
      const fame = h('em', {});
      const el = h('div', { class: 'ho-tag', style: `left:${SITES[t].label[0]}px;top:${SITES[t].label[1]}px` }, name, stars, fame);
      this.tags.push({ el, name, stars, fame, key: '' });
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
      const el = h('div', { class: 'ho-car' }, h('div', { class: 'ho-win' }, strip), prop);
      layer.append(el);
      this.cars.push({ el, strip, prop, x: 0, y: 0, k: 1 });
    });
    this.el = h('div', { class: 'ho-map' }, this.day, this.night, this.grow, layer, this.labels, this.overlay);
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

  private async paint(c: HTMLCanvasElement, L: Look, night: boolean): Promise<void> {
    const n = night ? 'n' : 'd';
    const first = !night && !this.painted ? early : null;
    early = null;
    const names = TOWNS.map((_, t) => `${t}-${stateOf(L, t)}-${n}`);
    const [base, flags, ...towns] = await Promise.all([first?.[0] ?? load(night ? 'noche' : 'dia'), load(`bandera-${n}`), ...names.map((x, t) => (first && x === `${t}-s-d` ? first[t + 1] : load(x)))]);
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
  }

  /** Pone el mapa como dice `L`. La copia de noche solo se pinta cuando va a hacer falta. */
  sync(L: Look): Promise<void> {
    this.routes(L);
    TOWNS.forEach((_, t) => {
      this.tag(t, L);
      this.tape(t, L);
    });
    const key = JSON.stringify([L.owner, L.half, L.stars]);
    if (key === this.painted) return this.busy;
    const job = ++this.job;
    this.busy = this.busy.then(async () => {
      if (job !== this.job) return;
      await this.paint(this.day, L, false);
      this.painted = key;
    });
    return this.busy;
  }

  private tag(t: number, L: Look): void {
    const g = this.tags[t];
    const fame = L.shut?.[t] ? 0 : (L.fame?.[t] ?? 0);
    const text = L.owner[t] < 0 ? `${TOWNS[t].price}` : '★'.repeat(L.stars[t]);
    const note = fame ? `${fame > 0 ? '+' : '−'}${Math.abs(fame)} %` : '';
    const key = `${L.owner[t]}|${L.half[t]}|${text}|${note}`;
    if (g.key === key) return;
    g.key = key;
    setText(g.stars, text);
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

  // ---------- La noche ----------

  async nightfall(L: Look, ms: number): Promise<void> {
    const key = JSON.stringify([L.owner, L.half, L.stars]);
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
    const name = `${t}-${stateOf(L, t)}-d`;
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
    c.strip.style.transform = `translate(${-(cell % 9) * CAR_W}px, ${-Math.floor(cell / 9) * CAR_H}px)`;
  }

  /** Coloca todos los coches en su casilla (sin animar). `gone`: quienes se han arruinado, que van en el coche del inspector. */
  park(pos: number[], gone: number[] = [], props: number[] = []): void {
    pos.forEach((p, i) => {
      this.dress(i, !!gone[i], props[i] ?? -1);
      const same = pos.map((q, j) => (q === p ? j : -1)).filter((j) => j >= 0);
      const [dx, dy, k] = this.slot(same.length, same.indexOf(i));
      const [x, y] = TRACK[p * PER];
      this.set(i, Math.round(x + dx), Math.round(y + dy), k, p);
    });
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

  carAt(i: number): XY {
    return [this.cars[i].x, this.cars[i].y - 26];
  }
  roof(t: number, L: Look): XY {
    const s = SPRITES[`${t}-${stateOf(L, t)}-d`];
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
  amount(text: string, [x, y]: XY, ms: number, bad = false): void {
    const el = h('div', { class: `ho-amount${bad ? ' bad' : ''}` }, text);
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

  /** Rótulos que se pueden pulsar. Las flechas saltan de uno a otro por el mapa. `from`: el que empieza marcado. */
  pick(options: { town: number; note: string }[], done: (t: number) => void, from = -1): () => void {
    const first = Math.max(0, options.findIndex((o) => o.town === from));
    this.labels.classList.add('picking');
    const btns = options.map(({ town, note }, i) =>
      h('button', { type: 'button', class: 'ho-pick focusable', style: `left:${Math.max(200, Math.min(1720, SITES[town].label[0] + (PICK_OFF[town]?.[0] ?? 0)))}px;top:${Math.min(980, SITES[town].label[1] + (PICK_OFF[town]?.[1] ?? 0))}px`, 'data-autofocus': i === first ? true : undefined, onclick: () => done(town) }, h('b', {}, TOWNS[town].name), h('i', {}, note)),
    );
    options.forEach(({ town }) => (this.tags[town].el.style.visibility = 'hidden'));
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

const COIN = svgUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 52" width="48" height="52"><circle cx="24" cy="28" r="21" fill="#9a6a14"/><circle cx="24" cy="23" r="21" fill="#f7d046" stroke="#2b211b" stroke-width="3"/><circle cx="24" cy="23" r="14.5" fill="none" stroke="#c48a1b" stroke-width="2.5"/><path d="M19.5 32V14.5h7a4.5 4.5 0 0 1 0 9h-7" fill="none" stroke="#8a5a10" stroke-width="3.6"/></svg>');

export const SUN = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="24" fill="#f7d046" stroke="#2b211b" stroke-width="5"/>${Array.from({ length: 8 }, (_, i) => `<path d="M50 6v13" stroke="#f07f23" stroke-width="9" stroke-linecap="round" transform="rotate(${i * 45} 50 50)"/>`).join('')}</svg>`;
export const SNOW = `<svg viewBox="0 0 100 100" aria-hidden="true"><g stroke="#2f73b8" stroke-width="8" stroke-linecap="round">${[0, 60, 120].map((a) => `<g transform="rotate(${a} 50 50)"><path d="M50 8v84M38 18l12 12 12-12M38 82l12-12 12 12" fill="none"/></g>`).join('')}</g></svg>`;
export const token = (id: number, size: number): string => tokenSvg(id, size);
