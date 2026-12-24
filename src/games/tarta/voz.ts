/**
 * Cómo se dicen en voz alta los textos de las preguntas. La voz es española: los romanos los
 * deletrea o los lee como letras y los títulos en inglés, tal como se escriben. En pantalla no
 * cambia nada; aquí solo se prepara lo que se manda a la voz.
 */
const ORDINAL = ['', 'primero', 'segundo', 'tercero', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo'];
const CARDINAL = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós'];
const REINAS = /^(Isabel|Urraca|Juana|Catalina|Cristina|María)$/;

export function romano(t: string): number {
  const v = [...t].map((c) => ({ I: 1, V: 5, X: 10 })[c] ?? 0);
  return v.reduce((a, x, i) => a + (x < (v[i + 1] ?? 0) ? -x : x), 0);
}

/** Lo que una voz española no sabe decir, escrito como suena. De lo más largo a lo más corto. */
const SUENA: [string, string][] = (
  [
    ['H2O', 'hache dos o'], ['CO2', 'ce o dos'], ['O2', 'o dos'], ['NaCl', 'ene a, ce ele'], ['K2', 'ka dos'], ['B12', 'be doce'], ['phi29', 'fi veintinueve'],
    ['AB', 'a be'], ['007', 'cero cero siete'], ['221B', '221 be'], ['E. T.', 'e te'], ['S. A.', 'ese a'], ['D. C.', 'de ce'], ['T.I.A.', 'tía'], ['G. K.', ''], ['J. K.', ''], ['HMS', ''],
    ['The Rolling Stones', 'los Rolin Stouns'], ['The Beatles', 'los Bítels'], ['Beatles', 'Bítels'], ['Let It Be', 'Let it bi'], ['Yesterday', 'Yésterdei'], ['Pink Floyd', 'Pink Floid'], ['Queen', 'Cuin'], ['Coldplay', 'Cóldplei'], ['Blur', 'Bler'],
    ['As Time Goes By', 'As taim gous bai'], ['My Way', 'Mai uei'], ['Moon River', 'Mun ríver'], ['Dancing Queen', 'Dáncin cuin'], ['moonwalk', 'mún uok'],
    ['Toy Story', 'Toi Stori'], ['Cars', 'Cars'], ['Up', 'Ap'], ['Soul', 'Soul'], ['Brave', 'Breiv'], ['Wall-E', 'Uoli'], ['Frozen', 'Frousen'], ['Iron Man', 'Áiron man'], ['Hulk', 'Jalk'], ['Star Wars', 'Star Uors'], ['Matrix', 'Mátrix'], ['Dune', 'Diun'],
    ['Mickey Mouse', 'Miqui Maus'], ['Jerry', 'Yerri'], ['Speedy Gonzales', 'Espidi Gonzales'], ['Stuart Little', 'Stiuart Lítel'], ['Buzz Lightyear', 'Bas Laityier'], ['Woody', 'Wudi'], ['Mr. Potato', 'Míster Poteito'], ['Knuckles', 'Nákels'], ['Crash', 'Crash'],
    ['Jurassic Park', 'Yurásic Park'], ['Master and Commander', 'Máster and Comander'], ['Blow-Up', 'Blou ap'], ['Stop motion', 'Stop moushon'], ['Motion capture', 'Moushon cápcher'], ['Cel shading', 'Sel sheidin'],
    ['Mayflower', 'Méiflauer'], ['Endeavour', 'Endévor'], ['Bounty', 'Baunti'], ['Beagle', 'Bígel'], ['Jolly Roger', 'Yoli Róyer'], ['Union Jack', 'Yunion Yak'], ['Old Glory', 'Ould Glori'],
    ['World Wide Web', 'Uorl Uaid Ueb'], ['Software', 'Sófgüer'], ['James Webb', 'Yeims Ueb'], ['Bill of Rights', 'Bil of Raits'], ['Petition of Right', 'Petishon of Rait'], ['US Open', 'Iu Es Oupen'], ['PGA Championship', 'Pe Ge A Chámpionship'], ['Baker Street', 'Béiker Strit'],
    ['MasterChef', 'Máster chef'], ['Bake Off', 'Beik of'], ['Snowboard', 'Snóubor'], ['Camellia', 'Camelia'], ['Alcáçovas', 'Alcásovas'],
  ] as [string, string][]
).sort((a, b) => b[0].length - a[0].length);
const escapa = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TODAS = new RegExp(`(?<![\\p{L}\\d])(${SUENA.map(([a]) => escapa(a)).join('|')})(?![\\p{L}\\d])`, 'gu');
const COMO = new Map(SUENA);

export function paraVoz(texto: string): string {
  return texto
    .replace(TODAS, (t) => COMO.get(t)!)
    // «siglos III y II»
    .replace(/\bsiglos ([IVX]+) y ([IVX]+)\b/g, (_, a: string, b: string) => `siglos ${CARDINAL[romano(a)]} y ${CARDINAL[romano(b)]}`)
    // «III Concilio»
    .replace(/\b([IVX]+) Concilio/g, (_, r: string) => `${ORDINAL[romano(r)].replace(/(prim|terc)ero$/, '$1er')} Concilio`)
    // «siglo XV», «en el XIX»; y los reyes: «Felipe II», «Alfonso XIII», «Isabel II».
    .replace(/([\p{L}-]+) ([IVX]+)(?![\p{L}\d])/gu, (todo, antes: string, r: string) => {
      const n = romano(r);
      if (/^(siglo|el|del)$/i.test(antes)) return `${antes} ${CARDINAL[n] ?? r}`;
      if (!/^\p{Lu}/u.test(antes)) return todo;
      const o = ORDINAL[n] ?? CARDINAL[n] ?? r;
      return `${antes} ${REINAS.test(antes) ? o.replace(/o$/, 'a') : o}`;
    })
    .replace(/\s+/g, ' ')
    .trim();
}
