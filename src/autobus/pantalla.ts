/**
 * Prueba: conducir un autobús en la tele con el móvil. Sin reglas ni puntos. Al parar enseña lo que ha
 * medido: fluidez de la tele y retraso del volante.
 */
import './autobus.css';
import { App as CapApp } from '@capacitor/app';
import type { App, Screen } from '../app';
import { qrSvg } from '../remote/qr';
import { button, fromHtml, h, setText } from '../ui/dom';
import { focusFirst } from '../ui/nav';
import { Carretera, PASO } from './carretera';
import { VOLANTE } from './dibujo';
import { enCampo, nuevoAutobus, paso } from './fisica';
import { Medidas } from './medidas';
import { letrero, tramo, TOPES } from './ruta';
import { Trafico } from './trafico';
import { Vista } from './vista';
import { abrirVolante, type Envio } from './volante';

/** Sin noticias del móvil durante este tiempo, el autobús frena solo. */
const PERDIDO_MS = 700;
/** Anchos de dibujo: si la tele no llega a tiempo, baja al siguiente. */
const ANCHOS = [1920, 1600, 1280, 960];
const LENTO_MS = 18.5;

export function autobusScreen(app: App): Screen {
  const canvas = h('canvas');
  const el = h('div', { class: 'autobus', tabindex: '-1' }, canvas);
  const vista = new Vista(canvas, ANCHOS[0]);

  let carretera = new Carretera();
  let bus = nuevoAutobus();
  let medidas = new Medidas();
  let trafico = new Trafico();
  let cerrar: (() => void) | null = null;
  let rodando = false;
  let raf = 0;
  let antes = 0;
  let calma = 0;

  /** Quién conduce: un móvil (con su mando y cuándo llegó) o las flechas. */
  let conMando = false;
  let movil: Envio | null = null;
  let visto = 0;
  /** Vez de conducir (móvil y número) que se paró desde la tele: no vuelve a arrancar sola. */
  let parada = '';
  const teclas = new Set<string>();

  // ---------- Encima de la carretera ----------
  const volante = fromHtml<SVGElement>(VOLANTE);
  const kmh = h('span', { class: 'kmh' }, '0');
  const aguja = h('i');
  const pedal = h('div', { class: 'pedal' });
  const cuadro = h('div', { class: 'cuadro', hidden: true }, volante, h('div', { class: 'barra' }, aguja), h('div', {}, kmh, h('small', {}, ' km/h'), pedal));
  const datos = h('div', { class: 'datos', hidden: true });
  const aviso = h('div', { class: 'aviso', hidden: true });
  const panel = h('div', { class: 'panel paper' });
  const cartel = h('div', { class: 'cartel', 'data-fuera': '' });
  el.append(cuadro, datos, aviso, cartel, panel);
  let visitado = -1;
  let quita = 0;

  const estado = h('p', { class: 'estado' }, 'Abriendo la página para el móvil…');
  const codigo = h('div', { class: 'qr' });

  let enPausa = false;
  const espera = () => {
    enPausa = false;
    panel.replaceChildren(
      h('h1', {}, 'Prueba del autobús'),
      codigo,
      h(
        'ol',
        {},
        h('li', {}, 'Escanea el código con el móvil.'),
        h('li', {}, 'Elige conducir inclinándolo o con los dedos en su pantalla.'),
        h('li', {}, 'Si sale un aviso de seguridad, el móvil te explica qué tocar.'),
      ),
      estado,
      h('div', { class: 'abajo' }, button('Conducir con las flechas', () => arranca(true), { cls: 'sec' })),
    );
    panel.hidden = false;
    dibujaQuieto();
  };

  const fila = (a: string, b: string) => [h('dt', {}, a), h('dd', {}, b)];
  const pausa = () => {
    enPausa = true;
    const r = medidas.resumen();
    panel.replaceChildren(
      h('h1', {}, 'Parada'),
      h(
        'dl',
        {},
        ...fila('Fotogramas por segundo', String(r.fps)),
        ...fila('Fotogramas lentos', `${String(r.lentos).replace('.', ',')} %`),
        ...fila('El peor tirón', `${r.peor} ms`),
        ...fila('Dibujo', `${vista.ancho} × ${canvas.height}`),
        ...(conMando || !movil
          ? []
          : [
              ...fila('Conduces', movil.m === 'inclina' ? 'inclinando' : 'con los dedos'),
              ...fila('Retraso del móvil', `${r.retraso} ms`),
              ...fila('En los peores momentos', `${r.retrasoMalo} ms`),
              ...fila('Envíos por segundo', String(r.envios)),
              ...fila('Parones de la red', String(r.parones)),
            ]),
      ),
      h(
        'div',
        { class: 'abajo' },
        button('Seguir', () => arranca(conMando)),
        button('Desde el principio', () => {
          nueva();
          espera();
          focusFirst();
        }, { cls: 'sec' }),
      ),
    );
    panel.hidden = false;
    dibujaQuieto();
    setTimeout(focusFirst, 30);
  };

  function nueva(): void {
    carretera = new Carretera();
    bus = nuevoAutobus();
    medidas = new Medidas();
    trafico = new Trafico();
    visitado = -1;
    movil = null;
    setText(estado, 'Esperando al móvil…');
  }

  function dibujaQuieto(): void {
    // Un solo fotograma: en reposo la tele no dibuja nada.
    requestAnimationFrame(() => {
      if (!rodando) vista.dibuja(carretera, bus, 0.001, trafico.cosas);
    });
  }

  // ---------- En marcha ----------
  function arranca(mando: boolean): void {
    if (rodando) return;
    conMando = mando;
    parada = '';
    rodando = true;
    antes = 0;
    calma = 0;
    teclas.clear();
    panel.hidden = true;
    cuadro.hidden = datos.hidden = false;
    el.focus({ preventScroll: true });
    raf = requestAnimationFrame(cuadroNuevo);
  }

  function para(desdeTele: boolean): void {
    if (!rodando) return;
    rodando = false;
    cancelAnimationFrame(raf);
    if (desdeTele && movil) parada = `${movil.i}/${movil.c}`;
    medidas.corta();
    cuadro.hidden = datos.hidden = aviso.hidden = true;
    cartel.dataset.fuera = '';
    pausa();
  }

  let rotulos = 0;
  let ritmo = 0;
  function cuadroNuevo(t: number): void {
    if (!rodando) return;
    raf = requestAnimationFrame(cuadroNuevo);
    const ms = antes ? t - antes : 16.7;
    if (antes) medidas.cuadro(ms);
    antes = t;
    const dt = Math.min(0.05, ms / 1000);

    const perdido = !conMando && performance.now() - visto > PERDIDO_MS;
    const eje = (a: string, b: string) => (teclas.has(a) ? 1 : 0) - (teclas.has(b) ? 1 : 0);
    const mando = conMando ? { giro: eje('ArrowRight', 'ArrowLeft'), pedal: eje('ArrowUp', 'ArrowDown') } : perdido || !movil ? { giro: 0, pedal: 0 } : { giro: movil.g, pedal: movil.a };
    const t0 = tramo(Math.floor(bus.s / PASO));
    const v = trafico.avanza(bus, dt);
    paso(bus, mando, carretera.en(bus.s).k, dt, perdido, { tope: TOPES[t0.zona], v });
    carretera.olvida(bus.s - 60);
    vista.dibuja(carretera, bus, dt, trafico.cosas);
    volante.style.transform = `rotate(${(bus.giro * 100).toFixed(1)}deg)`;
    // La barra sube en verde al acelerar y baja en rojo al frenar.
    aguja.style.transform = `scaleY(${(-mando.pedal).toFixed(2)})`;
    const pisa = mando.pedal > 0.05 ? 'gas' : mando.pedal < -0.05 ? 'freno' : '';
    if (cuadro.dataset.pisa !== pisa) {
      cuadro.dataset.pisa = pisa;
      setText(pedal, pisa === 'gas' ? 'Acelera' : pisa ? 'Frena' : 'De paseo');
    }

    // Si no llega, menos puntos. Se mira cada dos segundos, con el arranque ya pasado.
    calma += ms;
    if (calma > 2500) {
      calma = 500;
      const k = ANCHOS.indexOf(vista.ancho);
      if (medidas.media(100) > LENTO_MS && k < ANCHOS.length - 1) vista.tamano(ANCHOS[k + 1]);
    }
    if (t - ritmo > 100) {
      ritmo = t;
      setText(kmh, String(Math.round(bus.v * 3.6)));
    }
    if (t - rotulos > 250) {
      rotulos = t;
      const r = medidas.media(60);
      setText(datos, `${r ? Math.round(1000 / r) : '–'} fps · ${vista.ancho}${conMando || !movil?.r ? '' : ` · móvil ${Math.round(movil.r / 2)} ms`}`);
      if (t0.n !== visitado) {
        visitado = t0.n;
        const nombre = letrero(t0);
        if (nombre) {
          setText(cartel, nombre);
          delete cartel.dataset.fuera;
          quita = t + 3500;
        }
      }
      if (quita && t > quita) {
        quita = 0;
        cartel.dataset.fuera = '';
      }
      const orilla = t0.zona === 'pueblo' ? '¡Por la acera no!' : t0.zona === 'tunel' ? '¡Que rozas la pared!' : '¡Por el campo no, que se marean!';
      const texto = perdido
        ? 'No me llega nada del móvil'
        : trafico.roce
          ? '¡Uy! ¡Por los pelos!'
          : enCampo(bus)
            ? orilla
            : trafico.delante === 'vaca'
              ? 'Espera, que cruzan las vacas'
              : trafico.delante && bus.v < 8
                ? 'Va un tractor delante. Paciencia… o adelanta'
                : '';
      if (texto) setText(aviso, texto);
      aviso.hidden = !texto;
    }
  }

  function recibe(e: Envio, puente: number): void {
    // Los que llegan tarde o de otro móvil mientras uno conduce no cuentan.
    if (movil && e.i === movil.i && e.n <= movil.n) return;
    if (movil && e.i !== movil.i && rodando && !conMando && performance.now() - visto < 3000) return;
    if (!movil) setText(estado, 'Móvil conectado. Elige en él cómo quieres conducir.');
    movil = e;
    visto = performance.now();
    if (e.e === 'marcha') {
      if (!rodando && parada !== `${e.i}/${e.c}`) arranca(false);
      if (rodando && !conMando) medidas.llega(visto, e.r, puente);
    } else if (rodando && !conMando) para(false);
  }

  const tecla = (e: KeyboardEvent) => {
    if (!rodando) return;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'keydown') teclas.add(e.key);
    else teclas.delete(e.key);
  };
  el.addEventListener('keydown', tecla);
  el.addEventListener('keyup', tecla);

  espera();
  abrirVolante(recibe).then(
    (r) => {
      if (!el.isConnected) return r.cerrar();
      cerrar = r.cerrar;
      codigo.replaceChildren(fromHtml(qrSvg(r.url, 330)), h('div', {}, h('p', {}, 'O escribe en su navegador:'), h('p', { class: 'dir' }, r.url.replace(/^http:\/\/|\/$/g, ''))));
      setText(estado, 'Esperando al móvil…');
    },
    (e: Error) => setText(estado, e.message),
  );

  return {
    el,
    partidaActiva: true,
    back: () => {
      if (rodando) para(true);
      else if (enPausa) {
        nueva();
        espera();
        focusFirst();
      } else void CapApp.exitApp().catch(() => undefined);
    },
    destroy: () => {
      rodando = false;
      cancelAnimationFrame(raf);
      cerrar?.();
      vista.destruir();
    },
  };
}
