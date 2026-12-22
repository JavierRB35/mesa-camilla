/** Fragmentos para imágenes SVG estáticas. Un juego de definiciones por imagen. */
export function finish(id: string, light: string, mid: string, dark: string): string {
  return `<defs><linearGradient id="${id}" x2=".28" y2="1">
<stop stop-color="${light}"/><stop offset=".46" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/>
</linearGradient></defs>`;
}

export function grain(): string {
  return `<defs><pattern id="grain" patternUnits="userSpaceOnUse" width="360" height="96">
<path d="M0 5Q80 5 125 15T360 5M0 32C110 32 180 62 360 32M0 77C105 77 219 52 360 77M55 49Q140 67 219 54Q131 51 55 49" stroke="#632d13" stroke-width="2" opacity=".11" fill="none"/>
<path d="M0 18C145 18 178 53 360 18M0 84Q157 71 360 84" stroke="#fff9cd" stroke-width="3" opacity=".22" fill="none"/>
</pattern></defs>`;
}

export function felt(w: number): string {
  return `${finish('cloth', '#30765a', '#1d5945', '#123f34')}
<rect x="4" y="4" width="${w - 8}" height="964" rx="36" fill="url(#cloth)" stroke="#2b211b" stroke-width="8"/>
<rect x="15" y="15" width="${w - 30}" height="942" rx="27" stroke="#c09c5e" fill="none" stroke-width="4"/>
<rect x="24" y="24" width="${w - 48}" height="924" rx="21" stroke="#ced4a8" stroke-opacity=".65" stroke-dasharray="9 7" fill="none" stroke-width="2"/>`;
}

/** El tapete solo, como dibujo entero (bingo). */
export function feltArt(w: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="972" viewBox="0 0 ${w} 972">${felt(w)}</svg>`;
}

/** Oca de plumaje marfil, con un pañuelo rojo. Dibujo centrado en 0,0. */
export function goose(): string {
  return `<g stroke="#36251b" stroke-linejoin="round" stroke-linecap="round" stroke-width="3">
<path d="M-44 3Q-34 9 -26 5Q-10 -3 8 3Q15 7 11 -16C4 -42 32 -47 38 -30Q41 -18 28 -14C21 -7 42 17 20 29Q-4 42 -27 25Z" fill="#fffae9"/>
<path d="M-31 13Q1 39 28 17Q21 35 -7 31Q-24 28 -31 13" fill="#dfcaa2" stroke="none"/>
<path d="M-35 5Q-24 27 -3 22Q14 18 4 9Q-2 2 -14 6Q-25 9 -35 5" fill="#fffdf3" stroke-width="2"/>
<path d="M-22 13Q-16 17 -8 13" fill="none" stroke="#c49d69"/>
<path d="M36 -29L49 -22Q45 -17 33 -21Z" fill="#f39427"/>
<circle cx="27" cy="-30" r="2.8" fill="#27180e" stroke="none"/>
<path d="M12 -12L-7 -16L-2 -9L-8 -4L13 -6M10 -14L26 -12L27 -5L11 -7Z" fill="#cd352b" stroke-width="2"/>
</g>`;
}

/** Disco torneado. La corona se añade aparte en las damas. */
export function checker(light: boolean): string {
  const edge = light ? '#976234' : '#1d1312';
  return `<circle cx="50" cy="55" r="43" fill="${edge}" stroke="#271816" stroke-width="3"/>
<circle cx="50" cy="47" r="43" fill="${light ? '#ffebbe' : '#35201c'}" stroke="${light ? '#291911' : '#f0bc79'}" stroke-width="3"/>
<circle cx="50" cy="47" r="34" fill="none" stroke="${light ? '#c08b50' : '#b2815d'}" stroke-width="3"/>
<circle cx="50" cy="47" r="26" fill="${light ? '#edd09b' : '#38211c'}" stroke="${edge}" stroke-width="3"/>
<path d="M16 33Q26 9 53 10M32 63Q51 78 68 62" fill="none" stroke="#fffae8" stroke-width="4" opacity=".65" stroke-linecap="round"/>`;
}

export function bingoBall(n: number, color: string): string {
  return `<circle cx="50" cy="52" r="46" fill="#251518" opacity=".4"/>
<circle cx="50" cy="48" r="46" fill="${color}" stroke="#312019" stroke-width="3"/>
<path d="M7 56Q48 105 93 48A43 43 0 0 1 7 56" fill="#321321" opacity=".27"/>
<circle cx="50" cy="48" r="30" fill="#fff9e6" stroke="#35271f" stroke-width="2"/>
<text x="50" y="60" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="35" fill="#291914">${n}</text>
<path d="M17 33Q23 19 39 14" stroke="white" opacity=".84" stroke-width="7" stroke-linecap="round" fill="none"/>`;
}
