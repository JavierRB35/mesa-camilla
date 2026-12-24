/**
 * Quién se sienta a la mesa: identidades (color + forma + grabado), nombres para elegir sin
 * escribir y los personajes de la máquina.
 */

export type Level = 'paseo' | 'tertulia' | 'maestro';

export interface Identity {
  color: string;
  /** Tono más oscuro del mismo color, para cantos y sombras horneadas. */
  dark: string;
  colorName: string;
  shape: 'circulo' | 'cuadrado' | 'triangulo' | 'rombo' | 'hexagono' | 'estrella';
  shapeName: string;
  engraving: 'sol' | 'ancla' | 'corazon' | 'hoja' | 'flor' | 'luna';
  engravingName: string;
}

/** Sección 4 del encargo (colores vivos de la sección 4.1). La forma basta por sí sola. */
export const IDENTITIES: readonly Identity[] = [
  { color: '#F2BE22', dark: '#A87C0A', colorName: 'Amarillo', shape: 'circulo', shapeName: 'Círculo', engraving: 'sol', engravingName: 'Sol' },
  { color: '#2058C9', dark: '#123577', colorName: 'Azul', shape: 'cuadrado', shapeName: 'Cuadrado', engraving: 'ancla', engravingName: 'Ancla' },
  { color: '#D7322B', dark: '#861A15', colorName: 'Rojo', shape: 'triangulo', shapeName: 'Triángulo', engraving: 'corazon', engravingName: 'Corazón' },
  { color: '#2F9A45', dark: '#195C27', colorName: 'Verde', shape: 'rombo', shapeName: 'Rombo', engraving: 'hoja', engravingName: 'Hoja' },
  { color: '#F27A1F', dark: '#A14C0B', colorName: 'Naranja', shape: 'hexagono', shapeName: 'Hexágono', engraving: 'flor', engravingName: 'Flor' },
  { color: '#8A3FC2', dark: '#55227C', colorName: 'Morado', shape: 'estrella', shapeName: 'Estrella', engraving: 'luna', engravingName: 'Luna' },
];

export const MACHINE: Record<Level, { name: string; levelName: string; desc: string }> = {
  paseo: { name: 'Doña Remedios', levelName: 'Paseo', desc: 'Fácil: juega tranquila y con cariño' },
  tertulia: { name: 'Don Anselmo', levelName: 'Tertulia', desc: 'Medio: sentido común, come si puede' },
  maestro: { name: 'La prima Lola', levelName: 'Maestro', desc: 'Difícil: piensa varias jugadas y presume un poco' },
};

export const LEVELS: readonly Level[] = ['paseo', 'tertulia', 'maestro'];

export interface Seat {
  kind: 'persona' | 'maquina';
  name: string;
  /** 0–5: índice en IDENTITIES. */
  identity: number;
  level?: Level;
  /** El nombre lo escribió esta persona en su móvil («Cada uno con su móvil»). */
  fromPhone?: boolean;
  /** Móvil de esta persona («Cada uno con su móvil»): la sienta sola en la siguiente partida. */
  device?: string;
  /** Puesto a mano en «¿Quién juega?» (no es un asiento por defecto): los móviles que llegan no lo quitan. */
  picked?: boolean;
  /** Nombre que tenía el asiento antes de prestárselo a un móvil con otro nombre: vuelve al pasar al mando. */
  was?: string;
}

/** Unos 120 nombres comunes y de familia, en orden alfabético (sin escribir nunca). */
export const NAMES: readonly string[] = [
  'Abuela', 'Abuelo', 'Adela', 'Adolfo', 'Adrián', 'Agustín', 'Alba', 'Alberto', 'Alejandro', 'Alfonso', 'Alicia', 'Álvaro',
  'Amparo', 'Ana', 'Andrés', 'Ángel', 'Ángela', 'Antonia', 'Antonio', 'Araceli', 'Ascensión', 'Beatriz', 'Begoña', 'Benito',
  'Blanca', 'Bruno', 'Carlos', 'Carmen', 'Carolina', 'Cecilia', 'Celia', 'Clara', 'Concha', 'Consuelo', 'Cristina', 'Daniel',
  'David', 'Diego', 'Dolores', 'Elena', 'Emilio', 'Encarna', 'Enrique', 'Esperanza', 'Esther', 'Eva', 'Fernando', 'Francisco',
  'Gloria', 'Gonzalo', 'Guillermo', 'Hugo', 'Inés', 'Inmaculada', 'Irene', 'Isabel', 'Jaime', 'Javi', 'Javier', 'Jesús',
  'Jorge', 'José', 'Juan', 'Juana', 'Julia', 'Julián', 'Laura', 'Leo', 'Lola', 'Lucas', 'Lucía', 'Luis', 'Luisa',
  'Mamá', 'Manolo', 'Manuel', 'Mar', 'Marcos', 'Margarita', 'María', 'Mario', 'Marta', 'Martín', 'Mateo', 'Mercedes',
  'Miguel', 'Milagros', 'Montse', 'Nacho', 'Natalia', 'Nicolás', 'Nieves', 'Nuria', 'Pablo', 'Paco', 'Paloma', 'Papá',
  'Paqui', 'Pedro', 'Pepa', 'Pepe', 'Pilar', 'Pili', 'Prima', 'Primo', 'Rafael', 'Ramón', 'Raquel', 'Remedios', 'Ricardo',
  'Rocío', 'Rosa', 'Rosario', 'Rubén', 'Sara', 'Sergio', 'Sofía', 'Susana', 'Teresa', 'Tía', 'Tío', 'Tomás', 'Vicente',
  'Victoria', 'Yolanda',
];

/** Primera letra sin tilde, para los saltos por letra de la lista de nombres. */
export function initial(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').charAt(0).toUpperCase();
}

/**
 * Nombre que se ve. Si hay dos máquinas del mismo nivel en la mesa (`all`), se distinguen por el
 * color: «Don Anselmo (verde)».
 */
export function seatName(s: Seat, all?: readonly (Seat | null)[]): string {
  if (!(s.kind === 'maquina' && s.level)) return s.name;
  const twin = all?.some((o) => o && o !== s && o.kind === 'maquina' && o.level === s.level);
  return twin ? `${MACHINE[s.level].name} (${IDENTITIES[s.identity].colorName.toLowerCase()})` : MACHINE[s.level].name;
}
