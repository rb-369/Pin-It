import { describe, it, expect } from 'vitest';
import { SettingsService, type SettingsAdapter } from '../src/shared/storage';
import type { PinItSettings } from '../src/shared/types';

function createMemorySettings(): SettingsAdapter {
  let state: PinItSettings = { globallyDisabled: false, disabledSites: [] };
  return {
    async get() {
      return structuredClone(state);
    },
    async set(next) {
      state = structuredClone(next);
    },
  };
}

describe('SettingsService', () => {
  it('disables and re-enables a single site without affecting others', async () => {
    const service = new SettingsService(createMemorySettings());
    expect(await service.isDisabledForUrl('https://example.com/a')).toBe(false);

    await service.disableForSite('https://www.example.com/post');
    expect(await service.isDisabledForUrl('https://example.com/other')).toBe(true);
    expect(await service.isDisabledForUrl('https://other.org/page')).toBe(false);

    await service.enableForSite('https://example.com/post');
    expect(await service.isDisabledForUrl('https://example.com/post')).toBe(false);
  });

  it('disables and re-enables globally', async () => {
    const service = new SettingsService(createMemorySettings());
    await service.disableAll();
    expect(await service.isDisabledForUrl('https://anything.com')).toBe(true);

    await service.enableAll();
    expect(await service.isDisabledForUrl('https://anything.com')).toBe(false);
  });
});
