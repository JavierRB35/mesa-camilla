/**
 * La aventura en la tele: una pantalla entera con el sitio donde se está, los personajes y su globo, y la mesa
 * de la prueba. Se lleva con las flechas, con el ratón o desde el móvil de quien tiene el mando; los demás
 * móviles enseñan su parte de los datos y el cuaderno.
 */
import './aventura.css';
import type { App } from '../../app';
import type { Seat } from '../../core/players';
import type { SavedTable } from '../../core/save';
import { speak, stop } from '../../core/voice';
import { getHub, type RemoteGame } from '../../remote/hub';
import { PhoneTable } from '../../remote/phones';
import type { AventuraPhoneView, Command, CommandReply } from '../../remote/protocol';
import { fromHtml, h, morph } from '../../ui/dom';
import { confetti, stars } from '../../ui/fx';
import { focusFirst, show } from '../../ui/nav';
import { GameView, pausedMsg, type GameDef } from '../base';
import type { PanelButton, Summary, TableConfig } from '../types';
import { capas, hayDibujo, img, persona } from './arte';
import { CAPITULOS } from './capitulos';
import { cerezas, NOMBRE } from './caras';
import { PAGINAS } from './cuaderno';
import { signo, TODAS } from './letras';
import { MECANICAS } from './mecanicas';
import {
  atras, BASTAN, capitulo, CEREZAS, crea, desdeCero, ensena, final, GARBANZOS, LETANIA, lineas, llega, paso, pista, prueba, reparte, sigue, TITULO_FINAL, toca, type AState,
} from './rules';
import type { Conduce, Linea, Prueba, Quien, Ver } from './tipos';

const VER: Ver = { img, capas };
const FLECHA: Record<string, string> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
/** Un OK de más al cambiar de pantalla no se salta lo que acaba de salir. */
const CALMA = { pagina: 700, linea: 280, rebote: 450, toque: 300, otro: 1400 };
/** Lo que sí se toca varias veces seguidas: las flechas del lápiz, las ruedas y las casillas del plano. */
const SEGUIDO = (p: Prueba | null, a: string): boolean => p?.mec === 'espejo' || p?.mec === 'flota' || a.startsWith('r:');
const CEREZA = `<svg viewBox="-28 -28 60 56" aria-hidden="true">${cerezas(0, 0, 1)}</svg>`;
/** Lo que se enseña como una foto, con su borde blanco. */
const ES_FOTO = new Set(['grupo']);
/** Quien no se ve no tiene dibujo. */
const seVe = (q: Quien): boolean => q !== 'nadie' && q !== 'amparo';
const retrato = (l: Linea) => persona(l.q, l.g ?? (l.x.includes('¡') ? 'sorprendido' : undefined));
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Pruebas en las que hace falta el alfabeto. */
const usaSignos = (p: Prueba): boolean => ['sopa', 'arena'].includes(p.mec) || !!(p.d as { signos?: true }).signos;

class AventuraView extends GameView<AState> implements RemoteGame {
  phones: PhoneTable | null = null;
  fondo = h('div', { class: 'av-fondo' });
  velo = h('div', { class: 'av-velo' });
  figs = h('div', { class: 'av-figs' });
  capa = h('div', { class: 'av-capa' });
  /** Lo último que ha pasado en la prueba. */
  eco = { x: '', mal: false };
  /** Qué fondo y qué pantalla hay puestos. */
  puesto = '';
  pagina = '';
  dicho = '';
  /** Al abrir la mesa, o al volver de un tramo, un OK que venga de antes no pasa la primera línea. */
  desde = performance.now() + CALMA.pagina;
  /** Lo último que se ha tocado en la prueba, y quién pasó la última línea desde su móvil. */
  ya = { a: '', t: 0 };
  pasa = { asiento: -1, t: 0 };
  /** Las imágenes de lo que viene, ya abiertas, y cuándo se preparan. */
  listas: HTMLImageElement[] = [];
  luego = 0;
  flowing = false;
  mostrando = false;

