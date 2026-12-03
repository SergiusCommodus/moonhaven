/**
 * Astro family branding: the Astro mark, the "An Astro game" line, and the Sky page
 * of the Collection Book: sky sights found so far, and the four Astro looks.
 */
import { sfx } from '../audio/sound';
import { analytics } from '../services/analytics';
import { buzz, h, icon } from './dom';
import { applyTheme, THEME_ORDER, THEMES, themeOf, themeUnlocked, type ThemeId } from './theme';
import type { UI } from './App';
import { astroMarkSvg } from './mark';
import { SKY_SIGHTS } from '../config/sky';
import { skyOpen, stationPieces } from '../core/zones';
import type { IconName } from './icons';

export { astroMarkSvg };

/** The mark with "An Astro game" under it, on a dark plate. */
export function astroBadge(size = 44): HTMLElement {
  const mark = h('span', { class: 'astro-mark' });
  mark.innerHTML = astroMarkSvg(size);
  return h('div', { class: 'astro-badge' }, mark, h('span', { class: 'astro-line' }, 'An ', h('b', {}, 'Astro'), ' game'));
}

/** Put the player's look on the page (call once a second; it only does work on a change). */
export function syncLook(ui: UI) {
  applyTheme(themeOf(ui.store.state));
}

function swatch(id: ThemeId): HTMLElement {
  const t = THEMES[id];
  return h('div', { class: 'look-swatch', style: `background:${t.app};border-color:${t.line2}` },
    h('i', { style: `background:${t.surface2}` }),
    h('i', { class: 'look-btn', style: `background:${t.violet}` }),
    h('i', { class: 'look-dot', style: `background:${t.accent}` }),
    h('i', { class: 'look-dot', style: `background:${t.cyan}` }),
  );
}

/** The Sky page of the Collection Book: sky sights, then the four Astro looks. */
export function skyPage(ui: UI): HTMLElement {
  const s = ui.store.state;
  const cur = themeOf(s).id;
  const box = h('div', { class: 'cards' });
  const seen = SKY_SIGHTS.filter((x) => skyOpen(s, x.id)).length;
  box.append(h('div', { class: 'book-sub' }, h('b', {}, `Sky sights · ${seen} of ${SKY_SIGHTS.length}`)));
  box.append(h('p', { class: 'muted small' }, 'New things show up in the sky as your colony grows. Looks only.'));
  const sights = h('div', { class: 'sky-sights' });
  for (const x of SKY_SIGHTS) {
    const open = skyOpen(s, x.id);
    const extra = x.id === 'station' && open ? ` ${Math.min(6, stationPieces(s.level))} of 6 pieces so far.` : '';
    sights.append(
      h('div', { class: `sight${open ? ' got' : ''}` },
        h('span', { class: 'sight-ic' }, icon(open ? (x.icon as IconName) : 'lock', 'ic')),
        h('div', { class: 'grow' },
          h('b', {}, open ? x.name : '???'),
          h('div', { class: 'muted small' }, open ? x.blurb + extra : `Reach colony level ${x.level}`),
        ),
      ),
    );
  }
  box.append(sights, h('div', { class: 'book-sub' }, h('b', {}, 'Looks')));
  box.append(h('p', { class: 'muted small' }, 'Pick a look for the panels and the sky. Looks only: nothing else changes.'));
  for (const id of THEME_ORDER) {
    const t = THEMES[id];
    const open = themeUnlocked(s, id);
    const using = cur === id;
    box.append(
      h('div', { class: `card look${using ? ' sel' : ''}${open ? '' : ' locked'}` },
        swatch(id),
        h('div', { class: 'grow' }, h('b', {}, t.name), h('div', { class: 'muted small' }, t.blurb), open ? null : h('div', { class: 'tiny' }, icon('lock', 'ic xs'), ` ${t.unlock}`)),
        using
          ? h('span', { class: 'chip' }, icon('check', 'ic xs'), 'In use')
          : open
            ? h('button', {
                class: 'btn btn-small btn-primary',
                onclick: () => {
                  ui.store.act((st) => {
                    st.look = id;
                    return { ok: true };
                  });
                  syncLook(ui);
                  sfx.chime();
                  buzz(12);
                  analytics.track('look_changed', { look: id });
                  ui.sheet.refresh();
                },
              }, 'Use')
            : null,
      ),
    );
  }
  return box;
}
