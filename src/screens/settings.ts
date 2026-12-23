/**
 * Ajustes: un toque cambia cada opción. Aquí vive también «Buscar actualizaciones» (con el punto
 * discreto cuando hay versión nueva), como en Enigma.
 */
import type { App } from '../app';
import { play } from '../core/audio';
import type { Settings } from '../core/save';
import { availableUpdate, canInstallUpdates, checkForUpdate, INSTALLED_VERSION, installUpdate } from '../core/updates';
import { h } from '../ui/dom';

interface Item {
  key: keyof Settings;
  label: string;
  values: { v: Settings[keyof Settings]; label: string }[];
}

const SN = (on: string, off: string) => [
  { v: true, label: on },
  { v: false, label: off },
];

const ITEMS: Item[] = [
  { key: 'speed', label: 'Velocidad', values: [{ v: 'tranquila', label: 'Tranquila' }, { v: 'normal', label: 'Normal' }, { v: 'rapida', label: 'Rápida' }] },
  { key: 'party', label: 'Efectos de fiesta', values: [{ v: 'muchos', label: 'Muchos' }, { v: 'pocos', label: 'Pocos' }, { v: 'ninguno', label: 'Ninguno' }] },
  { key: 'minimal', label: 'Animaciones', values: [{ v: false, label: 'Normales' }, { v: true, label: 'Mínimas' }] },
  { key: 'autoRoll', label: 'Tirar los dados', values: [{ v: false, label: 'Con OK' }, { v: true, label: 'Solos' }] },
  { key: 'undo', label: 'Deshacer jugada', values: SN('Permitido', 'No') },
  { key: 'hints', label: 'Pistas', values: SN('Sí', 'No') },
  { key: 'sfx', label: 'Sonidos', values: SN('Sí', 'No') },
  { key: 'ambient', label: 'Sonido de ambiente', values: SN('Sí', 'No') },
  { key: 'music', label: 'Música de fondo', values: SN('Sí', 'No') },
  { key: 'voice', label: 'Voz', values: [{ v: 'relata', label: 'Relata con móviles' }, { v: 'importante', label: 'Solo lo importante' }, { v: 'no', label: 'Callada' }] },
  { key: 'clearVoices', label: 'Voces claras', values: SN('Sí (más fuerte)', 'No') },
];

export function openSettings(app: App): Promise<void> {
  return app
    .dialog<boolean>((close) => {
      const grid = h('div', { class: 'settings' });
      const draw = (focusKey?: string) => {
        const s = app.settings;
        grid.replaceChildren(
          ...ITEMS.map((it, k) => {
            const cur = it.values.find((x) => x.v === s[it.key]) ?? it.values[0];
            return h(
              'button',
              {
                class: 'opt focusable focus-no-grow',
                type: 'button',
                'data-focus-key': `set-${it.key}`,
                'data-autofocus': (focusKey ? focusKey === it.key : k === 0) ? true : undefined,
                onclick: () => {
                  const i = it.values.indexOf(cur);
                  const nv = it.values[(i + 1) % it.values.length].v;
                  app.save.update((d) => {
                    (d.settings as unknown as Record<string, unknown>)[it.key] = nv;
                  });
                  app.applySettings();
                  play('click');
                  draw(it.key);
                  const el = grid.querySelector<HTMLElement>(`[data-focus-key="set-${it.key}"]`);
                  el?.focus({ preventScroll: true });
                },
              },
              h('span', {}, it.label),
              h('span', { class: 'check', style: 'font-size:38px;font-weight:700' }, cur.label),
            );
          }),
        );
      };
      draw();
      const upd = availableUpdate(app.save);
      const updBtn = h(
        'button',
        { class: 'btn sec', type: 'button', onclick: () => void updates(app) },
        upd ? h('span', { class: 'dot', style: 'margin-right:14px' }) : null,
        upd ? `Instalar la versión ${upd.versionName}` : 'Buscar actualizaciones',
      );
      return h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:16px;width:1500px' },
        h('h2', {}, 'Ajustes'),
        grid,
        h('p', { class: 'muted', style: 'font-size:36px;margin:0' }, `La Mesa Camilla, versión ${INSTALLED_VERSION}. Los juegos de siempre, para jugar en familia.`),
        h('div', { class: 'actions' }, updBtn, h('button', { class: 'btn big', type: 'button', onclick: () => close(true) }, 'Listo')),
      );
    })
    .then(() => undefined);
}

async function updates(app: App): Promise<void> {
  let l = availableUpdate(app.save);
  if (!l) {
    const r = await checkForUpdate(app.save, true);
    l = r.latest;
    if (!r.ok && !l) {
      await app.notice('Sin conexión', 'No se ha podido mirar si hay una versión nueva. Prueba más tarde.');
      return;
    }
    if (!l) {
      await app.notice('Todo al día', `Tienes la última versión (${INSTALLED_VERSION}).`);
      return;
    }
  }
  const ok = await app.confirm(`Versión ${l.versionName}`, l.notes || 'Hay una versión nueva de La Mesa Camilla. Las partidas guardadas se conservan.', 'Instalar', 'Ahora no');
  if (!ok) return;
  const latest = l;
  // Una segunda vuelta solo si faltaba el permiso y al volver de Ajustes ya está dado.
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    let setPct: (p: number) => void = () => undefined;
    let closeBox: (v: boolean | null) => void = () => undefined;
    void app.dialog<boolean>((close) => {
      closeBox = close;
      const bar = h('div', { style: 'height:40px;width:0;background:var(--cereza);border-radius:20px;transform-origin:left' });
      const pct = h('p', {}, 'Descargando… 0 %');
      setPct = (p) => {
        bar.style.width = `${Math.round(p * 100)}%`;
        pct.textContent = `Descargando… ${Math.round(p * 100)} %`;
      };
      return h(
        'div',
        { style: 'display:flex;flex-direction:column;gap:30px;width:1100px;text-align:center' },
        h('h2', {}, 'Actualizando'),
        h('div', { style: 'height:40px;background:#e6d6b5;border-radius:20px;overflow:hidden' }, bar),
        pct,
        h('button', { class: 'btn sec', type: 'button', 'data-autofocus': true, onclick: () => close(null) }, 'Ocultar'),
      );
    });
    const r = await installUpdate(latest, (p) => setPct(p));
    closeBox(true);
    if (r === 'permission') {
      // En algunas teles (Xiaomi con dos usuarios) La Mesa Camilla sale dos veces en esa lista y solo vale uno de los dos.
      await app.notice('Falta un permiso', 'Android pide permitir instalar aplicaciones desde La Mesa Camilla. En la pantalla que se ha abierto, activa La Mesa Camilla. Si aparece dos veces, actívala en las dos. Luego vuelve con Atrás y pulsa OK aquí.');
      if (vuelta === 0 && (await canInstallUpdates())) continue;
      await app.notice('Sigue sin permiso', 'Android todavía no deja instalar desde La Mesa Camilla. Ve a Ajustes de la tele › Aplicaciones › Permisos especiales › Instalar aplicaciones desconocidas, activa La Mesa Camilla (las dos, si sale dos veces) y vuelve a pulsar «Instalar».');
      return;
    }
    if (r === 'error') await app.notice('No se pudo', 'La descarga no se completó o no era correcta. Prueba otra vez más tarde.');
    else if (r === 'browser') await app.notice('Descarga abierta', 'La versión nueva se descarga en el navegador.');
    return;
  }
}
