/**
 * El intruso (hoja de ruta 9.5): filas de cuatro dibujos y en cada una sobra uno.
 *
 * Las filas están escritas a mano, una a una. Para que ninguna tenga dos respuestas defendibles,
 * cada dibujo lleva sus «rasgos» (es fruta, vuela, tiene ruedas, da luz…) y una prueba repasa todas
 * las filas: si tres dibujos comparten un rasgo y el que se queda fuera no es el intruso, la fila
 * se podría discutir y no vale. Los rasgos se ponen de más, por si acaso: mejor descartar una fila
 * buena que dejar una dudosa.
 */
import { Rng } from '../../core/rng';
import type { Board } from './rules';

/** Rasgos de cada dibujo. */
export const RASGOS: Record<string, string> = {
  // Del mercadillo.
  Manzana: 'fruta comida dulce',
  Flor: 'planta naturaleza',
  Cereza: 'fruta comida dulce',
  Zanahoria: 'verdura comida planta',
  Uvas: 'fruta comida dulce',
  Plátano: 'fruta comida dulce',
  Pescado: 'animal comida mar',
  Huevo: 'comida',
  Pizza: 'comida salado caliente',
  Helado: 'comida dulce frio',
  Tarta: 'comida dulce fiesta',
  Croissant: 'comida dulce',
  Café: 'bebida caliente cocina',
  Copa: 'bebida cocina fiesta',
  Leche: 'bebida',
  Lámpara: 'luz electrico casa mueble',
  Reloj: 'hora casa electrico suena',
  Llave: 'cerrar casa',
  Gafas: 'ropa ver',
  Cámara: 'ver electrico pantalla',
  Paraguas: 'lluvia agua',
  Libro: 'colegio papel',
  Tijeras: 'herramienta colegio',
  Martillo: 'herramienta',
  Regalo: 'fiesta',
  Campana: 'instrumento suena musica',
  Guitarra: 'instrumento suena musica',
  Corona: 'ropa caballero tesoro',
  Ancla: 'mar',
  Bicicleta: 'vehiculo ruedas deporte viaje',
  Coche: 'vehiculo ruedas motor viaje',
  Avión: 'vehiculo vuela motor cielo viaje',
  Barco: 'vehiculo mar motor viaje agua',
  Tren: 'vehiculo ruedas motor viaje',
  Cohete: 'vehiculo vuela motor cielo viaje',
  // De Veo, veo.
  Sol: 'cielo luz caliente',
  Luna: 'cielo luz noche',
  Estrella: 'cielo luz noche',
  Nube: 'cielo lluvia agua',
  Hoja: 'planta naturaleza',
  Árbol: 'planta naturaleza',
  Gato: 'animal mascota',
  Perro: 'animal mascota',
  Pájaro: 'animal vuela cielo mascota',
  Conejo: 'animal mascota roedor',
  Caracol: 'animal',
  Ardilla: 'animal roedor',
  Ratón: 'animal roedor mascota',
  Pluma: 'escribir',
  Lápiz: 'escribir colegio pintar',
  Camisa: 'ropa',
  Sofá: 'mueble casa',
  Cama: 'mueble casa',
  Piano: 'instrumento suena musica casa',
  Dado: 'juego',
  Puzle: 'juego',
  Galleta: 'comida dulce',
  Caramelo: 'comida dulce',
  Piruleta: 'comida dulce',
  Jamón: 'comida salado',
  Teléfono: 'electrico suena casa',
  Televisión: 'electrico pantalla casa electrodomestico suena',
  Bombilla: 'luz electrico',
  Pala: 'herramienta',
  Mapa: 'viaje papel',
  Bandera: '',
  Castillo: 'edificio caballero',
  Casa: 'edificio',
  Tractor: 'vehiculo ruedas motor',
  Camión: 'vehiculo ruedas motor',
  Hueso: 'cuerpo',
  Lazo: 'ropa fiesta',
  Oreja: 'cuerpo',
  Ojo: 'cuerpo ver',
  Mano: 'cuerpo',
  Microscopio: 'ver',
  Telescopio: 'ver cielo',
  Mochila: 'colegio viaje ropa',
  Maleta: 'viaje ruedas',
  Palmera: 'planta naturaleza',
  Espada: 'caballero arma',
  Escudo: 'caballero',
  Pesa: 'deporte',
  // Nuevos para El intruso.
  Limón: 'fruta comida',
  Bocadillo: 'comida salado',
  Sopa: 'comida salado caliente',
  Muslo: 'comida salado',
  Rosquilla: 'comida dulce',
  Polo: 'comida dulce frio',
  Vaso: 'bebida agua cocina',
  Refresco: 'bebida dulce',
  Autobús: 'vehiculo ruedas motor viaje',
  Ambulancia: 'vehiculo ruedas motor medico suena',
  Velero: 'vehiculo mar viaje agua',
  Caravana: 'vehiculo ruedas viaje',
  Lluvia: 'cielo agua lluvia',
  'Copo de nieve': 'cielo frio agua',
  Arcoíris: 'cielo',
  Rayo: 'cielo luz electrico',
  Pino: 'planta naturaleza',
  Tambor: 'instrumento suena musica',
  Radio: 'musica electrico suena casa',
  'Llave inglesa': 'herramienta',
  Hacha: 'herramienta arma',
  Regla: 'colegio herramienta',
  Pincel: 'pintar escribir herramienta colegio',
  Bolígrafo: 'escribir colegio',
  Sillón: 'mueble casa',
  Bañera: 'casa agua',
  Nevera: 'casa electrico electrodomestico frio cocina',
  Lavadora: 'casa electrico electrodomestico agua',
  Microondas: 'casa electrico electrodomestico cocina caliente',
  Olla: 'cocina caliente casa',
  Cubiertos: 'cocina casa',
  Móvil: 'electrico pantalla suena hora',
  Portátil: 'electrico pantalla',
  Enchufe: 'electrico casa',
  Pila: 'electrico',
  Linterna: 'luz electrico',
  'Reloj de pulsera': 'hora ropa electrico',
  'Reloj de arena': 'hora',
  Despertador: 'hora suena electrico casa',
  Monedas: 'dinero tesoro',
  Billete: 'dinero papel',
  Hucha: 'dinero animal',
  Cartera: 'dinero',
  Termómetro: 'medico',
  Pastilla: 'medico',
  Jeringuilla: 'medico',
  Tirita: 'medico',
  Trofeo: 'deporte premio',
  Medalla: 'deporte premio ropa',
  Balón: 'deporte juego',
  Iglesia: 'edificio',
  Hospital: 'edificio medico',
  'Tienda de campaña': 'viaje',
  Brújula: 'viaje',
  'Bola del mundo': 'viaje colegio',
  Mando: 'juego electrico',
  Concha: 'mar animal',
  Fuego: 'caliente luz',
  Gota: 'agua lluvia',
  Carrito: 'ruedas',
};

