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
