import type { Pin } from '../../shared/types';
import { resolvePinTarget } from '../anchoring';

export interface TicksCallbacks {
  onJump: (pin: Pin) => void;
}

export class ScrollbarTicks {
  private readonly rail: HTMLDivElement;
  private tooltip: HTMLDivElement | null = null;

  constructor(
    container: HTMLElement,
    private readonly callbacks: TicksCallbacks,
  ) {
    this.rail = document.createElement('div');
    this.rail.className = 'tick-rail';
    container.appendChild(this.rail);
  }

  render(pins: Pin[]): void {
    this.rail.innerHTML = '';
    this.hideTooltip();

    if (pins.length === 0) return;

    const scrollHeight = Math.max(
      document.documentElement.scrollHeight,
      document.body?.scrollHeight ?? 0,
    );
    const maxY = Math.max(0, scrollHeight - window.innerHeight);

    pins.forEach((pin, idx) => {
      let ratio = pin.anchor.scrollRatio;
      if (maxY > 0) {
        const resolved = resolvePinTarget(pin);
        ratio = resolved.scrollY / maxY;
      } else {
        ratio = 0.08 + Math.min(0.84, idx * 0.12);
      }

      const clamped = Math.min(0.985, Math.max(0.015, Number.isFinite(ratio) ? ratio : 0.1));
      const tick = document.createElement('button');
      tick.type = 'button';
      tick.className = 'tick-mark';
      tick.style.top = `${clamped * 100}%`;
      tick.setAttribute('aria-label', `Jump to pin ${idx + 1}: ${pin.label}`);

      tick.addEventListener('mouseenter', () => {
        this.showTooltip(`${idx + 1}. ${pin.label}`, clamped * 100);
      });
      tick.addEventListener('mouseleave', () => this.hideTooltip());
      tick.addEventListener('focus', () => {
        this.showTooltip(`${idx + 1}. ${pin.label}`, clamped * 100);
      });
      tick.addEventListener('blur', () => this.hideTooltip());
      tick.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onJump(pin);
      });

      this.rail.appendChild(tick);
    });
  }

  private showTooltip(text: string, topPct: number): void {
    this.hideTooltip();
    const el = document.createElement('div');
    el.className = 'tick-tooltip';
    el.textContent = text;
    el.style.top = `clamp(24px, ${topPct}%, calc(100vh - 24px))`;
    this.rail.appendChild(el);
    this.tooltip = el;
  }

  private hideTooltip(): void {
    if (this.tooltip) {
      this.tooltip.remove();
      this.tooltip = null;
    }
  }
}
