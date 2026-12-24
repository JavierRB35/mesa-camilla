/**
 * Partidas enteras con móviles de mentira, en el navegador. Para comprobar que en cada juego el
 * turno pasa por todos, que la partida no se para y qué diría la voz (con sus segundos).
 *
 * No forma parte de `npm test`: necesita Chrome y playwright-core, que no es dependencia del proyecto.
 *
 *   npm i --no-save playwright-core
 *   npm run dev -- --port 5199 --host 127.0.0.1          (en otra terminal)
 *   node scripts/moviles-de-prueba.mjs ahorcado:3,escoba:3,siete:6 [segundos] [voz] [ms entre toques]
 *
 * `voz`: relata (por defecto), importante o no. Variables: PORT (5199), CHROME (/usr/bin/google-chrome),
 * OUT (carpeta para las transcripciones y las capturas; por defecto, la temporal del sistema).
 *
 * Cada móvil es una página de verdad de /movil/ que toca un botón al azar; la tele acepta los
 * diálogos y los «siguiente». Una sola tele por servidor de Vite: las peticiones de los móviles
 * llegan a todas las pestañas de tele abiertas en ese servidor.
 * Límites: no arrastra (Sopa de letras) y coloca mal la flota; con toques al azar hay juegos que no
 * llegan al final en el tiempo dado. Lo que importa es que no salga PARADA.
 */
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
const OUT = process.env.OUT || tmpdir();
const BASE = 'http://127.0.0.1:' + (process.env.PORT || '5199');
const NAMES = ['Mar', 'Javi', 'Lucía', 'Paco', 'Carmen', 'Antonio'];
const SKIP = /levant|menú|ayuda|cómo jugar|reglas|pausa|quitar|desconect|pantalla/i;
async function launch() {
  return chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
}
/** Abre la tele con un guardado limpio y la voz en `voice`; recoge lo que diría la voz. */
async function openTv(browser, voice = 'relata') {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const tv = await ctx.newPage();
  const errs = [];
  tv.on('pageerror', (e) => errs.push(String(e)));
  await tv.addInitScript((voice) => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('mesacamilla.save.v1', JSON.stringify({ version: 3, settings: { voice, speed: 'rapida', sfx: false, ambient: false, party: 'ninguno' }, tables: [], profiles: [] }));
    }
  }, voice);
  await tv.goto(BASE + '/');
  await tv.waitForFunction(() => !!window.__mesa);
  await tv.evaluate(async () => {
    const v = await import('/src/core/voice.ts');
    window.__dicho = [];
    window.__t0 = performance.now();
    v.setVoiceSink((t) => window.__dicho.push([((performance.now() - window.__t0) / 1000).toFixed(1), t]));
  });
  return { tv, errs, ctx };
}
async function startGame(tv, game, n, extra = {}) {
  await tv.evaluate(async ({ game, n, extra, NAMES }) => {
    const app = window.__mesa;
    const { meta } = await import('/src/games/meta.ts');
    const setup = await import('/src/screens/setup.ts');
    const variants = {};
    for (const v of meta(game).variants) variants[v.key] = v.def;
    Object.assign(variants, { movil: 'si' }, extra);
    const seats = Array.from({ length: n }, (_, i) => ({ kind: 'persona', name: NAMES[i], identity: i }));
    window.__dicho.length = 0; window.__t0 = performance.now();
    void setup.playAgain(app, { game, seats, teams: null, variants, quick: true });
  }, { game, n, extra, NAMES });
  await tv.waitForFunction(() => !!window.__mesa.current?.phones?.hub, null, { timeout: 8000 });
}
async function joinPhones(browser, tv, n) {
  const phones = [];
  for (let i = 0; i < n; i++) {
    const inv = await tv.evaluate((i) => window.__mesa.current.phones.hub.invite(i), i);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/movil/#i=${inv}`);
    phones.push(p);
    const ok = tv.locator('button', { hasText: 'Vincular' });
    await ok.waitFor({ timeout: 8000 });
    await ok.click();
    await tv.waitForTimeout(350);
  }
  return phones;
}
/** Un toque al azar en cada móvil; en la tele, acepta diálogos y botones de «siguiente». */
async function tick(tv, phones, rnd) {
  for (const p of phones) {
    await p.evaluate(({ r, skip }) => {
      const re = new RegExp(skip, 'i');
      const inp = document.querySelector('input[type=text]:not(#tv-code)');
      if (inp && !inp.value) { inp.value = 'Ana'; inp.dispatchEvent(new Event('input', { bubbles: true })); }
      const els = [...document.querySelectorAll('button, [role=button], .card, [onclick]')].filter((b) => !b.disabled && b.offsetParent && !b.classList.contains('fs-btn') && !re.test(b.textContent || '') && !re.test(b.getAttribute('aria-label') || ''));
      const pref = els.filter((b) => /al azar|listo|lista|empezar|confirmar|anunciar|vale/i.test(b.textContent || ''));
      if (pref.length && r < 0.5) pref[0].click();
      else if (els.length) els[Math.floor(r * els.length)].click();
    }, { r: rnd(), skip: SKIP.source }).catch(() => undefined);
  }
  await tv.evaluate((skip) => {
    const re = new RegExp(skip, 'i');
    const app = window.__mesa;
    const dlg = [...document.querySelectorAll('.dialog, .modal, [role=dialog]')].pop();
    const scope = app.hasDialog() ? (dlg || document) : document.querySelector('.actions') || document;
    const bs = [...scope.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent && !b.classList.contains('fs-btn') && !re.test(b.textContent || ''));
    const pick = bs.find((b) => b.hasAttribute('data-autofocus')) || bs.find((b) => /primary|big|ok/.test(b.className)) ;
    if (pick && (app.hasDialog() || /siguiente|entendido|seguir|empezar|jugar|ronda|mano|palabra|repartir|contin/i.test(pick.textContent))) pick.click();
  }, SKIP.source).catch(() => undefined);
}
const snap = (tv) => tv.evaluate(() => {
  const v = window.__mesa.current;
  const s = v?.state;
  return { game: !!v?.phones, turn: s?.turn ?? null, phase: s?.phase ?? null, hash: s ? JSON.stringify(s).length + ':' + JSON.stringify(s).slice(-200) : 'none', dialog: window.__mesa.hasDialog(), diploma: !!document.querySelector('.diploma, .big') && !v?.phones, panel: document.querySelector('.msg')?.textContent ?? '', paused: !!v?.phones?.hub?.paused };
});
function rng(seed) { let x = seed; return () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648); }

