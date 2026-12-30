/** Diploma de papel antiguo, quieto hasta que se pulsa OK. */
import type { App, Screen } from '../app';
import { play } from '../core/audio';
import { speak } from '../core/voice';
import type { Diploma, GameId, TableConfig } from '../games/types';
import { h } from '../ui/dom';
import { tokenSvg } from '../ui/shapes';

const GAME_NAMES: Record<GameId, string> = {
  parchis: 'Parchís',
  oca: 'Juego de la Oca',
  damas: 'Damas',
  domino: 'Dominó',
  raya: 'Cuatro en raya',
  bingo: 'Bingo',
  mentiroso: 'El Mentiroso',
  partidas: 'Palabras partidas',
  mercado: 'El mercadillo',
  diferencias: 'Las siete diferencias',
  cuenta: 'La cuenta de la vieja',
  oveja: 'Cada oveja con su pareja',
  entendedor: 'A buen entendedor',
  veo: 'Veo, veo',
  tinta: 'Al pie de la letra',
  intruso: 'El intruso',
  cambio: '¿Qué ha cambiado?',
  sopa: 'Sopa de letras',
  poker: 'Póker de dados',
  escoba: 'Escoba',
  cinquillo: 'Cinquillo',
  siete: 'Siete y media',
  burro: 'El Burro',
  pocha: 'La Pocha',
  chinchon: 'Chinchón',
  impostor: 'El Impostor',
  ahorcado: 'Ahorcado',
  tarta: 'La tarta del saber',
  ciegas: 'A ciegas',
  aeropuerto: 'Última llamada',
  aventura: 'La aventura',
  flota: 'Hundir la flota',
  tute: 'Tute y Brisca',
  chinas: 'Damas chinas',
  hotel: 'Pensión completa',
};

/** «Ana y Luis y Pepe» → «Ana, Luis y Pepe». */
function names(s: string): string {
  const parts = s.split(' y ');
  return parts.length > 2 ? `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}` : s;
}

export interface DiplomaOpts {
  /** Título en lugar de «DIPLOMA · JUEGO». */
  title?: string;
  /** Lo que hace el botón (por defecto, volver al inicio). */
  next?: { label: string; go: () => void };
  /** Segundo botón, el primero en el foco: «Otra partida» con los mismos jugadores. */
  again?: { label: string; go: () => void };
  /**
   * El foco, en volver y no en «Otra partida» (la aventura: repetirla es empezar ocho capítulos y otro
   * guardado). El primer segundo no hace caso al OK, para que uno de más no se lleve el final sin leerlo.
   */
  calma?: boolean;
  /** Lo que dice la voz en lugar de leer el diploma (el narrador, cuando se relata la partida). */
  voice?: string;
  /** Reconocimientos (La sobremesa): un título por juego y quién se lo lleva. */
  honors?: { title: string; who: string; identity: number }[];
}

/** Los reconocimientos, en tarjetas de dos o tres por fila. */
function honorsBox(list: DiplomaOpts['honors']): HTMLElement | null {
  if (!list?.length) return null;
  const cols = list.length <= 3 ? list.length : list.length === 4 ? 2 : 3;
  return h(
    'div',
    { class: 'dp-honors', style: `grid-template-columns:repeat(${cols}, minmax(0, 1fr))` },
    ...list.map((x) =>
      h(
        'div',
        { class: 'dp-honor' },
        h('div', { class: 'dp-title' }, x.title),
        h('div', { class: 'dp-who' }, x.identity >= 0 ? h('span', { html: tokenSvg(x.identity, 44) }) : null, h('span', {}, x.who)),
      ),
    ),
  );
}

export function showDiploma(app: App, cfg: TableConfig, game: GameId, d0: Diploma, opts: DiplomaOpts = {}): void {
  const d = { ...d0, winner: names(d0.winner) };
  const date = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const go = opts.next?.go ?? (() => app.goHome());
  const desde = performance.now();
  const pulsa = (f: () => void) => () => void (opts.calma && performance.now() - desde < 1000 ? 0 : f());
  const enVolver = !opts.again || !!opts.calma;
  const back = h('button', { class: enVolver ? 'btn big' : 'btn sec', type: 'button', 'data-autofocus': enVolver, onclick: pulsa(go) }, opts.next?.label ?? 'Volver a la mesa');
  const again = opts.again ? h('button', { class: enVolver ? 'btn sec' : 'btn big', type: 'button', 'data-autofocus': !enVolver, onclick: pulsa(opts.again.go) }, opts.again.label) : null;
  const ok = again ? h('div', { class: 'diploma-btns' }, back, again) : back;
  const forfeits = d.forfeits?.length
    ? h(
        'div',
        { class: 'paper', style: 'padding:14px 30px;font-size:36px;background:#fff8e4' },
        h('b', {}, 'Prendas de sobremesa: '),
        d.forfeits.map((f) => `${f.name}: ${f.task}`).join(' · '),
      )
    : null;
  const box = h(
    'div',
    { class: `diploma paper${opts.honors?.length ? ' with-honors' : ''}` },
    h('div', { style: 'font-family:var(--serif);font-size:44px;letter-spacing:4px' }, opts.title ?? `DIPLOMA · ${GAME_NAMES[game].toUpperCase()}`),
    d.identity >= 0 ? h('span', { html: tokenSvg(d.identity, 112) }) : null,
    h('div', { class: 'big' }, d.winner),
    d.motto ? h('div', { style: 'font-family:var(--serif);font-size:52px;font-style:italic' }, d.motto) : null,
    h('div', { class: 'facts' }, ...d.facts.slice(0, 3).map((f) => h('div', {}, f))),
    honorsBox(opts.honors),
    forfeits,
    h('div', { style: 'font-size:36px;color:#5a4a3c;margin-top:auto' }, `La Mesa Camilla · ${date}`),
    ok,
  );
  const scr: Screen = {
    el: h('div', { class: 'screen', style: 'background:#3B2A20' }, box),
    back: go,
  };
  app.show(scr);
  play('paper');
  speak(opts.voice ?? `${d.winner}. ${d.motto ?? ''}${opts.honors?.length ? `. ${opts.honors.map((x) => `${x.title}: ${x.who}`).join('. ')}` : ''}`);
  void cfg;
}
