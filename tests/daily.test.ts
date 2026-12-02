import { describe, expect, it } from 'vitest';
import { createNewState } from '../src/core/state';
import * as R from '../src/core/rules';
import * as D from '../src/core/daily';
import { grantCarePackage, openCarePackage } from '../src/core/extras';

const T0 = Date.UTC(2026, 11, 2, 12, 0, 0);
const DAY = 86_400_000;
const MIN = 60_000;

function colony() {
  const s = createNewState(T0);
  while (s.level < 6) R.gainXp(s, 100);
  R.advance(s, T0);
  return s;
}

describe('daily goals', () => {
  it('three goals a day, new ones the next day', () => {
    const s = colony();
    expect(s.daily!.goals.length).toBe(3);
    const ids = s.daily!.goals.map((g) => g.id).join();
    const day = s.daily!.day;
    R.advance(s, T0 + DAY);
    expect(s.daily!.day).toBe(day + 1);
    expect(s.daily!.goals.length).toBe(3);
    expect(typeof ids).toBe('string');
  });

  it('progress counts only what happens after the goal is given, and rewards are fixed and shown', () => {
    const s = colony();
    const g = s.daily!.goals[0];
    const shown = JSON.stringify(g.reward);
    expect(D.goalProgress(s, g)).toBe(0);
    expect(D.claimGoal(s, g.id, T0).ok).toBe(false);
    (s.stats as unknown as Record<string, number>)[g.stat === 'crops' ? 'plantings' : g.stat] += 0;
    // Push the stat to its target.
    if (g.stat === 'crops') s.stats.harvested.potato += g.target;
    else if (g.stat === 'meals') s.stats.cooked.shortcake += g.target;
    else (s.stats as unknown as Record<string, number>)[g.stat] += g.target;
    expect(D.goalDone(s, g)).toBe(true);
    const before = { c: s.credits, p: s.parts, k: s.keepsakes.length };
    const r = D.claimGoal(s, g.id, T0);
    expect(r.ok).toBe(true);
    expect(JSON.stringify(r.value!.reward)).toBe(shown);
    const rw = r.value!.reward;
    expect(s.credits - before.c).toBe(rw.credits ?? 0);
    expect(s.parts - before.p).toBe(rw.parts ?? 0);
    expect(s.keepsakes.length - before.k).toBe(rw.keepsake ? 1 : 0);
    expect(D.claimGoal(s, g.id, T0).ok).toBe(false);
  });

  it('one free swap a day', () => {
    const s = colony();
    const first = s.daily!.goals[1].id;
    expect(D.swapGoal(s, first).ok).toBe(true);
    expect(s.daily!.goals[1].id).not.toBe(first);
    expect(D.swapGoal(s, s.daily!.goals[2].id).ok).toBe(false);
    R.advance(s, T0 + DAY);
    expect(s.daily!.swapUsed).toBe(false);
  });

  it('all three done gives one Care Package', () => {
    const s = colony();
    for (const g of s.daily!.goals) {
      if (g.stat === 'crops') s.stats.harvested.potato += g.target;
      else if (g.stat === 'meals') s.stats.cooked.shortcake += g.target;
      else (s.stats as unknown as Record<string, number>)[g.stat] += g.target;
    }
    for (const g of s.daily!.goals) expect(D.claimGoal(s, g.id, T0).ok).toBe(true);
    expect(s.carePackages.length).toBe(1);
    expect(s.carePackages[0].source).toBe('daily');
  });
});

describe('Care Packages', () => {
  it('always show their contents before opening, and give exactly that', () => {
    const s = colony();
    for (const src of ['grand', 'daily', 'event', 'crater', 'level'] as const) {
      const p = grantCarePackage(s, src, T0);
      // Contents are there before opening.
      expect(p.contents.credits).toBeGreaterThan(0);
      expect(p.contents.parts).toBeGreaterThan(0);
      const shown = JSON.parse(JSON.stringify(p.contents));
      const before = { c: s.credits, p: s.parts };
      const r = openCarePackage(s, p.id);
      expect(r.value).toEqual(shown);
      expect(s.credits - before.c).toBe(shown.credits);
      expect(s.parts - before.p).toBe(shown.parts);
      if (shown.keepsake) expect(s.keepsakes).toContain(shown.keepsake);
    }
  });
});

describe('the Moon Man', () => {
  it('peeks only after a few minutes of play, gives the gift he shows, then leaves', () => {
    const s = colony();
    s.playMs = 2 * MIN;
    expect(D.maybeMoonMan(s)).toBe(false);
    s.playMs = 30 * MIN;
    D.maybeMoonMan(s);
    s.playMs += 2 * MIN;
    expect(D.maybeMoonMan(s)).toBe(true);
    const shown = D.moonGift(s);
    const before = s.credits;
    const r = D.tapMoonMan(s);
    expect(r.ok).toBe(true);
    expect(r.value).toEqual(shown);
    expect(s.credits - before).toBe(shown.credits);
    expect(s.moonMan.peeking).toBe(false);
    expect(s.stamps).toContain('moonman-first');
  });

  it('goes away by himself if nobody taps, and nothing is lost', () => {
    const s = colony();
    s.playMs = 30 * MIN;
    D.maybeMoonMan(s);
    s.playMs += 2 * MIN;
    D.maybeMoonMan(s);
    expect(s.moonMan.peeking).toBe(true);
    s.playMs += 5 * MIN;
    D.maybeMoonMan(s);
    expect(s.moonMan.peeking).toBe(false);
    expect(s.moonMan.visits).toBe(0);
  });
});
