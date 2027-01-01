import {
  STORAGE_KEY,
  PENDING_JUMP_KEY,
  SETTINGS_KEY,
  type PageRecord,
  type PendingJump,
  type Pin,
  type PinAnchor,
  type PinItSettings,
  type PinItStorageMap,
  type PinKind,
  type StorageAdapter,
} from './types';
import { getHostname, normalizeUrl } from './url';

export function createChromeStorageAdapter(): StorageAdapter {
  return {
    async getAll(): Promise<PinItStorageMap> {
      const result = await chrome.storage.local.get(STORAGE_KEY);
      const data = result[STORAGE_KEY];
      if (!data || typeof data !== 'object') return {};
      return data as PinItStorageMap;
    },
    async setAll(data: PinItStorageMap): Promise<void> {
      await chrome.storage.local.set({ [STORAGE_KEY]: data });
    },
  };
}

export function generatePinId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `pin_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export interface CreatePinInput {
  rawUrl: string;
  title: string;
  label: string;
  kind: PinKind;
  anchor: PinAnchor;
}

export class PinStorageService {
  constructor(private readonly adapter: StorageAdapter = createChromeStorageAdapter()) {}

  async getPagePins(rawUrl: string): Promise<Pin[]> {
    const key = normalizeUrl(rawUrl);
    const all = await this.adapter.getAll();
    return all[key]?.pins ?? [];
  }

  async listPages(): Promise<PageRecord[]> {
    const all = await this.adapter.getAll();
    return Object.values(all)
      .filter((page) => page.pins.length > 0)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async addPin(input: CreatePinInput): Promise<Pin> {
    const key = normalizeUrl(input.rawUrl);
    const now = Date.now();
    const all = await this.adapter.getAll();
    const existing = all[key];

    const pin: Pin = {
      id: generatePinId(),
      label: input.label.trim() || 'Pinned spot',
      kind: input.kind,
      anchor: input.anchor,
      createdAt: now,
      updatedAt: now,
    };

    all[key] = {
      url: key,
      rawUrl: input.rawUrl,
      title: input.title.trim() || existing?.title || key,
      pins: [...(existing?.pins ?? []), pin],
      updatedAt: now,
    };

    await this.adapter.setAll(all);
    return pin;
  }

  async renamePin(rawUrl: string, pinId: string, newLabel: string): Promise<Pin | null> {
    const key = normalizeUrl(rawUrl);
    const all = await this.adapter.getAll();
    const page = all[key];
    if (!page) return null;

    const trimmed = newLabel.trim();
    if (!trimmed) return null;

    const pin = page.pins.find((p) => p.id === pinId);
    if (!pin) return null;

    const now = Date.now();
    pin.label = trimmed;
    pin.updatedAt = now;
    page.updatedAt = now;

    await this.adapter.setAll(all);
    return pin;
  }

  async deletePin(rawUrl: string, pinId: string): Promise<boolean> {
    const key = normalizeUrl(rawUrl);
    const all = await this.adapter.getAll();
    const page = all[key];
    if (!page) return false;

    const nextPins = page.pins.filter((p) => p.id !== pinId);
    if (nextPins.length === page.pins.length) return false;

    if (nextPins.length === 0) {
      delete all[key];
    } else {
      page.pins = nextPins;
      page.updatedAt = Date.now();
    }

    await this.adapter.setAll(all);
    return true;
  }

  async clearPage(rawUrl: string): Promise<boolean> {
    const key = normalizeUrl(rawUrl);
    const all = await this.adapter.getAll();
    if (!all[key]) return false;

    delete all[key];
    await this.adapter.setAll(all);
    return true;
  }
}

export async function setPendingJump(rawUrl: string, pinId: string): Promise<void> {
  const payload: PendingJump = {
    url: normalizeUrl(rawUrl),
    pinId,
    timestamp: Date.now(),
  };
  await chrome.storage.local.set({ [PENDING_JUMP_KEY]: payload });
}

export async function consumePendingJump(rawUrl: string): Promise<string | null> {
  const result = await chrome.storage.local.get(PENDING_JUMP_KEY);
  const pending = result[PENDING_JUMP_KEY] as PendingJump | undefined;
  if (!pending) return null;

  const isFresh = Date.now() - pending.timestamp < 30_000;
  if (!isFresh || pending.url !== normalizeUrl(rawUrl)) {
    return null;
  }

  await chrome.storage.local.remove(PENDING_JUMP_KEY);
  return pending.pinId;
}

export interface SettingsAdapter {
  get(): Promise<PinItSettings>;
  set(settings: PinItSettings): Promise<void>;
}

const DEFAULT_SETTINGS: PinItSettings = {
  globallyDisabled: false,
  disabledSites: [],
};

export function createChromeSettingsAdapter(): SettingsAdapter {
  return {
    async get(): Promise<PinItSettings> {
      const result = await chrome.storage.local.get(SETTINGS_KEY);
      const raw = result[SETTINGS_KEY] as Partial<PinItSettings> | undefined;
      return {
        globallyDisabled: Boolean(raw?.globallyDisabled),
        disabledSites: Array.isArray(raw?.disabledSites) ? raw.disabledSites : [],
      };
    },
    async set(settings: PinItSettings): Promise<void> {
      await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
    },
  };
}

export class SettingsService {
  constructor(private readonly adapter: SettingsAdapter = createChromeSettingsAdapter()) {}

  async getSettings(): Promise<PinItSettings> {
    const s = await this.adapter.get();
    return {
      globallyDisabled: Boolean(s.globallyDisabled),
      disabledSites: [...new Set(s.disabledSites.map((h) => h.toLowerCase()))],
    };
  }

  async isDisabledForUrl(rawUrl: string): Promise<boolean> {
    const settings = await this.getSettings();
    if (settings.globallyDisabled) return true;
    const host = getHostname(rawUrl).toLowerCase();
    return settings.disabledSites.includes(host);
  }

  async disableForSite(rawUrl: string): Promise<PinItSettings> {
    const settings = await this.getSettings();
    const host = getHostname(rawUrl).toLowerCase();
    if (!settings.disabledSites.includes(host)) {
      settings.disabledSites.push(host);
    }
    await this.adapter.set(settings);
    return settings;
  }

  async enableForSite(rawUrl: string): Promise<PinItSettings> {
    const settings = await this.getSettings();
    const host = getHostname(rawUrl).toLowerCase();
    settings.disabledSites = settings.disabledSites.filter((h) => h !== host);
    await this.adapter.set(settings);
    return settings;
  }

  async disableAll(): Promise<PinItSettings> {
    const settings = await this.getSettings();
    settings.globallyDisabled = true;
    await this.adapter.set(settings);
    return settings;
  }

  async enableAll(): Promise<PinItSettings> {
    const settings = await this.getSettings();
    settings.globallyDisabled = false;
    await this.adapter.set(settings);
    return settings;
  }
}

export { DEFAULT_SETTINGS };
