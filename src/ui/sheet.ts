import { h, icon, type IconName } from './dom';

/**
 * A panel that slides up from the bottom. Its content is re-drawn only when it
 * actually changes, so buttons never jump while you are tapping them.
 * Live timers use <span data-until="ms"> and bars use data-from/data-to; `tickTimers` fills them.
 */
export class Sheet {
  readonly el: HTMLDivElement;
  private body: HTMLDivElement;
  private titleEl: HTMLHeadingElement;
  private iconEl: HTMLSpanElement;
  private render: (() => Node) | null = null;
  private lastHtml = '';
  private onClose: (() => void) | null = null;
  private enterTimer = 0;
  kind = '';

  constructor(root: HTMLElement, private closed: () => void) {
    this.titleEl = h('h2', { class: 'sheet-title' });
    this.iconEl = h('span', { class: 'sheet-icon' });
    this.body = h('div', { class: 'sheet-body' });
    const close = h('button', { class: 'sheet-close', 'aria-label': 'Close', onclick: () => this.close() });
    close.append(icon('close'));
    this.el = h(
      'div',
      { class: 'sheet', role: 'dialog', 'aria-modal': 'false' },
      h('div', { class: 'sheet-grip' }),
      h('div', { class: 'sheet-head' }, this.iconEl, this.titleEl, close),
      this.body,
    );
    const scrim = h('div', { class: 'sheet-scrim', onclick: () => this.close() });
    root.append(scrim, this.el);
    this.scrim = scrim;
    this.dragToClose();
  }
  private scrim: HTMLDivElement;

  /** Swipe the panel down to close it, like a phone app. */
  private dragToClose() {
    let y0 = -1;
    let dy = 0;
    const head = this.el.querySelector('.sheet-head') as HTMLElement;
    const grip = this.el.querySelector('.sheet-grip') as HTMLElement;
    const start = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button')) return;
      y0 = e.clientY;
      dy = 0;
      this.el.classList.add('dragging');
    };
    const move = (e: PointerEvent) => {
      if (y0 < 0) return;
      dy = Math.max(0, e.clientY - y0);
      this.el.style.transform = `translateY(${dy}px)`;
    };
    const end = () => {
      if (y0 < 0) return;
      y0 = -1;
      this.el.classList.remove('dragging');
      this.el.style.transform = '';
      if (dy > 70) this.close();
    };
    for (const el of [head, grip]) el.addEventListener('pointerdown', start);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  get isOpen() {
    return this.render !== null;
  }

  open(kind: string, title: string, render: () => Node, opts: { icon?: IconName; onClose?: () => void } = {}) {
    const wasOpen = this.isOpen;
    if (this.onClose && this.kind !== kind) this.onClose();
    const sameKind = wasOpen && this.kind === kind;
    this.kind = kind;
    this.titleEl.textContent = title;
    this.iconEl.replaceChildren();
    if (opts.icon) this.iconEl.append(icon(opts.icon));
    this.iconEl.hidden = !opts.icon;
    this.render = render;
    this.onClose = opts.onClose ?? null;
    this.lastHtml = '';
    if (!sameKind) {
      // Fresh content gently rises into place.
      this.body.classList.add('enter');
      clearTimeout(this.enterTimer);
      this.enterTimer = window.setTimeout(() => this.body.classList.remove('enter'), 700);
      if (wasOpen) {
        this.el.classList.remove('swap');
        void this.el.offsetWidth;
        this.el.classList.add('swap');
      }
    }
    this.refresh();
    this.el.classList.add('open');
    this.scrim.classList.add('open');
    if (!sameKind) this.body.scrollTop = 0;
  }

  setTitle(t: string) {
    if (this.titleEl.textContent !== t) this.titleEl.textContent = t;
  }

  refresh() {
    if (!this.render) return;
    const node = this.render();
    const tmp = document.createElement('div');
    tmp.append(node);
    const html = tmp.innerHTML;
    if (html !== this.lastHtml) {
      this.lastHtml = html;
      this.body.replaceChildren(...Array.from(tmp.childNodes));
    }
  }

  close() {
    if (!this.render) return;
    this.render = null;
    this.kind = '';
    this.el.classList.remove('open', 'swap');
    this.scrim.classList.remove('open');
    const cb = this.onClose;
    this.onClose = null;
    cb?.();
    this.closed();
  }
}
