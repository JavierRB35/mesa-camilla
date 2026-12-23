import { describe, expect, it } from 'vitest';
import type { Seat } from '../src/core/players';
import { getHub } from '../src/remote/hub';
import { seatPhones } from '../src/remote/sitting';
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
  it('uno conectado se sienta una sola vez y no hace pasar por sentado a otro', async () => {
    globalThis.localStorage?.clear?.();
    const hub = getHub();
    hub.callTable(null);
    hub.seatInfo = (seat) => ({ seat, label: ['Javi', 'Marta'][seat], name: ['Javi', 'Marta'][seat], color: '#888', dark: '#444', colorName: '', shape: ['triangulo', 'rombo'][seat], shapeName: '' });
    hub.open('x2');
    const toks: string[] = [];
    for (const seat of [0, 1]) {
      let id = '';
      const l = { joinRequested: (r: { requestId: string }) => (id = r.requestId) };
      hub.listeners.add(l);
      const j = (await hub.handle({ ...req('/v1/join', { invite: hub.invite(seat), device: 'no-es-hex' }, ''), auth: '' })).body as { pending: string };
      hub.decide(id, true);
      hub.listeners.delete(l);
      toks.push(((await hub.handle(req('/v1/claim', {}, j.pending))).body as { session: string }).session);
    }
    hub.close();
    (hub as unknown as { carry: Map<string, unknown> }).carry.forEach((_c, k, m) => toks.includes(k) || m.delete(k));
    hub.callTable('La Oca');
    await see(toks[0]);
    const seats: (Seat | null)[] = [null, null, null];
    expect(seatPhones(seats)).toBe(true);
    expect(seats.filter(Boolean).map((s) => s!.name)).toEqual(['Javi']);
    // «¡A jugar!» vuelve a mirar: ya no cambia nada (antes devolvía a «¿Quién juega?» sin fin).
    expect(seatPhones(seats)).toBe(false);
    const { phonesLine } = await import('../src/remote/sitting');
    expect(phonesLine(seats)).toBe('Sin conexión: Marta');
    hub.callTable(null);
  });
});

describe('reanudar una partida guardada', () => {
  it('un móvil de la mesa que no estaba en esa partida puede sentarse', async () => {
    globalThis.localStorage?.clear?.();
    const hub = getHub();
    hub.callTable(null);
    hub.seatInfo = (seat) => ({ seat, label: ['Javi', 'Marta'][seat], name: ['Javi', 'Marta'][seat], color: '#888', dark: '#444', colorName: '', shape: ['triangulo', 'rombo'][seat], shapeName: '' });
    (hub as unknown as { carry: Map<string, unknown> }).carry.clear(); // el hub es único: fuera los móviles de otras pruebas
    hub.open('x3');
    const toks: string[] = [];
    for (const seat of [0, 1]) {
      let id = '';
      const l = { joinRequested: (r: { requestId: string }) => (id = r.requestId) };
      hub.listeners.add(l);
      const j = (await hub.handle({ ...req('/v1/join', { invite: hub.invite(seat), device: String(seat + 7).repeat(32) }, ''), auth: '' })).body as { pending: string };
      hub.decide(id, true);
      hub.listeners.delete(l);
      toks.push(((await hub.handle(req('/v1/claim', {}, j.pending))).body as { session: string }).session);
    }
    hub.close();
    const { callTable, seatResumed, resumeLine, pendingPhones } = await import('../src/remote/sitting');
    // Partida guardada jugada con el mando: «Abuela» y la máquina. Al reanudar, los móviles entran.
    const seats: Seat[] = [
      { kind: 'persona', name: 'Abuela', identity: 3 },
      { kind: 'maquina', name: '', identity: 1, level: 'paseo' },
    ];
    callTable('El mercadillo de prueba');
    expect(resumeLine(seats)).toBe('Sin conexión: Javi y Marta');
    const view = (await see(toks[0])).body as { sitting?: boolean; next?: string };
    expect(view).toMatchObject({ sitting: true, next: 'El mercadillo de prueba' });
    await see(toks[1]);
    expect(resumeLine(seats)).toBe('Entran con su móvil: Javi, Marta.');
    expect(seatResumed(seats)).toBe(true);
    // Javi ocupa el asiento de persona sin cambiarle el color; la máquina sigue; Marta no cabe.
    expect(seats[0]).toMatchObject({ kind: 'persona', name: 'Javi', identity: 3, device: '7'.repeat(32) });
    expect(seats[1].kind).toBe('maquina');
    expect(hub.sittingPhones().map((p) => p.name)).toEqual(['Javi']);
    expect(pendingPhones()).toEqual([]);
    expect(seatResumed(seats)).toBe(false);
    hub.callTable(null);
  });
});
