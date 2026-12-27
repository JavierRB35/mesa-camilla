/** Lo que dice el GPS del autobús. Sin DOM ni voz: se prueba en `tests/autobus.test.ts`. */
import { segundos, SEGUNDOS, type Suceso } from './linea';
import type { Ruta } from './ruta';
import type { Lance } from './trafico';
import type { Faena } from './volante';

const NUM = ['ninguno', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];
const mayus = (s: string) => s[0].toUpperCase() + s.slice(1);
/** «a el refugio» no se dice. */
const a = (n: string) => (n.startsWith('el ') ? `al ${n.slice(3)}` : `a ${n}`);

function gente(bajan: number, suben: number): string {
  const b = bajan ? `${bajan === 1 ? 'baja uno' : `bajan ${NUM[bajan]}`}` : '';
  const s = suben ? `${suben === 1 ? 'sube uno' : `suben ${NUM[suben]}`}` : '';
  return b && s ? `${b} y ${s}` : b || s;
}

const LADO = { '-1': 'la izquierda', '1': 'la derecha' };
export const lado = (l: 1 | -1): string => LADO[l === 1 ? '1' : '-1'];
/** Lo que dice el GPS antes de un cruce. `l` es el lado que recomienda: puede que mienta. */
export const cruce = (l: 1 | -1, sitio: string, cambia: boolean): string => `${cambia ? 'Rectifico: por' : 'En el cruce, por'} ${lado(l)}, hacia ${sitio}.`;
const RODEO = ['Era por el otro lado. Ya que estamos, vean', 'Recalculando. Damos un rodeo por', 'Ese no era. Turismo gratis por'];
/** Lo que dice al ver por dónde se ha ido. `quien` lo había liado, si alguien lo hizo. */
export function elegido(bien: boolean, otro: string, quien: string, n: number): string {
  if (bien) return quien ? `No ha picado. ${quien} me había pedido que mintiera.` : '';
  return quien ? `Yo no quería: me ha liado ${quien}. Rodeo por ${otro}.` : `${RODEO[n % RODEO.length]} ${otro}.`;
}
export const EN_CIUDAD = 'Entramos en la ciudad. El carril rojo es el nuestro.';
export const EN_AUTOVIA = ['Autovía. Aquí sí se puede correr. El bocadillo, bien agarrado.', 'Dos carriles para nosotros solos. Bueno, y para los camiones.', 'Autovía. Por la izquierda se adelanta; por la derecha se canta.'];
export const HAY_BACHES = ['Zona de baches. Esquívelos o páselos despacio.', 'Vienen baches. Los de atrás, que cierren la boca.', 'Baches. Los arreglan el año que viene, desde hace veinte.'];
export const DE_VUELTA = 'Ya estamos otra vez en la ruta.';

const PASADA = [
  'Se ha pasado la parada. Los de dentro ya me están escribiendo una reseña.',
  'Esa era la parada. Yo lo dije, que conste.',
  'Recalculando. Y los que querían bajar, también.',
];
const LIBRE = ['Seguimos. Ahí no quería bajar nadie, menos mal.', 'Se quedan en tierra. Mañana pasa otro.'];
const PIDE = ['Los turistas quieren una foto en el mirador. Despacio.', 'Piden otra foto. Levante el pie, que sale movida.', 'Mirador a la vista. Todos al mismo lado del autobús.'];
const HECHA_FOTO = ['Clic. Doscientas fotos y todas iguales.', 'Preciosa. Ha salido el dedo.'];
const MOVIDA = ['Ha salido movida. Quieren hablar con el encargado.', 'Tienen una foto estupenda de un quitamiedos.'];

/** Una frase por suceso; `n` va cambiando la elegida para no repetirse. */
export function frase(x: Suceso, n: number, ruta: Ruta): string {
  const { paradas, destino } = ruta;
  const de = (l: string[]) => l[n % l.length];
  switch (x.que) {
    case 'sale':
      return `${ruta.recorrido.titulo}. Tiene dos minutos${['', ' y diez segundos', ' y veinte segundos', ' y medio'][(segundos(ruta) - SEGUNDOS) / 10]}.${ruta.recorrido.ciudad ? ' El carril rojo es el nuestro.' : ''}`;
    case 'cerca': {
      if (x.parada === destino) return `En doscientos metros llega ${a(paradas[destino].nombre)}.`;
      const g = gente(x.bajan, x.suben);
      return `En doscientos metros, ${paradas[x.parada].nombre}.${g ? ` ${mayus(g)}.` : ' Va lleno: no cabe nadie.'}`;
    }
    case 'puertas':
      return paradas[x.parada].dice;
    case 'foto':
      return x.como === 'pide' ? de(PIDE) : x.como === 'hecha' ? de(HECHA_FOTO) : de(MOVIDA);
    case 'arranca':
      return '';
    case 'pasada':
      return x.bajaban ? de(PASADA) : de(LIBRE);
    case 'autoestop':
      return x.suben === 1 ? 'Sube uno que iba a dedo. Al menos el rodeo sirve de algo.' : `Suben ${NUM[x.suben]} que iban a dedo. Al menos el rodeo sirve de algo.`;
    case 'queda':
      return x.segundos === 30 ? 'Quedan treinta segundos.' : 'Diez segundos. Yo no digo nada.';
    case 'fin':
      return x.llega ? 'Ha llegado a su destino. Los pasajeros aplauden, por fin.' : 'Se acabó el tiempo. Los de dentro siguen a pie.';
    default:
      return '';
  }
}

