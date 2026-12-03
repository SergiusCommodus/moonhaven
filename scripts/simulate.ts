/**
 * Plays 7 days of Astro Colony with a simple player and prints how the economy feels.
 * Run with: npm run simulate
 *
 * The player checks in 4 times a day, does every sensible chore, and buys the
 * best value thing they can afford. Waits are counted in minutes of play (time
 * with the game open), because a wait while the game is closed costs nothing.
 */
import { BALANCE, CROP_IDS, RECIPE_IDS, type CropId, type ModuleKind, type RecipeId } from '../src/config/balance';
import { createNewState, type GameState, type ModuleState } from '../src/core/state';
import * as R from '../src/core/rules';
import { byLevel, upgradePrice } from '../src/core/economy';
import * as B from '../src/core/boards';
import { openCarePackage } from '../src/core/extras';
import { ZONES } from '../src/config/zones';
import { openTiles, zoneNeeds, zoneOpen } from '../src/core/zones';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
/** [minute of the day, session length in minutes] */
const SESSIONS: [number, number][] = [
  [8 * 60, 10],
  [12 * 60 + 30, 6],
  [18 * 60 + 30, 15],
  [22 * 60, 8],
];
const STEP = 15_000;
const TYPICAL_SESSION = SESSIONS.reduce((a, s) => a + s[1], 0) / SESSIONS.length;
const EARLY_LIMIT = 20;

const T0 = Date.UTC(2026, 11, 7, 0, 0, 0);
const s: GameState = createNewState(T0 + SESSIONS[0][0] * MIN);
s.colonyName = 'Simville';

let playMin = 0;
let lastBuyAt = 0;
interface Buy {
  day: number;
  at: number;
  what: string;
  wait: number;
}
const buys: Buy[] = [];

function nextVisitMs(t: number): number {
  const dayStart = T0 + Math.floor((t - T0) / DAY) * DAY;
  for (const [m] of SESSIONS) if (dayStart + m * MIN > t + 30 * MIN) return dayStart + m * MIN - t;
  return dayStart + DAY + SESSIONS[0][0] * MIN - t;
}

function cropValuePerHour(t: number): number {
  let best = 0;
  for (const c of CROP_IDS) {
    if (s.level < BALANCE.crops[c].unlockLevel) continue;
    const grow = R.growMs(s, c);
    best = Math.max(best, (BALANCE.crops[c].sellPrice * BALANCE.orders.rewardMultiplier) / (Math.max(grow, Math.min(nextVisitMs(t), 6 * HOUR)) / HOUR));
  }
  return best;
}

function firstFreeTile(): [number, number] | null {
  for (const t of openTiles(s)) if (R.isTileFree(s, t.col, t.row)) return [t.col, t.row];
  return null;
}

interface Option {
  what: string;
  credits: number;
  parts: number;
  value: number;
  run: (t: number) => R.Result<unknown>;
}

function options(t: number): Option[] {
  const out: Option[] = [];
  const cvh = cropValuePerHour(t);
  for (const kind of ['solar', 'greenhouse', 'galley'] as ModuleKind[]) {
    const cost = R.nextBuildCost(s, kind);
    if (!cost || s.level < R.buildUnlockLevel(s, kind)) continue;
    const tile = firstFreeTile();
    if (!tile) continue;
    let gain = 0;
    if (kind === 'solar') gain = BALANCE.modules.solar.creditsPerHour[0] * R.kindMult(s, 'solar');
    if (kind === 'greenhouse') gain = R.plotsFor(1) * cvh;
    if (kind === 'galley') gain = 60;
    out.push({ what: `build ${kind}`, credits: cost.credits, parts: cost.parts, value: gain / Math.max(1, cost.credits), run: (tt) => R.build(s, kind, tile[0], tile[1], tt) });
  }
  for (const m of s.modules) {
    if (m.buildingUntil !== null || m.upgradingUntil !== null) continue;
    const cost = upgradePrice(m.level, m.width);
    if (!cost) continue;
    let gain = 0;
    if (m.kind === 'solar') gain = (byLevel(BALANCE.modules.solar.creditsPerHour, m.level + 1) - byLevel(BALANCE.modules.solar.creditsPerHour, m.level)) * R.moduleMult(s, m) * R.kindMult(s, 'solar');
    if (m.kind === 'greenhouse') gain = Math.max(0.3, R.plotsFor(m.level + 1, m.width) - R.plotsFor(m.level, m.width)) * cvh;
    if (m.kind === 'habitat') gain = 6;
    if (m.kind === 'galley') gain = 10;
    out.push({ what: `upgrade ${m.kind} to ${m.level + 1}`, credits: cost.credits, parts: cost.parts, value: gain / Math.max(1, cost.credits), run: (tt) => R.upgrade(s, m.id, tt) });
  }
  // Zones: new ground with a small perk each.
  const greens = s.modules.filter((m) => m.kind === 'greenhouse').reduce((a, m) => a + R.plotsFor(m.level, m.width), 0);
  for (const z of ZONES) {
    if (zoneOpen(s, z.id) || s.level < z.level) continue;
    let gain = 8;
    if (z.adds?.solar) gain = BALANCE.modules.solar.creditsPerHour[0] * R.kindMult(s, 'solar');
    if (z.adds?.greenhouse) gain = R.plotsFor(1) * cvh;
    if (z.growFaster) gain = greens * cvh * z.growFaster;
    if (z.tripShorter) gain = 30;
    out.push({ what: `open zone ${z.name}`, credits: z.credits, parts: z.parts, value: gain / Math.max(1, z.credits), run: (tt) => (zoneNeeds(s, z.id) ? { ok: false } : R.unlockZone(s, z.id, tt)) });
  }
  return out.sort((a, b) => b.value - a.value);
}

