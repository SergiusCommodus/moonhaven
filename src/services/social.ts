/**
 * The friends layer, behind interfaces so a real backend (Supabase) can be plugged
 * in later without touching the screens. Today it runs on local sample data only:
 * no network, no accounts, no keys.
 *
 * Safety by design: friends can only send preset postcards (no free text), visits
 * are read-only, and the only visit action is a friendly wave (once a day each).
 */
import type { ModuleKind } from '../config/balance';
import type { GameState } from '../core/state';

export interface FriendColony {
  name: string;
  level: number;
  craters: number;
  stamps: number;
  keepsakes: string[];
  modules: { kind: ModuleKind; col: number; row: number; width: number; level: number }[];
}

export interface Friend {
  id: string;
  name: string;
  /** Short line under the name. */
  status: string;
  colony: FriendColony;
}

/** Preset postcard ids. The words live in the game, never typed by players. */
export const POSTCARDS: Record<string, string> = {
  hello: 'Hello from my crater!',
  'nice-base': 'Your colony looks wonderful.',
  'thanks-help': 'Thanks for the help this week!',
  'happy-holidays': 'Happy holidays from all of us!',
  'see-stars': 'Looking at the same stars as you.',
};

export type VisitAction = 'wave';

export interface FriendService {
  listFriends(): Promise<Friend[]>;
  getColony(friendId: string): Promise<FriendColony | null>;
  /** Returns false if already done today. */
  leaveAction(friendId: string, action: VisitAction): Promise<boolean>;
  sendPostcard(friendId: string, presetId: keyof typeof POSTCARDS): Promise<boolean>;
  /** Postcards friends sent you (preset ids). */
  inbox(): Promise<{ from: string; presetId: string; at: number }[]>;
}

export interface CrewMember {
  id: string;
  name: string;
  points: number;
  you?: boolean;
}

export interface CrewBoard {
  crewName: string;
  /** Week starts Monday 00:00 UTC. */
  weekStart: number;
  weekEnd: number;
  members: CrewMember[];
  contract: { text: string; goal: number; progress: number; reward: string };
}

export interface LeaderboardService {
  crewWeek(state: GameState, now: number): Promise<CrewBoard>;
}

// ---------- Local sample data ----------

const WEEK = 7 * 86_400_000;
const EPOCH_MONDAY = Date.UTC(2024, 0, 1);

export function weekStartOf(now: number) {
  return EPOCH_MONDAY + Math.floor((now - EPOCH_MONDAY) / WEEK) * WEEK;
}

function m(kind: ModuleKind, col: number, row: number, level: number, width = 1) {
  return { kind, col, row, level, width };
}

export const SAMPLE_FRIENDS: Friend[] = [
  {
    id: 'f-june',
    name: 'June',
    status: 'Growing pumpkins for the holiday',
    colony: { name: 'Silver Sea', level: 12, craters: 1, stamps: 38, keepsakes: ['lava-lamp', 'jukebox', 'flamingo', 'snowman'], modules: [m('habitat', 1, 1, 6), m('greenhouse', 0, 3, 5, 2), m('greenhouse', 2, 3, 5), m('solar', 3, 0, 7, 2), m('solar', 4, 2, 6), m('galley', 0, 0, 4)] },
  },
  {
    id: 'f-arthur',
    name: 'Arthur',
    status: 'Just founded a New Crater',
    colony: { name: 'Copernicus Corner', level: 4, craters: 2, stamps: 52, keepsakes: ['telescope', 'old-probe', 'radio'], modules: [m('habitat', 2, 2, 2), m('greenhouse', 2, 3, 2), m('solar', 0, 0, 3)] },
  },
  {
    id: 'f-rosa',
    name: 'Rosa',
    status: 'Three-wide solar farm, very proud',
    colony: { name: 'Rosa’s Rest', level: 15, craters: 0, stamps: 44, keepsakes: ['disco-ball', 'string-lights', 'teapot', 'cactus', 'gnome'], modules: [m('habitat', 1, 1, 8), m('solar', 0, 4, 7, 3), m('greenhouse', 3, 3, 7, 2), m('galley', 4, 1, 6), m('solar', 0, 2, 6)] },
  },
  {
    id: 'f-sam',
    name: 'Sam',
    status: 'Out on a rover trip',
    colony: { name: 'Tycho Town', level: 8, craters: 0, stamps: 26, keepsakes: ['moon-rock', 'crystal'], modules: [m('habitat', 1, 2, 4), m('greenhouse', 2, 2, 4), m('greenhouse', 3, 2, 3), m('solar', 1, 0, 5), m('galley', 4, 4, 2)] },
  },
];

