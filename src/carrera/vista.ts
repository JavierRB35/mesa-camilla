/** Dibuja la carrera: la pista, los cacharros y lo que se lanzan, con una sola cámara para todos. */
import { Malla } from '../autobus/formas';
import { escala, Lienzo, lugar, type M4, mul, type Pieza, type Rotulo } from '../autobus/lienzo';
import { cielo, humo, LUCES, vaca } from '../autobus/malla';
import { cacharro, type Dibujable, suelto } from './cacharros';
import { CAMARA, CLIMA, FONDO, TROZO, type Trozo, trozoPocoAPoco } from './decorado';
import { type Carrera, FUERA } from './motor';
import { PASO, type Pista, trabaEn, TRAMOS } from './pista';
import { TRASTOS } from './trastos';

const RAD = Math.PI / 180;
const LEJOS = 250;
/** Los trozos que empiezan más allá van sin detalles. */
const DE_CERCA = 90;
/** Milisegundos por fotograma para ir preparando el trozo siguiente, y si ya hace falta. */
const RATO = 1.5;
const RATO_URGE = 8;
/** De la cámara al punto del suelo que sale justo por el borde de abajo: ahí se queda uno fuera. */
export const ATRAS = CAMARA.alto / Math.tan((CAMARA.baja + CAMARA.campo / 2) * RAD);

/** El nombre de alguien sobre su color. */
function placa(nombre: string, cual: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  [c.width, c.height] = [256, 64];
  const g = c.getContext('2d')!;
  g.fillStyle = TRASTOS[cual].color;
  g.fillRect(0, 0, 256, 64);
  g.strokeStyle = g.fillStyle = TRASTOS[cual].tinta;
  g.lineWidth = 5;
  g.strokeRect(3, 3, 250, 58);
  g.font = '700 46px "Atkinson Hyperlegible", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(nombre, 128, 35, 236);
  return c;
}
function rotuloArco(texto: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  [c.width, c.height] = [512, 64];
  const g = c.getContext('2d')!;
  g.fillStyle = '#fffdf4';
  g.fillRect(0, 0, 512, 64);
  g.fillStyle = '#1d1b1c';
  g.font = '700 54px "Atkinson Hyperlegible", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(texto, 256, 36, 490);
  return c;
}

export class VistaCarrera extends Lienzo {
  private trozos = new Map<number, Pieza & { origen: readonly [number, number, number] }>();
  private libres: Pick<Pieza, 'buf' | 'ind'>[] = [];
  private obra: { n: number; poco: Generator<void, Trozo> } | null = null;
  private pista: Pista | null = null;
  private cuerpos: Pieza[] = [];
  private cosas = new Map<Dibujable, Pieza>();
  private placas = new Map<string, Rotulo>();
  private arcos: Rotulo[] = [];
  private cielo: Pieza | null = null;
  private humo: Pieza;
  private bruma: readonly [number, number, number] = [1, 1, 1];
  private rumbo: number | null = null;
  private reloj = 0;
  private sacude = 0;
  /** Dónde se ve cada uno: para que se incline al girar y no dé saltos. */
  private inclina = new Map<string, number>();
  /** Choques que se están viendo: dónde y desde cuándo. */
  private choques: { s: number; x: number; t: number; g: number }[] = [];

  constructor(canvas: HTMLCanvasElement, ancho = 1920) {
    super(canvas, ancho);
    this.humo = this.sube(humo());
  }

