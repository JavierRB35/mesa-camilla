/** Formas sencillas de colores planos para la carretera y el autobús. La luz va ya en el color. */
import { azar } from './azar';
import { bache, limite, mediana, puente, quitamiedos, RAYA_AUTOVIA, senalBaches } from './autovia';
import type { Carretera } from './carretera';
import { ENSANCHE, MEDIA } from './fisica';
import { ACERA, ARCEN, ARENA, ASFALTO, AZUL, CAL, CAMPOS, cara, CIPRES, type Color, CUNETA, FACHADAS, FIESTA, hex, LUZ, Malla, MAR, marcoEn, mezcla, NEGRO, NIEVE, type Ojo, OLIVO, PALMA, PASTO, PIEDRA, PINO, POSTE, PUERTAS, RAYA, ROCA, TEJA, TRONCO, type V } from './formas';
export { BYTES, type Color, Malla } from './formas';
import { casa, chalet, hito, HUECO_HITO, mirador } from './hitos';
import { flamencos, nube, planta, SAL, SALADA, type Sitio, TIERRA } from './plantas';
import type { Recorrido } from './recorridos';
import { banderita } from './piezas';
import { ABIERTA } from './rotondas';
import { type Clima, CORRE, ISLA, OTRO_SENTIDO, PASO, type Tramo, VUELTA } from './ruta';
import { bloque, cebra, FACHADA, jardin, letrasBus, RAYA_BUS, ROJIZO, semaforo, senalPaso, senalRotonda, VERDE_BICI } from './urbe';

/** Una vaca mirando hacia −z. Con `come`, la cabeza en la hierba. */
export function vaca(m: Malla, pelo: number, come = false): void {
  const [c, mancha] = pelo ? [hex('#a8683c'), hex('#8c5330')] : [hex('#f4efe6'), hex('#34302f')];
  m.caja(-0.45, 0.45, 0.75, 1.6, -1.05, 1, c);
  for (const l of [-1, 1]) {
    cara(m, -l, 0.47, 1.05, 1.62, -0.7, 0.05, mancha, 0.95);
    cara(m, -l, 0.47, 0.85, 1.35, 0.4, 0.9, mancha, 0.95);
    for (const z of [-0.8, 0.75]) m.caja(l * 0.3 - 0.1, l * 0.3 + 0.1, 0, 0.8, z - 0.1, z + 0.1, c);
  }
  m.cuad([-0.35, 1.61, 0.5], [0.4, 1.61, 0.5], [0.4, 1.61, -0.4], [-0.35, 1.61, -0.4], mancha, 1);
  const [y, z] = come ? [0.15, -1.45] : [1.35, -1.55];
  m.caja(-0.22, 0.22, y, y + 0.5, z, z + 0.6, c);
  m.caja(-0.2, 0.2, y, y + 0.25, z - 0.14, z, hex('#e3a79a'));
  for (const l of [-1, 1]) m.tri([l * 0.18, y + 0.5, z + 0.35], [l * 0.18 + 0.12, y + 0.5, z + 0.35], [l * 0.42, y + 0.8, z + 0.35], POSTE, 1);
}

/** Marquesina con su poste, a la derecha de la carretera. */
function marquesina(m: Malla, destino: boolean): void {
  const [x0, x1] = [6.1, 7.5];
  const AMARILLO = hex('#f3c33c');
  // Suelo, y la bahía pintada de amarillo.
  m.caja(4.9, x1 + 0.2, -1.6, 0.06, -5, 4.5, ACERA[0]);
  for (let z = -7; z < 7; z += 2) m.cuad([4.05, 0.04, z + 1.3], [4.3, 0.04, z + 1.3], [4.3, 0.04, z], [4.05, 0.04, z], AMARILLO, 1);
  for (const z of [-2.4, 2.4]) for (const x of [x0 + 0.1, x1 - 0.1]) m.caja(x - 0.06, x + 0.06, 0, 2.6, z - 0.06, z + 0.06, NEGRO);
  m.caja(x0 - 0.3, x1 + 0.1, 2.6, 2.8, -2.8, 2.8, AZUL);
  m.cuad([x1, 0.4, -2.4], [x1, 0.4, 2.4], [x1, 2.4, 2.4], [x1, 2.4, -2.4], hex('#bcd6de'), 1);
  m.caja(x1 - 0.6, x1 - 0.15, 0.45, 0.55, -1.8, 1.8, TRONCO);
  // Poste con la señal, que se ve de lejos.
  m.caja(5.3, 5.42, 0, 3.6, 3.7, 3.82, NEGRO);
  m.cuad([4.6, 3.1, 3.9], [6.1, 3.1, 3.9], [6.1, 4.6, 3.9], [4.6, 4.6, 3.9], destino ? FIESTA[0] : AZUL, 1);
  m.cuad([4.85, 3.5, 3.95], [5.85, 3.5, 3.95], [5.85, 4.3, 3.95], [4.85, 4.3, 3.95], RAYA, 1);
  for (const x of [5.0, 5.4]) m.cuad([x, 3.85, 3.98], [x + 0.3, 3.85, 3.98], [x + 0.3, 4.18, 3.98], [x, 4.18, 3.98], destino ? FIESTA[0] : AZUL, 1);
}

/** Colores de la ropa de los viajeros. */
export const ROPA = [hex('#d8453b'), hex('#3f8fc4'), hex('#f3c33c'), hex('#4fa15a'), hex('#8a5fb0'), hex('#ef8a4a')];
/** Alguien de pie, mirando hacia −z. */
export function persona(color: number): Malla {
  const m = new Malla(200);
  const ropa = ROPA[color];
  const PIEL = hex(color % 2 ? '#e0a982' : '#c98f68');
  for (const l of [-1, 1]) m.caja(l * 0.13 - 0.09, l * 0.13 + 0.09, 0, 0.75, -0.1, 0.1, NEGRO);
  m.caja(-0.28, 0.28, 0.75, 1.4, -0.16, 0.16, ropa);
  for (const l of [-1, 1]) m.caja(l * 0.35 - 0.07, l * 0.35 + 0.07, 0.8, 1.38, -0.09, 0.09, ropa);
  m.caja(-0.17, 0.17, 1.42, 1.8, -0.17, 0.17, PIEL);
  m.caja(-0.2, 0.2, 1.72, 1.9, -0.2, 0.2, color % 3 ? hex('#4a3528') : hex('#d9d4cc'));
  return m;
}

/** La vaca hecha una alfombra, plana sobre el suelo y vista desde arriba, con la cabeza hacia −z. */
export function alfombra(pelo: number): Malla {
  const [c, mancha] = pelo ? [hex('#b9763f'), hex('#8c5330')] : [hex('#fbf7ee'), hex('#34302f')];
  const m = new Malla(400);
  let y = 0.06;
  // Capas muy finas, de abajo arriba.
  const plano = (pts: readonly (readonly [number, number])[], col: Color) => {
    y += 0.012;
    const [cx, cz] = [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
    for (let i = 0; i < pts.length; i++) {
      const [p, q] = [pts[i], pts[(i + 1) % pts.length]];
      m.tri([p[0], y, p[1]], [q[0], y, q[1]], [cx, y, cz], col, 1);
      m.tri([q[0], y, q[1]], [p[0], y, p[1]], [cx, y, cz], col, 1);
    }
  };
  const ovalo = (x: number, z: number, a: number, b: number, col: Color, n = 10) => plano(Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * a, z + Math.sin((i / n) * Math.PI * 2) * b] as const), col);
  for (const lx of [-1, 1])
    for (const lz of [-1, 1]) {
      ovalo(lx * 0.95, lz * 0.85, 0.42, 0.24, c, 8);
      ovalo(lx * 1.27, lz * 0.95, 0.16, 0.2, NEGRO, 6);
    }
  ovalo(0.1, 1.35, 0.07, 0.4, mancha, 6);
  ovalo(0, 0, 0.85, 1.2, c, 12);
  ovalo(-0.4, 0.45, 0.3, 0.42, mancha, 7);
  ovalo(0.42, -0.2, 0.28, 0.46, mancha, 7);
  ovalo(-0.25, -0.65, 0.2, 0.22, mancha, 6);
  for (const l of [-1, 1]) {
    ovalo(l * 0.62, -1.42, 0.26, 0.13, mancha, 7);
    plano([[l * 0.2, -1.75], [l * 0.52, -2.05], [l * 0.4, -1.7]], POSTE);
  }
  ovalo(0, -1.45, 0.46, 0.46, c, 10);
  ovalo(0, -1.18, 0.36, 0.22, hex('#eeb0a4'), 8);
  for (const l of [-1, 1]) {
    ovalo(l * 0.14, -1.16, 0.05, 0.06, NEGRO, 5);
    ovalo(l * 0.19, -1.58, 0.15, 0.17, POSTE, 8);
    ovalo(l * 0.16, -1.53, 0.07, 0.08, NEGRO, 6);
    // Cejas de enfado.
    plano([[l * 0.02, -1.66], [l * 0.36, -1.86], [l * 0.38, -1.76], [l * 0.03, -1.58]], NEGRO);
  }
  ovalo(0, -0.86, 0.16, 0.18, FIESTA[1], 6);
  return m;
}

