let markN = 0;

/**
 * The Astro mark: a capital A whose crossbar is a tilted orbit ring, with a small moon and a
 * four point star. Same artwork as astro-app assets/astro-mark.svg. Use it on dark backgrounds.
 * Kept on its own (no game imports) so the look test page can use it too.
 */
export function astroMarkSvg(size = 64): string {
  const n = ++markN;
  const g = `am-g${n}`;
  const w = `am-w${n}`;
  const m = `am-m${n}`;
  const tilt = 'rotate(-18 32 34)';
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="Astro"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B9A8FF"/><stop offset=".55" stop-color="#7C5CFF"/><stop offset="1" stop-color="#3FD0F0"/></linearGradient><linearGradient id="${w}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DCD4FF"/></linearGradient><mask id="${m}" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><rect width="64" height="64" fill="#fff"/><path transform="${tilt}" d="M4 34A28 9.5 0 0 0 60 34" fill="none" stroke="#000" stroke-width="8.6" stroke-linecap="round"/></mask></defs><path transform="${tilt}" d="M4 34A28 9.5 0 0 1 60 34" fill="none" stroke="url(#${g})" stroke-width="3.4" stroke-linecap="round"/><path d="M17.5 51L32 12L46.5 51" fill="none" stroke="url(#${w})" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" mask="url(#${m})"/><path transform="${tilt}" d="M4 34A28 9.5 0 0 0 60 34" fill="none" stroke="url(#${g})" stroke-width="3.4" stroke-linecap="round"/><circle cx="58.6" cy="25.3" r="4.4" fill="#3FD0F0"/><path d="M49 9l1.3 3.2L53.5 13.5l-3.2 1.3L49 18l-1.3-3.2L44.5 13.5l3.2-1.3z" fill="#fff"/></svg>`;
}