/** Metros como los diría un GPS: «220 m» o «1,4 km». */
export function distancia(m: number): string {
  if (m >= 1000) return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
  return `${Math.round(m / 10) * 10} m`;
}
export const reloj = (s: number): string => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
export const nombre = (ruta: Ruta, p: number): string => mayus(ruta.paradas[p].nombre);

/** Lo que dice el GPS después de un golpe, y lo que protestan los de dentro si los hay. */
const SOLO: Partial<Record<Lance, readonly string[]>> = {
  vaca: ['Eso era una vaca. Bueno, ahora es una alfombra.', 'Una vaca menos en la calzada y una más en el cristal.'],
  coche: ['Delante había un coche. Lo digo por si ayuda.', 'Apunte la matrícula. La nuestra, digo.', 'Ese venía de estrenarlo.'],
  frente: ['¡Por la derecha! ¡Por la derecha!', 'Ese señor tenía preferencia. Y razón.'],
  lado: ['Se aparca después, hombre.', 'Eso ha sido chapa.'],
  peaton: ['¡Que voy por la cebra, animal!', '¡Que se me ha caído el pan!', '¡Ay, madre! ¡Mira por dónde vas!', '¡Ole! Ni los toreros saltan así.', '¡Que tengo la compra dentro!'],
  bici: ['¡Que esto no es el Tour!', '¡Eh! ¡Que llevo timbre!', '¡Casi me dejas sin bici y sin pantalón!'],
  rojo: ['Rojo. Era rojo. Ha llegado la multa antes que nosotros.', 'Ese semáforo estaba en rojo. Sonría a la cámara.'],
  bache: ['Eso no era un bache: era una piscina municipal.', 'Otro bache. Los colecciona.', 'Hemos encontrado agua. O petróleo.'],
  valla: ['Obras. Las ponen para que se vean.', 'Pues la valla era nueva.', 'Otra valla al cielo.'],
};
const CON_GENTE: Partial<Record<Lance, readonly string[]>> = {
  vaca: ['¡Que esa vaca tenía nombre!', 'La vaca no se merecía esto. Y nosotros tampoco.'],
  coche: ['¡Oiga, que llevo huevos!', 'Mi maleta. ¡Eso que vuela es mi maleta!'],
  frente: ['¡Que me bajo aquí mismo!', '¡Mi suegra tenía razón, había que ir en tren!'],
  lado: ['¡Que me ha rayado la ventanilla!'],
  bache: ['¡Ay, mi coxis!', '¡Que llevo la paella en el regazo!', '¡Se me ha subido el empaste!', '¡Que esto no es la feria!'],
  valla: ['¡Que se me ha caído la dentadura!'],
};
export function protesta(x: Lance, n: number, gente = false): string {
  const l = [...(SOLO[x] ?? []), ...(gente ? (CON_GENTE[x] ?? []) : [])];
  return l.length ? l[n % l.length] : '';
}
export const ROTULO: Record<Lance, string> = { vaca: '¡Vaca aplastada!', coche: '¡Golpe por detrás!', frente: '¡Choque de frente!', lado: '¡Has rascado un coche!', valla: '¡Valla por los aires!', pelos: '¡Por los pelos!', despega: '', bache: '', peaton: '¡Menudo salto ha dado!', bici: '¡Al ciclista ni tocarlo!', rojo: '¡Semáforo en rojo!' };
/** Lo que vibra el móvil con cada golpe, en ms. El navegador deja elegir cuánto dura, no con qué fuerza. */
export const VIBRA: Record<Lance, number> = { pelos: 0, despega: 0, bache: 70, lado: 60, valla: 100, vaca: 180, coche: 260, frente: 480, peaton: 90, bici: 90, rojo: 60 };

/** Lo que tarda un móvil en recargar después de cada faena, en segundos, si solo mira uno. */
const RECARGA: Record<Faena, number> = { vacas: 9, obras: 9, atasco: 14, gps: 18 };
/** Cuantos más miran, más espera cada uno: a quien conduce le llega siempre más o menos lo mismo. */
export const recarga = (x: Faena, miran: number): number => Math.round(RECARGA[x] * (1 + (Math.max(1, miran) - 1) * 0.55));

const HECHA: Record<Faena, readonly string[]> = {
  vacas: ['suelta unas vacas', 'ha abierto la cancela de las vacas'],
  obras: ['pone obras', 'levanta la calle, que para eso paga'],
  atasco: ['saca el tractor a pasear', 'monta un atasco'],
  gps: ['', ''],
};
/** Anuncio de lo que acaba de poner otro jugador. Lo del GPS no se avisa. */
export const faena = (x: Faena, quien: string, n: number): string => (x === 'gps' ? '' : `${quien} ${HECHA[x][n % 2]}.`);
/** Lo que dice el GPS cuando lo lían, y al recuperarse. */
const LIADO = ['Dé la vuelta en cuanto pueda. O antes.', 'Gire a la izquierda, atraviese el olivar y siga hasta el mar.', 'Ha llegado a Cuenca.', 'En la próxima rotonda, tome la séptima salida.'];
export const liado = (n: number): string => LIADO[n % LIADO.length];
export const perdon = (quien: string): string => `Ya estoy bien. Me había liado ${quien}.`;

/** Ánimo que quita cada golpe a los de dentro. */
export const DISGUSTO: Record<Lance, number> = { vaca: 0.24, coche: 0.28, frente: 0.35, lado: 0.07, valla: 0.05, pelos: 0, despega: 0, bache: 0.05, peaton: 0.14, bici: 0.12, rojo: 0.05 };
