import type { Pin } from '../../shared/types';
import { resolvePinTarget } from '../anchoring';

export interface BadgesCallbacks {
  onJump: (pin: Pin) => void;
}

interface TrackedBadge {
  pin: Pin;
  element: Element;
  badge: HTMLButtonElement;
}

export class InlineBadges {
  private readonly layer: HTMLDivElement;
  private tracked: TrackedBadge[] = [];
  private rafId: number | null = null;

  constructor(
    container: HTMLElement,
    private readonly callbacks: BadgesCallbacks,
  ) {
    this.layer = document.createElement('div');
    this.layer.className = 'badge-layer';
    container.appendChild(this.layer);
  }

  render(pins: Pin[]): void {
    this.layer.innerHTML = '';
    this.tracked = [];

    pins.forEach((pin, idx) => {
      const resolved = resolvePinTarget(pin);
      if (!resolved.element) return;

      const badge = document.createElement('button');
      badge.type = 'button';
      badge.className = 'inline-badge';
      badge.textContent = String(idx + 1);
      badge.title = pin.label;
      badge.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onJump(pin);
      });

      this.layer.appendChild(badge);
      this.tracked.push({ pin, element: resolved.element, badge });
    });

    this.schedulePositionUpdate();
  }

  schedulePositionUpdate(): void {
    if (this.rafId !== null) return;
    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = null;
      this.updatePositions();
    });
  }

  private updatePositions(): void {
    const vh = window.innerHeight;
    for (const item of this.tracked) {
      if (!item.element.isConnected) {
        item.badge.style.display = 'none';
        continue;
      }
      const rect = item.element.getBoundingClientRect();
      const outOfView = rect.bottom < -20 || rect.top > vh + 20 || rect.width === 0;
      if (outOfView) {
        item.badge.style.display = 'none';
        continue;
      }

      const left = Math.max(6, Math.round(rect.left - 24));
      const top = Math.max(6, Math.round(rect.top + 2));
      item.badge.style.display = 'inline-flex';
      item.badge.style.left = `${left}px`;
      item.badge.style.top = `${top}px`;
    }
  }

  flashHighlight(element: Element | null): void {
    if (!element) return;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    const pulse = document.createElement('div');
    pulse.className = 'jump-pulse';
    const padX = 6;
    const padY = 4;
    pulse.style.left = `${Math.max(0, Math.round(rect.left - padX))}px`;
    pulse.style.top = `${Math.max(0, Math.round(rect.top - padY))}px`;
    pulse.style.width = `${Math.min(window.innerWidth, Math.round(rect.width + padX * 2))}px`;
    pulse.style.height = `${Math.min(window.innerHeight, Math.round(rect.height + padY * 2))}px`;

    this.layer.appendChild(pulse);
    window.setTimeout(() => pulse.remove(), 1250);
  }
}
