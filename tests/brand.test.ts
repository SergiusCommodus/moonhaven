import { describe, expect, it } from 'vitest';
import { SKILL_ICON } from '../src/config/crew';
import { EVENTS } from '../src/config/events';
import { INCIDENTS } from '../src/config/incidents';
import { KEEPSAKES } from '../src/config/keepsakes';
import { STAMPS } from '../src/config/stamps';
import { ZONES } from '../src/config/zones';
import { SKY_SIGHTS } from '../src/config/sky';
import { createNewState, migrate } from '../src/core/state';
import { hasIcon, iconSvg, PATHS } from '../src/ui/icons';
import { THEME_ORDER, THEMES, themeOf, themeUnlocked, themeVars } from '../src/ui/theme';

const T0 = 1_700_000_000_000;
const EMOJI = /[☀-➿⬀-⯿]|[\uD83C-\uD83E][\uDC00-\uDFFF]/;

// Every source file's text, read through Vite (no Node types needed).
const SOURCES = {
  ...import.meta.glob('../src/**/*.{ts,css}', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('../index.html', { query: '?raw', import: 'default', eager: true }),
} as Record<string, string>;

describe('Astro icons', () => {
  it('every icon named in the game data exists in the Astro set', () => {
    const names = [
      ...STAMPS.map((s) => s.icon),
      ...KEEPSAKES.map((k) => k.icon),
      ...INCIDENTS.map((i) => i.icon),
      ...Object.values(SKILL_ICON),
      ...EVENTS.map((e) => e.theme.icon),
      ...ZONES.map((z) => z.icon),
      ...SKY_SIGHTS.map((x) => x.icon),
    ];
    const missing = names.filter((n) => !hasIcon(n));
    expect(missing).toEqual([]);
  });

  it('icons are two tone on a 24 grid: a soft fill plus a rounded outline', () => {
    const svg = iconSvg('rocket');
    expect(svg).toContain('viewBox="0 0 24 24"');
    expect(svg).toContain('fill-opacity="0.2"');
    expect(svg).toContain('stroke-linecap="round"');
    // Line only icons have no fill, like the kit's line set.
    expect(iconSvg('check')).not.toContain('fill-opacity');
    expect(Object.keys(PATHS).length).toBeGreaterThan(80);
  });

  it('there is no emoji anywhere in the game', () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(50);
    const bad = Object.entries(SOURCES).filter(([, text]) => EMOJI.test(text)).map(([f]) => f);
    expect(bad).toEqual([]);
  });
});

describe('Astro themes', () => {
  it('Nebula uses the brand kit colors by role', () => {
    const n = THEMES.nebula;
    expect([n.bg, n.app, n.panel, n.surface, n.surface2]).toEqual(['#04050C', '#080A1A', '#0C1028', '#121633', '#1A1F48']);
    expect([n.ink, n.muted, n.dim, n.line, n.line2]).toEqual(['#EEF0FF', '#A3ABD1', '#6F77A3', '#262D5E', '#343C78']);
    expect([n.accent, n.violet, n.violetDeep, n.cyan, n.free, n.amber, n.danger]).toEqual(['#B9A8FF', '#7C5CFF', '#5E48D8', '#3FD0F0', '#3FD99A', '#F2C15A', '#F0735A']);
  });

  it('the other three looks have the brief colors and every role filled', () => {
    expect([THEMES.aurora.violet, THEMES.aurora.accent, THEMES.aurora.bg]).toEqual(['#1FB8A0', '#7FE7C4', '#03090C']);
    expect([THEMES.solar.violet, THEMES.solar.accent, THEMES.solar.bg]).toEqual(['#F0832E', '#FFC46B', '#0C0704']);
    expect([THEMES.deep.violet, THEMES.deep.accent, THEMES.deep.bg]).toEqual(['#3D6BFF', '#9DB4FF', '#000000']);
    for (const id of THEME_ORDER) {
      const vars = themeVars(THEMES[id]);
      expect(Object.keys(vars).length).toBe(36);
      for (const [k, v] of Object.entries(vars)) {
        if (k.endsWith('-rgb')) expect(v).toMatch(/^\d+ \d+ \d+$/);
        else expect(v).toMatch(/^#[0-9A-F]{6}$/);
      }
    }
  });

  it('looks unlock with play, and a locked pick falls back to Nebula', () => {
    const s = createNewState(T0);
    expect(themeUnlocked(s, 'nebula')).toBe(true);
    expect(themeUnlocked(s, 'aurora')).toBe(false);
    s.look = 'solar';
    expect(themeOf(s).id).toBe('nebula');
    s.level = 10;
    expect(themeOf(s).id).toBe('solar');
    expect(themeUnlocked(s, 'deep')).toBe(false);
    s.craters = 1;
    expect(THEME_ORDER.every((id) => themeUnlocked(s, id))).toBe(true);
  });

  it('old saves get the Nebula look', () => {
    const old = createNewState(T0) as unknown as Record<string, unknown>;
    delete old.look;
    expect(migrate(JSON.parse(JSON.stringify(old)), T0).look).toBe('nebula');
  });
});

describe('music stations', () => {
  it('the code made music is the default station, and Astro FM can plug in later', async () => {
    const { listStations, registerStation } = await import('../src/audio/sound');
    expect(listStations().map((s) => s.id)).toEqual(['moonhaven']);
    registerStation({ id: 'astro-fm', name: 'Astro FM', play: () => {}, stop: () => {} });
    expect(listStations().map((s) => s.id)).toContain('astro-fm');
  });
});
