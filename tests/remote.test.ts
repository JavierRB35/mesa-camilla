import { describe, expect, it } from 'vitest';
import { allReady, create, fakeMarks, forgottenMarks, missedMarks, DEFAULT_VARIANTS, lastBall, remoteClaim, remoteDraw, remoteMark, remoteReady, type BState } from '../src/games/bingo/rules';
import { cleanName, RemoteHub, type JoinRequest, type RemoteGame } from '../src/remote/hub';
import type { RemoteReq, RemoteRes } from '../src/remote/protocol';

let n = 0;
function req(method: string, path: string, body?: unknown, auth = '', query = ''): RemoteReq {
  return { id: String(++n), method, path, query, auth: auth ? `Bearer ${auth}` : '', body: body === undefined ? '' : JSON.stringify(body) };
}

/** Vincula un móvil al asiento y devuelve su sesión. */
async function link(hub: RemoteHub, seat: number): Promise<string> {
  let jr: JoinRequest | null = null;
  hub.listeners.add({ joinRequested: (r) => (jr = r) });
  const inv = hub.invite(seat);
  const j = (await hub.handle(req('POST', '/v1/join', { invite: inv }))).body as { pending: string; digits: string };
  expect(jr!.digits).toBe(j.digits);
  expect((await hub.handle(req('POST', '/v1/claim', {}, j.pending))).status).toBe(202);
  hub.decide(jr!.requestId, true);
  const c = await hub.handle(req('POST', '/v1/claim', {}, j.pending));
  expect(c.status).toBe(200);
  return (c.body as { session: string }).session;
}

