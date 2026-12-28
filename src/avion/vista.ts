/**
 * Dibuja el vuelo: el mundo por cuadros, el mar, el cielo y el avión. Colores planos como en el autobús, y dos
 * dibujos propios: las fachadas, con ventanas en una textura, y el mar, que son cuatro esquinas.
 */
import { type Color, hex, Malla, mezcla, type V } from '../autobus/formas';
import { escala, Lienzo, lugar, type M4, mul, type Pieza, type Rotulo } from '../autobus/lienzo';
import { humo } from '../autobus/malla';
import { ALERON, aparato, HELICES, LOMO, PATAS, TIMON } from './aparato';
import { aro, avioneta, ballena, cruza, ganso, globo, nube, ovni, type Polizon, polizon, rayo, velero } from './bichos';
import type { Cruza } from './ciudades';
import type { Mundo } from './mundo';
import { TRAMO } from './mundo';
import { claveDe, type Entrega, hace, type Pedido } from './obra';
import { casual } from './ruido';
import { BYTES_CASA, COLUMNAS, CUADRO, fachada, type Hecho } from './trozos';
import { type Avion, vuelta } from './vuelo';

export type Hora = 'dia' | 'tarde' | 'noche';
/** El tiempo que hace, cada cosa de 0 a 1. */
export interface Tiempo {
  niebla: number;
  arena: number;
  tormenta: number;
  /** De −1 (hacia la izquierda) a 1. */
  viento: number;
}
export const DESPEJADO: Tiempo = { niebla: 0, arena: 0, tormenta: 0, viento: 0 };

/** Algo suelto por el aire o por el suelo. */
export interface Suelto {
  que: string;
  x: number;
  y: number;
  s: number;
  rumbo?: number;
  cabeceo?: number;
  balanceo?: number;
  /** Tamaño, y cuánto se aplasta. */
  g?: number;
  alto?: number;
  tinte?: readonly [number, number, number];
  alfa?: number;
}
export interface Toma {
  a: Avion;
  dt: number;
  sueltos: readonly Suelto[];
  /** Quién va en el techo, y cuánto se le ve saltar. */
  polizon: Polizon | null;
  tiempo: Tiempo;
  /** Fuerza de cada motor, de 0 a 1. */
  motores: readonly [number, number];
  /** Lo que tira el mando: mueve alerones y timón. */
  giro: number;
  tira: number;
  /** En tierra, la cámara va más cerca. */
  tierra: boolean;
}

const LEJOS = 2700;
/** Desde aquí, el terreno y las casas van con menos detalle; las plantas ya no se ven. */
const FINO = 760;
const CASAS_FINAS = 560;
const PLANTAS = 1350;

const LUCES: Record<Hora, { alto: Color; bajo: Color; luz: readonly [number, number, number]; mar: Color; claro: Color }> = {
  dia: { alto: hex('#3f8fd6'), bajo: hex('#cfe6f2'), luz: [1, 1, 1], mar: hex('#1f6f9e'), claro: hex('#3f9fc0') },
  tarde: { alto: hex('#5a6fb0'), bajo: hex('#ffd0a0'), luz: [1.06, 0.88, 0.74], mar: hex('#38618f'), claro: hex('#c98f86') },
  noche: { alto: hex('#0f1a3d'), bajo: hex('#3b4a78'), luz: [0.42, 0.47, 0.7], mar: hex('#101e40'), claro: hex('#27406e') },
};
const GRIS: Color = hex('#c3ccd3');
const POLVO: Color = hex('#e3bd84');
const NEGRURA: Color = hex('#77809a');

// Ojo: un `uniform` no puede estar en los dos lados con distinta precisión, aunque no se use. La tele no abre el juego.
const VS_CASA = `attribute vec3 p;attribute vec3 c;attribute vec2 t;uniform mat4 m;uniform vec2 rango;uniform vec3 tinte;varying vec3 v;varying vec2 w;varying float f;
void main(){gl_Position=m*vec4(p,1.);f=clamp((gl_Position.w-rango.x)*rango.y,0.,1.);v=c*tinte;w=t;}`;
const FS_CASA = `precision mediump float;varying vec3 v;varying vec2 w;varying float f;uniform sampler2D s;uniform vec3 bruma;uniform float noche;
void main(){vec4 q=texture2D(s,w);vec3 k=mix(q.rgb*v,vec3(1.,.83,.47),(1.-q.a)*noche);gl_FragColor=vec4(mix(k,bruma,f*(1.-(1.-q.a)*noche*.35)),1.);}`;

/** El mar: ondas que se cruzan, el cielo reflejado al mirar de refilón y el camino del sol. */
const VS_MAR = `attribute vec3 p;uniform mat4 m;uniform vec3 ojo;varying highp vec2 q;varying highp vec3 d;varying float w;
void main(){vec4 g=m*vec4(p,1.);gl_Position=g;w=g.w;q=p.xz+ojo.xz;d=vec3(p.x,p.y,p.z);}`;
const FS_MAR = `precision highp float;varying vec2 q;varying vec3 d;varying float w;uniform vec3 bruma;uniform vec2 rango;uniform vec3 hondo;uniform vec3 claro;uniform vec3 reflejo;uniform vec4 sol;uniform float t;
void main(){vec3 e=normalize(d);
float a=sin(q.x*.052+q.y*.031+t*1.1)+sin(q.y*.071-q.x*.018-t*1.4);
float b=sin(q.x*.19-q.y*.13+t*2.1)+sin(q.y*.23+q.x*.09-t*1.7);
float cerca=clamp(1.-w/900.,0.,1.);
float o=a*.25+b*.25*cerca;
float r=pow(1.-min(1.,abs(e.y)*1.15),4.);
vec3 k=mix(hondo,claro,.32+.3*o);
k+=step(1.45,a*.5+b*.55)*.1*cerca;
k=mix(k,reflejo,r*.72);
float g=max(0.,dot(normalize(vec3(e.x,-e.y,e.z)+vec3(o*.09,0.,b*.06)),sol.xyz));
k+=vec3(1.,.9,.7)*(pow(g,60.)*.5+pow(g,9.)*.13)*sol.w;
gl_FragColor=vec4(mix(k,bruma,clamp((w-rango.x)*rango.y,0.,1.)),1.);}`;

