/**
 * A ciegas en el móvil: un papel en blanco que no enseña lo que se dibuja. Los trazos van a la tele
 * por partes; si la wifi falla o la mesa está en pausa, esperan aquí y llegan después.
 */
import type { CiegasPhoneView } from '../src/remote/protocol';
import { codifica, LADO, MAX_ENVIO, type Punto } from '../src/games/ciegas/trazos';
import { sendRetry, type GameCtx } from './ctx';

const cap = (t: string | null): string => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');

/** Con el lápiz loco se mira la tele: un toque en los botones justo después de un trazo es un dedo que se ha salido del papel. */
const SIN_QUERER_MS = 600;

/** Distancia mínima entre dos puntos (de 1000): menos no se nota y llena la wifi. */
const PASO = 9;

interface Pad {
  key: string;
  el: HTMLElement;
  /** Número del trazo siguiente. */
  n: number;
  /** Trozos que faltan por mandar, en orden. */
  cola: { s: number; pts: Punto[] }[];
  enviando: boolean;
  /** El dedo está en el papel. */
  dedo: boolean;
  /** Cuándo se levantó por última vez. */
  suelto: number;
  vivo: boolean;
  activo: boolean;
  loco: boolean;
  /** Cada cuánto se manda lo dibujado sin levantar el dedo. */
  cada: number;
  timer: ReturnType<typeof setTimeout> | null;
}
let pad: Pad | null = null;
/** Lo que se ve ahora: si no cambia nada de esto, no se rehace la pantalla (cortaría el trazo). */
let vista = '';
let raiz: HTMLElement | null = null;
let sending = false;
let ctx: GameCtx | null = null;

/** El tiempo se cuenta aquí desde la última vista: la tele no manda un aviso cada segundo. */
let reloj: { g: CiegasPhoneView; hasta: number } | null = null;
let tic: ReturnType<typeof setInterval> | null = null;

function pintaTiempo(): void {
  const b = document.querySelector('.cg-mt');
  if (!b || !reloj) {
    if (tic) clearInterval(tic);
    tic = null;
    return;
  }
  const s = Math.max(0, Math.ceil((reloj.hasta - Date.now()) / 1000));
  if (b.textContent !== String(s)) b.textContent = String(s);
  b.classList.toggle('prisa', s <= 5);
}

function papel(c: GameCtx, g: CiegasPhoneView, loco: boolean): Pad {
  const el = c.el('div', { class: 'cg-mpad', role: 'img', 'aria-label': 'Papel para dibujar con el dedo' }, c.el('span', {}, 'Dibuja aquí con el dedo'));
  const p: Pad = { key: g.key, el, n: g.trazos, cola: [], enviando: false, dedo: false, suelto: -SIN_QUERER_MS, vivo: true, activo: true, loco, cada: loco ? 90 : 700, timer: null };
  if (g.trazos) el.classList.add('usado');
  let caja: DOMRect | null = null;
  let lado = 1;
  let last: Punto = [0, 0];
  const punto = (x: number, y: number): Punto => [Math.max(0, Math.min(caja!.width, x - caja!.left)) * (LADO / lado), Math.max(0, Math.min(caja!.height, y - caja!.top)) * (LADO / lado)];
  const baja = (x: number, y: number) => {
    if (!p.activo) return;
    caja = el.getBoundingClientRect();
    lado = Math.max(caja.width, caja.height, 1);
    p.dedo = true;
    last = punto(x, y);
    p.cola.push({ s: p.n++, pts: [last] });
    el.classList.add('usado');
    ctx?.buzz(8);
    programa(p);
  };
  const mueve = (x: number, y: number) => {
    if (!p.dedo || !p.activo) return;
    const q = punto(x, y);
    if (Math.hypot(q[0] - last[0], q[1] - last[1]) < PASO) return;
    last = q;
    const t = p.cola[p.cola.length - 1];
    if (t && t.s === p.n - 1 && t.pts.length < MAX_ENVIO) t.pts.push(q);
    else p.cola.push({ s: p.n - 1, pts: [q] });
    programa(p);
  };
  const sube = () => {
    if (!p.dedo) return;
    p.dedo = false;
    p.suelto = performance.now();
    void manda(p);
    listos();
  };
  if ('PointerEvent' in window) {
    let id = -1;
    el.addEventListener('pointerdown', (e) => {
      // Solo el primer dedo: apoyar la palma no dibuja.
      if (p.dedo || (e.pointerType === 'mouse' && e.button)) return;
      e.preventDefault();
      id = e.pointerId;
      try {
        el.setPointerCapture(id);
      } catch {
        /* el dedo ya se ha ido */
      }
      baja(e.clientX, e.clientY);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id || !p.dedo) return;
      const varios = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const q of varios.length ? varios : [e]) mueve(q.clientX, q.clientY);
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(t, (e) => e.pointerId === id && sube());
    // Safari desplaza la página si no se para también el toque.
    el.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  } else {
    // iPad con iOS 12: sin eventos de puntero.
    let id = -1;
    const mio = (e: TouchEvent) => Array.from(e.changedTouches).find((t) => t.identifier === id);
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (p.dedo) return;
      id = e.changedTouches[0].identifier;
      baja(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }, { passive: false });
    el.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const t = mio(e);
      if (t) mueve(t.clientX, t.clientY);
    }, { passive: false });
    for (const t of ['touchend', 'touchcancel'] as const) el.addEventListener(t, (e) => mio(e) && sube());
  }
  return p;
}

