import { hace, type Pedido } from './obra';

const yo = self as unknown as { onmessage: ((e: MessageEvent<Pedido>) => void) | null; postMessage(x: unknown, pasa: Transferable[]): void };
yo.onmessage = ({ data }) => {
  const e = hace(data);
  yo.postMessage(e, [e.suelo, e.plantas, e.casas].flatMap((h) => (h ? [h.v.buffer as ArrayBuffer, h.i.buffer as ArrayBuffer] : [])));
};
