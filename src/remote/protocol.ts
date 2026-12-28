/**
 * Contrato entre la tele y los móviles («Cada uno con su móvil»). Lo comparten el centro de la
 * tele (`hub.ts`) y la página del móvil (`movil/`). Todo viaja como JSON por HTTP local.
 */

/** Petición HTTP tal como la entrega el servidor local (plugin nativo o servidor de desarrollo). */
export interface RemoteReq {
  id: string;
  method: string;
  /** Ruta sin consulta: «/v1/view». */
  path: string;
  /** Consulta sin «?»: «after=3». */
  query: string;
  /** Cabecera Authorization completa («Bearer …») o vacía. */
  auth: string;
  body: string;
}

export interface RemoteRes {
  status: number;
  body?: unknown;
}

/** Cómo se presenta un asiento en el móvil: número, color y forma, y el nombre si ya lo tiene. */
export interface SeatInfo {
  seat: number;
  label: string;
  name: string;
  color: string;
  dark: string;
  colorName: string;
  shape: string;
  shapeName: string;
}

export interface JoinReply {
  pending: string;
  digits: string;
  seat: SeatInfo;
}

export interface PhoneView<G = unknown> {
  rev: number;
  seat: SeatInfo;
  /** lobby: esperando a que empiece; game: en juego; closed: la mesa se ha cerrado. */
  phase: 'lobby' | 'game' | 'closed';
  /** true mientras el móvil todavía no ha puesto nombre. */
  askName: boolean;
  /** La tele tiene un menú abierto: no se hacen extracciones ni jugadas. */
  paused: boolean;
  game: G | null;
  /** La partida ha acabado y el móvil espera a la siguiente: se sentará solo. */
  waiting?: boolean;
  /** El juego de este asiento se ve mejor en apaisado (bingo con un cartón). */
  landscape?: boolean;
  /** Sobremesa: la tele prepara este juego y esta vez no estás (asiento quitado o mesa llena). */
  ask?: string;
  /** Sobremesa: la tele ha quitado su asiento o no le cabe; puede pedir sitio otra vez. */
  benched?: boolean;
  /** Sobremesa: juego que prepara la tele. */
  next?: string;
  /** Sobremesa: la tele empezó este juego sin este móvil (sigue en la mesa para el siguiente). */
  missed?: string;
  /** Sobremesa: ya ha dicho «Sí, me siento»; espera a que empiece. */
  sitting?: boolean;
  /** Sobremesa: la tele tiene abierto un juego de conducir; el móvil pasa a esta página, la del volante. */
  volante?: string;
}

/** Orden que manda el móvil. `t` dice qué es; el resto depende del juego. */
export interface Command {
  t: string;
  [k: string]: unknown;
}

export interface CommandEnvelope {
  commandId: string;
  cmd: Command;
}

/** Respuesta a una orden: siempre con un texto corto opcional para el móvil. */
export interface CommandReply {
  ok: boolean;
  msg?: string;
  [k: string]: unknown;
}

// ---------- Bingo ----------

export type BingoStage = 'linea' | 'dos' | 'bingo';

export interface BingoCardView {
  /** Índice del cartón en la partida (para marcar). */
  idx: number;
  nums: number[];
  marked: boolean[];
}

export interface BingoPhoneView {
  game: 'bingo';
  round: number;
  /** Bolas sacadas: identifica la extracción en curso. */
  drawId: number;
  ball: number;
  /** Últimas bolas, de la más reciente a la más antigua (sin la actual). */
  recent: number[];
  drawn: number[];
  stage: BingoStage;
  stages: BingoStage[];
  cards: BingoCardView[];
  /** Este móvil ya ha pulsado OK en esta bola. */
  ready: boolean;
  readyCount: number;
  readyTotal: number;
  /** Este móvil cantó mal y no puede cantar hasta la próxima bola. */
  muted: boolean;
  /** Cantos falsos de este móvil en la partida. */
  ducks: number;
  /** Cuántos números ya salidos le quedan sin tachar (aviso discreto, sin decir cuáles). */
  missed: number;
  /** Premios ya dados: «Línea de Carmen». */
  prizes: { stage: BingoStage; names: string; mine: boolean }[];
  /** wait: aún no ha salido ninguna bola; play; over: fin de partida. */
  phase: 'wait' | 'play' | 'over';
  /** Texto del final («¡Bingo de Luis!»). */
  result: string;
  points: number;
}

