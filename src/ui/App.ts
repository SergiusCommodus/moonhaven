import { isMuted, isMusicOn, setMuted, setMusic, sfx, unlockAudio } from '../audio/sound';
import { BALANCE, CROP_IDS, RECIPE_IDS, type CropId, type ModuleKind, type RecipeId } from '../config/balance';
import { CREW, JOB_HELPS } from '../config/crew';
import { GIVERS } from '../config/earth';
import { STAMPS } from '../config/stamps';
import { now } from '../core/clock';
import * as R from '../core/rules';
import type { ModuleState, OrderState } from '../core/state';
import type { Store } from '../game/store';
import type { WorldView as World } from '../render/view';
import { buzz, formatNum, formatTime, h, icon, type IconName } from './dom';
import { bump, Counter, flyTo } from './fly';
import { Hints } from './hints';
import { openLiftoff } from './liftoff';
import { openModal } from './modal';
import { enterPhotoMode } from './photo';
import { openSettings } from './settings';
import { Sheet } from './sheet';
import { tickTimers } from './timers';
import { crewPanel, fixNeed, NeedBubbles } from './crewui';
import { LiveLayer } from './live';
import { hubNote, openHub } from './hub';
import { MoonManPeek } from './goals';
import { applyEventTheme, craterBlock } from './eventsui';
import './friends';
import { FirstSteps, HarvestSwipes } from './firststeps';
import { moduleExtras } from './modextras';
import { fillableOnBoards, ordersPanel, rocketWindowBlock, type BoardTab } from './boards';
import { skyPage, syncLook } from './brand';
import { zoneDef } from '../config/zones';
import { SKY_SIGHTS } from '../config/sky';
import { maxCountOf, openTiles, takeNewSights, zoneNeeds } from '../core/zones';
import type { Tone } from './theme';

const MODULE_BLURB: Record<ModuleKind, string> = {
  habitat: 'Home sweet dome. Your crew rest here and get their cheer back.',
  greenhouse: 'Grow crops under glass. More levels, more growing spots.',
  solar: 'Soaks up sunshine and earns Moon Credits, even while you are away.',
  galley: 'A little diner. Turns crops into meals that cheer up the whole crew.',
};

export const ITEM_ICON: Record<CropId | RecipeId, IconName> = {
  potato: 'potato',
  lettuce: 'lettuce',
  strawberry: 'strawberry',
  pumpkin: 'pumpkin',
  fries: 'fries',
  salad: 'salad',
  shortcake: 'shortcake',
  pie: 'pie',
};

/** Avatar colors for people on Earth: Astro group colors from the kit. */
const GIVER_COLORS = ['#D2558E', '#1FB8A0', '#7C5CFF', '#D99A2B', '#E0864A'];

export class UI {
  readonly root: HTMLElement;
  readonly sheet: Sheet;
  /** Which page of the Collection Book is showing. */
  bookPage: 'stamps' | 'sky' = 'stamps';
  private hud!: HTMLElement;
  private bar!: HTMLElement;
  private creditsPill!: HTMLElement;
  private partsPill!: HTMLElement;
  private creditsN!: Counter;
  private partsN!: Counter;
  private boostChip!: HTMLElement;
  private mailBtn!: HTMLButtonElement;
  private homeBtn!: HTMLButtonElement;
  private skyCheckAt = 0;
  private hubBtn!: HTMLButtonElement;
  private hubNote!: HTMLElement;
  private levelBtn!: HTMLButtonElement;
  private levelNum!: HTMLElement;
  private levelRing!: SVGCircleElement;
  private toasts!: HTMLElement;
  private placeBar!: HTMLElement;
  private badges: Record<string, HTMLElement> = {};
  private barBtns: Record<string, HTMLElement> = {};
  private hints: Hints;
  private needs!: NeedBubbles;
  private live!: LiveLayer;
  private moonMan!: MoonManPeek;
  private swipes!: HarvestSwipes;
  private firstSteps!: FirstSteps;
  /** Photo mode hides the interface. */
  photoMode = false;
  private movingId: string | null = null;
  private placingKind: ModuleKind | null = null;
  selectedCrop: CropId = 'potato';
  private earthTaps: number[] = [];
  private modalCount = 0;
  private lastLevel = 0;

