/**
 * The "Moon Life" sheet: everything beyond the daily chores, in tabs.
 * Rover trips, daily goals, gifts (Care Packages and keepsakes), events and friends.
 */
import { sfx } from '../audio/sound';
import { SKILL_ICON, SKILL_LABEL } from '../config/crew';
import { keepsake } from '../config/keepsakes';
import { ROUTES } from '../config/rovers';
import { now } from '../core/clock';
import * as C from '../core/crew';
import * as V from '../core/rovers';
import type { Expedition } from '../core/state';
import { analytics } from '../services/analytics';
import { buzz, formatTime, h, icon } from './dom';
import type { UI } from './App';

export type HubTab = 'goals' | 'rover' | 'gifts' | 'event' | 'friends';

export interface HubSection {
  tab: HubTab;
  label: string;
  /** A small number on the tab (things ready), or 0. */
  note: (ui: UI) => number;
  render: (ui: UI) => Node;
  /** Hidden when false (for example no event running). */
  show?: (ui: UI) => boolean;
}

const sections: HubSection[] = [];

/** Other screens register their tab here (keeps this file small). */
export function addHubSection(s: HubSection) {
  const i = sections.findIndex((x) => x.tab === s.tab);
  if (i >= 0) sections[i] = s;
  else sections.push(s);
  const order: HubTab[] = ['goals', 'rover', 'gifts', 'event', 'friends'];
  sections.sort((a, b) => order.indexOf(a.tab) - order.indexOf(b.tab));
}

/** Total of all tab notes, for the button badge. */
export function hubNote(ui: UI): number {
  return sections.filter((s) => !s.show || s.show(ui)).reduce((n, s) => n + s.note(ui), 0);
}

let current: HubTab = 'goals';

export function openHub(ui: UI, tab?: HubTab) {
  if (tab) current = tab;
  sfx.open();
  ui.sheet.open('hub', 'Moon Life', () => {
    const visible = sections.filter((s) => !s.show || s.show(ui));
    if (!visible.some((s) => s.tab === current)) current = visible[0]?.tab ?? 'rover';
    const box = h('div', { class: 'panel' });
    const tabs = h('div', { class: 'tabs', role: 'tablist' });
    for (const s of visible) {
      const n = s.note(ui);
      tabs.append(
        h('button', {
          class: `tab${s.tab === current ? ' sel' : ''}`,
          role: 'tab',
          'data-hint': `hub-${s.tab}`,
          onclick: () => {
            current = s.tab;
            sfx.tap();
            ui.sheet.refresh();
          },
        }, s.label, n ? h('span', { class: 'tab-note' }, String(n)) : null),
      );
    }
    box.append(tabs);
    const sec = visible.find((s) => s.tab === current);
    if (sec) box.append(sec.render(ui));
    return box;
  }, { icon: 'target' });
  ui.refresh();
}

// ---------- Rover ----------

function face(ui: UI, id: string, cls = 'crew-face') {
  const p = C.profile(id)!;
  return h('img', { class: cls, src: ui.world.thumb(`crew-${p.job}`), alt: '' });
}

let pickCrew: string | null = null;
let pickRoute: string | null = null;

function tripCard(ui: UI, e: Expedition): Node {
  const t = now();
  const r = V.route(e.routeId);
  const back = V.isBack(e, t);
  const lines = V.linesSoFar(e, t);
  const log = h('div', { class: 'rover-log' });
  lines.forEach((l, i) => {
    const mins = Math.round((l.at - e.startedAt) / 60_000);
    const stamp = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
    log.append(h('div', { class: `rover-line${i === lines.length - 1 ? ' type' : ''}` }, h('span', { class: 'rover-time' }, stamp), h('span', {}, l.text)));
  });
  const f = e.finds;
  const ks = f.keepsake ? keepsake(f.keepsake) : undefined;
  return h('div', { class: `card rover-trip${back ? ' back' : ''}` },
    h('div', { class: 'row' },
      face(ui, e.crewId),
      h('div', { class: 'grow' },
        h('b', {}, `${V.firstName(e.crewId)} · ${r?.name ?? 'A drive'}`),
        back
          ? h('div', { class: 'small good-text' }, 'Back at the pad!')
          : h('div', { class: 'small muted' }, 'Back in ', h('span', { 'data-until': e.returnsAt }, formatTime(e.returnsAt - t))),
      ),
    ),
    back ? null : h('div', { class: 'meter' }, h('i', { 'data-from': e.startedAt, 'data-to': e.returnsAt })),
    log,
    back
      ? h('div', { class: 'rover-finds' },
          h('div', { class: 'small' }, h('b', {}, 'Bringing home: '), `${f.credits} credits`, f.parts ? `, ${f.parts} parts` : '', ks ? `, ${ks.icon} ${ks.name}` : '', f.stamp ? ', a new stamp' : ''),
          h('button', { class: 'btn btn-go', 'data-hint': 'rover-collect', onclick: () => collect(ui, e.id) }, 'Welcome home'),
        )
      : null,
  );
}

