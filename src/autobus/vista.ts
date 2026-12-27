/**
 * Dibuja la carretera y el autobús con WebGL a pelo: colores planos, sin texturas ni luces en vivo, para
 * que la gráfica de la tele (Mali-G31) solo tenga que rellenar.
 */
import type { Rama } from './camino';
import { type Calle, SALTO } from './calle';
import type { Carretera } from './carretera';
import type { Autobus } from './fisica';
import type { Persona } from './linea';
import { arruga, estado } from './danos';
import { alfombra, apanos, autobus, baca, BYTES, chispa, cielo, coche, humo, LUCES, Malla, persona, tractor, type Trozo, TROZO, trozoPocoAPoco, vaca, valla } from './malla';
import type { Recorrido } from './recorridos';
import { PASO, type Clima, type Ruta } from './ruta';
import { escribe, type Letrero, letrerosDe } from './letreros';
import { ciclista, CUELGA, foco, furgo, LUCES_SEMAFORO, TRAS_PASO } from './urbe';
import { ALFOMBRA, type Cosa, type Lance, MORRO, PEGADA } from './trafico';

const LEJOS = 430;
/** Más allá, un coche son cuatro puntos; en la ciudad hay muchos y se tapan unos a otros. */
const COCHES = 330;
const COCHES_CIUDAD = 210;

type M4 = Float32Array;

function mul(a: M4, b: M4): M4 {
  const r = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) r[c * 4 + f] = a[f] * b[c * 4] + a[4 + f] * b[c * 4 + 1] + a[8 + f] * b[c * 4 + 2] + a[12 + f] * b[c * 4 + 3];
  return r;
}

/** Posición y giros (rumbo, cabeceo, balanceo) de un objeto que mira hacia −z. */
function lugar(x: number, y: number, z: number, rumbo = 0, cabeceo = 0, balanceo = 0): M4 {
  const [sr, cr, sc, cc, sb, cb] = [Math.sin(rumbo), Math.cos(rumbo), Math.sin(cabeceo), Math.cos(cabeceo), Math.sin(balanceo), Math.cos(balanceo)];
  // Los tres giros ya multiplicados: se hace decenas de veces por fotograma.
  return new Float32Array([cr * cb + sr * sc * sb, -cc * sb, sr * cb - cr * sc * sb, 0, cr * sb - sr * sc * cb, cc * cb, sr * sb + cr * sc * cb, 0, -sr * cc, -sc, cr * cc, 0, x, y, z, 1]);
}

const escala = (x: number, y: number, z: number): M4 => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);

const VS = `attribute vec3 p;attribute vec3 c;uniform mat4 m;uniform vec3 bruma;uniform vec2 rango;uniform vec3 tinte;varying vec3 v;
void main(){gl_Position=m*vec4(p,1.);float f=clamp((gl_Position.w-rango.x)*rango.y,0.,1.);v=mix(c*tinte,bruma,f);}`;
const FS = `precision mediump float;varying vec3 v;uniform float a;void main(){gl_FragColor=vec4(v,a);}`;

/** Letreros: lo mismo, con el texto en una textura. */
const VS_LETRA = `attribute vec3 p;attribute vec2 t;uniform mat4 m;uniform vec2 rango;varying vec2 w;varying float f;
void main(){gl_Position=m*vec4(p,1.);f=clamp((gl_Position.w-rango.x)*rango.y,0.,1.);w=t;}`;
const FS_LETRA = `precision mediump float;varying vec2 w;varying float f;uniform sampler2D s;uniform vec3 bruma;uniform vec3 tinte;
void main(){gl_FragColor=vec4(mix(texture2D(s,w).rgb*tinte,bruma,f),1.);}`;
/** Desde aquí ya se distinguen. */
const SE_LEE = 230;

/** Los trozos que empiezan más allá van sin detalles: a esa distancia no llegan a dos puntos de pantalla. */
const DE_CERCA = 130;
/** Milisegundos por fotograma para ir preparando el trozo siguiente. */
const RATO = 1.5;
/** Si falta uno que ya está a menos de estos metros, se le dedica más. */
const URGE = 260;
const RATO_URGE = 8;

interface Pieza {
  buf: WebGLBuffer;
  /** Qué vértices van en cada triángulo. */
  ind: WebGLBuffer;
  /** Índices que se pintan, y los que bastan de lejos. */
  n: number;
  lejos: number;
}

