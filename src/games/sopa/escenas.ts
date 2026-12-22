/** Ilustración de 600 unidades de ancho; `alto` baja los estantes sin deformar el dibujo. Los dos paneles comparten fondo y posiciones. */
export const places = ['plaza', 'cocina', 'tienda'] as const;
export type Place = typeof places[number];
const repeat = (n: number, draw: (i:number)=>string) => Array.from({length:n},(_,i)=>draw(i)).join('');

function village(alto = 600) {
  return `<rect width="600" height="${alto}" fill="#9fd9e0"/>
    <circle cx="451" cy="111" r="44" fill="#ffefae"/>
    <path d="M0 235Q146 54 310 201Q450 119 600 183V${alto}H0Z" fill="#769975"/>
    ${repeat(9,i=>`<g transform="translate(${i*72-20} ${190+(i*37)%77})">
      <path d="M0 0h80v200H0Z" fill="${['#fcdda5','#ffbd82','#ffedcd'][i%3]}"/>
      <path d="M-5 0L40 -34 86 0Z" fill="#bb5638"/>
      <path d="M14 16h14v22H14ZM48 16h14v22H48Z" fill="#355d60"/>
    </g>`)}
    <path d="M0 337Q250 283 600 340V${alto}H0Z" fill="#e6b887"/>`;
}

function plant(x:number,y:number) {
  return `<g transform="translate(${x} ${y})">
    ${repeat(5,i=>`<ellipse cy="-23" rx="8" ry="24" transform="rotate(${i*35-70})" fill="${i%2?'#357258':'#649448'}"/>`)}
    <path d="M-22 0H22L15 34H-15Z" fill="#c46238" stroke="#743524" stroke-width="3"/>
    <rect x="-26" y="-3" width="52" height="10" rx="4" fill="#f3a268"/></g>`;
}

function backdrop(place:Place, alto:number) {
  if(place==='plaza') return village(alto)+`
    ${repeat(12,i=>`<path d="M${i*50} 0h50v72a25 23 0 0 1-50 0Z" fill="${i%2?'#fff1c8':'#b63933'}" stroke="#96392c" stroke-width="2"/>`)}
    <path d="M0 69H600" stroke="#613321" stroke-width="5" opacity=".45"/>
    <path d="M0 97Q300 204 600 97" fill="none" stroke="#482d24" stroke-width="3"/>
    ${repeat(13,i=>`<path transform="translate(${i*46+6} ${100+50*Math.sin(i*Math.PI/12)}) rotate(${20-i*3})" d="M0 0h30L15 28Z" fill="${['#e79728','#267772','#b63933'][i%3]}"/>`)}`;
  if(place==='cocina') return `
    <defs><pattern id="tiles" width="60" height="60" patternUnits="userSpaceOnUse">
    <rect width="60" height="60" fill="#fff1d2" stroke="#77a7a5" stroke-width="2"/>
    <path d="M0 13L13 0H0ZM47 0H60V13ZM60 47V60H47ZM0 47V60H13Z" fill="#39878a"/></pattern></defs>
    <rect width="600" height="${alto}" fill="url(#tiles)"/>
    <rect x="139" y="12" width="322" height="385" rx="85" fill="#895238"/>
    <clipPath id="window"><rect x="150" y="23" width="300" height="374" rx="75"/></clipPath>
    <g clip-path="url(#window)"><g transform="translate(149 17) scale(.51 .75)">${village()}</g></g>
    <path d="M300 20V390M144 108H456" stroke="#895238" stroke-width="9"/>
    ${plant(77,68)}${plant(520,68)}
    <path d="M14 102H132M467 102H584" stroke="#7c4a32" stroke-width="9"/>`;
  return `<rect width="600" height="${alto}" fill="#24605a"/>
    ${repeat(20,i=>`<path d="M${i*30} 0v${alto}" stroke="#15493f" stroke-width="3"/>`)}
    <rect x="90" y="15" width="420" height="79" rx="17" fill="#153f3d" stroke="#f4bc67" stroke-width="5"/>
    <text x="300" y="68" text-anchor="middle" fill="#fff0bd" font-size="41" font-weight="bold" font-family="serif">Ultramarinos</text>
    ${[54,546].map(x=>`<path d="M${x} 0v45" stroke="#211914" stroke-width="5"/><circle cx="${x}" cy="68" r="17" fill="#ffdf81"/><path d="M${x-32} 63q32-58 64 0Z" fill="#d77e33"/>`).join('')}
    <rect x="22" y="105" width="556" height="${alto - 130}" fill="#e0b079"/>
    ${repeat(16,i=>`<rect x="${30+i*34}" y="106" width="32" height="${alto - 135}" fill="#f5d399"/>`)}`;
}