function programa(p: Pad): void {
  p.timer ??= setTimeout(() => {
    p.timer = null;
    void manda(p);
  }, p.cada);
}

/** Manda lo pendiente, trozo a trozo y en orden. Lo que la tele no puede coger aún vuelve a la cola. */
async function manda(p: Pad): Promise<void> {
  if (p.enviando || !ctx) return;
  p.enviando = true;
  try {
    while (p.vivo && p.cola.length) {
      const t = p.cola.shift()!;
      const r = await ctx.send({ t: 'traza', key: p.key, s: t.s, p: codifica(t.pts) });
      if (r.ok || !p.vivo) continue;
      if (r.retry) {
        p.cola.unshift(t);
        programa(p);
        return;
      }
      if (r.msg && /tinta/.test(r.msg)) {
        p.cola = [];
        ctx.toast(r.msg, 'bad');
      }
    }
  } finally {
    p.enviando = false;
  }
}

const sinQuerer = (): boolean => !!pad?.loco && (pad.dedo || performance.now() - pad.suelto < SIN_QUERER_MS);

/** «Otro objeto» solo vale con el papel en blanco, y borrar, con algo dibujado. */
function listos(): void {
  const usado = !!pad?.el.classList.contains('usado');
  document.querySelectorAll<HTMLButtonElement>('.cg-mborra').forEach((b) => (b.disabled = !usado || !pad?.activo));
  document.querySelectorAll<HTMLElement>('.cg-motro').forEach((b) => (b.hidden = usado));
}

