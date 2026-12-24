/** Los rivales del Hotel: cuentas y un poco de azar, en tres niveles (paseo, tertulia y maestro). */
import type { Level } from '../../core/players';
import { act, buildable, buildShare, alive, halfPrice, holds, invested, isOut, night, pending, r10, rulings, soleOf, STAYS, TOWNS, townsOf, SQUARES, WEDDING_MIN, worth, type Act, type HState, type Offer } from './rules';

/** Lo que puede doler la próxima noche: la media de lo que cobran los demás. */
function threat(s: HState, i: number): number {
  const bills = SQUARES.map((q) => (typeof q === 'number' && s.owner[q] >= 0 && !holds(s, q, i) ? night(s, q) : 0));
  return bills.reduce((a, b) => a + b, 0) / SQUARES.length;
}
/** Dinero que conviene no gastar. */
export function reserve(s: HState, i: number, lvl: Level): number {
  if (lvl === 'paseo') return 60;
  const t = threat(s, i);
  return lvl === 'maestro' ? Math.min(500, 60 + t * 4) : Math.min(350, 100 + t * 2);
}
/** ¿Queda poco? Al final cuenta el patrimonio: las parcelas valen lo que cuestan. */
const late = (s: HState): boolean => s.laps > 0 && Math.max(...s.lap) >= s.laps - 1;

/** Lo que vale para uno tener un pueblo: lo invertido y algo más por lo que dará. */
function value(s: HState, t: number): number {
  return invested(s, t) + (late(s) ? 0 : night(s, t) * 0.8);
}

function wantBuild(s: HState, i: number, lvl: Level, rnd: () => number): number | null {
  const keep = reserve(s, i, lvl);
  const can = buildable(s, i).filter((t) => s.cash[i] - buildShare(s, t) >= keep);
  if (!can.length) return null;
  if (lvl === 'paseo') return rnd() < 0.5 ? can[Math.floor(rnd() * can.length)] : null;
  const gain = (t: number) => (night(s, t, s.stars[t] + 1) - night(s, t)) / (s.half[t] >= 0 ? 2 : 1) * SQUARES.filter((q) => q === t).length / buildShare(s, t);
  return can.sort((a, b) => gain(b) - gain(a))[0];
}

/** De vez en cuando, propone comprar un pueblo a otro pagando bien. */
function wantTrade(s: HState, i: number, lvl: Level, rnd: () => number): Offer | null {
  if (lvl === 'paseo' || s.done || s.offered || late(s) || rnd() > 0.12) return null;
  const spare = s.cash[i] - reserve(s, i, lvl);
  const opts: Offer[] = [];
  for (let j = 0; j < s.n; j++) {
    if (j === i || isOut(s, j) || townsOf(s, j).length < 2) continue;
    for (const t of soleOf(s, j)) {
      const k = r10(invested(s, t) * 1.3);
      if (k <= spare) opts.push({ from: i, to: j, give: null, get: t, cash: k });
    }
  }
  return opts.length ? opts[Math.floor(rnd() * opts.length)] : null;
}

export function acceptsTrade(s: HState, i: number, o: Offer, lvl: Level): boolean {
  const gets = (o.give !== null ? value(s, o.give) : 0) + Math.max(0, o.cash);
  const loses = (o.get !== null ? value(s, o.get) : 0) + Math.max(0, -o.cash);
  if (o.cash < 0 && s.cash[i] + o.cash < reserve(s, i, lvl)) return false;
  return gets >= loses * (lvl === 'maestro' ? 1.15 : lvl === 'tertulia' ? 1.05 : 0.95);
}

function bid(s: HState, i: number, lvl: Level, rnd: () => number): number {
  const p = TOWNS[s.town].price;
  const want = lvl === 'maestro' ? p * (0.75 + rnd() * (late(s) ? 0.2 : 0.35)) : lvl === 'tertulia' ? p * (0.5 + rnd() * 0.55) : p * (0.2 + rnd() * 0.8);
  const k = Math.floor(Math.min(want, s.cash[i] - reserve(s, i, lvl) / 2) / 10) * 10;
  return k >= 20 ? k : 0;
}

function busStop(s: HState, i: number, lvl: Level, rnd: () => number): number {
  const all = TOWNS.map((_, t) => t);
  const free = all.filter((t) => s.owner[t] < 0 && s.cash[i] - TOWNS[t].price >= 0);
  if (lvl === 'paseo' && free.length) return free[Math.floor(rnd() * free.length)];
  if (free.length) return free.sort((a, b) => TOWNS[b].price - TOWNS[a].price)[0];
  const mine = all.find((t) => holds(s, t, i));
  return mine ?? all.sort((a, b) => (s.owner[a] < 0 ? 0 : night(s, a)) - (s.owner[b] < 0 ? 0 : night(s, b)))[0];
}

