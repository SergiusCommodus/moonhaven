/**
 * Game rules. Plain functions that read and change GameState.
 * No drawing, no browser APIs, so they are easy to test and reuse.
 * Every function takes `now` (ms) so time is fully under control.
 */
import { BALANCE, CROP_IDS, RECIPE_IDS, type CropId, type ModuleKind, type RecipeId } from '../config/balance';
import { GIVERS, LETTERS } from '../config/earth';
import { CREW, SKILL_MODULES, type Job } from '../config/crew';
import { advanceBoards, countBoardOrder, openRocketWindow } from './boards';
import { autoAssign, welcomeArrivals } from './crew';
import { incidentPace, settleIncident } from './incidents';
import { ensureDaily } from './daily';
import { ensureEvents } from './events';
import { byLevel, buildPrice, milestoneMult, moodBonus, upgradePrice, widthMult } from './economy';
import { maxCountOf, tileOpen, zoneGrowMult, zoneNeeds, zoneRestMult, zoneTripMult } from './zones';
import { ZONES, zoneDef } from '../config/zones';
import { SKY_SIGHTS } from '../config/sky';
import { emptyPlots, levelForXp, makeModule, xpForLevel, type Cargo, type GameState, type ModuleState, type OrderItem, type OrderState } from './state';

const SEC = 1000;
const HOUR_MS = 3600 * SEC;

export interface Result<T = undefined> {
  ok: boolean;
  reason?: string;
  value?: T;
  /** Stamps newly earned by this action. */
  stamps?: string[];
}

const fail = (reason: string): Result<never> => ({ ok: false, reason });

// ---------- Crew ----------

export type MoodLabel = 'Cheery' | 'Steady' | 'Sleepy';

export function moodLabel(mood: number): MoodLabel {
  if (mood >= BALANCE.crew.cheery) return 'Cheery';
  if (mood < BALANCE.crew.sleepy) return 'Sleepy';
  return 'Steady';
}

export function crewByJob(state: GameState, job: Job) {
  const profile = CREW.find((c) => c.job === job)!;
  return state.crew.find((c) => c.id === profile.id)!;
}

/** Time multiplier for a job. 1 is normal; a cheery crew member makes it up to 10% faster. Never slower. */
export function jobSpeed(state: GameState, job: Job): number {
  return 1 / (1 + moodBonus(crewByJob(state, job).mood));
}

function useMood(state: GameState, job: Job, amount: number) {
  const c = crewByJob(state, job);
  c.mood = Math.max(0, c.mood - amount);
}

function habitatLevel(state: GameState): number {
  const h = state.modules.find((m) => m.kind === 'habitat' && m.buildingUntil === null);
  return h ? h.level : 1;
}

export function moodPerHour(state: GameState): number {
  return byLevel(BALANCE.modules.habitat.moodPerHour, habitatLevel(state)) * kindMult(state, 'habitat') * zoneRestMult(state);
}

// ---------- Economy helpers ----------

/** Tiles of a kind (a 3-wide module counts 3). */
export function unitsOf(state: GameState, kind: ModuleKind): number {
  return state.modules.filter((m) => m.kind === kind).reduce((n, m) => n + (m.width || 1), 0);
}

/** Total levels of a kind, for milestones (a 2-wide level 3 counts 6). */
export function levelsOwned(state: GameState, kind: ModuleKind): number {
  return state.modules.filter((m) => m.kind === kind && m.buildingUntil === null).reduce((n, m) => n + m.level * (m.width || 1), 0);
}

/** Everything that lifts a kind's output: milestones and the Pioneer Bonus. */
export function kindMult(state: GameState, kind: ModuleKind): number {
  return milestoneMult(levelsOwned(state, kind)) * pioneerMult(state);
}

/** The Pioneer Bonus from founding new craters. */
export function pioneerMult(state: GameState): number {
  return 1 + (state.craters ?? 0) * BALANCE.prestige.pioneerBonus;
}

/** Output of one module compared to a plain level 1 tile, before its own level table. */
export function moduleMult(state: GameState, m: ModuleState): number {
  return widthMult(m.width || 1) * (1 + crewBonus(state, m));
}

/** Growing spots in a greenhouse for its level and width. */
export function plotsFor(level: number, width = 1): number {
  return byLevel(BALANCE.modules.greenhouse.plots, level) * width;
}

export function sayHi(state: GameState, crewId: string, now: number): Result<string> {
  const c = state.crew.find((x) => x.id === crewId);
  const profile = CREW.find((x) => x.id === crewId);
  if (!c || !profile) return fail('No such crew member.');
  const line = profile.lines[Math.floor((now / 1000) % profile.lines.length)];
  const ready = now - c.lastHiAt >= BALANCE.crew.sayHi.cooldownSeconds * SEC;
  if (ready) {
    c.mood = Math.min(100, c.mood + BALANCE.crew.sayHi.mood);
    c.lastHiAt = now;
    state.stats.hellos = (state.stats.hellos ?? 0) + 1;
  }
  return { ok: true, value: line, stamps: checkCrewStamps(state) };
}

export function canSayHi(state: GameState, crewId: string, now: number): boolean {
  const c = state.crew.find((x) => x.id === crewId);
  return !!c && now - c.lastHiAt >= BALANCE.crew.sayHi.cooldownSeconds * SEC;
}

