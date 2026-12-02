import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { createNewState, migrate, SAVE_VERSION, type GameState } from '../src/core/state';
import * as R from '../src/core/rules';
import * as C from '../src/core/crew';
import { tierOf } from '../src/core/economy';

const T0 = 1_700_000_000_000;
const HOUR = 3_600_000;

function twoGreenhouses(): GameState {
  const s = createNewState(T0);
  s.credits = 10_000;
  s.parts = 500;
  R.gainXp(s, 5000);
  // The starting greenhouse is at col 2, row 3. Put another right beside it.
  expect(R.build(s, 'greenhouse', 3, 3, T0).ok).toBe(true);
  R.advance(s, T0 + HOUR);
  return s;
}

describe('merging', () => {
  it('two greenhouses side by side merge into one wide greenhouse', () => {
    const s = twoGreenhouses();
    const [a, b] = s.modules.filter((m) => m.kind === 'greenhouse');
    R.plantAll(s, a.id, 'potato', T0 + HOUR);
    expect(R.mergePartners(s, a, T0 + HOUR).map((m) => m.id)).toEqual([b.id]);
    const r = R.mergeModules(s, a.id, b.id, T0 + HOUR);
    expect(r.ok).toBe(true);
    const wide = r.value!;
    expect(wide.width).toBe(2);
    expect(s.modules.filter((m) => m.kind === 'greenhouse').length).toBe(1);
    expect(wide.plots.length).toBe(R.plotsFor(wide.level, 2));
    // Crops that were growing keep growing.
    expect(wide.plots.filter((p) => p.crop === 'potato').length).toBe(BALANCE.modules.greenhouse.plots[0]);
    expect(r.stamps).toContain('merge-2');
    // Both tiles are still covered.
    expect(R.isTileFree(s, 2, 3)).toBe(false);
    expect(R.isTileFree(s, 3, 3)).toBe(false);
  });

  it('only same kind and level, side by side in a row, up to 3 wide', () => {
    const s = twoGreenhouses();
    const [a, b] = s.modules.filter((m) => m.kind === 'greenhouse');
    b.level = 2;
    expect(R.mergePartners(s, a, T0 + HOUR)).toEqual([]);
    expect(R.mergeHint(s, a, T0 + HOUR)).toMatch(/level 1/);
    b.level = 1;
    R.mergeModules(s, a.id, b.id, T0 + HOUR);
    expect(R.build(s, 'greenhouse', 4, 3, T0 + HOUR).ok).toBe(true);
    R.advance(s, T0 + 3 * HOUR);
    const wide = s.modules.find((m) => m.width === 2)!;
    const third = s.modules.find((m) => m.kind === 'greenhouse' && m.width === 1)!;
    expect(R.mergeModules(s, wide.id, third.id, T0 + 3 * HOUR).value!.width).toBe(3);
    expect(R.mergeHint(s, wide, T0 + 3 * HOUR)).toMatch(/wide/);
  });

  it('a wide solar farm earns more than two small ones', () => {
    const s = createNewState(T0);
    s.credits = 10_000;
    s.parts = 500;
    R.gainXp(s, 5000);
    R.build(s, 'solar', 0, 0, T0);
    R.build(s, 'solar', 1, 0, T0);
    R.advance(s, T0 + 10 * HOUR);
    for (const c of s.crew) c.assigned = null;
    const before = R.solarRatePerHour(s);
    const [a, b] = s.modules.filter((m) => m.kind === 'solar');
    R.mergeModules(s, a.id, b.id, T0 + 10 * HOUR);
    expect(R.solarRatePerHour(s)).toBeCloseTo(before * BALANCE.economy.mergeBonus[2]);
  });

  it('there is a visible path to tier 3', () => {
    expect(tierOf(1)).toBe(1);
    expect(tierOf(4)).toBe(2);
    expect(tierOf(7)).toBe(3);
    expect(tierOf(9)).toBe(3);
    const s = twoGreenhouses();
    const g = s.modules.find((m) => m.kind === 'greenhouse')!;
    let t = T0 + HOUR;
    while (g.level < 7) {
      expect(R.upgrade(s, g.id, t).ok).toBe(true);
      t += 5 * HOUR;
      R.advance(s, t);
    }
    expect(s.stamps).toContain('tier-3');
  });
});

describe('move mode', () => {
  it('moves a module for free to any spot it fits', () => {
    const s = twoGreenhouses();
    const c = s.credits;
    const g = s.modules.find((m) => m.kind === 'greenhouse' && m.col === 3)!;
    expect(R.moveModule(s, g.id, 1, 1).ok).toBe(false); // the habitat is there
    expect(R.moveModule(s, g.id, BALANCE.grid.pad.col, BALANCE.grid.pad.row).ok).toBe(false);
    expect(R.moveModule(s, g.id, 0, 4).ok).toBe(true);
    expect(s.credits).toBe(c);
    expect(R.isTileFree(s, 3, 3)).toBe(true);
  });

  it('a wide module needs all its tiles free', () => {
    const s = twoGreenhouses();
    const [a, b] = s.modules.filter((m) => m.kind === 'greenhouse');
    const wide = R.mergeModules(s, a.id, b.id, T0 + HOUR).value!;
    expect(R.moveModule(s, wide.id, 4, 4).ok).toBe(false); // would hang off the edge
    expect(R.moveModule(s, wide.id, 0, 4).ok).toBe(true);
    expect(R.isTileFree(s, 1, 4)).toBe(false);
  });
});

