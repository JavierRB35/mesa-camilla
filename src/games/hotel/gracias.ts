/**
 * Los textos de risa de Pensión completa: quejas de los huéspedes, votaciones, retos, sueños, obras y
 * premios del final. Las reglas solo saben de números; aquí se les pone cara y voz.
 *
 * Nada se repite hasta que se gasta su montón (los montones duran mientras la app esté abierta), y los
 * remates de lo que pasa a menudo salen una de cada tres veces, como los del narrador.
 */
import { tocaGracia } from '../../core/relato';
import type { Vig } from './dibujos';
import type { HState } from './rules';

/** Viñeta de cada postal, en el orden de `POSTCARDS`. */
export const POSTCARD_ART: Vig[] = [
  'boda', 'autocar', 'comida', 'sobre', 'playa', 'sobre', 'fiesta', 'croqueta', 'ducha', 'loro', 'croqueta', 'ducha', 'violin', 'obras', 'playa', 'autocar',
  'loro', 'obras', 'fiesta', 'fiesta', 'coches', 'luna', 'gaviota', 'playa', 'playa', 'foto', 'croqueta', 'ducha',
];
/** Viñeta de cada suceso del inspector, en el orden de `STAYS`. */
export const STAY_ART: Vig[] = [
  'mosca', 'bicho', 'ardilla', 'ducha', 'cama', 'cama', 'gallo', 'tuna', 'comida', 'comida', 'jabali', 'tuba', 'hundida', 'pulpo', 'poster', 'botones',
  'servicio', 'croqueta', 'cisne', 'luna', 'abuela', 'violin', 'perro', 'comida', 'churros', 'espuma', 'llave', 'luna', 'llave', 'violin', 'gato', 'luna',
  'gaviota', 'loro', 'obras', 'boda', 'abuela', 'croqueta', 'playa', 'fiesta',
];

/** «¿Quién ha sido?», en el orden que barajan las reglas. */
export const BLAMES: string[] = [
  '¿Quién ha dejado la ducha abierta toda la noche?',
  '¿Quién ha escondido una tortilla en la caja fuerte?',
  '¿Quién ha roncado tanto que ha saltado la alarma?',
  '¿Quién se ha llevado las zapatillas, el albornoz y la lámpara?',
  '¿Quién ha guardado la tumbona con la toalla a las seis de la mañana?',
  '¿Quién ha metido al perro en el ascensor y ha dicho que era su primo?',
  '¿Quién ha llamado a recepción para preguntar dónde está recepción?',
  '¿Quién ha frito sardinas en la plancha de la ropa?',
  '¿Quién ha vaciado el minibar y lo ha rellenado de agua?',
  '¿Quién ha cantado en el pasillo a las cuatro de la mañana?',
  '¿Quién ha pedido diecisiete almohadas?',
  '¿Quién se ha comido el centro de mesa?',
  '¿Quién ha puesto a remojo los garbanzos en el jacuzzi?',
  '¿Quién ha contado el final de la película en el cine de verano?',
];
/** Retos en la mesa, en el orden que barajan las reglas. Todos se hacen sentados y en unos segundos. */
export const DARES: string[] = [
  'Imitad a una gaviota que os quita el bocadillo',
  'Poned la cara de ver la cuenta del minibar',
  'Anunciad vuestro hotel como en la radio, en diez segundos',
  'Roncad como quien ha comido cocido',
  'Cantad en la ducha con el agua helada',
  'Comeos con buena cara una croqueta malísima de vuestra suegra',
  'Imitad la voz que anuncia los trenes con retraso',
  'Meteos en el agua fría poquito a poco',
  'Haced de estatua de plaza a la que se le posa una paloma',
  'Despedíos de una visita que no se va nunca',
  'Pedid silencio a la habitación de al lado, sin levantar la voz',
  'Bailad un pasodoble sin levantaros de la silla',
  'Explicad con gestos que se ha atascado el váter',
  'Dad las gracias por un regalo horrible',
];

