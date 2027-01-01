import type { Pin } from '../../shared/types';

export interface PillCallbacks {
  onCreatePin: () => void;
  onJumpToPin: (pin: Pin) => void;
  onJumpBack: () => void;
  onRenamePin: (pinId: string, newLabel: string) => void;
  onDeletePin: (pinId: string) => void;
  onClearPage: () => void;
}

const PIN_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>`;

export class FloatingPill {
  private readonly dock: HTMLDivElement;
  private expanded = false;
  private editingPinId: string | null = null;
  private currentPins: Pin[] = [];
  private canJumpBack = false;

  constructor(
    container: HTMLElement,
    private readonly callbacks: PillCallbacks,
  ) {
    this.dock = document.createElement('div');
    this.dock.className = 'dock';
    container.appendChild(this.dock);
    this.render();
  }

  update(pins: Pin[], canJumpBack: boolean): void {
    this.currentPins = pins;
    this.canJumpBack = canJumpBack;
    if (this.editingPinId && !pins.some((p) => p.id === this.editingPinId)) {
      this.editingPinId = null;
    }
    this.render();
  }

  toggle(): void {
    this.expanded = !this.expanded;
    this.editingPinId = null;
    this.render();
  }

  setExpanded(value: boolean): void {
    this.expanded = value;
    this.editingPinId = null;
    this.render();
  }

  private render(): void {
    this.dock.innerHTML = '';

    if (this.expanded) {
      this.dock.appendChild(this.renderPanel());
    }
    this.dock.appendChild(this.renderCollapsedPill());
  }

  private renderCollapsedPill(): HTMLDivElement {
    const pill = document.createElement('div');
    pill.className = 'pill';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'pill-btn accent';
    toggleBtn.title = 'Toggle Pin It panel (Alt+Shift+P)';
    toggleBtn.innerHTML = `${PIN_SVG}<span>${this.currentPins.length}</span>`;
    toggleBtn.addEventListener('click', () => this.toggle());
    pill.appendChild(toggleBtn);

    if (this.canJumpBack) {
      const divider = document.createElement('div');
      divider.className = 'pill-divider';
      pill.appendChild(divider);

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'pill-btn';
      backBtn.title = 'Jump back (Alt+Shift+B)';
      backBtn.textContent = '↩';
      backBtn.addEventListener('click', () => this.callbacks.onJumpBack());
      pill.appendChild(backBtn);
    }

    const divider = document.createElement('div');
    divider.className = 'pill-divider';
    pill.appendChild(divider);

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'pill-btn';
    addBtn.title = 'Pin current spot or selection (Alt+P)';
    addBtn.textContent = '+';
    addBtn.addEventListener('click', () => this.callbacks.onCreatePin());
    pill.appendChild(addBtn);

    return pill;
  }

  private renderPanel(): HTMLDivElement {
    const panel = document.createElement('div');
    panel.className = 'panel';

    // Header
    const header = document.createElement('div');
    header.className = 'panel-header';

    const title = document.createElement('div');
    title.className = 'panel-title';
    title.innerHTML = `<span style="color: var(--pin-accent); display:inline-flex;">${PIN_SVG}</span><span>Pin It</span><span class="count-badge">${this.currentPins.length}</span>`;

    const actions = document.createElement('div');
    actions.className = 'header-actions';

    if (this.canJumpBack) {
      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'icon-btn';
      backBtn.title = 'Jump back (Alt+Shift+B)';
      backBtn.textContent = '↩';
      backBtn.addEventListener('click', () => this.callbacks.onJumpBack());
      actions.appendChild(backBtn);
    }

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'icon-btn accent';
    addBtn.title = 'Pin spot / selection (Alt+P)';
    addBtn.textContent = '+';
    addBtn.addEventListener('click', () => this.callbacks.onCreatePin());
    actions.appendChild(addBtn);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'icon-btn';
    closeBtn.title = 'Collapse';
    closeBtn.textContent = '–';
    closeBtn.addEventListener('click', () => this.setExpanded(false));
    actions.appendChild(closeBtn);

    header.append(title, actions);
    panel.appendChild(header);

    // Body / List
    const list = document.createElement('div');
    list.className = 'pin-list';

    if (this.currentPins.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML = `No pins on this page yet.<br/>Press <span class="kbd">Alt+P</span> or click <strong>+</strong> to mark your spot.`;
      list.appendChild(empty);
    } else {
      this.currentPins.forEach((pin, idx) => {
        list.appendChild(this.renderPinRow(pin, idx));
      });
    }
    panel.appendChild(list);

    // Footer
    const footer = document.createElement('div');
    footer.className = 'panel-footer';

    const hint = document.createElement('span');
    hint.innerHTML = `<span class="kbd">Alt+P</span> pin · <span class="kbd">Alt+N</span> next`;
    footer.appendChild(hint);

    if (this.currentPins.length > 0) {
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'clear-btn';
      clearBtn.textContent = 'Clear page';
      clearBtn.addEventListener('click', () => this.callbacks.onClearPage());
      footer.appendChild(clearBtn);
    }

    panel.appendChild(footer);
    return panel;
  }

  private renderPinRow(pin: Pin, idx: number): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'pin-row';

    const indexEl = document.createElement('div');
    indexEl.className = 'pin-row-index';
    indexEl.textContent = String(idx + 1);
    row.appendChild(indexEl);

    const body = document.createElement('div');
    body.className = 'pin-row-body';

    if (this.editingPinId === pin.id) {
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'rename-input';
      input.value = pin.label;

      const commit = () => {
        const next = input.value.trim();
        this.editingPinId = null;
        if (next && next !== pin.label) {
          this.callbacks.onRenamePin(pin.id, next);
        } else {
          this.render();
        }
      };

      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
        } else if (e.key === 'Escape') {
          this.editingPinId = null;
          this.render();
        }
      });
      input.addEventListener('blur', commit);
      body.appendChild(input);
      row.appendChild(body);
      window.setTimeout(() => {
        input.focus();
        input.select();
      }, 0);
      return row;
    }

    const labelEl = document.createElement('div');
    labelEl.className = 'pin-row-label';
    labelEl.textContent = pin.label;
    labelEl.title = 'Click to jump · Double-click to rename';

    const metaEl = document.createElement('div');
    metaEl.className = 'pin-row-meta';
    const pct = Math.round(Math.min(1, Math.max(0, pin.anchor.scrollRatio)) * 100);
    metaEl.textContent = `${pin.kind === 'selection' ? 'Selection' : 'Spot'} · ${pct}%`;

    body.append(labelEl, metaEl);
    body.addEventListener('click', () => this.callbacks.onJumpToPin(pin));
    body.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      this.editingPinId = pin.id;
      this.render();
    });
    row.appendChild(body);

    const actions = document.createElement('div');
    actions.className = 'pin-row-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'icon-btn';
    editBtn.title = 'Rename';
    editBtn.textContent = '✎';
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.editingPinId = pin.id;
      this.render();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'icon-btn danger';
    delBtn.title = 'Dismiss pin';
    delBtn.textContent = '×';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks.onDeletePin(pin.id);
    });

    actions.append(editBtn, delBtn);
    row.appendChild(actions);

    return row;
  }
}
