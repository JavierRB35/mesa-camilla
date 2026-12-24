import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GAMES } from '../src/games/meta';

/** Palabras partidas, El mercadillo y Las siete diferencias se juegan con la vista de la Sopa. */
/** Los juegos nuevos de «Todos a una» comparten el motor de src/games/todos. */
const folder = (id: string) => (['partidas', 'mercado', 'diferencias'].includes(id) ? 'sopa' : ['cuenta', 'oveja', 'entendedor', 'veo', 'tinta', 'intruso', 'cambio'].includes(id) ? 'todos' : id);

it('«Duración» solo sale en los juegos que la tienen en cuenta', () => {
  for (const g of GAMES) {
    const dir = `src/games/${folder(g.id)}`;
    const code = readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n');
    const uses = /cfg\.quick|from '\.\.\/duel'/.test(code);
    expect(g.quick !== false, g.name).toBe(uses);
  }
});
