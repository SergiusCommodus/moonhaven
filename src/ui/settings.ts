import { isMuted, isMusicOn, setMuted, setMusic, sfx, startMusic } from '../audio/sound';
import { resetClock } from '../core/clock';
import { wipeSave } from '../core/save';
import { storage } from '../platform/storage';
import { getGfxChoice, LEVEL_LABEL, setGfxChoice, type GfxChoice } from '../render/quality';
import { h, icon, type IconName } from './dom';
import type { UI } from './App';
import { openModal } from './modal';
import { astroBadge } from './brand';

const HAPTICS_KEY = 'moonhaven.haptics';

function toggle(ic: IconName, label: string, sub: string, get: () => boolean, set: (v: boolean) => void): HTMLElement {
  const sw = h('button', { class: 'switch', role: 'switch', 'aria-label': label });
  const sync = () => {
    sw.setAttribute('aria-checked', String(get()));
    sw.classList.toggle('on', get());
  };
  sw.addEventListener('click', () => {
    set(!get());
    sync();
    sfx.tap();
  });
  sync();
  return h('div', { class: 'set-row' }, h('span', { class: 'set-ic' }, icon(ic)), h('div', { class: 'grow' }, h('b', {}, label), h('div', { class: 'muted tiny' }, sub)), sw);
}

/** Graphics: Auto, High, Medium, Low or Classic 2D. Changing it saves and reloads. */
function graphicsRow(ui: UI): HTMLElement {
  const cur = getGfxChoice();
  const choices: GfxChoice[] = ['auto', 'high', 'medium', 'low', 'classic'];
  const sub = cur === 'classic' ? 'The flat 2D look, lightest on battery' : cur === 'auto' ? 'Picks the best look this device can run smoothly' : 'Lower looks simpler but runs cooler';
  return h('div', { class: 'gfx-set' },
    h('div', { class: 'set-row' }, h('span', { class: 'set-ic' }, icon('star')), h('div', { class: 'grow' }, h('b', {}, 'Graphics'), h('div', { class: 'muted tiny' }, sub))),
    h('div', { class: 'gfx-chips', role: 'radiogroup', 'aria-label': 'Graphics' },
      ...choices.map((c) =>
        h('button', {
          class: `gfx-chip${c === cur ? ' sel' : ''}`,
          role: 'radio',
          'aria-checked': String(c === cur),
          onclick: () => {
            if (c === cur) return;
            setGfxChoice(c);
            try {
              localStorage.removeItem('moonhaven.gfxAuto');
            } catch {
              /* private mode */
            }
            ui.store.save();
            window.location.reload();
          },
        }, LEVEL_LABEL[c]),
      ),
    ),
  );
}

/** Settings: sound, music, buzz, graphics, help, privacy and starting over. */
export function openSettings(ui: UI) {
  sfx.open();
  const m = openModal(ui, 'settings', 'Settings', (close) => [
    h('h2', { class: 'modal-title' }, 'Settings'),
    h('div', { class: 'set-list' },
      toggle('soundOn', 'Sounds', 'Soft Astro chimes and pulses', () => !isMuted(), (v) => setMuted(!v)),
      toggle('music', 'Music', 'A dreamy space tune', () => isMusicOn(), (v) => {
        setMusic(v);
        if (v) startMusic();
      }),
      toggle('heart', 'Buzz', 'Tiny phone buzzes on taps', () => storage.get(HAPTICS_KEY) !== '0', (v) => storage.set(HAPTICS_KEY, v ? '1' : '0')),
    ),
    graphicsRow(ui),
    h('div', { class: 'set-links' },
      h('button', { class: 'btn btn-small', onclick: () => { close(); showHelp(ui); } }, icon('help', 'ic sm'), 'How to play'),
      h('button', { class: 'btn btn-small', onclick: () => { close(); showAbout(ui); } }, icon('book', 'ic sm'), 'About & privacy'),
    ),
    h('div', { class: 'btn-row center' },
      h('button', {
        class: 'btn btn-small btn-ghost danger-text',
        onclick: () => {
          if (!window.confirm('Start a brand new colony? Your current colony will be gone for good.')) return;
          wipeSave();
          resetClock();
          window.location.reload();
        },
      }, 'Start a new colony'),
    ),
    h('div', { class: 'btn-row center' }, h('button', { class: 'btn btn-primary btn-wide', onclick: close }, 'Done')),
    astroBadge(40),
  ]);
  return m;
}

const HELP: [IconName, string, string][] = [
  ['potato', 'Grow', 'Tap a Greenhouse, pick a seed and plant. Tap again when crops are ripe.'],
  ['orders', 'Earth Orders', 'Send crops and meals to folks on Earth. Orders pay the best and never expire.'],
  ['credits', 'Solar Farms', 'Earn credits all the time, even while you are away. Tap the coin to collect.'],
  ['rocket', 'Rockets', 'Order a free Supply Rocket for parts. Fly Liftoff yourself to land sooner.'],
  ['build', 'Build & upgrade', 'Use credits and parts to add buildings and level them up.'],
  ['star', 'Colony level', 'Everything earns XP. New levels bring gifts and new things to build and grow.'],
  ['heart', 'Crew', 'Say hi, share snacks and serve meals. Cheery crew work faster.'],
  ['mail', 'Mail', 'Letters from Earth arrive now and then with little gifts.'],
];

export function showHelp(ui: UI) {
  openModal(ui, 'help', 'How to play', (close) => [
    h('h2', { class: 'modal-title' }, 'How to play'),
    h('p', { class: 'muted small' }, 'Moonhaven is calm. Nothing breaks, nothing is lost, and there is no rush.'),
    h('div', { class: 'help-list' }, ...HELP.map(([ic, t, d]) => h('div', { class: 'help-row' }, h('span', { class: 'set-ic' }, icon(ic)), h('div', {}, h('b', {}, t), h('div', { class: 'muted small' }, d))))),
    h('div', { class: 'btn-row center' }, h('button', { class: 'btn btn-primary btn-wide', onclick: close }, 'Got it')),
  ]);
}

export function showAbout(ui: UI) {
  openModal(ui, 'about', 'About', (close) => [
    h('h2', { class: 'modal-title' }, 'Moonhaven'),
    h('p', { class: 'muted small' }, 'A cozy Moon colony. All art and sound are made in code.'),
    astroBadge(48),
    h('div', { class: 'card' },
      h('b', {}, 'Your privacy'),
      h('p', { class: 'small' }, 'Moonhaven keeps your colony only on this device. No account, no ads, no tracking, and nothing is sent anywhere.'),
      h('a', { class: 'link', href: './privacy.html', target: '_blank', rel: 'noopener' }, 'Read the privacy page'),
    ),
    h('p', { class: 'muted tiny center' }, `Version ${__APP_VERSION__}`),
    h('div', { class: 'btn-row center' }, h('button', { class: 'btn btn-primary btn-wide', onclick: close }, 'Close')),
  ]);
}
