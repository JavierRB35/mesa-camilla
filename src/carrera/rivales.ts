/** Cómo conduce la máquina: busca cestas, esquiva y elige cuándo lanzar. Reglas sencillas, sin mirar lo que no se ve. */
import { azar } from '../autobus/azar';
import { type Cacharro, type Carrera, type Mando } from './motor';
import { trabaEn } from './pista';

export type Nivel = 'paseo' | 'tertulia' | 'maestro';
export const NIVELES: readonly Nivel[] = ['paseo', 'tertulia', 'maestro'];
export const NIVEL_ES: Record<Nivel, string> = { paseo: 'De paseo', tertulia: 'De tertulia', maestro: 'Maestros' };
/** Velocidad, cuánto se le va la mano, lo lejos que mira y lo que tarda en lanzar. */
const COMO: Record<Nivel, { fuelle: number; tiembla: number; mira: number; piensa: number }> = {
  paseo: { fuelle: 0.93, tiembla: 2.6, mira: 14, piensa: 2.6 },
  tertulia: { fuelle: 0.97, tiembla: 1.4, mira: 22, piensa: 1.3 },
  maestro: { fuelle: 1, tiembla: 0.5, mira: 32, piensa: 0.6 },
};
export const fuelle = (n: Nivel, j: number): number => COMO[n].fuelle - 0.012 * (j % 3);

export class Rival {
  private rnd: () => number;
  private guarda = 0;
  /** Por dónde le gusta ir, y qué cesta de cada fila. */
  private manera: number;

  constructor(
    readonly id: string,
    private nivel: Nivel,
    semilla: number,
  ) {
    this.rnd = azar(semilla * 131 + 17);
    this.manera = this.rnd() * 2 - 1;
  }

  piensa(c: Carrera, dt: number): Mando {
    const k = c.de(this.id)!;
    const { tiembla, mira, piensa } = COMO[this.nivel];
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
    const giro = (quiere - k.x) * 0.16 - k.h * 1.5 + c.pista.en(k.s + 4).k * 14;
    return { giro: Math.max(-1, Math.min(1, giro)), lanza: this.lanza(c, k, dt, piensa) };
  }

  private lanza(c: Carrera, k: Cacharro, dt: number, espera: number): boolean {
    if (!k.objeto) {
      this.guarda = espera * (0.5 + this.rnd());
      return false;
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
        return otros.some((o) => o.s < k.s - 3 && o.s > k.s - 16 && Math.abs(o.x - k.x) < 2.5) || this.guarda < -7;
      case 'abanico':
        return otros.some((o) => Math.abs(o.s - k.s) < 9) || c.sueltos.some((o) => o.a === k.id && o.s < k.s && o.s > k.s - 11);
      default:
        return delante.length > 0;
    }
  }
}
