/** Crew screens: the crew list, crew blocks in module panels, and need bubbles over heads. */
import { sfx } from '../audio/sound';
import { BALANCE } from '../config/balance';
import { CREW, SKILL_HELPS, SKILL_ICON, SKILL_LABEL } from '../config/crew';
import { now } from '../core/clock';
import * as C from '../core/crew';
import * as R from '../core/rules';
import type { CrewState, ModuleState } from '../core/state';
import { buzz, h, icon } from './dom';
import type { UI } from './App';
import { colonyLog } from './live';

function first(id: string) {
  return (CREW.find((c) => c.id === id)?.name ?? id).split(' ')[0];
}

function face(ui: UI, id: string, cls = 'crew-face') {
  const p = C.profile(id)!;
  return h('img', { class: cls, src: ui.world.thumb(`crew-${p.job}`), alt: '' });
}

function placeName(ui: UI, c: CrewState): string {
  const t = now();
  if (!C.isHome(c, t)) return 'Out on the rover';
  const m = ui.store.state.modules.find((x) => x.id === c.assigned);
  if (!m) return 'Free time';
  return `Works in the ${BALANCE.modules[m.kind].name}${(m.width || 1) > 1 ? ` (${m.width} wide)` : ''}`;
}

/** Fix a crew member's need with one tap: cheer, a thank-you and a heart. */
export function fixNeed(ui: UI, id: string) {
  const r = ui.store.act((st) => C.fixNeed(st, id));
  if (!r.ok) return false;
  sfx.hi();
  buzz(12);
  ui.world.crewWave(id);
  const pos = ui.world.crewScreenPos(id);
  if (pos) {
    ui.floatText(pos.x, pos.y - 30, 'Hi!', 'var(--pink)');
    ui.floatText(pos.x, pos.y - 4, `+${BALANCE.crew.needMood} cheer`, 'var(--pink)');
  }
  ui.toast(`${first(id)}: “${r.value!.thanks}”`, 'good', 'heart');
  return true;
}

export function crewPanel(ui: UI, focus?: string): Node {
  const s = ui.store.state;
  const t = now();
  const list = h('div', { class: 'cards' });
  const free = s.crew.filter((c) => !c.assigned && C.isHome(c, t)).length;
  list.append(
    h('div', { class: 'card row crew-tools' },
      h('div', { class: 'grow' }, h('b', {}, `${s.crew.length} crew`), h('div', { class: 'muted small' }, free ? `${free} with free time. Each worker adds a little; a matching skill adds more.` : 'Everyone has a spot. Each worker adds a little; a matching skill adds more.')),
      h('button', {
        class: 'btn btn-small btn-primary',
        'data-hint': 'auto-assign',
        onclick: () => {
          const r = ui.store.act((st, tt) => ({ ok: true, value: C.autoAssign(st, tt) }));
          sfx.chime();
          ui.toast(r.value ? 'Everyone is matched to the best spot.' : 'Everyone already has the best spot.', 'good', 'crew');
        },
      }, 'Auto assign'),
    ),
  );
  for (const cs of s.crew) {
    const p = C.profile(cs.id);
    if (!p) continue;
    const label = R.moodLabel(cs.mood);
    const hiReady = R.canSayHi(s, cs.id, t);
    const need = cs.need ? C.needDef(cs.need.id) : null;
    list.append(
      h('div', { class: `card crew-card${focus === cs.id ? ' focus' : ''}` },
        h('div', { class: 'crew-top' },
          face(ui, cs.id, 'crew-portrait'),
          h('div', { class: 'grow' },
            h('b', {}, p.name),
            h('div', { class: 'crew-tags' }, h('span', { class: `skill skill-${p.skill}`, title: SKILL_HELPS[p.skill] }, icon(SKILL_ICON[p.skill], 'ic xs'), ` ${SKILL_LABEL[p.skill]}`), h('span', { class: 'muted small' }, p.quirk)),
            h('div', { class: 'crew-mood' },
              h('span', { class: 'moodbar' }, h('i', { style: `transform:scaleX(${(cs.mood / 100).toFixed(2)})` })),
              h('span', { class: `mood mood-${label.toLowerCase()}` }, label),
            ),
          ),
        ),
        need
          ? h('div', { class: 'need-card' }, h('span', { class: 'need-says' }, `“${need.says}”`), h('button', { class: 'btn btn-small btn-go', onclick: () => fixNeed(ui, cs.id) }, need.fix))
          : null,
        h('div', { class: 'crew-place' },
          icon('build', 'ic sm'),
          h('span', { class: 'grow small' }, placeName(ui, cs)),
          C.isHome(cs, t) ? h('button', { class: 'btn btn-tiny', onclick: () => cyclePlace(ui, cs.id) }, 'Move') : null,
        ),
        h('div', { class: 'btn-row' },
          h('button', { class: `btn btn-small${hiReady ? ' btn-primary' : ''}`, onclick: () => ui.sayHiTo(cs.id) }, hiReady ? `Say hi  +${BALANCE.crew.sayHi.mood}` : 'Chat'),
          h('button', { class: 'btn btn-small', onclick: () => ui.snackFor(cs.id) }, `Share a snack  +${BALANCE.crew.snackMood}`),
        ),
      ),
    );
  }
  const next = CREW.find((p) => !s.crew.some((c) => c.id === p.id));
  if (next) list.append(h('p', { class: 'muted small center' }, `${next.name.split(' ')[0]} (${SKILL_LABEL[next.skill]}) arrives at colony level ${next.arrives}.`));
  list.append(h('p', { class: 'muted small center' }, 'Cheer only ever helps: up to 10% extra. A tired crew member just works at the normal pace.'));
  list.append(ui.label('Colony log'), colonyLog(ui));
  return list;
}

