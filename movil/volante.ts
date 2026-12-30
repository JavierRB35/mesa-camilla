/**
 * El móvil como volante, para el autobús, la carrera y el avión: se entra con un nombre, se elige cómo conducir
 * y se espera. En el autobús, el turno; en la carrera salen todos a la vez.
 * Dos maneras: inclinando el móvil (solo en la página segura) o con los dedos: se arrastra a los lados
 * para girar y hay dos pedales (siempre). A quién le toca lo dice la tele en cada respuesta.
 */
import './compat';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/lora/700.css';
import './volante.css';
import { VOLANTE } from '../src/autobus/dibujo';
import { acomoda, aprende, arriba, centrar, esAdelante, GESTO, inclinado, leer, leerMorro, VUELTO, type Postura, type Vec } from '../src/autobus/inclinacion';
import type { Broma } from '../src/avion/viaje';
import type { Envio, Estado, Faena } from '../src/autobus/volante';
import { AVION, BROMA_ES, DIBUJO_BROMA, mandoAvion, zonaVuelo } from './avion';
import { color, esperaCarrera, mandoCarrera } from './carrera';
import { boton, el } from './dom';

const app = document.getElementById('app')!;
const RUTA = '/v1/volante';
/** Separación mínima entre envíos y cuántos pueden ir a la vez (el segundo, solo si el primero tarda). */
const CADA_MS = 16;
const TARDA_MS = 60;
/** En la carrera conducen hasta ocho a la vez: menos envíos, y casi ninguno si no se mueve el volante. */
const CADA_CARRERA_MS = 33;
const QUIETO_MS = 120;
/** Dedo: arrastrar este trozo de pantalla gira a tope. */
const DEDO_TOPE = 150;

function rueda(): HTMLElement {
  const d = el('div', 'rueda');
  d.innerHTML = VOLANTE;
  return d;
}
function dibujado(svg: string): HTMLElement {
  const d = el('div', 'rueda');
  d.innerHTML = svg;
  return d;
}
const gira = (r: HTMLElement, grados: number) => ((r.firstElementChild as SVGElement).style.transform = `rotate(${grados.toFixed(1)}deg)`);

// ---------- Envíos a la tele ----------
// Al pasar a la página segura, la identidad y el nombre van en la dirección: allí no se ve lo guardado aquí.
const viene = new URLSearchParams(location.hash.slice(1));
const id = viene.get('i') || Math.random().toString(36).slice(2, 12);
const NOMBRE = 'mc.volante.nombre';
const LARGO = 12;
/** Cómo condujo la última vez y los gestos que enseñó: la próxima entra directo. */
const FORMA = 'mc.volante.forma';
const MESA = 'mc.volante.mesa';
const POSTURA = 'mc.volante.postura';
const guardada = (): Postura | null => {
  try {
    return JSON.parse(localStorage.getItem(POSTURA) ?? 'null') as Postura | null;
  } catch {
    return null;
  }
};
let nombre = (viene.get('q') || localStorage.getItem(NOMBRE) || '').slice(0, LARGO);
/** Lo último que ha dicho la tele. */
let tele: Estado | null = null;
// Las cuentas empiezan en la hora: la página segura sigue donde lo dejó la otra.
const mando = { e: 'hola' as Envio['e'], c: Date.now(), m: 'dedo' as Envio['m'], g: 0, a: 0, l: Date.now() };
/** Lo último que se ha mandado en la carrera. */
let dicho = { g: 0, l: 0 };
let n = Date.now();
let rtt = 0;
let volando = 0;
let ultimo = 0;
let bien = performance.now();
/** La página de la mesa, si la tele la ha dicho. Se guarda: sirve también si la tele se cierra y se abre otro día. */
let mesa = localStorage.getItem(MESA) ?? '';
let yendo = false;
function aLaMesa(): void {
  if (yendo || !mesa || new URL(mesa).hostname !== location.hostname) return;
  yendo = true;
  location.replace(mesa);
}
// Si el volante ya no contesta pero la mesa sí, la tele está con otro juego. En la página segura (la de
// inclinar) el navegador no deja mirarlo: allí sale el botón de `sala`.
setInterval(() => {
  if (!perdido() || !mesa || location.protocol !== 'http:') return;
  fetch(mesa, { mode: 'no-cors', cache: 'no-store' }).then(() => perdido() && aLaMesa(), () => undefined);
}, 4000);

