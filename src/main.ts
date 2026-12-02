import '@fontsource/righteous';
import './ui/styles.css';
import './ui/longplay.css';
import { sfx, startMusic, wantAmbience } from './audio/sound';
import { BALANCE } from './config/balance';
import { checkClock, now, resyncClock } from './core/clock';
import { analytics } from './services/analytics';
import * as R from './core/rules';
import { Store } from './game/store';
import { maybeNeed } from './core/crew';
import { maybeIncident } from './core/incidents';
import { maybeMoonMan } from './core/daily';
import { askName, bootToy, stepMs } from './ui/firststeps';
import { getGfxChoice, supportsWebGL2 } from './render/quality';
import type { WorldDriver, WorldHandlers } from './render/view';
import { feed } from './services/launches';
import { UI } from './ui/App';
import { openDevPanel } from './ui/dev';
import { h } from './ui/dom';
import { maybeWelcomeBack } from './ui/welcome';

// Older iPhones (before iOS 16) lack canvas roundRect, used by Liftoff and the Postcard.
const proto = CanvasRenderingContext2D.prototype as CanvasRenderingContext2D & { roundRect?: unknown };
if (typeof proto.roundRect !== 'function') {
  proto.roundRect = function (this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    const rr = Math.min(Math.abs(r), Math.abs(w) / 2, Math.abs(h) / 2);
    this.moveTo(x + rr, y);
    this.arcTo(x + w, y, x + w, y + h, rr);
    this.arcTo(x + w, y + h, x, y + h, rr);
    this.arcTo(x, y + h, x, y, rr);
    this.arcTo(x, y, x + w, y, rr);
    this.closePath();
  } as CanvasRenderingContext2D['roundRect'];
}

