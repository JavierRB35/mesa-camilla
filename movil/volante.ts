/**
 * Prueba del autobús: el móvil hace de volante. Dos maneras: inclinándolo (solo en la página segura) o
 * con un volante y dos pedales en la pantalla (siempre).
 */
import './compat';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/lora/700.css';
import './volante.css';
import { VOLANTE } from '../src/autobus/dibujo';
import { aprende, arriba, centrar, esAdelante, GESTO, inclinado, leer, VUELTO, type Postura, type Vec } from '../src/autobus/inclinacion';
import type { Envio } from '../src/autobus/volante';

const app = document.getElementById('app')!;
const RUTA = '/v1/volante';
/** Separación mínima entre envíos y cuántos pueden ir a la vez (el segundo, solo si el primero tarda). */
const CADA_MS = 16;
const TARDA_MS = 60;
/** Dedo: arrastrar este trozo de pantalla gira el volante a tope. */
const DEDO_TOPE = 110;

type Hijo = Node | string;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', ...hijos: Hijo[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  e.append(...hijos);
  return e;
}
function boton(texto: string, clase: string, fn: () => void): HTMLButtonElement {
  const b = el('button', clase, texto);
  b.type = 'button';
  b.addEventListener('click', fn);
  return b;
}
function rueda(): HTMLElement {
  const d = el('div', 'rueda');
  d.innerHTML = VOLANTE;
  return d;
}
const gira = (r: HTMLElement, grados: number) => ((r.firstElementChild as SVGElement).style.transform = `rotate(${grados.toFixed(1)}deg)`);

// ---------- Envíos a la tele ----------
const id = Math.random().toString(36).slice(2, 12);
const mando = { e: 'hola' as Envio['e'], c: 0, m: 'dedo' as Envio['m'], g: 0, a: 0 };
let n = 0;
let rtt = 0;
let volando = 0;
let ultimo = 0;
let bien = performance.now();

async function manda(): Promise<void> {
  const t = performance.now();
  ultimo = t;
  volando++;
  const corta = new AbortController();
  const reloj = setTimeout(() => corta.abort(), 1500);
  const envio: Envio = { i: id, n: ++n, ...mando, g: Math.round(mando.g * 1000) / 1000, a: Math.round(mando.a * 1000) / 1000, r: Math.round(rtt * 10) / 10 };
  try {
    const r = await fetch(RUTA, { method: 'POST', body: JSON.stringify(envio), cache: 'no-store', signal: corta.signal });
    if (r.ok) {
      bien = performance.now();
      rtt = bien - t;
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
  const hace = performance.now() - ultimo;
  if (mando.e !== 'marcha') {
    if (hace > 1000 && !volando) void manda();
  } else if (hace >= CADA_MS && (volando === 0 || (volando === 1 && hace > TARDA_MS))) void manda();
}, 8);
const sinTele = () => performance.now() - bien > 1500;

// ---------- Conducir ----------
let despierto: { release(): Promise<void> } | null = null;
let deja: (() => void) | null = null;

async function pantallaEntera(): Promise<void> {
  try {
    await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    // Que no se gire la página al girar el volante. En iPhone no se puede: allí da igual que gire.
    await (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape');
  } catch {
    /* no todos los móviles dejan */
  }
}
async function noDuermas(): Promise<void> {
  try {
    despierto = (await (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen')) ?? null;
  } catch {
    /* sin permiso o sin página segura */
  }
}

function empieza(m: Envio['m'], quita: () => void): void {
  mando.m = m;
  mando.g = mando.a = 0;
  mando.c++;
  mando.e = 'marcha';
  void noDuermas();
  deja = quita;
}

function para(aviso = ''): void {
  if (mando.e === 'marcha') {
    mando.e = 'para';
    void manda();
  }
  deja?.();
  deja = null;
  void despierto?.release().catch(() => undefined);
  despierto = null;
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  inicio(aviso);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mando.e === 'marcha') para();
});

function conLinea(vista: HTMLElement, linea: HTMLElement, texto: () => string): () => void {
  app.replaceChildren(vista);
  const t = setInterval(() => {
    const x = sinTele() ? 'No llego a la tele' : texto();
    if (linea.textContent !== x) linea.textContent = x;
  }, 120);
  return () => clearInterval(t);
}

async function inclinando(): Promise<void> {
  type Permiso = { requestPermission?(): Promise<string> };
  try {
    // iPhone pregunta una vez; en Android no hace falta.
    const p = await (DeviceOrientationEvent as unknown as Permiso).requestPermission?.();
    if (p && p !== 'granted') return inicio('Sin ese permiso no puedo leer la inclinación. Conduce con volante y pedales, o recarga la página para que lo pregunte otra vez.');
  } catch {
    return inicio('Este móvil no me deja leer su inclinación. Conduce con volante y pedales.');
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
    if (!v) para('Este móvil no dice cómo está inclinado. Conduce con volante y pedales.');
  }, 2000);
  const quita = () => {
    clearTimeout(reloj);
    window.removeEventListener('deviceorientation', oye);
  };
  deja = quita;

  // Antes de arrancar, dos gestos: así aprende cuál es su derecha y cuál su «adelante».
  const paso = (dibujo: string, titulo: string, texto: string) => {
    const d = el('div', 'gesto');
    d.innerHTML = dibujo;
    const vista = el('div', 'conduce aprende', d, el('div', '', el('h1', '', titulo), el('p', '', texto)), boton('Volver', 'sec', () => para()));
    app.replaceChildren(vista);
    return vista;
  };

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
        paso(MOVIL(FLECHA(0)), 'Inclínalo hacia delante', 'Como si lo volcaras hacia la tele. Así se acelera.');
        alMover = (a) => {
          if (!esAdelante(a, centro, d)) return;
          hecho();
          conduce(aprende(centro, d, a));
        };
      };
    };
  });

  const conduce = (inicial: Postura) => {
    let postura = inicial;
    const r = rueda();
    const linea = el('div', 'linea');
    const vista = el('div', 'conduce inclina', boton('Centrar', 'sec', () => (postura = centrar(postura, v!))), boton('Parar', '', () => para()), r, linea);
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
    empieza('inclina', () => {
      calla();
      quita();
    });
  };
}

