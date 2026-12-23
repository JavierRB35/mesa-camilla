import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BROMAS, CATALOGO, SITUACIONES, estadoBroma, frase, junta, nombreLetra, resetRelato, sustituye, tocaGracia, type Sit } from '../src/core/relato';
import { sanitizeSave } from '../src/core/save';
import { setVoice, setVoiceSink, speak, spokenMs, stop } from '../src/core/voice';
import { GameView } from '../src/games/base';
import { AHORCADO } from '../src/games/ahorcado';
import { create, guess, nextWord, ALPHABET, type HState } from '../src/games/ahorcado/rules';

const TODO = { jugador: 'Mar', rival: 'Javi', letra: 'Ñ', palabra: 'CAZUELA' };
const SITS = Object.keys(SITUACIONES) as Sit[];
const todas = CATALOGO.situaciones.flatMap((s) => s.frases);

/** Azar fijo para que las pruebas salgan siempre igual. */
function azar(seed = 7): () => number {
  let x = seed;
  return () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
}

describe('el repertorio', () => {
  it('trae 304 frases: 152 de cada longitud, 93 favoritas y 5 bromas de 3 pasos', () => {
    expect(todas).toHaveLength(304);
    expect(todas.filter((f) => f.longitud === 'corta')).toHaveLength(152);
    expect(todas.filter((f) => f.longitud === 'larga')).toHaveLength(152);
    expect(todas.filter((f) => f.favorita)).toHaveLength(93);
    expect(CATALOGO.bromas).toHaveLength(5);
    for (const b of CATALOGO.bromas) expect(b.frases).toHaveLength(3);
  });

  it('cada una de las 31 situaciones tiene su identificador, y ninguno sobra', () => {
    expect(SITS).toHaveLength(31);
    const claves = CATALOGO.situaciones.map((s) => `${s.seccion}|${s.situacion}`);
    expect([...Object.values(SITUACIONES)].sort()).toEqual([...claves].sort());
  });

  it('cada broma tiene asignadas tres situaciones', () => {
    expect(Object.keys(BROMAS).sort()).toEqual(CATALOGO.bromas.map((b) => b.tema).sort());
  });

  it('solo usa las cuatro marcas permitidas', () => {
    const textos = [...todas.map((f) => f.frase), ...CATALOGO.bromas.flatMap((b) => b.frases)];
    for (const t of textos) for (const m of t.matchAll(/\{(\w+)\}/g)) expect(['jugador', 'rival', 'letra', 'palabra']).toContain(m[1]);
  });
});

describe('sustituciones', () => {
  it('ninguna frase sale con llaves, asteriscos o marcas sin rellenar', () => {
    for (const f of [...todas.map((x) => x.frase), ...CATALOGO.bromas.flatMap((b) => b.frases)]) {
      const r = sustituye(f, TODO);
      for (const t of [r.texto, r.voz]) expect(t).not.toMatch(/[{}*]|undefined/);
    }
  });

  it('la letra se escribe tal cual y se dice con su nombre, eñe incluida', () => {
    const r = sustituye('{jugador} pide la {letra}. No está.', TODO);
    expect(r.texto).toBe('Mar pide la Ñ. No está.');
    expect(r.voz).toBe('Mar pide la eñe. No está.');
    expect(nombreLetra('W')).toBe('uve doble');
    expect(nombreLetra('y')).toBe('i griega');
  });

  it('la palabra se le da a la voz en minúsculas, para que no la deletree', () => {
    expect(sustituye('Era {palabra}.', TODO)).toEqual({ texto: 'Era CAZUELA.', voz: 'Era cazuela.' });
  });

  it('un nombre con llaves no cuela otra marca', () => {
    expect(sustituye('Le toca a {jugador}.', { jugador: '{palabra}', palabra: 'SECRETO' }).texto).toBe('Le toca a palabra.');
  });

  it('si falta un dato no se elige la frase: quien llama usa su aviso de siempre', () => {
    resetRelato(azar());
    expect(frase('turno', {})).toBeNull();
    expect(frase('lider', { jugador: 'Mar' }, 'señalado')).toBeNull();
    expect(frase('empate', {}, 'señalado', true)).not.toBeNull();
  });
});

