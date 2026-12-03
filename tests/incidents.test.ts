import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { INCIDENTS } from '../src/config/incidents';
import { createNewState, type GameState } from '../src/core/state';
import * as R from '../src/core/rules';
import * as I from '../src/core/incidents';

const T0 = 1_700_000_000_000;
const MIN = 60_000;

function colony(sessions: number): GameState {
  const s = createNewState(T0);
  s.sessions = sessions;
  s.credits = 10_000;
  s.parts = 100;
  R.gainXp(s, 2000);
  R.build(s, 'solar', 4, 4, T0);
  R.advance(s, T0 + 60 * MIN);
  s.playMs = 60 * MIN;
  return s;
}

describe('gentle mishaps', () => {
  it('never happen in the first session, however long it lasts', () => {
    const s = colony(1);
    for (let m = 0; m < 600; m++) {
      s.playMs += MIN;
      expect(I.maybeIncident(s, T0 + m * MIN, m * MIN)).toBeNull();
    }
    expect(s.incident).toBeNull();
  });

  it('never start while the game is closed: advance() alone never makes one', () => {
    const s = colony(5);
    for (let h = 0; h < 24 * 14; h++) R.advance(s, T0 + h * 60 * MIN);
    expect(s.incident).toBeNull();
    expect(s.log.length).toBe(0);
  });

  it('start in a later session after a few minutes, one at a time', () => {
    const s = colony(2);
    expect(I.maybeIncident(s, T0, 1 * MIN)).toBeNull();
    const def = I.maybeIncident(s, T0, 5 * MIN);
    expect(def).not.toBeNull();
    expect(s.incident).not.toBeNull();
    s.playMs += 999 * MIN;
    expect(I.maybeIncident(s, T0, 500 * MIN)).toBeNull();
  });

  it('every mishap can be fixed with taps and ends with cheer and a log line', () => {
    for (const d of INCIDENTS) {
      const s = colony(3);
      for (const c of s.crew) c.mood = 50;
      expect(I.startIncident(s, d.id, T0)).not.toBeNull();
      let end = null;
      for (let i = 0; i < d.taps; i++) end = I.tapIncident(s, T0 + i).value ?? end;
      expect(end).not.toBeNull();
      expect(end!.helped).toBe(true);
      expect(s.incident).toBeNull();
      expect(s.log.at(-1)!.text).toBe(d.helped);
      for (const c of s.crew) expect(c.mood).toBe(50 + BALANCE.incidents.moodHelped);
      expect(s.stamps).toContain('incident-first');
    }
  });

  it('ignoring one only means it takes longer: it still ends kindly', () => {
    const s = colony(3);
    for (const c of s.crew) c.mood = 40;
    I.startIncident(s, 'meteors', T0);
    R.advance(s, T0 + 2 * MIN);
    expect(s.incident).not.toBeNull();
    R.advance(s, T0 + 60 * MIN);
    expect(s.incident).toBeNull();
    expect(s.log.at(-1)!.icon).toBe('meteor');
    for (const c of s.crew) expect(c.mood).toBeGreaterThan(40);
  });

  it('dusty panels slow only their own Solar Farm a little, and only until swept', () => {
    const s = colony(3);
    const solar = s.modules.find((m) => m.kind === 'solar')!;
    const before = R.solarModuleRate(s, solar);
    I.startIncident(s, 'dust', T0);
    expect(s.incident!.moduleId).toBe(solar.id);
    expect(R.solarModuleRate(s, solar)).toBeCloseTo(before * 0.85);
    for (let i = 0; i < 3; i++) I.tapIncident(s, T0);
    // Back to full pace (a touch more, since the cheer lifts the crew bonus).
    expect(R.solarModuleRate(s, solar)).toBeGreaterThanOrEqual(before);
  });

  it('the moon kitten gives its own stamp', () => {
    const s = colony(3);
    I.startIncident(s, 'kitten', T0);
    for (let i = 0; i < 3; i++) I.tapIncident(s, T0);
    expect(s.stamps).toContain('moon-kitten');
  });
});
