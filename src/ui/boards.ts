/** The Orders sheet: three boards side by side as tabs. */
import { BALANCE } from '../config/balance';
import { now } from '../core/clock';
import * as B from '../core/boards';
import * as R from '../core/rules';
import type { CargoSlot, GameState } from '../core/state';
import { analytics } from '../services/analytics';
import { sfx } from '../audio/sound';
import { buzz, formatNum, h, icon } from './dom';
import { ITEM_ICON, type UI } from './App';

export type BoardTab = 'supply' | 'rocket' | 'grand';

/** Everything you could fill right now on any board (for the Orders badge). */
export function fillableOnBoards(s: GameState, t: number): number {
  let n = R.fillableOrders(s, t);
  if (s.rocket.status === 'loading' && s.rocketWindow) n += s.rocketWindow.slots.filter((x) => !x.done && R.have(s, x.item) >= x.item.qty).length;
  if (s.grand && B.grandOpen(s, t)) n += s.grand.crates.filter((x) => !x.done && R.have(s, x.item) >= x.item.qty).length > 0 ? 1 : 0;
  return n;
}

export function ordersPanel(ui: UI): Node {
  const s = ui.store.state;
  const t = now();
  const tab = ui.boardTab;
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const grandOpen = B.grandOpen(s, t);
  const def: [BoardTab, string, string][] = [
    ['supply', 'Supply Desk', String(R.fillableOrders(s, t) || '')],
    ['rocket', 'Rocket Window', s.rocket.status === 'loading' ? '●' : ''],
    ['grand', 'Grand Shipment', grandOpen ? `${s.grand!.crates.filter((c) => c.done).length}/${s.grand!.crates.length}` : ''],
  ];
  for (const [id, label, note] of def) {
    tabs.append(
      h('button', {
        class: `tab${tab === id ? ' sel' : ''}`,
        role: 'tab',
        'aria-selected': String(tab === id),
        'data-hint': `tab-${id}`,
        onclick: () => {
          ui.boardTab = id;
          sfx.tap();
          ui.sheet.refresh();
        },
      }, h('span', {}, label), note ? h('span', { class: 'tab-note' }, note) : null),
    );
  }
  const body = tab === 'supply' ? supplyBoard(ui, s, t) : tab === 'rocket' ? rocketBoard(ui, s, t) : grandBoard(ui, s, t);
  const next = B.ordersToNextStamp(s);
  return h('div', { class: 'panel' }, tabs, body, h('p', { class: 'muted small center' }, `Next collector stamp in ${next} order${next > 1 ? 's' : ''} on any board.`));
}

function supplyBoard(ui: UI, s: GameState, t: number): Node {
  const list = h('div', { class: 'cards' });
  for (const o of s.orders) list.append(ui.orderCard(o, t));
  return h('div', {}, h('p', { class: 'muted small' }, 'Folks on Earth would love some Moon-grown goodies. These orders never run out of time.'), list);
}

function slotCard(_ui: UI, s: GameState, slot: CargoSlot, label: string, onGo: (e: Event) => void, disabled = false): Node {
  const n = R.have(s, slot.item);
  const can = !slot.done && n >= slot.item.qty && !disabled;
  return h('div', { class: `slot${slot.done ? ' done' : ''}${can ? ' can' : ''}` },
    icon(ITEM_ICON[slot.item.id], 'ic big'),
    h('b', { class: 'slot-n' }, slot.done ? icon('check', 'ic xs') : `${Math.min(n, slot.item.qty)}/${slot.item.qty}`),
    h('span', { class: 'small slot-name' }, R.itemName(slot.item)),
    h('span', { class: 'muted tiny' }, `${formatNum(slot.credits)}¢`),
    slot.done ? h('span', { class: 'slot-tag' }, label === 'Load' ? 'Loaded' : 'Shipped') : h('button', { class: `btn btn-tiny${can ? ' btn-go' : ''}`, disabled: !can, onclick: onGo }, label),
  );
}

/** The Rocket Window inside the Rocket sheet and the Orders sheet. */
export function rocketWindowBlock(ui: UI): Node {
  const s = ui.store.state;
  const w = s.rocketWindow!;
  const pay = B.windowPayout(s);
  const grid = h('div', { class: 'slots' });
  w.slots.forEach((slot, i) => {
    grid.append(slotCard(ui, s, slot, 'Load', (e) => {
      const r = ui.store.act((st, tt) => B.loadSlot(st, i, tt));
      if (!ui.fail(r)) return;
      sfx.plant();
      buzz(10);
      analytics.track('board_used', { board: 'rocket' });
      ui.floatText(ui.centerOf(e.currentTarget as Element).x, ui.centerOf(e.currentTarget as Element).y - 20, 'Loaded!', 'var(--free)');
    }));
  });
  return h('div', { class: 'rocket-window' },
    h('div', { class: 'window-head' },
      icon('rocket', 'ic big'),
      h('div', { class: 'grow' }, h('b', {}, 'Rocket Window'), h('div', { class: 'muted small' }, 'Leaves in ', h('b', { 'data-until': w.departsAt }), '. Load what you can. Empty slots just stay home.')),
    ),
    h('div', { class: 'meter big window-clock' }, h('i', { 'data-from': w.openedAt, 'data-to': w.departsAt, 'data-reverse': '1' })),
    grid,
    h('div', { class: 'window-pay' },
      h('span', { class: 'muted small' }, pay.loaded ? `${pay.loaded} of ${pay.slots} loaded${pay.full ? ' · full load bonus!' : ''}` : 'Nothing loaded yet'),
      ui.rewardChips({ credits: pay.credits, parts: pay.parts }),
    ),
    h('div', { class: 'actions' },
      h('button', {
        class: `btn ${pay.loaded ? 'btn-primary' : ''}`,
        'data-hint': 'launch-window',
        onclick: (e: Event) => launchWindow(ui, e),
      }, pay.loaded ? 'Launch now' : 'Send it home empty'),
    ),
  );
}