describe('qué frase toca', () => {
  beforeEach(() => resetRelato(azar()));

  it('en lo frecuente solo salen frases cortas; las largas y favoritas, en lo señalado', () => {
    const porTexto = new Map<string, (typeof todas)[number]>();
    for (const s of CATALOGO.situaciones) for (const f of s.frases) porTexto.set(sustituye(f.frase, TODO).texto, f);
    for (const sit of SITS) {
      for (let i = 0; i < 30; i++) {
        for (const modo of ['frecuente', 'gracia'] as const) expect(porTexto.get(frase(sit, TODO, modo, true)!.texto)!.longitud).toBe('corta');
        const f = porTexto.get(frase(sit, TODO, 'señalado', true)!.texto)!;
        expect(f.longitud === 'larga' || f.favorita).toBe(true);
      }
    }
  });

  it('lo frecuente es de tono neutro y la gracia no lo es, mientras haya de dónde elegir', () => {
    const tono = new Map(CATALOGO.situaciones.flatMap((s) => s.frases.map((f) => [sustituye(f.frase, TODO).texto, f.tono] as const)));
    for (let i = 0; i < 20; i++) {
      expect(tono.get(frase('turno', TODO, 'frecuente')!.texto)).toBe('neutro');
      expect(tono.get(frase('turno', TODO, 'gracia')!.texto)).not.toBe('neutro');
    }
  });

  it('ninguna frase se repite hasta gastar su montón, ni dos veces seguidas al volver a barajar', () => {
    for (const sit of SITS) {
      const s = CATALOGO.situaciones.find((x) => `${x.seccion}|${x.situacion}` === SITUACIONES[sit])!;
      const monton = s.frases.filter((f) => f.longitud === 'larga' || f.favorita).length;
      const vistas: string[] = [];
      for (let i = 0; i < monton * 3; i++) vistas.push(frase(sit, TODO, 'señalado', true)!.texto);
      expect(new Set(vistas.slice(0, monton)).size).toBe(monton);
      for (let i = 1; i < vistas.length; i++) expect(vistas[i]).not.toBe(vistas[i - 1]);
    }
  });

  it('la gracia llega una de cada tres veces', () => {
    const serie = Array.from({ length: 12 }, () => tocaGracia('jugada'));
    expect(serie.filter(Boolean)).toHaveLength(4);
    expect(serie.slice(0, 3)).toEqual([false, false, true]);
  });

  it('junta varias partes en una locución con sus puntos', () => {
    expect(junta([{ texto: 'Mar pide la Ñ', voz: 'Mar pide la eñe' }, null, 'Salen 2.'])).toEqual({ texto: 'Mar pide la Ñ. Salen 2.', voz: 'Mar pide la eñe. Salen 2.' });
    expect(junta([null, false])).toBeNull();
  });
});

