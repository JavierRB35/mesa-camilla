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
  Citrus,
  Sandwich,
  Soup,
  Drumstick,
  Donut,
  Popsicle,
  GlassWater,
  CupSoda,
  Bus,
  Ambulance,
  Sailboat,
  Caravan,
  CloudRain,
  Snowflake,
  Rainbow,
  Zap,
  TreePine,
  Drum,
  Wrench,
  Axe,
  Ruler,
  Paintbrush,
  Pen,
  Armchair,
  Bath,
  Refrigerator,
  WashingMachine,
  Microwave,
  CookingPot,
  Utensils,
  Plug,
  Flashlight,
  Watch,
  Hourglass,
  AlarmClock,
  Coins,
  Banknote,
  PiggyBank,
  Wallet,
  Thermometer,
  Pill,
  Syringe,
  Bandage,
  Trophy,
  Medal,
  Volleyball,
  Tent,
  Compass,
  Gamepad2,
  Flame,
  Droplet,
  ShoppingCart,
  Radio as RadioIcon,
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

/** Los que añade El intruso (aparte: Veo, veo no los usa; van detrás para no cambiar colores). */
export const MAS: Record<string, IconNode> = {
  Limón: Citrus,
  Bocadillo: Sandwich,
  Sopa: Soup,
  Muslo: Drumstick,
  Rosquilla: Donut,
  Polo: Popsicle,
  Vaso: GlassWater,
  Refresco: CupSoda,
  Autobús: Bus,
  Ambulancia: Ambulance,
  Velero: Sailboat,
  Caravana: Caravan,
  Lluvia: CloudRain,
  'Copo de nieve': Snowflake,
  Arcoíris: Rainbow,
  Rayo: Zap,
  Pino: TreePine,
  Tambor: Drum,
  Radio: RadioIcon,
  'Llave inglesa': Wrench,
  Hacha: Axe,
  Regla: Ruler,
  Pincel: Paintbrush,
  Bolígrafo: Pen,
  Sillón: Armchair,
  Bañera: Bath,
  Nevera: Refrigerator,
  Lavadora: WashingMachine,
  Microondas: Microwave,
  Olla: CookingPot,
  Cubiertos: Utensils,
  Enchufe: Plug,
  Linterna: Flashlight,
  'Reloj de pulsera': Watch,
  'Reloj de arena': Hourglass,
  Despertador: AlarmClock,
  Monedas: Coins,
  Billete: Banknote,
  Hucha: PiggyBank,
  Cartera: Wallet,
  Termómetro: Thermometer,
  Pastilla: Pill,
  Jeringuilla: Syringe,
  Tirita: Bandage,
  Trofeo: Trophy,
  Medalla: Medal,
  Balón: Volleyball,
  'Tienda de campaña': Tent,
  Brújula: Compass,
  Mando: Gamepad2,
  Fuego: Flame,
  Gota: Droplet,
  Carrito: ShoppingCart,
};
/**
 * Dibujos hechos a mano, en el mismo estilo (24 × 24, trazo oscuro y colores planos), para los
 * iconos que a tamaño de ficha no se reconocían: la bola del mundo parecía una pelota, la concha
 * un caracol, el móvil y la pila dos rectángulos, el portátil un sombrero, y la iglesia y el
 * hospital eran casi iguales.
 */
