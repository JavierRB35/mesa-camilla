/**
 * El Mentiroso en el móvil: el cubilete privado. Quien recibe elige «¡Mentiroso!», «Mirar y
 * aceptar» o «Pasar a ciegas»; quien ha mirado ve sus dados, los saca, guarda o tira, y anuncia
 * con dos o tres toques (familia, valor y apoyo). La tele enseña el anuncio para que la mesa
 * compruebe que es lo dicho en voz alta, y se confirma desde aquí.
 */
import type { MentirosoPhoneView } from '../src/remote/protocol';
import { beats, claimText, FACES, name1, nameN, type Claim, type Kind } from '../src/games/mentiroso/rules';
import { pokerDie } from '../src/games/mentiroso/art';
import { sendRetry, type GameCtx } from './ctx';

const FAMILIES = ['Pareja', 'Doble pareja', 'Trío', 'Full', 'Póquer', 'Repóquer'];
const NEEDS_B = [false, true, true, true, true, false];

let sel = new Set<number>();
let selKey = '';
let picker: { blind: boolean; fam?: number; a?: number; b?: number } | null = null;
let sending = false;

/** La jugada que forman la familia y los valores elegidos (null si no encaja). */
function build(fam: number, a: number, b?: number): Claim | null {
  switch (fam) {
    case 0:
      return { kind: 0, a };
    case 5:
      return { kind: 6, a };
    case 1:
      return b === undefined || a === b ? null : { kind: 1, a: Math.max(a, b), b: Math.min(a, b) };
    case 2:
      return b === undefined || a === b ? null : { kind: 2, a, b };
    case 3:
      return b === undefined || a === b ? null : { kind: (a > b ? 4 : 3) as Kind, a, b };
    case 4:
      return b === undefined || a === b ? null : { kind: 5, a, b };
  }
  return null;
}

/** ¿Hay algún anuncio que supere al anterior empezando por aquí? */
function reachable(prev: Claim | null, fam: number, a?: number): boolean {
  const as = a === undefined ? [0, 1, 2, 3, 4, 5] : [a];
  for (const x of as) {
    if (!NEEDS_B[fam]) {
      const c = build(fam, x);
      if (c && beats(c, prev)) return true;
    } else for (let y = 0; y < 6; y++) {
      const c = build(fam, x, y);
      if (c && beats(c, prev)) return true;
    }
  }
  return false;
}

function stepTitle(fam: number, second: boolean): string {
  if (!second) return fam === 1 ? '¿Qué pareja?' : fam === 3 ? '¿Tres de qué?' : '¿De qué valor?';
  return fam === 1 ? '¿Y la otra pareja?' : fam === 3 ? '¿Y dos de qué?' : '¿Qué apoyo?';
}

export function renderMentiroso(g: MentirosoPhoneView, c: GameCtx): void {
  const { el } = c;
  if (selKey !== g.key) sel = new Set([...sel].filter((i) => g.myTurn && g.phase === 'accepted' && !g.locked && i < 5));
  if (!g.myTurn || !(g.phase === 'accepted' || g.phase === 'receive') || g.proposal) picker = null;
  selKey = g.key;
  const can = g.myTurn && !c.paused && !sending;
  const prev = g.claim as Claim | null;
  const me = g.players.find((p) => p.me);

  // ---- Cabecera de estado ----
  let title: string;
  let sub = g.last;
  if (c.paused) {
    title = 'Mesa en pausa';
    sub = 'Esperad a que la tele siga.';
  } else if (g.phase === 'over') {
    title = 'Fin de la partida';
    sub = g.result;
  } else if (g.phase === 'reveal' && g.reveal) {
    title = g.reveal.mine ? '¡Letra para ti!' : 'Se ha destapado';
    sub = '';
  } else if (!g.myTurn) title = `Le toca a ${g.turnName}`;
  else if (g.proposal) title = '¿Es lo que has dicho?';
  else if (g.phase === 'open') title = 'Abres tú';
  else if (g.phase === 'receive') title = g.blind ? 'Pasas a ciegas' : 'Te pasan el cubilete';
  else title = '¡Te toca!';
  const status = el('div', { class: `dom-status${g.myTurn && !c.paused ? ' mine' : ''}` }, el('strong', {}, title), sub ? el('span', {}, sub) : null);

  // ---- Anuncio ----
  let claim: HTMLElement;
  if (g.proposal) claim = el('div', { class: 'ment-said pending' }, el('small', {}, 'En la tele pone'), el('strong', {}, g.proposal.text));
  else if (g.reveal) claim = el('div', { class: 'ment-said' }, el('small', {}, g.reveal.said), el('strong', {}, g.reveal.outcome), el('small', {}, g.reveal.found));
  else if (g.claim) claim = el('div', { class: 'ment-said' }, el('small', {}, `${g.claimerName} dijo`), el('strong', {}, g.claimText));
  else claim = el('div', { class: 'ment-said' }, el('small', {}, 'Ronda nueva'), el('strong', {}, g.myTurn ? 'Abres tú: anuncia lo que quieras' : `Abre ${g.turnName}`));

  const parts: (HTMLElement | null)[] = [status, claim];

  if (picker && can) parts.push(...pickerUi(g, c, prev));
  else {
    // ---- Dados: dos zonas, «en el cubilete» (solo tú) y «a la vista» (toda la mesa) ----
    const touch = can && g.phase === 'accepted' && !g.locked;
    parts.push(tray(g, c, touch));
    parts.push(actions(g, c, touch));
  }

  parts.push(el('div', { class: 'dom-people' }, ...g.players.map((p) => el('span', { class: `dom-p${p.turn ? ' is-turn' : ''}`, style: `--c:${p.color}` }, el('i'), p.me ? 'Tú' : p.name, el('b', { class: 'ment-letters' }, p.letters || '—')))));
  c.screen(c.header(c.seat, me ? el('div', { class: 'bar-right' }, el('div', { class: 'pts ment-word' }, me.letters || '—')) : undefined), ...parts);
  document.getElementById('app')!.className = 'ment';
}

