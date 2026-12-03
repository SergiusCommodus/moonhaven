/**
 * Astro family branding: the Astro mark, the "An Astro game" line, and the Sky page
 * of the Collection Book where the four Astro looks are picked.
 */
import { sfx } from '../audio/sound';
import { analytics } from '../services/analytics';
import { buzz, h, icon } from './dom';
import { applyTheme, THEME_ORDER, THEMES, themeOf, themeUnlocked, type ThemeId } from './theme';
import type { UI } from './App';

let markN = 0;

/**
 * The Astro mark: a capital A whose crossbar is a tilted orbit ring, with a small moon and a
 * four point star. Same artwork as astro-app assets/astro-mark.svg. Use it on dark backgrounds.
 */
export function astroMarkSvg(size = 64): string {
  const n = ++markN;
  const g = `am-g${n}`;
  const w = `am-w${n}`;
  const m = `am-m${n}`;
  const tilt = 'rotate(-18 32 34)';
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="Astro"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B9A8FF"/><stop offset=".55" stop-color="#7C5CFF"/><stop offset="1" stop-color="#3FD0F0"/></linearGradient><linearGradient id="${w}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DCD4FF"/></linearGradient><mask id="${m}" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><rect width="64" height="64" fill="#fff"/><path transform="${tilt}" d="M4 34A28 9.5 0 0 0 60 34" fill="none" stroke="#000" stroke-width="8.6" stroke-linecap="round"/></mask></defs><path transform="${tilt}" d="M4 34A28 9.5 0 0 1 60 34" fill="none" stroke="url(#${g})" stroke-width="3.4" stroke-linecap="round"/><path d="M17.5 51L32 12L46.5 51" fill="none" stroke="url(#${w})" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" mask="url(#${m})"/><path transform="${tilt}" d="M4 34A28 9.5 0 0 0 60 34" fill="none" stroke="url(#${g})" stroke-width="3.4" stroke-linecap="round"/><circle cx="58.6" cy="25.3" r="4.4" fill="#3FD0F0"/><path d="M49 9l1.3 3.2L53.5 13.5l-3.2 1.3L49 18l-1.3-3.2L44.5 13.5l3.2-1.3z" fill="#fff"/></svg>`;
}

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

/** The Sky page of the Collection Book: the four Astro looks for panels and the sky tint. */
export function skyPage(ui: UI): HTMLElement {
  const s = ui.store.state;
  const cur = themeOf(s).id;
  const box = h('div', { class: 'cards' });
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
