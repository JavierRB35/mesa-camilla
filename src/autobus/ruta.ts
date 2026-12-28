/**
 * Por dónde pasa la carretera. Los pueblos y su orden son de verdad (`recorridos.ts`); lo demás cambia
 * con la semilla: dónde están los cruces, qué hay entre pueblo y pueblo, qué se cruza y a qué hora se viaja. Con la misma semilla sale
 * siempre lo mismo, así que en una ronda todos conducen por el mismo sitio. Sin DOM.
 */
import { azar } from './azar';
import { type Bache, socavones } from './baches';
import { type Guino, GUINOS } from './guinos';
import type { Hito } from './hitos';
import { type Casas, type Lugar, type Recorrido, RECORRIDOS, type Via } from './recorridos';

/** Metros entre un punto de la carretera y el siguiente. */
export const PASO = 4;

export type Zona = 'campo' | 'pueblo' | 'vacas' | 'puerto' | 'tunel' | 'costa' | 'atasco' | 'ciudad' | 'autovia';
/** Lo que se cultiva o crece a los lados. */
export type Paisaje = 'olivar' | 'naranjos' | 'mancha' | 'castilla' | 'verde' | 'pinar' | 'vina' | 'secano' | 'manzanos' | 'esparragos' | 'platanera' | 'lava' | 'laguna' | 'huerta' | 'vega' | 'girasol' | 'dehesa' | 'valsain' | 'bancal' | 'paramo' | 'arrozal' | 'palmeral' | 'desierto';
export type Clima = 'dia' | 'tarde' | 'gris' | 'noche';

export interface Tramo {
  zona: Zona;
  n: number;
  /** Primer punto y primer punto del siguiente. */
  desde: number;
  hasta: number;
  /** Letrero al entrar, o nada. */
  letrero: string;
  paisaje: Paisaje;
  /** Lo que se cultiva a partir del punto `cambia`. */
  luego?: Paisaje;
  cambia?: number;
  casas?: Casas;
  via?: Via;
  /** Ciudad: lado que da a un parque o a un río, sin edificios. */
  parque?: 1 | -1;
  /** Monumentos: qué, en qué lado y en qué punto, contando desde el principio del tramo. */
  hitos?: readonly (readonly [Hito, 1 | -1, number])[];
  guino?: Guino;
}
export interface Parada {
  /** Punto de carretera de la marquesina. */
  i: number;
  nombre: string;
  /** Gente que espera. */
  esperan: number;
  /** Lo que cuenta el GPS al parar. */
  dice: string;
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
  zona: Zona;
  puntos: number;
  /** Autoestopistas en el rodeo. */
  gente: number;
}
/** Glorieta: la carretera da media vuelta a la isla por la derecha, como manda la ley, y sigue de frente. */
export interface Rotonda {
  /** Último punto recto antes de torcer. */
  i: number;
  que: Hito;
  nombre: string;
  dice: string;
}
export interface Suceso {
  que: 'vacas' | 'atasco' | 'obras';
  s: number;
  /** Lado del que salen las vacas, y cuántas. */
  lado: 1 | -1;
  n: number;
}

/** Lo que hay en la calle: pasos con semáforo o sin él, alguien en doble fila en el carril bus y ciclistas. */
export interface EnCalle {
  i: number;
  que: 'semaforo' | 'paso' | 'doble' | 'bici';
  tipo?: 'verde' | 'rojo' | 'cambia';
  /** Gente que cruza, y por qué lado sale. Las bicis de la derecha van por su carril; las otras, por el del autobús. */
  n: number;
  lado: 1 | -1;
}

/** Puntos hasta el último tramo: 1,8 km, más la autovía si la hay. El destino queda un poco después. */
const LARGO = 450;
/** Un cruce: puntos de campo llano que ocupa, los de antes de abrirse y los que los dos lados son iguales. */
const CRUCE = 50;
const ANTES = 14;
export const ABRE = 32;
/** Puntos de puerto, sin contar el túnel. */
const MONTE = 135;
const RECTAS: readonly Zona[] = ['pueblo', 'tunel', 'atasco', 'ciudad'];
/** Hasta dónde se puede uno separar del centro: aceras y paredes no son campo. */
export const TOPES: Record<Zona, number> = { campo: 9, vacas: 9, atasco: 9, costa: 8, puerto: 7, pueblo: 6, tunel: 4.6, ciudad: 6, autovia: 4.7 };
/** Autovía: puntos que ocupa, lo que se ensancha el otro sentido y lo que se puede correr de más (en m/s). */
export const AUTOVIA = 72;
export const OTRO_SENTIDO = 4.6;
const CORRE_MAS = 6;
/**
 * Curvatura de cada punto de una rotonda: a la derecha, a la izquierda alrededor de la isla y otra vez a
 * la derecha. Los números cuadran para salir por la misma línea por la que se entró, y para que el
 * centro de la isla caiga justo en ella.
 */