/** Valla de obra, a rayas. */
export function valla(): Malla {
  const m = new Malla(200);
  for (const x of [-1.05, 1.05]) m.caja(x - 0.06, x + 0.06, 0, 1.75, -0.06, 0.06, NEGRO);
  for (const y of [0.45, 1.2]) for (let j = 0; j < 6; j++) m.caja(-1.3 + j * 0.434, -1.3 + (j + 1) * 0.434, y, y + 0.46, -0.05, 0.05, j % 2 ? RAYA : FIESTA[0]);
  for (const x of [-1.05, 1.05]) m.caja(x - 0.12, x + 0.12, 1.75, 2.05, -0.12, 0.12, FIESTA[1]);
  return m;
}

/** Colores de cada hora: cielo por arriba, horizonte y luz sobre todo lo demás. */
export const LUCES: Record<Clima, { alto: Color; bajo: Color; luz: Color }> = {
  dia: { alto: [104, 164, 214], bajo: [226, 222, 205], luz: [1, 1, 1] },
  tarde: { alto: [122, 112, 168], bajo: [252, 190, 128], luz: [1, 0.84, 0.68] },
  gris: { alto: [142, 154, 166], bajo: [204, 208, 210], luz: [0.82, 0.86, 0.9] },
  noche: { alto: [14, 20, 50], bajo: [62, 72, 114], luz: [0.5, 0.55, 0.78] },
};

const SOMBRA = hex('#4c4a4f');

/** Coches de hace unos años, mirando hacia −z. */
export function coche(color: number): Malla {
  const c = [hex('#d8453b'), hex('#f2efe6'), hex('#4b86b8'), hex('#e0b13d'), hex('#6f8f63')][color];
  const CRISTAL = hex('#3a4d5c');
  const m = new Malla(400);
  m.cuad([-1.1, 0.05, 2.3], [0.95, 0.05, 2.3], [0.95, 0.05, -2.2], [-1.1, 0.05, -2.2], SOMBRA, 1);
  m.caja(-0.85, 0.85, 0.35, 0.95, -2.1, 2.1, c);
  // Cabina: cristales alrededor y techo del color del coche.
  const [a, b, y0, y1] = [0.8, 0.62, 0.95, 1.5];
  m.cuad([-a, y0, 1.5], [a, y0, 1.5], [b, y1, 1], [-b, y1, 1], CRISTAL, 1.1);
  m.cuad([a, y0, -0.9], [-a, y0, -0.9], [-b, y1, -0.4], [b, y1, -0.4], CRISTAL, 1.1);
  m.cuad([a, y0, 1.5], [a, y0, -0.9], [b, y1, -0.4], [b, y1, 1], CRISTAL);
  m.cuad([-a, y0, -0.9], [-a, y0, 1.5], [-b, y1, 1], [-b, y1, -0.4], CRISTAL);
  m.cuad([-b, y1, 1], [b, y1, 1], [b, y1, -0.4], [-b, y1, -0.4], c);
  for (const l of [-1, 1]) {
    for (const z of [-1.3, 1.3]) m.caja(l * 0.8 - 0.09, l * 0.8 + 0.09, 0.05, 0.62, z - 0.31, z + 0.31, NEGRO);
    m.cuad([l * 0.62 - 0.17, 0.6, 2.12], [l * 0.62 + 0.17, 0.6, 2.12], [l * 0.62 + 0.17, 0.82, 2.12], [l * 0.62 - 0.17, 0.82, 2.12], hex('#a5202a'), 1);
    m.cuad([l * 0.6 + 0.18, 0.58, -2.12], [l * 0.6 - 0.18, 0.58, -2.12], [l * 0.6 - 0.18, 0.84, -2.12], [l * 0.6 + 0.18, 0.84, -2.12], hex('#fff6d0'), 1.1);
  }
  m.cuad([-0.25, 0.5, 2.12], [0.25, 0.5, 2.12], [0.25, 0.64, 2.12], [-0.25, 0.64, 2.12], POSTE, 1);
  return m;
}

/** El tractor del atasco, con su remolque de paja. */
export function tractor(): Malla {
  const m = new Malla(600);
  const [VERDE, PAJA] = [hex('#3f8a4c'), [hex('#e6c25f'), hex('#dab452')]];
  m.cuad([-1.3, 0.05, 3.7], [1.1, 0.05, 3.7], [1.1, 0.05, -3.4], [-1.3, 0.05, -3.4], SOMBRA, 1);
  m.caja(-0.42, 0.42, 0.7, 1.45, -3.3, -1.6, VERDE);
  m.caja(-0.7, 0.7, 0.7, 1.3, -1.6, -0.6, VERDE);
  m.caja(-0.65, 0.65, 2.35, 2.5, -1.7, -0.5, VERDE);
  for (const l of [-1, 1]) {
    for (const z of [-1.6, -0.62]) m.caja(l * 0.6 - 0.05, l * 0.6 + 0.05, 1.3, 2.35, z, z + 0.1, NEGRO);
    m.caja(l * 0.85 - 0.18, l * 0.85 + 0.18, 0, 1.5, -1.75, -0.35, NEGRO);
    m.caja(l * 0.6 - 0.12, l * 0.6 + 0.12, 0, 0.8, -3.2, -2.5, NEGRO);
    m.caja(l * 0.9 - 0.1, l * 0.9 + 0.1, 0, 0.8, 1.5, 2.3, NEGRO);
  }
  m.caja(-0.25, 0.25, 1.4, 2.05, -1.35, -0.95, hex('#3a5f8a'));
  m.caja(-0.19, 0.19, 2.05, 2.33, -1.3, -1, hex('#e0a982'));
  m.caja(-1.05, 1.05, 0.7, 0.9, 0.1, 3.5, TRONCO);
  for (let f = 0; f < 3; f++) for (let j = 0; j < 3; j++) m.caja(-1 + f * 0.06, 1 - f * 0.06, 0.9 + f * 0.62, 1.5 + f * 0.62, 0.15 + j * 1.12, 1.23 + j * 1.12, PAJA[(f + j) % 2]);
  return m;
}

/** Hueco del túnel, del suelo al techo, y el borde de piedra de la boca. */
const HUECO: readonly (readonly [number, number])[] = [[5.6, -0.12], [6.7, 4.6], [5.7, 7.1], [3.1, 8.9], [0, 9.5]];
const BOCA: readonly (readonly [number, number])[] = [[8.3, -0.5], [8.3, 5.4], [7, 8.9], [3.8, 11.1], [0, 11.8]];
/** Perfil del monte por encima del túnel, desde el centro: sube por un lado y baja al barranco por el otro. */
const FALDA = [0, 3.8, 7, 8.3, 16, 46, 130];
const CUMBRE = { sube: [17, 17.6, 18.4, 19, 24, 37, 54], baja: [17, 16.6, 16, 15.6, 12.5, 2, -22] };

/** Las maletas que quedan en la baca, juntas. */
export function baca(maletas: readonly { malla: Malla; en: V }[]): Malla {
  const m = new Malla(600);
  for (const { malla, en } of maletas) m.junta(malla, en);
  return m;
}

/** Puntos de carretera de cada trozo. */
export const TROZO = 24;
const LADOS = [130, 46, 16, 5.6, MEDIA + 0.15, MEDIA - 0.13, 0.1];

const ruido = (i: number, j: number) => azar((i * 73856093) ^ (j * 19349663))();

/** Pórtico de un cruce, de lado a lado: los dos carteles los escribe `letreros.ts`. */
export const PORTICO = { ancho: 11.2, y0: 5.6, y1: 11.2 };
function portico(m: Malla): void {
  const GRIS = hex('#8f959c');
  const { ancho, y0, y1 } = PORTICO;
  for (const l of [-1, 1]) m.caja(l * (ancho + 0.5) - 0.2, l * (ancho + 0.5) + 0.2, -1.2, y1 + 0.3, -0.2, 0.2, GRIS);
  for (const y of [y0 + 0.5, y1 - 0.7]) m.caja(-ancho - 0.5, ancho + 0.5, y, y + 0.3, -0.35, -0.1, GRIS);
}

/** Los monumentos de un tramo; en un pueblo sin nada propio, su iglesia. */
const CESPED = [hex('#86ad58'), hex('#7fa653')];
/** Puntos sin edificios antes del sitio de cada monumento, en la ciudad. */
const DESPEJA = 7;
const hitosDe = (t: Tramo): NonNullable<Tramo['hitos']> => t.hitos ?? (t.zona === 'pueblo' && t.hasta - t.desde >= 24 ? [['iglesia', -1, Math.round((t.hasta - t.desde) * 0.6)]] : []);
/** En qué punto del pueblo está la casa del letrero, de qué lado, y cuál es. */
export function guinoEn(t: Tramo): { k: number; lado: 1 | -1; donde: 'cartel' | 'casa' | 'chalet'; texto: string } | null {
  if (!t.guino) return null;
  const { donde, texto } = t.guino;
  const chalets = t.hitos?.find(([que]) => que === 'chalets')?.[2] ?? 0;
  // Las casas van cada tres puntos.
  const k = donde === 'cartel' ? 4 : donde === 'casa' ? 16 : chalets + ((1 - (chalets % 3) + 3) % 3);
  // El chalet, a la izquierda: por la derecha lo taparía el recuadro del GPS.
  return { k, lado: donde === 'chalet' ? -1 : 1, donde, texto };
}