/** Keeps a little local record of waves and postcards. */
class LocalStore {
  private key = 'moonhaven.social';
  read(): { actions: Record<string, number>; sent: { to: string; presetId: string; at: number }[] } {
    try {
      return { actions: {}, sent: [], ...JSON.parse(localStorage.getItem(this.key) || '{}') };
    } catch {
      return { actions: {}, sent: [] };
    }
  }
  write(v: ReturnType<LocalStore['read']>) {
    try {
      localStorage.setItem(this.key, JSON.stringify(v));
    } catch {
      /* storage may be off */
    }
  }
}

export class LocalFriendService implements FriendService {
  private store = new LocalStore();
  constructor(private friends = SAMPLE_FRIENDS, private clock: () => number = () => Date.now()) {}

  async listFriends() {
    return this.friends;
  }

  async getColony(friendId: string) {
    return this.friends.find((f) => f.id === friendId)?.colony ?? null;
  }

  async leaveAction(friendId: string, action: VisitAction) {
    const v = this.store.read();
    const day = Math.floor(this.clock() / 86_400_000);
    const k = `${friendId}:${action}`;
    if (v.actions[k] === day) return false;
    v.actions[k] = day;
    this.store.write(v);
    return true;
  }

  async sendPostcard(friendId: string, presetId: keyof typeof POSTCARDS) {
    if (!POSTCARDS[presetId]) return false;
    const v = this.store.read();
    v.sent.push({ to: friendId, presetId, at: this.clock() });
    v.sent = v.sent.slice(-50);
    this.store.write(v);
    return true;
  }

  async inbox() {
    const t = this.clock();
    return [
      { from: 'June', presetId: 'happy-holidays', at: t - 3 * 3_600_000 },
      { from: 'Rosa', presetId: 'nice-base', at: t - 26 * 3_600_000 },
    ];
  }
}

/**
 * Weekly crew board on sample data. Your points come from what you did this week
 * (orders, crates, rover trips, goals). Friends' points are fixed sample numbers
 * that grow through the week so the board feels alive.
 */
export class LocalLeaderboardService implements LeaderboardService {
  private baseKey = 'moonhaven.crewweek';

  myPoints(state: GameState, now: number): number {
    const week = weekStartOf(now);
    const score = (s: GameState) => s.stats.boardOrders * 10 + s.stats.cratesShipped * 15 + (s.stats.expeditions ?? 0) * 20 + (s.stats.goalsDone ?? 0) * 15 + (s.stats.incidentsFixed ?? 0) * 5;
    let base: { week: number; score: number } | null = null;
    try {
      base = JSON.parse(localStorage.getItem(this.baseKey) || 'null');
    } catch {
      base = null;
    }
    if (!base || base.week !== week) {
      base = { week, score: score(state) };
      try {
        localStorage.setItem(this.baseKey, JSON.stringify(base));
      } catch {
        /* storage may be off */
      }
    }
    return Math.max(0, score(state) - base.score);
  }

  async crewWeek(state: GameState, now: number): Promise<CrewBoard> {
    const weekStart = weekStartOf(now);
    const frac = Math.min(1, (now - weekStart) / WEEK);
    const grow = (n: number) => Math.round(n * (0.15 + frac * 0.85));
    const you = this.myPoints(state, now);
    const members: CrewMember[] = [
      { id: 'me', name: state.colonyName || 'You', points: you, you: true },
      { id: 'f-june', name: 'June', points: grow(420) },
      { id: 'f-rosa', name: 'Rosa', points: grow(610) },
      { id: 'f-sam', name: 'Sam', points: grow(260) },
      { id: 'f-arthur', name: 'Arthur', points: grow(330) },
    ].sort((a, b) => b.points - a.points);
    const total = members.reduce((n, x) => n + x.points, 0);
    return {
      crewName: 'The Tranquility Pals',
      weekStart,
      weekEnd: weekStart + WEEK,
      members,
      contract: { text: 'Crew contract: earn 2,000 points together this week', goal: 2000, progress: Math.min(2000, total), reward: 'Sample board for now. Real crew rewards start when friends go online.' },
    };
  }
}

/** The services the game uses. Swap these for Supabase ones later. */
export const friends: FriendService = new LocalFriendService();
export const leaderboard: LeaderboardService = new LocalLeaderboardService();
