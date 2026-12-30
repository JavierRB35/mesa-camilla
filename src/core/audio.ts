/**
 * Sonido sintetizado con Web Audio (sin archivos ni licencias). Efectos cortos de madera, dados,
 * papel, latón…, un ambiente flojito por juego (el sonido no gasta gráfica: puede sonar continuo)
 * y melodías cortas de fiesta. Todo lo que suena también se ve escrito.
 */

export type Sfx =
  | 'click' | 'move' | 'toc' | 'dice' | 'door' | 'zas' | 'clic' | 'bell' | 'quack' | 'water' | 'tavern'
  | 'well' | 'bolt' | 'organ' | 'slide' | 'clac' | 'crown' | 'shuffle' | 'thud' | 'knock' | 'slam'
  | 'swish' | 'clonc' | 'chalk' | 'cascade' | 'drum' | 'ball' | 'glass' | 'paper' | 'stamp' | 'whistle'
  | 'xylo' | 'horn' | 'applause' | 'nope' | 'rebuzno';

export type Tune = 'pasodoble' | 'fanfare' | 'short';
export type Ambient = 'parchis' | 'oca' | 'damas' | 'domino' | 'raya' | 'bingo' | 'mentiroso' | 'partidas' | 'mercado' | 'diferencias' | 'cuenta' | 'oveja' | 'entendedor' | 'veo' | 'tinta' | 'intruso' | 'cambio' | 'sopa' | 'poker' | 'escoba' | 'cinquillo' | 'siete' | 'burro' | 'pocha' | 'chinchon' | 'impostor' | 'ahorcado' | 'tarta' | 'ciegas' | 'aeropuerto' | 'aventura' | 'flota' | 'tute' | 'chinas' | 'hotel' | null;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let sfxGain: GainNode | null = null;
let ambGain: GainNode | null = null;
let musGain: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
const vol = { sfx: 0.8, amb: 0.18, mus: 0.5 };
let ambient: Ambient = null;
let ambTimer: ReturnType<typeof setInterval> | null = null;
let ambNodes: AudioNode[] = [];
let ambNext = 0;
let ducked = false;
let bgMusic = false;
let musicBeat = 0;
const last: Record<string, number> = {};

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC({ latencyHint: 'interactive' });
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.ratio.value = 4;
  comp.connect(ctx.destination);
  master = ctx.createGain();
  master.connect(comp);
  sfxGain = ctx.createGain();
  sfxGain.gain.value = vol.sfx;
  sfxGain.connect(master);
  ambGain = ctx.createGain();
  ambGain.gain.value = vol.amb;
  ambGain.connect(master);
  musGain = ctx.createGain();
  musGain.gain.value = vol.mus;
  musGain.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const ch = noiseBuf.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  return ctx;
}

export function unlockAudio(): void {
  const c = ensure();
  if (c && c.state === 'suspended') void c.resume();
}

export function setVolumes(o: { sfx: boolean; ambient: boolean; music: boolean; clear: boolean }): void {
  vol.sfx = o.sfx ? (o.clear ? 0.45 : 0.8) : 0;
  vol.amb = o.ambient ? (o.clear ? 0.06 : 0.18) : 0;
  vol.mus = o.sfx ? (o.clear ? 0.3 : 0.5) : 0;
  bgMusic = o.music;
  if (!ctx) return;
  sfxGain?.gain.setTargetAtTime(vol.sfx, ctx.currentTime, 0.05);
  ambGain?.gain.setTargetAtTime(ducked ? vol.amb * 0.2 : vol.amb, ctx.currentTime, 0.2);
  musGain?.gain.setTargetAtTime(vol.mus, ctx.currentTime, 0.05);
  if (!vol.amb) stopAmbient();
  else if (ambient && !ambTimer) startAmbient(ambient);
}

/** La voz narradora baja el ambiente mientras habla. */
export function duck(on: boolean): void {
  ducked = on;
  if (ctx && ambGain) ambGain.gain.setTargetAtTime(on ? vol.amb * 0.2 : vol.amb, ctx.currentTime, 0.15);
}

interface ToneOpts { type?: OscillatorType; gain?: number; dest?: AudioNode; attack?: number; glide?: number }

