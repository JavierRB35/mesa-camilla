/** Instrucciones públicas, compartidas por TV y móvil. No dependen del estado privado. */
import type { GameId } from './types';

export interface GameGuide {
  title: string;
  steps: readonly string[];
}

const GUIDES: Record<GameId, GameGuide> = {
  parchis: { title: 'Parchís', steps: [
    'Objetivo: llevar tus cuatro fichas desde casa hasta la meta.',
    'Tira los dados. Con un 5 puedes sacar ficha; elige una jugada válida y confirma.',
    'Al capturar una ficha rival vuelve a su casa. Los seguros y las barreras protegen o bloquean el paso.',
    'Según las reglas elegidas, hay premios por comer y llegar, y castigo por tres seises.',
  ] },
  oca: { title: 'La Oca', steps: [
    'Objetivo: llegar a la casilla 63 antes que los demás.',
    'Tira los dados y avanza. De oca a oca saltas a la siguiente y vuelves a tirar.',
    'Puentes y dados permiten saltos. Posada, pozo y cárcel pueden hacerte esperar; laberinto y muerte te hacen retroceder.',
    'La llegada puede exigir cuenta exacta con rebote o bastar con alcanzar la meta, según las reglas.',
  ] },
  damas: { title: 'Damas', steps: [
    'Mueve tus peones en diagonal a una casilla libre. Al llegar al extremo contrario coronan.',
    'Para capturar, salta una ficha rival. Si puedes seguir comiendo, continúa la cadena.',
    'Es obligatorio capturar; según las reglas, también elegir la cadena que más come.',
    'Las damas se mueven hacia delante y atrás; el alcance depende de la variante. Ganas si el rival no tiene fichas o jugadas.',
  ] },
  domino: { title: 'Dominó', steps: [
    'Coloca una ficha que coincida con el número de uno de los extremos de la cadena.',
    'Si encaja en ambos extremos, elige dónde ponerla. Si no puedes jugar, roba o pasa según la modalidad.',
    'Gana la mano quien se queda sin fichas. Si se cierra, vence quien tenga menos puntos pendientes.',
    'La puntuación y la meta dependen de las reglas elegidas. Con móvil, tu mano es privada.',
  ] },
  raya: { title: 'Cuatro en raya', steps: [
    'Elige una columna y suelta tu ficha. Con el móvil, toca la columna o desliza sobre el mando y confirma con el botón central.',
    'Alinea cuatro fichas propias en horizontal, vertical o diagonal antes que el rival.',
    'Intenta bloquear las líneas contrarias. Si se llena el tablero sin ganador, hay empate.',
  ] },
  bingo: { title: 'Bingo', steps: [
    'Escucha o lee cada bola y busca su número en tu cartón.',
    'Una fila completa da línea; el cartón completo da bingo. Puede haber premio de dos líneas.',
    'Con mando, las marcas son automáticas o se hacen con OK, según las reglas.',
    'Con móvil, tacha tus números, canta el premio manualmente y pulsa OK en cada bola. La siguiente sale cuando todos confirman.',
    'En móvil gana el primer canto correcto; un canto erróneo puede bloquearte hasta la próxima bola.',
  ] },
  mentiroso: { title: 'El Mentiroso', steps: [
    'Recibes un anuncio: acusa antes de mirar, acepta y mira, o pasa a ciegas.',
    'Si miras, aceptas. Puedes tirar cada dado una vez y dejar de uno a cinco dentro.',
    'Anuncia una jugada superior en voz alta, selecciónala en tu móvil y confirma. Puedes mentir.',
    'Al destapar, si era cierta recibe una letra quien acusó; si era falsa, quien anunció.',
    'Pierde quien completa MENTIROSO. El cubilete es privado.',
  ] },
  partidas: { title: 'Palabras partidas', steps: ['Une dos fragmentos para formar una palabra de la lista.', 'Con mando, pulsa OK. Con móviles, todos a la vez.', 'Cada acierto vale un punto. Gana quien más sume.'] },
  mercado: { title: 'El mercadillo', steps: ['Encuentra los objetos de la lista y toca cada uno.', 'Con mando, pulsa OK. Con móviles, todos a la vez.', 'Cada acierto vale un punto. Gana quien más sume.'] },
  cuenta: { title: 'La cuenta de la vieja', steps: ['Toca dos números que juntos sumen lo que pide la tele.', 'Con mando, por turnos: OK en uno y OK en su pareja. Con móviles, todos a la vez.', 'Cada pareja vale un punto; la de oro, tres. Gana quien más sume.'] },
  oveja: { title: 'Cada oveja con su pareja', steps: ['Busca los dos dibujos iguales y tócalos. Ojo: alguno está suelto y no tiene pareja.', 'Con mando, por turnos: OK en uno y OK en su pareja. Con móviles, todos a la vez.', 'Cada pareja vale un punto; la de oro, tres. Gana quien más sume.'] },
  entendedor: { title: 'A buen entendedor', steps: ['A la izquierda, principios de refranes; a la derecha, finales. Une cada principio con su final.', 'Con mando, por turnos: OK en uno y OK en el otro. Con móviles, todos a la vez.', 'Cada refrán vale un punto; el de oro, tres. Gana quien más sume.'] },
  veo: { title: 'Veo, veo', steps: ['La tele dice una letra: «Veo, veo… con la P».', 'Busca en los estantes las cosas que empiezan por esa letra y tócalas. Con mando, por turnos y una cada vez; con móviles, todos a la vez.', 'Cada cosa vale un punto; la de oro, tres. Gana quien más sume.'] },
  cambio: { title: '¿Qué ha cambiado?', steps: ['Primero se mira la estantería, sin reloj y sin prisa. Cuando todos lo tengan, se pulsa «Ya lo tengo» (con móviles, cada uno en el suyo).', 'La estantería cambia unas pocas cosas: una cambiada por otra, una que ya no está o una que aparece en un hueco.', 'Toca lo que ha cambiado (también los huecos). Con mando, por turnos; con móviles, todos a la vez. Cada cambio vale un punto; el de oro, tres.'] },
  intruso: { title: 'El intruso', steps: ['Cada fila tiene cuatro dibujos y en todas sobra uno: tres van juntos (son frutas, vuelan, dan luz…) y el cuarto no.', 'Toca el que sobra. Al acertar, la tele dice qué tenían en común los otros tres y la fila queda resuelta.', 'Con mando, por turnos; con móviles, todos a la vez. Cada intruso vale un punto; el de oro, tres.'] },
  tinta: { title: 'Al pie de la letra', steps: ['Cada ficha dice un color, pero está escrita con otra tinta. La tele pide una tinta: «Toca la tinta azul».', 'Toca las fichas escritas en esa tinta, digan lo que digan. En la variante de figuras, toca la figura pedida, no la palabra que lleva dentro.', 'Con mando, por turnos; con móviles, todos a la vez. Cada acierto vale un punto; la ficha de oro, tres.'] },
  diferencias: { title: 'Las siete diferencias', steps: ['Compara los dos dibujos. Toca cualquier lado de cada pareja diferente.', 'Con mando, pulsa OK. Con móviles, todos a la vez.', 'Cada acierto vale un punto. Gana quien más sume.'] },
  sopa: { title: 'Sopa de letras', steps: [
    'Encuentra en la cuadrícula las palabras de la lista.',
    'Toca la primera y la última letra o arrastra entre ellas. En el móvil verás las letras marcadas. Toca otra vez la primera para cancelar.',
    'Según la dificultad, hay palabras horizontales, verticales, diagonales y al revés.',
    'Cada letra suma un punto. La palabra con estrella vale el triple. En el campeonato se suman todas las rondas.',
    'Con mando se juega por turnos. Con móvil, todos buscan a la vez.',
  ] },
  poker: { title: 'Póker de dados', steps: [
    'Cada mano, todos tiran por turnos cinco dados. Puedes apartar los que quieras conservar.',
    'Vuelve a tirar los restantes hasta el límite elegido o plántate antes.',
    'De menos a más: pareja, doble pareja, trío, escalera, full, póquer y repóquer.',
    'La mejor jugada gana la mano. Vence quien alcance primero las manos pactadas.',
  ] },
  escoba: { title: 'Escoba', steps: [
    'Elige una carta de tu mano. Si con cartas de la mesa suma 15, te las llevas.',
    'Si no puedes capturar, deja tu carta en la mesa. Si vacías la mesa, haces escoba.',
    'La sota vale 8, el caballo 9 y el rey 10.',
    'Puntúan escobas, más cartas, más oros, siete de oros y, si se pacta, más sietes.',
  ] },
  cinquillo: { title: 'Cinquillo', steps: [
    'Se reparten las cartas. Empieza quien tiene el cinco de oros.',
    'Cada cinco abre su palo. Coloca cartas consecutivas a partir de sus extremos.',
    'Si puedes poner carta, debes hacerlo; si no, pasa.',
    'Gana la ronda quien se queda antes sin cartas, y la partida quien alcanza las rondas pactadas.',
  ] },
  burro: { title: 'El Burro', steps: [
    'Cada uno tiene cuatro cartas en su móvil. Se trata de juntar cuatro iguales: cuatro reyes, cuatro sotas…',
    'A la vez, todos tocan la carta que pasan al de su derecha. Cuando han pasado todos, llegan las nuevas.',
    'Quien junta cuatro iguales pulsa «¡Burro!», y entonces todos a pulsarlo cuanto antes.',
    'El último se lleva una letra de B-U-R-R-O, y pulsar sin tener cuatro iguales también. Quien la completa es el burro.',
  ] },
  pocha: { title: 'La Pocha', steps: [
    'Cada ronda se reparte una carta más (y, si se juega así, luego una menos). Una carta descubierta marca el triunfo.',
    'Antes de jugar, cada uno dice cuántas bazas hará.',
    'Hay que asistir al palo que sale. Gana la baza el triunfo más alto o, si no, la más alta del palo.',
    'Acertar da 10 puntos más 5 por baza; fallar resta 5 por cada baza de diferencia.',
  ] },
  hotel: { title: 'Pensión completa', steps: [
    'Si quieres, haz dos obras en pueblos distintos o un trato. Luego tira dos dados o uno: con uno vas más despacio, pero eliges mejor dónde caes.',
    'Un pueblo libre se compra o sale a subasta. En el de otro tiras un dado: son las noches que pagas, más caras en temporada. En el tuyo, otra obra.',
    'Al pasar por la Salida puedes poner una entrada de tu hotel en una casilla de sucesos: quien caiga allí, después del suceso, duerme en tu hotel.',
    'Con más pueblos de la misma ruta, las noches suben. Cada temporada, uno se pone de moda y cobra el doble, y otro de lujo cobra la mitad.',
    'Si no te llega, el banco te recompra a mitad de precio. Si no te queda nada, te haces inspector. Al acabar las vueltas gana quien sume más.',
  ] },
  siete: { title: 'Siete y media', steps: [
    'Del as al siete, cada carta vale lo que marca; la sota, el caballo y el rey, medio punto.',
    'Cada uno recibe una carta tapada y dice cuántos garbanzos pone, de 1 a 3.',
    'Pide «Otra» para sumar o «Me planto». Quien pasa de siete y media pierde sus garbanzos.',
    'La banca juega la última y gana los empates. Siete y media con dos cartas cobra el doble.',
  ] },
  chinchon: { title: 'Chinchón', steps: [
    'Roba una carta del mazo o del descarte y tira otra.',
    'Agrupa cartas del mismo número o escaleras de tres o más del mismo palo.',
    'Cierra cuando los puntos de cartas sueltas lo permitan. La mesa cuenta las combinaciones.',
    'Superar el límite de puntos elimina, salvo reenganche si se permite. Una escalera de siete es chinchón.',
  ] },
  tarta: { title: 'La tarta del saber', steps: [
    'La ruleta elige el tema y la tele hace una pregunta. Contestáis todos a la vez, cada uno en su móvil y en secreto.',
    'Tenéis 20 segundos y una sola respuesta. Los peques pueden jugar con dos opciones en vez de cuatro.',
    'Con dos aciertos de un tema ganas su porción de la tarta. Fallar no quita nada.',
    'En la partida corta gana quien tenga más porciones. En la completa, quien junte las seis y acierte después una pregunta final.',
  ] },
  ciegas: { title: 'A ciegas', steps: [
    'Cada uno recibe en su móvil un objeto distinto y secreto, y todos lo dibujan a la vez. La pantalla se queda en blanco: nadie ve lo que hace.',
    'La tele enseña los dibujos de uno en uno, trazo a trazo. Los demás dicen en voz alta qué es y el autor pulsa en su móvil el nombre de quien acierta.',
    'Quien acierta suma 3 puntos al principio del dibujo, 2 hacia la mitad y 1 al final. El autor suma lo mismo. Si nadie acierta, nadie puntúa.',
    'En la ronda especial, «El lápiz loco», cada uno dibuja mirando la tele, pero el lápiz va en espejo, girado o con retraso.',
    'Al final votáis el dibujo más desastroso, que suma 1 punto. Gana quien más puntos tenga.',
  ] },
  aventura: { title: 'El robo de los 52 domingos', steps: [
    'Es una historia en ocho capítulos, de unos diez o quince minutos cada uno. Se juega entre todos y se guarda sola: podéis dejarla cuando queráis.',
    'Entre escena y escena hay pruebas: dominó, sopas de letras, cajas de escape y hasta un avión. Cada vez lleva el mando uno.',
    'Con móviles, los datos se reparten. Quien lleva el mando no los ve: contádselos en voz alta.',
    'Si os atascáis, hay tres pistas por prueba. La primera cuesta decir en voz alta que don Anselmo tenía razón. Con «Enséñanoslo», la prueba se resuelve sola.',
    'Todo lo que encontráis va al cuaderno. Y si veis unas cerezas bordadas en una esquina, señaladlas.',
  ] },
  aeropuerto: { title: 'Última llamada', steps: [
    'Jugáis todos contra el caos. Cada uno lleva en su móvil uno o varios puestos: torre, pista, facturación, seguridad, maletas o embarque.',
    'A cada uno le salen avisos que casi siempre arregla otro. Dilo en voz alta: quien tenga ese botón, que lo pulse.',
    'Lo que no se arregla a tiempo gasta la paciencia de los pasajeros. Si llega a cero, se cierra el aeropuerto.',
    'Cada turno trae más prisa y un lío nuevo. Entre turno y turno votáis una mejora. Al final, de una a cinco estrellas y una medalla para cada uno.',
    'Antes de cada turno, los peques pueden pedir «Avisos fáciles» en su móvil: dicen el puesto y el botón tal cual.',
  ] },
  ahorcado: { title: 'Ahorcado', steps: [
    'La tele elige una palabra del tema. Cada uno, en su turno, dice una letra con el mando o con su móvil.',
    'Si está, se descubre y suma un punto por cada vez que sale. Si no, se dibuja una parte de la figura.',
    'Las vocales cuestan un punto. Quien descubre la última letra gana la palabra y 5 puntos más.',
    'Todos a una: jugáis juntos contra la figura y contáis las palabras salvadas.',
  ] },
  impostor: { title: 'El Impostor', steps: [
    'Todos reciben una palabra en privado salvo el impostor, que recibe la categoría.',
    'Por turnos, dad una pista en voz alta sin decir la palabra ni enseñar el móvil.',
    'Tras las pistas, votad en secreto a quien creéis que es el impostor.',
    'El juego resuelve la votación y, cuando corresponda, el intento de adivinar la palabra. Gana quien más puntos suma al acabar.',
  ] },
  flota: { title: 'Hundir la flota', steps: [
    'Coloca tus barcos sin salirte del tablero ni solaparlos; según las reglas, tampoco pueden tocarse.',
    'En tu turno elige una coordenada rival y dispara. La tele dice agua, tocado o hundido.',
    'Si se permite repetir al acertar, vuelve a disparar; de lo contrario, pasa el turno.',
    'Gana quien hunde toda la flota rival. Entre personas, cada flota queda privada en su móvil.',
  ] },
  tute: { title: 'Tute', steps: [
    'Gana la baza el triunfo más alto o, si no hay triunfo, la carta más alta del palo de salida.',
    'Sin mazo debes asistir y ganar si puedes, o fallar con triunfo si no tienes el palo.',
    'Rey y caballo del mismo palo permiten cantar 20 (40 en triunfo); cuatro reyes o cuatro caballos permiten cantar tute.',
    'As: 11; tres: 10; rey: 4; caballo: 3; sota: 2. La última baza vale 10 más. Gana quien más sume.',
  ] },
  chinas: { title: 'Damas chinas', steps: [
    'Cada uno empieza en una punta de la estrella y gana quien llena antes la punta de enfrente.',
    'En tu turno mueves una ficha a un hueco vecino o saltas por encima de una ficha cualquiera.',
    'Los saltos se pueden encadenar en el mismo turno, cambiando de dirección, mientras haya fichas que saltar.',
    'Una ficha que ya ha llegado a su punta de destino no puede volver a salir de ella.',
  ] },
};

