/**
 * Las ciudades: su terreno, sus casas, sus monumentos y lo que se cruza por la pista. `t` son los metros
 * desde el centro de la pista: negativo, lo que se ve al llegar; positivo, lo que se ve al salir.
 */
import { type Color, hex } from '../autobus/formas';
import type { Monumento } from './monumentos';
import { casual, monte, suave } from './ruido';

/** Media pista de largo y de ancho, y el llano que la rodea. */
export const PISTA = { largo: 450, ancho: 24 };
export const LLANO = { x: 165, t: 620 };
/** Hasta dónde llega una ciudad a cada lado de su pista. */
export const CIUDAD = 1750;

export type Cruza = 'panadero' | 'oveja' | 'vespa' | 'camello' | 'taxi' | 'capibara' | 'sumo' | 'canguro';
export type Tiempo = 'calma' | 'niebla' | 'viento' | 'arena' | 'tormenta';

export interface Sitio {
  que: Monumento;
  x: number;
  t: number;
  g?: number;
  giro?: number;
  /** Radio y altura de lo que no se puede atravesar (0: nada). */
  r: number;
  h: number;
}
export interface Ciudad {
  clave: string;
  nombre: string;
  /** «al Cairo», «a París». */
  a: string;
  /** Altura del terreno; por debajo de cero, agua. */
  suelo(x: number, t: number): number;
  tierra: readonly Color[];
  muros: readonly Color[];
  tejados: readonly Color[];
  /** Altura de los edificios de cada manzana; 0, sin edificio. `q`, al azar. */
  casas(x: number, t: number, q: number): number;
  /** Desde esta altura son torres de cristal. */
  torres: number;
  tejado: 'llano' | 'agua';
  parque(x: number, t: number): boolean;
  arbol: 'copa' | 'palmera' | 'pino' | 'cerezo';
  sitios: readonly Sitio[];
  cruza: Cruza;
  /** El tiempo que suele hacer al llegar. */
  llegada: Tiempo;
  /** Cosas ciertas que cuenta Puri al llegar. */
  datos: readonly string[];
}

const H = (...c: string[]) => c.map(hex);
/** Río de ancho `2a` con el centro en `d` metros: hondo en medio, con sus orillas. */
const cauce = (d: number, a: number) => -8 + suave(a * 0.8, a * 1.25, Math.abs(d)) * 13;
const ola = (x: number, k = 0) => Math.sin(x / 230 + k) * 0.7 + Math.sin(x / 97 + k * 2) * 0.3;
const nada = () => false;

