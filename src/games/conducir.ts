/**
 * Los juegos de conducir: el móvil es el volante. No son una mesa con asientos ni se guardan a medias, así
 * que no pasan por «¿Quién juega?» ni por `REGISTRY`: cada uno trae su propia sala y se abre desde el inicio.
 */
import type { App, Screen } from '../app';
import fotoAutobus from '../autobus/foto-autobus.webp';
import fotoAvion from '../avion/foto-avion.webp';
import fotoCarrera from '../autobus/foto-carrera.webp';

export interface Conducir {
  id: 'autobus' | 'carrera' | 'avion';
  name: string;
  min: number;
  max: number;
  blurb: string;
  foto: string;
  /** El código del juego se carga al elegirlo: el inicio no tiene que esperarlo. */
  carga(): Promise<(app: App) => Screen>;
}

/** Un viaje dentro de otro juego (la aventura): por dónde se va y qué se hace al acabar o al salir. */
export interface Encargo<R> {
  titulo: string;
  ruta: R;
  acaba(puntos: string): void;
  vuelve(): void;
}

export const CONDUCIR_GRUPO = 'Al volante';
export const CONDUCIR: readonly Conducir[] = [
  {
    id: 'autobus',
    name: 'España sin frenos',
    min: 1,
    max: 8,
    blurb: 'En autobús y por turnos, con el móvil de volante.',
    foto: fotoAutobus,
    carga: async () => (await import('../autobus/pantalla')).autobusScreen,
  },
  {
    id: 'carrera',
    name: 'La carrera de cacharros',
    min: 1,
    max: 8,
    blurb: 'Todos a la vez, a empujones y con trampas.',
    foto: fotoCarrera,
    carga: async () => (await import('../carrera/pantalla')).carreraScreen,
  },
  {
    id: 'avion',
    name: 'El mundo sin paracaídas',
    min: 1,
    max: 8,
    blurb: 'En avión por doce ciudades, con el móvil de mandos.',
    foto: fotoAvion,
    carga: async () => (await import('../avion/pantalla')).avionScreen,
  },
];
