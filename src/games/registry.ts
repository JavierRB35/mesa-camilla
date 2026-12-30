/** Todos los juegos, por su identificador. */
import type { GameDef } from './base';
import { BINGO } from './bingo';
import { DAMAS } from './damas';
import { DOMINO } from './domino';
import { OCA } from './oca';
import { PARCHIS } from './parchis';
import { RAYA } from './raya';
import { MENTIROSO } from './mentiroso';
import { SOPA } from './sopa';
import { POKER } from './poker';
import { ESCOBA } from './escoba';
import { CINQUILLO } from './cinquillo';
import { SIETE } from './siete';
import { BURRO } from './burro';
import { POCHA } from './pocha';
import { AHORCADO } from './ahorcado';
import { CUENTA_GAME, ENTENDEDOR_GAME, OVEJA_GAME, CAMBIO_GAME, INTRUSO_GAME, TINTA_GAME, VEO_GAME } from './todos';
import { TARTA } from './tarta';
import { CIEGAS } from './ciegas';
import { AEROPUERTO } from './aeropuerto';
import { AVENTURA } from './aventura';
import { CHINCHON } from './chinchon';
import { IMPOSTOR } from './impostor';
import { FLOTA } from './flota';
import { TUTE } from './tute';
import { CHINAS } from './chinas';
import { HOTEL } from './hotel';
import type { GameId } from './types';

export const REGISTRY: Record<GameId, GameDef<any>> = {
  parchis: PARCHIS,
  oca: OCA,
  damas: DAMAS,
  domino: DOMINO,
  raya: RAYA,
  mentiroso: MENTIROSO,
  sopa: SOPA,
  partidas: { ...SOPA, id: 'partidas', name: 'Palabras partidas' },
  mercado: { ...SOPA, id: 'mercado', name: 'El mercadillo' },
  diferencias: { ...SOPA, id: 'diferencias', name: 'Las siete diferencias' },
  cuenta: CUENTA_GAME,
  oveja: OVEJA_GAME,
  entendedor: ENTENDEDOR_GAME,
  veo: VEO_GAME,
  tinta: TINTA_GAME,
  intruso: INTRUSO_GAME,
  cambio: CAMBIO_GAME,

  bingo: BINGO,
  poker: POKER,
  escoba: ESCOBA,
  cinquillo: CINQUILLO,
  siete: SIETE,
  burro: BURRO,
  pocha: POCHA,
  ahorcado: AHORCADO,
  tarta: TARTA,
  ciegas: CIEGAS,
  aeropuerto: AEROPUERTO,
  aventura: AVENTURA,
  chinchon: CHINCHON,
  impostor: IMPOSTOR,
  flota: FLOTA,
  tute: TUTE,
  chinas: CHINAS,
  hotel: HOTEL,
};
