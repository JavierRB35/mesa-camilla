/** Lo de dibujar con WebGL que comparten el autobús y la carrera: programas, piezas y matrices. */
import { BYTES, type Malla } from './formas';

export type M4 = Float32Array;

export function mul(a: M4, b: M4): M4 {
  const r = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) r[c * 4 + f] = a[f] * b[c * 4] + a[4 + f] * b[c * 4 + 1] + a[8 + f] * b[c * 4 + 2] + a[12 + f] * b[c * 4 + 3];
  return r;
}

/** Posición y giros (rumbo, cabeceo, balanceo) de un objeto que mira hacia −z. */
export function lugar(x: number, y: number, z: number, rumbo = 0, cabeceo = 0, balanceo = 0): M4 {
  const [sr, cr, sc, cc, sb, cb] = [Math.sin(rumbo), Math.cos(rumbo), Math.sin(cabeceo), Math.cos(cabeceo), Math.sin(balanceo), Math.cos(balanceo)];
  // Los tres giros ya multiplicados: se hace decenas de veces por fotograma.
  return new Float32Array([cr * cb + sr * sc * sb, -cc * sb, sr * cb - cr * sc * sb, 0, cr * sb - sr * sc * cb, cc * cb, sr * sb + cr * sc * cb, 0, -sr * cc, -sc, cr * cc, 0, x, y, z, 1]);
}

export const escala = (x: number, y: number, z: number): M4 => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);

const VS = `attribute vec3 p;attribute vec3 c;uniform mat4 m;uniform vec3 bruma;uniform vec2 rango;uniform vec3 tinte;varying vec3 v;
void main(){gl_Position=m*vec4(p,1.);float f=clamp((gl_Position.w-rango.x)*rango.y,0.,1.);v=mix(c*tinte,bruma,f);}`;
const FS = `precision mediump float;varying vec3 v;uniform float a;void main(){gl_FragColor=vec4(v,a);}`;

/** Letreros: lo mismo, con el texto en una textura. */
const VS_LETRA = `attribute vec3 p;attribute vec2 t;uniform mat4 m;uniform vec2 rango;varying vec2 w;varying float f;
void main(){gl_Position=m*vec4(p,1.);f=clamp((gl_Position.w-rango.x)*rango.y,0.,1.);w=t;}`;
const FS_LETRA = `precision mediump float;varying vec2 w;varying float f;uniform sampler2D s;uniform vec3 bruma;uniform vec3 tinte;
void main(){gl_FragColor=vec4(mix(texture2D(s,w).rgb*tinte,bruma,f),1.);}`;

export interface Pieza {
  buf: WebGLBuffer;
  /** Qué vértices van en cada triángulo. */
  ind: WebGLBuffer;
  /** Índices que se pintan, y los que bastan de lejos. */
  n: number;
  lejos: number;
}

/** Un texto en su textura, con sus cuatro esquinas. */
export interface Rotulo {
  tex: WebGLTexture;
  buf: WebGLBuffer;
}

export class Lienzo {
  protected gl: WebGLRenderingContext;
  protected u: Record<'m' | 'bruma' | 'rango' | 'tinte' | 'a', WebGLUniformLocation | null>;
  protected ul: Record<'m' | 'bruma' | 'rango' | 'tinte', WebGLUniformLocation | null>;
  protected liso: WebGLProgram;
  protected letra: WebGLProgram;
  /** Luz del sol sobre todo lo que se pinta. */
  protected sol: readonly [number, number, number] = [1, 1, 1];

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

  protected sube(m: Malla, { buf, ind }: Pick<Pieza, 'buf' | 'ind'> = { buf: this.gl.createBuffer()!, ind: this.gl.createBuffer()! }): Pieza {
    const gl = this.gl;
    const { v, i, lejos } = m.compacta();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ind);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
    return { buf, ind, n: i.length, lejos };
  }

  protected pinta(p: Pieza, m: M4, tinte: readonly [number, number, number] = this.sol, alfa = 1, n = p.n): void {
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

  /** Un letrero ya pintado en `lienzo`, listo para colgarlo entre esas esquinas. */
  protected textura(lienzo: HTMLCanvasElement, { x0, x1, y0, y1, z }: Record<'x0' | 'x1' | 'y0' | 'y1' | 'z', number>): Rotulo {
    const gl = this.gl;
    const e = { tex: gl.createTexture()!, buf: gl.createBuffer()! };
    gl.bindTexture(gl.TEXTURE_2D, e.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, lienzo);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.bindBuffer(gl.ARRAY_BUFFER, e.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([x0, y0, z, 0, 1, x1, y0, z, 1, 1, x0, y1, z, 0, 0, x1, y1, z, 1, 0]), gl.STATIC_DRAW);
    return e;
  }
  /** Lo cuelga. Antes hay que poner el programa `letra`. */
  protected cuelga(e: Rotulo, m: M4): void {
    const gl = this.gl;
    gl.uniformMatrix4fv(this.ul.m, false, m);
    gl.bindTexture(gl.TEXTURE_2D, e.tex);
    gl.bindBuffer(gl.ARRAY_BUFFER, e.buf);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  protected borra(l: Iterable<Rotulo>): void {
    for (const { tex, buf } of l) {
      this.gl.deleteTexture(tex);
      this.gl.deleteBuffer(buf);
    }
  }

  destruir(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
