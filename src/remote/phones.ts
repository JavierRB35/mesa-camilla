/**
 * Lo común de jugar «Cada uno con su móvil» en cualquier juego de turnos: abrir el servidor local,
 * vincular los móviles en la sala, nombres, reconectar a alguien desde la pausa y despedirse al
 * acabar. Cada juego solo pone sus órdenes (`onCommand`) y la vista privada de cada asiento
 * (`viewFor`). El bingo lleva su propia versión (fue el primero) y no usa este módulo.
 */
import type { App } from '../app';
import { IDENTITIES, seatName, type Seat } from '../core/players';
import type { GameView } from '../games/base';
import { openPause } from '../screens/pause';
import { tokenSvg } from '../ui/shapes';
import type { PanelButton, TableConfig } from '../games/types';
import { getHub, type HubListener, type RemoteGame } from './hub';
import { linkPhones } from './lobby';
import type { SeatInfo } from './protocol';
import { startServer, stopServer } from './transport';

/**
 * El asiento `i` acaba de unir un móvil o de poner nombre: se apunta el móvil en el asiento (así se
 * sienta solo en la siguiente partida aunque cambie el nombre) y, si es una ronda de la tarde, también
 * en la tarde, para las rondas que quedan.
 */
export function keepSeat(app: App, tableId: string, cfg: TableConfig, i: number, device: string): void {
  const s = cfg.seats[i];
  if (!s) return;
  if (device && s.device !== device) cfg.seats[i] = { ...s, device };
  const seat = cfg.seats[i];
  const t = app.save.data.tarde;
  if (!t || t.tableId !== tableId || !t.seats[i]) return;
  app.save.update((d) => {
    if (d.tarde && d.tarde.tableId === tableId && d.tarde.seats[i]) d.tarde.seats[i] = { ...d.tarde.seats[i], name: seat.name, fromPhone: seat.fromPhone, device: seat.device };
  });
}

/** Lo que el juego de la tele ofrece a este módulo: la vista, sus órdenes y un aviso de cambios. */
export type PhoneHost = GameView<any> & RemoteGame & { phonesChanged(): void; live(): boolean };

export class PhoneTable {
  hub = getHub();
  base = '';
  private listener: HubListener;
  private sweepTimer: ReturnType<typeof setInterval>;
  private linking = false;
  /** La sala por móviles inactivos sale una vez al abrir la mesa; luego, con «Conectar un móvil». */
  private resumed = false;

  constructor(private g: PhoneHost) {
    this.hub.open(g.table.id);
    this.hub.seatInfo = (i) => this.info(i);
    this.hub.game = g;
    this.listener = {
      linked: (seat, same) => {
        // Quien ya puso nombre en esta mesa no tiene que volver a escribirlo al reconectar. Si se
        // sienta otro móvil en ese sitio, es otra persona: escribe su nombre (o se usa el que la
        // tele ya conoce de ese móvil).
        if (this.g.seat(seat)?.fromPhone && same) this.hub.needName.delete(seat);
        keepSeat(this.g.app, this.g.table.id, this.g.cfg, seat, this.hub.deviceAt(seat));
        this.g.app.saveTable(this.g.table);
        this.g.phonesChanged();
      },
      named: (seat, name) => this.setName(seat, name),
      connection: () => this.g.phonesChanged(),
    };
    this.hub.listeners.add(this.listener);
    this.sweepTimer = setInterval(() => this.hub.sweep(), 5000);
  }

  humans(): number[] {
    return this.g.cfg.seats.map((s, i) => (s.kind === 'persona' ? i : -1)).filter((i) => i >= 0);
  }

  info(i: number): SeatInfo {
    const s = this.g.seat(i);
    const id = IDENTITIES[s.identity];
    return { seat: i, label: s.name.trim() || `Jugador ${i + 1}`, name: s.fromPhone ? s.name : '', color: id.color, dark: id.dark, colorName: id.colorName, shape: id.shape, shapeName: id.shapeName };
  }

  setName(seat: number, raw: string): void {
    const s = this.g.seat(seat);
    if (!s) return;
    let name = raw || s.name.trim() || `Jugador ${seat + 1}`;
    // Dos con el mismo nombre: se distinguen por el color de su asiento.
    if (this.g.cfg.seats.some((o, i) => i !== seat && seatName(o, this.g.cfg.seats).toLowerCase() === name.toLowerCase())) name = `${name} (${IDENTITIES[s.identity].colorName.toLowerCase()})`;
    this.g.cfg.seats[seat] = { ...s, name, fromPhone: true };
    keepSeat(this.g.app, this.g.table.id, this.g.cfg, seat, this.hub.deviceAt(seat));
    this.g.app.saveTable(this.g.table);
    this.g.render();
    this.hub.publish();
  }

  /** Texto corto del estado de un asiento para el panel de la tele. */
  status(i: number): string {
    const seat = this.g.seat(i);
    if (seat.kind === 'maquina') return 'Máquina';
    if (!this.hub.isLinked(i)) return 'Sin móvil';
    if (!this.hub.isOnline(i)) return 'Sin conexión';
    return 'Con su móvil';
  }