  constructor(app: App, table: SavedTable) {
    super(app, table, 'aventura', 1920);
    this.el.classList.add('aventura');
    this.panel.style.display = 'none';
    this.board.style.cssText = 'left:0;top:0;width:1920px;height:1080px';
    this.board.append(this.fondo, this.velo, this.figs, this.capa);
    this.capa.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
      if (b && !b.hasAttribute('disabled')) this.toca(b.dataset.a!);
    });
    this.capa.addEventListener('keydown', (e) => {
      if (!(e.target as HTMLElement).closest('[data-own-keys]')) return;
      const f = FLECHA[e.key];
      if (!f && e.key !== 'Enter') return;
      e.preventDefault();
      e.stopPropagation();
      if (f) this.toca(f);
      else this.capa.querySelector<HTMLElement>('.av-lado button')?.focus();
    });
    if (this.cfg.variants.movil === 'si') this.phones = new PhoneTable(this);
    this.render();
  }

  get s(): AState {
    return this.state;
  }
  live(): boolean {
    return this.alive;
  }
  phonesChanged(): void {
    if (this.alive) this.phones?.hub.publish();
  }
  commit(s: AState): void {
    super.commit(s);
    this.phones?.hub.publish();
  }
  cancelSelection(): boolean {
    return false;
  }
  destroy(): void {
    super.destroy();
    clearTimeout(this.luego);
    this.phones?.destroy();
  }
  swapSeat(i: number, seat: Seat): void {
    this.phones?.swapSeat(i, seat);
    super.swapSeat(i, seat);
  }
  pauseExtras(): PanelButton[] {
    return [{ label: 'Abrir el cuaderno', key: 'cuaderno', onClick: () => this.cuaderno() }];
  }
  pause(): void {
    void stop();
    if (this.phones) this.phones.pause(this.pauseExtras(), () => this.resume());
    else super.pause();
  }
  resume(): void {
    if (!this.phones) return this.render();
    if (this.flowing) return;
    this.flowing = true;
    void this.phones.ensure().then((ok) => {
      this.flowing = false;
      if (!this.alive) return;
      if (ok) this.render();
      else this.pause();
    });
  }

  // ---------- Marcha ----------

  /** Quienes tienen un móvil en marcha, sin contar a quien lleva el mando. */
  oyentes(): number[] {
    if (!this.phones) return [];
    return this.phones.humans().filter((i) => i !== this.s.lleva && this.phones!.hub.isOnline(i));
  }
  /** Los datos van a los móviles: la tele solo los enseña si se piden, o si no hay quien los lea. */
  repartidos(): boolean {
    return !this.s.aqui && this.oyentes().length > 0;
  }
  adelante(): void {
    const ahora = performance.now();
    if (ahora < this.desde) return;
    const s = this.conMovil(sigue(this.s));
    this.desde = ahora + (s.fase !== this.s.fase || s.paso !== this.s.paso ? CALMA.pagina : CALMA.linea);
    this.eco = { x: '', mal: false };
    this.sfx(s.fase === 'cap' || s.fase === 'juega' ? 'paper' : 'click');
    this.commit(s);
    this.render();
  }
  /** El mando no le toca a quien se ha quedado sin móvil: pasa al siguiente que lo tenga. */
  conMovil(s: AState): AState {
    const hub = this.phones?.hub;
    if (!hub || s.lleva === this.s.lleva) return s;
    const n = this.cfg.seats.length;
    const lleva = this.cfg.seats.map((_, i) => (s.lleva + i) % n).find((i) => hub.isOnline(i));
    return lleva === undefined ? s : { ...s, lleva };
  }
  toca(a: string): void {
    if (this.mostrando) return;
    if (a[0] === '!') return this.orden(a.slice(1));
    if (this.s.fase !== 'juega' && this.s.fase !== 'secreto') return;
    // Un doble OK no contesta también a la pregunta siguiente, ni cuenta dos veces el mismo fallo.
    const ahora = performance.now();
    const rebota = ahora - this.ya.t < (this.ya.a === a ? CALMA.rebote : CALMA.toque) && !SEGUIDO(prueba(this.s), a);
    if (ahora < this.desde || rebota) return;
    this.ya = { a, t: ahora };
    this.efecto(toca(this.s, a));
  }
  efecto(r: ReturnType<typeof toca>): void {
    const sonido = r.mal ? 'nope' : r.son;
    if (sonido) this.sfx(sonido);
    this.eco = { x: r.mal ?? r.dice ?? (r.s === this.s ? this.eco.x : ''), mal: !!r.mal };
    if (r.mal) speak(r.mal, 'jugada');
    if (r.hecha) {
      this.desde = performance.now() + 1100;
      this.sfx('applause');
      stars(720, 460, true);
    }
    this.commit(r.s);
    this.render();
  }
  orden(o: string): void {
    if (o === 'sigue') this.adelante();
    else if (o === 'atras') {
      this.commit(atras(this.s));
      this.render();
    } else if (o === 'menu') this.pause();
    else if (o === 'cuaderno') void this.cuaderno();
    else if (o === 'pista') void this.pista();
    else if (o === 'ensena') void this.ensena();
    else if (o === 'aqui') {
      this.commit({ ...this.s, aqui: !this.s.aqui });
      this.render();
    } else if (o === 'sale') {
      this.app.saveTable(this.table);
      this.app.goHome();
    } else if (o === 'conduce') void this.conduce();
    else if (o === 'salta') {
      if (performance.now() < this.desde) return;
      this.desde = performance.now() + CALMA.pagina;
      this.commit(llega(this.s, null));
      this.render();
    }
  }

  async pista(): Promise<void> {
    const p = prueba(this.s);
    if (!p) return;
    if (this.s.pistas < 3) {
      const antes = p.pistas.slice(0, this.s.pistas).map((x, i) => `${i + 1}. ${x}`);
      const ok = await this.app.confirm(antes.length ? 'Ya sabéis esto. ¿Otra pista?' : 'Una pista tiene su precio', `${antes.length ? `${antes.join('\n')}\n` : ''}Alguien tiene que decir en voz alta: «${LETANIA[this.s.pistas]}»`, 'Dicho está', 'Antes muerta', true);
      if (!ok || !this.alive || prueba(this.s)?.id !== p.id) return;
      this.commit(pista(this.s));
      this.render();
    }
    const v = p.pistas.slice(0, this.s.pistas);
    speak(v[v.length - 1]);
    await this.app.notice(`Don Anselmo ha tenido razón ${plural(this.s.razon, 'vez', 'veces')}`, v.map((x, i) => `${i + 1}. ${x}`).join('\n'), 'Entendido');
  }

  /** Se resuelve sola, a la vista: así la historia sigue y se entiende por qué. */
  async ensena(): Promise<void> {
    const p = prueba(this.s);
    if (!p || p.siempre || this.mostrando) return;
    if (!(await this.app.confirm('¿Os enseñamos cómo se hace?', 'Se resuelve sola, paso a paso, y la historia sigue igual. No se pierde nada del cuaderno.', 'Sí, enséñanoslo', 'Lo intentamos otra vez'))) return;
    if (!this.alive || prueba(this.s)?.id !== p.id || this.s.fase !== 'juega') return;
    this.mostrando = true;
    this.eco = { x: 'Mirad cómo se hace…', mal: false };
    this.commit(desdeCero(this.s));
    this.render();
    const pasos = ensena(this.s);
    const ms = Math.max(140, Math.min(700, 14000 / pasos.length));
    for (const a of pasos) {
      await this.wait(ms);
      // Con la pausa puesta no se sigue enseñando: se vería el final sin haberlo mirado.
      while (this.alive && (this.app.hasDialog() || this.phones?.hub.paused)) await this.wait(250);
      if (!this.alive) return;
      const r = toca(this.s, a);
      if (r.hecha) await this.wait(500);
      if (!this.alive) return;
      this.mostrando = !r.hecha;
      this.efecto(r);
    }
    this.mostrando = false;
  }

  /** Un tramo al volante: se abre su propio juego y, al acabar, se vuelve aquí con lo hecho. */
  async conduce(): Promise<void> {
    const p = paso(this.s);
    if (p.t !== 'conduce' || this.mostrando || performance.now() < this.desde) return;
    this.mostrando = true;
    try {
      const { abreTramo } = await import('./tramos');
      const pantalla = await abreTramo(p.juego);
      if (!this.alive) return;
      const { app, table } = this;
      void stop();
      this.phones?.presta();
      this.phones = null;
      app.show(
        pantalla(app, {
          titulo: p.titulo,
          acaba: (puntos) => vuelve(app, table, puntos),
          vuelve: () => vuelve(app, table),
        }),
      );
    } catch (e) {
      console.error('Aventura', p.id, e);
      this.mostrando = false;
      if (!this.alive) return;
      // Los móviles ya se habían ido al volante: se abre la mesa otra vez para que vuelvan.
      if (this.cfg.variants.movil === 'si' && !this.phones) vuelve(this.app, this.table);
      void this.app.notice(p.titulo, 'No se ha podido abrir. Probad otra vez o dejad que conduzca Anselmo.');
    }
  }

  // ---------- Dibujo ----------

  render(): void {
    if (!this.alive || !this.capa) return;
    const { s } = this;
    if (s.fase === 'fin') return void this.acabada();
    const ls = lineas(s);
    const l = ls[s.linea] as Linea | undefined;
    const p = paso(s);
    this.ponFondo(this.fondoDe(s));
    const lee = !!l;
    this.velo.className = `av-velo ${lee ? 'lee' : 'juega'}`;
    this.figuras(lee ? ls.slice(0, s.linea + 1) : []);
    if (l) this.globo(l, ls.length);
    else if (s.fase === 'cap') this.portada();
    else if (s.fase === 'fincap') this.finCapitulo();
    else if (s.fase === 'secreto') this.mesa({ juego: 'El juego 53', titulo: 'La última partida contra Amparo', pide: 'Por turnos se quitan uno, dos o tres garbanzos. Quien coja el último, friega. Amparo ya jugó hace cincuenta años: ahora os toca.', mec: 'garbanzos', d: GARBANZOS } as Prueba);
    else if (p.t === 'prueba') this.mesa(p);
    else if (p.t === 'conduce') this.tramo(p);
    // Con la pantalla ya quieta, se abren las imágenes de lo siguiente: así no se abren a la vez que se mueve todo.
    clearTimeout(this.luego);
    this.luego = window.setTimeout(() => this.prepara(), 500);
  }

  fondoDe(s: AState): string {
    // El último fondo que se ha dicho sigue puesto hasta que se diga otro.
    const dicho = lineas(s).slice(0, s.linea + 1).reduce<string | undefined>((f, x) => x.fondo ?? f, undefined);
    return dicho ?? (s.fase === 'cap' || s.fase === 'fincap' ? capitulo(s).fondo : s.fase === 'final' ? 'salon-ahora' : (paso(s).fondo ?? capitulo(s).fondo));
  }
  prepara(): void {
    if (!this.alive || this.s.fase === 'secreto') return;
    const s: AState = this.s.fase === 'juega' ? { ...this.s, fase: 'bien', linea: 0 } : sigue(this.s);
    if (s.fase === 'fin') return;
    const l = lineas(s)[s.linea] as Linea | undefined;
    const urls = [...capas(this.fondoDe(s)), ...(l && seVe(l.q) ? [retrato(l).url] : []), ...(l?.cosa && hayDibujo(l.cosa) ? [img(l.cosa)] : [])];
    this.listas = urls.map((src) => {
      const i = new Image();
      i.src = src;
      void i.decode?.().catch(() => undefined);
      return i;
    });
  }

  ponFondo(clave: string): void {
    if (this.puesto === clave) return;
    this.puesto = clave;
    this.fondo.replaceChildren(...capas(clave).map((src) => h('img', { src, alt: '', draggable: 'false' })));
  }
  /** Cambia lo que hay en la capa. Si es la misma página, solo se toca lo que varía. */
  pon(clave: string, html: string, ...focos: string[]): void {
    const next = fromHtml(`<div class="av-hoja">${html}</div>`);
    const old = this.capa.firstElementChild;
    const trazo = (x: Element | null) => x?.querySelector<HTMLElement>('.av-trazo')?.dataset.vez;
    if (old && this.pagina === clave && trazo(old) === trazo(next)) {
      for (const [i, k] of [...next.children].entries()) if (old.children[i]) morph(old.children[i], k);
      return;
    }
    const misma = this.pagina === clave;
    const foco = (document.activeElement as HTMLElement | null)?.dataset.focusKey;
    this.pagina = clave;
    this.capa.replaceChildren(next);
    // El dibujo empieza de nuevo, pero el foco sigue en el mismo sitio.
    const tenia = misma && next.querySelector<HTMLElement>(`[data-focus-key="${foco}"]`);
    if (tenia) return show(tenia);
    setTimeout(() => {
      if (!next.isConnected || this.app.hasDialog()) return;
      const el = focos.map((f) => next.querySelector<HTMLElement>(f)).find(Boolean);
      if (el) show(el);
      else focusFirst();
    }, 40);
  }

  /** Habla uno, y al otro lado sigue quien habló antes. */
  figuras(ls: Linea[]): void {
    const gente = [...new Set(ls.map((l) => l.q).filter(seVe))];
    const habla = ls.at(-1)?.q;
    const ult = ls.map((l) => l.q).filter((q) => gente.includes(q)).reverse();
    const dos = [...new Set(ult)].slice(0, 2);
    const k = dos.sort().join() + ls.length;
    if (this.figs.dataset.k === k) return;
    this.figs.dataset.k = k;
    // Cada uno conserva su lado; quien llega nuevo ocupa el de quien no acaba de hablar.
    const puestos: (Quien | null)[] = [null, null];
    let previo: Quien | null = null;
    for (const { q } of ls) {
      if (!gente.includes(q)) continue;
      if (!puestos.includes(q)) puestos[!puestos[0] ? 0 : !puestos[1] ? 1 : puestos[0] === previo ? 1 : 0] = q;
      previo = q;
    }
    const vivos = new Map([...this.figs.children].map((c) => [(c as HTMLElement).dataset.q, c as HTMLElement]));
    for (const [q, el] of vivos) if (!puestos.includes(q as Quien)) el.remove();
    // Quien sigue en escena no se quita y se vuelve a poner: parpadearía y habría que pintarlo otra vez.
    puestos.forEach((q, i) => {
      if (!q) return;
      const viejo = vivos.get(q);
      const { url, entero } = retrato(ls.filter((x) => x.q === q).at(-1)!);
      const cara = viejo?.querySelector('img');
      if (cara && !cara.src.endsWith(url)) cara.src = url;
      const el = viejo ?? h('div', { 'data-q': q }, h('img', { src: url, alt: NOMBRE[q], draggable: 'false' }));
      const clase = `av-fig l${i}${entero ? '' : ' busto'}${q === habla ? ' habla' : ''}`;
      if (el.className !== clase) el.className = clase;
      if (!viejo) this.figs.append(el);
    });
  }

  globo(l: Linea, n: number): void {
    const { s } = this;
    const quien = NOMBRE[l.q];
    const k = `${s.cap}.${s.paso}.${s.fase}`;
    const cosa = l.cosa && hayDibujo(l.cosa) ? `<div class="av-cosa${ES_FOTO.has(l.cosa) ? ' foto' : ''}"><img src="${img(l.cosa)}" alt="" draggable="false"></div>` : '<div class="av-cosa nada"></div>';
    this.pon(
      `lee.${k}`,
      `${cosa}<div class="av-barra"><button type="button" class="btn sec" data-a="!atras" data-focus-key="av-atras" ${s.linea ? '' : 'disabled'}>Anterior</button><button type="button" class="btn sec" data-a="!cuaderno" data-focus-key="av-cuaderno">Cuaderno</button><button type="button" class="btn sec" data-a="!menu" data-focus-key="av-menu">Menú</button></div>
      <button type="button" class="av-globo focusable focus-no-grow${quien ? '' : ' narra'}" data-a="!sigue" data-focus-key="av-sigue" data-autofocus>${quien ? `<b>${quien}</b>` : '<b class="nada"></b>'}<span>${l.x}</span><i>${s.linea + 1} de ${n} · OK</i></button>`,
      '.av-globo',
    );
    this.di(`${k}.${s.linea}`, l.x);
  }
  /** Lo que se lee también se oye, una sola vez. */
  di(clave: string, x: string): void {
    if (this.dicho === clave) return;
    this.dicho = clave;
    speak(x.replace(/[«»]/g, ''));
  }

  portada(): void {
    const c = capitulo(this.s);
    this.pon(`cap.${this.s.cap}`, `<div class="av-portada"><small>Capítulo ${this.s.cap + 1} de ${CAPITULOS.length}</small><h1>${c.titulo}</h1><p>${c.lugar}</p><div class="actions"><button type="button" class="btn big" data-a="!sigue" data-focus-key="av-empieza" data-autofocus>Empezar el capítulo</button><button type="button" class="btn sec" data-a="!menu" data-focus-key="av-menu">Menú</button></div></div>`);
    this.di(`cap.${this.s.cap}`, `Capítulo ${this.s.cap + 1}. ${c.titulo}. ${c.lugar}.`);
  }

  finCapitulo(): void {
    const { s } = this;
    const c = capitulo(s);
    const ids = new Set(c.pasos.map((p) => p.id));
    const album = s.album.filter((x) => ids.has(x.id)).slice(-2);
    const filas = [
      `<li>${c.resumen}</li>`,
      s.razon ? `<li>Don Anselmo ha tenido razón ${plural(s.razon, 'vez', 'veces')}. Lo está apuntando.</li>` : '<li>Todavía no le habéis dado la razón a Anselmo. Está un poco dolido.</li>',
      `<li>Cerezas de Amparo encontradas: ${s.cerezas.length}.</li>`,
    ];
    this.pon(
      `fin.${s.cap}`,
      `<div class="av-portada resumen"><small>Capítulo ${s.cap + 1} terminado</small><h1>${c.titulo}</h1><ul>${filas.join('')}</ul>${album.length ? `<div class="av-album"><b>Al álbum de los desastres:</b>${album.map((x) => `<p>${x.x}</p>`).join('')}</div>` : ''}<div class="actions"><button type="button" class="btn big" data-a="!sigue" data-focus-key="av-siguiente" data-autofocus>Siguiente capítulo</button><button type="button" class="btn sec" data-a="!sale" data-focus-key="av-sale">Guardar y salir</button></div></div>`,
    );
    this.di(`fin.${s.cap}`, `Capítulo terminado. ${c.resumen}`);
  }

  alfabeto(ls = this.s.letras): string {
    return [...ls].sort((a, b) => a.localeCompare(b, 'es')).map((l) => `<span><img src="${letra(l)}" alt=""><b>${l}</b></span>`).join('');
  }

  mesa(p: Prueba): void {
    const { s } = this;
    const m = MECANICAS[p.mec];
    const secreto = s.fase === 'secreto';
    const conSignos = usaSignos(p);
    const lejos = this.repartidos();
    const aviso = m.aviso?.(p.d, s.p) ?? null;
    const oidor = lejos && aviso ? this.oidor() : -1;
    const lado: string[] = [];
    if (this.phones && this.cfg.seats.length > 1 && !secreto && !s.aqui) lado.push(`<div class="av-lleva">Lleva el mando <b>${this.name(s.lleva)}</b></div>`);
    if (aviso) lado.push(oidor >= 0 ? `<div class="av-dato fuerte">${this.name(oidor)} tiene el aviso en su móvil. ¡Que lo cante!</div>` : `<div class="av-dato fuerte">${aviso}</div>`);
    if (p.datos && lejos) lado.push('<div class="av-dato">Cada móvil tiene una parte de los datos. Contáoslos en voz alta.</div>');
    else if (p.datos) lado.push(...p.datos.map((x) => `<div class="av-dato">${x}</div>`));
    if (conSignos && !lejos) lado.push(`<div class="av-abc${s.letras.length > 10 ? ' muchas' : ''}">${this.alfabeto()}</div>`);
    else if (conSignos && !p.datos) lado.push('<div class="av-dato">El alfabeto está repartido entre los móviles.</div>');
    // La última pista se queda a la vista, si cabe: volver a leerla no cuesta nada.
    if (s.pistas && !secreto && (lejos || !(p.datos || conSignos))) lado.push(`<div class="av-dato pista"><b>Pista ${s.pistas}.</b> ${p.pistas[s.pistas - 1]}</div>`);
    if (p.caja) lado.push(`<div class="av-cerr">${[1, 2, 3, 4].map((i) => `<i class="${i < p.caja![1] ? 'ok' : i === p.caja![1] ? 'toca' : ''}">${i < p.caja![1] ? '✓' : i}</i>`).join('')}</div>`);
    const b = (a: string, t: string, mas = '') => `<button type="button" class="btn sec" data-a="!${a}" data-focus-key="av-l-${a}" ${mas}>${t}</button>`;
    const reparto = this.phones && (p.datos || conSignos || aviso) && this.oyentes().length;
    const botones = secreto
      ? b('menu', 'Menú')
      : `${b('pista', s.pistas ? `Pista ${s.pistas}/3` : 'Una pista')}${p.siempre ? '' : b('ensena', 'Enséñanoslo')}${b('cuaderno', 'Cuaderno')}${b('menu', 'Menú')}${reparto ? b('aqui', s.aqui ? 'Datos al móvil' : 'Datos en la tele') : ''}`;
    const cereza = p.cereza && !s.cerezas.includes(p.id) && !secreto ? `<button type="button" class="av-cereza focusable" data-a="cereza" data-focus-key="av-cereza" aria-label="Algo bordado en la esquina">${CEREZA}</button>` : '<span class="av-cereza"></span>';
    const k = `${s.fase}.${p.id}`;
    this.pon(
      `mesa.${k}`,
      `<div class="av-prueba paper m-${p.mec}"><header><small>${p.juego}</small><h2>${p.titulo}</h2><p>${p.pide}</p></header><main>${m.pinta(p.d, s.p, VER)}</main><footer class="${this.eco.mal ? 'mal' : ''}"><span aria-live="polite">${this.eco.x}</span></footer>${cereza}</div>
      <aside class="av-lado paper"><div class="av-datos">${lado.join('')}</div><div class="av-bs">${botones}</div></aside>`,
      '.av-prueba main [data-autofocus]', '.av-prueba main button:not([disabled])',
    );
    this.di(`mesa.${k}`, `${p.titulo}. ${p.pide}`);
  }
  /** A quién le toca cantar el aviso: va cambiando. */
  oidor(): number {
    const os = this.oyentes();
    return os.length ? os[((this.s.p as { n?: number }).n ?? 0) % os.length] : -1;
  }

  tramo(p: Conduce): void {
    this.pon(
      `tramo.${p.id}`,
      `<div class="av-portada tramo"><small>${{ avion: 'El mundo sin paracaídas', autobus: 'España sin frenos', carrera: 'La carrera de cacharros' }[p.juego]}</small><h1>${p.titulo}</h1><p>${p.pide}</p><div class="actions"><button type="button" class="btn big" data-a="!conduce" data-focus-key="av-conduce" data-autofocus>¡Allá vamos!</button><button type="button" class="btn sec" data-a="!salta" data-focus-key="av-salta">Que conduzca Anselmo</button><button type="button" class="btn sec" data-a="!menu" data-focus-key="av-menu">Menú</button></div></div>`,
    );
    this.di(`tramo.${p.id}`, `${p.titulo}. ${p.pide}`);
  }

  /** El cuaderno, en la tele: a la izquierda las páginas y a la derecha la que se mira. */
  async cuaderno(): Promise<void> {
    const { s } = this;
    if (this.app.hasDialog()) return;
    const hojas: { t: string; html: string }[] = [...s.cuaderno].reverse().flatMap((id) => {
      const p = PAGINAS[id];
      return p ? [{ t: p.t, html: `<img src="${img(p.dib ?? id)}" alt="" draggable="false"><p>${p.x}</p>` }] : [];
    });
    if (s.letras) hojas.unshift({ t: 'El alfabeto de Amparo', html: `<div class="av-abc hoja">${this.alfabeto()}</div><p>${s.letras.length < 27 ? `Conocéis ${s.letras.length} signos de 27.` : 'Está entero.'}</p>` });
    if (s.album.length) hojas.push({ t: 'El álbum de los desastres', html: `<div class="av-desastres">${s.album.slice(-6).map((x) => `<p>${x.x}</p>`).join('')}</div>` });
    if (!hojas.length) return this.app.notice('El cuaderno está en blanco', 'Aquí se irá guardando todo lo que encontréis. De momento, solo hay una mancha de café.');
    await this.app.dialog<void>(
      (close) => {
        const ver = h('div', { class: 'av-hojaver' });
        const pon = (i: number) => {
          ver.innerHTML = `<h3>${hojas[i].t}</h3>${hojas[i].html}`;
        };
        pon(0);
        const cerrar = h('button', { class: 'btn', type: 'button', onclick: () => close(null as never) }, 'Cerrar el cuaderno');
        return h(
          'div',
          { class: 'av-libro' },
          h('div', { class: 'av-indice' }, ...hojas.map((x, i) => h('button', { class: 'opt focusable focus-no-grow', type: 'button', 'data-autofocus': !i || undefined, onfocus: () => pon(i), onclick: () => cerrar.focus() }, x.t))),
          h('div', { class: 'av-hojas' }, ver, h('div', { class: 'actions' }, cerrar)),
        );
      },
      { cls: 'av-cuaderno' },
    );
  }

  async acabada(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const { s } = this;
    const f = final(s);
    const secreto = s.puntos.secreto === 'si';
    this.figuras([]);
    this.capa.replaceChildren();
    this.ponFondo('salon');
    this.velo.className = 'av-velo';
    confetti();
    await this.finish({
      winner: this.cfg.seats.length > 1 ? 'La familia al completo' : this.name(0),
      identity: -1,
      motto: secreto ? 'El juego 53' : TITULO_FINAL[f],
      facts: [
        secreto ? 'Le habéis ganado a Amparo la partida que dejó empezada hace cincuenta años.' : `Cerezas encontradas: ${s.cerezas.length} de ${CEREZAS}. Con ${BASTAN} hay una última partida.`,
        `Don Anselmo ha tenido razón ${plural(s.razon, 'vez', 'veces')}.`,
        s.saltos.length ? `Anselmo os ha echado una mano en ${plural(s.saltos.length, 'prueba', 'pruebas')}.` : 'Todo resuelto sin que nadie os lo enseñara.',
      ],
      winners: this.cfg.seats.map((_, i) => i),
    });
  }

  // ---------- Móviles ----------

  onCommand(seat: number, cmd: Command): CommandReply {
    const hub = this.phones?.hub;
    if (cmd.t !== 'aventura' || !hub) return { ok: false };
    if (hub.paused) return { ok: false, msg: pausedMsg(this.app) };
    if (cmd.que === 'llevo') {
      this.commit({ ...this.s, lleva: seat });
      this.render();
      return { ok: true };
    }
    if (cmd.que !== 'tecla') return { ok: false };
    if (seat !== this.s.lleva && this.s.fase === 'juega') return { ok: false, msg: `Ahora lleva el mando ${this.name(this.s.lleva)}.` };
    // Si varios dan a OK a la vez para pasar la página, vale uno: los demás se saltarían líneas sin leer.
    if (cmd.k === 'ok' && this.s.fase !== 'juega' && !this.app.hasDialog()) {
      const t = performance.now();
      if (seat !== this.pasa.asiento && t - this.pasa.t < CALMA.otro) return { ok: true };
      this.pasa = { asiento: seat, t };
    }
    this.tecla(String(cmd.k));
    return { ok: true };
  }
  /** Una pulsación del móvil hace lo mismo que la del mando. */
  tecla(k: string): void {
    const a = document.activeElement as HTMLElement | null;
    if (!a || a === document.body) return focusFirst();
    const key = Object.keys(FLECHA).find((f) => FLECHA[f] === k) ?? 'Enter';
    if (key === 'Enter' && a instanceof HTMLButtonElement) return a.click();
    a.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  }

  viewFor(seat: number): AventuraPhoneView {
    const { s } = this;
    const p = prueba(s);
    const jugando = s.fase === 'juega' && !!p;
    const os = this.oyentes();
    const k = os.indexOf(seat);
    const l = lineas(s)[s.linea] as Linea | undefined;
    const m = p ? MECANICAS[p.mec] : null;
    const aviso = jugando && m?.aviso && !s.aqui && this.oidor() === seat ? m.aviso(p.d, s.p) : null;
    // Quien lleva el mando no tiene datos: se los tienen que contar.
    const mios = <T,>(xs: readonly T[]) => (k >= 0 ? reparte(xs, k, os.length) : []);
    return {
      game: 'aventura',
      key: `${s.cap}.${s.paso}.${s.fase}`,
      capitulo: `Capítulo ${s.cap + 1}`,
      titulo: jugando ? p.titulo : capitulo(s).titulo,
      fin: s.fase === 'fin',
      lleva: s.lleva === seat,
      quien: this.name(s.lleva),
      jugando: s.fase === 'juega',
      mando: s.lleva === seat || s.fase !== 'juega',
      globo: l ? { q: NOMBRE[l.q], x: l.x } : null,
      pide: jugando ? p.pide : '',
      datos: jugando && !s.aqui ? mios(p.datos ?? []) : [],
      aviso,
      // Al final ya se tiene el alfabeto entero.
      letras: s.fase === 'fin' ? TODAS.join('') : s.fase !== 'juega' ? s.letras : !jugando ? '' : usaSignos(p) && !s.aqui ? mios([...s.letras]).join('') : '',
      reparto: jugando && !s.aqui && !!(p.datos || m?.aviso || usaSignos(p)),
      cuaderno: s.cuaderno,
      pistas: p ? p.pistas.slice(0, s.pistas) : [],
    };
  }
}