function tone(freq: number, at: number, dur: number, o: ToneOpts = {}): void {
  const c = ctx!;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, at);
  if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide, at + dur);
  const a = o.attack ?? 0.005;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.3, at + a);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(o.dest ?? sfxGain!);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

function noise(at: number, dur: number, o: { freq?: number; q?: number; gain?: number; type?: BiquadFilterType; sweepTo?: number; attack?: number; dest?: AudioNode } = {}): void {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.frequency.setValueAtTime(o.freq ?? 1200, at);
  if (o.sweepTo) f.frequency.exponentialRampToValueAtTime(o.sweepTo, at + dur);
  f.Q.value = o.q ?? 1;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.3, at + (o.attack ?? 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(o.dest ?? sfxGain!);
  src.start(at, Math.random() * 1.5);
  src.stop(at + dur + 0.05);
}

function knock(at: number, freq = 180, gain = 0.25, dest?: AudioNode): void {
  tone(freq, at, 0.12, { type: 'triangle', gain, glide: freq * 0.8, dest });
  tone(freq * 2.3, at, 0.05, { gain: gain * 0.4, dest });
  noise(at, 0.06, { freq: freq * 3.5, q: 2, gain: gain * 0.7, dest });
}

function bell(freq: number, at: number, dur = 1.2, gain = 0.16, dest?: AudioNode): void {
  tone(freq, at, dur, { gain, dest });
  tone(freq * 2.76, at, dur * 0.5, { gain: gain * 0.35, dest });
  tone(freq * 5.4, at, dur * 0.25, { gain: gain * 0.15, dest });
}

export function play(name: Sfx): void {
  if (vol.sfx <= 0) return;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const now = c.currentTime;
  if (now - (last[name] ?? -1) < 0.03) return;
  last[name] = now;
  const t = now + 0.01;
  switch (name) {
    case 'click':
      noise(t, 0.04, { freq: 3200, q: 4, gain: 0.18 });
      break;
    case 'move':
      noise(t, 0.05, { freq: 2400, q: 3, gain: 0.08 });
      break;
    case 'toc':
      knock(t, 300, 0.2);
      break;
    case 'dice':
      for (let i = 0; i < 6; i++) noise(t + i * 0.045 + Math.random() * 0.02, 0.05, { freq: 900 + Math.random() * 600, q: 3, gain: 0.16 });
      knock(t + 0.36, 150, 0.3);
      knock(t + 0.46, 200, 0.18);
      break;
    case 'door':
      noise(t, 0.35, { freq: 300, q: 0.8, gain: 0.14, type: 'lowpass', sweepTo: 900, attack: 0.05 });
      knock(t + 0.3, 110, 0.25);
      break;
    case 'zas':
      knock(t, 120, 0.35);
      noise(t + 0.05, 0.22, { freq: 2000, q: 0.8, gain: 0.22, type: 'highpass', sweepTo: 6000 });
      break;
    case 'whistle':
      tone(1800, t, 0.5, { gain: 0.08, glide: 500 });
      break;
    case 'clic':
      knock(t, 520, 0.18);
      knock(t + 0.08, 620, 0.16);
      break;
    case 'bell':
      bell(1318, t, 1.1, 0.14);
      break;
    case 'quack':
      for (const d of [0, 0.16]) {
        tone(420, t + d, 0.13, { type: 'sawtooth', gain: 0.07, glide: 300 });
        noise(t + d, 0.12, { freq: 900, q: 4, gain: 0.08 });
      }
      break;
    case 'rebuzno':
      // Un rebuzno corto: «ii-aa, ii-aa», agudo y grave.
      for (const d of [0, 0.42]) {
        tone(880, t + d, 0.16, { type: 'sawtooth', gain: 0.06, glide: 700 });
        tone(260, t + d + 0.17, 0.22, { type: 'sawtooth', gain: 0.08, glide: 200 });
        noise(t + d + 0.17, 0.2, { freq: 600, q: 3, gain: 0.05 });
      }
      break;
    case 'water':
      for (let i = 0; i < 8; i++) tone(600 + Math.random() * 700, t + i * 0.05, 0.06, { gain: 0.05, glide: 900 + Math.random() * 400 });
      noise(t, 0.5, { freq: 700, q: 0.7, gain: 0.07, type: 'lowpass' });
      break;
    case 'tavern':
      noise(t, 0.3, { freq: 300, gain: 0.1, type: 'lowpass', sweepTo: 800 });
      bell(2600, t + 0.3, 0.3, 0.05);
      bell(2900, t + 0.38, 0.3, 0.05);
      break;
    case 'well':
      tone(300, t, 0.35, { gain: 0.12, glide: 120 });
      noise(t + 0.25, 0.45, { freq: 500, q: 2, gain: 0.12, type: 'lowpass' });
      tone(300, t + 0.3, 0.6, { gain: 0.04, glide: 120 });
      break;
    case 'bolt':
      noise(t, 0.05, { freq: 3000, q: 6, gain: 0.25 });
      noise(t + 0.12, 0.05, { freq: 2200, q: 6, gain: 0.3 });
      tone(160, t + 0.12, 0.2, { type: 'square', gain: 0.04 });
      break;
    case 'organ':
      [[196, 0], [185, 0.3], [147, 0.6]].forEach(([f, d]) => {
        tone(f, t + d, 0.35, { type: 'sawtooth', gain: 0.06 });
        tone(f * 2, t + d, 0.35, { type: 'triangle', gain: 0.05 });
      });
      tone(1046, t + 1.05, 0.12, { type: 'triangle', gain: 0.08 });
      tone(1318, t + 1.15, 0.15, { type: 'triangle', gain: 0.08 });
      break;
    case 'slide':
      noise(t, 0.25, { freq: 600, q: 1.2, gain: 0.12, sweepTo: 1000, attack: 0.04 });
      knock(t + 0.22, 240, 0.12);
      break;
    case 'clac':
      knock(t, 420, 0.3);
      noise(t, 0.03, { freq: 4000, q: 4, gain: 0.2 });
      break;
    case 'crown':
      knock(t, 420, 0.2);
      knock(t + 0.07, 520, 0.2);
      bell(1568, t + 0.15, 0.9, 0.12);
      break;
    case 'shuffle':
      for (let i = 0; i < 10; i++) knock(t + i * 0.06 + Math.random() * 0.03, 500 + Math.random() * 300, 0.07);
      break;
    case 'thud':
      knock(t, 140, 0.35);
      break;
    case 'knock':
      knock(t, 160, 0.3);
      knock(t + 0.18, 160, 0.3);
      break;
    case 'slam':
      knock(t, 100, 0.5);
      noise(t, 0.12, { freq: 400, gain: 0.3, type: 'lowpass' });
      break;
    case 'swish':
      noise(t, 0.1, { freq: 1500, q: 0.8, gain: 0.05, sweepTo: 2500 });
      break;
    case 'clonc':
      knock(t, 210, 0.35);
      knock(t + 0.09, 260, 0.12);
      break;
    case 'chalk':
      noise(t, 0.4, { freq: 5000, q: 2, gain: 0.08, sweepTo: 7000 });
      [523, 659, 784].forEach((f) => tone(f, t + 0.4, 0.8, { type: 'triangle', gain: 0.08 }));
      break;
    case 'xylo':
      [523, 587, 659, 784, 880, 1046].forEach((f, i) => tone(f, t + i * 0.08, 0.3, { type: 'triangle', gain: 0.12 }));
      break;
    case 'cascade':
      for (let i = 0; i < 14; i++) knock(t + i * 0.04, 250 + Math.random() * 300, 0.12);
      break;
    case 'drum':
      for (let i = 0; i < 12; i++) knock(t + i * 0.06, 350 + Math.random() * 200, 0.06);
      noise(t, 0.8, { freq: 600, q: 0.6, gain: 0.06, type: 'lowpass' });
      break;
    case 'ball':
      knock(t, 520, 0.18);
      knock(t + 0.12, 560, 0.1);
      break;
    case 'glass':
      tone(3200, t, 0.15, { gain: 0.06 });
      noise(t, 0.03, { freq: 6000, q: 5, gain: 0.08 });
      break;
    case 'paper':
      noise(t, 0.25, { freq: 2500, q: 0.6, gain: 0.1, type: 'highpass', sweepTo: 5000 });
      break;
    case 'stamp':
      knock(t, 90, 0.5);
      break;
    case 'horn':
      tone(700, t, 0.5, { type: 'sawtooth', gain: 0.05, glide: 900 });
      noise(t, 0.4, { freq: 1500, q: 3, gain: 0.05 });
      break;
    case 'applause':
      for (let i = 0; i < 40; i++) noise(t + Math.random() * 1.6, 0.04, { freq: 1800 + Math.random() * 1500, q: 1.5, gain: 0.06 });
      break;
    case 'nope':
      tone(220, t, 0.15, { type: 'triangle', gain: 0.1 });
      break;
  }
}

/** Una campanita, más aguda cuanto mayor sea `n`: para rachas. */
export function campanita(n: number): void {
  if (vol.sfx <= 0) return;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const escala = [0, 2, 4, 7, 9];
  const k = Math.min(n, 11);
  bell(784 * 2 ** ((escala[k % 5] + 12 * Math.floor(k / 5)) / 12), c.currentTime + 0.01, 0.7, 0.11);
}

// ---------- Motores de hélice ----------
let zumbido: { osc: OscillatorNode[]; lfo: OscillatorNode; aire: AudioBufferSourceNode; filtro: BiquadFilterNode; g: GainNode; ga: GainNode } | null = null;
/** Ronroneo continuo: `gas` de 0 a 1 y `prisa`, lo que silba el aire. Con `null`, se calla. */
export function motores(gas: number | null, prisa = 0): void {
  const c = gas === null ? ctx : ensure();
  if (!c || !sfxGain) return;
  const t = c.currentTime;
  if (gas === null) {
    const z = zumbido;
    zumbido = null;
    if (!z) return;
    z.g.gain.setTargetAtTime(0, t, 0.12);
    z.ga.gain.setTargetAtTime(0, t, 0.12);
    for (const n of [...z.osc, z.lfo, z.aire]) n.stop(t + 0.8);
    return;
  }
  if (!zumbido) {
    const g = c.createGain();
    g.gain.value = 0;
    const filtro = c.createBiquadFilter();
    filtro.type = 'lowpass';
    // El batir de las palas: sube y baja el volumen.
    const late = c.createGain();
    late.gain.value = 0.75;
    const lfo = c.createOscillator();
    const hondo = c.createGain();
    hondo.gain.value = 0.25;
    lfo.connect(hondo).connect(late.gain);
    const osc = [1, 1.013, 2.02].map((k, j) => {
      const o = c.createOscillator();
      o.type = j === 2 ? 'triangle' : 'sawtooth';
      o.detune.value = Math.round(1200 * Math.log2(k));
      o.connect(filtro);
      o.start();
      return o;
    });
    filtro.connect(late).connect(g).connect(sfxGain);
    lfo.start();
    const aire = c.createBufferSource();
    aire.buffer = noiseBuf;
    aire.loop = true;
    const paso = c.createBiquadFilter();
    paso.type = 'bandpass';
    paso.frequency.value = 900;
    paso.Q.value = 0.5;
    const ga = c.createGain();
    ga.gain.value = 0;
    aire.connect(paso).connect(ga).connect(sfxGain);
    aire.start();
    zumbido = { osc, lfo, aire, filtro, g, ga };
  }
  const z = zumbido;
  for (const o of z.osc) o.frequency.setTargetAtTime(38 + 34 * gas, t, 0.15);
  z.lfo.frequency.setTargetAtTime(9 + 13 * gas, t, 0.15);
  z.filtro.frequency.setTargetAtTime(170 + 330 * gas, t, 0.15);
  const calla = ducked ? 0.55 : 1;
  z.g.gain.setTargetAtTime((0.03 + 0.075 * gas) * calla, t, 0.15);
  z.ga.gain.setTargetAtTime(0.05 * prisa * calla, t, 0.2);
}

/** Melodías cortas (4–5 s): pasodoble para el diploma y fanfarria de feria. */
export function tune(name: Tune): void {
  const c = ensure();
  if (!c || c.state !== 'running' || vol.mus <= 0) return;
  const t = c.currentTime + 0.05;
  const N = (n: string) => {
    const m: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const sharp = n.includes('#') ? 1 : 0;
    const oct = Number(n[n.length - 1]);
    return 440 * Math.pow(2, (m[n[0]] + sharp + (oct - 4) * 12 - 9) / 12);
  };
  const seq = (notes: [string, number][], beat: number, type: OscillatorType, gain: number) => {
    let at = t;
    for (const [n, d] of notes) {
      if (n !== '-') {
        tone(N(n), at, d * beat * 0.95, { type, gain, dest: musGain! });
        tone(N(n) / 2, at, d * beat * 0.6, { type: 'triangle', gain: gain * 0.4, dest: musGain! });
      }
      at += d * beat;
    }
  };
  if (name === 'pasodoble') {
    seq([['E4', 1], ['A4', 1], ['G#4', 0.5], ['A4', 0.5], ['B4', 1], ['C5', 1], ['B4', 0.5], ['A4', 0.5], ['G#4', 1], ['A4', 1], ['E5', 2], ['D5', 0.5], ['C5', 0.5], ['B4', 1], ['A4', 2]], 0.28, 'square', 0.05);
    // Bombo y platillo de pasodoble.
    for (let i = 0; i < 16; i++) {
      knock(t + i * 0.28, i % 2 ? 300 : 90, 0.12, musGain!);
    }
  } else if (name === 'fanfare') {
    seq([['C5', 0.5], ['C5', 0.5], ['C5', 0.5], ['G5', 1.5], ['E5', 0.5], ['G5', 0.5], ['C6', 2], ['-', 0.5], ['G5', 0.5], ['C6', 2]], 0.22, 'sawtooth', 0.04);
  } else {
    seq([['G4', 0.5], ['C5', 0.5], ['E5', 0.5], ['G5', 1.5]], 0.18, 'triangle', 0.08);
  }
}

// ---------- Ambiente ----------

function ambEvent(kind: Exclude<Ambient, null>, at: number): void {
  const d = ambGain!;
  switch (kind) {
    case 'parchis':
      // Reloj de pared (tic-tac) cada segundo.
      knock(at, 1800, 0.05, d);
      knock(at + 0.5, 1500, 0.04, d);
      break;
    case 'oca':
      // Chicharras: ráfagas de chirridos, y alguna golondrina.
      for (let i = 0; i < 6; i++) noise(at + i * 0.06, 0.05, { freq: 5200, q: 12, gain: 0.05, dest: d });
      if (Math.random() < 0.15) tone(3400, at + 0.3, 0.08, { gain: 0.03, glide: 4200, dest: d });
      break;
    case 'chinas':
    case 'damas':
      if (Math.random() < 0.25) bell(3000, at, 0.2, 0.015, d);
      break;
    case 'escoba':
    case 'cinquillo':
    case 'siete':
    case 'burro':
    case 'pocha':
    case 'chinchon':
    case 'tute':
    case 'domino':
      if (Math.random() < 0.35) bell(2600 + Math.random() * 800, at, 0.18, 0.02, d);
      if (Math.random() < 0.12) knock(at + 0.2, 200, 0.05, d);
      break;
    case 'hotel':
      // El mar de fondo y, de vez en cuando, el timbre de recepción.
      if (Math.random() < 0.3) noise(at, 0.9, { freq: 700, q: 0.6, gain: 0.02, dest: d });
      if (Math.random() < 0.05) bell(2300, at + 0.3, 0.3, 0.015, d);
      break;
    case 'aventura':
      // Una casa tranquila: el tictac del reloj y, de tarde en tarde, el cuco.
      if (Math.random() < 0.5) noise(at, 0.03, { freq: 2600, q: 6, gain: 0.03, dest: d });
      if (Math.random() < 0.02) {
        bell(784, at, 0.25, 0.02, d);
        bell(622, at + 0.3, 0.35, 0.02, d);
      }
      break;
    case 'aeropuerto':
      // Vestíbulo: el tilín de la megafonía y, a lo lejos, un avión.
      if (Math.random() < 0.06) {
        bell(1560, at, 0.4, 0.02, d);
        bell(1240, at + 0.35, 0.5, 0.02, d);
      }
      if (Math.random() < 0.08) noise(at, 1.4, { freq: 260, q: 0.7, gain: 0.05, dest: d });
      break;
    case 'raya':
      // Olla al fuego: burbujas.
      for (let i = 0; i < 3; i++) if (Math.random() < 0.6) tone(200 + Math.random() * 300, at + Math.random() * 0.8, 0.05, { gain: 0.04, glide: 500, dest: d });
      if (Math.random() < 0.08) bell(2400, at, 0.15, 0.02, d);
      break;
    case 'bingo':
      // Orquesta lejana: notas sueltas de verbena.
      if (Math.random() < 0.5) {
        const f = [392, 440, 494, 523, 587][Math.floor(Math.random() * 5)];
        tone(f, at, 0.5, { type: 'triangle', gain: 0.02, dest: d });
      }
      break;
    case 'mercado': case 'partidas': case 'diferencias': case 'cuenta': case 'oveja': case 'entendedor': case 'veo': case 'tinta': case 'intruso': case 'cambio': case 'sopa':
      // Lápiz sobre papel, de vez en cuando.
      if (Math.random() < 0.15) noise(at, 0.12, { freq: 3000, q: 2, gain: 0.02, dest: d });
      break;
    case 'poker':
    case 'flota':
    case 'impostor':
    case 'ahorcado':
    case 'tarta':
    case 'ciegas':
    case 'mentiroso':
      // Sobremesa tranquila: alguna cucharilla en la taza.
      if (Math.random() < 0.2) bell(3200 + Math.random() * 400, at, 0.12, 0.015, d);
      break;
  }
}

function phrase(at: number): void {
  const notes = [392, 440, 494, 523, 494, 440, 392, 330];
  notes.forEach((f, i) => tone(f, at + i * 0.4, 0.38, { type: 'triangle', gain: 0.025, dest: ambGain! }));
}

export function startAmbient(kind: Ambient): void {
  stopAmbient();
  ambient = kind;
  if (!kind || vol.amb <= 0) return;
  const c = ensure();
  if (!c) return;
  // Fondo continuo: murmullo (ruido filtrado en bucle).
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  const conf: Record<string, [number, number, number]> = {
    hotel: [520, 0.5, 0.06], parchis: [500, 0.6, 0.05], oca: [3000, 0.5, 0.02], damas: [450, 0.9, 0.12], domino: [600, 0.8, 0.14], raya: [300, 0.7, 0.05], bingo: [700, 0.7, 0.14], mentiroso: [800, 0.8, 0.1], partidas: [900, 0.8, 0.1], mercado: [900, 0.8, 0.1], diferencias: [900, 0.8, 0.1], cuenta: [900, 0.8, 0.1], oveja: [900, 0.8, 0.1], entendedor: [900, 0.8, 0.1], veo: [900, 0.8, 0.1], tinta: [900, 0.8, 0.1], intruso: [900, 0.8, 0.1], cambio: [900, 0.8, 0.1], sopa: [900, 0.8, 0.1], poker: [800, 0.8, 0.1], escoba: [600, 0.8, 0.14], cinquillo: [600, 0.8, 0.14], siete: [600, 0.8, 0.14], burro: [600, 0.8, 0.14], pocha: [600, 0.8, 0.14], chinchon: [600, 0.8, 0.14], impostor: [800, 0.8, 0.1], ahorcado: [800, 0.8, 0.1], tarta: [800, 0.8, 0.1], ciegas: [800, 0.8, 0.1], aeropuerto: [620, 0.6, 0.12], aventura: [420, 0.6, 0.05], flota: [300, 0.7, 0.05], tute: [600, 0.8, 0.14], chinas: [450, 0.9, 0.12],
  };
  const [freq, q, g0] = conf[kind];
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.value = g0;
  src.connect(f).connect(g).connect(ambGain!);
  src.start();
  ambNodes = [src, f, g];
  ambNext = c.currentTime + 0.2;
  ambTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    while (ambNext < ctx.currentTime + 1.2) {
      ambEvent(kind, ambNext);
      // Música de fondo (opcional, apagada por defecto): una frase suave cada 16 s.
      if (bgMusic && musicBeat++ % 16 === 0) phrase(ambNext);
      ambNext += 1;
    }
  }, 400);
}

export function stopAmbient(): void {
  if (ambTimer) clearInterval(ambTimer);
  ambTimer = null;
  for (const n of ambNodes) {
    try {
      (n as AudioBufferSourceNode).stop?.();
    } catch {
      /* ya parado */
    }
    n.disconnect();
  }
  ambNodes = [];
}

/** Al salir de la app (pausa de Android), silencio total. */
export function suspendAll(on: boolean): void {
  if (!ctx) return;
  if (on) void ctx.suspend();
  else void ctx.resume();
}
