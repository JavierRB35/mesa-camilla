import { describe, expect, it } from 'vitest';
import { fallos, leer, parecido, parejas } from '../scripts/preguntas-reglas.mjs';
import { MAX_PREGUNTAS } from '../src/core/save';
import { BANCO, elegir, preguntaDe, type Pregunta } from '../src/games/tarta/banco';
import { baraja, completa, contestar, create, elegirOpciones, empezar, girar, letrasDe, MAX_DESEMPATES, N_TEMAS, pedirSeguir, porciones, preguntar, resolver, seguir, temasUtiles, todosHanContestado, type Opciones, type TState } from '../src/games/tarta/rules';
import { TEMAS } from '../src/games/tarta/temas';
import { paraVoz } from '../src/games/tarta/voz';

function rnd(seed: number): () => number {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}
const corta: Opciones = { modo: 'corta', total: 4, nivel: 'mezcla' };
const larga: Opciones = { modo: 'completa', total: 0, nivel: 'mezcla' };

/** Una pregunta entera: `bien` son los asientos que aciertan. */
function ronda(s: TState, tema: number, bien: number[]): TState {
  let t = preguntar(s, tema, `p${s.num}`, rnd(s.num + 7));
  for (let i = 0; i < s.n; i++) t = contestar(t, i, t.actual!.orden.indexOf(bien.includes(i) ? 0 : 3)) as TState;
  return resolver(t);
}
const jugar = (s: TState, l: [number, number[]][]): TState => l.reduce((x, [t, b], i) => { const y = ronda(x, t, b); return i < l.length - 1 ? seguir(y) : y; }, s);

describe('La tarta del saber: reglas', () => {
  it('dos aciertos de un tema hacen una porción, y los de más no cuentan para la tarta', () => {
    const s = jugar(empezar(create(2, larga)), [[0, [0]], [0, [0, 1]], [0, [0]]]);
    expect(s.hits[0][0]).toBe(2);
    expect(porciones(s, 0)).toBe(1);
    expect(porciones(s, 1)).toBe(0);
    expect(s.aciertos).toEqual([3, 1]);
  });

  it('se contesta una sola vez y solo mientras corre el tiempo', () => {
    let s = empezar(create(2, corta));
    expect(contestar(s, 0, 0)).toBeTypeOf('string');
    s = preguntar(s, 1, 'x', rnd(3));
    s = contestar(s, 0, 2) as TState;
    expect(contestar(s, 0, 1)).toBe('Ya has contestado.');
    expect(contestar(s, 5, 1)).toBeTypeOf('string');
    expect(todosHanContestado(s)).toBe(false);
    s = resolver(s);
    expect(contestar(s, 1, 1)).toBeTypeOf('string');
  });

  it('los peques ven la buena y la falsa menos parecida', () => {
    let s = empezar(elegirOpciones(create(2, corta), 0, 2));
    expect(s.opciones).toEqual([2, 4]);
    for (let k = 0; k < 20; k++) {
      s = preguntar({ ...s, fase: 'gira' }, 0, `q${k}`, rnd(k + 1));
      expect(letrasDe(s, 0).map((l) => s.actual!.orden[l]).sort()).toEqual([0, 3]);
      expect(letrasDe(s, 1)).toHaveLength(4);
      expect(contestar(s, 0, s.actual!.orden.indexOf(1))).toBe('Esa respuesta no vale.');
    }
  });

  it('la ruleta deja de sacar los temas que ya no sirven a nadie y no repite seguido', () => {
    let s = jugar(empezar(create(2, larga)), [[2, [0, 1]], [2, [0, 1]]]);
    expect(temasUtiles(s)).not.toContain(2);
    const azar = rnd(5);
    for (let k = 0; k < 60; k++) {
      s = { ...s, actual: { id: 'x', tema: 4, orden: [0, 1, 2, 3] } };
      expect([2, 4]).not.toContain(girar(s, azar));
    }
  });

  it('la completa se gana acertando la pregunta final, no al cerrar la tarta', () => {
    const todas = Array.from({ length: N_TEMAS * 2 }, (_, i): [number, number[]] => [Math.floor(i / 2), [0]]);
    let s = jugar(empezar(create(3, larga)), todas);
    expect(completa(s, 0)).toBe(true);
    expect(s.ganadores).toEqual([]);
    expect(s.finalistas).toEqual([0]);
    // Falla la final, y los demás aciertan: sigue la partida.
    s = ronda(seguir(s), 1, [1, 2]);
    expect(s.ganadores).toEqual([]);
    expect(s.finalistas).toEqual([0]);
    s = ronda(seguir(s), 1, [0, 1]);
    expect(s.ganadores).toEqual([0]);
    expect(seguir(s).fase).toBe('fin');
  });

  it('la corta acaba en su número de preguntas y desempata entre los de cabeza', () => {
    let s = jugar(empezar(create(3, corta)), [[0, [0, 1]], [1, [0, 1]], [2, [2]], [3, []]]);
    expect(s.finalistas).toEqual([0, 1]);
    // El tercero acierta, pero ya no puede ganar.
    s = ronda(seguir(s), 4, [1, 2]);
    expect(s.ganadores).toEqual([1]);
  });

  it('un desempate eterno termina en victoria compartida', () => {
    let s = jugar(empezar(create(2, corta)), [[0, []], [1, []], [2, []], [3, []]]);
    let vueltas = 0;
    while (!s.ganadores.length && vueltas++ < 20) s = ronda(seguir(s), 4, []);
    expect(s.ganadores).toEqual([0, 1]);
    expect(vueltas).toBe(MAX_DESEMPATES + 1);
  });

  it('partidas al azar siempre terminan', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const azar = rnd(seed);
      let s = empezar(create(2 + (seed % 5), seed % 2 ? larga : { ...corta, total: 20 }));
      let k = 0;
      while (s.fase !== 'fin' && k++ < 1500) {
        const bien = Array.from({ length: s.n }, (_, i) => i).filter(() => azar() < 0.45);
        s = seguir(ronda(s, girar(s, azar), bien));
      }
      expect(s.fase).toBe('fin');
      expect(s.ganadores.length).toBeGreaterThan(0);
    }
  });

  it('baraja sin perder ninguna respuesta y «seguir» se pide solo en la solución', () => {
    const azar = rnd(9);
    for (let i = 0; i < 30; i++) expect([...baraja(azar)].sort()).toEqual([0, 1, 2, 3]);
    const s = empezar(create(2, corta));
    expect(pedirSeguir(s, 0)).toBe(s);
  });
});