export const CIUDADES: Record<string, Ciudad> = {
  valencia: {
    clave: 'valencia', nombre: 'Valencia', a: 'a Valencia',
    // El mar, a la derecha según se va hacia el norte.
    suelo: (x, t) => 5 - suave(430, 520, x + ola(t) * 40) * 14,
    tierra: H('#cdbb93', '#c6b48a'), muros: H('#f3e2c4', '#f1d3a0', '#f7f1e3', '#e9b98f', '#efe0cf'), tejados: H('#c97a50', '#bf6a45', '#d8c5a4'),
    casas: (_x, _t, q) => 16 + q * 22, torres: 60, tejado: 'llano',
    // El jardín del Turia, donde estaba el río.
    parque: (x, t) => Math.abs(t - 660 - ola(x) * 60) < 52 || x > 380,
    arbol: 'palmera',
    sitios: [
      { que: 'artes', x: -300, t: 860, r: 120, h: 75 },
      { que: 'micalet', x: -330, t: 1260, r: 30, h: 92 },
      { que: 'faroblanco', x: 560, t: 1100, r: 40, h: 72 },
    ],
    cruza: 'oveja', llegada: 'calma', datos: ['El Miguelete se quedó sin rematar. En Valencia, nada se remata sin una paella.'],
  },
  barcelona: {
    clave: 'barcelona', nombre: 'Barcelona', a: 'a Barcelona',
    suelo: (x, t) => 5 - suave(220, 300, x + ola(t, 1) * 26 - suave(-500, 300, -t) * 60) * 14,
    tierra: H('#c9bfae', '#c0b6a4'), muros: H('#ead9b8', '#e3c9a0', '#f1e6d2', '#d9b48a', '#e8d2c0'), tejados: H('#c98a60', '#b98a68', '#d0c0a4'),
    casas: (_x, _t, q) => 24 + q * 9, torres: 60, tejado: 'llano', parque: (x) => x > 190, arbol: 'palmera',
    sitios: [
      { que: 'montjuic', x: -520, t: 420, r: 150, h: 98 },
      { que: 'colon', x: -205, t: 700, r: 14, h: 82 },
      { que: 'sagrada', x: -370, t: 1080, r: 55, h: 190 },
      { que: 'glories', x: -215, t: 1400, r: 28, h: 146 },
    ],
    cruza: 'panadero', llegada: 'calma', datos: ['La Sagrada Família empezó en 1882.'],
  },
  madrid: {
    clave: 'madrid', nombre: 'Madrid', a: 'a Madrid',
    suelo: (x, t) => 6 + monte(x / 500, t / 500, 3) * 8,
    tierra: H('#c9b48c', '#c1aa80'), muros: H('#e8d3ae', '#d98f6a', '#f0e4cc', '#c97a5a', '#e2c69a'), tejados: H('#b9684a', '#c47a55', '#a85f45'),
    casas: (_x, _t, q) => 18 + q * 18, torres: 60, tejado: 'agua', parque: (x, t) => x > 330 && x < 640 && t > 480 && t < 760, arbol: 'copa',
    sitios: [
      { que: 'alcala', x: -230, t: 700, r: 30, h: 50 },
      { que: 'metropolis', x: -310, t: 960, r: 40, h: 100 },
      { que: 'palacio', x: -470, t: 1180, r: 90, h: 48 },
      { que: 'bernabeu', x: 300, t: 980, r: 112, h: 52 },
      { que: 'cuatrotorres', x: 330, t: 1500, r: 125, h: 252 },
    ],
    cruza: 'oveja', llegada: 'calma', datos: ['Madrid es de las capitales más altas de Europa, a unos 650 metros.'],
  },
  paris: {
    clave: 'paris', nombre: 'París', a: 'a París',
    // El Sena da una curva por delante de la pista, con la isla de Notre-Dame en medio.
    suelo: (x, t) => {
      const c = -900 + ola(x) * 110;
      const isla = 1 - Math.min(1, Math.hypot((x + 300) / 190, (t - c) / 48));
      return Math.max(cauce(t - c, 62), isla > 0 ? 6 : -9);
    },
    tierra: H('#cfc6b0', '#c7bea7'), muros: H('#efe5cc', '#e9dcc0', '#f3ead6', '#e3d6ba'), tejados: H('#7d8795', '#8b94a0', '#717c8c'),
    casas: (_x, _t, q) => 25 + q * 6, torres: 60, tejado: 'agua',
    parque: (x, t) => (x > 170 && x < 330 && t > -1500 && t < -1000) || (x < -430 && t > 640 && t < 980), arbol: 'copa',
    sitios: [
      { que: 'arcotriunfo', x: -270, t: -1450, r: 30, h: 54 },
      { que: 'eiffel', x: 250, t: -1230, r: 50, h: 300 },
      { que: 'notredame', x: -300, t: -905, r: 60, h: 90 },
      { que: 'louvre', x: 330, t: -690, r: 120, h: 45 },
      { que: 'sacrecoeur', x: -400, t: 940, r: 70, h: 130 },
    ],
    cruza: 'panadero', llegada: 'calma',
    datos: ['La torre Eiffel iba a estar solo veinte años. Ya ven, como la obra de mi casa.', 'En verano la torre Eiffel crece unos centímetros, por el calor.', 'La torre Eiffel se pinta a mano, con brocha. Y usted, con el pasillo a medias.'],
  },
  londres: {
    clave: 'londres', nombre: 'Londres', a: 'a Londres',
    // El Támesis llega de frente por la derecha y cruza por delante de la pista.
    suelo: (x, t) => Math.min(t < -900 ? cauce(x - 270 - ola(t) * 30, 78) : 5, x < 330 ? cauce(t + 900 - ola(x) * 40, 66) : 5),
    tierra: H('#b9b3a4', '#b1ab9b'), muros: H('#a9664c', '#b87a5a', '#d9ccb4', '#8f5f4c', '#cdbb9d'), tejados: H('#6d6a6e', '#7a7478', '#5f5d63'),
    casas: (x, t, q) => (x > 340 && t < -700 ? 30 + q * q * 110 : 16 + q * 15), torres: 62, tejado: 'agua',
    parque: (x, t) => x < -430 && t > -900 && t < -300, arbol: 'copa',
    sitios: [
      { que: 'towerbridge', x: 270, t: -1420, r: 0, h: 80 },
      { que: 'bigben', x: -215, t: -1090, r: 30, h: 112 },
      { que: 'noria', x: -300, t: -800, r: 34, h: 140 },
      { que: 'sanpablo', x: -430, t: -1330, r: 45, h: 112 },
      { que: 'pepinillo', x: 500, t: -1180, r: 75, h: 226 },
      { que: 'shard', x: 440, t: -820, r: 34, h: 300 },
      { que: 'noria', x: -330, t: 980, r: 34, h: 140 },
    ],
    cruza: 'oveja', llegada: 'niebla',
    datos: ['El Big Ben es la campana, no la torre. La torre se llama Elizabeth.', 'Aquí ponen leche al té. Aterrizar así lo entiende cualquiera.', 'El metro de Londres es de 1863. El más antiguo del mundo, y algún vagón lo nota.', 'El puente de la Torre se abre para los barcos. Para nosotros, no.'],
  },
  roma: {
    clave: 'roma', nombre: 'Roma', a: 'a Roma',
    suelo: (x, t) => Math.min(6 + monte(x / 380, t / 380, 9) * 10, cauce(x + 190 + Math.sin(t / 260) * 34 - suave(-760, -560, t) * 700, 42) + 2),
    tierra: H('#d0b98f', '#c8af84'), muros: H('#e3a56f', '#d98f5c', '#efc995', '#cf7f56', '#e9b98a'), tejados: H('#b9633f', '#c57148', '#a95a3a'),
    casas: (_x, _t, q) => 17 + q * 12, torres: 60, tejado: 'agua', parque: (x, t) => (x > 180 && x < 420 && t > -960 && t < -640) || (x < -400 && t > 300), arbol: 'pino',
    sitios: [
      { que: 'sanpedro', x: -390, t: -1330, r: 70, h: 126 },
      { que: 'santangelo', x: -350, t: -960, giro: -1.57, r: 40, h: 66 },
      { que: 'coliseo', x: 270, t: -1150, r: 88, h: 54 },
      { que: 'vittoriano', x: 330, t: -760, r: 60, h: 82 },
      { que: 'vittoriano', x: -300, t: 900, r: 60, h: 82 },
      { que: 'coliseo', x: 300, t: 1120, r: 88, h: 54 },
    ],
    cruza: 'vespa', llegada: 'calma',
    datos: ['En la Fontana de Trevi se recogen miles de euros en monedas al día. Van para obras de caridad.', 'El Coliseo tenía un toldo que manejaban marineros.', 'Dentro de Roma hay otro país, el Vaticano. No llega a medio kilómetro cuadrado.', 'Los gatos de Roma están protegidos. Los peatones, menos.'],
  },
  cairo: {
    clave: 'cairo', nombre: 'El Cairo', a: 'al Cairo',
    suelo: (x, t) => (t < -1080 ? 6 + ondea(x, t) * suave(-1080, -1300, t) : cauce(t + 980 - ola(x) * 60, 70)),
    tierra: H('#dcbd84', '#d3b277'), muros: H('#d9b987', '#cfae7c', '#e3c99c', '#c9a16f'), tejados: H('#cdb083', '#c4a677', '#d8be92'),
    casas: (_x, t, q) => (t < -1060 ? 0 : 16 + q * 20), torres: 60, tejado: 'llano', parque: (_x, t) => Math.abs(t + 980) < 160, arbol: 'palmera',
    sitios: [
      { que: 'esfinge', x: -170, t: -1700, r: 14, h: 38, g: 1.3 },
      { que: 'piramides', x: -330, t: -1530, r: 96, h: 146 },
      { que: 'torrecairo', x: 240, t: -860, r: 17, h: 200 },
      { que: 'ciudadela', x: 440, t: -660, r: 110, h: 124 },
      { que: 'ciudadela', x: -430, t: 900, r: 110, h: 124 },
    ],
    cruza: 'camello', llegada: 'arena',
    datos: ['La Gran Pirámide fue lo más alto del mundo durante casi cuatro mil años.', 'La Esfinge no tiene nariz, y no ha sido usted. Todavía.', 'Cleopatra vivió más cerca del viaje a la Luna que de la Gran Pirámide.', 'Las pirámides están al lado de la ciudad. Hay pisos con vistas a un faraón.'],
  },
  nuevayork: {
    clave: 'nuevayork', nombre: 'Nueva York', a: 'a Nueva York',
    // Se llega por la bahía; Manhattan, una isla larga, queda a la derecha.
    suelo: (x, t) => {
      const isla = suave(235, 275, x) * (1 - suave(760, 800, x)) * suave(-1230, -1160, t - Math.abs(x - 500) * 0.4);
      return Math.max(-9 + isla * 14, x > 900 || x < -520 - ola(t) * 50 || t > 1050 ? 5 : -9);
    },
    tierra: H('#a9a6a2', '#a19e99'), muros: H('#a5644c', '#c2a184', '#8f5a48', '#d3c3a8', '#9a8c80', '#8ba3b0'), tejados: H('#8a8480', '#77726f', '#9a938c'),
    casas: (x, t, q) => (x > 235 && x < 800 && t < 1000 ? 40 + q * q * 170 : 12 + q * 14), torres: 84, tejado: 'llano',
    parque: (x, t) => x > 340 && x < 620 && t > -60 && t < 640, arbol: 'copa',
    sitios: [
      { que: 'brooklyn', x: -40, t: -1690, r: 0, h: 92 },
      { que: 'libertad', x: -250, t: -1230, r: 40, h: 136 },
      { que: 'empire', x: 430, t: -760, r: 62, h: 372, g: 0.8 },
      { que: 'chrysler', x: 590, t: -500, r: 34, h: 320 },
      { que: 'flatiron', x: 330, t: -990, r: 34, h: 100 },
    ],
    cruza: 'taxi', llegada: 'viento',
    datos: ['La Estatua de la Libertad era de color cobre. Se puso verde con los años, como mi cuñado al despegar.', 'Central Park es más grande que Mónaco.', 'El Empire State tiene código postal propio. Así se le pierden las cartas a él solo.', 'Los taxis son amarillos para que se vean de lejos. Pararse ya es otra cosa.'],
  },
  rio: {
    clave: 'rio', nombre: 'Río de Janeiro', a: 'a Río de Janeiro',
    // Por la bahía de Guanabara, con los morros a los dos lados.
    suelo: (x, t) => {
      const der = suave(190, 260, x + ola(t) * 40) * (6 + suave(420, 900, x) * monte(x / 260, t / 260, 21) * 190);
      const izq = suave(520, 640, -x + ola(t, 2) * 60) * (5 + suave(640, 1000, -x) * monte(x / 260, t / 260, 23) * 150);
      return Math.max(der, izq, t > 1000 + ola(x) * 50 ? 5 : 0) - 8 + (der + izq > 6 || t > 1000 ? 8 : 0);
    },
    tierra: H('#cdbf9a', '#c5b68f'), muros: H('#f3efe4', '#e9c46a', '#e07a5f', '#81b29a', '#6fa8d0', '#f1ddc0'), tejados: H('#c98a60', '#d8c9ae', '#b9764f'),
    casas: (x, _t, q) => (Math.abs(x) > 700 ? 10 + q * 8 : 18 + q * q * 60), torres: 60, tejado: 'llano', parque: () => false, arbol: 'palmera',
    sitios: [
      { que: 'panazucar', x: -330, t: -1130, r: 84, h: 200 },
      { que: 'cristo', x: 520, t: -1180, r: 90, h: 250 },
      { que: 'maracana', x: 380, t: -620, r: 122, h: 40 },
      { que: 'maracana', x: 330, t: 900, r: 122, h: 40 },
    ],
    cruza: 'capibara', llegada: 'viento',
    datos: ['El Cristo Redentor mide treinta metros, sin contar el pedestal.', 'Los portugueses llegaron un uno de enero y creyeron que la bahía era un río. De ahí el nombre.', 'El Pan de Azúcar tiene teleférico desde 1912. Y no se come, ya lo han probado.', 'Aquí la playa es una oficina: van todos los días y a la misma hora.'],
  },
  dubai: {
    clave: 'dubai', nombre: 'Dubái', a: 'a Dubái',
    // El golfo, a la izquierda, con la isla en forma de palmera.
    suelo: (x, t) => {
      const costa = suave(-250, -190, x + ola(t) * 26);
      return Math.max(-9 + costa * (14 + suave(500, 1100, x) * ondea(x, t)), palma(x + 640, t + 760));
    },
    tierra: H('#dfc899', '#d6be8d'), muros: H('#e9dcc0', '#cfd8dc', '#b9c9d2', '#d9c49c', '#a8bcc8'), tejados: H('#d8ccb4', '#c9bda4', '#b9c4ca'),
    casas: (x, t, q) => (x < 620 && x > -160 && Math.abs(t) < 1500 ? 24 + q * q * q * 190 : x < -260 ? 9 : 0), torres: 58, tejado: 'llano', parque: (x) => x < -380, arbol: 'palmera',
    sitios: [
      { que: 'burjalarab', x: -290, t: -1360, r: 56, h: 250 },
      { que: 'burjkhalifa', x: 360, t: -1130, r: 44, h: 390, g: 0.92 },
      { que: 'marco', x: 270, t: -700, r: 50, h: 158 },
      { que: 'torresdubai', x: 330, t: 950, r: 110, h: 270 },
    ],
    cruza: 'camello', llegada: 'arena',
    datos: ['El Burj Khalifa mide 828 metros. Si se va la luz, a ver quién baja la basura.', 'Aquí hay carreras de camellos, y los jinetes son robots.', 'La isla con forma de palmera la hicieron echando arena. Como en la playa, con más dinero.', 'Hay una pista de esquí dentro de un centro comercial. Fuera, cuarenta grados.'],
  },
  tokio: {
    clave: 'tokio', nombre: 'Tokio', a: 'a Tokio',
    suelo: (x, t) => 5 - (1 - suave(-1380, -1290, t + ola(x) * 50)) * 14 - (Math.abs(x + 90 + ola(t) * 30) < 40 && t < -900 ? 13 : 0),
    tierra: H('#b5b1aa', '#aca8a0'), muros: H('#e3ded4', '#cfd3d6', '#d9cbb8', '#b9c3ca', '#eae6df'), tejados: H('#7d858c', '#8f9498', '#6b737a'),
    casas: (x, t, q) => (Math.hypot(x + 230, t + 740) < 130 ? 0 : 18 + q * q * 90), torres: 56, tejado: 'llano', parque: (x, t) => (x > 170 && x < 400 && t > -1150 && t < -850) || (x < -330 && t > 200 && t < 700), arbol: 'cerezo',
    sitios: [
      { que: 'torii', x: -190, t: -1600, r: 0, h: 46, g: 1.3 },
      { que: 'torretokio', x: 280, t: -1040, r: 44, h: 300 },
      { que: 'skytree', x: -430, t: -1130, r: 30, h: 390, g: 0.8 },
      { que: 'pagoda', x: -250, t: -740, r: 40, h: 92 },
      { que: 'fuji', x: -1080, t: 1150, r: 400, h: 370 },
    ],
    cruza: 'sumo', llegada: 'viento',
    datos: ['La torre de Tokio es algo más alta que la Eiffel y pesa bastante menos. Eso es ir a dieta.', 'En Tokio hay cafeterías con gatos, con búhos y hasta con erizos.', 'El monte Fuji es un volcán. Lleva callado desde 1707: no griten.', 'Aquí el tren pide perdón si llega un minuto tarde. Nosotros, ni miramos el reloj.'],
  },
  sidney: {
    clave: 'sidney', nombre: 'Sídney', a: 'a Sídney',
    suelo: (x, t) => {
      const c = suave(210, 270, x + ola(t) * 34);
      const n = suave(-1560, -1650, t) * suave(-160, -230, x) + suave(-560, -640, x + ola(t, 3) * 60);
      return Math.max(-9 + Math.min(1, c + n) * (14 + monte(x / 300, t / 300, 31) * 9), t > 640 ? 5 : -9);
    },
    tierra: H('#c4b894', '#bcae88'), muros: H('#c98a62', '#e9dcc4', '#b9714f', '#d8c8a8', '#cfd6da'), tejados: H('#c0603f', '#b5573a', '#a9846a'),
    casas: (x, t, q) => (x > 230 && x < 640 && t < -500 ? 34 + q * q * 120 : 11 + q * 8), torres: 60, tejado: 'agua', parque: (x, t) => x > 200 && x < 330 && t > -1300 && t < -1050, arbol: 'copa',
    sitios: [
      { que: 'harbour', x: -500, t: -1430, r: 0, h: 140 },
      { que: 'faroblanco', x: 240, t: -1660, r: 30, h: 72 },
      { que: 'opera', x: -240, t: -1080, giro: 2.9, r: 60, h: 66, g: 1.15 },
      { que: 'torresidney', x: 420, t: -860, r: 60, h: 300 },
    ],
    cruza: 'canguro', llegada: 'calma',
    datos: ['Los canguros no saben andar hacia atrás. Usted, por lo visto, tampoco.', 'La Ópera costó catorce veces lo previsto. Se ve que la reforma la llevó mi cuñado.', 'Al puente de Sídney lo llaman la percha. Cuelguen la chaqueta.', 'Aquí la Navidad cae en verano. Papá Noel, en bañador.'],
  },
};
function ondea(x: number, t: number): number {
  return (1 - Math.abs(Math.sin((x + t * 0.45 + monte(x / 300, t / 300, 5) * 320) / 120))) * 22;
}
/** La Palmera: tronco, hojas y rompeolas. */
function palma(x: number, t: number): number {
  const r = Math.hypot(x, t);
  if (r > 330) return -9;
  if (r > 288) return Math.abs(x) < 30 || t > 250 ? -9 : 3.4;
  if (Math.abs(x) < 20 || (x > 0 && Math.abs(t) < 18)) return 4;
  const hoja = Math.abs(((Math.atan2(t, Math.abs(x)) + 1.57) * 5.4) % 1 - 0.5);
  return r < 250 && r > 40 && hoja < 0.27 ? 3.6 : -9;
}