const hecho = () => navigator.vibrate?.(40);
const FLECHA = (g: number, lejos = 0) => `<g transform="rotate(${g}) translate(0 ${-lejos})"><path d="M0 -62V-34" stroke="#f7d046" stroke-width="9"/><path d="M-15 -56L0 -76L15 -56Z" fill="#f7d046"/></g>`;
/** Un móvil tumbado visto por quien lo sujeta, con la flecha del gesto. */
const MOVIL = (dentro: string) => `<svg viewBox="-98 -80 196 116" aria-hidden="true"><rect x="-46" y="-25" width="92" height="50" rx="8" fill="#2b211b" stroke="#f3e9d2" stroke-width="5"/><circle r="13" fill="none" stroke="#f3e9d2" stroke-width="4"/>${dentro}</svg>`;

async function conDedo(): Promise<void> {
  await pantallaEntera();
  const r = rueda();
  const linea = el('div', 'linea');
  let desde: { id: number; x: number } | null = null;
  const pon = (g: number) => {
    mando.g = Math.max(-1, Math.min(1, g));
    gira(r, mando.g * 100);
  };
  r.addEventListener('pointerdown', (e) => {
    if (desde) return;
    desde = { id: e.pointerId, x: e.clientX };
    r.setPointerCapture(e.pointerId);
  });
  r.addEventListener('pointermove', (e) => {
    if (desde?.id === e.pointerId) pon((e.clientX - desde.x) / DEDO_TOPE);
  });
  const suelta = (e: PointerEvent) => {
    if (desde?.id !== e.pointerId) return;
    desde = null;
    pon(0);
  };
  r.addEventListener('pointerup', suelta);
  r.addEventListener('pointercancel', suelta);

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
  const vista = el('div', 'conduce dedo', linea, boton('Parar', '', () => para()), r, el('div', 'pedales', pedal('Freno', '', -1), pedal('Gas', 'gas', 1)));
  empieza('dedo', conLinea(vista, linea, () => 'Arrastra el volante a los lados'));
}

// ---------- Antes de conducir ----------
function inicio(aviso = ''): void {
  app.replaceChildren(
    el(
      'section',
      'hoja',
      el('h1', '', 'El volante del autobús'),
      ...(aviso ? [el('p', 'mal', aviso)] : []),
      boton('Conducir inclinando el móvil', '', () => (window.isSecureContext ? void inclinando() : void explica())),
      boton('Volante y pedales en la pantalla', 'sec', () => void conDedo()),
      el('p', 'nota', 'Sin tocar nada, el autobús va de paseo. Si aceleras corre más, y si frenas se para.'),
    ),
  );
}

/** El navegador solo da la inclinación en páginas https, y a la de la tele le pone un aviso. Se explica antes. */
async function explica(): Promise<void> {
  let segura = '';
  try {
    segura = ((await (await fetch(RUTA, { cache: 'no-store' })).json()) as { segura?: string }).segura ?? '';
  } catch {
    /* abajo */
  }
  if (!segura) return inicio('La tele no ha podido preparar la página segura. Conduce con volante y pedales.');
  const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  const pasos = apple ? ['Toca «Mostrar detalles».', 'Toca «visitar este sitio web» y confírmalo.', 'Cuando pregunte por el movimiento y la orientación, toca «Permitir».'] : ['Toca «Avanzado» o «Configuración avanzada».', `Toca «Acceder a ${new URL(segura).hostname} (sitio no seguro)».`];
  const sigue = el('a', 'boton', 'Entendido, seguir');
  sigue.href = segura;
  app.replaceChildren(
    el(
      'section',
      'hoja',
      el('h1', '', 'Ahora saldrá un aviso'),
      el('p', '', 'Tu móvil dirá que la conexión no es privada. Aquí es normal: la página está en tu tele, dentro de casa, y no en Internet.'),
      el('ol', '', ...pasos.map((p) => el('li', '', p))),
      sigue,
      boton('Mejor con volante y pedales', 'sec', () => void conDedo()),
      el('p', 'nota', 'Acéptalo solo en esta página de tu tele. En cualquier otra web, ese aviso va en serio.'),
    ),
  );
}

inicio();
