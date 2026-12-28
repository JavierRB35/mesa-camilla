import { describe, expect, it } from 'vitest';
import type { Ayuda } from '../src/autobus/fisica';
import { BROMAS, type Envio, esEnvio } from '../src/autobus/volante';
import { CIUDADES, claveDe, kilometros, VIAJES } from '../src/avion/ciudades';
import { Escena } from '../src/avion/escena';
import { Frases, recarga } from '../src/avion/frases';
import { Mundo } from '../src/avion/mundo';
import { type Nueva, piloto, PLAZAS, Viaje } from '../src/avion/viaje';
import { type Mando, nuevoAvion, vuela } from '../src/avion/vuelo';

const DT = 1 / 60;
/** Un turno entero y todo lo que ha pasado. */
function entero(ruta: readonly string[], ayuda: Ayuda, semilla: number, como: (v: Viaje) => Mando & { toca?: boolean } = piloto, solo = false) {
  const v = new Viaje(new Mundo(semilla, ruta), ayuda, semilla * 3 + 1);
  const pasa: Nueva[] = [];
  while (!v.acabado && v.reloj < 420) {
    const m = como(v);
    if (m.toca) v.toca();
    v.avanza(m, DT, solo);
    pasa.push(...v.novedades());
  }
  return { v, pasa };
}
const nada = (): Mando => ({ giro: 0, tira: 0 });
const DEL_AVION = ['jubilados', 'tuna'];