/** Por dónde se pasa entre una ciudad y otra. */
export type Paisaje = 'mar' | 'islas' | 'hielo' | 'campo' | 'alpes' | 'desierto' | 'selva';
/** Lo que hay de camino de una ciudad a otra: dos mitades. */
const CAMINOS: Record<string, readonly [Paisaje, Paisaje]> = {
  'valencia-paris': ['campo', 'alpes'], 'paris-londres': ['campo', 'mar'], 'barcelona-roma': ['mar', 'islas'], 'roma-cairo': ['islas', 'desierto'],
  'madrid-nuevayork': ['campo', 'hielo'], 'nuevayork-rio': ['islas', 'selva'], 'madrid-londres': ['alpes', 'mar'], 'londres-nuevayork': ['mar', 'hielo'],
  'valencia-roma': ['mar', 'islas'], 'barcelona-cairo': ['mar', 'desierto'], 'cairo-dubai': ['desierto', 'alpes'], 'dubai-tokio': ['alpes', 'mar'], 'barcelona-dubai': ['alpes', 'desierto'],
  'dubai-sidney': ['selva', 'islas'], 'madrid-rio': ['mar', 'selva'], 'paris-tokio': ['alpes', 'islas'], 'tokio-sidney': ['islas', 'islas'], 'barcelona-paris': ['alpes', 'campo'], 'valencia-azafran': ['mar', 'desierto'],
};
export const camino = (de: string, a: string): readonly [Paisaje, Paisaje] => CAMINOS[`${de}-${a}`] ?? ['campo', 'mar'];

