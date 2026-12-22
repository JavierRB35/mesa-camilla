import { describe, expect, it } from 'vitest';
import type { Seat } from '../src/core/players';
import { getHub } from '../src/remote/hub';
import { seatPhones } from '../src/remote/sitting';
import type { RemoteReq } from '../src/remote/protocol';

let n = 0;
const req = (path: string, body: unknown, auth: string): RemoteReq => ({ id: String(++n), method: 'POST', path, query: '', auth: `Bearer ${auth}`, body: JSON.stringify(body) });

describe('«¿Quién juega?» con la mesa de la tarde', () => {
  it('quien se sienta desde el móvil sustituye a los asientos por defecto; las máquinas se quedan', async () => {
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
    expect(seatPhones(seats)).toBe(false);
    await hub.handle(req('/v1/sit', { sit: true }, toks[0]));
    await hub.handle(req('/v1/sit', { sit: true }, toks[1]));
    expect(seatPhones(seats)).toBe(true);
    // «Abuela» (por defecto) se va; «Mar» ya estaba y recibe su móvil; Javi entra con su triángulo rojo.
    expect(seats[0]).toEqual({ kind: 'persona', name: 'Javi', identity: 2, fromPhone: true, device: 'a'.repeat(32) });
    expect(seats[1]?.kind).toBe('maquina');
    expect(seats[2]).toEqual({ kind: 'persona', name: 'Mar', identity: 3, fromPhone: true, device: 'b'.repeat(32) });
    expect(seats[3]).toBeNull();
    // Volver a mirar no cambia nada.
    expect(seatPhones(seats)).toBe(false);
    // Mar se levanta desde su móvil: su asiento queda libre.
    await hub.handle(req('/v1/sit', { sit: false }, toks[1]));
    expect(seatPhones(seats)).toBe(true);
    expect(seats[2]).toBeNull();
    expect(seats[0]?.name).toBe('Javi');
    hub.callTable(null);
  });
});

describe('móviles sin identidad', () => {
  it('uno que dice «Sí» se sienta una sola vez y no hace pasar por sentado a otro', async () => {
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
    hub.callTable('La Oca');
    await hub.handle(req('/v1/sit', { sit: true }, toks[0]));
    const seats: (Seat | null)[] = [null, null, null];
    expect(seatPhones(seats)).toBe(true);
    expect(seats.filter(Boolean).map((s) => s!.name)).toEqual(['Javi']);
    // «¡A jugar!» vuelve a mirar: ya no cambia nada (antes devolvía a «¿Quién juega?» sin fin).
    expect(seatPhones(seats)).toBe(false);
    const { phonesLine } = await import('../src/remote/sitting');
    expect(phonesLine(seats)).toMatch(/^Contestando en su móvil: .*Marta/);
    hub.callTable(null);
  });
});
