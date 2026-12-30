/**
 * La aplicación: pantallas, diálogos, guardado y ajustes. Sin frameworks.
 */
import { App as CapApp } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { setVolumes, play, startAmbient, stopAmbient } from './core/audio';
import { SaveStore, type SavedTable, type Settings } from './core/save';
import { setVoice } from './core/voice';
import { h } from './ui/dom';
import { setParty } from './ui/fx';
import { focusFirst } from './ui/nav';
import { getHub } from './remote/hub';

const Pantalla = registerPlugin<{ partida(opts: { activa: boolean }): Promise<void> }>("Pantalla");

export interface Screen {
  readonly partidaActiva?: boolean;
  el: HTMLElement;
  /** Atrás corto. */
  back(): void;
  /** Atrás mantenido 1 s (pausa en las partidas). */
  longBack?(): void;
  destroy?(): void;
  /** Al volver a esta pantalla desde un diálogo. */
  refresh?(): void;
}

export interface Choice<T = string> {
  value: T;
  label: string;
  sub?: string;
  disabled?: boolean;
  icon?: string;
  selected?: boolean;
}

const NATIVE_KEY = 'mesacamilla.copia';

export class App {
  stage: HTMLElement;
  save: SaveStore;
  current: Screen | null = null;
  private dialogs: { el: HTMLElement; close: (v: unknown) => void }[] = [];
  private homeFactory: (() => Screen) | null = null;

  constructor(stage: HTMLElement) {
    this.stage = stage;
    this.save = new SaveStore(localStorage, (json) => {
      if (Capacitor.isNativePlatform()) void Preferences.set({ key: NATIVE_KEY, value: json }).catch(() => undefined);
    });
    this.applySettings();
  }

