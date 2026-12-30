/**
 * La mesa fija (Javi, 23-12-2026): el móvil se conecta una vez y entra solo en cada juego; las bajas
 * se dan solo desde la tele; la tele recuerda la mesa aunque pasen días o se reinicie.
 */
import { describe, expect, it } from 'vitest';
import { getHub, POLL_MS, RemoteHub, type JoinRequest } from '../src/remote/hub';
import { PhoneTable, type PhoneHost } from '../src/remote/phones';
import type { RemoteReq } from '../src/remote/protocol';

let n = 0;
const req = (method: string, path: string, body?: unknown, auth = '', query = ''): RemoteReq => ({ id: String(++n), method, path, query, auth: auth ? `Bearer ${auth}` : '', body: body === undefined ? '' : JSON.stringify(body) });
const info = (names: string[]) => (seat: number) => ({ seat, label: names[seat], name: names[seat], color: '#888', dark: '#444', colorName: '', shape: ['circulo', 'cuadrado', 'triangulo'][seat] ?? 'circulo', shapeName: '' });
async function linked(hub: RemoteHub, seat: number, device: string): Promise<string> {
  let jr: JoinRequest | null = null;
  const l = { joinRequested: (r: JoinRequest) => (jr = r) };
  hub.listeners.add(l);
  const j = (await hub.handle(req('POST', '/v1/join', { invite: hub.invite(seat), device }))).body as { pending: string };
  hub.decide((jr as JoinRequest | null)!.requestId, true);
  hub.listeners.delete(l);
  return ((await hub.handle(req('POST', '/v1/claim', {}, j.pending))).body as { session: string }).session;
}
type V = { rev: number; sitting?: boolean; missed?: string; benched?: boolean; next?: string; waiting?: boolean; ask?: string };
const view = async (hub: RemoteHub, s: string, after = 0) => (await hub.handle(req('GET', '/v1/view', undefined, s, `after=${after}`))).body as V;
const A = 'a'.repeat(32);
const B = 'b'.repeat(32);

/** Un almacén en memoria para simular que la tele se apaga y se enciende. */
function fakeStorage(): void {
  const m = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear(), key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; } };
}

