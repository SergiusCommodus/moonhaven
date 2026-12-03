import { BALANCE, CROP_IDS, RECIPE_IDS, type CropId, type ModuleKind, type RecipeId } from '../config/balance';
import { CREW } from '../config/crew';
import { ZONE_IDS } from '../config/zones';
import type { CarePackage } from './extras';

/**
 * Save schema version.
 * 3 = wide modules, crew skills, order boards (December 2026).
 * 4 = mishaps, colony log, rover trips, daily goals, Moon Man, events, crater snapshots.
 * 5 = Astro Colony: 2D only, zones and sky sights. Saves from the 3D game load as they are.
 */
export const SAVE_VERSION = 5;

export interface Cargo {
  credits: number;
  parts: number;
}

export interface PlotState {
  crop: CropId | null;
  plantedAt: number;
  readyAt: number;
}

export interface CookingState {
  recipe: RecipeId;
  readyAt: number;
}

export interface ModuleState {
  id: string;
  kind: ModuleKind;
  col: number;
  row: number;
  /** Tiles wide (1 to 3). A wide module covers col .. col + width - 1. */
  width: number;
  level: number;
  /** Time when construction finishes, or null if built. */
  buildingUntil: number | null;
  /** Time when the current upgrade finishes, or null. */
  upgradingUntil: number | null;
  plots: PlotState[];
  cooking: CookingState | null;
}

export interface CrewNeed {
  /** Which need (see config/crew.ts NEEDS). */
  id: string;
  at: number;
}

export interface CrewState {
  id: string;
  mood: number;
  lastHiAt: number;
  /** The module this crew member works in, or null. */
  assigned: string | null;
  /** Something small they would love, with a one tap fix. */
  need: CrewNeed | null;
  /** Out on a rover expedition until this time (0 = home). */
  awayUntil: number;
  /** When they arrived at the colony. */
  joinedAt: number;
}

/** home = nothing on the pad; flying = on the way; landed = cargo to unload; loading = cargo slots open until it departs. */
export type RocketStatus = 'home' | 'flying' | 'landed' | 'loading';

/** One cargo slot on the Rocket Window or one crate in the Grand Shipment. */
export interface CargoSlot {
  item: OrderItem;
  done: boolean;
  credits: number;
}

export interface RocketWindowState {
  openedAt: number;
  departsAt: number;
  slots: CargoSlot[];
}

export interface GrandShipmentState {
  /** Week number since the game's first Monday. */
  week: number;
  startsAt: number;
  endsAt: number;
  crates: CargoSlot[];
  /** All crates shipped and the Care Package sent. */
  done: boolean;
}

export interface RocketState {
  status: RocketStatus;
  launchedAt: number;
  arrivesAt: number;
  /** Trip length before any Liftoff speed-up, in ms. */
  tripMs: number;
  liftoffScore: number | null;
}

export interface PodState {
  id: string;
  label: string;
  arrivesAt: number;
  cargo: Cargo;
}

export interface BoostState {
  eventId: string;
  vehicle: string;
  startsAt: number;
  endsAt: number;
}

export interface OrderItem {
  kind: 'crop' | 'meal';
  id: CropId | RecipeId;
  qty: number;
}

export interface OrderState {
  id: string;
  items: OrderItem[];
  credits: number;
  parts: number;
  xp: number;
  /** Index into GIVERS. */
  giver: number;
  /** The order shows up at this time (a short wait after the last one was filled). */
  readyAt: number;
}

export interface TutorialState {
  planted: boolean;
  built: boolean;
  harvested: boolean;
  ordered: boolean;
  unloaded: boolean;
  /** The 5 first-steps goals are done (or this colony is older than them). */
  firstSteps?: boolean;
}

export interface Stats {
  rocketsLaunched: number;
  rocketsLanded: number;
  liftoffTries: number;
  bestLiftoff: number;
  harvested: Record<CropId, number>;
  cooked: Record<RecipeId, number>;
  realLaunchesSeen: number;
  creditsEarned: number;
  ordersFilled: number;
  mailRead: number;
  /** Orders filled on every board together (Supply Desk, Rocket Window, Grand Shipment). */
  boardOrders: number;
  rocketSlotsLoaded: number;
  cratesShipped: number;
  grandShipments: number;
  carePackagesOpened: number;
  merges: number;
  needsFixed: number;
  hellos: number;
  incidentsFixed: number;
  expeditions: number;
  goalsDone: number;
  moonManGifts: number;
  photos: number;
  visits: number;
  harvests: number;
  plantings: number;
}

