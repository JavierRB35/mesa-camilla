/**
 * El juego del avión en la tele: por turnos, cada uno con su móvil de mandos. Se despega, se sigue el GPS de
 * aro en aro, se aguanta lo que venga y se aterriza, con una escala. Gana quien más puntos hace.
 */
import '../autobus/autobus.css';
import './avion.css';
import type { App, Screen } from '../app';
import { type Ayuda, AYUDAS } from '../autobus/fisica';
import { ANCHOS, Medidas, Tamano } from '../autobus/medidas';
import { esperando, moviles } from '../autobus/moviles';
import { type Envio, esBroma, type Estado } from '../autobus/volante';
import { campanita, motores, play, unlockAudio } from '../core/audio';
import { speak, stop } from '../core/voice';
import { qrSvg } from '../remote/qr';
import { button, fromHtml, h, setText } from '../ui/dom';
import { focusFirst } from '../ui/nav';
import { CIUDADES, claveDe, kilometros, PISTA, tituloDe, VIAJES } from './ciudades';
import { Escena } from './escena';
import { DICE_NOTA, ESTAMPA, Frases, HAY_CRUZA, HAZ, PANCARTAS, parte, recarga, ROTULO, TITULO } from './frases';
import { Mundo, SUELO_PISTA } from './mundo';
import { type Broma, type Nota, type Nueva, PLAZAS, Viaje } from './viaje';
import { DESPEJADO, type Hora, Vista } from './vista';
import { DESPEGA, type Mando } from './vuelo';

const NOMBRE = 'El mundo sin paracaídas';
/** Sin noticias del móvil durante este tiempo, el avión va solo. */
const PERDIDO_MS = 700;
/** Y sin noticias durante este, se le da por ido (solo mientras se espera). */
const IDO_MS = 6000;
const ANCHO = 'mc.avion.tamano';
const AYUDA = 'mc.avion.ayuda';
const CUAL = 'mc.avion.viaje';
const VISTOS = 'mc.avion.vistos';
const DIRECTO = 'mc.avion.directo';
const REVES = 'mc.avion.reves';
const FLECHAS = 'flechas';
const MAX_JUGADORES = 8;
/** Lo que se queda como poco en la tele el resultado de cada uno. */
const LEER_MS = 7000;
/** Segundos hasta que arranca solo: al empezar la ronda, y al seguir después de una pausa. */
const SALE = 5;
const SIGUE = 3;
/** Lo más que se espera a que esté dibujado el sitio de salida. */
const PREPARA_MS = 8000;

interface Jugador {
  id: string;
  nombre: string;
  visto: number;
  envio: Envio | null;
  hecho: { puntos: number; entregados: number; contentos: number; multa: number; mejor: string; parte: string } | null;
}

const AYUDA_ES: Record<Ayuda, string> = { mucha: 'Mucha', poca: 'Poca', nada: 'Nada' };
const AYUDA_QUE: Record<Ayuda, string> = {
  mucha: 'Ayuda mucha: el avión va casi solo y saca las ruedas él.',
  poca: 'Ayuda poca: vuelas tú, y al aterrizar te echa una mano.',
  nada: 'Ayuda nada: ni se endereza ni te perdona.',
};
const HORAS: readonly Hora[] = ['dia', 'tarde', 'dia', 'noche'];
const NOTAS: readonly Nota[] = ['mantequilla', 'buena', 'golpetazo', 'boing', 'panza'];
const DIANA = '<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="40" fill="none" stroke="#f4f7ee" stroke-width="7" opacity=".45"/><g class="va"><path d="M0 -44L30 -8H12V30H-12V-8H-30Z" fill="#7ddc8a" stroke="#12301f" stroke-width="5" stroke-linejoin="round"/></g><g class="bien"><circle r="27" fill="#7ddc8a" stroke="#12301f" stroke-width="5"/><path d="M-13 1L-4 11L14 -10" fill="none" stroke="#12301f" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g></svg>';
const AVIONCITO = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M18 0q0 -3 -6 -3H4L-4 -16H-9L-5 -3H-12L-16 -8H-19L-17 0L-19 8H-16L-12 3H-5L-9 16H-4L4 3H12q6 0 6 -3Z" fill="#fbf1dc" stroke="#2b211b" stroke-width="1.5"/></svg>';

const semilla = () => 1 + Math.floor(Math.random() * 1e6);
const conPuntos = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const lee = (k: string) => localStorage.getItem(k) ?? '';

/** El viaje elegido o, si es sorpresa, uno de los que hace más que no salen: antes de repetir, pasan todos. */
function otroViaje(): readonly string[] {
  let v: readonly string[] | undefined = VIAJES.find((x) => claveDe(x) === lee(CUAL));
  if (!v) {
    const vistos = lee(VISTOS).split(',').filter((c) => VIAJES.some((x) => claveDe(x) === c));
    let quedan = VIAJES.filter((x) => !vistos.includes(claveDe(x)));
    if (!quedan.length) quedan = VIAJES.filter((x) => claveDe(x) !== vistos[vistos.length - 1]);
    v = quedan[Math.floor(Math.random() * quedan.length)];
    localStorage.setItem(VISTOS, [...(vistos.length >= VIAJES.length ? [] : vistos), claveDe(v)].join());
  }
  // Directo: uno de los dos tramos.
  if (lee(DIRECTO) !== 'si') return v;
  return Math.random() < 0.5 ? v.slice(0, 2) : v.slice(1);
}