export class Vista {
  private gl: WebGLRenderingContext;
  private u: Record<'m' | 'bruma' | 'rango' | 'tinte' | 'a', WebGLUniformLocation | null>;
  private ul: Record<'m' | 'bruma' | 'rango' | 'tinte', WebGLUniformLocation | null>;
  private liso: WebGLProgram;
  private letra: WebGLProgram;
  /** Letreros de cada carretera, y los ya escritos: su textura y sus esquinas. */
  private letreros = new WeakMap<Ruta, Letrero[]>();
  private escritos = new Map<string, { tex: WebGLTexture; buf: WebGLBuffer }>();
  private bruma: readonly [number, number, number] = [1, 1, 1];
  /** Trozos ya preparados, por carretera y número. */
  private trozos = new Map<string, Pieza & { id: number; k: number; origen: readonly [number, number, number] }>();
  private libres: Pick<Pieza, 'buf' | 'ind'>[] = [];
  /** Trozo a medio hacer. */
  private obra: { clave: string; id: number; k: number; poco: Generator<void, Trozo> } | null = null;
  private bus: Record<'chasis' | 'caja' | 'pilotos' | 'sombra' | 'parachoques', Pieza>;
  /** Maletas de la baca: las que se han soltado van por el aire (posición y velocidad en la carretera). */
  private maletas: { p: Pieza; en: readonly [number, number, number]; vuela?: { s: number; x: number; y: number; v: number; vx: number; vy: number; t: number } }[];
  private suelta = 0;
  /** Las que siguen en su sitio, todas en una pieza: se rehace al soltarse otra. */
  private baca: Pieza;
  /** Lo que queda de sacudida, y lo que lleva roto en este turno. */
  private sacude = 0;
  private dano = 0;
  /** Cajas cada vez más abolladas: se hacen al hacer falta. */
  private rotas: { caja: Pieza; pilotos: Pieza }[] = [];
  private apanos: Record<'grietas' | 'cinta' | 'piloto' | 'humo' | 'chispa', Pieza>;
  private sol: readonly [number, number, number] = [1, 1, 1];
  private cielo: Pieza;
  private coches: Pieza[];
  private tractor: Pieza;
  private vacas: Pieza[];
  private personas: Pieza[];
  private alfombras: Pieza[];
  private valla: Pieza;
  private furgo: Pieza;
  private foco: Pieza;
  private ciclistas: Pieza[];
  /** Luz sobre los vehículos: baja poco a poco dentro del túnel. */
  private luz = 1;
  private reloj = 0;
  /** Rumbo de la cámara: sigue al autobús con un poco de pereza. */
  private rumbo: number | null = null;
  /** Balanceo y cabeceo de la carrocería, con su muelle. */
  private bal = 0;
  private balV = 0;
  private cab = 0;
  private campo = 48;