  nueva(c: Carrera): void {
    const { pista } = c;
    this.pista = pista;
    this.libres.push(...this.trozos.values());
    this.trozos.clear();
    this.obra = null;
    this.rumbo = null;
    this.sacude = 0;
    this.inclina.clear();
    this.choques = [];
    const { clave } = pista.circuito;
    const { bajo, luz } = LUCES[CLIMA[clave]];
    this.sol = luz;
    this.bruma = [bajo[0] / 255, bajo[1] / 255, bajo[2] / 255];
    this.gl.uniform3f(this.u.bruma, ...this.bruma);
    this.cielo = this.sube(cielo(CLIMA[clave], FONDO[clave]), this.cielo ?? undefined);
    this.borra(this.placas.values());
    this.placas.clear();
    for (const k of c.cacharros) if (!k.maquina) this.placas.set(k.id, this.textura(placa(k.nombre, k.cual), { x0: -1, x1: 1, y0: 0, y1: 0.5, z: 0 }));
    this.arcos = this.arcos.length ? this.arcos : Array.from({ length: TRAMOS }, (_, j) => this.textura(rotuloArco(j === TRAMOS - 1 ? 'META' : `FIN DEL TRAMO ${j + 1}`), { x0: -8.4, x1: 8.4, y0: 12.6, y1: 14.7, z: 0.56 }));
    for (const k of c.cacharros) this.cuerpos[k.cual] ??= this.sube(cacharro(k.cual));
    // Todo lo que puede salir se sube ya: a mitad de carrera se notaría.
    for (const x of ['botijo', 'banderilla', 'charco', 'cartel', 'cartelI', 'guardia', 'sirena', 'abuela', 'paella', 'abanico', 'cesta', 'estrella', pista.circuito.mueve, pista.circuito.quieto] as const) this.pieza(x);
  }
  private pieza(x: Dibujable): Pieza {
    let p = this.cosas.get(x);
    if (!p) {
      const m = x === 'vaca' ? new Malla(400) : suelto(x);
      if (x === 'vaca') vaca(m, 0);
      this.cosas.set(x, (p = this.sube(m)));
    }
    return p;
  }
  golpe(fuerza: number): void {
    this.sacude = Math.max(this.sacude, fuerza);
  }

  /** Estrellas donde se han dado; `g`, lo grande que ha sido, de 0 a 1. */
  choque(s: number, x: number, g: number): void {
    this.choques.push({ s, x, t: 0, g });
  }

  private prepara(s: number): number[] {
    const largo = TROZO * PASO;
    const primero = Math.max(0, Math.floor(s / largo));
    const ultimo = Math.floor((s + LEJOS) / largo);
    for (const [n, t] of this.trozos)
      if (n < primero || n > ultimo + 1) {
        this.libres.push(t);
        this.trozos.delete(n);
      }
    const deprisa = !this.trozos.size;
    const ahora = performance.now();
    for (let n = primero; n <= ultimo + 1; n++) {
      if (this.trozos.has(n)) continue;
      if (this.obra?.n !== n) this.obra = { n, poco: trozoPocoAPoco(this.pista!, n) };
      const rato = n <= ultimo ? RATO_URGE : RATO;
      while (deprisa || performance.now() < ahora + rato) {
        const { value, done } = this.obra.poco.next();
        if (!done) continue;
        this.trozos.set(n, { ...this.sube(value.malla, this.libres.pop()), origen: value.origen });
        this.obra = null;
        break;
      }
      if (!deprisa) break;
    }
    return [...this.trozos.keys()].filter((n) => n >= primero && n <= ultimo).sort((a, b) => a - b);
  }