/** Share a snack: uses the cheapest crop in the pantry. */
export function shareSnack(state: GameState, crewId: string): Result<CropId> {
  const c = state.crew.find((x) => x.id === crewId);
  if (!c) return fail('No such crew member.');
  if (c.mood >= 100) return fail('Already full of beans!');
  const crop = [...CROP_IDS].sort((a, b) => BALANCE.crops[a].sellPrice - BALANCE.crops[b].sellPrice).find((id) => state.pantry[id] > 0);
  if (!crop) return fail('The pantry is empty. Harvest some crops first.');
  state.pantry[crop] -= 1;
  c.mood = Math.min(100, c.mood + BALANCE.crew.snackMood);
  return { ok: true, value: crop, stamps: checkCrewStamps(state) };
}

function checkCrewStamps(state: GameState): string[] {
  if (state.crew.every((c) => c.mood >= BALANCE.crew.cheery)) return award(state, 'all-cheery');
  return [];
}

// ---------- Stamps ----------

export function award(state: GameState, ...ids: string[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    if (!state.stamps.includes(id)) {
      state.stamps.push(id);
      out.push(id);
    }
  }
  return out;
}

// ---------- Time passing ----------

/** Credits per hour from one Solar Farm module, with width, crew and every bonus. */
export function solarModuleRate(state: GameState, m: ModuleState): number {
  if (m.kind !== 'solar' || m.buildingUntil !== null) return 0;
  return byLevel(BALANCE.modules.solar.creditsPerHour, m.level) * moduleMult(state, m) * kindMult(state, 'solar') * incidentMult(state, m);
}

export function solarRatePerHour(state: GameState): number {
  return state.modules.reduce((sum, m) => sum + solarModuleRate(state, m), 0);
}

export function solarCap(state: GameState): number {
  return Math.floor(solarRatePerHour(state) * BALANCE.idle.capHours);
}

/**
 * Let time pass: solar earnings fill up (to the cap), crew rest,
 * and finished construction and upgrades complete.
 * Safe to call as often as you like. Never takes anything away.
 */
export interface AdvanceResult {
  stamps: string[];
  /** Modules whose construction or upgrade finished during this step. */
  finished: ModuleState[];
}

export function advance(state: GameState, now: number): AdvanceResult {
  const stamps: string[] = [];
  const finished: ModuleState[] = [];
  // Finish construction and upgrades in time order, so new farms earn from the moment they finish.
  const due = state.modules
    .flatMap((m) => [
      ...(m.buildingUntil !== null && now >= m.buildingUntil ? [{ m, at: m.buildingUntil, kind: 'build' as const }] : []),
      ...(m.upgradingUntil !== null && now >= m.upgradingUntil ? [{ m, at: m.upgradingUntil, kind: 'upgrade' as const }] : []),
    ])
    .sort((a, b) => a.at - b.at);
  for (const { m, at, kind } of due) {
    stepTime(state, at);
    finished.push(m);
    if (kind === 'build') {
      m.buildingUntil = null;
      autoAssign(state, at, true);
    } else {
      m.upgradingUntil = null;
      m.level = Math.min(BALANCE.upgrades.maxLevel, m.level + 1);
      if (m.kind === 'greenhouse') {
        const want = plotsFor(m.level, m.width);
        while (m.plots.length < want) m.plots.push(...emptyPlots(1));
      }
      stamps.push(...award(state, 'upgrade-any'));
      stamps.push(...gainXp(state, BALANCE.xp.upgrade * m.level));
      if (m.level >= BALANCE.upgrades.maxLevel) stamps.push(...award(state, 'max-level'));
      if (m.level >= 7) stamps.push(...award(state, 'tier-3'));
    }
  }
  stepTime(state, now);
  ensureOrders(state, now);
  stamps.push(...advanceBoards(state, now));
  ensureDaily(state, now);
  ensureEvents(state, now);
  welcomeArrivals(state);
  // A mishap that sorted itself out ends here. New ones never start in advance().
  const settled = settleIncident(state, now);
  if (settled) stamps.push(...settled.stamps);
  return { stamps, finished };
}

function stepTime(state: GameState, until: number) {
  const dt = until - state.lastTick;
  if (dt <= 0) return;
  const hours = dt / HOUR_MS;
  const cap = solarCap(state);
  if (state.solarBank < cap) state.solarBank = Math.min(cap, state.solarBank + solarRatePerHour(state) * hours);
  const regen = moodPerHour(state) * hours;
  for (const c of state.crew) c.mood = Math.min(100, c.mood + regen);
  state.lastTick = until;
}

export function collectSolar(state: GameState): Result<number> {
  const amount = Math.floor(state.solarBank);
  if (amount <= 0) return fail('The batteries are still charging.');
  state.solarBank -= amount;
  addCredits(state, amount);
  return { ok: true, value: amount };
}

export function addCredits(state: GameState, n: number) {
  state.credits += n;
  state.stats.creditsEarned += n;
}

// ---------- Building ----------

/** Tiles of this kind you have (same as unitsOf). */
export function countOf(state: GameState, kind: ModuleKind): number {
  return unitsOf(state, kind);
}

export function nextBuildCost(state: GameState, kind: ModuleKind): Cargo | null {
  return buildPrice(kind, unitsOf(state, kind), maxCountOf(state, kind));
}

