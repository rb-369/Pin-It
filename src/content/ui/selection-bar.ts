export interface SelectionBarCallbacks {
  onPin: () => void;
  onUnpin: (pinId: string) => void;
  onCopy: (text: string) => Promise<void> | void;
  onRequestDisable: () => void;
}

export class SelectionBar {
  private readonly el: HTMLDivElement;
  private visible = false;
  private currentText = '';
  private matchedPinId: string | null = null;
  private copiedTimer: number | null = null;

  constructor(
    container: HTMLElement,
    private readonly callbacks: SelectionBarCallbacks,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'selection-bar hidden';
    // Prevent clicks on the bar from collapsing the user's text selection before handlers run
    this.el.addEventListener('mousedown', (e) => e.preventDefault());
    container.appendChild(this.el);
  }

  show(rect: DOMRect, text: string, matchedPinId: string | null): void {
    this.currentText = text;
    this.matchedPinId = matchedPinId;
    this.visible = true;
    this.renderButtons(false);

    this.el.classList.remove('hidden');

    // Measure after making visible to clamp cleanly within viewport
    const barWidth = this.el.offsetWidth || 210;
    const barHeight = this.el.offsetHeight || 34;
    const margin = 8;

    let top = rect.top - barHeight - margin;
    if (top < margin) {
      top = Math.min(window.innerHeight - barHeight - margin, rect.bottom + margin);
    }

    const centerX = rect.left + rect.width / 2;
    const left = Math.min(
      window.innerWidth - barWidth - margin,
      Math.max(margin, Math.round(centerX - barWidth / 2)),
    );

    this.el.style.left = `${left}px`;
    this.el.style.top = `${Math.round(top)}px`;
  }

  hide(): void {
    if (!this.visible) return;
    this.visible = false;
    this.matchedPinId = null;
    this.currentText = '';
    if (this.copiedTimer !== null) {
      window.clearTimeout(this.copiedTimer);
      this.copiedTimer = null;
    }
    this.el.classList.add('hidden');
  }

  isVisible(): boolean {
    return this.visible;
  }

  private renderButtons(copied: boolean): void {
    this.el.innerHTML = '';

    // Pin / Unpin button
    const pinBtn = document.createElement('button');
    pinBtn.type = 'button';
    pinBtn.className = this.matchedPinId ? 'sel-btn unpin' : 'sel-btn primary';
    pinBtn.textContent = this.matchedPinId ? 'Unpin' : 'Pin';
    pinBtn.title = this.matchedPinId
      ? 'Remove pin for this passage'
      : 'Pin selected text (Alt+P)';
    pinBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.matchedPinId) {
        const id = this.matchedPinId;
        this.callbacks.onUnpin(id);
      } else {
        this.callbacks.onPin();
      }
      this.hide();
    });
    this.el.appendChild(pinBtn);

    const div1 = document.createElement('div');
    div1.className = 'sel-divider';
    this.el.appendChild(div1);

    // Copy button
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'sel-btn';
    copyBtn.textContent = copied ? 'Copied' : 'Copy';
    copyBtn.title = 'Copy selected text';
    copyBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      await this.callbacks.onCopy(this.currentText);
      this.renderButtons(true);
      if (this.copiedTimer !== null) window.clearTimeout(this.copiedTimer);
      this.copiedTimer = window.setTimeout(() => {
        this.copiedTimer = null;
        this.hide();
      }, 650);
    });
    this.el.appendChild(copyBtn);

    const div2 = document.createElement('div');
    div2.className = 'sel-divider';
    this.el.appendChild(div2);

    // Disable button
    const disableBtn = document.createElement('button');
    disableBtn.type = 'button';
    disableBtn.className = 'sel-btn muted';
    disableBtn.textContent = 'Disable';
    disableBtn.title = 'Disable Pin It on this site or everywhere';
    disableBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hide();
      this.callbacks.onRequestDisable();
    });
    this.el.appendChild(disableBtn);
  }
}
