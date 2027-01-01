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

export function getMaxScrollY(doc: Document = document, win: Window = window): number {
  const scrollHeight = Math.max(
    doc.documentElement?.scrollHeight ?? 0,
    doc.body?.scrollHeight ?? 0,
  );
  return Math.max(0, scrollHeight - win.innerHeight);
}

export function computeScrollRatio(
  scrollY: number,
  doc: Document = document,
  win: Window = window,
): number {
  const maxY = getMaxScrollY(doc, win);
  if (maxY <= 0) return 0;
  return Math.min(1, Math.max(0, scrollY / maxY));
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

  while (current && current !== doc.body && current !== doc.documentElement && depth < 6) {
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
  const scrollY = Math.max(0, Math.round(win.scrollY));
  const scrollRatio = computeScrollRatio(scrollY, doc, win);

  // 1. Prefer selected text if user highlighted a passage
  const selection = win.getSelection?.();
  const selectedText = normalizeText(selection?.toString() ?? '');
  if (selection && selectedText.length >= 2) {
    const anchorNode = selection.anchorNode;
    const targetEl = findNearestBlockElement(anchorNode);
    return {
      kind: 'selection',
      label: truncate(selectedText, 64),
      anchor: {
        selector: buildCssSelector(targetEl, doc),
        textQuote: truncate(selectedText, 160),
        scrollY,
        scrollRatio,
      },
    };
  }

  // 2. Otherwise capture element near top third of viewport
  const targetEl = findViewportTarget(doc, win);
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
  scrollY: number;
  strategy: 'selector' | 'text' | 'ratio' | 'scrollY';
}

export function resolvePinTarget(
  pin: Pin,
  doc: Document = document,
  win: Window = window,
): ResolvedPinTarget {
  const maxY = getMaxScrollY(doc, win);
  const quote = normalizeText(pin.anchor.textQuote);
  const quotePrefix = quote.slice(0, 40).toLowerCase();

  const getElementTop = (el: Element): number => {
    const rect = el.getBoundingClientRect();
    const rawTop = rect.top + win.scrollY - Math.round(win.innerHeight * 0.2);
    return Math.min(maxY, Math.max(0, Math.round(rawTop)));
  };

  // Strategy 1: CSS selector + text validation
  if (pin.anchor.selector) {
    try {
      const candidate = doc.querySelector(pin.anchor.selector);
      if (candidate && !isInsidePinItHost(candidate)) {
        const candidateText = normalizeText(candidate.textContent ?? '').toLowerCase();
        if (!quotePrefix || candidateText.includes(quotePrefix)) {
          return {
            element: candidate,
            scrollY: getElementTop(candidate),
            strategy: 'selector',
          };
        }
      }
    } catch {
      // Invalid selector; proceed to fallback
    }
  }

  // Strategy 2: Text quote search across block elements
  if (quotePrefix.length >= 4) {
    const elements = Array.from(doc.querySelectorAll(QUERY_BLOCK_SELECTOR));
    let prefixMatch: Element | null = null;
    for (const el of elements) {
      if (isInsidePinItHost(el)) continue;
      // Avoid matching huge wrapper containers if a child element matches
      const text = normalizeText(el.textContent ?? '');
      if (!text) continue;
      const lower = text.toLowerCase();
      if (quote && lower.includes(quote.toLowerCase())) {
        if (el.children.length === 0 || text.length <= quote.length * 3) {
          return {
            element: el,
            scrollY: getElementTop(el),
            strategy: 'text',
          };
        }
        prefixMatch = prefixMatch ?? el;
      } else if (!prefixMatch && lower.includes(quotePrefix)) {
        prefixMatch = el;
      }
    }
    if (prefixMatch) {
      return {
        element: prefixMatch,
        scrollY: getElementTop(prefixMatch),
        strategy: 'text',
      };
    }
  }

  // Strategy 3: Scroll ratio fallback
  if (maxY > 0 && Number.isFinite(pin.anchor.scrollRatio)) {
    const clampedRatio = Math.min(1, Math.max(0, pin.anchor.scrollRatio));
    return {
      element: null,
      scrollY: Math.round(clampedRatio * maxY),
      strategy: 'ratio',
    };
  }

  // Strategy 4: Raw scrollY clamp
  return {
    element: null,
    scrollY: Math.min(maxY, Math.max(0, Math.round(pin.anchor.scrollY))),
    strategy: 'scrollY',
  };
}
