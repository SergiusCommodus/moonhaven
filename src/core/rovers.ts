/**
 * Rover expeditions. Send one crew member out for a chosen time; a log fills in line
 * by line; they come home with finds and a letter. Nothing bad can happen.
 */
import { CREW } from '../config/crew';
import { ROUTES, ROVER, ROVER_END, ROVER_LETTERS, ROVER_LINES, ROVER_START, type RouteDef } from '../config/rovers';
import { addLog } from './incidents';
import { addCredits, award, gainXp, rng, type Result } from './rules';
import { isHome } from './crew';
import type { Expedition, ExpeditionFind, GameState } from './state';

const HOUR = 3_600_000;
const fail = (reason: string): Result<never> => ({ ok: false, reason });

export function route(id: string): RouteDef | undefined {
  return ROUTES.find((r) => r.id === id);
}

export function firstName(id: string) {
  return (CREW.find((c) => c.id === id)?.name ?? id).split(' ')[0];
}

export function isNavigator(id: string) {
  return CREW.find((c) => c.id === id)?.skill === 'navigator';
}

export function roverBays(state: GameState): number {
  return state.level >= ROVER.secondBayLevel ? 2 : 1;
}

export function activeTrips(state: GameState): Expedition[] {
  return state.expeditions.filter((e) => !e.done);
}

export function tripMs(crewId: string, r: RouteDef): number {
  return Math.round(r.hours * HOUR * (isNavigator(crewId) ? ROVER.navigatorSpeed : 1));
}

/** What a trip brings back. Decided when it leaves, so it is never a gamble. */
export function plannedFinds(state: GameState, crewId: string, r: RouteDef): ExpeditionFind {
  const scale = (1 + Math.max(0, state.level - 1) * 0.12) * (isNavigator(crewId) ? ROVER.navigatorFinds : 1);
  const taken = new Set([...state.keepsakes, ...state.expeditions.filter((e) => !e.done).map((e) => e.finds.keepsake)]);
  const keepsake = r.finds.find((k) => !taken.has(k));
  const done = state.stats.expeditions ?? 0;
  let stamp: string | undefined;
  if (done === 0) stamp = 'rover-first';
  else if (r.hours >= 8 && !state.stamps.includes('rover-long')) stamp = 'rover-long';
  else if (done + 1 >= 10 && !state.stamps.includes('rovers-10')) stamp = 'rovers-10';
  const f: ExpeditionFind = {
    credits: Math.round((ROVER.creditsPerHour * r.hours * scale) / 5) * 5,
    parts: Math.max(0, Math.round(ROVER.partsPerHour * r.hours * Math.sqrt(scale))),
  };
  if (keepsake) f.keepsake = keepsake;
  if (stamp) f.stamp = stamp;
  return f;
}

export function canSend(state: GameState, crewId: string, routeId: string, now: number): Result {
  const r = route(routeId);
  if (!r) return fail('No such route.');
  if (state.level < r.level) return fail(`That route opens at colony level ${r.level}.`);
  const c = state.crew.find((x) => x.id === crewId);
  if (!c) return fail('No such crew member.');
  if (!isHome(c, now)) return fail(`${firstName(crewId)} is already out on the rover.`);
  if (activeTrips(state).length >= roverBays(state)) return fail('The rover is out. It will be back soon.');
  return { ok: true };
}

export function sendRover(state: GameState, crewId: string, routeId: string, now: number): Result<Expedition> {
  const ok = canSend(state, crewId, routeId, now);
  if (!ok.ok) return ok as Result<never>;
  const r = route(routeId)!;
  const c = state.crew.find((x) => x.id === crewId)!;
  const ms = tripMs(crewId, r);
  const n = firstName(crewId);
  const rand = rng(now % 1_000_003 + crewId.length * 97 + (state.stats.expeditions ?? 0) * 13);
  // Spread a few lines over the trip: about one every 10 minutes, 3 to 8 in all.
  const count = Math.max(3, Math.min(8, Math.round(ms / 600_000)));
  const pool = [...ROVER_LINES];
  const lines: Expedition['lines'] = [{ at: now, text: ROVER_START.replace('{n}', n).replace('{r}', r.name.toLowerCase()) }];
  for (let i = 1; i <= count; i++) {
    const text = pool.splice(Math.floor(rand() * pool.length), 1)[0].replaceAll('{n}', n);
    lines.push({ at: now + Math.round((ms * i) / (count + 1)), text });
  }
  lines.push({ at: now + ms, text: ROVER_END.replace('{n}', n) });
  const letter = ROVER_LETTERS[Math.floor(rand() * ROVER_LETTERS.length)]
    .replaceAll('{n}', n)
    .replaceAll('{r}', r.name.toLowerCase())
    .replaceAll('{c}', state.colonyName || 'Astro Colony');
  const e: Expedition = {
    id: `x${state.nextId++}`,
    crewId,
    routeId,
    startedAt: now,
    returnsAt: now + ms,
    lines,
    finds: plannedFinds(state, crewId, r),
    letter,
    done: false,
  };
  state.expeditions.push(e);
  c.awayUntil = e.returnsAt;
  c.need = null;
  return { ok: true, value: e };
}

/** Lines that have happened so far. */
export function linesSoFar(e: Expedition, now: number) {
  return e.lines.filter((l) => l.at <= now);
}

export function isBack(e: Expedition, now: number) {
  return now >= e.returnsAt;
}

export function tripsReady(state: GameState, now: number): Expedition[] {
  return state.expeditions.filter((e) => !e.done && isBack(e, now));
}

/** Welcome them home: finds go on the shelf and into the bank. */
export function collectTrip(state: GameState, id: string, now: number): Result<Expedition> {
  const e = state.expeditions.find((x) => x.id === id);
  if (!e || e.done) return fail('Nothing to collect.');
  if (!isBack(e, now)) return fail(`${firstName(e.crewId)} is still out on the rover.`);
  e.done = true;
  const f = e.finds;
  addCredits(state, f.credits);
  state.parts += f.parts;
  if (f.keepsake && !state.keepsakes.includes(f.keepsake)) state.keepsakes.push(f.keepsake);
  const c = state.crew.find((x) => x.id === e.crewId);
  if (c) {
    c.awayUntil = 0;
    c.mood = Math.min(100, c.mood + ROVER.homeMood);
  }
  state.stats.expeditions = (state.stats.expeditions ?? 0) + 1;
  const stamps = [...gainXp(state, Math.round(8 + (route(e.routeId)?.hours ?? 1) * 6))];
  if (f.stamp) stamps.push(...award(state, f.stamp));
  addLog(state, `${firstName(e.crewId)} came home from ${route(e.routeId)?.name.toLowerCase() ?? 'a drive'} with stories to tell.`, 'rover', now);
  // Keep only the last few finished trips for the log.
  const done = state.expeditions.filter((x) => x.done);
  if (done.length > 5) state.expeditions = state.expeditions.filter((x) => !x.done || done.slice(-5).includes(x));
  return { ok: true, value: e, stamps };
}
