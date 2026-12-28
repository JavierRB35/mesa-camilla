/**
 * Festejos (encargo 4.1): efectos cortos de dibujo animado en los grandes momentos.
 *  - Como mucho 1,5 s y 16 piezas pequeñas horneadas (imágenes), solo transform y opacity.
 *  - Nunca de fondo ni en los menús. Al terminar, todo queda quieto.
 *  - Ajuste «Efectos de fiesta»: muchos, pocos (solo ganar y bingo) o ninguno.
 */
import { svgUrl } from './bake';

export type Party = 'muchos' | 'pocos' | 'ninguno';
let level: Party = 'muchos';
let layer: HTMLElement | null = null;

export function setParty(p: Party): void {
  level = p;
}
export function setFxLayer(el: HTMLElement): void {
  layer = el;
}

const FIESTA = ['#26A69A', '#F26B5B', '#F7D046', '#4FA3E0', '#E2557C', '#7CCB8F'];

function allowed(big: boolean): boolean {
  if (level === 'ninguno') return false;
  if (level === 'pocos') return big;
  return true;
}

const cache = new Map<string, string>();
function piece(kind: 'confeti' | 'serpentina' | 'estrella' | 'pluma' | 'nube', color: string): string {
  const k = kind + color;
  let u = cache.get(k);
  if (u) return u;
  let svg = '';
  switch (kind) {
    case 'confeti':
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="18" viewBox="0 0 28 18"><rect x="1" y="1" width="26" height="16" rx="3" fill="${color}" stroke="#2B211B" stroke-width="2"/></svg>`;
      break;
    case 'serpentina':
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="90" viewBox="0 0 34 90"><path d="M17 4 C 4 16, 30 28, 17 40 C 4 52, 30 64, 17 86" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round"/></svg>`;
      break;
    case 'estrella':
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><polygon points="24,2 30,18 46,18 33,28 38,45 24,35 10,45 15,28 2,18 18,18" fill="${color}" stroke="#2B211B" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
      break;
    case 'pluma':
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="80" viewBox="0 0 40 80"><path d="M20 4 C 36 22, 34 54, 20 74 C 6 54, 4 22, 20 4 Z" fill="#FFFDF5" stroke="#2B211B" stroke-width="2.5"/><path d="M20 10 L20 78" stroke="#8A7B60" stroke-width="2"/></svg>`;
      break;
    case 'nube':
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="70" viewBox="0 0 120 70"><path d="M20 60 C 0 60, 0 34, 22 34 C 22 12, 52 6, 60 24 C 70 8, 100 14, 96 36 C 118 36, 118 60, 98 60 Z" fill="#FFFFFF" stroke="#2B211B" stroke-width="3"/></svg>`;
      break;
  }
  u = svgUrl(svg);
  cache.set(k, u);
  return u;
}

/** Decodifica las piezas de fiesta al arrancar (ver prewarm en bake.ts). */
export function warmFx(): void {
  const urls = [...FIESTA.flatMap((c) => [piece('confeti', c), piece('serpentina', c), piece('estrella', c)]), piece('pluma', ''), piece('nube', '')];
  for (const u of urls) {
    const el = new Image();
    el.src = u;
    void el.decode?.().catch(() => undefined);
    warmed.push(el);
  }
}
const warmed: HTMLImageElement[] = [];

function img(url: string, x: number, y: number): HTMLImageElement {
  const el = new Image();
  el.src = url;
  el.className = 'fx';
  el.style.transform = `translate(${x}px, ${y}px)`;
  layer?.append(el);
  return el;
}

