/**
 * Photo mode: hide the interface, pick a retro postcard frame, frame the shot by
 * dragging and pinching the view as usual, then snap and save.
 */
import { sfx } from '../audio/sound';
import { award } from '../core/rules';
import { activeEvents } from '../core/events';
import { now } from '../core/clock';
import { analytics } from '../services/analytics';
import { h, icon } from './dom';
import { FRAMES, openPostcard } from './postcard';
import type { UI } from './App';

let bar: HTMLElement | null = null;
let frame = 'greetings';

export function enterPhotoMode(ui: UI) {
  if (ui.photoMode) return;
  ui.sheet.close();
  ui.photoMode = true;
  ui.root.classList.add('photo-mode');
  sfx.open();
  if (activeEvents(now()).length && frame === 'greetings') frame = 'holiday';
  const render = () => {
    bar!.replaceChildren(
      h('div', { class: 'photo-frames', role: 'radiogroup', 'aria-label': 'Postcard frame' },
        ...FRAMES.map((f) =>
          h('button', {
            class: `photo-frame${f.id === frame ? ' sel' : ''}`,
            role: 'radio',
            'aria-checked': String(f.id === frame),
            style: `--paper:${f.paper};--edge:${f.edge};--ink:${f.line2}`,
            onclick: () => {
              frame = f.id;
              sfx.tap();
              render();
            },
          }, f.name),
        ),
      ),
      h('div', { class: 'photo-actions' },
        h('button', { class: 'btn btn-ghost', onclick: () => exitPhotoMode(ui) }, 'Done'),
        h('button', { class: 'btn btn-primary photo-snap', 'aria-label': 'Take the photo', onclick: () => snap(ui) }, icon('camera', 'ic'), 'Snap'),
      ),
      h('p', { class: 'photo-tip tiny' }, 'Drag and pinch to frame your shot.'),
    );
  };
  bar = h('div', { class: 'photo-bar' });
  ui.root.append(bar);
  render();
  ui.refresh();
}

export function exitPhotoMode(ui: UI) {
  ui.photoMode = false;
  ui.root.classList.remove('photo-mode');
  bar?.remove();
  bar = null;
  ui.refresh();
}

async function snap(ui: UI) {
  sfx.click();
  const flash = h('div', { class: 'photo-flash' });
  ui.root.append(flash);
  setTimeout(() => flash.remove(), 500);
  const r = ui.store.act((s) => {
    s.stats.photos = (s.stats.photos ?? 0) + 1;
    return { ok: true, stamps: award(s, 'photo-first') };
  });
  void r;
  analytics.track('photo_taken', { frame });
  exitPhotoMode(ui);
  await openPostcard(ui, frame);
}
