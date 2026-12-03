/**
 * The first minute:
 *  - the loading screen has something to tap right away (the rocket hops) and, for a
 *    new colony, asks for a name while the 3D world is still loading;
 *  - ripe greenhouses get a "swipe to harvest" strip (a tap works too);
 *  - a small "First steps" card walks through 5 goals and ends in the first unlock.
 * Every step is logged with analytics (tutorial_step), including loading.
 */
import { sfx } from '../audio/sound';
import { BALANCE } from '../config/balance';
import { now } from '../core/clock';
import * as R from '../core/rules';
import type { GameState } from '../core/state';
import { analytics } from '../services/analytics';
import { buzz, h, icon } from './dom';
import type { UI } from './App';

const NAMES = ['Tranquil Acres', 'Crater Creek', 'Silver Hollow', 'Starlight Springs', 'Moonbeam Meadows', 'Lunar Lane', 'Copernicus Cove', 'Sea of Smiles', 'Rocket Ridge', 'Happy Hollow'];

const bootAt = performance.now();

export function stepMs() {
  return Math.round(performance.now() - bootAt);
}

/** Something to tap on the loading screen: the rocket hops. */
export function bootToy() {
  const rocket = document.querySelector<HTMLElement>('.boot-rocket');
  if (!rocket) return;
  rocket.style.pointerEvents = 'auto';
  rocket.style.cursor = 'pointer';
  rocket.setAttribute('role', 'button');
  rocket.setAttribute('aria-label', 'Tap the rocket');
  let taps = 0;
  rocket.addEventListener('pointerdown', () => {
    taps++;
    rocket.classList.remove('hop');
    void rocket.offsetWidth;
    rocket.classList.add('hop');
    if (navigator.vibrate) navigator.vibrate(8);
    if (taps === 1) analytics.track('tutorial_step', { step: 'boot_tap', ms: stepMs() });
  });
}

/**
 * Ask a new player to name the colony on the loading screen. Resolves with the name
 * when they press Start (the world keeps loading meanwhile).
 */
export function askName(): Promise<string> {
  const boot = document.getElementById('boot');
  if (!boot) return Promise.resolve('Astro Colony');
  analytics.track('tutorial_step', { step: 'name_shown', ms: stepMs() });
  return new Promise((resolve) => {
    let pick = 0;
    const input = h('input', { type: 'text', maxlength: '24', value: NAMES[0], 'aria-label': 'Colony name', autocomplete: 'off', enterkeyhint: 'go' }) as HTMLInputElement;
    const go = () => {
      const name = input.value.trim().slice(0, 24) || 'Astro Colony';
      form.classList.add('gone');
      setTimeout(() => form.remove(), 400);
      analytics.track('tutorial_step', { step: 'named', ms: stepMs() });
      resolve(name);
    };
    const form = h('form', { class: 'boot-name', onsubmit: (e: Event) => { e.preventDefault(); go(); } },
      h('label', {}, 'Name your colony'),
      h('div', { class: 'boot-name-row' },
        input,
        h('button', { type: 'button', class: 'boot-dice', 'aria-label': 'Another name', onclick: () => { pick = (pick + 1) % NAMES.length; input.value = NAMES[pick]; } }, icon('dice')),
      ),
      h('button', { type: 'submit', class: 'boot-go' }, 'Start'),
    );
    boot.append(form);
  });
}

// ---------- Swipe to harvest ----------

export class HarvestSwipes {
  private layer: HTMLElement;
  private els = new Map<string, HTMLElement>();

  constructor(private ui: UI) {
    this.layer = h('div', { class: 'swipe-layer' });
    ui.root.prepend(this.layer);
  }

  update() {
    const s = this.ui.store.state;
    const t = now();
    const hide = this.ui.sheet.isOpen || this.ui.anyModalOpen || this.ui.photoMode || this.ui.placing;
    const want = new Set(hide ? [] : s.modules.filter((m) => m.kind === 'greenhouse' && R.readyCount(m, t) > 0).map((m) => m.id));
    for (const [id, el] of this.els) {
      if (!want.has(id)) {
        el.remove();
        this.els.delete(id);
      }
    }
    for (const id of want) {
      let el = this.els.get(id);
      if (!el) {
        el = this.make(id);
        this.layer.append(el);
        this.els.set(id, el);
      }
      const pos = this.ui.world.moduleScreenPos(id);
      el.hidden = !pos;
      if (pos) el.style.transform = `translate(${Math.round(pos.x)}px, ${Math.round(pos.y + 28)}px) translate(-50%, 0)`;
    }
  }

