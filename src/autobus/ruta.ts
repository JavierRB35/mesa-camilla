/**
 * Por dónde pasa la carretera. Cada partida se inventa con una semilla: qué tramos hay y en qué orden,
 * dónde están las paradas, qué se cruza por el camino y a qué hora se viaja. Con la misma semilla sale
 * siempre lo mismo, así que en una ronda todos conducen por el mismo sitio. Sin DOM.
 */
import { azar } from './azar';

/** Metros entre un punto de la carretera y el siguiente. */
export const PASO = 4;

export type Zona = 'campo' | 'pueblo' | 'vacas' | 'puerto' | 'tunel' | 'costa' | 'atasco';
export type Clima = 'dia' | 'tarde' | 'gris' | 'noche';

export interface Tramo {
  zona: Zona;
  n: number;
  /** Primer punto y primer punto del siguiente. */
  desde: number;
  hasta: number;
  /** Letrero al entrar, o nada. */
  letrero: string;
}
export interface Parada {
  /** Punto de carretera de la marquesina. */
  i: number;
  nombre: string;
  /** Gente que espera. */
  esperan: number;
}
/** La carretera se parte en dos: un lado es la ruta y el otro da un rodeo y vuelve a ella. */
export interface Cruce {
  /** Punto donde empieza a abrirse. */
  i: number;
  /** Lado de la ruta buena, y lado por el que va este camino (en el rodeo, el contrario). */
  bueno: 1 | -1;
  lado: 1 | -1;
  /** Adónde lleva el otro lado, y qué hay allí. */
  otro: string;
  zona: 'pueblo' | 'vacas';
  puntos: number;
  /** Autoestopistas en el rodeo. */
  gente: number;
}
export interface Suceso {
  que: 'vacas' | 'atasco' | 'obras';
  s: number;
  /** Lado del que salen las vacas, y cuántas. */
  lado: 1 | -1;
  n: number;
}

/** Puntos hasta el último tramo: 1,8 km. El destino queda un poco después. */
const LARGO = 450;
const PARADAS = 4;
/** Un cruce: puntos de campo llano que ocupa, los de antes de abrirse y los que los dos lados son iguales. */
const CRUCE = 50;
const ANTES = 14;
export const ABRE = 32;
/** Puntos de puerto, sin contar el túnel. */
const MONTE = 135;
const RECTAS: readonly Zona[] = ['pueblo', 'tunel', 'atasco'];
/** Hasta dónde se puede uno separar del centro: aceras y paredes no son campo. */
export const TOPES: Record<Zona, number> = { campo: 9, vacas: 9, atasco: 9, costa: 8, puerto: 7, pueblo: 6, tunel: 4.6 };

const PUEBLOS = ['Valdemorcilla', 'Quintanilla del Botijo', 'Fuentelabota', 'Villatuerca de Arriba', 'Peñaboina', 'Castrillo del Tapete', 'Garbanzal de la Sierra', 'Pozo del Abuelo'];
const PUERTOS = ['Puerto del Sabañón', 'Puerto de la Bufanda', 'Alto del Moquillo', 'Puerto Tiritón'];
const TUNELES = ['Túnel del Ratón', 'Túnel de la Tía Paca', 'Túnel del Boquerón'];
const COSTAS = ['Playa de la Sombrilla', 'Cala Chancla', 'Costa del Espeto', 'Playa del Bañador'];
const SITIOS: Record<Zona, readonly string[]> = {
  campo: ['el cruce', 'la venta', 'el olivar', 'la gasolinera', 'el molino'],
  pueblo: ['la plaza', 'el ayuntamiento', 'el mercado', 'la farmacia', 'la churrería'],
  vacas: ['la vaquería', 'la quesería', 'la dehesa', 'el abrevadero'],
  puerto: ['el mirador', 'el refugio', 'la ermita', 'la fuente helada'],
  costa: ['el chiringuito', 'el faro', 'el puerto pesquero', 'la lonja'],
  tunel: [],
  atasco: [],
};
const DESTINOS = ['el balneario', 'la estación', 'el teatro', 'el hotel', 'el casino'];