const letras = new Map<string, string>();
const letra = (l: string): string => {
  if (!letras.has(l)) letras.set(l, `data:image/svg+xml,${encodeURIComponent(signo(l))}`);
  return letras.get(l)!;
};

/** Vuelve de un tramo al volante a la mesa de la aventura, con los móviles en su asiento. */
function vuelve(app: App, table: SavedTable, puntos?: string): void {
  if (puntos !== undefined) table.state = llega(table.state as AState, puntos);
  app.saveTable(table);
  const { seats } = table.cfg;
  getHub().begin('la aventura', seats.flatMap((s) => (s.device ? [s.device] : [])));
  const mesa = new AventuraView(app, table);
  mesa.phones?.vienen();
  app.show(mesa);
  mesa.resume();
}

export const AVENTURA: GameDef<AState> = {
  id: 'aventura',
  name: 'El robo de los 52 domingos',
  min: 1,
  max: 6,
  boardW: 1920,
  create: (cfg: TableConfig) => crea(cfg.seats.length),
  summary(_cfg, s): Summary {
    const c = capitulo(s);
    const antes = CAPITULOS[s.cap - 1];
    return {
      line: `Capítulo ${s.cap + 1} de ${CAPITULOS.length}`,
      leader: c.titulo,
      facts: [`Capítulo ${s.cap + 1}: ${c.titulo}.`, ...(antes ? [`En el capítulo anterior: ${antes.resumen}`] : ['Anselmo sigue buscando las llaves.']), ...(s.razon ? [`Don Anselmo ha tenido razón ${plural(s.razon, 'vez', 'veces')}.`] : [])],
    };
  },
  thumb: (_cfg, s) =>
    `<svg viewBox="0 0 300 220" width="300" height="220" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="220" fill="#7a2e2e"/><rect x="42" y="50" width="216" height="118" rx="18" fill="#fff8e7" stroke="#2b211b" stroke-width="5"/><path d="M150 60V158" stroke="#2b211b" stroke-width="4"/><g fill="#2b211b">${[[70, 78], [70, 109], [70, 140], [122, 78], [122, 109], [122, 140]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join('')}</g><circle cx="96" cy="109" r="9" fill="#d9a441" stroke="#2b211b" stroke-width="3"/><text x="204" y="132" font-size="66" font-weight="700" text-anchor="middle" font-family="Georgia, serif" fill="#7a2e2e">${s.cap + 1}</text></svg>`,
  view: AventuraView,
  preload: () => void capas(CAPITULOS[0].fondo).map((src) => (new Image().src = src)),
};
