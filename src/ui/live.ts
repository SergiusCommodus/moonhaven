/**
 * Things that happen on the base while you watch: gentle mishaps (with a fix button)
 * and the colony log. Kept out of App.ts so the main UI file stays readable.
 */
import { sfx } from '../audio/sound';
import { incidentDef } from '../config/incidents';
import { now } from '../core/clock';
import { tapIncident, type IncidentEnd } from '../core/incidents';
import { analytics } from '../services/analytics';
import { buzz, h, icon } from './dom';
import type { UI } from './App';

export class LiveLayer {
  private card: HTMLElement;
  private key = '';
  private lastId: string | null = null;
  private tapped = false;

  constructor(private ui: UI) {
    this.card = h('div', { class: 'live-card', hidden: true, role: 'status' });
    ui.root.append(this.card);
    this.lastId = ui.store.state.incident?.id ?? null;
  }

  /** Called after every change and once a second. */
  update() {
    const s = this.ui.store.state;
    const inc = s.incident;
    // A mishap that sorted itself out while we watched: tell the player kindly.
    if (this.lastId && !inc && !this.tapped) {
      const line = s.log[s.log.length - 1];
      if (line) this.ui.toast(line.text, 'info', 'heart');
      analytics.track('incident_resolved', { kind: this.lastId, byPlayer: false });
    }
    this.tapped = false;
    this.lastId = inc?.id ?? null;
    const hide = !inc || this.ui.photoMode;
    this.card.hidden = hide;
    if (hide || !inc) {
      this.key = '';
      return;
    }
    const def = incidentDef(inc.id);
    if (!def) return;
    const key = `${inc.id}:${inc.taps}`;
    if (key === this.key) return;
    this.key = key;
    const left = inc.needTaps - inc.taps;
    const pips = h('span', { class: 'live-pips' });
    for (let i = 0; i < inc.needTaps; i++) pips.append(h('i', { class: i < inc.taps ? 'on' : '' }));
    this.card.replaceChildren(
      h('span', { class: 'live-ic' }, icon(def.icon)),
      h('div', { class: 'grow' },
        h('b', {}, def.title),
        h('div', { class: 'small' }, def.says),
        h('div', { class: 'muted tiny' }, 'No rush. It sorts itself out in a while, or you can help now.'),
      ),
      h('button', { class: 'btn btn-small btn-go live-fix', 'data-hint': 'incident-fix', onclick: () => this.tap() },
        left > 1 ? `${def.fix} ×${left}` : def.fix,
        inc.needTaps > 1 ? pips : null,
      ),
    );
  }

  private tap() {
    const s = this.ui.store.state;
    const where = s.incident?.moduleId ?? null;
    this.tapped = true;
    const r = this.ui.store.act((st, t) => tapIncident(st, t));
    if (!r.ok) return;
    buzz(10);
    if (!r.value) {
      sfx.tap();
      this.card.classList.remove('nudge');
      void this.card.offsetWidth;
      this.card.classList.add('nudge');
      return;
    }
    this.done(r.value, where);
  }

  private done(end: IncidentEnd, where: string | null) {
    sfx.chime();
    analytics.track('incident_resolved', { kind: end.def.id, byPlayer: true });
    const pos = where ? this.ui.world.moduleScreenPos(where) : null;
    const x = pos?.x ?? window.innerWidth / 2;
    const y = pos?.y ?? window.innerHeight / 2;
    this.ui.world.celebrate(x, y);
    this.ui.floatText(x, y - 30, `Everyone +${end.mood} cheer`, 'var(--pink)');
    this.ui.toast(end.line, 'good', 'heart');
    for (const c of this.ui.store.state.crew) this.ui.world.crewWave(c.id);
    this.lastId = null;
    this.ui.refresh();
  }
}

/** The colony log as a list for a panel. Newest first. */
export function colonyLog(ui: UI, max = 12): Node {
  const s = ui.store.state;
  const list = h('div', { class: 'colony-log' });
  const lines = s.log.slice(-max).reverse();
  if (!lines.length) list.append(h('p', { class: 'muted small center' }, 'Nothing to report yet. Life on the Moon is calm.'));
  const t = now();
  for (const l of lines) {
    const ago = t - l.at;
    const when = ago < 60_000 ? 'just now' : ago < 3_600_000 ? `${Math.round(ago / 60_000)} min ago` : ago < 86_400_000 ? `${Math.round(ago / 3_600_000)} h ago` : `${Math.round(ago / 86_400_000)} d ago`;
    list.append(h('div', { class: 'log-line' }, h('span', { class: 'log-ic' }, icon(l.icon, 'ic sm')), h('span', { class: 'grow small' }, l.text), h('span', { class: 'muted tiny' }, when)));
  }
  return list;
}
