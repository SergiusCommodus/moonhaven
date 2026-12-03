/**
 * The economy formulas in one place. Pure math on numbers from config/balance.ts.
 * Nothing here reads the clock or the browser, so the simulation and tests use the same code.
 */
import { BALANCE, type ModuleKind } from '../config/balance';

export interface Price {
  credits: number;
  parts: number;
}

/** Round to a friendly number: whole credits under 100, then to 5. */
export function nice(n: number): number {
  if (n < 100) return Math.round(n);
  return Math.round(n / 5) * 5;
}

/** next cost = base x rate ^ owned */
export function growthCost(base: number, rate: number, owned: number): number {
  return base * Math.pow(rate, Math.max(0, owned));
}

/** Cost of the next tile of a kind, given how many tiles of it you already have. Null when you have them all. */
/** max: most you may own (more once zones open). */
export function buildPrice(kind: ModuleKind, unitsOwned: number, max: number = BALANCE.modules[kind].maxCount): Price | null {
  const def = BALANCE.modules[kind];
  if (unitsOwned >= max) return null;
  // Extra room from a zone costs the same as the last regular one, so it stays in reach.
  const k = Math.min(unitsOwned, def.maxCount - 1) - def.free;
  if (k < 0) return { credits: 0, parts: 0 };
  const rate = def.build.rate ?? BALANCE.economy.rate;
  return { credits: nice(growthCost(def.build.credits, rate, k)), parts: Math.floor(growthCost(def.build.parts, rate, k)) };
}

export interface UpgradePrice extends Price {
  seconds: number;
}

/** Cost to raise a module from `level` to `level + 1`. A wider module costs more, and makes more. */
export function upgradePrice(level: number, width = 1): UpgradePrice | null {
  const u = BALANCE.upgrades;
  if (level >= u.maxLevel) return null;
  const k = level - 1;
  return {
    credits: nice(growthCost(u.base.credits, u.growth.credits, k) * width),
    parts: Math.round(growthCost(u.base.parts, u.growth.parts, k) * width),
    seconds: Math.round(Math.min(u.maxSeconds, growthCost(u.base.seconds, u.growth.seconds, k))),
  };
}

/** Tier 1, 2 or 3. Each tier gives the module a new look. */
export function tierOf(level: number): number {
  return Math.min(3, 1 + Math.floor((level - 1) / BALANCE.upgrades.levelsPerTier));
}

/** Extra output from milestones, as a multiplier (1 = none). */
export function milestoneMult(levelsOwned: number): number {
  const { milestones, milestoneBonus } = BALANCE.economy;
  let m = 1;
  milestones.forEach((at, i) => {
    if (levelsOwned >= at) m += milestoneBonus[i];
  });
  return m;
}

/** The next milestone to aim for, or null when all are reached. */
export function nextMilestone(levelsOwned: number): { at: number; bonus: number } | null {
  const { milestones, milestoneBonus } = BALANCE.economy;
  const i = milestones.findIndex((at) => levelsOwned < at);
  return i < 0 ? null : { at: milestones[i], bonus: milestoneBonus[i] };
}

/** A wide module makes width x output, times a small merge bonus. */
export function widthMult(width: number): number {
  const b = BALANCE.economy.mergeBonus;
  return width * (b[Math.min(width, b.length - 1)] ?? 1);
}

/** Mood only ever helps: 0 below the start mood, up to the max bonus at 100. */
export function moodBonus(mood: number): number {
  const c = BALANCE.crew;
  const k = (mood - c.moodBonusFrom) / (100 - c.moodBonusFrom);
  return Math.max(0, Math.min(1, k)) * c.moodBonusMax;
}

/** Look up a per-level table, holding the last value past its end. */
export function byLevel<T>(table: readonly T[], level: number): T {
  return table[Math.max(0, Math.min(table.length - 1, level - 1))];
}

/** Clamp a time away to something sane: never negative, never longer than the max. */
export function safeAwayMs(lastTick: number, now: number): number {
  if (!Number.isFinite(lastTick) || !Number.isFinite(now)) return 0;
  const gap = now - lastTick;
  if (gap <= 0) return 0;
  return Math.min(gap, BALANCE.time.maxAwayDays * 24 * 3600 * 1000);
}
