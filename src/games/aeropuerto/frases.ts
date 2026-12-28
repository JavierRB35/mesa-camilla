/**
 * Última llamada: lo que se dice y se lee, fuera de los avisos (que están en `mandos.ts`).
 * Humor de situación, con la tensión de fondo. Nadie queda como un inútil: la culpa es del aeropuerto.
 */
import { Rng } from '../../core/rng';
import type { ApuroId, GrupoId, Lio, Mejora } from './rules';

/** Cada turno, su hora y su lío. `voz` se dice al empezar; `corto` se queda en la barra de arriba. */
export const LIO: Record<Lio, { nombre: string; que: string; voz: string }> = {
  nada: { nombre: 'Todo tranquilo', que: 'Primer turno del día. Los pasajeros aún sonríen.', voz: 'Todo está tranquilo. No lo digáis muy alto.' },
  niebla: { nombre: 'Niebla', que: 'Los avisos salen empañados. Frotad el móvil para leerlos.', voz: 'Ha entrado la niebla. Hasta los móviles se empañan: frotadlos para leer el aviso.' },
  huelga: { nombre: 'Huelga en la torre', que: 'Sus botones los lleváis entre todos. Y cambian de manos cada poco.', voz: 'La torre está de huelga. Sus botones aparecerán en cualquier móvil, y cambian de sitio.' },
  megafonia: { nombre: 'Megafonía rota', que: 'Los avisos solo salen con la i. Decidlos como podáis.', voz: 'Si hi riti li miguifiníi. Los avisos solo salen con la i.' },
  relevo: { nombre: 'Cambio de turno', que: 'A mitad de turno, cada uno se levanta y hereda los botones de otro.', voz: 'Hoy hay cambio de turno. A la mitad, cada uno heredará los botones de otro.' },
  bichos: { nombre: 'Animales sueltos', que: 'Se ha abierto el transportín grande. Y no era solo uno.', voz: 'Se han escapado los animales de la bodega. Son bastantes, y muy sociables.' },
  puente: { nombre: 'Puente de agosto', que: 'Viene todo el mundo. A la vez. Con sombrilla.', voz: 'Puente de agosto. Viene todo el mundo, a la vez y con sombrilla. Suerte.' },
};
export const HORAS = ['Seis de la mañana', 'Diez de la mañana', 'Dos de la tarde', 'Seis de la tarde', 'Diez de la noche'] as const;

export const MEJORA: Record<Mejora, { nombre: string; que: string; dib: string }> = {
  cinta: { nombre: 'Otra cinta', que: 'Más tiempo en Maletas y Facturación.', dib: 'cinta' },
  cafe: { nombre: 'Café para la torre', que: 'Más tiempo en la Torre y la Pista.', dib: 'cafe' },
  maquina: { nombre: 'Máquina de patatas', que: 'Los pasajeros descansan mejor entre turnos.', dib: 'patatas' },
  megafono: { nombre: 'Megáfono nuevo', que: 'Todos los avisos duran un poco más.', dib: 'megafono' },
  musica: { nombre: 'Hilo musical', que: 'Los fallos enfadan menos. Suena siempre la misma.', dib: 'radio' },
  perro: { nombre: 'Paco, el perro', que: 'Arregla él solo dos avisos por turno. A su manera.', dib: 'perro' },
  cartel: { nombre: '«Disculpen las molestias»', que: 'Los tres primeros fallos de cada turno no cuentan.', dib: 'cartel' },
  sillas: { nombre: 'Sillas cómodas', que: 'Mucha paciencia de golpe, una sola vez.', dib: 'silla' },
  guantes: { nombre: 'Guantes nuevos', que: 'Donde había que dar diez golpes, bastan cinco.', dib: 'guantes' },
  centralita: { nombre: 'Centralita', que: 'La mitad de llamadas, cafés y visitas inoportunas.', dib: 'telefono' },
};

/**
 * Los apuros, en el móvil de quien los sufre y en la tele. `{j}` es su nombre. Cada uno sale de cinco a
 * diez veces por jornada: `mas` son sus otros textos, y todos valen con los mismos botones.
 */