  constructor(
    root: HTMLElement,
    readonly store: Store,
    readonly world: World,
    private openDev: () => void,
  ) {
    this.root = root;
    syncLook(this);
    this.buildChrome();
    this.sheet = new Sheet(root, () => {
      this.world.focus(null);
      this.store.notify();
    });
    this.hints = new Hints(this);
    this.needs = new NeedBubbles(this);
    this.live = new LiveLayer(this);
    this.moonMan = new MoonManPeek(this);
    this.swipes = new HarvestSwipes(this);
    this.firstSteps = new FirstSteps(this);
    document.addEventListener('pointerdown', () => unlockAudio(), { once: true });
    // Tiny press feedback on every button.
    root.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (b && !b.disabled) buzz(6);
    });
  }

  // ---------- Layout ----------

  private buildChrome() {
    const s = this.store.state;
    const cNum = h('span', { class: 'num' });
    const pNum = h('span', { class: 'num' });
    this.creditsPill = h('button', { class: 'pill', 'aria-label': 'Moon Credits', onclick: () => this.tip('Moon Credits. Earn them from Solar Farms, orders and selling crops.') }, icon('credits'), cNum);
    this.partsPill = h('button', { class: 'pill', 'aria-label': 'Spare parts', onclick: () => this.tip('Spare parts. Rockets, orders and mail bring them. Used for upgrades.') }, icon('parts'), pNum);
    this.creditsN = new Counter(cNum, s.credits, formatNum);
    this.partsN = new Counter(pNum, s.parts, formatNum);
    this.boostChip = h('button', { class: 'boost-chip', hidden: true, onclick: () => this.openRocket() });

    this.levelNum = h('span', { class: 'lvl-num' });
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 44 44');
    svg.setAttribute('class', 'lvl-ring');
    const bg = document.createElementNS(ns, 'circle');
    bg.setAttribute('cx', '22');
    bg.setAttribute('cy', '22');
    bg.setAttribute('r', '18');
    bg.setAttribute('class', 'lvl-ring-bg');
    this.levelRing = document.createElementNS(ns, 'circle');
    this.levelRing.setAttribute('cx', '22');
    this.levelRing.setAttribute('cy', '22');
    this.levelRing.setAttribute('r', '18');
    this.levelRing.setAttribute('class', 'lvl-ring-fg');
    svg.append(bg, this.levelRing);
    this.levelBtn = h('button', { class: 'level-btn', 'aria-label': 'Colony level', 'data-hint': 'level', onclick: () => this.openColony() }) as HTMLButtonElement;
    this.levelBtn.append(svg, this.levelNum);
    this.hubNote = h('span', { class: 'badge', hidden: true });
    this.hubBtn = h('button', { class: 'round-btn tile tone-bill hub-btn', 'aria-label': 'Moon Life: goals, rover and gifts', 'data-hint': 'hub', onclick: () => openHub(this) }, icon('target'), this.hubNote) as HTMLButtonElement;
    this.mailBtn = h('button', { class: 'round-btn tile tone-report mail-btn', hidden: true, 'aria-label': 'Mail from Earth', onclick: () => this.openMail() }, icon('mail')) as HTMLButtonElement;

    this.homeBtn = h('button', { class: 'round-btn tile tone-plan home-btn', hidden: true, 'aria-label': 'Back to the whole base', onclick: () => { sfx.tap(); this.world.home(); } }, icon('home')) as HTMLButtonElement;
    this.root.append(this.homeBtn);

    this.hud = h(
      'div',
      { class: 'hud' },
      h('div', { class: 'hud-left' }, this.creditsPill, this.partsPill, this.boostChip),
      h('div', { class: 'hud-right' },
        this.mailBtn,
        this.levelBtn,
        this.hubBtn,
        h('button', { class: 'round-btn tile tone-reply', 'aria-label': 'Photo mode', 'data-hint': 'photo', onclick: () => this.postcard() }, icon('camera')),
        h('button', { class: 'round-btn tile tone-copy', 'aria-label': 'Settings', onclick: () => openSettings(this) }, icon('settings')),
      ),
    );

    const btn = (name: string, ic: IconName, label: string, tone: Tone, fn: () => void) => {
      const badge = h('span', { class: 'badge', hidden: true });
      this.badges[name] = badge;
      const b = h('button', {
        class: 'barbtn',
        'data-hint': `bar-${name}`,
        'aria-label': label,
        onclick: () => {
          sfx.tap();
          if (this.placingKind) this.stopPlacing();
          if (this.sheet.isOpen && this.sheet.kind === name) {
            this.sheet.close();
            return;
          }
          fn();
        },
      }, h('span', { class: `barbtn-ic tile tone-${tone}` }, icon(ic)), h('span', { class: 'lbl' }, label), badge);
      this.barBtns[name] = b;
      return b;
    };
    this.bar = h(
      'nav',
      { class: 'bar' },
      btn('build', 'build', 'Build', 'plan', () => this.openBuild()),
      btn('rocket', 'rocket', 'Rocket', 'people', () => this.openRocket()),
      btn('orders', 'orders', 'Orders', 'invite', () => this.openOrders()),
      btn('pantry', 'pantry', 'Pantry', 'comms', () => this.openPantry()),
      btn('crew', 'crew', 'Crew', 'profile', () => this.openCrew()),
    );
    this.toasts = h('div', { class: 'toasts', 'aria-live': 'polite' });
    this.placeBar = h('div', { class: 'placebar', hidden: true });
    this.root.append(this.hud, this.bar, this.toasts, this.placeBar);
    this.lastLevel = s.level;
  }

  get pantryBtn() {
    return this.barBtns.pantry;
  }

  // ---------- Every frame / every second ----------

  /** Called once a second and after every action. */
  refresh() {
    const s = this.store.state;
    const t = now();
    this.creditsN.set(Math.floor(s.credits));
    this.partsN.set(Math.floor(s.parts));
    const boost = R.activeBoost(s, t);
    this.boostChip.hidden = !boost;
    if (boost) {
      const left = boost.endsAt - t;
      this.boostChip.textContent = `2× cargo · ${left > 3_600_000 ? `${Math.ceil(left / 3_600_000)}h` : formatTime(left)}`;
    }
    // Level badge
    const lp = R.levelProgress(s);
    this.levelNum.textContent = String(s.level);
    const circ = 2 * Math.PI * 18;
    this.levelRing.style.strokeDasharray = `${circ}`;
    this.levelRing.style.strokeDashoffset = `${circ * (1 - lp.frac)}`;
    if (s.level !== this.lastLevel) {
      this.lastLevel = s.level;
      bump(this.levelBtn);
    }
    // Mail
    const mail = R.mailReady(s, t);
    if (mail && this.mailBtn.hidden) sfx.pop();
    this.mailBtn.hidden = !mail;
    // Badges
    R.syncRocket(s, t);
    const landedPods = s.pods.filter((p) => t >= p.arrivesAt).length;
    this.setBadge('rocket', s.rocket.status === 'landed' || landedPods > 0 ? '!' : '');
    const fill = fillableOnBoards(s, t);
    this.setBadge('orders', fill > 0 ? String(fill) : '');
    const hn = hubNote(this);
    this.hubNote.hidden = !hn;
    if (this.hubNote.textContent !== String(hn)) this.hubNote.textContent = String(hn);
    this.sheet.refresh();
    this.live.update();
    this.moonMan.update();
    this.firstSteps.update();
    applyEventTheme(this.root);
    syncLook(this);
    tickTimers(this.root, t);
    this.maybeLevelUp();
  }

  private setBadge(name: string, text: string) {
    const b = this.badges[name];
    if (!b) return;
    const was = b.hidden;
    b.hidden = !text;
    if (b.textContent !== text) b.textContent = text;
    if (was && text) bump(b);
  }

  /** Called every animation frame. */
  frame() {
    const away = !this.world.atHome() && !this.sheet.isOpen && !this.placingKind;
    if (this.homeBtn.hidden === away) this.homeBtn.hidden = !away;
    const t = Date.now();
    if (t > this.skyCheckAt) {
      this.skyCheckAt = t + 1000;
      this.newSights();
    }
    this.swipes.update();
    this.hints.update();
    this.needs.update();
  }

  /** A gentle mishap just started. */
  incidentStarted() {
    sfx.pop();
    buzz(14);
    this.refresh();
  }

  get anyModalOpen() {
    return this.modalCount > 0;
  }

  setModal(open: boolean) {
    this.modalCount = Math.max(0, this.modalCount + (open ? 1 : -1));
    this.root.classList.toggle('modal-open', this.modalCount > 0);
    if (!open) setTimeout(() => this.maybeLevelUp(), 350);
  }

  // ---------- Feedback ----------

  toast(text: string, kind: 'info' | 'good' | 'stamp' = 'info', ic?: IconName | string) {
    const el = h('div', { class: `toast toast-${kind}` }, ic ? icon(ic) : null, h('span', {}, text));
    this.toasts.append(el);
    while (this.toasts.children.length > 3) this.toasts.firstElementChild?.remove();
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => el.remove(), 3100);
  }

  private tip(text: string) {
    sfx.tap();
    this.toast(text);
  }

  floatText(x: number, y: number, text: string, color = 'var(--ink)') {
    const half = Math.min(window.innerWidth / 2 - 4, text.length * 5.2 + 10);
    const cx = Math.max(half + 4, Math.min(window.innerWidth - half - 4, x));
    const el = h('div', { class: 'float', style: `left:${cx}px;top:${y}px;color:${color}` }, text);
    this.root.append(el);
    setTimeout(() => el.remove(), 1700);
  }

  banner(text: string) {
    const el = h('div', { class: 'banner', role: 'status' }, h('span', { class: 'banner-ic' }, icon('rocket')), h('span', {}, text));
    this.root.append(el);
    this.root.classList.add('has-banner');
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => el.classList.remove('in'), 7000);
    setTimeout(() => {
      el.remove();
      if (!this.root.querySelector('.banner')) this.root.classList.remove('has-banner');
    }, 7800);
  }

  stamps(ids: string[]) {
    ids.forEach((id, i) => {
      const st = STAMPS.find((s) => s.id === id);
      if (!st) return;
      setTimeout(() => {
        this.toast(`New stamp: ${st.title}`, 'stamp', st.icon);
        sfx.stamp();
      }, i * 500);
    });
  }

  fail(r: R.Result<unknown>) {
    if (!r.ok && r.reason) {
      this.toast(r.reason);
      sfx.soft();
    }
    return r.ok;
  }

  /** Coins (and parts) fly from a spot to the counters in the top bar. */
  reward(from: { x: number; y: number }, credits: number, parts = 0) {
    if (credits > 0) {
      flyTo(this.root, from, this.creditsPill, 'credits', Math.ceil(credits / 15), () => sfx.coins());
      this.world.coinFx(from.x, from.y);
    }
    if (parts > 0) setTimeout(() => flyTo(this.root, from, this.partsPill, 'parts', parts), 120);
  }

  /** A few crop icons hop from a box down to the Pantry button. */
  flyCrops(from: DOMRect, n: number) {
    flyTo(this.root, { x: from.left + from.width / 2, y: from.top + from.height / 2 }, this.pantryBtn, 'potato', n);
  }

  centerOf(el: Element | null) {
    if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  // ---------- World taps ----------

  tapModule(id: string) {
    if (this.placingKind) return;
    const s = this.store.state;
    const m = s.modules.find((x) => x.id === id);
    if (!m) return;
    const t = now();
    const pos = this.world.moduleScreenPos(id);
    if (m.kind === 'greenhouse' && R.readyCount(m, t) > 0) {
      this.harvest(m.id);
      // Let the harvest fly before the panel slides in to replant.
      setTimeout(() => {
        if (!this.sheet.isOpen && !this.anyModalOpen && !this.placingKind) this.openModule(id);
      }, 900);
      return;
    }
    // Tapping a Solar Farm collects when the coin bubble is showing; otherwise it opens the panel.
    if (m.kind === 'solar' && s.solarBank >= Math.max(5, R.solarCap(s) * 0.1) && !R.isBusy(m, t)) {
      const r = this.store.act((st) => R.collectSolar(st));
      if (r.ok && pos) {
        this.floatText(pos.x, pos.y, `+${r.value} credits`, 'var(--amber)');
        this.reward(pos, r.value!);
      }
      return;
    }
    if (m.kind === 'galley' && m.cooking && t >= m.cooking.readyAt) {
      const r = this.store.act((st, tt) => R.collectMeal(st, m.id, tt));
      if (r.ok && pos) {
        this.floatText(pos.x, pos.y, `+1 ${BALANCE.galley.recipes[r.value!].name}`);
        flyTo(this.root, pos, this.pantryBtn, ITEM_ICON[r.value!], 1);
        sfx.harvest();
      }
    }
    sfx.open();
    this.openModule(id);
  }

  tapEmptyTile() {
    if (this.placingKind) return;
    sfx.tap();
    this.openBuild();
  }

  tapPad() {
    const s = this.store.state;
    const t = now();
    const pads = this.world.padScreenPos();
    let did = false;
    for (const pod of [...s.pods]) {
      if (t >= pod.arrivesAt) {
        const r = this.store.act((st, tt) => R.collectPod(st, pod.id, tt));
        if (r.ok) {
          this.floatText(pads.x - 30, pads.y + 20, `+${r.value!.credits} credits  +${r.value!.parts} parts`, 'var(--amber)');
          this.reward({ x: pads.x - 30, y: pads.y + 30 }, r.value!.credits, r.value!.parts);
          did = true;
        }
      }
    }
    R.syncRocket(s, t);
    if (s.rocket.status === 'landed') {
      const r = this.store.act((st, tt) => R.unloadRocket(st, tt));
      if (r.ok) {
        this.floatText(pads.x, pads.y - 20, `+${r.value!.credits} credits  +${r.value!.parts} parts`, 'var(--amber)');
        this.reward(pads, r.value!.credits, r.value!.parts);
        did = true;
        // The rocket stays on the pad with cargo slots open until it departs.
        setTimeout(() => {
          if (!this.anyModalOpen) this.openRocket();
          this.toast('Cargo slots are open. Load what you can before it leaves.', 'good', 'rocket');
        }, 700);
      }
    }
    if (did) return;
    sfx.open();
    this.openRocket();
  }

  tapCrew(id: string) {
    if (this.store.state.crew.find((c) => c.id === id)?.need && fixNeed(this, id)) return;
    sfx.hi();
    this.world.crewWave(id);
    const s = this.store.state;
    const t = now();
    const c = CREW.find((x) => x.id === id)!;
    const hiReady = R.canSayHi(s, id, t);
    const r = this.store.act((st, tt) => R.sayHi(st, id, tt));
    const pos = this.world.crewScreenPos(id);
    if (r.ok && pos) {
      this.speech(pos.x, pos.y - 34, `${c.name.split(' ')[0]}: ${r.value}`);
      if (hiReady) this.floatText(pos.x, pos.y - 4, `+${BALANCE.crew.sayHi.mood} cheer`, 'var(--pink)');
    }
  }

  private speech(x: number, y: number, text: string) {
    this.root.querySelectorAll('.speech').forEach((e) => e.remove());
    const el = h('div', { class: 'speech' }, text);
    this.root.append(el);
    const w = Math.min(260, window.innerWidth - 24);
    el.style.maxWidth = `${w}px`;
    const rw = el.offsetWidth;
    const left = Math.max(12, Math.min(window.innerWidth - rw - 12, x - rw / 2));
    el.style.left = `${left}px`;
    el.style.top = `${Math.max(70, y - el.offsetHeight)}px`;
    el.style.setProperty('--tail', `${Math.max(14, Math.min(rw - 14, x - left))}px`);
    setTimeout(() => el.classList.add('out'), 2800);
    setTimeout(() => el.remove(), 3200);
  }

  /** New sky sights (looks only): note them once, with a toast. */
  private newSights() {
    const s = this.store.state;
    if (!SKY_SIGHTS.some((x) => s.level >= x.level && !s.skySeen.includes(x.id))) return;
    let fresh: string[] = [];
    this.store.act((st) => {
      fresh = takeNewSights(st);
      return { ok: true };
    });
    for (const id of fresh) {
      const sight = SKY_SIGHTS.find((x) => x.id === id);
      if (sight) this.toast(`New in the sky: ${sight.name}. Look up!`, 'good', sight.icon as IconName);
    }
  }

  /** A misty zone was tapped: what it needs, what it gives, and the button to open it. */
  tapZone(id: string) {
    if (this.placingKind) return;
    const z = zoneDef(id);
    if (!z) return;
    sfx.open();
    this.sheet.open('zone', z.name, () => {
      const s = this.store.state;
      const need = zoneNeeds(s, id);
      const row = (ok: boolean, text: string) => h('li', { class: ok ? 'ok' : '' }, icon(ok ? 'check' : 'lock', 'ic sm'), h('span', {}, text));
      const box = h('div', { class: 'panel zone-panel' },
        h('p', {}, z.blurb),
        h('div', { class: 'zone-gives' }, icon(z.icon as IconName, 'ic'), h('span', {}, h('b', {}, 'Gives: '), z.gives)),
        h('ul', { class: 'zone-needs' },
          row(s.level >= z.level, `Colony level ${z.level}`),
          row(s.credits >= z.credits, `${formatNum(z.credits)} credits`),
          row(s.parts >= z.parts, `${formatNum(z.parts)} parts`),
        ),
      );
      box.append(
        h('div', { class: 'actions' },
          h('button', {
            class: `btn ${need ? 'btn-dim' : 'btn-primary'}`,
            onclick: () => {
              if (need) {
                this.toast(need);
                sfx.soft();
                return;
              }
              const r = this.store.act((st, tt) => R.unlockZone(st, id, tt));
              if (!r.ok) {
                this.toast(r.reason ?? 'Not yet.');
                return;
              }
              this.sheet.close();
              this.world.zoneFx(id);
              sfx.chime();
              buzz(20);
              setTimeout(() => this.toast(`${z.name} is open! ${z.gives}`, 'good', z.icon as IconName), 600);
              this.refresh();
            },
          }, need ? 'Not yet' : 'Cut the ribbon'),
        ),
      );
      return box;
    }, { icon: z.icon as IconName });
  }

  tapEarth() {
    const t = Date.now();
    this.earthTaps = this.earthTaps.filter((x) => t - x < 4000);
    this.earthTaps.push(t);
    if (this.earthTaps.length >= 5) {
      this.earthTaps = [];
      this.openDev();
    }
  }

  // ---------- Actions ----------

  harvest(moduleId: string) {
    const r = this.store.act((st, t) => R.harvest(st, moduleId, t));
    if (!this.fail(r)) return;
    const pos = this.world.moduleScreenPos(moduleId);
    const entries = Object.entries(r.value!) as [CropId, number][];
    const parts = entries.map(([c, n]) => `+${n} ${BALANCE.crops[c].short}`);
    this.world.harvestFx(moduleId, entries.map(([c]) => c));
    if (pos) {
      this.floatText(pos.x, pos.y, parts.join('  '), 'var(--free)');
      for (const [c, n] of entries) flyTo(this.root, pos, this.pantryBtn, ITEM_ICON[c], n);
    }
    sfx.harvest();
    buzz(14);
  }

  plant(moduleId: string) {
    const crop = this.selectedCrop;
    const r = this.store.act((st, t) => R.plantAll(st, moduleId, crop, t));
    if (!this.fail(r)) return;
    const pos = this.world.moduleScreenPos(moduleId);
    if (pos) this.floatText(pos.x, pos.y, `Planted ${r.value} ${BALANCE.crops[crop].short}`, 'var(--free)');
    this.world.plantFx(moduleId);
    sfx.plant();
    this.sheet.close();
  }

  // ---------- Building ----------

  startPlacing(kind: ModuleKind) {
    this.sheet.close();
    this.placingKind = kind;
    this.world.setPlacing(true);
    this.placeBar.hidden = false;
    this.placeBar.replaceChildren(
      h('img', { class: 'placebar-thumb', src: this.world.thumb(kind), alt: '' }),
      h('span', {}, `Tap a glowing spot for your ${BALANCE.modules[kind].name}`),
      h('button', { class: 'btn btn-small btn-ghost', onclick: () => this.stopPlacing() }, 'Cancel'),
    );
    this.store.notify();
  }

  /** Free move mode: pick a module up and tap where it should go. */
  startMoving(id: string) {
    const m = this.store.state.modules.find((x) => x.id === id);
    if (!m) return;
    this.sheet.close();
    this.movingId = id;
    this.placingKind = m.kind;
    (this.world as { movingId?: string | null }).movingId = id;
    this.world.setPlacing(true);
    this.placeBar.hidden = false;
    this.placeBar.replaceChildren(
      h('img', { class: 'placebar-thumb', src: this.world.thumb(m.kind), alt: '' }),
      h('span', {}, (m.width || 1) > 1 ? `Tap where the left end of your ${m.width}-wide ${BALANCE.modules[m.kind].name} should go` : `Tap a glowing spot to move your ${BALANCE.modules[m.kind].name}`),
      h('button', { class: 'btn btn-small btn-ghost', onclick: () => this.stopPlacing() }, 'Cancel'),
    );
    this.store.notify();
  }

  stopPlacing() {
    this.movingId = null;
    (this.world as { movingId?: string | null }).movingId = null;
    this.placingKind = null;
    this.world.setPlacing(false);
    this.placeBar.hidden = true;
    this.store.notify();
  }

  get placing() {
    return this.placingKind;
  }

  place(col: number, row: number) {
    const kind = this.placingKind;
    if (!kind) return;
    if (this.movingId) {
      const id = this.movingId;
      const r = this.store.act((st) => R.moveModule(st, id, col, row));
      if (!r.ok) {
        this.fail(r);
        return;
      }
      this.stopPlacing();
      sfx.build();
      buzz(12);
      this.world.pop(id);
      this.toast('Moved! Moving is always free.', 'good', 'build');
      return;
    }
    if (!R.isTileFree(this.store.state, col, row)) {
      sfx.soft();
      return;
    }
    const r = this.store.act((st, t) => R.build(st, kind, col, row, t));
    this.stopPlacing();
    if (!this.fail(r)) return;
    sfx.build();
    buzz(16);
    const p = this.world.tileScreenPos(col, row);
    this.floatText(p.x, p.y - 30, `Building ${BALANCE.modules[kind].name}`);
  }

  // ---------- Small building blocks ----------

  cost(c: { credits?: number; parts?: number; ms?: number }, check = true): HTMLElement {
    const s = this.store.state;
    const row = h('span', { class: 'costs' });
    if (c.credits) row.append(h('span', { class: `cost${check && s.credits < c.credits ? ' short' : ''}` }, icon('credits', 'ic sm'), formatNum(c.credits)));
    if (c.parts) row.append(h('span', { class: `cost${check && s.parts < c.parts ? ' short' : ''}` }, icon('parts', 'ic sm'), String(c.parts)));
    if (c.ms) row.append(h('span', { class: 'cost time' }, icon('clock', 'ic sm'), formatTime(c.ms)));
    return row;
  }

  rewardChips(c: { credits?: number; parts?: number; xp?: number }): HTMLElement {
    const row = h('span', { class: 'costs reward' });
    if (c.credits) row.append(h('span', { class: 'cost' }, icon('credits', 'ic sm'), formatNum(c.credits)));
    if (c.parts) row.append(h('span', { class: 'cost' }, icon('parts', 'ic sm'), String(c.parts)));
    if (c.xp) row.append(h('span', { class: 'cost xp' }, icon('star', 'ic sm'), `${c.xp} XP`));
    return row;
  }

  hero(img: string, title: string, sub: Node | string, extra?: Node): HTMLElement {
    return h('div', { class: 'hero' }, h('img', { class: 'hero-img', src: img, alt: '' }), h('div', { class: 'hero-text' }, h('b', { class: 'hero-title' }, title), h('div', { class: 'muted small' }, sub), extra ?? null));
  }

  label(text: string) {
    return h('div', { class: 'section-label' }, text);
  }

  // ---------- Panels ----------

  openModule(id: string) {
    const m = this.store.state.modules.find((x) => x.id === id);
    if (!m) return;
    const title = () => {
      const mm = this.store.state.modules.find((x) => x.id === id);
      return mm ? BALANCE.modules[mm.kind].name : '';
    };
    this.sheet.open(`module:${id}`, title(), () => {
      const mm = this.store.state.modules.find((x) => x.id === id);
      if (!mm) return h('div', {});
      this.sheet.setTitle(title());
      return this.modulePanel(mm);
    });
    this.world.focus(id);
    this.refresh();
  }

  private modulePanel(m: ModuleState): Node {
    const t = now();
    const wrap = h('div', { class: 'panel' });
    if (m.buildingUntil !== null && t < m.buildingUntil) {
      wrap.append(
        this.hero(this.world.thumb(m.kind), `Gus is building it`, h('span', {}, 'Ready in ', h('b', { 'data-until': m.buildingUntil }))),
        h('p', { class: 'muted small' }, MODULE_BLURB[m.kind]),
      );
      return wrap;
    }
    if (m.kind === 'greenhouse') wrap.append(this.greenhousePanel(m));
    if (m.kind === 'solar') wrap.append(this.solarPanel(m));
    if (m.kind === 'habitat') wrap.append(this.habitatPanel(m));
    if (m.kind === 'galley') wrap.append(this.galleyPanel(m));
    wrap.append(this.upgradeBlock(m));
    wrap.append(moduleExtras(this, m));
    return wrap;
  }

  private levelTag(m: ModuleState) {
    return h('span', { class: 'lvl-tag' }, `Level ${m.level}`);
  }

  private greenhousePanel(m: ModuleState): Node {
    const t = now();
    const s = this.store.state;
    const free = m.plots.filter((p) => p.crop === null).length;
    const ready = R.readyCount(m, t);
    const bot = R.crewByJob(s, 'botanist');
    const box = h('div', {});
    box.append(this.hero(this.world.thumb('greenhouse'), 'Greenhouse', `Dot is ${R.moodLabel(bot.mood)}. ${JOB_HELPS.botanist}`, this.levelTag(m)));

    box.append(this.label(`Growing spots · ${m.plots.length}`));
    const plots = h('div', { class: 'plots' });
    for (const p of m.plots) {
      if (!p.crop) {
        plots.append(h('div', { class: 'plot empty' }, h('span', { class: 'plot-empty-dot' }), h('span', {}, 'Empty')));
      } else {
        const isReady = t >= p.readyAt;
        plots.append(
          h(
            'div',
            { class: `plot${isReady ? ' ready' : ''}` },
            icon(ITEM_ICON[p.crop], 'ic plot-ic'),
            h('span', { class: 'plot-name' }, BALANCE.crops[p.crop].short),
            isReady ? h('span', { class: 'plot-time ok' }, 'Ready!') : h('span', { class: 'plot-time', 'data-until': p.readyAt }),
            isReady ? null : h('div', { class: 'plot-bar' }, h('i', { 'data-from': p.plantedAt, 'data-to': p.readyAt })),
          ),
        );
      }
    }
    box.append(plots);

    const actions = h('div', { class: 'actions' });
    if (ready > 0) actions.append(h('button', { class: 'btn btn-go', 'data-hint': 'harvest', onclick: () => this.harvest(m.id) }, `Harvest ${ready}`));
    if (free > 0) {
      box.append(this.label('Pick a seed'));
      const chips = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Pick a crop' });
      for (const c of CROP_IDS) {
        const def = BALANCE.crops[c];
        const lock = R.cropLockText(s, m, c);
        const sel = this.selectedCrop === c && !lock;
        chips.append(
          h(
            'button',
            {
              class: `chip${sel ? ' sel' : ''}${lock ? ' locked' : ''}`,
              role: 'radio',
              'aria-checked': String(sel),
              'data-hint': `crop-${c}`,
              onclick: () => {
                if (lock) {
                  this.toast(`${def.short} needs ${lock}.`, 'info', 'lock');
                  sfx.soft();
                  return;
                }
                this.selectedCrop = c;
                sfx.tap();
                this.sheet.refresh();
              },
            },
            icon(lock ? 'lock' : ITEM_ICON[c], 'ic chip-ic'),
            h('span', { class: 'chip-name' }, def.short),
            h('span', { class: 'chip-sub' }, lock ?? `${formatTime(R.growMs(s, c))} · ${def.sellPrice}¢`),
          ),
        );
      }
      box.append(chips);
      if (R.cropLockText(s, m, this.selectedCrop)) this.selectedCrop = 'potato';
      actions.append(
        h('button', { class: 'btn btn-primary', 'data-hint': 'plant', onclick: () => this.plant(m.id) }, `Plant ${BALANCE.crops[this.selectedCrop].short}${free > 1 ? ` ×${free}` : ''}`),
      );
    }
    box.append(actions);
    box.append(h('p', { class: 'muted small center' }, 'Ripe crops wait for you forever.'));
    return box;
  }

  private solarPanel(m: ModuleState): Node {
    const s = this.store.state;
    const cap = R.solarCap(s);
    const bank = Math.floor(s.solarBank);
    const full = cap > 0 && s.solarBank >= cap - 0.5;
    return h(
      'div',
      {},
      this.hero(this.world.thumb('solar'), 'Solar Farm', `All farms earn ${formatNum(R.solarRatePerHour(s))} credits an hour.`, this.levelTag(m)),
      h('div', { class: 'battery' },
        h('div', { class: 'battery-top' }, h('b', {}, `${formatNum(bank)}`), h('span', { class: 'muted small' }, ` of ${formatNum(cap)} credits stored`)),
        h('div', { class: 'meter big' }, h('i', { style: `transform:scaleX(${cap > 0 ? Math.min(1, s.solarBank / cap).toFixed(3) : 0})` })),
        h('div', { class: 'muted small' }, full ? 'Batteries are full. Collect to keep earning.' : `Batteries hold ${BALANCE.idle.capHours} hours of sunshine.`),
      ),
      h('div', { class: 'actions' }, h('button', { class: 'btn btn-go', disabled: bank <= 0, onclick: (e: Event) => this.collectSolar(e) }, bank > 0 ? `Collect ${formatNum(bank)}` : 'Charging…')),
    );
  }

  collectSolar(e?: Event) {
    const r = this.store.act((st) => R.collectSolar(st));
    if (!this.fail(r)) return;
    this.reward(this.centerOf(e?.currentTarget as Element), r.value!);
    this.toast(`+${formatNum(r.value!)} credits`, 'good', 'credits');
  }

  private habitatPanel(m: ModuleState): Node {
    const s = this.store.state;
    const list = h('div', { class: 'crew-mini' });
    for (const cs of s.crew) {
      const c = CREW.find((x) => x.id === cs.id);
      if (!c) continue;
      list.append(
        h(
          'button',
          { class: 'crew-row', onclick: () => this.openCrew(c.id) },
          h('img', { class: 'crew-face', src: this.world.thumb(`crew-${c.job}`), alt: '' }),
          h('span', { class: 'crew-name' }, c.name.split(' ')[0]),
          h('span', { class: 'moodbar' }, h('i', { style: `transform:scaleX(${(cs.mood / 100).toFixed(2)})` })),
          h('span', { class: `mood mood-${R.moodLabel(cs.mood).toLowerCase()}` }, R.moodLabel(cs.mood)),
        ),
      );
    }
    return h('div', {}, this.hero(this.world.thumb('habitat'), 'Habitat', `Crew get back ${R.moodPerHour(s)} cheer an hour while they rest here.`, this.levelTag(m)), list);
  }

  private galleyPanel(m: ModuleState): Node {
    const s = this.store.state;
    const t = now();
    const box = h('div', {});
    box.append(this.hero(this.world.thumb('galley'), 'Galley', 'Meals cheer up the whole crew, or sell them to Earth.', this.levelTag(m)));
    if (m.cooking) {
      const def = BALANCE.galley.recipes[m.cooking.recipe];
      const ready = t >= m.cooking.readyAt;
      box.append(
        h(
          'div',
          { class: `cooking${ready ? ' ready' : ''}` },
          icon(ITEM_ICON[m.cooking.recipe], 'ic big'),
          h('div', { class: 'grow' }, h('b', {}, def.name), ready ? h('div', { class: 'muted small' }, 'Ready!') : h('div', { class: 'muted small' }, 'Cooking… ', h('b', { 'data-until': m.cooking.readyAt }))),
          ready
            ? h('button', {
                class: 'btn btn-small btn-go',
                onclick: () => {
                  const r = this.store.act((st, tt) => R.collectMeal(st, m.id, tt));
                  if (this.fail(r)) sfx.harvest();
                },
              }, 'Take it out')
            : null,
        ),
      );
    }
    box.append(this.label('Recipes'));
    const list = h('div', { class: 'cards' });
    for (const id of RECIPE_IDS) {
      const def = BALANCE.galley.recipes[id];
      const needs = Object.entries(def.needs) as [CropId, number][];
      const can = R.canCook(s, id) && !m.cooking;
      list.append(
        h(
          'div',
          { class: 'card row' },
          icon(ITEM_ICON[id], 'ic big'),
          h('div', { class: 'grow' },
            h('b', {}, def.name),
            h('div', { class: 'needs' }, ...needs.map(([c, n]) => h('span', { class: `need-chip${s.pantry[c] >= n ? ' ok' : ''}` }, icon(ITEM_ICON[c], 'ic sm'), `${Math.min(s.pantry[c], n)}/${n}`)), h('span', { class: 'cost time' }, icon('clock', 'ic sm'), formatTime(R.cookMs(s, m, id)))),
          ),
          h('button', {
            class: `btn btn-small${can ? ' btn-primary' : ''}`,
            disabled: !can,
            onclick: () => {
              const r = this.store.act((st, tt) => R.cook(st, m.id, id, tt));
              if (this.fail(r)) sfx.plant();
            },
          }, 'Cook'),
        ),
      );
    }
    box.append(list, this.mealsBlock());
    return box;
  }

  private mealsBlock(): Node {
    const s = this.store.state;
    const have = RECIPE_IDS.filter((r) => s.meals[r] > 0);
    if (!have.length) return h('p', { class: 'muted small center' }, 'Serve a meal to cheer up the whole crew at once.');
    const box = h('div', {}, this.label('Meals ready'));
    const list = h('div', { class: 'cards' });
    for (const id of have) {
      const def = BALANCE.galley.recipes[id];
      list.append(
        h(
          'div',
          { class: 'card row' },
          icon(ITEM_ICON[id], 'ic big'),
          h('div', { class: 'grow' }, h('b', {}, `${def.name} ×${s.meals[id]}`), h('div', { class: 'muted small' }, `+${BALANCE.crew.mealMood} cheer for everyone`)),
          h('div', { class: 'btn-col' },
            h('button', { class: 'btn btn-small btn-go', onclick: () => this.serve(id) }, 'Serve'),
            h('button', { class: 'btn btn-small', onclick: (e: Event) => this.sellMeal(id, e) }, `Sell ${def.sellPrice}¢`),
          ),
        ),
      );
    }
    box.append(list);
    return box;
  }

  private serve(id: RecipeId) {
    const r = this.store.act((st) => R.serveMeal(st, id));
    if (!this.fail(r)) return;
    sfx.hi();
    for (const c of this.store.state.crew) this.world.crewWave(c.id);
    this.toast(`The crew loved the ${BALANCE.galley.recipes[id].name}!`, 'good', 'heart');
  }

  private sellMeal(id: RecipeId, e: Event) {
    const r = this.store.act((st) => R.sellMeal(st, id));
    if (!this.fail(r)) return;
    this.reward(this.centerOf(e.currentTarget as Element), r.value!);
  }

  private upgradeBlock(m: ModuleState): Node {
    const t = now();
    const s = this.store.state;
    if (m.upgradingUntil !== null && t < m.upgradingUntil) {
      return h('div', { class: 'upgrade busy' },
        icon('build', 'ic big'),
        h('div', { class: 'grow' }, h('b', {}, `Upgrading to level ${m.level + 1}`), h('div', { class: 'muted small' }, 'Gus is on it. Done in ', h('b', { 'data-until': m.upgradingUntil }))),
      );
    }
    const cost = R.upgradeCost(m);
    if (!cost) return h('div', { class: 'upgrade done' }, icon('star', 'ic big'), h('div', { class: 'grow' }, h('b', {}, 'Top level reached'), h('div', { class: 'muted small' }, 'Shiny! Nothing more to upgrade here.')));
    const next = m.level + 1;
    const gain: Record<ModuleKind, string> = {
      habitat: `Rest ${BALANCE.modules.habitat.moodPerHour[next - 1]} cheer an hour`,
      greenhouse: `${R.plotsFor(next, m.width)} growing spots`,
      solar: `${Math.round(BALANCE.modules.solar.creditsPerHour[next - 1] * R.moduleMult(s, m) * R.kindMult(s, 'solar'))} credits an hour`,
      galley: `Cooks % faster`,
    };
    const afford = s.credits >= cost.credits && s.parts >= cost.parts;
    const secs = Math.round(cost.seconds * R.jobSpeed(s, 'engineer')) * 1000;
    return h(
      'div',
      { class: 'upgrade' },
      h('div', { class: 'upgrade-head' }, h('span', { class: 'lvl-step' }, `${m.level}`, h('i', {}, '→'), `${next}`), h('b', {}, gain[m.kind])),
      h('div', { class: 'upgrade-row' },
        this.cost({ credits: cost.credits, parts: cost.parts, ms: secs }),
        h('button', {
          class: `btn btn-small${afford ? ' btn-primary' : ' btn-dim'}`,
          'data-hint': 'upgrade',
          onclick: () => {
            const r = this.store.act((st, tt) => R.upgrade(st, m.id, tt));
            if (this.fail(r)) {
              sfx.build();
              this.world.pop(m.id);
              this.toast('Gus is on it!', 'good', 'build');
            }
          },
        }, 'Upgrade'),
      ),
    );
  }

  openBuild() {
    if (this.placingKind) return;
    this.sheet.open('build', 'Build', () => {
      const s = this.store.state;
      const list = h('div', { class: 'cards' });
      for (const kind of ['solar', 'greenhouse', 'galley', 'habitat'] as ModuleKind[]) {
        const def = BALANCE.modules[kind];
        const n = R.countOf(s, kind);
        const cost = R.nextBuildCost(s, kind);
        const need = R.buildUnlockLevel(s, kind);
        const locked = !!cost && s.level < need;
        const afford = !!cost && s.credits >= cost.credits && s.parts >= cost.parts;
        const free = openTiles(s).length - 1 > s.modules.reduce((a, m) => a + m.width, 0);
        let action: Node;
        if (!cost) action = h('span', { class: 'pill-note' }, 'All built');
        else if (locked) action = h('span', { class: 'pill-note lock' }, icon('lock', 'ic sm'), `Level ${need}`);
        else
          action = h('button', {
            class: `btn btn-small${afford ? ' btn-primary' : ' btn-dim'}`,
            'data-hint': `build-${kind}`,
            disabled: !free,
            onclick: () => {
              if (!afford) {
                this.toast(R.needText(s, cost));
                sfx.soft();
                return;
              }
              sfx.tap();
              this.startPlacing(kind);
            },
          }, cost.credits === 0 && cost.parts === 0 ? 'Free' : 'Build');
        list.append(
          h(
            'div',
            { class: `card build${locked || !cost ? ' muted-card' : ''}` },
            h('img', { class: 'card-thumb', src: this.world.thumb(kind), alt: '' }),
            h('div', { class: 'grow' },
              h('div', { class: 'card-title' }, h('b', {}, def.name), h('span', { class: 'count' }, `${n}/${maxCountOf(s, kind)}`)),
              h('div', { class: 'muted small' }, MODULE_BLURB[kind]),
              cost && !locked ? this.cost({ credits: cost.credits, parts: cost.parts }) : null,
            ),
            action,
          ),
        );
      }
      return list;
    }, { icon: 'build' });
    this.refresh();
  }

  openRocket() {
    if (this.placingKind) return;
    this.sheet.open('rocket', 'Supply Rocket', () => {
      const s = this.store.state;
      const t = now();
      R.syncRocket(s, t);
      const box = h('div', { class: 'panel' });
      const boost = R.activeBoost(s, t);
      if (boost) box.append(h('div', { class: 'boost-note' }, icon('rocket', 'ic'), h('span', {}, `${boost.vehicle} launch bonus: double cargo for `, h('b', { 'data-until': boost.endsAt }), '.')));
      const r = s.rocket;
      const mult = R.cargoMultiplier(s, t);
      const cargo = { credits: BALANCE.rocket.cargo.credits * mult, parts: BALANCE.rocket.cargo.parts * mult };
      if (r.status === 'home') {
        const first = s.stats.rocketsLaunched === 0;
        const trip = first ? BALANCE.rocket.firstTravelSeconds * 1000 : R.tripSeconds(s) * 1000;
        box.append(
          this.hero(this.world.thumb('rocket'), 'Order from Earth', 'Free, and it always arrives.', this.rewardChips(cargo)),
          h('p', { class: 'muted small' }, `Trip: about ${formatTime(trip)}. Fly the Liftoff yourself to land sooner, or let Vera auto launch.`),
          h('div', { class: 'actions' },
            h('button', { class: 'btn btn-primary', 'data-hint': 'liftoff', onclick: () => this.order(true) }, 'Liftoff!'),
            h('button', { class: 'btn', 'data-hint': 'autolaunch', onclick: () => this.order(false) }, 'Auto Launch'),
          ),
        );
      } else if (r.status === 'flying') {
        box.append(
          this.hero(this.world.thumb('rocket'), 'On the way!', h('span', {}, 'Lands in ', h('b', { 'data-until': r.arrivesAt })), this.rewardChips(cargo)),
          h('div', { class: 'meter big' }, h('i', { 'data-from': r.launchedAt, 'data-to': r.arrivesAt })),
          h('p', { class: 'muted small' }, 'Close the game if you like. It lands on its own.'),
        );
      } else if (r.status === 'loading') {
        box.append(rocketWindowBlock(this));
      } else {
        const c = R.rocketCargo(s);
        box.append(
          this.hero(this.world.thumb('rocket'), 'Touchdown!', 'Cargo waiting on the pad.', this.rewardChips(c)),
          h('div', { class: 'actions' }, h('button', { class: 'btn btn-go', 'data-hint': 'unload', onclick: () => { this.sheet.close(); this.tapPad(); } }, 'Unload')),
        );
      }
      const pods = s.pods;
      if (pods.length) {
        box.append(this.label('Supply pods'));
        const list = h('div', { class: 'cards' });
        for (const p of pods) {
          const landed = t >= p.arrivesAt;
          list.append(
            h('div', { class: 'card row' },
              icon('parts', 'ic big'),
              h('div', { class: 'grow' }, h('b', {}, p.label), this.rewardChips(p.cargo)),
              landed
                ? h('button', { class: 'btn btn-small btn-go', onclick: () => { this.sheet.close(); this.tapPad(); } }, 'Collect')
                : h('span', { class: 'muted small' }, 'Lands in ', h('b', { 'data-until': p.arrivesAt })),
            ),
          );
        }
        box.append(list);
      }
      box.append(h('p', { class: 'muted small center' }, `Rockets landed: ${s.stats.rocketsLanded}. ${JOB_HELPS.pilot}`));
      return box;
    }, { icon: 'rocket' });
    this.refresh();
  }

  order(fly: boolean) {
    const r = this.store.act((st, t) => R.orderRocket(st, t));
    if (!this.fail(r)) return;
    this.sheet.close();
    sfx.launch();
    if (fly) {
      openLiftoff(this, (score) => {
        const res = this.store.act((st, t) => R.applyLiftoff(st, score, t));
        if (res.ok && res.value! > 0) this.toast(`Smooth flying! ${formatTime(res.value!)} sooner.`, 'good', 'rocket');
        else this.toast('Rocket on the way!', 'good', 'rocket');
      });
    } else {
      this.toast('Auto Launch! Rocket on the way.', 'good', 'rocket');
    }
  }

  // ---------- Orders ----------

  boardTab: BoardTab = 'supply';
  /** When the player last sent a rocket home by hand (to skip the automatic note). */
  departedAt = 0;

  openOrders(tab?: BoardTab) {
    if (tab) this.boardTab = tab;
    this.sheet.open('orders', 'Orders', () => ordersPanel(this), { icon: 'orders' });
    this.refresh();
  }

  orderCard(o: OrderState, t: number): Node {
    const s = this.store.state;
    const g = GIVERS[o.giver % GIVERS.length];
    const color = GIVER_COLORS[o.giver % GIVER_COLORS.length];
    if (t < o.readyAt) {
      return h('div', { class: 'card order waiting' },
        h('span', { class: 'avatar dim' }, icon('mail', 'ic')),
        h('div', { class: 'grow' }, h('b', {}, 'New order on its way'), h('div', { class: 'muted small' }, 'Arrives in ', h('b', { 'data-until': o.readyAt }))),
      );
    }
    const can = R.canFillOrder(s, o, t);
    const have = (it: OrderState['items'][number]) => (it.kind === 'crop' ? s.pantry[it.id as CropId] : s.meals[it.id as RecipeId]);
    return h(
      'div',
      { class: `card order${can ? ' can' : ''}` },
      h('div', { class: 'order-top' },
        h('span', { class: 'avatar', style: `background:${color}` }, g.name.split(' ').map((w) => w[0]).slice(0, 2).join('')),
        h('div', { class: 'grow' }, h('b', {}, g.name), h('div', { class: 'muted small' }, g.place)),
        h('button', { class: 'icon-btn', 'aria-label': 'Swap for a different order', title: 'Swap', onclick: () => this.swapOrder(o.id) }, icon('swap', 'ic sm')),
      ),
      h('div', { class: 'order-wants' },
        ...o.items.map((it) => {
          const n = have(it);
          return h('div', { class: `want${n >= it.qty ? ' ok' : ''}` }, icon(ITEM_ICON[it.id], 'ic big'), h('span', { class: 'want-n' }, `${Math.min(n, it.qty)}/${it.qty}`), h('span', { class: 'want-name' }, R.itemName(it)));
        }),
      ),
      h('div', { class: 'order-bottom' },
        this.rewardChips({ credits: o.credits, parts: o.parts, xp: o.xp }),
        h('button', { class: `btn btn-small${can ? ' btn-go' : ' btn-dim'}`, 'data-hint': can ? 'fill-order' : undefined, onclick: (e: Event) => this.fillOrder(o.id, e) }, 'Send'),
      ),
    );
  }

  private fillOrder(id: string, e: Event) {
    const r = this.store.act((st, t) => R.fillOrder(st, id, t));
    if (!this.fail(r)) return;
    const o = r.value!;
    this.reward(this.centerOf(e.currentTarget as Element), o.credits, o.parts);
    sfx.chime();
    buzz(16);
    this.toast(`${GIVERS[o.giver % GIVERS.length].name} says thank you!`, 'good', 'heart');
  }

  private swapOrder(id: string) {
    const r = this.store.act((st, t) => R.swapOrder(st, id, t));
    if (!this.fail(r)) return;
    sfx.soft();
    this.toast(`No problem. A new order arrives in ${formatTime(BALANCE.orders.refillSeconds * 1000)}.`);
  }

  // ---------- Crew ----------

  openCrew(focus?: string) {
    this.sheet.open('crew', 'Your Crew', () => crewPanel(this, focus), { icon: 'crew' });
    this.refresh();
  }

  sayHiTo(id: string) {
    const r = this.store.act((st, t) => R.sayHi(st, id, t));
    if (!r.ok) return;
    const c = CREW.find((x) => x.id === id)!;
    sfx.hi();
    this.world.crewWave(id);
    this.toast(`${c.name.split(' ')[0]}: "${r.value}"`, 'info', 'heart');
  }

  snackFor(id: string) {
    const r = this.store.act((st) => R.shareSnack(st, id));
    if (!this.fail(r)) return;
    sfx.plant();
    this.world.crewWave(id);
    const c = CREW.find((x) => x.id === id)!;
    this.toast(`${c.name.split(' ')[0]} munches some ${BALANCE.crops[r.value!].short}. Yum!`, 'good', ITEM_ICON[r.value!]);
  }
  // ---------- Pantry ----------

  openPantry() {
    this.sheet.open('pantry', 'Pantry', () => {
      const s = this.store.state;
      const box = h('div', { class: 'panel' });
      const grid = h('div', { class: 'pantry-grid' });
      let any = false;
      for (const c of CROP_IDS) {
        const def = BALANCE.crops[c];
        const n = s.pantry[c];
        const locked = s.level < def.unlockLevel;
        if (n > 0) any = true;
        grid.append(
          h('div', { class: `pantry-item${n > 0 ? '' : ' empty'}` },
            icon(locked ? 'lock' : ITEM_ICON[c], 'ic big'),
            h('b', { class: 'pantry-n' }, locked ? '' : `×${n}`),
            h('span', { class: 'small' }, def.short),
            locked
              ? h('span', { class: 'muted tiny' }, `Level ${def.unlockLevel}`)
              : h('button', {
                  class: 'btn btn-tiny',
                  disabled: n <= 0,
                  onclick: (e: Event) => {
                    const r = this.store.act((st) => R.sellCrop(st, c, st.pantry[c]));
                    if (this.fail(r)) this.reward(this.centerOf(e.currentTarget as Element), r.value!);
                  },
                }, `Sell ${def.sellPrice}¢`),
          ),
        );
      }
      box.append(this.label('Crops'), grid);
      if (any) {
        box.append(
          h('div', { class: 'actions' },
            h('button', { class: 'btn', onclick: () => { this.sheet.close(); this.openOrders(); } }, 'See orders'),
            h('button', {
              class: 'btn btn-go',
              onclick: (e: Event) => {
                const r = this.store.act((st) => R.sellAllCrops(st));
                if (this.fail(r)) {
                  this.reward(this.centerOf(e.currentTarget as Element), r.value!);
                  this.toast(`Sent to Earth: +${r.value} credits`, 'good', 'credits');
                }
              },
            }, 'Sell all crops'),
          ),
        );
      } else {
        box.append(h('p', { class: 'muted small center' }, 'Nothing here yet. Harvest crops from a Greenhouse.'));
      }
      box.append(this.mealsBlock(), h('p', { class: 'muted small center' }, 'Tip: Earth orders pay more than selling here.'));
      return box;
    }, { icon: 'pantry' });
    this.refresh();
  }

  // ---------- Colony level and Collection Book ----------

  openColony() {
    sfx.open();
    this.sheet.open('colony', 'Colony', () => {
      const s = this.store.state;
      const lp = R.levelProgress(s);
      const next = s.level + 1;
      const unlocks = R.unlocksAt(next);
      const box = h('div', { class: 'panel' });
      box.append(
        h('div', { class: 'colony-head' },
          h('div', { class: 'big-badge' }, h('span', { class: 'big-badge-n' }, String(s.level))),
          h('div', { class: 'grow' },
            h('b', { class: 'hero-title' }, `Colony level ${s.level}`),
            h('div', { class: 'meter big xp' }, h('i', { style: `transform:scaleX(${lp.frac.toFixed(3)})` })),
            h('div', { class: 'muted small' }, `${lp.into} / ${lp.need} XP to level ${next}`),
          ),
        ),
        h('div', { class: 'card next-level' },
          h('b', {}, `Level ${next} brings`),
          this.rewardChips(R.levelReward(next)),
          unlocks.length ? h('div', { class: 'unlocks' }, ...unlocks.map((u) => h('span', { class: 'unlock' }, icon('star', 'ic sm'), u))) : null,
        ),
        h('p', { class: 'muted small' }, 'Earn XP by harvesting, filling orders, building, upgrading, landing rockets and cooking.'),
      );
      box.append(this.label('New Crater'), craterBlock(this));
      box.append(this.label('Collection Book'));
      const page = (id: 'stamps' | 'sky', text: string) =>
        h('button', { class: `tab${this.bookPage === id ? ' sel' : ''}`, role: 'tab', 'aria-selected': String(this.bookPage === id), onclick: () => { sfx.tap(); this.bookPage = id; this.sheet.refresh(); } }, text);
      box.append(h('div', { class: 'tabs book-tabs', role: 'tablist' }, page('stamps', `Stamps · ${s.stamps.length} of ${STAMPS.length}`), page('sky', 'Sky')));
      if (this.bookPage === 'sky') {
        box.append(skyPage(this));
        return box;
      }
      const grid = h('div', { class: 'stamps' });
      for (const st of STAMPS) {
        const got = s.stamps.includes(st.id);
        grid.append(
          h('div', { class: `stamp${got ? ' got' : ''}${st.rare ? ' rare' : ''}`, title: st.hint },
            h('span', { class: 'stamp-icon' }, got ? icon(st.icon) : '?'),
            h('b', {}, got ? st.title : '???'),
            h('span', { class: 'muted tiny' }, st.hint),
          ),
        );
      }
      box.append(grid);
      return box;
    }, { icon: 'book' });
    this.refresh();
  }

  private maybeLevelUp() {
    if (this.anyModalOpen) return;
    const s = this.store.state;
    if (!s.pendingLevelUps.length) return;
    let level = 0;
    this.store.act((st) => {
      level = R.takeLevelUp(st) ?? 0;
      return { ok: true };
    });
    if (!level) return;
    const unlocks = R.unlocksAt(level);
    const rw = R.levelReward(level);
    sfx.levelUp();
    buzz(30);
    this.world.celebrate(window.innerWidth / 2, window.innerHeight * 0.42);
    openModal(this, 'levelup', 'Level up', (close) => [
      h('div', { class: 'burst' }),
      h('div', { class: 'big-badge pop' }, h('span', { class: 'big-badge-n' }, String(level))),
      h('h2', { class: 'modal-title' }, 'Colony level up!'),
      h('p', { class: 'muted' }, `${this.store.state.colonyName || 'Astro Colony'} is growing. Earth sends a gift.`),
      this.rewardChips(rw),
      unlocks.length ? h('div', { class: 'unlocks center' }, h('div', { class: 'section-label' }, 'New to try'), ...unlocks.map((u) => h('span', { class: 'unlock' }, icon('star', 'ic sm'), u))) : null,
      h('div', { class: 'btn-row center' }, h('button', {
        class: 'btn btn-primary btn-wide',
        onclick: (e: Event) => {
          this.reward(this.centerOf(e.currentTarget as Element), rw.credits, rw.parts);
          close();
        },
      }, 'Hooray!')),
    ].filter(Boolean) as Node[]);
  }

  // ---------- Mail ----------

  openMail() {
    const r = this.store.act((st, t) => R.openMail(st, t));
    if (!r.ok) return;
    const l = r.value!;
    sfx.mail();
    openModal(this, 'letter', 'Letter from Earth', (close) => [
      h('div', { class: 'envelope' }, icon('mail', 'ic')),
      h('div', { class: 'paper' },
        h('div', { class: 'paper-stamp' }, icon('heart', 'ic')),
        h('p', { class: 'paper-hi' }, `Dear ${this.store.state.colonyName || 'Astro Colony'},`),
        h('p', { class: 'paper-text' }, l.text),
        h('p', { class: 'paper-from' }, `— ${l.from}, ${l.place}`),
      ),
      h('div', { class: 'section-label' }, 'Tucked inside'),
      this.rewardChips({ credits: l.credits, parts: l.parts }),
      h('div', { class: 'btn-row center' }, h('button', {
        class: 'btn btn-primary btn-wide',
        onclick: (e: Event) => {
          this.reward(this.centerOf(e.currentTarget as Element), l.credits, l.parts);
          close();
        },
      }, 'Thank you!')),
    ]);
  }

  /** A letter home from a crew member on a rover trip. */
  showLetter(from: string, text: string) {
    sfx.mail();
    openModal(this, 'letter', `A letter from ${from}`, (close) => [
      h('div', { class: 'envelope' }, icon('mail', 'ic')),
      h('div', { class: 'paper' },
        h('div', { class: 'paper-stamp' }, icon('rover', 'ic')),
        h('p', { class: 'paper-text' }, text),
        h('p', { class: 'muted tiny' }, 'Written on the rover, posted from the Moon.'),
      ),
      h('div', { class: 'btn-row center' }, h('button', { class: 'btn btn-primary btn-wide', onclick: () => close() }, 'Lovely')),
    ]);
  }

  postcard() {
    enterPhotoMode(this);
  }

  // ---------- Settings helpers used by the settings card ----------

  get sound() {
    return { muted: isMuted(), music: isMusicOn(), setMuted, setMusic };
  }
}
