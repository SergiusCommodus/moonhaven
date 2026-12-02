import { BALANCE } from '../config/balance';
import { now } from '../core/clock';
import * as R from '../core/rules';
import { formatNum, formatTime, h, icon, type IconName } from './dom';
import type { UI } from './App';
import { openModal } from './modal';

/** The "Welcome back" card: what happened while you were away, and one button to collect it all. */
export function maybeWelcomeBack(ui: UI, awayMs: number, buildsDone: number) {
  if (awayMs < BALANCE.idle.welcomeBackAfterSeconds * 1000) return;
  const s = ui.store.state;
  const t = now();
  const sum = R.awaySummary(s, awayMs, buildsDone, t);
  const lines: [IconName, string][] = [];
  if (sum.solar > 0) lines.push(['credits', `Solar Farms earned ${formatNum(sum.solar)} credits${sum.solarFull ? ' (batteries full)' : ''}.`]);
  if (sum.cropsReady > 0) lines.push(['potato', `${sum.cropsReady} crop${sum.cropsReady > 1 ? 's are' : ' is'} ready to harvest.`]);
  if (sum.rocketLanded) lines.push(['rocket', 'A rocket landed with cargo.']);
  if (sum.podsLanded > 0) lines.push(['parts', `${sum.podsLanded} supply pod${sum.podsLanded > 1 ? 's' : ''} landed.`]);
  if (sum.buildsDone > 0) lines.push(['build', `Gus finished ${sum.buildsDone} job${sum.buildsDone > 1 ? 's' : ''}.`]);
  if (R.mailReady(s, t)) lines.push(['mail', 'A letter from Earth is waiting.']);
  if (!lines.length) lines.push(['heart', 'All quiet. The crew had a lovely rest.']);

  openModal(ui, 'welcome', 'Welcome back', (close) => [
    h('div', { class: 'big-badge moon' }, icon('star', 'ic')),
    h('h2', { class: 'modal-title' }, 'Welcome back!'),
    h('p', { class: 'muted' }, `You were away ${formatTime(awayMs)}.`),
    h('ul', { class: 'welcome-list' }, ...lines.map(([ic, l]) => h('li', {}, icon(ic, 'ic'), h('span', {}, l)))),
    h('div', { class: 'btn-row center' }, h('button', {
      class: 'btn btn-primary btn-wide',
      onclick: (e: Event) => {
        let credits = 0;
        let parts = 0;
        let crops = 0;
        ui.store.act((st, tt) => {
          const sol = R.collectSolar(st);
          if (sol.ok) credits += sol.value!;
          const stamps: string[] = [...(sol.stamps ?? [])];
          for (const m of st.modules) {
            const hv = R.harvest(st, m.id, tt);
            if (hv.ok) {
              crops += Object.values(hv.value!).reduce((a, b) => a + (b ?? 0), 0);
              stamps.push(...(hv.stamps ?? []));
            }
            if (m.cooking && tt >= m.cooking.readyAt) R.collectMeal(st, m.id, tt);
          }
          for (const p of [...st.pods]) {
            const r = R.collectPod(st, p.id, tt);
            if (r.ok) {
              credits += r.value!.credits;
              parts += r.value!.parts;
            }
          }
          const u = R.unloadRocket(st, tt);
          stamps.push(...(u.stamps ?? []));
          if (u.ok) {
            credits += u.value!.credits;
            parts += u.value!.parts;
          }
          return { ok: true, stamps };
        });
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        ui.reward({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, credits, parts);
        if (crops) ui.flyCrops(r, crops);
        const bits = [credits ? `+${formatNum(credits)} credits` : '', parts ? `+${parts} parts` : '', crops ? `+${crops} crops` : ''].filter(Boolean);
        if (bits.length) ui.toast(bits.join('  '), 'good');
        close();
      },
    }, 'Collect everything')),
  ]);
}
