import type { Pin, PinAnchor, PinKind } from '../shared/types';

const BLOCK_TAGS = new Set([
  'P',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'LI',
  'BLOCKQUOTE',
  'PRE',
  'CODE',
  'TD',
  'TH',
  'DT',
  'DD',
  'FIGCAPTION',
  'ARTICLE',
  'SECTION',
]);

const QUERY_BLOCK_SELECTOR =
  'h1, h2, h3, h4, h5, h6, p, li, blockquote, pre, figcaption, section, article, div';

const HOST_ID = 'pin-it-root';

export function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function truncate(text: string, maxLen: number): string {
  const clean = normalizeText(text);
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function isScrollableElement(el: HTMLElement, win: Window): boolean {
  if (el.id === HOST_ID) return false;
  if (el.scrollHeight <= el.clientHeight + 8) return false;
  try {
    const style = win.getComputedStyle(el);
    const overflowY = style.overflowY;
    return overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay';
  } catch {
    return false;
  }
}

export function getScrollContainerForElement(
  el: Element | null,
  doc: Document = document,
  win: Window = window,
): HTMLElement | null {
  let current: Element | null = el?.parentElement ?? null;
  while (current && current !== doc.body && current !== doc.documentElement) {
    if (current instanceof HTMLElement && isScrollableElement(current, win)) {
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

export function findPrimaryScrollContainer(
  doc: Document = document,
  win: Window = window,
): HTMLElement | null {
  const docScrollHeight = Math.max(
    doc.documentElement?.scrollHeight ?? 0,
    doc.body?.scrollHeight ?? 0,
  );
  // Standard document scrolling works — prefer window
  if (docScrollHeight > win.innerHeight + 24) {
    return null;
  }

  // SPA layout (Gemini, Claude, ChatGPT, Notion, etc.) — pick the largest visible scrollable container
  let best: HTMLElement | null = null;
  let bestArea = 0;
  const all = doc.querySelectorAll('main, section, div, infinite-scroller');
  for (let i = 0; i < all.length; i += 1) {
    const el = all[i];
    if (!(el instanceof HTMLElement)) continue;
    if (!isScrollableElement(el, win)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 200 || rect.height < 200) continue;
    const area = rect.width * rect.height;
    if (area > bestArea) {
      bestArea = area;
      best = el;
    }
  }
  return best;
}

export function getScrollMetrics(
  container: HTMLElement | null,
  doc: Document = document,
  win: Window = window,
): { scrollY: number; maxScrollY: number; viewportHeight: number } {
  if (container && container.isConnected) {
    const maxScrollY = Math.max(0, container.scrollHeight - container.clientHeight);
    return {
      scrollY: Math.max(0, Math.round(container.scrollTop)),
      maxScrollY,
      viewportHeight: container.clientHeight,
    };
  }
  const scrollHeight = Math.max(
    doc.documentElement?.scrollHeight ?? 0,
    doc.body?.scrollHeight ?? 0,
  );
  return {
    scrollY: Math.max(0, Math.round(win.scrollY)),
    maxScrollY: Math.max(0, scrollHeight - win.innerHeight),
    viewportHeight: win.innerHeight,
  };
}

export function getMaxScrollY(doc: Document = document, win: Window = window): number {
  return getScrollMetrics(null, doc, win).maxScrollY;
}

export function computeScrollRatio(
  scrollY: number,
  doc: Document = document,
  win: Window = window,
  container: HTMLElement | null = null,
): number {
  const { maxScrollY } = getScrollMetrics(container, doc, win);
  if (maxScrollY <= 0) return 0;
  return Math.min(1, Math.max(0, scrollY / maxScrollY));
}

function escapeCssId(id: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(id);
  }
  return id.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
}

export function buildCssSelector(el: Element | null, doc: Document = document): string | null {
  if (!el || el === doc.body || el === doc.documentElement) return null;

  const segments: string[] = [];
  let current: Element | null = el;
  let depth = 0;

  while (current && current !== doc.body && current !== doc.documentElement && depth < 14) {
    if (current.id) {
      const candidate = `#${escapeCssId(current.id)}`;
      try {
        if (doc.querySelectorAll(candidate).length === 1) {
          segments.unshift(candidate);
          return segments.join(' > ');
        }
      } catch {
        // Fallback to structural path
      }
    }

    const tag = current.tagName.toLowerCase();
    const parent: Element | null = current.parentElement;
    if (!parent) {
      segments.unshift(tag);
      break;
    }

    const sameTagSiblings = Array.from(parent.children).filter(
      (child) => child.tagName === current!.tagName,
    );
    const index = sameTagSiblings.indexOf(current) + 1;
    segments.unshift(sameTagSiblings.length > 1 ? `${tag}:nth-of-type(${index})` : tag);

    // Stop as soon as the partial path uniquely identifies the target element
    const partial = segments.join(' > ');
    try {
      if (doc.querySelectorAll(partial).length === 1) {
        return partial;
      }
    } catch {
      // Continue walking up
    }

    current = parent;
    depth += 1;
  }

  return segments.length ? segments.join(' > ') : null;
}

function findNearestBlockElement(node: Node | null): Element | null {
  let current: Node | null = node;
  while (current) {
    if (current.nodeType === 1) {
      const el = current as Element;
      if (el.id === HOST_ID) return null;
      if (BLOCK_TAGS.has(el.tagName)) return el;
    }
    current = current.parentNode;
  }
  return null;
}

function isInsidePinItHost(el: Element | null): boolean {
  let current: Element | null = el;
  while (current) {
    if (current.id === HOST_ID) return true;
    current = current.parentElement;
  }
  return false;
}

function findViewportTarget(doc: Document, win: Window): Element | null {
  const sampleXs = [
    Math.round(win.innerWidth * 0.5),
    Math.round(win.innerWidth * 0.35),
    Math.round(win.innerWidth * 0.65),
  ];
  const sampleYs = [
    Math.round(win.innerHeight * 0.28),
    Math.round(win.innerHeight * 0.2),
    Math.round(win.innerHeight * 0.4),
  ];

  if (typeof doc.elementFromPoint === 'function') {
    for (const y of sampleYs) {
      for (const x of sampleXs) {
        const hit = doc.elementFromPoint(x, y);
        if (!hit || isInsidePinItHost(hit) || hit === doc.body || hit === doc.documentElement) {
          continue;
        }
        return findNearestBlockElement(hit) ?? hit;
      }
    }
  }

  // Fallback for environments without layout hit-testing (e.g., jsdom)
  const candidates = Array.from(doc.querySelectorAll(QUERY_BLOCK_SELECTOR));
  for (const el of candidates) {
    if (isInsidePinItHost(el)) continue;
    if (normalizeText(el.textContent ?? '').length > 0) {
      return el;
    }
  }
  return null;
}

function findHeadingLabel(target: Element | null): string | null {
  if (!target) return null;
  if (/^H[1-6]$/.test(target.tagName)) {
    const text = normalizeText(target.textContent ?? '');
    if (text) return truncate(text, 64);
  }
  let prev: Element | null = target.previousElementSibling;
  let hops = 0;
  while (prev && hops < 4) {
    if (/^H[1-6]$/.test(prev.tagName)) {
      const text = normalizeText(prev.textContent ?? '');
      if (text) return truncate(text, 64);
    }
    prev = prev.previousElementSibling;
    hops += 1;
  }
  return null;
}

export interface CapturedPinTarget {
  kind: PinKind;
  label: string;
  anchor: PinAnchor;
}

export function captureCurrentPin(
  doc: Document = document,
  win: Window = window,
): CapturedPinTarget {
  // 1. Prefer selected text if user highlighted a passage
  const selection = win.getSelection?.();
  const selectedText = normalizeText(selection?.toString() ?? '');
  if (selection && selectedText.length >= 2) {
    const anchorNode = selection.anchorNode;
    const targetEl = findNearestBlockElement(anchorNode);
    const container =
      getScrollContainerForElement(targetEl, doc, win) ??
      findPrimaryScrollContainer(doc, win);
    const { scrollY } = getScrollMetrics(container, doc, win);
    const scrollRatio = computeScrollRatio(scrollY, doc, win, container);
    const blockContext = targetEl ? truncate(targetEl.textContent ?? '', 200) : undefined;
    return {
      kind: 'selection',
      label: truncate(selectedText, 64),
      anchor: {
        selector: buildCssSelector(targetEl, doc),
        textQuote: truncate(selectedText, 160),
        context: blockContext,
        scrollY,
        scrollRatio,
      },
    };
  }

  // 2. Otherwise capture element near top third of viewport
  const targetEl = findViewportTarget(doc, win);
  const container =
    getScrollContainerForElement(targetEl, doc, win) ??
    findPrimaryScrollContainer(doc, win);
  const { scrollY } = getScrollMetrics(container, doc, win);
  const scrollRatio = computeScrollRatio(scrollY, doc, win, container);
  const elText = normalizeText(targetEl?.textContent ?? '');
  const headingLabel = findHeadingLabel(targetEl);
  const label = headingLabel || truncate(elText, 64) || 'Pinned spot';

  return {
    kind: 'viewport',
    label,
    anchor: {
      selector: buildCssSelector(targetEl, doc),
      textQuote: truncate(elText, 160),
      scrollY,
      scrollRatio,
    },
  };
}

export interface ResolvedPinTarget {
  element: Element | null;
  scrollContainer: HTMLElement | null;
  scrollY: number;
  strategy: 'selector' | 'text' | 'ratio' | 'scrollY';
}

export function resolvePinTarget(
  pin: Pin,
  doc: Document = document,
  win: Window = window,
): ResolvedPinTarget {
  const quote = normalizeText(pin.anchor.textQuote);
  const quotePrefix = quote.slice(0, 40).toLowerCase();

  const resolveForElement = (el: Element, strategy: 'selector' | 'text'): ResolvedPinTarget => {
    const container = getScrollContainerForElement(el, doc, win);
    const { scrollY: currentY, maxScrollY, viewportHeight } = getScrollMetrics(container, doc, win);

    // For selection pins, scroll to the exact pinned text range instead of the parent block top
    let rect = el.getBoundingClientRect();
    if (pin.kind === 'selection' && pin.anchor.textQuote) {
      const range = findTextRangeInElement(el, pin.anchor.textQuote, doc);
      if (range) {
        const rangeRect = range.getBoundingClientRect();
        if (rangeRect.width > 0 || rangeRect.height > 0) {
          rect = rangeRect;
        }
      }
    }

    let offsetInView = rect.top;
    if (container && container.isConnected) {
      offsetInView = rect.top - container.getBoundingClientRect().top;
    }
    const rawTop = currentY + offsetInView - Math.round(viewportHeight * 0.28);
    return {
      element: el,
      scrollContainer: container,
      scrollY: Math.min(maxScrollY, Math.max(0, Math.round(rawTop))),
      strategy,
    };
  };

  const contextPrefix = normalizeText(pin.anchor.context ?? '').slice(0, 48).toLowerCase();

  // Strategy 1: CSS selector + text/context validation (only if selector is unique or matches context)
  if (pin.anchor.selector) {
    try {
      const matches = Array.from(doc.querySelectorAll(pin.anchor.selector)).filter(
        (el) => !isInsidePinItHost(el),
      );
      let bestMatch: Element | null = null;
      let bestDist = Infinity;

      for (const candidate of matches) {
        const candidateText = normalizeText(candidate.textContent ?? '').toLowerCase();
        if (quotePrefix && !candidateText.includes(quotePrefix)) continue;
        if (contextPrefix && matches.length > 1 && !candidateText.includes(contextPrefix)) continue;
        const resolved = resolveForElement(candidate, 'selector');
        const dist = Math.abs(resolved.scrollY - pin.anchor.scrollY);
        if (dist < bestDist) {
          bestDist = dist;
          bestMatch = candidate;
        }
      }

      if (bestMatch) {
        return resolveForElement(bestMatch, 'selector');
      }
    } catch {
      // Invalid selector; proceed to fallback
    }
  }

  // Strategy 2: Text quote search across block elements (prefer context match, deepest element, then closest to saved scrollY)
  if (quotePrefix.length >= 4) {
    const elements = Array.from(doc.querySelectorAll(QUERY_BLOCK_SELECTOR));
    let bestEl: Element | null = null;
    let bestScore = -1;
    let bestDist = Infinity;
    let bestLen = Infinity;

    for (const el of elements) {
      if (isInsidePinItHost(el)) continue;
      const text = normalizeText(el.textContent ?? '');
      if (!text) continue;
      const lower = text.toLowerCase();

      const hasExact = Boolean(quote && lower.includes(quote.toLowerCase()));
      const hasPrefix = hasExact || lower.includes(quotePrefix);
      if (!hasPrefix) continue;

      const hasContext = Boolean(contextPrefix && lower.includes(contextPrefix));
      const score = (hasContext ? 4 : 0) + (hasExact ? 2 : 1);
      const resolved = resolveForElement(el, 'text');
      const dist = Math.abs(resolved.scrollY - pin.anchor.scrollY);

      const isBetter =
        score > bestScore ||
        (score === bestScore && dist + 40 < bestDist) ||
        (score === bestScore && Math.abs(dist - bestDist) <= 40 && text.length < bestLen);

      if (isBetter) {
        bestEl = el;
        bestScore = score;
        bestDist = dist;
        bestLen = text.length;
      }
    }

    if (bestEl) {
      return resolveForElement(bestEl, 'text');
    }
  }

  // Strategy 3: Scroll ratio fallback (against primary scroll container if SPA)
  const fallbackContainer = findPrimaryScrollContainer(doc, win);
  const { maxScrollY } = getScrollMetrics(fallbackContainer, doc, win);
  if (maxScrollY > 0 && Number.isFinite(pin.anchor.scrollRatio)) {
    const clampedRatio = Math.min(1, Math.max(0, pin.anchor.scrollRatio));
    return {
      element: null,
      scrollContainer: fallbackContainer,
      scrollY: Math.round(clampedRatio * maxScrollY),
      strategy: 'ratio',
    };
  }

  // Strategy 4: Raw scrollY clamp
  return {
    element: null,
    scrollContainer: fallbackContainer,
    scrollY: Math.min(maxScrollY, Math.max(0, Math.round(pin.anchor.scrollY))),
    strategy: 'scrollY',
  };
}

/**
 * Find a DOM Range for the exact pinned word/phrase inside an element.
 * Handles matches spanning multiple inline text nodes cleanly.
 */
export function findTextRangeInElement(
  root: Element,
  rawQuote: string,
  doc: Document = document,
): Range | null {
  const quote = normalizeText(rawQuote).replace(/…$/, '').trim();
  if (!quote || quote.length < 2) return null;

  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Array<{ node: Text; start: number; end: number }> = [];
  let combined = '';
  let current = walker.nextNode();
  while (current) {
    const textNode = current as Text;
    const text = textNode.nodeValue ?? '';
    if (text.length > 0) {
      const start = combined.length;
      combined += text;
      nodes.push({ node: textNode, start, end: combined.length });
    }
    current = walker.nextNode();
  }

  if (!combined) return null;

  const lowerCombined = combined.toLowerCase();
  const candidates = [quote.toLowerCase(), quote.slice(0, 40).toLowerCase()];
  let matchIdx = -1;
  let matchLen = 0;

  for (const needle of candidates) {
    if (needle.length < 2) continue;
    const idx = lowerCombined.indexOf(needle);
    if (idx !== -1) {
      matchIdx = idx;
      matchLen = needle.length;
      break;
    }
  }

  // Fallback: whitespace-flexible regex for multi-line / collapsed text
  if (matchIdx === -1) {
    const escaped = quote
      .slice(0, 60)
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\s+/g, '\\s+');
    try {
      const match = new RegExp(escaped, 'i').exec(combined);
      if (match) {
        matchIdx = match.index;
        matchLen = match[0].length;
      }
    } catch {
      return null;
    }
  }

  if (matchIdx === -1 || matchLen <= 0) return null;
  const matchEnd = matchIdx + matchLen;

  let startNode: Text | null = null;
  let startOffset = 0;
  let endNode: Text | null = null;
  let endOffset = 0;

  for (const entry of nodes) {
    if (!startNode && matchIdx >= entry.start && matchIdx < entry.end) {
      startNode = entry.node;
      startOffset = matchIdx - entry.start;
    }
    if (matchEnd > entry.start && matchEnd <= entry.end) {
      endNode = entry.node;
      endOffset = matchEnd - entry.start;
      break;
    }
  }

  if (!startNode || !endNode) return null;

  try {
    const range = doc.createRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);
    return range;
  } catch {
    return null;
  }
}