/** Qué tienen en común los otros tres, para decirlo al acertar: «Los demás son frutas». */
export const POR_QUE: Record<string, string> = {
  fruta: 'son frutas',
  animal: 'son animales',
  vehiculo: 'son vehículos',
  instrumento: 'son instrumentos de música',
  cielo: 'están en el cielo',
  planta: 'son plantas',
  dulce: 'son dulces',
  bebida: 'se beben',
  cuerpo: 'son partes del cuerpo',
  comida: 'se comen',
  herramienta: 'son herramientas',
  mueble: 'son muebles',
  electrodomestico: 'son electrodomésticos',
  ropa: 'se llevan puestos',
  dinero: 'son para el dinero',
  medico: 'son cosas de médico',
  hora: 'miden el tiempo',
  deporte: 'son de deporte',
  caballero: 'son de caballeros',
  edificio: 'son edificios',
  viaje: 'son para ir de viaje',
  juego: 'son para jugar',
  escribir: 'sirven para escribir o pintar',
  mar: 'son del mar',
  cocina: 'son de la cocina',
  colegio: 'son del colegio',
  vuela: 'vuelan',
  ruedas: 'tienen ruedas',
  electrico: 'funcionan con electricidad',
  luz: 'dan luz',
  frio: 'están fríos',
  caliente: 'están calientes',
  agua: 'llevan agua',
  ver: 'ayudan a ver',
  suena: 'suenan',
  pantalla: 'tienen pantalla',
};

