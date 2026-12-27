/** Los rivales del Hotel: cuentas y un poco de azar, en tres niveles (paseo, tertulia y maestro). */
import type { Level } from '../../core/players';
import { act, alive, backs, bankLends, bankPrice, bill, canOwe, BANK_RATE, lenders, LOANS, pledged, quota, rescues, night, type Bank, bribes, buildable, buildShare, canBuild, canCard, canScoop, coastBribe, greasable, cheapShare, doorsFor, doorShare, doorsOf, hostOf, tens, topPurse, sellable, upkeep, finale, halfPrice, holds, invested, isOut, LAP_ROUNDS, MAX_STARS, pending, PER_STAR, r10, ROUTES, routeOf, rulings, SALARY, scale, soleOf, STAYS, TOWNS, townsOf, SQUARES, usual, WEDDING_MIN, worth, type Act, type HState, type Offer } from './rules';

/** Lo que puede doler la próxima noche: la media de lo que cobran los demás. */
function threat(s: HState, i: number): number {
  const bills = SQUARES.map((_, at) => {
    const t = hostOf(s, at);
    return t >= 0 && s.owner[t] >= 0 && !holds(s, t, i) ? bill(s, t) : 0;
  });
  return bills.reduce((a, b) => a + b, 0) / SQUARES.length;
}
/** Dinero que conviene no gastar. */
export function reserve(s: HState, i: number, lvl: Level): number {
  if (lvl === 'paseo') return 60;
  const t = threat(s, i);
  return lvl === 'maestro' ? Math.min(500 * scale(s), 60 + t * 4) : Math.min(350 * scale(s), 100 + t * 2);
}
/** ¿Queda poco? Al final cuenta el patrimonio: las parcelas valen lo que cuestan. */
const late = (s: HState): boolean => s.laps > 0 && Math.max(...s.lap) >= s.laps - 1;

/** Lo que vale para uno tener un pueblo: lo invertido y algo más por lo que dará. */
function value(s: HState, t: number): number {
  return invested(s, t) + (late(s) ? 0 : usual(s, t) * 0.8);
}

/** Con becarios solo cuando no llega para una cuadrilla como es debido (a paseo, cuando le da por ahí). */
const thrifty = (s: HState, i: number, t: number, keep: number, lvl: Level, rnd: () => number): boolean => canBuild(s, i, t, true) && (s.cash[i] - buildShare(s, t) < keep || !canBuild(s, i, t) || (lvl === 'paseo' && rnd() < 0.3));

function wantBuild(s: HState, i: number, lvl: Level, rnd: () => number): Act | null {
  const keep = reserve(s, i, lvl);
  const can = buildable(s, i).filter((t) => s.cash[i] - (s.raw ? cheapShare(s, t) : buildShare(s, t)) >= keep);
  if (!can.length) return null;
  const go = (t: number): Act => ({ t: 'build', town: t, ...(thrifty(s, i, t, keep, lvl, rnd) ? { cheap: true } : {}) });
  if (lvl === 'paseo') return rnd() < 0.5 ? go(can[Math.floor(rnd() * can.length)]) : null;
  const mean = s.vogue ? (alive(s).length - 1) / SQUARES.length : 1;
  const gain = (t: number) => (((usual(s, t, s.stars[t] + 1) - usual(s, t)) * spots(s, t) * mean) / (s.half[t] >= 0 ? 2 : 1) - upkeepFor(s, t)) / buildShare(s, t);
  const best = can.sort((a, b) => gain(b) - gain(a))[0];
  // Acabar un hotel de lujo cuesta mantenimiento: si no va a caer nadie, no compensa.
  return gain(best) > 0 ? go(best) : null;
}

/** Lo que costará en cada ronda mantener el hotel de lujo que se acaba con la siguiente estrella (una vuelta son unas cinco rondas). */
function upkeepFor(s: HState, t: number): number {
  if (!s.vogue || TOWNS[t].rank < 2 || s.stars[t] + 1 < MAX_STARS) return 0;
  return upkeep({ ...s, stars: s.stars.map((k, x) => (x === t ? MAX_STARS : 0)) }, s.owner[t]) / LAP_ROUNDS;
}

