/**
 * Revisa las preguntas de La tarta del saber.
 *
 *   node scripts/preguntas.mjs                      revisa las que ya están y las cuenta
 *   node scripts/preguntas.mjs entrega.txt          revisa una tanda nueva contra las que ya están
 *   node scripts/preguntas.mjs entrega.txt --guardar creativo-2
 *                                                   guarda las que pasan, con ids nuevas y sin repetidas
 *
 * Mira el formato, no los hechos: que la respuesta sea verdad hay que comprobarlo en su fuente.
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { NIVELES, TEMAS, fallos, leer, parejas } from './preguntas-reglas.mjs';

const DIR = join(import.meta.dirname, '../src/games/tarta/preguntas');
const banco = readdirSync(DIR).filter((f) => f.endsWith('.json')).sort().flatMap((f) => JSON.parse(readFileSync(join(DIR, f), 'utf8')));
const [entrega, opcion, nombre] = process.argv.slice(2);

function cuenta(l) {
  console.log(`\n${'tema'.padEnd(14)}fácil  difícil  total`);
  for (const t of Object.keys(TEMAS)) {
    const [f, d] = NIVELES.map((n) => l.filter((p) => p.tema === t && p.nivel === n).length);
    console.log(`${t.padEnd(14)}${String(f).padStart(5)}${String(d).padStart(9)}${String(f + d).padStart(7)}`);
  }
  console.log(`${'todas'.padEnd(14)}${String(l.length).padStart(21)}`);
}
const enseña = (x) => console.log(`  ${x.tipo.toUpperCase()}: [${x.a.id}] ${x.a.pregunta} (${x.a.correcta})\n     ~ [${x.b.id}] ${x.b.pregunta} (${x.b.correcta})`);

if (!entrega) {
  const malas = banco.map((p) => [p, fallos(p)]).filter(([, f]) => f.length);
  for (const [p, f] of malas) console.log(`  ${p.id}: ${f.join('; ')}`);
  const pares = parejas(banco);
  pares.forEach(enseña);
  cuenta(banco);
  const iguales = pares.filter((x) => x.tipo === 'igual').length;
  console.log(`\n${malas.length} con fallos, ${iguales} repetidas y ${pares.length - iguales} parejas parecidas para mirar a ojo.`);
  process.exit(malas.length || iguales ? 1 : 0);
}

const { lista, rotas } = leer(readFileSync(entrega, 'utf8'));
console.log(`${lista.length} preguntas leídas${rotas.length ? ` y ${rotas.length} que no se entienden:` : '.'}`);
rotas.forEach((r) => console.log(`  ${r}`));
// Ids propias de la tanda: las del creativo pueden chocar con las que ya hay.
const nuevas = lista.map((p, i) => ({ ...p, id: `nueva-${i + 1}` }));
const fuera = new Set();
for (const p of nuevas) { const f = fallos(p); if (f.length) { fuera.add(p.id); console.log(`  [${p.id}] ${p.pregunta}: ${f.join('; ')}`); } }
const pares = parejas([...banco, ...nuevas], new Set(nuevas.map((p) => p.id)));
pares.forEach((x) => { enseña(x); if (x.tipo === 'igual') fuera.add(x.b.id); });
const buenas = nuevas.filter((p) => !fuera.has(p.id));
console.log(`\nPasan ${buenas.length} de ${nuevas.length}. Quedarían:`);
cuenta([...banco, ...buenas]);
if (opcion === '--guardar') {
  if (!/^[a-z0-9-]+$/.test(nombre ?? '')) throw new Error('Falta el nombre del fichero, en minúsculas y con guiones');
  const destino = join(DIR, `${nombre}.json`);
  if (existsSync(destino)) throw new Error(`Ya existe ${destino}`);
  const n = {};
  const listas = buenas.map((p) => { const k = `${TEMAS[p.tema]}-${p.nivel[0]}`; n[k] = (n[k] ?? 0) + 1; return { ...p, id: `${nombre}-${k}-${String(n[k]).padStart(3, '0')}` }; });
  writeFileSync(destino, `[\n${listas.map((p) => JSON.stringify(p)).join(',\n')}\n]\n`);
  console.log(`\nGuardadas en ${destino}. Falta comprobar cada respuesta en su fuente.`);
}