// ---------- Dominó ----------

export type DominoPhoneMove = { t: 'play'; tile: number; end: 'L' | 'R' } | { t: 'draw' } | { t: 'pass' };

export interface DominoPhoneView {
  game: 'domino';
  /** Identifica el momento de la mano: una jugada con otro `key` ya no vale. */
  key: string;
  /** play: en juego; hand: mano terminada (espera a la tele); over: fin de partida. */
  phase: 'play' | 'hand' | 'over';
  /** Fichas propias (a·10 + b, con a ≤ b). Solo las de este asiento. */
  hand: number[];
  /** Jugadas posibles ahora mismo; vacío si no es su turno. */
  legal: DominoPhoneMove[];
  myTurn: boolean;
  turnName: string;
  /** Números abiertos a izquierda y derecha; null con la mesa vacía. */
  ends: [number, number] | null;
  /** Fichas de los extremos tal como están en la mesa (izquierda, derecha). */
  endTiles: [[number, number], [number, number]] | null;
  onTable: number;
  pool: number;
  /** Fichas de cada jugador (público) y de quién es el turno. */
  players: { name: string; tiles: number; turn: boolean; me: boolean; color: string; /** Juega en mi pareja (solo por parejas). */ partner?: boolean }[];
  scores: { label: string; points: number; mine: boolean }[];
  meta: number;
  handNo: number;
  /** Resultado de la mano o de la partida. */
  result: string;
  /** Lo último que ha pasado en la mesa («Carmen pone el 3-6»). */
  last: string;
}

// ---------- La Oca ----------

/** Una ficha que se puede mover en la Oca y adónde iría. */
export interface OcaPhoneMove {
  i: number;
  /** Dónde está: «Salida» o «Casilla 14». */
  from: string;
  to: number;
  /** La frase de la tele: «De la 14 a la 21 (Oca).» */
  what: string;
  /** Etiqueta corta de la casilla de llegada («Oca», «Pozo», «Rebota»); vacía si es normal. */
  tag: string;
  bad: boolean;
}

export interface OcaPhoneView {
  game: 'oca';
  key: string;
  phase: 'play' | 'over';
  /** En tu turno: primero se tira (roll) y luego se mueve la ficha (move). */
  stage: 'roll' | 'move';
  /** Jugadas posibles tras tirar; vacío si no es tu turno. */
  moves: OcaPhoneMove[];
  /** Mi color. */
  color: string;
  myTurn: boolean;
  /** Quién tira ahora (nombre de la persona). */
  turnName: string;
  /** Último resultado de los dados en la tele. */
  rolled: number[];
  /** De quién es esa tirada: «tú» o el nombre (vacío si no se sabe). */
  rolledBy?: string;
  dice: number;
  /** Le toca otra vez por caer en una oca: «¡Y tiro porque me toca!». */
  again?: boolean;
  /** Fichas en el tablero: nombre del lado, casilla y si es la mía. */
  sides: { name: string; pos: number; /** Todas sus fichas. */ all: number[]; me: boolean; turn: boolean; color: string; wait: string }[];
  last: string;
  result: string;
}

// ---------- Cuatro en raya (y tres y cinco) ----------

export interface RayaPhoneView {
  game: 'raya';
  key: string;
  phase: 'play' | 'between' | 'over';
  cols: number;
  rows: number;
  need: number;
  /** Con gravedad se elige columna; sin ella (tres en raya), casilla. */
  gravity: boolean;
  /** 0 vacío; k = ficha del lado k − 1 de esta partida. */
  cells: number[];
  /** Cómo se ve cada lado: color, forma y nombre. */
  sides: { name: string; color: string; dark: string; shape: string; me: boolean }[];
  turn: number;
  myTurn: boolean;
  /** Columnas (o casillas) donde se puede jugar ahora; vacío si no es tu turno. */
  legal: number[];
  /** ¿Juego yo esta partida? (en liguilla o rey de la mesa, a veces se mira). */
  playing: boolean;
  line: number[];
  last: string;
  result: string;
  score: string;
}

// ---------- Parchís ----------

