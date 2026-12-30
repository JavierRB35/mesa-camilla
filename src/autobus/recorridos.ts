/**
 * Rutas de verdad, encogidas: los pueblos van en su orden y cada uno con lo suyo. Entre uno y otro hay
 * un cruce; el lado malo lleva a un sitio que de verdad queda cerca. Comprobado con mapas en diciembre
 * de 2026. Cada cosa está en el lado en que queda yendo en ese sentido: de Valencia a Barcelona, el mar a la
 * derecha. Aquí solo hay datos: la ruta se monta en `ruta.ts` y los dibujos están en `hitos.ts`.
 */
import type { Hito } from './hitos';
import type { Paisaje, Zona } from './ruta';

/** Color del cajetín de la carretera: autovía, nacional o autonómica principal. */
export type Via = readonly [nombre: string, color: 'azul' | 'rojo' | 'naranja'];
export type Casas = 'cal' | 'mancha' | 'piedra' | 'color' | 'canaria' | 'madrid';

export interface Lugar {
  nombre: string;
  zona?: Zona;
  /** Puntos de carretera. */
  puntos?: number;
  casas?: Casas;
  paisaje?: Paisaje;
  via?: Via;
  /** Lo que se ve: qué, en qué lado y a qué altura del pueblo (de 0 a 1). */
  hitos?: readonly (readonly [Hito, 1 | -1, number])[];
  /** Glorieta de verdad que hay que rodear: qué, a qué altura (de 0 a 1), su nombre y lo que dice el GPS. */
  rotonda?: readonly [Hito, number, nombre: string, dice: string];
  /** Dónde está la parada, de 0 a 1. Si no se dice, por el medio. */
  parada?: number;
  /** Lo que cuenta el GPS al parar: siempre algo que sea verdad. */
  dice: string;
  /** Sitios cercanos a los que lleva el lado malo del cruce de antes. */
  cerca?: readonly (readonly [string, Zona])[];
}
/** Lo que hay entre un sitio y el siguiente. */
export interface Entre {
  paisaje: Paisaje;
  /** Lo que se cultiva pasado el cruce, o a medio camino: la tierra cambia. */
  luego?: Paisaje;
  /** Sin cruce: carretera seguida, de estos puntos por lo menos. */
  sin?: number;
  /** Nada más salir del sitio, un tramo de autovía: cómo se llama. */
  autovia?: string;
  /** Lo que se ve desde ella. */
  vistas?: Lugar['hitos'];
  /** Y justo antes del sitio siguiente, un túnel: cómo se llama. */
  tunel?: string;
  /** En lugar del cruce, siempre esto. */
  fijo?: readonly [Zona, letrero: string, paisaje?: Paisaje];
  /** Lo que puede haber además del cruce. */
  zonas?: readonly (readonly [Zona, letrero: string, paisaje?: Paisaje])[];
  hitos?: readonly (readonly [Hito, 1 | -1, number])[];
}
export interface Recorrido {
  clave: string;
  titulo: string;
  sale: Paisaje;
  /** Se sale desde dentro de una ciudad. */
  ciudad?: Pick<Lugar, 'puntos' | 'casas' | 'hitos' | 'rotonda'> & { parque?: 1 | -1 };
  /** Se sale por autovía. */
  autovia?: string;
  /** Lo que se ve desde ella. */
  vistas?: Lugar['hitos'];
  lugares: readonly Lugar[];
  /** Uno después de cada lugar; el último lleva al destino. */
  entre: readonly Entre[];
  destino: Lugar;
  /** Lado del agua y de los barrancos. Si no se dice, la izquierda. */
  bajo?: 1 | -1;
  /** El GPS, arriba a la izquierda: en estas rutas lo que hay que ver queda a la derecha. */
  gpsIzquierda?: boolean;
  /** Sierra del fondo: altura (1, normal), color y si asoma el Teide. */
  fondo?: { alto: number; color?: string; teide?: boolean };
  /** Turistas: se marean más y piden fotos. */
  turistas?: boolean;
}

const CV: Via = ['CV-35', 'azul'];
const A92: Via = ['A-92', 'azul'];
const N340: Via = ['N-340', 'rojo'];
const N332: Via = ['N-332', 'rojo'];
const N630: Via = ['N-630', 'rojo'];
const TF: Via = ['TF-21', 'naranja'];