describe('La tarta del saber: preguntas', () => {
  it('hay al menos 1.200, y cien por tema y nivel', () => {
    expect(BANCO.length).toBeGreaterThanOrEqual(1200);
    for (const t of TEMAS) for (const n of ['facil', 'dificil']) expect(BANCO.filter((p) => p.tema === t.id && p.nivel === n).length, `${t.id} ${n}`).toBeGreaterThanOrEqual(100);
  });

  it('todas cumplen el formato y ninguna id se repite', () => {
    expect(BANCO.flatMap((p) => fallos(p).map((f) => `${p.id}: ${f}`))).toEqual([]);
    expect(new Set(BANCO.map((p) => p.id)).size).toBe(BANCO.length);
    expect(preguntaDe(BANCO[3].id)).toBe(BANCO[3]);
  });

  it('no hay dos iguales', () => {
    expect(parejas(BANCO).filter((x) => x.tipo === 'igual').map((x) => `${x.a.id} ~ ${x.b.id}`)).toEqual([]);
  });

  it('el historial guarda sitio para todas', () => {
    expect(MAX_PREGUNTAS).toBeGreaterThan(BANCO.length * 2);
  });

  it('no repite pregunta hasta gastar las del tema, y luego vuelven las más antiguas', () => {
    const azar = rnd(4);
    const vistas: string[] = [];
    const total = BANCO.filter((p) => p.tema === 'letras').length;
    for (let i = 0; i < total; i++) vistas.push(elegir(BANCO, 'letras', 'mezcla', vistas, [], azar).id);
    expect(new Set(vistas).size).toBe(total);
    const otra = elegir(BANCO, 'letras', 'facil', vistas, [], azar);
    expect(vistas.indexOf(otra.id)).toBeLessThan(total / 2);
    for (let i = 0; i < 30; i++) expect(elegir(BANCO, 'ciencia', 'dificil', [], [], azar)).toMatchObject({ tema: 'ciencia', nivel: 'dificil' });
  });
});