export interface Fila {
  /** El rasgo que comparten los tres buenos. */
  tema: string;
  /** 1: salta a la vista; 2: hay que pensarlo; 3: rasgos menos evidentes (vuelan, dan luz…). */
  nivel: 1 | 2 | 3;
  buenos: [string, string, string];
  intruso: string;
}

const F = (tema: string, nivel: 1 | 2 | 3, buenos: string, intruso: string): Fila => ({
  tema,
  nivel,
  buenos: buenos.split(', ') as [string, string, string],
  intruso,
});

export const FILAS: Fila[] = [
  F('fruta', 1, 'Manzana, Cereza, Uvas', 'Coche'),
  F('fruta', 1, 'Plátano, Manzana, Limón', 'Martillo'),
  F('fruta', 1, 'Uvas, Plátano, Cereza', 'Camisa'),
  F('fruta', 1, 'Limón, Uvas, Manzana', 'Balón'),
  F('fruta', 1, 'Cereza, Plátano, Limón', 'Sofá'),
  F('fruta', 1, 'Limón, Cereza, Plátano', 'Guitarra'),
  F('fruta', 2, 'Manzana, Uvas, Plátano', 'Zanahoria'),
  F('animal', 1, 'Gato, Perro, Conejo', 'Bicicleta'),
  F('animal', 1, 'Pájaro, Caracol, Ardilla', 'Guitarra'),
  F('animal', 1, 'Ratón, Gato, Pájaro', 'Lámpara'),
  F('animal', 1, 'Perro, Ardilla, Caracol', 'Tren'),
  F('animal', 1, 'Conejo, Ratón, Perro', 'Paraguas'),
  F('animal', 1, 'Caracol, Pájaro, Gato', 'Llave'),
  F('animal', 1, 'Ardilla, Conejo, Pájaro', 'Cohete'),
  F('vehiculo', 1, 'Coche, Tren, Autobús', 'Manzana'),
  F('vehiculo', 1, 'Avión, Barco, Bicicleta', 'Gato'),
  F('vehiculo', 1, 'Camión, Tractor, Coche', 'Flor'),
  F('vehiculo', 1, 'Velero, Cohete, Tren', 'Cama'),
  F('vehiculo', 1, 'Ambulancia, Autobús, Avión', 'Tambor'),
  F('vehiculo', 1, 'Bicicleta, Camión, Barco', 'Galleta'),
  F('vehiculo', 1, 'Tren, Barco, Avión', 'Conejo'),
  F('instrumento', 1, 'Guitarra, Piano, Tambor', 'Zanahoria'),
  F('instrumento', 1, 'Tambor, Campana, Guitarra', 'Cama'),
  F('instrumento', 1, 'Piano, Campana, Tambor', 'Coche'),
  F('cielo', 1, 'Sol, Luna, Estrella', 'Martillo'),
  F('cielo', 1, 'Nube, Arcoíris, Luna', 'Perro'),
  F('cielo', 1, 'Estrella, Nube, Sol', 'Sillón'),
  F('cielo', 1, 'Rayo, Lluvia, Nube', 'Galleta'),
  F('cielo', 1, 'Luna, Sol, Arcoíris', 'Pala'),
  F('cielo', 1, 'Arcoíris, Rayo, Estrella', 'Tijeras'),
  F('planta', 1, 'Flor, Árbol, Hoja', 'Coche'),
  F('planta', 1, 'Palmera, Pino, Flor', 'Teléfono'),
  F('planta', 1, 'Árbol, Hoja, Palmera', 'Gafas'),
  F('planta', 1, 'Pino, Flor, Árbol', 'Pizza'),
  F('planta', 1, 'Hoja, Pino, Palmera', 'Barco'),
  F('dulce', 1, 'Helado, Tarta, Galleta', 'Martillo'),
  F('dulce', 1, 'Galleta, Rosquilla, Helado', 'Pala'),
  F('dulce', 1, 'Tarta, Polo, Piruleta', 'Tren'),
  F('dulce', 2, 'Caramelo, Piruleta, Rosquilla', 'Jamón'),
  F('dulce', 2, 'Polo, Croissant, Tarta', 'Jamón'),
  F('dulce', 2, 'Piruleta, Tarta, Caramelo', 'Sopa'),
  F('bebida', 1, 'Café, Leche, Vaso', 'Tijeras'),
  F('bebida', 1, 'Refresco, Café, Copa', 'Libro'),
  F('bebida', 2, 'Leche, Refresco, Vaso', 'Pizza'),
  F('cuerpo', 1, 'Oreja, Ojo, Mano', 'Coche'),
  F('cuerpo', 1, 'Mano, Oreja, Hueso', 'Paraguas'),
  F('cuerpo', 1, 'Ojo, Hueso, Mano', 'Bombilla'),
  F('cuerpo', 1, 'Ojo, Oreja, Hueso', 'Estrella'),
  F('comida', 1, 'Pizza, Jamón, Bocadillo', 'Martillo'),
  F('comida', 1, 'Huevo, Sopa, Muslo', 'Flor'),
  F('comida', 1, 'Pescado, Pizza, Huevo', 'Sillón'),
  F('herramienta', 2, 'Martillo, Pala, Hacha', 'Manzana'),
  F('herramienta', 2, 'Llave inglesa, Martillo, Tijeras', 'Conejo'),
  F('herramienta', 2, 'Hacha, Llave inglesa, Pala', 'Corona'),
  F('herramienta', 2, 'Tijeras, Pala, Martillo', 'Nube'),
  F('herramienta', 2, 'Pala, Tijeras, Llave inglesa', 'Pájaro'),
  F('mueble', 2, 'Sofá, Cama, Sillón', 'Plátano'),
  F('mueble', 2, 'Cama, Sillón, Sofá', 'Tambor'),
  F('electrodomestico', 2, 'Nevera, Lavadora, Microondas', 'Bicicleta'),
  F('electrodomestico', 2, 'Televisión, Nevera, Lavadora', 'Guitarra'),
  F('electrodomestico', 2, 'Microondas, Televisión, Nevera', 'Árbol'),
  F('ropa', 2, 'Camisa, Gafas, Corona', 'Tren'),
  F('ropa', 2, 'Reloj de pulsera, Camisa, Lazo', 'Olla'),
  F('ropa', 2, 'Gafas, Lazo, Reloj de pulsera', 'Perro'),
  F('dinero', 2, 'Monedas, Billete, Hucha', 'Zanahoria'),
  F('dinero', 2, 'Cartera, Monedas, Billete', 'Flor'),
  F('dinero', 2, 'Hucha, Cartera, Billete', 'Martillo'),
  F('dinero', 2, 'Billete, Monedas, Cartera', 'Sol'),
  F('medico', 2, 'Termómetro, Pastilla, Jeringuilla', 'Guitarra'),
  F('medico', 2, 'Tirita, Termómetro, Pastilla', 'Bandera'),
  F('medico', 2, 'Jeringuilla, Tirita, Termómetro', 'Helado'),
  F('hora', 2, 'Reloj, Reloj de arena, Despertador', 'Libro'),
  F('hora', 2, 'Reloj de pulsera, Despertador, Reloj', 'Bicicleta'),
  F('hora', 2, 'Reloj de arena, Reloj de pulsera, Reloj', 'Hoja'),
  F('deporte', 2, 'Pesa, Balón, Trofeo', 'Sopa'),
  F('deporte', 2, 'Medalla, Pesa, Balón', 'Lámpara'),
  F('deporte', 2, 'Trofeo, Medalla, Balón', 'Caracol'),
  F('caballero', 2, 'Castillo, Espada, Escudo', 'Bicicleta'),
  F('caballero', 2, 'Corona, Escudo, Espada', 'Nevera'),
  F('caballero', 2, 'Espada, Castillo, Corona', 'Teléfono'),
  F('edificio', 2, 'Casa, Iglesia, Hospital', 'Coche'),
  F('edificio', 2, 'Castillo, Casa, Iglesia', 'Manzana'),
  F('edificio', 2, 'Hospital, Castillo, Casa', 'Pluma'),
  F('viaje', 2, 'Maleta, Mapa, Brújula', 'Sopa'),
  F('viaje', 2, 'Bola del mundo, Maleta, Mapa', 'Cama'),
  F('viaje', 2, 'Brújula, Tienda de campaña, Mapa', 'Tarta'),
  F('juego', 2, 'Dado, Puzle, Mando', 'Nevera'),
  F('juego', 2, 'Balón, Dado, Puzle', 'Cama'),
  F('juego', 2, 'Mando, Balón, Dado', 'Sopa'),
  F('escribir', 2, 'Lápiz, Bolígrafo, Pluma', 'Plátano'),
  F('escribir', 2, 'Pincel, Lápiz, Bolígrafo', 'Gato'),
  F('escribir', 2, 'Pluma, Pincel, Lápiz', 'Reloj'),
  F('mar', 2, 'Ancla, Barco, Concha', 'Árbol'),
  F('mar', 2, 'Pescado, Velero, Ancla', 'Árbol'),
  F('mar', 2, 'Concha, Pescado, Barco', 'Casa'),
  F('cocina', 2, 'Olla, Cubiertos, Microondas', 'Pala'),
  F('cocina', 2, 'Nevera, Olla, Cubiertos', 'Bicicleta'),
  F('colegio', 2, 'Lápiz, Regla, Libro', 'Pizza'),
  F('colegio', 2, 'Mochila, Tijeras, Regla', 'Nube'),
  F('colegio', 2, 'Libro, Mochila, Bolígrafo', 'Perro'),
  F('vuela', 3, 'Avión, Pájaro, Cohete', 'Perro'),
  F('vuela', 3, 'Cohete, Pájaro, Avión', 'Caracol'),
  F('ruedas', 3, 'Bicicleta, Carrito, Maleta', 'Sofá'),
  F('ruedas', 3, 'Coche, Carrito, Tractor', 'Cama'),
  F('ruedas', 3, 'Caravana, Bicicleta, Carrito', 'Paraguas'),
  F('electrico', 3, 'Bombilla, Móvil, Linterna', 'Libro'),
  F('electrico', 3, 'Portátil, Radio, Pila', 'Tambor'),
  F('electrico', 3, 'Enchufe, Televisión, Linterna', 'Paraguas'),
  F('luz', 3, 'Bombilla, Linterna, Fuego', 'Hoja'),
  F('luz', 3, 'Sol, Bombilla, Lámpara', 'Nube'),
  F('luz', 3, 'Linterna, Estrella, Lámpara', 'Gota'),
  F('frio', 3, 'Helado, Polo, Copo de nieve', 'Fuego'),
  F('frio', 3, 'Nevera, Helado, Copo de nieve', 'Sol'),
  F('caliente', 3, 'Fuego, Sol, Café', 'Helado'),
  F('caliente', 3, 'Sopa, Fuego, Sol', 'Polo'),
  F('agua', 3, 'Gota, Lluvia, Vaso', 'Tambor'),
  F('agua', 3, 'Bañera, Gota, Lluvia', 'Sofá'),
  F('agua', 3, 'Vaso, Bañera, Gota', 'Gato'),
  F('ver', 3, 'Gafas, Microscopio, Telescopio', 'Tambor'),
  F('ver', 3, 'Cámara, Gafas, Telescopio', 'Pala'),
  F('suena', 3, 'Campana, Despertador, Teléfono', 'Libro'),
  F('suena', 3, 'Tambor, Radio, Despertador', 'Hoja'),
  F('pantalla', 3, 'Televisión, Móvil, Portátil', 'Libro'),
  F('pantalla', 3, 'Portátil, Cámara, Televisión', 'Pila'),
];

