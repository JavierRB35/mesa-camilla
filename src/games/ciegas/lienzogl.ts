/** El papel de la tele pintado con WebGL: cada tramo es una cápsula, y se suma a lo que ya había. */
import { h } from '../../ui/dom';
import type { Encaje, Punto } from './trazos';

const VS = `attribute vec2 p; attribute vec4 l; uniform vec2 t; varying vec2 v; varying vec4 s;
void main(){ v=p; s=l; gl_Position=vec4(p.x/t.x*2.-1., 1.-p.y/t.y*2., 0., 1.); }`;
const FS = `precision highp float; varying vec2 v; varying vec4 s; uniform float r; uniform vec3 c;
void main(){ vec2 d=s.zw-s.xy, q=v-s.xy; float k=clamp(dot(q,d)/max(dot(d,d),1e-4),0.,1.); float a=clamp(r+.5-length(q-d*k),0.,1.); gl_FragColor=vec4(c*a,a); }`;

export class LienzoGL {
  el: HTMLCanvasElement;
  private gl: WebGLRenderingContext;
  private e: Encaje = { k: 1, dx: 0, dy: 0 };
  private u: Record<'t' | 'r' | 'c', WebGLUniformLocation | null>;

  constructor(private w: number, private hh: number, private grosor: number) {
    this.el = h('canvas', { width: w, height: hh, 'aria-hidden': 'true' });
    const gl = this.el.getContext('webgl', { alpha: true, antialias: false, depth: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('Sin WebGL');
    this.gl = gl;
    const prog = gl.createProgram()!;
    for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
      const s = gl.createShader(t)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.bindAttribLocation(prog, 0, 'p');
    gl.bindAttribLocation(prog, 1, 'l');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'WebGL');
    gl.useProgram(prog);
    this.u = { t: gl.getUniformLocation(prog, 't'), r: gl.getUniformLocation(prog, 'r'), c: gl.getUniformLocation(prog, 'c') };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(this.u.t, w, hh);
    gl.uniform1f(this.u.r, grosor / 2);
  }

  limpia(color: string, e: Encaje): void {
    this.e = e;
    const n = parseInt(color.slice(1), 16);
    this.gl.uniform3f(this.u.c, (n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
    this.gl.clearColor(0, 0, 0, 0);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }

  une(pasos: { a: Punto | null; b: Punto }[]): void {
    if (!pasos.length) return;
    const { k, dx, dy } = this.e;
    const g = this.grosor / 2 + 1;
    const v: number[] = [];
    for (const { a, b } of pasos) {
      const x1 = b[0] * k + dx;
      const y1 = b[1] * k + dy;
      const x0 = a ? a[0] * k + dx : x1;
      const y0 = a ? a[1] * k + dy : y1;
      const [l, r, t, d] = [Math.min(x0, x1) - g, Math.max(x0, x1) + g, Math.min(y0, y1) - g, Math.max(y0, y1) + g];
      for (const [x, y] of [[l, t], [r, t], [l, d], [l, d], [r, t], [r, d]]) v.push(x, y, x0, y0, x1, y1);
    }
    const gl = this.gl;
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, v.length / 6);
  }
}
