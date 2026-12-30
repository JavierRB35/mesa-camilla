import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Los programas de WebGL de los juegos de conducir: cada `VS…` con su `FS…`. */
const programas = ['src/autobus/lienzo.ts', 'src/avion/vista.ts'].flatMap((f) => {
  const l = new Map([...readFileSync(f, 'utf8').matchAll(/const ([VF]S\w*) = `([^`]*)`/g)].map((m) => [m[1], m[2]]));
  return [...l.keys()].filter((k) => k[0] === 'V').map((k) => ({ f, k, v: l.get(k)!, p: l.get(`F${k.slice(1)}`)! }));
});
/** Con qué precisión declara cada `uniform`. Sin decir nada, en los vértices es `highp`. */
const uniformes = (s: string, deSerie: string) =>
  new Map([...s.matchAll(/uniform (?:(lowp|mediump|highp) )?(\w+) (\w+)/g)].filter((m) => !m[2].startsWith('sampler')).map((m) => [m[3], `${m[1] ?? deSerie} ${m[2]}`]));

describe('Programas de dibujo', () => {
  it('encuentra los cuatro', () => expect(programas.map((x) => x.k)).toEqual(['VS', 'VS_LETRA', 'VS_CASA', 'VS_MAR']));
  // La gráfica de la tele (Mali) no enlaza el programa si no coinciden, aunque no se usen; la del ordenador, sí.
  it.each(programas)('$f $k: lo que declaran los dos lados tiene la misma precisión', ({ v, p }) => {
    const enV = uniformes(v, 'highp');
    const enF = uniformes(p, /precision (\w+) float/.exec(p)![1]);
    for (const [n, como] of enF) if (enV.has(n)) expect(`${n}: ${como}`).toBe(`${n}: ${enV.get(n)}`);
  });
});