export interface GameState {
  version: number;
  /** The colony's name, picked in the first minute. */
  colonyName: string;
  /** How many times the game was opened. Incidents wait for the second. */
  sessions: number;
  /** Total time the game has been open and visible (ms). */
  playMs: number;
  /** New craters founded (each gives the Pioneer Bonus). */
  craters: number;
  createdAt: number;
  lastTick: number;
  credits: number;
  parts: number;
  /** Solar earnings waiting to be collected. Capped by solarCap(). */
  solarBank: number;
  pantry: Record<CropId, number>;
  meals: Record<RecipeId, number>;
  modules: ModuleState[];
  crew: CrewState[];
  rocket: RocketState;
  pods: PodState[];
  boosts: BoostState[];
  seenLaunchIds: string[];
  stats: Stats;
  tutorial: TutorialState;
  stamps: string[];
  nextId: number;
  /** Colony experience and level. */
  xp: number;
  level: number;
  /** Levels reached that the player has not seen the celebration for yet. */
  pendingLevelUps: number[];
  orders: OrderState[];
  /** When the next letter from Earth arrives. */
  mailAt: number;
  /** Play time when the next crew need may show up. */
  nextNeedPlayMs: number;
  rocketWindow: RocketWindowState | null;
  grand: GrandShipmentState | null;
  /** Earned gifts waiting to be opened. Contents are fixed and shown before opening. */
  carePackages: CarePackage[];
  /** Cosmetic decor and finds on the shelf. */
  keepsakes: string[];
  /** The one gentle mishap going on right now, if any. Only ever starts while the game is open. */
  incident: IncidentState | null;
  /** Play time when the next mishap may happen. */
  nextIncidentPlayMs: number;
  /** The colony log: funny lines about what happened. Newest last. */
  log: LogLine[];
  /** Rover trips out and back. */
  expeditions: Expedition[];
  /** Three goals a day. */
  daily: DailyState | null;
  /** The Moon Man drops by now and then with a small gift. */
  moonMan: { nextPlayMs: number; peeking: boolean; visits: number; untilPlayMs: number };
  /** Holiday event progress by event id: counters at the start and goals claimed. */
  events: Record<string, EventProgress>;
  /** Older colonies kept as snapshots after founding a New Crater. */
  snapshots: ColonySnapshot[];
  /** The Astro look picked on the Sky page (nebula, aurora, solar, deep). Looks only. */
  look: string;
  /** Zones opened around the base (config/zones.ts). */
  zones: string[];
  /** Sky sights already announced (config/sky.ts). */
  skySeen: string[];
}

export interface IncidentState {
  id: string;
  startedAt: number;
  /** When it sorts itself out if nobody helps. Helping just makes it faster. */
  endsAt: number;
  taps: number;
  needTaps: number;
  moduleId: string | null;
}

export interface LogLine {
  at: number;
  text: string;
  icon: string;
}

export interface ExpeditionFind {
  credits: number;
  parts: number;
  keepsake?: string;
  stamp?: string;
}

export interface Expedition {
  id: string;
  crewId: string;
  routeId: string;
  startedAt: number;
  returnsAt: number;
  /** Typewriter log lines, each shown once its time comes. */
  lines: { at: number; text: string }[];
  finds: ExpeditionFind;
  letter: string;
  /** Collected by the player after return. */
  done: boolean;
}

export interface DailyGoal {
  id: string;
  /** Which stat it counts. */
  stat: string;
  target: number;
  /** Stat value when the goal was handed out. */
  base: number;
  text: string;
  reward: { credits?: number; parts?: number; keepsake?: string; stamp?: string };
  claimed: boolean;
}

export interface DailyState {
  /** Day number (days since 2024-01-01 UTC). */
  day: number;
  goals: DailyGoal[];
  swapUsed: boolean;
  /** All three done: a Care Package is given once. */
  bonusGiven: boolean;
}

export interface EventProgress {
  base: Record<string, number>;
  claimed: number[];
}

export interface ColonySnapshot {
  crater: number;
  name: string;
  level: number;
  savedAt: number;
  stamps: number;
  modules: { kind: ModuleKind; col: number; row: number; width: number; level: number }[];
}

function zeroRecord<K extends string>(keys: readonly K[]): Record<K, number> {
  const out = {} as Record<K, number>;
  for (const k of keys) out[k] = 0;
  return out;
}

export function emptyPlots(count: number): PlotState[] {
  return Array.from({ length: count }, () => ({ crop: null, plantedAt: 0, readyAt: 0 }));
}