describe('centro de móviles', () => {
  it('una invitación vale una sola vez y la tele confirma con las cuatro cifras', async () => {
    const hub = new RemoteHub();
    hub.open('mesa');
    const inv = hub.invite(0);
    const a = await hub.handle(req('POST', '/v1/join', { invite: inv }));
    expect(a.status).toBe(200);
    expect((a.body as { digits: string }).digits).toMatch(/^\d{4}$/);
    // El mismo QR escaneado por otro móvil ya no vale.
    expect((await hub.handle(req('POST', '/v1/join', { invite: inv }))).status).toBe(410);
    // Una credencial pendiente no puede leer la vista.
    const pending = (a.body as { pending: string }).pending;
    expect((await hub.handle(req('GET', '/v1/view', undefined, pending))).status).toBe(401);
  });

  it('rechazar obliga a pedir otro código', async () => {
    const hub = new RemoteHub();
    hub.open('mesa');
    let jr: JoinRequest | null = null;
    hub.listeners.add({ joinRequested: (r) => (jr = r) });
    const j = (await hub.handle(req('POST', '/v1/join', { invite: hub.invite(1) }))).body as { pending: string };
    hub.decide(jr!.requestId, false);
    expect((await hub.handle(req('POST', '/v1/claim', {}, j.pending))).status).toBe(410);
    expect(hub.isLinked(1)).toBe(false);
  });

  it('cada móvil recibe solo su vista y un móvil nuevo revoca al anterior', async () => {
    const hub = new RemoteHub();
    hub.open('mesa');
    const game: RemoteGame = { onCommand: () => ({ ok: true }), viewFor: (seat) => ({ mine: seat }) };
    hub.game = game;
    hub.phase = 'game';
    const s0 = await link(hub, 0);
    const s1 = await link(hub, 1);
    const v0 = (await hub.handle(req('GET', '/v1/view', undefined, s0, 'after=0'))).body as { game: { mine: number } };
    const v1 = (await hub.handle(req('GET', '/v1/view', undefined, s1, 'after=0'))).body as { game: { mine: number } };
    expect(v0.game.mine).toBe(0);
    expect(v1.game.mine).toBe(1);
    const again = await link(hub, 0);
    expect((await hub.handle(req('GET', '/v1/view', undefined, s0, 'after=0'))).status).toBe(401);
    expect((await hub.handle(req('GET', '/v1/view', undefined, again, 'after=0'))).status).toBe(200);
  });

  it('la espera larga se despierta al publicar', async () => {
    const hub = new RemoteHub();
    hub.open('mesa');
    const s = await link(hub, 0);
    const rev = hub.rev;
    const p = hub.handle(req('GET', '/v1/view', undefined, s, `after=${rev}`));
    hub.publish();
    const r = (await p) as RemoteRes;
    expect(r.status).toBe(200);
    expect((r.body as { rev: number }).rev).toBeGreaterThan(rev);
  });

  it('tras reiniciarse la tele, un móvil con un número viejo recibe la vista al momento', async () => {
    const hub = new RemoteHub();
    hub.open('mesa');
    const s = await link(hub, 0);
    const r = (await hub.handle(req('GET', '/v1/view', undefined, s, `after=${hub.rev + 40}`))) as RemoteRes;
    expect(r.status).toBe(200);
  });

  it('una orden repetida devuelve el mismo acuse sin aplicarse dos veces', async () => {
    const hub = new RemoteHub();
    hub.open('mesa');
    let count = 0;
    hub.game = { onCommand: () => ({ ok: true, n: ++count }), viewFor: () => null };
    hub.phase = 'game';
    const s = await link(hub, 2);
    const a = await hub.handle(req('POST', '/v1/cmd', { commandId: 'x1', cmd: { t: 'ready', drawId: 3 } }, s));
    const b = await hub.handle(req('POST', '/v1/cmd', { commandId: 'x1', cmd: { t: 'ready', drawId: 3 } }, s));
    expect(count).toBe(1);
    expect(b).toEqual(a);
    expect((await hub.handle(req('POST', '/v1/cmd', { commandId: 'x1', cmd: { t: 'ready', drawId: 4 } }, s))).status).toBe(409);
  });

  it('el nombre se limpia y se limita a 16 letras', () => {
    expect(cleanName('  María   José ')).toBe('María José');
    expect(cleanName('José')).toBe('José');
    expect(cleanName('')).toBeNull();
    expect(cleanName('a'.repeat(17))).toBeNull();
    expect(cleanName('Ana\u0000')).toBe('Ana');
    expect(cleanName(42)).toBeNull();
  });

  it('al cerrar la mesa el móvil espera la siguiente y se sienta solo en el asiento con su nombre', async () => {
    const hub = new RemoteHub();
    hub.seatInfo = (seat) => ({ seat, label: ['Javier', 'Mar', 'Abuela'][seat], name: '', color: '#888', dark: '#444', colorName: '', shape: '', shapeName: '' });
    hub.open('mesa');
    const s = await link(hub, 1);
    hub.close();
    // No puede jugar en la mesa cerrada, pero sigue unido: ve que espera la siguiente partida.
    expect((await hub.handle(req('POST', '/v1/cmd', { commandId: 'a', cmd: { t: 'x' } }, s))).status).toBe(409);
    const w = await hub.handle(req('GET', '/v1/view', undefined, s, 'after=0'));
    expect(w.status).toBe(200);
    expect((w.body as { waiting?: boolean }).waiting).toBe(true);
    // Otra mesa en la que «Mar» se sienta en el asiento 2: entra sola, con el mismo móvil.
    hub.seatInfo = (seat) => ({ seat, label: ['Abuela', 'Javier', 'mar'][seat], name: '', color: '#888', dark: '#444', colorName: '', shape: '', shapeName: '' });
    hub.open('otra');
    expect(hub.adopt([0, 1, 2].map((seat) => ({ seat, name: hub.seatInfo(seat).label })))).toEqual([2]);
    expect(hub.isLinked(2)).toBe(true);
    const v = await hub.handle(req('GET', '/v1/view', undefined, s, 'after=0'));
    expect(v.status).toBe(200);
    expect((v.body as { seat: { seat: number } }).seat.seat).toBe(2);
    // Un nombre que no estaba no se lleva a nadie.
    expect(hub.adopt([{ seat: 0, name: 'Tío' }])).toEqual([]);
  });
});

function fresh(seats = 2, cartones: 1 | 2 = 1): BState {
  return create(seats, { ...DEFAULT_VARIANTS, marcar: 'ok', movil: true, cartones }, 1234);
}

/** Saca bolas hasta que salga un número del cartón `card`. */
function drawUntilIn(s: BState, card: number): BState {
  while (!s.cards[card].nums.includes(lastBall(s))) s = remoteDraw(s, []);
  return s;
}

