/**
 * Daily goals and the Moon Man.
 *
 * Daily goals: three a day, new ones at local midnight, one free swap a day. Each
 * pays a fixed, shown reward (credits, parts, a stamp or decor). Never random.
 * Finishing all three gives a Care Package whose contents are shown before opening.
 *
 * The Moon Man: now and then, while the game is open, he peeks out from the edge of
 * the screen. Tap him for a small gift (shown on the button). He leaves after a
 * minute and a half if you are busy; nothing is lost.
 */
import { grantCarePackage, nextKeepsake } from './extras';
import { addCredits, award, rng, type Result } from './rules';
import type { DailyGoal, GameState } from './state';

const DAY = 86_400_000;
const MIN = 60_000;

/** Days since 2024-01-01 in the player's own time zone. */
export function dayNumber(now: number): number {
  const off = new Date(now).getTimezoneOffset() * MIN;
  return Math.floor((now - off - Date.UTC(2024, 0, 1)) / DAY);
}

/** When the next day starts (ms). */
export function nextDayAt(now: number): number {
  const off = new Date(now).getTimezoneOffset() * MIN;
  return (dayNumber(now) + 1) * DAY + Date.UTC(2024, 0, 1) + off;
}

interface GoalDef {
  id: string;
  /** Stat it counts. */
  stat: string;
  /** Target at level 1, grows a little with level. */
  base: number;
  perLevel: number;
  text: (n: number) => string;
  /** Only offered from this colony level. */
  level?: number;
  /** Only when a module of this kind is built. */
  needs?: 'galley' | 'solar';
}

const GOALS: GoalDef[] = [
  { id: 'harvest', stat: 'crops', base: 12, perLevel: 3, text: (n) => `Harvest ${n} crops` },
  { id: 'plant', stat: 'plantings', base: 10, perLevel: 3, text: (n) => `Plant ${n} seeds` },
  { id: 'orders', stat: 'boardOrders', base: 3, perLevel: 0.4, text: (n) => `Fill ${n} orders on any board` },
  { id: 'slots', stat: 'rocketSlotsLoaded', base: 3, perLevel: 0.3, text: (n) => `Load ${n} Rocket Window slots`, level: 2 },
  { id: 'hello', stat: 'hellos', base: 3, perLevel: 0.2, text: (n) => `Say hi to the crew ${n} times` },
  { id: 'needs', stat: 'needsFixed', base: 2, perLevel: 0.15, text: (n) => `Help the crew ${n} times`, level: 2 },
  { id: 'earn', stat: 'creditsEarned', base: 300, perLevel: 120, text: (n) => `Earn ${n} credits` },
  { id: 'meals', stat: 'meals', base: 2, perLevel: 0.3, text: (n) => `Cook ${n} meals`, needs: 'galley' },
  { id: 'rover', stat: 'expeditions', base: 1, perLevel: 0.05, text: (n) => (n > 1 ? `Bring home ${n} rover trips` : 'Bring home a rover trip'), level: 2 },
  { id: 'rocket', stat: 'rocketsLanded', base: 1, perLevel: 0.1, text: (n) => (n > 1 ? `Unload ${n} rockets` : 'Unload a rocket') },
  { id: 'crates', stat: 'cratesShipped', base: 2, perLevel: 0.2, text: (n) => `Ship ${n} Grand Shipment crates`, level: 3 },
];

export function statValue(state: GameState, stat: string): number {
  const st = state.stats as unknown as Record<string, unknown>;
  if (stat === 'crops') return Object.values(state.stats.harvested).reduce((a, b) => a + b, 0);
  if (stat === 'meals') return Object.values(state.stats.cooked).reduce((a, b) => a + b, 0);
  const v = st[stat];
  return typeof v === 'number' ? v : 0;
}

function offered(state: GameState): GoalDef[] {
  return GOALS.filter((g) => (!g.level || state.level >= g.level) && (!g.needs || state.modules.some((m) => m.kind === g.needs && m.buildingUntil === null)));
}

function target(state: GameState, g: GoalDef): number {
  const n = g.base + g.perLevel * Math.max(0, state.level - 1);
  if (g.stat === 'creditsEarned') return Math.round(n / 50) * 50;
  return Math.max(1, Math.round(n));
}

/** Rewards are fixed by slot: credits, parts, then a keepsake (or a bigger credit gift once they are all owned). */
function rewardFor(state: GameState, slot: number): DailyGoal['reward'] {
  const scale = 1 + Math.max(0, state.level - 1) * 0.15;
  if (slot === 0) return { credits: Math.round((60 * scale) / 5) * 5 };
  if (slot === 1) return { parts: Math.max(2, Math.round(2 * Math.sqrt(scale))) };
  const k = nextKeepsake(state, state.daily?.goals.map((g) => g.reward.keepsake ?? '') ?? []);
  return k ? { keepsake: k } : { credits: Math.round((100 * scale) / 5) * 5 };
}

function makeGoal(state: GameState, g: GoalDef, slot: number): DailyGoal {
  return { id: g.id, stat: g.stat, target: target(state, g), base: statValue(state, g.stat), text: g.text(target(state, g)), reward: rewardFor(state, slot), claimed: false };
}

/** New goals at local midnight. Safe to call any time. */
export function ensureDaily(state: GameState, now: number) {
  const day = dayNumber(now);
  if (state.daily && state.daily.day === day) return;
  const pool = offered(state);
  const r = rng(day * 7 + 3);
  const picks: GoalDef[] = [];
  const left = [...pool];
  while (picks.length < 3 && left.length) picks.push(left.splice(Math.floor(r() * left.length), 1)[0]);
  state.daily = { day, goals: [], swapUsed: false, bonusGiven: false };
  picks.forEach((g, i) => state.daily!.goals.push(makeGoal(state, g, i)));
}

