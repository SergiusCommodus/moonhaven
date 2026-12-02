/**
 * Care Packages: gifts from Earth earned by play. What is inside is decided the
 * moment a package is earned and always shown before it is opened. Never random
 * at opening, never for sale.
 */
import { KEEPSAKES } from '../config/keepsakes';
import { award, addCredits, type Result } from './rules';
import type { GameState } from './state';

export type PackageSource = 'grand' | 'daily' | 'level' | 'event' | 'crater' | 'welcome';

export interface Reward {
  credits: number;
  parts: number;
  keepsake?: string;
  stamp?: string;
}

export interface CarePackage {
  id: string;
  source: PackageSource;
  title: string;
  contents: Reward;
  createdAt: number;
}

const TITLES: Record<PackageSource, string> = {
  grand: 'Grand Shipment thank-you',
  daily: 'Daily goals bonus',
  level: 'Colony level gift',
  event: 'Festival gift',
  crater: 'New Crater welcome basket',
  welcome: 'Welcome to the Moon',
};

const BASE: Record<PackageSource, { credits: number; parts: number }> = {
  grand: { credits: 300, parts: 8 },
  daily: { credits: 80, parts: 2 },
  level: { credits: 60, parts: 2 },
  event: { credits: 150, parts: 4 },
  crater: { credits: 200, parts: 6 },
  welcome: { credits: 50, parts: 2 },
};

/** The next keepsake not yet owned (in a fixed order), or undefined when all are owned. */
export function nextKeepsake(state: GameState, skip: string[] = []): string | undefined {
  const pending = (state.carePackages ?? []).map((p) => p.contents.keepsake).filter(Boolean) as string[];
  return KEEPSAKES.find((k) => !state.keepsakes.includes(k.id) && !pending.includes(k.id) && !skip.includes(k.id))?.id;
}

/** Earn a Care Package. Its contents are fixed right now and shown before opening. */
export function grantCarePackage(state: GameState, source: PackageSource, now: number, extra: Partial<Reward> = {}): CarePackage {
  const base = BASE[source];
  const scale = 1 + Math.max(0, state.level - 1) * 0.15;
  const pkg: CarePackage = {
    id: `c${state.nextId++}`,
    source,
    title: TITLES[source],
    contents: {
      credits: Math.round((base.credits * scale) / 5) * 5,
      parts: Math.round(base.parts * Math.sqrt(scale)),
      keepsake: nextKeepsake(state),
      ...extra,
    },
    createdAt: now,
  };
  if (!pkg.contents.keepsake) delete pkg.contents.keepsake;
  state.carePackages.push(pkg);
  return pkg;
}

/** Open a package: you get exactly what it showed. */
export function openCarePackage(state: GameState, id: string): Result<Reward> {
  const i = state.carePackages.findIndex((p) => p.id === id);
  if (i < 0) return { ok: false, reason: 'That package is already open.' };
  const [pkg] = state.carePackages.splice(i, 1);
  const c = pkg.contents;
  addCredits(state, c.credits);
  state.parts += c.parts;
  if (c.keepsake && !state.keepsakes.includes(c.keepsake)) state.keepsakes.push(c.keepsake);
  const stamps = c.stamp ? award(state, c.stamp) : [];
  state.stats.carePackagesOpened = (state.stats.carePackagesOpened ?? 0) + 1;
  return { ok: true, value: c, stamps };
}

/** Give a keepsake straight away (from finds and visitors). */
export function giveKeepsake(state: GameState, id: string | undefined): boolean {
  if (!id || state.keepsakes.includes(id)) return false;
  state.keepsakes.push(id);
  return true;
}
