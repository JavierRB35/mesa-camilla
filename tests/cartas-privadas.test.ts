import { expect, it, vi } from 'vitest';
import { CinquilloView } from '../src/games/cinquillo';
import { EscobaView } from '../src/games/escoba';

for (const View of [CinquilloView, EscobaView]) {
  it(`${View.name}: mirar desde un móvil antiguo no revela la carta en la tele`, () => {
    const view = Object.create(View.prototype, Object.getOwnPropertyDescriptors({
      alive: true, seat: () => ({ kind: 'persona' }), name: () => 'Ana',
      phones: { hub: { paused: false } }, app: { hasDialog: () => false },
      key: () => 'turno', setGhost: vi.fn(), setGlow: vi.fn(), doPlay: vi.fn(),
      s: { phase: 'play', turn: 0, hands: [[4], [12]], rows: [null, null, null, null], table: [9] },
    }));
    const cmd = { t: 'look', card: 4, key: 'turno', opt: 0 };
    expect(view.onCommand(0, cmd).ok).toBe(true);
    expect(view.onCommand(1, cmd).ok).toBe(false);
    expect(view.setGhost).not.toHaveBeenCalled();
    expect(view.setGlow).not.toHaveBeenCalled();
    expect(view.doPlay).not.toHaveBeenCalled();
  });
}