export function goalProgress(state: GameState, g: DailyGoal): number {
  return Math.max(0, Math.min(g.target, statValue(state, g.stat) - g.base));
}

export function goalDone(state: GameState, g: DailyGoal): boolean {
  return goalProgress(state, g) >= g.target;
}

export function goalsReady(state: GameState): number {
  return (state.daily?.goals ?? []).filter((g) => !g.claimed && goalDone(state, g)).length;
}

export function claimGoal(state: GameState, id: string, now: number): Result<DailyGoal> {
  const g = state.daily?.goals.find((x) => x.id === id);
  if (!g) return { ok: false, reason: 'That goal is gone. New ones come at midnight.' };
  if (g.claimed) return { ok: false, reason: 'Already collected.' };
  if (!goalDone(state, g)) return { ok: false, reason: 'Not done yet.' };
  g.claimed = true;
  const rw = g.reward;
  if (rw.credits) addCredits(state, rw.credits);
  if (rw.parts) state.parts += rw.parts;
  if (rw.keepsake && !state.keepsakes.includes(rw.keepsake)) state.keepsakes.push(rw.keepsake);
  state.stats.goalsDone = (state.stats.goalsDone ?? 0) + 1;
  const stamps = [...award(state, 'goals-first')];
  if (rw.stamp) stamps.push(...award(state, rw.stamp));
  if (state.stats.goalsDone >= 20) stamps.push(...award(state, 'goals-20'));
  if (state.daily!.goals.every((x) => x.claimed) && !state.daily!.bonusGiven) {
    state.daily!.bonusGiven = true;
    grantCarePackage(state, 'daily', now);
  }
  return { ok: true, value: g, stamps };
}

/** One free swap a day for a goal you do not fancy. */
export function swapGoal(state: GameState, id: string): Result<DailyGoal> {
  const d = state.daily;
  if (!d) return { ok: false, reason: 'No goals yet.' };
  if (d.swapUsed) return { ok: false, reason: 'You used today’s free swap. New goals come at midnight.' };
  const i = d.goals.findIndex((x) => x.id === id);
  if (i < 0 || d.goals[i].claimed) return { ok: false, reason: 'That one cannot be swapped.' };
  const pool = offered(state).filter((g) => !d.goals.some((x) => x.id === g.id));
  if (!pool.length) return { ok: false, reason: 'No other goals to swap in today.' };
  const r = rng(d.day * 13 + i * 5 + 1);
  const g = pool[Math.floor(r() * pool.length)];
  const keep = d.goals[i].reward;
  d.goals[i] = { ...makeGoal(state, g, i), reward: keep };
  d.swapUsed = true;
  return { ok: true, value: d.goals[i] };
}

// ---------- The Moon Man ----------

export const MOON_MAN = {
  /** Play minutes before his first visit, and between visits. */
  firstAfterMinutes: 6,
  everyMinutes: 22,
  /** He waits this long for a tap. */
  staySeconds: 90,
};

export interface MoonGift {
  credits: number;
  parts: number;
  keepsake?: string;
}

/** What he is holding right now (shown on his button before you tap). */
export function moonGift(state: GameState): MoonGift {
  const v = state.moonMan.visits;
  const scale = 1 + Math.max(0, state.level - 1) * 0.12;
  if (v % 3 === 2) {
    const k = nextKeepsake(state);
    if (k) return { credits: 0, parts: 0, keepsake: k };
  }
  if (v % 3 === 1) return { credits: 0, parts: Math.max(1, Math.round(2 * Math.sqrt(scale))) };
  return { credits: Math.round((40 * scale) / 5) * 5, parts: 0 };
}

/** Maybe he peeks out. Call only from the open game's tick. */
export function maybeMoonMan(state: GameState): boolean {
  const mm = state.moonMan;
  if (mm.peeking) {
    if (state.playMs > mm.untilPlayMs) {
      mm.peeking = false;
      mm.nextPlayMs = state.playMs + MOON_MAN.everyMinutes * MIN * 0.5;
    }
    return false;
  }
  if (state.playMs < MOON_MAN.firstAfterMinutes * MIN) return false;
  if (!mm.nextPlayMs) mm.nextPlayMs = state.playMs + MIN;
  if (state.playMs < mm.nextPlayMs) return false;
  mm.peeking = true;
  mm.untilPlayMs = state.playMs + MOON_MAN.staySeconds * 1000;
  return true;
}

export function tapMoonMan(state: GameState): Result<MoonGift> {
  const mm = state.moonMan;
  if (!mm.peeking) return { ok: false, reason: 'He has gone back behind the crater.' };
  const gift = moonGift(state);
  mm.peeking = false;
  mm.visits++;
  const r = rng(mm.visits * 101);
  mm.nextPlayMs = state.playMs + MOON_MAN.everyMinutes * MIN * (0.8 + r() * 0.4);
  if (gift.credits) addCredits(state, gift.credits);
  if (gift.parts) state.parts += gift.parts;
  if (gift.keepsake && !state.keepsakes.includes(gift.keepsake)) state.keepsakes.push(gift.keepsake);
  state.stats.moonManGifts = (state.stats.moonManGifts ?? 0) + 1;
  const stamps = [...award(state, 'moonman-first')];
  if (state.stats.moonManGifts >= 10) stamps.push(...award(state, 'moonman-10'));
  return { ok: true, value: gift, stamps };
}