/** Puerto Azafrán, el de la aventura: no está en ningún mapa ni sale en el menú. */
CIUDADES.azafran = {
  ...CIUDADES.barcelona, clave: 'azafran', nombre: 'Puerto Azafrán', a: 'a Puerto Azafrán',
  muros: H('#f3e2c4', '#f1d3a0', '#f7f1e3', '#e9b98f'), tejados: H('#c97a50', '#bf6a45', '#d8c5a4'),
  casas: (_x, _t, q) => 9 + q * 9, sitios: [], cruza: 'camello', llegada: 'viento',
  datos: ['Puerto Azafrán: ni puerto, ni azafrán. Pero el nombre estaba libre.'],
};

/** Los viajes: de casa, a una escala y al final. */
export const VIAJES: readonly (readonly [string, string, string])[] = [
  ['valencia', 'paris', 'londres'],
  ['barcelona', 'roma', 'cairo'],
  ['madrid', 'nuevayork', 'rio'],
  ['barcelona', 'dubai', 'tokio'],
  ['madrid', 'londres', 'nuevayork'],
  ['barcelona', 'cairo', 'dubai'],
  ['valencia', 'roma', 'cairo'],
  ['barcelona', 'dubai', 'sidney'],
  ['barcelona', 'paris', 'tokio'],
];
/** Grados al norte y al este. */
const SITUA: Record<string, readonly [number, number]> = {
  valencia: [39.5, -0.4], barcelona: [41.4, 2.2], madrid: [40.4, -3.7], paris: [48.9, 2.4], londres: [51.5, -0.1], roma: [41.9, 12.5],
  cairo: [30, 31.2], nuevayork: [40.7, -74], rio: [-22.9, -43.2], dubai: [25.2, 55.3], tokio: [35.7, 139.7], sidney: [-33.9, 151.2],
  azafran: [31.6, 8.1],
};
/** Lo que hay de verdad de una ciudad a otra, en línea recta. */
export function kilometros(de: string, a: string): number {
  const [[n1, e1], [n2, e2]] = [SITUA[de], SITUA[a]].map(([n, e]) => [(n * Math.PI) / 180, (e * Math.PI) / 180]);
  return 6371 * Math.acos(Math.min(1, Math.sin(n1) * Math.sin(n2) + Math.cos(n1) * Math.cos(n2) * Math.cos(e1 - e2)));
}
export const claveDe = (v: readonly string[]): string => v.join('-');
export const tituloDe = (v: readonly string[]): string => `${CIUDADES[v[0]].nombre}, ${CIUDADES[v[1]].nombre} y ${CIUDADES[v[2]].nombre}`;
export { casual, nada };
