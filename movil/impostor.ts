/**
 * El Impostor en el móvil: la palabra secreta (o «Eres el impostor» con la categoría), tapada
 * hasta que se toca, el botón para dar la pista por hecha, la votación secreta y, si pillan al
 * impostor, sus seis palabras para adivinar.
 */
import type { ImpostorPhoneView } from '../src/remote/protocol';
import { sendRetry, type GameCtx } from './ctx';

let shown = false;
let shownKey = '';
let pick: number | null = null;
let sending = false;

export function renderImpostor(g: ImpostorPhoneView, c: GameCtx): void {
  const { el } = c;
  // Cada ronda la palabra vuelve a estar tapada.
  const roundKey = `${g.round}`;
  if (shownKey !== roundKey) {
    shown = false;
    pick = null;
    shownKey = roundKey;
  }
  if (g.phase !== 'vote' && g.phase !== 'guess') pick = null;
  const can = !c.paused && !sending && !g.busy;
  const end = g.phase === 'reveal' || g.phase === 'over';

  // La carta secreta: se toca para verla y otra vez para taparla.
  const secret = el(
    'button',
    { type: 'button', class: `im-secret${shown ? ' open' : ''}${shown && g.impostor ? ' imp' : ''}` },
    ...(shown
      ? g.impostor && !end
        ? [el('span', { class: 'im-s-top' }, 'Eres el'), el('strong', {}, 'IMPOSTOR'), el('span', { class: 'im-s-cat' }, `Categoría: ${g.cat}`)]
        : [el('span', { class: 'im-s-top' }, `Categoría: ${g.cat}`), el('strong', {}, g.word ?? ''), el('span', { class: 'im-s-cat' }, 'Toca para tapar')]
      : [el('span', { class: 'im-s-top' }, `Ronda ${g.round} de ${g.rounds}`), el('strong', {}, 'Toca para ver'), el('span', { class: 'im-s-cat' }, 'Que no lo vea nadie')]),
  );
  secret.addEventListener('click', () => {
    c.buzz(15);
    shown = !shown;
    c.rerender();
  });

  let title = '';
  let sub = g.last;
  const parts: HTMLElement[] = [];
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase === 'see') {
    title = g.seen ? 'Esperando a los demás' : 'Mira tu palabra';
    sub = g.seen ? 'Cuando todos la hayan visto, empiezan las pistas.' : 'Tócala, apréndetela y tápala.';
  } else if (g.phase === 'clues') {
    title = g.mySpeak ? '¡Te toca! Di tu pista en voz alta' : `Pista de ${g.speakerName}`;
    sub = g.mySpeak ? 'Una palabra o una frase corta. Cuando la digas, pulsa abajo.' : 'Escucha bien.';
  } else if (g.phase === 'vote') {
    title = g.myVote !== null ? 'Voto enviado' : '¿Quién es el impostor?';
    sub = g.myVote !== null ? 'Esperando a los demás. Puedes cambiarlo hasta que voten todos.' : 'Tu voto es secreto.';
  } else if (g.phase === 'guess') {
    title = g.impostor ? '¡Te han pillado! Adivina la palabra' : `${g.impostorName} era el impostor`;
    sub = g.impostor ? `Categoría: ${g.cat}. Si aciertas, te llevas 2 puntos.` : 'Ahora intenta adivinar la palabra.';
  } else if (end && g.result) {
    const r = g.result;
    title = g.phase === 'over' ? g.final : r.caught ? `Pillado: era ${g.impostorName}` : `Se libra ${g.impostorName}`;
    sub = `La palabra era «${g.word}».${r.gained ? ` Ganas ${r.gained} punto${r.gained === 1 ? '' : 's'}.` : ''}`;
  }
  parts.push(el('div', { class: `dom-status${(g.mySpeak || (g.phase === 'vote' && g.myVote === null) || (g.phase === 'guess' && g.impostor) || (g.phase === 'see' && !g.seen)) && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null));

  if (g.phase === 'vote') {
    const list = el(
      'div',
      { class: 'im-votes' },
      ...g.players
        .filter((p) => !p.me)
        .map((p) => {
          const chosen = (pick ?? g.myVote) === p.seat;
          const b = el('button', { type: 'button', class: `im-vote${chosen ? ' on' : ''}`, style: `--c:${p.color}`, disabled: !can }, el('i'), p.name);
          b.addEventListener('click', () => {
            c.buzz(15);
            pick = p.seat;
            c.rerender();
          });
          return b;
        }),
    );
    parts.push(list);
    const target = pick ?? null;
    // Tras votar, el botón dice a quién (antes volvía a «Elige a alguien» y no quedaba claro si el voto había salido).
    const voteLabel = (gv: typeof g, t: number | null): string =>
      gv.myVote !== null && (t === null || t === gv.myVote) ? `Has votado a ${gv.players[gv.myVote].name}` : t === null ? 'Elige a alguien' : `Votar a ${gv.players[t].name}`;
    const send = el('button', { type: 'button', class: 'btn claim gold im-act', disabled: !can || target === null || target === g.myVote }, voteLabel(g, target));
    send.addEventListener('click', () => {
      if (target !== null) void act(c, { t: 'vote', key: g.key, target });
    });
    parts.push(send);
  } else if (g.phase === 'guess' && g.impostor) {
    parts.push(
      el(
        'div',
        { class: 'im-votes' },
        ...g.options.map((o) => {
          const b = el('button', { type: 'button', class: `im-vote word${pick === o.word ? ' on' : ''}`, disabled: !can }, o.name);
          b.addEventListener('click', () => {
            c.buzz(15);
            pick = o.word;
            c.rerender();
          });
          return b;
        }),
      ),
    );
    const chosen = g.options.find((o) => o.word === pick);
    const b = el('button', { type: 'button', class: 'btn claim gold im-act', disabled: !can || !chosen }, chosen ? `Es «${chosen.name}»` : 'Elige una palabra');
    b.addEventListener('click', () => {
      if (chosen) void act(c, { t: 'guess', key: g.key, word: chosen.word });
    });
    parts.push(b);
  } else if (end) {
    parts.push(el('div', { class: 'im-secret open' }, el('span', { class: 'im-s-top' }, 'La palabra era'), el('strong', {}, g.word ?? ''), el('span', { class: 'im-s-cat' }, `El impostor: ${g.impostorName}`)));
    if (g.phase === 'reveal') {
      const b = el('button', { type: 'button', class: 'btn sec im-act', disabled: !can }, 'Siguiente ronda');
      b.addEventListener('click', () => void act(c, { t: 'next', key: g.key }));
      parts.push(b);
    }
  } else {
    parts.push(secret);
    if (g.phase === 'see' && !g.seen) {
      const b = el('button', { type: 'button', class: 'btn claim gold im-act', disabled: !can || !shown }, shown ? 'Ya lo he visto' : 'Primero mírala');
      b.addEventListener('click', () => {
        shown = false;
        void act(c, { t: 'seen', key: g.key });
      });
      parts.push(b);
    } else if (g.mySpeak) {
      const b = el('button', { type: 'button', class: 'btn claim gold im-act', disabled: !can }, 'Ya he dicho mi pista');
      b.addEventListener('click', () => void act(c, { t: 'clue', key: g.key }));
      parts.push(b);
    }
  }
  parts.push(el('div', { class: 'dom-people' }, ...g.players.map((p) => el('span', { class: `dom-p${p.speaking ? ' is-turn' : ''}`, style: `--c:${p.color}` }, el('i'), `${p.me ? 'Tú' : p.name} · ${p.score}`))));
  const me = g.players.find((p) => p.me);
  c.screen(c.header(c.seat, me ? el('div', { class: 'bar-right' }, el('div', { class: 'pts' }, `${me.score} ${me.score === 1 ? 'punto' : 'puntos'}`)) : undefined), ...parts);
  document.getElementById('app')!.className = 'oca impostor';
}

async function act(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<void> {
  if (sending) return;
  sending = true;
  c.buzz(30);
  c.rerender();
  try {
    const r = await sendRetry(c, cmd);
    if (!r.ok && r.msg) c.toast(r.msg, 'bad');
  } finally {
    sending = false;
    pick = null;
    c.rerender();
  }
}
