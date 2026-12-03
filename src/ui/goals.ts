/**
 * Moon Life tabs: daily goals and gifts (Care Packages and the keepsake shelf).
 * Every reward is shown before you collect it. Nothing is random at opening.
 */
import { sfx } from '../audio/sound';
import { KEEPSAKES, keepsake } from '../config/keepsakes';
import { STAMPS } from '../config/stamps';
import { now } from '../core/clock';
import * as D from '../core/daily';
import { openCarePackage, type CarePackage, type Reward } from '../core/extras';
import type { DailyGoal } from '../core/state';
import { analytics } from '../services/analytics';
import { buzz, formatTime, h, icon } from './dom';
import { addHubSection } from './hub';
import type { UI } from './App';

/** Small chips that show exactly what a reward holds. */
export function rewardLine(rw: Partial<Reward>): Node {
  const box = h('span', { class: 'reward-line' });
  if (rw.credits) box.append(h('span', { class: 'chip' }, icon('credits', 'ic sm'), String(rw.credits)));
  if (rw.parts) box.append(h('span', { class: 'chip' }, icon('parts', 'ic sm'), String(rw.parts)));
  const k = rw.keepsake ? keepsake(rw.keepsake) : undefined;
  if (k) box.append(h('span', { class: 'chip' }, icon(k.icon, 'ic xs'), k.name));
  const st = rw.stamp ? STAMPS.find((s) => s.id === rw.stamp) : undefined;
  if (st) box.append(h('span', { class: 'chip' }, icon(st.icon, 'ic xs'), `${st.title} stamp`));
  return box;
}

function goalCard(ui: UI, g: DailyGoal): Node {
  const s = ui.store.state;
  const p = D.goalProgress(s, g);
  const done = p >= g.target;
  const canSwap = !s.daily!.swapUsed && !g.claimed;
  return h('div', { class: `card goal${g.claimed ? ' claimed' : done ? ' done' : ''}` },
    h('div', { class: 'row' },
      h('span', { class: 'goal-check' }, g.claimed ? icon('check', 'ic xs') : done ? icon('star', 'ic xs') : ''),
      h('div', { class: 'grow' },
        h('b', {}, g.text),
        h('div', { class: 'meter' }, h('i', { style: `transform:scaleX(${(p / g.target).toFixed(3)})` })),
        h('div', { class: 'row small' }, h('span', { class: 'muted' }, `${p} / ${g.target}`), h('span', { class: 'grow' }), rewardLine(g.reward)),
      ),
    ),
    g.claimed
      ? null
      : h('div', { class: 'btn-row' },
          done
            ? h('button', { class: 'btn btn-small btn-go', 'data-hint': 'goal-claim', onclick: () => claim(ui, g.id) }, 'Collect')
            : null,
          !done && canSwap
            ? h('button', {
                class: 'btn btn-small btn-ghost',
                onclick: () => {
                  const r = ui.store.act((st) => D.swapGoal(st, g.id));
                  if (ui.fail(r)) {
                    sfx.soft();
                    ui.toast(`New goal: ${r.value!.text}. That was today’s free swap.`);
                  }
                },
              }, icon('swap', 'ic sm'), 'Swap (free, once a day)')
            : null,
        ),
  );
}

function claim(ui: UI, id: string) {
  const r = ui.store.act((s, t) => D.claimGoal(s, id, t));
  if (!ui.fail(r)) return;
  const g = r.value!;
  sfx.coins();
  buzz(14);
  analytics.track('objective_complete', { id: g.id });
  ui.reward({ x: window.innerWidth / 2, y: window.innerHeight * 0.55 }, g.reward.credits ?? 0, g.reward.parts ?? 0);
  const k = g.reward.keepsake ? keepsake(g.reward.keepsake) : undefined;
  if (k) ui.toast(`${k.name} is on your shelf.`, 'good', k.icon);
  if (ui.store.state.daily?.bonusGiven && ui.store.state.daily.goals.every((x) => x.claimed)) {
    ui.toast('All three done! A Care Package is waiting in Gifts.', 'good', 'gift');
  }
}

function goalsTab(ui: UI): Node {
  const s = ui.store.state;
  const t = now();
  D.ensureDaily(s, t);
  const box = h('div', { class: 'cards' });
  const d = s.daily!;
  box.append(h('div', { class: 'row small muted' }, icon('clock', 'ic sm'), h('span', {}, 'New goals in '), h('span', { 'data-until': D.nextDayAt(t) }, formatTime(D.nextDayAt(t) - t))));
  for (const g of d.goals) box.append(goalCard(ui, g));
  box.append(
    h('p', { class: 'muted small center' },
      d.bonusGiven ? 'All done for today. See you tomorrow!' : 'Finish all three for a Care Package. You can see what is inside before you open it.'),
  );
  return box;
}

