/** Cómo conduce la máquina: busca cestas, esquiva y elige cuándo lanzar. Reglas sencillas, sin mirar lo que no se ve. */
import { azar } from '../autobus/azar';
import { type Cacharro, type Carrera, type Mando } from './motor';
import { type Atajo, trabaEn } from './pista';

export type Nivel = 'paseo' | 'tertulia' | 'maestro';
export const NIVELES: readonly Nivel[] = ['paseo', 'tertulia', 'maestro'];
export const NIVEL_ES: Record<Nivel, string> = { paseo: 'De paseo', tertulia: 'De tertulia', maestro: 'Maestros' };
/** Velocidad, cuánto se le va la mano, lo lejos que mira lo que tarda en lanzar, lo que le gusta empujar y lo tramposo que es. */
const COMO: Record<Nivel, { fuelle: number; tiembla: number; mira: number; piensa: number; bruto: number; pillo: number }> = {
  paseo: { fuelle: 0.93, tiembla: 2.6, mira: 14, piensa: 2.6, bruto: 0.25, pillo: 0 },
  tertulia: { fuelle: 0.97, tiembla: 1.4, mira: 22, piensa: 1.3, bruto: 0.6, pillo: 0.16 },
  maestro: { fuelle: 1, tiembla: 0.5, mira: 32, piensa: 0.6, bruto: 1, pillo: 0.28 },
};
export const fuelle = (n: Nivel, j: number): number => COMO[n].fuelle - 0.012 * (j % 3);

export class Rival {
  private rnd: () => number;
  private guarda = 0;
  /** Por dónde le gusta ir, y qué cesta de cada fila. */
  private manera: number;
  /** El atajo que ha visto venir, y si se va a colar. */
  private visto: Atajo | null = null;
  private seCuela = false;
  /** Antes de la salida: si va a salir antes de tiempo. */
  private madruga: boolean;
  /** Cuándo vuelve a mirar si embiste. */
  private mira = 0;

  constructor(
    readonly id: string,
    private nivel: Nivel,
    semilla: number,
  ) {
    this.rnd = azar(semilla * 131 + 17);
    this.manera = this.rnd() * 2 - 1;
    this.madruga = this.rnd() < COMO[nivel].pillo * 0.5;
  }

  piensa(c: Carrera, dt: number): Mando {
    const k = c.de(this.id)!;
    const { tiembla, mira, piensa, pillo } = COMO[this.nivel];
    if (c.reloj < 0) return { giro: 0, lanza: this.madruga && c.reloj > -0.5 };
    const luego = c.pista.en(k.s + 26);
    // Por dentro de la curva que viene, y cada uno por su carril.
    let quiere = Math.max(-5, Math.min(5, luego.k * 330)) + this.manera * 2.6;
    let cesta: { s: number; x: number } | null = null;
    if (!k.objeto && !k.abre) {
      const fila = c.pista.cestas.filter((q) => q.s > k.s + 3 && q.s < k.s + 48 && q.vuelve < c.reloj + 0.6);
      cesta = fila.filter((q) => q.s < (fila[0]?.s ?? 0) + 1).sort((a, b) => Math.abs(a.x - k.x - this.manera * 2) - Math.abs(b.x - k.x - this.manera * 2))[0] ?? null;
      if (cesta) quiere = cesta.x;
    }
    // Lo que hay delante, dentro de lo que alcanza a ver.
    const estorba: { s: number; x: number; ancho: number }[] = [];
    c.pista.trabas.forEach((t, j) => {
      if (t.s > k.s && t.s < k.s + mira && !((c.apartados.get(j)?.t ?? -9) > c.reloj - 2.5)) estorba.push({ s: t.s, x: trabaEn(t, c.reloj + (t.s - k.s) / Math.max(8, k.v)), ancho: 2.9 });
    });
    for (const o of c.sueltos) if (o.s > k.s && o.s < k.s + mira && o.de !== k.id && o.que !== 'banderilla') estorba.push({ s: o.s, x: o.x, ancho: o.que === 'abuela' ? 3.4 : 2.8 });
    for (const m of c.pista.manchas) if (m.que !== 'corre' && m.s1 > k.s && m.s0 < k.s + mira) estorba.push({ s: m.s0, x: (m.x0 + m.x1) / 2, ancho: (m.x1 - m.x0) / 2 + 1 });
    estorba.sort((a, b) => b.s - a.s);
    for (const o of estorba) {
      if (Math.abs(quiere - o.x) > o.ancho) continue;
      // Por el lado que pille más a mano, sin salirse.
      const [i, d] = [o.x - o.ancho - 0.3, o.x + o.ancho + 0.3];
      quiere = i < -7 ? d : d > 7 ? i : Math.abs(k.x - i) < Math.abs(k.x - d) ? i : d;
    }
    quiere = Math.max(-7, Math.min(7, quiere + Math.sin(c.reloj * 0.9 + this.manera * 9) * tiembla));
    const atajo = c.pista.atajos.find((a) => a.s0 - 34 < k.s && a.s1 > k.s);
    if (atajo && atajo !== this.visto) {
      this.visto = atajo;
      this.seCuela = this.rnd() < pillo;
    }
    if (atajo && this.seCuela && k.s > atajo.s0 - 16 && k.s < atajo.s1 - 6) quiere = atajo.lado * 11.6;
    const giro = (quiere - k.x) * 0.16 - k.h * 1.5 + c.pista.en(k.s + 4).k * 14;
    return { giro: Math.max(-1, Math.min(1, giro)), lanza: this.lanza(c, k, dt, piensa) };
  }

  private lanza(c: Carrera, k: Cacharro, dt: number, espera: number): boolean {
    if (!k.objeto) {
      this.guarda = espera * (0.5 + this.rnd());
      return this.embiste(c, k, dt);
    }
    this.guarda -= dt;
    if (this.guarda > 0) return false;
    const otros = c.orden().filter((o) => o !== k);
    const delante = otros.filter((o) => o.s > k.s + 2);
    switch (k.objeto) {
      case 'botijo':
        return delante.some((o) => o.s < k.s + 22 && Math.abs(o.x - k.x) < 1.8) || this.guarda < -7;
      case 'banderilla':
        return delante.length > 0 || this.guarda < -7;
      case 'porron':
      case 'cartel':
        return otros.some((o) => o.s < k.s - 3 && o.s > k.s - 16 && Math.abs(o.x - k.x) < 2.5) || this.guarda < -7;
      case 'abanico':
        return otros.some((o) => Math.abs(o.s - k.s) < 9) || c.sueltos.some((o) => o.a === k.id && o.s < k.s && o.s > k.s - 11);
      default:
        return delante.length > 0;
    }
  }

  /** Embiste a quien tiene al lado, sobre todo si está más cerca de la valla que él. Se lo piensa dos veces por segundo. */
  private embiste(c: Carrera, k: Cacharro, dt: number): boolean {
    if (k.carga || k.abre || (this.mira -= dt) > 0) return false;
    this.mira = 0.5;
    const { bruto } = COMO[this.nivel];
    return this.rnd() < bruto && c.orden().some((o) => o !== k && !o.salvo && !o.vuela && Math.abs(o.s - k.s) < 3 && Math.abs(o.x - k.x) < 4.6 && (o.x - k.x) * o.x > 0 && Math.abs(o.x) > 3);
  }
}