export interface ParchisPhoneMove {
  /** Índice dentro de las jugadas posibles (la tele lo comprueba con `key`). */
  i: number;
  /** Ficha que se mueve: de quién y cuál (1 a 4). */
  owner: string;
  color: string;
  piece: number;
  /** Dónde está ahora: «en casa», «a 12 pasos de la salida», «en el pasillo». */
  where: string;
  /** Qué hace: «sale de casa», «cuenta 5». */
  what: string;
  capture: boolean;
  meta: boolean;
}

export interface ParchisPhoneView {
  game: 'parchis';
  key: string;
  phase: 'roll' | 'move' | 'wait' | 'over';
  myTurn: boolean;
  turnName: string;
  rolled: number[];
  dice: number;
  moves: ParchisPhoneMove[];
  /** Cómo va cada uno: fichas en meta y en casa. */
  players: { name: string; color: string; home: number; meta: number; me: boolean; turn: boolean }[];
  last: string;
  result: string;
}

// ---------- Damas ----------

export interface DamasPhoneView {
  game: 'damas';
  key: string;
  phase: 'play' | 'between' | 'over';
  n: number;
  /** Tablero tal cual (1 peón claro, 2 dama clara, −1 y −2 las oscuras). */
  board: number[];
  /** Mi color: 0 claras (abajo), 1 oscuras (el móvil gira el tablero); −1 si esta partida la miro. */
  me: -1 | 0 | 1;
  turn: 0 | 1;
  myTurn: boolean;
  /** Jugadas posibles: desde, camino y fichas que caen. */
  legal: { from: number; path: number[]; caps: number[] }[];
  mustEat: boolean;
  names: [string, string];
  /** Última jugada (para señalarla). */
  lastMove: number[];
  last: string;
  result: string;
  score: string;
}

// ---------- El Mentiroso ----------

export interface MentirosoPhoneView {
  game: 'mentiroso';
  key: string;
  phase: 'open' | 'receive' | 'accepted' | 'reveal' | 'over';
  myTurn: boolean;
  turnName: string;
  /** Cara solo si está a la vista o si este móvil ha mirado (null: tapado para mí). */
  dice: { face: number | null; visible: boolean; rolled: boolean }[];
  claim: { kind: number; a: number; b?: number } | null;
  claimText: string;
  claimerName: string;
  proposal: { text: string; blind: boolean; max: boolean } | null;
  /** Este turno va a ciegas (tras corregir se sigue igual). */
  blind: boolean;
  locked: boolean;
  canRollAll: boolean;
  players: { name: string; color: string; letters: string; me: boolean; turn: boolean }[];
  reveal: { faces: number[]; said: string; found: string; outcome: string; mine: boolean } | null;
  /** En la revelación: este móvil abre la siguiente ronda. */
  opensNext: boolean;
  last: string;
  result: string;
}

// ---------- Sopa de letras ----------

export interface SopaPhoneView {
  game: 'sopa';
  scene?: import('../games/sopa/escenas').Place;
  mode?: 'partidas' | 'mercado' | 'diferencias';
  round?: number;
  cols: number;
  rows: number;
  grid: string[];
  /** Las casillas solo van con las palabras ya encontradas. */
  words: { w: string; cells: number[] | null; color: string | null; name: string; mine: boolean }[];
  players: { name: string; color: string; score: number; found: number; me: boolean }[];
  last: string;
  over: boolean;
  result: string;
}

// ---------- Todos a una (juegos nuevos: La cuenta de la vieja…) ----------

export interface TodosPhoneView {
  game: 'todos';
  kind: 'cuenta' | 'oveja' | 'entendedor' | 'veo' | 'tinta' | 'intruso' | 'cambio';
  round: number;
  rounds: number;
  cols: number;
  rows: number;
  tiles: string[];
  /** Lo que se busca: «Suman 20». */
  goal: string;
  /** Por ficha: quién la encontró (su color) o null si sigue libre. */
  taken: ({ color: string; mine: boolean; gold: boolean; settled?: boolean } | null)[];
  /** ¿Qué ha cambiado?: la estantería que se miró (para el mismo escenario), la fase y quién ya lo tiene. */
  before?: string[];
  phase?: 'mira' | 'busca';
  ready?: boolean;
  readyCount?: number;
  readyNeed?: number;
  left: number;
  players: { name: string; color: string; score: number; me: boolean }[];
  last: string;
  over: boolean;
  result: string;
}