describe('La tarta del saber: revisión de una tanda nueva', () => {
  const p = (x: Partial<Pregunta>): Pregunta => ({ id: 'x', tema: 'geografia', nivel: 'facil', pregunta: '¿Cuál es la capital de Francia?', correcta: 'París', falsas: ['Lyon', 'Marsella', 'Niza'], curiosidad: 'La cruza el Sena.', fuente: 'https://es.wikipedia.org/wiki/París', ...x });

  it('reconoce la misma pregunta con otras palabras y distingue las que solo se parecen', () => {
    expect(parecido(p({}), p({ pregunta: '¿Qué ciudad es la capital de Francia?' }))).toBe('igual');
    expect(parecido(p({ pregunta: '¿En qué ciudad se encuentra la Alhambra?', correcta: 'Granada' }), p({ pregunta: '¿Dónde está la famosa Alhambra?', correcta: 'Granada' }))).toBe('igual');
    expect(parecido(p({}), p({ pregunta: '¿Cuál es la capital de Italia?', correcta: 'Roma' }))).toBeNull();
  });

  it('avisa de los fallos más corrientes', () => {
    expect(fallos(p({}))).toEqual([]);
    expect(fallos(p({ pregunta: '¿Qué fábula enfrenta a la liebre y la tortuga?', correcta: 'La liebre y la tortuga' }))).toContain('la respuesta está en la pregunta');
    expect(fallos(p({ correcta: 'Ninguna, fue única' }))).toContain('respuesta del tipo «ninguna» o «todas»');
    expect(fallos(p({ pregunta: '¿Qué barco no era de Colón?' }))).toContain('pregunta en negativo');
    expect(fallos(p({ falsas: ['Lyon', 'lyon', 'Niza'] }))).toContain('dos respuestas iguales');
    expect(fallos(p({ fuente: '' }))).toContain('sin fuente');
  });

  it('entiende un texto pegado con escapes y enlaces de Markdown', () => {
    const { lista, rotas } = leer('Aquí van:\n[{\\\n&#x20; "id": "geo-f-001",\\\n "tema": "geografia", "nivel": "facil", "pregunta": "¿Cuál es la capital de Francia?", "correcta": "París", "falsas": ["Lyon","Marsella","Niza"], "curiosidad": "La cruza el Sena\\.", "fuente": "[https://es.wikipedia.org/wiki/Par%C3%ADs_(Francia)](https://es.wikipedia.org/wiki/Par%C3%ADs_(Francia))"}]\n[{"id": "rota", "tema": }]');
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ curiosidad: 'La cruza el Sena.', fuente: 'https://es.wikipedia.org/wiki/Par%C3%ADs_(Francia)' });
    expect(rotas).toHaveLength(1);
  });
});

describe('La tarta del saber: lo que dice la voz', () => {
  it('lee los números romanos como se dicen', () => {
    expect(paraVoz('Siglo V')).toBe('Siglo cinco');
    expect(paraVoz('¿Qué pasó en el siglo XVI?')).toBe('¿Qué pasó en el siglo dieciséis?');
    expect(paraVoz('En el XIX')).toBe('En el diecinueve');
    expect(paraVoz('Entre los siglos III y II antes de Cristo.')).toBe('Entre los siglos tres y dos antes de Cristo.');
    expect(paraVoz('III Concilio de Toledo')).toBe('tercer Concilio de Toledo');
    expect(paraVoz('A Luis XIV')).toBe('A Luis catorce');
    expect(paraVoz('Felipe II y Alfonso X')).toBe('Felipe segundo y Alfonso décimo');
    expect(paraVoz('Isabel II')).toBe('Isabel segunda');
    expect(paraVoz('Al-Hakam II')).toBe('Al-Hakam segundo');
  });
  it('dice como suenan los títulos en inglés, las siglas y las fórmulas, y no toca lo demás', () => {
    expect(paraVoz('¿Qué banda británica cantaba Let It Be y Yesterday?')).toBe('¿Qué banda británica cantaba Let it bi y Yésterdei?');
    expect(paraVoz('The Beatles')).toBe('los Bítels');
    expect(paraVoz('H2O')).toBe('hache dos o');
    expect(paraVoz('El HMS Beagle')).toBe('El Bígel');
    expect(paraVoz('Vitamina C y rayos X')).toBe('Vitamina C y rayos X');
    expect(paraVoz('M, el vampiro')).toBe('M, el vampiro');
  });
  it('no queda ningún romano sin decir en todo el banco', () => {
    const quedan = BANCO.flatMap((p) => [p.pregunta, p.correcta, ...p.falsas, p.curiosidad]).map(paraVoz).filter((t) => /(?<!rayos )(?<![\p{L}\d])[IVX]+(?![\p{L}\d])/u.test(t));
    expect(quedan).toEqual([]);
  });
});