/** Lo que sale ganando (o perdiendo) si para en una casilla, a ojo. */
function landing(s: HState, i: number, q: number): number {
  const cell = q % SQUARES.length;
  const at = SQUARES[cell];
  const host = typeof at === 'number' ? -1 : hostOf(s, cell);
  const door = host >= 0 && s.owner[host] >= 0 && !holds(s, host, i) ? -Math.min(bill(s, host), s.cash[i] + 400 * scale(s)) : 0;
  if (typeof at !== 'number') return door + (at === 'I' ? -PER_STAR * scale(s) * townsOf(s, i).reduce((a, t) => a + s.stars[t], 0) : { S: 0, P: 15, E: 10, F: 50, B: 70, L: 100, Z: 0 }[at] * scale(s));
  if (holds(s, at, i)) return s.stars[at] < MAX_STARS ? 40 : 10;
  if (s.owner[at] >= 0) return -Math.min(bill(s, at), s.cash[i] + 400 * scale(s));
  // Libre: mejor si completa ruta.
  return s.cash[i] >= TOWNS[at].price ? 0.3 * TOWNS[at].price + 60 * mates(s, i, at) : 0;
}
/** Pueblos de la misma ruta que ya tiene. */
const mates = (s: HState, i: number, t: number): number => (s.plus ? ROUTES[routeOf[t]].towns.filter((x) => x !== t && holds(s, x, i)).length : 0);
/** Lo que espera ganar tirando uno o dos dados: dos corren más hacia la Salida; con uno se esquiva o se busca un pueblo. */
export function outlook(s: HState, i: number, n: 1 | 2): number {
  const sum = Array.from({ length: n === 1 ? 6 : 11 }, (_, k) => (n === 1 ? [k + 1, 1 / 6] : [k + 2, (6 - Math.abs(k - 5)) / 36]));
  const step = finale(s) ? 0 : (SALARY * scale(s)) / SQUARES.length;
  return sum.reduce((a, [d, p]) => a + p * (landing(s, i, s.pos[i] + d) + d * step), 0);
}
function dice(s: HState, i: number, lvl: Level, rnd: () => number): Act {
  if (!s.plus || isOut(s, i)) return { t: 'roll' };
  if (lvl === 'paseo') return { t: 'roll', n: rnd() < 0.2 ? 1 : 2 };
  const edge = outlook(s, i, 1) - outlook(s, i, 2);
  return { t: 'roll', n: edge > (lvl === 'maestro' ? 0 : 25) ? 1 : 2 };
}

/** Lo que espera cobrar en cada ronda con todo lo suyo, si el pueblo `t` fuera de `who`: cada rival para en una casilla de las 36. */
function income(s: HState, i: number, t: number, who: number): number {
  const was = s.owner[t];
  s.owner[t] = who;
  const k = townsOf(s, i).reduce((a, x) => a + (spots(s, x) * usual(s, x)) / (s.half[x] >= 0 ? 2 : 1), 0);
  s.owner[t] = was;
  return (k * (alive(s).length - 1)) / SQUARES.length;
}
const SPOTS = TOWNS.map((_, t) => SQUARES.filter((q) => q === t).length);
/** Casillas en las que cobra un pueblo: las suyas y sus entradas. */
const spots = (s: HState, t: number): number => SPOTS[t] + doorsOf(s, t).length;
/** Rondas que quedan, a ojo. */
const left = (s: HState): number => Math.max(1, (s.laps ? s.laps * LAP_ROUNDS : (s.rise ?? 13) + 6) - s.round);
/** Lo que vale un pueblo para `i`: lo invertido y lo que cobrará de aquí al final, con lo que gana su ruta. */
export function worthTo(s: HState, i: number, t: number): number {
  if (!s.plus) return value(s, t);
  const gain = income(s, i, t, i) - income(s, i, t, i === 0 ? 1 : 0);
  return invested(s, t) + gain * left(s);
}
const EDGE: Record<Level, number> = { paseo: 0.95, tertulia: 1.05, maestro: 1.15 };