/**
 * Lo que no ha hecho nadie: animales, plantas, frutas, cosas del cielo y del cuerpo. Todo lo demás
 * lo ha fabricado o cocinado alguien. Sirve para cazar la otra respuesta clásica: «el pájaro,
 * porque es el único animal y los demás son cosas» o «la sopa, porque lo demás es de la naturaleza».
 */
const NATURAL = new Set(
  ('Manzana Flor Cereza Zanahoria Uvas Plátano Limón Pescado Huevo Sol Luna Estrella Nube Hoja Árbol Gato Perro Pájaro Conejo ' +
    'Caracol Ardilla Ratón Palmera Pino Lluvia Arcoíris Rayo Concha Fuego Gota Hueso Oreja Ojo Mano').split(' ').concat('Copo de nieve'),
);

export const rasgos = (d: string): string[] =>
  d in RASGOS ? [...RASGOS[d].split(' ').filter(Boolean), NATURAL.has(d) ? 'natural' : 'hecho'] : [];

/**
 * Por qué se podría discutir una fila (vacío si no hay nada que discutir): el intruso debe ser el
 * único sin el rasgo del tema, y ningún otro rasgo puede dejar fuera a otro de los cuatro.
 */
export function dudas(f: Fila): string[] {
  const todos = [...f.buenos, f.intruso];
  const out: string[] = [];
  for (const d of todos) if (!(d in RASGOS)) out.push(`${d}: sin rasgos`);
  if (new Set(todos).size !== 4) out.push('dibujo repetido');
  for (const b of f.buenos) if (!rasgos(b).includes(f.tema)) out.push(`${b} no es «${f.tema}»`);
  if (rasgos(f.intruso).includes(f.tema)) out.push(`${f.intruso} también es «${f.tema}»`);
  const tags = new Set(todos.flatMap(rasgos));
  for (const t of tags) {
    const sin = todos.filter((d) => !rasgos(d).includes(t));
    if (sin.length === 1 && sin[0] !== f.intruso) out.push(`«${t}»: sobraría ${sin[0]}`);
  }
  return out;
}

