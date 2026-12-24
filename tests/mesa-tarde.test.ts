import { describe, expect, it } from 'vitest';
import type { Seat } from '../src/core/players';
import { getHub } from '../src/remote/hub';
import { phonesLine, seatPhones } from '../src/remote/sitting';
import type { RemoteReq } from '../src/remote/protocol';

let n = 0;
const see = (tok: string) => getHub().handle({ id: String(++n), method: 'GET', path: '/v1/view', query: 'after=0', auth: `Bearer ${tok}`, body: '' });
const req = (path: string, body: unknown, auth: string): RemoteReq => ({ id: String(++n), method: 'POST', path, query: '', auth: `Bearer ${auth}`, body: JSON.stringify(body) });

describe('«¿Quién juega?» con la mesa de la tarde', () => {
  it('los móviles de la mesa sustituyen a los asientos por defecto; las máquinas se quedan', async () => {
    globalThis.localStorage?.clear?.();
    const hub = getHub();
    hub.seatInfo = (seat) => ({ seat, label: ['Javi', 'Mar'][seat], name: ['Javi', 'Mar'][seat], color: '#888', dark: '#444', colorName: '', shape: ['triangulo', 'rombo'][seat], shapeName: '' });
    hub.open('x1');
    const toks: string[] = [];
    for (const [seat, dev] of [[0, 'a'], [1, 'b']] as const) {
      let id = '';
      const l = { joinRequested: (r: { requestId: string }) => (id = r.requestId) };
      hub.listeners.add(l);
      const j = (await hub.handle({ ...req('/v1/join', { invite: hub.invite(seat), device: dev.repeat(32) }, ''), auth: '' })).body as { pending: string };
      hub.decide(id, true);
      hub.listeners.delete(l);
      toks.push(((await hub.handle(req('/v1/claim', {}, j.pending))).body as { session: string }).session);
    }
    hub.close();
    hub.callTable('Parchís');
    const seats: (Seat | null)[] = [
      { kind: 'persona', name: 'Abuela', identity: 0 },
      { kind: 'maquina', name: '', identity: 1, level: 'paseo' },
      { kind: 'persona', name: 'Mar', identity: 4 },
      null,
    ];
    // Los móviles conectados entran solos, sin contestar nada.
    await see(toks[0]);
    await see(toks[1]);
    expect(seatPhones(seats)).toBe(true);
    // «Abuela» (por defecto) se va; «Mar» ya estaba y recibe su móvil; Javi entra con su triángulo rojo.
    expect(seats[0]).toEqual({ kind: 'persona', name: 'Javi', identity: 2, fromPhone: true, device: 'a'.repeat(32) });
    expect(seats[1]?.kind).toBe('maquina');
    expect(seats[2]).toEqual({ kind: 'persona', name: 'Mar', identity: 3, fromPhone: true, device: 'b'.repeat(32) });
    expect(seats[3]).toBeNull();
    // Volver a mirar no cambia nada.
    expect(seatPhones(seats)).toBe(false);
    // Un «no» desde el móvil ya no vale: las bajas se dan en la tele.
    await hub.handle(req('/v1/sit', { sit: false }, toks[1]));
    expect(seatPhones(seats)).toBe(false);
    hub.dropPhone('b'.repeat(32));
    expect(seatPhones(seats)).toBe(true);
    expect(seats[2]).toBeNull();
    expect(seats[0]?.name).toBe('Javi');
    hub.callTable(null);
  });
});

describe('móviles sin identidad', () => {
  it('un móvil que manda una identidad no válida no queda en la mesa al acabar la partida', async () => {
    globalThis.localStorage?.clear?.();
    const hub = getHub();
    hub.callTable(null);
    hub.seatInfo = (seat) => ({ seat, label: ['Javi', 'Marta'][seat], name: ['Javi', 'Marta'][seat], color: '#888', dark: '#444', colorName: '', shape: ['triangulo', 'rombo'][seat], shapeName: '' });
    (hub as unknown as { carry: Map<string, unknown> }).carry.clear();
    hub.open('x2');
    const toks: string[] = [];
    for (const [seat, device] of [[0, 'no-es-hex'], [1, 'd'.repeat(32)]] as const) {
      let id = '';
      const l = { joinRequested: (r: { requestId: string }) => (id = r.requestId) };
      hub.listeners.add(l);
      const j = (await hub.handle({ ...req('/v1/join', { invite: hub.invite(seat), device }, ''), auth: '' })).body as { pending: string };
      hub.decide(id, true);
      hub.listeners.delete(l);
      toks.push(((await hub.handle(req('/v1/claim', {}, j.pending))).body as { session: string }).session);
    }
    hub.close();
    // Sin identidad no se le podría reconocer ni dar de baja: tendrá que escanear otra vez.
    expect((await see(toks[0])).status).toBe(401);
    expect((await see(toks[1])).status).toBe(200);
    hub.callTable('La Oca');
    expect(hub.tablePhones().map((p) => p.name)).toEqual(['Marta']);
    hub.callTable(null);
  });
});