interface Trozo {
  i: number;
  j: number;
  suelo: Pieza | null;
  plantas: Pieza | null;
  casas: Pieza | null;
}
/** Azar de adorno, que no afecta al juego. */
const q01 = (k: number) => casual(k, 7, 91);

export class Vista extends Lienzo {
  private casa: WebGLProgram;
  private uc: Record<'m' | 'bruma' | 'rango' | 'tinte' | 'noche', WebGLUniformLocation | null>;
  private mar: WebGLProgram;
  private um: Record<'m' | 'ojo' | 'bruma' | 'rango' | 'hondo' | 'claro' | 'reflejo' | 'sol' | 't', WebGLUniformLocation | null>;
  private olas: WebGLBuffer;
  private pared: WebGLTexture;
  private avion: Record<'cuerpo' | 'helice' | 'disco' | 'aleron' | 'timon' | 'ruedas' | 'sombra', Pieza>;
  private maletas: { p: Pieza; en: V; vuela?: { x: number; y: number; s: number; vx: number; vy: number; v: number; t: number } }[];
  private suelta = 0;
  /** Piezas de lo suelto: se hacen al hacer falta. */
  private piezas = new Map<string, Pieza>();
  private cielo: Pieza;
  private rayas: Pieza;
  private trozos = new Map<string, Trozo>();
  private libres: Pick<Pieza, 'buf' | 'ind'>[] = [];
  private letreros = new Map<number, Rotulo>();
  private banda: { texto: string; r: Rotulo } | null = null;
  private pedido = new Set<string>();
  private obrero: Worker | null = null;
  private w!: Mundo;
  private hora: Hora = 'dia';
  private nviaje = 0;
  private reloj = 0;
  private helices = [0, 0.7];
  private sacude = 0;
  private fogonazo = 0;
  private cam: { x: number; y: number; s: number; rumbo: number; mira: number; bal: number; d: number; campo: number } | null = null;
  /** Estela de la punta de cada ala. */
  private estela: { x: number; y: number; s: number; f: number }[][] = [[], []];
  private bufEstela: WebGLBuffer;
  /** Lo pintado en el último fotograma, para saber cómo va de carga. */
  cuenta = { piezas: 0, vertices: 0 };
  /** Sin trabajador aparte ni esperas: para las fotos y las pruebas. */
  deUna = false;