async function manda(): Promise<void> {
  const t = performance.now();
  ultimo = t;
  volando++;
  const corta = new AbortController();
  const reloj = setTimeout(() => corta.abort(), 1500);
  dicho = { g: mando.g, l: mando.l };
  const envio: Envio = { i: id, n: ++n, ...mando, g: Math.round(mando.g * 1000) / 1000, a: Math.round(mando.a * 1000) / 1000, r: Math.round(rtt * 10) / 10, ...(nombre && { q: nombre }), ...(pide && { o: pide.o, k: pide.k }) };
  try {
    const r = await fetch(RUTA, { method: 'POST', body: JSON.stringify(envio), cache: 'no-store', signal: corta.signal });
    if (r.ok) {
      bien = performance.now();
      rtt = bien - t;
      if (r.status === 200) tele = JSON.parse(await r.text()) as Estado;
      if (tele?.u && tele.u !== mesa) localStorage.setItem(MESA, (mesa = tele.u));
    }
  } catch {
    // Sin red: se verá en `bien`. Se reintenta con calma.
    ultimo = performance.now() + 200;
  } finally {
    clearTimeout(reloj);
    volando--;
  }
}
setInterval(() => {
  // La tele prepara otro juego: de vuelta a la página de la mesa, donde este móvil se sienta solo.
  if (tele?.f === 'mesa') aLaMesa();
  const hace = performance.now() - ultimo;
  if (mando.e !== 'marcha') {
    if (hace > (mando.e === 'listo' && tele?.f !== 'menu' ? 350 : 1000) && !volando) void manda();
    return;
  }
  const cada = !tele?.k ? CADA_MS : dicho.l !== mando.l || Math.abs(dicho.g - mando.g) > 0.012 ? CADA_CARRERA_MS : QUIETO_MS;
  if (hace >= cada && (volando === 0 || (volando === 1 && hace > TARDA_MS))) void manda();
}, 8);
/** Lo que se ha pedido poner, hasta que la tele conteste. */
let pide: { o: Faena | Broma; k: number } | null = null;
/** La tele tiene puesto el avión. */
const esAvion = () => tele?.b !== undefined;
const lleva = () => (esAvion() ? 'Pilota' : 'Conduce');
const sinTele = () => performance.now() - bien > 1500;
const perdido = () => performance.now() - bien > 6000;

// ---------- Conducir ----------
/** Una manera de conducir ya preparada: `sube` pone los mandos y devuelve cómo quitarlos. */
interface Forma {
  m: Envio['m'];
  /** Qué hacer con las manos, en el autobús y en el avión. */
  consejo: string;
  vuelo: string;
  sube(): () => void;
  /** Lo mismo para la carrera, donde solo se gira: pone lo suyo en `vista`. */
  guia(vista: HTMLElement): () => void;
  quita(): void;
}
let forma: Forma | null = null;
let despierto: { release(): Promise<void> } | null = null;
/** Quita lo que hay en pantalla (mandos, relojes). */
let deja: (() => void) | null = null;
const limpia = () => {
  deja?.();
  deja = null;
};