const BRISCA: GameGuide = { title: 'Brisca', steps: [
  'Cada jugador tiene tres cartas y puede jugar cualquiera.',
  'Gana el triunfo más alto o, si no lo hay, la carta más alta del palo de salida.',
  'El ganador de la baza roba primero y sale. Puedes cambiar el siete del triunfo mientras quede mazo si las reglas lo permiten.',
  'As: 11; tres: 10; rey: 4; caballo: 3; sota: 2. Gana la mano quien más puntos consiga.',
] };

const HOTEL_LONG: GameGuide = { title: 'Pensión completa, hasta que quede uno', steps: [
  'Si quieres, haz dos obras o un trato. Luego tira dos dados o uno. En el pueblo de otro, un dado dice cuántas noches pagas. En el tuyo, otra obra.',
  'Al pasar por la Salida puedes poner una entrada en una casilla de sucesos: quien caiga allí duerme en tu hotel. Cada temporada, un pueblo cobra el doble.',
  'Al principio nadie cae. En la ronda 13 (la 7 si es rápida) la Salida deja de pagar y las noches suben cada ronda y con cada uno que cae.',
  'Quien no pueda pagar se hace inspector: tira, le pasa algo en el hotel donde cae y sube el precio, lo baja o, si es grave, lo cierra.',
  'Gana quien se queda solo. En el menú podéis terminar antes y contar: gana quien más tenga.',
] };