  constructor(canvas: HTMLCanvasElement, ancho = 1920) {
    super(canvas, ancho);
    const gl = this.gl;
    const programa = (vs: string, fs: string, at: string[]) => {
      const p = gl.createProgram()!;
      for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(t)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      at.forEach((a, k) => gl.bindAttribLocation(p, k, a));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'WebGL');
      return p;
    };
    const u = <T extends string>(p: WebGLProgram, n: readonly T[]) => Object.fromEntries(n.map((x) => [x, gl.getUniformLocation(p, x)])) as Record<T, WebGLUniformLocation | null>;
    this.casa = programa(VS_CASA, FS_CASA, ['p', 'c', 't']);
    this.uc = u(this.casa, ['m', 'bruma', 'rango', 'tinte', 'noche']);
    this.mar = programa(VS_MAR, FS_MAR, ['p']);
    this.um = u(this.mar, ['m', 'ojo', 'bruma', 'rango', 'hondo', 'claro', 'reflejo', 'sol', 't']);
    this.olas = gl.createBuffer()!;
    this.bufEstela = gl.createBuffer()!;
    this.pared = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.pared);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, fachada(false));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const a = aparato();
    this.avion = { cuerpo: this.sube(a.cuerpo), helice: this.sube(a.helice), disco: this.sube(a.disco), aleron: this.sube(a.aleron), timon: this.sube(a.timon), ruedas: this.sube(a.ruedas), sombra: this.sube(a.sombra) };
    this.maletas = a.maletas.map((m) => ({ p: this.sube(m.malla), en: m.en }));
    this.cielo = this.sube(boveda('dia'));
    this.rayas = this.sube(rayas());
    try {
      this.obrero = new Worker(new URL('./obrero.ts', import.meta.url), { type: 'module' });
      this.obrero.onmessage = ({ data }: MessageEvent<Entrega>) => this.recibe(data);
      // Si esta tele no puede, se hacen aquí mismo, poco a poco.
      this.obrero.onerror = () => {
        this.obrero = null;
        this.pedido.clear();
      };
    } catch {
      this.obrero = null;
    }
  }

  /** Otro viaje. */
  nueva(w: Mundo, hora: Hora): void {
    // Otro turno del mismo viaje: lo ya dibujado vale.
    if (this.w && this.w.semilla === w.semilla && this.w.viaje.join() === w.viaje.join() && hora === this.hora) {
      this.w = w;
      return this.compon();
    }
    this.nviaje++;
    this.w = w;
    // El aeropuerto y los monumentos cambian de luces con la hora; las piezas sueltas valen siempre.
    const otraHora = (hora === 'noche') !== (this.hora === 'noche');
    this.hora = hora;
    for (const t of this.trozos.values()) this.tira(t);
    this.trozos.clear();
    this.pedido.clear();
    if (otraHora) {
      for (const [k, p] of this.piezas) if (k.startsWith('fijo:')) this.libres.push(p), this.piezas.delete(k);
    }
    this.borra(this.letreros.values());
    this.letreros.clear();
    this.sol = LUCES[hora].luz;
    this.cielo = this.sube(boveda(hora), this.cielo);
    this.compon();
  }
  /** El avión, como recién salido del taller. */
  compon(): void {
    for (const m of this.maletas) m.vuela = undefined;
    this.suelta = this.sacude = this.fogonazo = 0;
    this.cam = null;
    this.estela = [[], []];
  }

  golpe(fuerza: number): void {
    this.sacude = Math.max(this.sacude, fuerza);
  }
  /** Un relámpago: un fogonazo suave, nunca seguidos. */
  relampago(): void {
    if (this.fogonazo <= -1.2) this.fogonazo = 1;
  }
  /** Se suelta una maleta del techo. */
  pierde(a: Avion): void {
    const m = this.maletas[this.suelta];
    if (!m) return;
    this.suelta++;
    m.vuela = { x: a.x + m.en[0], y: a.y + m.en[1], s: a.s - m.en[2], vx: (m.en[0] || 1) * 7, vy: 14, v: a.v * 0.72, t: 0 };
  }

  private tira(t: Trozo): void {
    for (const p of [t.suelo, t.plantas, t.casas]) if (p) this.libres.push(p);
  }
  private subeHecho(h: Hecho | null | undefined): Pieza | null {
    if (!h) return null;
    const gl = this.gl;
    const { buf, ind } = this.libres.pop() ?? { buf: gl.createBuffer()!, ind: gl.createBuffer()! };
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, h.v, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ind);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, h.i, gl.STATIC_DRAW);
    return { buf, ind, n: h.i.length, lejos: h.corte };
  }
  private recibe(e: Entrega): void {
    if (e.n !== this.nviaje) return;
    this.pedido.delete(e.clave);
    const c = e.clave.split(',').map(Number);
    if (c.length < 2) {
      const p = this.subeHecho(e.suelo);
      if (p) this.piezas.set(`fijo:${e.clave}`, p);
      const l = this.subeHecho(e.casas);
      if (l) this.piezas.set('fijo:luces', l);
      return;
    }
    this.trozos.set(e.clave, { i: c[0], j: c[1], suelo: this.subeHecho(e.suelo), plantas: this.subeHecho(e.plantas), casas: this.subeHecho(e.casas) });
  }
  private encarga(que: Pedido['que']): void {
    const clave = claveDe(que);
    if (this.pedido.has(clave)) return;
    const p: Pedido = { n: this.nviaje, semilla: this.w.semilla, viaje: this.w.viaje, noche: this.hora === 'noche', que };
    this.pedido.add(clave);
    if (this.obrero && !this.deUna) this.obrero.postMessage(p);
    else this.recibe(hace(p));
  }
  /** ¿Está ya hecho todo lo que se ve desde ahí? Mientras no, se espera un poco antes de salir. */
  lista(s: number): boolean {
    this.prepara(s);
    return !this.pedido.size;
  }
  /** Pide lo que va a hacer falta y tira lo que ya quedó atrás. */
  private prepara(s: number): void {
    const primero = Math.floor((s - 420) / CUADRO);
    const ultimo = Math.floor((s + LEJOS) / CUADRO) + 1;
    for (const [k, t] of this.trozos)
      if (t.j < primero || t.j > ultimo + 1) {
        this.tira(t);
        this.trozos.delete(k);
      }
    // Sin trabajador, un cuadro por fotograma.
    let tope = this.deUna || this.obrero ? 1e3 : 1;
    for (let j = primero; j <= ultimo; j++)
      for (let n = 0; n < COLUMNAS * 2; n++) {
        const i = n % 2 ? -1 - (n >> 1) : n >> 1;
        const que = [i, j] as const;
        const clave = claveDe(que);
        if (this.trozos.has(clave) || this.pedido.has(clave)) continue;
        this.encarga(que);
        if (--tope <= 0) return;
      }
    if (!this.piezas.has('fijo:aeropuerto')) this.encarga('aeropuerto');
    for (const o of this.w.sitios) if (o.s > s - 500 && o.s < s + LEJOS + 500 && !this.piezas.has(`fijo:${o.que}`)) this.encarga(o.que);
  }

  /** La pieza de algo suelto; se hace la primera vez. */
  private pieza(que: string): Pieza {
    let p = this.piezas.get(que);
    if (!p) this.piezas.set(que, (p = this.sube(malla(que))));
    return p;
  }
  /** Que esté hecha antes de que haga falta, para no dar un tirón. */
  calienta(...que: string[]): void {
    for (const q of que) this.pieza(q);
  }

  protected override pinta(p: Pieza, m: M4, tinte: readonly [number, number, number] = this.sol, alfa = 1, n = p.n): void {
    super.pinta(p, m, tinte, alfa, n);
    this.cuenta.piezas++;
    this.cuenta.vertices += n * 0.67;
  }
  /** Un tramo de los índices: lo de cerca o lo de lejos. */
  private tramo(p: Pieza, m: M4, desde: number, hasta: number): void {
    if (hasta <= desde) return;
    const gl = this.gl;
    gl.uniformMatrix4fv(this.u.m, false, m);
    gl.bindBuffer(gl.ARRAY_BUFFER, p.buf);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.vertexAttribPointer(1, 3, gl.UNSIGNED_BYTE, true, 16, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ind);
    gl.drawElements(gl.TRIANGLES, hasta - desde, gl.UNSIGNED_SHORT, desde * 2);
    this.cuenta.piezas++;
    this.cuenta.vertices += (hasta - desde) * 0.67;
  }

  dibuja(o: Toma): void {
    const { a, dt, tiempo } = o;
    const gl = this.gl;
    const L = LUCES[this.hora];
    this.reloj += dt;
    this.sacude = Math.max(0, this.sacude - dt * 1.9);
    this.fogonazo = Math.max(-1.2, this.fogonazo - dt * 2.4);
    this.cuenta = { piezas: 0, vertices: 0 };
    this.prepara(a.s);

    // ---------- Cámara ----------
    const gira = vuelta(a);
    const corre = Math.max(0, Math.min(1, (a.v - 54) / 60));
    const dist = o.tierra ? 37 : 40 + corre * 5;
    const quiereMira = o.tierra ? -0.09 : -0.12 + a.cabeceo * 0.42;
    if (!this.cam) this.cam = { x: a.x, y: a.y, s: a.s, rumbo: a.rumbo, mira: quiereMira, bal: 0, d: dist, campo: 52 };
    const c = this.cam;
    const va = (t: number) => 1 - Math.exp(-dt / t);
    // Va con algo de pereza: el avión se mueve dentro del cuadro y se le ve ladearse.
    c.rumbo += (a.rumbo - c.rumbo) * va(0.32);
    c.mira += (quiereMira - c.mira) * va(0.35);
    c.bal += ((o.tierra ? 0 : a.alabeo * 0.27) - c.bal) * va(0.22);
    c.d += (dist - c.d) * va(0.6);
    c.campo += (50 + corre * 15 - c.campo) * va(0.45);
    c.x += (a.x - c.x) * va(0.13);
    c.y += (a.y - c.y) * va(0.16);
    c.s = a.s;
    const [ta, tb] = [Math.sin(this.reloj * 57) * this.sacude * 1.5, Math.sin(this.reloj * 43 + 1) * this.sacude * 1.7];
    const sube = o.tierra ? 9.5 : 11.5 - a.cabeceo * 13;
    const cx = c.x - Math.sin(c.rumbo) * c.d + ta;
    const cs = c.s - Math.cos(c.rumbo) * c.d;
    const cy = Math.max(c.y + sube + tb, Math.max(0, this.w.alto(cx, cs)) + 5);
    const [n, f] = [2.5, 4200];
    const foco = 1 / Math.tan((c.campo * Math.PI) / 360);
    const proy = new Float32Array([(foco * 9) / 16, 0, 0, 0, 0, foco, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
    const [sr, cr, sm, cm] = [Math.sin(c.rumbo), Math.cos(c.rumbo), Math.sin(c.mira), Math.cos(c.mira)];
    const mira = new Float32Array([cr, -sr * sm, -sr * cm, 0, 0, cm, -sm, 0, sr, cr * sm, cr * cm, 0, 0, 0, 0, 1]);
    const cam = mul(proy, mul(lugar(0, 0, 0, 0, 0, -c.bal), mira));
    /** Lo que se abre la vista hacia los lados, para no pintar lo que no se ve. */
    const abre = (16 / 9 / foco) * 1.12;
    const seVe = (x: number, s: number, r: number, lejos = LEJOS) => {
      const [dx, ds] = [x - cx, s - cs];
      const delante = dx * sr + ds * cr;
      return delante > -r && delante < lejos + r && Math.abs(dx * cr - ds * sr) < Math.max(0, delante) * abre + r * 1.3;
    };
    const en = (x: number, y: number, s: number, r = 0, p = 0, b = 0) => mul(cam, lugar(x - cx, y - cy, cs - s, r, p, b));

    // ---------- Aire ----------
    const { niebla, arena, tormenta } = tiempo;
    const luzBruma = this.hora === 'noche' ? 0.42 : this.hora === 'tarde' ? 0.92 : 1;
    let bajo = mezcla(L.bajo, GRIS.map((v) => v * luzBruma) as unknown as Color, niebla);
    bajo = mezcla(bajo, POLVO.map((v) => v * luzBruma) as unknown as Color, arena);
    bajo = mezcla(bajo, NEGRURA.map((v) => v * luzBruma) as unknown as Color, tormenta * 0.8);
    const brillo = Math.max(0, this.fogonazo) * 0.45;
    const bruma = bajo.map((v) => Math.min(1, v / 255 + brillo)) as unknown as V;
    const cerca = 900 - 860 * niebla - 720 * arena * (1 - niebla) - 300 * tormenta;
    const fin = 2550 - 2130 * niebla - 1500 * arena * (1 - niebla) - 700 * tormenta;
    const rango = [Math.max(30, cerca), 1 / Math.max(250, fin - cerca)] as const;
    const oscuro = 1 - tormenta * 0.24 + brillo;
    const luz = L.luz.map((v) => v * oscuro) as unknown as V;
    this.sol = luz;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.liso);
    gl.uniform3f(this.u.bruma, ...bruma);
    gl.uniform2f(this.u.rango, ...rango);

    // ---------- El avión, lo primero: lo que tapa ya no se rellena ----------
    const aqui = en(a.x, a.y, a.s, a.rumbo, a.cabeceo, a.alabeo + gira);
    // De noche lleva sus luces: se le ve algo más que a lo demás.
    this.aparato(o, aqui, this.hora === 'noche' ? [luz[0] + 0.24, luz[1] + 0.21, luz[2] + 0.1] : luz);
    for (const m of this.maletas) {
      const v = m.vuela;
      if (!v) {
        this.pinta(m.p, mul(aqui, lugar(m.en[0], m.en[1], m.en[2])));
        continue;
      }
      if ((v.t += dt) > 5) continue;
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      v.s += v.v * dt;
      v.vy -= 24 * dt;
      v.v *= 1 - dt * 0.5;
      this.pinta(m.p, en(v.x, v.y, v.s, v.t * 3, v.t * 7, v.t * 4));
    }

    // ---------- Lo suelto ----------
    const claros: Suelto[] = [];
    for (const x of o.sueltos) {
      if (!seVe(x.x, x.s, 30 * (x.g ?? 1))) continue;
      if (x.alfa !== undefined && x.alfa < 1) claros.push(x);
      else this.suelto(x, en);
    }
    this.nubes(a, seVe, en, tormenta);

    // ---------- El mundo ----------
    const orden = [...this.trozos.values()]
      .map((t) => ({ t, d: Math.max(0, t.j * CUADRO + CUADRO / 2 - cs) + Math.abs(t.i * CUADRO + CUADRO / 2 - cx) * 0.6 }))
      .filter(({ t }) => seVe((t.i + 0.5) * CUADRO, (t.j + 0.5) * CUADRO, 290))
      .sort((p, q) => p.d - q.d);
    const sitio = new Map(orden.map(({ t }) => [t, en(t.i * CUADRO, 0, t.j * CUADRO)]));
    // Casas.
    gl.useProgram(this.casa);
    gl.enableVertexAttribArray(2);
    gl.bindTexture(gl.TEXTURE_2D, this.pared);
    gl.uniform3f(this.uc.bruma, ...bruma);
    gl.uniform2f(this.uc.rango, ...rango);
    gl.uniform3f(this.uc.tinte, ...luz);
    gl.uniform1f(this.uc.noche, this.hora === 'noche' ? 1 : this.hora === 'tarde' ? 0.35 : 0);
    for (const { t, d } of orden) {
      const p = t.casas;
      if (!p) continue;
      const fino = d < CASAS_FINAS && p.lejos > 0;
      const [i0, i1] = fino ? [0, p.lejos] : [p.lejos, p.n];
      gl.uniformMatrix4fv(this.uc.m, false, sitio.get(t)!);
      gl.bindBuffer(gl.ARRAY_BUFFER, p.buf);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, BYTES_CASA, 0);
      gl.vertexAttribPointer(1, 3, gl.UNSIGNED_BYTE, true, BYTES_CASA, 12);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, BYTES_CASA, 16);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ind);
      gl.drawElements(gl.TRIANGLES, i1 - i0, gl.UNSIGNED_SHORT, i0 * 2);
      this.cuenta.piezas++;
      this.cuenta.vertices += (i1 - i0) * 0.67;
    }
    gl.disableVertexAttribArray(2);
    // Monumentos y aeropuertos.
    gl.useProgram(this.liso);
    gl.uniform3f(this.u.tinte, ...luz);
    gl.uniform1f(this.u.a, 1);
    for (const x of this.w.sitios) {
      const p = this.piezas.get(`fijo:${x.que}`);
      const g = x.g ?? 1;
      if (!p || !seVe(x.x, x.s, Math.max(180, x.r * g * 1.6))) continue;
      const y = Math.max(0, this.w.alto(x.x, x.s));
      const m = en(x.x, y, x.s, x.giro ?? 0);
      this.pinta(p, g === 1 ? m : mul(m, escala(g, g, g)), luz, 1, x.s - cs > 1100 ? p.lejos : p.n);
    }
    const pista = this.piezas.get('fijo:aeropuerto');
    const rotulos: [number, number][] = [];
    this.w.ciudades.forEach((_, k) => {
      const s = this.w.pista(k);
      if (!pista || !seVe(0, s, 560)) return;
      this.pinta(pista, en(0, 0, s), luz, 1, s - cs > 1500 ? pista.lejos : pista.n);
      const l = this.piezas.get('fijo:luces');
      if (l) this.pinta(l, en(0, 0, s), [1, 1, 1]);
      if (s - cs < 1300) rotulos.push([k, s]);
    });
    // Terreno y lo que crece.
    for (const { t, d } of orden) {
      const m = sitio.get(t)!;
      if (t.plantas && d < PLANTAS) this.pinta(t.plantas, m, luz, 1, Math.floor((t.plantas.n * Math.min(1, 1.35 - d / PLANTAS)) / 3) * 3);
      if (t.suelo) {
        const p = t.suelo;
        gl.uniform3f(this.u.tinte, ...luz);
        if (d < FINO && p.lejos) this.tramo(p, m, 0, p.lejos);
        else this.tramo(p, m, p.lejos, p.n);
      }
    }
    if (rotulos.length || this.banda) this.lee(rotulos, o, en, bruma, rango);
    this.agua(cam, cx, cy, cs, bruma, rango, L, c.rumbo, niebla + arena + tormenta);

    // ---------- Cielo ----------
    gl.useProgram(this.liso);
    const tapa = Math.min(1, niebla + arena * 0.85 + tormenta * 0.62);
    gl.uniform2f(this.u.rango, tapa ? -1e5 : 1e6, tapa * 1e-5);
    this.pinta(this.cielo, mul(cam, escala(3600, 3600, 3600)), [1 + brillo * 0.5, 1 + brillo * 0.5, 1 + brillo * 0.5]);
    gl.uniform2f(this.u.rango, ...rango);

    // ---------- Lo que se transparenta ----------
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    this.sombra(a, en);
    for (const x of claros) this.suelto(x, en);
    gl.disable(gl.CULL_FACE);
    this.estelas(a, o.tierra, dt, cam, cx, cy, cs);
    HELICES.forEach((h, k) => {
      const m = o.motores[k];
      if (m > 0.25) this.pinta(this.avion.disco, mul(aqui, lugar(h[0], h[1], h[2] - 0.55, 0, 0, this.helices[k] * 0.31)), luz, 0.3 * m);
    });
    if (tormenta > 0.35 || Math.abs(tiempo.viento) > 0.4 || arena > 0.4) this.lluvia(tiempo, cam, a.v);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  private aparato(o: Toma, aqui: M4, luz: V): void {
    const { a, dt } = o;
    const { avion: p } = this;
    this.pinta(p.cuerpo, aqui, luz);
    HELICES.forEach((h, k) => {
      this.helices[k] += dt * (2 + 44 * o.motores[k]);
      this.pinta(p.helice, mul(aqui, lugar(h[0], h[1], h[2] - 0.5, 0, 0, this.helices[k])), luz);
    });
    for (const l of [-1, 1] as const) {
      const g = -l * o.giro * 0.42;
      this.pinta(p.aleron, mul(aqui, lugar(l * ALERON[0], ALERON[1], ALERON[2], l < 0 ? Math.PI : 0, l < 0 ? -g : g, 0)), luz);
    }
    this.pinta(p.timon, mul(aqui, lugar(TIMON[0], TIMON[1], TIMON[2], 0, o.tira * 0.4)), luz);
    if (a.tren) this.pinta(p.ruedas, aqui, luz);
    // Luces de las puntas: roja a la izquierda, verde a la derecha y la de la cola, que parpadea despacio.
    if (this.hora !== 'dia') {
      const f = this.pieza('farol');
      this.pinta(f, mul(aqui, lugar(-15.3, 1.3, 0.5)), [1, 0.25, 0.2]);
      this.pinta(f, mul(aqui, lugar(15.3, 1.3, 0.5)), [0.3, 1, 0.45]);
      if (this.reloj % 1.6 < 0.5) this.pinta(f, mul(aqui, lugar(0, 7.7, 12)), [1, 0.95, 0.85]);
    }
    if (o.polizon) {
      const bote = Math.abs(Math.sin(this.reloj * 5)) * 0.35;
      this.pinta(this.pieza(`polizon:${o.polizon}`), mul(mul(aqui, lugar(o.polizon === 'jubilados' || o.polizon === 'tuna' ? 0 : 1.5, LOMO - 0.2 + bote, 1.5, 0, 0, Math.sin(this.reloj * 2.5) * 0.09)), escala(1.5, 1.35, 1.35)), luz);
    }
    // Un motor que tose echa humo.
    HELICES.forEach((h, k) => {
      if (o.motores[k] > 0.4 || o.tierra) return;
      for (let j = 0; j < 7; j++) {
        const t = (this.reloj * 0.9 + j / 7) % 1;
        const g = (1.2 + 5 * t) * (t > 0.8 ? (1 - t) * 5 : 1);
        this.pinta(this.pieza('humo'), mul(mul(aqui, lugar(h[0] + Math.sin(j * 4) * t * 1.4, h[1] + t * 2.5, h[2] + 4 + t * 30, j)), escala(g, g, g)), [0.42, 0.42, 0.46]);
      }
    });
  }

  private suelto(x: Suelto, en: (x: number, y: number, s: number, r?: number, p?: number, b?: number) => M4): void {
    let m = en(x.x, x.y, x.s, x.rumbo ?? 0, x.cabeceo ?? 0, x.balanceo ?? 0);
    const g = x.g ?? 1;
    if (g !== 1 || x.alto !== undefined) m = mul(m, escala(g, g * (x.alto ?? 1), g));
    const luz = x.tinte ?? this.sol;
    if (x.que === 'ganso') {
      this.pinta(this.pieza('ganso'), m, luz, x.alfa);
      const b = Math.sin(this.reloj * 9 + x.x) * 0.7;
      this.pinta(this.pieza('ala'), mul(m, lugar(0, 0.3, 0, 0, 0, -b)), luz, x.alfa);
      this.pinta(this.pieza('ala'), mul(m, lugar(0, 0.3, 0, Math.PI, 0, b)), luz, x.alfa);
    } else this.pinta(this.pieza(x.que), m, luz, x.alfa);
  }

  /** Nubes de adorno: siempre las mismas en el mismo sitio, por encima y a los lados. */
  private nubes(a: Avion, seVe: (x: number, s: number, r: number, l?: number) => boolean, en: (x: number, y: number, s: number) => M4, tormenta: number): void {
    const cada = 260;
    const base = this.hora === 'noche' ? 0.5 : 1;
    const t = 1 - tormenta * 0.4;
    const tinte = this.hora === 'tarde' ? ([1.05 * t, 0.9 * t, 0.86 * t] as const) : ([base * t, base * t, Math.min(1.06, base * 1.25) * t] as const);
    for (let k = Math.floor((a.s - 100) / cada); k * cada < a.s + 2300; k++)
      for (const l of [-1, 1]) {
        const q = q01(k * 2 + (l > 0 ? 1 : 0));
        if (q < 0.22) continue;
        const x = l * (150 + q01(k * 5 + l) * 900) + this.reloj * 1.5;
        const s = k * cada + q * 180;
        if (!seVe(x, s, 90)) continue;
        const y = 285 + q01(k * 3 + l) * 150;
        const g = 1.1 + q * 1.5;
        const p = this.pieza(`nube${(k + 300) % 3}`);
        this.pinta(p, mul(en(x, y, s), escala(g * 1.2, g * 1.15, g)), tinte);
      }
  }

  private agua(cam: M4, cx: number, cy: number, cs: number, bruma: V, rango: readonly [number, number], L: (typeof LUCES)[Hora], rumbo: number, tapado: number): void {
    const gl = this.gl;
    gl.useProgram(this.mar);
    gl.uniformMatrix4fv(this.um.m, false, cam);
    // Lo que se mueve la vista, con vuelta cada 20 km: así no se pierden las olas pequeñas.
    gl.uniform3f(this.um.ojo, cx, 0, -cs % 20000);
    gl.uniform3f(this.um.bruma, ...bruma);
    gl.uniform2f(this.um.rango, ...rango);
    const de = (c: Color) => [(c[0] / 255) * (1 - Math.min(0.3, tapado * 0.3)), (c[1] / 255) * (1 - Math.min(0.3, tapado * 0.3)), (c[2] / 255) * (1 - Math.min(0.3, tapado * 0.3))] as const;
    gl.uniform3f(this.um.hondo, ...de(L.mar));
    gl.uniform3f(this.um.claro, ...de(L.claro));
    gl.uniform3f(this.um.reflejo, (bruma[0] + L.alto[0] / 255) / 2, (bruma[1] + L.alto[1] / 255) / 2, (bruma[2] + L.alto[2] / 255) / 2);
    const [sx, sy, sz] = SOLES[this.hora];
    gl.uniform4f(this.um.sol, sx, sy, sz, Math.max(0, 1 - tapado * 1.4));
    gl.uniform1f(this.um.t, this.reloj % 1000);
    const R = 4000;
    // Solo lo de delante, un poco más ancho por si va ladeado.
    const [s, c] = [Math.sin(rumbo), Math.cos(rumbo)];
    const p = (l: number, d: number) => [l * c + d * s, -cy, l * s - d * c];
    gl.bindBuffer(gl.ARRAY_BUFFER, this.olas);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([...p(-R, -60), ...p(R, -60), ...p(-R, R), ...p(R, R)]), gl.DYNAMIC_DRAW);
    gl.disableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enableVertexAttribArray(1);
    this.cuenta.piezas++;
  }

  private sombra(a: Avion, en: (x: number, y: number, s: number, r?: number, p?: number, b?: number) => M4): void {
    // El sol viene de detrás y de la izquierda: la sombra cae algo por delante y a la derecha.
    const alto = Math.min(120, Math.max(0, a.y - PATAS - Math.max(0, this.w.alto(a.x, a.s))));
    const [x, s] = [a.x + alto * 0.35, a.s + alto * 0.28];
    const y = Math.max(0, this.w.techo(x, s));
    const pende = Math.atan2(Math.max(0, this.w.alto(x, s + 8)) - Math.max(0, this.w.alto(x, s - 8)), 16);
    const llano = y > 60 || y < 1 ? 0 : pende;
    this.pinta(this.avion.sombra, en(x, y + 0.7, s, a.rumbo, llano), [1, 1, 1], 0.42 * (1 - alto / 190));
  }

  /** Hilos blancos en la punta de las alas, cuando se ladea o pica. */
  private estelas(a: Avion, tierra: boolean, dt: number, cam: M4, cx: number, cy: number, cs: number): void {
    const gl = this.gl;
    const f = tierra ? 0 : Math.max(0, Math.min(1, (Math.abs(a.alabeo) - 0.35) * 2.4 + Math.max(0, -a.cabeceo - 0.12) * 4 + (a.pirueta ? 1 : 0)));
    const b = a.alabeo + vuelta(a);
    this.estela.forEach((e, k) => {
      const l = (k ? 1 : -1) * 15.2;
      for (const p of e) p.f -= dt * 1.5;
      while (e.length && e[0].f <= 0) e.shift();
      if (f > 0 || e.length) e.push({ x: a.x + Math.cos(b) * l * Math.cos(a.rumbo), y: a.y + 1.2 - Math.sin(b) * l, s: a.s - Math.sin(a.rumbo) * l * Math.cos(b) - 1, f: Math.max(0.02, f * 0.75) });
      if (e.length > 70) e.shift();
      if (e.length < 2) return;
      const d = new Float32Array(e.length * 8);
      const u = new Uint8Array(d.buffer);
      e.forEach((p, j) => {
        const g = 0.12 + 0.3 * p.f;
        for (const [m, dy] of [[0, -g], [1, g]] as const) {
          const w = j * 2 + m;
          d.set([p.x - cx, p.y + dy - cy, cs - p.s], w * 4);
          u.set([255, 255, 255, 255], w * 16 + 12);
        }
      });
      gl.uniformMatrix4fv(this.u.m, false, cam);
      gl.uniform3f(this.u.tinte, ...this.sol);
      gl.uniform1f(this.u.a, 0.5);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bufEstela);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
      gl.vertexAttribPointer(1, 3, gl.UNSIGNED_BYTE, true, 16, 12);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, e.length * 2);
      this.cuenta.piezas++;
    });
  }

  /** Lluvia, polvo o ráfagas: las mismas rayas, tumbadas hacia donde sopla. */
  private lluvia(t: Tiempo, cam: M4, v: number): void {
    const cae = t.tormenta > 0.35;
    const color = cae ? ([0.86, 0.9, 1] as const) : t.arena > 0.4 ? ([0.96, 0.84, 0.62] as const) : ([1, 1, 1] as const);
    const alfa = cae ? 0.34 * t.tormenta : t.arena > 0.4 ? 0.42 * t.arena : 0.3 * Math.abs(t.viento);
    const vuelcoL = cae ? -t.viento * 0.4 : (-Math.sign(t.viento || 1) * Math.PI) / 2;
    const L = 60;
    const cam2 = this.cam!;
    for (const k of [0, 1]) {
      const p = (this.reloj * (cae ? 95 : 70) + k * L) % (2 * L);
      const z = -((this.reloj * v) % 40);
      const m = mul(cam, mul(lugar(0, 0, 0, cam2.rumbo), mul(lugar(0, 0, -20 - z, 0, 0, vuelcoL), lugar(0, L - p, 0))));
      this.pinta(this.rayas, m, color, alfa);
    }
  }

  // ---------- Letreros ----------
  /** Lo que lleva la pancarta de la avioneta; vacío, nada. */
  pancarta(texto: string): void {
    if (this.banda?.texto === texto) return;
    if (this.banda) this.borra([this.banda.r]);
    this.banda = texto ? { texto, r: this.escribe(texto, 1024, 128, '#fdf6e3', '#c22f35', { x0: -26, x1: 26, y0: -3, y1: 3.5, z: 0 }) } : null;
  }
  private escribe(texto: string, w: number, h: number, fondo: string, tinta: string, en: Record<'x0' | 'x1' | 'y0' | 'y1' | 'z', number>): Rotulo {
    const l = document.createElement('canvas');
    [l.width, l.height] = [w, h];
    const c = l.getContext('2d')!;
    c.fillStyle = fondo;
    c.fillRect(0, 0, w, h);
    c.fillStyle = tinta;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let px = h * 0.72;
    do c.font = `700 ${px}px "Atkinson Hyperlegible", sans-serif`;
    while (c.measureText(texto).width > w * 0.94 && (px -= 4) > 20);
    c.fillText(texto, w / 2, h * 0.54);
    return this.textura(l, en);
  }
  private lee(pistas: readonly [number, number][], o: Toma, en: (x: number, y: number, s: number, r?: number, p?: number, b?: number) => M4, bruma: V, rango: readonly [number, number]): void {
    const gl = this.gl;
    gl.useProgram(this.letra);
    gl.uniform3f(this.ul.bruma, ...bruma);
    gl.uniform2f(this.ul.rango, ...rango);
    gl.uniform3f(this.ul.tinte, Math.max(0.85, this.sol[0]), Math.max(0.85, this.sol[1]), Math.max(0.85, this.sol[2]));
    for (const [k, s] of pistas) {
      // En el tejado de la terminal, mirando a quien llega.
      const r = this.letreros.get(k) ?? this.escribe(this.w.ciudades[k].nombre.toUpperCase(), 512, 128, '#c22f35', '#fff6e0', { x0: -36, x1: 36, y0: 0, y1: 18, z: 0 });
      this.letreros.set(k, r);
      this.cuelga(r, en(-176, 19, s - 100, 0.32));
    }
    const p = o.sueltos.find((x) => x.que === 'avioneta');
    if (this.banda && p) {
      // Detrás de la avioneta, ondeando un poco; se lee por los dos lados.
      gl.disable(gl.CULL_FACE);
      const r = p.rumbo ?? 0;
      const l = Math.sin(r) > 0 ? 1 : -1;
      this.cuelga(this.banda.r, en(p.x - Math.sin(r) * 42, p.y + 0.3 + Math.sin(this.reloj * 3) * 0.5, p.s - Math.cos(r) * 42, r - (l * Math.PI) / 2, 0, Math.sin(this.reloj * 2.2) * 0.04));
      gl.enable(gl.CULL_FACE);
    }
    gl.useProgram(this.liso);
  }

  override destruir(): void {
    this.obrero?.terminate();
    super.destruir();
  }
}

