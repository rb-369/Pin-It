import type { Pin } from '../../shared/types';
import { findTextRangeInElement, resolvePinTarget } from '../anchoring';

export interface BadgesCallbacks {
  onJump: (pin: Pin) => void;
}

interface TrackedBadge {
  pin: Pin;
  element: Element;
  scrollContainer: HTMLElement | null;
  badge: HTMLButtonElement;
}

interface ActivePulse {
  element: Element;
  textQuote?: string;
  timer: number;
}

export class InlineBadges {
  private readonly layer: HTMLDivElement;
  private readonly underlineLayer: HTMLDivElement;
  private readonly pulseLayer: HTMLDivElement;
  private tracked: TrackedBadge[] = [];
  private activePulse: ActivePulse | null = null;
  private rafId: number | null = null;

  constructor(
    container: HTMLElement,
    private readonly callbacks: BadgesCallbacks,
  ) {
    this.layer = document.createElement('div');
    this.layer.className = 'badge-layer';
    this.underlineLayer = document.createElement('div');
    this.underlineLayer.className = 'badge-layer';
    this.pulseLayer = document.createElement('div');
    this.pulseLayer.className = 'pulse-layer';
    container.appendChild(this.underlineLayer);
    container.appendChild(this.pulseLayer);
    container.appendChild(this.layer);
  }

  render(pins: Pin[]): void {
    this.layer.innerHTML = '';
    this.underlineLayer.innerHTML = '';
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
      this.tracked.push({
        pin,
        element: resolved.element,
        scrollContainer: resolved.scrollContainer,
        badge,
      });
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

  private getSelectionRange(item: TrackedBadge): Range | null {
    if (item.pin.kind === 'selection' && item.pin.anchor.textQuote) {
      return findTextRangeInElement(item.element, item.pin.anchor.textQuote);
    }
    return null;
  }

  private updatePositions(): void {
    const vh = window.innerHeight;
    this.underlineLayer.innerHTML = '';

    for (const item of this.tracked) {
      if (!item.element.isConnected) {
        item.badge.style.display = 'none';
        continue;
      }

      const blockRect = item.element.getBoundingClientRect();
      const selRange = this.getSelectionRange(item);
      const selRect = selRange ? selRange.getBoundingClientRect() : null;
      const lineRect =
        selRect && (selRect.width > 0 || selRect.height > 0) ? selRect : blockRect;

      const containerRect =
        item.scrollContainer && item.scrollContainer.isConnected
          ? item.scrollContainer.getBoundingClientRect()
          : null;

      const minTop = containerRect ? containerRect.top - 12 : -20;
      const maxTop = containerRect ? containerRect.bottom + 12 : vh + 20;
      const outOfView = lineRect.bottom < minTop || lineRect.top > maxTop || lineRect.width === 0;
      if (outOfView) {
        item.badge.style.display = 'none';
        continue;
      }

      // Place badge in the LEFT MARGIN of the actual text block (never inside the sidebar or covering text),
      // aligned vertically to the pinned word's line!
      let anchorBlockRect = blockRect;
      if (selRange) {
        const startEl =
          selRange.startContainer.nodeType === 1
            ? (selRange.startContainer as Element)
            : selRange.startContainer.parentElement;
        const innerBlock = startEl?.closest('p, li, h1, h2, h3, h4, h5, h6, blockquote, pre');
        if (innerBlock) {
          const innerRect = innerBlock.getBoundingClientRect();
          if (innerRect.width > 0) anchorBlockRect = innerRect;
        }
      }

      const gutterX = anchorBlockRect.left - 28;
      const minLeft = containerRect ? Math.max(6, Math.round(containerRect.left + 4)) : 6;
      const left = Math.max(minLeft, Math.round(gutterX));
      const top = Math.max(
        containerRect ? Math.round(containerRect.top + 4) : 6,
        Math.round(lineRect.top + (lineRect.height - 18) / 2),
      );
      item.badge.style.display = 'inline-flex';
      item.badge.style.left = `${left}px`;
      item.badge.style.top = `${top}px`;

      // Draw a subtle persistent amber underline under the exact pinned word/phrase
      if (selRange) {
        const rects = Array.from(selRange.getClientRects()).filter(
          (r) => r.width > 0 && r.height > 0 && r.bottom >= minTop && r.top <= maxTop,
        );
        for (const r of rects) {
          const bar = document.createElement('div');
          bar.className = 'pin-underline';
          bar.style.left = `${Math.max(0, Math.round(r.left))}px`;
          bar.style.top = `${Math.round(r.bottom - 1)}px`;
          bar.style.width = `${Math.round(r.width)}px`;
          this.underlineLayer.appendChild(bar);
        }
      }
    }

    this.renderPulseBoxes();
  }

  flashHighlight(element: Element | null, textQuote?: string): void {
    this.clearPulse();
    if (!element || !element.isConnected) return;

    const timer = window.setTimeout(() => this.clearPulse(), 1850);
    this.activePulse = { element, textQuote, timer };

    // Restart fade animation cleanly on the wrapper while boxes track live scroll position
    this.pulseLayer.classList.remove('fading');
    void this.pulseLayer.offsetWidth;
    this.pulseLayer.classList.add('fading');

    this.renderPulseBoxes();
  }

  private clearPulse(): void {
    if (this.activePulse) {
      window.clearTimeout(this.activePulse.timer);
      this.activePulse = null;
    }
    this.pulseLayer.classList.remove('fading');
    this.pulseLayer.innerHTML = '';
  }

  private renderPulseBoxes(): void {
    this.pulseLayer.innerHTML = '';
    if (!this.activePulse) return;

    const { element, textQuote } = this.activePulse;
    if (!element.isConnected) {
      this.clearPulse();
      return;
    }

    // Prefer highlighting the exact pinned word/phrase when available
    if (textQuote && textQuote.trim().length >= 2) {
      const range = findTextRangeInElement(element, textQuote);
      if (range) {
        const rects = Array.from(range.getClientRects()).filter(
          (r) => r.width > 0 && r.height > 0,
        );
        if (rects.length > 0) {
          for (const r of rects) {
            this.appendPulseBox(r.left - 3, r.top - 2, r.width + 6, r.height + 4);
          }
          return;
        }
      }
    }

    // Fallback: highlight the anchored block element
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
    this.appendPulseBox(rect.left - 6, rect.top - 4, rect.width + 12, rect.height + 8);
  }

  private appendPulseBox(left: number, top: number, width: number, height: number): void {
    const pulse = document.createElement('div');
    pulse.className = 'jump-pulse';
    pulse.style.left = `${Math.max(0, Math.round(left))}px`;
    pulse.style.top = `${Math.max(0, Math.round(top))}px`;
    pulse.style.width = `${Math.min(window.innerWidth, Math.round(width))}px`;
    pulse.style.height = `${Math.min(window.innerHeight, Math.round(height))}px`;
    this.pulseLayer.appendChild(pulse);
  }
}