describe('bingo con móviles', () => {
  it('se puede tachar lo que no ha salido, pero la tele lo descubre al cantar', () => {
    let s = remoteDraw(fresh(), []);
    const card = s.cards.findIndex((c) => c.owner === 0);
    expect(remoteMark(s, 1, card, s.cards[card].nums.findIndex(Boolean)).res).toBe('bad');
    // Tacha la primera fila entera, haya salido o no.
    const row = Array.from({ length: 9 }, (_, i) => i).filter((i) => s.cards[card].nums[i]);
    for (const i of row) s = remoteMark(s, 0, card, i).state;
    expect(remoteMark(s, 0, card, row[0]).res).toBe('dup');
    expect(fakeMarks(s, 0).length).toBeGreaterThan(0);
    const r = remoteClaim(s, 0, 'linea');
    expect(r.res).toBe('wrong');
    expect(r.state.ducks![0]).toBe(1);
    // Destachar también vale.
    const off = remoteMark(r.state, 0, card, row[0], false);
    expect(off.res).toBe('ok');
    expect(off.state.cards[card].marked[row[0]]).toBe(false);
  });

  it('el aviso «Revisa el cartón» no delata la bola que acaba de salir', () => {
    let s = remoteDraw(fresh(), []);
    const card = s.cards.findIndex((c) => c.owner === 0);
    s = drawUntilIn(s, card);
    const now = lastBall(s);
    // Recién salida y sin tachar: cuenta como pendiente, pero no como olvidada.
    expect(missedMarks(s, 0)).toContain(now);
    expect(forgottenMarks(s, 0)).not.toContain(now);
    // En cuanto sale otra bola, la que no tachó ya sí se avisa.
    s = remoteDraw(s, []);
    expect(forgottenMarks(s, 0)).toContain(now);
  });

  it('la bola siguiente espera al OK de todos', () => {
    let s = remoteDraw(fresh(3), []);
    for (const seat of [0, 1, 2]) {
      // Aunque se le pase tachar, su OK vale; el móvil solo le avisa con suavidad.
      for (const c of s.cards)
        if (c.owner === seat && c.nums.includes(lastBall(s))) expect(missedMarks(s, seat)).toContain(lastBall(s));
      expect(allReady(s)).toBe(false);
      const r = remoteReady(s, seat, s.drawn);
      expect(r.res).toBe('ok');
      s = r.state;
    }
    expect(allReady(s)).toBe(true);
    // Un OK atrasado no vale para la bola nueva.
    const before = s.drawn;
    s = remoteDraw(s, []);
    expect(remoteReady(s, 0, before).res).toBe('old');
    expect(allReady(s)).toBe(false);
  });

  it('canto mal: pato y silencio hasta la próxima bola; adelantado: sin castigo', () => {
    let s = remoteDraw(fresh(), []);
    const bad = remoteClaim(s, 0, 'linea');
    expect(bad.res).toBe('wrong');
    s = bad.state;
    expect(remoteClaim(s, 0, 'linea').res).toBe('muted');
    expect(remoteClaim(s, 0, 'bingo').res).toBe('early');
    s = remoteDraw(s, []);
    expect(s.q!.muted).toEqual([]);
    // Jugador 1 completa una fila y canta: gana; el 0 llega tarde sin castigo.
    const card = s.cards.findIndex((c) => c.owner === 1);
    const row = s.cards[card].nums.slice(0, 9).filter(Boolean);
    while (!row.every((x) => s.order.slice(0, s.drawn).includes(x))) s = remoteDraw(s, []);
    for (const x of row) s = remoteMark(s, 1, card, s.cards[card].nums.indexOf(x)).state;
    const win = remoteClaim(s, 1, 'linea');
    expect(win.res).toBe('won');
    expect(win.state.points[1]).toBe(1);
    expect(win.state.stages[win.state.stage]).toBe('bingo');
    const late = remoteClaim(win.state, 0, 'linea');
    expect(late.res).toBe('late');
    expect(late.state.q!.muted).not.toContain(0);
  });

  it('no se suman aciertos de dos cartones distintos', () => {
    let s = fresh(2, 2);
    const mine = s.cards.map((c, i) => (c.owner === 0 ? i : -1)).filter((i) => i >= 0);
    // Cuatro números de la primera fila de cada cartón, nunca cinco del mismo.
    const pickRow = (i: number) => s.cards[i].nums.slice(0, 9).filter(Boolean).slice(0, 4);
    const want = [...pickRow(mine[0]), ...pickRow(mine[1])];
    while (!want.every((x) => s.order.slice(0, s.drawn).includes(x))) s = remoteDraw(s, []);
    for (const i of mine) for (const x of pickRow(i)) s = remoteMark(s, 0, i, s.cards[i].nums.indexOf(x)).state;
    expect(remoteClaim(s, 0, 'linea').res).toBe('wrong');
  });

  it('la máquina tacha sola al sacar bola', () => {
    let s = fresh();
    s = remoteDraw(s, [1]);
    while (!s.cards[1].nums.includes(lastBall(s))) s = remoteDraw(s, [1]);
    expect(s.cards[1].marked[s.cards[1].nums.indexOf(lastBall(s))]).toBe(true);
  });
});