type Die = { face: number | null; visible: boolean; rolled: boolean };

/**
 * Los dados en dos bandejas: arriba los que siguen en el cubilete (solo los ve quien ha mirado),
 * abajo los que están a la vista de toda la mesa. Así se ve de un golpe qué se queda dentro y
 * qué se deja fuera, sin leer etiquetas diminutas debajo de cada dado. El tamaño lo calcula el
 * CSS con la caja que queda libre (--cols, --rows).
 */
function tray(g: MentirosoPhoneView, c: GameCtx, touch: boolean): HTMLElement {
  const { el } = c;
  const dice: Die[] = g.reveal ? g.reveal.faces.map((f) => ({ face: f, visible: true, rolled: false })) : g.dice;
  const looked = dice.some((d) => !d.visible && d.face !== null);
  const die = (d: Die, i: number) => {
    const on = sel.has(i);
    const b = el(
      'button',
      {
        type: 'button',
        class: `ment-d${on ? ' sel' : ''}${d.rolled ? ' spent' : ''}${d.face === null ? ' blind' : ''}`,
        disabled: !touch,
        'aria-pressed': touch ? (on ? 'true' : 'false') : null,
        'aria-label': `Dado ${i + 1}${d.face !== null ? `, ${name1(d.face)}` : ', tapado'}, ${d.visible ? 'a la vista' : 'en el cubilete'}${d.rolled ? ', ya tirado' : ''}${on ? ', elegido' : ''}`,
      },
      el('span', { class: 'ment-face', html: pokerDie(d.face, { big: true }) }),
      on ? el('i', { class: 'ment-tick', 'aria-hidden': 'true' }, '✓') : null,
      d.rolled && !on ? el('i', { class: 'ment-rolled', 'aria-hidden': 'true' }, '↻') : null,
    );
    b.addEventListener('click', () => {
      c.buzz(15);
      if (sel.has(i)) sel.delete(i);
      else sel.add(i);
      c.rerender();
    });
    return b;
  };
  const ids = dice.map((_, i) => i);
  const zones: { cls: string; title: string; note: string; ids: number[]; empty: string }[] = g.reveal
    ? [{ cls: 'shown', title: 'Lo que había', note: 'toda la jugada', ids, empty: '' }]
    : [
        { cls: 'cup', title: 'En el cubilete', note: looked ? 'solo los ves tú' : 'tapados', ids: ids.filter((i) => !dice[i].visible), empty: 'No queda ninguno dentro' },
        { cls: 'shown', title: 'A la vista', note: 'los ve toda la mesa', ids: ids.filter((i) => dice[i].visible), empty: 'Ninguno fuera todavía' },
      ];
  // Vertical: hasta 3 por fila. Tumbado: todos en una fila (lo decide el CSS con --cols-h).
  const used = zones.filter((z) => z.ids.length);
  const colsV = Math.min(3, Math.max(...used.map((z) => z.ids.length)));
  const rowsV = used.reduce((a, z) => a + Math.ceil(z.ids.length / 3), 0);
  const colsH = Math.max(...used.map((z) => z.ids.length));
  const wrap = el('div', { class: `ment-tray${touch ? ' touch' : ''}${zones.length === 1 ? ' solo' : ''}`, style: `--cols:${colsV};--rows:${rowsV};--cols-h:${colsH};--rows-h:${used.length};--zones:${zones.length};--used:${used.length}` });
  for (const z of zones)
    wrap.append(
      el(
        'section',
        { class: `ment-zone ${z.cls}${z.ids.length ? '' : ' empty'}`, 'aria-label': `${z.title}: ${z.note}` },
        el('header', {}, el('strong', {}, z.title), el('span', {}, z.ids.length ? z.note : z.empty)),
        z.ids.length ? el('div', { class: 'ment-row' }, ...z.ids.map((i) => die(dice[i], i))) : null,
      ),
    );
  return wrap;
}

