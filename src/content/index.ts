import {
  SETTINGS_KEY,
  STORAGE_KEY,
  type ExtensionMessage,
  type Pin,
} from '../shared/types';
import {
  PinStorageService,
  SettingsService,
  consumePendingJump,
} from '../shared/storage';
import { getHostname, normalizeUrl } from '../shared/url';
import {
  captureCurrentPin,
  getScrollMetrics,
  normalizeText,
  resolvePinTarget,
} from './anchoring';
import { ReturnStack } from './return-stack';
import { SHADOW_STYLES } from './ui/styles';
import { FloatingPill } from './ui/pill';
import { ScrollbarTicks } from './ui/ticks';
import { InlineBadges } from './ui/badges';
import { SelectionBar } from './ui/selection-bar';
import { DisableModal } from './ui/disable-modal';

const HOST_ID = 'pin-it-root';

function isContextValid(): boolean {
  try {
    return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id);
  } catch {
    return false;
  }
}

function initPinItContent(): void {
  if (!isContextValid()) return;
  if (document.getElementById(HOST_ID)) return;

  const storage = new PinStorageService();
  const settingsService = new SettingsService();
  const returnStack = new ReturnStack();

  let currentUrl = window.location.href;
  let currentNormalizedUrl = normalizeUrl(currentUrl);
  let pins: Pin[] = [];
  let cycleIndex = -1;
  let isDisabled = false;
  const lastActionAt: Record<string, number> = {};

  const shouldRunAction = (action: string): boolean => {
    const now = Date.now();
    if (now - (lastActionAt[action] ?? 0) < 200) return false;
    lastActionAt[action] = now;
    return true;
  };

  // Mount isolated Shadow DOM host
  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText =
    'position: fixed; inset: 0; pointer-events: none; z-index: 2147483640;';
  const shadow = host.attachShadow({ mode: 'open' });

  const styleEl = document.createElement('style');
  styleEl.textContent = SHADOW_STYLES;
  shadow.appendChild(styleEl);

  const layer = document.createElement('div');
  layer.className = 'pin-layer';
  shadow.appendChild(layer);

  (document.documentElement || document.body).appendChild(host);

  let urlCheckTimer: number | null = null;
  let tornDown = false;

  const teardownIfInvalid = (): boolean => {
    if (tornDown) return true;
    if (!isContextValid()) {
      tornDown = true;
      if (urlCheckTimer !== null) {
        window.clearInterval(urlCheckTimer);
        urlCheckTimer = null;
      }
      return true;
    }
    return false;
  };

  const syncBadge = () => {
    if (teardownIfInvalid()) return;
    try {
      void chrome.runtime
        .sendMessage({
          type: 'PINS_UPDATED',
          count: pins.length,
          url: currentUrl,
        } satisfies ExtensionMessage)
        .catch(() => {
          teardownIfInvalid();
        });
    } catch {
      teardownIfInvalid();
    }
  };

  const renderAll = () => {
    layer.classList.toggle('hidden', isDisabled);
    if (isDisabled) {
      selectionBar.hide();
      disableModal.hide();
      syncBadge();
      return;
    }
    pill.update(pins, returnStack.size > 0);
    ticks.render(pins);
    badges.render(pins);
    syncBadge();
  };

  const findMatchingPinId = (selectedText: string): string | null => {
    const clean = normalizeText(selectedText).toLowerCase();
    if (!clean) return null;
    const match = pins.find((p) => {
      const quote = normalizeText(p.anchor.textQuote).toLowerCase();
      if (!quote) return false;
      return quote === clean || (clean.length >= 12 && (quote.includes(clean) || clean.includes(quote)));
    });
    return match?.id ?? null;
  };

  const copyText = async (text: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fallback for non-HTTPS or restricted clipboard permissions
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } finally {
        ta.remove();
      }
    }
  };

  const scrollContainerTo = (container: HTMLElement | null, top: number) => {
    if (container && container.isConnected) {
      container.scrollTo({ top, behavior: 'smooth' });
    } else {
      window.scrollTo({ top, behavior: 'smooth' });
    }
  };

  const jumpToPin = (pin: Pin, pushReturn = true) => {
    const resolved = resolvePinTarget(pin);
    if (pushReturn) {
      const { scrollY } = getScrollMetrics(resolved.scrollContainer);
      returnStack.push(scrollY, undefined, resolved.scrollContainer);
    }

    if (resolved.scrollContainer && resolved.scrollContainer.isConnected) {
      resolved.scrollContainer.scrollTo({ top: resolved.scrollY, behavior: 'smooth' });
    } else if (resolved.element && resolved.element.isConnected) {
      resolved.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      window.scrollTo({ top: resolved.scrollY, behavior: 'smooth' });
    }

    pill.update(pins, returnStack.size > 0);
    window.setTimeout(() => {
      badges.schedulePositionUpdate();
      badges.flashHighlight(
        resolved.element,
        pin.kind === 'selection' ? pin.anchor.textQuote : undefined,
      );
    }, 350);
    window.setTimeout(() => badges.schedulePositionUpdate(), 700);
  };

  const jumpBack = () => {
    const entry = returnStack.pop();
    if (!entry) return;
    scrollContainerTo(entry.container ?? null, entry.scrollY);
    pill.update(pins, returnStack.size > 0);
    window.setTimeout(() => badges.schedulePositionUpdate(), 350);
  };

  const nextPin = () => {
    if (pins.length === 0) return;
    cycleIndex = (cycleIndex + 1) % pins.length;
    jumpToPin(pins[cycleIndex], true);
  };

  const createPin = async () => {
    if (teardownIfInvalid()) return;
    try {
      const captured = captureCurrentPin(document, window);
      const created = await storage.addPin({
        rawUrl: window.location.href,
        title: document.title,
        label: captured.label,
        kind: captured.kind,
        anchor: captured.anchor,
      });
      pins = [...pins, created];
      cycleIndex = pins.length - 1;
      renderAll();

      // Brief visual confirmation pulse on the pinned word or element
      const resolved = resolvePinTarget(created);
      badges.flashHighlight(
        resolved.element,
        created.kind === 'selection' ? created.anchor.textQuote : undefined,
      );
    } catch {
      teardownIfInvalid();
    }
  };

  const renamePin = async (pinId: string, newLabel: string) => {
    if (teardownIfInvalid()) return;
    try {
      const updated = await storage.renamePin(window.location.href, pinId, newLabel);
      if (!updated) return;
      pins = pins.map((p) => (p.id === pinId ? updated : p));
      renderAll();
    } catch {
      teardownIfInvalid();
    }
  };

  const deletePin = async (pinId: string) => {
    if (teardownIfInvalid()) return;
    try {
      const removed = await storage.deletePin(window.location.href, pinId);
      if (!removed) return;
      pins = pins.filter((p) => p.id !== pinId);
      cycleIndex = -1;
      renderAll();
    } catch {
      teardownIfInvalid();
    }
  };

  const clearPage = async () => {
    if (teardownIfInvalid()) return;
    try {
      await storage.clearPage(window.location.href);
      pins = [];
      cycleIndex = -1;
      returnStack.clear();
      renderAll();
    } catch {
      teardownIfInvalid();
    }
  };

  const ticks = new ScrollbarTicks(layer, { onJump: (pin) => jumpToPin(pin, true) });
  const badges = new InlineBadges(layer, { onJump: (pin) => jumpToPin(pin, true) });
  const pill = new FloatingPill(layer, {
    onCreatePin: () => void createPin(),
    onJumpToPin: (pin) => jumpToPin(pin, true),
    onJumpBack: jumpBack,
    onRenamePin: (pinId, newLabel) => void renamePin(pinId, newLabel),
    onDeletePin: (pinId) => void deletePin(pinId),
    onClearPage: () => void clearPage(),
  });

  const selectionBar = new SelectionBar(layer, {
    onPin: () => void createPin(),
    onUnpin: (pinId) => void deletePin(pinId),
    onCopy: (text) => copyText(text),
    onRequestDisable: () => disableModal.show(getHostname(window.location.href)),
  });

  const disableModal = new DisableModal(layer, {
    onDisableSite: () => {
      if (teardownIfInvalid()) return;
      void settingsService
        .disableForSite(window.location.href)
        .then(() => {
          isDisabled = true;
          renderAll();
        })
        .catch(() => teardownIfInvalid());
    },
    onDisableAll: () => {
      if (teardownIfInvalid()) return;
      void settingsService
        .disableAll()
        .then(() => {
          isDisabled = true;
          renderAll();
        })
        .catch(() => teardownIfInvalid());
    },
  });

  const loadPins = async () => {
    if (teardownIfInvalid()) return;
    try {
      currentUrl = window.location.href;
      currentNormalizedUrl = normalizeUrl(currentUrl);
      isDisabled = await settingsService.isDisabledForUrl(currentUrl);
      pins = await storage.getPagePins(currentUrl);
      renderAll();

      if (isDisabled) return;

      const pendingPinId = await consumePendingJump(currentUrl);
      if (pendingPinId) {
        const target = pins.find((p) => p.id === pendingPinId);
        if (target) {
          window.setTimeout(() => jumpToPin(target, false), 150);
        }
      }
    } catch {
      teardownIfInvalid();
    }
  };

  // Initial load
  void loadPins();

  // Capture-phase scroll catches inner scrollable containers (Gemini, Claude, ChatGPT, Notion, etc.)
  const onAnyScroll = () => {
    badges.schedulePositionUpdate();
    if (selectionBar.isVisible()) selectionBar.hide();
  };
  document.addEventListener('scroll', onAnyScroll, { capture: true, passive: true });
  window.addEventListener('scroll', onAnyScroll, { passive: true });
  window.addEventListener(
    'resize',
    () => {
      selectionBar.hide();
      ticks.render(pins);
      badges.schedulePositionUpdate();
    },
    { passive: true },
  );

  // Show floating action bar when user selects text on the page
  let selTimer: number | null = null;
  const evaluateSelection = () => {
    if (isDisabled || disableModal.isOpen()) {
      selectionBar.hide();
      return;
    }

    const active = document.activeElement;
    if (active instanceof HTMLElement && isEditableTarget(active)) {
      selectionBar.hide();
      return;
    }

    const sel = window.getSelection();
    const text = normalizeText(sel?.toString() ?? '');
    if (!sel || sel.rangeCount === 0 || text.length < 2) {
      selectionBar.hide();
      return;
    }

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      selectionBar.hide();
      return;
    }

    selectionBar.show(rect, text, findMatchingPinId(text));
  };

  document.addEventListener('mouseup', (e) => {
    if (e.target === host) return;
    if (selTimer !== null) window.clearTimeout(selTimer);
    selTimer = window.setTimeout(evaluateSelection, 40);
  });

  document.addEventListener('keyup', (e) => {
    if (e.key === 'Escape' && disableModal.isOpen()) {
      disableModal.hide();
      return;
    }
    if (e.shiftKey || e.key === 'Escape') {
      if (selTimer !== null) window.clearTimeout(selTimer);
      selTimer = window.setTimeout(evaluateSelection, 40);
    }
  });

  document.addEventListener('selectionchange', () => {
    const sel = window.getSelection();
    if (!sel || normalizeText(sel.toString()).length < 2) {
      selectionBar.hide();
    }
  });

  // Sync changes from popup or other tabs
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (teardownIfInvalid() || areaName !== 'local') return;
    if (changes[SETTINGS_KEY]) {
      void settingsService
        .isDisabledForUrl(window.location.href)
        .then((disabled) => {
          isDisabled = disabled;
          renderAll();
        })
        .catch(() => teardownIfInvalid());
    }
    if (changes[STORAGE_KEY]) {
      void storage
        .getPagePins(window.location.href)
        .then((nextPins) => {
          pins = nextPins;
          renderAll();
        })
        .catch(() => teardownIfInvalid());
    }
  });

  // Listen to background commands & popup jump requests
  chrome.runtime.onMessage.addListener((message: ExtensionMessage) => {
    if (isDisabled) return;
    switch (message.type) {
      case 'CREATE_PIN':
        if (shouldRunAction('create')) void createPin();
        break;
      case 'JUMP_BACK':
        if (shouldRunAction('back')) jumpBack();
        break;
      case 'NEXT_PIN':
        if (shouldRunAction('next')) nextPin();
        break;
      case 'TOGGLE_PILL':
        if (shouldRunAction('toggle')) pill.toggle();
        break;
      case 'JUMP_TO_PIN': {
        const target = pins.find((p) => p.id === message.pinId);
        if (target) {
          jumpToPin(target, true);
        }
        break;
      }
      default:
        break;
    }
  });

  // In-page keyboard shortcut fallback (in case Chrome didn't bind Alt+P globally)
  const isEditableTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return target.isContentEditable;
  };

  window.addEventListener(
    'keydown',
    (e: KeyboardEvent) => {
      if (isDisabled) return;
      if (!e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      if (isEditableTarget(e.target)) return;

      const key = e.key.toLowerCase();
      const isP = e.code === 'KeyP' || key === 'p';
      const isN = e.code === 'KeyN' || key === 'n';
      const isB = e.code === 'KeyB' || key === 'b';

      if (isP && !e.shiftKey) {
        e.preventDefault();
        if (shouldRunAction('create')) void createPin();
      } else if (isP && e.shiftKey) {
        e.preventDefault();
        if (shouldRunAction('toggle')) pill.toggle();
      } else if (isN && !e.shiftKey) {
        e.preventDefault();
        if (shouldRunAction('next')) nextPin();
      } else if (isB && e.shiftKey) {
        e.preventDefault();
        if (shouldRunAction('back')) jumpBack();
      }
    },
    true,
  );

  // Handle SPA route changes
  const checkUrlChange = () => {
    if (teardownIfInvalid()) return;
    const nextNorm = normalizeUrl(window.location.href);
    if (nextNorm !== currentNormalizedUrl) {
      returnStack.clear();
      cycleIndex = -1;
      void loadPins();
    }
  };

  window.addEventListener('popstate', checkUrlChange);
  window.addEventListener('hashchange', checkUrlChange);
  urlCheckTimer = window.setInterval(checkUrlChange, 1000);
}

initPinItContent();