describe('entrar sin cámara y móviles conocidos', () => {
  const dev = 'ab'.repeat(16);
  async function linkByCode(hub: RemoteHub, seat: number, device: string): Promise<{ session: string; known: string | null }> {
    let jr: JoinRequest | null = null;
    const l = { joinRequested: (r: JoinRequest) => (jr = r) };
    hub.listeners.add(l);
    hub.invite(seat);
    const j = await hub.handle(req('POST', '/v1/join', { code: hub.codeFor(seat), device }));
    expect(j.status).toBe(200);
    const pending = (j.body as { pending: string }).pending;
    const got = jr as JoinRequest | null;
    hub.decide(got!.requestId, true);
    const c = await hub.handle(req('POST', '/v1/claim', {}, pending));
    hub.listeners.delete(l);
    return { session: (c.body as { session: string }).session, known: got!.known };
  }

  it('el número de cuatro cifras vale como el QR, una sola vez', async () => {
    const hub = new RemoteHub();
    hub.open('t1');
    const { session, known } = await linkByCode(hub, 0, dev);
    expect(session).toMatch(/^[0-9a-f]+$/);
    expect(known).toBeNull();
    expect(hub.codeFor(0)).toBe('');
  });

  it('un número equivocado no entra y tantear mucho bloquea', async () => {
    const hub = new RemoteHub();
    hub.open('t2');
    hub.invite(0);
    const good = hub.codeFor(0);
    const bad = good === '0000' ? '0001' : '0000';
    for (let i = 0; i < 8; i++) expect((await hub.handle(req('POST', '/v1/join', { code: bad }))).status).toBe(410);
    expect((await hub.handle(req('POST', '/v1/join', { code: good }))).status).toBe(429);
  });

  it('la tele recuerda el nombre del móvil y lo sienta con un toque', async () => {
    globalThis.localStorage?.clear?.();
    const hub = new RemoteHub();
    hub.open('t3');
    const named: string[] = [];
    hub.listeners.add({ named: (_s, n) => named.push(n) });
    const { session } = await linkByCode(hub, 0, dev);
    // Sin conocer el móvil, «Sentarme» no vale.
    expect((await hub.handle(req('POST', '/v1/hello', { device: 'cd'.repeat(16) }))).status).toBe(404);
    await hub.handle(req('POST', '/v1/cmd', { commandId: 'n1', cmd: { t: 'name', name: 'Javi' } }, session));
    // Otra mesa: el mismo móvil pide sitio sin código y la tele ya sabe quién es.
    hub.close();
    hub.open('t4');
    expect((await hub.handle(req('POST', '/v1/hello', { device: dev }))).status).toBe(409);
    let jr: JoinRequest | null = null;
    hub.listeners.add({ joinRequested: (r) => (jr = r) });
    hub.invite(1);
    const r = await hub.handle(req('POST', '/v1/hello', { device: dev }));
    expect(r.status).toBe(200);
    // Móvil conocido: entra sin cuatro cifras (la tele no pregunta) y con su nombre.
    expect(jr).toBeNull();
    const s2 = (r.body as { session: string }).session;
    expect((await hub.handle(req('GET', '/v1/view', undefined, s2, 'after=0'))).status).toBe(200);
    expect(hub.isLinked(1)).toBe(true);
    expect(hub.deviceAt(1)).toBe(dev);
    expect(hub.needName.has(1)).toBe(false);
    expect(named.at(-1)).toBe('Javi');
  });
});