/** Las mismas partidas con «Capitalismo descarnado», que es lo normal. */
const HOTEL_RAW: GameGuide = { title: 'Pensión completa', steps: [
  'Si quieres, haz dos obras, un trato o subasta un pueblo tuyo: al ver las pujas, decides si vendes. Luego tira dos dados o uno, lo que te convenga.',
  'En el pueblo de otro, un dado dice cuántas noches pagas. En verano la playa cobra el triple que en invierno; el interior, al revés. Cambia cada cinco minutos.',
  'Al pasar por la Salida puedes poner una entrada de tu hotel en una casilla de sucesos: quien caiga allí, después del suceso, duerme en tu hotel.',
  'Con becarios la obra cuesta la mitad, pero puede caerse. Hacienda se lleva el 10 % de lo que declares: si mientes y te toca, pagas el doble.',
  'Si no te llega, el banco te recompra a mitad de precio. Si no te queda nada, te haces inspector. Al acabar las vueltas gana quien sume más.',
] };
const HOTEL_LONG_RAW: GameGuide = { title: HOTEL_LONG.title, steps: [
  'Si quieres, haz dos obras, un trato o subasta un pueblo tuyo. Luego tira. En el pueblo de otro, un dado dice cuántas noches pagas. En el tuyo, otra obra.',
  'Al pasar por la Salida puedes poner una entrada en una casilla de sucesos: quien caiga allí duerme en tu hotel. Si mientes a Hacienda, puedes pagar el doble.',
  HOTEL_LONG.steps[2],
  'Quien no pueda pagar se hace inspector: sube el precio del hotel donde cae, lo baja o, si es grave, lo cierra. Antes, el dueño le puede ofrecer dinero.',
  HOTEL_LONG.steps[4],
] };

