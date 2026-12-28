/**
 * Última llamada en el móvil: arriba, el aviso que hay que decir en voz alta; debajo, los botones de
 * los puestos que lleva cada uno. La pantalla se monta una vez por turno y luego solo se cambia lo
 * que cambia: así no se corta un botón que se está apretando.
 */
import type { AeropuertoPhoneView } from '../src/remote/protocol';
import { dibujo } from '../src/games/aeropuerto/dibujos';
import { sendRetry, type GameCtx } from './ctx';

type V = AeropuertoPhoneView;
type Boton = V['panel'][number];

const MANTEN_MS = 1500;
/** Sin golpes durante este rato, la cuenta vuelve a cero. */
const OLVIDA_MS = 3500;
/** Cuadros de vaho y cuántos hay que limpiar para leer el aviso. */
const VAHO = 18;
const VAHO_LIMPIO = 11;
const OCIO = ['Sin avisos. Disfruta, que dura poco.', 'Todo en orden. Sospechoso.', 'Silencio. Algo se está cayendo en algún sitio.', 'Nada por ahora. Pon cara de trabajar.', 'Un respiro. Coge aire.', 'Calma. Escucha qué piden los demás.', 'Nadie te grita. Aprovecha.', 'Todo va bien. ¿Quién lo ha gafado?', 'Minuto libre. Son diez segundos.', 'Escucha: seguro que alguien te busca.', 'Sin avisos. Finge que tecleas.', 'Paz. Huele a tortilla.'];
/** Al cambiar lo que hay bajo el dedo, un toque que iba para lo de antes no cuenta. */
const CALMA_MS = 450;
const HUMOR = ['#6fae4a', '#e2b32e', '#e07a3a', '#d23a2e'];

let ctx: GameCtx | null = null;
let g: V | null = null;
let recibido = 0;
/** Lo que está montado: si es lo mismo, no se rehace. */
let montado = '';
let raiz: HTMLElement | null = null;
let tapa = '';
let avisoId = -1;
let avisado = false;
let ocio = 0;
let calma = 0;
let enviando = false;
let apretando = false;
let limpiados = 0;
let manchas = 0;
let tic: ReturnType<typeof setInterval> | null = null;
const cuentas = new Map<string, { n: number; t: ReturnType<typeof setTimeout> | null }>();

const q = <T extends HTMLElement = HTMLElement>(s: string): T | null => raiz?.querySelector<T>(s) ?? null;
const pon = (n: Element | null, t: string): void => {
  if (n && n.textContent !== t) n.textContent = t;
};
/** Tiempo que lleva esta vista en el móvil; con la mesa en pausa o en un momento de todos, no corre. */
const pasado = (): number => (!g || ctx?.paused || g.grupo ? 0 : Date.now() - recibido);

async function manda(cmd: Record<string, unknown> & { t: string }, calla = false): Promise<boolean> {
  if (!ctx || !g) return false;
  const r = await sendRetry(ctx, { ...cmd, key: g.key });
  if (!r.ok && r.msg && !calla) ctx.toast(r.msg, 'bad');
  return r.ok;
}

/** Botones de fuera del turno: uno cada vez. */
async function act(cmd: Record<string, unknown> & { t: string }): Promise<void> {
  if (enviando || !ctx || Date.now() < calma) return;
  enviando = true;
  ctx.buzz(25);
  try {
    await manda(cmd);
  } finally {
    enviando = false;
  }
}

// ---------- El panel ----------

function usa(b: Boton, v = -1): void {
  if (Date.now() < calma) return;
  ctx?.buzz(35);
  void manda({ t: 'usa', m: b.id, v });
}