export function makeModule(id: string, kind: ModuleKind, col: number, row: number, buildingUntil: number | null): ModuleState {
  return {
    id,
    kind,
    col,
    row,
    width: 1,
    level: 1,
    buildingUntil,
    upgradingUntil: null,
    plots: kind === 'greenhouse' ? emptyPlots(BALANCE.modules.greenhouse.plots[0]) : [],
    cooking: null,
  };
}

export function createNewState(now: number): GameState {
  return {
    version: SAVE_VERSION,
    colonyName: '',
    sessions: 0,
    playMs: 0,
    craters: 0,
    createdAt: now,
    lastTick: now,
    credits: BALANCE.start.credits,
    parts: BALANCE.start.parts,
    solarBank: 0,
    pantry: zeroRecord(CROP_IDS),
    meals: zeroRecord(RECIPE_IDS),
    modules: [makeModule('m1', 'habitat', 1, 1, null), makeModule('m2', 'greenhouse', 2, 3, null)],
    crew: CREW.filter((c) => c.arrives <= 1).map((c) => ({ id: c.id, mood: BALANCE.crew.startMood, lastHiAt: 0, assigned: ({ dot: 'm2', gus: 'm1', vera: 'm1' } as Record<string, string>)[c.id] ?? null, need: null, awayUntil: 0, joinedAt: now })),
    nextNeedPlayMs: 0,
    rocket: { status: 'home', launchedAt: 0, arrivesAt: 0, tripMs: 0, liftoffScore: null },
    pods: [],
    boosts: [],
    seenLaunchIds: [],
    stats: {
      rocketsLaunched: 0,
      rocketsLanded: 0,
      liftoffTries: 0,
      bestLiftoff: 0,
      harvested: zeroRecord(CROP_IDS),
      cooked: zeroRecord(RECIPE_IDS),
      realLaunchesSeen: 0,
      creditsEarned: 0,
      ordersFilled: 0,
      mailRead: 0,
      boardOrders: 0,
      rocketSlotsLoaded: 0,
      cratesShipped: 0,
      grandShipments: 0,
      carePackagesOpened: 0,
      merges: 0,
      needsFixed: 0,
      hellos: 0,
      incidentsFixed: 0,
      expeditions: 0,
      goalsDone: 0,
      moonManGifts: 0,
      photos: 0,
      visits: 0,
      harvests: 0,
      plantings: 0,
    },
    tutorial: { planted: false, built: false, harvested: false, ordered: false, unloaded: false },
    stamps: [],
    nextId: 3,
    xp: 0,
    level: 1,
    pendingLevelUps: [],
    orders: [],
    mailAt: now + BALANCE.mail.firstSeconds * 1000,
    rocketWindow: null,
    grand: null,
    carePackages: [],
    keepsakes: [],
    incident: null,
    nextIncidentPlayMs: 0,
    log: [],
    expeditions: [],
    daily: null,
    moonMan: { nextPlayMs: 0, peeking: false, visits: 0, untilPlayMs: 0 },
    events: {},
    snapshots: [],
    look: 'nebula',
    zones: [],
    skySeen: ['shooting'],
  };
}

/** Total XP needed to reach a level. */
export function xpForLevel(level: number): number {
  const t = BALANCE.levels.xp;
  if (level <= 1) return 0;
  if (level <= t.length) return t[level - 1];
  return t[t.length - 1] + (level - t.length) * BALANCE.levels.after;
}

export function levelForXp(xp: number): number {
  let l = 1;
  while (xpForLevel(l + 1) <= xp && l < 99) l++;
  return l;
}

/** A fair starting XP for colonies saved before levels existed. */
function estimateXp(s: GameState): number {
  let xp = 0;
  for (const c of CROP_IDS) xp += (s.stats.harvested[c] ?? 0) * BALANCE.crops[c].xp;
  xp += s.stats.rocketsLanded * BALANCE.xp.rocket;
  xp += Math.max(0, s.modules.length - 2) * BALANCE.xp.build;
  for (const m of s.modules) for (let l = 2; l <= m.level; l++) xp += l * BALANCE.xp.upgrade;
  return xp;
}

/**
 * Fill in anything missing from an older or partial save, so new features
 * never break an existing colony.
 */