/** Se sale por la Alameda, con el jardín del Turia a la izquierda; se cruza, y luego queda a la derecha. */
const VALENCIA: Recorrido['ciudad'] = { puntos: 74, casas: 'color', parque: -1, rotonda: ['puertadelmar', 0.44, 'Puerta del Mar', 'Rotonda de la Puerta del Mar. Dé la vuelta por la derecha y salga de frente.'], hitos: [['artes', -1, 0.28], ['micalet', -1, 0.6], ['serranos', -1, 0.84]] };
const AZAHAR = ['costa', 'Costa del Azahar'] as const;
const DORADA = ['costa', 'Costa Dorada'] as const;
const ATASCO = ['atasco', 'Atasco'] as const;
const VACAS = ['vacas', 'Vacas sueltas'] as const;

export const RECORRIDOS: readonly Recorrido[] = [
  {
    clave: 'mediterraneo',
    titulo: 'De Valencia a Barcelona',
    bajo: 1,
    gpsIzquierda: true,
    sale: 'naranjos',
    lugares: [
      { nombre: 'Castellón', casas: 'color', via: N340, hitos: [['fadri', 1, 0.8]], dice: 'Esa torre es el Fadrí. Significa soltero: está separada de la iglesia.' },
      { nombre: 'Peñíscola', zona: 'costa', puntos: 46, via: N340, hitos: [['penyiscola', 1, 0.98]], parada: 0.45, dice: 'En ese castillo vivió el Papa Luna. Con vistas al mar, no era tonto.', cerca: [['Morella', 'pueblo'], ['Vilafamés', 'pueblo']] },
      { nombre: 'Tarragona', casas: 'piedra', via: N340, hitos: [['acueducto', -1, 0.8]], dice: 'Ese acueducto lo hicieron los romanos. Y sin GPS.', cerca: [['Tortosa', 'pueblo'], ['Reus', 'pueblo']] },
      { nombre: 'Roda de Berà', zona: 'campo', puntos: 30, paisaje: 'vina', via: N340, hitos: [['arco', -1, 0.8]], parada: 0.45, dice: 'El arco de Berà. Dos mil años viendo pasar coches.', cerca: [['Valls', 'pueblo']] },
    ],
    entre: [{ paisaje: 'naranjos', autovia: 'Autopista AP-7', zonas: [AZAHAR, ATASCO] }, { paisaje: 'olivar', luego: 'arrozal', zonas: [['costa', 'Delta del Ebro', 'laguna']] }, { paisaje: 'pinar', fijo: DORADA, hitos: [['tamarit', 1, 0.4]] }, { paisaje: 'vina', zonas: [ATASCO], hitos: [['sitges', 1, 0.9]] }],
    destino: { nombre: 'Barcelona', zona: 'ciudad', puntos: 100, casas: 'color', via: N340, rotonda: ['espanya', 0.3, 'Plaça d’Espanya', 'Plaza de España. Rodéela por la derecha y siga por la Gran Vía.'], hitos: [['colom', 1, 0.5], ['sagrada', -1, 0.72], ['glories', 1, 0.88]], dice: '', cerca: [['Montserrat', 'campo'], ['Sitges', 'pueblo']] },
  },
  {
    clave: 'alicante',
    titulo: 'De Valencia a Alicante',
    // Hacia el sur: el mar a la izquierda. Se sale por la Albufera.
    sale: 'arrozal',
    lugares: [
      { nombre: 'Cullera', puntos: 36, casas: 'color', via: N332, hitos: [['cullera', -1, 0.86]], parada: 0.42, dice: 'Cullera: castillo, santuario y arroz. En ese orden o en el contrario.' },
      { nombre: 'Calpe', zona: 'costa', puntos: 42, via: N332, hitos: [['ifach', -1, 0.92]], parada: 0.42, dice: 'Ese pedrusco es el Peñón de Ifach. No lo hemos dejado nosotros.', cerca: [['Gandía', 'pueblo'], ['Dénia', 'pueblo'], ['Jávea', 'pueblo']] },
      { nombre: 'Altea', puntos: 38, casas: 'cal', via: N332, hitos: [['altea', 1, 0.86]], parada: 0.44, dice: 'Altea: cúpulas azules y cuestas. Los del equipaje, ánimo.', cerca: [['Guadalest', 'pueblo'], ['Callosa', 'pueblo']] },
      { nombre: 'Benidorm', puntos: 36, casas: 'color', via: N332, hitos: [['benidorm', -1, 0.84]], parada: 0.44, dice: 'Benidorm. Hay más ascensores que semáforos.', cerca: [['Finestrat', 'pueblo'], ['Polop', 'pueblo']] },
    ],
    entre: [{ paisaje: 'naranjos', autovia: 'Autopista AP-7', luego: 'bancal', zonas: [ATASCO] }, { paisaje: 'bancal', luego: 'pinar', zonas: [ATASCO], tunel: 'Túnel del Mascarat' }, { paisaje: 'bancal', fijo: ['costa', 'Costa Blanca'] }, { paisaje: 'secano', luego: 'palmeral', zonas: [ATASCO] }],
    // Por la playa del Postiguet y la Explanada, y luego hacia dentro.
    destino: { nombre: 'Alicante', zona: 'ciudad', puntos: 88, casas: 'color', via: N332, rotonda: ['luceros', 0.62, 'Plaza de los Luceros', 'Los Luceros. Rodéela por la derecha. Los caballos no se apartan.'], hitos: [['santabarbara', 1, 0.2], ['explanada', -1, 0.44]], dice: '', cerca: [['Villajoyosa', 'pueblo'], ['Jijona', 'pueblo']] },
    fondo: { alto: 1.2, color: '#a99c94' },
  },
  {
    clave: 'cadiz',
    titulo: 'De Málaga a Cádiz',
    autovia: 'Autovía A-7',
    // Hacia poniente por el paseo del Parque: el puerto a la izquierda, la Alcazaba y la catedral a la derecha.
    ciudad: { puntos: 46, casas: 'color', hitos: [['farola', -1, 0.26], ['alcazaba', 1, 0.42], ['manquita', 1, 0.78]] },
    sale: 'palmeral',
    lugares: [
      { nombre: 'Marbella', zona: 'costa', puntos: 34, casas: 'cal', paisaje: 'palmeral', via: N340, dice: 'Marbella. El autobús, aparcado entre deportivos, desentona poco.' },
      { nombre: 'San Roque', puntos: 34, casas: 'cal', via: N340, hitos: [['gibraltar', -1, 0.8]], parada: 0.45, dice: 'Al fondo, el Peñón. Los monos no pagan billete.', cerca: [['Casares', 'pueblo'], ['Manilva', 'pueblo']] },
      { nombre: 'Tarifa', puntos: 36, casas: 'cal', via: N340, hitos: [['guzman', -1, 0.84]], parada: 0.45, dice: 'Tarifa: enfrente, África; y de lado, el viento. Agárrense el peluquín.', cerca: [['Algeciras', 'pueblo'], ['Los Barrios', 'pueblo']] },
      { nombre: 'Vejer de la Frontera', puntos: 36, casas: 'cal', via: N340, hitos: [['vejer', -1, 0.86]], parada: 0.44, dice: 'Vejer está ahí arriba. La cuesta no va incluida en el billete.', cerca: [['Bolonia', 'pueblo'], ['Zahara', 'pueblo']] },
    ],
    entre: [{ paisaje: 'pinar', luego: 'dehesa', zonas: [ATASCO] }, { paisaje: 'dehesa', zonas: [VACAS], hitos: [['aeros', 1, 0.9]] }, { paisaje: 'dehesa', luego: 'girasol', zonas: [['vacas', 'Vacas retintas'], ['costa', 'Costa de la Luz']], hitos: [['aeros', 1, 0.12]] }, { paisaje: 'pinar', fijo: ['costa', 'Salinas de la Bahía', 'laguna'] }],
    destino: { nombre: 'Cádiz', zona: 'ciudad', puntos: 84, casas: 'color', via: ['CA-33', 'azul'], hitos: [['puentecadiz', 1, 0.3], ['catedralcadiz', -1, 0.72]], dice: '', cerca: [['Conil', 'pueblo'], ['Chiclana', 'pueblo']] },
    fondo: { alto: 0.9, color: '#a7a08c' },
  },
  {
    clave: 'mancha',
    titulo: 'De Valencia a Toledo',
    sale: 'naranjos',
    ciudad: VALENCIA,
    lugares: [
      { nombre: 'Almansa', puntos: 36, casas: 'mancha', via: ['A-31', 'azul'], hitos: [['penon', -1, 0.9]], dice: 'Castillo arriba y zapatos abajo: aquí se hacen muchos.' },
      { nombre: 'Albacete', casas: 'color', via: ['A-31', 'azul'], hitos: [['feria', -1, 0.34], ['navaja', -1, 0.84]], parada: 0.56, dice: 'Albacete: feria en septiembre y navajas todo el año.', cerca: [['Chinchilla', 'pueblo'], ['Alcalá del Júcar', 'pueblo']] },
      { nombre: 'Campo de Criptana', puntos: 36, casas: 'mancha', via: ['N-420', 'rojo'], hitos: [['molinos', 1, 0.88]], dice: 'Don Quijote vio gigantes. Son molinos, puede seguir.', cerca: [['El Toboso', 'pueblo'], ['Las Pedroñeras', 'pueblo']] },
      { nombre: 'Consuegra', puntos: 36, casas: 'mancha', via: ['CM-42', 'azul'], hitos: [['consuegra', -1, 0.9]], dice: 'Un castillo, doce molinos y el azafrán más caro que el autobús.', cerca: [['Puerto Lápice', 'pueblo']] },
    ],
    entre: [{ paisaje: 'secano', luego: 'mancha', autovia: 'Autovía A-31', vistas: [['chinchilla', -1, 0.72]], zonas: [ATASCO] }, { paisaje: 'mancha', luego: 'vina', zonas: [VACAS], hitos: [['bombo', 1, 0.9]] }, { paisaje: 'mancha', zonas: [ATASCO, VACAS], hitos: [['molinos', 1, 0.9]] }, { paisaje: 'olivar', zonas: [ATASCO] }],
    destino: { nombre: 'Toledo', casas: 'piedra', puntos: 60, via: ['CM-42', 'azul'], hitos: [['alcantara', -1, 0.24], ['toledo', -1, 0.56], ['bisagra', -1, 0.86]], dice: '', cerca: [['Aranjuez', 'pueblo'], ['Orgaz', 'pueblo']] },
    fondo: { alto: 0.35, color: '#c3b79b' },
  },
  {
    clave: 'pajares',
    titulo: 'De León a Gijón',
    sale: 'castilla',
    lugares: [
      { nombre: 'La Pola de Gordón', puntos: 38, casas: 'piedra', via: N630, dice: 'Última parada con sol. A partir de aquí, bufanda.' },
      { nombre: 'Puerto de Pajares', zona: 'puerto', via: N630, dice: 'Puerto de Pajares. A un lado León y al otro Asturias.', cerca: [['Boñar', 'pueblo'], ['Cármenes', 'pueblo']] },
      { nombre: 'Pola de Lena', puntos: 38, casas: 'color', paisaje: 'verde', via: N630, hitos: [['horreo', -1, 0.8]], dice: 'Eso con patas es un hórreo. Las patas son para que no suban los ratones.' },
      { nombre: 'Oviedo', casas: 'color', paisaje: 'verde', via: N630, hitos: [['oviedo', -1, 0.8]], dice: 'La catedral tiene una sola torre. Para la otra no llegó el dinero.', cerca: [['Langreo', 'pueblo'], ['Grado', 'vacas']] },
    ],
    entre: [{ paisaje: 'castilla' }, { paisaje: 'verde', sin: 0 }, { paisaje: 'verde', autovia: 'Autovía A-66', zonas: [VACAS], hitos: [['horreo', 1, 0.95]] }, { paisaje: 'verde', zonas: [VACAS, ATASCO] }],
    destino: { nombre: 'Gijón', zona: 'costa', paisaje: 'verde', casas: 'color', via: N630, hitos: [['elogio', -1, 0.75]], dice: '', cerca: [['Avilés', 'pueblo'], ['Villaviciosa', 'vacas']] },
    fondo: { alto: 1.5, color: '#8fa7a4' },
  },
  {
    clave: 'segovia',
    titulo: 'De Madrid a Segovia',
    autovia: 'Autovía A-6',
    // Por la calle de Alcalá y la Gran Vía, y luego Moncloa. Las Cuatro Torres quedan a la derecha.
    ciudad: { puntos: 52, casas: 'madrid', rotonda: ['cibeles', 0.42, 'Plaza de Cibeles', 'Cibeles. Rodéela por la derecha, y salude a los leones.'], hitos: [['alcala', -1, 0.3], ['metropolis', -1, 0.58], ['faro', 1, 0.86]] },
    vistas: [['torres', 1, 0.1]],
    sale: 'dehesa',
    lugares: [
      { nombre: 'Collado Villalba', puntos: 28, casas: 'color', via: ['A-6', 'azul'], dice: 'Villalba, puerta de la sierra. Y del atasco.' },
      { nombre: 'Navacerrada', puntos: 34, casas: 'piedra', paisaje: 'dehesa', via: ['M-601', 'naranja'], dice: 'Navacerrada. Pueblo de piedra, manos en los bolsillos.', cerca: [['El Escorial', 'pueblo'], ['Cercedilla', 'pueblo']] },
      { nombre: 'Puerto de Navacerrada', zona: 'puerto', via: ['M-601', 'naranja'], dice: 'Arriba del todo: a un lado Madrid y al otro Segovia.' },
      { nombre: 'La Granja', puntos: 34, casas: 'color', paisaje: 'valsain', via: ['CL-601', 'naranja'], hitos: [['granja', 1, 0.95]], dice: 'La Granja: palacio, fuentes y judiones. No por ese orden.' },
    ],
    entre: [{ paisaje: 'dehesa', luego: 'valsain', zonas: [ATASCO] }, { paisaje: 'valsain', sin: 8 }, { paisaje: 'valsain', sin: 8 }, { paisaje: 'valsain', luego: 'castilla', zonas: [VACAS] }],
    destino: { nombre: 'Segovia', casas: 'piedra', via: ['CL-601', 'naranja'], hitos: [['segovia', 1, 0.62], ['alcazar', -1, 0.95]], dice: '', cerca: [['Riofrío', 'campo'], ['Torrecaballeros', 'pueblo']] },
    fondo: { alto: 1.6 },
  },
  {
    clave: 'andalucia',
    titulo: 'De Granada a Sevilla',
    // Hacia poniente: la Alhambra a la izquierda y el Albaicín enfrente. Luego, la Vega.
    ciudad: { puntos: 46, casas: 'cal', hitos: [['alhambra', -1, 0.52], ['albaicin', 1, 0.56]] },
    sale: 'vega',
    lugares: [
      { nombre: 'Antequera', puntos: 34, casas: 'cal', paisaje: 'olivar', via: A92, hitos: [['enamorados', -1, 0.95]], dice: 'Esa montaña con cara es la Peña de los Enamorados. Duerme: no pite.' },
      { nombre: 'Mollina', puntos: 34, casas: 'cal', via: A92, hitos: [['barriles', 1, 0.85]], parada: 0.55, dice: 'Mollina, tierra de viñas y de vino. Usted no, que conduce.', cerca: [['Humilladero', 'pueblo'], ['Fuente de Piedra', 'pueblo']] },
      { nombre: 'Sierra de Yeguas', casas: 'cal', puntos: 42, hitos: [['esparragos', 1, 0.62]], parada: 0.47, dice: 'Sierra de Yeguas: casas blancas, olivos y espárragos con feria propia.', cerca: [['Campillos', 'pueblo'], ['Alameda', 'pueblo']] },
      { nombre: 'Osuna', puntos: 34, casas: 'cal', via: A92, hitos: [['osuna', -1, 0.9]], dice: 'Arriba, la Colegiata y la universidad antigua. Abajo, nosotros.', cerca: [['Estepa', 'pueblo'], ['El Saucejo', 'pueblo']] },
    ],
    entre: [{ paisaje: 'olivar', luego: 'vina', zonas: [ATASCO] }, { paisaje: 'olivar', fijo: ['costa', 'Laguna de Fuente de Piedra', 'laguna'] }, { paisaje: 'esparragos', luego: 'olivar', zonas: [VACAS] }, { paisaje: 'girasol', luego: 'naranjos', autovia: 'Autovía A-92', zonas: [VACAS, ATASCO] }],
    // Por el parque de María Luisa y el paseo de Colón: el río a la izquierda y la Giralda a la derecha.
    destino: { nombre: 'Sevilla', zona: 'ciudad', puntos: 92, casas: 'cal', via: A92, hitos: [['plazaespana', 1, 0.28], ['torreoro', -1, 0.52], ['giralda', 1, 0.78]], dice: '', cerca: [['Marchena', 'pueblo'], ['Carmona', 'pueblo']] },
    fondo: { alto: 0.8, color: '#b7a88f' },
  },
  {
    clave: 'ademuz',
    titulo: 'De Valencia a Teruel',
    autovia: 'Autovía CV-35',
    sale: 'huerta',
    ciudad: VALENCIA,
    lugares: [
      { nombre: 'La Pobla de Vallbona', puntos: 50, casas: 'color', via: CV, hitos: [['pobla', -1, 0.26], ['chalets', 1, 0.72]], parada: 0.62, dice: 'La Pobla de Vallbona: naranjos, huerta y la sierra Calderona detrás.' },
      { nombre: 'Llíria', puntos: 36, casas: 'color', via: CV, hitos: [['lliria', -1, 0.36], ['musica', -1, 0.82]], dice: 'Llíria, Ciudad de la Música. Aquí hasta los baches van a compás.', cerca: [['Benisanó', 'pueblo'], ['Olocau', 'pueblo']] },
      { nombre: 'Chelva', puntos: 36, casas: 'cal', paisaje: 'bancal', via: ['CV-35', 'naranja'], hitos: [['chelva', -1, 0.42], ['acueducto', 1, 0.8]], dice: 'Chelva tiene un acueducto romano. Lleva siglos sin agua y sin quejas.', cerca: [['Chulilla', 'pueblo'], ['Gestalgar', 'pueblo']] },
      { nombre: 'Ademuz', puntos: 36, casas: 'cal', via: ['N-330', 'rojo'], hitos: [['ladera', -1, 0.9]], dice: 'Ademuz es Valencia, pero no la toca por ningún lado.', cerca: [['Alpuente', 'pueblo'], ['Landete', 'pueblo']] },
    ],
    entre: [{ paisaje: 'naranjos', zonas: [ATASCO] }, { paisaje: 'naranjos', luego: 'bancal', zonas: [ATASCO] }, { paisaje: 'bancal', luego: 'pinar', zonas: [VACAS] }, { paisaje: 'manzanos', luego: 'paramo', zonas: [VACAS] }],
    destino: { nombre: 'Teruel', casas: 'piedra', puntos: 52, via: ['N-330', 'rojo'], hitos: [['viaducto', -1, 0.12], ['torico', -1, 0.4], ['catedralteruel', -1, 0.64], ['mudejar', 1, 0.8]], dice: '', cerca: [['Albarracín', 'pueblo'], ['Camarena', 'pueblo']] },
    fondo: { alto: 1.25, color: '#9aa6b8' },
  },
  {
    clave: 'cuenca',
    titulo: 'De Madrid a Cuenca',
    autovia: 'Autovía A-3',
    sale: 'secano',
    lugares: [
      { nombre: 'Chinchón', puntos: 40, casas: 'cal', via: ['M-404', 'naranja'], hitos: [['chinchon', -1, 0.36]], parada: 0.6, dice: 'La plaza de Chinchón también es plaza de toros. Usted, por si acaso, no pare en medio.' },
      { nombre: 'Tarancón', puntos: 36, casas: 'mancha', via: ['A-3', 'azul'], dice: 'Tarancón. Media España ha parado aquí camino de la playa.', cerca: [['Colmenar', 'pueblo'], ['Villarejo', 'pueblo']] },
      { nombre: 'Uclés', puntos: 38, casas: 'mancha', via: ['A-40', 'azul'], hitos: [['ucles', -1, 0.36]], parada: 0.6, dice: 'Al monasterio de Uclés lo llaman el Escorial de La Mancha. Al otro no le llaman nada.', cerca: [['Saelices', 'pueblo'], ['Belinchón', 'pueblo']] },
      { nombre: 'Huete', puntos: 36, casas: 'piedra', via: ['CM-310', 'naranja'], dice: 'En Huete unos son de San Juan y otros de Santa Quiteria. No pregunte.', cerca: [['Buendía', 'pueblo'], ['Carrascosa', 'pueblo']] },
    ],
    entre: [{ paisaje: 'vina', luego: 'olivar', zonas: [ATASCO] }, { paisaje: 'castilla', luego: 'mancha', zonas: [VACAS] }, { paisaje: 'mancha', luego: 'girasol', zonas: [ATASCO, VACAS] }, { paisaje: 'girasol', luego: 'pinar', zonas: [VACAS] }],
    // Hoz del Huécar arriba: la ciudad, y las casas asomadas, a la izquierda.
    destino: { nombre: 'Cuenca', puntos: 62, casas: 'color', via: ['A-40', 'azul'], hitos: [['colgadas', -1, 0.24], ['catedralcuenca', -1, 0.66]], dice: '', cerca: [['Priego', 'pueblo'], ['Villar', 'pueblo']] },
    fondo: { alto: 1, color: '#b3a48c' },
  },
  {
    clave: 'cordoba',
    titulo: 'De Madrid a Córdoba',
    // Hacia el sur y luego a poniente: Montoro y Córdoba quedan al otro lado del río, a la derecha.
    gpsIzquierda: true,
    sale: 'secano',
    lugares: [
      { nombre: 'Aranjuez', puntos: 38, casas: 'color', paisaje: 'huerta', via: ['A-4', 'azul'], hitos: [['aranjuez', 1, 0.36]], parada: 0.62, dice: 'Aranjuez: palacio, jardines y fresas. El rey venía en primavera; nosotros, cuando toca.' },
      { nombre: 'Valdepeñas', puntos: 36, casas: 'mancha', paisaje: 'vina', via: ['A-4', 'azul'], hitos: [['bombo', 1, 0.95]], dice: 'Valdepeñas, tierra de vino. El conductor, agua.', cerca: [['Almagro', 'pueblo'], ['Manzanares', 'pueblo']] },
      { nombre: 'Andújar', puntos: 38, casas: 'cal', via: ['A-4', 'azul'], hitos: [['andujar', -1, 0.36]], parada: 0.62, dice: 'El puente de Andújar es romano. Lo han arreglado algo desde entonces.', cerca: [['Linares', 'pueblo'], ['Úbeda', 'pueblo']] },
      { nombre: 'Montoro', puntos: 38, casas: 'cal', via: ['A-4', 'azul'], hitos: [['montoro', 1, 0.34]], parada: 0.62, dice: 'Montoro, encima del Guadalquivir. Aceite por todas partes: frene con cariño.', cerca: [['Marmolejo', 'pueblo'], ['Cardeña', 'vacas']] },
    ],
    entre: [{ paisaje: 'huerta', luego: 'mancha', autovia: 'Autovía A-4', zonas: [ATASCO] }, { paisaje: 'vina', luego: 'dehesa', zonas: [VACAS], hitos: [['organos', 1, 0.86]], tunel: 'Túnel de Despeñaperros' }, { paisaje: 'olivar', zonas: [ATASCO] }, { paisaje: 'olivar', luego: 'girasol', zonas: [VACAS, ATASCO] }],
    destino: { nombre: 'Córdoba', puntos: 64, casas: 'cal', via: ['A-4', 'azul'], hitos: [['mezquita', 1, 0.24], ['calahorra', 1, 0.56]], dice: '', cerca: [['Bujalance', 'pueblo'], ['Adamuz', 'pueblo']] },
    fondo: { alto: 0.9, color: '#a7a08c' },
  },
  {
    clave: 'santiago',
    titulo: 'De León a Santiago',
    // El Camino: de la meseta a los montes de Galicia, con nieve en O Cebreiro.
    sale: 'castilla',
    lugares: [
      { nombre: 'Astorga', puntos: 34, casas: 'piedra', via: ['N-VI', 'rojo'], hitos: [['astorga', -1, 0.66]], parada: 0.46, dice: 'Ese palacio es de Gaudí. Lo encargó un obispo, y se nota que no regateó.' },
      { nombre: 'Ponferrada', puntos: 34, casas: 'color', via: ['N-VI', 'rojo'], hitos: [['ponferrada', -1, 0.6]], parada: 0.46, dice: 'Ponferrada: castillo de templarios. El aparcamiento es cosa nuestra.', cerca: [['La Bañeza', 'pueblo'], ['Bembibre', 'pueblo']] },
      { nombre: 'O Cebreiro', zona: 'puerto', via: ['N-VI', 'rojo'], hitos: [['cebreiro', -1, 0.72]], parada: 0.5, dice: 'O Cebreiro. Las casas con sombrero de paja son pallozas.', cerca: [['Cacabelos', 'pueblo'], ['Toreno', 'pueblo']] },
      { nombre: 'Portomarín', puntos: 34, casas: 'piedra', paisaje: 'verde', via: ['LU-633', 'naranja'], hitos: [['portomarin', -1, 0.84]], parada: 0.46, dice: 'Esta iglesia la mudaron piedra a piedra para que no la tapara el embalse.' },
    ],
    entre: [{ paisaje: 'castilla', luego: 'vina', autovia: 'Autovía A-6', zonas: [ATASCO] }, { paisaje: 'vina', luego: 'verde', zonas: [VACAS] }, { paisaje: 'verde', sin: 0 }, { paisaje: 'verde', zonas: [VACAS, ATASCO], hitos: [['peregrinos', 1, 0.94]] }],
    destino: { nombre: 'Santiago', puntos: 54, casas: 'piedra', paisaje: 'verde', via: ['N-547', 'rojo'], hitos: [['santiago', -1, 0.46]], dice: '', cerca: [['Lalín', 'vacas'], ['Ordes', 'pueblo']] },
    fondo: { alto: 1.4, color: '#8fa7a4' },
  },
  {
    clave: 'teide',
    titulo: 'Con turistas al Teide',
    // Se sube con la cumbre a la izquierda y el valle, y las nubes, a la derecha.
    bajo: 1,
    gpsIzquierda: true,
    sale: 'platanera',
    lugares: [
      { nombre: 'La Orotava', puntos: 38, casas: 'canaria', via: TF, dice: 'La Orotava: balcones de madera, y desde aquí todo cuesta arriba.' },
      { nombre: 'Aguamansa', puntos: 34, casas: 'canaria', paisaje: 'pinar', via: TF, dice: 'Empieza el pinar. Y las curvas: bolsitas en el asiento de delante.', cerca: [['Pinolere', 'pueblo'], ['Puerto de la Cruz', 'pueblo']] },
      { nombre: 'la Margarita de Piedra', zona: 'campo', puntos: 30, paisaje: 'pinar', via: TF, hitos: [['margarita', -1, 0.85]], parada: 0.45, dice: 'Esa flor de piedra la hizo la lava al enfriarse. Sin regar.' },
      { nombre: 'El Portillo', zona: 'campo', puntos: 32, paisaje: 'lava', via: TF, hitos: [['caseta', -1, 0.75]], dice: 'Parque Nacional del Teide. Las piedras se quedan donde están.' },
    ],
    entre: [{ paisaje: 'platanera' }, { paisaje: 'pinar', sin: 74 }, { paisaje: 'pinar', sin: 74 }, { paisaje: 'lava', zonas: [ATASCO, ['campo', 'Las Cañadas']] }],
    destino: { nombre: 'el teleférico del Teide', zona: 'campo', paisaje: 'lava', via: TF, hitos: [['teleferico', 1, 0.5], ['roques', 1, 0.95]], dice: '', cerca: [['Izaña', 'campo']] },
    fondo: { alto: 0.5, color: '#8d7f86', teide: true },
    turistas: true,
  },
];