describe('la mesa de la tarde', () => {
  const info = (names: string[], shapes = ['circulo', 'cuadrado', 'triangulo']) => (seat: number) => ({ seat, label: names[seat], name: names[seat], color: '#888', dark: '#444', colorName: '', shape: shapes[seat] ?? 'circulo', shapeName: '' });
  async function linked(hub: RemoteHub, seat: number, device: string): Promise<string> {
    let jr: JoinRequest | null = null;
    const l = { joinRequested: (r: JoinRequest) => (jr = r) };
    hub.listeners.add(l);
    const j = (await hub.handle(req('POST', '/v1/join', { invite: hub.invite(seat), device }))).body as { pending: string };
    hub.decide((jr as JoinRequest | null)!.requestId, true);
    hub.listeners.delete(l);
    return ((await hub.handle(req('POST', '/v1/claim', {}, j.pending))).body as { session: string }).session;
  }
  const view = async (hub: RemoteHub, s: string) => (await hub.handle(req('GET', '/v1/view', undefined, s, 'after=0'))).body as { ask?: string; sitting?: boolean; waiting?: boolean };

  it('de la Oca en pausa a Cuatro en raya sin esperar al cierre, con un móvil nuevo y otro en espera', async () => {
    const hub = new RemoteHub();
    hub.seatInfo = info(['Ana', 'Mar', 'Luis', 'Eva']);
    hub.open('oca');
    hub.paused = true;
    const devices = ['a', 'b', 'c', 'd'].map(x => x.repeat(32));
    const a = await linked(hub, 0, devices[0]);
    const b = await linked(hub, 1, devices[1]);
    const c = await linked(hub, 2, devices[2]);
    const old = hub.rev;
    const pending = hub.handle(req('GET', '/v1/view', undefined, a, 'after=' + old));
    hub.callTable('Cuatro en raya');
    expect((await pending).status).toBe(204);
    for (const token of [a, b, c]) {
      const poll = () => hub.handle(req('GET', '/v1/view', undefined, token, 'after=' + old));
      const first = await poll();
      expect(first.body).toMatchObject({ ask: 'Cuatro en raya' });
      expect(await poll()).toEqual(first); // respuesta perdida
      expect((await view(hub, token)).ask).toBe('Cuatro en raya'); // recarga
    }
    for (const token of [a, b]) await hub.handle(req('POST', '/v1/sit', { sit: true }, token));
    hub.callTable(null);
    hub.open('raya');
    expect(hub.paused).toBe(false);
    expect(hub.adopt([{ seat: 1, device: devices[0], name: 'Ana' }, { seat: 0, device: devices[1], name: 'Mar' }])).toEqual([1, 0]);
    const d = await linked(hub, 2, devices[3]);
    expect(await view(hub, a)).toMatchObject({ seat: { seat: 1 } });
    expect(await view(hub, b)).toMatchObject({ seat: { seat: 0 } });
    expect(await view(hub, d)).toMatchObject({ seat: { seat: 2 } });
    expect((await view(hub, c)).waiting).toBe(true);
    hub.callTable('Parchís');
    for (const token of [a, b, c, d]) expect((await view(hub, token)).ask).toBe('Parchís');
  });

  it('al preparar otro juego cada móvil pregunta si se sienta; «Sí» entra solo y «Hoy no» se levanta', async () => {
    globalThis.localStorage?.clear?.();
    const hub = new RemoteHub();
    hub.seatInfo = info(['Javi', 'Mar']);
    hub.open('m1');
    const a = await linked(hub, 0, 'a'.repeat(32));
    const b = await linked(hub, 1, 'b'.repeat(32));
    hub.close();
    let changes = 0;
    hub.listeners.add({ table: () => changes++ });
    hub.callTable('Parchís');
    expect((await view(hub, a)).ask).toBe('Parchís');
    // «Sí, me siento»: aparece en «¿Quién juega?» con su color y su forma.
    expect((await hub.handle(req('POST', '/v1/sit', { sit: true }, a))).status).toBe(200);
    expect((await view(hub, a)).sitting).toBe(true);
    expect(hub.sittingPhones()).toEqual([{ device: 'a'.repeat(32), name: 'Javi', identity: 0 }]);
    // «Hoy no»: se suelta de la mesa.
    expect((await hub.handle(req('POST', '/v1/sit', { sit: false }, b))).status).toBe(200);
    expect((await hub.handle(req('GET', '/v1/view', undefined, b, 'after=0'))).status).toBe(401);
    expect(changes).toBeGreaterThanOrEqual(3);
    // Empieza la partida: se sienta por su móvil aunque el asiento tenga otro nombre.
    hub.callTable(null);
    hub.seatInfo = info(['Abuela', 'Javier']);
    hub.open('m2');
    expect(hub.adopt([{ seat: 0, name: 'Abuela' }, { seat: 1, name: 'Javier', device: 'a'.repeat(32) }])).toEqual([1]);
  });

  it('quien dijo «Hoy no» vuelve con «Sentarme», sin cifras, mientras la tele prepara partida', async () => {
    globalThis.localStorage?.clear?.();
    const hub = new RemoteHub();
    hub.seatInfo = info(['Javi', 'Mar'], ['circulo', 'estrella']);
    hub.open('m3');
    const s = await linked(hub, 1, 'c'.repeat(32));
    await hub.handle(req('POST', '/v1/cmd', { commandId: 'n', cmd: { t: 'name', name: 'Mar' } }, s));
    hub.close();
    hub.callTable('Oca');
    await hub.handle(req('POST', '/v1/sit', { sit: false }, s));
    expect(hub.sittingPhones()).toEqual([]);
    hub.callTable(null);
    // Sin partida en preparación, «Sentarme» no tiene adónde ir.
    expect((await hub.handle(req('POST', '/v1/hello', { device: 'c'.repeat(32) }))).status).toBe(409);
    hub.callTable('Damas');
    const r = await hub.handle(req('POST', '/v1/hello', { device: 'c'.repeat(32) }));
    expect(r.status).toBe(200);
    expect((await view(hub, (r.body as { session: string }).session)).sitting).toBe(true);
    // Con su color y forma de antes (estrella = 5).
    expect(hub.sittingPhones()).toEqual([{ device: 'c'.repeat(32), name: 'Mar', identity: 5 }]);
  });
});

