import { afterEach, describe, expect, it } from 'vitest';
import { enFemenino, paraLaVoz } from '../src/core/cifras';
import { setVoice, setVoiceSink, speak } from '../src/core/voice';

describe('Las pesetas, en femenino', () => {
  it('escribe bien las cantidades', () => {
    const casos: [number, string][] = [
      [1, 'una'], [21, 'veintiuna'], [31, 'treinta y una'], [50, 'cincuenta'], [100, 'cien'], [101, 'ciento una'], [150, 'ciento cincuenta'],
      [200, 'doscientas'], [201, 'doscientas una'], [520, 'quinientas veinte'], [705, 'setecientas cinco'], [990, 'novecientas noventa'],
      [1000, 'mil'], [1240, 'mil doscientas cuarenta'], [2000, 'dos mil'], [11500, 'once mil quinientas'], [21001, 'veintiuna mil una'],
      [100000, 'cien mil'], [200000, 'doscientas mil'], [999999, 'novecientas noventa y nueve mil novecientas noventa y nueve'],
    ];
    for (const [n, texto] of casos) expect(enFemenino(n)).toBe(texto);
  });

  it('nunca deja una cantidad en masculino', () => {
    for (let n = 0; n < 30000; n++) expect(enFemenino(n)).not.toMatch(/ientos|uno|veintiún|\d|undefined| {2}/);
  });

  it('cambia las pesetas y deja en paz lo demás', () => {
    expect(paraLaVoz('Mar duerme en Benidorm y paga 520 pesetas a Javi. Solo puede pagar 300 de 1.520 pesetas.')).toBe('Mar duerme en Benidorm y paga quinientas veinte pesetas a Javi. Solo puede pagar trescientas de mil quinientas veinte pesetas.');
    expect(paraLaVoz('Mar cobra 300 pesetas en la Salida y 200 de subsidio.')).toBe('Mar cobra trescientas pesetas en la Salida y doscientas de subsidio.');
    expect(paraLaVoz('Vale 520 ptas. Quien más lleva tiene 700 ptas.')).toBe('Vale quinientas veinte pesetas. Quien más lleva tiene setecientas pesetas.');
    expect(paraLaVoz('Mar saca a subasta Benidorm (1 estrella), desde 200 pesetas.')).toBe('Mar saca a subasta Benidorm (una estrella), desde doscientas pesetas.');
    expect(paraLaVoz('Las pujas van de 300 a 1.500 pesetas. Javi puja 520, y Mar, 700.')).toBe('Las pujas van de trescientas a mil quinientas pesetas. Javi puja quinientas veinte, y Mar, setecientas.');
    expect(paraLaVoz('Sus noches cuestan un 50 % más.')).toBe('Sus noches cuestan un 50 por ciento más.');
    expect(paraLaVoz('Sale un 2. Pagan el 10 % y las noches suben ×1,75. Suma 500 puntos.')).toBe('Sale un 2. Pagan el 10 por ciento y las noches suben ×1,75. Suma 500 puntos.');
  });

  afterEach(() => {
    setVoiceSink(null);
    setVoice('no', false);
  });

  it('la voz recibe la frase ya en femenino', () => {
    const dicho: string[] = [];
    setVoice('relata', false);
    setVoiceSink((t) => dicho.push(t));
    speak('¡Pillado! Javi escondía 600 pesetas y paga 870 pesetas de multa.');
    expect(dicho).toEqual(['¡Pillado! Javi escondía seiscientas pesetas y paga ochocientas setenta pesetas de multa.']);
  });
});
