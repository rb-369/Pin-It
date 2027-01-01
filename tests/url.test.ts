import { describe, it, expect } from 'vitest';
import { normalizeUrl, getHostname } from '../src/shared/url';

describe('normalizeUrl', () => {
  it('strips standard hash fragments', () => {
    expect(normalizeUrl('https://example.com/article#section-2')).toBe(
      'https://example.com/article',
    );
  });

  it('preserves SPA hash routes', () => {
    expect(normalizeUrl('https://app.example.com/#/docs/intro')).toBe(
      'https://app.example.com/#/docs/intro',
    );
    expect(normalizeUrl('https://app.example.com/#!/posts/42')).toBe(
      'https://app.example.com/#!/posts/42',
    );
  });

  it('strips tracking query params and sorts meaningful ones', () => {
    const a = normalizeUrl(
      'https://example.com/post?b=2&utm_source=twitter&fbclid=xyz&a=1',
    );
    const b = normalizeUrl('https://example.com/post?a=1&b=2&ref=hn');
    expect(a).toBe('https://example.com/post?a=1&b=2');
    expect(b).toBe('https://example.com/post?a=1&b=2');
  });

  it('strips trailing slash on non-root paths', () => {
    expect(normalizeUrl('https://example.com/blog/post/')).toBe(
      'https://example.com/blog/post',
    );
    expect(normalizeUrl('https://example.com/')).toBe('https://example.com/');
  });
});

describe('getHostname', () => {
  it('removes leading www.', () => {
    expect(getHostname('https://www.example.com/path')).toBe('example.com');
  });
});