/** La sentencia: suele hacer caso a lo que le ha pasado; el que sabe va contra quien más tiene y perdona al más pobre. */
function ruling(s: HState, lvl: Level, rnd: () => number): Act {
  const can = rulings(s);
  const v = s.visit;
  const good = !!v && !!STAYS[v.stay].good;
  let down = !good;
  if (v && lvl !== 'paseo' && rnd() < (lvl === 'maestro' ? 0.7 : 0.3)) {
    const rank = alive(s).sort((a, b) => worth(s, b) - worth(s, a));
    down = s.owner[v.town] === rank[0];
  }
  return { t: 'rule', what: !down ? 'sube' : can.includes('cierra') && rnd() < 0.7 ? 'cierra' : 'baja' };
}

/** A quién señala: la máquina que sabe, a quien va ganando; las demás, a cualquiera. */
function suspect(s: HState, i: number, lvl: Level, rnd: () => number): number {
  const all = (s.event?.options ?? []).filter((j) => j !== i);
  if (lvl === 'maestro' && rnd() < 0.6) return all.sort((a, b) => worth(s, b) - worth(s, a))[0];
  return all[Math.floor(rnd() * all.length)];
}

/** Qué hace la máquina en el asiento `i`. */
export function decide(s: HState, i: number, lvl: Level, rnd: () => number): Act {
  switch (s.phase) {
    case 'turn': {
      if (!s.done && !isOut(s, i)) {
        const t = wantBuild(s, i, lvl, rnd);
        if (t !== null) return { t: 'build', town: t };
        const o = wantTrade(s, i, lvl, rnd);
        if (o) return { t: 'offer', offer: o };
      }
      return { t: 'roll' };
    }
    case 'buy': {
      const left = s.cash[i] - TOWNS[s.town].price;
      return { t: 'buy', yes: lvl === 'paseo' ? left >= 60 && rnd() < 0.8 : left >= Math.min(60, reserve(s, i, lvl)) };
    }
    case 'auction':
      return { t: 'bid', k: bid(s, i, lvl, rnd) };
    case 'bus':
      return { t: 'bus', town: busStop(s, i, lvl, rnd) };
    case 'trade':
      return { t: 'answer', yes: !!s.offer && acceptsTrade(s, i, s.offer, lvl) };
    case 'partner': {
      const k = halfPrice(s, s.town);
      if (!s.ask) return { t: 'half', yes: s.cash[i] - k >= reserve(s, i, lvl) && rnd() < (lvl === 'paseo' ? 0.4 : 0.7) };
      return { t: 'half', yes: s.cash[i] < reserve(s, i, lvl) * 2 || rnd() < (lvl === 'maestro' ? 0.25 : 0.5) };
    }
    case 'inspect':
      return ruling(s, lvl, rnd);
    case 'prank': {
      const o = s.prank?.options ?? [0];
      return { t: 'prank', prop: o[Math.floor(rnd() * o.length)] };
    }
    case 'event': {
      const ev = s.event;
      if (ev?.kind === 'culpa' || ev?.kind === 'reto') return { t: 'vote', who: suspect(s, i, lvl, rnd) };
      if (ev?.kind === 'puente') {
        const o = ev.options;
        const mine = o.filter((t) => holds(s, t, i));
        if (lvl !== 'paseo' && mine.length && rnd() < 0.7) return { t: 'pick', town: mine[Math.floor(rnd() * mine.length)] };
        const cheap = lvl === 'maestro' ? [...o].sort((a, b) => night(s, a) - night(s, b)).slice(0, 2) : o;
        return { t: 'pick', town: cheap[Math.floor(rnd() * cheap.length)] };
      }
      if (ev?.kind === 'boda') return { t: 'price', k: WEDDING_MIN + (2 + Math.floor(rnd() * (lvl === 'maestro' ? 10 : 18))) * 10 };
      return { t: 'grab' };
    }
    default:
      return { t: 'roll' };
  }
}

/** Una partida entera entre máquinas (para las pruebas). */
export function selfPlay(s: HState, levels: Level[], rnd: () => number, max = 5000): { s: HState; acts: number } {
  let acts = 0;
  while (s.phase !== 'over' && acts < max) {
    const seats = pending(s);
    let done = false;
    for (const i of seats) {
      const r = act(s, i, decide(s, i, levels[i], rnd));
      if (typeof r === 'string') continue;
      s = r;
      acts++;
      done = true;
      break;
    }
    if (!done) throw new Error(`Partida parada en «${s.phase}»`);
  }
  return { s, acts };
}
