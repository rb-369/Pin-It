import type { ReturnEntry } from '../shared/types';

export class ReturnStack {
  private readonly entries: ReturnEntry[] = [];

  constructor(
    private readonly maxDepth = 20,
    private readonly duplicateThresholdPx = 80,
  ) {}

  push(scrollY: number, label?: string): boolean {
    const safeY = Math.max(0, Math.round(scrollY));
    const top = this.entries[this.entries.length - 1];
    if (top && Math.abs(top.scrollY - safeY) < this.duplicateThresholdPx) {
      return false;
    }

    this.entries.push({
      scrollY: safeY,
      label,
      timestamp: Date.now(),
    });

    if (this.entries.length > this.maxDepth) {
      this.entries.shift();
    }
    return true;
  }

  pop(): ReturnEntry | null {
    return this.entries.pop() ?? null;
  }

  peek(): ReturnEntry | null {
    return this.entries[this.entries.length - 1] ?? null;
  }

  get size(): number {
    return this.entries.length;
  }

  clear(): void {
    this.entries.length = 0;
  }
}