/** Colony level needed to build the next one of this kind. */
export function buildUnlockLevel(state: GameState, kind: ModuleKind): number {
  const t = BALANCE.modules[kind].unlockLevel as readonly number[];
  return t[Math.min(countOf(state, kind), t.length - 1)];
}

/** The module covering a tile (wide modules cover several), or undefined. */
export function moduleAt(state: GameState, col: number, row: number): ModuleState | undefined {
  return state.modules.find((m) => m.row === row && col >= m.col && col < m.col + (m.width || 1));
}

export function isTileFree(state: GameState, col: number, row: number, ignoreId?: string): boolean {
  const { pad } = BALANCE.grid;
  if (!tileOpen(state, col, row)) return false;
  if (col === pad.col && row === pad.row) return false;
  const m = moduleAt(state, col, row);
  return !m || m.id === ignoreId;
}

/** Can a module of this width sit with its left end at col, row? */
export function canPlace(state: GameState, col: number, row: number, width: number, ignoreId?: string): boolean {
  for (let i = 0; i < width; i++) if (!isTileFree(state, col + i, row, ignoreId)) return false;
  return true;
}

// ---------- Merging and moving ----------

/** Only kinds you can own several of can merge. */
export function canMergeKind(kind: ModuleKind): boolean {
  return BALANCE.modules[kind].maxCount > 1;
}

/** Neighbours in the same row that could merge with this module right now. */
export function mergePartners(state: GameState, m: ModuleState, now: number): ModuleState[] {
  if (!canMergeKind(m.kind) || isBusy(m, now) || m.buildingUntil !== null) return [];
  return state.modules.filter(
    (o) =>
      o.id !== m.id &&
      o.kind === m.kind &&
      o.row === m.row &&
      o.level === m.level &&
      o.buildingUntil === null &&
      !isBusy(o, now) &&
      (o.width || 1) + (m.width || 1) <= 3 &&
      (o.col + (o.width || 1) === m.col || m.col + (m.width || 1) === o.col),
  );
}

/** Why a module cannot merge yet, in plain words (or null if it can). */
export function mergeHint(state: GameState, m: ModuleState, now: number): string | null {
  if (!canMergeKind(m.kind)) return null;
  if ((m.width || 1) >= 3) return 'Already as wide as it gets.';
  if (mergePartners(state, m, now).length) return null;
  const same = state.modules.filter((o) => o.id !== m.id && o.kind === m.kind);
  if (!same.length) return `Build another ${BALANCE.modules[m.kind].name} right next to it to merge them into one wide module.`;
  return `Put another level ${m.level} ${BALANCE.modules[m.kind].name} right beside it in the same row to merge.`;
}

/**
 * Merge two side by side modules of the same kind and level into one wide module.
 * Free and instant. Crops keep growing, crew move over, and the wide module earns a bonus.
 */
export function mergeModules(state: GameState, aId: string, bId: string, now: number): Result<ModuleState> {
  const a = state.modules.find((x) => x.id === aId);
  const b = state.modules.find((x) => x.id === bId);
  if (!a || !b) return fail('Module not found.');
  if (!mergePartners(state, a, now).includes(b)) return fail('These two cannot merge right now.');
  advance(state, now);
  const [left, right] = a.col < b.col ? [a, b] : [b, a];
  left.width = (left.width || 1) + (right.width || 1);
  if (left.kind === 'greenhouse') {
    left.plots = [...left.plots, ...right.plots];
    const want = plotsFor(left.level, left.width);
    while (left.plots.length < want) left.plots.push(...emptyPlots(1));
  }
  for (const c of state.crew) if (c.assigned === right.id) c.assigned = left.id;
  state.modules = state.modules.filter((x) => x.id !== right.id);
  state.stats.merges = (state.stats.merges ?? 0) + 1;
  const stamps = award(state, left.width >= 3 ? 'merge-3' : 'merge-2');
  stamps.push(...gainXp(state, BALANCE.xp.build));
  return { ok: true, value: left, stamps };
}

/** Free move mode: pick a module up and put it on any free tiles. */
export function moveModule(state: GameState, id: string, col: number, row: number): Result<ModuleState> {
  const m = state.modules.find((x) => x.id === id);
  if (!m) return fail('Module not found.');
  if (!canPlace(state, col, row, m.width || 1, m.id)) return fail('It does not fit there.');
  m.col = col;
  m.row = row;
  return { ok: true, value: m };
}

export function build(state: GameState, kind: ModuleKind, col: number, row: number, now: number): Result<ModuleState> {
  const cost = nextBuildCost(state, kind);
  if (!cost) return fail(`You have all the ${BALANCE.modules[kind].name}s you can build.`);
  if (!isTileFree(state, col, row)) return fail('That spot is taken.');
  const need = buildUnlockLevel(state, kind);
  if (state.level < need) return fail(`Reach colony level ${need} to build another ${BALANCE.modules[kind].name}.`);
  if (state.credits < cost.credits || state.parts < cost.parts) return fail(needText(state, cost));
  advance(state, now);
  state.credits -= cost.credits;
  state.parts -= cost.parts;
  const n = countOf(state, kind);
  const secs = BALANCE.modules[kind].buildSeconds[Math.min(n, BALANCE.modules[kind].buildSeconds.length - 1)];
  const m = makeModule(`m${state.nextId++}`, kind, col, row, now + Math.round(secs * jobSpeed(state, 'engineer') * SEC));
  state.modules.push(m);
  useMood(state, 'engineer', BALANCE.crew.moodCost.build);
  state.tutorial.built = state.tutorial.built || kind === 'solar';
  const stamps: string[] = [];
  if (kind === 'solar') stamps.push(...award(state, 'build-solar'));
  if (kind === 'greenhouse') stamps.push(...award(state, 'build-greenhouse'));
  if (kind === 'galley') stamps.push(...award(state, 'build-galley'));
  stamps.push(...gainXp(state, BALANCE.xp.build));
  return { ok: true, value: m, stamps };
}

