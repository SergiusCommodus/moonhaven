import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { createNewState, migrate, SAVE_VERSION } from '../src/core/state';
import * as R from '../src/core/rules';

const T0 = 1_700_000_000_000;

describe('the first minute', () => {
  it('a new colony has no name yet (asked on the loading screen) and no first-steps flag', () => {
    const s = createNewState(T0);
    expect(s.colonyName).toBe('');
    expect(s.tutorial.firstSteps).toBeFalsy();
  });

  it('plant, harvest, fill the first order and build a Solar Farm fit inside a minute', () => {
    const s = createNewState(T0);
    s.colonyName = 'Tranquil Acres';
    let t = T0 + 5_000;
    expect(R.plantAll(s, 'm2', 'potato', t).ok).toBe(true);
    t += BALANCE.crops.potato.firstGrowSeconds * 1000;
    expect(R.harvest(s, 'm2', t).ok).toBe(true);
    R.ensureOrders(s, t);
    const first = s.orders.find((o) => R.canFillOrder(s, o, t));
    expect(first).toBeTruthy();
    expect(R.fillOrder(s, first!.id, t).ok).toBe(true);
    expect(R.build(s, 'solar', 2, 1, t).ok).toBe(true);
    expect(t - T0).toBeLessThan(60_000);
  });

  it('older colonies skip the first-steps card and keep the name everyone knew', () => {
    const old = createNewState(T0) as unknown as Record<string, unknown>;
    old.version = 2;
    delete old.colonyName;
    (old.stats as { ordersFilled: number }).ordersFilled = 4;
    delete (old.tutorial as { firstSteps?: boolean }).firstSteps;
    const s = migrate(JSON.parse(JSON.stringify(old)), T0);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.colonyName).toBe('Moonhaven');
    expect(s.tutorial.firstSteps).toBe(true);
    expect(s.expeditions).toEqual([]);
    expect(s.incident).toBeNull();
    expect(s.moonMan.visits).toBe(0);
  });
});