/** Move a crew member to the next module with room (then to free time). */
function cyclePlace(ui: UI, id: string) {
  const s = ui.store.state;
  const c = s.crew.find((x) => x.id === id)!;
  const places = s.modules.filter((m) => m.buildingUntil === null);
  const at = places.findIndex((m) => m.id === c.assigned);
  for (let k = 1; k <= places.length + 1; k++) {
    const i = at + k;
    if (i === places.length) {
      ui.store.act((st) => C.assign(st, id, null));
      break;
    }
    const m = places[i % (places.length + 1)];
    if (!m) continue;
    if (C.workersIn(s, m.id).length < C.slotsOf(m)) {
      ui.store.act((st) => C.assign(st, id, m.id));
      break;
    }
  }
  sfx.tap();
}

/** The crew block inside a module panel: who works here and a Fill button. */
export function moduleCrewBlock(ui: UI, m: ModuleState): Node {
  const s = ui.store.state;
  const workers = C.workersIn(s, m.id);
  const slots = C.slotsOf(m);
  const bonus = R.crewBonus(s, m);
  const faces = h('div', { class: 'crew-faces' });
  for (const w of workers) faces.append(h('button', { class: 'face-btn', 'aria-label': first(w.id), onclick: () => ui.openCrew(w.id) }, face(ui, w.id), C.matches(w.id, m.kind) ? h('span', { class: 'face-star' }, icon('star', 'ic xs')) : null));
  for (let i = workers.length; i < slots; i++) faces.append(h('span', { class: 'face-empty' }, '+'));
  return h('div', { class: 'crew-block' },
    h('div', { class: 'grow' },
      h('div', { class: 'small' }, h('b', {}, `Crew ${workers.length}/${slots}`), bonus > 0 ? h('span', { class: 'muted' }, `  ·  +${Math.round(bonus * 100)}% here`) : null),
      faces,
    ),
    workers.length < slots
      ? h('button', {
          class: 'btn btn-small',
          'data-hint': 'fill-module',
          onclick: () => {
            const r = ui.store.act((st, t) => C.fillModule(st, m.id, t));
            if (ui.fail(r)) {
              sfx.chime();
              ui.toast(`${r.value} crew joined the ${BALANCE.modules[m.kind].name}.`, 'good', 'crew');
            }
          },
        }, 'Fill')
      : null,
  );
}

/** Speech bubbles over crew heads when they would like something. One tap fixes it. */
export class NeedBubbles {
  private layer: HTMLElement;
  private els = new Map<string, HTMLElement>();

  constructor(private ui: UI) {
    this.layer = h('div', { class: 'need-layer' });
    ui.root.prepend(this.layer);
  }

  update() {
    const s = this.ui.store.state;
    const hide = this.ui.sheet.isOpen || this.ui.anyModalOpen || this.ui.photoMode;
    const want = new Set(s.crew.filter((c) => c.need).map((c) => c.id));
    for (const [id, el] of this.els) {
      if (!want.has(id)) {
        el.classList.add('out');
        setTimeout(() => el.remove(), 250);
        this.els.delete(id);
      }
    }
    for (const id of want) {
      const c = s.crew.find((x) => x.id === id)!;
      let el = this.els.get(id);
      if (!el) {
        const def = C.needDef(c.need!.id);
        el = h('button', { class: 'need-bubble', 'aria-label': `${first(id)} says ${def?.says}`, onclick: () => fixNeed(this.ui, id) },
          h('span', { class: 'need-text' }, def?.says ?? '…'),
          h('span', { class: 'need-fix' }, def?.fix ?? 'Help'),
        );
        this.layer.append(el);
        this.els.set(id, el);
        sfx.pop();
      }
      const pos = this.ui.world.crewScreenPos(id);
      el.hidden = hide || !pos;
      if (pos) el.style.transform = `translate(${Math.round(pos.x)}px, ${Math.round(pos.y - 40)}px) translate(-50%, -100%)`;
    }
  }
}