/** Open a zone around the base: costs credits and parts, needs a colony level. */
export function unlockZone(state: GameState, id: string, now: number): Result {
  const why = zoneNeeds(state, id);
  if (why) return fail(why);
  const z = zoneDef(id)!;
  advance(state, now);
  state.credits -= z.credits;
  state.parts -= z.parts;
  state.zones.push(id);
  return { ok: true, stamps: gainXp(state, BALANCE.xp.build * 2) };
}

export function upgradeCost(m: ModuleState) {
  return upgradePrice(m.level, m.width || 1);
}

export function upgrade(state: GameState, moduleId: string, now: number): Result {
  const m = state.modules.find((x) => x.id === moduleId);
  if (!m) return fail('Module not found.');
  if (m.buildingUntil !== null) return fail('Still being built.');
  if (m.upgradingUntil !== null) return fail('Already upgrading.');
  const cost = upgradeCost(m);
  if (!cost) return fail('Already at the top level.');
  if (state.credits < cost.credits || state.parts < cost.parts) return fail(needText(state, cost));
  advance(state, now);
  state.credits -= cost.credits;
  state.parts -= cost.parts;
  m.upgradingUntil = now + Math.round(cost.seconds * jobSpeed(state, 'engineer') * SEC);
  useMood(state, 'engineer', BALANCE.crew.moodCost.upgrade);
  return { ok: true };
}

export function needText(state: GameState, cost: Cargo): string {
  const parts: string[] = [];
  if (state.credits < cost.credits) parts.push(`${Math.ceil(cost.credits - state.credits)} more credits`);
  if (state.parts < cost.parts) parts.push(`${cost.parts - state.parts} more parts`);
  return `Need ${parts.join(' and ')}.`;
}

export function isBusy(m: ModuleState, now: number): boolean {
  return (m.buildingUntil !== null && now < m.buildingUntil) || (m.upgradingUntil !== null && now < m.upgradingUntil);
}

// ---------- Crops ----------

export function cropUnlocked(state: GameState, m: ModuleState, crop: CropId): boolean {
  return m.level >= BALANCE.crops[crop].unlockGreenhouseLevel && state.level >= BALANCE.crops[crop].unlockLevel;
}

/** Plain words for what is needed to grow a crop, or null if it can be grown. */
export function cropLockText(state: GameState, m: ModuleState, crop: CropId): string | null {
  const def = BALANCE.crops[crop];
  if (state.level < def.unlockLevel) return `Colony level ${def.unlockLevel}`;
  if (m.level < def.unlockGreenhouseLevel) return `Greenhouse level ${def.unlockGreenhouseLevel}`;
  return null;
}

export function growMs(state: GameState, crop: CropId): number {
  const def = BALANCE.crops[crop];
  const first = crop === 'potato' && !state.tutorial.planted;
  const base = first ? BALANCE.crops.potato.firstGrowSeconds : def.growSeconds;
  return Math.round((base * (first ? 1 : (jobSpeed(state, 'botanist') / kindMult(state, 'greenhouse')) * zoneGrowMult(state))) * SEC);
}

export function plantAll(state: GameState, moduleId: string, crop: CropId, now: number): Result<number> {
  const m = state.modules.find((x) => x.id === moduleId);
  if (!m || m.kind !== 'greenhouse') return fail('Not a greenhouse.');
  if (m.buildingUntil !== null && now < m.buildingUntil) return fail('Still being built.');
  const lock = cropLockText(state, m, crop);
  if (lock) return fail(`Needs ${lock}.`);
  const free = m.plots.filter((p) => p.crop === null);
  if (free.length === 0) return fail('Every spot is growing something.');
  advance(state, now);
  const ms = growMs(state, crop);
  for (const p of free) {
    p.crop = crop;
    p.plantedAt = now;
    p.readyAt = now + ms;
  }
  useMood(state, 'botanist', BALANCE.crew.moodCost.plant);
  state.stats.plantings = (state.stats.plantings ?? 0) + free.length;
  state.tutorial.planted = true;
  return { ok: true, value: free.length };
}

export function readyCount(m: ModuleState, now: number): number {
  return m.plots.filter((p) => p.crop !== null && now >= p.readyAt).length;
}

