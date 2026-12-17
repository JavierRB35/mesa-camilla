/** Lo que la página del móvil presta a la pantalla de cada juego. */
import type { CommandReply, SeatInfo } from '../src/remote/protocol';

export type Kids = (Node | string | null | undefined | false)[];

export interface GameCtx {
  el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: Record<string, unknown>, ...kids: Kids): HTMLElementTagNameMap[K];
  screen(...kids: Kids): void;
  header(s: SeatInfo, right?: Node): HTMLElement;
  send(cmd: Record<string, unknown> & { t: string }): Promise<CommandReply>;
  toast(text: string, kind?: 'info' | 'bad' | 'good'): void;
  buzz(ms?: number): void;
  seat: SeatInfo;
  paused: boolean;
  rerender(): void;
  /** Forma del asiento (círculo, cuadrado…) en SVG. */
  shape(shape: string, color: string, dark: string, size?: number): string;
}

/** Manda una orden; si la tele aún está moviendo lo anterior, lo intenta otra vez un par de veces. */
export async function sendRetry(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<CommandReply> {
  let r = await c.send(cmd);
  for (let i = 0; i < 3 && !r.ok && r.retry; i++) {
    await new Promise((res) => setTimeout(res, 700));
    r = await c.send(cmd);
  }
  return r;
}
