/**
 * Un móvil de mentira que juega a «A ciegas» contra la tele: dibuja, marca quién acierta y vota.
 * Solo usa Node 18 o más, sin navegador. Se lanza uno por jugador, cada uno en su proceso:
 *
 *   node scripts/movil-que-dibuja.mjs http://192.168.0.12:8787 4821 Paca
 *
 * El número es el de cuatro cifras que enseña la tele para ese asiento; después hay que pulsar OK en
 * el mando («Vincular») y sale el número del siguiente. Con todos dentro, «¡A jugar!».
 *
 * CAPTURA: orden que se ejecuta una vez, 7 s después de empezar a repetirse el primer dibujo suyo
 * que salga en la tele (la cuenta va por 17 y el dibujo, casi entero). Por ejemplo:
 *   CAPTURA='adb -s 192.168.0.12:5555 exec-out screencap -p > dibujo-paca.png' node scripts/…
 */
import { exec } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const [url, code, nombre = 'Paca'] = process.argv.slice(2);
if (!url || !/^\d{4}$/.test(code ?? '')) {
  console.error('Uso: node scripts/movil-que-dibuja.mjs http://IP:8787 1234 Nombre');
  process.exit(1);
}
const BASE = url.replace(/\/$/, '');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const di = (...x) => console.log(new Date().toISOString().slice(11, 19), nombre, ...x);

