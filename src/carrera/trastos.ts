/** Los ocho cacharros: cómo se llaman y de qué color son. Lo usan la tele y el móvil. */
export interface Trasto {
  nombre: string;
  /** Para la tira de arriba, donde hay poco sitio. */
  corto: string;
  color: string;
  /** Color de las letras encima. */
  tinta: string;
}
export const TRASTOS: readonly Trasto[] = [
  { nombre: 'la mesa camilla', corto: 'Mesa', color: '#d8342c', tinta: '#ffffff' },
  { nombre: 'la bañera', corto: 'Bañera', color: '#2f6fd0', tinta: '#ffffff' },
  { nombre: 'la nevera', corto: 'Nevera', color: '#f3c02b', tinta: '#1d1b1c' },
  { nombre: 'el sofá', corto: 'Sofá', color: '#2c8f49', tinta: '#ffffff' },
  { nombre: 'el piano', corto: 'Piano', color: '#8449bd', tinta: '#ffffff' },
  { nombre: 'el barril', corto: 'Barril', color: '#f07f22', tinta: '#1d1b1c' },
  { nombre: 'el carrito de los helados', corto: 'Helados', color: '#f08bb6', tinta: '#1d1b1c' },
  { nombre: 'la barca', corto: 'Barca', color: '#35c4c9', tinta: '#1d1b1c' },
];
