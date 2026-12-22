/**
 * Dibujos de las fichas, para la tele y el móvil. Los del mercadillo se piden a la Sopa tal cual
 * los pinta ella; los que añade Veo, veo salen de la misma colección de iconos y con los mismos
 * colores, para que todo parezca del mismo estante.
 */
import {
  createElement,
  Bird,
  Bomb,
  Bone,
  Cat,
  Castle,
  Bed,
  Candy,
  Cloud,
  Cookie,
  Dice5,
  Dog,
  Ear,
  Eye,
  Feather,
  Flag,
  Hand,
  Heart,
  House,
  Lightbulb,
  Leaf,
  Lock,
  Luggage,
  Backpack,
  Map,
  Microscope,
  Moon,
  Mountain,
  Pencil,
  Phone,
  Piano,
  Popcorn,
  Rabbit,
  Rat,
  Ribbon,
  Shield,
  Shirt,
  Shovel,
  Skull,
  Snail,
  Sofa,
  Squirrel,
  Star,
  Sun,
  Sword,
  Telescope,
  Tractor,
  TreeDeciduous,
  TreePalm,
  Truck,
  Tv,
  Wand,
  Ham,
  Puzzle,
  Lollipop,
  Dumbbell,
  type IconNode,
} from 'lucide';
import { decorate, paintIcon } from '../sopa/arte';

/** Dibujos propios de Veo, veo (los del mercadillo ya los tiene la Sopa). */
export const EXTRA: Record<string, IconNode> = {
  Sol: Sun,
  Luna: Moon,
  Estrella: Star,
  Corazón: Heart,
  Nube: Cloud,
  Hoja: Leaf,
  Árbol: TreeDeciduous,
  Gato: Cat,
  Perro: Dog,
  Pájaro: Bird,
  Conejo: Rabbit,
  Caracol: Snail,
  Ardilla: Squirrel,
  Ratón: Rat,
  Pluma: Feather,
  Lápiz: Pencil,
  Camisa: Shirt,
  Sofá: Sofa,
  Cama: Bed,
  Piano: Piano,
  Dado: Dice5,
  Puzle: Puzzle,
  Galleta: Cookie,
  Caramelo: Candy,
  Palomitas: Popcorn,
  Jamón: Ham,
  Teléfono: Phone,
  Televisión: Tv,
  Bombilla: Lightbulb,
  Pala: Shovel,
  Mapa: Map,
  Montaña: Mountain,
  Bandera: Flag,
  Castillo: Castle,
  Casa: House,
  Tractor: Tractor,
  Camión: Truck,
  Hueso: Bone,
  Lazo: Ribbon,
  Candado: Lock,
  Pesa: Dumbbell,
  Oreja: Ear,
  Ojo: Eye,
  Mano: Hand,
  Microscopio: Microscope,
  Telescopio: Telescope,
  Bomba: Bomb,
  Calavera: Skull,
  Mochila: Backpack,
  Maleta: Luggage,
  Piruleta: Lollipop,
  Palmera: TreePalm,
  Espada: Sword,
  Escudo: Shield,
  Varita: Wand,
};
const extraNames = Object.keys(EXTRA);

/** Colores que ayudan a reconocer la cosa: con el del reparto, el árbol parecía una nube y el candado, un bolso. */
const COLOR: Record<string, string> = { Árbol: '#8fce7e', Hoja: '#9bd27f', Palmera: '#8fce7e', Candado: '#f8ce45', Bomba: '#6b5a55', Nube: '#d6edf7' };


/** El dibujo de una ficha. `shelf`: tal cual va en el estante (abajo y al 88 %), sin la clase de ficha. */
export function dibujo(label: string, shelf = false): SVGElement | null {
  let svg: SVGElement | null = null;
  const k = extraNames.indexOf(label);
  if (k >= 0) svg = paintIcon(createElement(EXTRA[label]), 36 + k);
  else {
    const tmp = document.createElement('div');
    decorate(tmp, label, 0, 'mercado');
    svg = tmp.querySelector('svg');
  }
  if (!svg) return null;
  if (COLOR[label]) svg.firstElementChild?.setAttribute('fill', COLOR[label]);
  if (shelf) return svg;
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.classList.add('tu-art');
  return svg;
}

/** El mismo dibujo como texto SVG, para las miniaturas de «Seguir jugando» (van en una imagen). */
export function dibujoSvg(label: string, x: number, y: number, size: number): string {
  if (typeof document === 'undefined') return '';
  const svg = dibujo(label);
  if (!svg) return '';
  svg.removeAttribute('style');
  svg.removeAttribute('class');
  for (const [k, v] of Object.entries({ x, y, width: size, height: size })) svg.setAttribute(k, String(v));
  return new XMLSerializer().serializeToString(svg);
}
