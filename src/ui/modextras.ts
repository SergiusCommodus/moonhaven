/** Extra blocks in a module panel: tier path, milestone, crew, merge and move. */
import { sfx } from '../audio/sound';
import { BALANCE } from '../config/balance';
import { now } from '../core/clock';
import { milestoneMult, nextMilestone, tierOf } from '../core/economy';
import * as R from '../core/rules';
import type { ModuleState } from '../core/state';
import { buzz, h, icon } from './dom';
import type { UI } from './App';
import { moduleCrewBlock } from './crewui';

const TIER_LOOK = ['', 'Plain finish', 'Gold band', 'Gold crest and pennant'];

export function tierBlock(m: ModuleState): Node {
  const tier = tierOf(m.level);
  const per = BALANCE.upgrades.levelsPerTier;
  const pips = h('div', { class: 'tier-pips' });
  for (let t = 1; t <= 3; t++) {
    pips.append(h('span', { class: `tier-pip${t <= tier ? ' on' : ''}`, title: TIER_LOOK[t] }, h('b', {}, `Tier ${t}`), h('span', { class: 'muted tiny' }, `Lv ${(t - 1) * per + 1}+ · ${TIER_LOOK[t]}`)));
  }
  const nextTierAt = tier < 3 ? tier * per + 1 : 0;
  return h('div', { class: 'tier-block' },
    pips,
    h('div', { class: 'muted small' }, nextTierAt ? `Level ${m.level} of ${BALANCE.upgrades.maxLevel}. Tier ${tier + 1} (new look) at level ${nextTierAt}.` : `Tier 3 reached. Level ${m.level} of ${BALANCE.upgrades.maxLevel}.`),
  );
}

export function milestoneLine(ui: UI, m: ModuleState): Node | null {
  const owned = R.levelsOwned(ui.store.state, m.kind);
  const next = nextMilestone(owned);
  const now = milestoneMult(owned);
  const name = BALANCE.modules[m.kind].name;
  return h('div', { class: 'milestone muted small' },
    icon('star', 'ic sm'),
    h('span', {}, next ? `${name} levels: ${owned} of ${next.at}. At ${next.at}, every ${name} gets +${Math.round(next.bonus * 100)}%.` : `${name} milestones done: +${Math.round((now - 1) * 100)}% for every ${name}.`),
  );
}

export function mergeBlock(ui: UI, m: ModuleState): Node | null {
  if (!R.canMergeKind(m.kind)) return null;
  const t = now();
  const s = ui.store.state;
  const partners = R.mergePartners(s, m, t);
  if (!partners.length) {
    const hint = R.mergeHint(s, m, t);
    return hint ? h('div', { class: 'merge-block muted small' }, icon('swap', 'ic sm'), h('span', {}, hint)) : null;
  }
  const box = h('div', { class: 'merge-block can' });
  for (const p of partners) {
    const w = (m.width || 1) + (p.width || 1);
    const bonus = Math.round((BALANCE.economy.mergeBonus[w] - 1) * 100);
    box.append(
      h('div', { class: 'grow' }, h('b', {}, `Merge into a ${w}-wide ${BALANCE.modules[m.kind].name}`), h('div', { class: 'muted small' }, `Free. Room for more crew and +${bonus}% output. Crops keep growing.`)),
      h('button', {
        class: 'btn btn-small btn-primary',
        'data-hint': 'merge',
        onclick: () => {
          const r = ui.store.act((st, tt) => R.mergeModules(st, m.id, p.id, tt));
          if (!ui.fail(r)) return;
          sfx.levelUp();
          buzz(24);
          ui.world.pop(r.value!.id);
          const pos = ui.world.moduleScreenPos(r.value!.id);
          if (pos) ui.world.celebrate(pos.x, pos.y);
          ui.toast(`One big ${BALANCE.modules[m.kind].name}, ${r.value!.width} tiles wide!`, 'good', 'star');
          ui.openModule(r.value!.id);
        },
      }, 'Merge'),
    );
  }
  return box;
}

export function moduleExtras(ui: UI, m: ModuleState): Node {
  const box = h('div', { class: 'mod-extras' });
  box.append(moduleCrewBlock(ui, m));
  const merge = mergeBlock(ui, m);
  if (merge) box.append(merge);
  box.append(tierBlock(m));
  const ms = milestoneLine(ui, m);
  if (ms) box.append(ms);
  box.append(
    h('div', { class: 'actions' },
      h('button', { class: 'btn btn-small btn-ghost', 'data-hint': 'move', onclick: () => ui.startMoving(m.id) }, icon('swap', 'ic sm'), 'Move'),
    ),
  );
  return box;
}