function wanted(): Partial<Record<CropId, number>> {
  const want: Partial<Record<CropId, number>> = {};
  for (const o of s.orders) for (const it of o.items) if (it.kind === 'crop') want[it.id as CropId] = (want[it.id as CropId] ?? 0) + it.qty;
  return want;
}

function chores(t: number, endOfSession: boolean) {
  R.advance(s, t);
  for (const p of [...s.pods]) R.collectPod(s, p.id, t);
  R.syncRocket(s, t);
  if (s.rocket.status === 'landed') R.unloadRocket(s, t);
  if (s.rocket.status === 'home') {
    R.orderRocket(s, t);
    if (s.stats.liftoffTries < 3) R.applyLiftoff(s, 0.7, t);
  }
  if (R.mailReady(s, t)) R.openMail(s, t);
  if (s.solarBank >= 1) R.collectSolar(s);
  for (const m of s.modules) {
    if (m.kind === 'greenhouse') R.harvest(s, m.id, t);
    if (m.kind === 'galley' && m.cooking && t >= m.cooking.readyAt) R.collectMeal(s, m.id, t);
  }
  for (let again = true; again; ) {
    again = false;
    for (const o of s.orders) if (R.canFillOrder(s, o, t) && R.fillOrder(s, o.id, t).ok) again = true;
  }
  // Rocket Window and Grand Shipment.
  if (s.rocket.status === 'loading' && s.rocketWindow) {
    s.rocketWindow.slots.forEach((_, i) => B.loadSlot(s, i, t));
    // Load what we can, then send it off so the next rocket can come.
    B.departRocket(s, t);
  }
  if (s.grand && B.grandOpen(s, t)) s.grand.crates.forEach((_, i) => B.shipCrate(s, i, t));
  for (const p of [...s.carePackages]) openCarePackage(s, p.id);
  // Cook what orders want, else the priciest meal we can make.
  for (const m of s.modules.filter((x) => x.kind === 'galley' && !x.cooking && !R.isBusy(x, t))) {
    const asked = s.orders.flatMap((o) => o.items.filter((i) => i.kind === 'meal').map((i) => i.id as RecipeId));
    const pick = [...asked, ...[...RECIPE_IDS].reverse()].find((r) => R.canCook(s, r));
    if (pick) R.cook(s, m.id, pick, t);
  }
  // Plant: what orders need first, else the best value for the time until the next visit.
  const want = wanted();
  for (const m of s.modules.filter((x) => x.kind === 'greenhouse' && !R.isBusy(x, t))) {
    if (!m.plots.some((p) => p.crop === null)) continue;
    const ok = CROP_IDS.filter((c) => !R.cropLockText(s, m, c));
    const needed = ok.find((c) => (want[c] ?? 0) > s.pantry[c] && R.growMs(s, c) <= nextVisitMs(t) + 2 * HOUR);
    const horizon = endOfSession ? nextVisitMs(t) : 10 * MIN;
    const best = [...ok].sort((a, b) => BALANCE.crops[b].sellPrice / Math.max(R.growMs(s, b), horizon) - BALANCE.crops[a].sellPrice / Math.max(R.growMs(s, a), horizon))[0];
    R.plantAll(s, m.id, needed ?? best, t);
  }
  if (endOfSession) {
    // Sell what no order is asking for (keep a few for later orders).
    for (const c of CROP_IDS) {
      const keep = (want[c] ?? 0) + 4;
      if (s.pantry[c] > keep) R.sellCrop(s, c, s.pantry[c] - keep);
    }
  }
  // Buy the best value thing we can afford; save up if the best is close.
  for (let k = 0; k < 4; k++) {
    const opts = options(t);
    if (!opts.length) break;
    const pick = opts.find((o) => o.credits <= s.credits && o.parts <= s.parts && o.value >= opts[0].value * 0.4);
    if (!pick) break;
    const r = pick.run(t);
    if (!r.ok) break;
    const day = Math.floor((t - T0) / DAY) + 1;
    buys.push({ day, at: playMin, what: pick.what, wait: playMin - lastBuyAt });
    lastBuyAt = playMin;
  }
}