async function pantallaEntera(): Promise<void> {
  try {
    await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    // Que no se gire la página al girar el volante. En iPhone no se puede: allí da igual que gire.
    await (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape');
  } catch {
    /* no todos los móviles dejan */
  }
}
function suelta(): void {
  void despierto?.release().catch(() => undefined);
  despierto = null;
}
async function noDuermas(): Promise<void> {
  if (despierto) return;
  try {
    despierto = (await (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen')) ?? null;
  } catch {
    /* sin permiso o sin página segura */
  }
}

/** Preparado: se queda en la sala hasta que la tele diga que le toca. */
function preparado(f: Forma): void {
  forma = f;
  mando.m = f.m;
  void noDuermas();
  sala();
}

// ---------- Fastidiar a quien conduce ----------
const DIBUJO: Record<Faena, string> = {
  vacas: '<path d="M14 20L6 8L22 14ZM50 20L58 8L42 14Z" fill="#f3e9d2"/><ellipse cx="32" cy="30" rx="19" ry="21" fill="#fbf7ee"/><path d="M14 20q9 -7 13 3q-4 12 -13 8z" fill="#34302f"/><ellipse cx="32" cy="43" rx="14" ry="10" fill="#eeb0a4"/><g fill="#34302f"><circle cx="24" cy="28" r="3"/><circle cx="40" cy="28" r="3"/><circle cx="27" cy="43" r="2.4"/><circle cx="37" cy="43" r="2.4"/></g>',
  obras: '<path d="M12 12V58M52 12V58" stroke="#34302f" stroke-width="5"/><rect x="4" y="16" width="56" height="13" fill="#fff"/><rect x="4" y="36" width="56" height="13" fill="#fff"/><g fill="#d9322e"><path d="M4 16h12l-6 13H4zM26 16h12l-6 13H20zM48 16h12v4l-4 9H42zM4 36h12l-6 13H4zM26 36h12l-6 13H20zM48 36h12v4l-4 9H42z"/></g>',
  atasco: '<g fill="#f7d046"><path d="M3 42l5 -12h16l5 12v10H3z"/></g><g fill="#7ec8e3"><path d="M35 42l5 -12h16l5 12v10H35z"/></g><path d="M19 22l5 -11h16l5 11v9H19z" fill="#ff8a6b"/><g fill="#34302f"><circle cx="9" cy="53" r="4"/><circle cx="23" cy="53" r="4"/><circle cx="41" cy="53" r="4"/><circle cx="55" cy="53" r="4"/></g>',
  gps: '<path d="M32 60V34Q32 22 20 22H14" fill="none" stroke="#7ddc8a" stroke-width="9"/><path d="M18 8V36L2 22Z" fill="#7ddc8a"/><path d="M44 12q0 -8 8 -8t8 8q0 6 -8 9v6" fill="none" stroke="#f7d046" stroke-width="5"/><circle cx="52" cy="35" r="3.4" fill="#f7d046"/>',
};
const FAENA_ES: Record<Faena, string> = { vacas: 'Vacas', obras: 'Obras', atasco: 'Atasco', gps: 'Liar al GPS' };
let veces = Date.now();

/** Los mandos de quien mira: cuatro faenas (o cuatro bromas, en el avión) y una recarga para todas. */
function faenas(): { vista: HTMLElement; pinta(): void } {
  const titulo = el('h1', '');
  const pie = el('p', '');
  let lista = 0;
  let total = 1;
  let nota = '';
  let borra = 0;
  const barra = el('i');
  const [textos, dibujos] = (esAvion() ? [BROMA_ES, DIBUJO_BROMA] : [FAENA_ES, DIBUJO]) as readonly Record<string, string>[];
  const botones = (Object.keys(textos) as (Faena | Broma)[]).map((x) => {
    const b = boton('', 'faena', () => {
      if (pide || performance.now() < lista) return;
      pide = { o: x, k: ++veces };
      navigator.vibrate?.(30);
      void manda();
    });
    b.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${dibujos[x]}</svg>`;
    b.append(el('span', '', textos[x]));
    return b;
  });
  return {
    vista: el('div', 'conduce faenas', el('div', 'cabeza', titulo, pie, el('div', 'recarga', barra)), ...botones),
    pinta: () => {
      const t = performance.now();
      const r = tele?.o?.[id];
      if (pide && r && r.k >= pide.k) {
        pide = null;
        total = Math.max(1, r.s);
        lista = t + r.s * 1000;
        nota = r.s ? '' : 'Ahora no cabe. Prueba en un momento.';
        borra = t + 2500;
      }
      if (t > borra) nota = '';
      const falta = Math.max(0, lista - t) / 1000;
      const di = (e: HTMLElement, x: string) => e.textContent !== x && (e.textContent = x);
      di(titulo, sinTele() ? 'No llego a la tele' : `${lleva()} ${tele?.n ?? ''}`);
      di(pie, nota || (falta ? `Recargando… ${Math.ceil(falta)}` : '¡Pónselo difícil!'));
      barra.style.transform = `scaleX(${(1 - falta / total).toFixed(3)})`;
      const quietos = !!pide || falta > 0;
      for (const b of botones) if (b.disabled !== quietos) b.disabled = quietos;
    },
  };
}

/** Este móvil está en la carrera y ya se corre. */
const corriendo = () => tele?.f === 'marcha' && !!tele.k?.[id];

const mio = () => tele?.id === id && (tele.f === 'turno' || tele.f === 'pausa');

function sala(): void {
  limpia();
  mando.e = 'listo';
  mando.g = mando.a = 0;
  pide = null;
  let antes = '';
  let enInicio = false;
  const vuelve = boton('Volver a la mesa', 'sec', aLaMesa);
  let puesta: { toca: boolean; avion: boolean; h: HTMLElement; p: HTMLElement; vista: HTMLElement } | null = null;
  let mandos: ReturnType<typeof faenas> | null = null;
  const pinta = () => {
    const f = tele?.f;
    if (enInicio !== (f === 'menu')) {
      // Mientras la tele está en el inicio, el móvil se puede dormir.
      enInicio = f === 'menu';
      if (enInicio) suelta();
      else void noDuermas();
    }
    if (corriendo() && !sinTele() && !document.hidden) return corre();
    // Mientras conduce otro, se le pueden poner cosas delante.
    if (f === 'marcha' && !tele!.k && tele!.id !== id) {
      const nuevo = `faenas ${tele!.v}`;
      if (antes !== nuevo) {
        antes = nuevo;
        puesta = null;
        pide = null;
        mandos = faenas();
        app.replaceChildren(mandos.vista);
      }
      return mandos!.pinta();
    }
    const toca = mio();
    // La cuenta atrás de la tele ha llegado a cero: arranca sin tocar nada.
    if (toca && tele!.s === 0 && !sinTele()) return void arranca();
    const puntos = tele?.p[id];
    const otra = tele?.k ? esperaCarrera(tele, id, nombre) : f === 'menu' ? { titulo: `Listo, ${nombre}`, texto: 'Elegid juego en la tele.' } : null;
    const titulo = sinTele()
      ? 'No llego a la tele'
      : otra ? otra.titulo
      : toca
        ? f === 'pausa' ? 'En pausa' : `¡Te toca, ${tele!.n}!`
        : f === 'final'
          ? puntos === undefined ? 'Fin de la ronda' : puntos === 1 ? 'Has hecho 1 punto' : `Has hecho ${puntos} puntos`
          : f && f !== 'espera' ? `${lleva()} ${tele!.n}` : `Listo, ${nombre}`;
    const texto = sinTele()
      ? 'Mira que el móvil siga en el wifi de casa.'
      : otra ? otra.texto
      : toca
        ? `${esAvion() ? forma!.vuelo : forma!.consejo} ${tele!.s ? `${f === 'pausa' ? 'Sigues' : esAvion() ? 'Sales' : 'Arrancas'} en ${tele!.s}…` : `Toca la pantalla para ${f === 'pausa' ? 'seguir' : esAvion() ? 'salir' : 'arrancar'}.`}`
        : f === 'final'
          ? 'Para repetir, «Otra vez» en la tele.'
          : f && f !== 'espera' ? (puntos === undefined ? 'Mira la tele, que luego vas tú.' : `Tú ya tienes ${puntos}. A ver si te gana.`) : 'Cuando estéis todos, «Empezar» en la tele.';
    vuelve.style.display = perdido() && mesa ? '' : 'none';
    // También cambia el dibujo: al entrar aún no se sabe qué juego hay en la tele.
    const nuevo = `${esAvion()} ${titulo}${texto}`;
    if (antes === nuevo) return;
    antes = nuevo;
    // En la carrera, un marco del color de su cacharro.
    const suyo = tele?.k?.[id];
    const marco = suyo ? `inset 0 0 0 14px ${color(suyo.c)}` : '';
    if (puesta) puesta.vista.style.boxShadow = marco;
    // Solo cambian las letras: rehacer la pantalla a mitad de un toque se lo tragaba.
    if (puesta?.toca === toca && puesta.avion === esAvion()) {
      puesta.h.textContent = titulo;
      puesta.p.textContent = texto;
      return;
    }
    if (toca && f === 'turno') navigator.vibrate?.([60, 60, 60]);
    const [r, h, p] = [esAvion() ? dibujado(AVION) : rueda(), el('h1', '', titulo), el('p', '', texto)];
    const vista = el('div', `conduce sala${toca ? ' toca' : ''}`, r, el('div', '', h, p), vuelve, boton('Cambiar', 'sec', () => inicio()));
    vista.style.boxShadow = marco;
    puesta = { toca, avion: esAvion(), h, p, vista };
    if (toca)
      vista.addEventListener('click', (e) => {
        if (!(e.target as Element).closest('button')) void arranca();
      });
    app.replaceChildren(vista);
  };
  pinta();
  const t = setInterval(pinta, 150);
  deja = () => clearInterval(t);
}

/** Se ha chocado: vibra más rato cuanto más fuerte. Safari no deja vibrar: allí se enciende la pantalla. */
function nota(ms: number): void {
  if (navigator.vibrate) return void navigator.vibrate(ms > 200 ? [ms, 50, ms / 2] : ms);
  const d = el('div', 'golpe');
  document.body.append(d);
  requestAnimationFrame(() => requestAnimationFrame(() => (d.style.opacity = '0')));
  setTimeout(() => d.remove(), ms + 500);
}

/** En el avión, lo que hace el botón lo decide la tele. */
function toque(): void {
  mando.l++;
  navigator.vibrate?.(30);
}

async function arranca(): Promise<void> {
  if (!mio()) return;
  const { v } = tele!;
  let { g } = tele!;
  limpia();
  const baja = forma!.sube();
  mando.g = mando.a = 0;
  mando.c++;
  mando.e = 'marcha';
  let visto = false;
  // La tele manda: si para el turno o le toca a otro, se suelta el volante.
  const t = setInterval(() => {
    if (!tele) return;
    if (tele.g > g) nota(tele.d);
    g = tele.g;
    if (tele.v === v && tele.f === 'marcha') visto = true;
    else if (tele.v !== v || visto) sala();
  }, 60);
  deja = () => {
    clearInterval(t);
    baja();
  };
  await pantallaEntera();
}

/** La carrera: se gira y se toca. Empieza y acaba cuando lo dice la tele. */
function corre(): void {
  limpia();
  mando.g = mando.a = 0;
  mando.c++;
  mando.e = 'marcha';
  let p = tele!.k![id];
  const m = mandoCarrera(p, forma!.m, () => {
    if (!p.o || p.o === 'abre' || p.x) return;
    mando.l++;
    navigator.vibrate?.(30);
  });
  const baja = forma!.guia(m.vista);
  app.replaceChildren(m.vista);
  const pinta = () => {
    if (!corriendo()) return sala();
    const q = tele!.k![id];
    if (q.g > p.g) nota(q.d);
    else if (q.o !== p.o && q.o && q.o !== 'abre') navigator.vibrate?.([20, 30, 20]);
    p = q;
    m.pinta(q, sinTele());
  };
  const t = setInterval(pinta, 50);
  deja = () => {
    clearInterval(t);
    baja();
  };
  pinta();
}

/** Soltar el volante a mitad: la tele se queda en pausa y se sigue tocando. En la carrera, conduce la máquina. */
function para(): void {
  if (mando.e !== 'marcha') return;
  mando.e = 'para';
  void manda().then(sala);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) para();
});

function conLinea(vista: HTMLElement, linea: HTMLElement, texto: () => string): () => void {
  app.replaceChildren(vista);
  const t = setInterval(() => {
    const x = sinTele() ? 'No llego a la tele' : texto();
    if (linea.textContent !== x) linea.textContent = x;
  }, 120);
  return () => clearInterval(t);
}

/** `como`: enseñando otra vez los gestos, o al entrar, sin que nadie haya tocado nada todavía. */
async function inclinando(como?: 'otra vez' | 'solo'): Promise<void> {
  type Permiso = { requestPermission?(): Promise<string> };
  try {
    // iPhone pregunta, y solo si se acaba de tocar la pantalla; los demás dicen que sí sin preguntar.
    const p = await (DeviceOrientationEvent as unknown as Permiso).requestPermission?.();
    if (p && p !== 'granted') return inicio(como === 'solo' ? '' : 'Sin ese permiso no puedo leer la inclinación. Conduce con los dedos, o recarga la página para que lo pregunte otra vez.');
  } catch {
    return inicio(como === 'solo' ? '' : 'Este móvil no me deja leer su inclinación. Conduce con los dedos.');
  }
  await pantallaEntera();
  let v: Vec | null = null;
  let alMover: ((v: Vec) => void) | null = null;
  const oye = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    v = arriba(e.beta, e.gamma);
    alMover?.(v);
  };
  window.addEventListener('deviceorientation', oye);
  const reloj = setTimeout(() => {
    if (!v) inicio('Este móvil no dice cómo está inclinado. Conduce con los dedos.');
  }, 2000);
  const quita = () => {
    clearTimeout(reloj);
    window.removeEventListener('deviceorientation', oye);
  };
  deja = quita;

  // La primera vez, dos gestos: así aprende cuál es su derecha y cuál su «adelante».
  const paso = (dibujo: string, titulo: string, texto: string) => {
    const d = el('div', 'gesto');
    d.innerHTML = dibujo;
    const vista = el('div', 'conduce aprende', d, el('div', '', el('h1', '', titulo), el('p', '', texto)), boton('Volver', 'sec', () => inicio()));
    app.replaceChildren(vista);
    return vista;
  };

  const conduce = (inicial: Postura) => {
    let postura = inicial;
    // Lo de escuchar al móvil sigue mientras se espera: ya no lo quita la pantalla, sino cambiar de mando.
    deja = null;
    preparado({
      m: 'inclina',
      consejo: 'Sujeta el móvil como vayas a conducir.',
      vuelo: 'Sujeta el móvil tumbado, cómodo: así va recto.',
      quita,
      sube: () => {
        // Cada turno empieza con la postura del momento.
        postura = acomoda(postura, v!);
        if (esAvion()) {
          const m = mandoAvion('inclina', toque, () => ({ boton: tele?.b ?? '', sin: sinTele() }));
          m.vista.append(boton('Centrar', 'sec', () => (postura = centrar(postura, v!))), boton('Parar', '', para));
          app.replaceChildren(m.vista);
          alMover = (x) => {
            const l = leer(x, postura);
            mando.g = l.giro;
            mando.a = leerMorro(x, postura);
            m.ladea(l.grados, mando.a);
          };
          return () => {
            alMover = null;
            m.quita();
          };
        }
        const r = rueda();
        const linea = el('div', 'linea');
        const vista = el('div', 'conduce inclina', boton('Centrar', 'sec', () => (postura = centrar(postura, v!))), boton('Parar', '', para), r, linea);
        const calla = conLinea(vista, linea, () => (mando.a > 0.05 ? 'ACELERAS' : mando.a < -0.05 ? 'FRENAS' : 'De paseo'));
        alMover = (x) => {
          const l = leer(x, postura);
          mando.g = l.giro;
          mando.a = l.pedal;
          gira(r, l.grados);
          // Toda la pantalla cambia de color y el móvil da un toque: se nota sin mirarlo.
          const pisa = l.pedal > 0.05 ? 'gas' : l.pedal < -0.05 ? 'freno' : '';
          if (vista.dataset.pisa !== pisa) {
            if (pisa) navigator.vibrate?.(pisa === 'gas' ? 25 : [25, 40, 25]);
            vista.dataset.pisa = pisa;
          }
        };
        return () => {
          alMover = null;
          calla();
        };
      },
      guia: (vista) => {
        postura = acomoda(postura, v!);
        vista.append(boton('Centrar', 'sec', () => (postura = centrar(postura, v!))));
        alMover = (x) => (mando.g = leer(x, postura).giro);
        return () => (alMover = null);
      },
    });
  };
  const sabida = como === 'otra vez' ? null : guardada();
  if (sabida) {
    // Ya enseñó los gestos otro día: en cuanto el móvil dice cómo está, preparado.
    app.replaceChildren(el('section', 'hoja', el('h1', '', 'Un momento…')));
    alMover = () => {
      alMover = null;
      clearTimeout(reloj);
      conduce(sabida);
    };
    return;
  }

  const uno = paso(MOVIL(''), 'Sujeta el móvil tumbado', 'Como un volante, con las dos manos. Cuando estés cómodo, toca la pantalla.');
  uno.addEventListener('click', (e) => {
    if (!v || (e.target as Element).closest('button')) return;
    const centro = v;
    paso(MOVIL(FLECHA(90, 18)), 'Inclínalo a la derecha', 'Como cuando quieras girar a la derecha.');
    alMover = (d) => {
      if (inclinado(d, centro) < GESTO) return;
      hecho();
      paso(MOVIL(''), 'Bien. Vuelve al centro', '');
      alMover = (x) => {
        if (inclinado(x, centro) > VUELTO) return;
        paso(MOVIL(FLECHA(0)), 'Inclínalo hacia delante', `Como si lo volcaras hacia la tele. Así se ${esAvion() ? 'mueve el morro' : 'acelera'}.`);
        alMover = (a) => {
          if (!esAdelante(a, centro, d)) return;
          hecho();
          alMover = null;
          const p = aprende(centro, d, a);
          localStorage.setItem(POSTURA, JSON.stringify(p));
          conduce(p);
        };
      };
    };
  });
}

const hecho = () => navigator.vibrate?.(40);
const FLECHA = (g: number, lejos = 0) => `<g transform="rotate(${g}) translate(0 ${-lejos})"><path d="M0 -62V-34" stroke="#f7d046" stroke-width="9"/><path d="M-15 -56L0 -76L15 -56Z" fill="#f7d046"/></g>`;
/** Un móvil tumbado visto por quien lo sujeta, con la flecha del gesto. */
const MOVIL = (dentro: string) => `<svg viewBox="-98 -80 196 116" aria-hidden="true"><rect x="-46" y="-25" width="92" height="50" rx="8" fill="#2b211b" stroke="#f3e9d2" stroke-width="5"/><circle r="13" fill="none" stroke="#f3e9d2" stroke-width="4"/>${dentro}</svg>`;

async function conDedo(): Promise<void> {
  localStorage.setItem(FORMA, 'dedo');
  await pantallaEntera();
  preparado({ m: 'dedo', consejo: 'Izquierda, para girar; derecha, los pedales.', vuelo: 'Arrastra el dedo por el cuadro: el avión lo sigue.', quita: () => undefined, sube: subeDedo, guia: (vista) => (vista.append(zonaDedo()), () => undefined) });
}

/** Donde se gira arrastrando el dedo. */
function zonaDedo(): HTMLElement {
  // Se arrastra el dedo a los lados en cualquier punto de la zona: no hay que mirar dónde se toca.
  const bola = el('i');
  const zona = el('div', 'zona', el('span', '', '◀'), el('span', '', '▶'), bola);
  let desde: { id: number; x: number } | null = null;
  const pon = (g: number, dedo: number) => {
    // Progresivo: cerca del centro, fino.
    mando.g = Math.sign(g) * Math.abs(g) ** 1.3;
    bola.style.transform = `translateX(${dedo.toFixed(0)}px)`;
  };
  zona.addEventListener('pointerdown', (e) => {
    if (desde) return;
    desde = { id: e.pointerId, x: e.clientX };
    zona.setPointerCapture(e.pointerId);
  });
  zona.addEventListener('pointermove', (e) => {
    if (desde?.id !== e.pointerId) return;
    const tope = Math.min(DEDO_TOPE, zona.clientWidth * 0.34);
    let d = e.clientX - desde.x;
    // Si el dedo se pasa del tope, el centro lo sigue: al volver, el autobús responde enseguida.
    if (Math.abs(d) > tope) {
      desde.x = e.clientX - Math.sign(d) * tope;
      d = Math.sign(d) * tope;
    }
    pon(d / tope, d);
  });
  const suelta = (e: PointerEvent) => {
    if (desde?.id !== e.pointerId) return;
    desde = null;
    pon(0, 0);
  };
  zona.addEventListener('pointerup', suelta);
  zona.addEventListener('pointercancel', suelta);
  return zona;
}

function subeDedo(): () => void {
  if (esAvion()) {
    const m = mandoAvion('dedo', toque, () => ({ boton: tele?.b ?? '', sin: sinTele() }));
    m.vista.append(
      zonaVuelo((g, a) => {
        mando.g = g;
        mando.a = a;
        m.ladea(g * 30, a);
      }),
      boton('Parar', '', para),
    );
    app.replaceChildren(m.vista);
    return m.quita;
  }
  const linea = el('div', 'linea');
  const pisados = new Set<number>();
  const pedal = (texto: string, clase: string, valor: number) => {
    const p = el('div', `pedal ${clase}`, texto);
    p.addEventListener('pointerdown', (e) => {
      p.setPointerCapture(e.pointerId);
      p.classList.add('on');
      pisados.add(valor);
      // Con los dos pisados, manda el freno.
      mando.a = Math.min(...pisados);
    });
    const alza = () => {
      p.classList.remove('on');
      pisados.delete(valor);
      mando.a = pisados.size ? Math.min(...pisados) : 0;
    };
    p.addEventListener('pointerup', alza);
    p.addEventListener('pointercancel', alza);
    return p;
  };
  const vista = el('div', 'conduce dedo', linea, boton('Parar', '', para), zonaDedo(), el('div', 'pedales', pedal('Freno', '', -1), pedal('Gas', 'gas', 1)));
  return conLinea(vista, linea, () => 'Arrastra el dedo a los lados para girar');
}

// ---------- Antes de conducir ----------
function inicio(aviso = ''): void {
  limpia();
  forma?.quita();
  forma = null;
  mando.e = 'hola';
  mando.g = mando.a = 0;
  suelta();
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  const campo = el('input');
  Object.assign(campo, { maxLength: LARGO, value: nombre, placeholder: 'Tu nombre', autocomplete: 'off', enterKeyHint: 'done' });
  campo.setAttribute('aria-label', 'Tu nombre');
  const mal = el('p', 'mal', aviso);
  mal.hidden = !aviso;
  const con = (fn: () => void) => () => {
    const x = campo.value.trim();
    if (!x) {
      mal.textContent = 'Escribe antes tu nombre.';
      mal.hidden = false;
      return campo.focus();
    }
    nombre = x;
    localStorage.setItem(NOMBRE, x);
    fn();
  };
  app.replaceChildren(
    el(
      'section',
      'hoja',
      el('h1', '', 'Tu móvil es el mando'),
      mal,
      campo,
      boton('Inclinando el móvil', '', con(() => void (window.isSecureContext ? inclinando() : explica()))),
      ...(guardada() ? [boton('Enseñar otra vez los gestos', 'sec', con(() => void inclinando('otra vez')))] : []),
      boton('Con los dedos', 'sec', con(() => void conDedo())),
      el('p', 'nota', 'Vale para el autobús, la carrera y el avión. Se juega mirando la tele.'),
    ),
  );
}

const direccion = (segura: string) => `${segura}#${new URLSearchParams({ i: id, q: nombre })}`;
async function dondeSegura(): Promise<string> {
  try {
    return ((await (await fetch(RUTA, { cache: 'no-store' })).json()) as { segura?: string }).segura ?? '';
  } catch {
    return '';
  }
}

/** La página segura solo contesta si este móvil ya aceptó el aviso. */
const aceptada = (segura: string) =>
  fetch(`${segura}favicon.ico`, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(2500) }).then(
    () => true,
    () => false,
  );

/** El navegador solo da la inclinación en páginas https, y a la de la tele le pone un aviso. Se explica antes. */
async function explica(): Promise<void> {
  const segura = await dondeSegura();
  if (!segura) return inicio('La tele no ha podido preparar la página segura. Conduce con los dedos.');
  if (await aceptada(segura)) {
    localStorage.setItem(FORMA, 'inclina');
    return location.replace(direccion(segura));
  }
  const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  const pasos = apple ? ['Toca «Mostrar detalles».', 'Toca «visitar este sitio web» y confírmalo.', 'Cuando pregunte por el movimiento y la orientación, toca «Permitir».'] : ['Toca «Avanzado» o «Configuración avanzada».', `Toca «Acceder a ${new URL(segura).hostname} (sitio no seguro)».`];
  const sigue = el('a', 'boton', 'Entendido, seguir');
  // La próxima vez, si este móvil ya aceptó el aviso, pasa a la página segura él solo.
  sigue.addEventListener('click', () => localStorage.setItem(FORMA, 'inclina'));
  sigue.href = direccion(segura);
  app.replaceChildren(
    el(
      'section',
      'hoja',
      el('h1', '', 'Ahora saldrá un aviso'),
      el('p', '', 'Tu móvil dirá que la conexión no es privada. Aquí es normal: la página está en tu tele, dentro de casa, y no en Internet.'),
      el('ol', '', ...pasos.map((p) => el('li', '', p))),
      sigue,
      boton('Mejor con los dedos', 'sec', () => void conDedo()),
      el('p', 'nota', 'Acéptalo solo en esta página de tu tele. En cualquier otra web, ese aviso va en serio.'),
    ),
  );
}

/** Quien ya ha jugado entra directo, sin tocar nada, como condujo la última vez. */
async function entra(): Promise<void> {
  inicio();
  if (!nombre) return;
  if (window.isSecureContext) {
    if (viene.has('q')) void inclinando('solo');
    return;
  }
  const f = localStorage.getItem(FORMA);
  if (f === 'dedo') return conDedo();
  if (f !== 'inclina') return;
  // Si aún no ha aceptado el aviso, se queda en el menú de siempre.
  const segura = await dondeSegura();
  if (segura && (await aceptada(segura)) && mando.e === 'hola') location.replace(direccion(segura));
}
// Entrando así nadie ha tocado la pantalla: a pantalla completa, con el primer toque.
document.addEventListener('click', () => {
  if (forma && !document.fullscreenElement) void pantallaEntera();
});
void entra();