/** De dónde viene el sol, o la luna, según se mira el mar. */
const SOLES: Record<Hora, V> = { dia: [-0.42, 0.62, -0.66], tarde: [-0.3, 0.16, -0.94], noche: [0.34, 0.42, -0.84] };

/** El cielo, de radio 1: horizonte, cúpula, sol y, de noche, estrellas. */
function boveda(hora: Hora): Malla {
  const { alto, bajo } = LUCES[hora];
  const m = new Malla(3000);
  const N = 32;
  const p = (i: number, e: number): V => [Math.sin((i / N) * 6.28319) * Math.cos(e), Math.sin(e), -Math.cos((i / N) * 6.28319) * Math.cos(e)];
  const mezclas: [number, Color][] = [[-0.6, bajo], [0, bajo], [0.1, mezcla(bajo, alto, hora === 'tarde' ? 0.22 : 0.3)], [0.3, mezcla(bajo, alto, 0.72)], [0.75, alto], [1.5707, mezcla(alto, hex('#0a1c4a'), 0.25)]];
  for (let k = 0; k < mezclas.length - 1; k++)
    for (let i = 0; i < N; i++) m.degradado(p(i, mezclas[k][0]), p(i + 1, mezclas[k][0]), p(i + 1, mezclas[k + 1][0]), p(i, mezclas[k + 1][0]), mezclas[k][1], mezclas[k + 1][1]);
  /** Disco de frente en el cielo. */
  const disco = (d: V, r: number, c: Color, k = 18, lejos = 0.955) => {
    const n = Math.hypot(...d);
    const [x, y, z] = [d[0] / n, d[1] / n, d[2] / n];
    const h = Math.hypot(x, z);
    const [ux, uz] = [-z / h, x / h];
    const w: V = [-y * (x / h), h, -y * (z / h)];
    const en = (g: number): V => [(x + (ux * Math.cos(g) + w[0] * Math.sin(g)) * r) * lejos, (y + w[1] * Math.sin(g) * r) * lejos, (z + (uz * Math.cos(g) + w[2] * Math.sin(g)) * r) * lejos];
    for (let i = 0; i < k; i++) m.tri([x * lejos, y * lejos, z * lejos], en((i / k) * 6.28319), en(((i + 1) / k) * 6.28319), c, 1);
  };
  const sol = SOLES[hora];
  if (hora === 'noche') {
    disco(sol, 0.045, hex('#f4f0dc'));
    disco([sol[0] - 0.012, sol[1] + 0.012, sol[2]], 0.009, hex('#ddd8c0'), 8, 0.95);
    for (let k = 0; k < 90; k++) {
      const [g, e] = [q01(k) * 2.4 - 1.2, 0.12 + q01(k + 200) * 0.9];
      disco([Math.sin(g) * Math.cos(e), Math.sin(e), -Math.cos(g) * Math.cos(e)], 0.0012 + q01(k + 400) * 0.0014, k % 4 ? hex('#dfe6ff') : hex('#fff2cf'), 4);
    }
  } else {
    if (hora === 'tarde') {
      disco(sol, 0.16, hex('#ffdcae'), 24, 0.965);
      disco(sol, 0.105, hex('#ffe6bd'), 24, 0.96);
    }
    disco(sol, hora === 'tarde' ? 0.062 : 0.045, hex('#fffbe8'));
  }
  return m;
}