  dibuja(c: Carrera, dt: number): void {
    const { gl } = this;
    const { pista } = c;
    this.reloj += dt;
    this.sacude = Math.max(0, this.sacude - dt * 2.4);
    const r = this.reloj;
    // La cámara mira al medio del grupo, desde atrás: el borde de abajo cae justo donde uno se queda fuera.
    const medio = pista.en(c.foco - FUERA / 2 + 4);
    const [atras, delante] = [pista.en(Math.max(0, c.foco - FUERA)), pista.en(c.foco + 22)];
    const quiere = Math.atan2(delante.x - atras.x, -(delante.z - atras.z));
    this.rumbo = this.rumbo === null ? quiere : this.rumbo + (quiere - this.rumbo) * (1 - Math.exp(-dt / 0.25));
    const lejos = ATRAS + FUERA / 2 + 4;
    const cuesta = Math.atan2(delante.y - atras.y, FUERA + 22);
    const [sr, cr] = [Math.sin(this.rumbo), Math.cos(this.rumbo)];
    const tiembla = Math.sin(r * 57) * this.sacude * 0.35;
    const [cx, cy, cz] = [medio.x - sr * lejos + cr * tiembla, medio.y - Math.tan(cuesta) * lejos + CAMARA.alto, medio.z + cr * lejos + sr * tiembla];
    const [n, f] = [1.5, 700];
    const foco = 1 / Math.tan((CAMARA.campo * RAD) / 2);
    const proy = new Float32Array([(foco * 9) / 16, 0, 0, 0, 0, foco, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
    const mira = -CAMARA.baja * RAD + cuesta;
    const [sm, cm] = [Math.sin(mira), Math.cos(mira)];
    const cam = mul(proy, new Float32Array([cr, -sr * sm, -sr * cm, 0, 0, cm, -sm, 0, sr, cr * sm, cr * cm, 0, 0, 0, 0, 1]));
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(this.u.rango, 110, 1 / (LEJOS - 120));

    /** Matriz de algo a `s` metros y `x` del centro. */
    const en = (s: number, x: number, alto: number, rumbo = 0, cabeceo = 0, balanceo = 0): M4 => {
      const q = pista.en(s);
      return mul(cam, lugar(q.x + Math.cos(q.rumbo) * x - cx, q.y + alto - cy, q.z + Math.sin(q.rumbo) * x - cz, q.rumbo + rumbo, cabeceo, balanceo));
    };
    const cerca = (s: number, d = 110) => s > c.foco - FUERA - 14 && s < c.foco + d;
    const nombres: { e: Rotulo; m: M4 }[] = [];
    for (const k of c.cacharros) {
      if (k.fuera || !cerca(k.s)) continue;
      // Recién vuelto parpadea: todavía no le toca nadie.
      if (k.salvo && !k.trompo && !k.pica && Math.floor(r * 9) % 3 === 0) continue;
      const lado = (this.inclina.get(k.id) ?? 0) + (k.giro - (this.inclina.get(k.id) ?? 0)) * Math.min(1, dt * 9);
      this.inclina.set(k.id, lado);
      const p = pista.en(k.s);
      const sube = Math.atan2(pista.en(k.s + 2).y - pista.en(k.s - 2).y, 4);
      const da = k.trompo ? k.trompo * 15 : 0;
      const embiste = k.embiste ? -Math.sign(k.vx) * 0.38 * Math.min(1, k.embiste * 5) : 0;
      const bote = k.v > 4 && !k.vuela ? Math.abs(Math.sin(r * 17 + k.cual * 2)) * 0.06 : 0;
      const m = mul(cam, lugar(p.x + Math.cos(p.rumbo) * k.x - cx, p.y + k.y + bote - cy, p.z + Math.sin(p.rumbo) * k.x - cz, p.rumbo + k.h + da, sube + (k.pica ? Math.sin(r * 24) * 0.16 : 0), lado * 0.13 + embiste));
      this.pinta(this.cuerpos[k.cual], m);
      if (k.vuela) this.pinta(this.pieza('paella'), mul(m, lugar(0, 0.05, 0, r * 3)));
      if (k.pica) this.pinta(this.pieza('banderilla'), mul(m, lugar(0.3, 2, 1.2, 0.2, -0.9)));
      if (k.trompo)
        for (let j = 0; j < 3; j++) {
          const a = r * 7 + (j * Math.PI * 2) / 3;
          this.pinta(this.pieza('estrella'), mul(m, lugar(Math.cos(a) * 1.1, 3, Math.sin(a) * 1.1)), [1, 1, 1]);
        }
      if ((k.corre || k.cuela) && k.v > 10)
        for (let j = 0; j < 3; j++) {
          const t = (r * 3 + j / 3) % 1;
          this.pinta(this.humo, mul(m, mul(lugar(Math.sin(j * 5) * 0.6, 0.5 + t, 2 + t * 2.2), escala(0.4 + t * 0.7, 0.4 + t * 0.7, 0.4 + t * 0.7))));
        }
      const e = this.placas.get(k.id);
      if (e) {
        // Siempre de cara y del mismo tamaño en pantalla.
        const [x, y, z] = [p.x + Math.cos(p.rumbo) * k.x - cx, p.y + k.y + 3.3 - cy, p.z + Math.sin(p.rumbo) * k.x - cz];
        const w = Math.max(8, x * sr * cm + y * sm - z * cr * cm);
        const g = w * 0.052;
        nombres.push({ e, m: mul(cam, mul(lugar(x, y, z, this.rumbo, mira), escala(g, g, g))) });
      }
    }
    // Los que han salido por encima de la valla, dando vueltas.
    for (const w of c.vuelos) this.pinta(this.cuerpos[w.cual], en(w.s, w.x, 9.5 * w.t * (1.45 - w.t), w.t * 5, w.t * 7, w.lado * w.t * 6));
    for (const g of c.guardias) {
      const k = c.de(g.a);
      if (!k || k.fuera) continue;
      // Llega por detrás, se le pone al lado y luego se adelanta.
      const atras = g.t < 0 ? 15 * (g.t / -0.9) ** 0.8 : 0;
      const s = k.s - (g.t < 0 ? atras : 0) + Math.max(0, g.t - 1.2) * 16;
      const m = en(s, k.x + (k.x > 0 ? -2.7 : 2.7), Math.abs(Math.sin(r * 15)) * 0.05, 0, 0, Math.sin(r * 5) * 0.05);
      this.pinta(this.pieza('guardia'), m);
      const l = Math.floor(r * 8) % 2 ? 1 : -1;
      this.pinta(this.pieza('sirena'), mul(m, lugar(l * 0.45, 1.75, 1.2)), [1.5, 1.5, 1.5]);
    }
    this.choques = this.choques.filter((q) => (q.t += dt) < 0.45);
    for (const q of this.choques) {
      const g = (0.8 + q.g * 1.3) * (1 - q.t);
      for (let j = 0; j < 5; j++) {
        const a = (j / 5) * Math.PI * 2 + q.s;
        const d = 0.6 + q.t * (4 + q.g * 5);
        this.pinta(this.pieza('estrella'), mul(en(q.s + q.t * 22, q.x + Math.cos(a) * d, 1.5 + Math.sin(a) * d * 0.7), escala(g, g, g)), [1, 1, 1]);
      }
    }
    for (const o of c.sueltos) {
      if (!cerca(o.s)) continue;
      const p = this.pieza(o.que === 'cartel' && o.lado! < 0 ? 'cartelI' : o.que);
      if (o.que === 'botijo') this.pinta(p, en(o.s, o.x, 0.9, 0, -o.t * 12));
      else if (o.que === 'banderilla') this.pinta(p, en(o.s, o.x, 1.4, 0, 0, o.t * 9));
      else if (o.que === 'cartel') this.pinta(p, en(o.s, o.x, 0, 0, 0, Math.sin(o.t * 6) * 0.2 * Math.max(0, 1 - o.t * 1.5)));
      else if (o.que === 'charco') this.pinta(p, en(o.s, o.x, 0, 0, 0, 0));
      // Mira a quien viene y da escobazos.
      else this.pinta(p, en(o.s, o.x, Math.abs(Math.sin(o.t * 9)) * 0.25, Math.sin(o.t * 11) * 0.7));
    }
    for (const w of c.viento) {
      const k = c.de(w.de);
      if (!k || k.fuera) continue;
      const g = 0.5 + 1.1 * Math.min(1, w.t * 6);
      for (const l of [-1, 1]) this.pinta(this.pieza('abanico'), mul(en(k.s, k.x + l * 2.2, 1.1, l * 0.5, 0, -l * (0.5 + Math.sin(w.t * 22) * 0.6)), escala(g, g, g)));
    }
    for (const q of pista.cestas) {
      if (!cerca(q.s, 130) || (c.reloj > 0 && q.vuelve > c.reloj)) continue;
      this.pinta(this.pieza('cesta'), en(q.s, q.x, 0.35 + Math.sin(r * 3 + q.x) * 0.18, r * 1.6));
    }
    pista.trabas.forEach((t, j) => {
      if (!cerca(t.s, 150)) return;
      const p = this.pieza(t.que);
      const reloj = Math.max(0, c.reloj);
      const x = trabaEn(t, reloj);
      const va = Math.cos(reloj * t.ritmo + t.fase) * t.ritmo;
      const fuera = c.apartados.get(j);
      const g = fuera ? c.reloj - fuera.t : 9;
      // Tras el golpe sale por los aires, y al rato vuelve a su sitio.
      const [aire, corre, vuelta] = g < 0.9 ? [14 * g * (0.9 - g), fuera!.lado * g * 7, g * 9] : [0, 0, 0];
      if (g >= 0.9 && g < 2.5) return;
      if (t.que === 'bola' || t.que === 'pelota') this.pinta(p, en(t.s, x + corre, 1.55 + aire + (t.que === 'pelota' ? Math.abs(Math.sin(reloj * 3 + t.fase)) * 1.1 : 0), 0, 0, (x / 1.55) * -1 - vuelta));
      else if (t.que === 'vaca') this.pinta(p, mul(en(t.s, x + corre, aire + Math.abs(Math.sin(x * 3)) * 0.12, -Math.sign(va) * (Math.PI / 2) + vuelta), escala(1.35, 1.35, 1.35)));
      else if (t.que === 'coche') this.pinta(p, en(t.s, x + corre, aire, -Math.sign(va) * (Math.PI / 2) + Math.sin(reloj * 4 + t.fase) * 0.4 + vuelta));
      else this.pinta(p, en(t.s, x + corre, aire, t.fase * (t.que === 'muneco' ? 0 : 1) + vuelta, vuelta * 0.4));
    });
    for (const k of this.prepara(c.foco - FUERA)) {
      const t = this.trozos.get(k)!;
      this.pinta(t, mul(cam, lugar(t.origen[0] - cx, t.origen[1] - cy, t.origen[2] - cz)), this.sol, 1, k * TROZO * PASO > c.foco + DE_CERCA ? t.lejos : t.n);
    }
    // Rótulos: los arcos y, encima de todo, los nombres.
    gl.useProgram(this.letra);
    gl.uniform3f(this.ul.bruma, ...this.bruma);
    gl.uniform3f(this.ul.tinte, 1, 1, 1);
    gl.uniform2f(this.ul.rango, 110, 1 / (LEJOS - 120));
    pista.arcos.forEach((s, j) => {
      if (s > c.foco - 10 && s < c.foco + LEJOS - 30) this.cuelga(this.arcos[j], en(s, 0, 0));
    });
    if (nombres.length) {
      gl.uniform2f(this.ul.rango, 1e6, 0);
      gl.disable(gl.DEPTH_TEST);
      for (const x of nombres) this.cuelga(x.e, x.m);
      gl.enable(gl.DEPTH_TEST);
    }
    gl.useProgram(this.liso);
    gl.uniform2f(this.u.rango, 1e6, 0);
    this.pinta(this.cielo!, mul(cam, new Float32Array([600, 0, 0, 0, 0, 600, 0, 0, 0, 0, 600, 0, 0, 0, 0, 1])), [1, 1, 1]);
  }
}