// ---------- Gifts ----------

function packageCard(ui: UI, p: CarePackage): Node {
  return h('div', { class: 'card package' },
    h('div', { class: 'row' },
      h('span', { class: 'package-ic' }, icon('gift')),
      h('div', { class: 'grow' }, h('b', {}, p.title), h('div', { class: 'small muted' }, 'Inside:'), rewardLine(p.contents)),
      h('button', { class: 'btn btn-small btn-go', 'data-hint': 'package-open', onclick: () => openPackage(ui, p.id) }, 'Open'),
    ),
  );
}

function openPackage(ui: UI, id: string) {
  const p = ui.store.state.carePackages.find((x) => x.id === id);
  const r = ui.store.act((s) => openCarePackage(s, id));
  if (!ui.fail(r) || !p) return;
  sfx.chime();
  buzz(20);
  analytics.track('care_package_opened', { source: p.source });
  ui.reward({ x: window.innerWidth / 2, y: window.innerHeight * 0.5 }, r.value!.credits, r.value!.parts);
  const k = r.value!.keepsake ? keepsake(r.value!.keepsake) : undefined;
  ui.toast(k ? `Just as promised: ${k.name} and more.` : 'Just as promised. Enjoy!', 'good', k ? k.icon : 'gift');
}

function giftsTab(ui: UI): Node {
  const s = ui.store.state;
  const box = h('div', { class: 'cards' });
  if (s.carePackages.length) {
    box.append(ui.label('Care Packages'));
    for (const p of s.carePackages) box.append(packageCard(ui, p));
  } else {
    box.append(h('p', { class: 'muted small center' }, 'No packages right now. Daily goals and Grand Shipments send them.'));
  }
  box.append(ui.label(`Your shelf · ${s.keepsakes.length} of ${KEEPSAKES.length}`));
  const shelf = h('div', { class: 'shelf' });
  for (const k of KEEPSAKES) {
    const got = s.keepsakes.includes(k.id);
    shelf.append(h('div', { class: `keep${got ? '' : ' missing'}`, title: got ? k.blurb : 'Not found yet' }, h('span', { class: 'keep-ic' }, got ? icon(k.icon) : '?'), h('span', {}, got ? k.name : '???')));
  }
  box.append(shelf, h('p', { class: 'muted tiny center' }, 'Keepsakes are just for fun. They come from goals, the rover, the Moon Man, events and packages. None are for sale.'));
  return box;
}

addHubSection({ tab: 'goals', label: 'Goals', note: (ui) => D.goalsReady(ui.store.state), render: goalsTab });
addHubSection({ tab: 'gifts', label: 'Gifts', note: (ui) => ui.store.state.carePackages.length, render: giftsTab });

// ---------- The Moon Man ----------

export class MoonManPeek {
  private el: HTMLElement;
  private key = '';

  constructor(private ui: UI) {
    this.el = h('button', { class: 'moonman', hidden: true, 'aria-label': 'The Moon Man has a gift', onclick: () => this.tap() });
    ui.root.append(this.el);
  }

  update() {
    const s = this.ui.store.state;
    const show = s.moonMan.peeking && !this.ui.photoMode && !this.ui.anyModalOpen;
    if (!show) {
      if (!this.el.hidden) this.el.classList.add('out');
      setTimeout(() => {
        if (!this.ui.store.state.moonMan.peeking) this.el.hidden = true;
      }, 400);
      this.key = '';
      return;
    }
    const g = D.moonGift(s);
    const key = JSON.stringify(g);
    if (key === this.key && !this.el.hidden) return;
    this.key = key;
    this.el.classList.remove('out');
    this.el.hidden = false;
    const k = g.keepsake ? keepsake(g.keepsake) : undefined;
    this.el.replaceChildren(
      h('span', { class: 'moonman-face' }, icon('moonface')),
      h('span', { class: 'moonman-say' }, h('b', {}, 'Psst! A gift for you'), h('span', { class: 'small' }, k ? k.name : g.parts ? `${g.parts} spare parts` : `${g.credits} credits`)),
    );
    sfx.pop();
  }

  private tap() {
    const r = this.ui.store.act((s) => D.tapMoonMan(s));
    if (!r.ok) return;
    const g = r.value!;
    sfx.chime();
    buzz(16);
    const rect = this.el.getBoundingClientRect();
    this.ui.reward({ x: rect.left + rect.width / 2, y: rect.top }, g.credits, g.parts);
    const k = g.keepsake ? keepsake(g.keepsake) : undefined;
    this.ui.toast(k ? `The Moon Man tips his hat: ${k.name}!` : 'The Moon Man tips his hat and rolls away.', 'good', k ? k.icon : 'moonface');
    this.ui.refresh();
  }
}