describe('asiento libre por inactividad', () => {
  it('el móvil de antes vale hasta que la tele acepta otro, y entonces deja de valer', async () => {
    const hub = new RemoteHub();
    hub.open('t-libre');
    let jr: JoinRequest | null = null;
    const seen: (boolean | undefined)[] = [];
    hub.listeners.add({ joinRequested: (r) => (jr = r), linked: (_s, same) => seen.push(same) });
    const link = async (device: string) => {
      const j = (await hub.handle(req('POST', '/v1/join', { invite: hub.invite(0), device }))).body as { pending: string };
      hub.decide(jr!.requestId, true);
      return ((await hub.handle(req('POST', '/v1/claim', {}, j.pending))).body as { session: string }).session;
    };
    const a = await link('a'.repeat(32));
    // El de antes sigue vinculado mientras se enseña el QR de su asiento.
    hub.invite(0);
    expect((await hub.handle(req('GET', '/v1/view', undefined, a, 'after=0'))).status).toBe(200);
    const b = await link('b'.repeat(32));
    expect(seen).toEqual([false, false]);
    expect((await hub.handle(req('GET', '/v1/view', undefined, a, 'after=0'))).status).toBe(401);
    expect((await hub.handle(req('GET', '/v1/view', undefined, b, 'after=0'))).status).toBe(200);
    // El mismo móvil que vuelve no es otra persona.
    await link('b'.repeat(32));
    expect(seen[2]).toBe(true);
  });
});

