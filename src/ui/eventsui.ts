/**
 * Event tab (holiday goal track), the event look on the page, and New Crater:
 * the confirm screen and the old colony snapshots.
 */
import { sfx } from '../audio/sound';
import { BALANCE } from '../config/balance';
import { keepsake } from '../config/keepsakes';
import { now } from '../core/clock';
import * as E from '../core/events';
import type { ColonySnapshot } from '../core/state';
import { analytics } from '../services/analytics';
import { buzz, formatTime, h, icon } from './dom';
import { rewardLine } from './goals';
import { addHubSection } from './hub';
import { openModal } from './modal';
import type { UI } from './App';

function eventTab(ui: UI): Node {
  const s = ui.store.state;
  const t = now();
  const box = h('div', { class: 'cards' });
  for (const e of E.activeEvents(t)) {
    const p = s.events[e.id];
    box.append(
      h('div', { class: 'card event-head', style: `--accent:${e.theme.accent}` },
        h('span', { class: 'event-ic' }, icon(e.theme.icon)),
        h('div', { class: 'grow' },
          h('b', { class: 'hero-title' }, e.name),
          h('div', { class: 'small' }, e.blurb),
          h('div', { class: 'muted tiny' }, 'Ends in ', h('span', { 'data-until': E.eventEnd(e) }, formatTime(E.eventEnd(e) - t))),
        ),
      ),
    );
    e.goals.forEach((g, i) => {
      const prog = E.eventGoalProgress(s, e, i);
      const claimed = p?.claimed.includes(i) ?? false;
      const done = prog >= g.target;
      box.append(
        h('div', { class: `card goal${claimed ? ' claimed' : done ? ' done' : ''}` },
          h('div', { class: 'row' },
            h('span', { class: 'goal-check' }, claimed ? icon('check', 'ic xs') : done ? icon('star', 'ic xs') : String(i + 1)),
            h('div', { class: 'grow' },
              h('b', {}, g.text),
              h('div', { class: 'meter' }, h('i', { style: `transform:scaleX(${(prog / g.target).toFixed(3)})` })),
              h('div', { class: 'row small' }, h('span', { class: 'muted' }, `${prog} / ${g.target}`), h('span', { class: 'grow' }), rewardLine(g.reward)),
            ),
            done && !claimed
              ? h('button', {
                  class: 'btn btn-small btn-go',
                  onclick: () => {
                    const r = ui.store.act((st, tt) => E.claimEventGoal(st, e.id, i, tt));
                    if (!ui.fail(r)) return;
                    sfx.chime();
                    buzz(16);
                    ui.reward({ x: window.innerWidth / 2, y: window.innerHeight / 2 }, g.reward.credits ?? 0, g.reward.parts ?? 0);
                    const k = g.reward.keepsake ? keepsake(g.reward.keepsake) : undefined;
                    if (k) ui.toast(`${k.name} is up on the base!`, 'good', k.icon);
                    if (r.value!.final) ui.toast(`${e.name} complete! A festival Care Package is in Gifts.`, 'good', 'gift');
                  },
                }, 'Collect')
              : null,
          ),
        ),
      );
    });
    box.append(h('p', { class: 'muted small center' }, 'Event goals count what you do while the event runs. Finish them all for a festival Care Package and a rare stamp.'));
  }
  return box;
}

addHubSection({
  tab: 'event',
  label: 'Event',
  note: (ui) => E.eventReady(ui.store.state, now()),
  render: eventTab,
  show: () => E.activeEvents(now()).length > 0,
});

/** Add the event look to the page while one runs. Call once a second. */
export function applyEventTheme(root: HTMLElement) {
  const want = new Set(E.activeEvents(now()).map((e) => e.theme.cssClass));
  for (const c of Array.from(root.classList)) if (c.startsWith('event-') && !want.has(c)) root.classList.remove(c);
  for (const c of want) if (!root.classList.contains(c)) root.classList.add(c);
  if (want.size && !root.querySelector('.event-snow')) {
    const snow = h('div', { class: 'event-snow', 'aria-hidden': 'true' });
    for (let i = 0; i < 18; i++) snow.append(h('i', { style: `left:${(i * 37) % 100}%;animation-delay:${-(i * 1.7) % 12}s;animation-duration:${10 + (i % 5) * 2}s` }));
    root.prepend(snow);
  }
  if (!want.size) root.querySelector('.event-snow')?.remove();
}