/** Desde estos puntos por detrás (y alguno por delante), y a estos metros del centro, se mira cada cosa. */
const DETRAS = [1, 4, 0, 9, -3, 18, 36, 70, 105];
const ANCHURA = [-7, 1, 9];

export interface Trozo {
  malla: Malla;
  origen: V;
}
/** Un trozo de carretera con su campo, en coordenadas relativas a su primer punto. Antes de `desde` no pinta nada. */
export function trozo(c: Carretera, n: number, desde = 0): Trozo {
  const poco = trozoPocoAPoco(c, n, desde);
  for (;;) {
    const { value, done } = poco.next();
    if (done) return value;
  }
}
/** Lo mismo, punto a punto: así se reparte entre varios fotogramas y ninguno se nota. */
export function* trozoPocoAPoco(c: Carretera, n: number, desde = 0): Generator<void, Trozo> {
  const m = new Malla(9000);
  const { ruta } = c;
  const { bajo } = ruta;
  const cumbre = (j: number, lado: number): readonly [number, number] => [FALDA[j], CUMBRE[lado === bajo ? 'baja' : 'sube'][j]];
  const i0 = n * TROZO;
  const o = c.punto(i0);
  const origen: V = [o.x, o.y, o.z];
  // Sitio a `d` metros del centro de la carretera en el punto `i`.
  const sitio = (i: number, d: number, alto = 0): V => {
    const p = c.punto(i);
    // Por dentro de la curva el campo no puede pasar del centro del giro: se doblaría.
    const cabe = ruta.rotonda(i) ? 1 : 0.8;
    if (p.k * d > cabe) d = cabe / p.k;
    return [p.x + Math.cos(p.rumbo) * d - o.x, p.y + alto - o.y, p.z + Math.sin(p.rumbo) * d - o.z];
  };
  // Al abrirse un cruce, cada camino llega hasta la línea del medio: hasta dónde hay suelo por ese lado.
  const cabeEn = (i: number, lado: number): number => {
    const q = c.mitad(i);
    return q && q.lado === lado ? q.d : Infinity;
  };
  // El carril bus ensancha la calle por la derecha; la autovía, por los dos lados.
  const borde = (i: number, j: number, lado: number): number => LADOS[j] + (j > 2 && j < 6 ? (lado > 0 ? ENSANCHE * ruta.ensanche(i) : OTRO_SENTIDO * ruta.autovia(i)) : 0);
  const suelo = (i: number, j: number, lado: number): V => {
    const ancho = borde(i, j, lado);
    const tope = cabeEn(i, lado);
    if (LADOS[j] > tope) return sitio(i, tope * lado, tope > 16 ? -0.5 : tope > 5.6 ? -0.12 - (0.38 * (tope - 5.6)) / 10.4 : tope > MEDIA + 0.15 ? (-0.12 * (tope - MEDIA - 0.15)) / (5.6 - MEDIA - 0.15) : 0);
    // Donde el campo se encoge por la curva, los montes también: si no, salen picos.
    // Bajan ya un poco antes de la curva, para que no quede una cresta suelta al entrar.
    let cerrada = c.punto(i).k * lado;
    if (j < 2) for (let d = 4; d < 32; d += 4) cerrada = Math.max(cerrada, Math.max(c.punto(Math.max(0, i - d)).k * lado, c.punto(i + d).k * lado) * (1 - d / 32));
    const cabe = Math.min(1, Math.max(0, 0.8 / Math.max(1e-9, cerrada * ancho)));
    const caida = [0, 0, -0.5, -0.12, 0, 0, 0][j];
    const llano = ruta.rotonda(i, 12) ? 0 : j === 0 ? ruido(i >> 2, lado * 7) * 16 - 3 : j === 1 ? ruido(i >> 1, lado * 5) * 3 - 0.8 : 0;
    // En el puerto y en el volcán, monte a un lado y barranco al otro.
    const volcan = ruta.volcan(i);
    const n0 = Math.max(ruta.nieve(i), volcan);
    // Lo de más abajo, en el volcán, es un mar de nubes.
    if (volcan && lado === bajo && j < 2) return sitio(i, LADOS[j] * lado, caida + (llano * cabe * cabe) * (1 - volcan) + [-19, -13 + 4 * ruido(i >> 1, 77)][j] * volcan);
    // En la costa, playa y mar.
    const mar = lado === bajo && j < 3 ? ruta.mar(i) : 0;
    if (mar) return sitio(i, (LADOS[j] + (j ? 0 : 260 * mar)) * lado, (caida + llano * cabe * cabe) * (1 - mar) + [-5.5, -5.2, -1.6][j] * mar);
    const ladera = n0 && j < 3 ? (lado !== bajo ? [44 + 22 * ruido(i >> 2, 71), 15 + 7 * ruido(i >> 1, 73), 2.6][j] : [-30 + 14 * ruido(i >> 2, 75), -12 + 5 * ruido(i >> 1, 77), -2.4][j]) : 0;
    // Entre curva y contracurva, un monte tan ancho asomaría como una aleta: en el volcán es más estrecho y más bajo.
    const mengua = j === 0 && lado !== bajo ? 1 - 0.5 * volcan : 1;
    return sitio(i, (cerrada > 0 ? Math.min(ancho * mengua, 0.8 / cerrada) : ancho * mengua) * lado, caida + (llano * (1 - n0) + ladera * mengua * n0) * cabe * cabe);
  };
  // Un punto del suelo a `d` metros, para apoyar árboles y vacas en la ladera.
  const apoya = (i: number, lado: number, d: number): V => {
    let j = 0;
    while (j < LADOS.length - 2 && borde(i, j + 1, lado) > d) j++;
    const [a, b, t] = [suelo(i, j, lado), suelo(i, j + 1, lado), (borde(i, j, lado) - d) / (borde(i, j, lado) - borde(i, j + 1, lado))];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };

  /** Todos los sitios desde los que la cámara puede ver lo que hay en el punto `i`. */
  const ojosDe = (i: number): Ojo[] => {
    // En una rotonda, todo se ve también desde el resto de la vuelta.
    const q = ruta.rotonda(i, 3);
    return [...DETRAS, ...(q ? Array.from({ length: 14 }, (_, k) => i - q.i + 8 - k * 3) : [])].flatMap((d) => {
      const j = i - d;
      const p = c.punto(Math.max(0, j));
      const [dx, dz] = [Math.sin(p.rumbo), -Math.cos(p.rumbo)];
      const atras = Math.min(0, j) * 4;
      const ojo = (x: number, z: number, dx: number, dz: number): Ojo => ({ x: x + dx * atras - o.x, y: p.y + 5.8 - o.y, z: z + dz * atras - o.z, dx, dz });
      const l = ANCHURA.map((x) => ojo(p.x + Math.cos(p.rumbo) * x, p.z + Math.sin(p.rumbo) * x, dx, dz));
      // Pasado un cruce, también desde el otro camino, que se abre igual hacia el otro lado.
      const q = ruta.cruceEn(j);
      if (!q || j <= q.i) return l;
      const e = c.punto(q.i);
      const [ax, az] = [Math.cos(e.rumbo), Math.sin(e.rumbo)];
      const alOtro = (x: number, z: number): [number, number] => {
        const w = 2 * (x * ax + z * az);
        return [x - w * ax, z - w * az];
      };
      const [x, z] = alOtro(p.x - e.x, p.z - e.z);
      const [hx, hz] = alOtro(dx, dz);
      return [...l, ...ANCHURA.map((w) => ojo(e.x + x - hz * w, e.z + z + hx * w, hx, hz))];
    });
  };

  const carteles = ruta.carteles();
  // Delante de un letrero no se planta nada: tiene que leerse.
  const lee = (i: number) => ruta.tramos.some((t) => t.desde && t.letrero && i > t.desde - 9 && i < t.desde + (t.guino ? 8 : 3));

  let suelto = 0;
  for (let i = Math.max(i0, desde); i < i0 + TROZO; i++) {
    if (suelto) {
      m.poda(suelto, ojosDe(i - 1));
      yield;
    }
    suelto = 0;
    const p = c.punto(i);
    const aqui = ruta.tramo(i);
    const { zona } = aqui;
    const paisaje = ruta.paisaje(i);
    const n1 = ruta.nieve(i);
    const mar = ruta.mar(i);
    const tunel = zona === 'tunel';
    // Fuera del puerto el monte del túnel no lleva nieve: roca y matorral.
    const cima = ruta.monte && i >= ruta.monte[0] && i <= ruta.monte[1] ? NIEVE : hex(i % 2 ? '#8a9160' : '#96996a');
    const pueblo = zona === 'pueblo';
    const ciudad = zona === 'ciudad';
    const pasos = ciudad ? ruta.calle.filter((x) => x.que === 'semaforo' || x.que === 'paso') : [];
    const paso = pasos.find((x) => x.i === i);
    // Bocacalles: donde hay semáforo.
    const via = ruta.autovia(i);
    const bocacalle = pasos.some((x) => x.que === 'semaforo' && Math.abs(x.i - i) < 2);
    const aqui0 = marcoEn(sitio(i, 0), p.rumbo);
    // Rotonda: la otra media vuelta es esta misma en un espejo, y quien viene por ella la ve igual.
    const eje = c.eje(i) ?? c.eje(i + 1);
    // Al entrar y al salir no hay hueco entre las dos mitades: con una y su espejo está todo.
    const boca = eje && !(c.eje(i) && c.eje(i + 1));
    const enfrente = (q: V): V => {
      const [x, z] = c.espejo(eje!, q[0] + o.x, q[2] + o.z);
      return [x - o.x, q[1], z - o.z];
    };
    const marcos = eje ? [aqui0, marcoEn(enfrente(sitio(i, 0)), 2 * eje.rumbo - p.rumbo + Math.PI)] : [aqui0];
    const cuad = (a: V, b: V, d: V, e: V, col: Color, luz?: number) => {
      m.cuad(a, b, d, e, col, luz);
      if (eje) m.cuad(enfrente(e), enfrente(d), enfrente(b), enfrente(a), col, luz);
    };
    if (tunel) {
      // Dentro solo hay calzada, paredes y techo; por fuera, el monte que lo tapa.
      const oscuro = 0.5 + 0.09 * ((i >> 1) % 2);
      for (const lado of [-1, 1]) {
        for (let j = 3; j < LADOS.length - 1; j++) {
          const [a, b, d, e] = [suelo(i, j, lado), suelo(i, j + 1, lado), suelo(i + 1, j + 1, lado), suelo(i + 1, j, lado)];
          const t = [PIEDRA, RAYA, ASFALTO[(i >> 1) % 2]][j - 3];
          if (lado < 0) m.cuad(a, b, d, e, t, j === 4 ? 0.85 : 0.62);
          else m.cuad(b, a, e, d, t, j === 4 ? 0.85 : 0.62);
        }
        for (let j = 0; j < HUECO.length - 1; j++) {
          const [[d0, y0], [d1, y1]] = [HUECO[j], HUECO[j + 1]];
          const [a, b, d, e] = [sitio(i, d0 * lado, y0), sitio(i, d1 * lado, y1), sitio(i + 1, d1 * lado, y1), sitio(i + 1, d0 * lado, y0)];
          const luz = oscuro * [1, 0.92, 0.82, 0.74][j];
          if (lado < 0) m.cuad(a, e, d, b, PIEDRA, luz);
          else m.cuad(e, a, b, d, PIEDRA, luz);
        }
        // Lámparas: son las que dan la velocidad aquí dentro.
        if (i % 3 === 0) {
          m.marco = aqui0;
          const [x0, x1] = lado > 0 ? [4.6, 5.3] : [-5.3, -4.6];
          m.caja(x0, x1, 7.1, 7.35, -0.9, 0.9, hex('#ffe9a8'));
          m.cuad([x0, 7.1, -0.9], [x1, 7.1, -0.9], [x1, 7.1, 0.9], [x0, 7.1, 0.9], hex('#fff1bf'), 1.1);
          m.marco = null;
        }
        const alto = (k: number, j: number) => {
          const t = (k - aqui.desde) / (aqui.hasta - aqui.desde);
          const [d, y] = cumbre(j, lado);
          return sitio(k, d * lado, y + 14 * Math.sin(Math.PI * t) + (j > 3 ? ruido(k >> 1, j * lado) * 4 * Math.sin(Math.PI * t) : 0));
        };
        for (let j = 0; j < FALDA.length - 1; j += j ? 1 : 3) {
          const [a, b, d, e] = [alto(i, j ? j : 0), alto(i, j ? j + 1 : 3), alto(i + 1, j ? j + 1 : 3), alto(i + 1, j ? j : 0)];
          if (lado > 0) m.cuad(a, b, d, e, cima);
          else m.cuad(b, a, e, d, cima);
        }
        if (i === aqui.desde) {
          // La boca: arco de piedra y, alrededor, la pared del monte.
          m.marco = aqui0;
          const l = (q: readonly [number, number], z: number): V => [q[0] * lado, q[1], z];
          const cuatro = (a: V, b: V, d: V, e: V, col: Color, luz?: number) => (lado > 0 ? m.cuad(a, b, d, e, col, luz) : m.cuad(b, a, e, d, col, luz));
          for (let j = 0; j < 4; j++) cuatro(l(HUECO[j], 0.4), l(BOCA[j], 0.4), l(BOCA[j + 1], 0.4), l(HUECO[j + 1], 0.4), PIEDRA, 0.98 + 0.08 * (j % 2));
          // Roca abajo y, en lo alto, nieve o matorral.
          const pared = (j: number, y0: number, y1: number, luz: number) => {
            const [p0, p1] = [cumbre(j, lado), cumbre(j + 1, lado)];
            const nevado = (y: number, arriba: number) => arriba - Math.max(0, Math.min(arriba - y, 3 + 3 * ruido(j, lado * 91)));
            const [h0, h1] = [nevado(y0, p0[1]), nevado(y1, p1[1])];
            cuatro(l([p0[0], y0], 0), l([p1[0], y1], 0), l([p1[0], h1], 0), l([p0[0], h0], 0), ROCA[j % 2], luz);
            cuatro(l([p0[0], h0], 0), l([p1[0], h1], 0), l(p1, 0), l(p0, 0), cima, luz + 0.06);
          };
          for (let j = 0; j < 3; j++) pared(j, BOCA[4 - j][1], BOCA[3 - j][1], 0.92);
          for (let j = 3; j < 6; j++) pared(j, -45, -45, 0.88 + 0.06 * (j % 2));
          m.marco = null;
        }
      }
    }
    for (const lado of tunel ? [] : boca ? [1] : [-1, 1]) {
      const tierra = TIERRA[paisaje];
      const cultivo = eje && lado < 0 ? (Math.abs(i - ruta.rotonda(i, 1)!.i - VUELTA.length / 2) > 9 ? ACERA[0] : CESPED[0]) : ciudad ? CESPED[(i >> 2) % 2] : zona === 'vacas' ? PASTO[(i >> 3) % 2] : tierra[Math.floor(ruido(Math.floor(i / 20), 11 * lado + 3) * tierra.length)];
      const campo = mezcla(cultivo, ruido(i >> 1, lado * 79) < 0.22 ? ROCA[i % 2] : NIEVE, n1);
      const surco = 0.95 + 0.08 * (i % 2);
      const orilla = bocacalle ? ASFALTO[0] : pueblo || ciudad ? ACERA[(i >> 1) % 2] : mezcla(mezcla(CUNETA[i % 2], cultivo, 0.45), NIEVE, n1);
      const playa = lado === bajo ? mar : 0;
      const [agua, arena] = paisaje === 'laguna' ? [SALADA, SAL] : [MAR, ARENA];
      const nubes = lado === bajo ? ruta.volcan(i) : 0;
      const tono = [mezcla(mezcla(campo, agua[(i >> 1) % 2], playa), NIEVE, Math.min(1, nubes * 1.6)), mezcla(mezcla(cultivo, NIEVE, n1), arena[i % 2], playa), mezcla(orilla, arena[i % 2], playa), pueblo ? ACERA[1] : mezcla(ARCEN, NIEVE, n1), RAYA, ASFALTO[(i >> 1) % 2]];
      // Detrás de los edificios sigue el campo: solo se ve al entrar y por las bocacalles.
      if (ciudad) [tono[1], tono[3]] = [bocacalle ? ASFALTO[0] : pasos.some((x) => Math.abs(x.i - i) < 5) ? ACERA[1] : tono[1], ACERA[1]];
      for (let j = 0; j < LADOS.length - 1; j++) {
        if (ciudad && lado > 0 && (j === 2 || j === 5)) {
          // El suelo de los carriles va partido, no pintado encima: de lejos parpadearía.
          const corte = (k: number) => (j === 5 ? [borde(k, 5, 1), Math.min(RAYA_BUS, borde(k, 5, 1)), LADOS[6]] : [LADOS[2], ruta.bici(k) + 0.65, Math.max(borde(k, 3, 1), ruta.bici(k) - 0.65), borde(k, 3, 1)]);
          const [c0, c1] = [corte(i), corte(i + 1)];
          const color = j === 5 ? [eje ? tono[5] : ROJIZO[(i >> 1) % 2], tono[5]] : [orilla, VERDE_BICI[(i >> 1) % 2], orilla];
          color.forEach((t, q) => cuad(apoya(i, 1, c0[q + 1]), apoya(i, 1, c0[q]), apoya(i + 1, 1, c1[q]), apoya(i + 1, 1, c1[q + 1]), t, 1));
          continue;
        }
        const [a, b, d, e] = [suelo(i, j, lado), suelo(i, j + 1, lado), suelo(i + 1, j + 1, lado), suelo(i + 1, j, lado)];
        const luz = (playa > 0.5 && j < 3) || (nubes > 0.5 && !j) ? 1 : eje && lado < 0 ? 1 : j === 0 || (n1 > 0.5 && j < 3) ? undefined : j === 1 ? surco : 1;
        if (lado < 0) cuad(a, b, d, e, tono[j], luz);
        else cuad(b, a, e, d, tono[j], luz);
      }
    }
    // Raya del centro, a trazos.
    const w = LADOS[LADOS.length - 1];
    const r = (k: number, l: number) => sitio(k, l * Math.min(w, cabeEn(k, l)));
    cuad(r(i, -1), r(i, 1), r(i + 1, 1), r(i + 1, -1), i % 4 < 2 || via > 0.5 ? RAYA : ASFALTO[(i >> 1) % 2], tunel ? 0.7 : 1);
    if (tunel) continue;
    // Lo de aquí en adelante son cosas puestas encima: su espalda no la ve nadie.
    suelto = m.n;
    // El suelo, siguiendo la cuesta: `x` a la derecha y `z` hacia atrás.
    const en = (x: number, z: number): V => {
      const k = z > 0 ? Math.max(0, i - 1) : i + 1;
      const [a, b, t] = [sitio(i, x, 0.04), sitio(k, x, 0.04), Math.abs(z) / 4];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    };
    for (const b of ruta.baches) if (Math.floor(b.s / PASO) === i) bache(m, en, b, i * PASO - b.s);
    if (ruta.baches.some((b, j) => b.s - (ruta.baches[j - 1]?.s ?? -99) > 60 && Math.floor(b.s / PASO) - 14 === i)) {
      m.marco = aqui0;
      senalBaches(m, 6.7);
      m.marco = null;
    }
    if (via) {
      const pinta = (x: number) => m.cuad(en(x - 0.1, 0), en(x + 0.1, 0), en(x + 0.1, -4), en(x - 0.1, -4), RAYA, 1);
      if (via > 0.85 && i % 3 === 0) for (const x of RAYA_AUTOVIA) pinta(x);
      if (via > 0.97) {
        mediana(m, en, i, ruido(i, 91), ruta.autovia(i - 1) <= 0.97);
        pinta(-1.45);
      }
      if (via > 0.3) {
        quitamiedos(m, en, 5.9 + ENSANCHE * via, 5.9 + ENSANCHE * ruta.autovia(i + 1));
        quitamiedos(m, en, -5.9 - OTRO_SENTIDO * via, -5.9 - OTRO_SENTIDO * ruta.autovia(i + 1));
      }
      const [k, medio] = [i - aqui.desde, (aqui.hasta - aqui.desde) >> 1];
      m.marco = aqui0;
      if (k === medio) puente(m);
      if (k === 16) limite(m, 11.2);
      m.marco = null;
    }
    const parada = ruta.paradas.findIndex((q) => q.i === i);
    if (parada >= 0) {
      const mas = CORRE * ruta.ensanche(i);
      m.marco = (q) => aqui0([q[0] + mas, q[1], q[2]]);
      marquesina(m, parada === ruta.destino);
      m.marco = null;
    }
    if (carteles.some((q) => q.i === i)) {
      m.marco = aqui0;
      portico(m);
      m.marco = null;
    }
    // Por delante de la marquesina no se planta nada.
    const libre = ruta.paradas.some((q) => Math.abs(q.i - i) < 3);
    // Hitos de la cuneta: son los que dan la sensación de velocidad.
    if (n1 > 0.4) {
      // En el puerto, palos altos para la nieve y quitamiedos en el barranco.
      if (i % 4 === 0)
        for (const lado of libre ? [-1] : [-1, 1]) {
          const [x, y, z] = sitio(i, 6.3 * lado, -0.2);
          for (let h0 = 0; h0 < 3; h0++) m.caja(x - 0.08, x + 0.08, y + h0 * 0.8, y + h0 * 0.8 + 0.8, z - 0.08, z + 0.08, h0 % 2 ? POSTE : FIESTA[0]);
        }
      const [a, b] = [sitio(i, 5.9 * bajo), sitio(i + 1, 5.9 * bajo)];
      const s = (q: V, h0: number): V => [q[0], q[1] + h0, q[2]];
      m.cuad(s(a, 0.4), s(b, 0.4), s(b, 0.8), s(a, 0.8), hex('#c3c8cf'), 1);
      m.cuad(s(b, 0.4), s(a, 0.4), s(a, 0.8), s(b, 0.8), hex('#c3c8cf'), 0.8);
    } else if (ciudad) {
      if (paso) cebra(m, en);
      else if (ruta.ensanche(i) > 0.8 && !(eje && i % 4 > 1) && !pasos.some((x) => x.i === i + 1)) cuad(en(RAYA_BUS - 0.1, 0), en(RAYA_BUS + 0.1, 0), en(RAYA_BUS + 0.1, -4), en(RAYA_BUS - 0.1, -4), RAYA, 1);
      if (ruta.ensanche(i) === 1 && !ruta.rotonda(i, 4) && i % 13 === 5 && !pasos.some((x) => Math.abs(x.i - i) < 3)) letrasBus(m, en);
      m.marco = aqui0;
      if (paso) (paso.que === 'semaforo' ? semaforo : senalPaso)(m);
      const noche = ruta.clima === 'noche';
      const lejos = !libre && !bocacalle;
      // Farolas y árboles, a los dos lados.
      if (i % 6 === 0 && lejos && (!aqui.desde || i > aqui.desde + 2))
        for (const marco of marcos)
          for (const x of eje ? [13] : [-6.6, 5.6 + ENSANCHE * ruta.ensanche(i) - 0.2]) {
            m.marco = marco;
            m.caja(x - 0.08, x + 0.08, -0.4, 5.6, -0.08, 0.08, NEGRO);
            m.caja(x - 0.25, x + 0.25, 5.6, 6.1, -0.25, 0.25, hex('#ffe9a8'));
          }
      if (i % 6 === 3 && lejos)
        for (const x of [...(eje ? [] : [-7]), ...(ruta.paradas.some((q) => Math.abs(q.i - i) < 7) ? [] : [12.3])]) {
          m.caja(x - 0.16, x + 0.16, -0.5, 2.2, -0.16, 0.16, TRONCO);
          m.copa(x, 3.6, 0, 1.25, 1.3, 2, PALMA[(i / 3) % 2 | 0], 6);
        }
      m.marco = null;
      const k0 = i - aqui.desde;
      const puestos = hitosDe(aqui);
      // Pasada la rotonda, el río queda al otro lado.
      const parque = aqui.parque && (ruta.rotondas.some((q) => q.i < i && q.i > aqui.desde) ? -aqui.parque : aqui.parque);
      const cerca = (lado: number, antes: number) => puestos.some(([que, l, donde]) => l === lado && k0 - donde <= HUECO_HITO[que] + 1 && donde - k0 <= HUECO_HITO[que] + antes);
      for (const lado of [-1, 1]) {
        if (bocacalle || eje || cerca(lado, 1) || !(parque === lado || cerca(lado, DESPEJA))) continue;
        m.marco = aqui0;
        jardin(m, lado, i, ruido(i, lado * 63));
        m.marco = null;
      }
      for (const lado of [-1, 1]) {
        if (k0 % 3 !== 1 || k0 < 7 || i > aqui.hasta - 4 || pasos.some((x) => x.que === 'semaforo' && Math.abs(x.i - i) < 3)) continue;
        if (parque === lado || (eje && (lado < 0 || p.k > 0.01))) continue;
        // Unas casas menos antes de cada monumento: que se lo vea venir.
        if (cerca(lado, DESPEJA)) continue;
        const abre = ABIERTA[ruta.rotonda(i)?.que ?? ''];
        for (const [j, marco] of marcos.entries()) {
          if (abre && (j ? abre.izquierda : abre.derecha)) continue;
          m.marco = marco;
          bloque(m, lado, lado > 0 ? FACHADA.derecha : FACHADA.izquierda, 12.1, ruido(i, lado * 57), ruido(i, lado * 59), noche, aqui.casas);
        }
        m.marco = null;
      }
    } else if (pueblo) {
      // Una farola delante del cartel de una casa no dejaría leerlo.
      const g = guinoEn(aqui);
      const tapa = i - aqui.desde < 3 || (!!g && i - aqui.desde > g.k - (g.lado > 0 ? 12 : 22) && i - aqui.desde < g.k + 3);
      if (i % 5 === 0)
        for (const lado of [-1, 1]) {
          if ((libre && lado > 0) || (tapa && lado === (g?.lado ?? 1))) continue;
          const [x, y, z] = sitio(i, 6.3 * lado, -0.2);
          m.caja(x - 0.07, x + 0.07, y, y + 4, z - 0.07, z + 0.07, NEGRO);
          m.caja(x - 0.22, x + 0.22, y + 4, y + 4.5, z - 0.22, z + 0.22, hex('#ffe9a8'));
        }
    } else if (i % 4 === 0 && via < 0.3)
      for (const lado of libre ? [-1] : [-1, 1]) {
        if (cabeEn(i, lado) < 7.5) continue;
        const [x, y, z] = sitio(i, 6.2 * lado, -0.2);
        m.caja(x - 0.09, x + 0.09, y, y + 0.8, z - 0.09, z + 0.09, POSTE);
        m.caja(x - 0.1, x + 0.1, y + 0.8, y + 1.05, z - 0.1, z + 0.1, NEGRO);
      }
    // Paneles de curva cerrada, por fuera.
    if (Math.abs(p.k) > 1 / 105 && i % 5 === 0 && cabeEn(i, -Math.sign(p.k)) > 10) {
      const fuera = -Math.sign(p.k);
      const [x, y, z] = sitio(i, 8 * fuera, -0.3);
      const r = [Math.cos(p.rumbo), Math.sin(p.rumbo)];
      const e = (a: number, h: number, atras = 0): V => [x + r[0] * a - r[1] * atras, y + h, z + r[1] * a + r[0] * atras];
      m.cuad(e(-1.1, 0.7), e(1.1, 0.7), e(1.1, 2.3), e(-1.1, 2.3), AZUL, 1);
      const s = -fuera;
      const punta = e(0.55 * s, 1.5, 0.05);
      for (const h of [-1, 1]) {
        const q = [e(-0.5 * s, 1.5 + 0.62 * h, 0.05), e(-0.05 * s, 1.5 + 0.62 * h, 0.05), punta, e(0.1 * s, 1.5, 0.05)] as const;
        // Según el lado, la flecha sale del derecho o del revés: se pintan las dos caras.
        m.cuad(q[0], q[1], q[2], q[3], RAYA, 1);
        m.cuad(q[3], q[2], q[1], q[0], RAYA, 1);
      }
      m.caja(x - 0.08, x + 0.08, y - 0.2, y + 0.7, z - 0.08, z + 0.08, NEGRO);
    }
    // Triángulo de peligro unos 60 m antes de cada curva cerrada: se la ve venir.
    const luego = (j: number) => Math.abs(c.punto(i + j).k) > 1 / 130;
    if (!libre && !ruta.cruceEn(i + 16) && luego(16) && !luego(15) && !luego(8)) {
      const [x, y, z] = sitio(i, 6.6, -0.2);
      const r = [Math.cos(p.rumbo), Math.sin(p.rumbo)];
      const e = (a: number, h: number, atras: number): V => [x + r[0] * a - r[1] * atras, y + h, z + r[1] * a + r[0] * atras];
      m.caja(x - 0.07, x + 0.07, y, y + 1.3, z - 0.07, z + 0.07, NEGRO);
      m.tri(e(-1.1, 1.2, 0), e(1.1, 1.2, 0), e(0, 3.1, 0), hex('#c8262d'), 1);
      m.tri(e(-0.72, 1.42, 0.05), e(0.72, 1.42, 0.05), e(0, 2.68, 0.05), RAYA, 1);
      // La flecha del triángulo dice hacia dónde es.
      const s = Math.sign(c.punto(i + 16).k);
      const f = [e(-0.3 * s, 1.55, 0.1), e(0.3 * s, 1.8, 0.1), e(-0.1 * s, 2.15, 0.1)] as const;
      m.tri(f[0], f[1], f[2], NEGRO, 1);
      m.tri(f[2], f[1], f[0], NEGRO, 1);
    }
    // Monumentos, y sitio libre a su alrededor.
    const k = i - aqui.desde;
    const hitos = hitosDe(aqui);
    for (const [que, lado, donde] of hitos)
      if (donde === k) {
        m.marco = aqui0;
        hito(m, que, lado, ruta.clima === 'noche');
        m.marco = null;
      }
    const gira = ruta.rotondas.find((q) => q.i === i + 6 || q.i + (VUELTA.length >> 1) === i);
    if (gira?.i === i + 6) {
      m.marco = aqui0;
      senalRotonda(m, 9.6);
      m.marco = null;
    } else if (gira) {
      // El monumento, en el centro de la isla y mirando a quien llega.
      m.marco = marcoEn(sitio(i, -ISLA), eje!.rumbo);
      hito(m, gira.que, 1, ruta.clima === 'noche');
      m.marco = null;
    }
    const foto = Math.min(99, ...ruta.fotos.map((f) => Math.abs(f - i)));
    if (!foto) {
      m.marco = aqui0;
      mirador(m);
      m.marco = null;
    }
    const ocupa = (lado: number) => hitos.some(([que, l, donde]) => (que === 'segovia' || l === lado) && donde - k <= HUECO_HITO[que] + 2 && k - donde <= HUECO_HITO[que]);
    // Por delante de la marquesina, los letreros y el mirador, que están a la derecha, no se planta nada.
    const tapado = (lado: number) => lado > 0 && (libre || lee(i) || foto < 5);
    // Postes de los letreros; el texto se pinta en la vista.
    if (k === 1 && aqui.desde && aqui.letrero && zona !== 'vacas' && zona !== 'atasco') {
      m.marco = aqui0;
      for (const x of [6.6, 9.2]) m.caja(x - 0.08, x + 0.08, -0.6, 1.8, -0.14, -0.02, hex('#8f959c'));
      m.marco = null;
    }
    if (aqui.guino?.donde === 'cartel' && guinoEn(aqui)!.k === k) {
      m.marco = aqui0;
      for (const x of [8, 14.4]) m.caja(x - 0.18, x + 0.18, -1, 7.4, -0.45, -0.1, TRONCO);
      m.caja(6.8, 15.6, 3.2, 7.8, -0.1, -0.04, TRONCO);
      m.marco = null;
    }
    if (ciudad) continue;
    if (pueblo) {
      const final = aqui.hasta - aqui.desde;
      const calle = aqui.hitos?.find(([que]) => que === 'chalets')?.[2] ?? 1e9;
      // Casas de doce metros, pared con pared, con algún hueco.
      for (const lado of [-1, 1]) {
        if (ocupa(lado) || k % 3 !== 1 || k < 4 || k >= final - 3) continue;
        // La casa del letrero necesita que se la vea venir.
        const g = guinoEn(aqui);
        const suya = g?.lado === lado ? g.k : -99;
        if (aqui.guino?.donde === 'cartel' && lado > 0 && k < suya + 4) continue;
        if (k < suya && (k >= suya - (lado > 0 ? 4 : 7) || aqui.guino?.donde === 'casa')) continue;
        m.marco = aqui0;
        if (k >= calle - 9) chalet(m, lado, ruta.clima === 'noche', k === suya, g?.lado !== lado || k > suya);
        else if (k < calle - 11 && (k === suya || ruido(i, lado * 53) > 0.1)) casa(m, lado, 12.1, ruido(i, lado * 57), ruido(i, lado * 59), ruta.clima === 'noche', aqui.casas);
        m.marco = null;
      }
      // Banderines de fiesta de lado a lado, por encima de la cámara.
      if (k % 9 === 4 && k > 4 && k < Math.min(calle - 12, final - 4) && !carteles.some((q) => i > q.i - 14 && i < q.i + 2)) {
        m.marco = aqui0;
        for (let j = -8; j < 8; j++) {
          const y = (q: number) => 7.9 + (q * q) / 90;
          if ((j + 8) % 5 === 2) banderita(m, j, y(j), 0.9);
          else m.tri([j, y(j), 0], [j + 0.5, y(j) - 0.75, 0], [j + 0.9, y(j + 0.9), 0], FIESTA[(j + 8) % 4], 1);
        }
        m.marco = null;
      }
      continue;
    }
    if (n1 > 0.3) {
      for (const lado of [-1, 1])
        for (const d of [11, 19, 31]) {
          const q = ruido(i, d * lado);
          if (q > (d === 11 ? 0.16 : 0.3)) continue;
          const [x, y, z] = apoya(i, lado, d + q * 6);
          const g = 1.5 + q * 3;
          m.copa(x, y + 1.1, z, g, 0, 2.6, PINO, 5);
          m.copa(x, y + 2.7, z, g * 0.75, 0, 2.6, mezcla(PINO, NIEVE, 0.75), 5);
        }
      continue;
    }
    // Los campos empiezan más allá del otro sentido.
    const aparta = (lado: number) => (lado > 0 ? ENSANCHE : OTRO_SENTIDO) * via + (via ? 1.5 : 0);
    const sitioDe = (lado: number): Sitio => ({
      i,
      // En la autovía van más lejos: con menos filas se ve lo mismo.
      cabe: Math.min(via > 0.5 && paisaje === 'naranjos' ? 28 : 1e9, cabeEn(i, lado) - 2, p.k * lado > 0 ? 0.7 / Math.abs(p.k) : 1e9) - aparta(lado),
      azar: (h0) => ruido(i, h0 * lado),
      en: (d) => apoya(i, lado, d + aparta(lado)),
      sigue: (d) => apoya(i + 1, lado, d + aparta(lado)),
    });
    if (mar > 0.5 && paisaje === 'laguna') flamencos(m, sitioDe(bajo));
    else if (mar > 0.5 && zona === 'costa' && !ocupa(bajo) && !tapado(bajo)) {
      const q = ruido(i, 83);
      // Palmeras junto a la carretera y sombrillas en la arena.
      if (i % 5 === 2) {
        const [x, y, z] = sitio(i, 8.2 * bajo, -0.6);
        const alto = 5 + q * 2;
        m.caja(x - 0.17, x + 0.17, y, y + alto, z - 0.17, z + 0.17, TRONCO);
        for (let h0 = 0; h0 < 7; h0++) {
          const g = (h0 / 7) * Math.PI * 2 + q;
          const [cx, cz] = [Math.cos(g), Math.sin(g)];
          const punta: V = [x + cx * 2.5, y + alto - 0.9, z + cz * 2.5];
          const [u, w]: V[] = [[x + cx - cz * 0.45, y + alto + 0.35, z + cz + cx * 0.45], [x + cx + cz * 0.45, y + alto + 0.35, z + cz - cx * 0.45]];
          m.cuad([x, y + alto, z], u, punta, w, PALMA[h0 % 2], 1);
          m.cuad([x, y + alto, z], w, punta, u, PALMA[h0 % 2], 0.8);
        }
      }
      if (q < 0.45) {
        const [x, y, z] = apoya(i, bajo, 19 + q * 45);
        m.caja(x - 0.05, x + 0.05, y, y + 2.1, z - 0.05, z + 0.05, POSTE);
        m.copa(x, y + 1.8, z, 1.5, 0, 0.7, FIESTA[Math.floor(q * 100) % 4], 7);
        if (q < 0.25) m.caja(x + 1.2, x + 2, y, y + 0.12, z - 0.9, z + 0.9, FIESTA[Math.floor(q * 57) % 4]);
      }
    }
    if (zona === 'vacas') {
      for (const lado of [-1, 1]) {
        const q = libre && lado > 0 ? 0.5 : ruido(i, lado * 61);
        // Valla de madera, encinas sueltas y vacas a lo suyo.
        if (i % 2 === 0 && !(libre && lado > 0)) {
          const [a, b] = [sitio(i, 7.4 * lado, -0.2), sitio(i + 2, 7.4 * lado, -0.2)];
          m.caja(a[0] - 0.07, a[0] + 0.07, a[1], a[1] + 1.15, a[2] - 0.07, a[2] + 0.07, TRONCO);
          for (const alto of [0.45, 0.9]) {
            const s = (v: V, h0: number): V => [v[0], v[1] + h0, v[2]];
            m.cuad(s(a, alto), s(b, alto), s(b, alto + 0.12), s(a, alto + 0.12), TRONCO, 1);
            m.cuad(s(b, alto), s(a, alto), s(a, alto + 0.12), s(b, alto + 0.12), TRONCO, 0.85);
          }
        }
        if (q < 0.13) {
          m.marco = marcoEn(apoya(i, lado, 10.5 + q * 50), q * 90);
          vaca(m, Math.floor(q * 100) % 2, q < 0.09);
          m.marco = null;
        } else if (q > 0.86) {
          const [x, y, z] = apoya(i, lado, 20 + (q - 0.86) * 90);
          m.caja(x - 0.25, x + 0.25, y - 0.3, y + 1.7, z - 0.25, z + 0.25, TRONCO);
          m.copa(x, y + 2.7, z, 2.7, 1.1, 1.7, hex('#5f7f45'));
        }
      }
      continue;
    }
    if (ruta.volcan(i) > 0.8 && i % 3 === 0) {
      const q = ruido(i, 87);
      nube(m, sitio(i, (85 + q * 40) * bajo, -19), 0.8 + q * 0.7);
    }
    for (const lado of mar > 0.05 ? [-bajo] : [-1, 1]) {
      if (ocupa(lado) || tapado(lado)) continue;
      // El puente se apoya en los campos.
      if (via && Math.abs(i - aqui.desde - ((aqui.hasta - aqui.desde) >> 1)) < 3) continue;
      planta(m, paisaje, sitioDe(lado));
    }
  }
  if (suelto) m.poda(suelto, ojosDe(i0 + TROZO - 1));
  return { malla: m, origen };
}