export interface TextoApuro {
  titulo: string;
  que: string;
}
export const APURO: Record<ApuroId, TextoApuro & { ops: [string, string] | null; dib: string; mas: TextoApuro[]; otra?: TextoApuro[]; tele: string[]; fin: Record<string, string[]> }> = {
  cafe: {
    titulo: '¡Se te ha caído el café!', que: 'Está todo el panel perdido. Límpialo a golpes.', ops: null, dib: 'cafe',
    mas: [
      { titulo: '¡Cuidado con el codo!', que: 'Tarde. Cortado, con dos de azúcar. Límpialo a golpes.' },
      { titulo: '¡El café, otra vez!', que: 'Con leche, y era el de otro. Límpialo a golpes.' },
      { titulo: '¡Chof!', que: 'El vaso ponía «cuidado, quema». Límpialo a golpes.' },
    ],
    tele: ['{j} ha tirado el café encima de los botones', 'A {j} le tiembla el pulso. Y el café', 'El café de {j} se ha tomado el panel', '{j} riega los botones, a ver si crecen', 'Hay marea alta en los botones de {j}. Marea de café', '{j} ha estornudado con la taza en la mano'],
    fin: { limpio: ['Panel limpio. {j} lo ha secado con la corbata', '{j} ha limpiado el café con el manual de instrucciones', 'Los botones de {j} brillan. Y no pegarán ojo esta noche', '{j} ha dejado el panel como los chorros del oro'], cansado: ['El café de {j} se ha secado solo', 'El café de {j} ya es parte del panel'] },
  },
  madre: {
    titulo: 'Te llama tu madre', que: '«Una cosa rápida: ¿has comido?»', ops: ['Sí, mamá', 'Luego te llamo'], dib: 'telefono',
    mas: [
      { titulo: 'Te llama tu madre', que: '«¿Llevas la rebeca? Que en los aeropuertos refresca».' },
      { titulo: 'Te llama tu madre', que: '«¿Te acuerdas de Maricarmen, la del tercero?»' },
      { titulo: 'Te llama tu madre', que: '«He tocado un botón y la tele habla en alemán. ¿Es grave?»' },
      { titulo: 'Te llama tu madre', que: '«¿Vienes el domingo? Hago croquetas. Ya he hecho doscientas».' },
      { titulo: 'Te llama tu madre', que: '«¿Estás trabajando? No te molesto. Verás…»' },
    ],
    otra: [{ titulo: 'Tu madre, otra vez', que: '«¿Me has colgado? ¿A mí?»' }, { titulo: 'Tu madre y tu tía', que: '«Que dice tu tía que no comes nada».' }],
    tele: ['La madre de {j} pregunta si ha comido', 'Llaman a {j} en el peor momento: es su madre', 'Teléfono para {j}. Es quien os imagináis', 'La madre de {j} solo quería una cosa. Van tres', 'Suena un pasodoble: es el móvil de {j}. Y es su madre', 'La madre de {j} llama para decir que no quiere molestar'],
    fin: { hablado: ['{j} dice que sí a todo y sigue trabajando', 'La madre de {j} ya puede dormir', '{j} ha colgado con siete besos. Los ha contado ella', '{j} irá a comer el domingo. Con táper de vuelta'], cansado: ['La madre de {j} ha dejado un mensaje de seis minutos', 'La madre de {j} ha llamado al director. Se llevan muy bien'] },
  },
  bano: {
    titulo: 'Un señor te pregunta', que: '«Perdone, ¿el baño?» Y da saltitos.', ops: ['Al fondo a la derecha', 'Ni idea'], dib: 'bano',
    mas: [
      { titulo: 'Un señor te pregunta', que: '«¿El baño? Es para un amigo». No hay ningún amigo.' },
      { titulo: 'Un señor te pregunta', que: '«¿El baño? He desayunado ciruelas». Está muy serio.' },
      { titulo: 'Un señor te pregunta', que: '«¿El baño? Sin prisa». Lo dice con las piernas cruzadas.' },
      { titulo: 'Un señor te pregunta', que: '«¿El baño?» Ya se ha quitado el cinturón.' },
    ],
    otra: [{ titulo: 'El señor ha vuelto', que: 'Con su primo. Los dos dan saltitos.' }],
    tele: ['Un señor le pregunta a {j} por el baño, dando saltitos', '{j} atiende una urgencia. De las otras', 'Un señor cruza las piernas delante de {j}. Busca algo', 'A {j} le preguntan por el baño. Con los ojos muy abiertos', 'Alguien baila delante de {j}. No es un baile', 'Un señor muy serio le habla a {j} al oído. Es por el baño'],
    fin: { fondo: ['Al fondo a la derecha. {j} ha salvado una vida', 'El señor del baño le manda besos a {j}', 'El del baño ha llegado. Se ha oído el suspiro', 'El señor del baño ha batido el récord de los cien metros'], perdido: ['El señor del baño ha usado una maceta. La maceta está mejor que nunca', 'El señor y su primo han llegado al baño del avión. Que despega', 'El señor y su primo se han hecho amigos del jardinero'], cansado: ['El del baño se ha cansado de esperar a {j}. Mejor no preguntar', 'El señor del baño ya no da saltitos. No es buena señal'] },
  },
  jefe: {
    titulo: 'Audio del jefe', que: 'Dura cuatro minutos y empieza por «a ver».', ops: ['Contestar «ok, jefe»', 'Escucharlo entero'], dib: 'audio',
    mas: [
      { titulo: 'Audio del jefe', que: '«Es solo un segundito». Dura nueve minutos.' },
      { titulo: 'Tres audios del jefe', que: 'En el segundo está cantando.' },
      { titulo: 'Audio del jefe', que: 'Lo ha grabado en la piscina. Se oye hasta el trampolín.' },
      { titulo: 'Audio del jefe', que: 'Empieza por «no es por meter prisa».' },
    ],
    tele: ['El jefe le manda a {j} un audio larguísimo', 'A {j} le ha llegado un audio que empieza por «a ver»', 'El jefe le ha grabado a {j} un audio. Con introducción', '{j} recibe un audio del jefe. Trae descanso y todo', 'El jefe de {j} ha descubierto los mensajes de voz'],
    fin: { ok: ['{j} contesta «ok, jefe». Ha dicho que sí a algo', '«Ok, jefe». {j} acaba de aceptar trabajar en Nochebuena', '«Ok, jefe». {j} se queda con el loro del jefe todo el verano', '«Ok, jefe». {j} organiza la cena de empresa. Desde ya'], oido: ['{j} ha escuchado el audio entero. Era para otro', 'El audio del jefe era la lista de la compra. {j} la sabe de memoria', 'El audio terminaba en «ah, pues ya está». {j} respira hondo'], cansado: ['El jefe ha borrado el audio. {j} vive en paz', 'El jefe ha mandado otro audio para resumir el primero. Dura más'] },
  },
  foto: {
    titulo: 'Unos turistas te piden una foto', que: '«¡Una, por favor!» Son catorce.', ops: ['¡Patata!', 'Sacarles la foto'], dib: 'foto',
    mas: [
      { titulo: 'Unos turistas te rodean', que: '«¡Usted sale en la tele!» Y no hay quien los convenza.' },
      { titulo: 'Otra foto, por favor', que: '«He salido con los ojos cerrados». Van por la novena.' },
      { titulo: 'Foto con la gorra', que: '«¡Una con la gorra!» La gorra es la tuya.' },
      { titulo: 'Foto de boda', que: 'Son unos novios. No sabes de quién, pero ya sales en el álbum.' },
    ],
    tele: ['Catorce turistas rodean a {j} para una foto', 'Confunden a {j} con alguien del cine. Foto', 'Unos turistas creen que {j} es un monumento', 'Le piden una foto a {j}. Y la gorra', 'A {j} le ha salido un club de admiradores'],
    fin: { patata: ['{j} sale en la foto con los ojos cerrados', '{j} ya está en catorce álbumes de vacaciones', '{j} ha firmado un autógrafo. Con el nombre de otro', 'La foto de {j} ya es un imán de nevera'], dedo: ['La foto de {j} es un dedo. Un dedo precioso', '{j} ha cortado a todos por la frente. Quedan mejor', '{j} les ha hecho la foto a los zapatos. Muy artística'], cansado: ['Los turistas se han hecho la foto con una papelera', 'Los turistas se han ido con la foto de un extintor. Encantados'] },
  },
};
/** El texto que toca esta vez. */
export const textoApuro = (id: ApuroId, cual: number): TextoApuro => {
  const xs = [APURO[id], ...APURO[id].mas];
  return xs[cual % xs.length];
};