const suave = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};

export class Ruta {
  readonly tramos: Tramo[] = [];
  readonly paradas: Parada[] = [];
  readonly sucesos: Suceso[] = [];
  readonly cruces: Cruce[] = [];
  /** Lo que solo hay en el último rodeo: gente haciendo autoestop (punto y cuántos) o vacas. */
  autoestop: { i: number; n: number } | null = null;
  extra: Suceso | null = null;
  readonly clima: Clima;
  /** Primer punto y último de la montaña, si la hay. */
  private monte: readonly [number, number] | null = null;
  private costas: Tramo[] = [];
  /** Tramos que son un cruce. */
  private abren: Tramo[] = [];

  constructor(public semilla = 7) {
    const r = azar(semilla * 7919 + 13);
    const baraja = <T>(l: readonly T[]): T[] => {
      const a = [...l];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const nombres = { pueblo: baraja(PUEBLOS), puerto: baraja(PUERTOS), tunel: baraja(TUNELES), costa: baraja(COSTAS) };
    const letrero = (z: Zona) => (z === 'vacas' ? 'Vacas sueltas' : z === 'atasco' ? 'Atasco' : z === 'campo' ? '' : (nombres[z].pop() ?? ''));
    let i = 0;
    const pon = (zona: Zona, puntos: number, texto = letrero(zona)) => {
      this.tramos.push({ zona, n: this.tramos.length, desde: i, hasta: i + puntos, letrero: texto });
      i += puntos;
    };
    pon('campo', 22 + Math.floor(r() * 14));
    for (const z of this.elige(r, baraja, i)) {
      if (z.zona !== 'puerto') {
        pon(z.zona, z.puntos);
        if (z.zona === 'campo') this.abren.push(this.tramos[this.tramos.length - 1]);
        continue;
      }
      const m0 = i;
      pon('puerto', 70);
      if (z.puntos > MONTE) pon('tunel', z.puntos - MONTE);
      pon('puerto', MONTE - 70, '');
      this.monte = [m0, i];
    }
    pon('campo', 1e9);
    this.costas = this.tramos.filter((t) => t.zona === 'costa');
    this.clima = (['dia', 'tarde', 'gris', 'dia', 'noche'] as const)[Math.floor(r() * 5)];

    for (const t of this.abren) {
      const bueno = r() < 0.5 ? 1 : -1;
      const pueblo = r() < 0.6;
      this.cruces.push({ i: t.desde + ANTES, bueno, lado: bueno, otro: nombres.pueblo.pop()!, zona: pueblo ? 'pueblo' : 'vacas', puntos: 32 + Math.floor(r() * 8), gente: r() < 0.55 ? 2 + Math.floor(r() * 2) : 0 });
    }
    this.ponParadas(r, baraja);
    this.ponSucesos(r);
  }

  /** La misma ruta, yéndose por el lado malo del cruce `n`: un rodeo, y luego todo lo demás igual. */
  rodeo(n: number): Ruta {
    const q = this.cruces[n];
    const [j, k] = [q.i + ABRE, q.puntos];
    const lejos = (i: number) => (i >= j ? i + k : i);
    const r: Ruta = Object.create(Ruta.prototype);
    const tramos: Tramo[] = [];
    for (const t of this.tramos) {
      if (t.desde <= j && j < t.hasta) {
        tramos.push({ ...t, hasta: j }, { zona: q.zona, n: 0, desde: j, hasta: j + k, letrero: q.otro }, { ...t, desde: j + k, hasta: t.hasta + k, letrero: '' });
      } else tramos.push({ ...t, desde: lejos(t.desde), hasta: lejos(t.hasta) });
    }
    tramos.forEach((t, m) => (t.n = m));
    const medio = j + Math.round(k * 0.55);
    return Object.assign(r, {
      ...this,
      tramos,
      paradas: this.paradas.map((p) => ({ ...p, i: lejos(p.i) })),
      sucesos: this.sucesos.map((x) => ({ ...x, s: lejos(x.s / PASO) * PASO })),
      cruces: this.cruces.map((x, m) => (m === n ? { ...x, lado: -x.bueno as 1 | -1 } : { ...x, i: lejos(x.i) })),
      monte: this.monte && ([lejos(this.monte[0]), lejos(this.monte[1])] as const),
      costas: tramos.filter((t) => t.zona === 'costa'),
      autoestop: q.gente ? { i: medio, n: q.gente } : null,
      extra: !q.gente && q.zona === 'vacas' ? { que: 'vacas', s: medio * PASO, lado: q.bueno, n: 3 } : null,
    });
  }
  /** El cruce en el que está el punto `i`, contando la recta de antes y hasta `luego` puntos después. */
  cruceEn(i: number, luego = 56): Cruce | undefined {
    return this.cruces.find((q) => i >= q.i - 10 && i < q.i + luego);
  }

  /** Tramos al azar que suman justo `LARGO`: siempre un pueblo, y entre uno y otro, un cruce en el campo. */
  private elige(r: () => number, baraja: <T>(l: readonly T[]) => T[], desde: number): { zona: Zona; puntos: number }[] {
    const entre = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
    const monte = r() < 0.55;
    for (;;) {
      const bolsa = baraja<{ zona: Zona; puntos: number }>([
        { zona: 'puerto', puntos: r() < 0.7 ? MONTE + entre(20, 28) : MONTE },
        { zona: 'pueblo', puntos: entre(40, 56) },
        { zona: 'pueblo', puntos: entre(38, 48) },
        { zona: 'vacas', puntos: entre(40, 70) },
        { zona: 'costa', puntos: entre(55, 80) },
        { zona: 'costa', puntos: entre(40, 60) },
        { zona: 'atasco', puntos: 55 },
      ]);
      const l: { zona: Zona; puntos: number }[] = [];
      let falta = LARGO - desde;
      for (const z of bolsa) {
        if (falta <= 0) break;
        // Solo se recorta lo que se puede recortar.
        const cruce = l.length ? CRUCE : 0;
        const puntos = Math.min(falta - cruce, z.puntos);
        if (puntos < z.puntos && (puntos < 35 || z.zona === 'puerto' || z.zona === 'atasco')) continue;
        if (cruce) l.push({ zona: 'campo', puntos: cruce });
        l.push({ zona: z.zona, puntos });
        falta -= puntos + cruce;
      }
      if (falta === 0 && l.length >= 5 && l.some((z) => z.zona === 'pueblo') && l.some((z) => z.zona === 'puerto') === monte) return l;
    }
  }

  private ponParadas(r: () => number, baraja: <T>(l: readonly T[]) => T[]): void {
    const sitios = Object.fromEntries(Object.entries(SITIOS).map(([z, l]) => [z, baraja(l)])) as Record<Zona, string[]>;
    const vale = (i: number) => {
      const t = this.tramo(i);
      if (t.zona === 'tunel' || t.zona === 'atasco' || i < 24 || i > LARGO - 12 || this.cruces.some((q) => i > q.i - 12 && i < q.i + ABRE + 6)) return false;
      const junto = [this.tramo(i - 12).zona, this.tramo(i + 12).zona];
      return !junto.includes('tunel') && !junto.includes('atasco') && this.paradas.every((p) => Math.abs(p.i - i) >= 40);
    };
    for (let k = 0; k < PARADAS; k++) {
      const quiere = Math.round(36 + k * 104 + (r() - 0.5) * 30);
      let i = quiere;
      for (let d = 0; !vale(i) && d < LARGO; d++) i = quiere + (d % 2 ? -1 : 1) * Math.ceil(d / 2);
      if (!vale(i)) continue;
      const nombre = sitios[this.tramo(i).zona].pop();
      if (nombre) this.paradas.push({ i, nombre, esperan: 3 + Math.floor(r() * 4) });
    }
    this.paradas.sort((a, b) => a.i - b.i);
    this.paradas.push({ i: LARGO + 20, nombre: DESTINOS[Math.floor(r() * DESTINOS.length)], esperan: 0 });
  }

  private ponSucesos(r: () => number): void {
    const lejos = (i: number, d: number) => this.paradas.every((p) => Math.abs(p.i - i) >= d);
    const pon = (que: Suceso['que'], t: Tramo, a: number, b: number) => {
      // Lejos de las paradas y de los demás sucesos: que dé tiempo a verlo venir.
      for (let v = 0; v < 12; v++) {
        const i = Math.round(t.desde + (t.hasta - t.desde) * (a + r() * (b - a)));
        if (i < 40 || !lejos(i, 9) || this.cruces.some((q) => i > q.i - 12 && i < q.i + ABRE + 4) || this.sucesos.some((x) => Math.abs(x.s / PASO - i) < 18)) continue;
        this.sucesos.push({ que, s: i * PASO, lado: r() < 0.5 ? 1 : -1, n: que === 'vacas' ? 2 + Math.floor(r() * 3) : que === 'atasco' ? 4 + Math.floor(r() * 4) : 1 });
        return;
      }
    };
    for (const t of this.tramos) {
      if (t.hasta > LARGO || this.abren.includes(t)) continue;
      if (t.zona === 'atasco') pon('atasco', t, 0.6, 0.62);
      if (t.zona === 'vacas') {
        pon('vacas', t, 0.2, 0.45);
        pon('vacas', t, 0.6, 0.9);
      }
      // Sorpresas donde no se esperan.
      if (t.zona === 'campo' || t.zona === 'costa' || (t.zona === 'puerto' && t.letrero)) {
        const q = r();
        if (q < 0.5) pon('obras', t, 0.25, 0.8);
        else if (q < 0.7) pon('vacas', t, 0.25, 0.8);
      }
      if (t.zona === 'pueblo' && r() < 0.35) pon('obras', t, 0.3, 0.8);
    }
    this.sucesos.sort((a, b) => a.s - b.s);
  }

  get destino(): number {
    return this.paradas.length - 1;
  }

  tramo(i: number): Tramo {
    return this.tramos.find((t) => i < t.hasta) ?? this.tramos[this.tramos.length - 1];
  }
  zonaEn(s: number): Zona {
    return this.tramo(Math.floor(s / PASO)).zona;
  }
  /** Cuánta montaña y cuánta nieve hay, de 0 a 1. */
  nieve(i: number): number {
    if (!this.monte) return 0;
    return suave((i - this.monte[0]) / 30) * suave((this.monte[1] - i) / 30);
  }
  /** Cuánto mar hay a la izquierda, de 0 a 1. */
  mar(i: number): number {
    let m = 0;
    for (const t of this.costas) m = Math.max(m, suave((i - t.desde) / 10) * suave((t.hasta - i) / 10));
    return m;
  }
  /** Altura de la carretera a `s` metros. */
  altura(s: number): number {
    const i = s / PASO;
    const sube = this.monte ? 24 * suave((i - this.monte[0]) / 74) * suave((this.monte[1] - i) / 74) : 0;
    return sube + 4 * Math.sin(s / 95) + 2 * Math.sin(s / 41 + 1) - 2 * Math.sin(1);
  }
  /** La curva más cerrada que se admite: casi recta entre casas, paredes, coches parados y paradas. */
  curva(i: number): number {
    const z = this.tramo(i).zona;
    if (this.cruceEn(i, ABRE + 3)) return 0;
    if (RECTAS.includes(z) || this.paradas.some((p) => Math.abs(p.i - i) < 9)) return 1 / 320;
    return z === 'costa' ? 1 / 130 : 1;
  }
}