export const ISLA = 25.75;
const ENTRA = 6 / ISLA / 7;
export const VUELTA: readonly number[] = [ENTRA / 2, ...Array(6).fill(ENTRA), ENTRA / 2, -0.5 / ISLA, ...Array(11).fill(-1 / ISLA), -0.5 / ISLA, ENTRA / 2, ...Array(6).fill(ENTRA), ENTRA / 2, 0];
/** Puntos que ocupa, con un respiro a cada lado. */
export const ROTONDA = VUELTA.length + 6;
/** Puntos de un túnel de los de carretera. */
const TUNEL = 22;
/** A lo que se rodea, en m/s: el autobús frena solo al llegar, y la curva la lleva casi toda él. */
const RODEA = 13.5;
const GUIA = 0.8;
/** Hasta dónde deja llegar la mediana. */
const MEDIANA = 1.45;
/** Lo que se corre la parada a la derecha en la ciudad, con el carril bus. */
export const CORRE = 3.5;
/** Puntos de más del destino por detrás de la marquesina. */
const COLA = 24;

/** Puntos que ocupa una zona de baches. */
const ZONA_BACHES = 12;
/** Puntos de un pueblo, si no se dice otra cosa, y de carretera antes del primero. */
const PUEBLO = 40;
const SALIDA = 24;

const suave = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};

export class Ruta {
  readonly tramos: Tramo[] = [];
  readonly paradas: Parada[] = [];
  readonly sucesos: Suceso[] = [];
  readonly rotondas: Rotonda[] = [];
  readonly cruces: Cruce[] = [];
  /** Semáforos, pasos de cebra, doble fila y bicis de las ciudades. */
  readonly calle: EnCalle[] = [];
  /** Lo que solo hay en el último rodeo: gente haciendo autoestop (punto y cuántos) o vacas. */
  autoestop: { i: number; n: number } | null = null;
  extra: Suceso | null = null;
  /** Miradores en los que los turistas piden una foto: punto de cada uno. */
  readonly fotos: number[] = [];
  readonly clima: Clima;
  readonly recorrido: Recorrido;
  /** Primer punto y último de la montaña, si la hay. */
  monte: readonly [number, number] | null = null;
  private costas: Tramo[] = [];
  private ciudades: Tramo[] = [];
  private autovias: Tramo[] = [];
  /** Baches, agrupados en zonas. */
  readonly baches: Bache[] = [];
  private readonly largo: number;
  /** Tramos que son un cruce. */
  private abren: Tramo[] = [];