export function painting(place:Place,n:number,alto=600) {
  const pitch=(alto-156)/n;
  const wood=place==='cocina'?'#32716c':'#905030';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 ${alto}">
  ${backdrop(place, alto)}
  <path d="M14 0V${alto}M586 0V${alto}" stroke="${wood}" stroke-width="24"/>
  ${repeat(n,i=>`<g transform="translate(0 ${106+(i+1)*pitch})">
    <path d="M20 0L31 -13H569L580 0Z" fill="#ffc876"/>
    <rect x="11" width="578" height="11" rx="3" fill="${wood}" stroke="#502c20" stroke-width="2"/>
    <path d="M22 4H578" stroke="#ffedbd" opacity=".5" stroke-width="2"/>
    <path d="M25 12H575" stroke="#301f17" opacity=".22" stroke-width="5"/>
  </g>`)}
  ${repeat(6,i=>`<rect x="${i*94+20}" y="${alto - 38}" width="89" height="36" rx="5" fill="${wood}" stroke="#462b1f" stroke-width="3"/><circle cx="${i*94+65}" cy="${alto - 22}" r="6" fill="#ffcc72"/>`)}
  </svg>`;
}

export function stageScene(board: HTMLElement, place: Place, double: boolean, stacked=false, alto=600, rows?: number) {
  const n=rows ?? (double?4:6);
  board.classList.add('escenario');
  const url = 'url("data:image/svg+xml;charset=utf-8,'+encodeURIComponent(painting(place,n,alto))+'")';
  const cells=Array.from(board.children) as HTMLElement[];
  // Los bordes se tocan. Con el mando hay que conservar la columna al bajar.
  board.onkeydown = (event) => {
    const cols = double ? 2 * n : n;
    const i = cells.indexOf(event.target as HTMLElement);
    if (i < 0 || event.defaultPrevented) return;
    const step = event.key === 'ArrowUp' ? -cols : event.key === 'ArrowDown' ? cols
      : event.key === 'ArrowLeft' && i % cols > 0 ? -1
      : event.key === 'ArrowRight' && i % cols < cols - 1 ? 1 : 0;
    if (!step) return;
    // Salta las casillas ya resueltas en la misma línea; al subir o bajar, si la columna se acaba,
    // va a la libre más cercana de las filas siguientes.
    const free = (k: number) => !!cells[k] && !cells[k].matches(':disabled');
    let k = i + step;
    while (cells[k] && !free(k) && (Math.abs(step) === cols || Math.floor(k / cols) === Math.floor(i / cols))) {
      if (Math.abs(step) === 1 && (k % cols === 0 || k % cols === cols - 1)) { k = -1; break; }
      k += step;
    }
    if (!free(k) && Math.abs(step) === cols) {
      const col = i % cols;
      const rows = Math.ceil(cells.length / cols);
      const dir = step > 0 ? 1 : -1;
      k = -1;
      for (let r = Math.floor(i / cols) + dir; r >= 0 && r < rows && k < 0; r += dir) {
        let best = -1;
        for (let c = 0; c < cols; c++) if (free(r * cols + c) && (best < 0 || Math.abs(c - col) < Math.abs(best - col))) best = c;
        if (best >= 0) k = r * cols + best;
      }
    }
    if (!free(k)) return;
    event.preventDefault();
    cells[k].focus({ preventScroll: true });
  };
  for(let panel=0;panel<(double?2:1);panel++){
    const layer=document.createElement('div');
    layer.className='escena';
    layer.style.backgroundImage=url;
    if(double){
      layer.style[stacked?'height':'width']='49.5%';
      layer.style[stacked?'top':'left']=panel?'50.5%':'0';
    }
    board.append(layer);
    for(let row=0;row<n;row++) for(let col=0;col<n;col++){
      const index=row*n*(double?2:1)+panel*n+col;
      const cell=cells[index];
      const pitch=(alto-156)/n;
      cell.style.cssText=`left:${(26+col*548/n)/6}%;top:${(106+row*pitch)/alto*100}%;width:${548/n/6}%;height:${pitch/alto*100}%`;
      layer.append(cell);
    }
  }
}