// ---------- Póker de dados ----------

export interface PokerPhoneView {
  game: 'poker';
  key: string;
  phase: 'play' | 'over';
  myTurn: boolean;
  turnName: string;
  /** Los cinco dados de quien tiene el turno (vacío si aún no ha tirado). Todo es público. */
  dice: number[];
  held: boolean[];
  rolls: number;
  maxRolls: number;
  hand: string;
  mano: number;
  target: number;
  players: { name: string; color: string; wins: number; me: boolean; turn: boolean; hand: string }[];
  last: string;
  result: string;
}

// ---------- Escoba ----------

export interface EscobaPhoneView {
  game: 'escoba';
  key: string;
  phase: 'play' | 'round' | 'over';
  myTurn: boolean;
  turnName: string;
  /** Solo la mano de este asiento, con las maneras de sumar 15 de cada carta. */
  hand: { card: number; name: string; takes: { cards: number[]; text: string }[] }[];
  table: { card: number; value: number }[];
  deck: number;
  players: { name: string; color: string; cards: number; me: boolean; turn: boolean; score: number }[];
  target: number;
  last: string;
  result: string;
}

// ---------- Cinquillo ----------

export interface CinquilloPhoneView {
  game: 'cinquillo';
  key: string;
  phase: 'play' | 'round' | 'over';
  myTurn: boolean;
  turnName: string;
  /** Solo la mano de este asiento; `can` marca las que se pueden poner ahora. */
  hand: { card: number; name: string; can: boolean }[];
  /** Por palo, las posiciones extremas puestas (0 = as … 9 = rey), o null si no se ha abierto. */
  rows: ([number, number] | null)[];
  players: { name: string; color: string; cards: number; me: boolean; turn: boolean; wins: number }[];
  target: number;
  last: string;
  result: string;
}

// ---------- El Burro ----------

export interface BurroPhoneView {
  game: 'burro';
  /** «mano.pase»: un toque de un pase viejo ya no vale. */
  key: string;
  phase: 'pass' | 'burro' | 'hand' | 'over';
  /** Solo las cartas de este asiento. */
  cards: number[];
  /** La que acaba de llegar (o null). */
  fresh: number | null;
  /** La que ha elegido para pasar y aún no se ha ido (o null). */
  picked: number | null;
  passed: number;
  players: { name: string; color: string; letters: number; me: boolean; called: number }[];
  letters: number;
  word: string;
  /** Puesto en que ha pulsado «¡Burro!» en esta mano (0: aún no). */
  called: number;
  firstName: string;
  lostName: string;
  lostWhy: '' | 'ultimo' | 'falso';
  lostMe: boolean;
  busy: boolean;
  last: string;
  result: string;
}

// ---------- Ahorcado ----------

export interface AhorcadoPhoneView {
  game: 'ahorcado';
  key: string;
  phase: 'play' | 'round' | 'over';
  mode: 'turnos' | 'juntos';
  myTurn: boolean;
  turnName: string;
  /** La palabra: cada letra descubierta, o null en los huecos. */
  shown: (string | null)[];
  themeName: string;
  used: string[];
  /** Las usadas que sí estaban. */
  hits: string[];
  misses: number;
  maxMiss: number;
  score: number;
  round: number;
  rounds: number;
  last: string;
  result: string;
}

// ---------- La tarta del saber ----------

export interface TartaPhoneView {
  game: 'tarta';
  key: string;
  fase: 'quien' | 'gira' | 'pregunta' | 'solucion' | 'fin';
  /** Con cuántas respuestas juega este móvil (0: aún no lo ha dicho). */
  opciones: number;
  tema: { name: string; color: string; ink: string } | null;
  pregunta: string;
  /** Las respuestas que ve este asiento, con su letra (0–3). Cuál es la buena no viaja hasta la solución. */
  respuestas: { letra: number; texto: string }[];
  /** La letra que ha elegido, o null. */
  mia: number | null;
  /** Solo en la solución: la letra buena. */
  buena: number | null;
  /** Aciertos en cada tema (0, 1 o 2), con el nombre y el color, en el orden de la ruleta. */
  tarta: { name: string; color: string; hits: number }[];
  porciones: number;
  aviso: string;
  listo: boolean;
  result: string;
}