  private make(id: string): HTMLElement {
    const knob = h('span', { class: 'swipe-knob' }, icon('crop'));
    const el = h('div', { class: 'swipe', role: 'button', 'aria-label': 'Swipe to harvest', tabindex: '0', 'data-hint': `swipe-${id}` }, knob, h('span', { class: 'swipe-text' }, 'Swipe to harvest'));
    let x0 = 0;
    let down = false;
    let done = false;
    const width = () => el.offsetWidth - knob.offsetWidth - 8;
    const finish = () => {
      if (done) return;
      done = true;
      el.classList.add('done');
      buzz(10);
      if (!this.ui.store.state.tutorial.harvested) analytics.track('tutorial_step', { step: 'harvested', ms: stepMs() });
      this.ui.harvest(id);
    };
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      down = true;
      x0 = e.clientX;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = Math.max(0, Math.min(width(), e.clientX - x0));
      knob.style.transform = `translateX(${dx}px)`;
      if (dx >= width() * 0.8) finish();
    });
    const up = (e: PointerEvent) => {
      if (!down) return;
      down = false;
      // A plain tap harvests too, for anyone who prefers tapping.
      if (Math.abs(e.clientX - x0) < 6) finish();
      if (!done) knob.style.transform = '';
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => {
      down = false;
      knob.style.transform = '';
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') finish();
    });
    return el;
  }
}

// ---------- First steps ----------

interface Step {
  id: string;
  text: string;
  done: (s: GameState) => boolean;
}

export const FIRST_STEPS: Step[] = [
  { id: 'named', text: 'Name your colony', done: (s) => !!s.colonyName },
  { id: 'planted', text: 'Plant Space Potatoes', done: (s) => s.tutorial.planted },
  { id: 'harvested', text: 'Swipe to harvest them', done: (s) => s.tutorial.harvested },
  { id: 'ordered', text: 'Fill your first order', done: (s) => s.stats.ordersFilled > 0 || s.stats.boardOrders > 0 },
  { id: 'built', text: 'Build a Solar Farm', done: (s) => s.modules.some((m) => m.kind === 'solar') },
];

export function firstStepsDone(s: GameState) {
  return FIRST_STEPS.every((st) => st.done(s));
}

export class FirstSteps {
  private el: HTMLElement;
  private seen = new Set<string>();
  private key = '';
  private finished = false;

  constructor(private ui: UI) {
    this.el = h('div', { class: 'first-steps', hidden: true, 'aria-live': 'polite' });
    ui.root.append(this.el);
    const s = ui.store.state;
    this.finished = !!s.tutorial.firstSteps;
    for (const st of FIRST_STEPS) if (st.done(s)) this.seen.add(st.id);
  }

  update() {
    if (this.finished) {
      this.el.hidden = true;
      return;
    }
    const s = this.ui.store.state;
    // Log each newly done step once.
    for (const st of FIRST_STEPS) {
      if (!this.seen.has(st.id) && st.done(s)) {
        this.seen.add(st.id);
        if (st.id !== 'named' && st.id !== 'harvested') analytics.track('tutorial_step', { step: st.id, ms: stepMs() });
      }
    }
    if (firstStepsDone(s)) {
      this.complete();
      return;
    }
    this.el.hidden = this.ui.photoMode || this.ui.anyModalOpen;
    const next = FIRST_STEPS.find((st) => !st.done(s));
    const key = FIRST_STEPS.map((st) => (st.done(s) ? 1 : 0)).join('');
    if (key === this.key) return;
    this.key = key;
    const n = FIRST_STEPS.filter((st) => st.done(s)).length;
    this.el.replaceChildren(
      h('div', { class: 'fs-head' }, h('b', {}, 'First steps'), h('span', { class: 'muted tiny' }, `${n} of ${FIRST_STEPS.length}`)),
      h('ol', {}, ...FIRST_STEPS.map((st) => h('li', { class: st.done(s) ? 'done' : st === next ? 'next' : '' }, h('span', { class: 'fs-dot' }, st.done(s) ? icon('check', 'ic xs') : ''), st.text))),
      h('div', { class: 'muted tiny' }, 'Last step unlocks Solar power for good.'),
    );
  }

  private complete() {
    this.finished = true;
    this.el.hidden = true;
    this.ui.store.act((st) => {
      st.tutorial.firstSteps = true;
      return { ok: true, stamps: R.gainXp(st, 10) };
    });
    analytics.track('tutorial_complete', { ms: stepMs() });
    analytics.track('first_unlock', { what: 'solar' });
    sfx.levelUp();
    buzz(30);
    this.ui.world.celebrate(window.innerWidth / 2, window.innerHeight / 2);
    this.ui.toast(`First unlock: Solar power! Each ${BALANCE.modules.solar.name} earns credits, even while you are away.`, 'good', 'star');
  }
}