describe('save migration', () => {
  it('an old version 2 save loads into schema 3 cleanly', () => {
    const old = {
      version: 2,
      credits: 420,
      parts: 9,
      xp: 220,
      modules: [
        { id: 'm1', kind: 'habitat', col: 1, row: 1, level: 2, buildingUntil: null, upgradingUntil: null, plots: [], cooking: null },
        { id: 'm2', kind: 'greenhouse', col: 2, row: 3, level: 3, buildingUntil: null, upgradingUntil: null, plots: [{ crop: 'potato', plantedAt: T0, readyAt: T0 + 1 }], cooking: null },
      ],
      crew: [{ id: 'dot', mood: 40, lastHiAt: 0 }],
      rocket: { status: 'landed', launchedAt: 0, arrivesAt: 0, tripMs: 0, liftoffScore: null },
      stats: { harvested: { potato: 3 } },
    };
    const s = migrate(old, T0);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.colonyName).toBe('Moonhaven');
    expect(s.modules.every((m) => m.width === 1)).toBe(true);
    expect(s.modules[1].plots[0].crop).toBe('potato');
    expect(s.crew.find((c) => c.id === 'dot')!.mood).toBe(40);
    expect(s.crew.every((c) => c.assigned === null || typeof c.assigned === 'string')).toBe(true);
    expect(s.crew.every((c) => c.awayUntil === 0)).toBe(true);
    expect(s.rocketWindow).toBeNull();
    expect(s.carePackages).toEqual([]);
    // A rocket left "loading" without a window goes home safely.
    expect(migrate({ ...old, rocket: { ...old.rocket, status: 'loading' } }, T0).rocket.status).toBe('home');
    // Crew who should have arrived by this level show up on the next tick.
    R.advance(s, T0);
    expect(s.crew.length).toBeGreaterThan(3);
  });
});

describe('crew at work', () => {
  it('new crew arrive with colony levels', () => {
    const s = createNewState(T0);
    expect(s.crew.map((c) => c.id)).toEqual(['dot', 'gus', 'vera']);
    R.gainXp(s, BALANCE.levels.xp[2]);
    expect(s.crew.some((c) => c.id === 'rosie')).toBe(true);
  });

  it('mood is a bonus of 0 to 10 percent and never takes output below base', () => {
    const s = createNewState(T0);
    s.credits = 1000;
    R.build(s, 'solar', 0, 0, T0);
    R.advance(s, T0 + HOUR);
    const solar = s.modules.find((m) => m.kind === 'solar')!;
    const base = R.solarModuleRate(s, solar);
    for (const c of s.crew) c.assigned = null;
    const gus = s.crew.find((c) => c.id === 'gus')!;
    C.assign(s, 'gus', solar.id);
    gus.mood = 0;
    const sad = R.solarModuleRate(s, solar);
    expect(sad).toBeGreaterThanOrEqual(base);
    gus.mood = 100;
    const glad = R.solarModuleRate(s, solar);
    expect(glad).toBeCloseTo(base * (1 + BALANCE.crew.matchBonus + BALANCE.crew.moodBonusMax));
  });

  it('auto assign puts skills where they match, fill module fills empty spots', () => {
    const s = createNewState(T0);
    s.credits = 1000;
    R.build(s, 'solar', 0, 0, T0);
    R.advance(s, T0 + HOUR);
    const solar = s.modules.find((m) => m.kind === 'solar')!;
    C.autoAssign(s, T0 + HOUR);
    expect(s.crew.find((c) => c.id === 'gus')!.assigned).toBe(solar.id);
    expect(s.crew.find((c) => c.id === 'dot')!.assigned).toBe(s.modules.find((m) => m.kind === 'greenhouse')!.id);
    for (const c of s.crew) c.assigned = null;
    const r = C.fillModule(s, solar.id, T0 + HOUR);
    expect(r.ok).toBe(true);
    expect(C.workersIn(s, solar.id).map((c) => c.id)).toContain('gus');
    expect(C.workersIn(s, solar.id).length).toBe(Math.min(C.slotsOf(solar), 3));
  });

  it('needs show up only while playing, name their cause, and one tap fixes them', () => {
    const s = createNewState(T0);
    expect(C.maybeNeed(s, T0)).toBeNull(); // not in the first minutes
    s.playMs = 60 * 60_000;
    const c = C.maybeNeed(s, T0)!;
    expect(c.need).not.toBeNull();
    expect(C.needDef(c.need!.id)!.says.length).toBeGreaterThan(5);
    const mood = c.mood;
    const r = C.fixNeed(s, c.id);
    expect(r.ok).toBe(true);
    expect(c.need).toBeNull();
    expect(c.mood).toBe(Math.min(100, mood + BALANCE.crew.needMood));
    expect(r.stamps).toContain('need-first');
  });

  it('advance never creates needs (so nothing happens while the game is closed)', () => {
    const s = createNewState(T0);
    s.playMs = 60 * 60_000;
    R.advance(s, T0 + 100 * HOUR);
    expect(s.crew.every((c) => c.need === null)).toBe(true);
  });
});