function safeAreas() {
  const probe = h('div', { style: 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)' });
  document.body.append(probe);
  const cs = getComputedStyle(probe);
  const top = parseFloat(cs.paddingTop) || 0;
  const bottom = parseFloat(cs.paddingBottom) || 0;
  probe.remove();
  return { top, bottom };
}

function bootStep(text: string, pct: number) {
  const el = document.getElementById('boot-step');
  if (el) el.textContent = text;
  document.getElementById('boot')?.style.setProperty('--boot-p', String(pct));
}

async function makeWorld(gameEl: HTMLElement, reduced: boolean, handlers: WorldHandlers): Promise<WorldDriver> {
  const choice = getGfxChoice();
  if (choice !== 'classic' && supportsWebGL2()) {
    try {
      bootStep('Building the Moon…', 0.4);
      const { createWorld3D } = await import('./render3d');
      bootStep('Lighting the base…', 0.75);
      return createWorld3D(gameEl, reduced, handlers);
    } catch (err) {
      console.warn('3D could not start, using Classic 2D', err);
      gameEl.replaceChildren();
    }
  }
  bootStep('Drawing the base…', 0.6);
  const { createClassic } = await import('./render/classic');
  return createClassic(gameEl, reduced, handlers);
}

const bootAt = performance.now();

async function start() {
  const store = new Store();
  analytics.track('app_open', { sessions: store.state.sessions, isNew: store.isNew });
  if (store.awayMs > 60_000) analytics.track('offline_return', { awayMs: store.awayMs });
  const gameEl = document.getElementById('game')!;
  const uiEl = document.getElementById('ui')!;
  // Something to tap right away, and a name for a new colony while the world loads.
  bootToy();
  const naming = store.state.colonyName ? null : askName();
  if (store.isNew) analytics.track('tutorial_step', { step: 'loading', ms: stepMs() });

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.documentElement.classList.toggle('reduced', motion.matches);

  // eslint-disable-next-line prefer-const
  let ui: UI;
  const driver = await makeWorld(gameEl, motion.matches, {
    onModule: (id) => ui.tapModule(id),
    onEmptyTile: () => ui.tapEmptyTile(),
    onPad: () => ui.tapPad(),
    onRocketInFlight: () => ui.openRocket(),
    onCrew: (id) => ui.tapCrew(id),
    onEarth: () => ui.tapEarth(),
    onPlace: (c, r) => ui.place(c, r),
  });
  const world = driver.world;
  document.documentElement.dataset.world = driver.kind;
  // A steady 60 at most (less work for phones), 30 when motion is reduced since little moves.
  driver.setMaxFps(motion.matches ? 30 : 60);
  ui = new UI(uiEl, store, world, () => openDevPanel(ui));

  motion.addEventListener?.('change', () => {
    world.setReducedMotion(motion.matches);
    document.documentElement.classList.toggle('reduced', motion.matches);
    driver.setMaxFps(motion.matches ? 30 : 60);
  });

  const resize = () => {
    const w = window.innerWidth;
    const hh = window.innerHeight;
    driver.resizeCanvas(w, hh);
    const sa = safeAreas();
    world.resize(w, hh, sa.top, sa.bottom);
    document.documentElement.style.setProperty('--hud-top', `${sa.top}px`);
  };
  resize();
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resize, 80);
  });

  store.setEvents({
    onStamps: (ids) => ui.stamps(ids),
    onFinished: (r) => {
      for (const m of r.finished) {
        if (m.buildingUntil === null && m.upgradingUntil === null) {
          ui.toast(`${BALANCE.modules[m.kind].name} is ready!`, 'good');
        }
      }
      if (r.finished.length) sfx.done();
    },
  });

  // Real launches arrive through the one launch feed module.
  feed.subscribe((e) => {
    const r = store.act((s, t) => R.receiveRealLaunch(s, { id: e.id, vehicle: e.vehicle, at: e.at }, t));
    if (r.ok) {
      ui.banner(`${e.vehicle} just lifted off. Supply drop on the way.`);
      sfx.chime();
    }
  });

  // Notice rockets and pods landing while you watch.
  let lastRocket = store.state.rocket.status;
  let landedPods = new Set(store.state.pods.filter((p) => now() >= p.arrivesAt).map((p) => p.id));
  const watchLandings = () => {
    const s = store.state;
    const t = now();
    R.syncRocket(s, t);
    if (lastRocket === 'flying' && s.rocket.status === 'landed') {
      sfx.land();
      ui.toast('Rocket landed! Tap it to unload.', 'good');
    }
    if (lastRocket === 'loading' && s.rocket.status === 'home' && Date.now() - ui.departedAt > 4000) ui.toast('The rocket headed home. Loaded slots were paid.', 'good', 'rocket');
    lastRocket = s.rocket.status;
    const nowLanded = new Set(s.pods.filter((p) => t >= p.arrivesAt).map((p) => p.id));
    for (const id of nowLanded) {
      if (!landedPods.has(id)) {
        sfx.land();
        ui.toast('Supply pod landed by the pad!', 'good');
      }
    }
    landedPods = nowLanded;
  };

  store.subscribe(() => ui.refresh());
  driver.start((dt) => {
    world.update(store.state, now(), dt);
    ui.frame();
  });
  setInterval(() => {
    if (checkClock()) analytics.track('error', { message: 'clock_jump' });
    store.tick(!document.hidden);
    // Small crew needs only appear while the game is open and visible.
    if (!document.hidden && maybeNeed(store.state, now())) store.save();
    // Gentle mishaps too: only while open and visible, never in the first session.
    if (!document.hidden && !ui.anyModalOpen && maybeIncident(store.state, now(), store.sessionPlayMs)) {
      store.save();
      ui.incidentStarted();
    }
    // The Moon Man only peeks out while you are watching.
    if (!document.hidden && maybeMoonMan(store.state)) store.save();
    watchLandings();
  }, 1000);

  // Save when the page is hidden; greet the player when they come back.
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hiddenAt = now();
      store.save();
      analytics.track('session_end', { playMs: store.state.playMs });
    } else {
      resyncClock();
      const away = hiddenAt ? now() - hiddenAt : 0;
      if (away > 60_000) analytics.track('offline_return', { awayMs: away });
      if (away > 30 * 60_000) store.newSession();
      store.tick();
      if (!ui.anyModalOpen) maybeWelcomeBack(ui, away, 0);
    }
  });
  window.addEventListener('pagehide', () => store.save());

  document.addEventListener(
    'pointerdown',
    () => {
      startMusic();
      if (driver.kind === '3d') wantAmbience();
    },
    { once: true },
  );
  // A soft click on every button.
  uiEl.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest?.('button')) sfx.click();
  });
  if (driver.warmUp) {
    bootStep('Warming up the engines…', 0.9);
    await driver.warmUp(store.state, now());
  }
  ui.refresh();
  bootStep('Ready!', 1);
  analytics.track('scene_loaded', { ms: Math.round(performance.now() - bootAt), renderer: driver.kind });
  if (naming) {
    analytics.track('tutorial_step', { step: 'loaded', ms: stepMs() });
    bootStep('Ready when you are!', 1);
    const name = await naming;
    store.act((s) => {
      s.colonyName = name;
      return { ok: true };
    });
  }
  const boot = document.getElementById('boot');
  if (boot) {
    boot.classList.add('gone');
    setTimeout(() => boot.remove(), 600);
  }
  maybeWelcomeBack(ui, store.awayMs, store.finishedWhileAway);

  const params = new URLSearchParams(window.location.search);
  if (params.has('test')) {
    uiEl.append(h('button', { class: 'test-btn', onclick: () => openDevPanel(ui) }, 'Test'));
  }
  // Handy for automated checks.
  (window as unknown as { moonhaven: unknown }).moonhaven = { store, world, ui };
}

// Works offline after the first visit (only on the real site, not while developing).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`sw.js`).catch(() => {});
  });
}

start().catch((err) => {
  console.error(err);
  analytics.track('error', { message: String(err?.message ?? err).slice(0, 200) });
  const boot = document.getElementById('boot');
  if (boot) boot.append(h('p', { class: 'boot-error' }, 'Moonhaven could not start on this browser. Try reloading.'));
});