export function harvest(state: GameState, moduleId: string, now: number): Result<Partial<Record<CropId, number>>> {
  const m = state.modules.find((x) => x.id === moduleId);
  if (!m) return fail('Module not found.');
  const got: Partial<Record<CropId, number>> = {};
  const stamps: string[] = [];
  for (const p of m.plots) {
    if (p.crop !== null && now >= p.readyAt) {
      const crop = p.crop;
      got[crop] = (got[crop] ?? 0) + 1;
      state.pantry[crop] += 1;
      state.stats.harvested[crop] += 1;
      stamps.push(...award(state, `harvest-${crop}`));
      stamps.push(...gainXp(state, BALANCE.crops[crop].xp));
      p.crop = null;
      p.plantedAt = 0;
      p.readyAt = 0;
    }
  }
  if (Object.keys(got).length === 0) return fail('Nothing is ready yet.');
  state.tutorial.harvested = true;
  return { ok: true, value: got, stamps };
}

export function sellCrop(state: GameState, crop: CropId, count: number): Result<number> {
  const n = Math.min(count, state.pantry[crop]);
  if (n <= 0) return fail('None to sell.');
  state.pantry[crop] -= n;
  const earned = n * BALANCE.crops[crop].sellPrice;
  addCredits(state, earned);
  return { ok: true, value: earned };
}

export function sellAllCrops(state: GameState): Result<number> {
  let total = 0;
  for (const c of CROP_IDS) {
    if (state.pantry[c] > 0) total += sellCrop(state, c, state.pantry[c]).value ?? 0;
  }
  if (total === 0) return fail('The pantry is empty.');
  return { ok: true, value: total };
}

// ---------- Rockets ----------

export function boostActive(state: GameState, at: number): boolean {
  return state.boosts.some((b) => at >= b.startsAt && at < b.endsAt);
}

export function activeBoost(state: GameState, now: number) {
  return state.boosts.filter((b) => now >= b.startsAt && now < b.endsAt).sort((a, b) => b.endsAt - a.endsAt)[0] ?? null;
}

export function cargoMultiplier(state: GameState, at: number): number {
  return boostActive(state, at) ? BALANCE.realLaunch.cargoMultiplier : 1;
}

/** A normal rocket trip in seconds, with the pilot's cheer and the Landing Field. */
export function tripSeconds(state: GameState): number {
  return BALANCE.rocket.travelSeconds * jobSpeed(state, 'pilot') * zoneTripMult(state);
}

/** Order a rocket. It launches right away on Auto and always arrives on its own. */
export function orderRocket(state: GameState, now: number): Result<number> {
  syncRocket(state, now);
  if (state.rocket.status === 'flying') return fail('A rocket is already on the way.');
  if (state.rocket.status === 'landed') return fail('Unload the rocket on the pad first.');
  if (state.rocket.status === 'loading') return fail('The rocket on the pad is still loading. Launch it first.');
  advance(state, now);
  const first = state.stats.rocketsLaunched === 0;
  const ms = Math.round((first ? BALANCE.rocket.firstTravelSeconds : tripSeconds(state)) * SEC);
  state.rocket = { status: 'flying', launchedAt: now, arrivesAt: now + ms, tripMs: ms, liftoffScore: null };
  state.stats.rocketsLaunched += 1;
  useMood(state, 'pilot', BALANCE.crew.moodCost.launch);
  state.tutorial.ordered = true;
  return { ok: true, value: ms };
}

/** Apply a Liftoff mini game score (0 to 1). Shortens the trip that is already under way. */
export function applyLiftoff(state: GameState, score: number, now: number): Result<number> {
  const r = state.rocket;
  if (r.status !== 'flying') return fail('No rocket in flight.');
  if (r.liftoffScore !== null) return fail('Liftoff already flown.');
  const s = Math.max(0, Math.min(1, score));
  r.liftoffScore = s;
  state.stats.liftoffTries += 1;
  state.stats.bestLiftoff = Math.max(state.stats.bestLiftoff, s);
  const saved = Math.round(r.tripMs * BALANCE.rocket.liftoff.maxSpeedup * s);
  r.arrivesAt = Math.max(now, r.arrivesAt - saved);
  const stamps = s >= 0.9 ? award(state, 'liftoff-smooth') : [];
  return { ok: true, value: saved, stamps };
}

export function syncRocket(state: GameState, now: number) {
  if (state.rocket.status === 'flying' && now >= state.rocket.arrivesAt) state.rocket.status = 'landed';
}

export function rocketCargo(state: GameState): Cargo {
  const mult = Math.max(cargoMultiplier(state, state.rocket.launchedAt), cargoMultiplier(state, state.rocket.arrivesAt));
  return { credits: BALANCE.rocket.cargo.credits * mult, parts: BALANCE.rocket.cargo.parts * mult };
}

export function unloadRocket(state: GameState, now: number): Result<Cargo> {
  syncRocket(state, now);
  if (state.rocket.status !== 'landed') return fail('No rocket on the pad.');
  const cargo = rocketCargo(state);
  addCredits(state, cargo.credits);
  state.parts += cargo.parts;
  state.rocket = { status: 'home', launchedAt: 0, arrivesAt: 0, tripMs: 0, liftoffScore: null };
  openRocketWindow(state, now);
  state.stats.rocketsLanded += 1;
  state.tutorial.unloaded = true;
  const stamps = award(state, 'rocket-landed');
  if (state.stats.rocketsLanded >= 10) stamps.push(...award(state, 'rockets-10'));
  stamps.push(...gainXp(state, BALANCE.xp.rocket));
  return { ok: true, value: cargo, stamps };
}

// ---------- Real launches ----------