describe('la mesa fija', () => {
  it('al preparar un juego, el móvil conectado entra solo y al instante, sin preguntas', async () => {
    fakeStorage();
    const hub = new RemoteHub();
    hub.seatInfo = info(['Javi']);
    hub.open('f1');
    const a = await linked(hub, 0, A);
    hub.close();
    const w = await view(hub, a);
    expect(w.waiting).toBe(true);
    // El móvil está esperando cambios (consulta larga) y la tele empieza a preparar otro juego.
    const pending = hub.handle(req('GET', '/v1/view', undefined, a, `after=${w.rev}`));
    hub.callTable('Oca');
    expect((await pending).status).toBe(204);
    const v = await view(hub, a, w.rev);
    expect(v).toMatchObject({ sitting: true, next: 'Oca' });
    expect(v.ask).toBeUndefined();
    expect(hub.sittingPhones().map((p) => p.device)).toEqual([A]);
    // Otro juego distinto: igual, sin contestar nada.
    hub.callTable(null);
    hub.callTable('Damas');
    expect(await view(hub, a)).toMatchObject({ sitting: true, next: 'Damas' });
  });

  it('quien no está conectado sale sin conexión, no tiene asiento y entra solo al volver', async () => {
    fakeStorage();
    let t = 1_000_000;
    const hub = new RemoteHub(() => t);
    hub.seatInfo = info(['Javi', 'Mar']);
    hub.open('f2');
    const a = await linked(hub, 0, A);
    const b = await linked(hub, 1, B);
    hub.close();
    await view(hub, a);
    await view(hub, b);
    // Mar guarda el móvil: deja de preguntar.
    t += POLL_MS * 3;
    await view(hub, a);
    let changes = 0;
    hub.listeners.add({ table: () => changes++ });
    hub.callTable('Parchís');
    expect(hub.tablePhones().map((p) => [p.name, p.online, p.state])).toEqual([['Javi', true, 'si'], ['Mar', false, 'pregunta']]);
    expect(hub.sittingPhones().map((p) => p.name)).toEqual(['Javi']);
    // Vuelve: entra sola y la tele se entera.
    const before = changes;
    expect(await view(hub, b)).toMatchObject({ sitting: true, next: 'Parchís' });
    await Promise.resolve();
    expect(changes).toBeGreaterThan(before);
    expect(hub.sittingPhones().map((p) => p.name)).toEqual(['Javi', 'Mar']);
  });

  it('si la partida empieza sin su móvil, lo sabe, y en el siguiente juego entra solo', async () => {
    fakeStorage();
    const hub = new RemoteHub();
    hub.seatInfo = info(['Javi', 'Mar']);
    hub.open('f3');
    const a = await linked(hub, 0, A);
    const b = await linked(hub, 1, B);
    hub.close();
    hub.callTable('Parchís');
    await view(hub, a);
    await view(hub, b);
    hub.begin('Parchís', [A]);
    expect((await view(hub, a)).missed).toBeUndefined();
    expect((await view(hub, b)).missed).toBe('Parchís');
    hub.open('f3b');
    expect(hub.adopt([{ seat: 0, name: 'Javi', device: A }])).toEqual([0]);
    hub.callTable('Damas');
    const v = await view(hub, b);
    expect(v).toMatchObject({ sitting: true, next: 'Damas' });
    expect(v.missed).toBeUndefined();
  });

  it('el móvil no puede darse de baja: un «no» antiguo no lo suelta', async () => {
    fakeStorage();
    const hub = new RemoteHub();
    hub.seatInfo = info(['Javi']);
    hub.open('f4');
    const a = await linked(hub, 0, A);
    hub.close();
    hub.callTable('Oca');
    await view(hub, a);
    expect((await hub.handle(req('POST', '/v1/sit', { sit: false }, a))).status).toBe(200);
    expect((await hub.handle(req('GET', '/v1/view', undefined, a, 'after=0'))).status).toBe(200);
    expect(hub.tablePhones().map((p) => p.name)).toEqual(['Javi']);
  });

  it('la tele deja a uno fuera de esta partida y lo vuelve a sentar; en el siguiente juego entra solo', async () => {
    fakeStorage();
    const hub = new RemoteHub();
    hub.seatInfo = info(['Javi']);
    hub.open('f5');
    const a = await linked(hub, 0, A);
    hub.close();
    hub.callTable('Oca');
    await view(hub, a);
    hub.unsit(A);
    expect(await view(hub, a)).toMatchObject({ benched: true, next: 'Oca' });
    expect(hub.sittingPhones()).toEqual([]);
    // Sigue preguntando, pero no se cuela otra vez.
    await view(hub, a);
    expect(hub.sittingPhones()).toEqual([]);
    hub.resit(A);
    expect(hub.sittingPhones().map((p) => p.device)).toEqual([A]);
    hub.unsit(A);
    hub.callTable(null);
    hub.callTable('Damas');
    expect(await view(hub, a)).toMatchObject({ sitting: true, next: 'Damas' });
  });

  it('la baja desde la tele saca al móvil de la mesa y la tele lo olvida', async () => {
    fakeStorage();
    const hub = new RemoteHub();
    hub.seatInfo = info(['Javi', 'Mar']);
    hub.open('f6');
    const a = await linked(hub, 0, A);
    const b = await linked(hub, 1, B);
    await hub.handle(req('POST', '/v1/cmd', { commandId: 'n', cmd: { t: 'name', name: 'Mar' } }, b));
    hub.close();
    hub.callTable('Oca');
    await view(hub, a);
    await view(hub, b);
    hub.dropPhone(B);
    expect(hub.sittingPhones().map((p) => p.name)).toEqual(['Javi']);
    expect((await hub.handle(req('GET', '/v1/view', undefined, b, 'after=0'))).status).toBe(401);
    // Ni vuelve solo ni con un toque: tendrá que escanear el código como la primera vez.
    expect((await hub.handle(req('POST', '/v1/back', { device: B }))).status).toBe(404);
    expect((await hub.handle(req('POST', '/v1/hello', { device: B }))).status).toBe(404);
    expect((await view(hub, a)).sitting).toBe(true);
  });

  it('la tele puede quitar de la mesa a un móvil que no está conectado', async () => {
    fakeStorage();
    let t = 1_000_000;
    const hub = new RemoteHub(() => t);
    hub.seatInfo = info(['Javi', 'Mar']);
    hub.open('f9');
    const a = await linked(hub, 0, A);
    const b = await linked(hub, 1, B);
    hub.close();
    t += POLL_MS * 3;
    await view(hub, a);
    hub.callTable('Oca');
    const off = hub.tablePhones().filter((p) => !p.online);
    expect(off.map((p) => p.name)).toEqual(['Mar']);
    hub.dropPhone(off[0].id);
    expect(hub.tablePhones().map((p) => p.name)).toEqual(['Javi']);
    // Cuando su móvil vuelva, ya no está en la mesa ni la tele lo conoce.
    expect((await hub.handle(req('GET', '/v1/view', undefined, b, 'after=0'))).status).toBe(401);
    expect((await hub.handle(req('POST', '/v1/back', { device: B }))).status).toBe(404);
    // Y otra tele encendida después tampoco lo espera.
    expect(new RemoteHub(() => t).hasCarry()).toBe(true);
    const again = new RemoteHub(() => t);
    again.callTable('Oca');
    expect(again.tablePhones().map((p) => p.name)).toEqual(['Javi']);
  });

  it('la tele recuerda la mesa al reiniciarse y días después', async () => {
    fakeStorage();
    let t = 1_000_000;
    const hub = new RemoteHub(() => t);
    hub.seatInfo = info(['Javi', 'Mar']);
    hub.open('f7');
    const a = await linked(hub, 0, A);
    const b = await linked(hub, 1, B);
    hub.close();
    await view(hub, a);
    // Cinco días después se enciende la tele: otro hub, mismo almacén.
    t += 5 * 24 * 60 * 60_000;
    const later = new RemoteHub(() => t);
    expect(later.hasCarry()).toBe(true);
    later.callTable('Dominó');
    expect(later.tablePhones().map((p) => [p.name, p.online])).toEqual([['Javi', false], ['Mar', false]]);
    // Los móviles conservan su sesión: al abrir la mesa entran solos, con su color y su forma.
    expect(await view(later, a)).toMatchObject({ sitting: true, next: 'Dominó' });
    expect(await view(later, b)).toMatchObject({ sitting: true, next: 'Dominó' });
    expect(later.sittingPhones()).toEqual([{ device: A, name: 'Javi', identity: 0 }, { device: B, name: 'Mar', identity: 1 }]);
  });

  it('un móvil conocido que perdió su sesión vuelve solo a la mesa, haya o no partida preparándose', async () => {
    fakeStorage();
    const hub = new RemoteHub();
    hub.seatInfo = info(['Javi']);
    hub.open('f8');
    const a = await linked(hub, 0, A);
    await hub.handle(req('POST', '/v1/cmd', { commandId: 'n', cmd: { t: 'name', name: 'Javi' } }, a));
    hub.close();
    (hub as unknown as { carry: Map<string, unknown> }).carry.clear();
    const r = await hub.handle(req('POST', '/v1/back', { device: A }));
    expect(r.status).toBe(200);
    const s = (r.body as { session: string }).session;
    expect((await view(hub, s)).waiting).toBe(true);
    hub.callTable('Oca');
    expect(await view(hub, s)).toMatchObject({ sitting: true, next: 'Oca' });
  });

  it('al abrir un juego de conducir, los móviles de la mesa pasan al volante, y vuelven al preparar otro', async () => {
    fakeStorage();
    const hub = new RemoteHub();
    hub.seatInfo = info(['Javi']);
    hub.open('f1');
    const a = await linked(hub, 0, A);
    hub.close();
    const w = await view(hub, a);
    const pending = hub.handle(req('GET', '/v1/view', undefined, a, `after=${w.rev}`));
    hub.alVolante('http://192.168.0.12:8790/');
    expect((await pending).status).toBe(204);
    const v = (await view(hub, a, w.rev)) as V & { volante?: string };
    expect(v).toMatchObject({ waiting: true, volante: 'http://192.168.0.12:8790/' });
    // Se sale del juego de conducir: la mesa ya no manda al volante a nadie.
    hub.alVolante('');
    expect(await view(hub, a, v.rev)).not.toHaveProperty('volante');
    hub.callTable('Damas');
    expect(await view(hub, a)).toMatchObject({ sitting: true, next: 'Damas' });
  });

  it('en los tramos de la aventura, los móviles van al volante con la mesa guardada y vuelven a su asiento', async () => {
    fakeStorage();
    const hub = getHub();
    const seats = [A, B].map((device, i) => ({ kind: 'persona', name: ['Javi', 'Mar'][i], identity: i, fromPhone: true, device }));
    const mesa = () => new PhoneTable({ table: { id: 'av' }, cfg: { seats }, seat: (i: number) => seats[i], app: { save: { data: { tables: [{ id: 'av' }] } }, saveTable: () => undefined }, phonesChanged: () => undefined, viewFor: () => null } as unknown as PhoneHost);
    const antes = mesa();
    const s = [await linked(hub, 0, A), await linked(hub, 1, B)];
    expect(hub.hasCarry()).toBe(false);
    antes.presta();
    expect(hub.hasCarry()).toBe(true);
    hub.alVolante('http://192.168.0.12:8790/');
    for (const x of s) expect(await view(hub, x)).toMatchObject({ waiting: true, volante: 'http://192.168.0.12:8790/' });
    // Se acaba el tramo: la misma mesa se abre otra vez y cada móvil recupera su sitio.
    hub.begin('la aventura', [A, B]);
    const despues = mesa();
    hub.alVolante('');
    expect(hub.adopt(seats.map(({ name, device }, seat) => ({ seat, name, device })))).toEqual([0, 1]);
    expect([hub.deviceAt(0), hub.deviceAt(1)]).toEqual([A, B]);
    expect(await view(hub, s[1])).not.toHaveProperty('waiting');
    despues.presta();
    hub.close();
  });
});