/** Bultos y óxido sobre la chapa: `cuanto`, en metros. Suave, para que lo pegado a la chapa vaya con ella. */
function abolla(m: Malla, cuanto: number): void {
  const ola = (a: number, b: number) => (Math.sin(a) + Math.sin(b * 1.7 + 1.3)) / 2;
  const hunde = (p: V) => Math.max(0, ola(p[2] * 2.3 + p[1] * 1.9, p[0] * 2.6 - p[2] * 1.4));
  const OXIDO = hex('#8a5230');
  m.cambia(
    (p) => {
      const h = hunde(p) * cuanto;
      const techo = p[1] > 2.4 ? 1.5 : 0;
      return [p[0] * (1 - h * 0.55) + (p[1] - 0.4) * cuanto * 0.16, p[1] - h * techo, p[2] - (p[2] > 4 ? h * 0.5 : 0) + (p[2] < -4 ? h : 0)];
    },
    (p, c) => mezcla(c, OXIDO, Math.min(0.75, hunde(p) * cuanto * 3.2)),
  );
}

/** Los apaños del autobús, por fases: luna rajada, cinta en la chapa y un piloto que cuelga de su cable. */
export function apanos(): { grietas: Malla; cinta: Malla; piloto: Malla } {
  const z = 5.13;
  const tira = (m: Malla, x0: number, y0: number, x1: number, y1: number, g: number, c: Color) => {
    const [dx, dy] = [x1 - x0, y1 - y0];
    const l = Math.hypot(dx, dy);
    const [nx, ny] = [(-dy / l) * g, (dx / l) * g];
    m.cuad([x0 - nx, y0 - ny, z], [x1 - nx, y1 - ny, z], [x1 + nx, y1 + ny, z], [x0 + nx, y0 + ny, z], c, 1);
    m.cuad([x0 + nx, y0 + ny, z], [x1 + nx, y1 + ny, z], [x1 - nx, y1 - ny, z], [x0 - nx, y0 - ny, z], c, 1);
  };
  const grietas = new Malla(200);
  for (const [x, y] of [[-0.62, 1.83], [-0.44, 2.3], [-0.12, 2.12], [-0.08, 1.7], [-0.4, 1.62], [-0.9, 2.16], [-0.93, 1.72]]) tira(grietas, -0.5, 1.95, x, y, 0.018, RAYA);
  for (const [a, b] of [[[-0.6, 2.1], [-0.33, 2.08]], [[-0.33, 2.08], [-0.32, 1.84]], [[-0.62, 1.83], [-0.42, 1.78]]]) tira(grietas, a[0], a[1], b[0], b[1], 0.012, RAYA);
  const cinta = new Malla(200);
  const CINTA = hex('#cfc9b4');
  tira(cinta, -1.05, 0.62, -0.42, 1.28, 0.075, CINTA);
  tira(cinta, -1.05, 1.28, -0.42, 0.62, 0.075, CINTA);
  tira(cinta, 0.12, 2.42, 0.62, 2.72, 0.07, CINTA);
  tira(cinta, 0.12, 2.72, 0.62, 2.42, 0.07, CINTA);
  // Cuelga desde (0, 0): cable y luz.
  const piloto = new Malla(120);
  piloto.caja(-0.015, 0.015, -0.42, 0, -0.015, 0.015, NEGRO);
  piloto.caja(-0.2, 0.2, -0.72, -0.42, -0.05, 0.05, hex('#d8453b'));
  return { grietas, cinta, piloto };
}
/** Una bola de humo y una chispa. */
export function humo(): Malla {
  const m = new Malla(200);
  // Una esfera a gajos, casi sin sombra para que parezca blanda.
  const c = hex('#d6d3cf');
  const p = (i: number, j: number): V => {
    const [a, b] = [(i / 7) * Math.PI * 2, (j / 4) * Math.PI];
    return [Math.sin(b) * Math.cos(a) * 0.5, -Math.cos(b) * 0.5, -Math.sin(b) * Math.sin(a) * 0.5];
  };
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) m.cuad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), c, 0.86 + 0.045 * j);
  return m;
}
export function chispa(): Malla {
  const m = new Malla(40);
  m.copa(0, 0, 0, 0.07, 0.16, 0.16, hex('#ffd34a'), 3);
  return m;
}

