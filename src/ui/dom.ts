/** Tiny helpers for building the on-screen buttons and panels. */

type Attrs = Record<string, string | number | boolean | ((e: Event) => void) | undefined>;
type Child = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    } else if (k === 'class') {
      el.className = String(v);
    } else if (k === 'style') {
      el.setAttribute('style', String(v));
    } else if (v === true) {
      el.setAttribute(k, '');
    } else {
      el.setAttribute(k, String(v));
    }
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

/** "45s", "12m", "1h 20m", "2d 3h" */
export function formatTime(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) {
    const rs = s % 60;
    return m < 5 && rs ? `${m}m ${rs}s` : `${m}m`;
  }
  const hr = Math.floor(m / 60);
  if (hr < 24) {
    const rm = m % 60;
    return rm ? `${hr}h ${rm}m` : `${hr}h`;
  }
  const d = Math.floor(hr / 24);
  const rh = hr % 24;
  return rh ? `${d}d ${rh}h` : `${d}d`;
}

export function formatNum(n: number): string {
  const v = Math.floor(n);
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 10_000) return `${(v / 1000).toFixed(1)}k`;
  return v.toLocaleString('en-US');
}

const O = '#251b4d';
const sw = `stroke="${O}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;

/** Small sticker-style icons, drawn in code like everything else. */
export const ICON = {
  credits: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12.6" cy="12.8" r="9.4" fill="#b07a1c"/><circle cx="12" cy="12" r="9.4" fill="#F0B43C" ${sw}/><circle cx="12" cy="12" r="6" fill="none" stroke="#FBE3A0" stroke-width="2"/><path d="M8.5 8.2a4.5 4.5 0 0 1 3-1.6" stroke="#fff" stroke-width="1.8" stroke-linecap="round" fill="none" opacity=".8"/></svg>`,
  parts: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#C9C3E3" ${sw} d="M10.3 2h3.4l.5 2.6 1.9.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.9 2.6.5v3.4l-2.6.5-.8 1.9 1.5 2.2-2.4 2.4-2.2-1.5-1.9.8-.5 2.6h-3.4l-.5-2.6-1.9-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.9L2 13.7v-3.4l2.6-.5.8-1.9-1.5-2.2 2.4-2.4 2.2 1.5 1.9-.8z"/><circle cx="12" cy="12" r="3.6" fill="#3a3170" ${sw}/></svg>`,
  pantry: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="${O}" stroke-width="3.2" stroke-linecap="round" d="M7 10l3.4-6M17 10l-3.4-6"/><path fill="none" stroke="#FFF4E0" stroke-width="1.6" stroke-linecap="round" d="M7 10l3.4-6M17 10l-3.4-6"/><circle cx="9" cy="10.5" r="2.4" fill="#E8475F" ${sw}/><circle cx="14.6" cy="10" r="2.4" fill="#6FD36B" ${sw}/><path fill="#D69A5C" ${sw} d="M2.5 11h19l-2.2 9.4a1.6 1.6 0 0 1-1.6 1.2H6.3a1.6 1.6 0 0 1-1.6-1.2z"/><path stroke="#a8713c" stroke-width="1.4" d="M8 14v5M12 14v5M16 14v5"/></svg>`,
  build: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#F3F0FF" ${sw} d="M3.5 18a8.5 8.5 0 0 1 17 0z"/><path fill="#D2558E" d="M4.6 14h14.8v1.8H4.6z"/><circle cx="8.5" cy="12" r="1.3" fill="#F0B43C"/><circle cx="12" cy="11" r="1.3" fill="#F0B43C"/><circle cx="15.5" cy="12" r="1.3" fill="#F0B43C"/><rect x="2" y="18" width="20" height="3.4" rx="1.7" fill="#F0B43C" ${sw}/><path d="M12 9.5V5.5" ${sw}/><circle cx="12" cy="4.6" r="1.4" fill="#D2558E" ${sw}/></svg>`,
  rocket: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#D2558E" ${sw} d="M8 13.5l-4 6.5 5.3-1.6zM16 13.5l4 6.5-5.3-1.6z"/><path fill="#F3F0FF" ${sw} d="M12 1.5c4.2 3 5.2 9.2 3.2 17H8.8C6.8 10.7 7.8 4.5 12 1.5z"/><path fill="#D2558E" ${sw} d="M12 1.5c1.6 1.1 2.7 2.6 3.4 4.4H8.6C9.3 4.1 10.4 2.6 12 1.5z"/><circle cx="12" cy="10" r="2.3" fill="#1FB8A0" ${sw}/><path fill="#F2A65A" d="M10 19h4l-2 3.6z"/></svg>`,
  crew: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="13" width="13" height="9" rx="3.4" fill="#F3F0FF" ${sw}/><rect x="5.8" y="16.4" width="12.4" height="2" fill="#F0B43C"/><circle cx="12" cy="8.4" r="6.4" fill="#F3F0FF" ${sw}/><ellipse cx="12.6" cy="8.6" rx="4.2" ry="3.2" fill="#1FB8A0" ${sw}/><ellipse cx="11.4" cy="7.6" rx="1.4" ry=".8" fill="#fff" opacity=".85"/></svg>`,
  book: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="2.5" width="16" height="19" rx="2.4" fill="#7C5CFF" ${sw}/><rect x="6.8" y="5.5" width="10.4" height="8" rx="1.4" fill="#FFF4E0" ${sw}/><circle cx="12" cy="9.5" r="2.1" fill="#D2558E"/><path d="M7 17h10" stroke="#FFF4E0" stroke-width="1.6" stroke-linecap="round" opacity=".7"/></svg>`,
  postcard: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="7" width="19" height="13" rx="2.6" fill="#F3F0FF" ${sw}/><path fill="#C9C3E3" ${sw} d="M8 7l1.4-2.6h5.2L16 7z"/><circle cx="12" cy="13.5" r="4" fill="#3a3170" ${sw}/><circle cx="12" cy="13.5" r="2" fill="#1FB8A0"/><circle cx="11.2" cy="12.7" r=".7" fill="#fff"/><circle cx="18.2" cy="10" r="1" fill="#D2558E"/></svg>`,
  orders: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3.5" width="16" height="18.5" rx="2.4" fill="#D69A5C" ${sw}/><rect x="6.2" y="6" width="11.6" height="14" rx="1.2" fill="#FFF4E0" ${sw}/><rect x="8.5" y="2" width="7" height="3.6" rx="1.4" fill="#C9C3E3" ${sw}/><path d="M8.5 10.5l1.4 1.4 2.4-2.6M8.5 15.5l1.4 1.4 2.4-2.6" fill="none" stroke="#1FB8A0" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.8 11h2.4M13.8 16h2.4" stroke="${O}" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#C9C3E3" ${sw} d="M10.3 2.5h3.4l.6 2.4 1.8.8 2.1-1.3 2.4 2.4-1.3 2.1.8 1.8 2.4.6v3.4l-2.4.6-.8 1.8 1.3 2.1-2.4 2.4-2.1-1.3-1.8.8-.6 2.4h-3.4l-.6-2.4-1.8-.8-2.1 1.3-2.4-2.4 1.3-2.1-.8-1.8-2.4-.6v-3.4l2.4-.6.8-1.8-1.3-2.1 2.4-2.4 2.1 1.3 1.8-.8z"/><circle cx="12" cy="12" r="3.4" fill="#7C5CFF" ${sw}/></svg>`,
  mail: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="13.5" rx="2.2" fill="#FFF4E0" ${sw}/><path d="M3 6.5l9 7 9-7" fill="none" ${sw}/><rect x="15.4" y="7.8" width="4" height="4.6" rx=".6" fill="#D2558E" ${sw}/></svg>`,
  star: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#F0B43C" ${sw} d="M12 2.5l2.8 6.1 6.6.7-4.9 4.5 1.4 6.5L12 17l-5.9 3.3 1.4-6.5-4.9-4.5 6.6-.7z"/><path d="M9.2 9.6l1.3-2.6" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#FFF4E0" ${sw} d="M3.5 9h4l5-4v14l-5-4h-4z"/><path fill="none" stroke="#1FB8A0" stroke-width="2.2" stroke-linecap="round" d="M16 9a4 4 0 0 1 0 6M18.6 6.4a7.8 7.8 0 0 1 0 11.2"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#FFF4E0" ${sw} d="M3.5 9h4l5-4v14l-5-4h-4z"/><path stroke="#D2558E" stroke-width="2.2" stroke-linecap="round" d="M16 9l5 6M21 9l-5 6"/></svg>`,
  music: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#7C5CFF" ${sw} d="M9 17.5V5.5l11-2.5v12"/><circle cx="6.5" cy="17.5" r="3" fill="#F0B43C" ${sw}/><circle cx="17.5" cy="15" r="3" fill="#F0B43C" ${sw}/></svg>`,
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
  swap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M4 9h13l-3.5-3.5M20 15H7l3.5 3.5"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M12 7v5l3 2"/></svg>',
  lock: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="${O}" stroke-width="4" d="M8 11V8a4 4 0 0 1 8 0v3"/><path fill="none" stroke="#C9C3E3" stroke-width="2" d="M8 11V8a4 4 0 0 1 8 0v3"/><rect x="5" y="10.5" width="14" height="10.5" rx="2.4" fill="#F0B43C" ${sw}/><circle cx="12" cy="15.4" r="1.6" fill="${O}"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#D2558E" ${sw} d="M12 20.5S3 15 3 9a4.6 4.6 0 0 1 9-1.6A4.6 4.6 0 0 1 21 9c0 6-9 11.5-9 11.5z"/><path d="M6.5 7.5a2.4 2.4 0 0 1 2-1.4" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/></svg>`,
  help: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#1FB8A0" ${sw}/><path d="M9.4 9.2a2.7 2.7 0 1 1 3.6 2.6c-.8.3-1 .8-1 1.6v.6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17" r="1.3" fill="#fff"/></svg>`,
  gift: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="9" width="17" height="11.5" rx="1.6" fill="#D2558E" ${sw}/><rect x="2.5" y="6.5" width="19" height="4" rx="1.2" fill="#E8738F" ${sw}/><path d="M12 6.5v14" stroke="#F0B43C" stroke-width="2.6"/><path fill="none" stroke="#F0B43C" stroke-width="2" stroke-linecap="round" d="M12 6.5C9.5 2.5 6 4 7.5 6.2M12 6.5c2.5-4 6-2.5 4.5-.3"/></svg>`,
  camera: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="7" width="19" height="13" rx="2.4" fill="#7C5CFF" ${sw}/><path fill="#C9C3E3" ${sw} d="M8 7l1.6-2.5h4.8L16 7z"/><circle cx="12" cy="13.5" r="4" fill="#FFF4E0" ${sw}/><circle cx="12" cy="13.5" r="1.8" fill="#1FB8A0"/><circle cx="18" cy="9.8" r=".9" fill="#F0B43C"/></svg>`,
  rover: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#C9C3E3" ${sw} d="M3.5 14V9.5a1.5 1.5 0 0 1 1.5-1.5h9l3 3h2a1.5 1.5 0 0 1 1.5 1.5V14z"/><rect x="6" y="9.6" width="5" height="2.8" rx=".6" fill="#1FB8A0"/><path d="M15 8V4.5" stroke="${O}" stroke-width="1.6"/><circle cx="15" cy="4" r="1.3" fill="#F0B43C" ${sw}/><circle cx="7" cy="16.5" r="2.6" fill="#4a4266" ${sw}/><circle cx="17" cy="16.5" r="2.6" fill="#4a4266" ${sw}/></svg>`,
  friends: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8.5" cy="8.5" r="3.4" fill="#F2A65A" ${sw}/><circle cx="15.8" cy="9.4" r="3" fill="#1FB8A0" ${sw}/><path fill="#D2558E" ${sw} d="M2.5 20c0-3.6 2.7-6 6-6s6 2.4 6 6z"/><path fill="#7C5CFF" ${sw} d="M12.6 20c.2-3 1.4-5.2 3.4-5.2 2.8 0 5.4 2 5.5 5.2z"/></svg>`,
  target: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#FFF4E0" ${sw}/><circle cx="12" cy="12" r="6.3" fill="#D2558E" ${sw}/><circle cx="12" cy="12" r="3" fill="#FFF4E0" ${sw}/><path d="M12 12l7-7" stroke="${O}" stroke-width="2" stroke-linecap="round"/><path fill="#F0B43C" ${sw} d="M17.5 3.5l3 3-2.5.5-1 -1z"/></svg>`,
  // Crops and meals
  potato: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#D6A16A" ${sw} d="M5 12.5c0-4 3.6-6.5 7.6-6.5 4.4 0 6.9 2.8 6.9 6 0 4-3.4 6.5-7.6 6.5-4 0-6.9-2-6.9-6z"/><circle cx="9.5" cy="11" r=".9" fill="#8a5d3e"/><circle cx="13.5" cy="14.5" r=".9" fill="#8a5d3e"/><circle cx="15.5" cy="10.5" r=".8" fill="#8a5d3e"/><path d="M8 9a3.6 3.6 0 0 1 2.4-1.2" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".7"/></svg>`,
  lettuce: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7.6" cy="14" r="5" fill="#3fae5a" ${sw}/><circle cx="16.4" cy="14" r="5" fill="#3fae5a" ${sw}/><circle cx="12" cy="11" r="6" fill="#6fd36b" ${sw}/><circle cx="12" cy="10.5" r="3" fill="#a8ec8f"/><path d="M12 13v6" stroke="#2f8a48" stroke-width="1.4"/></svg>`,
  strawberry: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#E8475F" ${sw} d="M4.5 9.5c0 5 3.8 10.5 7.5 11.5 3.7-1 7.5-6.5 7.5-11.5 0-1.6-3-2.6-7.5-2.6S4.5 7.9 4.5 9.5z"/><path fill="#5ccf7a" ${sw} d="M7 7.2L12 3.5l5 3.7-2.4.6L12 6l-2.6 1.8z"/><circle cx="9" cy="11" r=".8" fill="#fff1a8"/><circle cx="14.5" cy="11.5" r=".8" fill="#fff1a8"/><circle cx="12" cy="15" r=".8" fill="#fff1a8"/><circle cx="9.8" cy="15.6" r=".8" fill="#fff1a8"/><circle cx="14.2" cy="16" r=".8" fill="#fff1a8"/></svg>`,
  pumpkin: `<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="14" rx="9" ry="7" fill="#F08A24" ${sw}/><ellipse cx="12" cy="14" rx="3.6" ry="7" fill="none" stroke="#b85a12" stroke-width="1.4"/><rect x="10.8" y="4" width="2.4" height="4" rx=".8" fill="#2f9a58" ${sw}/><path d="M6 11.5a4 4 0 0 1 2-2" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".6"/></svg>`,
  fries: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#F2D06A" ${sw} d="M7 12V4.5l2 .3V12M10.5 12V3l2 .2V12M14 12V4l2 .4V12"/><path fill="#D2558E" ${sw} d="M5 10.5h14l-1.6 10.2a1.4 1.4 0 0 1-1.4 1.2H8a1.4 1.4 0 0 1-1.4-1.2z"/><path d="M8.5 14.5h7" stroke="#FFF4E0" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  salad: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="11" r="3.4" fill="#6fd36b" ${sw}/><circle cx="15" cy="10.6" r="3.2" fill="#3fae5a" ${sw}/><circle cx="12" cy="9" r="2.4" fill="#E8475F" ${sw}/><path fill="#F3F0FF" ${sw} d="M3 12.5h18a9 9 0 0 1-18 0z"/><path d="M6.5 15.5h11" stroke="#1FB8A0" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  shortcake: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#F7E2B5" ${sw} d="M3.5 13l10-6.5 7 3.5v8.5l-17 1.5z"/><path fill="#FFF4E0" ${sw} d="M3.5 13l10-6.5 7 3.5-9 5z"/><path d="M3.8 16.5l7.6-1.2 9-2" stroke="#E8475F" stroke-width="1.8"/><path fill="#E8475F" ${sw} d="M11 4.5c0 2 1.6 3.6 2.6 3.8 1-.2 2.6-1.8 2.6-3.8 0-.8-1.2-1.2-2.6-1.2S11 3.7 11 4.5z"/></svg>`,
  pie: `<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="15" rx="9.5" ry="5" fill="#D69A5C" ${sw}/><ellipse cx="12" cy="13.6" rx="8" ry="3.8" fill="#F08A24" ${sw}/><path d="M7 13l3 1.2M12 12l.5 2.6M16.5 12.6l-2.6 1.6" stroke="#FFF4E0" stroke-width="1.4" stroke-linecap="round"/><circle cx="12" cy="13.5" r="1" fill="#F0B43C"/></svg>`,
};

export type IconName = keyof typeof ICON;

export function icon(name: IconName, cls = 'ic'): HTMLSpanElement {
  const s = document.createElement('span');
  s.className = cls;
  s.innerHTML = ICON[name];
  return s;
}

/** Wait a little, then run. Returns a cancel function. */
export function later(ms: number, fn: () => void) {
  const t = window.setTimeout(fn, ms);
  return () => clearTimeout(t);
}

/** Light tap feedback on phones that support it. */
export function buzz(ms = 8) {
  try {
    if (localStorage.getItem('moonhaven.haptics') === '0') return;
    // Browsers only allow buzzes after the player has tapped the page.
    const act = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (act && !act.hasBeenActive) return;
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
}