export function avionScreen(app: App): Screen {
  const canvas = h('canvas');
  const el = h('div', { class: 'autobus avion', tabindex: '-1' }, canvas);
  const vista = new Vista(canvas, ANCHOS[0]);
  const tamano = new Tamano(Number(lee(ANCHO)), (a) => vista.tamano(a), (a) => localStorage.setItem(ANCHO, String(a)));
  vista.tamano(tamano.ancho);
  unlockAudio();

  let ayuda: Ayuda = AYUDAS.find((a) => a === lee(AYUDA)) ?? 'poca';
  /** Lo mismo para toda la ronda; otra cosa en la siguiente. */
  let ruta: readonly string[] = VIAJES[Math.floor(Math.random() * VIAJES.length)];
  let grano = semilla();
  let nhora = Math.floor(Math.random() * HORAS.length);
  let viaje!: Viaje;
  let escena!: Escena;
  let medidas = new Medidas();
  /** Las mismas barajas toda la sesión: en la ronda siguiente no vuelven a empezar. */
  const frases = new Frases();
  let golpes = 0;
  let vibra = 0;
  let cerrar: (() => void) | null = null;
  let cuenta: ((e: Estado) => void) | null = null;
  let raf = 0;
  let antes = 0;
  /** Se está esperando a que se dibuje la salida. */
  let prepara = 0;

  // ---------- Quién juega ----------
  const jugadores = new Map<string, Jugador>();
  let orden: string[] = [];
  let toca = 0;
  let turno = 0;
  let fase: Estado['f'] = 'espera';
  /** Última vez de pilotar que ya no vale: hay que volver a tocar el móvil para arrancar. */
  let gastada = -1;
  /** Hasta cuándo se queda puesto el resultado del que acaba de pilotar. */
  let leido = 0;
  let relevo = 0;
  /** Cuenta atrás para arrancar: su temporizador, cuándo acaba y los segundos que se han dicho. */
  let tic = 0;
  let sale = 0;
  let faltan: number | undefined;
  let faenas: Estado['o'] = {};
  const listas = new Map<string, number>();
  const teclas = new Set<string>();
  /** Se sube empujando, y no tirando. */
  let alReves = false;
  /** Con las flechas, los mandos van entrando poco a poco. */
  const palanca: Mando = { giro: 0, tira: 0 };
  /** Toques del móvil de quien pilota que ya se han atendido. */
  let toques = -1;
  let boton = '';
  const quien = (): Jugador | undefined => jugadores.get(orden[toca]);
  const conFlechas = () => orden[toca] === FLECHAS;

  const avisa = () => {
    const p: Record<string, number> = {};
    for (const j of jugadores.values()) if (j.hecho) p[j.id] = j.hecho.puntos;
    cuenta?.({ f: fase, v: turno, id: fase === 'espera' ? '' : (orden[toca] ?? ''), n: quien()?.nombre ?? '', p, g: golpes, d: vibra, o: faenas, b: boton, ...(faltan !== undefined && { s: faltan }) });
  };

  // ---------- Encima del cielo ----------
  const diana = fromHtml<SVGElement>(DIANA);
  const va = diana.querySelector<SVGGElement>('.va')!;
  const gpsNombre = h('div', { class: 'lejos' });
  const gpsLejos = h('div', { class: 'sitio' });
  const gpsDice = h('div', { class: 'dice' });
  const gps = h('div', { class: 'gps' }, diana, h('div', {}, gpsNombre, gpsLejos), gpsDice);

  const kmh = h('span', { class: 'kmh' }, '0');
  const metros = h('span', { class: 'kmh' }, '0');
  const cuadro = h('div', { class: 'cuadro' }, h('div', {}, kmh, h('small', {}, ' km/h')), h('div', {}, metros, h('small', {}, ' m')));
  const accion = h('div', { class: 'accion', hidden: true });

  const avioncito = fromHtml<SVGElement>(AVIONCITO);
  const ciudades = h('div', { class: 'ciudades' });
  const senda = h('div', { class: 'senda' }, h('div', { class: 'linea' }, avioncito), ciudades);

  const entregados = h('span', {});
  const resta = h('b', { class: 'resta', hidden: true });
  const dentro = h('div', {});
  const animo = h('i');
  const gente = h('div', { class: 'viaje' }, h('div', {}, entregados, resta), dentro, h('div', { class: 'animo' }, h('span', {}, 'Ánimo'), h('div', { class: 'raya' }, animo)));
  const aviso = h('div', { class: 'aviso', hidden: true });
  const encima = h('div', { class: 'encima', hidden: true }, cuadro, accion, gps, senda, gente, aviso);
  const cortina = h('div', { class: 'cortina' });
  const panel = h('div', { class: 'panel paper' });
  el.append(cortina, encima, panel);

  let quitaResta = 0;
  let rotulo = '';
  let quitaRotulo = 0;
  /** Ya se ha dicho lo que se ve por la ventanilla. */
  let dicha = false;

  // ---------- Paneles ----------
  const lista = h('div', { class: 'lista' });
  const estado = h('p', { class: 'estado' }, 'Abriendo la página para los móviles…');
  const codigo = h('div', { class: 'qr' }, estado);
  const empezar = button('Empezar', () => ronda([...jugadores.values()].filter((j) => j.id !== FLECHAS).map((j) => j.id)));

  /** Cambia cuánto ayuda el avión; también a mitad de un turno, desde la pausa. */
  const ajusteAyuda = () => {
    const que = h('p', { class: 'ayuda' }, AYUDA_QUE[ayuda]);
    const b = button(`Ayuda: ${AYUDA_ES[ayuda]}`, () => {
      ayuda = AYUDAS[(AYUDAS.indexOf(ayuda) + 1) % AYUDAS.length];
      localStorage.setItem(AYUDA, ayuda);
      viaje.ayuda = ayuda;
      setText(b, `Ayuda: ${AYUDA_ES[ayuda]}`);
      setText(que, AYUDA_QUE[ayuda]);
    }, { cls: 'sec' });
    return { b, que };
  };
  /** Un botón que va pasando por varias opciones y las guarda. */
  const alterna = (clave: string, opciones: readonly (readonly [string, string])[]) => {
    const texto = () => (opciones.find(([v]) => v === lee(clave)) ?? opciones[0])[1];
    const b = button(texto(), () => {
      const k = opciones.findIndex(([v]) => v === lee(clave));
      localStorage.setItem(clave, opciones[(Math.max(0, k) + 1) % opciones.length][0]);
      setText(b, texto());
    }, { cls: 'sec' });
    return b;
  };

  const pintaLista = () => {
    if (fase !== 'espera') return;
    const l = [...jugadores.values()].filter((j) => j.id !== FLECHAS);
    setText(lista, l.map((j) => `${j.nombre}${j.envio?.e === 'listo' ? ' ✓' : ''}`).join(' · '));
    setText(estado, l.length ? `${l.length === 1 ? 'Un móvil dentro' : `${l.length} móviles dentro`}. ${l.length < MAX_JUGADORES ? 'Pueden entrar más.' : 'Ya no caben más.'}` : esperando());
    if (empezar.disabled !== !l.length) {
      empezar.disabled = !l.length;
      if (l.length) empezar.focus();
      else focusFirst();
    }
  };

  const espera = () => {
    clearTimeout(relevo);
    noCuentes();
    fase = 'espera';
    turno++;
    for (const j of jugadores.values()) j.hecho = null;
    jugadores.delete(FLECHAS);
    nueva();
    empezar.disabled = true;
    const ajuste = ajusteAyuda();
    panel.className = 'panel paper sala';
    panel.replaceChildren(
      h('h1', {}, NOMBRE),
      codigo,
      h('p', { class: 'reglas' }, 'Por turnos: despega, pasa por los aros, aguanta lo que venga y aterriza con suavidad. Los pasajeros contentos valen doble. Los que miran le mandan gansos, nubes y un loro.'),
      ajuste.que,
      lista,
      h('div', { class: 'abajo' }, empezar, button('Solo con las flechas', () => ronda([FLECHAS]), { cls: 'sec' }), ajuste.b, alterna(CUAL, [['', 'Viaje: sorpresa'], ...VIAJES.map((v) => [claveDe(v), `Viaje: ${tituloDe(v)}`] as const)]), alterna(DIRECTO, [['', 'Con escala: 3 minutos'], ['si', 'Directo: minuto y medio']]), alterna(REVES, [['', 'Subir y bajar: normal'], ['si', 'Subir y bajar: al revés']])),
    );
    ensena();
    pintaLista();
  };

  function ronda(ids: string[]): void {
    if (!ids.length) return;
    if (ids[0] === FLECHAS) jugadores.set(FLECHAS, { id: FLECHAS, nombre: 'Con las flechas', visto: 0, envio: null, hecho: null });
    for (const j of jugadores.values()) j.hecho = null;
    orden = ids;
    toca = 0;
    ruta = otroViaje();
    grano = semilla();
    nhora++;
    anuncia();
  }

  /** Un OK de más al cambiar de panel no hace nada: no se salta a nadie ni empieza otra ronda. */
  const sinQuerer = (ms: number) => {
    let desde = performance.now() + ms;
    return (hace: () => void) => () => {
      if (performance.now() > desde) return hace();
      desde = Math.max(desde, performance.now() + 1000);
    };
  };

  const enPuntos = (j: Jugador) => (j.hecho!.puntos === 1 ? '1 punto' : `${j.hecho!.puntos} puntos`);
  const cifras = (j: Jugador) => {
    const d = j.hecho!;
    if (!d.entregados) return h('p', { class: 'reglas' }, 'No ha llegado ningún pasajero.');
    return h('p', { class: 'reglas' }, `${d.entregados === 1 ? 'Ha llegado un pasajero' : `Han llegado ${d.entregados} pasajeros`}, ${!d.contentos ? 'ninguno contento' : d.contentos === d.entregados ? 'todos contentos' : d.contentos === 1 ? 'uno contento' : `${d.contentos} contentos`}.${d.multa ? ` Los golpes quitan ${d.multa}.` : ''}`);
  };
  const resumen = (j: Jugador) => h('p', { class: 'factura' }, j.hecho!.parte);
  const resultado = (j: Jugador) => [h('h1', {}, `${j.nombre}: ${enPuntos(j)}`), cifras(j), resumen(j)];
  const medido = () => {
    const r = medidas.resumen();
    if (!r.fps) return '';
    return h('p', { class: 'medido' }, `${r.fps} fps · ${String(r.lentos).replace('.', ',')} % lentos · peor ${r.peor} ms · ${tamano.pasos.join(' › ')} × ${canvas.height}${r.envios ? ` · móvil ${r.retraso} ms (${r.retrasoMalo})` : ''}`);
  };

  function noCuentes(): void {
    clearInterval(tic);
    tic = 0;
    faltan = undefined;
  }
  /** Arranca solo al cabo de unos segundos, en cuanto el móvil de quien pilota esté preparado. */
  function cuentaAtras(seg: number): void {
    noCuentes();
    sale = performance.now() + seg * 1000;
    const dice = panel.querySelector('.toca')!;
    const pasa = () => {
      const t = performance.now();
      const j = quien();
      const esta = conFlechas() || (!!j?.envio && j.envio.e !== 'hola' && t - j.visto < PERDIDO_MS);
      if (!esta) sale = Math.max(sale, t + SIGUE * 1000);
      const era = faltan;
      faltan = esta ? Math.max(0, Math.ceil((sale - t) / 1000)) : undefined;
      const vale = conFlechas() || (j?.envio?.e === 'marcha' && j.envio.c !== gastada);
      if (faltan === 0 && vale) return arranca();
      setText(dice, !esta ? `Esperando al móvil de ${j?.nombre ?? ''}…` : faltan ? `Sale en ${faltan}…` : t - sale < 2500 ? '¡Vamos!' : 'Toca tu móvil para salir.');
      if (faltan !== era) avisa();
    };
    tic = window.setInterval(pasa, 200);
    pasa();
  }

  /** Según lleve el avión con las flechas, con el dedo o inclinando. */
  const comoSeVuela = (j: Jugador): string => {
    const reves = lee(REVES) === 'si';
    if (conFlechas()) return `Izquierda y derecha, para girar. Arriba y abajo, para ${reves ? 'bajar y subir' : 'subir y bajar'}. OK, el botón.`;
    if (j.envio?.m === 'dedo') return `Arrastra el dedo por el cuadro: a los lados gira, hacia arriba ${reves ? 'baja y hacia abajo sube' : 'sube y hacia abajo baja'}.`;
    return `Inclina el móvil para girar. ${reves ? 'Empuja para subir y tira hacia ti para bajar.' : 'Tira hacia ti para subir y empuja para bajar.'}`;
  };
  const arriba = () => (conFlechas() || quien()?.envio?.m === 'dedo' ? (alReves ? '¡Ahora! Abajo' : '¡Ahora! Hacia arriba') : alReves ? '¡Ahora! Empuja' : '¡Ahora! Tira hacia ti');
  const itinerario = () => ruta.map((c) => CIUDADES[c].nombre).join(' · ');
  /** Le toca a alguien. Si acaba de pilotar otro, su resultado va encima. */
  function anuncia(antesDe?: Jugador): void {
    fase = 'turno';
    turno++;
    const j = quien()!;
    gastada = j.envio?.c ?? -1;
    leido = antesDe ? performance.now() + LEER_MS : 0;
    nueva();
    const sin = sinQuerer(1500);
    panel.className = 'panel paper corto';
    panel.replaceChildren(
      ...(antesDe ? resultado(antesDe) : []),
      h(antesDe ? 'h2' : 'h1', {}, conFlechas() ? 'Pilotas con las flechas' : `Le toca a ${j.nombre}`),
      h('p', { class: 'destino' }, itinerario()),
      ...(antesDe ? [] : [h('p', { class: 'reglas' }, comoSeVuela(j))]),
      h('p', { class: 'toca' }),
      h('div', { class: 'abajo' }, ...(conFlechas() ? [button('Salir ya', () => arranca()), button('Volver', () => espera(), { cls: 'sec' })] : [button('Saltar su turno', sin(() => siguiente()), { cls: 'sec' })])),
    );
    ensena();
    cuentaAtras(antesDe ? LEER_MS / 1000 : SALE);
  }

  function siguiente(antesDe?: Jugador): void {
    toca++;
    noCuentes();
    if (toca < orden.length) return anuncia(antesDe);
    if (!antesDe || orden.length < 2) return final();
    // El último también ve lo suyo antes de saber quién gana.
    fase = 'final';
    panel.className = 'panel paper corto';
    panel.replaceChildren(...resultado(antesDe), h('div', { class: 'abajo' }, button('Ver quién gana', sinQuerer(1500)(() => final()))));
    ensena();
    relevo = window.setTimeout(() => final(), LEER_MS + 2000);
  }

  function final(): void {
    clearTimeout(relevo);
    fase = 'final';
    const sin = sinQuerer(3000);
    const l = orden.map((id) => jugadores.get(id)!).filter((j) => j?.hecho).sort((a, b) => b.hecho!.puntos - a.hecho!.puntos || b.hecho!.contentos - a.hecho!.contentos);
    if (!l.length) return espera();
    const primeros = l.filter((j) => j.hecho!.puntos === l[0].hecho!.puntos && j.hecho!.contentos === l[0].hecho!.contentos);
    const titulo = l.length === 1 ? enPuntos(l[0]) : primeros.length > 1 ? `Empatan ${primeros.map((j) => j.nombre).join(' y ')}` : `Gana ${l[0].nombre}`;
    panel.className = 'panel paper';
    panel.replaceChildren(
      h('h1', {}, titulo),
      ...(l.length === 1 ? [cifras(l[0]), resumen(l[0])] : [h('dl', {}, ...l.flatMap((j) => [h('dt', {}, j.nombre), h('dd', { class: 'taller' }, j.hecho!.mejor), h('dd', {}, enPuntos(j))]))]),
      h('div', { class: 'abajo' }, button('Otra vez', sin(() => ronda(orden.filter((id) => jugadores.has(id))))), button('Cambiar jugadores', sin(() => espera()), { cls: 'sec' })),
    );
    ensena();
    if (l.length > 1) speak(primeros.length > 1 ? 'Empate. Habrá que repetir.' : `Gana ${l[0].nombre}, con ${l[0].hecho!.puntos} puntos.`, 'jugada');
  }

  function pausa(): void {
    if (fase !== 'marcha') return;
    fase = 'pausa';
    gastada = quien()?.envio?.c ?? -1;
    para();
    void stop();
    const ajuste = ajusteAyuda();
    panel.className = 'panel paper corto';
    panel.replaceChildren(
      h('h1', {}, 'En pausa'),
      h('p', { class: 'reglas toca' }, conFlechas() ? 'El avión se queda ahí quieto, no pregunten cómo.' : `El avión está parado en el aire. Para seguir, ${quien()?.nombre ?? 'quien pilota'} toca la pantalla de su móvil.`),
      ajuste.que,
      medido(),
      h('div', { class: 'abajo' }, button(conFlechas() ? 'Seguir' : 'Seguir jugando', () => (conFlechas() ? arranca() : reanuda())), ajuste.b, button('Acabar el turno', () => acaba(), { cls: 'sec' })),
    );
    ensena();
  }
  /** Desde la tele también se sigue: da un momento para coger el móvil y arranca solo. */
  function reanuda(): void {
    if (!tic) cuentaAtras(SIGUE);
  }
  /** Se deja de volar: fotogramas, motores y medidas. */
  function para(): void {
    cancelAnimationFrame(raf);
    motores(null);
    medidas.corta();
    tamano.corta();
  }

  function ensena(): void {
    encima.hidden = true;
    panel.hidden = false;
    cortina.style.opacity = '0';
    quieta();
    avisa();
    setTimeout(focusFirst, 30);
  }
  /** Una foto de fondo: en reposo la tele no dibuja nada. Se repite solo hasta que esté todo hecho. */
  function quieta(): void {
    cancelAnimationFrame(raf);
    clearTimeout(prepara);
    const mira = () => {
      if (fase === 'marcha' || !el.isConnected) return;
      const ya = vista.lista(viaje.a.s);
      if (ya) raf = requestAnimationFrame(() => fase !== 'marcha' && pinta(0.001));
      else prepara = window.setTimeout(mira, 120);
    };
    prepara = window.setTimeout(mira, 0);
  }

  function nueva(): void {
    const w = new Mundo(grano, ruta);
    viaje = new Viaje(w, ayuda, semilla());
    vista.nueva(w, HORAS[nhora % HORAS.length]);
    medidas = new Medidas();
    tamano.empieza();
    faenas = {};
    listas.clear();
    palanca.giro = palanca.tira = 0;
    boton = '';
    escena = new Escena(viaje);
    dicha = false;
    quitaResta = quitaRotulo = 0;
    // En la raya, el nombre de andar por casa: «Río de Janeiro» no cabe junto a «Nueva York».
    ciudades.replaceChildren(...ruta.map((c) => h('span', {}, CIUDADES[c].nombre.replace(' de Janeiro', ''))));
    vista.pancarta('');
  }

  // ---------- En marcha ----------
  function arranca(): void {
    if (fase !== 'turno' && fase !== 'pausa') return;
    noCuentes();
    clearTimeout(prepara);
    fase = 'marcha';
    antes = 0;
    teclas.clear();
    toques = quien()?.envio?.l ?? -1;
    alReves = lee(REVES) === 'si';
    panel.hidden = true;
    aviso.hidden = true;
    el.focus({ preventScroll: true });
    avisa();
    // Si aún se está dibujando la ciudad, el telón espera un poco.
    const tope = performance.now() + PREPARA_MS;
    const listo = () => {
      if (fase !== 'marcha') return;
      if (!vista.lista(viaje.a.s) && performance.now() < tope) {
        cortina.style.opacity = '1';
        return void (prepara = window.setTimeout(listo, 60));
      }
      encima.hidden = false;
      raf = requestAnimationFrame(cuadroNuevo);
    };
    listo();
  }

  function acaba(): void {
    const j = quien();
    para();
    if (!j) return espera();
    const mejor = NOTAS.find((n) => viaje.tomas.includes(n));
    j.hecho = { puntos: viaje.puntos, entregados: viaje.entregados, contentos: viaje.contentos, multa: viaje.multa, mejor: mejor ? DICE_NOTA[mejor] : 'Sin aterrizar', parte: parte(viaje) };
    fase = 'turno';
    siguiente(j);
  }

  const di = (dice: string, como: 'jugada' | 'fuerte' = 'jugada') => {
    if (!dice) return;
    setText(gpsDice, dice);
    speak(dice, como);
  };
  const rotula = (x: string, ms = 1900) => {
    rotulo = x;
    quitaRotulo = antes + ms;
  };

  /** Alguien que mira gasta una broma. Cada envío la repite hasta que se le contesta. */
  function hace(j: Jugador, x: Broma, k: number): void {
    if (fase !== 'marcha' || (faenas[j.id]?.k ?? -1) >= k) return;
    const t = performance.now();
    let s = 0;
    if (t >= (listas.get(j.id) ?? 0) && viaje.mete(x, j.nombre)) {
      s = recarga(x, [...jugadores.values()].filter((o) => o.id !== orden[toca] && o.envio?.e === 'listo').length);
      listas.set(j.id, t + s * 1000);
      di(frases.broma(x, j.nombre));
      rotula(`Cosa de ${j.nombre}`, 2400);
    }
    faenas = { ...faenas, [j.id]: { k, s } };
    avisa();
  }

  function pasa(x: Nueva): void {
    const { a } = viaje;
    const nombre = conFlechas() ? '' : (quien()?.nombre ?? '');
    di(frases.dice(x, ruta, nombre), (x.que === 'suceso' && x.como === 'empieza' && TITULO[x.cual]) || x.que === 'para' ? 'fuerte' : 'jugada');
    switch (x.que) {
      case 'aro':
        campanita(x.racha - 1);
        if (x.racha % 5 === 0) rotula(`¡${x.racha} aros seguidos!`);
        break;
      case 'pirueta':
        play('swish');
        rotula('¡Pirueta!');
        break;
      case 'golpe': {
        const boing = x.cual === 'boing';
        play(x.con === 'ganso' ? 'quack' : x.con === 'globo' || boing ? 'ball' : x.con === 'agua' ? 'water' : x.con === 'rayo' ? 'zas' : x.con === 'picado' ? 'nope' : x.con === 'cruza' ? 'whistle' : 'slam');
        if (x.con === 'tejado' || x.con === 'monumento') play('glass');
        if (x.con === 'rayo') vista.relampago();
        vista.golpe(viaje.fuerza);
        if (viaje.fuerza > 0.5) vista.pierde(a);
        nota(x.con === 'picado' ? 60 : 70 + viaje.fuerza * 330);
        const que = ROTULO[x.con];
        if (que && !boing) rotula(x.quien ? `${que}\nCosa de ${x.quien}` : que);
        break;
      }
      case 'suceso':
        if (x.como === 'empieza') {
          const t = TITULO[x.cual];
          if (t) {
            play(x.cual === 'cabra' || x.cual === 'loro' ? 'horn' : x.cual === 'motor' ? 'drum' : x.cual === 'merienda' ? 'bell' : 'organ');
            rotula(t, 2300);
          }
          if (x.cual === 'calma' && escena.asoma() === 'avioneta') vista.pancarta(PANCARTAS[Math.floor(Math.random() * PANCARTAS.length)]);
        } else if (x.como === 'bien' && TITULO[x.cual]) {
          play('applause');
          if (x.cual === 'jubilados' || x.cual === 'tuna') {
            escena.salta(`polizon:${x.cual}`);
            rotula(x.cual === 'tuna' ? '¡Se va la tuna!' : '¡Benidorm!');
          } else rotula('¡Resuelto!');
        } else if (x.como === 'mal' && TITULO[x.cual]) play('nope');
        break;
      case 'tren':
        if (x.como === 'fuera') play('bolt');
        else play('bell');
        break;
      case 'toma':
        play(x.nota === 'mantequilla' ? 'swish' : x.nota === 'buena' ? 'thud' : x.nota === 'boing' ? 'ball' : 'slam');
        if (x.nota === 'mantequilla' || x.nota === 'buena') play('applause');
        vista.golpe(x.nota === 'mantequilla' ? 0.05 : x.nota === 'buena' ? 0.2 : viaje.fuerza);
        nota(x.nota === 'mantequilla' ? 30 : x.nota === 'buena' ? 60 : 320);
        rotula(DICE_NOTA[x.nota], 2600);
        break;
      case 'bebe':
        play('xylo');
        break;
      case 'para':
        play('door');
        break;
      case 'puntos':
        if (x.n < 0) {
          setText(resta, `−${-x.n}`);
          quitaResta = antes + 1800;
        }
        break;
    }
  }
  /** Que lo note el móvil de quien pilota. */
  function nota(ms: number): void {
    golpes++;
    vibra = Math.round(ms);
    avisa();
  }
  function pinta(dt: number, m: Mando = { giro: 0, tira: 0 }): void {
    vista.dibuja({ a: viaje.a, dt, sueltos: escena.sueltos(dt), polizon: viaje.polizon, tiempo: { ...DESPEJADO, ...viaje.tiempo }, motores: viaje.tiemblan, giro: m.giro, tira: m.tira, tierra: viaje.tierra });
  }

  let ritmo = 0;
  let reparto = 0;
  function cuadroNuevo(t: number): void {
    if (fase !== 'marcha') return;
    raf = requestAnimationFrame(cuadroNuevo);
    const ms = antes ? t - antes : 16.7;
    if (antes) {
      medidas.cuadro(ms);
      tamano.cuadro(ms);
    }
    antes = t;
    const dt = Math.min(0.05, ms / 1000);

    const j = quien();
    const e = j?.envio;
    const perdido = !conFlechas() && (!j || performance.now() - j.visto > PERDIDO_MS);
    const m = perdido ? { giro: 0, tira: 0 } : mando(e, dt);
    if (e?.l !== undefined && e.l > toques && !perdido) {
      if (toques >= 0) viaje.toca();
      toques = e.l;
    }
    // Con la tele lenta, pasos cortos: el muelle del ladeo no admite saltos.
    const n = dt > 0.022 ? 2 : 1;
    for (let k = 0; k < n; k++) viaje.avanza(m, dt / n, perdido);
    for (const x of viaje.novedades()) pasa(x);
    pinta(dt, m);
    cortina.style.opacity = viaje.tapa.toFixed(2);
    const { a } = viaje;
    const flojo = Math.min(...viaje.tiemblan);
    motores(viaje.tierra ? (viaje.fase === 'pista' ? Math.min(1, 0.35 + a.v / 60) : Math.max(0.08, a.v / 130)) : Math.max(0.2, Math.min(1, 0.72 + a.cabeceo * 0.8)) * (0.6 + 0.4 * flojo), Math.min(1, a.v / 110));

    if (escena.estampa && !dicha && escena.estampa.t > 2.4) {
      dicha = true;
      di(ESTAMPA[escena.estampa.que][Math.floor(Math.random() * 2)]);
    }
    if (boton !== viaje.boton) {
      boton = viaje.boton;
      avisa();
    }
    if (t - ritmo > 100) {
      ritmo = t;
      cifra();
    }
    if (t - reparto > 250) {
      reparto = t;
      textos(t, perdido);
    }
    if (viaje.acabado) acaba();
  }

  function mando(e: Envio | null | undefined, dt: number): Mando {
    const signo = alReves ? -1 : 1;
    if (!conFlechas()) return e ? { giro: e.g, tira: -e.a * signo } : { giro: 0, tira: 0 };
    const eje = (a: string, b: string) => (teclas.has(a) ? 1 : 0) - (teclas.has(b) ? 1 : 0);
    for (const [que, quiere] of [['giro', eje('ArrowRight', 'ArrowLeft')], ['tira', eje('ArrowUp', 'ArrowDown') * signo]] as const) {
      const d = quiere * 0.92 - palanca[que];
      palanca[que] += Math.sign(d) * Math.min(Math.abs(d), dt * (quiere ? 3 : 5));
    }
    return { ...palanca };
  }

  /** Lo que cambia sin parar: la diana, la velocidad y la altura. */
  function cifra(): void {
    const { a, w } = viaje;
    setText(kmh, String(Math.round((a.v * 7.5) / 5) * 5));
    setText(metros, conPuntos(Math.max(0, Math.round(a.y - SUELO_PISTA - 4) * 10)));
    const o = viaje.sigue();
    const baja = viaje.t > -620;
    // Al final ya no quedan aros: la diana lleva a la pista.
    const [x, y, s] = baja ? [0, Math.max(0, w.altura(Math.min(a.s + 200, w.pista(viaje.k + 1) - 200))), a.s + 200] : o ? [o.x, o.y, o.s] : [w.ruta(a.s + 200).x, w.altura(a.s + 200), a.s + 200];
    const d = Math.max(50, s - a.s);
    const [dx, dy] = [x - a.x - Math.tan(a.rumbo) * d, y - a.y - Math.tan(a.cabeceo) * d * 0.6];
    const bien = viaje.tierra || Math.hypot(dx, dy) < 26;
    diana.dataset.bien = bien ? 'si' : 'no';
    if (!bien) va.style.transform = `rotate(${((Math.atan2(dx, dy) * 180) / Math.PI).toFixed(0)}deg)`;
    animo.style.transform = `scaleX(${viaje.animo.toFixed(2)})`;
    avioncito.style.transform = `translateX(${(viaje.progreso * 520).toFixed(0)}px)`;
  }
  function textos(t: number, perdido: boolean): void {
    const { a } = viaje;
    const p = Math.min(viaje.k + 1, ruta.length - 1);
    setText(gpsNombre, CIUDADES[ruta[p]].nombre);
    const falta = viaje.quedan / (viaje.w.pista(1) - PISTA.largo);
    setText(gpsLejos, viaje.tierra && viaje.fase !== 'pista' ? '¡Hemos llegado!' : `a ${conPuntos(Math.max(5, Math.round((kilometros(ruta[p - 1], ruta[p]) * Math.min(1, falta)) / 5) * 5))} km`);
    setText(entregados, viaje.puntos === 1 ? '1 punto' : `${viaje.puntos} puntos`);
    resta.hidden = t > quitaResta;
    setText(dentro, `Entregados ${viaje.entregados} · A bordo ${viaje.aBordo.length} de ${PLAZAS}`);
    animo.dataset.mal = viaje.animo < 0.5 ? 'si' : 'no';
    setText(accion, conFlechas() ? `OK: ${BOTON[viaje.boton]}` : `Toca: ${BOTON[viaje.boton]}`);
    accion.hidden = !viaje.boton;
    accion.dataset.ya = viaje.boton === 'ARRANCA' || viaje.boton === 'TREN' ? 'si' : 'no';
    const c = viaje.cruza;
    const texto = perdido
      ? 'No me llega nada del móvil: pilota Puri'
      : quitaRotulo > t
        ? rotulo
        : viaje.suceso && HAZ[viaje.suceso.cual] && viaje.fase === 'vuela'
          ? HAZ[viaje.suceso.cual]!
          : viaje.fase === 'pista'
            ? a.v > DESPEGA - 6 && ayuda !== 'mucha' ? arriba() : 'Cogiendo carrera…'
            : viaje.fase === 'frena'
              ? c && c.salta === undefined && c.s - a.s < 320 && c.s > a.s ? `¡Cuidado, ${HAY_CRUZA[c.cual]}!` : a.v > 20 ? 'Frena y no te salgas de la pista' : ''
              : viaje.fase === 'escala'
                ? 'Bajan y suben…'
                : viaje.fase === 'aire'
                  ? 'Otra vuelta'
                  : viaje.fase === 'fin'
                    ? '¡Fin del viaje!'
                    : viaje.t > -1500 && !a.tren && ayuda !== 'mucha'
                      ? '¡Saca las ruedas!'
                      : viaje.t > -700 ? (a.vy < -9 ? 'Suave: levanta un poco el morro' : 'A la pista, con suavidad') : '';
    if (texto) setText(aviso, texto);
    aviso.hidden = !texto;
  }

  // ---------- Lo que llega de los móviles ----------
  function recibe(e: Envio, puente: number): void {
    let j = jugadores.get(e.i);
    if (!j) {
      // Se entra mientras se espera, y solo con nombre.
      if (fase !== 'espera' || !e.q || jugadores.size >= MAX_JUGADORES) return;
      j = { id: e.i, nombre: distinto(e.q), visto: 0, envio: null, hecho: null };
      jugadores.set(e.i, j);
    }
    // Los que llegan tarde no cuentan.
    if (j.envio && e.n <= j.envio.n) return;
    const antesEra = j.envio?.e;
    j.envio = e;
    j.visto = performance.now();
    if (fase === 'espera') {
      if (antesEra !== e.e) pintaLista();
      return;
    }
    if (j.id !== orden[toca]) {
      if (e.o && e.k && esBroma(e.o)) hace(j, e.o, e.k);
      return;
    }
    if (e.e === 'marcha') {
      if ((fase === 'turno' || fase === 'pausa') && e.c !== gastada && (fase === 'pausa' || performance.now() >= leido)) arranca();
      if (fase === 'marcha') medidas.llega(j.visto, e.r, puente);
    } else if (fase === 'marcha' && viaje.fase !== 'fin') pausa();
  }
  function distinto(n: string): string {
    const usados = new Set([...jugadores.values()].map((j) => j.nombre.toLowerCase()));
    let r = n;
    for (let k = 2; usados.has(r.toLowerCase()); k++) r = `${n} ${k}`;
    return r;
  }
  // Mientras se espera, los móviles que se han ido dejan su sitio.
  const poda = setInterval(() => {
    if (fase !== 'espera') return;
    for (const j of jugadores.values()) if (performance.now() - j.visto > IDO_MS) jugadores.delete(j.id);
    pintaLista();
  }, 1500);

  const tecla = (e: KeyboardEvent) => {
    if (fase !== 'marcha') return;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'keydown') {
      if (e.key === 'Enter' && !e.repeat && conFlechas()) viaje.toca();
      teclas.add(e.key);
    } else teclas.delete(e.key);
  };
  el.addEventListener('keydown', tecla);
  el.addEventListener('keyup', tecla);

  vista.calienta('aro', 'ganso', 'ala', 'globo0', 'globo1', 'globo2', 'globo3', 'nubarron0', 'nubarron1', 'nubarron2', 'rayo', 'humo', 'avioneta', 'ovni', 'ballena', 'velero0', 'velero1', 'velero2');
  espera();
  moviles(recibe).then(
    (r) => {
      if (!el.isConnected) return r.cerrar();
      cerrar = r.cerrar;
      cuenta = r.cuenta;
      avisa();
      codigo.replaceChildren(fromHtml(qrSvg(r.url, 280)), h('div', {}, h('p', {}, 'Escanea con el móvil, o escribe en su navegador:'), h('p', { class: 'dir' }, r.url.replace(/^http:\/\/|\/$/g, '')), estado));
      pintaLista();
    },
    (e: Error) => setText(estado, e.message),
  );

  return {
    el,
    partidaActiva: true,
    back: () => {
      if (fase === 'marcha') pausa();
      else if (fase === 'pausa') conFlechas() ? arranca() : reanuda();
      else if (fase === 'espera') app.goHome();
      else espera();
    },
    destroy: () => {
      fase = 'espera';
      para();
      clearInterval(poda);
      clearTimeout(relevo);
      clearTimeout(prepara);
      noCuentes();
      cerrar?.();
      void stop();
      vista.destruir();
    },
  };
}

/** Lo que se lee en la tele de lo que hace el botón. */
const BOTON: Record<Viaje['boton'], string> = { '': '', PIRUETA: 'pirueta', TREN: 'ruedas', FRENO: 'freno', ARRANCA: '¡arranca!' };