  constructor(
    readonly canvas: HTMLCanvasElement,
    ancho = 1920,
  ) {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('Esta tele no deja dibujar en tres dimensiones.');
    this.gl = gl;
    this.tamano(ancho);
    const programa = (vs: string, fs: string, segundo: string) => {
      const prog = gl.createProgram()!;
      for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(t)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(prog, s);
      }
      gl.bindAttribLocation(prog, 0, 'p');
      gl.bindAttribLocation(prog, 1, segundo);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'WebGL');
      return prog;
    };
    const letra = programa(VS_LETRA, FS_LETRA, 't');
    this.letra = letra;
    this.ul = { m: gl.getUniformLocation(letra, 'm'), bruma: gl.getUniformLocation(letra, 'bruma'), rango: gl.getUniformLocation(letra, 'rango'), tinte: gl.getUniformLocation(letra, 'tinte') };
    this.liso = programa(VS, FS, 'c');
    gl.useProgram(this.liso);
    const loc = (n: string) => gl.getUniformLocation(this.liso, n);
    this.u = { m: loc('m'), bruma: loc('bruma'), rango: loc('rango'), tinte: loc('tinte'), a: loc('a') };
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const b = autobus();
    this.bus = { chasis: this.sube(b.chasis), caja: this.sube(b.caja), pilotos: this.sube(b.pilotos), sombra: this.sube(b.sombra), parachoques: this.sube(b.parachoques) };
    const a = apanos();
    this.apanos = { grietas: this.sube(a.grietas), cinta: this.sube(a.cinta), piloto: this.sube(a.piloto), humo: this.sube(humo()), chispa: this.sube(chispa()) };
    this.maletas = b.maletas.map((m) => ({ p: this.sube(m.malla), en: m.en }));
    this.baca = this.sube(baca(b.maletas));
    this.cielo = this.sube(cielo('dia'));
    this.nueva('dia');
    this.alfombras = [0, 1].map((c) => this.sube(alfombra(c)));
    this.valla = this.sube(valla());
    this.furgo = this.sube(furgo());
    this.foco = this.sube(foco());
    this.ciclistas = [0, 1, 2, 3, 4, 5].map((c) => this.sube(ciclista(c)));
    this.coches = [0, 1, 2, 3, 4].map((c) => this.sube(coche(c)));
    this.tractor = this.sube(tractor());
    this.personas = [0, 1, 2, 3, 4, 5].map((c) => this.sube(persona(c)));
    this.vacas = [0, 1].map((c) => {
      const m = new Malla(400);
      vaca(m, c);
      return this.sube(m);
    });
  }

  /** Otro viaje: otra carretera, otra luz y el autobús como nuevo. */
  nueva(clima: Clima, fondo?: Recorrido['fondo']): void {
    this.libres.push(...this.trozos.values());
    this.trozos.clear();
    this.obra = null;
    for (const m of this.maletas) m.vuela = undefined;
    if (this.suelta) this.baca = this.sube(baca(autobus().maletas), this.baca);
    this.suelta = this.sacude = this.dano = this.bal = this.balV = this.cab = 0;
    this.rumbo = null;
    const { bajo, luz } = LUCES[clima];
    this.sol = luz;
    for (const { tex, buf } of this.escritos.values()) {
      this.gl.deleteTexture(tex);
      this.gl.deleteBuffer(buf);
    }
    this.escritos.clear();
    this.bruma = [bajo[0] / 255, bajo[1] / 255, bajo[2] / 255];
    this.gl.uniform3f(this.u.bruma, ...this.bruma);
    this.cielo = this.sube(cielo(clima, fondo), this.cielo);
  }

  /** De 0 (como nuevo) a 5 (chatarra). */
  get estado(): number {
    return estado(this.dano);
  }
  /** La carrocería que toca, según lo que lleva roto. */
  private carroceria(): { caja: Pieza; pilotos: Pieza } {
    const e = this.estado;
    if (e < 2) return this.bus;
    return (this.rotas[e] ??= (() => {
      const b = autobus([0, 0, 0.12, 0.22, 0.34, 0.5][e]);
      return { caja: this.sube(b.caja), pilotos: this.sube(b.pilotos) };
    })());
  }

  /** Se nota el golpe: sacudida, una maleta que vuela y algo más que se rompe. */
  golpe(que: Lance, b: Autobus): void {
    const fuerza = { vaca: 0.55, coche: 1, frente: 1.3, lado: 0.35, valla: 0.5, pelos: 0, despega: 0, peaton: 0.12, bici: 0.12, rojo: 0 }[que];
    if (!fuerza) return;
    this.sacude = Math.max(this.sacude, fuerza);
    this.balV += (Math.random() < 0.5 ? -1 : 1) * fuerza * 1.6;
    this.dano += arruga(que);
    if (que === 'lado' || que === 'peaton' || que === 'bici') return;
    const m = this.maletas[this.suelta];
    if (!m) return;
    this.suelta++;
    this.baca = this.sube(baca(autobus().maletas.slice(this.suelta)), this.baca);
    m.vuela = { s: b.s - m.en[2], x: b.x + m.en[0], y: m.en[1], v: b.v * 0.55, vx: (m.en[0] || 1) * 3.5, vy: 6.5, t: 0 };
  }

  get ancho(): number {
    return this.canvas.width;
  }

  /** Puntos de ancho del dibujo (la tele lo estira a toda la pantalla). */
  tamano(ancho: number): void {
    this.canvas.width = ancho;
    this.canvas.height = Math.round((ancho * 9) / 16);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  private sube(m: Malla, { buf, ind }: Pick<Pieza, 'buf' | 'ind'> = { buf: this.gl.createBuffer()!, ind: this.gl.createBuffer()! }): Pieza {
    const gl = this.gl;
    const { v, i, lejos } = m.compacta();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ind);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
    return { buf, ind, n: i.length, lejos };
  }

  private pinta(p: Pieza, m: M4, tinte: readonly [number, number, number] = this.sol, alfa = 1, n = p.n): void {
    const gl = this.gl;
    gl.uniformMatrix4fv(this.u.m, false, m);
    gl.uniform3f(this.u.tinte, tinte[0], tinte[1], tinte[2]);
    gl.uniform1f(this.u.a, alfa);
    gl.bindBuffer(gl.ARRAY_BUFFER, p.buf);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, BYTES, 0);
    gl.vertexAttribPointer(1, 3, gl.UNSIGNED_BYTE, true, BYTES, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ind);
    gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
  }

  /** Trozos de carretera que hacen falta. Los de más allá se van haciendo poco a poco, antes de que se vean. */
  private prepara(ramas: readonly Rama[], s: number): (Pieza & { k: number; origen: readonly [number, number, number] })[] {
    const largo = TROZO * PASO;
    const primero = Math.max(0, Math.floor((s - 25) / largo));
    const ultimo = Math.floor((s + LEJOS) / largo);
    for (const [clave, t] of this.trozos)
      if (t.k < primero || t.k > ultimo + 2 || !ramas.some((r) => r.c.id === t.id)) {
        this.libres.push(t);
        this.trozos.delete(clave);
      }
    if (this.obra && !ramas.some((r) => r.c.id === this.obra!.id)) this.obra = null;
    const deprisa = !this.trozos.size;
    const ahora = performance.now();
    for (let k = primero; k <= ultimo + 1; k++)
      for (const { c, desde } of ramas) {
        const clave = `${c.id}:${k}`;
        if ((k + 1) * TROZO <= desde || this.trozos.has(clave)) continue;
        // Si ya tendría que verse, primero ese.
        if (this.obra?.clave !== clave && (!this.obra || k <= ultimo)) this.obra = { clave, id: c.id, k, poco: trozoPocoAPoco(c, k, desde) };
        const rato = k * TROZO * PASO < s + URGE ? RATO_URGE : RATO;
        while (this.obra && (deprisa || performance.now() < ahora + rato)) {
          const { value, done } = this.obra.poco.next();
          if (!done) continue;
          this.trozos.set(this.obra.clave, { ...this.sube(value.malla, this.libres.pop()), id: this.obra.id, k: this.obra.k, origen: value.origen });
          this.obra = null;
          if (!deprisa) return this.puestos(ultimo);
        }
        if (this.obra) return this.puestos(ultimo);
      }
    return this.puestos(ultimo);
  }
  private puestos(ultimo: number): (Pieza & { k: number; origen: readonly [number, number, number] })[] {
    return [...this.trozos.values()].filter((t) => t.k <= ultimo).sort((a, b) => a.k - b.k);
  }

  /** `ramas`: las carreteras que se ven. `de`: aquella por la que van las cosas y la gente. */
  dibuja(c: Carretera, b: Autobus, dt: number, cosas: readonly Cosa[] = [], gente: readonly Persona[] = [], ramas: readonly Rama[] = [{ c, desde: 0 }], de: Carretera = c, calle?: Calle): void {
    const gl = this.gl;
    const p = c.en(b.s);
    const lejos = c.en(b.s + 24);
    const x = p.x + Math.cos(p.rumbo) * b.x;
    const z = p.z + Math.sin(p.rumbo) * b.x;
    const rumbo = p.rumbo + b.h;
    const cuesta = Math.atan2(c.en(b.s + 5).y - c.en(Math.max(0, b.s - 5)).y, 10);

    // Carrocería: se vence hacia fuera en las curvas y cabecea al frenar.
    this.balV += ((b.lado * 0.017 - this.bal) * 60 - this.balV * 7) * dt;
    this.bal += this.balV * dt;
    this.cab += (Math.max(-5, Math.min(3, b.frente)) * 0.007 - this.cab) * Math.min(1, dt * 7);

    const quiere = rumbo + (lejos.rumbo - p.rumbo) * 0.45;
    this.rumbo = this.rumbo === null ? quiere : this.rumbo + (quiere - this.rumbo) * (1 - Math.exp(-dt / 0.2));
    this.reloj += dt;
    this.sacude = Math.max(0, this.sacude - dt * 2.2);
    const [ta, tb] = [Math.sin(this.reloj * 61) * this.sacude * 0.45, Math.sin(this.reloj * 47 + 1) * this.sacude * 0.5];
    const cx = x - Math.sin(this.rumbo) * 15 + Math.cos(this.rumbo) * ta;
    const cz = z + Math.cos(this.rumbo) * 15 + Math.sin(this.rumbo) * ta;
    const cy = p.y + 5.8 + tb;

    // Cámara: todo se dibuja respecto a ella, para no perder precisión al alejarse del principio.
    const [n, f] = [1, 700];
    // Al correr se abre el campo de visión: se nota la velocidad.
    this.campo += (48 + b.v * 0.62 - this.campo) * Math.min(1, dt * 3);
    const foco = 1 / Math.tan((this.campo * Math.PI) / 360);
    const proy = new Float32Array([(foco * 9) / 16, 0, 0, 0, 0, foco, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
    const mira = -0.2 + cuesta * 0.6;
    const [sr, cr, sm, cm] = [Math.sin(this.rumbo), Math.cos(this.rumbo), Math.sin(mira), Math.cos(mira)];
    const vista = new Float32Array([cr, -sr * sm, -sr * cm, 0, 0, cm, -sm, 0, sr, cr * sm, cr * cm, 0, 0, 0, 0, 1]);
    const cam = mul(proy, vista);

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(this.u.rango, 170, 1 / (LEJOS - 190));
    // Lo de delante primero: lo que tapa ya no se rellena.
    const base = [x - cx, p.y - cy, z - cz] as const;
    // Hecho polvo va vencido de un lado y bota: solo se ve, no se nota al conducir.
    const vencido = [0, 0, 0.012, 0.025, 0.045, 0.07][this.estado];
    const bote = vencido * Math.abs(Math.sin(this.reloj * 9)) * Math.min(1, b.v / 8);
    const chasis = mul(cam, lugar(base[0], base[1], base[2], rumbo, cuesta));
    const caja = mul(cam, mul(lugar(base[0], base[1], base[2], rumbo, cuesta), lugar(0, bote - vencido, 0, 0, this.cab, this.bal + vencido + bote * 0.3)));
    const dentro = (s: number) => c.ruta.zonaEn(s) === 'tunel';
    this.luz += ((dentro(b.s) ? 0.68 : 1) - this.luz) * Math.min(1, dt * 6);
    // En el túnel ya no hay sol: da igual la hora.
    const l0 = (this.luz - 0.68) / 0.32;
    const [r0, g0, b0] = this.sol;
    const tinte = [0.68 + (r0 - 0.68) * l0, 0.68 + (g0 - 0.68) * l0, 0.68 + (b0 - 0.68) * l0] as const;
    const e = this.estado;
    const chapa = this.carroceria();
    this.pinta(chapa.caja, caja, tinte);
    this.pinta(chapa.pilotos, caja, b.atras ? [1, 1, 0.92] : b.frena ? [1, 0.16, 0.1] : [0.5 * this.luz, 0.07, 0.07]);
    this.pinta(this.bus.chasis, chasis, tinte);
    // Se descuelga poco a poco, hasta arrastrar por un lado.
    const cuelga = [0, 0.06, 0.1, 0.17, 0.18, 0.19][e];
    this.pinta(this.bus.parachoques, cuelga ? mul(caja, lugar(0, -cuelga, 0, 0, 0, cuelga * 0.9 + (e > 2 ? Math.sin(this.reloj * 23) * 0.012 * Math.min(1, b.v / 6) : 0))) : caja, tinte);
    if (e > 1) {
      this.pinta(this.apanos.piloto, mul(caja, lugar(0.92, 0.74, 5.2, 0, 0, Math.sin(this.reloj * 5) * 0.25 * Math.min(1, b.v / 8) + this.bal * 3)), b.frena ? [1, 0.5, 0.45] : tinte);
      this.pinta(this.apanos.grietas, caja, tinte);
    }
    if (e > 2) this.pinta(this.apanos.cinta, caja, tinte);
    this.echa(b, e, chasis);
    if (this.baca.n) this.pinta(this.baca, caja, tinte);
    for (const m of this.maletas) {
      const w = m.vuela;
      if (!w) continue;
      w.t += dt;
      if (w.t > 4 || w.s < b.s - 16) continue;
      w.s += w.v * dt;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.vy -= 16 * dt;
      if (w.y < 0.25) {
        w.y = 0.25;
        w.vy = Math.abs(w.vy) * 0.35;
        w.v *= 0.5;
        w.vx *= 0.5;
      }
      const q = c.en(w.s);
      const g = w.y > 0.4 ? w.t * 8 : 0;
      this.pinta(m.p, mul(cam, lugar(q.x + Math.cos(q.rumbo) * w.x - cx, q.y + w.y - cy, q.z + Math.sin(q.rumbo) * w.x - cz, q.rumbo + g * 0.4, g, g * 0.6)), tinte);
    }
    for (const o of cosas) {
      if (o.s < b.s - 25 || o.s > b.s + (calle && b.ancho > 1 ? COCHES_CIUDAD : COCHES)) continue;
      const q = de.en(o.s);
      const l = dentro(o.s) ? ([0.68, 0.68, 0.68] as const) : this.sol;
      if (o.plana === 'pegada') {
        // Despachurrada contra la luneta: aparece de golpe y va resbalando.
        const t = o.golpe ?? 0;
        const pum = 1 + 0.35 * Math.exp(-t * 9) * Math.cos(t * 30);
        this.pinta(this.alfombras[o.color % 2], mul(mul(caja, lugar(o.x, 1.95 - 0.18 * t * t, MORRO + 0.1, 0, Math.PI / 2, Math.sin(t * 5) * 0.07)), escala(0.95 * pum, 1, 0.8 * pum)), l);
        continue;
      }
      const sitio = (alto: number, rumbo: number, cab = 0, bal = 0) => mul(cam, lugar(q.x + Math.cos(q.rumbo) * o.x - cx, q.y + alto - cy, q.z + Math.sin(q.rumbo) * o.x - cz, q.rumbo + rumbo, cab, bal));
      if (o.plana === 'alfombra') {
        // Por encima del autobús, dando vueltas como una tortita.
        const t = ((o.golpe ?? 0) - PEGADA) / ALFOMBRA;
        this.pinta(this.alfombras[o.color % 2], sitio(1.9 * (1 - t) + 18 * t * (1 - t), t * 5, Math.PI / 2 - t * 8), l);
        continue;
      }
      if (o.plana) {
        // Se hincha de golpe, da un bote y sigue al autobús con la mirada.
        const t = (o.golpe ?? 0) - PEGADA - ALFOMBRA;
        const e = 1 - Math.exp(-t * 7) * Math.cos(t * 16);
        this.pinta(this.vacas[o.color % 2], mul(sitio(Math.max(0, Math.sin(Math.min(1, t * 2.2) * Math.PI)) * 0.8, Math.atan2(b.x - o.x, b.s - o.s) + Math.sin(t * 9) * 0.25 * Math.exp(-t)), escala(2 - e, Math.max(0.06, e), 2 - e)), l);
        continue;
      }
      const g0 = o.vuelta ?? 0;
      const gira = o.tipo === 'vaca' ? (o.v || -o.x) * 9 : 0;
      const mira = o.tipo === 'vaca' ? Math.sign(gira) * (Math.PI / 2) : o.v < 0 ? Math.PI : 0;
      const sube = Math.atan2(de.en(o.s + 3).y - q.y, 3) * (o.tipo === 'vaca' ? 0 : o.v < 0 ? -1 : 1);
      // Las vacas dan saltitos al andar.
      const salto = o.tipo === 'vaca' && o.v ? Math.abs(Math.sin(o.x * 3)) * 0.12 : 0;
      const pieza = o.tipo === 'furgo' ? this.furgo : o.tipo === 'valla' ? this.valla : o.tipo === 'vaca' ? this.vacas[o.color % 2] : o.tipo === 'tractor' ? this.tractor : this.coches[o.color % 5];
      // Una valla golpeada acaba tumbada; un coche solo bota.
      const tumba = o.tipo === 'valla' && o.golpe !== undefined;
      this.pinta(pieza, sitio(salto + (o.y ?? 0) + (tumba ? 0.1 : 0), mira + (o.tipo === 'coche' ? g0 * 0.12 : g0 * 0.3), tumba ? Math.PI / 2 + g0 : sube, o.tipo === 'coche' ? Math.sin(g0) * 0.2 : 0), l);
      // Los cuatro intermitentes: «es un momento».
      if (o.tipo === 'furgo' && this.reloj % 0.9 < 0.45 && o.s > b.s) for (const z of [-0.82, 0.82]) this.pinta(this.foco, mul(sitio((o.y ?? 0) + 0.62, 0), mul(lugar(z, 0, 2.62), escala(0.34, 0.34, 1))), [1, 0.62, 0.1]);
    }
    if (calle) this.barrio(calle, de, b, cam, [cx, cy, cz]);
    for (const g of gente) {
      // Más lejos son un par de puntos.
      if (g.s < b.s - 14 || g.s > b.s + 120) continue;
      const q = de.en(g.s);
      const mira = g.va ? Math.atan2(g.va.x - g.x, g.va.s - g.s) : -Math.PI / 2;
      const bote = g.salta && !g.va ? Math.abs(Math.sin(this.reloj * 7 + g.s * 3)) * 0.45 : 0;
      this.pinta(this.personas[g.color % 6], mul(cam, lugar(q.x + Math.cos(q.rumbo) * g.x - cx, q.y + 0.06 + bote - cy, q.z + Math.sin(q.rumbo) * g.x - cz, q.rumbo + mira)));
    }
    for (const t of this.prepara(ramas, b.s)) {
      this.pinta(t, mul(cam, lugar(t.origen[0] - cx, t.origen[1] - cy, t.origen[2] - cz)), this.sol, 1, t.k * TROZO * PASO > b.s + DE_CERCA ? t.lejos : t.n);
    }
    this.lee(ramas, b.s, cam, [cx, cy, cz]);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    this.pinta(this.bus.sombra, chasis, [1, 1, 1], 0.42);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.uniform2f(this.u.rango, 1e6, 0);
    const g = 600;
    this.pinta(this.cielo, mul(cam, new Float32Array([g, 0, 0, 0, 0, g, 0, 0, 0, 0, g, 0, 0, 0, 0, 1])), [1, 1, 1]);
  }

  /** La gente de la ciudad: los que cruzan, los que van en bici, los que pasean por la acera y los semáforos. */
  private barrio(calle: Calle, de: Carretera, b: Autobus, cam: M4, [cx, cy, cz]: readonly [number, number, number]): void {
    const pon = (p: Pieza, s: number, x: number, alto: number, mira: number, luz = this.sol, dentro?: M4) => {
      const q = de.en(s);
      const m = mul(cam, lugar(q.x + Math.cos(q.rumbo) * x - cx, q.y + alto - cy, q.z + Math.sin(q.rumbo) * x - cz, q.rumbo + mira));
      this.pinta(p, dentro ? mul(m, dentro) : m, luz);
    };
    const r = this.reloj;
    for (const v of calle.vecinos) {
      if (v.s < b.s - 14 || v.s > b.s + 130) continue;
      const pieza = v.bici ? this.ciclistas[v.color] : this.personas[v.color];
      if (v.salto !== undefined) {
        // Voltereta por encima de la acera, y luego se queda mirando al autobús.
        const t = Math.min(1, v.salto / SALTO);
        const gira = t < 1 ? t * Math.PI * 2 : 0;
        pon(pieza, v.s, v.x, 6 * t * (1 - t) + (t < 1 ? 0.6 : 0), t < 1 ? 0 : Math.atan2(b.x - v.x, b.s - v.s) + Math.sin(r * 14) * 0.2, this.sol, mul(lugar(0, 0, 0, 0, 0, v.cae! > v.sale! ? gira : -gira), lugar(0, t < 1 ? -0.6 : 0, 0)));
      } else pon(pieza, v.s, v.x, v.bici ? 0 : Math.abs(Math.sin(r * 9 + v.color)) * 0.09, v.bici ? 0 : (Math.sign(v.va) * Math.PI) / 2);
    }
    // De paseo por las aceras: solo se ven, no se les puede alcanzar.
    const { ruta } = de;
    const cada = 13;
    for (let k = Math.max(0, Math.floor((b.s - 20) / cada)); k * cada < b.s + 75; k++)
      for (const lado of [-1, 1]) {
        const q = Math.abs(Math.sin(k * 12.99 + lado * 4.1) * 43758.5) % 1;
        const va = q < 0.5 ? 1 : -1;
        const s = k * cada + ((r * (0.9 + q) + q * 90) % cada) * va;
        if (ruta.ensanche(s / PASO) < 1 || ruta.calle.some((x) => x.que === 'semaforo' && Math.abs(x.i * PASO - s) < 7)) continue;
        pon(this.personas[Math.floor(q * 97) % 6], s, lado > 0 ? 13.7 + q : -7.6 - q * 0.4, Math.abs(Math.sin(r * 8 + k)) * 0.07 - 0.3, va > 0 ? 0 : Math.PI);
      }
    for (const p of calle.pasos) {
      if (!p.luz || p.s < b.s - 12 || p.s > b.s + 190) continue;
      const brilla = p.luz === 'rojo' ? ([1, 0.16, 0.1] as const) : p.luz === 'ambar' ? ([1, 0.75, 0.1] as const) : ([0.25, 0.95, 0.4] as const);
      for (const x of CUELGA) pon(this.foco, p.s, x, LUCES_SEMAFORO[p.luz], 0, brilla, mul(lugar(0, 0, TRAS_PASO + 0.14), escala(0.72, 0.72, 1)));
    }
  }

  /** Los letreros que se ven, en su sitio. */
  private lee(ramas: readonly Rama[], s: number, cam: M4, [cx, cy, cz]: readonly [number, number, number]): void {
    const gl = this.gl;
    let puesto = false;
    /** El siguiente que habrá que escribir: uno por fotograma, antes de que se lea. */
    let luego: Letrero | undefined;
    for (const { c, desde } of ramas) {
      let l = this.letreros.get(c.ruta);
      if (!l) this.letreros.set(c.ruta, (l = letrerosDe(c.ruta)));
      for (const x of l) {
        if (x.i < desde || x.i * PASO < s - 12) continue;
        if (x.i * PASO > s + SE_LEE) {
          if (x.i * PASO < s + 2 * SE_LEE && !this.escritos.has(x.lineas.join())) luego ??= x;
          continue;
        }
        const e = this.escrito(x);
        if (!puesto) {
          puesto = true;
          gl.useProgram(this.letra);
          gl.uniform3f(this.ul.bruma, ...this.bruma);
          gl.uniform2f(this.ul.rango, 170, 1 / (LEJOS - 190));
          // De noche brillan algo más que lo demás.
          gl.uniform3f(this.ul.tinte, Math.max(0.8, this.sol[0]), Math.max(0.8, this.sol[1]), Math.max(0.78, this.sol[2]));
        }
        const q = c.punto(x.i);
        gl.uniformMatrix4fv(this.ul.m, false, mul(cam, lugar(q.x - cx, q.y - cy, q.z - cz, q.rumbo)));
        gl.bindTexture(gl.TEXTURE_2D, e.tex);
        gl.bindBuffer(gl.ARRAY_BUFFER, e.buf);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
        gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    if (luego) this.escrito(luego);
    if (puesto) gl.useProgram(this.liso);
  }
  private escrito(x: Letrero): { tex: WebGLTexture; buf: WebGLBuffer } {
    const clave = x.lineas.join();
    const ya = this.escritos.get(clave);
    if (ya) return ya;
    const gl = this.gl;
    const e = { tex: gl.createTexture()!, buf: gl.createBuffer()! };
    gl.bindTexture(gl.TEXTURE_2D, e.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, escribe(x));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.bindBuffer(gl.ARRAY_BUFFER, e.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([x.x0, x.y0, x.z, 0, 1, x.x1, x.y0, x.z, 1, 1, x.x0, x.y1, x.z, 0, 0, x.x1, x.y1, x.z, 1, 0]), gl.STATIC_DRAW);
    this.escritos.set(clave, e);
    return e;
  }

  /** Humo por detrás y chispas del parachoques que arrastra. Pocos y sin transparencias. */
  private echa(b: Autobus, e: number, chasis: M4): void {
    const r = this.reloj;
    if (e > 2 && b.v > 5)
      for (let j = 0; j < 5; j++) {
        const t = (r * 2.6 + j * 0.2) % 1;
        const l = Math.sin(j * 12.9 + Math.floor(r * 2.6 + j * 0.2) * 7.7);
        this.pinta(this.apanos.chispa, mul(chasis, lugar(1.1 + l * 0.7 * t, 0.12 + 1.5 * t * (1 - t) * (1 + l * 0.4), 5.2 + t * 1.6, 0, 0, l * 3)), [1, 1, 1]);
      }
    const bolas = e > 4 ? 8 : e > 3 ? 5 : 0;
    for (let j = 0; j < bolas; j++) {
      const t = (r * 0.7 + j / bolas) % 1;
      const g = (0.3 + 0.95 * t) * (t > 0.8 ? (1 - t) * 5 : 1);
      this.pinta(this.apanos.humo, mul(mul(chasis, lugar(-0.95 + Math.sin(j * 5 + r) * 0.2 - t * 0.7, 0.5 + t * 2.1, 5.5 + t * Math.min(2.4, b.v * 0.2), j + r)), escala(g, g, g)), e > 4 ? [0.5, 0.5, 0.52] : [1, 1, 1]);
    }
  }

  destruir(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
