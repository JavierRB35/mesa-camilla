/**
 * Lo que se ve suelto alrededor del avión: los aros, los gansos, los nublados, quien se cruza por la pista y
 * lo que asoma por la ventanilla. Solo dice qué y dónde; lo dibuja `vista.ts`.
 */
import type { Estampa } from './frases';
import { SUELO_PISTA } from './mundo';
import type { Viaje } from './viaje';
import type { Suelto } from './vista';

/** Lo que está más allá no se dibuja. */
const VE = 2300;
const TONOS = { aro: [1, 0.82, 0.2], final: [0.3, 1, 0.5], rodeo: [0.78, 0.45, 1], falso: [1, 0.45, 0.72] } as const;
/** De qué color se queda el aro ya pasado. */
const HECHO = [1, 1, 0.8] as const;
/** Metros que faltan, desde que el avión cruza un aro, para que lo cruce la cámara. */
const HASTA_CAMARA = 44;

export class Escena {
  /** Lo que se ve en los ratos de calma. */
  estampa: { que: Estampa; t: number; s: number; lado: number } | null = null;
  /** Los que saltan del avión con lo que tengan a mano. */
  private saltan: { que: string; x: number; y: number; s: number; v: number; t: number }[] = [];

  constructor(private viaje: Viaje) {}

  salta(que: string): void {
    const { a } = this.viaje;
    this.saltan.push({ que, x: a.x, y: a.y + 5, s: a.s - 2, v: a.v * 1.3, t: 0 });
  }
  /** Asoma algo que ver; la ballena, solo si hay mar. */
  asoma(): Estampa {
    const { a, w } = this.viaje;
    const s = a.s + 620;
    const mar = [-1, 1].find((l) => w.alto(w.ruta(s).x + l * 130, s) < -3 && w.alto(w.ruta(s).x + l * 200, s) < -3);
    const l: Estampa[] = ['avioneta', 'ovni', ...(mar ? ['ballena' as const] : [])];
    const que = l[Math.floor(Math.random() * l.length)];
    this.estampa = { que, t: 0, s, lado: que === 'ballena' ? mar! : Math.random() < 0.5 ? -1 : 1 };
    return que;
  }

  sueltos(dt: number): Suelto[] {
    return [...this.aros(), ...this.bichos(), ...this.cruza(), ...this.caen(dt), ...this.asomado(dt), ...this.veleros()];
  }
  private ve = (s: number) => s > this.viaje.a.s - 70 && s < this.viaje.a.s + VE;