describe('cambiar de juego sin reconectar', () => {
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
  const view = async (hub: RemoteHub, s: string, after = 0) => (await hub.handle(req('GET', '/v1/view', undefined, s, `after=${after}`))).body as { rev: number; ask?: string; sitting?: boolean; missed?: string; benched?: boolean; next?: string };
  const A = 'a'.repeat(32);
  const B = 'b'.repeat(32);

  it('la pregunta llega al instante a un móvil que estaba esperando', async () => {
    globalThis.localStorage?.clear?.();
    const hub = new RemoteHub();
    hub.seatInfo = info(['Javi']);
    hub.open('c1');
    const a = await linked(hub, 0, A);
    hub.close();
    const w = await view(hub, a);
    // El móvil está esperando cambios (consulta larga) y la tele empieza a preparar otro juego.
    const pending = hub.handle(req('GET', '/v1/view', undefined, a, `after=${w.rev}`));
    hub.callTable('Oca');
    expect((await pending).status).toBe(204);
    expect((await view(hub, a, w.rev)).ask).toBe('Oca');
  });

  it('quien no contesta antes de empezar sabe que esta vez juegan sin él; quien dijo sí entra solo', async () => {
    globalThis.localStorage?.clear?.();
    const hub = new RemoteHub();
    hub.seatInfo = info(['Javi', 'Mar']);
    hub.open('c2');
    const a = await linked(hub, 0, A);
    const b = await linked(hub, 1, B);
    hub.close();
    hub.callTable('Parchís');
    await hub.handle(req('POST', '/v1/sit', { sit: true }, a));
    expect(hub.tablePhones().map((p) => p.state).sort()).toEqual(['pregunta', 'si']);
    hub.begin('Parchís', [A]);
    expect((await view(hub, a)).missed).toBeUndefined();
    expect((await view(hub, b)).missed).toBe('Parchís');
    hub.open('c3');
    expect(hub.adopt([{ seat: 0, name: 'Javi', device: A }])).toEqual([0]);
    // El siguiente juego le vuelve a preguntar, sin aviso viejo.
    hub.callTable('Damas');
    const v = await view(hub, b);
    expect(v.ask).toBe('Damas');
    expect(v.missed).toBeUndefined();
  });

  it('volver atrás en la tele no borra el «Sí» al mismo juego; otro juego se pregunta otra vez', async () => {
    globalThis.localStorage?.clear?.();
    let t = 1_000_000;
    const hub = new RemoteHub(() => t);
    hub.seatInfo = info(['Javi']);
    hub.open('c6');
    const a = await linked(hub, 0, A);
    hub.close();
    hub.callTable('Damas');
    await hub.handle(req('POST', '/v1/sit', { sit: true }, a));
    hub.callTable(null);
    expect((await view(hub, a)).sitting).toBe(true);
    hub.callTable('Damas');
    expect((await view(hub, a)).sitting).toBe(true);
    expect(hub.sittingPhones().map((p) => p.device)).toEqual([A]);
    // Otro juego: se le pregunta otra vez.
    hub.callTable(null);
    hub.callTable('La Oca');
    expect((await view(hub, a)).ask).toBe('La Oca');
    await hub.handle(req('POST', '/v1/sit', { sit: true }, a));
    // Mucho después, en otra preparación, se le vuelve a preguntar.
    hub.callTable(null);
    t += 11 * 60_000;
    hub.callTable('Parchís');
    expect((await view(hub, a)).ask).toBe('Parchís');
  });

  it('si la tele quita su asiento, el móvil lo sabe y puede pedir sitio otra vez', async () => {
    globalThis.localStorage?.clear?.();
    const hub = new RemoteHub();
    hub.seatInfo = info(['Javi']);
    hub.open('c4');
    const a = await linked(hub, 0, A);
    hub.close();
    hub.callTable('Oca');
    await hub.handle(req('POST', '/v1/sit', { sit: true }, a));
    hub.unsit(A);
    const v = await view(hub, a);
    expect(v.benched).toBe(true);
    expect(hub.sittingPhones()).toEqual([]);
    await hub.handle(req('POST', '/v1/sit', { sit: true }, a));
    expect(hub.sittingPhones().map((p) => p.device)).toEqual([A]);
  });

  it('un móvil que pierde su sesión vuelve solo a su asiento, sin ocupar el de otro', async () => {
    globalThis.localStorage?.clear?.();
    const hub = new RemoteHub();
    hub.seatInfo = info(['Javi', 'Mar']);
    hub.open('c5');
    const a = await linked(hub, 0, A);
    // La tele está llamando al asiento 1 para otra persona: «volver» no se lo queda.
    hub.invite(1);
    const r = await hub.handle(req('POST', '/v1/back', { device: A }));
    expect(r.status).toBe(200);
    expect((r.body as { session: string }).session).toBe(a);
    expect(hub.isLinked(1)).toBe(false);
    // Un móvil desconocido no vuelve por aquí.
    expect((await hub.handle(req('POST', '/v1/back', { device: 'c'.repeat(32) }))).status).toBe(404);
    // Desde la sobremesa recupera su sitio en la mesa.
    hub.close();
    const r2 = await hub.handle(req('POST', '/v1/back', { device: A }));
    expect((r2.body as { session: string }).session).toBe(a);
  });
});
