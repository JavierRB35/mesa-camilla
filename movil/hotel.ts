/**
 * Pensión completa en el móvil: el mando de cada uno y el sitio de los secretos (pujas, precios y
 * destinos). En tu turno, «Tirar los dados» ocupa casi todo; las obras y los tratos se abren aparte.
 * El tablero se mira en la tele.
 */
import type { HotelMine, HotelPhoneView, HotelTownInfo } from '../src/remote/protocol';
import { PROP_ART, propUrl, vig, type Vig } from '../src/games/hotel/dibujos';
import { BACKING, BANK_RATE, quota, strides, TERMS } from '../src/games/hotel/rules';
import { sendRetry, type GameCtx } from './ctx';

/** Los mismos hoteles de la maqueta de la tele, de día. */
const PHOTOS = import.meta.glob<string>('../src/games/hotel/arte/[0-9]*-d.webp', { eager: true, query: '?url', import: 'default' });
/** Pone delante la foto del pueblo tal como está ahora: en venta, parcela u hotel. */
function photo(box: HTMLElement, c: GameCtx, t: HotelTownInfo): HTMLElement {
  const src = PHOTOS[`../src/games/hotel/arte/${t.t}-${t.owner ? t.stars : 's'}-d.webp`];
  const img = c.el('img', { class: `ho-photo ${t.kind === 'p' ? 'playa' : 'interior'}`, src, alt: '' });
  // Un móvil muy viejo que no entienda estas fotos se queda sin ellas, no con un hueco roto.
  img.addEventListener('error', () => img.remove());
  box.prepend(img);
  return box;
}

let sending = false;
/** Lo que se está preparando en este móvil; se olvida en cuanto la tele pide otra cosa. */
let at = '';
let screenIs: '' | 'obra' | 'trato' | 'hoteles' | 'subasta' | 'negocios' | 'concejal' | 'soplo' | 'prestamo' = '';
/** Pueblo elegido para la obra o la subasta, a falta del segundo paso (-1: ninguno). */
let chosen = -1;
let amount = 0;
/** El préstamo que se está pidiendo: a quién (-1: al banco) y cuánto. */
let loan: { from: number | null; k: number } = { from: null, k: 0 };
let deal: { to: number | null; get: number | null; give: number | null; step: 0 | 1 | 2 | 3 } = { to: null, get: null, give: null, step: 0 };

const money = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const ptas = (n: number): string => `${money(n)} ptas.`;
const STARS = ['Parcela', 'Pensión', 'Hostal', 'Hotel', 'Gran Hotel'];
const ten = (k: number): number => Math.floor(k / 10) * 10;

function reset(g: HotelPhoneView): void {
  const id = `${g.key}|${g.ask}`;
  if (id === at) return;
  at = id;
  screenIs = '';
  chosen = -1;
  loan = { from: null, k: 0 };
  deal = { to: null, get: null, give: null, step: 0 };
  amount = g.ask === 'credit' ? 30 : g.ask === 'auction' && g.lot ? g.lot.min : g.ask === 'hacienda' ? ten(g.cash) : g.ask === 'auction' && g.town ? Math.min(ten(g.cash), Math.round(g.town.price * 0.07) * 10) : g.ask === 'boda' ? g.range[0] * 4 : 0;
}

