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

import { hasIcon, iconSvg, tintOf, type IconName } from './icons';

export type { IconName } from './icons';

/** One Astro style icon (two tone, 24 grid) in its own tint. Unknown names (old saves) fall back to a star. */
export function icon(name: IconName | string, cls = 'ic'): HTMLSpanElement {
  const n: IconName = hasIcon(name) ? name : 'star';
  const s = document.createElement('span');
  s.className = `${cls} t-${tintOf(n)}`;
  s.innerHTML = iconSvg(n);
  return s;
}

/** Raw SVG markup for places that set innerHTML. */
export function iconHtml(name: IconName | string): string {
  return iconSvg(hasIcon(name) ? name : 'star');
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
