/**
 * La página del volante, una sola para los juegos de conducir. Los móviles que ya están en la mesa pasan
 * a ella solos al abrir uno de estos juegos, y vuelven solos a la mesa en cuanto la tele prepara otra cosa:
 * nadie vuelve a escanear nada. Entre uno y otro juego se queda abierta.
 */
import { getHub } from '../remote/hub';
import { startServer } from '../remote/transport';
import { abrirVolante, type Envio, type Estado } from './volante';

type Recibe = (e: Envio, puente: number) => void;
let pagina: ReturnType<typeof abrirVolante> | null = null;
let oye: Recibe | null = null;
/** Cierra la página cuando los móviles ya han tenido tiempo de volver a la mesa. */
let cierre: ReturnType<typeof setTimeout> | undefined;
let atento = false;
const VUELVEN_MS = 10_000;

/** Dirección de la página de la mesa ('' mientras no se haya abierto). */
let mesa = '';
/** Tras cerrar la app, los móviles de la mesa siguen guardados pero su página no: se vuelve a abrir. */
const abreMesa = async (): Promise<void> => void (mesa = await startServer(getHub()).catch(() => ''));

const quieto = (f: 'menu' | 'mesa'): Estado => ({ f, v: 0, id: '', n: '', p: {}, g: 0, d: 0, o: {}, ...(mesa && { u: mesa }) });

/** La tele prepara otro juego: cada móvil vuelve a la mesa, donde se sienta solo. */
async function aLaMesa(): Promise<void> {
  if (!pagina || cierre || oye) return;
  const abierta = pagina;
  cierre = setTimeout(() => {
    cierre = undefined;
    pagina = null;
    void abierta.then((p) => p.cerrar(), () => undefined);
  }, VUELVEN_MS);
  await abreMesa();
  const p = await abierta.catch(() => null);
  if (!oye) p?.cuenta(quieto('mesa'));
}

/** Lo que dice la sala mientras no ha entrado nadie. */
export const esperando = (): string => (getHub().hasCarry() ? 'Los móviles de la mesa entran solos…' : 'Esperando a los móviles…');

export async function moviles(recibe: Recibe): Promise<{ url: string; cuenta: (e: Estado) => void; cerrar: () => void }> {
  const hub = getHub();
  clearTimeout(cierre);
  cierre = undefined;
  oye = recibe;
  if (!atento) {
    atento = true;
    hub.listeners.add({ table: () => void (hub.calling && aLaMesa()) });
  }
  pagina ??= abrirVolante((e, puente) => oye?.(e, puente));
  try {
    const { url, cuenta } = await pagina;
    if (hub.hasCarry()) await abreMesa();
    return {
      url,
      // Una pantalla que ya no está no pisa lo que cuenta la nueva.
      cuenta: (e) => {
        if (oye !== recibe) return;
        cuenta(mesa && e.f === 'espera' ? { ...e, u: mesa } : e);
        // Con el juego ya contado: si no, quien llega vería aún el «vuelve a la mesa» de antes.
        hub.alVolante(url);
      },
      cerrar: () => {
        if (oye !== recibe) return;
        oye = null;
        hub.alVolante('');
        // Si ya hay una partida abierta (se vuelve a la aventura), los móviles van a ella.
        if (hub.tableId) void aLaMesa();
        else cuenta(quieto('menu'));
      },
    };
  } catch (e) {
    pagina = null;
    throw e;
  }
}