/** La entrada que más rinde de aquí al final, si sale a cuenta y no lo deja seco. */
function wantDoor(s: HState, i: number, lvl: Level, rnd: () => number): Act {
  const none: Act = { t: 'door', at: -1, town: -1 };
  const keep = reserve(s, i, lvl) * 0.7;
  const can = doorsFor(s, i).filter(({ town }) => s.cash[i] - doorShare(s, town) >= keep);
  if (!can.length) return none;
  if (lvl === 'paseo') return rnd() < 0.6 ? { t: 'door', ...can[Math.floor(rnd() * can.length)] } : none;
  // Lo que cuesta cuenta luego como patrimonio: basta con que lo cobrado lo haga valer la pena.
  const gain = (t: number) => ((usual(s, t) * left(s) * (alive(s).length - 1)) / SQUARES.length) / (s.half[t] >= 0 ? 2 : 1);
  const best = can.sort((a, b) => gain(b.town) - gain(a.town) || a.at - b.at)[0];
  return gain(best.town) > doorShare(s, best.town) * 0.4 ? { t: 'door', ...best } : none;
}

/** Cuántas veces lo que puede doler una tirada quiere llevar encima. */
const CUSHION = 8;
/** El aval que menos le duele perder. */
const pawn = (s: HState, i: number, k = 0): number => backs(s, i, k).sort((a, b) => invested(s, a) - invested(s, b))[0];
/** Pide dinero cuando una buena obra lo dejaría temblando: al banco o, si hay alguien con dinero de sobra, a él. */
function wantLoan(s: HState, i: number, lvl: Level, rnd: () => number): Act | null {
  if (!canOwe(s, i) || rnd() > { paseo: 0.05, tertulia: 0.35, maestro: 0.5 }[lvl]) return null;
  const keep = reserve(s, i, lvl);
  const cost = (t: number) => buildShare(s, t);
  const works = townsOf(s, i).filter((t) => s.stars[t] < MAX_STARS && s.half[t] < 0 && s.works !== t);
  const gain = (t: number) => (usual(s, t, s.stars[t] + 1) - usual(s, t)) * spots(s, t);
  const best = works.sort((a, b) => gain(b) - gain(a))[0];
  // También como colchón: con poco dinero y muchos hoteles caros por ahí, la próxima cuenta le haría malvender.
  const short = best !== undefined && s.cash[i] - cost(best) < keep;
  if (lvl !== 'paseo' && !short && s.cash[i] >= threat(s, i) * CUSHION) return null;
  const k = LOANS.find((x) => s.cash[i] + x - (short && best !== undefined ? cost(best) : 0) >= keep) ?? LOANS[LOANS.length - 1];
  const b = s.bank as Bank;
  const rich = lenders(s, i, k).filter((j) => s.cash[j] >= k * 2 && !b.snubs.some(([f, t, r]) => f === i && t === j && s.round - r < 5));
  if (!b.asked && rich.length && (b.bad[i] || rnd() < 0.5)) return { t: 'borrow', from: rich[Math.floor(rnd() * rich.length)], k, town: pawn(s, i) };
  // Si ningún aval da para tanto, algo menos.
  const less = [...LOANS].reverse().find((x) => x <= k && bankLends(s, i, x));
  return less ? { t: 'borrow', from: -1, k: less, town: pawn(s, i, less) } : null;
}
/** Con qué interés presta: por debajo del banco, para que no se vaya a él; si el banco ya no le fía, aprieta. */
function usury(s: HState, i: number, lvl: Level, rnd: () => number): number {
  const p = s.bank?.plea;
  if (!p || s.cash[i] - p.k < reserve(s, i, lvl)) return 0;
  if (lvl === 'paseo') return rnd() < 0.3 ? 0 : 10 + Math.floor(rnd() * 5) * 10;
  // A quien va ganando no se le echa una mano.
  if (lvl === 'maestro' && Math.max(...alive(s).map((j) => worth(s, j))) === worth(s, p.from)) return 0;
  return s.bank?.bad[p.from] ? 50 + Math.floor(rnd() * 6) * 10 : 20;
}
/** ¿Firma? Más de lo que cobra el banco, solo si el banco no le fía. */
function signs(s: HState, i: number, lvl: Level, rnd: () => number): boolean {
  const pct = s.bank?.plea?.pct ?? 100;
  if (lvl === 'paseo') return rnd() < 0.7;
  return pct <= (bankLends(s, i) ? 20 : 70);
}
/** No le llega para la cuenta: el banco le presta lo justo; malvender sale peor. */
function rescue(s: HState, i: number, lvl: Level, rnd: () => number): Act {
  const due = night(s, s.town) * (s.bank?.short?.nights ?? 1);
  const can = rescues(s, i, due);
  // Que quede algo para el primer plazo.
  const k = can.find((x) => s.cash[i] + x - due >= quota(x, BANK_RATE)) ?? can[can.length - 1] ?? 0;
  return { t: 'rescue', k: lvl === 'paseo' && rnd() < 0.3 ? 0 : k, town: k ? pawn(s, i, k) : -1 };
}

