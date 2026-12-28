/**
 * La página de los móviles, una sola para toda la aplicación: se abre la primera vez que hace falta y sigue
 * abierta al cambiar de juego, así nadie vuelve a escanear nada. Cada pantalla escucha mientras está puesta.
 */
import { abrirVolante, type Envio, type Estado } from './volante';

type Recibe = (e: Envio, puente: number) => void;
let pagina: ReturnType<typeof abrirVolante> | null = null;
let oye: Recibe | null = null;

export async function moviles(recibe: Recibe): Promise<{ url: string; cuenta: (e: Estado) => void; cerrar: () => void }> {
  oye = recibe;
  pagina ??= abrirVolante((e, puente) => oye?.(e, puente));
  try {
    const { url, cuenta } = await pagina;
    return {
      url,
      // Una pantalla que ya no está no pisa lo que cuenta la nueva.
      cuenta: (e) => oye === recibe && cuenta(e),
      cerrar: () => {
        if (oye === recibe) oye = null;
      },
    };
  } catch (e) {
    pagina = null;
    throw e;
  }
}