// ---------- La aventura ----------

export interface AventuraPhoneView {
  game: 'aventura';
  key: string;
  /** «Capítulo 3». */
  capitulo: string;
  titulo: string;
  /** La aventura ha terminado: en la tele está el diploma. */
  fin: boolean;
  /** Este móvil lleva el mando, y si no, quién. */
  lleva: boolean;
  quien: string;
  jugando: boolean;
  /** Puede mover la tele ahora mismo: en las escenas, cualquiera. */
  mando: boolean;
  globo: { q: string; x: string } | null;
  pide: string;
  /** La parte de los datos que le ha tocado a este asiento. */
  datos: string[];
  aviso: string | null;
  /** Signos del alfabeto que tiene este móvil. */
  letras: string;
  /** En esta prueba hay datos repartidos entre los móviles. */
  reparto: boolean;
  /** Páginas del cuaderno: claves de `cuaderno.ts`. */
  cuaderno: string[];
  pistas: string[];
}

// ---------- A ciegas ----------

export interface CiegasPhoneView {
  game: 'ciegas';
  key: string;
  fase: 'prep' | 'dibuja' | 'ensena' | 'solucion' | 'turno' | 'loco' | 'galeria' | 'premio' | 'fin';
  /** «Ronda 1 de 3» o «Ronda especial». */
  ronda: string;
  especial: boolean;
  /** Lo que le toca dibujar a este móvil. El de otro no viaja hasta que se ve en la tele. */
  objeto: string | null;
  /** En la solución: «Era una vaca.». */
  era: string;
  /** De quién es el dibujo de la tele. */
  autor: string;
  soyAutor: boolean;
  /** Qué hace el lápiz loco. */
  truco: string;
  listo: boolean;
  /** Aún puede pedir otro objeto (si no ha dibujado nada). */
  cambiar: boolean;
  /** Trazos suyos que ya tiene la tele: el siguiente lleva este número. */
  trazos: number;
  /** Se acabó el tiempo: se mandan los últimos trazos y no se dibuja más. */
  cerrando: boolean;
  /** Segundos que quedaban al mandar esta vista. */
  restan: number;
  /** En la solución: asientos que han acertado y lo que gana este. */
  acertantes: number[];
  gana: number;
  rivales: { seat: number; name: string; color: string }[];
  /** La galería: los cuadros que puede votar, con el número que llevan en la tele. */
  cuadros: { i: number; num: number; que: string }[];
  voto: number | null;
  puntos: number;
  final: string;
}

// ---------- Última llamada ----------

export interface AeropuertoPhoneView {
  game: 'aeropuerto';
  key: string;
  fase: 'prep' | 'turno' | 'mejora' | 'balance' | 'fin';
  turno: number;
  turnos: number;
  /** Milisegundos que quedaban de turno al mandar esta vista. */
  restan: number;
  /** Cara de los pasajeros, de 0 (contentos) a 3 (furiosos). */
  humor: number;
  lio: string;
  lioNombre: string;
  lioQue: string;
  /** Los puestos que lleva. */
  puestos: string[];
  listo: boolean;
  /** Tiene puestos los avisos fáciles. */
  peque: boolean;
  /** Lo que tiene que decir en voz alta. */
  aviso: { id: number; txt: string; queda: number; total: number } | null;
  /** Sus botones. `atasco`: milisegundos que le faltan para volver a funcionar. */
  panel: { id: string; nombre: string; puesto: string; dib: string; tipo: 'toca' | 'elige' | 'machaca' | 'manten'; ops: string[]; golpes: number; atasco: number }[];
  /** Algo que le tapa los botones hasta que conteste. */
  apuro: { id: string; titulo: string; que: string; ops: string[]; dib: string; n: number; oyendo: boolean } | null;
  /** Todos tienen que apretar a la vez. */
  grupo: { titulo: string; que: string; boton: string; dib: string; mio: boolean; faltan: string[] } | null;
  mejoras: { nombre: string; que: string; dib: string }[];
  voto: number | null;
  estrellas: number;
  medalla: string;
  lema: string;
}

