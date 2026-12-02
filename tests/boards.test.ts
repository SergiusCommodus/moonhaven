import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { createNewState, type GameState } from '../src/core/state';
import * as R from '../src/core/rules';
import * as B from '../src/core/boards';
import { openCarePackage } from '../src/core/extras';

const T0 = Date.UTC(2026, 11, 7, 9); // a Monday morning
const SEC = 1000;
const MIN = 60 * SEC;
const DAY = 24 * 3600 * SEC;

function landed(): GameState {
  const s = createNewState(T0);
  R.orderRocket(s, T0);
  R.unloadRocket(s, T0 + 10 * MIN);
  return s;
}

function stock(s: GameState) {
  for (const k of Object.keys(s.pantry) as (keyof typeof s.pantry)[]) s.pantry[k] = 99;
  for (const k of Object.keys(s.meals) as (keyof typeof s.meals)[]) s.meals[k] = 99;
}

describe('supply desk', () => {
  it('still shows 3 orders that never expire', () => {
    const s = createNewState(T0);
    R.advance(s, T0);
    const ids = s.orders.map((o) => o.id);
    R.advance(s, T0 + 400 * DAY);
    expect(s.orders.length).toBe(3);
    expect(s.orders.map((o) => o.id)).toEqual(ids);
  });
});

describe('rocket window', () => {
  it('opens 4 to 6 slots with a departure clock when a rocket is unloaded', () => {
    const s = landed();
    const w = s.rocketWindow!;
    expect(w.slots.length).toBeGreaterThanOrEqual(4);
    expect(w.slots.length).toBeLessThanOrEqual(6);
    expect(w.departsAt - w.openedAt).toBe(BALANCE.rocketWindow.openSeconds * SEC);
    expect(R.orderRocket(s, T0 + 11 * MIN).ok).toBe(false);
  });

  it('partial loads still pay, and nothing is taken for empty slots', () => {
    const s = landed();
    stock(s);
    expect(B.loadSlot(s, 0, T0 + 11 * MIN).ok).toBe(true);
    expect(B.loadSlot(s, 0, T0 + 11 * MIN).ok).toBe(false);
    const c = s.credits;
    const pay = B.windowPayout(s);
    expect(pay.loaded).toBe(1);
    const r = B.departRocket(s, T0 + 12 * MIN);
    expect(r.ok).toBe(true);
    expect(s.credits).toBe(c + s.stats.creditsEarned - (s.stats.creditsEarned - pay.credits));
    expect(pay.credits).toBe(r.value!.credits);
    expect(s.rocket.status).toBe('home');
    expect(R.orderRocket(s, T0 + 13 * MIN).ok).toBe(true);
  });

  it('departs on its own when the clock runs out, even while closed', () => {
    const s = landed();
    stock(s);
    B.loadSlot(s, 1, T0 + 11 * MIN);
    const c = s.credits;
    R.advance(s, s.rocketWindow!.departsAt + 1);
    expect(s.rocket.status).toBe('home');
    expect(s.credits).toBeGreaterThan(c);
  });

  it('a full load pays a bonus and a stamp', () => {
    const s = landed();
    stock(s);
    s.rocketWindow!.slots.forEach((_, i) => B.loadSlot(s, i, T0 + 11 * MIN));
    const pay = B.windowPayout(s);
    expect(pay.full).toBe(true);
    expect(pay.parts).toBe(BALANCE.rocketWindow.fullParts + pay.slots * BALANCE.rocketWindow.partsPerSlot);
    expect(B.departRocket(s, T0 + 12 * MIN).stamps).toContain('rocket-full');
  });
});

describe('grand shipment', () => {
  it('opens weekly once unlocked, each crate pays, the last sends a Care Package and a rare stamp', () => {
    const s = createNewState(T0);
    R.advance(s, T0);
    expect(s.grand).toBeNull();
    R.gainXp(s, BALANCE.levels.xp[BALANCE.grand.unlockLevel - 1]);
    R.advance(s, T0 + 1000);
    const g = s.grand!;
    expect(g.crates.length).toBeGreaterThanOrEqual(BALANCE.grand.cratesMin);
    expect(g.crates.length).toBeLessThanOrEqual(BALANCE.grand.cratesMax);
    stock(s);
    const before = s.credits;
    expect(B.shipCrate(s, 0, T0 + 2000).ok).toBe(true);
    expect(s.credits).toBe(before + g.crates[0].credits);
    let last: ReturnType<typeof B.shipCrate> | null = null;
    for (let i = 1; i < g.crates.length; i++) last = B.shipCrate(s, i, T0 + 3000);
    expect(g.done).toBe(true);
    expect(last!.stamps).toContain('grand-1');
    expect(s.carePackages.length).toBe(1);
    expect(openCarePackage(s, s.carePackages[0].id).ok).toBe(true);
  });

  it('a new week brings a new shipment', () => {
    const s = createNewState(T0);
    R.gainXp(s, 5000);
    R.advance(s, T0);
    const w = s.grand!.week;
    R.advance(s, T0 + 7 * DAY);
    expect(s.grand!.week).toBe(w + 1);
  });
});

describe('collector stamps', () => {
  it('arrive on a fixed rhythm across every board', () => {
    const s = createNewState(T0);
    const got: string[] = [];
    for (let i = 0; i < BALANCE.orders.stampEvery * 2; i++) got.push(...B.countBoardOrder(s));
    expect(got).toEqual(['post-1', 'post-2']);
  });
});
