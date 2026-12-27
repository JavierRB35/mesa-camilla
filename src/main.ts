/**
 * Arranque: lienzo de 1920 × 1080 escalado a la pantalla, mando (flechas, OK, Atrás), ratón,
 * sonido, guardado y la comprobación discreta de actualizaciones.
 */
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/lora/500.css';
import '@fontsource/lora/700.css';
import '@fontsource/lora/400-italic.css';
import './ui/styles.css';
import './ui/home.css';

import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { App } from './app';
import { getHub } from './remote/hub';
import { startServer } from './remote/transport';
import { suspendAll, unlockAudio } from './core/audio';
import { checkForUpdate } from './core/updates';
import { homeScreen } from './screens/home';
import { introScreen } from './screens/intro';
import { prewarm } from './ui/bake';
import { installClickGuard } from './ui/clicks';
import { warmFx } from './ui/fx';
import { installNav, installPointerFocus, scope, show } from './ui/nav';
import { dieSvg } from './ui/shapes';

const stage = document.getElementById('stage')!;

/** Escala el lienzo para que quepa entero (bandas si la pantalla no es 16:9). */
function fit(): void {
  const k = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  stage.style.zoom = String(k);
  stage.style.left = `${(window.innerWidth / k - 1920) / 2}px`;
  stage.style.top = `${(window.innerHeight / k - 1080) / 2}px`;
}
fit();
window.addEventListener('resize', fit);

installClickGuard();
installNav();
installPointerFocus();

await (async () => {
  try {
    const { Preferences } = await import('@capacitor/preferences');
    void Preferences;
  } catch {
    /* sin almacenamiento nativo */
  }
})();

const app = new App(stage);
await app.restoreNative();
app.applySettings();
// Aplicación aparte solo para probar a conducir con el móvil (docs/PRUEBA-AUTOBUS.md). La normal no la lleva.
const prueba = __PRUEBA__ === 'autobus' || (import.meta.env.DEV && location.search === '?autobus');
if (prueba) {
  const { autobusScreen } = await import('./autobus/pantalla');
  app.setHome(() => autobusScreen(app));
  app.goHome();
} else {
  app.setHome(() => homeScreen(app));
  // Portada con la firma al abrir; después, el inicio.
  app.show(introScreen(app));
}

// Sonido: se desbloquea con la primera tecla o clic.
const unlock = () => unlockAudio();
window.addEventListener('pointerdown', unlock, { capture: true });
window.addEventListener('keydown', unlock, { capture: true });

// Atrás: corto vuelve o cancela; mantenido 1 s abre la pausa en las partidas.
let backTimer: ReturnType<typeof setTimeout> | null = null;
let longDone = false;
const isBackKey = (e: KeyboardEvent) => e.key === 'Escape' || e.key === 'Backspace' || e.key === 'GoBack' || e.key === 'BrowserBack';
window.addEventListener('keydown', (e) => {
  if (!isBackKey(e)) return;
  e.preventDefault();
  if (e.repeat || backTimer) return;
  longDone = false;
  backTimer = setTimeout(() => {
    longDone = true;
    app.longBack();
  }, 1000);
});
window.addEventListener('keyup', (e) => {
  if (!isBackKey(e)) return;
  e.preventDefault();
  if (backTimer) clearTimeout(backTimer);
  backTimer = null;
  if (!longDone) app.back();
});
// Ratón: el botón derecho es Atrás.
window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  app.back();
});
// Rueda del ratón: recorre los elementos como las flechas.
let wheelAt = 0;
window.addEventListener(
  'wheel',
  (e) => {
    if ((e.target as HTMLElement | null)?.closest?.('[data-own-keys]')) return;
    const now = Date.now();
    if (now - wheelAt < 180) return;
    wheelAt = now;
    const key = e.deltaY > 0 ? 'ArrowDown' : 'ArrowUp';
    const a = document.activeElement as HTMLElement | null;
    const target = a && a !== document.body && scope().contains(a) ? a : null;
    (target ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    void show;
  },
  { passive: true },
);

if (Capacitor.isNativePlatform()) {
  // En Android TV el Atrás del mando llega como «backButton» (no como tecla).
  void CapApp.addListener('backButton', () => app.back());
  void CapApp.addListener('appStateChange', ({ isActive }) => {
    suspendAll(!isActive);
    if (!isActive) app.save.flush();
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) app.save.flush();
  suspendAll(document.hidden);
});

// Comprobación discreta de actualizaciones (como mucho una vez al día, sin interrumpir).
if (!prueba) setTimeout(() => {
  warmFx();
  prewarm([1, 2, 3, 4, 5, 6].map((v) => dieSvg(v, 120)));
}, 1200);
if (!prueba) setTimeout(() => void checkForUpdate(app.save).then(() => app.current?.refresh?.()), 5000);

// Acceso para pruebas automáticas en el navegador.
(window as unknown as { __mesa: App }).__mesa = app;

// Si la app se cerró con móviles en la mesa, se abre ya el servidor: los móviles dejan de ver
// «Reconectando…» y vuelven a «Sigues en la mesa» sin esperar a que se prepare otra partida.
if (!prueba && getHub().hasCarry()) void startServer(getHub()).catch(() => undefined);
