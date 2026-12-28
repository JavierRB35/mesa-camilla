/**
 * La carrera de cacharros en la tele: todos a la vez y con una sola cámara. Quien se queda fuera de la
 * pantalla pierde el tramo y vuelve en el siguiente. Las reglas están en `motor.ts`.
 */
import '../autobus/autobus.css';
import './carrera.css';
import type { App, Screen } from '../app';
import { play, setVolumes, type Sfx, unlockAudio } from '../core/audio';
import { setVoice, speak, stop } from '../core/voice';
import { qrSvg } from '../remote/qr';
import { ANCHOS, Medidas, Tamano } from '../autobus/medidas';
import { moviles } from '../autobus/moviles';
import type { Envio, Estado, Piloto } from '../autobus/volante';
import { button, fromHtml, h, setText } from '../ui/dom';
import { focusFirst } from '../ui/nav';
import { dibujo } from './dibujos';
import { type Cacharro, Carrera, type Corredor, type Mando, type Novedad, type Trampa } from './motor';
import { a, de, lanza, NOMBRE, type Objeto } from './objetos';
import { CIRCUITOS, type Clave, Pista, TRAMOS } from './pista';
import { fuelle, type Nivel, NIVEL_ES, NIVELES, Rival } from './rivales';
import { TRASTOS } from './trastos';
import { VistaCarrera } from './vista';

/** Sin noticias del móvil durante este tiempo conduce la máquina, y durante este otro se le da por ido. */
const PERDIDO_MS = 700;
const IDO_MS = 6000;
const ANCHO = 'mc.carrera.tamano';
const CUAL = 'mc.carrera.circuito';
const VISTOS = 'mc.carrera.vistos';
const NIVEL = 'mc.carrera.nivel';
const FLECHAS = 'flechas';
/** En la pista hay al menos seis: los que falten los lleva la máquina. */
const CORREN = 6;
const MAX_JUGADORES = TRASTOS.length;
/** Segundos para volver a coger el móvil después de una pausa, y lo que se rueda pasada la meta. */
const SIGUE = 3;
const RUEDAN_MS = 2600;

interface Jugador {
  id: string;
  nombre: string;
  cual: number;
  visto: number;
  envio: Envio | null;
  /** Lo que vibra su móvil: cuántas veces y cuánto la última. */
  g: number;
  d: number;
}

const SUENA: Record<Objeto, Sfx> = { porron: 'water', abanico: 'swish', botijo: 'clonc', banderilla: 'whistle', abuela: 'bell', paella: 'cascade', cartel: 'knock' };
/** La primera letra, aunque antes vaya un «¡». */
const mayus = (s: string) => s.replace(/\p{L}/u, (l) => l.toUpperCase());
const semilla = () => 1 + Math.floor(Math.random() * 1e6);
const enPuntos = (n: number) => (n === 1 ? '1 punto' : `${n} puntos`);
/** Lo que se dice de quien se queda fuera: van saliendo por orden. */
const FUERA_ES = [(n: string) => `¡Adiós, ${n}!`, (n: string) => `${n} se queda en la cuneta.`, (n: string) => `${n} se ha ido a por el pan.`, (n: string) => `¡Que se nos va ${n}!`];

const ECHA_ES = [(x: string, y: string) => `¡${x} manda ${a(y)} al huerto!`, (x: string, y: string) => `${x} echa ${a(y)} de la pista.`, (x: string, y: string) => `¡${y}, a coger espárragos! Cosa ${de(x)}.`, (x: string, y: string) => `${x} le ha enseñado la valla ${a(y)}.`];
const TRAMPA_ES: Record<Trampa, (n: string) => string> = { atajo: (n) => `${n} se cuela por el atajo.`, salida: (n) => `${n} ha salido antes de tiempo.`, cartel: (n) => `${n} ha puesto un desvío falso.` };
const NADIE_ES = ['Nadie ha visto nada.', 'La Guardia Civil estaba almorzando.', 'Por esta vez, cuela.'];

/** Lo más sonado de cada uno, para el final. */
const resumen = (k: Cacharro): string =>
  [k.ganados && (k.ganados === 1 ? 'un tramo' : `${k.ganados} tramos`), k.echados && `ha echado a ${k.echados}`, k.multas && (k.multas === 1 ? 'una multa' : `${k.multas} multas`), !k.ganados && !k.echados && k.caidas && `fuera ${k.caidas === 1 ? 'una vez' : `${k.caidas} veces`}`].filter(Boolean).slice(0, 2).join(', ');