/** De vez en cuando propone un trato: comprar un pueblo o cambiarlo por otro que al rival le haga ruta. */
function wantTrade(s: HState, i: number, lvl: Level, rnd: () => number): Offer | null {
  if (lvl === 'paseo' || s.done || s.offered || rnd() > (s.plus ? 0.5 : 0.12) || (s.plus ? left(s) < 3 : late(s))) return null;
  const spare = s.cash[i] - reserve(s, i, lvl);
  const opts: Offer[] = [];
  if (!s.plus) {
    for (let j = 0; j < s.n; j++) {
      if (j === i || isOut(s, j) || townsOf(s, j).length < 2) continue;
      for (const t of soleOf(s, j)) {
        const k = r10(invested(s, t) * 1.3);
        if (k <= spare) opts.push({ from: i, to: j, give: null, get: t, cash: k });
      }
    }
    return opts.length ? opts[Math.floor(rnd() * opts.length)] : null;
  }
  let best: Offer | null = null;
  let top = 20;
  for (let j = 0; j < s.n; j++) {
    if (j === i || isOut(s, j)) continue;
    for (const get of soleOf(s, j)) {
      if (pledged(s, get)) continue;
      // Solo pide lo que le hace ruta, y no insiste con lo que le acaban de negar.
      if (!mates(s, i, get) || s.refused?.some(([a, t, r]) => a === i && t === get && s.round - r < 4)) continue;
      for (const give of [null, ...soleOf(s, i).filter((t) => routeOf[t] !== routeOf[get] && !pledged(s, t))]) {
        const lose = worthTo(s, j, get) * 1.18;
        const cash = Math.ceil((lose - (give === null ? 0 : worthTo(s, j, give))) / 10) * 10;
        if (cash > spare || -cash > s.cash[j] - 100) continue;
        const gain = worthTo(s, i, get) - (give === null ? 0 : worthTo(s, i, give)) - cash;
        if (gain > top) {
          top = gain;
          best = { from: i, to: j, give, get, cash };
        }
      }
    }
  }
  return best;
}

export function acceptsTrade(s: HState, i: number, o: Offer, lvl: Level): boolean {
  const gets = (o.give !== null ? worthTo(s, i, o.give) : 0) + Math.max(0, o.cash);
  const loses = (o.get !== null ? worthTo(s, i, o.get) : 0) + Math.max(0, -o.cash);
  if (o.cash < 0 && s.cash[i] + o.cash < reserve(s, i, lvl)) return false;
  return gets >= loses * EDGE[lvl];
}

/** Lo que quiere por un pueblo suyo: algo más de lo que le vale, o algo menos si anda sin blanca. */
const asks = (s: HState, i: number, t: number): number => worthTo(s, i, t) * (s.cash[i] < reserve(s, i, 'tertulia') * 0.5 && townsOf(s, i).length > 2 ? 0.85 : 1.05);
/** ¿Le vale la mejor puja? A paseo se lo piensa menos. */
function sells(s: HState, i: number, lvl: Level, rnd: () => number): boolean {
  const k = s.best?.k ?? 0;
  return lvl === 'paseo' ? k >= invested(s, s.town) * (0.6 + rnd() * 0.6) : k >= asks(s, i, s.town);
}

