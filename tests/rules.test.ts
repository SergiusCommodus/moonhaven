import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { createNewState, migrate } from '../src/core/state';
import { buildPrice } from '../src/core/economy';
import * as R from '../src/core/rules';

const T0 = 1_700_000_000_000;
const SEC = 1000;
const HOUR = 3600 * SEC;

function fresh() {
  return createNewState(T0);
}
const gh = (s: ReturnType<typeof fresh>) => s.modules.find((m) => m.kind === 'greenhouse')!;

describe('crops', () => {
  it('first potatoes grow fast, later ones take the normal time', () => {
    const s = fresh();
    expect(R.plantAll(s, gh(s).id, 'potato', T0).ok).toBe(true);
    expect(gh(s).plots[0].readyAt - T0).toBe(BALANCE.crops.potato.firstGrowSeconds * SEC);
    const first = BALANCE.crops.potato.firstGrowSeconds;
    expect(R.harvest(s, gh(s).id, T0 + (first - 1) * SEC).ok).toBe(false);
    const h = R.harvest(s, gh(s).id, T0 + first * SEC);
    expect(h.ok).toBe(true);
    expect(s.pantry.potato).toBe(2);
    expect(h.stamps).toContain('harvest-potato');
    R.plantAll(s, gh(s).id, 'potato', T0 + (first + 1) * SEC);
    const grow = gh(s).plots[0].readyAt - (T0 + (first + 1) * SEC);
    expect(grow).toBeGreaterThanOrEqual((BALANCE.crops.potato.growSeconds * SEC) / (1 + BALANCE.crew.moodBonusMax) - 1);
    expect(grow).toBeLessThanOrEqual(BALANCE.crops.potato.growSeconds * SEC);
  });

  it('ready crops wait forever', () => {
    const s = fresh();
    R.plantAll(s, gh(s).id, 'potato', T0);
    expect(R.harvest(s, gh(s).id, T0 + 400 * 24 * HOUR).ok).toBe(true);
  });

  it('locked crop cannot be planted until upgrade', () => {
    const s = fresh();
    expect(R.plantAll(s, gh(s).id, 'pumpkin', T0).ok).toBe(false);
  });
});

describe('idle earning', () => {
  it('fills to the cap and stops, nothing lost', () => {
    const s = fresh();
    s.credits = 1000;
    expect(R.build(s, 'solar', 0, 0, T0).ok).toBe(true);
    const done = s.modules.find((m) => m.kind === 'solar')!.buildingUntil!;
    R.advance(s, done + 1 * HOUR);
    expect(Math.round(s.solarBank)).toBe(BALANCE.modules.solar.creditsPerHour[0]);
    R.advance(s, done + 100 * HOUR);
    expect(s.solarBank).toBe(R.solarCap(s));
    const before = s.credits;
    expect(R.collectSolar(s).value).toBe(R.solarCap(s));
    expect(s.credits).toBe(before + R.solarCap(s));
  });

  it('a clock moving backwards never removes anything', () => {
    const s = fresh();
    s.solarBank = 50;
    s.lastTick = T0 + HOUR;
    R.advance(s, T0);
    expect(s.solarBank).toBe(50);
  });
});

describe('crew', () => {
  it('cheery crew are a little faster, sleepy crew are never slower, and mood comes back', () => {
    const s = fresh();
    expect(R.jobSpeed(s, 'engineer')).toBeLessThan(1);
    R.crewByJob(s, 'engineer').mood = 100;
    expect(R.jobSpeed(s, 'engineer')).toBeCloseTo(1 / (1 + BALANCE.crew.moodBonusMax));
    R.crewByJob(s, 'engineer').mood = 10;
    expect(R.jobSpeed(s, 'engineer')).toBe(1);
    R.advance(s, T0 + 10 * HOUR);
    expect(R.crewByJob(s, 'engineer').mood).toBe(100);
  });
});

describe('building', () => {
  it('cannot build on the pad or a taken tile, and costs are paid', () => {
    const s = fresh();
    const { pad } = BALANCE.grid;
    expect(R.build(s, 'solar', pad.col, pad.row, T0).ok).toBe(false);
    expect(R.build(s, 'solar', 1, 1, T0).ok).toBe(false);
    const c = s.credits;
    expect(R.build(s, 'solar', 0, 0, T0).ok).toBe(true);
    expect(s.credits).toBe(c - buildPrice('solar', 0)!.credits);
  });

  it('upgrades finish over time and add greenhouse plots', () => {
    const s = fresh();
    s.credits = 1000;
    s.parts = 50;
    const g = gh(s);
    expect(R.upgrade(s, g.id, T0).ok).toBe(true);
    R.advance(s, T0 + 1 * HOUR);
    expect(g.level).toBe(2);
    expect(g.plots.length).toBe(BALANCE.modules.greenhouse.plots[1]);
  });
});