function fabrica(c: GameCtx, b: Boton): HTMLElement {
  const { el } = c;
  const ico = () => el('i', { class: 'ae-mi', html: dibujo(b.dib, 44) });
  if (b.tipo === 'elige') {
    const caja = el('div', { class: 'ae-mb elige', 'data-m': b.id }, el('div', { class: 'ae-mn' }, ico(), el('span', {}, b.nombre)));
    const fila = el('div', { class: `ae-mops${b.ops.some((o) => o.length > 6) ? ' largas' : ''}${b.ops.length === 4 ? ' cuatro' : ''}` });
    b.ops.forEach((o, i) => {
      const x = el('button', { type: 'button', class: 'ae-mo' }, o);
      x.addEventListener('click', () => usa(b, i));
      fila.append(x);
    });
    caja.append(fila);
    return caja;
  }
  const pista = b.tipo === 'machaca' ? `¡${b.golpes} golpes!` : b.tipo === 'manten' ? 'Sin soltar' : '';
  const lleno = el('u');
  const x = el('button', { type: 'button', class: `ae-mb ${b.tipo}`, 'data-m': b.id }, lleno, ico(), el('span', {}, b.nombre), pista ? el('em', {}, pista) : null);
  const nivel = (k: number) => (lleno.style.transform = `scaleX(${k})`);
  if (b.tipo === 'toca') x.addEventListener('click', () => usa(b));
  else if (b.tipo === 'machaca') {
    const cta = { n: 0, t: null as ReturnType<typeof setTimeout> | null };
    cuentas.set(b.id, cta);
    const cero = () => {
      cta.n = 0;
      nivel(0);
    };
    // Al tocar, no al soltar: a golpes rápidos se pierden clics.
    const golpe = () => {
      if (x.classList.contains('atasco') || Date.now() < calma) return;
      ctx?.buzz(12);
      cta.n++;
      nivel(Math.min(1, cta.n / b.golpes));
      if (cta.t) clearTimeout(cta.t);
      if (cta.n >= b.golpes) {
        usa(b);
        cta.t = setTimeout(cero, 250);
        cta.n = 0;
      } else cta.t = setTimeout(cero, OLVIDA_MS);
    };
    if ('PointerEvent' in window) x.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      golpe();
    });
    x.addEventListener('click', (e) => {
      // Con teclado (o sin eventos de puntero) solo llega el clic.
      if (!('PointerEvent' in window) || e.detail === 0) golpe();
    });
  } else {
    let t: ReturnType<typeof setTimeout> | null = null;
    aprieta(x, () => {
      if (x.classList.contains('atasco')) return;
      ctx?.buzz(20);
      lleno.style.transition = `transform ${MANTEN_MS}ms linear`;
      nivel(1);
      t = setTimeout(() => {
        t = null;
        lleno.style.transition = '';
        nivel(0);
        usa(b);
      }, MANTEN_MS);
    }, () => {
      if (!t) return;
      clearTimeout(t);
      t = null;
      lleno.style.transition = '';
      nivel(0);
    });
  }
  return x;
}

/** Apretar y soltar, también si el dedo se sale del botón. */
function aprieta(x: HTMLElement, baja: () => void, sube: () => void): void {
  let dentro = false;
  const no = () => {
    if (!dentro) return;
    dentro = false;
    sube();
  };
  const si = () => {
    if (dentro) return;
    dentro = true;
    baja();
  };
  if ('PointerEvent' in window) {
    x.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try {
        x.setPointerCapture(e.pointerId);
      } catch {
        /* el dedo ya se ha ido */
      }
      si();
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) x.addEventListener(n, no);
  } else {
    x.addEventListener('touchstart', (e) => {
      e.preventDefault();
      si();
    }, { passive: false });
    x.addEventListener('touchend', no);
    x.addEventListener('touchcancel', no);
  }
  x.addEventListener('contextmenu', (e) => e.preventDefault());
}

// ---------- Lo que cambia durante el turno ----------

function pintaAviso(): void {
  const caja = q('.ae-mav');
  if (!caja || !g || !ctx) return;
  const a = g.aviso;
  if ((a?.id ?? -1) !== avisoId) {
    avisoId = a?.id ?? -1;
    avisado = false;
    limpiados = 0;
    caja.classList.remove('prisa');
    caja.classList.toggle('hay', !!a);
    if (a) {
      ctx.buzz(45);
      if (!ctx.paused && caja.animate) caja.animate([{ transform: 'scale(.94)' }, { transform: 'scale(1.03)' }, { transform: 'none' }], { duration: 260 });
    } else ocio++;
    vaho(caja, !!a && g.lio === 'niebla');
  }
  const t = q('.ae-mtx');
  const txt = a ? a.txt : OCIO[ocio % OCIO.length];
  pon(t, txt);
  t?.classList.toggle('largo', txt.length > 52);
  pon(q('.ae-mdi'), a ? 'Dilo en voz alta' : 'Atento a los demás');
}