describe('seguir una partida guardada', () => {
  async function mesa(names: string[]): Promise<string[]> {
    globalThis.localStorage?.clear?.();
    const hub = getHub();
    hub.callTable(null);
    hub.seatInfo = (seat) => ({ seat, label: names[seat], name: names[seat], color: '#888', dark: '#444', colorName: '', shape: ['triangulo', 'rombo', 'circulo'][seat], shapeName: '' });
    (hub as unknown as { carry: Map<string, unknown> }).carry.clear(); // el hub es único: fuera los móviles de otras pruebas
    hub.open('g' + Math.random());
    const toks: string[] = [];
    for (let seat = 0; seat < names.length; seat++) {
      let id = '';
      const l = { joinRequested: (r: { requestId: string }) => (id = r.requestId) };
      hub.listeners.add(l);
      const j = (await hub.handle({ ...req('/v1/join', { invite: hub.invite(seat), device: String(seat + 7).repeat(32) }, ''), auth: '' })).body as { pending: string };
      hub.decide(id, true);
      hub.listeners.delete(l);
      toks.push(((await hub.handle(req('/v1/claim', {}, j.pending))).body as { session: string }).session);
    }
    hub.close();
    return toks;
  }

  it('el móvil de otra persona no ocupa el asiento de nadie: la partida con el mando sigue como estaba', async () => {
    // El caso de la tele (23-12): Parchís con el mando (Marta, Lucía, Javi, Julián) y solo el móvil de Ana.
    const toks = await mesa(['Ana']);
    const { callTable, seatResumed, resumeLine, strangers, withoutPhone } = await import('../src/remote/sitting');
    const seats: Seat[] = ['Marta', 'Lucía', 'Javi', 'Julián'].map((name, identity) => ({ kind: 'persona', name, identity }));
    const before = JSON.stringify(seats);
    callTable('Parchís de prueba');
    await see(toks[0]);
    expect(seatResumed(seats)).toBe(false);
    expect(JSON.stringify(seats)).toBe(before);
    expect(strangers(seats).map((p) => p.name)).toEqual(['Ana']);
    expect(withoutPhone(seats)).toHaveLength(4);
    expect(resumeLine(seats, false)).toBe('Esta partida se juega con el mando. Para pasarla a los móviles: Menú y «Jugar con los móviles».');
    getHub().callTable(null);
  });

  it('un móvil vuelve solo al asiento con su nombre, sin cambiarle el color', async () => {
    const toks = await mesa(['Javi', 'Ana']);
    const { callTable, seatResumed, strangers, withoutPhone, resumeLine } = await import('../src/remote/sitting');
    const seats: Seat[] = [
      { kind: 'persona', name: 'Marta', identity: 3 },
      { kind: 'persona', name: 'javi', identity: 5 },
      { kind: 'maquina', name: '', identity: 1, level: 'paseo' },
    ];
    callTable('Parchís de prueba 2');
    await see(toks[0]);
    await see(toks[1]);
    // Con el mando y con Marta sin móvil: se avisa de que sigue con el mando.
    expect(resumeLine(seats, false)).toContain('se juega con el mando');
    expect(seatResumed(seats)).toBe(true);
    expect(seats[1]).toMatchObject({ kind: 'persona', name: 'Javi', identity: 5, device: '7'.repeat(32) });
    expect(seats[0]).toEqual({ kind: 'persona', name: 'Marta', identity: 3 });
    expect(seats[2].kind).toBe('maquina');
    // Ana no tiene asiento suyo y Marta se queda sin móvil: eso se decide en la tele.
    expect(strangers(seats).map((p) => p.name)).toEqual(['Ana']);
    expect(withoutPhone(seats).map((s) => s.name)).toEqual(['Marta']);
    expect(seatResumed(seats)).toBe(false);
    getHub().callTable(null);
  });

  it('si todas las personas de la partida tienen su móvil en la mesa, se dice quién entra', async () => {
    const toks = await mesa(['Javi', 'Marta']);
    const { callTable, resumeLine } = await import('../src/remote/sitting');
    const seats: Seat[] = [
      { kind: 'persona', name: 'Marta', identity: 3 },
      { kind: 'persona', name: 'Javi', identity: 5 },
    ];
    callTable('Parchís de prueba 3');
    await see(toks[0]);
    await see(toks[1]);
    expect(resumeLine(seats, false)).toBe('Entran con su móvil: Marta, Javi.');
    // No ha tocado los asientos de verdad.
    expect(seats.every((s) => !s.device)).toBe(true);
    getHub().callTable(null);
  });
});