export interface LaunchInfo {
  id: string;
  vehicle: string;
  /** When the real rocket lifted off (ms). */
  at: number;
}

/** A real rocket lifted off on Earth: double cargo for a while and a free supply pod. */
export function receiveRealLaunch(state: GameState, launch: LaunchInfo, now: number): Result<string> {
  if (state.seenLaunchIds.includes(launch.id)) return fail('Already seen.');
  state.seenLaunchIds.push(launch.id);
  if (state.seenLaunchIds.length > 100) state.seenLaunchIds.splice(0, state.seenLaunchIds.length - 100);
  const startsAt = Math.min(launch.at, now);
  const endsAt = startsAt + BALANCE.realLaunch.boostHours * HOUR_MS;
  if (endsAt <= now) return fail('That launch boost is already over.');
  state.boosts.push({ eventId: launch.id, vehicle: launch.vehicle, startsAt, endsAt });
  state.boosts = state.boosts.filter((b) => b.endsAt > now);
  const drop = BALANCE.realLaunch.supplyDrop;
  state.pods.push({
    id: `p${state.nextId++}`,
    label: `${launch.vehicle} supply drop`,
    arrivesAt: now + drop.arriveSeconds * SEC,
    cargo: { credits: drop.credits, parts: drop.parts },
  });
  state.stats.realLaunchesSeen += 1;
  return { ok: true, value: launch.vehicle, stamps: award(state, 'real-launch') };
}

export function collectPod(state: GameState, podId: string, now: number): Result<Cargo> {
  const i = state.pods.findIndex((p) => p.id === podId);
  if (i < 0) return fail('No such pod.');
  const pod = state.pods[i];
  if (now < pod.arrivesAt) return fail('Still on the way.');
  state.pods.splice(i, 1);
  addCredits(state, pod.cargo.credits);
  state.parts += pod.cargo.parts;
  return { ok: true, value: pod.cargo };
}

// ---------- Galley ----------

export function canCook(state: GameState, recipe: RecipeId): boolean {
  const needs = BALANCE.galley.recipes[recipe].needs as Partial<Record<CropId, number>>;
  return (Object.keys(needs) as CropId[]).every((c) => state.pantry[c] >= (needs[c] ?? 0));
}

export function cook(state: GameState, moduleId: string, recipe: RecipeId, now: number): Result {
  const m = state.modules.find((x) => x.id === moduleId);
  if (!m || m.kind !== 'galley') return fail('Not a galley.');
  if (isBusy(m, now)) return fail('The Galley is still being built.');
  if (m.cooking) return fail('Something is already cooking.');
  if (!canCook(state, recipe)) return fail('Not enough crops in the pantry.');
  advance(state, now);
  const def = BALANCE.galley.recipes[recipe];
  const needs = def.needs as Partial<Record<CropId, number>>;
  for (const c of Object.keys(needs) as CropId[]) state.pantry[c] -= needs[c] ?? 0;
  // A higher-level Galley cooks faster.
  m.cooking = { recipe, readyAt: now + Math.round(cookMs(state, m, recipe)) };
  useMood(state, 'botanist', BALANCE.crew.moodCost.cook);
  return { ok: true };
}

/** How long a recipe takes in this Galley. Higher levels, milestones and crew make it quicker. */
export function cookMs(state: GameState, m: ModuleState, recipe: RecipeId): number {
  const speed = Math.max(0.3, 1 - BALANCE.modules.galley.speedPerLevel * (m.level - 1));
  return (BALANCE.galley.recipes[recipe].cookSeconds * speed * SEC) / (kindMult(state, 'galley') * (1 + crewBonus(state, m)));
}

export function collectMeal(state: GameState, moduleId: string, now: number): Result<RecipeId> {
  const m = state.modules.find((x) => x.id === moduleId);
  if (!m || !m.cooking) return fail('Nothing cooking.');
  if (now < m.cooking.readyAt) return fail('Not ready yet.');
  const r = m.cooking.recipe;
  state.meals[r] += 1;
  state.stats.cooked[r] += 1;
  m.cooking = null;
  return { ok: true, value: r, stamps: [...award(state, 'meal-cooked'), ...gainXp(state, BALANCE.xp.cook)] };
}

export function serveMeal(state: GameState, recipe: RecipeId): Result {
  if (state.meals[recipe] <= 0) return fail('No meal to serve.');
  state.meals[recipe] -= 1;
  for (const c of state.crew) c.mood = Math.min(100, c.mood + BALANCE.crew.mealMood);
  return { ok: true, stamps: checkCrewStamps(state) };
}

export function sellMeal(state: GameState, recipe: RecipeId): Result<number> {
  if (state.meals[recipe] <= 0) return fail('No meal to sell.');
  state.meals[recipe] -= 1;
  const price = BALANCE.galley.recipes[recipe].sellPrice;
  addCredits(state, price);
  return { ok: true, value: price };
}

// ---------- Colony level ----------

/** Add colony XP. Reaching a level gives a small gift and is queued for a celebration. */
export function gainXp(state: GameState, n: number): string[] {
  if (n <= 0) return [];
  state.xp += n;
  const stamps: string[] = [];
  const target = levelForXp(state.xp);
  while (state.level < target) {
    state.level += 1;
    const r = BALANCE.levels.reward;
    addCredits(state, r.credits * state.level);
    state.parts += r.parts * state.level;
    state.pendingLevelUps.push(state.level);
    welcomeArrivals(state);
    if (state.level >= 5) stamps.push(...award(state, 'level-5'));
    if (state.level >= 10) stamps.push(...award(state, 'level-10'));
  }
  return stamps;
}