describe('rockets', () => {
  it('always arrives, liftoff speeds it up, cargo unloads', () => {
    const s = fresh();
    expect(R.orderRocket(s, T0).ok).toBe(true);
    expect(R.orderRocket(s, T0).ok).toBe(false);
    const trip = s.rocket.arrivesAt - T0;
    R.applyLiftoff(s, 1, T0);
    expect(s.rocket.arrivesAt - T0).toBe(trip - Math.round(trip * BALANCE.rocket.liftoff.maxSpeedup));
    expect(R.unloadRocket(s, T0).ok).toBe(false);
    const u = R.unloadRocket(s, T0 + trip);
    expect(u.value).toEqual(BALANCE.rocket.cargo);
    // After unloading, the rocket waits on the pad with cargo slots (the Rocket Window).
    expect(s.rocket.status).toBe('loading');
    expect(s.rocketWindow!.slots.length).toBeGreaterThanOrEqual(BALANCE.rocketWindow.slotsMin);
  });

  it('real launch doubles cargo for 24 hours and drops a pod', () => {
    const s = fresh();
    const r = R.receiveRealLaunch(s, { id: 'L1', vehicle: 'Falcon 9', at: T0 }, T0);
    expect(r.ok).toBe(true);
    expect(R.receiveRealLaunch(s, { id: 'L1', vehicle: 'Falcon 9', at: T0 }, T0).ok).toBe(false);
    R.orderRocket(s, T0 + HOUR);
    const u = R.unloadRocket(s, T0 + 2 * HOUR);
    expect(u.value!.credits).toBe(BALANCE.rocket.cargo.credits * 2);
    expect(R.cargoMultiplier(s, T0 + 25 * HOUR)).toBe(1);
    expect(R.collectPod(s, s.pods[0].id, T0).ok).toBe(false);
    expect(R.collectPod(s, s.pods[0].id, T0 + HOUR).ok).toBe(true);
  });
});

describe('galley', () => {
  it('cooks a meal and serving cheers everyone', () => {
    const s = fresh();
    s.credits = 1000;
    s.parts = 50;
    R.gainXp(s, 500);
    expect(R.build(s, 'galley', 0, 4, T0).ok).toBe(true);
    const g = s.modules.find((m) => m.kind === 'galley')!;
    R.advance(s, T0 + HOUR);
    s.pantry.potato = 3;
    expect(R.cook(s, g.id, 'fries', T0 + HOUR).ok).toBe(true);
    expect(R.collectMeal(s, g.id, T0 + 2 * HOUR).ok).toBe(true);
    for (const c of s.crew) c.mood = 20;
    expect(R.serveMeal(s, 'fries').ok).toBe(true);
    expect(s.crew[0].mood).toBe(20 + BALANCE.crew.mealMood);
  });
});

describe('save migration', () => {
  it('fills missing fields and survives junk', () => {
    expect(migrate(null, T0).credits).toBe(BALANCE.start.credits);
    const m = migrate({ credits: 5, pantry: { potato: 2 } }, T0);
    expect(m.credits).toBe(5);
    expect(m.pantry.potato).toBe(2);
    expect(m.pantry.pumpkin).toBe(0);
    expect(m.modules.length).toBe(2);
    expect(m.level).toBe(1);
  });

  it('gives older colonies a fair level without a celebration', () => {
    const m = migrate({ credits: 5, stats: { harvested: { potato: 10, lettuce: 10 }, rocketsLanded: 4 }, modules: [] }, T0);
    expect(m.xp).toBe(10 * 1 + 10 * 3 + 4 * BALANCE.xp.rocket);
    expect(m.level).toBeGreaterThan(1);
    expect(m.pendingLevelUps).toEqual([]);
  });
});

describe('colony level', () => {
  it('levels up with gifts and queues the celebration', () => {
    const s = fresh();
    const c = s.credits;
    R.gainXp(s, BALANCE.levels.xp[2]);
    expect(s.level).toBe(3);
    expect(s.pendingLevelUps).toEqual([2, 3]);
    expect(s.credits).toBe(c + R.levelReward(2).credits + R.levelReward(3).credits);
    expect(R.takeLevelUp(s)).toBe(2);
  });

  it('locks crops and buildings until the right level', () => {
    const s = fresh();
    expect(R.plantAll(s, gh(s).id, 'lettuce', T0).ok).toBe(false);
    s.credits = 5000;
    s.parts = 100;
    expect(R.build(s, 'galley', 0, 4, T0).ok).toBe(false);
    R.gainXp(s, BALANCE.levels.xp[1]);
    expect(R.plantAll(s, gh(s).id, 'lettuce', T0).ok).toBe(true);
    expect(R.unlocksAt(3)).toContain('The Galley');
  });
});

describe('earth orders', () => {
  it('always has orders, the first is two potatoes, and filling pays', () => {
    const s = fresh();
    R.advance(s, T0);
    expect(s.orders.length).toBe(BALANCE.orders.slots);
    const first = s.orders.find((o) => o.items[0].id === 'potato')!;
    expect(R.fillOrder(s, first.id, T0).ok).toBe(false);
    s.pantry.potato = 2;
    const c = s.credits;
    const r = R.fillOrder(s, first.id, T0);
    expect(r.ok).toBe(true);
    expect(r.stamps).toContain('order-first');
    expect(s.pantry.potato).toBe(0);
    expect(s.credits).toBeGreaterThanOrEqual(c + first.credits);
    expect(s.orders.length).toBe(BALANCE.orders.slots);
    const fresh2 = s.orders.find((o) => o.readyAt > T0)!;
    expect(fresh2.readyAt).toBe(T0 + BALANCE.orders.refillSeconds * SEC);
  });

  it('swapping an order costs nothing', () => {
    const s = fresh();
    R.advance(s, T0);
    const c = s.credits;
    expect(R.swapOrder(s, s.orders[1].id, T0).ok).toBe(true);
    expect(s.credits).toBe(c);
    expect(s.orders.length).toBe(BALANCE.orders.slots);
  });
});

describe('mail', () => {
  it('arrives after a while and brings a gift', () => {
    const s = fresh();
    expect(R.openMail(s, T0).ok).toBe(false);
    const t = T0 + BALANCE.mail.firstSeconds * SEC;
    const p = s.parts;
    const r = R.openMail(s, t);
    expect(r.ok).toBe(true);
    expect(s.parts).toBeGreaterThan(p);
    expect(R.mailReady(s, t + 1000)).toBe(false);
    expect(R.mailReady(s, t + BALANCE.mail.everySeconds * SEC)).toBe(true);
  });
});
