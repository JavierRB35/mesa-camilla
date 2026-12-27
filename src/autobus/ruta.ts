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
export interface Suceso {
  que: 'vacas' | 'atasco' | 'obras';
  s: number;
  /** Lado del que salen las vacas, y cuántas. */
  lado: 1 | -1;
  n: number;
}

/** Puntos hasta el último tramo: 1,6 km. El destino queda un poco después. */
const LARGO = 405;
const PARADAS = 5;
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
  readonly clima: Clima;
  /** Primer punto y último de la montaña, si la hay. */
  private monte: readonly [number, number] | null = null;
  private costas: Tramo[] = [];

  constructor(readonly semilla = 7) {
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
        continue;
      }
      const m0 = i;
      pon('puerto', 80);
      if (z.puntos > 160) pon('tunel', z.puntos - 155);
      pon('puerto', 75, z.puntos > 160 ? '' : undefined);
      if (z.puntos <= 160) this.tramos[this.tramos.length - 1].letrero = '';
      this.monte = [m0, i];
    }
    pon('campo', 1e9);
    this.costas = this.tramos.filter((t) => t.zona === 'costa');
    this.clima = (['dia', 'tarde', 'gris', 'dia', 'noche'] as const)[Math.floor(r() * 5)];

    this.ponParadas(r, baraja);
    this.ponSucesos(r);
  }

  /** Tramos al azar que suman justo `LARGO`: siempre un pueblo, nunca dos iguales seguidos. */
  private elige(r: () => number, baraja: <T>(l: readonly T[]) => T[], desde: number): { zona: Zona; puntos: number }[] {
    const entre = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
    for (;;) {
      const bolsa = baraja<{ zona: Zona; puntos: number }>([
        { zona: 'puerto', puntos: r() < 0.7 ? 155 + entre(24, 32) : 155 },
        { zona: 'pueblo', puntos: entre(45, 58) },
        { zona: 'pueblo', puntos: entre(40, 50) },
        { zona: 'vacas', puntos: entre(50, 70) },
        { zona: 'costa', puntos: entre(55, 80) },
        { zona: 'costa', puntos: entre(45, 60) },
        { zona: 'atasco', puntos: 55 },
        { zona: 'campo', puntos: entre(35, 60) },
        { zona: 'campo', puntos: entre(35, 50) },
      ]);
      const l: { zona: Zona; puntos: number }[] = [];
      let falta = LARGO - desde;
      for (const z of bolsa) {
        if (falta <= 0) break;
        if ((l.length ? l[l.length - 1].zona : 'campo') === z.zona) continue;
        // Solo se recorta lo que se puede recortar.
        const puntos = Math.min(falta, z.puntos);
        if (puntos < z.puntos && (puntos < 35 || z.zona === 'puerto' || z.zona === 'atasco')) continue;
        l.push({ zona: z.zona, puntos });
        falta -= puntos;
      }
      if (falta === 0 && l.some((z) => z.zona === 'pueblo') && l[l.length - 1].zona !== 'campo') return l;
    }
  }

  private ponParadas(r: () => number, baraja: <T>(l: readonly T[]) => T[]): void {
    const sitios = Object.fromEntries(Object.entries(SITIOS).map(([z, l]) => [z, baraja(l)])) as Record<Zona, string[]>;
    const vale = (i: number) => {
      const t = this.tramo(i);
      if (t.zona === 'tunel' || t.zona === 'atasco' || i < 24 || i > LARGO - 12) return false;
      const junto = [this.tramo(i - 12).zona, this.tramo(i + 12).zona];
      return !junto.includes('tunel') && !junto.includes('atasco') && this.paradas.every((p) => Math.abs(p.i - i) >= 40);
    };
    for (let k = 0; k < PARADAS; k++) {
      const quiere = Math.round(32 + k * 76 + (r() - 0.5) * 26);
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
        if (i < 40 || !lejos(i, 9) || this.sucesos.some((x) => Math.abs(x.s / PASO - i) < 18)) continue;
        this.sucesos.push({ que, s: i * PASO, lado: r() < 0.5 ? 1 : -1, n: que === 'vacas' ? 2 + Math.floor(r() * 3) : que === 'atasco' ? 4 + Math.floor(r() * 4) : 1 });
        return;
      }
    };
    for (const t of this.tramos) {
      if (t.hasta > LARGO) continue;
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
    if (RECTAS.includes(z) || this.paradas.some((p) => Math.abs(p.i - i) < 9)) return 1 / 320;
    return z === 'costa' ? 1 / 130 : 1;
  }
}