/** Share of the way to the next level, 0 to 1. */
export function levelProgress(state: GameState): { into: number; need: number; frac: number } {
  const a = xpForLevel(state.level);
  const b = xpForLevel(state.level + 1);
  const into = state.xp - a;
  const need = b - a;
  return { into, need, frac: need > 0 ? Math.max(0, Math.min(1, into / need)) : 1 };
}

export function levelReward(level: number): Cargo {
  return { credits: BALANCE.levels.reward.credits * level, parts: BALANCE.levels.reward.parts * level };
}

/** What opens up at a level, in plain words. */
export function unlocksAt(level: number): string[] {
  const out: string[] = [];
  for (const c of CROP_IDS) if (BALANCE.crops[c].unlockLevel === level) out.push(BALANCE.crops[c].name);
  for (const k of Object.keys(BALANCE.modules) as ModuleKind[]) {
    const t = BALANCE.modules[k].unlockLevel as readonly number[];
    t.forEach((l, i) => {
      if (l === level && l > 1) out.push(i === 0 ? `The ${BALANCE.modules[k].name}` : `${ordinal(i + 1)} ${BALANCE.modules[k].name}`);
    });
  }
  for (const z of ZONES) if (z.level === level) out.push(`New ground: ${z.name}`);
  for (const x of SKY_SIGHTS) if (x.level === level && level > 1) out.push(`In the sky: ${x.name}`);
  return out;
}

function ordinal(n: number) {
  return ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth'][n] ?? `#${n}`;
}

export function takeLevelUp(state: GameState): number | null {
  return state.pendingLevelUps.shift() ?? null;
}

// ---------- Earth orders ----------

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function itemPrice(it: { kind: 'crop' | 'meal'; id: string }): number {
  return it.kind === 'crop' ? BALANCE.crops[it.id as CropId].sellPrice : BALANCE.galley.recipes[it.id as RecipeId].sellPrice;
}

export function itemName(it: { kind: 'crop' | 'meal'; id: string }, short = true): string {
  if (it.kind === 'crop') return short ? BALANCE.crops[it.id as CropId].short : BALANCE.crops[it.id as CropId].name;
  return BALANCE.galley.recipes[it.id as RecipeId].name;
}

function makeOrder(state: GameState, readyAt: number): OrderState {
  const id = `o${state.nextId++}`;
  const r = rng(state.nextId * 7919 + state.stats.ordersFilled * 31);
  // The very first order is small and easy: it matches the first harvest.
  if (state.stats.ordersFilled === 0 && !state.orders.some((o) => o.items.some((i) => i.id === 'potato'))) {
    return { id, items: [{ kind: 'crop', id: 'potato', qty: 2 }], credits: 30, parts: 1, xp: 5, giver: 0, readyAt };
  }
  const pool = itemPool(state);
  const n = pool.length > 1 && r() < 0.4 ? 2 : 1;
  const items: OrderItem[] = [];
  for (let i = 0; i < n; i++) {
    const left = pool.filter((p) => !items.some((x) => x.id === p.id));
    // Favor newer, pricier things a little as the colony grows.
    const pick = left[Math.min(left.length - 1, Math.floor(Math.pow(r(), 0.8) * left.length))];
    const price = itemPrice(pick);
    let qty: number;
    if (pick.kind === 'meal') qty = 1;
    else if (price < 20) qty = 2 + Math.floor(r() * (3 + state.level / 2));
    else if (price < 60) qty = 1 + Math.floor(r() * 3);
    else qty = 1 + Math.floor(r() * 2);
    items.push({ kind: pick.kind, id: pick.id, qty });
  }
  const value = items.reduce((v, it) => v + itemPrice(it) * it.qty, 0);
  const credits = Math.max(10, Math.round((value * BALANCE.orders.rewardMultiplier) / 5) * 5);
  const parts = r() < BALANCE.orders.partsChance ? 1 + Math.floor(state.level / 3) + Math.floor(r() * 2) : 0;
  const xp = Math.max(3, Math.round(value / 6));
  return { id, items, credits, parts, xp, giver: Math.floor(r() * GIVERS.length), readyAt };
}

/** Everything the colony can make right now: unlocked crops, and meals once there is a Galley. */
export function itemPool(state: GameState): { kind: 'crop' | 'meal'; id: CropId | RecipeId }[] {
  const gh = state.modules.filter((m) => m.kind === 'greenhouse');
  const crops = CROP_IDS.filter((c) => state.level >= BALANCE.crops[c].unlockLevel && gh.some((m) => m.level >= BALANCE.crops[c].unlockGreenhouseLevel));
  const hasGalley = state.modules.some((m) => m.kind === 'galley');
  const meals = hasGalley ? RECIPE_IDS.filter((rid) => Object.keys(BALANCE.galley.recipes[rid].needs).every((c) => crops.includes(c as CropId))) : [];
  return [...crops.map((c) => ({ kind: 'crop' as const, id: c })), ...meals.map((m) => ({ kind: 'meal' as const, id: m }))];
}