function collect(ui: UI, id: string) {
  const r = ui.store.act((s, t) => V.collectTrip(s, id, t));
  if (!ui.fail(r)) return;
  const e = r.value!;
  sfx.chime();
  buzz(20);
  analytics.track('expedition_return', { minutes: Math.round((e.returnsAt - e.startedAt) / 60_000), stamp: !!e.finds.stamp });
  const ks = e.finds.keepsake ? keepsake(e.finds.keepsake) : undefined;
  ui.reward({ x: window.innerWidth / 2, y: window.innerHeight / 2 }, e.finds.credits, e.finds.parts);
  if (ks) ui.toast(`Found: ${ks.icon} ${ks.name}. It is on your shelf.`, 'good', 'gift');
  ui.showLetter(V.firstName(e.crewId), e.letter);
}

function roverTab(ui: UI): Node {
  const s = ui.store.state;
  const t = now();
  const box = h('div', { class: 'rover-tab' });
  const trips = s.expeditions.filter((e) => !e.done).sort((a, b) => a.returnsAt - b.returnsAt);
  for (const e of trips) box.append(tripCard(ui, e));
  const bays = V.roverBays(s);
  if (trips.length >= bays) {
    box.append(h('p', { class: 'muted small center' }, bays > 1 ? 'Both rovers are out.' : 'The rover is out. A second rover arrives at colony level 8.'));
  } else {
    // Pick who goes and where.
    const home = s.crew.filter((c) => C.isHome(c, t));
    if (!pickCrew || !home.some((c) => c.id === pickCrew)) {
      pickCrew = (home.find((c) => V.isNavigator(c.id)) ?? home.find((c) => !c.assigned) ?? home[0])?.id ?? null;
    }
    const crewRow = h('div', { class: 'pick-row' });
    for (const c of home) {
      const p = C.profile(c.id)!;
      crewRow.append(
        h('button', { class: `pick${pickCrew === c.id ? ' sel' : ''}`, 'aria-label': p.name, onclick: () => { pickCrew = c.id; sfx.tap(); ui.sheet.refresh(); } },
          face(ui, c.id),
          h('span', { class: 'tiny' }, p.name.split(' ')[0]),
          p.skill === 'navigator' ? h('span', { class: 'pick-star', title: SKILL_LABEL.navigator }, SKILL_ICON.navigator) : null,
        ),
      );
    }
    const open = ROUTES.filter((r) => s.level >= r.level);
    if (!pickRoute || !open.some((r) => r.id === pickRoute)) pickRoute = open[open.length > 1 ? 1 : 0]?.id ?? null;
    const routes = h('div', { class: 'cards' });
    for (const r of ROUTES) {
      const locked = s.level < r.level;
      const ms = pickCrew ? V.tripMs(pickCrew, r) : r.hours * 3_600_000;
      routes.append(
        h('button', {
          class: `card route${pickRoute === r.id ? ' sel' : ''}${locked ? ' locked' : ''}`,
          disabled: locked,
          onclick: () => { pickRoute = r.id; sfx.tap(); ui.sheet.refresh(); },
        },
          h('div', { class: 'grow' }, h('b', {}, r.name), h('div', { class: 'muted small' }, locked ? `Opens at colony level ${r.level}` : r.blurb)),
          h('span', { class: 'cost time' }, icon('clock', 'ic sm'), formatTime(ms)),
        ),
      );
    }
    const pr = pickCrew && pickRoute ? V.plannedFinds(s, pickCrew, V.route(pickRoute)!) : null;
    const ks = pr?.keepsake ? keepsake(pr.keepsake) : undefined;
    box.append(...([
      ui.label('Who drives?'),
      home.length ? crewRow : h('p', { class: 'muted small' }, 'Everyone is out. They will be back soon.'),
      h('p', { class: 'muted tiny' }, `${SKILL_ICON.navigator} Navigators drive 20% faster and find 25% more.`),
      ui.label('Where to?'),
      routes,
      pr
        ? h('div', { class: 'card rover-plan' },
            h('b', {}, 'They will bring home'),
            h('div', { class: 'small' }, `${pr.credits} credits`, pr.parts ? `, ${pr.parts} parts` : '', ks ? `, ${ks.icon} ${ks.name}` : '', pr.stamp ? ', a new stamp' : '', ' and a letter home.'),
            h('div', { class: 'muted tiny' }, 'Nothing can go wrong out there. They stop working while away.'),
          )
        : null,
      h('div', { class: 'actions' },
        h('button', {
          class: 'btn btn-primary',
          'data-hint': 'rover-send',
          disabled: !pickCrew || !pickRoute,
          onclick: () => {
            const r = ui.store.act((st, tt) => V.sendRover(st, pickCrew!, pickRoute!, tt));
            if (!ui.fail(r)) return;
            sfx.launch();
            buzz(16);
            ui.toast(`${V.firstName(r.value!.crewId)} rolls out. Check the log any time.`, 'good', 'rover');
          },
        }, icon('rover', 'ic sm'), 'Send the rover'),
      ),
    ].filter(Boolean) as Node[]));
  }
  return box;
}

addHubSection({
  tab: 'rover',
  label: 'Rover',
  note: (ui) => V.tripsReady(ui.store.state, now()).length,
  render: roverTab,
  show: (ui) => ui.store.state.level >= 2,
});
