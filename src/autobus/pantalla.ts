/**
 * «España sin frenos», el autobús de línea, en la tele: turnos de dos minutos, cada uno con su móvil de volante. Gana quien
 * más pasajeros lleva. Al parar se ve también lo que ha medido: fluidez y retraso del móvil.
 */
import './autobus.css';
import type { App, Screen } from '../app';
import { play, setVolumes, unlockAudio } from '../core/audio';
import { setVoice, speak, stop } from '../core/voice';
import { qrSvg } from '../remote/qr';
import { button, fromHtml, h, setText } from '../ui/dom';
import { focusFirst } from '../ui/nav';
import { Camino } from './camino';
import { FLECHA_GPS, VOLANTE } from './dibujo';
import { arruga, DICE_ESTADO, enEuros, estado as chapa, multa, parte, taller } from './danos';
import { type Ayuda, AYUDAS, CARRIL_BUS, enCampo, nuevoAutobus, paso } from './fisica';
import { cruce, DE_VUELTA, EN_AUTOVIA, EN_CIUDAD, HAY_BACHES, DISGUSTO, distancia, elegido, faena, frase, liado, nombre, perdon, protesta, recarga, reloj, ROTULO, VIBRA } from './gps';
import { Linea, PLAZAS } from './linea';
import { guinoEn } from './malla';
import { ANCHOS, Medidas, Tamano } from './medidas';
import { moviles } from './moviles';
import { RECORRIDOS } from './recorridos';
import { ABRE, PASO, type Rotonda, Ruta, type Tramo } from './ruta';
import { type Lance, Trafico } from './trafico';
import { Vista } from './vista';
import { type Envio, type Estado, type Faena } from './volante';

/** Sin noticias del móvil durante este tiempo, el autobús frena solo. */
const PERDIDO_MS = 700;
/** Y sin noticias durante este, se le da por ido (solo mientras se espera). */
const IDO_MS = 6000;
/** El ancho que aguanta esta tele, para no empezar a tirones la próxima vez. */
const ANCHO = 'mc.autobus.tamano';
const FLECHAS = 'flechas';
const MAX_JUGADORES = 8;
/** Lo que se queda como poco en la tele el resultado de cada uno. */
const LEER_MS = 7000;
/** Segundos hasta que arranca solo: al empezar la ronda, y al seguir después de una pausa. */
const SALE = 5;
const SIGUE = 3;

interface Jugador {
  id: string;
  nombre: string;
  visto: number;
  envio: Envio | null;
  hecho: { puntos: number; entregados: number; contentos: number; multa: number; taller: number; parte: string } | null;
}

const AYUDA = 'mc.autobus.ayuda';
const AYUDA_ES: Record<Ayuda, string> = { mucha: 'Mucha', poca: 'Poca', nada: 'Nada' };
const AYUDA_QUE: Record<Ayuda, string> = {
  mucha: 'Ayuda mucha: el autobús va casi solo.',
  poca: 'Ayuda poca: las curvas y los frenos son cosa tuya.',
  nada: 'Ayuda nada: ni siquiera se endereza al soltar.',
};

const mayus = (s: string) => s[0].toUpperCase() + s.slice(1);
const semilla = () => 1 + Math.floor(Math.random() * 1e6);

const CUAL = 'mc.autobus.ruta';
const VISTAS = 'mc.autobus.vistas';
/** La ruta elegida o, si es sorpresa, una de las que hace más que no salen: antes de repetir, pasan todas. */
function otraRuta(): Ruta {
  const elegida = localStorage.getItem(CUAL);
  if (RECORRIDOS.some((r) => r.clave === elegida)) return new Ruta(semilla(), elegida!);
  const vistas = (localStorage.getItem(VISTAS) ?? '').split(',').filter((c) => RECORRIDOS.some((r) => r.clave === c));
  let quedan = RECORRIDOS.filter((r) => !vistas.includes(r.clave));
  if (!quedan.length) quedan = RECORRIDOS.filter((r) => r.clave !== vistas[vistas.length - 1]);
  const { clave } = quedan[Math.floor(Math.random() * quedan.length)];
  localStorage.setItem(VISTAS, [...(vistas.length >= RECORRIDOS.length ? [] : vistas), clave].join());
  return new Ruta(semilla(), clave);
}