interface DayRow {
  day: number;
  level: number;
  coinsPerHour: number;
  coinsPerPlayHour: number;
  buys: number;
  longestWait: number;
  longWaits: number;
  modules: string;
}
const rows: DayRow[] = [];
let earnedAtDayStart = 0;
for (let day = 0; day < 7; day++) {
  const playAtDayStart = playMin;
  for (const [startMin, len] of SESSIONS) {
    const start = T0 + day * DAY + startMin * MIN;
    for (let k = 0; k * STEP < len * MIN; k++) {
      const t = start + k * STEP;
      chores(t, (k + 1) * STEP >= len * MIN);
      playMin += STEP / MIN;
    }
  }
  R.advance(s, T0 + (day + 1) * DAY - 1);
  const todays = buys.filter((b) => b.day === day + 1);
  const earned = s.stats.creditsEarned - earnedAtDayStart;
  earnedAtDayStart = s.stats.creditsEarned;
  rows.push({
    day: day + 1,
    level: s.level,
    coinsPerHour: Math.round(earned / 24),
    coinsPerPlayHour: Math.round(earned / ((playMin - playAtDayStart) / 60)),
    buys: todays.length,
    longestWait: Math.round(Math.max(0, ...todays.map((b) => b.wait))),
    longWaits: todays.filter((b) => b.wait > TYPICAL_SESSION).length,
    modules: summary(s.modules),
  });
}

function summary(ms: ModuleState[]) {
  const k = (kind: ModuleKind) => ms.filter((m) => m.kind === kind).map((m) => m.level).join(',');
  return `solar[${k('solar')}] green[${k('greenhouse')}] galley[${k('galley')}] hab[${k('habitat')}]`;
}

const pad = (v: unknown, n: number) => String(v).padStart(n);
console.log(`\nAstro Colony 7 day simulation · ${SESSIONS.length} visits a day, ${SESSIONS.reduce((a, x) => a + x[1], 0)} min of play a day\n`);
console.log('Day  Level  Coins/h  Coins/play-h  Buys  Longest wait  Waits > ' + TYPICAL_SESSION.toFixed(0) + ' min  Buildings (levels)');
for (const r of rows) {
  console.log(`${pad(r.day, 3)}  ${pad(r.level, 5)}  ${pad(r.coinsPerHour, 7)}  ${pad(r.coinsPerPlayHour, 12)}  ${pad(r.buys, 4)}  ${pad(r.longestWait + ' min', 12)}  ${pad(r.longWaits, 14)}  ${r.modules}`);
}
const early = buys.filter((b) => b.day <= 3 && b.wait > EARLY_LIMIT);
const long = buys.filter((b) => b.wait > TYPICAL_SESSION);
console.log(`\nWaits longer than a typical session (${TYPICAL_SESSION.toFixed(0)} min of play):`);
if (!long.length) console.log('  none');
for (const b of long) console.log(`  day ${b.day}: ${b.wait.toFixed(0)} min before "${b.what}"`);
const when = (b: Buy | undefined) => (b ? `day ${b.day}, after ${Math.round(b.at)} min of play` : 'not in 7 days');
const greenBuys = buys.filter((b) => b.what === 'build greenhouse');
console.log('');
console.log('Greenhouses (one comes free at the start):');
console.log(`  2nd: ${when(greenBuys[0])}`);
console.log(`  3rd: ${when(greenBuys[1])}`);
console.log(`  4th: ${when(greenBuys[2])} (needs Farm Terraces)`);
console.log('Zones:');
for (const z of ZONES) console.log(`  ${z.name} (level ${z.level}, ${z.credits} credits): ${when(buys.find((b) => b.what === `open zone ${z.name}`))}`);
const left = options(T0 + 7 * DAY).length;
console.log(`\nDay 7 still has goals: ${left} things to buy, colony level ${s.level} of ${BALANCE.prestige.unlockLevel} for New Crater, ${s.stamps.length} stamps.`);
console.log(early.length ? `\nFAIL: ${early.length} waits over ${EARLY_LIMIT} min of play in days 1 to 3.` : `\nOK: no wait over ${EARLY_LIMIT} min of play in days 1 to 3.`);
if (process.argv.includes('--strict') && early.length) process.exit(1);
