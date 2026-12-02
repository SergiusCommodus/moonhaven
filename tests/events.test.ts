import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { EVENTS } from '../src/config/events';
import { createNewState } from '../src/core/state';
import * as R from '../src/core/rules';
import * as E from '../src/core/events';
import { grantCarePackage } from '../src/core/extras';

const DEC5 = new Date(2026, 11, 5, 12).getTime();
const FEB1 = new Date(2027, 1, 1, 12).getTime();

describe('holiday events', () => {
  it('are data rows with dates: the sample runs in December 2026 only', () => {
    expect(E.activeEvents(DEC5).map((e) => e.id)).toContain('starlight-2026');
    expect(E.activeEvents(FEB1).length).toBe(0);
  });

  it('count only what happens during the event and pay their shown rewards, then a package and a rare stamp', () => {
    const s = createNewState(DEC5);
    s.stats.harvested.potato = 500; // before the event: does not count
    R.advance(s, DEC5);
    const ev = EVENTS[0];
    expect(E.eventGoalProgress(s, ev, 0)).toBe(0);
    s.stats.harvested.potato += 30;
    s.stats.boardOrders += 8;
    s.stats.hellos += 10;
    s.stats.expeditions += 2;
    for (let i = 0; i < ev.goals.length; i++) {
      const r = E.claimEventGoal(s, ev.id, i, DEC5);
      expect(r.ok).toBe(true);
      if (ev.goals[i].reward.keepsake) expect(s.keepsakes).toContain(ev.goals[i].reward.keepsake);
    }
    const pkg = s.carePackages.find((p) => p.source === 'event')!;
    expect(pkg.contents.stamp).toBe('event-starlight');
  });
});

describe('New Crater', () => {
  function bigColony() {
    const T = DEC5;
    const s = createNewState(T);
    s.colonyName = 'Tranquil Acres';
    while (s.level < BALANCE.prestige.unlockLevel) R.gainXp(s, 500);
    s.credits = 99_999;
    s.parts = 999;
    R.build(s, 'solar', 0, 0, T);
    R.advance(s, T + 10 * 3_600_000);
    s.stamps.push('level-5');
    s.keepsakes.push('gnome');
    grantCarePackage(s, 'grand', T);
    return s;
  }

  it('is locked until level 15', () => {
    const s = createNewState(DEC5);
    expect(E.foundNewCrater(s, DEC5).ok).toBe(false);
  });

  it('carries over exactly what the confirm screen says', () => {
    const s = bigColony();
    const crew = s.crew.map((c) => c.id);
    const stamps = s.stamps.length;
    const keeps = [...s.keepsakes];
    const pkgs = s.carePackages.length;
    const mods = s.modules.length;
    const plan = E.craterPlan(s);
    expect(plan.keeps.join(' ')).toContain(`${crew.length} crew`);
    expect(plan.keeps.join(' ')).toContain('+10%');
    const r = E.foundNewCrater(s, DEC5 + 11 * 3_600_000, 'New Hope');
    expect(r.ok).toBe(true);
    // Keeps
    expect(s.craters).toBe(1);
    expect(s.crew.map((c) => c.id)).toEqual(crew);
    expect(s.stamps.length).toBeGreaterThanOrEqual(stamps);
    expect(s.stamps).toContain('crater-1');
    for (const k of keeps) expect(s.keepsakes).toContain(k);
    expect(s.carePackages.length).toBe(pkgs + 1); // plus the welcome basket
    expect(s.colonyName).toBe('New Hope');
    expect(R.pioneerMult(s)).toBeCloseTo(1.1);
    // Old colony kept as a snapshot
    expect(s.snapshots.length).toBe(1);
    expect(s.snapshots[0].modules.length).toBe(mods);
    expect(s.snapshots[0].name).toBe('Tranquil Acres');
    // Fresh
    expect(s.level).toBe(1);
    expect(s.modules.length).toBe(2);
    expect(s.credits).toBe(BALANCE.start.credits);
    expect(s.parts).toBe(BALANCE.start.parts);
    // Still a valid colony that runs.
    R.advance(s, DEC5 + 12 * 3_600_000);
    expect(R.plantAll(s, 'm2', 'potato', DEC5 + 12 * 3_600_000).ok).toBe(true);
  });

  it('a second crater gives +20%', () => {
    const s = bigColony();
    E.foundNewCrater(s, DEC5 + 11 * 3_600_000);
    while (s.level < BALANCE.prestige.unlockLevel) R.gainXp(s, 500);
    E.foundNewCrater(s, DEC5 + 12 * 3_600_000);
    expect(s.craters).toBe(2);
    expect(R.pioneerMult(s)).toBeCloseTo(1.2);
    expect(s.snapshots.length).toBe(2);
  });

  it('waits for the rover to come home', () => {
    const s = bigColony();
    s.expeditions.push({ id: 'x', crewId: 'dot', routeId: 'ridge', startedAt: 0, returnsAt: DEC5 * 2, lines: [], finds: { credits: 1, parts: 0 }, letter: '', done: false });
    expect(E.foundNewCrater(s, DEC5).ok).toBe(false);
  });
});
