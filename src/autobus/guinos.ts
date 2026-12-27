/**
 * Carteles personales, pedidos por Javi. Están solo aquí: si se deja la lista vacía desaparecen del
 * juego y los pueblos siguen igual.
 */
export interface Guino {
  /** Pueblo en el que está. */
  lugar: string;
  texto: string;
  /** Un cartel en la entrada, la pared de la primera casa o la de un chalet. */
  donde: 'cartel' | 'casa' | 'chalet';
}

export const GUINOS: readonly Guino[] = [
  { lugar: 'Mollina', texto: 'Bienvenido Javi', donde: 'cartel' },
  { lugar: 'Sierra de Yeguas', texto: 'Aquí nació Javi', donde: 'casa' },
  { lugar: 'La Pobla de Vallbona', texto: 'Aquí vive Javi', donde: 'chalet' },
];
