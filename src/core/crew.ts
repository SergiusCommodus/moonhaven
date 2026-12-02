/**
 * Crew at work: arrivals, assignments, auto assign, fill a module, and small needs
 * with a one tap fix. Mood is only ever a bonus. Nothing here can make things worse.
 */
import { BALANCE, type ModuleKind } from '../config/balance';
import { CREW, NEEDS, SKILL_MODULES, type CrewProfile, type NeedDef } from '../config/crew';
import { award, rng, type Result } from './rules';
import type { CrewState, GameState, ModuleState } from './state';

const MIN = 60_000;
const fail = (reason: string): Result<never> => ({ ok: false, reason });

export function profile(id: string): CrewProfile | undefined {
  return CREW.find((c) => c.id === id);
}

export function newCrew(id: string, now: number): CrewState {
  return { id, mood: BALANCE.crew.startMood, lastHiAt: 0, assigned: null, need: null, awayUntil: 0, joinedAt: now };
}

/** Crew who have arrived, in the order they joined. */
export function presentCrew(state: GameState): CrewState[] {
  return state.crew;
}

export function isHome(c: CrewState, now: number): boolean {
  return !(c.awayUntil > now);
}

/** New crew arrive as the colony grows. Returns the ones who just arrived. */
export function welcomeArrivals(state: GameState): CrewProfile[] {
  const out: CrewProfile[] = [];
  for (const p of CREW) {
    if (p.arrives <= state.level && !state.crew.some((c) => c.id === p.id)) {
      state.crew.push(newCrew(p.id, state.lastTick));
      out.push(p);
    }
  }
  if (out.length) autoAssign(state, state.lastTick, true);
  return out;
}

/** Crew slots in a module (per tile of width). */
export function slotsOf(m: ModuleState): number {
  return BALANCE.modules[m.kind].crewSlots * (m.width || 1);
}

export function workersIn(state: GameState, moduleId: string): CrewState[] {
  return state.crew.filter((c) => c.assigned === moduleId);
}

export function matches(crewId: string, kind: ModuleKind): boolean {
  const p = profile(crewId);
  return !!p && SKILL_MODULES[p.skill].includes(kind);
}

export function assign(state: GameState, crewId: string, moduleId: string | null): Result {
  const c = state.crew.find((x) => x.id === crewId);
  if (!c) return fail('No such crew member.');
  if (moduleId === null) {
    c.assigned = null;
    return { ok: true };
  }
  const m = state.modules.find((x) => x.id === moduleId);
  if (!m) return fail('Module not found.');
  if (c.assigned === moduleId) return { ok: true };
  if (workersIn(state, moduleId).length >= slotsOf(m)) return fail(`The ${BALANCE.modules[m.kind].name} is full.`);
  c.assigned = moduleId;
  return { ok: true };
}

/** Workable modules: built and on the base. */
function workplaces(state: GameState): ModuleState[] {
  return state.modules.filter((m) => m.buildingUntil === null);
}

/**
 * Give everyone the best spot by skill. Skill matches first, then the rest help
 * wherever there is room. With `onlyFree`, crew who already have a spot stay put.
 */
export function autoAssign(state: GameState, now: number, onlyFree = false): number {
  const homes = state.crew.filter((c) => isHome(c, now));
  if (!onlyFree) for (const c of homes) c.assigned = null;
  const free = () => homes.filter((c) => !c.assigned || !state.modules.some((m) => m.id === c.assigned));
  const room = (m: ModuleState) => slotsOf(m) - workersIn(state, m.id).length;
  const places = workplaces(state);
  let moved = 0;
  // 1. Skill matches, spreading across modules (emptiest first).
  for (const c of free()) {
    const fit = places.filter((m) => matches(c.id, m.kind) && room(m) > 0).sort((a, b) => workersIn(state, a.id).length - workersIn(state, b.id).length)[0];
    if (fit) {
      c.assigned = fit.id;
      moved++;
    }
  }
  // 2. Everyone else helps where output matters most: solar, greenhouse, galley, then habitat.
  const order: ModuleKind[] = ['solar', 'greenhouse', 'galley', 'habitat'];
  for (const c of free()) {
    const fit = places.filter((m) => room(m) > 0).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || workersIn(state, a.id).length - workersIn(state, b.id).length)[0];
    if (fit) {
      c.assigned = fit.id;
      moved++;
    }
  }
  return moved;
}

/** Fill one module's empty slots: free matching crew first, then free others, then matches working elsewhere off-skill. */
export function fillModule(state: GameState, moduleId: string, now: number): Result<number> {
  const m = state.modules.find((x) => x.id === moduleId);
  if (!m) return fail('Module not found.');
  if (m.buildingUntil !== null) return fail('Still being built.');
  let room = slotsOf(m) - workersIn(state, m.id).length;
  if (room <= 0) return fail('Every spot here is taken.');
  const homes = state.crew.filter((c) => isHome(c, now) && c.assigned !== m.id);
  const isFree = (c: CrewState) => !c.assigned;
  const offSkillElsewhere = (c: CrewState) => {
    const at = state.modules.find((x) => x.id === c.assigned);
    return !!at && !matches(c.id, at.kind);
  };
  const picks = [
    ...homes.filter((c) => isFree(c) && matches(c.id, m.kind)),
    ...homes.filter((c) => !isFree(c) && matches(c.id, m.kind) && offSkillElsewhere(c)),
    ...homes.filter((c) => isFree(c) && !matches(c.id, m.kind)),
  ];
  let n = 0;
  for (const c of picks) {
    if (room <= 0) break;
    c.assigned = m.id;
    room--;
    n++;
  }
  if (!n) return fail('Everyone is busy elsewhere. Try Auto assign in the Crew panel.');
  return { ok: true, value: n };
}

// ---------- Needs ----------

export function needDef(id: string): NeedDef | undefined {
  return NEEDS.find((n) => n.id === id);
}

/**
 * Maybe someone would like something. Only while the game is open (called from the
 * open game's tick), never in a new colony's first minutes, at most two at a time.
 */
export function maybeNeed(state: GameState, now: number): CrewState | null {
  const cfg = BALANCE.crew;
  if (state.playMs < cfg.needGraceMinutes * MIN) return null;
  if (state.crew.filter((c) => c.need).length >= cfg.maxNeeds) return null;
  const next = state.nextNeedPlayMs ?? 0;
  if (state.playMs < next) return null;
  const r = rng(Math.floor(state.playMs / 1000) * 13 + state.stats.needsFixed * 7);
  state.nextNeedPlayMs = state.playMs + cfg.needEveryMinutes * MIN * (0.7 + r() * 0.6);
  const who = state.crew.filter((c) => !c.need && isHome(c, now));
  if (!who.length) return null;
  const c = who[Math.floor(r() * who.length)];
  const fresh = NEEDS.filter((n) => !state.crew.some((x) => x.need?.id === n.id));
  c.need = { id: fresh[Math.floor(r() * fresh.length)].id, at: now };
  return c;
}

/** One tap fixes it: a small cheer and a heart. */
export function fixNeed(state: GameState, crewId: string): Result<NeedDef> {
  const c = state.crew.find((x) => x.id === crewId);
  if (!c || !c.need) return fail('All good here!');
  const def = needDef(c.need.id);
  c.need = null;
  c.mood = Math.min(100, c.mood + BALANCE.crew.needMood);
  state.stats.needsFixed = (state.stats.needsFixed ?? 0) + 1;
  const stamps = state.stats.needsFixed >= 10 ? award(state, 'needs-10') : award(state, 'need-first');
  return { ok: true, value: def, stamps };
}