export function renderHotel(g: HotelPhoneView, c: GameCtx): void {
  const { el } = c;
  reset(g);
  const can = !c.paused && !sending;
  const parts: HTMLElement[] = [];
  const go = (cmd: Record<string, unknown> & { t: string }) => () => void send(c, { ...cmd, key: g.key });
  const btn = (label: string, cls: string, on: () => void, off = false) => {
    const b = el('button', { type: 'button', class: `btn ${cls}`, disabled: !can || off }, label);
    b.addEventListener('click', on);
    return b;
  };
  const open = (s: typeof screenIs) => () => {
    c.buzz(12);
    screenIs = s;
    chosen = -1;
    loan = { from: null, k: 0 };
    c.rerender();
  };
  const head = (title: string, sub = '', mine = true) => el('div', { class: `dom-status${mine && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);
  const yesNo = (yes: string, y: () => void, no: string, n: () => void) => el('div', { class: 'ho-two' }, btn(yes, 'claim gold', y), btn(no, 'sec', n));
  const info = (t: HotelTownInfo & { price?: number }, extra = '') =>
    el('div', { class: 'ho-card' }, el('h2', {}, t.name), el('p', {}, `${t.kind === 'p' ? 'Playa' : 'Interior'}${t.rank ? `, ${t.rank.toLowerCase()}` : ''}, ${t.stars ? `${STARS[t.stars].toLowerCase()} de ${t.stars} estrella${t.stars > 1 ? 's' : ''}` : 'parcela sin hotel'}`), t.route ? el('p', {}, t.route) : null, t.trend ? el('p', { class: `ho-moda ${t.trend}` }, t.trend === 'sube' ? 'Está de moda: cobra el doble' : 'En desgracia: cobra la mitad') : null, t.night && !extra.startsWith('Noche:') ? el('p', {}, `La noche cuesta ${money(t.night)} pesetas`) : null, extra ? el('strong', {}, extra) : null);
  /** Albañiles o becarios: dos botones grandes con lo que cuesta cada uno. */
  const crew = (full: number, cheap: number, on: (cheap: boolean) => () => void) => {
    const one = (label: string, k: number, note: string, cls: string, yes: boolean) => {
      const b = btn('', cls, on(yes), !k);
      b.append(el('strong', {}, label), el('span', {}, k ? ptas(k) : 'No te llega'), el('small', {}, k ? note : ''));
      return b;
    };
    return el('div', { class: 'ho-two ho-rule ho-crew' }, one('Albañiles', full, 'Obra segura', 'claim gold', false), one('Becarios', cheap, 'Con 1 o 2 en el dado, se cae y pierdes el dinero', 'sec', true));
  };
  const stepper = (min: number, max: number, label: (v: number) => string, step?: number, note = '') => {
    const [small, big] = step ? [10, step] : strides(min, max);
    const b = (d: number) => btn(`${d > 0 ? '+' : '−'}${Math.abs(d)}`, 'sec', () => {
      amount = Math.max(min, Math.min(max, amount + d));
      c.buzz(8);
      c.rerender();
    }, d > 0 ? amount >= max : amount <= min);
    return el('div', { class: 'ho-stepper' }, el('output', {}, label(amount), note ? el('small', {}, note) : null), el('div', { class: 'ho-step-row' }, b(-big), b(-small), b(small), b(big)));
  };

  if (c.paused) parts.push(head('Mesa en pausa', 'Esperad a que la tele siga.', false), hotels(g, c));
  else if (g.lesson) parts.push(head(g.lesson.title, g.lesson.ok ? 'Esperando a los demás.' : 'Con «Ya lo sé» no te vuelve a salir.', !g.lesson.ok), el('div', { class: 'ho-card ho-leccion' }, el('p', {}, g.lesson.text)), g.lesson.ok ? btn('Leído', 'sec ho-main', () => undefined, true) : el('div', { class: 'ho-sabes' }, btn('Entendido', 'claim gold ho-main', go({ t: 'entendido' })), btn('Ya lo sé', 'sec ho-main', go({ t: 'entendido', known: true }))));
  else if (screenIs === 'hoteles') parts.push(head('Tus hoteles'), hotels(g, c), btn('Volver', 'sec ho-back', open('')));
  else
    switch (g.ask) {
      case 'turn':
        if (screenIs === 'obra') {
          const m = g.mine.find((x) => x.t === chosen);
          if (m) {
            parts.push(head(`¿Quién hace la obra de ${m.name}?`, `Tienes ${ptas(g.cash)}`), crew(m.build, m.cheap, (cheap) => go({ t: 'build', town: m.t, cheap })), btn('Volver', 'sec ho-back', open('obra')));
            break;
          }
          const can2 = g.mine.filter((x) => x.build > 0 || x.cheap > 0);
          const pick = (x: HotelMine) => () => {
            c.buzz(12);
            chosen = x.t;
            c.rerender();
          };
          parts.push(
            head('¿Dónde haces la obra?', `Tienes ${ptas(g.cash)}`),
            el('div', { class: 'ho-list' }, ...can2.map((m) => townBtn(c, m.name, `${'★'.repeat(m.stars + 1)}  noche: ${money(m.night)} → ${money(m.next)}`, m.build ? ptas(m.build) : `Becarios ${ptas(m.cheap)}`, can, m.cheap ? pick(m) : go({ t: 'build', town: m.t }), c.seat.color))),
            btn('Volver', 'sec ho-back', open('')),
          );
        } else if (screenIs === 'subasta') {
          const m = g.mine.find((x) => x.t === chosen);
          if (m) {
            parts.push(
              head(`¿Desde cuánto sale ${m.name}?`, `Vale ${ptas(m.value)} Quien más lleva encima tiene ${ptas(g.purse)}`),
              stepper(m.sale, g.purse, ptas),
              btn('Que empiece la subasta', 'claim gold ho-main', go({ t: 'auction', town: m.t, k: amount })),
              btn('Volver', 'sec ho-back', open('subasta')),
            );
            break;
          }
          parts.push(
            head('¿Qué pueblo sacas a subasta?', 'Luego decides si vendes a la mejor puja.'),
            el('div', { class: 'ho-list' }, ...g.mine.filter((x) => x.sale > 0).map((x) => townBtn(c, x.name, `${x.stars ? '★'.repeat(x.stars) : 'Parcela'}, sale desde`, ptas(x.sale), can, () => {
              c.buzz(12);
              chosen = x.t;
              amount = Math.min(g.purse, x.value);
              c.rerender();
            }, c.seat.color))),
            btn('Volver', 'sec ho-back', open('')),
          );
        } else if (screenIs === 'prestamo' && g.loan) parts.push(...borrow(g, c, can, btn, head, go, open('')));
        else if (screenIs === 'negocios') {
          parts.push(
            head('¿Qué negocio te traes?', `Tienes ${ptas(g.cash)}`),
            el('div', { class: 'ho-list ho-negocios' }, ...[
              g.mine.some((x) => x.sale > 0) ? townBtn(c, 'Subastar un pueblo', 'Puja quien quiera', '', can, open('subasta'), c.seat.color) : null,
              g.loan ? townBtn(c, 'Pedir un préstamo', 'Con un pueblo de aval', '', can, open('prestamo'), c.seat.color) : null,
              g.mine.some((x) => x.grease > 0) ? townBtn(c, 'Ver al concejal', 'Un sobre por una estrella, si no te pillan', '', can, open('concejal'), c.seat.color) : null,
            ]),
            btn('Volver', 'sec ho-back', open('')),
          );
        } else if (screenIs === 'concejal') {
          const m = g.mine.find((x) => x.t === chosen);
          if (m) {
            parts.push(
              head(`¿Un sobre para ${m.name}?`, `Cuesta ${ptas(m.grease)} y te regala una estrella. Con un 1 en el dado sales en el periódico: ni estrella ni sobre, y multa.`),
              el('img', { class: 'ho-vig', src: vig('concejal'), alt: '' }),
              yesNo('Pasar el sobre', go({ t: 'grease', town: m.t }), 'Mejor no', open('concejal')),
            );
            break;
          }
          parts.push(
            head('¿Para qué pueblo es el sobre?', `Tienes ${ptas(g.cash)}`),
            el('div', { class: 'ho-list ho-doors' }, ...g.mine.filter((x) => x.grease > 0).map((x) => townBtn(c, x.name, `${'★'.repeat(x.stars + 1)}  noche: ${money(x.night)} → ${money(x.next)}`, ptas(x.grease), can, () => {
              c.buzz(12);
              chosen = x.t;
              c.rerender();
            }, c.seat.color))),
            btn('Volver', 'sec ho-back', open('')),
          );
        } else if (screenIs === 'soplo' && g.tip) {
          parts.push(
            head(`Dicen que harán ${g.tip.plan} junto a ${g.tip.town}`, 'Solo lo sabes tú. Si es verdad, al cambiar la temporada el pueblo gana dos estrellas.'),
            el('img', { class: 'ho-vig', src: vig('concejal'), alt: '' }),
            yesNo(`Comprar por ${money(g.tip.price)}`, go({ t: 'scoop' }), 'Volver', open('')),
          );
        } else if (screenIs === 'trato') parts.push(...trade(g, c, can, btn, head, stepper));
        else {
          if (g.out) {
            parts.push(head('¡A inspeccionar!', 'Visitas el hotel donde caigas y decides: subes el precio, lo bajas o lo cierras.'), btn('Tirar los dados', 'claim gold ho-main solo', go({ t: 'roll' })));
            break;
          }
          const works = g.mine.some((m) => m.build > 0 || m.cheap > 0);
          const sale = g.mine.some((m) => m.sale > 0);
          const grease = g.mine.some((m) => m.grease > 0);
          const deals = [sale, grease, !!g.loan].filter((x) => x).length;
          parts.push(
            head('¡Te toca!', works || g.canOffer ? (g.choice ? deals ? deals > 1 ? 'Antes de tirar: obras, trato o negocios.' : g.loan ? 'Antes de tirar: obras, trato o préstamo.' : grease ? 'Antes de tirar: obras, trato o un sobre.' : 'Antes de tirar: obras, trato o subasta.' : 'Antes de tirar puedes hacer obras o un trato.' : 'Antes de tirar puedes hacer una obra o un trato.') : ''),
            ...(g.choice
              ? [aheadList(c, g), el('div', { class: 'ho-two ho-dice' }, btn('Dos dados', 'claim gold ho-main', go({ t: 'roll', n: 2 })), btn('Un dado', 'claim gold ho-main uno', go({ t: 'roll', n: 1 })))]
              : [btn('Tirar los dados', 'claim gold ho-main', go({ t: 'roll' }))]),
            el('div', { class: 'ho-two ho-tres' }, btn('Obra', 'sec', open('obra'), !works), btn('Trato', 'sec', open('trato'), !g.canOffer), deals > 1 ? btn('Negocios', 'sec', open('negocios')) : g.loan ? btn('Préstamo', 'sec', open('prestamo')) : grease ? btn('Concejal', 'sec', open('concejal')) : btn('Subasta', 'sec', open('subasta'), !sale)),
            g.tip?.can ? el('div', { class: 'ho-two ho-back ho-pie' }, btn('Tus hoteles', 'sec', open('hoteles')), btn(`Soplo: ${g.tip.town}`, 'claim gold', open('soplo'))) : btn('Tus hoteles', 'sec ho-back', open('hoteles')),
          );
        }
        break;
      case 'buy':
        if (g.town) parts.push(head('¿Lo compras?', `Cuesta ${money(g.town.price)} y tienes ${ptas(g.cash)}`), info(g.town, g.note || `Cuesta ${g.town.price} pesetas`), yesNo('Comprar', go({ t: 'buy', yes: true }), 'Que salga a subasta', go({ t: 'buy', yes: false })));
        break;
      case 'home':
        if (g.town) {
          const rest = btn('Descansar', 'sec ho-back', go({ t: 'home', yes: false }));
          if (g.town.cheap) parts.push(head('Estás en tu casa', `¿Otra estrella para ${g.town.name}?`), crew(g.town.price, g.town.cheap, (cheap) => go({ t: 'home', yes: true, cheap })), rest);
          else parts.push(head('Estás en tu casa', `Tienes ${ptas(g.cash)}`), info(g.town, `Otra estrella: ${g.town.price} pesetas`), yesNo('Hacer obra', go({ t: 'home', yes: true }), 'Descansar', go({ t: 'home', yes: false })));
        }
        break;
      case 'auction':
        if (g.town && g.lot) {
          const { from, min } = g.lot;
          parts.push(
            head(`${from} subasta ${g.town.name}`, `${g.town.stars ? '★'.repeat(g.town.stars) : 'Parcela'}, noche de ${ptas(g.town.night)} Sale desde ${ptas(min)}${g.note ? ` ${g.note}.` : ''}`),
            stepper(min, ten(g.cash), ptas),
            el('div', { class: 'ho-two ho-bid' }, btn('Cerrar el sobre', 'claim gold', go({ t: 'bid', k: amount })), btn('Paso', 'sec', go({ t: 'bid', k: 0 }))),
          );
        } else if (g.town) parts.push(head(`Puja por ${g.town.name}`, `${g.seized ? `${g.seized === c.seat.name ? 'Era tuyo' : `Era de ${g.seized}`}.${g.town.stars ? ` ${'★'.repeat(g.town.stars)}` : ''} Vale` : 'La parcela vale'} ${ptas(g.town.price)} ${g.note ? `${g.note}.` : 'Nadie ve lo que ofreces.'}`), stepper(0, ten(g.cash), (v) => (v ? ptas(v) : 'Paso')), btn(amount ? 'Cerrar el sobre' : 'Pasar', 'claim gold ho-main', go({ t: 'bid', k: amount })));
        break;
      case 'nights':
        if (g.town) parts.push(head(`${g.town.name} es de ${g.town.owner}`, `El dado dice cuántas noches te quedas.${g.card ? ' Con la tarjeta opaca no pagas, pero si te pillan, el triple.' : ''}`), info(g.town, `Noche: ${ptas(g.town.night)}`), btn('Tirar el dado', 'claim gold ho-main', go({ t: 'nights' })), ...(g.card ? [btn('Pagar con la tarjeta opaca', 'sec ho-back', go({ t: 'nights', card: true }))] : []));
        break;
      case 'door':
        parts.push(
          head('¿Pones una entrada?', `Quien caiga en esa casilla dormirá en tu hotel. Tienes ${ptas(g.cash)}`),
          el('div', { class: 'ho-list ho-doors' }, ...g.doors.map((d) => townBtn(c, d.name, `${d.place.replace(/^\S+ /, '').replace(/^./, (x) => x.toUpperCase())} ${d.where}. Noche: ${money(d.night)}`, ptas(d.k), can, go({ t: 'door', at: d.at, town: d.town }), c.seat.color))),
          btn('Ahora no', 'sec ho-back', go({ t: 'door', at: -1 })),
        );
        break;
      case 'sell':
        if (g.town && g.best) parts.push(head(`${g.best.from} te da ${ptas(g.best.k)}`, 'Es la mejor puja. ¿Vendes?'), info(g.town, `Te costó ${ptas(g.town.price)}`), yesNo(`Vender por ${money(g.best.k)}`, go({ t: 'sell', yes: true }), 'No vender', go({ t: 'sell', yes: false })));
        break;
      case 'credit':
        if (g.plea) {
          const p = g.plea;
          parts.push(
            head(`${p.who} te pide ${ptas(p.k)}`, `De aval, ${p.town}${p.stars ? ` ${'★'.repeat(p.stars)}` : ''}, que vale ${ptas(p.value)} Si no te paga, es tuyo.`),
            stepper(10, 100, (v) => `${v} %`, 50, `Te devolvería ${money(quota(p.k, amount) * TERMS)}. El banco cobra un ${BANK_RATE}\u00a0%`),
            el('div', { class: 'ho-two ho-bid' }, btn(`Prestar al ${amount}\u00a0%`, 'claim gold', go({ t: 'lend', pct: amount })), btn('No le presto', 'sec', go({ t: 'lend', pct: 0 }))),
          );
        }
        break;
      case 'terms':
        if (g.plea) {
          const p = g.plea;
          const each = quota(p.k, p.pct);
          parts.push(
            head(`${p.who} te presta ${ptas(p.k)}`, `Al ${p.pct} %. El banco cobra un ${BANK_RATE} %.`),
            el('div', { class: 'ho-card ho-pacto' }, el('h2', {}, `${TERMS} plazos de ${money(each)}`), el('p', {}, `Devuelves ${ptas(each * TERMS)}`), el('strong', {}, `Si un turno no puedes pagar, pierdes ${p.town}`)),
            yesNo('Firmar', go({ t: 'accept', yes: true }), 'No firmar', go({ t: 'accept', yes: false })),
          );
        }
        break;
      case 'short':
        if (g.loan && screenIs === 'prestamo') parts.push(...borrow(g, c, can, btn, head, go, open('')));
        else if (g.loan)
          parts.push(
            head('No te llega', `Debes ${ptas(g.loan.due)} y tienes ${ptas(g.cash)}`),
            el('img', { class: 'ho-vig', src: vig('banco'), alt: '' }),
            yesNo('Pedir un préstamo', open('prestamo'), 'Vender a mitad de precio', go({ t: 'rescue', k: 0 })),
          );
        break;
      case 'bus':
        parts.push(head('¿Adónde te lleva el autobús?'), towns(g, c, can, (t) => go({ t: 'bus', town: t })));
        break;
      case 'puente':
        parts.push(head('¿Adónde vas de puente?', `Donde coincidáis más, ${g.stake > 1 ? 'se pagan tres noches' : 'se paga la noche'}.`), towns(g, c, can, (t) => go({ t: 'pick', town: t })));
        break;
      case 'aeropuerto':
      case 'culpa':
      case 'reto':
        parts.push(
          head(g.question, g.ask === 'aeropuerto' ? (g.pot ? `Has sido tú: tienes ${ptas(g.pot)} Señala a otro y disimula.` : 'Tú no has sido. Si acertáis, devuelve el doble entre todos.') : g.ask === 'culpa' ? `El más señalado paga ${g.stake} pesetas a cada uno de los que le señalen.` : 'Primero hacedlo todos. Luego vota al mejor.'),
          el('div', { class: `ho-grid${g.people.length <= 3 ? ' pocos' : ''}` }, ...g.people.map((x) => townBtn(c, x.name, '', '', can, go({ t: 'vote', who: x.seat }), x.color))),
        );
        break;
      case 'testaferro':
      case 'costas':
        if (g.plot) {
          const { town, k } = g.plot;
          const front = g.ask === 'testaferro';
          parts.push(
            front
              ? head(`¿Pones ${town} a nombre de tu cuñado?`, `Te ahorras ${ptas(k)} Pero con 1 o 2 en el dado, se queda lo que cobre el pueblo hasta que acabe la próxima ronda.`)
              : head(`Tu hotel de ${town} está demasiado cerca del agua`, 'Derriba una estrella o pasa un sobre. Con 1 o 2 en el dado, cogen el sobre y derriban igual.'),
            el('img', { class: 'ho-vig', src: vig(front ? 'cunado' : 'costas'), alt: '' }),
            yesNo(front ? `Sí, y me ahorro ${money(k)}` : `Pasar un sobre de ${money(k)}`, go({ t: 'deal', yes: true }), front ? 'No me fío' : 'Derribar', go({ t: 'deal', yes: false })),
          );
        }
        break;
      case 'prank':
        parts.push(
          head(`${g.question} se ha dormido`, '¿Qué le pones en el coche?'),
          el('div', { class: 'ho-props' }, ...g.props.map((k) => {
            const b = btn('', 'sec ho-prop', go({ t: 'prank', prop: k }));
            b.append(el('img', { src: propUrl[k], alt: '' }), el('span', {}, PROP_ART[k].name.replace(/^./, (x) => x.toUpperCase())));
            return b;
          })),
        );
        break;
      case 'inspect': {
        const v = g.visit;
        if (!v) break;
        parts.push(
          head(v.text, `${v.town}, de ${v.owner}. La noche cuesta ${ptas(v.night)}${v.bite ? ` Te han dado ${ptas(v.bite)}` : ''}`),
          el('img', { class: 'ho-vig', src: vig(v.art as Vig), alt: '' }),
          el('div', { class: `ho-two ho-rule${v.close ? ' tres' : ''}` }, btn(`Subir a ${money(v.up)}`, 'claim gold', go({ t: 'rule', what: 'sube' })), btn(`Bajar a ${money(v.down)}`, 'sec', go({ t: 'rule', what: 'baja' })), v.close ? btn('Cerrar el hotel', 'claim ho-bad', go({ t: 'rule', what: 'cierra' })) : null),
        );
        break;
      }
      case 'bribe': {
        const v = g.visit;
        if (!v) break;
        parts.push(
          head(`${v.by} inspecciona ${v.town}`, `${v.text}. ¿Le ofreces algo antes de que decida?`),
          el('img', { class: 'ho-vig', src: vig('mordida'), alt: '' }),
          el('div', { class: 'ho-two ho-rule ho-bribe' }, ...g.bribes.map((k) => btn(k ? ptas(k) : 'Nada', k ? 'claim gold' : 'sec', go({ t: 'bribe', k })))),
        );
        break;
      }
      case 'hacienda':
        parts.push(
          head('¿Cuánto dinero declaras?', `Llevas ${ptas(g.cash)} Pagas el 10 % de lo que digas. Si mientes y te toca, el doble de lo escondido.`),
          stepper(0, ten(g.cash), (v) => (v ? ptas(v) : 'Ni un duro')),
          btn('Firmar la declaración', 'claim gold ho-main', go({ t: 'declare', k: amount })),
        );
        break;
      case 'boda':
        parts.push(head('¿Por cuánto haces el banquete?', 'Se lo lleva el más barato.'), stepper(g.range[0], g.range[1], ptas, g.range[1] > 400 ? 100 : 50), btn('Cerrar el sobre', 'claim gold ho-main', go({ t: 'price', k: amount })));
        break;
      case 'maleta': {
        const b = btn('¡Es mía!', 'claim gold ho-main ho-grab', go({ t: 'grab' }));
        parts.push(head('¡Maleta perdida!', `El primero se lleva ${g.stake} pesetas.`), b);
        break;
      }
      case 'trade':
        if (g.offer) {
          const o = g.offer;
          const sum = (town: string, k: number) => [town, k > 0 ? `${money(k)} pesetas` : ''].filter(Boolean).join(' y ') || 'Nada';
          parts.push(
            head(`${o.from} te propone un trato`, `Tienes ${ptas(g.cash)}`),
            el('div', { class: 'ho-deal' }, el('div', {}, el('span', {}, 'Te da'), el('strong', {}, sum(o.give, o.cash))), el('div', {}, el('span', {}, 'Le das'), el('strong', {}, sum(o.get, -o.cash)))),
            ...(g.note ? [el('p', { class: 'ho-news' }, `${g.note}.`)] : []),
            yesNo('Hecho', go({ t: 'answer', yes: true }), 'Ni hablar', go({ t: 'answer', yes: false })),
          );
        }
        break;
      case 'partner':
        if (g.town) parts.push(head('¿Os hacéis socios?', `Tienes ${ptas(g.cash)}`), info(g.town, `La mitad cuesta ${money(g.town.price)} pesetas`), yesNo(`Proponer la mitad`, go({ t: 'half', yes: true }), 'No, gracias', go({ t: 'half', yes: false })));
        break;
      case 'owner':
        if (g.town) parts.push(head('Quieren ser tus socios', 'Obras y noches, a medias.'), info(g.town, `Te pagan ${money(g.town.price)} pesetas`), yesNo('Vender la mitad', go({ t: 'half', yes: true }), 'No, gracias', go({ t: 'half', yes: false })));
        break;
      default:
        parts.push(head(g.title, g.over ? g.result : g.last, false), hotels(g, c));
    }

  const card = g.town && g.ask !== 'short' ? parts.find((p) => p.classList.contains('ho-card')) : undefined;
  if (card && g.town) photo(card, c, g.town).classList.add('foto');

  const right = el('div', { class: 'bar-right' }, el('div', { class: 'pts ho-cash' }, g.out ? 'Inspector' : ptas(g.cash)));
  c.screen(c.header(c.seat, right), ...parts);
  document.getElementById('app')!.className = 'oca hotel';
}

/** Tus pueblos, mientras miras la tele. */
function hotels(g: HotelPhoneView, c: GameCtx): HTMLElement {
  const { el } = c;
  const sea = `${g.season}: cobra más ${g.beach ? 'la playa' : 'el interior'}${g.soon ? '. Pronto cambia' : ''}`;
  if (g.out)
    return el(
      'div',
      { class: 'ho-mine' },
      el('div', { class: 'ho-card ho-press' }, g.news || 'Te has arruinado y ahora eres inspector de hoteles.'),
      g.over ? null : el('p', { class: 'ho-none' }, 'Ya no compras ni pagas, pero sigues jugando: en tu turno tiras y visitas el hotel donde caes. Te pasa algo, bueno o malo, y decides: subes el precio, lo bajas o, si es grave, lo cierras. En los puentes eliges destino y no pagas.'),
    );
  const when = g.laps ? `Vuelta ${g.lap} de ${g.laps}.` : g.finale ? `Recta final: las noches cuestan ${g.finale} veces lo normal.` : `Ronda ${g.round}.`;
  return el(
    'div',
    { class: 'ho-mine' },
    g.tip && !g.over ? el('p', { class: 'ho-news ho-soplo' }, `Soplo secreto: harán ${g.tip.plan} junto a ${g.tip.town}. ${g.tip.gone ? 'El pueblo ya tiene dueño.' : `Si es verdad, ganará dos estrellas. En tu turno, tuyo por ${ptas(g.tip.price)}`}`) : null,
    g.news && !g.over ? el('p', { class: 'ho-news' }, g.news) : null,
    g.debt && !g.over ? el('p', { class: 'ho-news' }, `Debes ${ptas(g.debt.each * g.debt.left)} ${g.debt.to ? `a ${g.debt.to}` : 'al banco'}: ${g.debt.left === 1 ? 'un plazo' : `${g.debt.left} plazos`} de ${money(g.debt.each)}. De aval, ${g.debt.town}.`) : null,
    el('p', { class: 'ho-facts' }, `Patrimonio: ${ptas(g.worth)} ${when} ${sea}.`),
    el('div', { class: `ho-list${g.mine.length < 4 ? ' anchas' : ''}` }, ...(g.mine.length ? g.mine.map((m) => photo(row(c, m), c, m)) : [el('img', { class: 'ho-empty', src: vig('playa'), alt: '' }), el('p', { class: 'ho-none' }, 'Todavía no tienes ningún pueblo. Cae en uno libre y cómpralo.')])),
  );
}
function row(c: GameCtx, m: HotelMine): HTMLElement {
  return c.el('div', { class: 'ho-row', style: `--seat:${c.seat.color}` }, c.el('div', {}, c.el('strong', {}, m.name), c.el('span', {}, `${m.stars ? '★'.repeat(m.stars) : 'Parcela'}${m.half ? ', a medias' : ''}${m.pawn ? ', de aval' : ''}${m.doors ? `, ${m.doors} entrada${m.doors > 1 ? 's' : ''}` : ''}${m.trend ? `, ${m.trend === 'sube' ? 'de moda' : 'en desgracia'}` : ''}${m.route ? `. ${m.route.replace('Ruta de', 'De')}${m.bonus ? `, +${m.bonus}\u00a0%` : ''}` : ''}`)), c.el('b', {}, `${ptas(m.night)} la noche`));
}

/** Los pueblos que tienes delante: del 1 al 6 se llega con un dado. */
function aheadList(c: GameCtx, g: HotelPhoneView): HTMLElement {
  return c.el('div', { class: `ho-aheads${g.ahead.length > 9 ? ' muchos' : ''}` }, ...g.ahead.map((a) => c.el('div', { class: `ho-next${a.n > 6 ? ' dos' : ''}${a.bad ? ' bad' : ''}`, style: `--c:${a.color || '#c9b48a'}` }, c.el('b', {}, String(a.n)), c.el('span', {}, a.name), c.el('i', {}, a.what))));
}

function townBtn(c: GameCtx, name: string, sub: string, right: string, can: boolean, on: () => void, color = ''): HTMLElement {
  const b = c.el('button', { type: 'button', class: 'btn ho-town', disabled: !can, style: `--c:${color || '#c9b48a'}` }, c.el('span', {}, c.el('strong', {}, name), sub ? c.el('small', {}, sub) : null), right ? c.el('b', {}, right) : null);
  b.addEventListener('click', on);
  return b;
}
/** Pueblos a elegir, en una rejilla de dos columnas: el color es el de su dueño. */
function towns(g: HotelPhoneView, c: GameCtx, can: boolean, on: (t: number) => () => void): HTMLElement {
  const mine = new Set(g.mine.map((m) => m.t));
  return c.el('div', { class: `ho-grid${g.options.length <= 4 ? ' pocos' : ''}` }, ...g.options.map((o) => townBtn(c, o.name, mine.has(o.t) ? 'Tuyo' : o.owner ? `${ptas(o.night)} ${o.owner}` : `En venta, ${ptas(o.price)}`, '', can, on(o.t), o.color)));
}

/** Pedir un préstamo: a quién, cuánto y qué pueblo se deja de aval. */
function borrow(
  g: HotelPhoneView,
  c: GameCtx,
  can: boolean,
  btn: (l: string, cls: string, on: () => void, off?: boolean) => HTMLElement,
  head: (t: string, s?: string) => HTMLElement,
  go: (cmd: Record<string, unknown> & { t: string }) => () => void,
  leave: () => void,
): HTMLElement[] {
  const { el } = c;
  const l = g.loan!;
  const next = (f: () => void) => () => {
    c.buzz(12);
    f();
    c.rerender();
  };
  // Para salir de un apuro solo presta el banco.
  if (l.due) loan.from = -1;
  if (l.ks.length === 1) loan.k = l.ks[0];
  const who = l.people.find((p) => p.seat === loan.from);
  const town = l.pawns.find((t) => t.t === chosen);
  /** El banco no acepta cualquier cosa. */
  const backs = (k: number) => l.pawns.filter((t) => t.value * BACKING >= k);
  const five = TERMS === 5 ? 'cinco' : String(TERMS);
  if (loan.from === null)
    return [
      head('¿A quién le pides dinero?', l.bank ? 'Un jugador pone el interés que quiera, o te dice que no.' : l.bad ? 'El banco ya no te fía. Un jugador pone el interés que quiera.' : `El banco quiere un aval que valga al menos ${ptas(l.ks[0] / BACKING)} Un jugador pone el interés que quiera.`),
      el('div', { class: 'ho-list ho-quien' }, ...(l.bank ? [townBtn(c, 'Al banco', `${BANK_RATE} % de interés`, '', can, next(() => (loan.from = -1)))] : []), ...l.people.map((p) => townBtn(c, `A ${p.name}`, `Lleva ${ptas(p.cash)}`, '', can, next(() => (loan.from = p.seat)), p.color))),
      btn('Volver', 'sec ho-back', leave),
    ];
  if (!loan.k)
    return [
      head('¿Cuánto pides?', who ? `${who.name} lleva ${ptas(who.cash)}` : l.due ? `Debes ${ptas(l.due)} y tienes ${ptas(g.cash)}` : `Se devuelve en ${five} turnos.`),
      el('div', { class: 'ho-list ho-negocios' }, ...l.ks.filter((k) => (who ? who.cash >= k : backs(k).length > 0)).map((k) => townBtn(c, ptas(k), who ? `En ${five} plazos` : `${five.replace(/^./, (x) => x.toUpperCase())} plazos de ${money(quota(k, BANK_RATE))}`, '', can, next(() => (loan.k = k)), c.seat.color))),
      btn('Volver', 'sec ho-back', l.due ? leave : next(() => (loan.from = null))),
    ];
  if (!town)
    return [
      head('¿Qué pueblo dejas de aval?', 'Sigue siendo tuyo y cobra noches. Si no puedes pagar un plazo, lo pierdes.'),
      el('div', { class: 'ho-list' }, ...(who ? l.pawns : backs(loan.k)).map((t) => townBtn(c, t.name, t.stars ? '★'.repeat(t.stars) : 'Parcela', `vale ${ptas(t.value)}`, can, next(() => (chosen = t.t)), c.seat.color))),
      btn('Volver', 'sec ho-back', l.ks.length === 1 ? leave : next(() => (loan.k = 0))),
    ];
  return [
    head(who ? `¿Le pides ${ptas(loan.k)} a ${who.name}?` : `¿Firmas por ${ptas(loan.k)}?`, who ? 'Te dirá el interés, y entonces decides si firmas.' : 'Lee bien, que hay letra pequeña.'),
    el('div', { class: 'ho-card ho-pacto' }, el('h2', {}, who ? `En ${five} plazos` : `${TERMS} plazos de ${money(quota(loan.k, BANK_RATE))}`), el('p', {}, 'Se cobran solos al empezar cada turno tuyo'), el('strong', {}, `Si no puedes pagar uno, pierdes ${town.name}`)),
    btn(who ? 'Pedírselo' : 'Firmar', 'claim gold ho-main', l.due ? go({ t: 'rescue', k: loan.k, town: town.t }) : go({ t: 'borrow', from: loan.from, k: loan.k, town: town.t })),
    btn('Volver', 'sec ho-back', next(() => (chosen = -1))),
  ];
}

/** Un trato en cuatro pasos: con quién, qué pides, qué das y el dinero. */
function trade(
  g: HotelPhoneView,
  c: GameCtx,
  can: boolean,
  btn: (l: string, cls: string, on: () => void, off?: boolean) => HTMLElement,
  head: (t: string, s?: string) => HTMLElement,
  stepper: (min: number, max: number, label: (v: number) => string) => HTMLElement,
): HTMLElement[] {
  const { el } = c;
  const next = (f: () => void) => () => {
    c.buzz(12);
    f();
    c.rerender();
  };
  const back = btn('Volver', 'sec ho-back', next(() => {
    if (deal.step === 0 || (deal.step === 1 && g.rivals.length === 1)) screenIs = '';
    else deal.step = deal.step === 3 && !g.deal.length ? 1 : ((deal.step - 1) as 0 | 1 | 2);
  }));
  if (deal.step === 0 && g.rivals.length === 1) {
    deal.to = g.rivals[0].seat;
    deal.step = 1;
  }
  const r = g.rivals.find((x) => x.seat === deal.to);
  const stars = (k: number) => (k ? '★'.repeat(k) : 'Parcela');
  if (deal.step === 0 || !r)
    return [
      head('¿Con quién tratas?'),
      el('div', { class: 'ho-list' }, ...g.rivals.map((x) => townBtn(c, x.name, `${x.towns.length} pueblo${x.towns.length === 1 ? '' : 's'}`, ptas(x.cash), can, next(() => {
        deal = { to: x.seat, get: null, give: null, step: 1 };
      }), x.color))),
      back,
    ];
  // Sin pueblos propios solo se puede ofrecer dinero: ese paso se salta.
  const toMoney = (give: number | null) => () => {
    deal.give = give;
    deal.step = 3;
    const v = (l: { t: number; value: number }[], t: number | null) => l.find((x) => x.t === t)?.value ?? 0;
    amount = Math.max(-ten(r.cash), Math.min(ten(g.cash), Math.round((v(r.towns, deal.get) - v(g.deal, give)) / 10) * 10));
  };
  if (deal.step === 1)
    return [
      head(`¿Qué le pides a ${r.name}?`, `Tiene ${ptas(r.cash)}`),
      el('div', { class: 'ho-list' }, ...r.towns.map((t) => townBtn(c, t.name, stars(t.stars), `vale ${ptas(t.value)}`, can, next(() => {
        deal.get = t.t;
        if (g.deal.length) deal.step = 2;
        else toMoney(null)();
      }), r.color)), g.deal.length ? townBtn(c, 'Ningún pueblo', 'Solo le vendes', '', can, next(() => {
        deal.get = null;
        deal.step = 2;
      })) : null),
      back,
    ];
  if (deal.step === 2)
    return [
      head('¿Qué le das?'),
      el('div', { class: 'ho-list' }, ...g.deal.map((t) => townBtn(c, t.name, stars(t.stars), `vale ${ptas(t.value)}`, can, next(toMoney(t.t)), c.seat.color)), deal.get !== null ? townBtn(c, 'Ningún pueblo', 'Solo dinero', '', can, next(toMoney(null))) : null),
      back,
    ];
  const n = (l: { t: number; name: string; stars: number }[], t: number | null) => {
    const x = l.find((y) => y.t === t);
    return x ? `${x.name}${x.stars ? ` ${'★'.repeat(x.stars)}` : ''}` : '';
  };
  const sum = (town: string, k: number) => [town, k > 0 ? ptas(k) : ''].filter(Boolean).join(' y ') || 'Nada';
  return [
    head('¿Y el dinero?', `Tienes ${ptas(g.cash)} ${r.name}, ${ptas(r.cash)}`),
    el('div', { class: 'ho-deal' }, el('div', {}, el('span', {}, 'Le das'), el('strong', {}, sum(n(g.deal, deal.give), amount))), el('div', {}, el('span', {}, 'Te da'), el('strong', {}, sum(n(r.towns, deal.get), -amount)))),
    stepper(-ten(r.cash), ten(g.cash), (v) => (v > 0 ? `Pones ${ptas(v)}` : v < 0 ? `Pides ${ptas(-v)}` : 'Sin dinero')),
    btn('Proponer el trato', 'claim gold ho-main', () => void send(c, { t: 'offer', key: g.key, to: deal.to, get: deal.get, give: deal.give, cash: amount })),
    back,
  ];
}

async function send(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<void> {
  if (sending) return;
  sending = true;
  c.buzz(30);
  c.rerender();
  try {
    const r = await sendRetry(c, cmd);
    if (!r.ok && r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}
