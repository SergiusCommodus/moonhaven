import { describe, expect, it } from 'vitest';
import { createNewState } from '../src/core/state';
import * as R from '../src/core/rules';
import * as V from '../src/core/rovers';

const T0 = 1_700_000_000_000;
const HOUR = 3_600_000;

function colony(level = 9) {
  const s = createNewState(T0);
  s.colonyName = 'Tranquil Acres';
  while (s.level < level) R.gainXp(s, 100);
  return s;
}

describe('rover expeditions', () => {
  it('sends a crew member out, fills the log line by line, and brings them home with finds and a letter', () => {
    const s = colony();
    const credits = s.credits;
    const r = V.sendRover(s, 'dot', 'tubes', T0);
    expect(r.ok).toBe(true);
    const e = r.value!;
    expect(e.returnsAt - e.startedAt).toBe(2 * HOUR);
    expect(e.letter).toContain('Tranquil Acres');
    // Away: not home, not working.
    expect(s.crew.find((c) => c.id === 'dot')!.awayUntil).toBe(e.returnsAt);
    expect(V.linesSoFar(e, T0).length).toBe(1);
    expect(V.linesSoFar(e, T0 + HOUR).length).toBeGreaterThan(1);
    expect(V.linesSoFar(e, T0 + HOUR).length).toBeLessThan(e.lines.length);
    expect(V.collectTrip(s, e.id, T0 + HOUR).ok).toBe(false);
    const back = V.collectTrip(s, e.id, T0 + 2 * HOUR);
    expect(back.ok).toBe(true);
    expect(s.credits).toBeGreaterThan(credits);
    expect(s.keepsakes).toContain('crystal');
    expect(s.stamps).toContain('rover-first');
    expect(s.crew.find((c) => c.id === 'dot')!.awayUntil).toBe(0);
  });

  it('what they bring is shown before they leave and is exactly what they bring', () => {
    const s = colony();
    const plan = V.plannedFinds(s, 'gus', V.route('probe')!);
    const e = V.sendRover(s, 'gus', 'probe', T0).value!;
    expect(e.finds).toEqual(plan);
  });

  it('one rover until level 8, and a crew member cannot go twice', () => {
    const s = colony(4);
    expect(V.sendRover(s, 'dot', 'ridge', T0).ok).toBe(true);
    expect(V.sendRover(s, 'gus', 'ridge', T0).ok).toBe(false);
    const s2 = colony(9);
    expect(V.sendRover(s2, 'dot', 'ridge', T0).ok).toBe(true);
    expect(V.sendRover(s2, 'dot', 'ridge', T0).ok).toBe(false);
    expect(V.sendRover(s2, 'gus', 'ridge', T0).ok).toBe(true);
  });

  it('routes wait for their colony level', () => {
    const s = colony(2);
    expect(V.sendRover(s, 'dot', 'farside', T0).ok).toBe(false);
  });

  it('nothing bad can happen: every possible trip pays and returns everyone', () => {
    for (const id of ['ridge', 'rille', 'tubes', 'probe', 'farside']) {
      const s = colony(10);
      const e = V.sendRover(s, 'vera', id, T0).value!;
      R.advance(s, e.returnsAt + 1);
      const before = s.credits;
      expect(V.collectTrip(s, e.id, e.returnsAt + 1).ok).toBe(true);
      expect(s.credits).toBeGreaterThan(before);
      expect(s.crew.every((c) => c.mood > 0)).toBe(true);
    }
  });
});