function actions(g: MentirosoPhoneView, c: GameCtx, touch: boolean): HTMLElement {
  const { el } = c;
  const act = el('div', { class: 'dom-act ment-act' });
  const can = g.myTurn && !c.paused && !sending;
  const btn = (label: string, cls: string, cmd: Record<string, unknown> & { t: string }, enabled = true) => {
    const b = el('button', { type: 'button', class: `btn ${cls}`, disabled: !can || !enabled }, label);
    b.addEventListener('click', () => void send(c, { ...cmd, key: g.key }));
    act.append(b);
    return b;
  };
  if (g.phase === 'reveal') {
    if (g.opensNext) btn('Empezar otra ronda', 'claim gold wide', { t: 'next' }).disabled = c.paused || sending;
    else act.append(el('p', { class: 'dom-hint' }, 'La tele dirá cuándo empieza la siguiente.'));
    return act;
  }
  if (!g.myTurn || g.phase === 'over') {
    act.append(el('p', { class: 'dom-hint' }, g.phase === 'over' ? '' : 'Mira la mesa y escucha bien lo que dicen.'));
    return act;
  }
  if (g.proposal) {
    btn(g.proposal.max ? 'Confirmar y destapar' : 'Confirmar y pasar', 'claim gold wide', { t: 'confirm' });
    btn('Corregir', 'plainbtn', { t: 'correct' });
    return act;
  }
  if (g.phase === 'open') {
    btn('Tirar los cinco dentro', 'claim gold wide', { t: 'rollAll' });
    return act;
  }
  if (g.phase === 'receive') {
    if (g.blind) {
      openPickerBtn(act, c, g, true, 'Anunciar otra vez (a ciegas)');
      return act;
    }
    btn('¡Mentiroso!', 'claim liar', { t: 'challenge' });
    btn('Mirar y aceptar', 'claim gold', { t: 'look' });
    openPickerBtn(act, c, g, true, 'Pasar a ciegas');
    return act;
  }
  // Aceptado: tocar dados y anunciar.
  const ids = [...sel];
  const dice = g.dice;
  const hidden = dice.filter((d) => !d.visible).length;
  const n = ids.length;
  const allHidden = n > 0 && ids.every((i) => !dice[i].visible);
  const allShown = n > 0 && ids.every((i) => dice[i].visible && !dice[i].rolled);
  const fresh = n > 0 && ids.every((i) => !dice[i].rolled);
  const hiddenAfterOut = dice.filter((d, i) => (sel.has(i) ? false : !d.visible)).length;
  if (touch && n) {
    // Con dados elegidos solo se ofrece lo que se puede hacer con ellos, con el verbo claro.
    const opts: [string, string, boolean][] = [
      ['expose', `Sacar ${n} a la vista`, allHidden && hidden - n >= 1],
      ['hide', `Meter ${n} en el cubilete`, allShown],
      ['rollIn', `Tirar ${n} dentro`, fresh],
      ['rollOut', `Tirar ${n} a la vista`, fresh && hiddenAfterOut >= 1],
    ];
    const ok = opts.filter((o) => o[2]);
    for (const [t, label] of ok) {
      const b = btn(label, 'sec small', { t, ids });
      b.addEventListener('click', () => {
        sel = new Set();
      });
    }
    if (!ok.length) act.append(el('p', { class: 'dom-hint' }, n > 1 && !allHidden && !allShown ? 'Elige dados de una sola bandeja.' : 'Con esos dados no se puede hacer nada más.'));
    const clear = el('button', { type: 'button', class: 'btn plainbtn small' }, 'Quitar selección');
    clear.addEventListener('click', () => {
      c.buzz(10);
      sel = new Set();
      c.rerender();
    });
    act.append(clear);
    return act;
  } else if (touch) act.append(el('p', { class: 'dom-hint' }, dice.some((d) => d.rolled) ? 'Toca los dados que quieras mover o tirar (↻ ya tirado).' : 'Toca los dados que quieras mover o tirar.'));
  if (touch && g.canRollAll) btn('Tirar los cinco dentro', 'sec', { t: 'rollAll' });
  openPickerBtn(act, c, g, false, 'Anunciar jugada');
  return act;
}