  private aros(): Suelto[] {
    const { a, w } = this.viaje;
    const l: Suelto[] = [];
    for (const o of this.viaje.aros) {
      if (!this.ve(o.s)) continue;
      const tono = TONOS[o.tipo ?? (o.final ? 'final' : 'aro')];
      // Al pasarlo no se mueve de su sitio: da un destello, se abre y se apaga. El que se falla se cierra.
      const k = o.hecho === undefined ? 0 : Math.max(0, Math.min(1, (a.s - o.s) / HASTA_CAMARA));
      const abre = o.hecho === -1 ? 1 - k * 2.5 : 1 + k * k * 1.5;
      // Se apaga antes de llegar a la cámara: pasado por el borde, taparía el avión.
      const alfa = Math.min(1, (0.7 - k) * 2.5);
      if (abre <= 0 || alfa <= 0) continue;
      const claro = o.hecho === -1 || o.tipo === 'falso' ? 0 : Math.min(1, k * 6);
      l.push({ que: 'aro', x: o.x, y: o.y, s: o.s, g: o.r * abre, rumbo: w.ruta(o.s).rumbo, tinte: [0, 1, 2].map((c) => tono[c] + (HECHO[c] - tono[c]) * claro) as [number, number, number], alfa });
    }
    return l;
  }
  private bichos(): Suelto[] {
    const { a, reloj } = this.viaje;
    const l: Suelto[] = [];
    for (const b of this.viaje.bichos) {
      if (!this.ve(b.s)) continue;
      const d = b.dado ?? 0;
      if (b.que === 'ganso') l.push({ que: 'ganso', x: b.x, y: b.y, s: b.s + d * a.v * 0.6, rumbo: b.vx > 0 ? 1.57 : -1.57, balanceo: d * 9, g: 2.1 });
      else if (b.que === 'globo') l.push({ que: `globo${b.k}`, x: b.x + d * 9, y: b.y + Math.sin(reloj + b.k) * 1.5, s: b.s + d * a.v * 0.3, balanceo: d ? Math.sin(d * 6) * 0.5 * Math.max(0, 1 - d / 3) : 0, rumbo: b.k });
      else {
        l.push({ que: `nubarron${b.k}`, x: b.x, y: b.y, s: b.s, g: 1.5 });
        if ((d && d < 0.35) || Math.sin(reloj * 1.9 + b.s) > 0.93) l.push({ que: 'rayo', x: b.x, y: b.y - 14, s: b.s, g: 1.6, tinte: [1, 1, 0.8] });
      }
    }
    return l;
  }
  /** Quien se cruza por la pista: salta dando una voltereta por encima del ala, y cae de pie. */
  private cruza(): Suelto[] {
    const { a, reloj, cruza: c } = this.viaje;
    if (!c || !this.ve(c.s)) return [];
    const d = c.salta ?? 0;
    const u = Math.min(1, d / 1.3);
    const quieto = c.salta === undefined;
    return [
      {
        que: `cruza:${c.cual}`,
        x: c.x + (c.x < a.x ? -1 : 1) * u * 16,
        y: SUELO_PISTA + Math.sin(u * Math.PI) * 17 + (quieto ? Math.abs(Math.sin(reloj * 7)) * 0.25 : 0),
        s: c.s + u * a.v * 0.4,
        rumbo: !quieto ? 0 : Math.sin(reloj * 1.7) > 0 ? 1.4 : -1.4,
        cabeceo: u < 1 ? u * Math.PI * 2 : 0,
        g: 1.7,
      },
    ];
  }
  private caen(dt: number): Suelto[] {
    for (const x of this.saltan) {
      x.t += dt;
      x.s += x.v * dt;
      x.v = Math.max(0, x.v - 24 * dt);
      x.y -= (x.t < 0.4 ? -14 : 11) * dt;
      x.x += (Math.sin(x.t * 2) * 6 + 10) * dt;
    }
    this.saltan = this.saltan.filter((x) => x.t < 6);
    return this.saltan.map((x) => ({ que: x.que, x: x.x, y: x.y, s: x.s, balanceo: Math.sin(x.t * 3) * 0.3, g: 2.2 }));
  }
  private asomado(dt: number): Suelto[] {
    const e = this.estampa;
    if (!e) return [];
    const { a, w } = this.viaje;
    e.t += dt;
    const r = w.ruta(e.s).x;
    if (e.t > (e.que === 'ovni' ? 8 : 12)) this.estampa = null;
    // La avioneta cruza por delante, a distancia de leer la pancarta.
    if (e.que === 'avioneta') return [{ que: 'avioneta', x: w.ruta(a.s).x + e.lado * (105 - e.t * 17), y: a.y + 24 + Math.sin(e.t) * 2, s: a.s + Math.max(112, 520 - e.t * 130), rumbo: -e.lado * 1.1, balanceo: -e.lado * 0.1, g: 1.5 }];
    if (e.que === 'ovni') {
      // Se acerca, se para a mirar y sale disparado.
      const huye = Math.max(0, e.t - 6);
      return [{ que: 'ovni', x: w.ruta(a.s).x + e.lado * (62 - Math.min(1, e.t / 2) * 22 + huye ** 3 * 60), y: a.y + 14 + Math.sin(e.t * 2.1) * 4 + huye ** 3 * 50, s: a.s + Math.max(75, 420 - e.t * 170) + huye * 130, rumbo: e.t * 1.4, balanceo: Math.sin(e.t * 2) * 0.2, g: 1.4 }];
    }
    const u = (e.t * 0.42) % 1;
    return [{ que: 'ballena', x: r + e.lado * 150, y: Math.sin(u * Math.PI) * 26 - 16, s: e.s, rumbo: -e.lado * 0.9, cabeceo: 0.9 - u * 1.8, g: 1.7 }];
  }
  /** Siempre los mismos en el mismo sitio, donde haya agua. */
  private veleros(): Suelto[] {
    const { a, w, reloj } = this.viaje;
    const l: Suelto[] = [];
    for (let k = Math.ceil((a.s - 60) / 340); k * 340 < a.s + 1500; k++)
      for (const m of [-1, 1]) {
        const x = m * (170 + Math.abs((k * 73 + m * 31) % 90));
        if (w.alto(x, k * 340) < -4) l.push({ que: `velero${((k % 3) + 3) % 3}`, x, y: 0, s: k * 340, rumbo: k * 2.1, balanceo: Math.sin(reloj + k) * 0.06, g: 1.5 });
      }
    return l;
  }
}