function rand(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

/** Lluvia de papel picado (y serpentinas) desde arriba, en una zona. */
export function confetti(colors = FIESTA, area = { x: 200, y: 0, w: 1520, h: 900 }, big = true, n = 16): void {
  if (!allowed(big) || !layer) return;
  for (let i = 0; i < Math.min(16, n); i++) {
    const kind = i % 4 === 0 ? 'serpentina' : 'confeti';
    const x = area.x + rand(0, area.w);
    const el = img(piece(kind, colors[i % colors.length]), x, area.y - 60);
    const dy = area.h * rand(0.6, 1);
    const dx = rand(-120, 120);
    const rot = rand(-360, 360);
    el.animate(
      [
        { transform: `translate(${x}px, ${area.y - 60}px) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${x + dx * 0.6}px, ${area.y + dy * 0.6}px) rotate(${rot * 0.6}deg)`, opacity: 1, offset: 0.7 },
        { transform: `translate(${x + dx}px, ${area.y + dy}px) rotate(${rot}deg)`, opacity: 0 },
      ],
      { duration: rand(1100, 1450), delay: rand(0, 50), easing: 'ease-in', fill: 'forwards' },
    ).finished.then(() => el.remove(), () => el.remove());
  }
}

/** Cuatro copos: llega el invierno. */
export function snowfall(): void {
  if (!allowed(false) || !layer) return;
  for (let i = 0; i < 16; i++) {
    const x = 90 + (i / 16) * 1740 + rand(-40, 40);
    const y = rand(60, 260);
    const k = rand(0.5, 1.15);
    const el = img(FLAKE, x, y);
    el.animate(
      [
        { transform: `translate(${x}px, ${y - 160}px) scale(${k}) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${x + 34}px, ${y + 120}px) scale(${k}) rotate(60deg)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${x - 26}px, ${y + 400}px) scale(${k}) rotate(120deg)`, opacity: 1, offset: 0.72 },
        { transform: `translate(${x + 14}px, ${y + 640}px) scale(${k}) rotate(180deg)`, opacity: 0 },
      ],
      { duration: rand(1200, 1450), delay: rand(0, 50), easing: 'linear', fill: 'both' },
    ).finished.then(() => el.remove(), () => el.remove());
  }
}
/** Dieciséis goterones, una sola vez: empieza un verano lluvioso. */
export function rainfall(): void {
  if (!allowed(false) || !layer) return;
  for (let i = 0; i < 16; i++) {
    const x = 120 + (i / 16) * 1740 + rand(-40, 40);
    const k = rand(0.7, 1.3);
    const el = img(DROP, x, -120);
    el.animate(
      [
        { transform: `translate(${x}px, -120px) scale(${k})`, opacity: 1 },
        { transform: `translate(${x - 300}px, 1000px) scale(${k})`, opacity: 0.7 },
      ],
      { duration: rand(620, 820), delay: rand(0, 620), easing: 'linear', fill: 'both' },
    ).finished.then(() => el.remove(), () => el.remove());
  }
}
const DROP = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="44" height="110" viewBox="0 0 44 110"><path d="M36 6L10 102" stroke="#2F73B8" stroke-width="14" stroke-linecap="round"/><path d="M36 6L10 102" stroke="#DDF1FF" stroke-width="8" stroke-linecap="round"/></svg>`);
const FLAKE = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="58" height="58" viewBox="0 0 58 58"><g stroke-linecap="round" fill="none">${['#2F73B8', '#FFFFFF'].map((c, i) => [0, 60, 120].map((a) => `<path d="M29 6V52M22 11L29 18L36 11M22 47L29 40L36 47" stroke="${c}" stroke-width="${i ? 4 : 9}" transform="rotate(${a} 29 29)"/>`).join('')).join('')}</g></svg>`);

