import { describe, it, expect } from 'vitest';
import { PinStorageService } from '../src/shared/storage';
import type { PinItStorageMap, StorageAdapter } from '../src/shared/types';

function createMemoryAdapter(): StorageAdapter {
  let store: PinItStorageMap = {};
  return {
    async getAll() {
      return structuredClone(store);
    },
    async setAll(data) {
      store = structuredClone(data);
    },
  };
}

describe('PinStorageService', () => {
  it('adds, retrieves, renames, deletes, and clears pins per normalized URL', async () => {
    const service = new PinStorageService(createMemoryAdapter());
    const urlA = 'https://example.com/guide/?utm_source=news#intro';
    const urlB = 'https://example.com/guide';

    const pin1 = await service.addPin({
      rawUrl: urlA,
      title: 'Long Guide',
      label: 'Key takeaway',
      kind: 'selection',
      anchor: { selector: 'p:nth-of-type(2)', textQuote: 'Key takeaway', scrollY: 400, scrollRatio: 0.2 },
    });

    const loaded = await service.getPagePins(urlB);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe(pin1.id);

    const renamed = await service.renamePin(urlB, pin1.id, 'Important note');
    expect(renamed?.label).toBe('Important note');

    const pin2 = await service.addPin({
      rawUrl: urlB,
      title: 'Long Guide',
      label: 'Bottom summary',
      kind: 'viewport',
      anchor: { selector: 'h2', textQuote: 'Bottom summary', scrollY: 1800, scrollRatio: 0.9 },
    });

    expect(await service.getPagePins(urlA)).toHaveLength(2);
    expect(await service.deletePin(urlA, pin1.id)).toBe(true);
    expect((await service.getPagePins(urlB)).map((p) => p.id)).toEqual([pin2.id]);

    expect(await service.clearPage(urlA)).toBe(true);
    expect(await service.getPagePins(urlB)).toHaveLength(0);
    expect(await service.listPages()).toHaveLength(0);
  });

  it('lists pages sorted by most recently updated', async () => {
    const service = new PinStorageService(createMemoryAdapter());
    await service.addPin({
      rawUrl: 'https://a.com/one',
      title: 'Page A',
      label: 'Pin A',
      kind: 'viewport',
      anchor: { selector: null, textQuote: 'Pin A', scrollY: 100, scrollRatio: 0.1 },
    });
    await new Promise((r) => setTimeout(r, 5));
    await service.addPin({
      rawUrl: 'https://b.com/two',
      title: 'Page B',
      label: 'Pin B',
      kind: 'viewport',
      anchor: { selector: null, textQuote: 'Pin B', scrollY: 200, scrollRatio: 0.2 },
    });

    const pages = await service.listPages();
    expect(pages.map((p) => p.title)).toEqual(['Page B', 'Page A']);
  });
});