/** El autobús de línea, mirando hacia −z, con el suelo en y = 0. Los pilotos van aparte: se encienden. `chafado`: metros que se hunde la chapa. */
export function autobus(chafado = 0): { chasis: Malla; caja: Malla; pilotos: Malla; sombra: Malla; parachoques: Malla; maletas: { malla: Malla; en: V }[] } {
  const ROJO = hex('#c22f35');
  const CREMA = hex('#f6e8c9');
  const CRISTAL = hex('#33485a');
  const GOMA = hex('#2b2929');
  const CROMO = hex('#d5d3cc');
  const [w, atras, delante] = [1.25, 5, -5];

  const chasis = new Malla(1200);
  for (const z of [-3.1, 3])
    for (const l of [-1, 1]) {
      const [x0, x1] = [l * (w - 0.36), l * (w + 0.03)];
      for (let i = 0; i < 12; i++) {
        const [a, b] = [(i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2];
        const p = (x: number, t: number): V => [x, 0.5 + Math.sin(t) * 0.5, z + Math.cos(t) * 0.5];
        if (l > 0) chasis.cuad(p(x0, a), p(x1, a), p(x1, b), p(x0, b), GOMA);
        else chasis.cuad(p(x1, a), p(x0, a), p(x0, b), p(x1, b), GOMA);
        chasis.tri([x1, 0.5, z], p(x1, l > 0 ? b : a), p(x1, l > 0 ? a : b), i % 2 ? CROMO : GOMA, 0.9);
      }
    }

  const caja = new Malla(1500);
  // Perfil por capas: alto y medio ancho de cada una, con el techo redondeado.
  const perfil: [number, number, Color][] = [[0.42, w - 0.04, ROJO], [1.35, w, CREMA], [1.5, w, CRISTAL], [2.35, w - 0.05, CREMA], [2.7, w - 0.16, CREMA], [2.95, w - 0.5, CREMA], [3.02, 0, CREMA]];
  // Para abollarse, la chapa va en trozos pequeños.
  const [largos, anchos] = chafado ? [10, 5] : [1, 1];
  for (let i = 0; i < perfil.length - 1; i++) {
    const [y0, a, c] = perfil[i];
    const [y1, b] = perfil[i + 1];
    for (let j = 0; j < largos; j++) {
      const [z0, z1] = [atras + ((delante - atras) * j) / largos, atras + ((delante - atras) * (j + 1)) / largos];
      caja.cuad([a, y0, z0], [a, y0, z1], [b, y1, z1], [b, y1, z0], c);
      caja.cuad([-a, y0, z1], [-a, y0, z0], [-b, y1, z0], [-b, y1, z1], c);
    }
    for (let j = 0; j < anchos; j++) {
      const [t0, t1] = [(2 * j) / anchos - 1, (2 * j + 2) / anchos - 1];
      caja.cuad([a * t0, y0, atras], [a * t1, y0, atras], [b * t1, y1, atras], [b * t0, y1, atras], c === CRISTAL ? CREMA : c);
    }
    caja.cuad([a, y0, delante], [-a, y0, delante], [-b, y1, delante], [b, y1, delante], c);
  }
  // Montantes de las ventanillas.
  for (let z = -4.4; z <= 4.6; z += 1.5)
    for (const l of [-1, 1]) caja.caja(l * w - 0.02, l * w + 0.02, 1.5, 2.36, z - 0.07, z + 0.07, CREMA);
  // Por detrás, que es lo que se ve siempre: luneta partida, matrícula, parachoques y escalerilla.
  const z = atras + (chafado ? 0.05 + chafado * 0.12 : 0.02);
  for (const [x0, x1] of [[-0.95, -0.05], [0.05, 0.95]]) caja.cuad([x0, 1.6, z], [x1, 1.6, z], [x1 - 0.03, 2.3, z], [x0 + 0.03, 2.3, z], CRISTAL, 1.1);
  caja.cuad([-0.36, 0.72, z], [0.36, 0.72, z], [0.36, 0.95, z], [-0.36, 0.95, z], POSTE, 1);
  caja.cuad([-0.28, 0.79, z + 0.01], [0.28, 0.79, z + 0.01], [0.28, 0.88, z + 0.01], [-0.28, 0.88, z + 0.01], NEGRO, 1);
  for (const x of [0.72, 1.02]) caja.caja(x - 0.03, x + 0.03, 1, 3.1, atras + 0.04, atras + 0.1, CROMO);
  for (let y = 1.15; y < 3; y += 0.3) caja.caja(0.72, 1.02, y, y + 0.05, atras + 0.05, atras + 0.09, CROMO);
  // Baca con las maletas.
  caja.caja(-0.95, 0.95, 3, 3.08, -2.6, 4.4, CROMO);
  const bultos: [number, number, number, number, number, string][] = [[-0.85, -0.05, 3.2, 4.2, 0.62, '#8a5a34'], [0.05, 0.85, 3, 4.1, 0.45, '#2f6f73'], [-0.8, 0.1, 1.7, 2.9, 0.42, '#d99a3a'], [0.2, 0.85, 1.6, 2.6, 0.7, '#7c3b4b'], [-0.7, 0.6, 0, 1.3, 0.5, '#a9764a'], [-0.6, 0.7, -2, -0.6, 0.55, '#4b6a8a']];
  // Cada maleta va suelta, alrededor de su centro: con los golpes salen volando.
  const maletas = bultos.map(([x0, x1, z0, z1, alto, c]) => {
    const malla = new Malla(40);
    const [a, b] = [(x1 - x0) / 2, (z1 - z0) / 2];
    malla.caja(-a, a, -alto / 2, alto / 2, -b, b, hex(c));
    malla.caja(-0.12, 0.12, alto / 2, alto / 2 + 0.08, -0.05, 0.05, NEGRO);
    return { malla, en: [(x0 + x1) / 2, 3.08 + alto / 2, (z0 + z1) / 2] as V };
  });
  const parachoques = new Malla(40);
  parachoques.caja(-w, w, 0.4, 0.56, atras, atras + 0.14, CROMO);

  const pilotos = new Malla(60);
  for (const l of [-1, 1]) {
    const [x0, x1] = l > 0 ? [0.72, 1.12] : [-1.12, -0.72];
    pilotos.cuad([x0, 0.72, z], [x1, 0.72, z], [x1, 1.02, z], [x0, 1.02, z], [255, 255, 255], 1);
  }

  const sombra = new Malla(6);
  sombra.cuad([-1.75, 0.03, 5.3], [1.35, 0.03, 5.3], [1.35, 0.03, -5.2], [-1.75, 0.03, -5.2], [30, 26, 34], 1);
  if (chafado) {
    abolla(caja, chafado);
    abolla(pilotos, chafado);
  }
  return { chasis, caja, pilotos, sombra, parachoques, maletas };
}

/** Cielo y sierra, alrededor de la cámara (radio 1: siempre queda detrás de todo). */
export function cielo(clima: Clima, fondo: Recorrido['fondo'] = { alto: 1 }): Malla {
  const { alto, bajo, luz } = LUCES[clima];
  const tine = (c: Color) => c.map((x, j) => x * luz[j]) as unknown as Color;
  const m = new Malla(1500);
  const N = 48;
  const p = (i: number, y: number, r = 1): V => [Math.sin((i / N) * Math.PI * 2) * r, y * r, -Math.cos((i / N) * Math.PI * 2) * r];
  const medio = bajo.map((x, j) => (x + alto[j]) / 2) as unknown as Color;
  const banda = (y0: number, y1: number, c0: Color, c1: Color) => {
    for (let i = 0; i < N; i++) m.degradado(p(i, y0), p(i + 1, y0), p(i + 1, y1), p(i, y1), c0, c1);
  };
  banda(-0.7, 0, tine(fondo.teide ? NIEVE : CUNETA[0]), bajo);
  banda(0, 0.2, bajo, medio);
  banda(0.2, 0.8, medio, alto);
  // Dos sierras, cada una un poco más cerca para que no se peleen por el mismo sitio.
  const f = fondo.alto;
  if (fondo.teide) {
    // El Teide: ancho, con su pitón y un poco de nieve en lo alto.
    // Queda un poco a la derecha según se sube.
    const e = (g: number, y: number, r0: number): V => [Math.sin(g + 0.36) * r0, y * r0, -Math.cos(g + 0.36) * r0];
    const P = [[-0.75, 0], [-0.4, 0.075], [-0.17, 0.17], [-0.1, 0.19], [-0.055, 0.19], [-0.02, 0.228], [0.02, 0.232], [0.06, 0.19], [0.13, 0.18], [0.36, 0.08], [0.8, 0]];
    for (let i = 0; i < P.length - 1; i++) {
      const [[a, y0], [b, y1]] = [P[i], P[i + 1]];
      m.cuad(e(a, -0.03, 0.97), e(b, -0.03, 0.97), e(b, y1, 0.97), e(a, y0, 0.97), tine(hex(i % 2 ? '#8a7480' : '#93808a')), 1);
      const corte = (y: number, j: number) => Math.min(y, 0.145 + 0.022 * (j % 2));
      if (y0 > 0.145 && y1 > 0.145) m.cuad(e(a, corte(y0, i), 0.965), e(b, corte(y1, i + 1), 0.965), e(b, y1, 0.965), e(a, y0, 0.965), tine(hex('#e9ebf2')), 1);
    }
  }
  for (const [k, base, amp, c] of [[1, 0.05 * f, 0.05 * f, fondo.color ? mezcla(hex(fondo.color), hex('#c9d2e2'), 0.45) : hex('#b9c0d2')], [2, 0.022 * f, 0.035 * f, hex(fondo.color ?? '#a3a9b4')]] as [number, number, number, Color][]) {
    const r = 1 - k * 0.06;
    const y = (i: number) => base + amp * ruido(i % N, k * 13);
    for (let i = 0; i < N; i++) m.cuad(p(i, -0.03, r), p(i + 1, -0.03, r), p(i + 1, y(i + 1), r), p(i, y(i), r), tine(c), 1);
  }
  return m;
}
