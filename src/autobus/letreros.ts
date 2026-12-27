/** Letreros que se leen en la calle: la entrada de cada pueblo, los sitios de paso y los de `guinos.ts`. */
import { guinoEn } from './malla';
import type { Ruta, Tramo } from './ruta';

export interface Letrero {
  /** Punto de carretera, y dónde va respecto a él: x a la derecha, y arriba, z hacia quien llega. */
  i: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z: number;
  lineas: readonly string[];
  estilo: 'pueblo' | 'sitio' | 'azulejo';
  via?: Tramo['via'];
}

const mayus = (s: string) => s[0].toUpperCase() + s.slice(1);

export function letrerosDe(ruta: Ruta): Letrero[] {
  const l: Letrero[] = [];
  for (const t of ruta.tramos) {
    if (!t.desde || !t.letrero || !['pueblo', 'puerto', 'costa', 'campo'].includes(t.zona)) continue;
    const sitio = /^(la|el) /.test(t.letrero) || (t.zona === 'costa' && !t.via);
    const ancho = Math.min(6.4, Math.max(3.6, 0.36 * t.letrero.length + 1));
    l.push({ i: t.desde + 1, x0: 6.2, x1: 6.2 + ancho, y0: 1.7, y1: t.via ? 3.9 : 3.2, z: 0, lineas: [mayus(t.letrero)], estilo: sitio ? 'sitio' : 'pueblo', via: t.via });
    const g = guinoEn(t);
    if (!g) continue;
    // En dos líneas, para que se lea desde el sofá.
    const corte = g.texto.lastIndexOf(' ');
    const lineas = [g.texto.slice(0, corte), g.texto.slice(corte + 1)];
    const donde = { cartel: { x0: 7, x1: 15.4, y0: 3.4, y1: 7.6, z: 0 }, casa: { x0: 8.8, x1: 15.8, y0: 1.5, y1: 5, z: 6.12 }, chalet: { x0: -19.1, x1: -10.3, y0: 0.9, y1: 5.9, z: 4.7 } }[g.donde];
    l.push({ i: t.desde + g.k, ...donde, lineas, estilo: g.donde === 'cartel' ? 'pueblo' : 'azulejo' });
  }
  return l;
}

const VIAS = { azul: '#1f4f9e', rojo: '#c02a2e', naranja: '#e8862a' };
/** Lo escribe en un lienzo, para usarlo de textura. */
export function escribe(l: Letrero): HTMLCanvasElement {
  const c = document.createElement('canvas');
  // Potencias de dos: la gráfica guarda versiones pequeñas para verlo de lejos.
  [c.width, c.height] = [512, 256];
  const g = c.getContext('2d')!;
  const [fondo, tinta] = { pueblo: ['#ffffff', '#1d1b1c'], sitio: ['#6b3f22', '#ffffff'], azulejo: ['#fffdf4', '#1f4f9e'] }[l.estilo];
  let arriba = 0;
  if (l.via) {
    // El cajetín de la carretera, encima.
    arriba = 84;
    g.fillStyle = '#8f959c';
    g.fillRect(0, 0, 512, 84);
    g.fillStyle = VIAS[l.via[1]];
    g.fillRect(136, 4, 240, 76);
    g.fillStyle = '#fff';
    g.font = '700 58px "Atkinson Hyperlegible", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(l.via[0], 256, 45, 220);
  }
  g.fillStyle = fondo;
  g.fillRect(0, arriba, 512, 256 - arriba);
  g.strokeStyle = tinta;
  g.lineWidth = 12;
  g.strokeRect(10, arriba + 10, 492, 236 - arriba);
  if (l.estilo === 'azulejo') {
    g.fillStyle = '#e3b04b';
    for (const [x, y] of [[26, 26], [486, 26], [26, 230], [486, 230]]) {
      g.beginPath();
      g.arc(x, y, 11, 0, 7);
      g.fill();
    }
  }
  g.fillStyle = tinta;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const alto = (256 - arriba) / l.lineas.length;
  l.lineas.forEach((x, j) => {
    // El lienzo se estira al ancho del cartel: la letra se mide en metros para que no salga deformada.
    const tira = (l.x1 - l.x0) / 512 / ((l.y1 - l.y0) / 256);
    let cuerpo = Math.min(alto * 0.8, 150);
    g.font = `700 ${cuerpo}px "Atkinson Hyperlegible", sans-serif`;
    const mide = g.measureText(x).width / tira;
    if (mide > 440) cuerpo *= 440 / mide;
    g.save();
    g.translate(256, arriba + alto * (j + 0.5) + (l.lineas.length > 1 ? (j ? -8 : 10) : 4));
    g.scale(1 / tira, 1);
    g.font = `700 ${cuerpo}px "Atkinson Hyperlegible", sans-serif`;
    g.fillText(x, 0, 0);
    g.restore();
  });
  return c;
}