/** Saca a subasta un pueblo que a otro le vale bastante más que a él, o el menos útil si anda sin blanca. */
function wantAuction(s: HState, i: number, lvl: Level, rnd: () => number): Act | null {
  if (lvl === 'paseo' ? rnd() > 0.03 : rnd() > 0.35) return null;
  const can = sellable(s, i);
  if (!can.length || (lvl !== 'paseo' && left(s) < 3)) return null;
  if (lvl === 'paseo') {
    const t = can[Math.floor(rnd() * can.length)];
    return { t: 'auction', town: t, k: bankPrice(s, t) };
  }
  const rivals = alive(s).filter((j) => j !== i);
  let best: Act | null = null;
  let top = 40;
  for (const t of can) {
    // Sale por algo menos de lo que quiere, para animar las pujas: luego decide.
    const mine = asks(s, i, t);
    const k = Math.max(bankPrice(s, t), Math.ceil((mine * 0.8) / 10) * 10);
    const gain = Math.max(...rivals.map((j) => Math.min(tens(s, j) - reserve(s, j, 'tertulia') / 2, worthTo(s, j, t)))) - Math.max(k, mine);
    if (k <= topPurse(s, i) && gain > top) {
      top = gain;
      best = { t: 'auction', town: t, k };
    }
  }
  return best;
}

/** En la subasta de otro se compran también las estrellas: puja según lo que le vale a él. */
function bidLot(s: HState, i: number, lvl: Level, rnd: () => number): number {
  const v = lvl === 'paseo' ? invested(s, s.town) * (0.4 + rnd() * 0.8) : worthTo(s, i, s.town) * (lvl === 'maestro' ? 0.75 + rnd() * 0.2 : 0.6 + rnd() * 0.45);
  const k = Math.floor(Math.min(v, s.cash[i] - reserve(s, i, lvl) / 2) / 10) * 10;
  return k >= (s.lot?.min ?? 0) ? k : 0;
}

/** Cuánto le declara a Hacienda: el que sabe casi siempre dice la verdad, que mentir sale caro. */
function declare(s: HState, i: number, lvl: Level, rnd: () => number): number {
  const all = tens(s, i);
  const honest = { paseo: 0.35, tertulia: 0.55, maestro: 0.8 }[lvl];
  return rnd() < honest ? all : Math.floor((all * (lvl === 'maestro' ? 0.5 + rnd() * 0.4 : rnd() * 0.8)) / 10) * 10;
}

/** La mordida: más cuanto más hotel hay en juego y peor pinta tiene la inspección. */
function bribe(s: HState, i: number, lvl: Level, rnd: () => number): number {
  const v = s.visit;
  const can = bribes(s).filter((k) => k <= s.cash[i] - reserve(s, i, lvl) * 0.5);
  if (!v || !can.length || rnd() < (lvl === 'paseo' ? 0.5 : 0.25)) return 0;
  if (lvl === 'paseo') return can[Math.floor(rnd() * can.length)];
  const want = usual(s, v.town) * (STAYS[v.stay].good ? 0.2 : rulings(s).includes('cierra') ? 0.6 : 0.35);
  return can.filter((k) => k <= want).pop() ?? 0;
}

function bid(s: HState, i: number, lvl: Level, rnd: () => number): number {
  if (s.lot || s.bank?.hammer) return bidLot(s, i, lvl, rnd);
  const p = TOWNS[s.town].price * (1 + 0.15 * (lvl === 'paseo' ? 0 : mates(s, i, s.town)));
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
  return mine ?? all.sort((a, b) => (s.owner[a] < 0 ? 0 : bill(s, a)) - (s.owner[b] < 0 ? 0 : bill(s, b)))[0];
}