/** Corrupción inmobiliaria: gente inventada, sin partidos ni casos de verdad. */
export const CONCEJAL = 'Don Honorio Ladrillo';
/** Lo que se va a construir al lado del pueblo, según el soplo. Va por pueblo: así dice siempre lo mismo hasta que se sabe si es verdad. */
const PLANES = ['un aeropuerto', 'una estación del AVE', 'un parque de atracciones', 'el museo mundial de la croqueta', 'un circuito de carreras', 'unos estudios de cine', 'una playa artificial', 'un casino'];
export const proyecto = (town: number): string => PLANES[town % PLANES.length];

type Pile = readonly string[];
const PILES = {
  /** La moda: por qué se llena un pueblo y por qué se vacía otro («{p}»), de playa o de interior. */
  moda: ['Una actriz veranea en {p}', 'En {p} sirven la tortilla del año', 'Una abuela de {p} es famosa en todo el mundo', 'Dicen que el agua de {p} quita las arrugas', 'Han visto a un futbolista en calcetines por {p}', 'La cobertura de {p} es malísima, y a la gente le encanta', 'Todo el mundo se hace la misma foto en {p}'],
  desgraciaMar: ['Plaga de medusas en {p}', 'Las gaviotas mandan en {p}', 'En {p} hay que reservar sitio para la toalla', 'El karaoke de {p} no cierra nunca', 'Una croqueta en {p} cuesta como una cena'],
  desgraciaMonte: ['Obras con martillo neumático en {p}', 'El gallo de {p} canta a las tres', 'En {p} solo queda sopa', 'La tuna acampa en {p}'],
  mantiene: ['El mármol no se frota solo', 'El jardinero cobra por hoja', 'La piscina se ha bebido medio pantano', 'Hasta las toallas llevan abogado', 'El de la lámpara de araña viene de Viena'],
  puerta: ['Con alfombra y todo', 'El felpudo pone «Bienvenido». Y el precio', 'Ha puesto hasta un botones', 'Por aquí se entra y se paga'],
  /** Quejas y piropos de los huéspedes, según lo que hay construido. */
  noche0: ['Vistas magníficas: no había paredes.', 'Muy ventilado. Demasiado.', 'La ducha era la lluvia.', 'Dormí junto a un saco de cemento. Encantador.', 'El desayuno lo trajeron las hormigas.', 'Mil estrellas. Todas arriba.'],
  noche1: ['El colchón y yo ya nos tuteamos.', 'La llave abría las cuatro habitaciones.', 'El váter hacía eco.', 'Pedí wifi y me trajeron una revista.', 'La almohada era una idea.', 'Baño compartido. Y cepillo.', 'La toalla venía ya mojada.'],
  noche3: ['Me han doblado hasta los calcetines.', 'El albornoz se viene a casa conmigo.', 'Comí por tres. Pagué por seis.', 'La piscina, estupenda. La factura, más honda.', 'He repetido postre por amortizar.', 'Hasta la croqueta llevaba apellidos.', 'Me llamaron «excelencia». Y lo cobraron.'],
  carisima: ['Con lo que he pagado, una llave es mía.', 'He dejado de propina el reloj.', 'La cuenta venía con pañuelos.', '¿Esto era por noche o por año?', 'He pedido la cuenta desde la cama, por si acaso.', 'Me llevo el jabón. Y el grifo.'],
  obra: ['El albañil dice que mañana sin falta', 'Lleva dos cafés y un ladrillo', 'El plano era una servilleta', 'Ha quedado recto, si inclinas la cabeza', 'Falta una puerta, pero sobra una ventana', 'Los vecinos ya preguntan cuánto queda', 'Eso no estaba en el presupuesto', 'Aquí iba un baño'],
  /** Cómo se llama cada suceso que vuelve a salir. */
  puentes: ['Puente de mayo', 'Puente del Pilar', 'Puente de agosto', 'Puente de la Constitución', 'Puente de Todos los Santos', 'Acueducto de diciembre'],
  bodas: ['La boda de la sobrina', 'La boda del primo del pueblo', 'La boda de la vecina del quinto', 'La boda del cuñado, la tercera'],
  maletas: ['Huele a chorizo', 'Dentro hay algo que ronca', 'Pesa como si llevara un jamonero', 'Suena a castañuelas', 'Pone «Benidorm 1987»', 'Lleva tres sombrillas atadas', 'Gotea horchata'],
  boda: ['¡Vivan los novios!', '¡Que se besen!', 'El cuñado ya ha cogido el micrófono', 'La tarta ha llegado entera. Casi', 'El primo del pueblo pide otra de gambas'],
  platos: ['Y que queden bien secos', 'La sartén de la paella es suya', 'Aún quedan los de la boda', 'Con guantes, que es de categoría', 'El estropajo ya le conoce'],
  martillo: ['¡Adjudicado!', '¡A la una, a las dos y vendido!', 'Y no se admiten devoluciones', '¡Suyo, con goteras y todo!'],
  medias: ['Cuentas claras y chocolate espeso', 'Uno pone la cama y otro la almohada', 'A ver quién limpia la piscina'],
  trato: ['¡Venga esa mano!', 'Firmado en una servilleta', 'Ninguno duerme hoy tranquilo'],
  calabazas: ['Ni por una caja de gambas', 'Se ha reído y todo', 'Ha dicho que se lo piensa. Que no'],
  sueno: ['Sueña que el inspector es su suegra', 'Sueña con croquetas que le persiguen', 'Sueña que cobra. Sonríe', 'Ronca en tres idiomas', 'Sueña que la piscina es de gazpacho', 'Habla en sueños y canta la clave de la caja fuerte', 'Sueña que encuentra aparcamiento en agosto', 'Pone el despertador para la semana que viene'],
  /** Sentencia del inspector: hace caso a lo que le ha pasado, o hace justo lo contrario. */
  sube: ['Que se note en la factura', 'Y que pongan más de lo mismo', 'Lo bueno se paga', 'El dueño le ha dado dos besos', 'Con esto ya pueden cambiar el felpudo', 'Lo firma con una sonrisa y se lleva el boli'],
  baja: ['Y que den las gracias', 'Por ese precio, que traigan una manta', 'Queda apuntado en la libreta', 'Lo ha escrito en rojo y con mayúsculas', 'El dueño dice que eso ya venía así', 'Ha pedido la hoja de reclamaciones. Y otra más'],
  regalo: ['Aquí huele a jamón de regalo', 'Dice que le da carácter', 'Sale silbando y con una cesta', 'Pues a él le ha gustado'],
  /** Capitalismo descarnado. */
  subsidio: ['Que no se diga que aquí no hay corazón', 'Y que no se lo gaste todo en gambas', 'A cambio, sale en la foto dando las gracias', 'Los demás ya preguntan quién paga esto', 'El mercado se regula solo. Con una ayudita', 'Es una inversión: alguien tiene que pagar las noches', 'Ha rellenado catorce impresos por triplicado'],
  vende: ['Todo tiene un precio', 'Los sentimientos no cotizan', 'Con vistas, con goteras y con vecinos', 'Dice que es por estrategia. Ya', 'Se aceptan jamones'],
  nadie: ['El mercado ha hablado. Y se ha reído', 'Ni regalado', 'Que lo vuelva a intentar cuando cambie el tiempo', 'Se ha oído un grillo'],
  novende: ['Le tiene cariño. Al hotel, no al dinero', 'Quería saber cuánto le ofrecíais', 'Se lo ha pensado mejor, que tiene vistas', 'Por ese precio, ni el felpudo'],
  becarios: ['Al becario le pagaban con experiencia', 'El plano estaba al revés', 'Era su primer día. Y el último', 'Faltaba un pilar, pero ponía “opcional”', 'El encargado estaba tomando café', 'Lo han apuntado en el currículum igual'],
  sobre: ['Es para un café. Con finca', 'Aquí nadie ha visto nada', 'Lo llama “gastos de representación”', 'Qué frío hace, y qué bien abriga', 'Sin factura, que mancha'],
  tacano: ['Confía en la justicia. Qué cosas', 'Dice que él es de principios', 'Ni un café le ha puesto'],
  traidor: ['El sobre, muy bien, gracias', 'Una cosa es cobrar y otra cumplir', 'No hay a quién reclamar', 'Integridad, dice. Y se guarda el sobre'],
  multa: ['Y por el bigote falso, nada', 'Lo llevaba en el calcetín', 'Dice que era una errata', 'El asesor ha salido por la ventana', 'Dice que se le olvidó. No desgrava'],
  honrado: ['Han mirado hasta debajo del colchón', 'El inspector se va muy triste', 'Le han pedido un selfi, por lo raro', 'Hay gente para todo'],
  rositas: ['Los listos también pagan. Otro día', 'Hacienda somos casi todos', 'Con ese aplomo llegará a ministro'],
  /** Corrupción inmobiliaria. */
  concejal: ['El plano se ha firmado solo', 'Donde ponía “parque infantil” ahora pone “suite”', 'Todo legal. Desde esta mañana', 'El concejal estrena reloj', 'La licencia ha llegado antes que la solicitud'],
  cazado: ['“Yo pasaba por allí”, declara', 'El sobre llevaba el membrete del hotel', 'El camarero era periodista', 'Lo han grabado con un ficus', 'El concejal dice que no le conoce de nada'],
  soplo: ['Se lo ha contado un camarero', 'Lo ha oído en la sauna del ayuntamiento', 'Venía escrito en una servilleta', 'Se lo ha dicho el primo del aparejador'],
  pelotazo: ['Qué ojo para los negocios. Qué casualidad', 'El terreno era un pedregal. Era', 'Dice que ha sido intuición', 'Ya le llaman visionario'],
  humo: ['El primo del aparejador no coge el teléfono', 'Era una maqueta', 'Lo que iban a poner era un buzón', 'El que lo contó también vende enciclopedias'],
  yate: ['Se ha comprado un barco y le ha puesto “Presupuesto”', 'Dice que es una herencia', 'Ha mandado una postal desde una isla sin teléfono', 'La torre de control era de cartón'],
  devuelve: ['Dice que lo estaba guardando', 'Lo tenía en el falso techo', 'Llevaba puesto el chaleco de la obra', 'La oveja lo ha confesado todo'],
  opaca: ['En el recibo pone “material de oficina”', 'Los de la empresa, encantados', 'Reunión de trabajo, dice. Con sauna', 'Ha pedido factura a nombre de nadie'],
  triple: ['En contabilidad se han reído mucho', 'La tarjeta ponía “solo emergencias”', 'Han salido hasta los churros', 'Dice que creía que era la del gimnasio'],
  cunado: ['“Tú tranquilo, que yo controlo”, dice el cuñado', 'Ha firmado con una equis', 'El cuñado ya se ha hecho tarjetas de visita', 'Lo saben él, tú y toda la peluquería'],
  cunadoMalo: ['Se ha puesto la bata y no abre a nadie', 'Dice que siempre fue suyo', 'Ha cambiado la cerradura', 'Ya está enseñando la piscina a sus amigos'],
  derribo: ['Las gaviotas aplauden', 'Ahora sí se ve el mar', 'El socorrista ha recuperado su silla', 'Queda precioso. Y más bajito'],
  costero: ['El plano dice ahora que el mar está más lejos', 'Han movido la playa en el mapa', 'El hotel consta como “barco encallado”', 'Se clasifica como castillo de arena'],
  amnistia: ['Los honrados piden que les devuelvan el disgusto', 'Se barre debajo de la alfombra', 'Borrón y cuenta corriente', 'Quien pagó en su día se siente un poco tonto'],
  ingrato: ['No le gusta ni lo bueno', 'Algo habría que quitarle', 'Tenía el día torcido', 'Se ha comido tres y aun así'],
  cierra: ['Precinto, llave y a otra cosa', 'Que no se escape el bicho', 'El cocinero ha salido por la ventana', 'Los huéspedes salen en pijama', 'Hasta el bicho ha pedido la cuenta', 'Dice que esto no lo arregla ni una mano de pintura'],
  /** Otro que se arruina y pasa a inspector (la primera vez se explica entero). */
  ascenso: ['Que tiemblen los hoteles', 'Ya se ha comprado la libreta', 'Esta noche no duerme ningún hotelero', 'Va con lupa y con hambre'],
  /** Las estaciones: cuando queda poco y cuando el tiempo sale raro (el «clima cambiático»). */
  finVerano: ['Id sacudiendo las toallas', 'Las chanclas, al trastero', 'El socorrista ya lleva jersey', 'Última ronda de granizados'],
  finInvierno: ['Id buscando el bañador', 'La estufa hace las maletas', 'Alguien ya ha dicho “operación biquini”', 'Se retiran los polvorones que quedan'],
  climaCalor: ['El muñeco de nieve ha pedido una horchata', 'Los Reyes Magos vienen en bañador', 'Las castañas se asan solas en la acera', 'Los polvorones se toman con pajita', 'Un pingüino ha alquilado una tumbona', 'El brasero de la abuela está de baja', 'Los esquiadores bajan por las dunas', 'El abrigo se ha ido de vacaciones por su cuenta'],
  climaLluvia: ['La sombrilla trabaja de paraguas', 'La paella ha salido caldosa sin querer', 'En el chiringuito solo piden caldo', 'Los patos han reservado pensión completa', 'El castillo de arena ya tiene foso, río y pantano', 'Para ponerse moreno hay cola en la tostadora', 'Las sandías se venden con chubasquero', 'El socorrista rescata toallas'],
  /** Préstamos: al pedir, al firmar, según el interés, si dicen que no y si no se paga. */
  pide: ['Carraspea, mira al techo y lo suelta', 'Empieza por “¿tú y yo somos amigos?”', 'Dice que es para una cosa muy segura', 'Trae pasteles. Mala señal'],
  presta: ['Se dan la mano y cuentan los dedos', 'Lo apuntan en una servilleta, por duplicado', 'La amistad se queda también de aval', 'Desde hoy se saludan con otra cara'],
  usura: ['Eso no es interés, es pasión', 'Hasta el del banco se ha persignado', 'Lo llama “precio de amigo”. Menos mal', 'Con esos números se compra un yate'],
  ganga: ['Qué buen corazón. O qué mala cabeza', 'El del banco lo mira con pena', 'Lo hace por amistad. Y por si acaso'],
  niega: ['Dice que lo tiene todo invertido en croquetas', 'Se ha puesto a silbar', 'Que vuelva cuando no lo necesite', 'De pronto se ha quedado sin cobertura', 'Dice que el dinero estropea las amistades'],
  nofirma: ['Prefiere vender un riñón. De momento', 'Ha leído la letra pequeña', 'Dice que ya se apañará'],
  plazo: ['Y le duele como la primera vez', 'El del banco ya tiene llave de su casa', 'Paga en monedas, por fastidiar', 'Lo celebra con un vaso de agua'],
  saldado: ['Sale del banco dando saltitos', 'Rompe el contrato y se come un trozo', 'El del banco se queda muy solo'],
  embargo: ['Se llevan hasta el felpudo', 'Lo ponía en la página cuarenta y siete', 'El del maletín no parpadea', 'Le dejan quedarse el albornoz', 'Avisaron por carta. Con acuse de recibo'],
  embargoAmigo: ['Ahora sí que eran amigos', 'Ya le está cambiando las cortinas', 'Negocios son negocios, dice, y se frota las manos', 'Le deja venir de visita. Pagando'],
  apuro: ['El del maletín pasaba por allí. Qué casualidad', 'Se palpa los bolsillos por tercera vez', 'La recepcionista ya ha cerrado la puerta con llave'],
  cerrado: ['Duerme en el coche, y gratis', 'Se lleva la almohada y ronca en el aparcamiento', 'Ha dormido con el bicho, pero no paga'],
} satisfies Record<string, Pile>;
export type Pila = keyof typeof PILES;
export const TODAS: Record<Pila, Pile> = PILES;