/** Con niebla, el aviso sale empañado: se limpia pasando el dedo. */
function vaho(caja: HTMLElement, hay: boolean): void {
  caja.querySelector('.ae-mva')?.remove();
  if (!hay || !ctx) return;
  const v = ctx.el('div', { class: 'ae-mva', 'aria-hidden': 'true' }, ...Array.from({ length: VAHO }, () => ctx!.el('i')), ctx.el('b', {}, 'Frota para leer'));
  const limpia = (x: number, y: number) => {
    for (const c of Array.from(v.querySelectorAll('i:not(.no)'))) {
      const r = c.getBoundingClientRect();
      if (x < r.left - 8 || x > r.right + 8 || y < r.top - 8 || y > r.bottom + 8) continue;
      c.classList.add('no');
      limpiados++;
    }
    if (limpiados) v.querySelector('b')?.remove();
    if (limpiados >= VAHO_LIMPIO) v.remove();
  };
  v.addEventListener('pointerdown', (e) => limpia(e.clientX, e.clientY));
  v.addEventListener('pointermove', (e) => limpia(e.clientX, e.clientY));
  for (const n of ['touchstart', 'touchmove'] as const) v.addEventListener(n, (e) => {
    e.preventDefault();
    limpia(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: false });
  caja.append(v);
}

function pintaTiempo(): void {
  if (!g || !raiz?.isConnected) {
    if (tic) clearInterval(tic);
    tic = null;
    return;
  }
  const p = pasado();
  const s = Math.max(0, Math.ceil((g.restan - p) / 1000));
  pon(document.querySelector('.ae-mt'), `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  const a = g.aviso;
  const barra = q('.ae-mq');
  if (barra) {
    const k = a ? Math.max(0, a.queda - p) / a.total : 0;
    barra.style.transform = `scaleX(${k.toFixed(3)})`;
    const prisa = !!a && a.queda - p < 5000;
    q('.ae-mav')?.classList.toggle('prisa', prisa);
    if (prisa && !avisado && !ctx?.paused && !g.grupo) {
      avisado = true;
      ctx?.buzz(180);
    }
  }
  for (const b of g.panel) q(`[data-m="${b.id}"]`)?.classList.toggle('atasco', b.atasco - p > 0);
}

/** Lo que tapa los botones: un apuro o el momento de todos a la vez. */
function pintaTapa(): void {
  const sitio = q('.ae-mtapa');
  if (!sitio || !g || !ctx) return;
  const { el } = ctx;
  const { apuro: a, grupo: G } = g;
  const key = G ? `g${G.titulo}` : a ? `a${a.id}${a.id === 'cafe' ? '' : a.n}${a.oyendo}` : '';
  if (key !== tapa) {
    // Se destapan los botones, o aparecen dos donde se estaba dando golpes. El café se limpia ya.
    if (tapa !== '?') calma = Date.now() + CALMA_MS;
    tapa = key;
    apretando = false;
    sitio.hidden = !key;
    sitio.className = `ae-mtapa${G ? ' todos' : a?.id === 'cafe' ? ' cafe' : ''}`;
    if (G) {
      ctx.buzz(220);
      const b = el('button', { type: 'button', class: 'btn claim gold ae-mjun' }, G.boton);
      aprieta(b, () => {
        apretando = true;
        b.classList.add('on');
        ctx?.buzz(30);
        void manda({ t: 'grupo', si: true }, true);
      }, () => {
        apretando = false;
        b.classList.remove('on');
        void manda({ t: 'grupo', si: false }, true);
      });
      sitio.replaceChildren(el('div', { class: 'ae-mg' }, el('i', { html: dibujo(G.dib, 72) }), el('strong', {}, G.titulo), el('span', {}, G.que)), b, el('p', { class: 'ae-mf' }));
    } else if (a?.id === 'cafe') {
      ctx.buzz(120);
      manchas = a.n;
      sitio.replaceChildren(
        el('div', { class: 'ae-mman' }, ...Array.from({ length: a.n }, (_, i) => el('i', { style: `left:${[4, 46, 20, 60, 34, 8][i % 6]}%;top:${[4, 0, 34, 38, 62, 64][i % 6]}%` }))),
        el('div', { class: 'ae-mg' }, el('strong', {}, a.titulo), el('span', {}, a.que)),
      );
      const paso = (e: Event) => {
        e.preventDefault();
        if (manchas <= 0) return;
        manchas--;
        ctx?.buzz(20);
        pintaManchas();
        void manda({ t: 'apuro', v: 0 }, true);
      };
      sitio.onpointerdown = 'PointerEvent' in window ? paso : null;
      sitio.ontouchstart = 'PointerEvent' in window ? null : paso;
    } else if (a) {
      ctx.buzz(120);
      sitio.replaceChildren(
        el('div', { class: 'ae-mg' }, el('i', { html: dibujo(a.dib, 84) }), el('strong', {}, a.oyendo ? 'Escuchando el audio' : a.titulo), el('span', {}, a.oyendo ? '«A ver, lo primero, no te preocupes. Lo segundo…»' : a.que)),
        a.oyendo ? el('p', { class: 'ae-mf' }, 'Ya no se puede parar.') : el('div', { class: 'ae-mr' }, ...a.ops.map((o, i) => {
          const b = el('button', { type: 'button', class: 'btn' }, o);
          b.addEventListener('click', () => void act({ t: 'apuro', v: i }));
          return b;
        })),
      );
    }
    if (a?.id !== 'cafe' || G) {
      sitio.onpointerdown = null;
      sitio.ontouchstart = null;
    }
  }
  if (G) pon(q('.ae-mf'), G.faltan.length ? `${G.faltan.length > 1 ? 'Faltan' : 'Falta'}: ${G.faltan.join(', ')}` : '¡Ya estáis todos! No soltéis.');
  else if (a?.id === 'cafe') {
    manchas = Math.min(manchas, a.n);
    pintaManchas();
  }
}
function pintaManchas(): void {
  q('.ae-mtapa')?.querySelectorAll('.ae-mman i').forEach((m, i) => m.classList.toggle('no', i >= manchas));
}

// ---------- Pantallas ----------

export function renderAeropuerto(v: V, c: GameCtx): void {
  ctx = c;
  const { el } = c;
  g = v;
  recibido = Date.now();
  const enTurno = v.fase === 'turno' && !c.paused;
  const key = enTurno ? [v.key, c.seat.name, v.panel.map((b) => `${b.id}${b.golpes}`).join(',')].join('|') : '';
  if (key && key === montado && raiz?.isConnected) {
    refresca();
    return;
  }
  const antes = montado;
  montado = key;
  if (key) {
    // Cambian los botones a mitad de turno (relevo o huelga): que se note en la mano.
    if (antes && antes.split('|')[0] === v.key) {
      c.buzz(250);
      calma = Date.now() + 2 * CALMA_MS;
    }
    tapa = '?';
    avisoId = -2;
    cuentas.clear();
    const mitad = v.panel.filter((b) => b.tipo !== 'elige');
    // De tres en tres solo si las opciones de arriba ya se llevan el alto.
    const cols = mitad.length < 2 ? 1 : mitad.length === 3 && v.panel.length > 4 ? 3 : 2;
    raiz = el('div', { class: 'ae-mcuerpo' },
      el('section', { class: 'ae-mav', 'aria-live': 'polite' }, el('small', { class: 'ae-mdi' }), el('strong', { class: 'ae-mtx' }), el('div', { class: 'ae-mqq' }, el('div', { class: 'ae-mq' }))),
      el('div', { class: 'ae-mpan' },
        el('div', { class: `ae-mrej${v.panel.filter((b) => b.tipo === 'elige').length < 3 ? ' holgado' : ''}` }, ...v.panel.filter((b) => b.tipo === 'elige').map((b) => fabrica(c, b)), el('div', { class: `ae-mdos${cols === 2 && mitad.length % 2 ? ' impar' : ''}${mitad.length < 4 ? ' pocos' : ''}${cols === 3 ? ' tres' : ''}`, style: `--cols:${cols};--filas:${Math.ceil(mitad.length / cols)};--n:${mitad.length}` }, ...mitad.map((b) => fabrica(c, b)))),
        el('div', { class: 'ae-mtapa', hidden: true }),
      ),
    );
    c.screen(cabecera(c, v), raiz);
    clase('turno');
    tic ??= setInterval(pintaTiempo, 200);
    refresca();
    return;
  }
  raiz = null;
  c.screen(cabecera(c, v), ...(c.paused ? [estado(c, 'Mesa en pausa', 'El aeropuerto espera. Es la única vez que lo hará.')] : v.fase === 'prep' ? prep(c, v) : v.fase === 'mejora' ? mejora(c, v) : balance(c, v)));
  clase(c.paused ? 'pausa' : v.fase);
}

const clase = (x: string): void => void (document.getElementById('app')!.className = `oca aero ${x}`);

function cabecera(c: GameCtx, v: V): HTMLElement {
  const { el } = c;
  return c.header(c.seat, el('div', { class: 'bar-right' }, el('div', { class: 'pts ae-mp' }, el('i', { class: 'ae-mh', title: 'Paciencia de los pasajeros', style: `background:${HUMOR[v.humor]}` }), el('span', { class: 'ae-mt' }, v.fase === 'turno' ? '' : `Turno ${v.turno}`))));
}
const estado = (c: GameCtx, t: string, s: string, mio = false): HTMLElement => c.el('div', { class: `dom-status${mio ? ' mine' : ''}` }, c.el('strong', {}, t), s ? c.el('span', {}, s) : null);

function refresca(): void {
  const h = document.querySelector<HTMLElement>('.ae-mh');
  if (h && g) h.style.background = HUMOR[g.humor];
  pintaAviso();
  pintaTapa();
  pintaTiempo();
  // La tele cree que apretamos y ya no (o al revés): se le vuelve a decir.
  if (g?.grupo && g.grupo.mio !== apretando && !enviando) {
    enviando = true;
    void manda({ t: 'grupo', si: apretando }, true).finally(() => (enviando = false));
  }
}

function prep(c: GameCtx, v: V): HTMLElement[] {
  const { el } = c;
  const lista = v.puestos.length > 1 ? `${v.puestos.slice(0, -1).join(', ')} y ${v.puestos[v.puestos.length - 1]}` : v.puestos[0];
  const go = el('button', { type: 'button', class: 'btn claim gold ae-mgo', disabled: v.listo }, v.listo ? 'Esperando a los demás' : '¡A mi puesto!');
  go.addEventListener('click', () => void act({ t: 'listo' }));
  const facil = el('button', { type: 'button', class: 'ae-mfac', role: 'switch', 'aria-checked': v.peque ? 'true' : 'false' }, el('span', {}, 'Avisos fáciles', el('small', {}, 'Dicen el puesto y el botón, tal cual')), el('b', {}, v.peque ? 'Sí' : 'No'));
  facil.addEventListener('click', () => void act({ t: 'peque', si: !v.peque }));
  return [
    estado(c, `Te toca: ${lista}`, v.turno === 1 ? 'Di en voz alta lo que te salga arriba. Y pulsa abajo lo que te pidan.' : `${v.lioNombre}. ${v.lioQue}`, true),
    el('div', { class: 'ae-mver' }, ...v.panel.map((b) => el('div', {}, el('i', { html: dibujo(b.dib, 40) }), el('span', {}, b.nombre)))),
    facil,
    go,
  ];
}

function mejora(c: GameCtx, v: V): HTMLElement[] {
  const { el } = c;
  return [
    estado(c, v.voto === null ? '¿Qué mejoramos?' : 'Voto apuntado', v.voto === null ? 'Gana la más votada. Podéis discutir.' : 'Puedes cambiarlo mientras votan los demás.', v.voto === null),
    el('div', { class: 'ae-mvot' }, ...v.mejoras.map((m, i) => {
      const b = el('button', { type: 'button', class: v.voto === i ? 'on' : '', 'aria-pressed': v.voto === i ? 'true' : 'false' }, el('i', { html: dibujo(m.dib, 60) }), el('span', {}, el('strong', {}, m.nombre), m.que));
      b.addEventListener('click', () => void act({ t: 'voto', i }));
      return b;
    })),
  ];
}

function balance(c: GameCtx, v: V): HTMLElement[] {
  const { el } = c;
  return [
    el('div', { class: 'ae-mest', role: 'img', 'aria-label': `${v.estrellas} de 5 estrellas` }, '★'.repeat(v.estrellas), el('span', {}, '★'.repeat(5 - v.estrellas))),
    estado(c, v.lema, 'Mira la tele: ha salido el periódico.'),
    el('section', { class: 'ae-mmed' }, el('small', {}, 'Tu medalla'), el('strong', {}, v.medalla)),
  ];
}
