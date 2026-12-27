/** Lo que sale de las cestas, y a quién le toca cada cosa: los de atrás reciben lo mejor. */
export type Objeto = 'porron' | 'abanico' | 'botijo' | 'banderilla' | 'abuela' | 'paella' | 'cartel';
export const OBJETOS: readonly Objeto[] = ['porron', 'abanico', 'botijo', 'banderilla', 'abuela', 'paella', 'cartel'];

export const NOMBRE: Record<Objeto, string> = { porron: 'El porrón', abanico: 'El abanico', botijo: 'El botijo', banderilla: 'La banderilla', abuela: 'La abuela que barre', paella: 'La paella voladora', cartel: 'El desvío falso' };
/** Para el móvil: lo que hace, en pocas palabras. */
export const HACE: Record<Objeto, string> = {
  porron: 'Deja un charco detrás de ti',
  abanico: 'Aparta a los que tienes cerca',
  botijo: 'Rueda hacia delante',
  banderilla: 'Busca al que va delante',
  abuela: 'Barre al primero',
  paella: 'Vuelas por encima de todos',
  cartel: 'Trampa: manda a la cuneta al de detrás',
};
/** «del piano», «de la barca», «de Ana». */
export const de = (nombre: string): string => (nombre.startsWith('el ') ? `del ${nombre.slice(3)}` : `de ${nombre}`);
/** «al piano», «a la barca», «a Ana». */
export const a = (nombre: string): string => (nombre.startsWith('el ') ? `al ${nombre.slice(3)}` : `a ${nombre}`);
export const lanza = (x: Objeto, nombre: string): string =>
  ({ porron: `${nombre} deja un charco.`, abanico: `${nombre} se abanica.`, botijo: `¡Botijo ${de(nombre)}!`, banderilla: `¡Banderilla ${de(nombre)}!`, abuela: `${nombre} llama a su abuela.`, paella: `¡${nombre} sale volando en una paella!`, cartel: `${nombre} ha puesto un desvío falso.` })[x];

/** Papeletas de cada cosa para el primero, el del medio y el último. */
const REPARTO: Record<Objeto, readonly [number, number, number]> = { porron: [5, 2, 0], abanico: [4, 3, 1], botijo: [1, 4, 2], banderilla: [0, 3, 3], abuela: [0, 0.6, 2.6], paella: [0, 0.2, 3.2], cartel: [3, 1.6, 0] };
/** `atras`: 0 si va el primero, 1 si va el último. */
export function reparte(atras: number, azar: number): Objeto {
  const peso = (o: Objeto) => {
    const [a, b, c] = REPARTO[o];
    return atras < 0.5 ? a + (b - a) * atras * 2 : b + (c - b) * (atras * 2 - 1);
  };
  let q = azar * OBJETOS.reduce((t, o) => t + peso(o), 0);
  for (const o of OBJETOS) if ((q -= peso(o)) < 0) return o;
  return 'botijo';
}
