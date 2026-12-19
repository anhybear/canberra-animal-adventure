const symbols = {
  wings: '<g stroke="#a35810" stroke-width=".9" fill="#ffcf3c"><path d="M9 9 1 7q.6 7 8 9m6-7 8-2q-.6 7-8 9"/><path d="m2 10 6 1m-4 2 4 .6M22 10l-6 1m4 2-4 .6"/><circle cx="12" cy="12" r="5.6"/><circle cx="12" cy="12" r="4" fill="#164652" stroke="#fff2a5"/><path stroke="none" d="m12 8.8 1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3Z"/></g>',
  leaf: '<path d="M5 19C-2 10 10 6 21 3c1 13-4 20-14 16" fill="#9bde49" stroke="#1b6845"/><path d="M3 22 16 9m-6 6v-4m0 4h5" stroke="#24784b"/>',
  star: '<path fill="#ffce30" stroke="#d67914" d="m12 2 3.2 6.1 6.8 1-4.9 4.8 1.2 6.9L12 17.6l-6.3 3.2 1.2-6.9L2 9.1l6.8-1Z"/><path d="m9.8 10 2.1-4" stroke="#fffaad"/>',
  arrow: '<path fill="currentColor" stroke="none" d="M10.3 2.7a1.9 1.9 0 0 1 3.4 0l8 16.8c.6 1.4-.6 2.6-1.9 2l-7.8-3.6-7.8 3.6c-1.3.6-2.5-.6-1.9-2Z"/>',
  play: '<path d="M6 4.8c0-1.7 1.6-2.6 3-1.7l12 7.2c1.2.7 1.2 2.7 0 3.4L9 21c-1.4.8-3 0-3-1.7Z" fill="currentColor" stroke="none"/>',
  map: '<path fill="#ade990" d="m2 5 6-2 8 2 6-2v16l-6 2-8-2-6 2Z"/><path d="M8 3v16m8-14v16"/><path d="M3 10c5-2 9 9 18 2" stroke="#fff9e4" stroke-width="2.4" stroke-dasharray="2 3"/>',
  plane: '<path fill="currentColor" stroke="none" d="M20 2c2.2-1.3 3.3-.2 2 2L16 11l3 9-2 2-5-8-5.5 4.4.1 3.4L5 23l-1.7-3-3-1.7 1.3-1.6 3.4.1L9.6 11 2 6l2-2 9 3Z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.8" ry="10"/><path d="M2 12h20M4 6.5q8 3 16 0M4 17.5q8-3 16 0" stroke-width="1.4"/>',
  jump: '<path d="M4 12 12 4l8 8m-8-8v13M5 21h14" stroke-width="3.2"/>',
  dash: '<path d="m14 1-11 13h7l-1 9 12-14h-8Z" fill="currentColor" stroke="none"/>',
  camera: '<path d="M4 6h3l1.6-3h6.8L17 6h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2Z" fill="currentColor"/><circle cx="12" cy="13" r="4.5" stroke="#fff8df" stroke-width="2.4"/>',
  sound: '<path d="M3 9h4l6-5v16l-6-5H3Z" fill="currentColor"/><path d="M16.5 8.5q3 3.5 0 7M19 5q6 7 0 14"/>',
  quiet: '<path d="M3 9h4l6-5v16l-6-5H3Z" fill="currentColor"/><path d="m17 10 5 5m0-5-5 5"/>',
  close: '<path d="m5 5 14 14M19 5 5 19" stroke-width="3"/>',
  back: '<path d="M20 12H4m7-7-7 7 7 7" stroke-width="3"/>',
  replay: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7" stroke-width="2.6"/>',
  race: '<path d="M4 22V3q4-2 8 0t8 0v11q-4 2-8 0t-8 0" fill="#fffdf3"/><path stroke="none" fill="currentColor" d="M4 3h5v5H4zm5 5 5 1v5l-5-1zm5-5h6v6h-6Z"/>',
  paw: '<g fill="currentColor" stroke="none"><ellipse cx="5" cy="9" rx="2.7" ry="3.5" transform="rotate(-20 5 9)"/><ellipse cx="10" cy="5" rx="2.6" ry="3.5"/><ellipse cx="16" cy="6" rx="2.6" ry="3.5" transform="rotate(20 16 6)"/><ellipse cx="20" cy="11" rx="2.5" ry="3.2" transform="rotate(25 20 11)"/><path d="M5 16q7-11 14 1c2 4-2 6-5 4q-2-1-5 0c-5 2-7-2-4-5Z"/></g>',
  tick: '<path d="m4 12 5 5L20 6" stroke-width="3.3"/>',
  fullscreen: '<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6" stroke-width="2.5"/>',
};
export function icon(name: keyof typeof symbols) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[name]}</svg>`;
}

export function titleArt() {
  const words = (offset: number, stroke: string, width: number) => `
    <g transform="translate(0 ${offset})" stroke="${stroke}" stroke-width="${width}" paint-order="stroke" stroke-linejoin="round" text-anchor="middle">
      <text font-size="104" fill="url(#cream)"><textPath href="#arc" startOffset="50%">AUSTRALIAN</textPath></text>
      <text x="400" y="190" font-size="87" letter-spacing="-1.5" fill="url(#sunshine)">Animal Adventure</text>
    </g>`;
  return `<svg viewBox="0 0 800 224" role="img" aria-label="Australian Animal Adventure" class="logo">
    <defs>
      <path id="arc" d="M0 143 Q400 44 800 143" />
      <linearGradient id="cream" x2="0" y2="100%"><stop stop-color="#fffef6"/><stop offset="1" stop-color="#fff3c8"/></linearGradient>
      <linearGradient id="sunshine" x2="0" y2="100%"><stop stop-color="#fff489"/><stop offset=".55" stop-color="#ffda37"/><stop offset="1" stop-color="#ffad20"/></linearGradient>
      <g id="leafy" stroke="#124842" stroke-width="5" stroke-linejoin="round">
        <path fill="#59a944" d="M82 127Q29 122 24 66Q77 72 82 127Z"/>
        <path fill="#a3d64b" d="M88 135Q46 157 7 117Q40 99 88 135Z"/>
        <path fill="none" stroke-width="3" d="m86 132-41-42m43 45-51-10"/>
        <circle fill="#ffd638" cx="73" cy="116" r="10"/><circle fill="#ffb51b" cx="85" cy="131" r="9"/>
      </g>
    </defs>
    <use href="#leafy"/><use href="#leafy" transform="translate(800 0) scale(-1 1)"/>
    ${words(10, "#103d3e", 19)}${words(5, "#23615a", 15)}${words(0, "#123e42", 13)}
  </svg>`;
}
