/**
 * Holiday events and New Crater (prestige).
 */
import { BALANCE } from '../config/balance';
import { EVENTS, type EventDef } from '../config/events';
import { statValue } from './daily';
import { grantCarePackage } from './extras';
import { addLog } from './incidents';
import { addCredits, award, type Result } from './rules';
import { autoAssign } from './crew';
import { createNewState, type ColonySnapshot, type GameState } from './state';

// ---------- Events ----------

function localDay(ymd: string, endOfDay: boolean): number {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0).getTime();
}

export function eventStart(e: EventDef) {
  return localDay(e.start, false);
}

export function eventEnd(e: EventDef) {
  return localDay(e.end, true);
}

export function activeEvents(now: number, list = EVENTS): EventDef[] {
  return list.filter((e) => now >= eventStart(e) && now <= eventEnd(e));
}

/** Start tracking an event the first time the colony sees it. */
export function ensureEvents(state: GameState, now: number) {
  for (const e of activeEvents(now)) {
    if (state.events[e.id]) continue;
    const base: Record<string, number> = {};
    for (const g of e.goals) base[g.stat] = statValue(state, g.stat);
    state.events[e.id] = { base, claimed: [] };
  }
}

export function eventGoalProgress(state: GameState, e: EventDef, i: number): number {
  const p = state.events[e.id];
  const g = e.goals[i];
  if (!p || !g) return 0;
  return Math.max(0, Math.min(g.target, statValue(state, g.stat) - (p.base[g.stat] ?? 0)));
}

export function eventReady(state: GameState, now: number): number {
  let n = 0;
  for (const e of activeEvents(now)) {
    const p = state.events[e.id];
    if (!p) continue;
    e.goals.forEach((g, i) => {
      if (!p.claimed.includes(i) && eventGoalProgress(state, e, i) >= g.target) n++;
    });
  }
  return n;
}

export function claimEventGoal(state: GameState, eventId: string, i: number, now: number): Result<{ final: boolean }> {
  const e = EVENTS.find((x) => x.id === eventId);
  if (!e) return { ok: false, reason: 'That event is over.' };
  if (now > eventEnd(e)) return { ok: false, reason: 'That event is over. Thanks for joining in!' };
  const p = state.events[e.id];
  const g = e.goals[i];
  if (!p || !g) return { ok: false, reason: 'Not found.' };
  if (p.claimed.includes(i)) return { ok: false, reason: 'Already collected.' };
  if (eventGoalProgress(state, e, i) < g.target) return { ok: false, reason: 'Not done yet.' };
  p.claimed.push(i);
  const rw = g.reward;
  if (rw.credits) addCredits(state, rw.credits);
  if (rw.parts) state.parts += rw.parts;
  if (rw.keepsake && !state.keepsakes.includes(rw.keepsake)) state.keepsakes.push(rw.keepsake);
  const stamps = rw.stamp ? award(state, rw.stamp) : [];
  const final = p.claimed.length === e.goals.length;
  if (final) grantCarePackage(state, 'event', now, { stamp: e.finalStamp });
  return { ok: true, value: { final }, stamps };
}

// ---------- New Crater ----------

export function craterUnlocked(state: GameState) {
  return state.level >= BALANCE.prestige.unlockLevel;
}

/** What carries over to a New Crater, and what starts fresh. Shown on the confirm screen. */
export function craterPlan(state: GameState) {
  const next = state.craters + 1;
  return {
    keeps: [
      `All ${state.crew.length} crew members`,
      `Your ${state.stamps.length} stamps and ${state.keepsakes.length} keepsake${state.keepsakes.length === 1 ? '' : 's'}`,
      'Your Sky look, every Astro look, and every sky sight you have seen',
      `Pioneer Bonus: +${Math.round(next * BALANCE.prestige.pioneerBonus * 100)}% on everything you make (+${Math.round(BALANCE.prestige.pioneerBonus * 100)}% per crater)`,
      'Unopened Care Packages, today’s goals and event progress',
      `This colony, saved as a snapshot you can look at any time`,
    ],
    fresh: [
      'Buildings: back to one Habitat and one Greenhouse',
      `Credits and parts: back to ${BALANCE.start.credits} and ${BALANCE.start.parts}, plus a welcome basket`,
      'Colony level: back to 1 (crew stay)',
      'Pantry, meals, orders and the rocket',
      'Zones: new ground to open again around the new crater',
    ],
  };
}

export function snapshotOf(state: GameState, now: number): ColonySnapshot {
  return {
    crater: state.craters,
    name: state.colonyName || 'Astro Colony',
    level: state.level,
    savedAt: now,
    stamps: state.stamps.length,
    modules: state.modules.map((m) => ({ kind: m.kind, col: m.col, row: m.row, width: m.width || 1, level: m.level })),
  };
}

export function foundNewCrater(state: GameState, now: number, newName?: string): Result<number> {
  if (!craterUnlocked(state)) return { ok: false, reason: `New Crater opens at colony level ${BALANCE.prestige.unlockLevel}.` };
  if (state.expeditions.some((e) => !e.done)) return { ok: false, reason: 'Wait for the rover to come home first.' };
  const snap = snapshotOf(state, now);
  const fresh = createNewState(now);
  const keep = {
    colonyName: (newName ?? '').trim() || state.colonyName,
    sessions: state.sessions,
    playMs: state.playMs,
    craters: state.craters + 1,
    createdAt: state.createdAt,
    crew: state.crew.map((c) => ({ ...c, assigned: null, need: null, awayUntil: 0 })),
    stats: state.stats,
    stamps: state.stamps,
    keepsakes: state.keepsakes,
    carePackages: state.carePackages,
    seenLaunchIds: state.seenLaunchIds,
    daily: state.daily,
    events: state.events,
    moonMan: state.moonMan,
    log: state.log,
    snapshots: [...state.snapshots, snap].slice(-10),
    nextId: state.nextId,
    tutorial: { planted: true, built: true, harvested: true, ordered: true, unloaded: true },
    nextNeedPlayMs: state.nextNeedPlayMs,
    nextIncidentPlayMs: state.nextIncidentPlayMs,
    mailAt: state.mailAt,
    look: state.look,
    skySeen: state.skySeen,
  };
  for (const k of Object.keys(state)) delete (state as unknown as Record<string, unknown>)[k];
  Object.assign(state, fresh, keep);
  autoAssign(state, now);
  grantCarePackage(state, 'crater', now);
  addLog(state, `The crew packed up and founded ${state.colonyName} on a brand new crater. Crater number ${state.craters + 1}!`, 'crater', now);
  const stamps = award(state, 'crater-1');
  return { ok: true, value: state.craters, stamps };
}
