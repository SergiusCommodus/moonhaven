import { h } from './dom';
import type { UI } from './App';

export interface ModalHandle {
  box: HTMLDivElement;
  close: () => void;
}

/** A centered card that pops in over the game. */
export function openModal(ui: UI, cls: string, label: string, build: (close: () => void) => Node[], onClose?: () => void): ModalHandle {
  const box = h('div', { class: `modal ${cls}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': label });
  const scrim = h('div', { class: 'modal-scrim' }, box);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    scrim.classList.remove('open');
    scrim.classList.add('closing');
    ui.setModal(false);
    setTimeout(() => scrim.remove(), 260);
    onClose?.();
  };
  box.append(...build(close));
  ui.root.append(scrim);
  ui.setModal(true);
  requestAnimationFrame(() => scrim.classList.add('open'));
  return { box, close };
}
