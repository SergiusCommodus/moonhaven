/**
 * Gentle mishaps. Rules:
 *  - They only start while the game is open and visible (maybeIncident is called from
 *    the open game's one-second tick, never from advance()).
 *  - Never in a colony's first session.
 *  - One at a time.
 *  - Helping ends one sooner. Ignoring it only means it takes longer; it always ends
 *    with a cheer for the crew and a funny line in the colony log.
 */
import { BALANCE } from '../config/balance';
import { INCIDENTS, incidentDef, type IncidentDef } from '../config/incidents';
import { award, gainXp, rng, type Result } from './rules';
import type { GameState, ModuleState } from './state';

const MIN = 60_000;

export function addLog(state: GameState, text: string, icon: string, at: number) {
  state.log.push({ at, text, icon });
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

function possible(state: GameState): IncidentDef[] {
  return INCIDENTS.filter((d) => !d.where || state.modules.some((m) => m.kind === d.where && m.buildingUntil === null));
}

/** Can a mishap start now? (Used by tests and the tick.) */
export function incidentAllowed(state: GameState): boolean {
  if ((state.sessions ?? 0) < 2) return false;
  if (state.incident) return false;
  return true;
}

/**
 * Maybe start a mishap. Call only from the open game's tick. Returns the new one.
 * `sessionPlayMs` is how long this session has been open.
 */
export function maybeIncident(state: GameState, now: number, sessionPlayMs: number): IncidentDef | null {
  const cfg = BALANCE.incidents;
  if (!incidentAllowed(state)) return null;
  if (sessionPlayMs < cfg.firstAfterMinutes * MIN) return null;
  if (state.playMs < (state.nextIncidentPlayMs ?? 0)) return null;
  const r = rng(Math.floor(state.playMs / 1000) * 31 + (state.stats.incidentsFixed ?? 0) * 17);
  state.nextIncidentPlayMs = state.playMs + cfg.everyMinutes * MIN * (0.75 + r() * 0.5);
  const pool = possible(state);
  if (!pool.length) return null;
  const last = state.log.length ? state.log[state.log.length - 1].icon : '';
  const fresh = pool.filter((d) => d.icon !== last);
  const def = (fresh.length ? fresh : pool)[Math.floor(r() * (fresh.length ? fresh : pool).length)];
  return startIncident(state, def.id, now, r);
}

export function startIncident(state: GameState, id: string, now: number, r = Math.random): IncidentDef | null {
  const def = incidentDef(id);
  if (!def || state.incident) return null;
  const spots = def.where ? state.modules.filter((m) => m.kind === def.where && m.buildingUntil === null) : [];
  const spot = spots.length ? spots[Math.floor(r() * spots.length)] : null;
  state.incident = { id, startedAt: now, endsAt: now + def.selfMinutes * MIN, taps: 0, needTaps: def.taps, moduleId: spot?.id ?? null };
  return def;
}

export interface IncidentEnd {
  def: IncidentDef;
  helped: boolean;
  line: string;
  mood: number;
  stamps: string[];
}

function finish(state: GameState, helped: boolean, now: number): Result<IncidentEnd> {
  const inc = state.incident;
  if (!inc) return { ok: false, reason: 'All calm.' };
  const def = incidentDef(inc.id)!;
  state.incident = null;
  const cfg = BALANCE.incidents;
  const mood = helped ? cfg.moodHelped : cfg.moodWaited;
  for (const c of state.crew) c.mood = Math.min(100, c.mood + mood);
  const line = helped ? def.helped : def.waited;
  addLog(state, line, def.icon, now);
  state.stats.incidentsFixed = (state.stats.incidentsFixed ?? 0) + 1;
  const stamps: string[] = [];
  if (helped) gainXp(state, cfg.xpHelped);
  stamps.push(...award(state, 'incident-first'));
  if (state.stats.incidentsFixed >= 10) stamps.push(...award(state, 'incidents-10'));
  if (def.stamp) stamps.push(...award(state, def.stamp));
  return { ok: true, value: { def, helped, line, mood, stamps }, stamps };
}

/** One tap on the fix button. Ends it when enough taps are in. */
export function tapIncident(state: GameState, now: number): Result<IncidentEnd | null> {
  const inc = state.incident;
  if (!inc) return { ok: false, reason: 'All calm.' };
  inc.taps++;
  if (inc.taps >= inc.needTaps) return finish(state, true, now);
  return { ok: true, value: null };
}

/** Ends a mishap that has sorted itself out. Safe to call any time (also from advance). */
export function settleIncident(state: GameState, now: number): IncidentEnd | null {
  if (!state.incident || now < state.incident.endsAt) return null;
  const r = finish(state, false, now);
  return r.ok ? r.value! : null;
}

/** Work pace for a module while a mishap is going on there (1 = normal). */
export function incidentPace(state: GameState, m: ModuleState): number {
  const inc = state.incident;
  if (!inc || inc.moduleId !== m.id) return 1;
  return incidentDef(inc.id)?.pace ?? 1;
}