describe('el juego del avión', () => {
  it('los nueve viajes se acaban en unos tres minutos, y los puntos cuadran', () => {
    VIAJES.forEach((ruta, k) => {
      const { v, pasa } = entero(ruta, 'poca', k + 1);
      expect(v.acabado, claveDe(ruta)).toBe(true);
      expect(v.reloj).toBeGreaterThan(150);
      expect(v.reloj).toBeLessThan(215);
      expect(v.tomas).toHaveLength(2);
      expect(v.puntos).toBe(pasa.reduce((a, x) => a + (x.que === 'puntos' ? x.n : 0), 0));
      expect(v.puntos).toBeGreaterThan(40);
      const para = pasa.filter((x) => x.que === 'para');
      expect(v.entregados).toBe(para.reduce((a, x) => a + x.bajan, 0));
      expect(v.contentos).toBe(para.reduce((a, x) => a + x.contentos, 0));
      expect(v.aBordo).toHaveLength(0);
    });
  }, 30_000);

  it('con cualquier ayuda, y también en directo, un piloto apañado llega', () => {
    for (const ayuda of ['mucha', 'poca', 'nada'] as const) {
      const { v } = entero(['barcelona', 'roma'], ayuda, 7);
      expect(v.acabado).toBe(true);
      expect(v.reloj).toBeLessThan(170);
      expect(v.entregados).toBe(10);
    }
  });

  it('el vuelo de la aventura llega a Puerto Azafrán, con los aros por encima de los tejados', () => {
    const ruta = ['valencia', 'azafran'];
    for (const n of [1, 2, 3]) {
      const { v } = entero(ruta, 'poca', n);
      expect(v.acabado).toBe(true);
      expect(v.reloj).toBeLessThan(170);
      expect(v.tomas).toHaveLength(1);
      const w = new Mundo(n, ruta);
      for (const o of w.aros) if (!o.final) expect(o.y - w.techo(o.x, o.s)).toBeGreaterThan(20);
    }
  });

  it('si se pierde el móvil, el avión llega solo; y con mucha ayuda, sin tocar nada', () => {
    expect(entero(['valencia', 'paris', 'londres'], 'nada', 3, nada, true).v.entregados).toBe(16);
    expect(entero(['madrid', 'nuevayork', 'rio'], 'mucha', 4, nada).v.entregados).toBe(16);
  });

  it('quien no levanta el morro o no hace nada también acaba, pero con menos puntos', () => {
    const { v, pasa } = entero(['valencia', 'roma', 'cairo'], 'poca', 5, nada);
    expect(v.acabado).toBe(true);
    expect(pasa.some((x) => x.que === 'golpe' && x.con === 'valla')).toBe(true);
    expect(v.puntos).toBeLessThan(entero(['valencia', 'roma', 'cairo'], 'poca', 5).v.puntos);
    expect(v.puntos).toBeGreaterThanOrEqual(0);
  });

  it('en Nueva York no hay secuestros; en los demás viajes con hueco, siempre uno', () => {
    for (const ruta of VIAJES)
      for (let k = 1; k < 25; k++) {
        const v = new Viaje(new Mundo(k, ruta), 'poca', k);
        const dentro = (v as unknown as { dentro: string[][] }).dentro;
        dentro.forEach((l, j) => {
          if ([ruta[j], ruta[j + 1]].includes('nuevayork')) expect(l.some((x) => DEL_AVION.includes(x))).toBe(false);
        });
        const hueco = dentro.some((_, j) => ![ruta[j], ruta[j + 1]].includes('nuevayork'));
        if (hueco) expect(dentro.flat().some((x) => DEL_AVION.includes(x)), `${claveDe(ruta)} ${k}`).toBe(true);
      }
  });

  it('por fuera pasa lo mismo a todos los de la ronda', () => {
    const fuera = (turno: number) => (new Viaje(new Mundo(9, VIAJES[0]), 'poca', turno) as unknown as { fuera: string[][] }).fuera;
    expect(fuera(1)).toEqual(fuera(2));
  });

  it('los aros pasan por encima de los tejados y del monte, y se puede ir de uno a otro', () => {
    VIAJES.forEach((ruta, k) => {
      const w = new Mundo(k + 11, ruta);
      for (const [j, o] of w.aros.entries()) {
        if (!o.final) expect(o.y - w.techo(o.x, o.s), `${claveDe(ruta)} ${o.s}`).toBeGreaterThan(20);
        const p = w.aros[j - 1];
        if (p && o.s - p.s < 800) expect(Math.abs(Math.atan2(o.x - p.x, o.s - p.s))).toBeLessThan(0.7);
      }
    });
  });

  it('el avión gira hacia donde se inclina, sube al tirar y corre en picado', () => {
    const aire = { v: 86, viento: 0, sacude: 0, cx: 0, ancho: 1e4, rumbo: 0, alto: 200, tiron: 0, flota: Infinity };
    const tras = (m: Mando, seg = 2) => {
      const a = Object.assign(nuevoAvion(0, 0, 200), { v: 86 });
      for (let t = 0; t < seg; t += DT) vuela(a, m, DT, 'poca', aire, t);
      return a;
    };
    expect(tras({ giro: 0.8, tira: 0 }).x).toBeGreaterThan(15);
    expect(tras({ giro: -0.8, tira: 0 }).x).toBeLessThan(-15);
    const sube = tras({ giro: 0, tira: 0.8 });
    const baja = tras({ giro: 0, tira: -0.8 });
    expect(sube.y).toBeGreaterThan(220);
    expect(baja.y).toBeLessThan(180);
    expect(baja.v).toBeGreaterThan(sube.v + 15);
    // Contesta enseguida: en tres décimas ya se ha ladeado.
    expect(tras({ giro: 1, tira: 0 }, 0.3).alabeo).toBeGreaterThan(0.4);
  });

  it('quien mira puede gastar bromas en pleno vuelo, no en la pista ni al aterrizar', () => {
    const v = new Viaje(new Mundo(2, VIAJES[1]), 'poca', 2);
    for (const b of BROMAS) expect(v.mete(b, 'Leo')).toBe(false);
    while (v.a.s < 900) v.avanza(piloto(v), DT);
    expect(v.mete('gansos', 'Leo')).toBe(true);
    expect(v.mete('gansos', 'Leo')).toBe(false);
    expect(v.mete('viento', 'Leo')).toBe(true);
    expect(v.mete('loro', 'Leo')).toBe(true);
    expect(v.aros.some((o) => o.tipo === 'falso')).toBe(true);
    while (v.t < -1000) v.avanza(piloto(v), DT);
    expect(v.mete('nube', 'Leo')).toBe(false);
    expect(recarga('gansos', 4)).toBeGreaterThan(recarga('gansos', 1));
  });

  it('el botón del motor hay que darle varias veces, y luego no sale una pirueta sin querer', () => {
    const v = new Viaje(new Mundo(2, VIAJES[1]), 'poca', 2);
    while (v.a.s < 1000) v.avanza(piloto(v), DT);
    (v as unknown as { empieza(x: string): void }).empieza('motor');
    for (let k = 0; k < 30; k++) {
      v.toca();
      v.avanza(nada(), DT);
    }
    expect(v.suceso).toBeNull();
    expect(v.resueltos).toBe(1);
    expect(v.piruetas).toBe(0);
  });

  it('Puri tiene algo que decir de todo, y no se repite hasta acabar la baraja', () => {
    const f = new Frases(0);
    for (let k = 0; k < 6; k++)
      for (const x of entero(VIAJES[k], 'poca', k + 20).pasa) {
        const dice = f.dice(x, VIAJES[k], 'Ana');
        expect(dice).not.toMatch(/undefined|\{|null/);
        if (!['aro', 'puntos', 'fin', 'golpe', 'suceso'].includes(x.que)) expect(dice, x.que).not.toBe('');
      }
    const g = new Frases(1);
    const dos = [0, 1].map(() => g.dice({ que: 'aire', intento: 1 }, VIAJES[0], ''));
    expect(new Set(dos).size).toBe(2);
  }, 20_000);

  it('en una ronda de cuatro casi nada se repite, sin nombre no quedan huecos y todo cabe en el cartel', () => {
    const f = new Frases(3);
    const veces = new Map<string, number>();
    for (let j = 0; j < 4; j++)
      for (const x of entero(VIAJES[2], 'poca', 40 + j).pasa) {
        const dice = f.dice(x, VIAJES[2], '');
        expect(dice.length, dice).toBeLessThanOrEqual(110);
        expect(dice).not.toMatch(/\{|undefined|pilota {2}|pilota \.|lleva \./);
        if (dice) veces.set(dice, (veces.get(dice) ?? 0) + 1);
      }
    expect(Math.max(...veces.values()), [...veces].filter(([, n]) => n > 2).join()).toBeLessThanOrEqual(2);
    expect([...veces.values()].filter((n) => n > 1).length).toBeLessThan(veces.size / 8);
  }, 20_000);

  it('las ciudades están a la distancia de verdad, y todas entran en algún viaje', () => {
    expect(Math.abs(kilometros('madrid', 'nuevayork') - 5770)).toBeLessThan(60);
    expect(Math.abs(kilometros('valencia', 'paris') - 1065)).toBeLessThan(40);
    expect(new Set(VIAJES.flat())).toEqual(new Set(Object.keys(CIUDADES).filter((c) => c !== 'azafran')));
    expect(PLAZAS).toBeGreaterThanOrEqual(11);
  });

  it('la tele entiende las bromas del móvil y rechaza lo demás', () => {
    const e: Envio = { i: 'a', n: 1, e: 'listo', c: 0, m: 'dedo', g: 0, a: 0, r: 0 };
    for (const o of BROMAS) expect(esEnvio({ ...e, o, k: 1 })).toBe(true);
    expect(esEnvio({ ...e, o: 'vacas', k: 1 })).toBe(true);
    expect(esEnvio({ ...e, o: 'elefante', k: 1 })).toBe(false);
  });

  it('al pasar un aro no se mueve de su sitio ni cambia de golpe', () => {
    const v = new Viaje(new Mundo(3, ['valencia', 'roma', 'cairo']), 'poca', 5);
    const e = new Escena(v);
    const antes = new Map<string, { g: number; alfa: number }>();
    while (v.arosHechos < 4) {
      const m = piloto(v);
      if (m.toca) v.toca();
      v.avanza(m, DT, false);
      const sitios = new Set(v.aros.map((o) => `${o.x} ${o.y} ${o.s}`));
      const ahora = new Map(e.sueltos(DT).filter((x) => x.que === 'aro').map((x) => [`${x.x} ${x.y} ${x.s}`, { g: x.g!, alfa: x.alfa ?? 1 }]));
      for (const [k, x] of ahora) {
        expect(sitios.has(k)).toBe(true);
        const y = antes.get(k);
        if (y) expect(Math.abs(x.g - y.g)).toBeLessThan(2);
      }
      // Uno que se iba viendo no desaparece de repente: antes se ha apagado.
      for (const [k, y] of antes) if (!ahora.has(k) && sitios.has(k)) expect(y.alfa).toBeLessThan(0.2);
      antes.clear();
      for (const [k, x] of ahora) antes.set(k, x);
    }
  });
});
