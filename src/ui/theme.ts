/**
 * Astro theme tokens: the one place the game's UI colors live.
 * Values come from the Astro Brand Kit (page 8) and astro-app src/theme.ts.
 * Nebula is the default; Aurora, Solar and Deep Space swap in the same roles and are
 * unlockable looks for the panels and the sky tint. Looks only: nothing else changes.
 * The warm sunrise and lamp light inside the game world are not tokens; they stay as they are.
 */
import type { GameState } from '../core/state';

export interface Theme {
  id: ThemeId;
  name: string;
  blurb: string;
  /** How to unlock it, in plain words. */
  unlock: string;
  bg: string; // page background
  app: string; // app background
  panel: string;
  surface: string; // cards
  surface2: string; // raised cards
  ink: string; // main text
  muted: string; // secondary text
  dim: string; // faint text
  line: string; // dividers
  line2: string; // strong dividers
  accent: string; // highlights
  violet: string; // main brand color, buttons
  violetDeep: string; // pressed buttons
  cyan: string; // links, moons
  free: string; // success
  amber: string; // warnings, Plus
  danger: string; // errors
  bubble: string;
}

export type ThemeId = 'nebula' | 'aurora' | 'solar' | 'deep';

export const THEMES: Record<ThemeId, Theme> = {
  nebula: {
    id: 'nebula', name: 'Nebula', blurb: 'Violet skies. The original.', unlock: 'Yours from the start',
    bg: '#04050C', app: '#080A1A', panel: '#0C1028', surface: '#121633', surface2: '#1A1F48',
    ink: '#EEF0FF', muted: '#A3ABD1', dim: '#6F77A3', line: '#262D5E', line2: '#343C78',
    accent: '#B9A8FF', violet: '#7C5CFF', violetDeep: '#5E48D8', cyan: '#3FD0F0', free: '#3FD99A', amber: '#F2C15A', danger: '#F0735A', bubble: '#1B2252',
  },
  aurora: {
    id: 'aurora', name: 'Aurora', blurb: 'Teal and green, northern lights.', unlock: 'Reach colony level 5',
    bg: '#03090C', app: '#061015', panel: '#0A1A20', surface: '#0F2229', surface2: '#15303A',
    ink: '#ECFBF7', muted: '#9CC4BC', dim: '#5E8A82', line: '#1E3E48', line2: '#2A5260',
    accent: '#7FE7C4', violet: '#1FB8A0', violetDeep: '#15897A', cyan: '#5EE0F5', free: '#5CF0A8', amber: '#F2C15A', danger: '#F0735A', bubble: '#143440',
  },
  solar: {
    id: 'solar', name: 'Solar', blurb: 'Warm amber and sunset orange.', unlock: 'Reach colony level 10',
    bg: '#0C0704', app: '#160D06', panel: '#211409', surface: '#2A1A0D', surface2: '#382414',
    ink: '#FFF4E8', muted: '#D4B59A', dim: '#9A7657', line: '#4A3019', line2: '#5E3E22',
    accent: '#FFC46B', violet: '#F0832E', violetDeep: '#C26322', cyan: '#FFD98A', free: '#6EDC9C', amber: '#FFD36B', danger: '#FF7A5C', bubble: '#3D2A14',
  },
  deep: {
    id: 'deep', name: 'Deep Space', blurb: 'Near black with cool blue.', unlock: 'Collect 25 stamps or found a New Crater',
    bg: '#000000', app: '#050507', panel: '#0A0B10', surface: '#10121A', surface2: '#181B26',
    ink: '#F2F4FF', muted: '#A9B2CF', dim: '#6B7391', line: '#22263A', line2: '#2F3550',
    accent: '#9DB4FF', violet: '#3D6BFF', violetDeep: '#2A4ED6', cyan: '#6FD8FF', free: '#3FD99A', amber: '#F2C15A', danger: '#F0735A', bubble: '#171C2E',
  },
};

export const THEME_ORDER: ThemeId[] = ['nebula', 'aurora', 'solar', 'deep'];

/** Action tile tone pairs from the kit (light, dark). */
export const TONES = {
  comms: ['#3FD99A', '#11865E'], plan: ['#9B7CFF', '#5636D6'], bill: ['#2FD3B8', '#127F72'], people: ['#5CC2F2', '#2366B8'],
  add: ['#C3A8FF', '#7C5CFF'], invite: ['#F4C468', '#C27A1E'], profile: ['#F07FB0', '#A8336A'], reply: ['#8F9BFF', '#4652D6'],
  copy: ['#9AA6D8', '#4C5794'], report: ['#FF9B85', '#C2453A'], receipt: ['#7FE7C4', '#1F8F78'],
} as const;
export type Tone = keyof typeof TONES;

export function themeUnlocked(s: GameState, id: ThemeId): boolean {
  switch (id) {
    case 'nebula':
      return true;
    case 'aurora':
      return s.level >= 5 || s.craters > 0;
    case 'solar':
      return s.level >= 10 || s.craters > 0;
    case 'deep':
      return s.stamps.length >= 25 || s.craters > 0;
  }
}

export function themeOf(s: GameState): Theme {
  const id = (s.look in THEMES ? s.look : 'nebula') as ThemeId;
  return themeUnlocked(s, id) ? THEMES[id] : THEMES.nebula;
}

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};

const ROLES = ['bg', 'app', 'panel', 'surface', 'surface2', 'ink', 'muted', 'dim', 'line', 'line2', 'accent', 'violet', 'violetDeep', 'cyan', 'free', 'amber', 'danger', 'bubble'] as const;
const cssName = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** The CSS custom properties for a theme: each role as a color and as "r g b" for see-through use. */
export function themeVars(t: Theme): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of ROLES) {
    out[`--${cssName(k)}`] = t[k];
    out[`--${cssName(k)}-rgb`] = rgb(t[k]);
  }
  return out;
}

let current: ThemeId | null = null;

/** Put a theme's tokens on the page. Cheap to call every second. */
export function applyTheme(t: Theme) {
  if (current === t.id) return;
  current = t.id;
  const root = document.documentElement;
  for (const [k, v] of Object.entries(themeVars(t))) root.style.setProperty(k, v);
  root.dataset.look = t.id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.app);
}