export function autobusScreen(app: App): Screen {
  const canvas = h('canvas');
  const el = h('div', { class: 'autobus', tabindex: '-1' }, canvas);
  const vista = new Vista(canvas, ANCHOS[0]);
  const tamano = new Tamano(Number(localStorage.getItem(ANCHO)), (a) => vista.tamano(a), (a) => localStorage.setItem(ANCHO, String(a)));
  vista.tamano(tamano.ancho);
  setVoice('relata', false);
  setVolumes({ sfx: true, ambient: false, music: false, clear: false });
  unlockAudio();

  /** La misma para toda la ronda; otra en la siguiente. */
  let base = new Ruta(semilla());
  /** La de este turno: cambia con cada rodeo. */
  let ruta = base;
  let camino = new Camino(ruta);
  let bus = nuevoAutobus();
  let medidas = new Medidas();
  let trafico = new Trafico(ruta);
  let linea = new Linea(ruta);
  let golpes = 0;
  let vibra = 0;
  let ayuda: Ayuda = AYUDAS.find((a) => a === localStorage.getItem(AYUDA)) ?? 'poca';
  vista.nueva(ruta.clima, ruta.recorrido.fondo);
  let cerrar: (() => void) | null = null;
  let cuenta: ((e: Estado) => void) | null = null;
  let raf = 0;
  let antes = 0;
  let frases = 0;

  // ---------- Quién juega ----------
  const jugadores = new Map<string, Jugador>();
  /** Orden de la ronda y a quién le toca. */
  let orden: string[] = [];
  let toca = 0;
  let turno = 0;
  let fase: Estado['f'] = 'espera';
  /** Última vez de conducir que ya no vale: hay que volver a tocar el móvil para arrancar. */
  let gastada = -1;
  /** Hasta cuándo se queda puesto el resultado del que acaba de conducir, para que dé tiempo a leerlo. */
  let leido = 0;
  let relevo = 0;
  /** Cuenta atrás para arrancar: su temporizador, cuándo acaba y los segundos que se han dicho. */
  let tic = 0;
  let sale = 0;
  let faltan: number | undefined;
  /** Lo que han hecho los que miran en este turno: última atendida de cada uno y cuándo pueden otra vez. */
  let faenas: Estado['o'] = {};
  const listas = new Map<string, number>();
  /** Hasta cuándo anda liado el GPS, y por culpa de quién. */
  let lio = 0;
  let lioDe = '';
  /** Quién le ha pedido al GPS que mienta en el próximo cruce; en cuál se ha dicho ya por dónde es, y dónde acaba el rodeo. */
  let miente = '';
  let dicho = -1;
  let vuelve = 0;
  const teclas = new Set<string>();
  const quien = (): Jugador | undefined => jugadores.get(orden[toca]);
  const conFlechas = () => orden[toca] === FLECHAS;

  const avisa = () => {
    const p: Record<string, number> = {};
    for (const j of jugadores.values()) if (j.hecho) p[j.id] = j.hecho.puntos;
    cuenta?.({ f: fase, v: turno, id: fase === 'espera' ? '' : (orden[toca] ?? ''), n: quien()?.nombre ?? '', p, g: golpes, d: vibra, o: faenas, ...(faltan !== undefined && { s: faltan }) });
  };

  // ---------- Encima de la carretera ----------
  const volante = fromHtml<SVGElement>(VOLANTE);
  const kmh = h('span', { class: 'kmh' }, '0');
  const aguja = h('i');
  const pedal = h('div', { class: 'pedal' });
  const cuadro = h('div', { class: 'cuadro' }, volante, h('div', { class: 'barra' }, aguja), h('div', {}, kmh, h('small', {}, ' km/h'), pedal));

  const flecha = fromHtml<SVGElement>(FLECHA_GPS);
  const gpsLejos = h('div', { class: 'lejos' });
  const gpsNombre = h('div', { class: 'sitio' });
  const gpsGente = h('div', { class: 'gente' });
  const gpsDice = h('div', { class: 'dice' });
  const gps = h('div', { class: 'gps' }, flecha, h('div', {}, gpsLejos, gpsNombre, gpsGente), gpsDice);

  const hora = h('div', { class: 'hora' });
  const meta = h('div', {});
  const tiempo = h('div', { class: 'tiempo' }, hora, meta);

  const dentro = h('div', {});
  const animo = h('i');
  const entregados = h('span', {});
  const resta = h('b', { class: 'resta', hidden: true });
  const viaje = h('div', { class: 'viaje' }, h('div', {}, entregados, resta), dentro, h('div', { class: 'animo' }, h('span', {}, 'Ánimo'), h('div', { class: 'raya' }, animo)));

  const aviso = h('div', { class: 'aviso', hidden: true });
  const cartel = h('div', { class: 'cartel', 'data-fuera': '' });
  const encima = h('div', { class: 'encima', hidden: true }, cuadro, gps, tiempo, viaje, aviso, cartel);
  const panel = h('div', { class: 'panel paper' });
  el.append(encima, panel);
  /** Metro del último bache del que se ha avisado. */
  let avisado = -1e3;
  let visitado = -1;
  /** Última rotonda que se ha anunciado. */
  let girada: Rotonda | undefined;
  /** Pueblo cuyo cartel de `guinos.ts` ya se ha enseñado arriba. */
  let saludado = -1;
  let quita = 0;
  let quitaResta = 0;
  /** Golpes de este turno, de cada clase, y lo que han roto. */
  let dados: Partial<Record<Lance, number>> = {};
  let dano = 0;
  let premio = '';
  let quitaPremio = 0;
  let rotulo = '';
  let quitaRotulo = 0;

  // ---------- Paneles ----------
  const lista = h('div', { class: 'lista' });
  const estado = h('p', { class: 'estado' }, 'Abriendo la página para los móviles…');
  const codigo = h('div', { class: 'qr' }, estado);
  const empezar = button('Empezar', () => ronda([...jugadores.values()].filter((j) => j.id !== FLECHAS).map((j) => j.id)));

  /** Cambia cuánto conduce el autobús solo; también a mitad de un turno, desde la pausa. */
  const ajusteAyuda = () => {
    const que = h('p', { class: 'ayuda' }, AYUDA_QUE[ayuda]);
    const b = button(`Ayuda: ${AYUDA_ES[ayuda]}`, () => {
      ayuda = AYUDAS[(AYUDAS.indexOf(ayuda) + 1) % AYUDAS.length];
      localStorage.setItem(AYUDA, ayuda);
      linea.sola = ayuda === 'mucha';
      setText(b, `Ayuda: ${AYUDA_ES[ayuda]}`);
      setText(que, AYUDA_QUE[ayuda]);
    }, { cls: 'sec' });
    return { b, que };
  };

  /** Ruta fija, o sorpresa. */
  const ajusteRuta = () => {
    const claves = ['', ...RECORRIDOS.map((r) => r.clave)];
    const texto = () => `Ruta: ${RECORRIDOS.find((r) => r.clave === localStorage.getItem(CUAL))?.titulo ?? 'sorpresa'}`;
    const b = button(texto(), () => {
      localStorage.setItem(CUAL, claves[(claves.indexOf(localStorage.getItem(CUAL) ?? '') + 1) % claves.length]);
      setText(b, texto());
    }, { cls: 'sec' });
    return b;
  };

  const pintaLista = () => {
    if (fase !== 'espera') return;
    const l = [...jugadores.values()].filter((j) => j.id !== FLECHAS);
    const texto = l.map((j) => `${j.nombre}${j.envio?.e === 'listo' ? ' ✓' : ''}`).join(' · ');
    setText(lista, texto);
    setText(estado, l.length ? `${l.length === 1 ? 'Un móvil dentro' : `${l.length} móviles dentro`}. ${l.length < MAX_JUGADORES ? 'Pueden entrar más.' : 'Ya no caben más.'}` : 'Esperando a los móviles…');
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
      h('h1', {}, 'España sin frenos'),
      codigo,
      h('p', { class: 'reglas' }, 'Por turnos de dos minutos: recoge gente, déjala donde pide y llega al destino. Contentos valen doble y los golpes restan. Los que miran le ponen vacas, obras y atascos.'),
      ajuste.que,
      lista,
      h('div', { class: 'abajo' }, empezar, button('Solo con las flechas', () => ronda([FLECHAS]), { cls: 'sec' }), ajuste.b, ajusteRuta()),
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
    base = otraRuta();
    anuncia();
  }

  const cifras = (j: Jugador) => {
    const d = j.hecho!;
    if (!d.entregados) return h('p', { class: 'reglas' }, 'Ningún pasajero entregado.');
    return h('p', { class: 'reglas' }, `${d.entregados === 1 ? 'Un pasajero entregado' : `${d.entregados} pasajeros entregados`}, ${!d.contentos ? 'ninguno contento' : d.contentos === 1 ? 'uno contento' : `${d.contentos} contentos`}.${d.multa ? ` Los golpes quitan ${d.multa}.` : ''}`);
  };
  const factura = (j: Jugador) => h('p', { class: 'factura' }, j.hecho!.parte);
  const medido = () => {
    const r = medidas.resumen();
    if (!r.fps) return '';
    return h('p', { class: 'medido' }, `${r.fps} fps · ${String(r.lentos).replace('.', ',')} % lentos · peor ${r.peor} ms · ${tamano.pasos.join(' › ')} × ${canvas.height}${r.envios ? ` · móvil ${r.retraso} ms (${r.retrasoMalo})` : ''}`);
  };

  const resultado = (j: Jugador) => [h('h1', {}, `${j.nombre}: ${enPuntos(j)}`), cifras(j), factura(j), medido()];
  const enPuntos = (j: Jugador) => (j.hecho!.puntos === 1 ? '1 punto' : `${j.hecho!.puntos} puntos`);

  function noCuentes(): void {
    clearInterval(tic);
    tic = 0;
    faltan = undefined;
  }
  /** Arranca solo al cabo de unos segundos, en cuanto el móvil de quien conduce esté preparado. */
  function cuentaAtras(seg: number): void {
    noCuentes();
    sale = performance.now() + seg * 1000;
    const toca = panel.querySelector('.toca')!;
    const pasa = () => {
      const t = performance.now();
      const j = quien();
      const esta = conFlechas() || (!!j?.envio && j.envio.e !== 'hola' && t - j.visto < PERDIDO_MS);
      if (!esta) sale = Math.max(sale, t + SIGUE * 1000);
      const antes = faltan;
      faltan = esta ? Math.max(0, Math.ceil((sale - t) / 1000)) : undefined;
      const vale = conFlechas() || (j?.envio?.e === 'marcha' && j.envio.c !== gastada);
      if (faltan === 0 && vale) return arranca();
      setText(toca, !esta ? `Esperando al móvil de ${j?.nombre ?? ''}…` : faltan ? `Arranca en ${faltan}…` : t - sale < 2500 ? '¡Vamos!' : 'Toca tu móvil para arrancar.');
      if (faltan !== antes) avisa();
    };
    tic = window.setInterval(pasa, 200);
    pasa();
  }

  /** Le toca a alguien. Si acaba de conducir otro, su resultado va encima. */
  function anuncia(antesDe?: Jugador): void {
    fase = 'turno';
    turno++;
    const j = quien()!;
    gastada = j.envio?.c ?? -1;
    const sigue = conFlechas() ? button('Arrancar', () => arranca()) : null;
    leido = antesDe ? performance.now() + LEER_MS : 0;
    if (!antesDe) nueva();
    panel.className = 'panel paper corto';
    panel.replaceChildren(
      ...(antesDe ? resultado(antesDe) : []),
      h(antesDe ? 'h2' : 'h1', {}, conFlechas() ? 'Conduces con las flechas' : `Le toca a ${j.nombre}`),
      h('p', { class: 'destino' }, `${base.recorrido.titulo}.`),
      ...(antesDe ? [] : [h('p', { class: 'reglas' }, `${conFlechas() ? 'Arriba acelera, abajo frena. ' : ''}Para subir gente, frena junto a la parada.`)]),
      h('p', { class: 'toca' }),
      h('div', { class: 'abajo' }, ...(sigue ? [sigue] : []), button(sigue ? 'Volver' : 'Saltar su turno', () => (sigue ? espera() : siguiente()), { cls: 'sec' })),
    );
    ensena();
    cuentaAtras(antesDe ? LEER_MS / 1000 : SALE);
  }

  function siguiente(antesDe?: Jugador): void {
    toca++;
    noCuentes();
    if (toca < orden.length) return anuncia(antesDe);
    if (!antesDe || orden.length < 2) return final();
    // El último también ve su factura antes de saber quién gana.
    fase = 'final';
    panel.className = 'panel paper corto';
    panel.replaceChildren(...resultado(antesDe), h('div', { class: 'abajo' }, button('Ver quién gana', () => final())));
    ensena();
    relevo = window.setTimeout(() => final(), LEER_MS + 2000);
  }

  function final(): void {
    clearTimeout(relevo);
    fase = 'final';
    // Un OK de más al pasar de panel no empieza otra ronda.
    // Vale desde que pasan tres segundos, y uno más desde el último que se haya colado.
    let desde = performance.now() + 3000;
    const sin = (hace: () => void) => () => {
      if (performance.now() > desde) return hace();
      desde = Math.max(desde, performance.now() + 1000);
    };
    const l = orden.map((id) => jugadores.get(id)!).filter((j) => j?.hecho).sort((a, b) => b.hecho!.puntos - a.hecho!.puntos || b.hecho!.entregados - a.hecho!.entregados);
    if (!l.length) return espera();
    const primeros = l.filter((j) => j.hecho!.puntos === l[0].hecho!.puntos && j.hecho!.entregados === l[0].hecho!.entregados);
    const titulo = l.length === 1 ? enPuntos(l[0]) : primeros.length > 1 ? `Empatan ${primeros.map((j) => j.nombre).join(' y ')}` : `Gana ${l[0].nombre}`;
    panel.className = 'panel paper';
    panel.replaceChildren(
      h('h1', {}, titulo),
      ...(l.length === 1 ? [cifras(l[0]), factura(l[0])] : [h('dl', {}, ...l.flatMap((j) => [h('dt', {}, j.nombre), h('dd', { class: 'taller' }, j.hecho!.taller ? `Taller: ${enEuros(j.hecho!.taller)}` : 'Ni un rasguño'), h('dd', {}, enPuntos(j))]))]),
      ...(l.length > 1 && roto(l) ? [h('p', { class: 'reglas' }, roto(l))] : []),
      medido(),
      h('div', { class: 'abajo' }, button('Otra vez', sin(() => ronda(orden.filter((id) => jugadores.has(id))))), button('Cambiar jugadores', sin(() => espera()), { cls: 'sec' })),
    );
    ensena();
    if (l.length > 1) speak(primeros.length > 1 ? 'Empate. Habrá que repetir.' : `Gana ${l[0].nombre}, con ${l[0].hecho!.puntos} puntos.`, 'jugada');
  }

  /** El que más factura trae del taller, si hay uno solo. */
  function roto(l: Jugador[]): string {
    const [a, b] = [...l].sort((x, y) => y.hecho!.taller - x.hecho!.taller);
    return !a.hecho!.taller || a.hecho!.taller === b.hecho!.taller ? '' : `Premio a la chatarra: ${a.nombre}.`;
  }

  function pausa(): void {
    if (fase !== 'marcha') return;
    fase = 'pausa';
    gastada = quien()?.envio?.c ?? -1;
    cancelAnimationFrame(raf);
    medidas.corta();
    tamano.corta();
    void stop();
    encima.hidden = true;
    const ajuste = ajusteAyuda();
    panel.className = 'panel paper corto';
    panel.replaceChildren(
      h('h1', {}, 'En pausa'),
      h('p', { class: 'reglas toca' }, conFlechas() ? 'El tiempo está parado.' : `El tiempo está parado. Para seguir, ${quien()?.nombre ?? 'quien conduce'} toca la pantalla de su móvil.`),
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

  function ensena(): void {
    encima.hidden = true;
    panel.hidden = false;
    // Un solo fotograma: en reposo la tele no dibuja nada.
    requestAnimationFrame(() => {
      if (fase !== 'marcha') vista.dibuja(camino.c, bus, 0.001, trafico.cosas, linea.gente, camino.ramas(), camino.buena, trafico.calle);
    });
    avisa();
    setTimeout(focusFirst, 30);
  }

  function nueva(): void {
    ruta = base;
    camino = new Camino(ruta);
    bus = nuevoAutobus();
    // Si se sale de una ciudad, ya en su carril.
    if (ruta.ensanche(bus.s / PASO)) bus.x = CARRIL_BUS;
    trafico = new Trafico(ruta);
    linea = new Linea(ruta, ayuda === 'mucha');
    vista.nueva(ruta.clima, ruta.recorrido.fondo);
    medidas = new Medidas();
    tamano.empieza();
    visitado = saludado = -1;
    avisado = -1e3;
    faenas = {};
    listas.clear();
    lio = 0;
    miente = '';
    dicho = -1;
    vuelve = 0;
    dados = {};
    dano = quitaResta = 0;
    quita = quitaPremio = quitaRotulo = 0;
    premio = '';
  }

  // ---------- En marcha ----------
  function arranca(): void {
    if (fase !== 'turno' && fase !== 'pausa') return;
    noCuentes();
    if (fase === 'turno') nueva();
    fase = 'marcha';
    antes = 0;
    teclas.clear();
    panel.hidden = true;
    encima.hidden = false;
    encima.dataset.gps = base.recorrido.gpsIzquierda ? 'izquierda' : 'derecha';
    aviso.hidden = true;
    cartel.dataset.fuera = '';
    el.focus({ preventScroll: true });
    avisa();
    raf = requestAnimationFrame(cuadroNuevo);
  }

  function acaba(): void {
    const j = quien();
    cancelAnimationFrame(raf);
    medidas.corta();
    tamano.corta();
    if (!j) return espera();
    j.hecho = { puntos: linea.puntos, entregados: linea.entregados, contentos: linea.contentos, multa: linea.multa, taller: taller(dados), parte: parte(dados, dano, frases) };
    fase = 'turno';
    siguiente(j);
  }

  const di = (dice: string, como: 'jugada' | 'fuerte' = 'jugada') => {
    setText(gpsDice, dice);
    speak(dice, como);
  };
  /** Alguien que mira pone algo delante, o lía al GPS. Cada envío lo repite hasta que se le contesta. */
  function hace(j: Jugador, x: Faena, k: number): void {
    if (fase !== 'marcha' || linea.fin || (faenas[j.id]?.k ?? -1) >= k) return;
    const t = performance.now();
    let s = 0;
    if (t >= (listas.get(j.id) ?? 0) && (x === 'gps' ? !lio && !miente && !linea.puertas : trafico.mete(x, bus, j.nombre))) {
      s = recarga(x, [...jugadores.values()].filter((o) => o.id !== orden[toca] && o.envio?.e === 'listo').length);
      listas.set(j.id, t + s * 1000);
      const v = x === 'gps' ? camino.viene(bus) : null;
      // Si queda sitio para picar, mentirá en el cruce; si no, se vuelve loco un rato.
      if (v && v.d > 40) {
        miente = j.nombre;
        if (dicho === v.q.i) di(cruce(-v.q.bueno as 1 | -1, trasCruce(), true));
      } else if (x === 'gps') {
        lio = antes + 8000;
        lioDe = j.nombre;
        rotulos = 0;
        di(liado(frases++));
      } else di(faena(x, j.nombre, frases++));
    }
    faenas = { ...faenas, [j.id]: { k, s } };
    avisa();
  }

  /** La primera parada después del próximo cruce. */
  const trasCruce = () => {
    const q = camino.viene(bus)?.q;
    return ruta.paradas[Math.max(linea.sigue, ruta.paradas.findIndex((p) => p.i > (q?.i ?? 0)))].nombre;
  };
  /** El cruce ya manda: está cerca y no queda ninguna parada antes. */
  const alCruce = (v: ReturnType<Camino['viene']>): v is NonNullable<typeof v> => !!v && v.d < (ruta.paradas[linea.sigue].i > v.q.i ? 190 : 45);
  /** Mira si toca elegir camino, y lo que hay que decir. */
  function elige(): void {
    const v = camino.viene(bus);
    trafico.cede = v && v.d < 200 ? (v.q.i + ABRE) * PASO : 0;
    if (alCruce(v) && dicho !== v.q.i) {
      dicho = v.q.i;
      di(cruce((miente ? -v.q.bueno : v.q.bueno) as 1 | -1, trasCruce(), false));
    }
    const que = camino.avanza(bus, ayuda === 'mucha');
    if (vuelve && bus.s > vuelve) {
      vuelve = 0;
      di(DE_VUELTA);
    }
    if (!que) return;
    const { otro } = v!.q;
    if (que === 'rodeo') {
      const { s, metros, hasta } = camino.rodeo;
      ruta = camino.ruta;
      trafico.desvia(ruta, s, metros);
      linea.desvia(ruta, s, metros);
      vuelve = hasta;
      rotulo = miente ? `¡Has picado!\nCosa de ${miente}` : '¡Por ahí no era!';
      quitaRotulo = antes + 2400;
      play('swish');
    }
    const dice = elegido(que === 'bien', otro, miente, frases++);
    if (dice) di(dice);
    miente = '';
  }

  let rotulos = 0;
  let ritmo = 0;
  let pita = 0;
  let despide = 0;
  let calla = 0;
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
    const eje = (a: string, b: string) => (teclas.has(a) ? 1 : 0) - (teclas.has(b) ? 1 : 0);
    const mando = conFlechas() ? { giro: eje('ArrowRight', 'ArrowLeft'), pedal: eje('ArrowUp', 'ArrowDown') } : perdido || !e ? { giro: 0, pedal: 0 } : { giro: e.g, pedal: e.a };
    const t0 = ruta.tramo(Math.floor(bus.s / PASO));
    trafico.avanza(bus, dt);
    const manda = linea.avanza(bus, mando.pedal, dt);
    paso(bus, { giro: mando.giro, pedal: manda.pedal }, camino.c.en(bus.s).k, dt, perdido, { ...ruta.libre(bus.s), v: manda.v }, ayuda);
    elige();
    if (bus.atras && t > pita) {
      pita = t + 800;
      play('xylo');
    }
    vista.asoman = linea.aBordo.map((o) => o.color);
    vista.dibuja(camino.c, bus, dt, trafico.cosas, linea.gente, camino.ramas(), camino.buena, trafico.calle);
    volante.style.transform = `rotate(${(bus.giro * 100).toFixed(1)}deg)`;
    // La barra sube en verde al acelerar y baja en rojo al frenar.
    aguja.style.transform = `scaleY(${(-mando.pedal).toFixed(2)})`;
    const pisa = mando.pedal > 0.05 ? 'gas' : mando.pedal < -0.05 ? 'freno' : '';
    if (cuadro.dataset.pisa !== pisa) {
      cuadro.dataset.pisa = pisa;
      setText(pedal, pisa === 'gas' ? 'Acelera' : pisa ? 'Frena' : 'De paseo');
    }
    // La flecha ensena hacia dónde va la carretera un poco más allá.
    const v = camino.viene(bus);
    const giro = alCruce(v) ? (miente ? -v.q.bueno : v.q.bueno) * 45 : linea.arrimando ? 55 : Math.max(-75, Math.min(75, (camino.c.en(bus.s + 55).rumbo - camino.c.en(bus.s).rumbo) * 95));
    if (lio && t > lio) {
      lio = 0;
      di(perdon(lioDe));
      rotulos = 0;
    }
    flecha.style.transform = `rotate(${(lio ? 180 + Math.sin(t / 260) * 100 : giro).toFixed(0)}deg)`;

    for (const x of trafico.novedades()) {
      if (x === 'bache') vista.bache(trafico.fuerza, bus);
      else vista.golpe(x, bus);
      const quita = linea.golpe(DISGUSTO[x], multa(x, !!trafico.culpable));
      const era = chapa(dano);
      dano += arruga(x);
      if (arruga(x) || x === 'rojo') dados = { ...dados, [x]: (dados[x] ?? 0) + 1 };
      if (quita) {
        setText(resta, `−${quita}`);
        quitaResta = t + 1800;
        rotulos = 0;
      }
      if (x === 'despega') play('bell');
      else if (x === 'pelos') play('swish');
      else if (x === 'peaton' || x === 'bici' || x === 'rojo') {
        play(x === 'rojo' ? 'clonc' : x === 'bici' ? 'whistle' : 'swish');
        golpes++;
        vibra = VIBRA[x];
        avisa();
      }
      else {
        play(x === 'vaca' || x === 'bache' ? 'thud' : x === 'valla' ? 'clonc' : x === 'lado' ? 'zas' : 'slam');
        if (x === 'coche' || x === 'frente') play('glass');
        golpes++;
        vibra = VIBRA[x];
        avisa();
      }
      if (ROTULO[x]) {
        rotulo = trafico.culpable && x !== 'pelos' ? `${ROTULO[x]}\nCosa de ${trafico.culpable}` : ROTULO[x];
        quitaRotulo = t + 1900;
        rotulos = 0;
      }
      // Una queja cada poco: en un atasco no da tiempo a decirlas todas.
      const peor = chapa(dano) > era ? DICE_ESTADO[chapa(dano)] : '';
      const dice = peor || (t > calla ? protesta(x, frases++, linea.aBordo.length > 0) : '');
      if (dice) {
        calla = t + 3000;
        di(dice);
      }
    }
    for (const x of linea.noticias()) {
      const dice = frase(x, frases++, ruta);
      if (x.que === 'puertas') play('door');
      if (x.que === 'foto' && x.como === 'hecha') {
        play('clonc');
        rotulo = '¡Foto!';
        quitaRotulo = t + 1600;
      }
      // Liado, no acierta ni una parada.
      if (dice && !(lio && x.que === 'cerca')) di(dice, x.que === 'fin' || x.que === 'queda' ? 'fuerte' : 'jugada');
      if (x.que === 'arranca' && x.bajan) {
        premio = x.bajan === 1 ? '¡Uno entregado!' : `¡${x.bajan} entregados!`;
        quitaPremio = t + 2200;
      }
      if (x.que === 'fin') despide = t + 2600;
    }

    if (t - ritmo > 100) {
      ritmo = t;
      setText(kmh, String(Math.round(bus.v * 3.6)));
      setText(hora, reloj(linea.tiempo));
      setText(gpsLejos, linea.puertas ? 'Parada' : lio ? '¿?' : distancia(linea.distancia(bus)));
      animo.style.transform = `scaleX(${linea.animo.toFixed(2)})`;
    }
    if (t - rotulos > 250) {
      rotulos = t;
      rotula(t, t0, perdido);
    }
    if (linea.fin && t > despide) acaba();
  }

  function rotula(t: number, t0: Tramo, perdido: boolean): void {
    const p = linea.sigue;
    gps.dataset.liado = lio ? 'si' : 'no';
    setText(gpsNombre, lio ? 'Recalculando…' : nombre(ruta, p));
    const [bajan, suben] = [linea.bajan(), linea.suben()];
    setText(gpsGente, p === ruta.destino ? 'Bajan todos' : `Bajan ${bajan} · Suben ${suben}`);
    setText(meta, p === ruta.destino ? 'para llegar' : `Destino a ${distancia(linea.distancia(bus, ruta.destino))}`);
    tiempo.dataset.poco = linea.tiempo <= 30 ? 'si' : 'no';
    setText(entregados, linea.puntos === 1 ? '1 punto' : `${linea.puntos} puntos`);
    resta.hidden = t > quitaResta;
    setText(dentro, `Entregados ${linea.entregados} · Dentro ${linea.aBordo.length} de ${PLAZAS}`);
    animo.dataset.mal = linea.animo < 0.5 ? 'si' : 'no';
    if (t0.n !== visitado) {
      visitado = t0.n;
      if (t0.zona === 'ciudad' && t0.desde) di(EN_CIUDAD);
      if (t0.zona === 'autovia') di(EN_AUTOVIA[frases++ % EN_AUTOVIA.length]);
      if (t0.letrero) {
        setText(cartel, t0.letrero);
        delete cartel.dataset.fuera;
        quita = t + 3500;
      }
    }
    const gira = ruta.rotondas.find((q) => q.i * PASO > bus.s);
    if (gira && gira !== girada && gira.i * PASO - bus.s < 90) {
      girada = gira;
      di(gira.dice);
      setText(cartel, gira.nombre);
      delete cartel.dataset.fuera;
      quita = t + 3500;
    }
    const hoyo = ruta.baches.find((x) => x.s > bus.s);
    const lejosHoyo = hoyo ? hoyo.s - bus.s : Infinity;
    if (hoyo && lejosHoyo < 110 && hoyo.s > avisado + 60) di(HAY_BACHES[frases++ % HAY_BACHES.length]);
    if (hoyo && lejosHoyo < 110) avisado = hoyo.s;
    // El del chalet se repite arriba: yendo deprisa, en la pared dura poco.
    const g = guinoEn(t0);
    if (g?.donde === 'chalet' && saludado !== t0.n && (t0.desde + g.k) * PASO - bus.s < 95) {
      saludado = t0.n;
      setText(cartel, g.texto);
      delete cartel.dataset.fuera;
      quita = t + 4500;
    }
    // Que no tape las señales del cruce: ahí se lee por dónde va cada camino.
    const v = camino.viene(bus);
    if (alCruce(v)) cartel.dataset.fuera = '';
    if (quita && t > quita) {
      quita = 0;
      cartel.dataset.fuera = '';
    }
    const orilla = t0.zona === 'pueblo' || t0.zona === 'ciudad' ? '¡Por la acera no!' : t0.zona === 'tunel' ? '¡Que rozas la pared!' : t0.zona === 'autovia' ? '¡Eso es el arcén!' : '¡Por el campo no, que se marean!';
    const calle = trafico.calle.aviso(bus);
    const cerca = linea.distancia(bus) < linea.frenar(bus) && (bajan || suben) && p !== ruta.destino;
    const texto = linea.fin
      ? linea.fin === 'destino'
        ? '¡Has llegado!'
        : 'Se acabó el tiempo'
      : perdido
        ? 'No me llega nada del móvil'
        : quitaRotulo > t
          ? rotulo
          : linea.puertas
            ? 'Suben y bajan…'
            : enCampo(bus)
              ? orilla
              : bus.x > 4.3 && bus.ancho > 1 && ruta.ensanche(bus.s / PASO + 9) < 0.7
                ? t0.zona === 'autovia' ? 'Se acaba el carril: a la izquierda' : 'Se acaba el carril bus: a la izquierda'
              : linea.pasada(bus)
                ? bus.atras ? 'Marcha atrás…' : 'Te has pasado: sigue frenando'
              : trafico.delante === 'vaca'
                ? '¡Cuidado, vacas!'
              : calle
                ? calle === 'rojo' ? '¡Semáforo en rojo! Frena' : '¡Gente cruzando! Frena'
                : linea.autoestop(bus) < 130
                  ? 'Van a dedo: pasa despacio'
                  : linea.foto(bus) < 130
                    ? '¡Foto! Pasa despacio'
                  : cerca
                  ? '¡Frena!'
                  : quitaPremio > t
                    ? premio
                    : trafico.delante === 'valla'
                      ? '¡Obras! Pasa por la izquierda'
                      : trafico.delante === 'furgo'
                        ? t0.zona === 'autovia' ? '¡Furgoneta averiada! Pasa por la izquierda' : '¡Doble fila! Pasa por la izquierda'
                      : lejosHoyo < 75
                        ? 'Baches: esquívalos o ve despacio'
                      : trafico.delante
                        ? ruta.rotonda(Math.ceil(bus.s / PASO)) ? 'Atasco: ve por el carril de fuera' : t0.zona === 'ciudad' ? 'Atasco: ve por el carril bus' : t0.zona === 'autovia' ? bus.x > 4.3 ? 'Adelanta por la izquierda' : '' : 'Atasco: frena, o adelanta'
                        : '';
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
      if (e.o && e.k) hace(j, e.o, e.k);
      return;
    }
    if (e.e === 'marcha') {
      if ((fase === 'turno' || fase === 'pausa') && e.c !== gastada) {
        // Quien toca su móvil no espera a la cuenta, salvo que aún se esté leyendo la factura del anterior.
        if (fase === 'pausa' || performance.now() >= leido) arranca();
      }
      if (fase === 'marcha') medidas.llega(j.visto, e.r, puente);
    } else if (fase === 'marcha' && !linea.fin) pausa();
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
    if (e.type === 'keydown') teclas.add(e.key);
    else teclas.delete(e.key);
  };
  el.addEventListener('keydown', tecla);
  el.addEventListener('keyup', tecla);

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
      cancelAnimationFrame(raf);
      clearInterval(poda);
      clearTimeout(relevo);
      noCuentes();
      cerrar?.();
      void stop();
      vista.destruir();
    },
  };
}