describe('la broma recurrente', () => {
  it('una sola por sesión, en orden, y solo donde encaja', () => {
    for (let seed = 1; seed <= 25; seed++) {
      resetRelato(azar(seed));
      const primera = frase('empieza', {}, 'señalado')!;
      const b = estadoBroma()!;
      const textos = CATALOGO.bromas.find((x) => x.tema === b.tema)!.frases;
      expect(primera.texto).toBe(textos[0]);
      const [, medio, fin] = BROMAS[b.tema];
      // El remate no sale si antes no ha salido el paso del medio.
      expect(frase(fin, TODO, 'señalado')!.texto).not.toBe(sustituye(textos[2], TODO).texto);
      expect(estadoBroma()!.paso).toBe(1);
      // Una revancha no vuelve a empezar la broma ni elige otra.
      expect(CATALOGO.bromas.map((x) => x.frases[0])).not.toContain(frase('empieza', {}, 'señalado')!.texto);
      expect(estadoBroma()).toEqual({ tema: b.tema, paso: 1 });
      expect(frase(medio, TODO, 'frecuente')!.texto).toBe(sustituye(textos[1], TODO).texto);
      expect(frase(fin, TODO, 'señalado')!.texto).toBe(sustituye(textos[2], TODO).texto);
      // Gastada, no vuelve en toda la sesión.
      for (const sit of [medio, fin, 'empieza'] as Sit[]) expect(textos.map((t) => sustituye(t, TODO).texto)).not.toContain(frase(sit, TODO, 'señalado')!.texto);
    }
  });

  it('pegada a otra frase no se gasta', () => {
    resetRelato(azar(3));
    frase('empieza', {}, 'señalado');
    const b = estadoBroma()!;
    frase(BROMAS[b.tema][1], TODO, 'señalado', true);
    expect(estadoBroma()!.paso).toBe(1);
  });
});

describe('la voz: prioridades', () => {
  let dicho: string[];
  beforeEach(() => {
    vi.useFakeTimers();
    dicho = [];
    setVoice('relata', false);
    setVoiceSink((t) => dicho.push(t));
  });
  afterEach(() => {
    setVoiceSink(null);
    vi.useRealTimers();
  });

  it('una jugada no corta un aviso importante: espera a que acabe', () => {
    speak('¡Escoba de Mar!');
    speak('Te toca, Javi.', 'jugada');
    expect(dicho).toEqual(['¡Escoba de Mar!']);
    vi.advanceTimersByTime(spokenMs('¡Escoba de Mar!') + 10);
    expect(dicho).toEqual(['¡Escoba de Mar!', 'Te toca, Javi.']);
  });

  it('las jugadas no se acumulan: la que llega sustituye a la que esperaba', () => {
    speak('Mar echa el tres de oros.', 'jugada');
    speak('Javi echa el rey de copas.', 'jugada');
    speak('Lucía echa el as de bastos.', 'jugada');
    vi.advanceTimersByTime(20000);
    expect(dicho).toEqual(['Mar echa el tres de oros.', 'Lucía echa el as de bastos.']);
  });

  it('el aviso de turno no borra la jugada que esperaba: se dicen las dos, en su orden', () => {
    speak('Mar echa el tres de oros.', 'jugada');
    speak('Javi echa el rey de copas.', 'jugada');
    speak('Le toca a Lucía.', 'turno');
    vi.advanceTimersByTime(20000);
    expect(dicho).toEqual(['Mar echa el tres de oros.', 'Javi echa el rey de copas. Le toca a Lucía.']);
  });

  it('una jugada nueva sustituye al aviso de turno que esperaba', () => {
    speak('Mar echa el tres de oros.', 'jugada');
    speak('Le toca a Javi.', 'turno');
    speak('Javi echa el rey de copas.', 'jugada');
    vi.advanceTimersByTime(20000);
    expect(dicho).toEqual(['Mar echa el tres de oros.', 'Javi echa el rey de copas.']);
  });

  it('un aviso importante sale al momento y descarta la jugada que esperaba', () => {
    speak('Mar echa el tres de oros.', 'jugada');
    speak('Te toca, Javi.', 'jugada');
    speak('Fin de la ronda.');
    vi.advanceTimersByTime(20000);
    expect(dicho).toEqual(['Mar echa el tres de oros.', 'Fin de la ronda.']);
  });

  it('una jugada que lleva demasiado esperando ya no se dice', () => {
    const largo = 'Mar gana la partida. '.repeat(12);
    speak(largo);
    speak('Te toca, Javi.', 'jugada');
    vi.advanceTimersByTime(spokenMs(largo.trim()) + 100);
    expect(dicho).toHaveLength(1);
  });

  it('con «solo lo importante» no se relatan jugadas, y callada no dice nada', () => {
    setVoice('importante', false);
    speak('Mar echa el tres de oros.', 'jugada');
    speak('¡Escoba de Mar!');
    setVoice('no', false);
    speak('Fin de la ronda.');
    vi.advanceTimersByTime(20000);
    expect(dicho).toEqual(['¡Escoba de Mar!']);
  });

  it('al silenciar o salir de la mesa se cancela lo que esperaba', async () => {
    speak('¡Escoba de Mar!');
    speak('Te toca, Javi.', 'jugada');
    await stop();
    vi.advanceTimersByTime(20000);
    expect(dicho).toEqual(['¡Escoba de Mar!']);
    speak('¡Escoba de Mar!');
    speak('Te toca, Javi.', 'jugada');
    setVoice('no', false);
    vi.advanceTimersByTime(20000);
    expect(dicho).toHaveLength(2);
  });

  it('no dice comillas ni espacios de más', () => {
    speak('Lucía  canta «¡Burro!»');
    expect(dicho).toEqual(['Lucía canta ¡Burro!']);
  });
});