export function renderCiegas(g: CiegasPhoneView, c: GameCtx): void {
  ctx = c;
  const { el } = c;
  const dibujo = (g.fase === 'dibuja' && !g.listo) || (g.fase === 'loco' && g.soyAutor);
  const conTiempo = (g.fase === 'dibuja' || (g.fase === 'loco' && g.soyAutor)) && !c.paused && !g.cerrando;
  if (!conTiempo) reloj = null;
  else if (reloj?.g !== g) reloj = { g, hasta: Date.now() + g.restan * 1000 };
  if (conTiempo) tic ??= setInterval(pintaTiempo, 250);

  if (pad && (pad.key !== g.key || (g.fase !== 'dibuja' && !dibujo))) {
    pad.vivo = false;
    if (pad.timer) clearTimeout(pad.timer);
    pad = null;
  }
  if (pad) {
    pad.activo = dibujo && !c.paused && !g.cerrando;
    if (!pad.activo) pad.dedo = false;
    // Al sonar el final (o al salir de la pausa) sale lo que quede.
    if (pad.cola.length && !c.paused) void manda(pad);
  }
  const ver = dibujo ? [g.key, g.objeto, g.cambiar, c.paused, g.cerrando, sending, c.seat.name, g.puntos].join('|') : '';
  // El papel se queda puesto mientras se dibuja: rehacerlo con el dedo encima cortaría el trazo.
  if (ver && ver === vista && raiz?.isConnected) {
    pintaTiempo();
    return;
  }
  vista = ver;

  const can = !c.paused && !sending;
  const boton = (cls: string, text: string, cmd: Record<string, unknown> & { t: string }, on = can) => {
    const b = el('button', { type: 'button', class: `btn ${cls}`, disabled: !on }, text);
    b.addEventListener('click', () => void act(c, cmd));
    return b;
  };
  const nombre = (r: { seat: number; name: string; color: string }, on: boolean) => {
    const b = el('button', { type: 'button', class: `cg-mnom${on ? ' on' : ''}`, style: `--c:${r.color}`, 'aria-pressed': on ? 'true' : 'false', disabled: !can }, el('i'), el('span', {}, r.name));
    b.addEventListener('click', () => {
      if (!sinQuerer()) void act(c, { t: 'marca', key: g.key, quien: r.seat });
    });
    return b;
  };
  const parts: HTMLElement[] = [];
  let title = '';
  let sub = '';
  let mine = false;

  if (c.paused) {
    title = 'Mesa en pausa';
    sub = dibujo ? 'Lo que llevas dibujado no se pierde.' : 'Esperad a que la tele siga.';
  } else if (g.fase === 'prep') {
    title = g.listo ? 'Esperando a los demás' : g.especial ? 'El lápiz loco' : '¿Preparado el dedo?';
    sub = g.listo ? 'En cuanto estén todos, empieza.' : g.especial ? 'Por turnos, dibujarás mirando la tele. Pero el lápiz no te hará caso.' : 'Te saldrá un objeto secreto. Que no lo vea nadie.';
    mine = !g.listo;
  } else if (g.fase === 'dibuja') {
    title = g.cerrando ? '¡Lápices arriba!' : g.listo ? 'Dibujo entregado' : cap(g.objeto);
    sub = g.cerrando ? 'Ahora, a mirar la tele.' : g.listo ? `Era tu secreto: ${g.objeto}. Esperando a los demás.` : 'Dibújalo sin verlo. Es un secreto.';
    mine = dibujo && !g.cerrando;
  } else if (g.fase === 'turno') {
    title = g.soyAutor ? cap(g.objeto) : `Le toca a ${g.autor}`;
    sub = g.soyAutor ? `Te toca dibujarlo. Hoy el lápiz ${g.truco}. Mira la tele, no el móvil.` : 'Mira la tele y adivina qué dibuja.';
    mine = g.soyAutor;
  } else if (g.fase === 'loco' && g.soyAutor) {
    title = cap(g.objeto);
    sub = 'Mira la tele. ¿Aciertan? Toca su nombre.';
    mine = true;
  } else if (g.fase === 'ensena' && g.soyAutor) {
    title = `Es tuyo: ${g.objeto}`;
    sub = 'No lo digas. Toca el nombre de quien lo acierte.';
    mine = true;
  } else if (g.fase === 'ensena' || g.fase === 'loco') {
    title = '¿Qué es?';
    sub = `Lo dibuja ${g.autor}. Dilo en voz alta: cuanto antes, más puntos.`;
  } else if (g.fase === 'solucion') {
    title = g.gana ? `+${g.gana} ${g.gana === 1 ? 'punto' : 'puntos'}` : g.era;
    sub = g.soyAutor ? '¿Te has equivocado? Toca para quitar o poner. Dos, si empatan.' : g.gana ? g.era : `Dibujo de ${g.autor}.`;
    mine = g.gana > 0;
  } else if (g.fase === 'galeria') {
    title = g.voto === null ? '¿Cuál es el más desastroso?' : 'Voto apuntado';
    sub = g.voto === null ? 'Mira los números en la tele.' : 'Puedes cambiarlo mientras votan los demás.';
    mine = g.voto === null;
  } else if (g.fase === 'premio') {
    title = 'Mira la tele';
    sub = 'Se entrega el premio al desastre.';
  } else {
    title = 'Fin de la partida';
    sub = g.final;
  }
  parts.push(el('div', { class: `dom-status${mine && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null));

  if (dibujo) {
    if (!pad) pad = papel(c, g, g.fase === 'loco');
    // Papel nuevo si la tele lo tiene vacío (se ha borrado).
    pad.activo = !c.paused && !g.cerrando;
    pad.el.classList.toggle('quieto', !pad.activo);
    const borrar = el('button', { type: 'button', class: g.fase === 'loco' ? 'cg-mnom cg-mborra' : 'btn sec cg-mborra', disabled: true }, 'Borrar todo');
    borrar.addEventListener('click', () => {
      if (!sinQuerer()) void borra(c, g.key);
    });
    parts.push(el('div', { class: `cg-mhoja${g.fase === 'loco' ? ' cuadrada' : ''}` }, pad.el));
    if (g.fase === 'loco') parts.push(el('div', { class: 'cg-mnoms' }, ...g.rivales.map((r) => nombre(r, false)), borrar));
    else
      parts.push(
        el('div', { class: 'cg-mbtns' },
          borrar,
          g.cambiar ? boton('sec cg-motro', 'Otro objeto', { t: 'otro', key: g.key }, can && !g.cerrando) : null,
          boton('claim gold cg-mlisto', 'Listo', { t: 'listo', key: g.key }, can && !g.cerrando),
        ),
      );
  } else if (g.fase === 'prep') {
    parts.push(boton('claim gold cg-mgo', g.listo ? 'Listo' : 'Estoy listo', { t: 'listo', key: g.key }, can && !g.listo));
  } else if (g.fase === 'dibuja') {
    parts.push(boton('sec cg-mgo', 'Seguir dibujando', { t: 'listo', key: g.key, si: false }, can && !g.cerrando));
  } else if (g.fase === 'turno' && g.soyAutor) {
    parts.push(boton('claim gold cg-mgo', 'Empezar a dibujar', { t: 'empieza', key: g.key }));
  } else if (g.soyAutor && (g.fase === 'ensena' || g.fase === 'solucion')) {
    parts.push(el('div', { class: 'cg-mnoms grande' }, ...g.rivales.map((r) => nombre(r, g.acertantes.includes(r.seat)))));
    if (g.fase === 'ensena') parts.push(boton('sec cg-mnadie', 'Nadie lo saca: decir qué era', { t: 'marca', key: g.key, quien: null }));
  } else if (g.fase === 'galeria') {
    parts.push(
      el('div', { class: `cg-mvotos${g.cuadros.length > 10 ? ' muchos' : ''}` },
        ...g.cuadros.map((q) => {
          const b = el('button', { type: 'button', class: `cg-mvoto${g.voto === q.i ? ' on' : ''}`, 'aria-pressed': g.voto === q.i ? 'true' : 'false', disabled: !can }, el('b', {}, String(q.num)), el('span', {}, q.que));
          b.addEventListener('click', () => void act(c, { t: 'voto', key: g.key, i: q.i }));
          return b;
        }),
      ),
    );
  } else parts.push(el('div', { class: 'cg-mojo', 'aria-hidden': 'true', html: OJO }));

  raiz = parts[0];
  c.screen(c.header(c.seat, el('div', { class: 'bar-right' }, conTiempo ? el('div', { class: 'pts cg-mt' }, String(g.restan)) : el('div', { class: 'pts' }, `${g.puntos} ${g.puntos === 1 ? 'punto' : 'puntos'}`))), ...parts);
  document.getElementById('app')!.className = `oca ciegas ${g.fase}`;
  if (dibujo) listos();
  if (conTiempo) pintaTiempo();
}

/** Dos ojos que miran a la tele: ahora no hay nada que tocar. */
const OJO = '<svg viewBox="0 0 200 110"><g fill="#fffaf0" stroke="#2b211b" stroke-width="6"><ellipse cx="58" cy="58" rx="44" ry="42"/><ellipse cx="142" cy="58" rx="44" ry="42"/></g><g fill="#2b211b"><circle cx="60" cy="36" r="17"/><circle cx="144" cy="36" r="17"/></g><g fill="#fff"><circle cx="66" cy="30" r="6"/><circle cx="150" cy="30" r="6"/></g></svg>';

async function borra(c: GameCtx, key: string): Promise<void> {
  if (!pad || sending) return;
  pad.cola = [];
  c.buzz(40);
  const p = pad;
  const r = await c.send({ t: 'borra', key });
  if (!r.ok || !p.vivo) return;
  p.cola = [];
  p.n = 0;
  p.dedo = false;
  p.el.classList.remove('usado');
  listos();
}

async function act(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<void> {
  if (sending) return;
  sending = true;
  c.buzz(25);
  c.rerender();
  try {
    // Lo último dibujado llega antes que «Listo» o que el nombre de quien acierta.
    if (pad?.cola.length) await manda(pad);
    const r = await sendRetry(c, cmd);
    if (!r.ok && r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    c.rerender();
  }
}