  /** Si se vació el almacenamiento web, se recupera la copia nativa. */
  async restoreNative(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) return false;
    try {
      const r = await Preferences.get({ key: NATIVE_KEY });
      return this.save.adoptNative(r.value);
    } catch {
      return false;
    }
  }

  get settings(): Settings {
    return this.save.data.settings;
  }

  applySettings(): void {
    const s = this.settings;
    setVolumes({ sfx: s.sfx, ambient: s.ambient, music: s.music, clear: s.clearVoices });
    setVoice(s.voice, s.clearVoices);
    setParty(s.minimal && s.party === 'muchos' ? 'pocos' : s.party);
    document.documentElement.classList.toggle('reduce', s.minimal);
  }

  /** Multiplicador de duración de las animaciones (0 = mínimas: aparecen en su sitio). */
  get speed(): number {
    if (this.settings.minimal) return 0;
    return this.settings.speed === 'tranquila' ? 1.4 : this.settings.speed === 'rapida' ? 0.6 : 1;
  }

  setHome(f: () => Screen): void {
    this.homeFactory = f;
  }

  goHome(): void {
    stopAmbient();
    const hub = getHub();
    hub.callTable(null);
    if (this.homeFactory) this.show(this.homeFactory());
    // Al volver al inicio, los móviles dejan la partida anterior al momento y pasan a «Sigues en la
    // mesa» (antes se quedaban en la pausa o en el final). Si se vuelve a la partida guardada, cada uno
    // entra solo en su asiento.
    if (hub.tableId) hub.close();
  }

  show(s: Screen): void {
    this.closeAllDialogs();
    const old = this.current;
    this.current = s;
    if (Capacitor.isNativePlatform()) {
      void Pantalla.partida({ activa: s.partidaActiva === true }).catch((e) => console.warn("Pantalla", e));
    }
    s.el.classList.add('screen', 'active');
    this.stage.append(s.el);
    if (old) {
      old.destroy?.();
      old.el.remove();
    }
    setTimeout(focusFirst, 30);
  }

  back(): void {
    const d = this.dialogs[this.dialogs.length - 1];
    if (d) {
      play('click');
      d.close(null);
      return;
    }
    this.current?.back();
  }

  longBack(): void {
    if (this.dialogs.length) return;
    this.current?.longBack?.();
  }

  hasDialog(): boolean {
    return this.dialogs.length > 0;
  }

  /** Diálogo genérico: contenido + botones. Devuelve lo que se elija (null con Atrás). */
  dialog<T>(build: (close: (v: T | null) => void) => HTMLElement, opts: { cls?: string; aside?: boolean } = {}): Promise<T | null> {
    return new Promise((resolve) => {
      const prevFocus = document.activeElement as HTMLElement | null;
      // «aside»: el aviso va sobre el panel de la derecha y el velo es ligero, para que el
      // tablero (la raya, la última jugada) se siga viendo mientras se comenta.
      const back = h('div', { class: `dialog-back${opts.aside ? ' aside' : ''}` });
      const box = h('div', { class: `dialog paper pop${opts.aside ? ' aside' : ''} ${opts.cls ?? ''}`, role: 'dialog', 'aria-modal': 'true' });
      let done = false;
      const close = (v: T | null) => {
        if (done) return;
        done = true;
        this.dialogs = this.dialogs.filter((d) => d.el !== back);
        back.remove();
        resolve(v);
        if (prevFocus?.isConnected) prevFocus.focus({ preventScroll: true });
        this.current?.refresh?.();
      };
      box.append(build(close));
      back.append(box);
      // Clic fuera del diálogo: no hace nada (evita cerrarlo sin querer con el ratón).
      this.stage.append(back);
      this.dialogs.push({ el: back, close: close as (v: unknown) => void });
      // Si ya se cerró con Atrás, respetar el foco devuelto al botón de origen.
      setTimeout(() => {
        if (this.dialogs.at(-1)?.el === back) focusFirst();
      }, 20);
    });
  }

  closeAllDialogs(): void {
    for (const d of [...this.dialogs].reverse()) d.close(null);
  }

  /** Elegir de una lista. */
  choose<T>(title: string, options: Choice<T>[], opts: { text?: string; cancel?: string } = {}): Promise<T | null> {
    return this.dialog<T>((close) => {
      const list = h('div', { class: `opts${options.length > 7 ? ' muchas' : ''}` });
      options.forEach((o, i) => {
        const b = h(
          'button',
          {
            class: `opt focusable${o.selected ? ' sel' : ''}`,
            type: 'button',
            disabled: o.disabled,
            'aria-disabled': o.disabled ? 'true' : undefined,
            'data-autofocus': o.selected || (i === 0 && !options.some((x) => x.selected)) ? true : undefined,
            onclick: () => {
              play('click');
              close(o.value);
            },
          },
          o.icon ? h('span', { html: o.icon }) : null,
          h('span', {}, h('span', {}, o.label), o.sub ? h('span', { class: 'sub' }, ` · ${o.sub}`) : null),
          o.selected ? h('span', { class: 'check' }, '✓') : null,
        );
        list.append(b);
      });
      return h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:26px' },
        h('h2', {}, title),
        opts.text ? h('p', {}, opts.text) : null,
        list,
        opts.cancel ? h('div', { class: 'actions' }, h('button', { class: 'btn sec', type: 'button', onclick: () => close(null) }, opts.cancel)) : null,
      );
    });
  }

  /** Confirmación con dos botones grandes; el de «no» lleva el foco por defecto. Con `si`, lo lleva el sí: solo si no hay nada que perder. */
  confirm(title: string, text: string, yes: string, no: string, si = false): Promise<boolean> {
    return this.dialog<boolean>((close) =>
      h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:30px;align-items:center;text-align:center' },
        h('h2', {}, title),
        ...text.split('\n').filter(Boolean).map((l) => h('p', { style: 'max-width:1300px' }, l)),
        h(
          'div',
          { class: 'actions' },
          h('button', { class: 'btn big sec', type: 'button', 'data-autofocus': !si || undefined, onclick: () => close(false) }, no),
          h('button', { class: 'btn big', type: 'button', 'data-autofocus': si || undefined, onclick: () => close(true) }, yes),
        ),
      ),
    ).then((v) => v === true);
  }

  /** Aviso con un solo botón. */
  notice(title: string, text: string, ok = 'De acuerdo', opts: { aside?: boolean } = {}): Promise<void> {
    return this.dialog<boolean>((close) =>
      h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:30px;align-items:center;text-align:center;max-width:1300px' },
        h('h2', {}, title),
        // Varias líneas: una lista a la izquierda (como «Cómo jugar»).
        text.includes('\n') ? h('div', { style: 'text-align:left;display:flex;flex-direction:column;gap:14px' }, ...text.split('\n').map((l) => h('p', { style: 'margin:0' }, l))) : h('p', {}, text),
        h('div', { class: 'actions' }, h('button', { class: 'btn big', type: 'button', 'data-autofocus': true, onclick: () => close(true) }, ok)),
      ),
      opts,
    ).then(() => undefined);
  }

  /** Solo actualiza partidas existentes. Una jugada tardía no puede recrear una mesa abandonada. */
  saveTable(t: SavedTable): void {
    const i = this.save.data.tables.findIndex((x) => x.id === t.id);
    if (i < 0) return;
    t.updated = Date.now();
    this.save.update((d) => {
      d.tables[i] = t;
    });
  }

  removeTable(id: string): void {
    this.save.update((d) => {
      d.tables = d.tables.filter((x) => x.id !== id);
    });
  }

  ambient(kind: Parameters<typeof startAmbient>[0]): void {
    startAmbient(kind);
  }

  exit(): void {
    stopAmbient();
    if (Capacitor.isNativePlatform()) void CapApp.exitApp();
    else window.close();
  }
}