/** Una partida de mentira con lo justo para probar el narrador de la base. */
function mesa(over: Record<string, unknown> = {}) {
  const seats = [{ kind: 'persona' }, { kind: 'persona' }, { kind: 'maquina' }, { kind: 'persona' }];
  const base = {
    alive: true,
    busy: false,
    timers: [],
    called: '',
    waiting: 0,
    fresh: false,
    streak: {},
    standing: null,
    cfg: { seats },
    table: { game: 'ahorcado' },
    phones: { hub: { paused: false, publish: () => undefined } },
    app: { hasDialog: () => false },
    name: (i: number) => ['Mar', 'Javi', 'Doña Remedios', 'Lucía'][i],
    isMachine: (i: number) => i === 2,
    say: vi.fn(),
    ...over,
  };
  return Object.create(GameView.prototype, Object.getOwnPropertyDescriptors(base)) as GameView<unknown> & typeof base;
}

describe('el narrador en la partida', () => {
  let dicho: string[];
  beforeEach(() => {
    vi.useFakeTimers();
    dicho = [];
    resetRelato(azar());
    setVoice('relata', false);
    setVoiceSink((t) => dicho.push(t));
  });
  afterEach(() => {
    setVoiceSink(null);
    vi.useRealTimers();
  });
  const pasa = (ms = 20000) => vi.advanceTimersByTime(ms);

  it('solo relata con móviles y con el ajuste puesto', () => {
    expect(mesa().relata()).toBe(true);
    expect(mesa({ phones: null }).relata()).toBe(false);
    setVoice('importante', false);
    expect(mesa().relata()).toBe(false);
    expect(mesa().cuenta(['Mar echa el tres de oros.'])).toBe(false);
    expect(dicho).toEqual([]);
  });

  it('llama por su nombre a quien le toca, una vez: ni la pausa ni reconectar lo repiten', () => {
    const v = mesa();
    v.callTurn(0);
    v.callTurn(0);
    v.callTurn(0);
    pasa(5000);
    expect(dicho).toHaveLength(1);
    expect(dicho[0]).toContain('Mar');
    v.callTurn(1);
    pasa(5000);
    expect(dicho[1]).toContain('Javi');
  });

  it('a la máquina no la llama, y después vuelve a llamar a la persona', () => {
    const v = mesa();
    v.callTurn(0);
    pasa(5000);
    v.callTurn(2);
    v.callTurn(0);
    pasa(5000);
    expect(dicho).toHaveLength(2);
    expect(dicho.join(' ')).not.toContain('Remedios');
  });

  it('en una partida recién empezada da primero la bienvenida; en una retomada o en la revancha sin partida nueva, no', () => {
    const v = mesa({ fresh: true });
    v.callTurn(0);
    pasa(15000);
    expect(dicho).toHaveLength(2);
    expect(dicho[1]).toContain('Mar');
    v.callTurn(1);
    pasa(15000);
    expect(dicho).toHaveLength(3);
  });

  it('si el turno se alarga lo recuerda una vez, pero no en pausa ni si ya ha jugado', () => {
    vi.setSystemTime(new Date('2026-12-23T18:00:00'));
    const v = mesa();
    v.callTurn(0);
    pasa(31000);
    expect(dicho).toHaveLength(2);
    expect(dicho[1]).toContain('Mar');
    pasa(120000);
    expect(dicho).toHaveLength(2);
    // En pausa (móvil desconectado, diálogo abierto) no se mete prisa a nadie.
    const p = mesa({ phones: { hub: { paused: true } } });
    p.callTurn(1);
    pasa(120000);
    expect(dicho).toHaveLength(3);
    // Si ya ha jugado y le toca a otro, el recordatorio del anterior no llega.
    const w = mesa();
    w.callTurn(0);
    pasa(10000);
    w.callTurn(1);
    pasa(25000);
    expect(dicho.filter((t) => t.includes('Mar'))).toHaveLength(3);
  });

  it('los recordatorios de espera van espaciados', () => {
    vi.setSystemTime(new Date('2026-12-23T19:00:00'));
    const v = mesa();
    v.callTurn(0);
    pasa(31000);
    const antes = dicho.length;
    v.callTurn(1);
    pasa(31000);
    // Solo el aviso de turno de Javi: el recordatorio se guarda porque hubo otro hace poco.
    expect(dicho.length).toBe(antes + 1);
  });

  it('comenta la racha al tercer fallo seguido y no en cada uno', () => {
    const v = mesa();
    expect(v.racha(0, false)).toBeNull();
    expect(v.racha(0, false)).toBeNull();
    expect(v.racha(0, false)!.texto).toContain('Mar');
    expect(v.racha(0, false)).toBeNull();
    expect(v.racha(0, true)).toBeNull();
  });

  it('al acabar la ronda cuenta el cambio de líder, el empate o la remontada', () => {
    const v = mesa();
    expect(v.tabla([3, 1, 0, 2])).toBeNull();
    const lider = v.tabla([3, 5, 0, 2])!;
    expect(lider.texto).toContain('Javi');
    expect(lider.texto).toContain('Mar');
    expect(v.tabla([5, 5, 0, 2])).not.toBeNull();
    expect(v.tabla([5, 5, 3, 2])!.texto).toContain('Remedios');
    expect(v.tabla([5, 5, 3, 2])).toBeNull();
  });

  it('al cambiar de mesa calla: no deja frases esperando para la partida siguiente', () => {
    const v = mesa({ clockTimer: null });
    speak('¡Escoba de Mar!');
    v.callTurn(1);
    v.destroy();
    pasa();
    expect(dicho).toEqual(['¡Escoba de Mar!']);
  });

  it('en el diploma dice la victoria y propone la revancha', () => {
    const v = mesa();
    const t = v.farewell({ winner: 'Mar', identity: 0, facts: [], winners: [0], last: 3 })!;
    expect(t).toContain('Mar');
    expect(t).toContain('Lucía');
    expect(mesa({ phones: null }).farewell({ winner: 'Mar', identity: 0, facts: [], winners: [0] })).toBeUndefined();
  });
});

