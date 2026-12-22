/**
 * La Mesa Camilla en el móvil: se abre al escanear el QR de la tele. Sin instalar nada, sin cuentas.
 * La tele decide todo; aquí solo se enseña lo de cada uno y se mandan sus toques en orden.
 */
import './compat';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/lora/700.css';
import './style.css';
import type { BingoPhoneView, BingoStage, CommandReply, DamasPhoneView, DominoPhoneView, MentirosoPhoneView, SopaPhoneView, PokerPhoneView, EscobaPhoneView, CinquilloPhoneView, SietePhoneView, BurroPhoneView, PochaPhoneView, AhorcadoPhoneView, TodosPhoneView, ChinchonPhoneView, ImpostorPhoneView, FlotaPhoneView, TutePhoneView, ChinasPhoneView, JoinReply, OcaPhoneView, ParchisPhoneView, RayaPhoneView, PhoneView, SeatInfo } from '../src/remote/protocol';
import { renderDomino } from './domino';
import { renderOca } from './oca';
import { renderRaya } from './raya';
import { renderParchis } from './parchis';
import { renderDamas } from './damas';
import { renderMentiroso } from './mentiroso';
import { renderSopa } from './sopa';
import { renderPoker } from './poker';
import { renderEscoba } from './escoba';
import { renderCinquillo } from './cinquillo';
import { renderSiete } from './siete';
import { renderBurro } from './burro';
import { renderPocha } from './pocha';
import { renderAhorcado } from './ahorcado';
import { renderTodos } from './todos';
import { renderChinchon } from './chinchon';
import { renderImpostor } from './impostor';
import { renderFlota } from './flota';
import { renderTute } from './tute';
import { renderChinas } from './chinas';
import type { GameCtx } from './ctx';
import { gameGuide, hasGameGuide } from '../src/games/guide';

const app = document.getElementById('app')!;
const KEY_SESSION = 'mc.session';
const KEY_CMD = 'mc.cmd';
/** Identidad de este móvil: la tele lo recuerda (y su nombre) para sentarlo sin escanear otra vez. */
const KEY_DEVICE = 'mc.device';
const KEY_KNOWN = 'mc.known';
/** Esta persona se ha levantado de la mesa a propósito: no se vuelve a sentar sola. */
const KEY_STOOD = 'mc.stood';
const device = (() => {
  let d = localStorage.getItem(KEY_DEVICE) ?? '';
  if (!/^[0-9a-f]{32}$/.test(d)) {
    const a = new Uint8Array(16);
    crypto.getRandomValues(a);
    d = Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(KEY_DEVICE, d);
  }
  return d;
})();

let session = localStorage.getItem(KEY_SESSION) ?? '';
let view: PhoneView | null = null;
let rev = 0;
let polling: AbortController | null = null;
/** Cada vinculación nueva o pérdida de sesión cambia la generación: lo que quede de la anterior se calla. */
let gen = 0;
let loopGen = -1;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
/** Casillas tocadas que la tele aún no ha confirmado (se ven tachadas ya). */
/** Casillas tocadas a la espera de la tele: true = tachar, false = destachar. */
const optimistic = new Map<string, boolean>();

// ---------- Utilidades ----------

type Kids = (Node | string | null | undefined | false)[];
function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, unknown> = {}, ...kids: Kids): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') e.className = String(v);
    else if (k === 'style') e.setAttribute('style', String(v));
    // Solo para SVG generado aquí mismo (nunca texto que venga de la red).
    else if (k === 'html') e.innerHTML = String(v);
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, String(v));
  }
  for (const c of kids) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function api(method: string, path: string, body?: unknown, tok = session, signal?: AbortSignal): Promise<{ status: number; data: unknown }> {
  const r = await fetch(path, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(tok ? { Authorization: `Bearer ${tok}` } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal,
  });
  const text = r.status === 204 ? '' : await r.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  return { status: r.status, data };
}