export const PROPIOS: Record<string, string> = {
  'Bola del mundo':
    '<circle cx="12" cy="10" r="7" fill="#7cc3e8"/><path d="M8 5.6c1.5-.8 3.1-.5 3.7.6.5 1-.6 1.7-1.6 1.9-1 .2-1.2 1.4-.6 2.3.6.9-.2 1.9-1.4 1.6C6.6 11.6 5.6 9.8 5.9 8.2c.2-1 .9-2 2.1-2.6z" fill="#8fce7e"/><path d="M14.2 9.2c1-.6 2.5-.4 3 .6.5 1.1-.1 2.6-1.2 3.4-.9.6-2 .2-2.1-.8-.1-.9.6-1.2.4-2-.1-.5-.5-.9-.1-1.2z" fill="#8fce7e"/><path d="M4.3 13.4A8.7 8.7 0 0 0 18.4 16" fill="none"/><path d="M12 18.7v2" fill="none"/><rect x="8" y="20.4" width="8" height="2.1" rx="1" fill="#c47a45"/>',
  Concha:
    '<path d="M12 20.4 4.3 11.6C3.6 6.8 7.4 3.2 12 3.2s8.4 3.6 7.7 8.4Z" fill="#ffa8ba"/><path d="M12 20.4 8.2 4.1M12 20.4V3.2m0 17.2 3.8-16.3M12 20.4 5.2 7.4m6.8 13 6.8-13" fill="none"/><path d="M9.4 20.2h5.2l-.9 2h-3.4z" fill="#ef9288"/>',
  Móvil:
    '<rect x="6.5" y="2.4" width="11" height="19.2" rx="2.2" fill="#4b3d38"/><rect x="8" y="5" width="8" height="13" rx=".6" fill="#9fd8e8"/><rect x="9" y="6.4" width="2.4" height="2.4" rx=".5" fill="#fa6755" stroke-width=".8"/><rect x="12.6" y="6.4" width="2.4" height="2.4" rx=".5" fill="#f8ce45" stroke-width=".8"/><rect x="9" y="10" width="2.4" height="2.4" rx=".5" fill="#8fce7e" stroke-width=".8"/><rect x="12.6" y="10" width="2.4" height="2.4" rx=".5" fill="#ba8edb" stroke-width=".8"/><path d="M11 3.7h2" fill="none" stroke="#fff5dc"/><circle cx="12" cy="19.8" r=".8" fill="#fff5dc" stroke-width=".8"/>',
  Pila:
    '<rect x="10" y="1.8" width="4" height="2.4" rx=".6" fill="#c9c1b8"/><path d="M7.5 5.6A1.6 1.6 0 0 1 9.1 4h5.8a1.6 1.6 0 0 1 1.6 1.6V11h-9z" fill="#f49042"/><path d="M7.5 11h9v8.4a1.6 1.6 0 0 1-1.6 1.6H9.1a1.6 1.6 0 0 1-1.6-1.6z" fill="#4b3d38"/><path d="M12 6.1v3.4m-1.7-1.7h3.4" fill="none" stroke-width="1.4"/><path d="M10.3 16.2h3.4" fill="none" stroke="#fff5dc" stroke-width="1.4"/>',
  Portátil:
    '<rect x="4.5" y="3.6" width="15" height="11" rx="1.2" fill="#4b3d38"/><rect x="6" y="5.1" width="12" height="8" rx=".4" fill="#9fd8e8"/><path d="M6 13.1 9.4 9.6l2.2 2 2.8-3 3.6 4.5z" fill="#8fce7e" stroke-width=".8"/><circle cx="8.6" cy="7.2" r=".9" fill="#f8ce45" stroke-width=".7"/><path d="M3.5 14.6h17l2 3.8c.3.6-.1 1.4-.8 1.4H2.3c-.7 0-1.1-.8-.8-1.4z" fill="#d9d0c7"/><path d="M10 17.4h4" fill="none"/>',
  Iglesia:
    '<path d="M2.5 21h19" fill="none"/><path d="M3.2 21v-6.6l3-2.8h3V21z" fill="#f3e3c0"/><path d="M20.8 21v-6.6l-3-2.8h-3V21z" fill="#f3e3c0"/><path d="M12 5.2l3.3 5.3H8.7z" fill="#cf4658"/><rect x="9.2" y="10.5" width="5.6" height="10.5" fill="#fff5dc"/><path d="M12 1.2v3.8m-1.5-2.4h3" fill="none" stroke-width="1.5"/><circle cx="12" cy="13.5" r="1.4" fill="#7cc3e8"/><path d="M10.7 21v-2.8a1.3 1.3 0 0 1 2.6 0V21z" fill="#905030"/>',
  Hospital:
    '<rect x="2.6" y="10" width="18.8" height="11" rx=".6" fill="#e8f1f5"/><rect x="2" y="8.6" width="20" height="2" rx=".5" fill="#5cbfc8"/><path d="M10.6 1h2.8v2.4h2.4v2.8h-2.4v2.4h-2.8V6.2H8.2V3.4h2.4z" fill="#fa6755"/><path d="M4.2 12.4h2.2v2h-2.2zm3.6 0H10v2H7.8zm6.2 0h2.2v2H14zm3.6 0h2.2v2h-2.2zM4.2 16.2h2.2v2h-2.2zm3.6 0H10v2H7.8zm6.2 0h2.2v2H14zm3.6 0h2.2v2h-2.2z" fill="#7cc3e8" stroke-width=".8"/><rect x="10.6" y="16.4" width="2.8" height="4.6" fill="#905030"/><path d="M11 12.4h2v2.4h-2z" fill="#fa6755" stroke-width=".8"/>',
};

const extraNames = [...Object.keys(EXTRA), ...Object.keys(MAS)];
const ALL: Record<string, IconNode> = { ...EXTRA, ...MAS };

/** Colores que ayudan a reconocer la cosa: con el del reparto, el árbol parecía una nube y el candado, un bolso. */
const COLOR: Record<string, string> = { Árbol: '#8fce7e', Hoja: '#9bd27f', Palmera: '#8fce7e', Candado: '#f8ce45', Bomba: '#6b5a55', Nube: '#d6edf7', Pino: '#8fce7e', Lluvia: '#d6edf7', 'Copo de nieve': '#d6edf7', Gota: '#7cc3e8', Fuego: '#f49042', Limón: '#f8ce45', Nevera: '#fff5dc', Lavadora: '#fff5dc' };


/** Un dibujo propio, con el mismo tamaño, trazo e inclinación que los de la colección. */
function propio(inner: string, label: string): SVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.innerHTML = inner;
  for (const [a, v] of Object.entries({ width: '88%', height: '88%', preserveAspectRatio: 'xMidYMax meet', stroke: '#38211b', 'stroke-width': '1.45', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })) svg.setAttribute(a, v);
  let h = 0;
  for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) % 997;
  svg.style.transform = `rotate(${(h * 7) % 13 - 6}deg)`;
  return svg;
}

/** El dibujo de una ficha. `shelf`: tal cual va en el estante (abajo y al 88 %), sin la clase de ficha. */
export function dibujo(label: string, shelf = false): SVGElement | null {
  let svg: SVGElement | null = null;
  const own = PROPIOS[label];
  const k = extraNames.indexOf(label);
  if (own) svg = propio(own, label);
  else if (k >= 0) svg = paintIcon(createElement(ALL[label]), 36 + k);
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