describe('Ahorcado: la voz no cuenta el secreto', () => {
  let dicho: string[];
  beforeEach(() => {
    vi.useFakeTimers();
    dicho = [];
    resetRelato(azar());
    setVoice('relata', false);
    setVoiceSink((t) => dicho.push(t));
  });
  afterEach(() => {
    setVoiceSink(null);
    vi.useRealTimers();
  });

  const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f]/g, '').toUpperCase();

  it('en partidas enteras, la palabra solo se nombra cuando ha terminado', () => {
    const View = AHORCADO.view as unknown as { prototype: object };
    let jugadas = 0;
    let finales = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const rnd = azar(seed);
      let s: HState = create(3, { mode: seed % 2 ? 'turnos' : 'juntos', maxMiss: 8, theme: 'variado', length: 'todas', rounds: 3 }, seed);
      const panel: string[] = [];
      const v = Object.create(View.prototype, Object.getOwnPropertyDescriptors({ ...mesa(), fewTold: false, say: (a: string, b = '') => panel.push(`${a} ${b}`) })) as { tell(r: HState, seat: number): void; fewTold: boolean };
      for (let guard = 0; guard < 400 && s.phase !== 'over'; guard++) {
        if (s.phase === 'round') {
          s = nextWord(s) as HState;
          v.fewTold = false;
          continue;
        }
        const libres = ALPHABET.filter((l) => !s.used.includes(l));
        const r = guess(s, s.turn, libres[Math.floor(rnd() * libres.length)]);
        if (typeof r === 'string') continue;
        const seat = s.turn;
        dicho.length = 0;
        panel.length = 0;
        v.tell(r, seat);
        vi.advanceTimersByTime(30000);
        const todo = norm([...dicho, ...panel].join(' '));
        expect(todo.length).toBeGreaterThan(0);
        const palabra = new RegExp(`(^|[^A-ZÑ])${norm(r.word)}([^A-ZÑ]|$)`);
        if (r.phase === 'play') {
          jugadas++;
          expect(todo).not.toMatch(palabra);
        } else {
          finales++;
          expect(todo).toMatch(palabra);
        }
        s = r;
      }
    }
    expect(jugadas).toBeGreaterThan(100);
    expect(finales).toBeGreaterThan(20);
  });
});

