/** Todos los juegos, por su identificador. */
import type { GameDef } from './base';
import { BINGO } from './bingo';
import { DAMAS } from './damas';
import { DOMINO } from './domino';
import { OCA } from './oca';
import { PARCHIS } from './parchis';
import { RAYA } from './raya';
import { MENTIROSO } from './mentiroso';
import type { GameId } from './types';

export const REGISTRY: Record<GameId, GameDef<any>> = {
  parchis: PARCHIS,
  oca: OCA,
  damas: DAMAS,
  domino: DOMINO,
  raya: RAYA,
  mentiroso: MENTIROSO,
  bingo: BINGO,
};
