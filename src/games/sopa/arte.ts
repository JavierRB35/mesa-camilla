import {
  createElement,
  Apple,
  Flower2,
  Cherry,
  Carrot,
  Grape,
  Banana,
  Fish,
  Egg,
  Pizza,
  IceCreamCone,
  Cake,
  Croissant,
  Coffee,
  Wine,
  Milk,
  Lamp,
  Clock,
  Key,
  Glasses,
  Camera,
  Umbrella,
  Book,
  Scissors,
  Hammer,
  Magnet,
  Gift,
  Bell,
  Guitar,
  Crown,
  Anchor,
  Bike,
  Car,
  Plane,
  Ship,
  TrainFront,
  Rocket,
} from 'lucide';
import { objects } from './retos';
const icons = [
  Apple,
  Flower2,
  Cherry,
  Carrot,
  Grape,
  Banana,
  Fish,
  Egg,
  Pizza,
  IceCreamCone,
  Cake,
  Croissant,
  Coffee,
  Wine,
  Milk,
  Lamp,
  Clock,
  Key,
  Glasses,
  Camera,
  Umbrella,
  Book,
  Scissors,
  Hammer,
  Magnet,
  Gift,
  Bell,
  Guitar,
  Crown,
  Anchor,
  Bike,
  Car,
  Plane,
  Ship,
  TrainFront,
  Rocket,
];

export function decorate(cell: HTMLElement, label: string, index: number, mode: string) {
  cell.classList.add('reto');
  if (mode === 'partidas') return;
  const i = objects.indexOf(label);
  if (!icons[i]) return;
  const svg = createElement(icons[i]);
  svg.setAttribute('width', '72%');
  svg.setAttribute('height', '72%');
  svg.setAttribute('stroke', ['#902838', '#165239', '#204579', '#68368b'][i % 4]);
  svg.setAttribute('fill', 'none');
  svg.style.backgroundColor = ['#ffbba0', '#b3e3a9', '#b9e2ff', '#edc8ff'][i % 4];
  svg.style.borderRadius = '22%';
  cell.replaceChildren(svg);
  cell.setAttribute('aria-label', label);
  if (mode === 'diferencias' && index % 8 === 4) cell.classList.add('segunda');
}
