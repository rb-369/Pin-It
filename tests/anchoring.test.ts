import { describe, it, expect } from 'vitest';
import {
  buildCssSelector,
  findTextRangeInElement,
  resolvePinTarget,
  truncate,
} from '../src/content/anchoring';
import type { Pin } from '../src/shared/types';

function makePin(partial: Partial<Pin['anchor']>): Pin {
  return {
    id: 'test-pin',
    label: 'Test',
    kind: 'viewport',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    anchor: {
      selector: null,
      textQuote: '',
      scrollY: 300,
      scrollRatio: 0.5,
      ...partial,
    },
  };
}

describe('anchoring helpers', () => {
  it('truncates long snippets cleanly', () => {
    expect(truncate('  hello    world  ', 20)).toBe('hello world');
    expect(truncate('abcdefghij', 6)).toBe('abcde…');
  });

  it('prefers unique id selectors', () => {
    document.body.innerHTML = `<article><p id="intro">Hello world</p></article>`;
    const el = document.getElementById('intro');
    expect(buildCssSelector(el, document)).toBe('#intro');
  });

  it('resolves via selector when text matches', () => {
    document.body.innerHTML = `<main><p id="target">Deep dive into caching strategies</p></main>`;
    const resolved = resolvePinTarget(
      makePin({ selector: '#target', textQuote: 'Deep dive into caching' }),
      document,
      window,
    );
    expect(resolved.strategy).toBe('selector');
    expect(resolved.element?.id).toBe('target');
  });

  it('falls back to text search when selector is stale', () => {
    document.body.innerHTML = `<main><p>Intro paragraph</p><p id="moved">Unique conclusion sentence about pin anchoring</p></main>`;
    const resolved = resolvePinTarget(
      makePin({ selector: '#missing-id', textQuote: 'Unique conclusion sentence about pin anchoring' }),
      document,
      window,
    );
    expect(resolved.strategy).toBe('text');
    expect(resolved.element?.id).toBe('moved');
  });

  it('falls back to ratio or scrollY when neither selector nor text matches', () => {
    document.body.innerHTML = `<main><p>Completely different page text</p></main>`;
    const resolved = resolvePinTarget(
      makePin({ selector: '#nope', textQuote: 'not present anywhere here', scrollY: 420, scrollRatio: 0.4 }),
      document,
      window,
    );
    expect(['ratio', 'scrollY']).toContain(resolved.strategy);
  });

  it('finds exact word range across inline child elements', () => {
    document.body.innerHTML = `<p id="p">Read this <strong>exact pinned</strong> phrase carefully.</p>`;
    const root = document.getElementById('p')!;
    const range = findTextRangeInElement(root, 'exact pinned', document);
    expect(range).not.toBeNull();
    expect(range?.toString()).toBe('exact pinned');
  });
});
