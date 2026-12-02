import { describe, expect, it } from 'vitest';

// A tiny in-memory localStorage for Node.
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: (i: number) => [...mem.keys()][i] ?? null,
  get length() {
    return mem.size;
  },
} as Storage;
import { createNewState } from '../src/core/state';
import { LocalFriendService, LocalLeaderboardService, POSTCARDS, SAMPLE_FRIENDS, weekStartOf } from '../src/services/social';

const T0 = Date.UTC(2026, 11, 2, 12);

describe('friends layer (local sample data)', () => {
  it('has a few sample friends with read-only colonies', async () => {
    const f = new LocalFriendService(SAMPLE_FRIENDS, () => T0);
    const list = await f.listFriends();
    expect(list.length).toBeGreaterThanOrEqual(3);
    const c = await f.getColony(list[0].id);
    expect(c?.modules.length).toBeGreaterThan(0);
  });

  it('a wave is once a day per friend', async () => {
    localStorage.clear();
    let t = T0;
    const f = new LocalFriendService(SAMPLE_FRIENDS, () => t);
    expect(await f.leaveAction('f-june', 'wave')).toBe(true);
    expect(await f.leaveAction('f-june', 'wave')).toBe(false);
    t += 86_400_000;
    expect(await f.leaveAction('f-june', 'wave')).toBe(true);
  });

  it('postcards are preset ids only', async () => {
    const f = new LocalFriendService(SAMPLE_FRIENDS, () => T0);
    expect(await f.sendPostcard('f-june', 'hello')).toBe(true);
    expect(await f.sendPostcard('f-june', 'anything I like' as keyof typeof POSTCARDS)).toBe(false);
  });

  it('the weekly crew board has a sample crew of 5 and counts your week only', async () => {
    localStorage.clear();
    const s = createNewState(T0);
    s.stats.boardOrders = 100;
    const lb = new LocalLeaderboardService();
    const b1 = await lb.crewWeek(s, T0);
    expect(b1.members.length).toBe(5);
    expect(b1.members.find((m) => m.you)!.points).toBe(0);
    s.stats.boardOrders += 3;
    const b2 = await lb.crewWeek(s, T0 + 1000);
    expect(b2.members.find((m) => m.you)!.points).toBe(30);
    expect(b2.weekEnd - b2.weekStart).toBe(7 * 86_400_000);
    expect(weekStartOf(T0)).toBeLessThanOrEqual(T0);
  });
});