/** El circuito elegido o, si es sorpresa, uno que haga tiempo que no sale. */
function otroCircuito(): Clave {
  const claves = CIRCUITOS.map((c) => c.clave);
  const elegido = localStorage.getItem(CUAL) as Clave;
  if (claves.includes(elegido)) return elegido;
  const vistos = (localStorage.getItem(VISTOS) ?? '').split(',').filter((c): c is Clave => claves.includes(c as Clave));
  let quedan = claves.filter((c) => !vistos.includes(c));
  if (!quedan.length) quedan = claves.filter((c) => c !== vistos[vistos.length - 1]);
  const clave = quedan[Math.floor(Math.random() * quedan.length)];
  localStorage.setItem(VISTOS, [...(vistos.length >= claves.length ? [] : vistos), clave].join());
  return clave;
}

export function carreraScreen(app: App): Screen {
  const canvas = h('canvas');
  const el = h('div', { class: 'autobus carrera', tabindex: '-1' }, canvas);
  const vista = new VistaCarrera(canvas, ANCHOS[0]);
  const tamano = new Tamano(Number(localStorage.getItem(ANCHO)), (a) => vista.tamano(a), (a) => localStorage.setItem(ANCHO, String(a)));
  vista.tamano(tamano.ancho);
  setVoice('relata', false);
  setVolumes({ sfx: true, ambient: false, music: false, clear: false });
  unlockAudio();

  const jugadores = new Map<string, Jugador>();
  let nivel: Nivel = NIVELES.find((n) => n === localStorage.getItem(NIVEL)) ?? 'tertulia';
  let fase: Extract<Estado['f'], 'espera' | 'marcha' | 'pausa' | 'final'> = 'espera';
  let c!: Carrera;
  let rivales = new Map<string, Rival>();
  /** Quién ha tocado para lanzar, y lo último que ha contado cada móvil. */
  const lanzan = new Set<string>();
  const toques = new Map<string, number>();
  /** Quién puede embestir ya. */
  const listos = new Map<string, boolean>();
  const teclas = new Set<string>();
  let medidas = new Medidas();
  let clasificados: Cacharro[] = [];
  let cerrar: (() => void) | null = null;
  let cuenta: ((e: Estado) => void) | null = null;
  let raf = 0;
  let antes = 0;
  let vuelta = 0;
  let frases = 0;
  /** Segundos parados al seguir después de una pausa. */
  let parado = 0;
  let acaba = 0;
  /** Hay algo nuevo que contar a los móviles. */
  let nuevo = false;

  const avisa = () => {
    nuevo = false;
    const k: Record<string, Piloto> = {};
    for (const j of jugadores.values()) {
      if (j.id === FLECHAS) continue;
      if (fase === 'espera') {
        k[j.id] = { c: j.cual, o: '', p: 0, g: j.g, d: j.d };
        continue;
      }
      const x = c.de(j.id);
      if (!x) continue;
      const q = fase === 'final' ? clasificados.indexOf(x) + 1 : 0;
      k[j.id] = { c: x.cual, o: x.objeto ?? (x.abre ? 'abre' : ''), p: x.puntos, g: j.g, d: j.d, ...(x.fuera && { x: true }), ...(x.carga && { r: true }), ...(q && { q }) };
    }
    cuenta?.({ f: fase, v: vuelta, id: '', n: '', p: {}, g: 0, d: 0, o: {}, k });
  };
  const vibra = (id: string, ms: number) => {
    const j = jugadores.get(id);
    if (!j) return;
    j.g++;
    j.d = ms;
    nuevo = true;
  };

  // ---------- Encima de la carrera ----------
  const tira = h('div', { class: 'tira' });
  const fichas = new Map<string, { el: HTMLElement; lleva: HTMLElement; puntos: HTMLElement }>();
  const tramo = h('div', { class: 'tramo' });
  const aviso = h('div', { class: 'grito', hidden: true });
  const numero = h('div', { class: 'cuenta', hidden: true });
  /** Con las flechas no hay móvil donde mirar lo que se lleva. */
  const bolsillo = h('div', { class: 'bolsillo', hidden: true });
  const encima = h('div', { class: 'encima', hidden: true }, tira, tramo, bolsillo, aviso, numero);
  const panel = h('div', { class: 'panel paper' });
  el.append(encima, panel);
  let quita = 0;
  const grita = (texto: string, ms = 1700) => {
    setText(aviso, texto);
    aviso.hidden = false;
    quita = antes + ms;
  };

  // ---------- Paneles ----------
  const lista = h('div', { class: 'quienes' });
  const estado = h('p', { class: 'estado' }, 'Abriendo la página para los móviles…');
  const codigo = h('div', { class: 'qr' }, estado);
  const empezar = button('Empezar', () => corre([...jugadores.values()].filter((j) => j.id !== FLECHAS)));

  const rueda = (texto: () => string, hace: () => void) => {
    const b = button(texto(), () => {
      hace();
      setText(b.querySelector('.btn-label')!, texto());
      b.setAttribute('aria-label', texto());
    }, { cls: 'sec ajuste' });
    return b;
  };
  const ajusteCircuito = () => {
    const claves = ['', ...CIRCUITOS.map((x) => x.clave)];
    return rueda(
      () => `Circuito: ${CIRCUITOS.find((x) => x.clave === localStorage.getItem(CUAL))?.titulo.toLowerCase() ?? 'sorpresa'}`,
      () => {
        localStorage.setItem(CUAL, claves[(claves.indexOf(localStorage.getItem(CUAL) ?? '') + 1) % claves.length]);
        fondo();
      },
    );
  };
  const ajusteNivel = () =>
    rueda(
      () => `Máquinas: ${NIVEL_ES[nivel].toLowerCase()}`,
      () => {
        nivel = NIVELES[(NIVELES.indexOf(nivel) + 1) % NIVELES.length];
        localStorage.setItem(NIVEL, nivel);
      },
    );

  const pintaLista = () => {
    if (fase !== 'espera') return;
    const l = [...jugadores.values()].filter((j) => j.id !== FLECHAS);
    const firma = l.map((j) => `${j.nombre}${j.cual}${j.envio?.e === 'listo'}`).join();
    if (lista.dataset.firma !== firma) {
      lista.dataset.firma = firma;
      lista.replaceChildren(...l.map((j) => h('span', { style: `background:${TRASTOS[j.cual].color};color:${TRASTOS[j.cual].tinta}` }, `${j.nombre}${j.envio?.e === 'listo' ? ' ✓' : ''}`)));
      avisa();
    }
    setText(estado, l.length ? `${l.length === 1 ? 'Un móvil dentro' : `${l.length} móviles dentro`}. ${l.length < MAX_JUGADORES ? 'Pueden entrar más.' : 'Ya no caben más.'}` : 'Esperando a los móviles…');
    if (empezar.disabled !== !l.length) {
      empezar.disabled = !l.length;
      if (l.length) empezar.focus();
      else focusFirst();
    }
  };

  /** Una carrera de máquinas para que se vea algo detrás del panel, con el circuito elegido. */
  function fondo(): void {
    const clave = (CIRCUITOS.find((x) => x.clave === localStorage.getItem(CUAL)) ?? CIRCUITOS[0]).clave;
    prepara(clave, []);
    c.reloj = 0;
    dibujaUno();
  }
  function dibujaUno(): void {
    // Un solo fotograma: en reposo la tele no dibuja nada.
    requestAnimationFrame(() => {
      if (fase !== 'marcha' && el.isConnected) vista.dibuja(c, 0.001);
    });
  }

  function espera(): void {
    fase = 'espera';
    vuelta++;
    jugadores.delete(FLECHAS);
    empezar.disabled = true;
    delete lista.dataset.firma;
    panel.className = 'panel paper sala';
    panel.replaceChildren(
      h('h1', {}, 'La carrera de cacharros'),
      codigo,
      h('p', { class: 'reglas' }, 'Acelera sola. Toca el móvil para lanzar lo que lleves o, sin nada, para empujar. Echar a otro por encima de la valla da un punto, y quien se quede fuera de la pantalla pierde el tramo. Se pueden hacer trampas, si no te pillan.'),
      lista,
      h('div', { class: 'abajo' }, empezar, button('Solo con las flechas', () => conFlechas(), { cls: 'sec' }), ajusteCircuito(), ajusteNivel()),
    );
    fondo();
    ensena();
    pintaLista();
  }
  function conFlechas(): void {
    jugadores.set(FLECHAS, { id: FLECHAS, nombre: 'Tú', cual: libre(), visto: 0, envio: null, g: 0, d: 0 });
    corre([jugadores.get(FLECHAS)!]);
  }
  /** El primer cacharro que no lleva nadie. */
  function libre(): number {
    const usados = new Set([...jugadores.values()].map((j) => j.cual));
    return TRASTOS.findIndex((_, k) => !usados.has(k));
  }

  function prepara(clave: Clave, humanos: readonly Jugador[]): void {
    const cs: Corredor[] = humanos.map((j) => ({ id: j.id, nombre: j.nombre, cual: j.cual, maquina: false }));
    const usados = new Set(cs.map((x) => x.cual));
    const quedan = TRASTOS.map((_, k) => k).filter((k) => !usados.has(k));
    while (cs.length < CORREN) {
      const [cual] = quedan.splice(Math.floor(Math.random() * quedan.length), 1);
      cs.push({ id: `m${cual}`, nombre: TRASTOS[cual].nombre, cual, maquina: true, fuelle: fuelle(nivel, cs.length) });
    }
    const n = semilla();
    c = new Carrera(new Pista(clave, n), cs);
    // También hay uno por cada persona: si su móvil se pierde, sigue la máquina.
    rivales = new Map(cs.map((x, j) => [x.id, new Rival(x.id, x.maquina ? nivel : 'paseo', n + j)]));
    vista.nueva(c);
  }

  function corre(quienes: readonly Jugador[]): void {
    if (!quienes.length) return;
    prepara(otroCircuito(), quienes);
    vuelta++;
    medidas = new Medidas();
    tamano.empieza();
    lanzan.clear();
    acaba = 0;
    parado = 0;
    fichas.clear();
    for (const k of c.cacharros) {
      const lleva = h('i');
      const puntos = h('b', {}, '0');
      const ficha = h('div', { class: 'ficha', style: `background:${TRASTOS[k.cual].color};color:${TRASTOS[k.cual].tinta}` }, lleva, h('span', {}, k.maquina ? TRASTOS[k.cual].corto : k.nombre), puntos);
      if (k.maquina) ficha.dataset.maquina = '';
      fichas.set(k.id, { el: ficha, lleva, puntos });
    }
    ordena();
    aviso.hidden = true;
    marcha();
  }
  function marcha(): void {
    fase = 'marcha';
    antes = 0;
    teclas.clear();
    panel.hidden = true;
    encima.hidden = false;
    bolsillo.hidden = !jugadores.has(FLECHAS);
    el.focus({ preventScroll: true });
    avisa();
    raf = requestAnimationFrame(cuadro);
  }

  function pausa(): void {
    if (fase !== 'marcha' || acaba) return;
    fase = 'pausa';
    cancelAnimationFrame(raf);
    medidas.corta();
    tamano.corta();
    void stop();
    panel.className = 'panel paper corto';
    panel.replaceChildren(
      h('h1', {}, 'En pausa'),
      h('p', { class: 'reglas' }, `${mayus(c.pista.circuito.titulo)}, tramo ${Math.min(TRAMOS, c.tramo + 1)} de ${TRAMOS}.`),
      medido(),
      h('div', { class: 'abajo' }, button('Seguir', () => sigue()), button('Acabar la carrera', () => espera(), { cls: 'sec' })),
    );
    ensena();
  }
  function sigue(): void {
    if (fase !== 'pausa') return;
    parado = c.reloj > 0 ? SIGUE : 0;
    marcha();
  }

  const medido = () => {
    const r = medidas.resumen();
    return r.fps ? h('p', { class: 'medido' }, `${r.fps} fps · ${String(r.lentos).replace('.', ',')} % lentos · peor ${r.peor} ms · ${tamano.pasos.join(' › ')} × ${canvas.height}${r.envios ? ` · móvil ${r.retraso} ms (${r.retrasoMalo})` : ''}`) : '';
  };

  function final(): void {
    fase = 'final';
    cancelAnimationFrame(raf);
    medidas.corta();
    tamano.corta();
    // Un OK de más al cruzar la meta no empieza otra carrera.
    // Vale desde que pasan tres segundos, y uno más desde el último que se haya colado.
    let desde = performance.now() + 3000;
    const sin = (hace: () => void) => () => {
      if (performance.now() > desde) return hace();
      desde = Math.max(desde, performance.now() + 1000);
    };
    const [g] = clasificados;
    const titulo = g.id === FLECHAS ? '¡Has ganado!' : `Gana ${g.nombre}`;
    const otra = () => {
      const corrian = [...jugadores.values()].filter((j) => (j.id === FLECHAS ? c.de(FLECHAS) : performance.now() - j.visto < IDO_MS));
      if (corrian.length) corre(corrian);
      else espera();
    };
    panel.className = 'panel paper final';
    panel.replaceChildren(
      h('h1', {}, titulo),
      h('ol', { class: 'puestos' }, ...clasificados.map((k) => h('li', { ...(!k.maquina && { class: 'persona' }) }, h('i', { style: `background:${TRASTOS[k.cual].color}` }), h('span', {}, mayus(k.nombre)), h('small', {}, resumen(k)), h('b', {}, String(k.puntos))))),
      medido(),
      h('div', { class: 'abajo' }, button('Otra carrera', sin(otra)), button('Cambiar jugadores', sin(espera), { cls: 'sec' })),
    );
    ensena();
    play(g.maquina ? 'nope' : 'applause');
    speak(g.id === FLECHAS ? 'Has ganado.' : `Gana ${g.nombre}, con ${enPuntos(g.puntos)}.`, 'fuerte');
  }

  function ensena(): void {
    encima.hidden = true;
    panel.hidden = false;
    dibujaUno();
    avisa();
    setTimeout(focusFirst, 30);
  }

  // ---------- En marcha ----------
  function mandos(dt: number): Map<string, Mando> {
    const t = performance.now();
    return new Map(
      c.cacharros.map((k) => {
        const j = jugadores.get(k.id);
        if (j?.id === FLECHAS) return [k.id, { giro: ((teclas.has('ArrowRight') ? 1 : 0) - (teclas.has('ArrowLeft') ? 1 : 0)) * 0.85, lanza: lanzan.delete(k.id) }];
        if (j?.envio?.e === 'marcha' && t - j.visto < PERDIDO_MS) return [k.id, { giro: j.envio.g, lanza: lanzan.delete(k.id) }];
        return [k.id, rivales.get(k.id)!.piensa(c, dt)];
      }),
    );
  }

  function cuadro(t: number): void {
    if (fase !== 'marcha') return;
    raf = requestAnimationFrame(cuadro);
    const ms = antes ? t - antes : 16.7;
    if (antes) {
      medidas.cuadro(ms);
      tamano.cuadro(ms);
    }
    antes = t;
    const dt = Math.min(0.05, ms / 1000);
    if (parado > 0) parado = Math.max(0, parado - dt);
    else {
      // A pasos cortos: con un fotograma largo, dos cacharros se atravesarían.
      const pasos = Math.ceil(dt / 0.02);
      for (let p = 0; p < pasos; p++) c.avanza(dt / pasos, mandos(dt / pasos));
    }
    for (const x of c.novedades()) pasa(x, t);
    vista.dibuja(c, dt);
    cuentaAtras();
    if (quita && t > quita) {
      quita = 0;
      aviso.hidden = true;
    }
    for (const j of jugadores.values()) {
      const listo = !c.de(j.id)?.carga;
      if (listos.get(j.id) === listo) continue;
      listos.set(j.id, listo);
      nuevo = true;
    }
    if (nuevo) {
      lleva();
      avisa();
    }
    if (acaba && t > acaba) final();
  }

  let dicho = '';
  function cuentaAtras(): void {
    const falta = parado || -c.reloj;
    const texto = falta > 0 ? String(Math.ceil(falta)) : c.reloj < 0.7 ? '¡Ya!' : '';
    if (texto === dicho) return;
    dicho = texto;
    numero.hidden = !texto;
    if (!texto) return;
    setText(numero, texto);
    play(texto === '¡Ya!' ? 'horn' : 'toc');
  }

  const persona = (id?: string) => (id === undefined ? undefined : jugadores.get(id));
  const llamado = (id: string) => c.de(id)!.nombre;
  function pasa(x: Novedad, t: number): void {
    if (x.que === 'fin') {
      clasificados = c.clasificacion();
      acaba = t + RUEDAN_MS;
      return;
    }
    nuevo = true;
    if (x.que === 'tramo') return cierra(x);
    const j = persona(x.quien);
    if (x.que === 'cesta' && j) play('bell');
    if (x.que === 'lanza') {
      // El desvío falso se cuenta con las trampas.
      if (x.con === 'cartel') return;
      // Lo que hacen las máquinas entre ellas no se cuenta, salvo lo que cambia la carrera a todos.
      if (!j && x.con !== 'abuela' && x.con !== 'paella') return;
      play(SUENA[x.con]);
      // Quien juega solo ya sabe que ha sido él.
      if (x.quien !== FLECHAS) grita(mayus(lanza(x.con, llamado(x.quien))));
    }
    if (x.que === 'fuera') {
      if (!j) return;
      const dice = j.id === FLECHAS ? '¡Te has quedado atrás!' : FUERA_ES[frases++ % FUERA_ES.length](j.nombre);
      grita(dice, 2000);
      play('nope');
      vibra(j.id, 450);
      speak(dice, 'jugada');
    }
    if (x.que === 'golpe') {
      const de = persona(x.de);
      if (!j && !de) return;
      play(x.con === 'charco' ? 'slide' : x.con === 'abanico' ? 'zas' : x.con === 'botijo' ? 'glass' : 'slam');
      if (!j) return;
      vista.golpe(x.con === 'abanico' ? 0.3 : 0.6);
      vibra(j.id, x.con === 'abanico' ? 120 : 280);
    }
    if (x.que === 'toque') {
      const lados = [j, persona(x.de)].filter((y) => !!y);
      const [k, g] = [c.de(x.quien)!, Math.min(1, x.fuerza / 14)];
      if (g > 0.35) vista.choque(k.s, (k.x + c.de(x.de)!.x) / 2, g);
      if (!lados.length) return;
      play(g > 0.6 ? 'slam' : 'thud');
      if (g > 0.6) vista.golpe(0.45);
      for (const y of lados) vibra(y.id, 50 + 130 * g);
    }
    if (x.que === 'embiste' && j) play('swish');
    if (x.que === 'roba' && (j || persona(x.de))) grita(`${mayus(llamado(x.quien))} le quita ${NOMBRE[x.con].toLowerCase()} ${a(llamado(x.de))}.`);
    if (x.que === 'echa') {
      const otro = persona(x.de);
      vista.choque(c.vuelos[c.vuelos.length - 1]?.s ?? c.foco, c.vuelos[c.vuelos.length - 1]?.x ?? 0, 1);
      if (!j && !otro) return;
      const dice = j?.id === FLECHAS ? `¡${mayus(llamado(x.de))} te ha echado de la pista!` : otro?.id === FLECHAS ? `¡Has echado ${a(llamado(x.quien))}! Un punto.` : mayus(ECHA_ES[frases++ % ECHA_ES.length](llamado(x.de), llamado(x.quien)));
      grita(dice, 2400);
      play('slam');
      vista.golpe(1);
      if (j) vibra(j.id, 500);
      if (otro) vibra(otro.id, 90);
      speak(dice, 'jugada');
    }
    if (x.que === 'trampa') {
      // Las trampas de las máquinas se ven, pero no se cuentan: demasiados avisos.
      if (!j) return;
      grita(j.id === FLECHAS ? (x.pillado ? 'Trampa…' : `Trampa. ${NADIE_ES[frases++ % NADIE_ES.length]}`) : TRAMPA_ES[x.cual](j.nombre) + (x.pillado ? '' : `\n${NADIE_ES[frases++ % NADIE_ES.length]}`), 2000);
      play(x.pillado ? 'whistle' : 'xylo');
    }
    if (x.que === 'multa') {
      if (!j) return;
      const dice = j.id === FLECHAS ? '¡Alto a la Guardia Civil!' : `¡Multa para ${j.nombre}!`;
      grita(`${dice}${x.quita ? '\nUn punto menos.' : ''}`, 2400);
      play('whistle');
      vibra(j.id, 350);
      speak(`${dice}${x.quita ? ' Un punto menos.' : ''}`, 'jugada');
    }
  }
  function cierra(x: Extract<Novedad, { que: 'tramo' }>): void {
    ordena();
    const [g] = x.orden;
    const ultimo = x.n === TRAMOS - 1;
    const nombre = g === FLECHAS ? 'ti' : llamado(g);
    play('crown');
    grita(`${ultimo ? 'La meta es' : `Tramo ${x.n + 1}`} para ${nombre}${x.n === TRAMOS - 2 ? '\nEl siguiente vale doble' : ''}`, 2600);
    if (!ultimo) speak(x.n === TRAMOS - 2 ? `Tramo para ${nombre}. El último vale doble.` : `Tramo para ${nombre}.`, 'jugada');
  }

  /** La tira de arriba, por puntos: solo cambia al acabar un tramo, para no perderse buscando. */
  function ordena(): void {
    tira.replaceChildren(...c.clasificacion().map((k) => fichas.get(k.id)!.el));
    tira.style.gridTemplateColumns = `repeat(${c.cacharros.length}, minmax(0, 1fr))`;
    setText(tramo, `Tramo ${Math.min(TRAMOS, c.tramo + 1)} de ${TRAMOS}`);
    lleva();
  }
  function lleva(): void {
    for (const k of c.cacharros) {
      const f = fichas.get(k.id);
      if (!f) continue;
      setText(f.puntos, String(k.puntos));
      f.el.classList.toggle('fuera', k.fuera);
      const que = k.fuera ? '' : (k.objeto ?? (k.abre ? 'cesta' : ''));
      if (k.id === FLECHAS) enBolsillo(k);
      if (f.lleva.dataset.que === que) continue;
      f.lleva.dataset.que = que;
      f.lleva.innerHTML = que ? dibujo(que) : '';
    }
  }

  function enBolsillo(k: Cacharro): void {
    const texto = k.fuera ? 'Vuelves en el\npróximo tramo' : k.objeto ? `${NOMBRE[k.objeto]}\nOK para lanzar` : k.abre ? 'A ver qué hay…' : k.carga ? 'Coges aire…' : 'Empujón\nOK para embestir';
    if (bolsillo.dataset.dice === texto) return;
    bolsillo.dataset.dice = texto;
    bolsillo.replaceChildren(fromHtml(dibujo(k.objeto ?? (k.abre ? 'cesta' : 'empujon'))), h('span', {}, texto));
  }

  // ---------- Lo que llega de los móviles ----------
  function recibe(e: Envio, puente: number): void {
    let j = jugadores.get(e.i);
    if (!j) {
      // Se entra en cualquier momento, pero se corre desde la carrera siguiente.
      if (!e.q || jugadores.size >= MAX_JUGADORES) return;
      j = { id: e.i, nombre: distinto(e.q), cual: libre(), visto: 0, envio: null, g: 0, d: 0 };
      // La máquina puede ir ya en ese cacharro: el número de cada uno solo manda en su carrera.
      jugadores.set(e.i, j);
      nuevo = true;
    }
    if (j.envio && e.n <= j.envio.n) return;
    const era = j.envio?.e;
    j.envio = e;
    j.visto = performance.now();
    if (e.l !== undefined) {
      const ya = toques.get(j.id);
      if (ya !== undefined && e.l > ya && fase === 'marcha') lanzan.add(j.id);
      toques.set(j.id, e.l);
    }
    if (fase === 'espera' && era !== e.e) pintaLista();
    if (fase === 'marcha' && e.e === 'marcha') medidas.llega(j.visto, e.r, puente);
  }
  function distinto(n: string): string {
    const usados = new Set([...jugadores.values()].map((j) => j.nombre.toLowerCase()));
    let r = n;
    for (let k = 2; usados.has(r.toLowerCase()); k++) r = `${n} ${k}`;
    return r;
  }
  const poda = setInterval(() => {
    if (fase !== 'espera') return;
    for (const j of jugadores.values()) if (performance.now() - j.visto > IDO_MS) jugadores.delete(j.id);
    pintaLista();
  }, 1500);

  const tecla = (e: KeyboardEvent) => {
    if (fase !== 'marcha' || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'keyup') return void teclas.delete(e.key);
    teclas.add(e.key);
    if (!e.repeat && (e.key === 'Enter' || e.key === 'ArrowUp') && jugadores.has(FLECHAS)) lanzan.add(FLECHAS);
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
      else if (fase === 'pausa') sigue();
      else if (fase === 'espera') app.goHome();
      else espera();
    },
    destroy: () => {
      fase = 'espera';
      cancelAnimationFrame(raf);
      clearInterval(poda);
      cerrar?.();
      void stop();
      vista.destruir();
    },
  };
}