describe('Ahorcado con móviles: el turno siempre llega al móvil', () => {
  afterEach(() => setVoiceSink(null));

  // Con el relato puesto no se escribe «Le toca a…» en el panel (se conserva la jugada relatada).
  // Ese aviso era también el que avisaba a los móviles: sin él, el segundo jugador se quedaba con las
  // letras apagadas y la partida se paraba.
  for (const nivel of ['relata', 'importante', 'no'] as const) {
    it(`con la voz en «${nivel}», al pasar el turno se avisa a los móviles`, async () => {
      resetRelato(azar());
      setVoice(nivel, false);
      setVoiceSink(() => undefined);
      let s: HState = create(3, { mode: 'turnos', maxMiss: 8, theme: 'variado', length: 'todas', rounds: 2 }, 3);
      const falla = ALPHABET.find((l) => !s.word.includes(l))!;
      s = guess(s, s.turn, falla) as HState;
      expect(s.turn).toBe(1);
      const publish = vi.fn();
      const View = AHORCADO.view as unknown as { prototype: object };
      const v = Object.create(
        View.prototype,
        Object.getOwnPropertyDescriptors({
          ...mesa(),
          state: s,
          flowing: false,
          helped: true,
          lastText: '',
          phones: { ensure: async () => true, status: () => 'Con su móvil', hub: { paused: false, publish } },
          render: () => undefined,
          showTurn: () => undefined,
          turnTick: () => undefined,
          standardActions: () => undefined,
          isMachine: () => false,
          later: () => undefined,
          msgBox: { replaceChildren: () => undefined },
          say(this: { phones: { hub: { publish(): void } } }) {
            this.phones.hub.publish();
          },
        }),
      ) as { flow(): Promise<void> };
      await v.flow();
      expect(publish).toHaveBeenCalled();
    });
  }
});

describe('guardado: la voz pasa de Sí/No a tres valores', () => {
  it('quien la tenía puesta gana el relato y quien no, sigue callada', () => {
    expect(sanitizeSave({ version: 2, settings: { voice: true } }).settings.voice).toBe('relata');
    expect(sanitizeSave({ version: 2, settings: { voice: false } }).settings.voice).toBe('no');
    expect(sanitizeSave({ version: 3, settings: { voice: 'importante' } }).settings.voice).toBe('importante');
    expect(sanitizeSave({ version: 3, settings: { voice: 'gritos' } }).settings.voice).toBe('relata');
  });
});
