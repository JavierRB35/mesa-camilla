/**
 * Sala de vinculación en la tele: un QR por persona, de uno en uno. Al escanear, la tele enseña
 * cuatro cifras que también salen en el móvil; con OK en «Vincular» ese móvil queda unido a su
 * asiento. El nombre lo escribe cada uno en su móvil (nunca se escribe en la tele).
 */
import type { App } from '../app';
import { play } from '../core/audio';
import { bakeImg } from '../ui/bake';
import { h } from '../ui/dom';
import { tokenSvg } from '../ui/shapes';
import type { HubListener, JoinRequest, RemoteHub } from './hub';
import type { SeatInfo } from './protocol';
import { qrSvg } from './qr';

export interface LobbySeat {
  seat: number;
  identity: number;
}

/**
 * Abre la sala para `seats` (asientos de personas). Devuelve true al pulsar «¡A jugar!» con todos
 * vinculados; false si se sale con Atrás.
 *
 * `take`: asientos ya vinculados que otro móvil puede ocupar. Regla de Javi: un móvil sigue
 * vinculado aunque esté inactivo, pero si su asiento queda libre por inactividad otro dispositivo
 * puede sentarse. Mientras el móvil de antes no vuelva, el asiento enseña su QR; si vuelve, se
 * queda el suyo. Con `force` se ofrece aunque esté conectado (cambiar de móvil a propósito).
 */