/** Lo de todos a la vez: hay que apretar todos los móviles juntos. */
export const GRUPO: Record<GrupoId, { titulo: string; que: string; boton: string; dib: string; bien: string[]; mal: string[] }> = {
  inspectora: { titulo: '¡Viene la inspectora!', que: 'Todos sonriendo a la vez. Apretad sin soltar.', boton: 'Sonreír', dib: 'sonrisa', bien: ['La inspectora se va encantada. Le duele la cara de devolver sonrisas', 'La inspectora escribe «sospechosamente felices»'], mal: ['Alguien no sonreía. La inspectora ha pedido el libro gordo', 'La inspectora ha visto una mueca. Y ha dibujado la mueca'] },
  tazas: { titulo: '¡Tiembla todo!', que: 'Pasa un avión muy bajo. Sujetad las tazas todos a la vez.', boton: 'Sujetar', dib: 'cafe', bien: ['No se ha caído ni una cucharilla. Aplauso en la cafetería', 'Las tazas, enteras. El camarero llora de emoción'], mal: ['Se ha roto la vajilla de la boda del director', 'Catorce tazas menos. A partir de ahora, café en botijo'] },
  foto: { titulo: '¡Foto del aeropuerto!', que: 'Todos quietos y a la vez. Decid «patata» sin soltar.', boton: '¡Patata!', dib: 'foto', bien: ['Ha salido perfecta. Es la primera vez en la historia', 'Salís todos con los ojos abiertos. La van a enmarcar'], mal: ['En la foto sale uno movido y una paloma en primer plano', 'Alguien estornudó. La foto ya es famosa'] },
  silencio: { titulo: 'Minuto de silencio', que: 'Por la maleta perdida de doña Remedios. Dedo quieto, todos.', boton: 'Guardar silencio', dib: 'maleta', bien: ['Doña Remedios agradece el gesto. Llevaba dentro cuatro kilos de garbanzos', 'Silencio impecable. Se ha oído a la maleta, a lo lejos'], mal: ['A alguien se le ha escapado la risa. Doña Remedios ha tomado nombres', 'Ha sonado un móvil. Un pasodoble. Doña Remedios no perdona'] },
  ola: { titulo: '¡Todos a una!', que: 'Hay que levantar la barrera del aparcamiento. Apretad a la vez.', boton: '¡Arriba!', dib: 'mano', bien: ['La barrera ha subido. Y no baja, pero eso es de mañana', 'Barrera arriba. Os pitan los coches de alegría'], mal: ['La barrera ha caído encima del coche del director', 'La barrera ni se ha movido. Los taxistas opinan'] },
};