/** La ruta de la aventura, que no es de verdad y por eso no sale en el menú. */
const LF: Via = ['LF-52', 'naranja'];
export const DESIERTO: Recorrido = {
  clave: 'desierto',
  titulo: 'El desierto de los Faroles',
  sale: 'desierto',
  lugares: [
    { nombre: 'Puerto Azafrán', puntos: 40, casas: 'cal', paisaje: 'palmeral', via: LF, dice: 'Puerto Azafrán. Última sombra en muchos kilómetros: aprovéchenla.' },
    { nombre: 'La Duna Quieta', zona: 'campo', puntos: 34, paisaje: 'desierto', via: LF, dice: 'La Duna Quieta. Se llama así porque ayer estaba en otro sitio.', cerca: [['La Duna Inquieta', 'campo'], ['Ninguna Parte', 'campo']] },
    { nombre: 'Pozo del Farolero', puntos: 38, casas: 'cal', paisaje: 'desierto', via: LF, dice: 'Pozo del Farolero. Aquí se enciende un farol por cada viajero que se pierde. Hay muchos faroles.', cerca: [['Pozo Seco', 'pueblo'], ['El Espejismo', 'campo']] },
  ],
  entre: [{ paisaje: 'desierto', luego: 'palmeral', zonas: [['vacas', 'Vacas perdidas']] }, { paisaje: 'desierto', zonas: [ATASCO, ['campo', 'Los Faroles']] }, { paisaje: 'desierto', luego: 'palmeral', zonas: [['vacas', 'Las mismas vacas']] }],
  destino: { nombre: 'Las Tres Sombras', puntos: 40, casas: 'cal', paisaje: 'palmeral', via: LF, dice: '', cerca: [['Las Dos Sombras', 'pueblo']] },
  fondo: { alto: 0.7, color: '#c98a5a' },
};
