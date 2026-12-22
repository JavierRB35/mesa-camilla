import './escenas.css';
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
  cell.replaceChildren(paintIcon(createElement(icons[i]), i));
  cell.setAttribute('aria-label',label);
}

/** Pinta un icono como los del mercadillo: apoyado en el estante, con su color y algo torcido. */
export function paintIcon(svg: SVGElement, i: number): SVGElement {
  svg.setAttribute('width', '88%');
  svg.setAttribute('height', '88%');
  // Apoyado en el estante, aunque el hueco sea más alto que ancho.
  svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
  svg.setAttribute('stroke','#38211b');
  svg.setAttribute('stroke-width','1.45');
  const paint = ['#fa6755','#f8ce45','#cf4658','#f49042','#ba8edb','#ffe17b','#5cbfc8','#fff5dc','#f9bf4a','#ef9288','#ffa8ba','#f8b45b'];
  const shapes = Array.from(svg.children);
  shapes.forEach((shape,k)=>{
    shape.setAttribute('fill', k===0 ? paint[i%paint.length] : k===1 && shapes.length>2 ? '#fff1be' : 'none');
  });
  svg.style.transform = `rotate(${(i*7)%13-6}deg)`;
  return svg;
}