function shapeSvg(shape: string, color: string, dark: string, size = 44): string {
  const c = 50;
  const pts: Record<string, string> = {
    cuadrado: '<rect x="16" y="16" width="68" height="68" rx="10"/>',
    triangulo: '<polygon points="50,12 90,84 10,84"/>',
    rombo: '<polygon points="50,8 92,50 50,92 8,50"/>',
    hexagono: '<polygon points="28,12 72,12 94,50 72,88 28,88 6,50"/>',
    estrella: '<polygon points="50,6 61,38 95,38 67,58 78,92 50,71 22,92 33,58 5,38 39,38"/>',
  };
  const inner = pts[shape] ?? `<circle cx="${c}" cy="${c}" r="40"/>`;
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><g fill="${color}" stroke="${dark}" stroke-width="6" stroke-linejoin="round">${inner}</g></svg>`;
}

function seatChip(s: SeatInfo, big = false): HTMLElement {
  const chip = el('div', { class: big ? 'chip big' : 'chip' });
  chip.innerHTML = shapeSvg(s.shape, s.color, s.dark, big ? 72 : 40);
  chip.append(el('div', { class: 'chip-txt' }, el('strong', {}, s.name || s.label), el('span', {}, `${s.colorName} · ${s.shapeName}`)));
  return chip;
}

function screen(...kids: Kids): void {
  // Las actualizaciones de la tele reconstruyen el DOM. Mantener a la vista las cartas y listas.
  const lists = '.ci-mano,.ch-mano,.tu-mano,.im-votes,.sopa-list,.dom-act,.par-moves';
  const offsets = Array.from(app.querySelectorAll<HTMLElement>(lists), node => [node.classList[0], node.scrollTop] as const);
  app.className = '';
  app.replaceChildren(...(kids.filter(Boolean) as Node[]));
  placeFullscreen();
  placeGameGuide();
  if (offsets.some(([, top]) => top > 0)) {
    const next = Array.from(app.querySelectorAll<HTMLElement>(lists));
    queueMicrotask(() => {
      for (const [name, top] of offsets) {
        const node = next.find(item => item.classList.contains(name));
        if (top && node?.isConnected) node.scrollTop = top;
      }
    });
  }
}

// ---------- Instrucciones locales: nunca envían órdenes a la tele ----------

function activeGuide() {
  if (view?.phase !== 'game' || !view.game) return null;
  const g = view.game as { game?: unknown; mode?: string; gravity?: boolean; need?: number };
  if (!hasGameGuide(g.game)) return null;
  const modo = g.game === 'tute' ? g.mode : g.game === 'raya' ? (!g.gravity ? 'tres' : g.need === 5 ? 'cinco' : 'cuatro') : undefined;
  return gameGuide(g.game === 'sopa' && hasGameGuide(g.mode) ? g.mode : g.game, modo ? { modo } : {});
}

function placeGameGuide(): void {
  const guide = activeGuide();
  const old = document.getElementById('game-guide') as HTMLDialogElement | null;
  if (old && old.dataset.guide !== guide?.title) old.close();
  if (!guide) return;
  const bar = app.querySelector('header.bar');
  if (!bar) return;
  const button = el('button', { class: 'fs-btn game-guide-btn', type: 'button', 'aria-label': 'Cómo jugar', title: 'Cómo jugar', onclick: () => openGameGuide() }, '?');
  bar.append(button);
}

function openGameGuide(): void {
  const guide = activeGuide();
  if (!guide || document.getElementById('game-guide')) return;
  const dialog = el('dialog', { id: 'game-guide', class: 'game-guide-dialog', 'aria-labelledby': 'game-guide-title' });
  dialog.dataset.guide = guide.title;
  dialog.append(el('section', { class: 'paper' },
    el('h2', { id: 'game-guide-title' }, `${guide.title} · Cómo jugar`),
    app.querySelector('.raya-pad') ? el('p', { class: 'lead' }, 'Toca las flechas o desliza sobre el mando para elegir. Confirma con el botón central.') : el('span', {}),
    el('ol', { class: 'steps' }, ...guide.steps.map((s) => el('li', {}, s))),
    el('button', { class: 'btn big', type: 'button', onclick: () => dialog.close() }, 'Volver al juego')));
  dialog.addEventListener('close', () => {
    dialog.remove();
    app.querySelector<HTMLButtonElement>('.game-guide-btn')?.focus();
  });
  document.body.append(dialog);
  dialog.showModal();
}

// ---------- Botón de pantalla completa, en todas las pantallas ----------

const FS_ON = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const FS_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
let fsBtn: HTMLButtonElement | null = null;

const SHARE = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M7 11H5v10h14V11h-2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Cómo tener la mesa a pantalla completa en iPhone: un icono en la pantalla de inicio, una sola vez. */
function iosHelp(): void {
  document.getElementById('ios-help')?.remove();
  const box = el(
    'div',
    { id: 'ios-help', class: 'sheet', role: 'dialog', 'aria-label': 'Pantalla completa en iPhone' },
    el(
      'section',
      { class: 'paper' },
      el('h2', {}, 'Pantalla completa en iPhone'),
      el('p', {}, 'Se hace una sola vez y sirve para todas las partidas:'),
      el('ol', { class: 'steps' }, el('li', {}, 'Toca ', el('span', { class: 'ico', html: SHARE }), ' «Compartir», abajo en Safari.'), el('li', {}, 'Elige «Añadir a pantalla de inicio» y pulsa «Añadir».')),
      el('p', {}, 'Desde entonces, abre la mesa con ese icono: sale a pantalla completa y, cuando la tele llame a tu asiento, tocas «Sentarme».'),
      el('button', { class: 'btn big', type: 'button', onclick: () => box.remove() }, 'Entendido'),
    ),
  );
  document.body.append(box);
}

function fsLabel(): void {
  if (!fsBtn) return;
  const on = !!document.fullscreenElement;
  fsBtn.innerHTML = on ? FS_OFF : FS_ON;
  fsBtn.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa');
  fsBtn.title = on ? 'Salir de pantalla completa' : 'Pantalla completa';
}

/** En la barra de arriba si la hay; si no, en la esquina. Solo donde el navegador lo permite. */
function placeFullscreen(): void {
  // iPhone: Safari no deja poner pantalla completa; se consigue abriendo la mesa desde su icono.
  const ios = (navigator as Navigator & { standalone?: boolean }).standalone === false;
  if (!document.fullscreenEnabled && !ios) return;
  if (!fsBtn && !document.fullscreenEnabled) {
    fsBtn = el('button', { class: 'fs-btn', type: 'button', 'aria-label': 'Pantalla completa en iPhone', title: 'Pantalla completa', html: FS_ON }) as HTMLButtonElement;
    fsBtn.addEventListener('click', iosHelp);
  }
  if (!fsBtn) {
    fsBtn = el('button', { class: 'fs-btn', type: 'button' }) as HTMLButtonElement;
    fsBtn.addEventListener('click', () => {
      const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      p.catch(() => toast('Este móvil no deja poner la pantalla completa.'));
    });
    document.addEventListener('fullscreenchange', fsLabel);
    fsLabel();
  }
  const bar = app.querySelector('header.bar');
  if (bar) {
    fsBtn.classList.remove('corner');
    bar.append(fsBtn);
  } else {
    fsBtn.classList.add('corner');
    document.body.append(fsBtn);
  }
}

function toast(text: string, kind: 'info' | 'bad' | 'good' = 'info'): void {
  let t = document.getElementById('toast');
  if (!t) {
    t = el('div', { id: 'toast', role: 'status' });
    document.body.append(t);
  }
  t.className = `toast show ${kind}`;
  t.textContent = text;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t!.classList.remove('show'), 3200);
}

function buzz(ms = 15): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* sin vibración */
  }
}

// ---------- Órdenes en fila (marcas, OK y cantos llegan en el orden en que se tocan) ----------

let queue: Promise<unknown> = Promise.resolve();
function nextCommandId(): string {
  const n = (Number(localStorage.getItem(KEY_CMD)) || 0) + 1;
  localStorage.setItem(KEY_CMD, String(n));
  return `${Date.now().toString(36)}-${n}`;
}

function send(cmd: Record<string, unknown> & { t: string }): Promise<CommandReply> {
  const commandId = nextCommandId();
  const owner = session;
  const generation = gen;
  const run = async (): Promise<CommandReply> => {
    for (let i = 0; i < 4; i++) {
      try {
        if (gen !== generation || session !== owner || view?.waiting) return { ok: false };
        const r = await api('POST', '/v1/cmd', { commandId, cmd }, owner);
        if (gen !== generation || session !== owner) return { ok: false };
        if (r.status === 401) {
          lost();
          return { ok: false };
        }
        return (r.data as CommandReply) ?? { ok: false };
      } catch {
        // Sin respuesta: se repite con el mismo identificador (la tele no lo aplica dos veces).
        await sleep(600 * (i + 1));
      }
    }
    toast('No llega a la tele. Comprueba la wifi.', 'bad');
    return { ok: false };
  };
  const p = queue.then(run, run);
  queue = p.catch(() => undefined);
  return p;
}

// ---------- Vinculación ----------

async function join(invite: string): Promise<void> {
  await joinWith('/v1/join', { invite, device });
}

/** Entrar con el número de la tele o, si la tele ya conoce este móvil, con un toque. */
async function joinWith(path: string, body: Record<string, unknown>, back = false): Promise<void> {
  const my = gen;
  screen(el('section', { class: 'paper center' }, el('h1', {}, 'Conectando con la tele…')));
  let r: { status: number; data: unknown };
  try {
    r = await api('POST', path, body, '');
  } catch {
    if (my === gen) noNetwork();
    return;
  }
  if (my !== gen) return;
  if (back && r.status !== 200) {
    if (r.status === 404) localStorage.removeItem(KEY_KNOWN);
    home((r.data as { error?: string })?.error ?? 'No ha funcionado. Prueba otra vez.');
    return;
  }
  if (r.status === 504 || r.status === 503) {
    problem('La tele no contesta. Comprueba que la partida está abierta en la tele y vuelve a escanear.');
    return;
  }
  if (r.status !== 200) {
    problem((r.data as { error?: string })?.error ?? 'Este código ya no vale. Pide otro en la tele.');
    return;
  }
  // Móvil que la tele ya conoce: entra directo, sin comparar cifras.
  const direct = r.data as { session?: string };
  if (typeof direct?.session === 'string' && direct.session) {
    session = direct.session;
    localStorage.setItem(KEY_SESSION, session);
    localStorage.setItem(KEY_KNOWN, '1');
    localStorage.removeItem(KEY_STOOD);
    buzz(40);
    rev = 0;
    void loop();
    return;
  }
  const j = r.data as JoinReply;
  screen(
    el(
      'section',
      { class: 'paper center' },
      seatChip(j.seat, true),
      el('p', { class: 'lead' }, 'Comprueba que la tele enseña el mismo número'),
      el('div', { class: 'digits', 'aria-label': `Número ${j.digits.split('').join(' ')}` }, ...j.digits.split('').map((d) => el('span', {}, d))),
      el('p', { class: 'muted' }, 'Y pulsa OK en el mando para aceptar este móvil.'),
    ),
  );
  for (;;) {
    await sleep(1200);
    if (my !== gen) return;
    let c: { status: number; data: unknown };
    try {
      c = await api('POST', '/v1/claim', {}, j.pending);
    } catch {
      continue;
    }
    if (my !== gen) return;
    if (c.status === 202 || c.status >= 500) continue;
    if (c.status === 200) {
      session = (c.data as { session: string }).session;
      localStorage.setItem(KEY_SESSION, session);
      localStorage.setItem(KEY_KNOWN, '1');
    localStorage.removeItem(KEY_STOOD);
      buzz(40);
      rev = 0;
      void loop();
      return;
    }
    problem((c.data as { error?: string })?.error ?? 'La tele no ha aceptado este móvil. Pide otro código.');
    return;
  }
}

function problem(text: string): void {
  screen(el('section', { class: 'paper center' }, el('h1', {}, '¡Vaya!'), el('p', { class: 'lead' }, text), el('p', { class: 'muted' }, 'En la tele: Menú → «Conectar un móvil».')));
}

/**
 * Sin partida unida (por ejemplo, al abrir el icono de la pantalla de inicio): un toque para
 * sentarse si la tele ya conoce este móvil, o el número de cuatro cifras que enseña la tele.
 */
function home(msg = ''): void {
  gen++;
  polling?.abort();
  const known = localStorage.getItem(KEY_KNOWN) === '1';
  const input = el('input', { id: 'tv-code', class: 'code-in', type: 'text', inputmode: 'numeric', pattern: '[0-9]*', maxlength: 4, autocomplete: 'off', placeholder: '····' }) as HTMLInputElement;
  const go = () => {
    const code = input.value.replace(/\D/g, '');
    if (code.length !== 4) {
      toast('Son cuatro cifras.', 'bad');
      return;
    }
    void joinWith('/v1/join', { code, device }, true);
  };
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '');
    if (input.value.length === 4) go();
  });
  screen(
    el(
      'section',
      { class: 'paper center join' },
      el('img', { class: 'join-icon', src: import.meta.env.DEV ? './pub/icon-192.png' : './icon-192.png', alt: '', width: 80, height: 80 }),
      el('h1', {}, 'La Mesa Camilla'),
      msg ? el('p', { class: 'lead warn' }, msg) : null,
      known
        ? el('div', { class: 'home-seat' }, el('p', { class: 'lead' }, 'Cuando la tele esté preparando una partida, toca:'), el('button', { class: 'btn ok', type: 'button', onclick: () => void joinWith('/v1/hello', { device }, true) }, 'Sentarme en la mesa'))
        : null,
      el('label', { for: 'tv-code', class: known ? 'muted' : 'lead' }, known ? 'O usa las cuatro cifras de la tele' : 'Escribe las cuatro cifras que aparecen debajo del QR en la tele.'),
      el('div', { class: 'code-row' }, input, el('button', { class: known ? 'btn' : 'btn ok', type: 'button', onclick: go }, 'Entrar')),
      el('p', { class: 'muted' }, 'También puedes escanear el código con la cámara.'),
      standalone() ? null : el('button', { class: 'btn plain', type: 'button', onclick: iconHelp }, 'Añadir a la pantalla de inicio'),
    ),
  );
  retryComeBack(gen);
}

function standalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** Un icono fijo en el móvil (iPhone o Android): siempre abre la misma mesa, sin escanear. */
function iconHelp(): void {
  const ios = (navigator as Navigator & { standalone?: boolean }).standalone === false;
  if (ios) {
    iosHelp();
    return;
  }
  document.getElementById('ios-help')?.remove();
  const box = el(
    'div',
    { id: 'ios-help', class: 'sheet', role: 'dialog', 'aria-label': 'Icono en la pantalla de inicio' },
    el(
      'section',
      { class: 'paper' },
      el('h2', {}, 'La mesa en tu pantalla de inicio'),
      el('p', {}, 'Se hace una sola vez y sirve para todas las partidas:'),
      el('ol', { class: 'steps' }, el('li', {}, 'Toca el menú ⋮ de Chrome, arriba a la derecha.'), el('li', {}, 'Elige «Añadir a pantalla de inicio» y pulsa «Añadir».')),
      el('p', {}, 'Desde entonces, abre la mesa con ese icono y, cuando la tele llame a tu asiento, toca «Sentarme». Para verla a pantalla completa, usa el botón de arriba a la derecha.'),
      el('button', { class: 'btn big', type: 'button', onclick: () => box.remove() }, 'Entendido'),
    ),
  );
  document.body.append(box);
}

function noNetwork(): void {
  screen(
    el(
      'section',
      { class: 'paper center' },
      el('h1', {}, 'No encuentro la tele'),
      el('p', { class: 'lead' }, 'Comprueba que el móvil está en la wifi de casa (no en la de invitados) y vuelve a escanear el código.'),
    ),
  );
}

function lost(): void {
  session = '';
  localStorage.removeItem(KEY_SESSION);
  view = null;
  home('Este móvil ya no está unido a la partida. Cuando la tele te llame, vuelve a entrar: no perderás lo tuyo.');
}

/**
 * Vuelta sola a la mesa: un móvil que la tele conoce recupera su asiento (o su sitio en la mesa, o se
 * sienta si la tele prepara partida) sin que nadie toque nada. Nunca si se levantó a propósito.
 */
async function comeBack(my: number): Promise<boolean> {
  if (localStorage.getItem(KEY_KNOWN) !== '1' || localStorage.getItem(KEY_STOOD) === '1') return false;
  let r: { status: number; data: unknown };
  try {
    r = await api('POST', '/v1/back', { device }, '');
  } catch {
    return false;
  }
  const s = (r.data as { session?: string } | null)?.session;
  if (my !== gen || r.status !== 200 || typeof s !== 'string' || !s) return false;
  gen++;
  session = s;
  localStorage.setItem(KEY_SESSION, session);
  rev = 0;
  void loop();
  return true;
}

/** En la portada, un móvil conocido sigue intentando volver solo cada pocos segundos. */
function retryComeBack(my: number): void {
  if (localStorage.getItem(KEY_KNOWN) !== '1' || localStorage.getItem(KEY_STOOD) === '1') return;
  void (async () => {
    while (my === gen) {
      if (document.visibilityState === 'visible' && (await comeBack(my))) return;
      await sleep(4000);
    }
  })();
}

// ---------- Escuchar a la tele ----------

async function loop(): Promise<void> {
  if (loopGen === gen) return;
  const my = gen;
  loopGen = my;
  let fails = 0;
  while (my === gen && session) {
    polling = new AbortController();
    let r: { status: number; data: unknown };
    try {
      r = await api('GET', `/v1/view?after=${rev}`, undefined, session, polling.signal);
    } catch {
      if (my !== gen) return;
      // Cortada a propósito (el móvil se despertó): se pide otra vez al momento.
      if (polling.signal.aborted) continue;
      fails++;
      if (fails >= 2) reconnecting();
      await sleep(Math.min(10_000, 1000 * 2 ** Math.min(fails, 4)) + Math.random() * 400);
      continue;
    }
    if (my !== gen) return;
    if (r.status === 204) online();
    fails = 0;
    if (r.status === 401) {
      lost();
      return;
    }
    if (r.status === 200) {
      view = r.data as PhoneView;
      rev = view.rev;
      render();
      if (view.phase === 'closed') {
        gen++;
        session = '';
        localStorage.removeItem(KEY_SESSION);
        return;
      }
    } else if (r.status !== 204) {
      // La tele no contesta (app cerrada o en otra pantalla): se avisa y se reintenta solo.
      reconnecting();
      await sleep(1500);
      if (my !== gen) return;
    }
  }
  if (loopGen === my) loopGen = -1;
}

function reconnecting(): void {
  const bar = document.getElementById('net') ?? el('div', { id: 'net', class: 'net' }, 'Reconectando con la tele…');
  if (!bar.isConnected) document.body.append(bar);
}

function online(): void {
  document.getElementById('net')?.remove();
}

// Vuelve la wifi o el navegador restaura la página: se pregunta a la tele al momento, sin esperar.
const wake = () => {
  if (!session) return;
  rev = 0;
  polling?.abort();
  if (loopGen !== gen) void loop();
};
window.addEventListener('online', wake);
window.addEventListener('pageshow', (e) => {
  if ((e as PageTransitionEvent).persisted) wake();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !session) return;
  // Al desbloquear: pedir el estado completo, por si algo cambió mientras dormía.
  rev = 0;
  polling?.abort();
  if (loopGen !== gen) void loop();
});

// ---------- Pantallas ----------

function render(): void {
  online();
  if (!view) return;
  if (view.phase === 'closed') {
    screen(el('section', { class: 'paper center' }, el('h1', {}, '¡Hasta la próxima!'), el('p', { class: 'lead' }, 'La partida ha terminado en la tele.')));
    return;
  }
  if (view.askName) {
    renderName(view.seat);
    return;
  }
  if (view.waiting && view.ask) {
    renderAsk(view.seat, view.ask, !!view.benched);
    return;
  }
  if (view.waiting) {
    const who = view.seat.name || view.seat.label;
    const [title, text] = view.sitting
      ? [`¡Juegas a ${view.next ?? 'la siguiente'}!`, 'Ya tienes sitio. En cuanto la tele empiece, entrarás directamente.']
      : view.missed
        ? [`${view.missed} ha empezado sin ti`, 'Sigues en la mesa. Cuando la tele prepare el siguiente juego, te preguntaré si te sientas.']
        : [`¡Hola, ${who}!`, 'Sigues en la mesa. Cuando la tele prepare otro juego, te preguntaré si te sientas.'];
    screen(
      header(view.seat),
      el(
        'section',
        { class: 'paper center' },
        el('h1', {}, title),
        el('p', { class: 'lead' }, text),
        el('button', { class: 'btn sec', type: 'button', onclick: () => void sit(false) }, 'Me levanto de la mesa'),
        standalone() ? null : el('button', { class: 'btn sec', type: 'button', onclick: iconHelp }, 'Poner la mesa en la pantalla de inicio'),
      ),
    );
    return;
  }
  if (view.phase === 'lobby' || !view.game) {
    screen(
      header(view.seat),
      el('section', { class: 'paper center' }, el('h1', {}, `¡Hola, ${view.seat.name || view.seat.label}!`), el('p', { class: 'lead' }, view.paused ? 'La tele está en pausa.' : 'Ya estás en la mesa. En cuanto estén todos, empieza la partida.'), standalone() ? null : el('button', { class: 'btn sec', type: 'button', onclick: iconHelp }, 'Poner la mesa en la pantalla de inicio')),
    );
    return;
  }
  const g = view.game as { game: string };
  if (g.game === 'bingo') {
    renderBingo(view.game as BingoPhoneView);
    return;
  }
  const ctx: GameCtx = { el, screen, header, send, toast, buzz, seat: view.seat, paused: view.paused, rerender: render, shape: shapeSvg };
  if (g.game === 'domino') renderDomino(view.game as DominoPhoneView, ctx);
  else if (g.game === 'oca') renderOca(view.game as OcaPhoneView, ctx);
  else if (g.game === 'raya') renderRaya(view.game as RayaPhoneView, ctx);
  else if (g.game === 'parchis') renderParchis(view.game as ParchisPhoneView, ctx);
  else if (g.game === 'damas') renderDamas(view.game as DamasPhoneView, ctx);
  else if (g.game === 'mentiroso') renderMentiroso(view.game as MentirosoPhoneView, ctx);
  else if (g.game === 'sopa') renderSopa(view.game as SopaPhoneView, ctx);
  else if (g.game === 'poker') renderPoker(view.game as PokerPhoneView, ctx);
  else if (g.game === 'escoba') renderEscoba(view.game as EscobaPhoneView, ctx);
  else if (g.game === 'cinquillo') renderCinquillo(view.game as CinquilloPhoneView, ctx);
  else if (g.game === 'siete') renderSiete(view.game as SietePhoneView, ctx);
  else if (g.game === 'burro') renderBurro(view.game as BurroPhoneView, ctx);
  else if (g.game === 'pocha') renderPocha(view.game as PochaPhoneView, ctx);
  else if (g.game === 'ahorcado') renderAhorcado(view.game as AhorcadoPhoneView, ctx);
  else if (g.game === 'todos') renderTodos(view.game as TodosPhoneView, ctx);
  else if (g.game === 'chinchon') renderChinchon(view.game as ChinchonPhoneView, ctx);
  else if (g.game === 'impostor') renderImpostor(view.game as ImpostorPhoneView, ctx);
  else if (g.game === 'flota') renderFlota(view.game as FlotaPhoneView, ctx);
  else if (g.game === 'tute') renderTute(view.game as TutePhoneView, ctx);
  else if (g.game === 'chinas') renderChinas(view.game as ChinasPhoneView, ctx);
}

/** La tele prepara otra partida: «¿Te sientas a jugar a…?». */
/** Juego por el que ya se ha avisado (vibración), para no repetirlo en cada vista. */
let askedFor = '';

/**
 * La tele prepara otro juego: «¿Te sientas a jugar a…?», al momento y con un aviso en el móvil.
 * `benched`: la tele ha quitado su asiento o no le cabe; puede volver a pedir sitio.
 */
function renderAsk(s: SeatInfo, game: string, benched: boolean): void {
  if (askedFor !== game + benched) {
    askedFor = game + benched;
    buzz(benched ? 40 : 250);
  }
  screen(
    header(s),
    el(
      'section',
      { class: 'paper center' },
      el('h1', {}, benched ? `Esta vez no estás en ${game}` : `¿Te sientas a jugar a ${game}?`),
      el('p', { class: 'lead' }, benched ? 'La tele ha quitado tu asiento o la mesa está llena. Sigues en la mesa para el siguiente juego.' : 'Si dices que sí, entrarás directamente, con tu color y tu forma, sin escanear nada.'),
      el('button', { class: 'btn big', type: 'button', onclick: () => void sit(true) }, benched ? 'Quiero jugar' : 'Sí, me siento'),
      el('button', { class: 'btn sec', type: 'button', onclick: () => void sit(false) }, benched ? 'Me levanto de la mesa' : 'Hoy no'),
    ),
  );
}

/** Contesta a la tele. «Hoy no» suelta este móvil de la mesa; la tele lo recuerda para «Sentarme». */
async function sit(yes: boolean): Promise<void> {
  buzz();
  let r: { status: number; data: unknown };
  try {
    r = await api('POST', '/v1/sit', { sit: yes });
  } catch {
    toast('No llega a la tele. Comprueba la wifi.', 'bad');
    return;
  }
  if (yes) {
    if (r.status !== 200) toast('No ha llegado. Prueba otra vez.', 'bad');
    return;
  }
  session = '';
  localStorage.removeItem(KEY_SESSION);
  localStorage.setItem(KEY_STOOD, '1');
  view = null;
  home('Te has levantado de la mesa. Cuando quieras volver, abre la mesa y toca «Sentarme».');
}

function header(s: SeatInfo, right?: Node): HTMLElement {
  return el('header', { class: 'bar' }, seatChip(s), right ?? null);
}

function renderName(s: SeatInfo): void {
  if (document.getElementById('name-in')) return;
  const input = el('input', { id: 'name-in', type: 'text', maxlength: 24, autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'done', spellcheck: 'false', 'aria-label': 'Tu nombre', placeholder: 'Tu nombre' }) as HTMLInputElement;
  const msg = el('p', { class: 'muted', role: 'alert' });
  const submit = async (name: string | null) => {
    if (name !== null && !name.trim()) {
      msg.textContent = 'Escribe tu nombre o apodo.';
      return;
    }
    const r = await send({ t: 'name', name });
    if (!r.ok) msg.textContent = r.msg ?? 'No ha llegado. Prueba otra vez.';
    else {
      input.blur();
      // Bingo con un cartón: se ve mejor en apaisado y se aprovecha que acaba de tocar un botón.
      // Lo decide la tele (en la sala aún no hay vista de juego): los demás juegos no giran.
      if (portrait() && view?.landscape) void landscape();
    }
  };
  const form = el(
    'form',
    { class: 'paper center', onsubmit: (e: Event) => { e.preventDefault(); void submit(input.value); } },
    seatChip(s, true),
    el('h1', {}, '¿Cómo te llamas?'),
    input,
    msg,
    el('button', { class: 'btn ok', type: 'submit' }, 'Listo'),
    el('button', { class: 'btn plain', type: 'button', onclick: () => void submit(null) }, `Usar «${s.label}»`),
  );
  screen(form);
  setTimeout(() => input.focus(), 50);
}

// ---------- Bingo ----------

const BALL = ['#26A69A', '#F26B5B', '#F7D046', '#4FA3E0', '#E2557C', '#7CCB8F', '#F27A1F', '#8A3FC2', '#2F9A45'];
const STAGE_TXT: Record<BingoStage, string> = { linea: 'Línea', dos: 'Dos líneas', bingo: 'Bingo' };

function ball(n: number, cls = ''): HTMLElement {
  return el('div', { class: `ball ${cls}`, style: `--c:${BALL[Math.min(8, Math.floor(n / 10))]}` }, el('span', {}, n ? String(n) : '·'));
}

function missing(nums: number[], marked: boolean[], st: BingoStage): number {
  const rows = [0, 1, 2].map((r) => [...Array(9).keys()].filter((c) => nums[r * 9 + c] && !marked[r * 9 + c]).length).sort((a, b) => a - b);
  return st === 'bingo' ? rows[0] + rows[1] + rows[2] : st === 'linea' ? rows[0] : rows[0] + rows[1];
}

function renderBingo(g: BingoPhoneView): void {
  const s = view!.seat;
  // Las casillas tachadas a la espera de la tele se dan por buenas hasta que conteste.
  for (const [k, on] of [...optimistic]) {
    const [ci, cell] = k.split(':').map(Number);
    if (g.cards.find((c) => c.idx === ci)?.marked[cell] === on) optimistic.delete(k);
  }
  const cards = g.cards.map((c) => ({ ...c, marked: c.marked.map((m, i) => optimistic.get(`${c.idx}:${i}`) ?? m) }));

  // Junto al bombo, no en la barra: allí tapaba el nombre en los móviles estrechos.
  const turn = cards.length === 1 && portrait() && window.screen.orientation && document.fullscreenEnabled ? el('button', { class: 'turn', type: 'button', 'aria-label': 'Poner el móvil en apaisado', onclick: () => void landscape() }, '⟲ Girar') : null;
  const top = el(
    'section',
    { class: 'drum' },
    g.ball ? ball(g.ball, 'big') : el('div', { class: 'ball big empty' }, el('span', {}, '?')),
    el(
      'div',
      { class: 'drum-txt' },
      el('div', { class: 'now' }, g.phase === 'wait' ? 'El bombo está listo' : g.phase === 'over' ? 'Fin de la partida' : `¡El ${g.ball}!`),
      el('div', { class: 'recent' }, ...g.recent.slice(0, 5).map((n) => ball(n, 'small'))),
      el('div', { class: 'stage' }, g.phase === 'over' ? g.result : `Se juega: ${STAGE_TXT[g.stage]}`),
    ),
    turn,
  );

  const cardEls = cards.map((c, k) => {
    const left = missing(c.nums, c.marked, g.stage);
    const grid = el('div', { class: 'grid' });
    c.nums.forEach((n, i) => {
      if (!n) {
        grid.append(el('div', { class: 'cell hole', 'aria-hidden': 'true' }));
        return;
      }
      const marked = c.marked[i];
      const b = el('button', { class: `cell${marked ? ' marked' : ''}`, type: 'button', 'aria-pressed': marked ? 'true' : 'false', 'aria-label': `${n}${marked ? ', tachado' : ''}` }, el('span', {}, String(n)));
      b.addEventListener('click', () => void tap(c.idx, i, !marked));
      grid.append(b);
    });
    return el(
      'section',
      { class: 'card', style: `--seat:${s.color}` },
      el('div', { class: 'card-top' }, el('span', {}, cards.length > 1 ? `Cartón ${k + 1}` : 'Tu cartón'), g.phase === 'play' && left === 1 ? el('span', { class: 'aun' }, '¡A una!') : k === 0 && g.missed && g.phase === 'play' ? el('span', { class: 'missed' }, 'Revisa el cartón 👀') : null),
      grid,
    );
  });

  const stageOpen = g.phase === 'play' && g.drawId > 0;
  const lineStage: BingoStage = g.stages.includes('dos') && g.stage !== 'linea' ? 'dos' : 'linea';
  const lineBtn = el('button', { class: 'btn claim', type: 'button', disabled: !stageOpen || g.stage === 'bingo' || g.muted }, lineStage === 'dos' ? '¡Dos líneas!' : '¡Línea!');
  const bingoBtn = el('button', { class: 'btn claim gold', type: 'button', disabled: !stageOpen || g.stage !== 'bingo' || g.muted }, '¡Bingo!');
  lineBtn.addEventListener('click', () => void claim(g.stage === 'bingo' ? lineStage : g.stage));
  bingoBtn.addEventListener('click', () => void claim('bingo'));
  const okBtn = el(
    'button',
    { class: `btn ok${g.ready ? ' done' : ''}`, type: 'button', disabled: !stageOpen || g.ready },
    g.ready ? `✓ Listo · esperando al resto (${g.readyCount} de ${g.readyTotal})` : `OK · Listo (${g.readyCount} de ${g.readyTotal})`,
  );
  okBtn.addEventListener('click', () => void ready(g.drawId, okBtn));

  const prizes = g.prizes.length ? el('div', { class: 'prizes' }, ...g.prizes.map((p) => el('span', { class: p.mine ? 'mine' : '' }, `${STAGE_TXT[p.stage]}: ${p.names}`))) : null;
  const muted = g.muted ? el('div', { class: 'muted-box' }, '🦆 Te toca guardar silencio hasta la próxima bola. Puedes seguir tachando.') : null;
  const paused = view!.paused ? el('div', { class: 'muted-box' }, 'La tele está en pausa.') : null;

  const ducks = g.ducks ? el('div', { class: 'pts ducks', title: 'Cantos falsos' }, `🦆 ${g.ducks}`) : null;
  screen(
    header(s, el('div', { class: 'bar-right' }, ducks, el('div', { class: 'pts' }, `${g.points} ${g.points === 1 ? 'punto' : 'puntos'}`))),
    // En vertical, todo en una columna; en apaisado, bombo y botones a la izquierda y cartones a la derecha.
    el(
      'div',
      { class: 'side' },
      top,
      g.phase === 'over' ? el('section', { class: 'paper center' }, el('h1', {}, g.result)) : el('section', { class: 'buttons' }, el('div', { class: 'row' }, lineBtn, bingoBtn), okBtn),
    ),
    el('div', { class: 'cards' }, paused, ...cardEls, muted, prizes),
  );
  app.className = 'bingo';
}

function portrait(): boolean {
  return window.matchMedia('(orientation: portrait)').matches;
}

/** Pantalla completa y apaisado (Android lo permite tras tocar un botón). */
async function landscape(): Promise<void> {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (window.screen.orientation as ScreenOrientation & { lock(o: string): Promise<void> }).lock('landscape');
  } catch {
    toast('Gira el móvil para ver el cartón más grande.');
  }
}
window.matchMedia('(orientation: portrait)').addEventListener('change', () => render());

/** El pato: reprimenda a pantalla completa en el móvil de quien canta mal. */
function duckScreen(text: string, fakes: number[]): void {
  document.getElementById('duck')?.remove();
  const close = () => box.remove();
  const box = el(
    'div',
    { id: 'duck', class: 'duck', role: 'alertdialog', 'aria-label': '¡Cuac!' },
    el(
      'div',
      { class: 'paper center' },
      el('div', { class: 'duck-big', 'aria-hidden': 'true' }, '🦆'),
      el('h1', {}, '¡Cuac!'),
      el('p', { class: 'lead' }, text),
      fakes.length ? el('p', { class: 'fakes' }, `Tachaste ${fakes.length === 1 ? 'el' : 'los'} ${fakes.join(', ')}, y ${fakes.length === 1 ? 'aún está' : 'aún están'} en el bombo.`) : null,
      el('button', { class: 'btn ok', type: 'button', onclick: close }, 'Vale, me callo'),
    ),
  );
  document.body.append(box);
  buzz(400);
}

async function tap(card: number, cell: number, on: boolean): Promise<void> {
  buzz();
  optimistic.set(`${card}:${cell}`, on);
  if (view?.game) renderBingo(view.game as BingoPhoneView);
  const r = await send({ t: 'mark', card, cell, on });
  if (!r.ok) {
    optimistic.delete(`${card}:${cell}`);
    if (r.msg) toast(r.msg);
    if (view?.game) renderBingo(view.game as BingoPhoneView);
  }
}

async function ready(drawId: number, btn: HTMLButtonElement): Promise<void> {
  btn.disabled = true;
  const r = await send({ t: 'ready', drawId });
  if (!r.ok) {
    btn.disabled = false;
    if (r.msg) toast(r.msg, 'bad');
  } else {
    buzz(25);
    if (r.msg) toast(r.msg);
  }
}

async function claim(stage: BingoStage): Promise<void> {
  buzz(30);
  const r = await send({ t: 'claim', stage });
  if (r.duck) duckScreen(r.msg ?? '', Array.isArray(r.fakes) ? (r.fakes as number[]) : []);
  else if (r.msg) toast(r.msg, r.ok ? 'good' : 'bad');
}

// ---------- Arranque ----------

function fromHash(): boolean {
  const m = /[#&]i=([0-9a-f]{16,64})/.exec(location.hash);
  if (!m) return false;
  // El código de invitación sale de la barra y del historial: no se comparte por error.
  history.replaceState(null, '', location.pathname + location.search);
  // Conservar la sesión guardada hasta confirmar el nuevo código.
  gen++;
  session = '';
  polling?.abort();
  void join(m[1]);
  return true;
}
// Si la página ya estaba abierta y se escanea otro código, el navegador solo cambia el «#».
window.addEventListener('hashchange', () => void fromHash());

if (fromHash()) {
  /* vinculando */
} else if (session) {
  // Nunca se queda la portada verde sin decir nada: se ve que está conectando.
  screen(el('section', { class: 'paper center' }, el('h1', {}, 'Conectando con la tele…')));
  void loop();
} else {
  home();
}
// La página ha arrancado: boot.js ya no tiene que avisar de un navegador demasiado antiguo.
(window as unknown as { __mcOk?: boolean }).__mcOk = true;