export function linkPhones(app: App, hub: RemoteHub, base: string, seats: LobbySeat[], info: (seat: number) => SeatInfo, take: number[] = [], force = false): Promise<boolean> {
  let off = () => {};
  return app
    .dialog<boolean>((close) => {
      const left = h('div', { class: 'lobby-left' });
      const rows = h('div', { class: 'lobby-rows' });
      const actions = h('div', { class: 'actions' });
      let cur = -1;
      let req: JoinRequest | null = null;
      let url = '';

      /** Asientos que ya ha ocupado un móvil nuevo en esta sala. */
      const taken = new Set<number>();
      const free = (seat: number) => take.includes(seat) && !taken.has(seat) && hub.isLinked(seat) && (force || !hub.isOnline(seat));
      const pending = () => seats.filter((s) => !hub.isLinked(s.seat) || free(s.seat));
      const nextSeat = (after = -1): number => {
        const p = pending();
        if (!p.length) return -1;
        return (p.find((s) => s.seat > after) ?? p[0]).seat;
      };
      const showQr = (seat: number) => {
        cur = seat;
        req = null;
        url = seat >= 0 ? `${base}#i=${hub.invite(seat)}` : '';
        render();
      };

      const btn = (label: string, key: string, onClick: () => void, primary = false, disabled = false) =>
        h('button', { class: `btn${primary ? ' big' : ' sec'}`, type: 'button', disabled, 'data-key': key, onclick: () => { play('click'); onClick(); } }, label);

      const render = () => {
        // Si el móvil de antes ha vuelto (o ya se ha sentado otro), se pasa al siguiente que falte.
        if (!req && cur >= 0 && !pending().some((s) => s.seat === cur)) {
          cur = nextSeat(cur);
          url = cur >= 0 ? `${base}#i=${hub.invite(cur)}` : '';
        }
        const focused = (document.activeElement as HTMLElement | null)?.dataset?.key;
        // Izquierda: el QR del asiento que toca, o las cuatro cifras para comparar.
        if (req) {
          const s = info(req.seat);
          left.replaceChildren(
            h('div', { class: 'lobby-ask' }, req.known ? `Es el móvil de ${req.known}. ¿Sale el mismo número? Se sentará como ${s.label}.` : `¿Ves el mismo número en el móvil de ${s.label}?`),
            h('div', { class: 'lobby-digits', 'aria-label': `Número ${req.digits.split('').join(' ')}` }, ...req.digits.split('').map((d) => h('span', {}, d))),
          );
        } else if (cur >= 0) {
          const s = info(cur);
          left.replaceChildren(
            h('div', { class: 'lobby-who' }, h('span', { html: tokenSvg(seats.find((x) => x.seat === cur)!.identity, 72) }), h('span', {}, `${s.label}, escanea tu código`)),
            bakeImg(qrSvg(url, 480), 'lobby-qr', `Código QR para ${s.label}`),
            h('div', { class: 'lobby-hint' }, 'Abre la cámara del móvil y apunta al código.'),
            ...(hub.codeFor(cur) ? [h('div', { class: 'lobby-code' }, 'Desde el icono de la mesa: toca «Sentarme» o escribe ', h('b', {}, hub.codeFor(cur)))] : []),
          );
        } else {
          left.replaceChildren(h('div', { class: 'lobby-done' }, h('div', { class: 'big' }, '¡Todos conectados!'), h('div', {}, 'Cada uno ya tiene la partida en su móvil.')));
        }
        // Derecha: cada asiento con su estado, siempre con texto (no solo color).
        rows.replaceChildren(
          ...seats.map(({ seat, identity }) => {
            const s = info(seat);
            const linked = hub.isLinked(seat);
            const open = !linked || free(seat);
            const state = open ? (req?.seat === seat ? 'Esperando confirmación' : seat === cur ? (linked ? 'Libre: puede sentarse otro móvil' : 'Escaneando…') : linked ? 'Sin conexión: libre' : 'Por conectar') : hub.needName.has(seat) ? 'Escribiendo su nombre…' : hub.isOnline(seat) ? 'Listo' : 'Sin conexión';
            return h('div', { class: `lobby-row${seat === cur ? ' current' : ''}` }, h('span', { html: tokenSvg(identity, 56) }), h('span', { class: 'lobby-name' }, s.name || s.label), h('span', { class: `lobby-state${open ? '' : ' ok'}` }, !open && !hub.needName.has(seat) ? `✓ ${state}` : state));
          }),
        );
        const all = seats.every((s) => hub.isLinked(s.seat));
        const done = !pending().length;
        const btns: HTMLButtonElement[] = [];
        if (req) {
          btns.push(btn('Vincular', 'si', () => { taken.add(req!.seat); hub.decide(req!.requestId, true); play('bell'); showQr(nextSeat(req!.seat)); }, true));
          btns.push(btn('Rechazar', 'no', () => { hub.decide(req!.requestId, false); showQr(req!.seat); }));
        } else {
          if (cur >= 0) btns.push(btn('Otro código', 'otro', () => showQr(cur)));
          if (pending().length > 1) btns.push(btn('Siguiente jugador', 'sig', () => showQr(nextSeat(cur))));
          btns.push(btn('¡A jugar!', 'jugar', () => close(true), done, !all));
        }
        actions.replaceChildren(...btns);
        const want = req ? 'si' : done ? 'jugar' : focused && btns.some((b) => b.dataset.key === focused && !b.disabled) ? focused : (btns.find((b) => !b.disabled)?.dataset.key ?? '');
        setTimeout(() => {
          const b = btns.find((x) => x.dataset.key === want);
          if (b?.isConnected) b.focus({ preventScroll: true });
        }, 20);
      };

      const listener: HubListener = {
        joinRequested: (r) => {
          if (!seats.some((s) => s.seat === r.seat)) return;
          cur = r.seat;
          req = r;
          play('bell');
          render();
        },
        // Un móvil conocido se sienta sin cifras: su asiento deja de estar libre.
        linked: (seat) => {
          if (take.includes(seat)) taken.add(seat);
          render();
        },
        named: () => setTimeout(render, 0),
        connection: () => render(),
      };
      hub.listeners.add(listener);
      // Se quita al cerrar (Atrás o «¡A jugar!»).
      off = () => {
        hub.listeners.delete(listener);
        hub.dropInvites();
      };
      const wrap = h(
        'div',
        { class: 'lobby' },
        left,
        h(
          'div',
          { class: 'lobby-right' },
          h('h2', {}, 'Cada uno con su móvil'),
          h('p', { class: 'lobby-help' }, 'Móviles y tele en la misma wifi de casa. Sin instalar nada.'),
          rows,
          actions,
        ),
      );
      showQr(nextSeat());
      return wrap;
    }, { cls: 'lobby-dialog' })
    .then((v) => {
      off();
      return v === true;
    });
}