/** Megafonía de fondo: se lee en la tele cuando no pasa nada más. Nunca es un aviso de verdad. */
export const AMBIENTE = [
  'Se ruega al dueño de la sandía que deje de presentarla como equipaje de mano',
  'El vuelo con destino a la playa sale con retraso. La playa espera',
  'Se ha encontrado una dentadura. Está contenta',
  'Recordamos que las cintas no son un tobogán. Va por usted, abuelo',
  'Atención: alguien ha dejado un niño en objetos perdidos. Dice que está muy bien',
  'Se vende bocadillo a medio comer. Razón: cafetería',
  'El señor que busca la puerta 4 lleva apoyado en ella media hora',
  'Por su seguridad, no den de comer al vigilante',
  'La señora del abrigo rojo ha perdido a su marido. No tiene prisa',
  'La cafetería informa: queda un cruasán. Que Dios reparta suerte',
  'Rogamos al grupo de la tuna que descanse. Y que nos deje descansar',
  'Se informa de que el ascensor sube. Bajar, ya veremos',
  'El piloto pregunta si alguien ha visto sus llaves',
  'Un pasajero ha aplaudido antes de despegar. Lo tenemos vigilado',
  'La sala VIP es la que tiene la silla que no cojea',
  'Recuerden: si oyen un ruido raro, disimulen',
  'Ha aparecido un calcetín. Solo. Como todos',
  'Se busca voluntario para decirle a la abuela que no caben seis kilos de chorizo',
  'El wifi funciona. Era una broma',
  'Los del vuelo de las doce, por favor, dejen de mirar así a los del de la una',
  'Un señor ha pedido hora en la barbería. No tenemos barbería. Tenemos un señor con tijeras',
  'Quien haya dejado un botijo en la puerta 2, que sepa que ya está vacío',
] as const;

