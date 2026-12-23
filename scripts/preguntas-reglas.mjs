/**
 * Lo que se le exige a cada pregunta de La tarta del saber y cómo se buscan las repetidas. Lo usan
 * `scripts/preguntas.mjs` (al recibir una tanda) y `tests/tarta.test.ts` (en cada cambio).
 */
export const TEMAS = { geografia: 'geo', historia: 'his', ciencia: 'cie', letras: 'let', espectaculos: 'esp', costumbres: 'cos' };
export const NIVELES = ['facil', 'dificil'];
const MAX = { pregunta: 110, respuesta: 30, curiosidad: 120 };

const plano = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const VACIAS = new Set(('de la el los las un una unos unas en que y a al del se por con para como su sus es son fue era cual quien donde cuantos cuantas esta estan tiene '
  + 'llama llaman llamaba hay espana espanol espanola famoso famosa mundo pais ciudad entre o lo nombre encuentra localidad comunidad autonoma provincia andaluza').split(' '));
/** Palabras con peso, recortadas a la raíz para que «capital» y «capitales» cuenten igual. */
export const palabras = (s) => new Set(plano(s).match(/[a-z0-9]+/g)?.filter((w) => w.length > 1 && !VACIAS.has(w)).map((w) => w.slice(0, 6)) ?? []);
const sinArticulo = (s) => plano(s).replace(/^(el|la|los|las|un|una|en|de|del|con|al|a) /, '').trim();

/** Fallos de una pregunta suelta; vacío si vale. */
export function fallos(p) {
  const f = [];
  if (!(p.tema in TEMAS)) f.push(`tema desconocido: ${p.tema}`);
  if (!NIVELES.includes(p.nivel)) f.push(`nivel desconocido: ${p.nivel}`);
  if (!p.pregunta || !p.correcta || !p.curiosidad || !Array.isArray(p.falsas) || p.falsas.length !== 3 || p.falsas.some((x) => !x)) return [...f, 'le falta algún campo'];
  if (p.pregunta.length > MAX.pregunta) f.push(`pregunta de ${p.pregunta.length} letras (máximo ${MAX.pregunta})`);
  if (p.curiosidad.length > MAX.curiosidad) f.push(`curiosidad de ${p.curiosidad.length} letras (máximo ${MAX.curiosidad})`);
  const r = [p.correcta, ...p.falsas];
  for (const x of r) if (x.length > MAX.respuesta) f.push(`respuesta de ${x.length} letras (máximo ${MAX.respuesta}): ${x}`);
  if (new Set(r.map(plano)).size < 4) f.push('dos respuestas iguales');
  if (!/[¿¡].*[?!]$/.test(p.pregunta)) f.push('no termina como una pregunta');
  if (r.some((x) => /^(ningun[oa]s?|tod[oa]s)( (de )?las anteriores| de ellas)?$|^ningun[oa]?,/.test(plano(x)))) f.push('respuesta del tipo «ninguna» o «todas»');
  if (/\bno (es|era|fue|son|esta|tiene)\b/.test(plano(p.pregunta))) f.push('pregunta en negativo');
  const buena = sinArticulo(p.correcta);
  if (buena.length > 3 && new RegExp(`\\b${buena.replace(/[^a-z0-9 ]/g, '.')}\\b`).test(plano(p.pregunta))) f.push('la respuesta está en la pregunta');
  if (/\b(actual|actualmente|ultimo campeon|hoy en dia|este ano|vigente)\b/.test(plano(p.pregunta))) f.push('puede caducar');
  if (!/^https:\/\/\S+$/.test(p.fuente ?? '')) f.push('sin fuente');
  if (/\\|&#|\s{2}|^\s|\s$/.test([p.pregunta, ...r, p.curiosidad].join('|'))) f.push('restos de formato en el texto');
  return f;
}

// Cada pregunta se compara con todas las demás: sus palabras se sacan una sola vez.
const HECHAS = new WeakMap();
const raices = (p) => HECHAS.get(p) ?? HECHAS.set(p, { t: plano(p.pregunta), q: palabras(p.pregunta), r: palabras(p.correcta) }).get(p);
const comunes = (a, b) => [...a].filter((x) => b.has(x)).length;
/** «igual»: la misma pregunta. «parecida»: conviene mirarla a ojo. `null`: no se parecen. */
export function parecido(a, b) {
  const { t: ta, q: qa, r: ra } = raices(a); const { t: tb, q: qb, r: rb } = raices(b);
  if (ta === tb) return 'igual';
  if (!qa.size || !qb.size) return null;
  const n = comunes(qa, qb); const j = n / (qa.size + qb.size - n);
  const misma = ra.size > 0 && comunes(ra, rb) >= Math.min(ra.size, rb.size) && rb.size > 0;
  if (misma && j >= 0.6) return 'igual';
  // La misma vuelta del revés: la respuesta de una sale en la otra.
  const reves = ra.size > 0 && rb.size > 0 && [...ra].every((x) => qb.has(x)) && [...rb].every((x) => qa.has(x));
  return (misma && j >= 0.3) || reves ? 'parecida' : null;
}

/** Parejas repetidas o parecidas; con `solo`, únicamente las que tocan a esas ids. */
export function parejas(lista, solo) {
  const out = [];
  for (let i = 0; i < lista.length; i++) for (let k = 0; k < i; k++) {
    if (solo && !solo.has(lista[i].id) && !solo.has(lista[k].id)) continue;
    const tipo = parecido(lista[i], lista[k]);
    if (tipo) out.push({ tipo, a: lista[k], b: lista[i] });
  }
  return out;
}

/** Saca las preguntas de un texto pegado, aunque venga con escapes, enlaces de Markdown o varias listas. */
export function leer(texto) {
  const t = texto.replace(/&#x20;|&nbsp;|\u00a0/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\\\r?\n/g, '\n').replace(/\\([^"\\/bfnrtu])/g, '$1');
  const lista = []; const rotas = [];
  for (const m of t.matchAll(/\{\s*"(?:id|tema)"/g)) {
    // Hasta la llave que cierra, sin contar las que van dentro de un texto.
    let i = m.index; let hondo = 0; let texto = false;
    for (; i < t.length; i++) {
      const c = t[i];
      if (texto) { if (c === '\\') i++; else if (c === '"') texto = false; continue; }
      if (c === '"') texto = true; else if (c === '{') hondo++; else if (c === '}' && --hondo === 0) break;
    }
    const trozo = t.slice(m.index, i + 1);
    try {
      const o = JSON.parse(trozo.replace(/[\n\r\t]/g, ' '));
      const lim = (s) => String(s ?? '').replace(/\\/g, '').replace(/\s+/g, ' ').trim();
      const url = /https?:\/\/[^\s\]"]+/.exec(lim(o.fuente))?.[0] ?? '';
      const abre = (url.match(/\(/g) ?? []).length; const cierra = (url.match(/\)/g) ?? []).length;
      lista.push({ id: lim(o.id), tema: lim(o.tema), nivel: lim(o.nivel), pregunta: lim(o.pregunta), correcta: lim(o.correcta), falsas: (o.falsas ?? []).map(lim), curiosidad: lim(o.curiosidad), fuente: cierra > abre ? url.replace(/\)$/, '') : url + ')'.repeat(abre - cierra) });
    } catch { rotas.push(trozo.slice(0, 120)); }
  }
  return { lista, rotas };
}
