export interface PinAnchor {
  selector: string | null;
  textQuote: string;
  context?: string; // Surrounding text from parent block to disambiguate duplicate words
  scrollY: number;
  scrollRatio: number;
}

export type PinKind = 'selection' | 'viewport';

export interface Pin {
  id: string;
  label: string;
  kind: PinKind;
  anchor: PinAnchor;
  createdAt: number;
  updatedAt: number;
}

export interface PageRecord {
  url: string;
  rawUrl: string;
  title: string;
  pins: Pin[];
  updatedAt: number;
}

export interface ReturnEntry {
  scrollY: number;
  label?: string;
  timestamp: number;
}

export type PinItStorageMap = Record<string, PageRecord>;

export type ExtensionMessage =
  | { type: 'CREATE_PIN'; source: 'command' | 'context-menu' | 'ui' }
  | { type: 'JUMP_BACK' }
  | { type: 'NEXT_PIN' }
  | { type: 'TOGGLE_PILL' }
  | { type: 'JUMP_TO_PIN'; pinId: string }
  | { type: 'PINS_UPDATED'; count: number; url: string };

export interface StorageAdapter {
  getAll(): Promise<PinItStorageMap>;
  setAll(data: PinItStorageMap): Promise<void>;
}

export const STORAGE_KEY = 'pin_it_pages_v1';
export const PENDING_JUMP_KEY = 'pin_it_pending_jump_v1';
export const SETTINGS_KEY = 'pin_it_settings_v1';

export interface PinItSettings {
  globallyDisabled: boolean;
  disabledSites: string[]; // normalized hostnames (e.g. "example.com")
}

export interface PendingJump {
  url: string;
  pinId: string;
  timestamp: number;
}