/** La sentencia: suele hacer caso a lo que le ha pasado; el que sabe va contra quien más tiene y perdona al más pobre. */
function ruling(s: HState, lvl: Level, rnd: () => number): Act {
  const can = rulings(s);
  const v = s.visit;
  const good = !!v && !!STAYS[v.stay].good;
  // Quien cobra suele cumplir. Suele.
  if (v?.bite && rnd() < (v.bite >= 100 * scale(s) ? 0.8 : 0.6)) return { t: 'rule', what: 'sube' };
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

const GREASE: Record<Level, number> = { paseo: 0.3, tertulia: 0.3, maestro: 0.4 };
/** La tarjeta opaca solo se gasta una vez: la guarda para una noche cara, o la saca cuando no le llega. */
function wantCard(s: HState, i: number, lvl: Level, rnd: () => number): boolean {
  if (!canCard(s, i)) return false;
  if (lvl === 'paseo') return rnd() < 0.25;
  return bill(s, s.town) >= (left(s) < 4 ? 700 : 1400) || bill(s, s.town) > s.cash[i];
}

/** Qué hace la máquina en el asiento `i`. */
export function decide(s: HState, i: number, lvl: Level, rnd: () => number): Act {
  switch (s.phase) {
    case 'turn': {
      if (canScoop(s, i) && s.cash[i] - TOWNS[s.dirty!.tip!.town].price >= reserve(s, i, lvl) * 0.5 && rnd() < 0.8) return { t: 'scoop' };
      if (!s.done && !isOut(s, i)) {
        const loan = wantLoan(s, i, lvl, rnd);
        if (loan) return loan;
        const t = wantBuild(s, i, lvl, rnd);
        // De vez en cuando va a ver al concejal en vez de llamar a los albañiles.
        if (t?.t === 'build' && (s.works ?? -1) < 0 && greasable(s, i).includes(t.town) && rnd() < GREASE[lvl]) return { t: 'grease', town: t.town };
        if (t !== null) return t;
        const o = wantTrade(s, i, lvl, rnd);
        if (o) return { t: 'offer', offer: o };
        const sale = s.raw ? wantAuction(s, i, lvl, rnd) : null;
        if (sale) return sale;
      }
      return dice(s, i, lvl, rnd);
    }
    case 'buy': {
      const left = s.cash[i] - TOWNS[s.town].price;
      return { t: 'buy', yes: lvl === 'paseo' ? left >= 60 && rnd() < 0.8 : left >= Math.min(60, reserve(s, i, lvl)) };
    }
    case 'home': {
      const keep = reserve(s, i, lvl) * 0.7;
      const cheap = !!s.raw && thrifty(s, i, s.town, keep, lvl, rnd);
      return { t: 'home', yes: s.cash[i] - (cheap ? cheapShare(s, s.town) : buildShare(s, s.town)) >= keep, ...(cheap ? { cheap } : {}) };
    }
    case 'door':
      return wantDoor(s, i, lvl, rnd);
    case 'nights':
      return { t: 'nights', ...(wantCard(s, i, lvl, rnd) ? { card: true } : {}) };
    case 'credit':
      return { t: 'lend', pct: usury(s, i, lvl, rnd) };
    case 'terms':
      return { t: 'accept', yes: signs(s, i, lvl, rnd) };
    case 'short':
      return rescue(s, i, lvl, rnd);
    case 'sell':
      return { t: 'sell', yes: sells(s, i, lvl, rnd) };
    case 'bribe':
      return { t: 'bribe', k: bribe(s, i, lvl, rnd) };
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
      if (ev?.kind === 'testaferro') return { t: 'deal', yes: rnd() < (lvl === 'paseo' ? 0.5 : 0.75) };
      if (ev?.kind === 'costas') return { t: 'deal', yes: s.cash[i] - coastBribe(ev.options[0]) >= reserve(s, i, lvl) * 0.3 && rnd() < 0.8 };
      if (ev?.kind === 'culpa' || ev?.kind === 'reto' || ev?.kind === 'aeropuerto') return { t: 'vote', who: suspect(s, i, lvl, rnd) };
      if (ev?.kind === 'puente') {
        const o = ev.options;
        const mine = o.filter((t) => holds(s, t, i));
        if (lvl !== 'paseo' && mine.length && rnd() < 0.7) return { t: 'pick', town: mine[Math.floor(rnd() * mine.length)] };
        const cheap = lvl === 'maestro' ? [...o].sort((a, b) => bill(s, a) - bill(s, b)).slice(0, 2) : o;
        return { t: 'pick', town: cheap[Math.floor(rnd() * cheap.length)] };
      }
      if (ev?.kind === 'hacienda') return { t: 'declare', k: declare(s, i, lvl, rnd) };
      if (ev?.kind === 'boda') return { t: 'price', k: (WEDDING_MIN + (2 + Math.floor(rnd() * (lvl === 'maestro' ? 10 : 18))) * 10) * scale(s) };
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