// ---------- La Pocha ----------

export interface PochaPhoneView {
  game: 'pocha';
  key: string;
  phase: 'bid' | 'play' | 'round' | 'over';
  myTurn: boolean;
  turnName: string;
  /** Le toca decir cuántas bazas hará (de 0 a `cards`), sin poder decir `forbid`. */
  needBid: boolean;
  forbid: number | null;
  cards: number;
  round: number;
  rounds: number;
  hand: number[];
  legal: number[];
  trick: { card: number; name: string }[];
  trumpCard: number;
  trumpName: string;
  mount: boolean;
  players: { name: string; color: string; bid: number | null; won: number; score: number; me: boolean; turn: boolean }[];
  myBid: number | null;
  myWon: number;
  score: number;
  delta: number | null;
  last: string;
  result: string;
}

// ---------- Siete y media ----------

export interface SietePhoneView {
  game: 'siete';
  key: string;
  phase: 'play' | 'bank' | 'hand' | 'over';
  myTurn: boolean;
  /** Le toca decir cuántos garbanzos pone (de 1 a maxBet). */
  needBet: boolean;
  maxBet: number;
  isBank: boolean;
  turnName: string;
  /** Solo las cartas de este asiento: la primera es la tapada. */
  cards: number[];
  /** Puntos propios, en medios (siete y media = 15). */
  points: number;
  status: 'out' | 'wait' | 'play' | 'stand' | 'bust';
  bet: number;
  chips: number;
  /** Lo ganado o perdido en la mano que acaba de terminar. */
  delta: number;
  bankName: string;
  hand: number;
  hands: number;
  players: { name: string; color: string; chips: number; bet: number; me: boolean; turn: boolean; bank: boolean }[];
  last: string;
  result: string;
}

// ---------- Pensión completa (hoteles) ----------

export interface HotelTownInfo {
  /** Lo que cuesta la parcela. */
  price: number;
  t: number;
  name: string;
  /** Playa o interior. */
  kind: 'p' | 'i';
  /** «Sencillo», «Con encanto» o «De lujo»; vacío en partidas de antes. */
  rank: string;
  /** De moda («sube», cobra el doble), en desgracia («baja», la mitad) o nada. */
  trend: string;
  stars: number;
  /** Lo que cuesta dormir hoy. */
  night: number;
  /** Nombre y color del dueño; vacío si está en venta. */
  owner: string;
  color: string;
  /** Ruta a la que pertenece (vacío si se juega sin rutas) y lo que sube ahora sus noches, en tanto por ciento. */
  route: string;
  bonus: number;
}
export interface HotelMine extends HotelTownInfo {
  /** Lo que me cuesta la siguiente estrella; 0 si no se puede hacer ahora. */
  build: number;
  /** Con becarios (la mitad, con riesgo); 0 si no se puede. */
  cheap: number;
  /** Precio más bajo para sacarlo ahora a subasta; 0 si no se puede. */
  sale: number;
  /** Lo que valen la parcela y sus estrellas. */
  value: number;
  /** Lo que cobrará por noche con esa estrella. */
  next: number;
  /** A medias con otro jugador. */
  half: boolean;
  /** Entradas que tiene puestas. */
  doors: number;
  /** Lo que cuesta el sobre al concejal por una estrella; 0 si no se puede. */
  grease: number;
  /** Está de aval en un préstamo. */
  pawn: boolean;
}
export type HotelAsk = 'turn' | 'buy' | 'home' | 'auction' | 'bus' | 'trade' | 'partner' | 'owner' | 'maleta' | 'puente' | 'boda' | 'culpa' | 'reto' | 'inspect' | 'prank' | 'hacienda' | 'bribe' | 'nights' | 'sell' | 'door' | 'aeropuerto' | 'testaferro' | 'costas' | 'credit' | 'terms' | 'short';

