/**
 * Dibuja la carretera y el autobús con WebGL a pelo: colores planos, sin texturas ni luces en vivo, para
 * que la gráfica de la tele (Mali-G31) solo tenga que rellenar.
 */
import type { Carretera } from './carretera';
import { PASO } from './carretera';
import type { Autobus } from './fisica';
import { autobus, BYTES, cielo, coche, Malla, tractor, TROZO, trozo, vaca } from './malla';
import { tramo } from './ruta';
import type { Cosa } from './trafico';

const LEJOS = 430;
const BRUMA = [226, 222, 205] as const;
const AZUL = [104, 164, 214] as const;

type M4 = Float32Array;

function mul(a: M4, b: M4): M4 {
  const r = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) r[c * 4 + f] = a[f] * b[c * 4] + a[4 + f] * b[c * 4 + 1] + a[8 + f] * b[c * 4 + 2] + a[12 + f] * b[c * 4 + 3];
  return r;
}

/** Posición y giros (rumbo, cabeceo, balanceo) de un objeto que mira hacia −z. */
function lugar(x: number, y: number, z: number, rumbo = 0, cabeceo = 0, balanceo = 0): M4 {
  const [sr, cr, sc, cc, sb, cb] = [Math.sin(rumbo), Math.cos(rumbo), Math.sin(cabeceo), Math.cos(cabeceo), Math.sin(balanceo), Math.cos(balanceo)];
  const yaw = new Float32Array([cr, 0, sr, 0, 0, 1, 0, 0, -sr, 0, cr, 0, x, y, z, 1]);
  const pitch = new Float32Array([1, 0, 0, 0, 0, cc, sc, 0, 0, -sc, cc, 0, 0, 0, 0, 1]);
  const roll = new Float32Array([cb, -sb, 0, 0, sb, cb, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return mul(mul(yaw, pitch), roll);
}

const VS = `attribute vec3 p;attribute vec3 c;uniform mat4 m;uniform vec3 bruma;uniform vec2 rango;uniform vec3 tinte;varying vec3 v;
void main(){gl_Position=m*vec4(p,1.);float f=clamp((gl_Position.w-rango.x)*rango.y,0.,1.);v=mix(c*tinte,bruma,f);}`;
const FS = `precision mediump float;varying vec3 v;uniform float a;void main(){gl_FragColor=vec4(v,a);}`;

interface Pieza {
  buf: WebGLBuffer;
  n: number;
}

export class Vista {
  private gl: WebGLRenderingContext;
  private u: Record<'m' | 'bruma' | 'rango' | 'tinte' | 'a', WebGLUniformLocation | null>;
  private trozos = new Map<number, Pieza & { origen: readonly [number, number, number] }>();
  private libres: WebGLBuffer[] = [];
  private bus: Record<'chasis' | 'caja' | 'pilotos' | 'sombra', Pieza>;
  private cielo: Pieza;
  private coches: Pieza[];
  private tractor: Pieza;
  private vacas: Pieza[];
  /** Luz sobre los vehículos: baja poco a poco dentro del túnel. */
  private luz = 1;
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
    const prog = gl.createProgram()!;
    for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
      const s = gl.createShader(t)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.bindAttribLocation(prog, 0, 'p');
    gl.bindAttribLocation(prog, 1, 'c');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'WebGL');
    gl.useProgram(prog);
    const loc = (n: string) => gl.getUniformLocation(prog, n);
    this.u = { m: loc('m'), bruma: loc('bruma'), rango: loc('rango'), tinte: loc('tinte'), a: loc('a') };
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform3f(this.u.bruma, BRUMA[0] / 255, BRUMA[1] / 255, BRUMA[2] / 255);
    const b = autobus();
    this.bus = { chasis: this.sube(b.chasis), caja: this.sube(b.caja), pilotos: this.sube(b.pilotos), sombra: this.sube(b.sombra) };
    this.cielo = this.sube(cielo(AZUL, BRUMA));
    this.coches = [0, 1, 2, 3, 4].map((c) => this.sube(coche(c)));
    this.tractor = this.sube(tractor());
    this.vacas = [0, 1].map((c) => {
      const m = new Malla(400);
      vaca(m, c);
      return this.sube(m);
    });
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

  private sube(m: Malla, buf = this.gl.createBuffer()!): Pieza {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, m.datos(), gl.STATIC_DRAW);
    return { buf, n: m.n };
  }

  private pinta(p: Pieza, m: M4, tinte: readonly [number, number, number] = [1, 1, 1], alfa = 1): void {
    const gl = this.gl;
    gl.uniformMatrix4fv(this.u.m, false, m);
    gl.uniform3f(this.u.tinte, tinte[0], tinte[1], tinte[2]);
    gl.uniform1f(this.u.a, alfa);
    gl.bindBuffer(gl.ARRAY_BUFFER, p.buf);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, BYTES, 0);
    gl.vertexAttribPointer(1, 3, gl.UNSIGNED_BYTE, true, BYTES, 12);
    gl.drawArrays(gl.TRIANGLES, 0, p.n);
  }

  /** Trozos de carretera que hacen falta: como mucho uno nuevo por fotograma, salvo al empezar. */
  private prepara(c: Carretera, s: number): number[] {
    const largo = TROZO * PASO;
    const primero = Math.max(0, Math.floor((s - 25) / largo));
    const ultimo = Math.floor((s + LEJOS) / largo);
    for (const [k, t] of this.trozos)
      if (k < primero || k > ultimo + 2) {
        this.libres.push(t.buf);
        this.trozos.delete(k);
      }
    let nuevos = this.trozos.size ? 1 : 99;
    // Uno de más por delante: se prepara antes de que se vea.
    for (let k = primero; k <= ultimo + 1; k++) {
      if (this.trozos.has(k) || nuevos-- <= 0) continue;
      const t = trozo(c, k);
      this.trozos.set(k, { ...this.sube(t.malla, this.libres.pop()), origen: t.origen });
    }
    return [...this.trozos.keys()].filter((k) => k <= ultimo).sort((a, b) => a - b);
  }

  dibuja(c: Carretera, b: Autobus, dt: number, cosas: readonly Cosa[] = []): void {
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
    const cx = x - Math.sin(this.rumbo) * 15;
    const cz = z + Math.cos(this.rumbo) * 15;
    const cy = p.y + 5.8;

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
    const chasis = mul(cam, lugar(base[0], base[1], base[2], rumbo, cuesta));
    const caja = mul(cam, mul(lugar(base[0], base[1], base[2], rumbo, cuesta), lugar(0, 0, 0, 0, this.cab, this.bal)));
    const dentro = (s: number) => tramo(Math.floor(s / PASO)).zona === 'tunel';
    this.luz += ((dentro(b.s) ? 0.68 : 1) - this.luz) * Math.min(1, dt * 6);
    const tinte = [this.luz, this.luz, this.luz] as const;
    this.pinta(this.bus.caja, caja, tinte);
    this.pinta(this.bus.pilotos, caja, b.frena ? [1, 0.16, 0.1] : [0.5 * this.luz, 0.07, 0.07]);
    this.pinta(this.bus.chasis, chasis, tinte);
    for (const o of cosas) {
      if (o.s < b.s - 25 || o.s > b.s + LEJOS) continue;
      const q = c.en(o.s);
      const gira = o.tipo === 'vaca' ? (o.v || -o.x) * 9 : 0;
      const mira = o.tipo === 'vaca' ? Math.sign(gira) * (Math.PI / 2) : o.v < 0 ? Math.PI : 0;
      const sube = Math.atan2(c.en(o.s + 3).y - q.y, 3) * (o.tipo === 'vaca' ? 0 : o.v < 0 ? -1 : 1);
      // Las vacas dan saltitos al andar.
      const salto = o.tipo === 'vaca' && o.v ? Math.abs(Math.sin(o.x * 3)) * 0.12 : 0;
      const pieza = o.tipo === 'vaca' ? this.vacas[o.color % 2] : o.tipo === 'tractor' ? this.tractor : this.coches[o.color % 5];
      const l = dentro(o.s) ? 0.68 : 1;
      this.pinta(pieza, mul(cam, lugar(q.x + Math.cos(q.rumbo) * o.x - cx, q.y + salto - cy, q.z + Math.sin(q.rumbo) * o.x - cz, q.rumbo + mira, sube)), [l, l, l]);
    }
    for (const k of this.prepara(c, b.s)) {
      const t = this.trozos.get(k)!;
      this.pinta(t, mul(cam, lugar(t.origen[0] - cx, t.origen[1] - cy, t.origen[2] - cz)));
    }
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    this.pinta(this.bus.sombra, chasis, [1, 1, 1], 0.42);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.uniform2f(this.u.rango, 1e6, 0);
    const e = 600;
    this.pinta(this.cielo, mul(cam, new Float32Array([e, 0, 0, 0, 0, e, 0, 0, 0, 0, e, 0, 0, 0, 0, 1])));
  }

  destruir(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