const THREE: GameGuide = { title: 'Tres en raya', steps: [
  'Coloca tu ficha en cualquier casilla vacía del tablero.',
  'Alinea tres fichas propias en horizontal, vertical o diagonal antes que el rival.',
  'Si no quedan casillas y nadie ha ganado, hay empate.',
] };

const CIEGAS_LOCO: GameGuide = { title: 'A ciegas: el lápiz loco', steps: [
  'Por turnos, cada uno recibe en su móvil un objeto secreto y lo dibuja mirando la tele. Todos dibujáis las mismas veces.',
  'El lápiz no obedece: va en espejo, boca abajo, de lado o con retraso.',
  'Los demás dicen en voz alta qué es y quien dibuja pulsa en su móvil el nombre de quien acierta. Los dos suman 3 puntos al principio, 2 después y 1 al final.',
  'Al final votáis el dibujo más desastroso, que suma 1 punto. Gana quien más puntos tenga.',
] };

export function gameGuide(id: GameId, variants: Readonly<Record<string, string>> = {}): GameGuide {
  if (id === 'tute' && variants.modo === 'brisca') return BRISCA;
  if (id === 'ciegas' && variants.modo === 'ciegas') return { title: 'A ciegas', steps: GUIDES.ciegas.steps.filter((s) => !s.includes('lápiz loco')) };
  if (id === 'ciegas' && variants.modo === 'loco') return CIEGAS_LOCO;
  if (id === 'hotel') {
    const raw = variants.crudo !== 'no';
    if (variants.partida === 'uno') return raw ? HOTEL_LONG_RAW : HOTEL_LONG;
    return raw ? HOTEL_RAW : GUIDES.hotel;
  }
  if (id === 'raya' && variants.modo === 'tres') return THREE;
  if (id === 'raya' && variants.modo === 'cinco') return { title: 'Cinco en raya', steps: GUIDES.raya.steps.map((s) => s.replace('cuatro fichas', 'cinco fichas')) };
  return GUIDES[id];
}

/** Para la vista móvil, que recibe un identificador de juego del servidor. */
export function hasGameGuide(id: unknown): id is GameId {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(GUIDES, id);
}