/** Al pulsar algo que nadie había pedido. */
export const BALDE = [
  '{j} pulsa «{b}» por si acaso',
  'Nadie había pedido «{b}». {j} lo ha hecho con mucho estilo',
  '{j} y «{b}»: una historia de amor sin motivo',
  '«{b}», dice {j}. El aeropuerto pregunta por qué',
  '{j} se adelanta a los acontecimientos. A ninguno en concreto',
  '{j} ha pulsado «{b}» para que no se sienta solo',
  '{j} prueba «{b}», como quien aprieta el botón del ascensor dos veces',
  '«{b}». Gracias, {j}, pero no hacía falta',
] as const;

/** Un arreglo rapidísimo. */
export const RAPIDO = [
  '{j} lo arregla antes de que acabéis la frase',
  '¡Qué reflejos, {j}! Eso es que ha desayunado',
  '{j} ha ido más deprisa que la cola del bufé',
  '{j} lo tenía en la punta del dedo',
  'A {j} no le tiembla el pulso. Todavía',
  '{j}, visto y no visto',
  '{j} desenfunda primero',
  '{j} lo ha hecho sin mirar. Mejor no se lo digáis',
  'A {j} le ha sobrado tiempo para peinarse',
  '{j} pulsa como quien mata una mosca',
  'Que alguien le tome la temperatura al dedo de {j}',
] as const;

export const SALE_FINO = ['El de {c} despega como la seda. Aplauden hasta las maletas', 'El de {c} sale en hora. Nadie recordaba cómo era eso', 'Despega el de {c}. Con todos dentro y las maletas correctas', 'El de {c}, perfecto. Lo van a poner en los folletos', 'El de {c} despega sin despeinar a nadie', 'El de {c} ya está arriba. Desde abajo se oyen los aplausos'] as const;
export const SALE_MAL = ['El de {c} despega. Más o menos entero', 'El de {c} se va. Cada cual con la maleta de otro', 'Despega el de {c}. Mejor no miréis la lista de pasajeros', 'El de {c} ya vuela. El piloto ha preguntado hacia dónde', 'El de {c} despega con un pasajero de menos y una gallina de más', 'El de {c} se ha ido. Las chanclas se quedan'] as const;
export const LLEGA_FINO = ['Aterriza el de {c}. Suave como un flan', 'Llega el de {c} y nadie ha gritado', 'Los de {c} bajan peinados. Eso es un buen aterrizaje', 'Aterriza el de {c}. No se ha derramado ni un café', 'Los de {c} han llegado antes que sus suegras'] as const;
export const LLEGA_MAL = ['Ha llegado el de {c}. Las maletas, otro día', 'Los de {c} besan el suelo. Con motivo', 'Aterriza el de {c}. Ha sido, digamos, una llegada', 'El de {c} ya está en tierra. En casi toda', 'Los de {c} bajan contando dedos. Están todos'] as const;
export const VUELTA = [
  ['El de {c} no tiene pista y da otra vuelta. Ya saludan a las cigüeñas', 'El de {c} vuelve a pasar. Los pasajeros hacen la ola'],
  ['El de {c} da la tercera vuelta. Han sacado las cartas', 'El de {c} sigue dando vueltas. El piloto ha puesto la misma canción'],
] as const;
export const PERRO = ['Paco, el perro, se ha ocupado de «{b}». Hay babas', 'Paco ha resuelto «{b}» a lametones', '«{b}»: hecho. Firmado, Paco, con la pata'] as const;

/** Los pasajeros, según se les acaba la paciencia: a cada escalón, más acampados. */
export const CAMPAMENTO = [
  { hasta: 75, txt: 'Los pasajeros se han sentado en las maletas' },
  { hasta: 52, txt: 'Han montado una mesa camilla en la sala y ya reparten cartas' },
  { hasta: 32, txt: 'Hay una tienda de campaña y ropa tendida en la puerta 3' },
  { hasta: 15, txt: 'Hacen una paella en la sala de embarque y han elegido alcalde' },
] as const;