/** Juega una partida entera con móviles que tocan al azar. Devuelve qué pasó. */
async function play(browser, game, n, { seconds = 120, voice = 'relata', seed = 1, extra = {}, pace = 250 } = {}) {
  const { tv, errs, ctx } = await openTv(browser, voice);
  const out = { game, n, voice, ended: false, stalled: false, turns: {}, changes: 0, secs: 0, errs };
  let phones = [];
  try {
    await startGame(tv, game, n, extra);
    await tv.waitForTimeout(500);
    phones = await joinPhones(browser, tv, n);
    const rnd = rng(seed);
    const t0 = Date.now();
    let last = '', lastChange = Date.now();
    while (Date.now() - t0 < seconds * 1000) {
      await tick(tv, phones, rnd);
      await tv.waitForTimeout(pace);
      const s = await snap(tv);
      if (!s.game) { out.ended = true; break; }
      if (s.hash !== last) { last = s.hash; lastChange = Date.now(); out.changes++; if (s.turn !== null && typeof s.turn === 'number') out.turns[s.turn] = (out.turns[s.turn] || 0) + 1; }
      else if (Date.now() - lastChange > 40000) { out.stalled = true; out.where = s; break; }
    }
    out.secs = Math.round((Date.now() - t0) / 1000);
    if (out.ended) await tv.waitForTimeout(2500);
    out.dicho = await tv.evaluate(() => window.__dicho);
    out.final = await tv.evaluate(() => document.querySelector('.big')?.textContent ?? '');
    if (out.stalled || !out.ended) { await tv.screenshot({ path: `${OUT}/stall-${game}.png` }); for (let i = 0; i < phones.length; i++) await phones[i].screenshot({ path: `${OUT}/stall-${game}-m${i}.png` }); out.phonesDump = []; for (const p of phones) out.phonesDump.push(await p.evaluate(() => document.body.innerText.slice(0, 160).replace(/\n+/g, ' | ') + ' ## ' + [...document.querySelectorAll('button, [role=button], .card, [onclick]')].filter((b) => !b.disabled && b.offsetParent).map((b) => (b.className + ':' + (b.getAttribute('aria-label') || b.textContent || '').slice(0, 18))).join(' ; '))); }
  } catch (e) { out.error = String(e).slice(0, 300); }
  for (const p of phones) await p.context().close();
  await ctx.close();
  return out;
}

const [games = 'ahorcado:3', secs = '120', voice = 'relata', pace = '250'] = process.argv.slice(2);
const browser = await launch();
for (const g of games.split(',')) {
  const [game, n = '3'] = g.split(':');
  const r = await play(browser, game, Number(n), { seconds: Number(secs), voice, pace: Number(pace) });
  writeFileSync(`${OUT}/partida-${game}-${r.n}-${voice}.json`, JSON.stringify(r, null, 1));
  console.log(game, `n=${r.n}`, r.ended ? 'FIN' : r.stalled ? 'PARADA' : 'sin acabar', `${r.secs}s`, `cambios=${r.changes}`, `turnos=${JSON.stringify(r.turns)}`, `frases=${r.dicho?.length ?? '-'}`, r.error ?? '', r.errs?.length ? `ERROR ${r.errs[0]}` : '', r.where ? JSON.stringify(r.where.panel) : '');
}
await browser.close();