export interface HotelPhoneView {
  game: 'hotel';
  key: string;
  /** Lo que la tele espera de este móvil; vacío si no le toca. */
  ask: HotelAsk | '';
  /** Ya ha entregado su sobre y espera a los demás. */
  sent: boolean;
  over: boolean;
  /** Lo que pasa ahora, para quien espera. */
  title: string;
  cash: number;
  worth: number;
  /** Vueltas dadas y vueltas de la partida. */
  lap: number;
  /** 0 en la partida larga, hasta que quede uno. */
  laps: number;
  round: number;
  /** Recta final de la larga: por cuánto van las noches («1,5»); vacío si no ha empezado. */
  finale: string;
  /** Se arruinó: ahora es inspector. */
  out: boolean;
  /** Lo último que le ha pasado a este jugador («Has cobrado 180 de Mar…»); vacío si nada. */
  news: string;
  /** Votaciones: a quién se puede elegir. */
  people: { seat: number; name: string; color: string }[];
  /** La acusación o el reto que se vota; en la broma, quién duerme. */
  question: string;
  /** Broma de la siesta: lo que se le puede poner en el coche (número de `PROP_ART`). */
  props: number[];
  /** Inspector: qué le ha pasado, dónde y lo que puede decidir. `art`: nombre de la viñeta. */
  visit: { town: string; owner: string; text: string; art: string; night: number; up: number; down: number; close: boolean; by: string; bite: number } | null;
  /** Mordida: lo que se le puede ofrecer al inspector (`visit.by`). */
  bribes: number[];
  /** Subasta del pueblo de otro: quién vende y desde cuánto; null si vende el banco. */
  lot: { from: string; min: number } | null;
  /** Para sacar un pueblo a subasta: lo más que puede pagar otro. */
  purse: number;
  /** «Verano», «Invierno caluroso»…; `beach`: la temporada alta es de la playa (si no, del interior); `soon`: queda poco para que cambie. */
  season: string;
  beach: boolean;
  soon: boolean;
  mine: HotelMine[];
  /** Se juega con corrupción inmobiliaria. */
  dirty: boolean;
  /** Soplo secreto de esta temporada: qué se dice que harán y dónde. `can`: puede comprarlo ahora; `gone`: ya tiene dueño. */
  tip: { town: string; price: number; plan: string; can: boolean; gone: boolean } | null;
  /** Lo que puede pedir prestado ahora: al banco, a quién más, cuánto y con qué aval; null si no puede. `due`: la cuenta que no le llega a pagar. */
  loan: { bank: boolean; people: { seat: number; name: string; color: string; cash: number }[]; ks: number[]; /** El banco ya no le fía. */ bad: boolean; pawns: { t: number; name: string; stars: number; value: number }[]; due: number } | null;
  /** El préstamo del que se habla: quién se lo pide (o se lo da, si ya hay interés). */
  plea: { who: string; k: number; town: string; stars: number; value: number; pct: number } | null;
  /** Lo que le falta por devolver, y a quién (vacío: al banco). */
  debt: { to: string; each: number; left: number; town: string } | null;
  /** Subasta de un aval perdido: de quién era. */
  seized: string;
  /** Le queda la tarjeta opaca y puede pagar con ella esta estancia. */
  card: boolean;
  /** Aeropuerto: lo que se ha quedado este jugador; 0 si no ha sido él. */
  pot: number;
  /** El cuñado o la Ley de Costas: de qué pueblo y cuánto se ahorra o cuesta el sobre. */
  plot: { town: string; k: number; stars: number } | null;
  canOffer: boolean;
  /** En tu turno: se puede tirar con un dado o con dos, y los pueblos que hay delante (a `n` casillas). */
  choice: boolean;
  ahead: { n: number; name: string; what: string; color: string; bad: boolean }[];
  /** Lo que le hace a tu ruta el pueblo del que se habla; vacío si nada. */
  note: string;
  rivals: { seat: number; name: string; color: string; cash: number; towns: { t: number; name: string; stars: number; value: number }[] }[];
  /** Pueblos propios que entran en un trato (los que no están a medias). */
  deal: { t: number; name: string; stars: number; value: number }[];
  /** Pueblo del que se habla (comprar, subasta, sociedad) y su precio. */
  town: (HotelTownInfo & { price: number; cheap: number }) | null;
  options: HotelTownInfo[];
  /** Lo que está explicando el narrador, si va por quien lleva este móvil; `ok`: ya ha contestado. */
  lesson: { title: string; text: string; ok: boolean } | null;
  /** Al pasar por la Salida: entradas que puede poner. `where`: entre qué pueblos está la casilla; `k`: lo que cuesta; `night`: lo que cobrará por noche. */
  doors: { at: number; town: number; name: string; place: string; where: string; k: number; night: number }[];
  offer: { from: string; give: string; get: string; cash: number } | null;
  /** Precio más bajo y más alto en la boda. */
  range: [number, number];
  /** Lo que se juega en el suceso: pesetas de la maleta o por señalar, y noches del puente. */
  stake: number;
  /** La mejor puja por tu pueblo, a falta de que digas si lo vendes. */
  best: { from: string; k: number } | null;
  last: string;
  result: string;
}