const left = new Map<Pila, string[]>();
const last = new Map<Pila, string>();
/** Una frase del montón, sin repetir hasta gastarlas todas (ni dos veces seguidas al rebarajar). */
export function saca(k: Pila, rnd: () => number = Math.random): string {
  let pile = left.get(k);
  if (!pile?.length) {
    pile = PILES[k].filter((f) => PILES[k].length < 2 || f !== last.get(k));
    left.set(k, pile);
  }
  const f = pile.splice(Math.floor(rnd() * pile.length), 1)[0];
  last.set(k, f);
  return f;
}
/** Lo mismo, pero solo una de cada tres veces; si no, nada. */
export const aVeces = (k: Pila, n = 3): string => (tocaGracia(`hotel:${k}`, n) ? saca(k) : '');

export interface Award {
  seat: number;
  title: string;
  why: string;
}
/** Premios de broma del final: como mucho tres, y no más de uno por cabeza. */
export function awards(s: HState, n = 3): Award[] {
  const times = (k: number, one: string, many: string) => (k === 1 ? one : many.replace('#', String(k)));
  const pts = (k: number) => `${String(k).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} pesetas`;
  const list: { who: number[] | undefined; min: number; title: string; why: (k: number) => string }[] = [
    { who: s.bank?.gained, min: 200, title: 'Usurero de Honor', why: (k) => `Ganó ${pts(k)} en intereses, y todo entre amigos` },
    { who: s.fines, min: 1, title: 'Contable Creativo', why: (k) => `Hacienda le quitó ${pts(k)} por mentir` },
    { who: s.bites, min: 100, title: 'Mano Larga', why: (k) => `Se llevó ${pts(k)} en sobres siendo inspector` },
    { who: s.flops, min: 2, title: 'Ladrillo de Plata', why: (k) => `Se le cayeron ${k} obras por ahorrar` },
    { who: s.blamed, min: 1, title: 'Sospechoso Habitual', why: (k) => times(k, 'Le echaron la culpa, y sería por algo', 'Le echaron la culpa # veces, y sería por algo') },
    { who: s.stage, min: 1, title: 'Artista de la Casa', why: (k) => times(k, 'Ganó un reto delante de testigos', 'Ganó # retos delante de testigos') },
    { who: s.dishes, min: 1, title: 'Estropajo de Oro', why: (k) => times(k, 'Fregó los platos una vez', 'Fregó los platos # veces') },
    { who: s.naps, min: 1, title: 'Marmota de Honor', why: (k) => times(k, 'Se durmió en plena partida', 'Se durmió # veces en plena partida') },
    { who: s.spent, min: 300, title: 'Huésped del Año', why: (k) => `Se dejó ${pts(k)} en hoteles ajenos` },
  ];
  const out: Award[] = [];
  for (const { who, min, title, why } of list) {
    if (!who || out.length >= n) continue;
    const best = Math.max(...who);
    // Si empatan, para quien aún no tenga premio.
    const seat = who.findIndex((k, i) => k === best && !out.some((a) => a.seat === i));
    if (best >= min && seat >= 0) out.push({ seat, title, why: why(best) });
  }
  return out;
}
