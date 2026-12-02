import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import * as E from '../src/core/economy';
import { steadyElapsed } from '../src/core/clock';
import { createNewState } from '../src/core/state';
import * as R from '../src/core/rules';
import { analytics } from '../src/services/analytics';

const T0 = 1_700_000_000_000;
const HOUR = 3_600_000;

describe('cost formula', () => {
  it('next cost = base x rate ^ owned', () => {
    expect(E.growthCost(100, 1.07, 0)).toBe(100);
    expect(E.growthCost(100, 1.07, 3)).toBeCloseTo(100 * 1.07 ** 3);
    const def = BALANCE.modules.solar;
    for (let n = 0; n < def.maxCount; n++) {
      expect(E.buildPrice('solar', n)!.credits).toBe(E.nice(def.build.credits * def.build.rate ** n));
    }
    expect(E.buildPrice('solar', def.maxCount)).toBeNull();
  });

  it('costs climb with every one owned and the free ones cost nothing', () => {
    expect(E.buildPrice('greenhouse', 0)).toEqual({ credits: 0, parts: 0 });
    const a = E.buildPrice('greenhouse', 1)!;
    const b = E.buildPrice('greenhouse', 2)!;
    expect(b.credits).toBeGreaterThan(a.credits);
  });

  it('upgrades climb by level, wide modules cost more, and stop at the top', () => {
    const l1 = E.upgradePrice(1)!;
    const l2 = E.upgradePrice(2)!;
    expect(l2.credits).toBeGreaterThan(l1.credits);
    expect(E.upgradePrice(1, 3)!.credits).toBe(E.nice(BALANCE.upgrades.base.credits * 3));
    expect(E.upgradePrice(BALANCE.upgrades.maxLevel)).toBeNull();
    for (let l = 1; l < BALANCE.upgrades.maxLevel; l++) expect(E.upgradePrice(l)!.seconds).toBeLessThanOrEqual(BALANCE.upgrades.maxSeconds);
  });

  it('milestones at 10, 25 and 50 add up', () => {
    const [a, b, c] = BALANCE.economy.milestoneBonus;
    expect(E.milestoneMult(9)).toBe(1);
    expect(E.milestoneMult(10)).toBeCloseTo(1 + a);
    expect(E.milestoneMult(25)).toBeCloseTo(1 + a + b);
    expect(E.milestoneMult(50)).toBeCloseTo(1 + a + b + c);
    expect(E.nextMilestone(12)).toEqual({ at: 25, bonus: b });
  });

  it('output = base x count x bonuses', () => {
    const s = createNewState(T0);
    s.modules.push({ ...s.modules[0], id: 'sa', kind: 'solar', col: 0, row: 0, level: 1, buildingUntil: null, plots: [] });
    const one = R.solarRatePerHour(s);
    expect(one).toBeCloseTo(BALANCE.modules.solar.creditsPerHour[0]);
    s.modules.push({ ...s.modules[0], id: 'sb', kind: 'solar', col: 1, row: 0, level: 1, buildingUntil: null, plots: [] });
    expect(R.solarRatePerHour(s)).toBeCloseTo(one * 2);
    s.craters = 1;
    expect(R.solarRatePerHour(s)).toBeCloseTo(one * 2 * (1 + BALANCE.prestige.pioneerBonus));
  });

  it('mood is a bonus from 0 to 10 percent, never below normal', () => {
    expect(E.moodBonus(0)).toBe(0);
    expect(E.moodBonus(BALANCE.crew.moodBonusFrom)).toBe(0);
    expect(E.moodBonus(100)).toBeCloseTo(BALANCE.crew.moodBonusMax);
    for (let m = 0; m <= 100; m += 5) {
      expect(E.moodBonus(m)).toBeGreaterThanOrEqual(0);
      expect(E.moodBonus(m)).toBeLessThanOrEqual(BALANCE.crew.moodBonusMax);
    }
  });
});

describe('offline earnings', () => {
  it('never negative, never longer than the max, never NaN', () => {
    expect(E.safeAwayMs(T0, T0 - HOUR)).toBe(0);
    expect(E.safeAwayMs(T0, T0 + HOUR)).toBe(HOUR);
    expect(E.safeAwayMs(T0, T0 + 1e12)).toBe(BALANCE.time.maxAwayDays * 24 * HOUR);
    expect(E.safeAwayMs(NaN, T0)).toBe(0);
  });

  it('solar earnings stop at the idle cap', () => {
    const s = createNewState(T0);
    s.credits = 1000;
    R.build(s, 'solar', 0, 0, T0);
    R.advance(s, T0 + 1000 * HOUR);
    expect(s.solarBank).toBeCloseTo(R.solarRatePerHour(s) * BALANCE.idle.capHours, 0);
  });

  it('a wall clock jump while playing is ignored, a resync after the background counts', () => {
    const a = { wall: T0, mono: 1000 };
    const jumpAhead = { wall: T0 + 5 * HOUR, mono: 61_000 };
    expect(steadyElapsed(a, jumpAhead, false)).toEqual({ elapsed: 60_000, jumped: true });
    expect(steadyElapsed(a, jumpAhead, true).elapsed).toBe(5 * HOUR);
    const back = { wall: T0 - HOUR, mono: 2000 };
    expect(steadyElapsed(a, back, true).elapsed).toBe(0);
  });
});

describe('analytics stub', () => {
  it('keeps typed events in a local buffer', () => {
    analytics.clear();
    analytics.track('tutorial_step', { step: 'plant', ms: 1200 });
    analytics.track('order_filled', { board: 'supply', credits: 30 });
    expect(analytics.count('tutorial_step')).toBe(1);
    expect(analytics.recent().at(-1)!.name).toBe('order_filled');
  });
});
