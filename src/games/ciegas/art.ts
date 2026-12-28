/** El dibujo del juego: un papel con un gato hecho a ciegas (la cara por un lado, las orejas por otro) y el lápiz. */
const INK = '#2B211B';

export function papelSvg(): string {
  const g = (d: string, c: string) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 260">
<g transform="rotate(-6 150 130)"><rect x="52" y="30" width="196" height="200" rx="12" fill="#c9ae7c"/><rect x="48" y="24" width="196" height="200" rx="12" fill="#fffaf0" stroke="${INK}" stroke-width="5"/>
${g('M92 118C84 78 158 66 176 100C194 142 150 176 116 164C92 156 88 138 97 124', '#2058C9')}
${g('M76 92L82 52L112 74', '#D7322B')}${g('M150 60L184 44L186 84', '#D7322B')}
${g('M118 112L119 114M170 98L171 100', INK)}${g('M128 146Q142 156 152 140Q160 156 174 142', INK)}
${g('M182 118L222 108M184 128L226 130', '#2F9A45')}${g('M106 190C130 206 176 172 214 196', '#8A3FC2')}</g>
<g transform="translate(196 150) rotate(38)"><path d="M0 0L14 -34H42L56 0V0Z" transform="translate(-28 0) rotate(180 28 0)" fill="#F3D3A2" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M-7 24L0 40L7 24Z" fill="${INK}"/><rect x="-28" y="-92" width="56" height="94" fill="#F7D046" stroke="${INK}" stroke-width="5"/><path d="M-10 -90V0M10 -90V0" stroke="#C08A16" stroke-width="4"/><rect x="-28" y="-112" width="56" height="24" rx="8" fill="#E2557C" stroke="${INK}" stroke-width="5"/></g></svg>`;
}
