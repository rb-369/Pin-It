export interface DisableModalCallbacks {
  onDisableSite: () => void;
  onDisableAll: () => void;
}

export class DisableModal {
  private readonly backdrop: HTMLDivElement;

  constructor(
    container: HTMLElement,
    private readonly callbacks: DisableModalCallbacks,
  ) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop hidden';
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.hide();
      }
    });
    container.appendChild(this.backdrop);
  }

  show(hostname: string): void {
    this.backdrop.innerHTML = '';

    const card = document.createElement('div');
    card.className = 'modal-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', 'Disable Pin It');

    const title = document.createElement('div');
    title.className = 'modal-title';
    title.textContent = 'Disable Pin It?';

    const desc = document.createElement('div');
    desc.className = 'modal-desc';
    desc.textContent = 'Choose where to disable the floating pill, selection bar, and shortcuts. You can re-enable anytime from the toolbar icon.';

    const actions = document.createElement('div');
    actions.className = 'modal-actions';

    const siteBtn = document.createElement('button');
    siteBtn.type = 'button';
    siteBtn.className = 'modal-btn primary';
    siteBtn.textContent = `Disable on ${hostname}`;
    siteBtn.addEventListener('click', () => {
      this.hide();
      this.callbacks.onDisableSite();
    });

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'modal-btn danger';
    allBtn.textContent = 'Disable on all sites';
    allBtn.addEventListener('click', () => {
      this.hide();
      this.callbacks.onDisableAll();
    });

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'modal-btn cancel';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => this.hide());

    actions.append(siteBtn, allBtn, cancelBtn);
    card.append(title, desc, actions);
    this.backdrop.appendChild(card);
    this.backdrop.classList.remove('hidden');
  }

  hide(): void {
    this.backdrop.classList.add('hidden');
    this.backdrop.innerHTML = '';
  }

  isOpen(): boolean {
    return !this.backdrop.classList.contains('hidden');
  }
}