// ---------- Chinchón ----------

export interface ChinchonPhoneView {
  game: 'chinchon';
  key: string;
  phase: 'draw' | 'discard' | 'round' | 'over';
  myTurn: boolean;
  turnName: string;
  out: boolean;
  /** Solo la mano de este asiento, ya ordenada: jugadas y, al final, lo suelto. */
  groups: number[][];
  loose: number;
  /** Al tirar: qué quedaría suelto con cada carta y si se puede cerrar. */
  options: { card: number; name: string; left: number; close: boolean }[];
  top: number | null;
  topName: string;
  /** La que acaba de coger del descarte (no conviene tirarla otra vez). */
  took: number | null;
  deck: number;
  limit: number;
  players: { name: string; color: string; me: boolean; turn: boolean; score: number; out: boolean }[];
  last: string;
  result: string;
}

// ---------- El Impostor ----------

export interface ImpostorPhoneView {
  game: 'impostor';
  key: string;
  phase: 'see' | 'clues' | 'vote' | 'guess' | 'reveal' | 'over';
  round: number;
  rounds: number;
  cat: string;
  /** La palabra: nunca llega al impostor hasta el final. */
  word: string | null;
  impostor: boolean;
  seen: boolean;
  speakerName: string;
  mySpeak: boolean;
  myVote: number | null;
  busy: boolean;
  players: { seat: number; name: string; color: string; me: boolean; speaking: boolean; score: number }[];
  /** Solo para el impostor pillado: seis palabras para adivinar. */
  options: { word: number; name: string }[];
  impostorName: string;
  result: { caught: boolean; guessed: boolean; accusedName: string; gained: number; votes: number } | null;
  last: string;
  final: string;
}

// ---------- Hundir la flota ----------

export interface FlotaPhoneView {
  game: 'flota';
  key: string;
  phase: 'place' | 'play' | 'over';
  myTurn: boolean;
  turnName: string;
  rivalName: string;
  ready: boolean;
  rivalReady: boolean;
  touch: boolean;
  myShips: number[][];
  /** Disparos del otro sobre mi flota, y los míos sobre la suya: [casilla, resultado]. */
  received: [number, 'agua' | 'tocado' | 'hundido'][];
  fired: [number, 'agua' | 'tocado' | 'hundido'][];
  /** La flota del otro, solo al final. */
  rivalShips: number[][];
  leftMe: number[];
  leftRival: number[];
  last: string;
  result: string;
}

// ---------- Tute y Brisca ----------

export interface TutePhoneView {
  game: 'tute';
  key: string;
  mode: 'tute' | 'brisca';
  phase: 'play' | 'round' | 'over';
  myTurn: boolean;
  turnName: string;
  hand: number[];
  legal: number[];
  trick: { card: number; name: string }[];
  trump: number;
  trumpName: string;
  trumpCard: number | null;
  deck: number;
  strict: boolean;
  sing: { suit: number; label: string }[];
  tute: boolean;
  swap: boolean;
  players: { name: string; color: string; me: boolean; turn: boolean; mate: boolean }[];
  score: string;
  last: string;
  result: string;
}

// ---------- Damas chinas ----------

export interface ChinasPhoneView {
  game: 'chinas';
  key: string;
  phase: 'play' | 'over';
  /** Asiento que ocupa cada uno de los 121 agujeros, o −1. */
  board: number[];
  /** Punta de salida de cada asiento (0 arriba, en el sentido del reloj). */
  homes: number[];
  colors: string[];
  me: number;
  target: number;
  myTurn: boolean;
  turnName: string;
  legal: { from: number; to: number; path: number[] }[];
  lastMove: number[];
  last: string;
  result: string;
  score: string;
}