// ---------- New Crater ----------

/** A tiny map of a colony (used for snapshots and friend visits). */
export function miniMap(mods: ColonySnapshot['modules']): Node {
  const grid = h('div', { class: 'minimap' });
  const ic: Record<string, string> = { habitat: 'home', greenhouse: 'greenhouse', solar: 'solar', galley: 'dinner' };
  for (const m of mods) {
    grid.append(h('span', { class: `mm mm-${m.kind}`, style: `grid-column:${m.col + 1} / span ${m.width};grid-row:${m.row + 1}`, title: `${BALANCE.modules[m.kind].name} level ${m.level}` }, icon(ic[m.kind] ?? 'build', 'ic xs'), h('small', {}, String(m.level))));
  }
  return grid;
}

export function craterBlock(ui: UI): Node {
  const s = ui.store.state;
  const box = h('div', { class: 'cards' });
  const need = BALANCE.prestige.unlockLevel;
  const pioneer = Math.round(s.craters * BALANCE.prestige.pioneerBonus * 100);
  box.append(
    h('div', { class: `card crater-card${E.craterUnlocked(s) ? ' ready' : ''}` },
      h('div', { class: 'row' },
        h('span', { class: 'event-ic' }, icon('crater')),
        h('div', { class: 'grow' },
          h('b', {}, 'New Crater'),
          h('div', { class: 'small muted' }, E.craterUnlocked(s)
            ? `Start fresh on a new crater with all your crew and a +${Math.round((s.craters + 1) * BALANCE.prestige.pioneerBonus * 100)}% Pioneer Bonus.`
            : `Opens at colony level ${need}. Each new crater adds +10% to everything for good.`),
          pioneer ? h('div', { class: 'small' }, `Pioneer Bonus now: +${pioneer}%`) : null,
        ),
        E.craterUnlocked(s) ? h('button', { class: 'btn btn-small btn-primary', onclick: () => confirmCrater(ui) }, 'Look') : null,
      ),
    ),
  );
  if (s.snapshots.length) {
    for (const snap of [...s.snapshots].reverse()) {
      box.append(
        h('div', { class: 'card snapshot' },
          h('b', {}, `${snap.name} · crater ${snap.crater + 1}`),
          h('div', { class: 'muted small' }, `Level ${snap.level}, ${snap.modules.length} buildings, ${snap.stamps} stamps. Saved ${new Date(snap.savedAt).toLocaleDateString()}.`),
          miniMap(snap.modules),
        ),
      );
    }
  }
  return box;
}

function confirmCrater(ui: UI) {
  const s = ui.store.state;
  const plan = E.craterPlan(s);
  let name = s.colonyName;
  openModal(ui, 'crater', 'Found a New Crater?', (close) => [
    h('p', { class: 'small' }, 'Here is exactly what happens. Nothing else changes.'),
    h('div', { class: 'section-label' }, 'Comes with you'),
    h('ul', { class: 'plan-list keep' }, ...plan.keeps.map((k) => h('li', {}, icon('check', 'ic xs'), ' ', k))),
    h('div', { class: 'section-label' }, 'Starts fresh'),
    h('ul', { class: 'plan-list fresh' }, ...plan.fresh.map((k) => h('li', {}, icon('swap', 'ic xs'), ' ', k))),
    h('label', { class: 'small name-field' }, 'New colony name (optional) ',
      h('input', { type: 'text', maxlength: '24', value: name, oninput: (e: Event) => { name = (e.target as HTMLInputElement).value; } }),
    ),
    h('div', { class: 'btn-row center' },
      h('button', { class: 'btn btn-ghost', onclick: () => close() }, 'Not yet'),
      h('button', {
        class: 'btn btn-primary',
        onclick: () => {
          const r = ui.store.act((st, t) => E.foundNewCrater(st, t, name));
          close();
          if (!ui.fail(r)) return;
          sfx.levelUp();
          buzz(30);
          analytics.track('prestige', { craters: r.value!, level: ui.store.state.level });
          ui.sheet.close();
          ui.world.celebrate(window.innerWidth / 2, window.innerHeight / 2);
          ui.toast(`Welcome to crater number ${r.value! + 1}! A welcome basket is waiting in Gifts.`, 'good', 'star');
        },
      }, icon('star', 'ic sm'), 'Found it'),
    ),
  ]);
}
