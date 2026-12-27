/**
 * El móvil en la carrera de cacharros: del color de tu cacharro y con lo que llevas para lanzar en grande.
 * Se mira la tele, así que toda la pantalla es un botón.
 */
import { dibujo } from '../src/carrera/dibujos';
import { HACE, NOMBRE } from '../src/carrera/objetos';
import { TRASTOS } from '../src/carrera/trastos';
import type { Estado, Piloto } from '../src/autobus/volante';
import { el } from './dom';

export const color = (c: number): string => TRASTOS[c]?.color ?? '#173f34';

export interface MandoCarrera {
  vista: HTMLElement;
  pinta(p: Piloto, sinTele: boolean): void;
}
/** `lanza` se llama en cuanto el dedo toca, sin esperar a que suelte. */
export function mandoCarrera(p: Piloto, m: 'inclina' | 'dedo', lanza: () => void): MandoCarrera {
  const puntos = el('div', 'puntos');
  const pinta = el('div', 'pinta');
  const titulo = el('h1');
  const texto = el('p');
  const caja = el('div', 'lanza', pinta, el('div', '', titulo, texto));
  const vista = el('div', `conduce carrera ${m}`, puntos, caja);
  vista.style.background = color(p.c);
  vista.style.color = TRASTOS[p.c]?.tinta ?? '#fff';
  vista.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('button, .zona')) return;
    e.preventDefault();
    lanza();
  });
  let antes: string | null = null;
  const di = (e: HTMLElement, x: string) => e.textContent !== x && (e.textContent = x);
  return {
    vista,
    pinta: (q, sin) => {
      di(puntos, q.p === 1 ? '1 punto' : `${q.p} puntos`);
      const estado = sin ? 'sin' : q.x ? 'fuera' : q.o || (q.r ? 'aire' : 'empuja');
      if (estado === antes) return;
      antes = estado;
      vista.dataset.lleva = estado;
      const tengo = !sin && !q.x && q.o && q.o !== 'abre' ? q.o : null;
      pinta.innerHTML = sin || q.x ? '' : dibujo(tengo ?? (q.o ? 'cesta' : 'empujon'));
      di(titulo, sin ? 'No llego a la tele' : q.x ? '¡Te has quedado atrás!' : tengo ? NOMBRE[tengo] : q.o ? 'A ver qué hay…' : q.r ? 'Coges aire…' : '¡Empuja!');
      di(texto, sin ? 'Mira que el móvil siga en el wifi de casa.' : q.x ? 'Vuelves en el próximo tramo.' : tengo ? `${HACE[tengo]}. Toca para lanzar.` : q.o || q.r ? '' : 'Toca para embestir al que tengas al lado.');
    },
  };
}

/** Lo que se lee mientras no se corre. */
export function esperaCarrera(t: Estado, id: string, nombre: string): { titulo: string; texto: string } {
  const p = t.k?.[id];
  if (t.f === 'espera')
    return p
      ? { titulo: `${nombre}, llevas ${TRASTOS[p.c].nombre}`, texto: 'Acelera sola. Toca la pantalla para lanzar lo que lleves o, sin nada, para empujar. Se empieza en la tele.' }
      : { titulo: `Listo, ${nombre}`, texto: 'En la carrera ya no cabe nadie más.' };
  if (t.f === 'final') {
    if (!p?.q) return { titulo: 'Fin de la carrera', texto: 'Para correr, «Otra carrera» en la tele.' };
    return { titulo: p.q === 1 ? '¡Has ganado!' : `Has quedado en el puesto ${p.q}`, texto: `${p.p === 1 ? '1 punto' : `${p.p} puntos`}. Para repetir, «Otra carrera» en la tele.` };
  }
  if (!p) return { titulo: 'Están corriendo', texto: 'Tú entras en la próxima carrera.' };
  return t.f === 'pausa' ? { titulo: 'En pausa', texto: 'Para seguir, «Seguir» en la tele.' } : { titulo: `Vas en ${TRASTOS[p.c].nombre}`, texto: 'Ahora mismo.' };
}