/** Rayas finas verticales repartidas en una caja delante de la cámara. */
function rayas(): Malla {
  const m = new Malla(600);
  for (let k = 0; k < 90; k++) {
    const [x, y, z] = [(q01(k) - 0.5) * 90, (q01(k + 100) - 0.5) * 60, -q01(k + 200) * 60];
    const l = 2.4 + q01(k + 300) * 3;
    m.cuad([x - 0.045, y, z], [x + 0.045, y, z], [x + 0.045, y + l, z], [x - 0.045, y + l, z], [255, 255, 255], 1);
  }
  return m;
}

function malla(que: string): Malla {
  const [clase, cual] = que.split(':');
  if (clase === 'polizon') return polizon(cual as Polizon);
  if (clase === 'cruza') return cruza(cual as Cruza);
  const k = Number(/\d+$/.exec(que)?.[0] ?? 0);
  switch (que.replace(/\d+$/, '')) {
    case 'ganso':
      return ganso().cuerpo;
    case 'ala':
      return ganso().ala;
    case 'globo':
      return globo(k);
    case 'nube':
      return nube(k);
    case 'nubarron':
      return nube(k, true);
    case 'rayo':
      return rayo();
    case 'avioneta':
      return avioneta();
    case 'ovni':
      return ovni();
    case 'velero':
      return velero(k);
    case 'ballena':
      return ballena();
    case 'aro':
      return aro();
    case 'humo':
      return humo();
    case 'farol': {
      const m = new Malla(40);
      m.caja(-0.32, 0.32, -0.3, 0.3, -0.32, 0.32, [255, 255, 255]);
      return m;
    }
  }
  throw new Error(`No sé dibujar ${que}`);
}
export { TRAMO };