function openPickerBtn(act: HTMLElement, c: GameCtx, g: MentirosoPhoneView, blind: boolean, label: string): void {
  const b = c.el('button', { type: 'button', class: `btn ${blind ? 'sec' : 'claim gold'} wide`, disabled: c.paused || sending || !g.myTurn }, label);
  b.addEventListener('click', () => {
    c.buzz();
    picker = { blind };
    c.rerender();
  });
  act.append(b);
}

function pickerUi(g: MentirosoPhoneView, c: GameCtx, prev: Claim | null): HTMLElement[] {
  const { el } = c;
  const p = picker!;
  const crumbs: string[] = [];
  if (p.fam !== undefined) crumbs.push(FAMILIES[p.fam]);
  if (p.a !== undefined) crumbs.push(p.fam === 1 || p.fam === 0 ? nameN(p.a) : p.fam === 3 ? `tres ${nameN(p.a)}` : nameN(p.a));
  const head = el('div', { class: 'ment-pick-head' }, el('strong', {}, p.fam === undefined ? '¿Qué anuncias?' : p.a === undefined ? stepTitle(p.fam, false) : p.b === undefined && NEEDS_B[p.fam] ? stepTitle(p.fam, true) : '¿Así?'), crumbs.length ? el('span', {}, crumbs.join(' · ')) : null);
  const grid = el('div', { class: 'ment-pick' });
  const back = el('button', { type: 'button', class: 'btn sec' }, p.fam === undefined ? 'Volver' : 'Atrás');
  back.addEventListener('click', () => {
    if (p.b !== undefined) p.b = undefined;
    else if (p.a !== undefined) p.a = undefined;
    else if (p.fam !== undefined) p.fam = undefined;
    else picker = null;
    c.rerender();
  });
  const done = p.fam !== undefined && p.a !== undefined && (!NEEDS_B[p.fam] || p.b !== undefined);
  if (done) {
    const claim = build(p.fam!, p.a!, p.b)!;
    grid.className = 'ment-pick done';
    grid.append(el('div', { class: 'ment-preview' }, el('small', {}, p.blind ? 'Pasas sin mirar diciendo' : 'Vas a anunciar'), el('strong', {}, claimText(claim))));
    const show = el('button', { type: 'button', class: 'btn claim gold wide' }, 'Enseñar en la tele');
    show.addEventListener('click', () => void send(c, { t: 'propose', key: g.key, claim, blind: p.blind }));
    return [head, grid, el('div', { class: 'dom-act ment-act' }, back, show)];
  }
  if (p.fam === undefined) {
    FAMILIES.forEach((f, i) => {
      const b = el('button', { type: 'button', class: 'ment-opt fam', disabled: !reachable(prev, i) }, f);
      b.addEventListener('click', () => {
        c.buzz(15);
        p.fam = i;
        c.rerender();
      });
      grid.append(b);
    });
  } else {
    const second = p.a !== undefined;
    for (let f = 0; f < 6; f++) {
      const ok = second ? f !== p.a && !!build(p.fam, p.a!, f) && beats(build(p.fam, p.a!, f)!, prev) : reachable(prev, p.fam, f);
      const b = el('button', { type: 'button', class: 'ment-opt', disabled: !ok, 'aria-label': name1(f) }, el('span', { class: 'ment-face', html: pokerDie(f, { big: true }) }), el('em', {}, name1(f)));
      b.addEventListener('click', () => {
        c.buzz(15);
        if (second) p.b = f;
        else p.a = f;
        c.rerender();
      });
      grid.append(b);
    }
  }
  return [head, grid, el('div', { class: 'dom-act ment-act' }, back)];
}

async function send(c: GameCtx, cmd: Record<string, unknown> & { t: string }): Promise<void> {
  if (sending) return;
  sending = true;
  c.buzz(cmd.t === 'challenge' ? 60 : 25);
  c.rerender();
  try {
    const r = await sendRetry(c, cmd);
    if (!r.ok && r.msg) c.toast(r.msg, 'bad');
    else if (cmd.t === 'propose') picker = null;
  } finally {
    sending = false;
    c.rerender();
  }
}