  /**
   * Arranca el servidor y vincula a quien falte. true cuando todos tienen su móvil; false si no se
   * pudo (sin red) o se salió de la sala con Atrás: entonces el juego abre la pausa.
   */
  async ensure(): Promise<boolean> {
    if (this.linking) return false;
    if (!this.base) {
      try {
        this.base = await startServer(this.hub);
      } catch (e) {
        await this.g.app.notice('No puedo conectar con los móviles', `${(e as Error).message} Comprobad que la tele está en la wifi o el cable de casa.`, 'Volver');
        return false;
      }
    }
    if (!this.g.live()) return false;
    // Los móviles de la partida anterior se sientan solos en su asiento (por su móvil o su nombre).
    if (this.hub.adopt(this.humans().map((seat) => ({ seat, name: this.info(seat).label, device: this.g.seat(seat).device }))).length) this.hub.publish();
    const unlinked = this.humans().filter((i) => !this.hub.isLinked(i));
    // Móviles vinculados pero sin conexión: siguen siendo suyos, pero otro puede sentarse.
    const idle = this.humans().filter((i) => this.hub.isLinked(i) && !this.hub.isOnline(i));
    if (unlinked.length || (idle.length && !this.resumed)) {
      this.resumed = true;
      this.linking = true;
      try {
        this.hub.publish();
        this.g.standardActions([]);
        this.g.say('Cada uno escanea su código con el móvil.', '', false);
        const ok = await linkPhones(this.g.app, this.hub, this.base, this.humans().map((seat) => ({ seat, identity: this.g.seat(seat).identity })), (i) => this.info(i), idle);
        if (!ok || !this.g.live()) return false;
        // Si no, «Cada uno escanea su código» se quedaba en la tele y en los móviles ya en partida.
        this.g.say('¡Todos conectados! A jugar.', '', false);
      } finally {
        this.linking = false;
      }
    }
    this.hub.phase = 'game';
    this.hub.publish();
    return true;
  }

  /** La pausa de la tele: los móviles ven «En pausa» y no pueden jugar mientras tanto. */
  pause(extras: PanelButton[], after: () => void): void {
    this.hub.paused = true;
    this.hub.publish();
    void openPause(this.g.app, this.g, [{ label: 'Conectar un móvil', key: 'movil', onClick: () => void this.relink(after) }, ...extras]).finally(() => {
      this.hub.paused = false;
      if (!this.g.live()) return;
      this.hub.publish();
      after();
    });
  }

  /** Cambiar de móvil o recuperar a alguien: QR nuevo solo para ese asiento. */
  async relink(after: () => void): Promise<void> {
    const seats = this.humans();
    const i = await this.g.app.choose<number>('¿Qué móvil conectamos?', seats.map((k) => ({ value: k, label: this.g.name(k), sub: this.hub.isOnline(k) ? 'conectado' : 'sin conexión', icon: tokenSvg(this.g.seat(k).identity, 64) })), { cancel: 'Volver' });
    if (i === null) return;
    // El móvil de antes sigue valiendo hasta que la tele acepte el nuevo.
    if (!this.base) {
      after();
      return;
    }
    this.linking = true;
    try {
      this.hub.publish();
      await linkPhones(this.g.app, this.hub, this.base, [{ seat: i, identity: this.g.seat(i).identity }], (k) => this.info(k), [i], true);
    } finally {
      this.linking = false;
    }
    after();
  }

  /** Al pasar un asiento a la máquina, su móvil deja de valer. */
  swapSeat(i: number, seat: Seat): void {
    if (seat.kind === 'maquina') this.hub.revoke(i);
  }

  /** Los móviles de esta mesa vienen de camino: no hace falta la sala aunque tarden un momento en llegar. */
  vienen(): void {
    this.resumed = true;
  }

  /**
   * La mesa sigue, pero los móviles se van un rato a otra cosa (al volante): quedan en la sobremesa, que es
   * donde los recoge un juego de conducir. Al volver, cada uno se sienta solo en su asiento.
   */
  presta(): void {
    this.destroy();
    if (this.hub.tableId === this.g.table.id) this.hub.close();
  }

  destroy(): void {
    clearInterval(this.sweepTimer);
    this.hub.listeners.delete(this.listener);
    const id = this.g.table.id;
    if (this.g.app.save.data.tables.some((t) => t.id === id)) {
      // Guardar y salir: los móviles siguen unidos y ven la pausa hasta volver a esta mesa.
      this.hub.game = null;
      this.hub.phase = 'lobby';
      this.hub.paused = true;
      this.hub.publish();
      return;
    }
    // Partida terminada o abandonada: los móviles ven el resultado un minuto y se cierra todo.
    const last = new Map(this.humans().map((i) => [i, this.g.viewFor(i)]));
    this.hub.game = { onCommand: () => ({ ok: false, msg: 'La partida ha terminado.' }), viewFor: (i) => last.get(i) ?? null };
    this.hub.publish();
    setTimeout(() => {
      if (this.hub.tableId !== id) return;
      this.hub.close();
      // Con móviles en la sobremesa el servidor sigue: así se sientan solos en la siguiente partida.
      if (!this.hub.hasCarry()) void stopServer();
    }, 60_000);
  }
}