let sesion = '';
async function api(metodo, ruta, cuerpo, pase = sesion) {
  const r = await fetch(BASE + ruta, {
    method: metodo,
    headers: { ...(cuerpo ? { 'Content-Type': 'application/json' } : {}), ...(pase ? { Authorization: `Bearer ${pase}` } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const t = r.status === 204 ? '' : await r.text();
  return { status: r.status, data: t ? JSON.parse(t) : null };
}
let n = 0;
async function manda(cmd) {
  const commandId = `${Date.now().toString(36)}-${++n}`;
  for (let i = 0; i < 20; i++) {
    const r = await api('POST', '/v1/cmd', { commandId: i ? `${commandId}-${i}` : commandId, cmd });
    if (!r.data?.retry) return r.data ?? { ok: false };
    await espera(500);
  }
  return { ok: false, msg: 'la tele sigue en pausa' };
}

// ---------- Dibujos ----------
const curva = (k, f) => Array.from({ length: k }, (_, i) => f(i / (k - 1)));
const recta = (a, b, k = 14) => curva(k, (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
const aro = (x, y, r, k = 40) => curva(k, (t) => [x + r * Math.cos(t * 6.283), y + r * Math.sin(t * 6.283)]);
const DIBUJOS = [
  // Un gato: cabeza, orejas, ojos de un toque y boca.
  [aro(500, 520, 230), [...recta([330, 360], [350, 170]), ...recta([350, 170], [450, 300])], [...recta([550, 300], [650, 170]), ...recta([650, 170], [670, 360])], [[420, 470]], [[580, 470]], curva(16, (t) => [400 + 200 * t, 610 + 50 * Math.sin(t * 3.14)])],
  // Una casa con su puerta.
  [[...recta([250, 750], [250, 420]), ...recta([250, 420], [500, 200]), ...recta([500, 200], [750, 420]), ...recta([750, 420], [750, 750]), ...recta([750, 750], [250, 750])], [...recta([440, 750], [440, 560]), ...recta([440, 560], [560, 560]), ...recta([560, 560], [560, 750])]],
  // Un pez.
  [curva(50, (t) => [450 + 230 * Math.cos(t * 6.283), 500 + 140 * Math.sin(t * 6.283)]), [...recta([670, 500], [830, 380]), ...recta([830, 380], [830, 620]), ...recta([830, 620], [670, 500])], [[340, 460]]],
  // Una flor.
  [curva(80, (t) => [500 + 190 * Math.cos(t * 6.283 * 3) * Math.cos(t * 6.283), 350 + 190 * Math.cos(t * 6.283 * 3) * Math.sin(t * 6.283)]), recta([500, 400], [500, 850], 24)],
];
const c2 = (v) => Math.max(0, Math.min(1000, Math.round(v))).toString(36).padStart(2, '0');
const cifra = (pts) => pts.map(([x, y]) => c2(x) + c2(y)).join('');

/** Dibuja a trozos de seis puntos, como un dedo de verdad. */
async function dibuja(g, cada) {
  const trazos = DIBUJOS[[...nombre].reduce((a, c) => a + c.charCodeAt(0), 0) % DIBUJOS.length];
  let mal = 0;
  let s = g.trazos;
  for (const t of trazos) {
    for (let i = 0; i < t.length; i += 6) {
      const r = await manda({ t: 'traza', key: g.key, s, p: cifra(t.slice(i, i + 6)) });
      if (!r.ok) {
        mal++;
        if (r.msg) di('trozo rechazado:', r.msg);
        if (ya !== marca(g)) return;
      }
      await espera(cada);
    }
    s++;
    await espera(300);
  }
  di(`dibujado: ${g.objeto}`, mal ? `(${mal} trozos rechazados)` : '(todo aceptado)');
}

const marca = (g) => `${g.key}·${g.fase}`;
let ya = '';
let capturado = false;
async function juega(g) {
  const clave = marca(g);
  const sigue = () => ya === clave;
  const acierta = async () => {
    if (!sigue() || !g.rivales.length) return;
    const quien = g.rivales[n % g.rivales.length];
    const r = await manda({ t: 'marca', key: g.key, quien: quien.seat });
    di(`marca que acierta ${quien.name}`, r.ok ? '' : r.msg ?? 'rechazado');
  };
  switch (g.fase) {
    case 'prep':
      await espera(1500);
      if (sigue()) await manda({ t: 'listo', key: g.key });
      return;
    case 'dibuja':
      await espera(1000);
      await dibuja(g, 90);
      if (sigue()) await manda({ t: 'listo', key: g.key });
      return;
    case 'ensena':
      if (!g.soyAutor) return;
      await espera(7000);
      if (process.env.CAPTURA && !capturado && sigue()) {
        capturado = true;
        exec(process.env.CAPTURA, (e) => di(e ? `captura fallida: ${e.message}` : 'captura hecha: la cuenta debe ir por 17'));
      }
      await espera(6000);
      return acierta();
    case 'turno':
      if (!g.soyAutor) return;
      await espera(2500);
      if (sigue()) await manda({ t: 'empieza', key: g.key });
      return;
    case 'loco':
      if (!g.soyAutor) return;
      await espera(800);
      await dibuja(g, 160);
      await espera(3000);
      return acierta();
    case 'galeria': {
      await espera(3000);
      const q = g.cuadros[n % g.cuadros.length];
      if (sigue() && q) await manda({ t: 'voto', key: g.key, i: q.i });
      return;
    }
  }
}

// ---------- Entrar y escuchar ----------
const j = await api('POST', '/v1/join', { code, device: randomBytes(16).toString('hex') });
if (j.status !== 200) {
  console.error('La tele no lo admite:', j.data?.error ?? j.status);
  process.exit(1);
}
sesion = j.data.session ?? '';
if (!sesion) di(`número ${j.data.digits}: pulsa OK en el mando para aceptarlo`);
while (!sesion) {
  await espera(1000);
  const c = await api('POST', '/v1/claim', {}, j.data.pending);
  if (c.status === 200) sesion = c.data.session;
  else if (c.status !== 202 && c.status < 500) {
    console.error('La tele no ha aceptado el móvil:', c.data?.error ?? c.status);
    process.exit(1);
  }
}
di('dentro');
let rev = 0;
let fallos = 0;
while (fallos < 20) {
  let r;
  try {
    r = await api('GET', `/v1/view?after=${rev}`);
  } catch {
    fallos++;
    await espera(1000);
    continue;
  }
  if (r.status === 401) break;
  if (r.status !== 200) {
    if (r.status !== 204) await espera(1500);
    continue;
  }
  fallos = 0;
  const v = r.data;
  rev = v.rev;
  if (v.askName) await manda({ t: 'name', name: nombre });
  if (v.phase === 'closed') break;
  const g = v.game;
  if (!g) continue;
  if (g.game !== 'ciegas') {
    di('la tele no está en «A ciegas»');
    continue;
  }
  if (marca(g) === ya) continue;
  ya = marca(g);
  di(g.ronda, g.fase, g.soyAutor ? '(es su dibujo)' : '');
  void juega(g).catch((e) => di('error:', e.message));
  if (g.fase === 'fin') {
    di(`fin: ${g.puntos} puntos`);
    break;
  }
}
process.exit(0);