export const CIERRE = ['Los pasajeros han tomado el aeropuerto. El alcalde nuevo es el del botijo', 'Se acabó la paciencia. El aeropuerto cierra y la paella sigue', 'Cierre por aclamación popular. Se van todos en autobús, cantando'] as const;
/** Al abrir las puertas, desde el segundo turno (en el primero se explica lo que hay que hacer). */
export const ABREN = [
  '¡Se abren las puertas! Que alguien esconda el cruasán',
  '¡Arriba la persiana! Y abajo la tranquilidad',
  '¡Abrimos! El primero de la cola ya se ha equivocado de cola',
  '¡Se abren las puertas! Los pasajeros vienen con ideas propias',
  '¡Todos a sus puestos! Los de fuera ya están empujando',
] as const;
export const FIN_TURNO = [
  { min: 0.9, txt: ['Turno impecable. En la oficina sospechan', 'Un turno de libro. Del primer libro que leemos', 'Todo ha salido bien. Que alguien lo apunte, por si no vuelve a pasar', 'Turno redondo. Hasta el botijo ha llegado'] },
  { min: 0.7, txt: ['Turno superado. Nadie ha llorado en público', 'Turno superado, con alguna maleta en el tejado', 'Se acabó el turno. Quedan pasajeros y queda café', 'Turno hecho. Las gallinas han votado que sí'] },
  { min: 0, txt: ['Turno superado, por decir algo', 'El turno ha terminado. El aeropuerto casi también', 'Fin del turno. Barred un poco y no miréis arriba'] },
] as const;

export const NOTA: Record<number, { lema: string; titular: string }> = {
  1: { lema: 'Aeropuerto cerrado, paella abierta', titular: 'El aeropuerto pasa a ser una zona de acampada' },
  2: { lema: 'Se ha llegado. Hasta el final, no a los sitios', titular: 'Milagro: el aeropuerto sigue en pie y nadie sabe por qué' },
  3: { lema: 'Aeropuerto decente, con carácter', titular: 'El aeropuerto aprueba. Las maletas, en septiembre' },
  4: { lema: 'Casi todo ha volado hacia donde debía', titular: 'Los pasajeros recomiendan el aeropuerto a sus cuñados' },
  5: { lema: 'El mejor aeropuerto a este lado de la mesa', titular: 'Turistas viajan solo para ver el aeropuerto por dentro' },
};

/** Medallas de broma. `n` es su cuenta. En una línea (34 letras): con seis, la tarjeta de la tele va justa. */
export const MEDALLA: Record<string, (n: number) => string> = {
  maletas: (n) => (n === 1 ? 'Perdió una maleta y le puso nombre' : `Perdió ${n} maletas y ni se inmutó`),
  balde: (n) => (n === 1 ? 'Pulsó un botón por verlo brillar' : `Pulsó ${n} botones por si acaso`),
  madre: (n) => (n === 1 ? 'Le colgó a su madre. Ya hablarán' : `Le colgó a su madre ${n} veces`),
  bano: (n) => (n === 1 ? 'No sabe dónde está el baño' : `Despistó a ${n} señores con prisa`),
  bichos: (n) => (n === 1 ? 'Se hizo amigo de un animal suelto' : `Pastoreo de altura: ${n} animales`),
  callados: (n) => (n === 1 ? 'Se calló un aviso. Por educación' : `Se guardó ${n} avisos como secreto`),
  golpes: (n) => `Dio ${Math.round(n)} golpes al pobre panel`,
  cafes: (n) => (n === 1 ? 'Bautizó el panel con café' : `Derramó ${n} cafés. No bebió ninguno`),
  cantados: (n) => (n === 1 ? 'Cantó un aviso con sentimiento' : `Mejor garganta: ${n} avisos a voces`),
  hechos: (n) => (n === 1 ? 'Arregló una cosa, y bien arreglada' : `Mano de santo: ${n} arreglos`),
  rapido: (n) => `El dedo más rápido: ${(n / 1000).toFixed(1).replace('.', ',')} segundos`,
  ficha: () => 'Vino, vio y fichó',
  planta: () => 'Regó la planta de la torre',
  uniforme: () => 'El uniforme mejor planchado',
  croqueta: () => 'Guardó croquetas para todos',
  reloj: () => 'Miró el reloj con mucha autoridad',
  silla: () => 'Defendió su silla hasta el final',
};

/** Cada frase, una vez hasta que se acaben todas. */
export class Baraja {
  private quedan = new Map<readonly string[], string[]>();
  private r = new Rng(Math.floor(Math.random() * 2 ** 31));
  saca(xs: readonly string[], d: Record<string, string> = {}): string {
    let q = this.quedan.get(xs);
    if (!q?.length) this.quedan.set(xs, (q = this.r.shuffle([...xs])));
    return q.pop()!.replace(/\{(\w)\}/g, (_, k: string) => d[k] ?? '');
  }
}