  /** `cual`: clave del recorrido, o uno que no está en el menú. Sin ella, el que toque con la semilla. */
  constructor(
    public semilla = 7,
    cual?: string | Recorrido,
  ) {
    const r = azar(semilla * 7919 + 13);
    const uno = <T>(l: readonly T[]): T => l[Math.floor(r() * l.length)];
    const alguno = uno(RECORRIDOS);
    const rec = (this.recorrido = typeof cual === 'object' ? cual : (RECORRIDOS.find((x) => x.clave === cual) ?? alguno));
    let i = 0;
    const pon = (zona: Zona, puntos: number, letrero: string, paisaje: Paisaje, mas: Partial<Tramo> = {}): Tramo => {
      const t = { zona, n: this.tramos.length, desde: i, hasta: i + puntos, letrero, paisaje, ...mas };
      this.tramos.push(t);
      i += puntos;
      return t;
    };
    const conRotonda = (l?: Pick<Lugar, 'puntos' | 'rotonda'>) => (l?.rotonda ? ROTONDA : 0);
    // Los monumentos de una ciudad con rotonda: los de después se corren.
    const enCiudad = (l: Pick<Lugar, 'puntos' | 'rotonda' | 'hitos'>, desde: number) => {
      if (!l.rotonda) return enPuntos(l.hitos, l.puntos!);
      const [que, donde, nombre, dice] = l.rotonda;
      const en = Math.round(donde * l.puntos!);
      this.rotondas.push({ i: desde + en + 3, que, nombre, dice });
      return enPuntos(l.hitos, l.puntos!)?.map(([h, lado, k]) => [h, lado, k >= en ? k + ROTONDA : k] as const);
    };
    const enPuntos = (l: Lugar['hitos'], puntos: number) => l?.map(([h, lado, t]) => [h, lado, Math.round(t * puntos)] as const);
    const para = (l: Lugar, t: Tramo, puntos = t.hasta - t.desde) => {
      const donde = l.parada ?? 0.42 + r() * 0.16;
      this.paradas.push({ i: t.desde + Math.min(puntos - 12, Math.max(12, Math.round(donde * puntos))), nombre: l.nombre, esperan: 3 + Math.floor(r() * 4), dice: l.dice });
    };

    // Lo que ocupa cada sitio; lo que sobre hasta el destino se reparte.
    const { lugares, entre } = rec;
    const tunel = r() < 0.7 ? 20 + Math.floor(r() * 9) : 0;
    const largos = lugares.map((l) => (l.zona === 'puerto' ? MONTE + tunel : (l.puntos ?? PUEBLO)));
    const huecos = entre.map((e) => e.sin ?? CRUCE);
    const fin = rec.destino;
    this.largo = LARGO + AUTOVIA * [rec, ...entre].filter((x) => x.autovia).length + conRotonda(rec.ciudad) + conRotonda(fin);
    // Una ciudad de destino empieza antes, para que dé tiempo a cruzarla.
    const hasta = this.largo + 20 + COLA - (fin.puntos ?? 20 + COLA) - conRotonda(fin);
    const salida = (rec.ciudad?.puntos ?? 0) + conRotonda(rec.ciudad) + (rec.ciudad ? 12 : SALIDA) + Math.floor(r() * 5);
    const suma = (l: readonly number[]) => l.reduce((a, b) => a + b, 0);
    const bajoTierra = entre.filter((e) => e.tunel).length * TUNEL;
    let sobra = hasta - bajoTierra - AUTOVIA * [rec, ...entre].filter((x) => x.autovia).length - salida - suma(largos) - suma(huecos);
    const caben = entre.flatMap((e, j) => (e.zonas?.length ? [j] : []));
    const extra = sobra >= 32 && caben.length ? { j: uno(caben), puntos: Math.min(sobra, 55 + Math.floor(r() * 20)) } : null;
    if (extra) sobra -= extra.puntos;
    // Lo suelto, a los tramos sin cruce si los hay; si no, a todos.
    const reciben = entre.flatMap((e, j) => (e.sin ? [j] : []));
    const van = reciben.length ? reciben : entre.flatMap((e, j) => (e.sin === 0 ? [] : [j]));
    van.forEach((j, k) => (huecos[j] += Math.floor(sobra / van.length) + (k < sobra % van.length ? 1 : 0)));

    if (rec.ciudad) pon('ciudad', rec.ciudad.puntos! + conRotonda(rec.ciudad), rec.titulo, rec.sale, { casas: rec.ciudad.casas, parque: rec.ciudad.parque, hitos: enCiudad(rec.ciudad, 0) });
    pon('campo', salida - i, rec.ciudad ? '' : rec.titulo, rec.sale);
    if (rec.autovia) pon('autovia', AUTOVIA, rec.autovia, rec.sale, { hitos: enPuntos(rec.vistas, AUTOVIA) });
    lugares.forEach((l, j) => {
      const e = entre[j];
      if (l.zona === 'puerto') {
        const m0 = i;
        para(l, pon('puerto', 70, l.nombre, e.paisaje, { via: l.via, hitos: enPuntos(l.hitos, 70) }));
        if (tunel) pon('tunel', tunel, 'Túnel', e.paisaje);
        pon('puerto', MONTE - 70, '', e.paisaje);
        this.monte = [m0, i];
      } else {
        const puntos = largos[j];
        para(l, pon(l.zona ?? 'pueblo', puntos, l.nombre, l.paisaje ?? e.paisaje, { casas: l.casas, via: l.via, hitos: enPuntos(l.hitos, puntos), guino: GUINOS.find((g) => g.lugar === l.nombre) }));
      }
      if (e.autovia) pon('autovia', AUTOVIA, e.autovia, e.paisaje, { hitos: enPuntos(e.vistas, AUTOVIA) });
      const mas = extra?.j === j ? uno(e.zonas!) : null;
      // Unas veces antes del cruce y otras después.
      const antes = r() < 0.5;
      const zona = () => mas && pon(mas[0], extra!.puntos, mas[1], mas[2] ?? e.paisaje);
      if (antes) zona();
      if (e.fijo) pon(e.fijo[0], huecos[j], e.fijo[1], e.fijo[2] ?? e.paisaje, { hitos: enPuntos(e.hitos, huecos[j]) });
      else if (huecos[j]) {
        const t = pon('campo', huecos[j], '', e.paisaje, { hitos: enPuntos(e.hitos, huecos[j]), luego: e.luego, cambia: e.luego && i + (e.sin === undefined ? ANTES + 2 : huecos[j] >> 1) });
        if (e.sin === undefined) {
          this.abren.push(t);
          const [otro, que] = uno((lugares[j + 1] ?? rec.destino).cerca!);
          const bueno = r() < 0.5 ? 1 : -1;
          this.cruces.push({ i: t.desde + ANTES, bueno, lado: bueno, otro, zona: que, puntos: 32 + Math.floor(r() * 8), gente: r() < 0.55 ? 2 + Math.floor(r() * 2) : 0 });
        } else if (rec.turistas) this.fotos.push(Math.round(t.desde + huecos[j] * (0.35 + r() * 0.3)));
      }
      if (!antes) zona();
      if (e.tunel) pon('tunel', TUNEL, e.tunel, e.luego ?? e.paisaje);
    });
    const { luego, paisaje } = entre[entre.length - 1];
    const campo = fin.paisaje ?? luego ?? paisaje;
    const ultimo = (fin.puntos ?? 20 + COLA) + conRotonda(fin);
    pon(fin.zona ?? 'pueblo', ultimo, fin.nombre, campo, { casas: fin.casas, via: fin.via, hitos: fin.rotonda ? enCiudad(fin, i) : enPuntos(fin.hitos, ultimo) });
    this.paradas.push({ i: this.largo + 20, nombre: fin.nombre, esperan: 0, dice: '' });
    pon('campo', 1e9, '', campo);
    this.costas = this.tramos.filter((t) => t.zona === 'costa');
    this.ciudades = this.tramos.filter((t) => t.zona === 'ciudad');
    this.autovias = this.tramos.filter((t) => t.zona === 'autovia');
    this.clima = (['dia', 'tarde', 'gris', 'dia', 'noche'] as const)[Math.floor(r() * 5)];
    this.ponSucesos(r);
    for (const t of this.ciudades) this.ponCalle(t, r);
    this.ponBaches(r);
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
        tramos.push({ ...t, hasta: j, hitos: undefined }, { zona: q.zona, n: 0, desde: j, hasta: j + k, letrero: q.otro, paisaje: t.luego ?? t.paisaje, casas: this.tramos.find((x) => x.casas && x.desde > j)?.casas }, { ...t, desde: j + k, hasta: t.hasta + k, letrero: '', paisaje: t.luego ?? t.paisaje, luego: undefined, hitos: t.hitos?.map(([h, l, p]) => [h, l, p - (j - t.desde)] as const) });
      } else tramos.push({ ...t, desde: lejos(t.desde), hasta: lejos(t.hasta), cambia: t.cambia && lejos(t.cambia) });
    }
    tramos.forEach((t, m) => (t.n = m));
    const medio = j + Math.round(k * 0.55);
    return Object.assign(r, {
      ...this,
      tramos,
      paradas: this.paradas.map((p) => ({ ...p, i: lejos(p.i) })),
      sucesos: this.sucesos.map((x) => ({ ...x, s: lejos(x.s / PASO) * PASO })),
      cruces: this.cruces.map((x, m) => (m === n ? { ...x, lado: -x.bueno as 1 | -1 } : { ...x, i: lejos(x.i) })),
      fotos: this.fotos.map(lejos),
      rotondas: this.rotondas.map((x) => ({ ...x, i: lejos(x.i) })),
      calle: this.calle.map((x) => ({ ...x, i: lejos(x.i) })),
      ciudades: tramos.filter((t) => t.zona === 'ciudad'),
      autovias: tramos.filter((t) => t.zona === 'autovia'),
      baches: this.baches.map((x) => ({ ...x, s: x.s + (lejos(x.s / PASO) - x.s / PASO) * PASO })),
      monte: this.monte && ([lejos(this.monte[0]), lejos(this.monte[1])] as const),
      costas: tramos.filter((t) => t.zona === 'costa'),
      autoestop: q.gente ? { i: medio, n: q.gente } : null,
      extra: !q.gente && q.zona === 'vacas' ? { que: 'vacas', s: medio * PASO, lado: q.bueno, n: 3 } : null,
    });
  }
  /** Dónde van los carteles de cada cruce: uno con tiempo para pensarlo y otro encima. Lo que dicen es siempre verdad. */
  carteles(): { i: number; hacia: Record<-1 | 1, string>; via?: Via }[] {
    return this.cruces.flatMap((q) => {
      const bien = this.paradas.find((p) => p.i > q.i)!.nombre;
      const via = this.tramos.find((t) => t.letrero === bien)?.via;
      const hacia = q.bueno > 0 ? { 1: bien, [-1]: q.otro } : { 1: q.otro, [-1]: bien };
      return [q.i - 17, q.i - 4].filter((i) => this.tramo(i).zona !== 'tunel').map((i) => ({ i, hacia: hacia as Record<-1 | 1, string>, via }));
    });
  }
  /** El cruce en el que está el punto `i`, contando la recta de antes y hasta `luego` puntos después. */
  cruceEn(i: number, luego = 56): Cruce | undefined {
    return this.cruces.find((q) => i >= q.i - 10 && i < q.i + luego);
  }

  /** La rotonda en la que está el punto `i`, con `aire` puntos de más a cada lado. */
  rotonda(i: number, aire = 0): Rotonda | undefined {
    return this.rotondas.find((q) => i > q.i - aire && i <= q.i + VUELTA.length + aire);
  }

  /** Cada cien metros, un paso: siempre alguno con semáforo y alguno sin él. Entre medias, alguien estorbando. */
  private ponCalle(t: Tramo, r: () => number): void {
    // Se reparte como si no hubiera rotonda, y luego se corre lo de después.
    const q = this.rotondas.find((x) => x.i > t.desde && x.i < t.hasta);
    const corre = (i: number) => (q && i > q.i - 3 ? i + ROTONDA : i);
    const fin = Math.min(t.hasta, this.paradas[this.destino].i - 4) - 12 - (q ? ROTONDA : 0);
    const desde = Math.max(t.desde, 8) + 16;
    const n = Math.max(2, Math.floor((fin - desde) / 22) + 1);
    const hueco = (fin - desde) / Math.max(1, n - 1);
    const luces = (['rojo', 'cambia', 'verde'] as const).map((tipo) => [r(), tipo] as const).sort((a, b) => a[0] - b[0]);
    const sinLuz = Math.floor(r() * n);
    const lado = () => (r() < 0.5 ? 1 : -1);
    for (let j = 0, k = 0; j < n; j++) {
      const i = Math.round(desde + j * hueco + (r() - 0.5) * 4);
      this.calle.push(j === sinLuz ? { i: corre(i), que: 'paso', n: 1 + Math.floor(r() * 3), lado: lado() } : { i: corre(i), que: 'semaforo', tipo: luces[k++ % 3][1], n: 2 + Math.floor(r() * 3), lado: lado() });
      // En el carril bus, a mitad de manzana: una furgoneta que «es un momento», o una bici que se ha colado.
      if (j < n - 1) this.calle.push({ i: corre(Math.round(i + hueco * (0.45 + r() * 0.12))), que: r() < 0.72 ? 'doble' : 'bici', n: 1, lado: -1 });
    }
    for (let i = desde - 6; i < fin; i += 9 + Math.floor(r() * 9)) this.calle.push({ i: corre(i), que: 'bici', n: 1, lado: 1 });
    this.calle.sort((a, b) => a.i - b.i);
  }

  private ponSucesos(r: () => number): void {
    const lejos = (i: number, d: number) => this.paradas.every((p) => Math.abs(p.i - i) >= d) && this.fotos.every((f) => Math.abs(f - i) >= 12);
    const pon = (que: Suceso['que'], t: Tramo, a: number, b: number) => {
      // Lejos de las paradas y de los demás sucesos: que dé tiempo a verlo venir.
      for (let v = 0; v < 12; v++) {
        const i = Math.round(t.desde + (t.hasta - t.desde) * (a + r() * (b - a)));
        if (i < 40 || i > this.largo - 10 || !lejos(i, 9) || this.cruces.some((q) => i > q.i - 12 && i < q.i + ABRE + 4) || this.sucesos.some((x) => Math.abs(x.s / PASO - i) < 18)) continue;
        this.sucesos.push({ que, s: i * PASO, lado: r() < 0.5 ? 1 : -1, n: que === 'vacas' ? 2 + Math.floor(r() * 3) : que === 'atasco' ? 4 + Math.floor(r() * 4) : 1 });
        return;
      }
    };
    for (const t of this.tramos) {
      if (t.hasta > this.largo || !t.desde) continue;
      if (t.zona === 'atasco') pon('atasco', t, 0.6, 0.62);
      if (t.zona === 'vacas') {
        pon('vacas', t, 0.2, 0.45);
        pon('vacas', t, 0.6, 0.9);
      }
      // Sorpresas donde no se esperan.
      if (t.zona === 'campo' || t.zona === 'costa' || (t.zona === 'puerto' && t.letrero)) {
        const q = r();
        if (q < 0.5) pon('obras', t, 0.25, 0.85);
        else if (q < 0.7 && !this.recorrido.turistas) pon('vacas', t, 0.25, 0.85);
      }
      if (t.zona === 'pueblo' && r() < 0.35) pon('obras', t, 0.3, 0.8);
      if (t.zona === 'autovia' && r() < 0.45) pon('obras', t, 0.35, 0.65);
    }
    this.sucesos.sort((a, b) => a.s - b.s);
  }

  /** Una o dos zonas de baches en carretera abierta: se ven venir, y hay sitio para esquivarlos. */
  private ponBaches(r: () => number): void {
    const vale = (i: number, aire: number) => {
      const t = this.tramo(i);
      if (!['campo', 'costa', 'vacas'].includes(t.zona) || i + ZONA_BACHES > t.hasta || this.ensanche(i - 2)) return false;
      if (this.paradas.some((p) => i > p.i - 22 && i < p.i + 6) || this.fotos.some((f) => Math.abs(f - i) < 14) || this.cruces.some((q) => i > q.i - ZONA_BACHES - aire && i < q.i + ABRE + 2)) return false;
      return this.sucesos.every((x) => Math.abs(x.s / PASO - i - ZONA_BACHES / 2) > aire);
    };
    const donde = (aire: number) => Array.from({ length: this.largo - 60 }, (_, k) => 40 + k).filter((i) => vale(i, aire));
    let caben = donde(14);
    // En las rutas más llenas, algo más juntos; lo que nunca falta es el sitio para una.
    for (let aire = 11; !caben.length && aire >= 0; aire -= 3) caben = donde(aire);
    for (let n = 1 + Math.floor(r() * 2); n && caben.length; n--) {
      const i = caben[Math.floor(r() * caben.length)];
      this.baches.push(...socavones(i * PASO, r));
      caben = caben.filter((k) => Math.abs(k - i) > 80);
    }
    this.baches.sort((a, b) => a.s - b.s);
  }

  get destino(): number {
    return this.paradas.length - 1;
  }

  tramo(i: number): Tramo {
    return this.tramos.find((t) => i < t.hasta) ?? this.tramos[this.tramos.length - 1];
  }
  /** Lo que se ve crecer en el punto `i`. */
  paisaje(i: number): Paisaje {
    const t = this.tramo(i);
    return t.luego && i >= t.cambia! ? t.luego : t.paisaje;
  }
  zonaEn(s: number): Zona {
    return this.tramo(Math.floor(s / PASO)).zona;
  }
  /** Cuánta montaña y cuánta nieve hay, de 0 a 1. */
  nieve(i: number): number {
    if (!this.monte) return 0;
    return suave((i - this.monte[0]) / 30) * suave((this.monte[1] - i) / 30);
  }
  /** Subida al volcán: cuánta ladera hay a los lados, de 0 a 1, sin contar los cruces. */
  volcan(i: number): number {
    if (!this.recorrido.fondo?.teide) return 0;
    const [a, b] = [this.paradas[1].i - 14, this.paradas[3].i + 6];
    let l = suave((i - a) / 26) * suave((b - i) / 26);
    for (const q of this.cruces) l *= 1 - suave((i - q.i + 40) / 26) * suave((q.i + ABRE + 50 - i) / 26);
    return l;
  }
  /** Cuánto se ha ensanchado ya la calle con el carril bus, de 0 a 1. Al empezar la ruta ya está. */
  ensanche(i: number): number {
    let e = 0;
    for (const t of this.ciudades) e = Math.max(e, (t.desde ? suave((i - t.desde - 3) / 8) : 1) * suave((t.hasta - i) / 18));
    return Math.max(e, this.autovia(i));
  }
  /** Cuánta autovía hay, de 0 a 1: dos carriles por sentido y mediana. */
  autovia(i: number): number {
    let a = 0;
    for (const t of this.autovias) a = Math.max(a, suave((i - t.desde - 3) / 9) * suave((t.hasta - i) / 18));
    return a;
  }
  /** Hasta dónde se puede ir a cada lado en el metro `s`, y cuánto se puede correr de más. */
  libre(s: number): { tope: number; izq?: number; corre?: number; frena?: number; guia?: number } {
    const tope = TOPES[this.zonaEn(s)];
    const q = this.rotondas.find((x) => s > x.i * PASO - 80 && s < (x.i + VUELTA.length) * PASO);
    if (q) {
      const antes = Math.max(0, q.i * PASO - s);
      // Todos los carriles van para el mismo lado, pero a la isla no se sube nadie.
      return { tope, frena: Math.sqrt(RODEA * RODEA + 10 * antes), ...(antes ? {} : { izq: -4.2, guia: GUIA }) };
    }
    const a = this.autovia(s / PASO);
    return a ? { tope: TOPES.campo + (tope - TOPES.campo) * a, izq: -TOPES.campo + (TOPES.campo + MEDIANA) * a, corre: CORRE_MAS * a } : { tope: this.zonaEn(s) === 'autovia' ? TOPES.campo : tope };
  }
  /** Por dónde va el carril bici: por la acera, y por detrás de las marquesinas. */
  bici(i: number): number {
    let e = 0;
    for (const p of this.paradas) e = Math.max(e, 1 - suave((Math.abs(p.i - i) - 2) / 3));
    return 10.6 + 2 * e;
  }
  /** Lado del mar y de los barrancos. */
  get bajo(): 1 | -1 {
    return this.recorrido.bajo ?? -1;
  }
  /** Cuánto mar hay a ese lado, de 0 a 1. */
  mar(i: number): number {
    let m = 0;
    for (const t of this.costas) m = Math.max(m, suave((i - t.desde) / 10) * suave((t.hasta - i) / 10));
    return m;
  }
  /** Altura de la carretera a `s` metros. */
  altura(s: number): number {
    const i = s / PASO;
    const sube = this.monte ? 24 * suave((i - this.monte[0]) / 74) * suave((this.monte[1] - i) / 74) : 0;
    // Al Teide todo es cuesta arriba.
    const teide = this.recorrido.fondo?.teide ? 0.17 * Math.min(i, this.largo) : 0;
    return teide + sube + 4 * Math.sin(s / 95) + 2 * Math.sin(s / 41 + 1) - 2 * Math.sin(1);
  }
  /** La curva más cerrada que se admite: casi recta entre casas, paredes, coches parados y paradas. */
  curva(i: number): number {
    const z = this.tramo(i).zona;
    if (this.cruceEn(i, ABRE + 3)) return 0;
    if (RECTAS.includes(z) || this.paradas.some((p) => Math.abs(p.i - i) < 9)) return 1 / 320;
    return z === 'costa' ? 1 / 130 : z === 'autovia' ? 1 / 240 : 1;
  }
}