export function ensureOrders(state: GameState, now: number) {
  while (state.orders.length < BALANCE.orders.slots) state.orders.push(makeOrder(state, now));
}

export function have(state: GameState, it: OrderItem): number {
  return it.kind === 'crop' ? state.pantry[it.id as CropId] : state.meals[it.id as RecipeId];
}

export function canFillOrder(state: GameState, o: OrderState, now: number): boolean {
  return now >= o.readyAt && o.items.every((it) => have(state, it) >= it.qty);
}

export function fillableOrders(state: GameState, now: number): number {
  return state.orders.filter((o) => canFillOrder(state, o, now)).length;
}

export function fillOrder(state: GameState, orderId: string, now: number): Result<OrderState> {
  const i = state.orders.findIndex((o) => o.id === orderId);
  if (i < 0) return fail('That order is gone.');
  const o = state.orders[i];
  if (now < o.readyAt) return fail('That order is still on its way.');
  const short = o.items.filter((it) => have(state, it) < it.qty).map((it) => `${it.qty - have(state, it)} more ${itemName(it)}`);
  if (short.length) return fail(`Need ${short.join(' and ')}.`);
  for (const it of o.items) {
    if (it.kind === 'crop') state.pantry[it.id as CropId] -= it.qty;
    else state.meals[it.id as RecipeId] -= it.qty;
  }
  addCredits(state, o.credits);
  state.parts += o.parts;
  state.stats.ordersFilled += 1;
  const stamps = award(state, 'order-first');
  stamps.push(...countBoardOrder(state));
  if (state.stats.ordersFilled >= 10) stamps.push(...award(state, 'orders-10'));
  stamps.push(...gainXp(state, o.xp));
  state.orders[i] = makeOrder(state, now + BALANCE.orders.refillSeconds * SEC);
  return { ok: true, value: o, stamps };
}

/** Pass on an order. A different one arrives after a short wait. Nothing is lost. */
export function swapOrder(state: GameState, orderId: string, now: number): Result {
  const i = state.orders.findIndex((o) => o.id === orderId);
  if (i < 0) return fail('That order is gone.');
  if (now < state.orders[i].readyAt) return fail('That order is still on its way.');
  state.orders[i] = makeOrder(state, now + BALANCE.orders.refillSeconds * SEC);
  return { ok: true };
}

// ---------- Mail from Earth ----------

export function mailReady(state: GameState, now: number): boolean {
  return now >= state.mailAt;
}

export interface Letter {
  from: string;
  place: string;
  text: string;
  credits: number;
  parts: number;
}

export function openMail(state: GameState, now: number): Result<Letter> {
  if (!mailReady(state, now)) return fail('No mail yet.');
  const r = rng(state.stats.mailRead * 131 + 17);
  const g = GIVERS[Math.floor(r() * GIVERS.length)];
  const [c0, c1] = BALANCE.mail.credits;
  const [p0, p1] = BALANCE.mail.parts;
  const credits = Math.round((c0 + r() * (c1 - c0)) / 5) * 5;
  const parts = p0 + Math.floor(r() * (p1 - p0 + 1));
  const text = LETTERS[state.stats.mailRead % LETTERS.length];
  addCredits(state, credits);
  state.parts += parts;
  state.stats.mailRead += 1;
  state.mailAt = now + BALANCE.mail.everySeconds * SEC;
  const stamps = [...award(state, 'mail-first'), ...gainXp(state, BALANCE.xp.mail)];
  return { ok: true, value: { from: g.name, place: g.place, text, credits, parts }, stamps };
}

// ---------- Welcome back ----------

export interface AwaySummary {
  awayMs: number;
  solar: number;
  solarFull: boolean;
  cropsReady: number;
  rocketLanded: boolean;
  podsLanded: number;
  buildsDone: number;
}

export function awaySummary(state: GameState, awayMs: number, buildsDone: number, now: number): AwaySummary {
  syncRocket(state, now);
  return {
    awayMs,
    solar: Math.floor(state.solarBank),
    solarFull: solarCap(state) > 0 && state.solarBank >= solarCap(state) - 0.5,
    cropsReady: state.modules.reduce((n, m) => n + readyCount(m, now), 0),
    rocketLanded: state.rocket.status === 'landed',
    podsLanded: state.pods.filter((p) => now >= p.arrivesAt).length,
    buildsDone,
  };
}

// ---------- Crew at work (filled in by the crew systems) ----------

/**
 * Extra output from the crew working in a module. Each worker adds a little (more with a
 * matching skill), and their average mood adds 0 to 10% on top. Never negative.
 */
export function crewBonus(state: GameState, m: ModuleState): number {
  const workers = state.crew.filter((c) => c.assigned === m.id && !(c.awayUntil > state.lastTick));
  if (!workers.length) return 0;
  let b = 0;
  let mood = 0;
  for (const c of workers) {
    const p = CREW.find((x) => x.id === c.id);
    b += p && SKILL_MODULES[p.skill].includes(m.kind) ? BALANCE.crew.matchBonus : BALANCE.crew.otherBonus;
    mood += moodBonus(c.mood);
  }
  return b + mood / workers.length;
}

/** A gentle incident can slow one module down for a while (1 = normal). */
export function incidentMult(state: GameState, m: ModuleState): number {
  return incidentPace(state, m);
}