export function migrate(raw: unknown, now: number): GameState {
  const fresh = createNewState(now);
  if (!raw || typeof raw !== 'object') return fresh;
  const s = raw as Partial<GameState>;
  const merged: GameState = {
    ...fresh,
    ...s,
    version: SAVE_VERSION,
    pantry: { ...fresh.pantry, ...(s.pantry ?? {}) },
    meals: { ...fresh.meals, ...(s.meals ?? {}) },
    stats: {
      ...fresh.stats,
      ...(s.stats ?? {}),
      harvested: { ...fresh.stats.harvested, ...(s.stats?.harvested ?? {}) },
      cooked: { ...fresh.stats.cooked, ...(s.stats?.cooked ?? {}) },
    },
    tutorial: { ...fresh.tutorial, ...(s.tutorial ?? {}) },
    rocket: { ...fresh.rocket, ...(s.rocket ?? {}) },
    modules: Array.isArray(s.modules) && s.modules.length ? s.modules.map((m) => ({ ...makeModule(m.id, m.kind, m.col, m.row, null), ...m })) : fresh.modules,
    crew: [...fresh.crew.map((c) => ({ ...c, ...(s.crew?.find((x) => x.id === c.id) ?? {}) })), ...(Array.isArray(s.crew) ? s.crew.filter((x) => x && CREW.some((p) => p.id === x.id) && !fresh.crew.some((f) => f.id === x.id)).map((x) => ({ ...fresh.crew[0], ...x })) : [])].map((c) => ({ ...c, assigned: c.assigned ?? null, need: c.need ?? null, awayUntil: Number(c.awayUntil) || 0, joinedAt: Number(c.joinedAt) || now })),
    pods: Array.isArray(s.pods) ? s.pods : [],
    boosts: Array.isArray(s.boosts) ? s.boosts : [],
    seenLaunchIds: Array.isArray(s.seenLaunchIds) ? s.seenLaunchIds : [],
    stamps: Array.isArray(s.stamps) ? s.stamps : [],
    orders: Array.isArray(s.orders) ? s.orders.filter((o) => o && Array.isArray(o.items)) : [],
    pendingLevelUps: Array.isArray(s.pendingLevelUps) ? s.pendingLevelUps : [],
    carePackages: Array.isArray(s.carePackages) ? s.carePackages.filter((p) => p && p.contents) : [],
    keepsakes: Array.isArray(s.keepsakes) ? s.keepsakes : [],
    rocketWindow: s.rocketWindow && Array.isArray(s.rocketWindow.slots) ? s.rocketWindow : null,
    grand: s.grand && Array.isArray(s.grand.crates) ? s.grand : null,
    incident: s.incident && typeof s.incident.id === 'string' ? s.incident : null,
    log: Array.isArray(s.log) ? s.log.filter((l) => l && typeof l.text === 'string').slice(-60) : [],
    expeditions: Array.isArray(s.expeditions) ? s.expeditions.filter((e) => e && Array.isArray(e.lines) && e.finds) : [],
    daily: s.daily && Array.isArray(s.daily.goals) ? s.daily : null,
    moonMan: { ...fresh.moonMan, ...(s.moonMan ?? {}) },
    events: s.events && typeof s.events === 'object' ? s.events : {},
    snapshots: Array.isArray(s.snapshots) ? s.snapshots : [],
    look: typeof s.look === 'string' ? s.look : 'nebula',
    zones: Array.isArray(s.zones) ? s.zones.filter((z) => ZONE_IDS.includes(z)) : [],
    skySeen: Array.isArray(s.skySeen) ? s.skySeen.filter((x) => typeof x === 'string') : ['shooting'],
  };
  if (merged.rocket.status === 'loading' && !merged.rocketWindow) merged.rocket.status = 'home';
  // Colonies from before the first-steps card skip it once they are past the start.
  if (s.tutorial && s.tutorial.firstSteps === undefined && (merged.stats.ordersFilled > 0 || merged.level >= 3)) merged.tutorial.firstSteps = true;
  if (typeof s.xp !== 'number' || !Number.isFinite(s.xp)) {
    merged.xp = s.modules ? estimateXp(merged) : 0;
    merged.pendingLevelUps = [];
  }
  merged.level = levelForXp(merged.xp);
  // Colonies from before names existed keep the name everyone knew.
  if (typeof merged.colonyName !== 'string' || (!merged.colonyName && s.modules)) merged.colonyName = s.modules ? 'Moonhaven' : '';
  for (const m of merged.modules) if (![1, 2, 3].includes(m.width)) m.width = 1;
  for (const n of ['credits', 'parts', 'solarBank', 'lastTick', 'createdAt', 'nextId', 'mailAt', 'sessions', 'playMs', 'craters', 'nextNeedPlayMs', 'nextIncidentPlayMs'] as const) {
    if (typeof merged[n] !== 'number' || !Number.isFinite(merged[n])) merged[n] = fresh[n];
  }
  // A clock that jumped backwards should never take anything away.
  if (merged.lastTick > now) merged.lastTick = now;
  return merged;
}