describe('«¿Quién juega?»: asientos puestos a mano', () => {
  it('un móvil que llega no borra a las personas elegidas a mano; sí a las que la tele propuso', async () => {
    globalThis.localStorage?.clear?.();
    const hub = getHub();
    hub.callTable(null);
    hub.seatInfo = (seat) => ({ seat, label: 'Ana', name: 'Ana', color: '#888', dark: '#444', colorName: '', shape: 'estrella', shapeName: '' });
    (hub as unknown as { carry: Map<string, unknown> }).carry.clear();
    hub.open('p1');
    let id = '';
    const l = { joinRequested: (r: { requestId: string }) => (id = r.requestId) };
    hub.listeners.add(l);
    const j = (await hub.handle({ ...req('/v1/join', { invite: hub.invite(0), device: '9'.repeat(32) }, ''), auth: '' })).body as { pending: string };
    hub.decide(id, true);
    hub.listeners.delete(l);
    const tok = ((await hub.handle(req('/v1/claim', {}, j.pending))).body as { session: string }).session;
    hub.close();
    hub.callTable('Oca de prueba');
    const seats: (Seat | null)[] = [
      { kind: 'persona', name: 'Marta', identity: 0, picked: true },
      { kind: 'persona', name: 'Lucía', identity: 1, picked: true },
      { kind: 'persona', name: 'Abuela', identity: 2 },
      null,
    ];
    await see(tok);
    expect(seatPhones(seats)).toBe(true);
    expect(seats.map((s) => s?.name ?? null)).toEqual(['Marta', 'Lucía', 'Ana', null]);
    hub.callTable(null);
  });
});

describe('detalles tras probar la 1.34.0 en la tele', () => {
  async function unMovil(name: string): Promise<string> {
    globalThis.localStorage?.clear?.();
    const hub = getHub();
    hub.callTable(null);
    hub.seatInfo = (seat) => ({ seat, label: name, name, color: '#888', dark: '#444', colorName: '', shape: 'estrella', shapeName: '' });
    (hub as unknown as { carry: Map<string, unknown> }).carry.clear();
    hub.open('d' + Math.random());
    let id = '';
    const l = { joinRequested: (r: { requestId: string }) => (id = r.requestId) };
    hub.listeners.add(l);
    const j = (await hub.handle({ ...req('/v1/join', { invite: hub.invite(0), device: '9'.repeat(32) }, ''), auth: '' })).body as { pending: string };
    hub.decide(id, true);
    hub.listeners.delete(l);
    const tok = ((await hub.handle(req('/v1/claim', {}, j.pending))).body as { session: string }).session;
    hub.close();
    return tok;
  }

  it('el asiento prestado a un móvil recupera su nombre al volver al mando', async () => {
    const { lendSeat, remoteSeat } = await import('../src/remote/sitting');
    const julian: Seat = { kind: 'persona', name: 'Julián', identity: 3 };
    const ana = lendSeat(julian, { device: '9'.repeat(32), name: 'Ana' });
    expect(ana).toMatchObject({ name: 'Ana', was: 'Julián', identity: 3, device: '9'.repeat(32) });
    expect(remoteSeat(ana)).toEqual(julian);
    // Prestado dos veces seguidas, sigue siendo el de Julián. Y su propio móvil no cambia nada.
    expect(remoteSeat(lendSeat(ana, { device: '8'.repeat(32), name: 'Paco' }))).toEqual(julian);
    expect(lendSeat(julian, { device: '7'.repeat(32), name: 'julian' }).was).toBeUndefined();
  });

  it('«Móvil nuevo» en un asiento libre no quita a quien ya se veía en la mesa', async () => {
    const tok = await unMovil('Ana');
    const { keepSeats } = await import('../src/remote/sitting');
    getHub().callTable('Damas de prueba');
    const seats: (Seat | null)[] = [{ kind: 'persona', name: 'Marta', identity: 0 }, { kind: 'persona', name: 'Lucía', identity: 1 }, null];
    keepSeats(seats);
    await see(tok);
    seatPhones(seats);
    expect(seats.map((s) => s?.name ?? null)).toEqual(['Marta', 'Lucía', 'Ana']);
    getHub().callTable(null);
  });

  it('un móvil sentado que se queda sin conexión deja el asiento, sale en el aviso y vuelve solo', async () => {
    const tok = await unMovil('Ana');
    const hub = getHub() as unknown as { now: () => number; callTable: (g: string | null) => void };
    const real = hub.now;
    let t = real.call(hub);
    hub.now = () => t;
    try {
      hub.callTable('Oca de prueba 2');
      const seats: (Seat | null)[] = [null, null];
      await see(tok);
      seatPhones(seats);
      expect(seats[0]?.name).toBe('Ana');
      expect(phonesLine(seats)).toBe('Móviles: todos en la mesa ✓');
      t += 60_000;
      expect(seatPhones(seats)).toBe(true);
      expect(seats).toEqual([null, null]);
      expect(phonesLine(seats)).toBe('Sin conexión: Ana');
      await see(tok);
      expect(seatPhones(seats)).toBe(true);
      expect(seats[0]?.name).toBe('Ana');
    } finally {
      hub.now = real;
      hub.callTable(null);
    }
  });
});
