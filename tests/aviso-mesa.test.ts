import { describe, expect, it } from 'vitest';
import { getHub } from '../src/remote/hub';
import { readyToStart } from '../src/remote/sitting';
import type { RemoteReq } from '../src/remote/protocol';

let n = 0;
const req = (path: string, body: unknown, auth: string): RemoteReq => ({ id: String(++n), method: 'POST', path, query: '', auth: `Bearer ${auth}`, body: JSON.stringify(body) });

describe('Empezar sin esperar a un móvil', () => {
  it('el aviso «X aún no ha contestado» se cierra solo cuando contesta (aunque sea «Hoy no»)', async () => {
    globalThis.localStorage?.clear?.();
    const hub = getHub();
    hub.seatInfo = (seat) => ({ seat, label: 'Javi', name: 'Javi', color: '#888', dark: '#444', colorName: '', shape: 'rombo', shapeName: '' });
    hub.open('x3');
    let id = '';
    const l = { joinRequested: (r: { requestId: string }) => (id = r.requestId) };
    hub.listeners.add(l);
    const j = (await hub.handle({ ...req('/v1/join', { invite: hub.invite(0), device: 'c'.repeat(32) }, ''), auth: '' })).body as { pending: string };
    hub.decide(id, true);
    hub.listeners.delete(l);
    const tok = ((await hub.handle(req('/v1/claim', {}, j.pending))).body as { session: string }).session;
    hub.close();
    hub.callTable('Escoba');
    let closed = 0;
    let answer: (v: boolean) => void = () => undefined;
    const app = { confirm: () => new Promise<boolean>((r) => (answer = r)), closeAllDialogs: () => (closed++, answer(false)) };
    const ready = readyToStart(app);
    expect(closed).toBe(0);
    await hub.handle(req('/v1/sit', { sit: false }, tok));
    expect(closed).toBe(1);
    expect(await ready).toBe(false);
    hub.callTable(null);
  });
});