/** Un cohete que se abre: doce chispas que salen en rueda, se estiran y caen un poco. */
export function firework(x: number, y: number, k = 0): void {
  if (!allowed(true) || !layer) return;
  const c = FIESTA[(k * 2 + 1) % FIESTA.length];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 360 + k * 11;
    const el = img(spark(i % 2 ? c : '#F7D046'), x - 45, y - 9);
    const r = i % 2 ? 190 : 125;
    const dx = Math.cos((a * Math.PI) / 180);
    const dy = Math.sin((a * Math.PI) / 180);
    const at = (d: number, down: number, s: number) => `translate(${(x - 45 + dx * d).toFixed(1)}px, ${(y - 9 + dy * d + down).toFixed(1)}px) rotate(${a}deg) scale(${s})`;
    el.animate(
      [
        { transform: at(8, 0, 0.2), opacity: 1 },
        { transform: at(r * 0.8, 0, 1.15), opacity: 1, offset: 0.35 },
        { transform: at(r, 10, 0.9), opacity: 1, offset: 0.65 },
        { transform: at(r * 1.08, 44, 0.3), opacity: 0 },
      ],
      { duration: 1050, easing: 'ease-out', fill: 'forwards' },
    ).finished.then(() => el.remove(), () => el.remove());
  }
}
const spark = (c: string): string => svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="90" height="18" viewBox="0 0 90 18"><path d="M3 9Q58 0 80 2Q88 9 80 16Q58 18 3 9Z" fill="${c}"/><ellipse cx="74" cy="9" rx="11" ry="5" fill="#FFFFFF"/></svg>`);

/** Estrellitas alrededor de un punto (comer en el parchís, coronar). */
export function stars(x: number, y: number, big = false): void {
  if (!allowed(big) || !layer) return;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const el = img(piece('estrella', FIESTA[i % FIESTA.length]), x - 24, y - 24);
    const r = rand(70, 110);
    el.animate(
      [
        { transform: `translate(${x - 24}px, ${y - 24}px) scale(.3)`, opacity: 1 },
        { transform: `translate(${x - 24 + Math.cos(a) * r}px, ${y - 24 + Math.sin(a) * r}px) scale(1)`, opacity: 1, offset: 0.6 },
        { transform: `translate(${x - 24 + Math.cos(a) * r * 1.2}px, ${y - 24 + Math.sin(a) * r * 1.2}px) scale(.8)`, opacity: 0 },
      ],
      { duration: 900, easing: 'ease-out', fill: 'forwards' },
    ).finished.then(() => el.remove(), () => el.remove());
  }
}

/** Plumas que caen en vaivén (caer en la oca). */
export function feathers(x: number, y: number): void {
  if (!allowed(false) || !layer) return;
  for (let i = 0; i < 3; i++) {
    const x0 = x - 20 + (i - 1) * 50;
    const el = img(piece('pluma', '#fff'), x0, y - 120);
    el.animate(
      [
        { transform: `translate(${x0}px, ${y - 140}px) rotate(-25deg)`, opacity: 0 },
        { transform: `translate(${x0 + 30}px, ${y - 90}px) rotate(20deg)`, opacity: 1, offset: 0.25 },
        { transform: `translate(${x0 - 25}px, ${y - 40}px) rotate(-20deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${x0 + 20}px, ${y + 10}px) rotate(15deg)`, opacity: 1, offset: 0.8 },
        { transform: `translate(${x0}px, ${y + 40}px) rotate(0deg)`, opacity: 0 },
      ],
      { duration: 1400, delay: i * 80, easing: 'ease-in-out', fill: 'forwards' },
    ).finished.then(() => el.remove(), () => el.remove());
  }
}

/** Nubecilla dibujada (pozo, cárcel). */
export function cloud(x: number, y: number): void {
  if (!allowed(false) || !layer) return;
  const el = img(piece('nube', '#fff'), x - 60, y - 70);
  el.animate(
    [
      { transform: `translate(${x - 60}px, ${y - 50}px) scale(.5)`, opacity: 0 },
      { transform: `translate(${x - 60}px, ${y - 80}px) scale(1)`, opacity: 1, offset: 0.3 },
      { transform: `translate(${x - 60}px, ${y - 100}px) scale(1.1)`, opacity: 0 },
    ],
    { duration: 1200, easing: 'ease-out', fill: 'forwards' },
  ).finished.then(() => el.remove(), () => el.remove());
}

/** Bocadillo de cómic («¡ZAS!», «¡Ay!»): nunca tapa más de 1 s. */
export function bubble(text: string, x: number, y: number, big = false): void {
  if (!allowed(big) || !layer) return;
  const el = document.createElement('div');
  el.className = 'bubble';
  el.textContent = text;
  el.style.transform = `translate(${x}px, ${y}px)`;
  layer.append(el);
  el.animate(
    [
      { transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(.4) rotate(-8deg)`, opacity: 0 },
      { transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(1.1) rotate(-4deg)`, opacity: 1, offset: 0.2 },
      { transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(1) rotate(-4deg)`, opacity: 1, offset: 0.75 },
      { transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(1) rotate(-4deg)`, opacity: 0 },
    ],
    { duration: 1000, easing: 'ease-out', fill: 'forwards' },
  ).finished.then(() => el.remove(), () => el.remove());
}

/** Pequeño salto de un elemento (fichas ganadoras en ola, golpe de dominó). */
export function hop(el: HTMLElement, delay = 0, height = 30, big = false): void {
  if (!allowed(big)) return;
  const base = el.style.transform || '';
  el.animate(
    [
      { transform: `${base} translateY(0)` },
      { transform: `${base} translateY(${-height}px)`, offset: 0.4 },
      { transform: `${base} translateY(0)`, offset: 0.8 },
      { transform: `${base} translateY(${-height * 0.2}px)`, offset: 0.9 },
      { transform: `${base} translateY(0)` },
    ],
    { duration: 600, delay, easing: 'ease-out' },
  );
}

export const PARTY_COLORS = FIESTA;
