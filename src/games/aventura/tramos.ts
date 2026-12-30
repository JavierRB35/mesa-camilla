/** Los tramos al volante: los juegos de conducir de siempre, con su ruta fijada y un final que vuelve a la aventura. */
import type { App, Screen } from '../../app';
import type { Encargo } from '../conducir';
import type { Conduce } from './tipos';

export type Al = Omit<Encargo<unknown>, 'ruta'>;
export async function abreTramo(juego: Conduce['juego']): Promise<(app: App, al: Al) => Screen> {
  if (juego === 'avion') {
    const { avionScreen } = await import('../../avion/pantalla');
    return (app, al) => avionScreen(app, { ...al, ruta: ['valencia', 'azafran'] });
  }
  if (juego === 'autobus') {
    const [{ autobusScreen }, { DESIERTO }] = await Promise.all([import('../../autobus/pantalla'), import('../../autobus/recorridos')]);
    return (app, al) => autobusScreen(app, { ...al, ruta: DESIERTO });
  }
  const { carreraScreen } = await import('../../carrera/pantalla');
  return (app, al) => carreraScreen(app, { ...al, ruta: 'pueblo' });
}