export type IntrusoLevel = 'facil' | 'media' | 'dificil';

/** Filas por tablero y lo difíciles que pueden ser. */
export const INTRUSO: Record<IntrusoLevel, { rows: number; max: 1 | 2 | 3; hard: number }> = {
  facil: { rows: 3, max: 1, hard: 0 },
  media: { rows: 4, max: 2, hard: 1 },
  dificil: { rows: 5, max: 3, hard: 2 },
};

export const GOAL = 'Busca el intruso de cada fila';

/** Clave de una fila, sea cual sea el orden de sus dibujos. */
export const keyOf = (names: readonly string[]) => [...names].sort().join('|');
const BY_KEY = new Map(FILAS.map((f) => [keyOf([...f.buenos, f.intruso]), f]));

/** La fila a la que pertenecen esos cuatro dibujos. */
export const filaOf = (names: readonly string[]): Fila | undefined => BY_KEY.get(keyOf(names));

/**
 * Un tablero: filas de temas distintos, sin dibujos repetidos entre ellas y, en un campeonato,
 * sin repetir filas ya vistas. `hard` filas como mínimo son del nivel más alto permitido.
 */
export function intrusoBoard(level: string, _round: number, rng: Rng, used: ReadonlySet<string> = new Set()): Board {
  const L = INTRUSO[(level in INTRUSO ? level : 'media') as IntrusoLevel];
  const seen = (f: Fila) => [...f.buenos, f.intruso].every((d) => used.has(d));
  const pool = FILAS.filter((f) => f.nivel <= L.max);
  const fresh = pool.filter((f) => !seen(f));
  const source = fresh.length >= L.rows * 2 ? fresh : pool;
  const top = rng.shuffle(source.filter((f) => f.nivel === L.max));
  const rest = rng.shuffle(source.filter((f) => f.nivel < L.max || L.hard === 0));
  const chosen: Fila[] = [];
  const themes = new Set<string>();
  const drawn = new Set<string>();
  const take = (f: Fila) => {
    const names = [...f.buenos, f.intruso];
    if (chosen.includes(f) || themes.has(f.tema) || names.some((d) => drawn.has(d))) return;
    chosen.push(f);
    themes.add(f.tema);
    names.forEach((d) => drawn.add(d));
  };
  for (const f of top) if (chosen.length < L.hard) take(f);
  for (const f of [...rest, ...top]) if (chosen.length < L.rows) take(f);
  const filas = rng.shuffle(chosen);
  const tiles: string[] = [];
  const groups: number[][] = [];
  filas.forEach((f, r) => {
    const row = rng.shuffle([...f.buenos, f.intruso]);
    groups.push([r * 4 + row.indexOf(f.intruso)]);
    tiles.push(...row);
  });
  return { cols: 4, rows: filas.length, tiles, groups, goal: GOAL };
}