function launchWindow(ui: UI, e: Event) {
  const r = ui.store.act((st, tt) => B.departRocket(st, tt));
  if (!ui.fail(r)) return;
  const pay = r.value!;
  ui.departedAt = Date.now();
  ui.sheet.close();
  ui.world.launchHome();
  sfx.launch();
  if (pay.loaded) {
    ui.reward(ui.centerOf(e.currentTarget as Element), pay.credits, pay.parts);
    ui.toast(`Rocket away with ${pay.loaded} of ${pay.slots} slots. +${formatNum(pay.credits)} credits`, 'good', 'rocket');
    analytics.track('order_filled', { board: 'rocket', credits: pay.credits });
  } else {
    ui.toast('Rocket away! Order another any time.', 'good', 'rocket');
  }
}

function rocketBoard(ui: UI, s: GameState, t: number): Node {
  if (s.rocket.status === 'loading' && s.rocketWindow) return rocketWindowBlock(ui);
  const msg =
    s.rocket.status === 'flying'
      ? h('span', {}, 'A rocket lands in ', h('b', { 'data-until': s.rocket.arrivesAt }), '. Its cargo slots open when you unload it.')
      : s.rocket.status === 'landed'
        ? 'A rocket is waiting on the pad. Unload it to open its cargo slots.'
        : 'Each rocket that lands opens 4 to 6 cargo slots for Earth, with a departure clock.';
  void t;
  return h('div', { class: 'empty-board' },
    icon('rocket', 'ic huge'),
    h('p', { class: 'muted' }, msg),
    h('div', { class: 'actions' }, h('button', { class: 'btn btn-primary', onclick: () => { ui.sheet.close(); s.rocket.status === 'landed' ? ui.tapPad() : ui.openRocket(); } }, s.rocket.status === 'landed' ? 'Unload' : 'Open Rocket')),
  );
}

function grandBoard(ui: UI, s: GameState, t: number): Node {
  const g = s.grand;
  if (s.level < BALANCE.grand.unlockLevel || !g) {
    return h('div', { class: 'empty-board' }, icon('gift', 'ic huge'), h('p', { class: 'muted' }, `Grand Shipments start at colony level ${BALANCE.grand.unlockLevel}. A big row of crates each week, ending in a Care Package and a rare stamp.`));
  }
  if (g.done) {
    return h('div', { class: 'empty-board' }, icon('gift', 'ic huge'), h('b', {}, 'This week’s Grand Shipment is complete!'), h('p', { class: 'muted' }, 'A new one starts on Monday.'), h('p', { class: 'muted small' }, 'Starts in ', h('b', { 'data-until': g.startsAt + 7 * 86_400_000 })));
  }
  if (t >= g.endsAt) {
    return h('div', { class: 'empty-board' }, icon('gift', 'ic huge'), h('p', { class: 'muted' }, 'The Grand Shipment is resting. Every crate you shipped was paid. A new one starts on Monday.'));
  }
  const doneN = g.crates.filter((c) => c.done).length;
  const grid = h('div', { class: 'slots crates' });
  g.crates.forEach((crate, i) => {
    grid.append(slotCard(ui, s, crate, 'Ship', (e) => {
      const r = ui.store.act((st, tt) => B.shipCrate(st, i, tt));
      if (!ui.fail(r)) return;
      sfx.chime();
      buzz(12);
      ui.reward(ui.centerOf(e.currentTarget as Element), r.value!.credits);
      analytics.track('order_filled', { board: 'grand', credits: r.value!.credits });
      if (ui.store.state.grand?.done) {
        ui.toast('Grand Shipment complete! A Care Package is on its way.', 'good', 'gift');
        ui.world.celebrate(window.innerWidth / 2, window.innerHeight * 0.4);
      }
    }));
  });
  return h('div', {},
    h('div', { class: 'window-head' },
      icon('gift', 'ic big'),
      h('div', { class: 'grow' }, h('b', {}, `${doneN} of ${g.crates.length} crates shipped`), h('div', { class: 'muted small' }, 'Every crate pays right away. Ship them all for a Care Package and a rare stamp. Ends in ', h('b', { 'data-until': g.endsAt }), '.')),
    ),
    h('div', { class: 'meter big' }, h('i', { style: `transform:scaleX(${(doneN / g.crates.length).toFixed(3)})` })),
    grid,
  );
}

