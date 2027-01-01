import { STORAGE_KEY, type ExtensionMessage, type Pin } from '../shared/types';
import { PinStorageService, consumePendingJump } from '../shared/storage';
import { normalizeUrl } from '../shared/url';
import { captureCurrentPin, resolvePinTarget } from './anchoring';
import { ReturnStack } from './return-stack';
import { SHADOW_STYLES } from './ui/styles';
import { FloatingPill } from './ui/pill';
import { ScrollbarTicks } from './ui/ticks';
import { InlineBadges } from './ui/badges';

const HOST_ID = 'pin-it-root';

function initPinItContent(): void {
  if (document.getElementById(HOST_ID)) return;

  const storage = new PinStorageService();
  const returnStack = new ReturnStack();

  let currentUrl = window.location.href;
  let currentNormalizedUrl = normalizeUrl(currentUrl);
  let pins: Pin[] = [];
  let cycleIndex = -1;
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

  const syncBadge = () => {
    try {
      void chrome.runtime.sendMessage({
        type: 'PINS_UPDATED',
        count: pins.length,
        url: currentUrl,
      } satisfies ExtensionMessage);
    } catch {
      // Extension context may be invalidated during reload
    }
  };

  const renderAll = () => {
    pill.update(pins, returnStack.size > 0);
    ticks.render(pins);
    badges.render(pins);
    syncBadge();
  };

  const jumpToPin = (pin: Pin, pushReturn = true) => {
    if (pushReturn) {
      returnStack.push(window.scrollY);
    }
    const resolved = resolvePinTarget(pin);
    window.scrollTo({ top: resolved.scrollY, behavior: 'smooth' });

    pill.update(pins, returnStack.size > 0);
    window.setTimeout(() => {
      badges.schedulePositionUpdate();
      badges.flashHighlight(resolved.element);
    }, 320);
  };

  const jumpBack = () => {
    const entry = returnStack.pop();
    if (!entry) return;
    window.scrollTo({ top: entry.scrollY, behavior: 'smooth' });
    pill.update(pins, returnStack.size > 0);
    window.setTimeout(() => badges.schedulePositionUpdate(), 320);
  };

  const nextPin = () => {
    if (pins.length === 0) return;
    cycleIndex = (cycleIndex + 1) % pins.length;
    jumpToPin(pins[cycleIndex], true);
  };

  const createPin = async () => {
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

    // Brief visual confirmation pulse on the pinned element
    const resolved = resolvePinTarget(created);
    badges.flashHighlight(resolved.element);
  };

  const renamePin = async (pinId: string, newLabel: string) => {
    const updated = await storage.renamePin(window.location.href, pinId, newLabel);
    if (!updated) return;
    pins = pins.map((p) => (p.id === pinId ? updated : p));
    renderAll();
  };

  const deletePin = async (pinId: string) => {
    const removed = await storage.deletePin(window.location.href, pinId);
    if (!removed) return;
    pins = pins.filter((p) => p.id !== pinId);
    cycleIndex = -1;
    renderAll();
  };

  const clearPage = async () => {
    await storage.clearPage(window.location.href);
    pins = [];
    cycleIndex = -1;
    returnStack.clear();
    renderAll();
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

  const loadPins = async () => {
    currentUrl = window.location.href;
    currentNormalizedUrl = normalizeUrl(currentUrl);
    pins = await storage.getPagePins(currentUrl);
    renderAll();

    const pendingPinId = await consumePendingJump(currentUrl);
    if (pendingPinId) {
      const target = pins.find((p) => p.id === pendingPinId);
      if (target) {
        window.setTimeout(() => jumpToPin(target, false), 150);
      }
    }
  };

  // Initial load
  void loadPins();

  // Keep inline badges aligned on scroll/resize
  window.addEventListener('scroll', () => badges.schedulePositionUpdate(), { passive: true });
  window.addEventListener(
    'resize',
    () => {
      ticks.render(pins);
      badges.schedulePositionUpdate();
    },
    { passive: true },
  );

  // Sync changes from popup or other tabs
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local' || !changes[STORAGE_KEY]) return;
    void storage.getPagePins(window.location.href).then((nextPins) => {
      pins = nextPins;
      renderAll();
    });
  });

  // Listen to background commands & popup jump requests
  chrome.runtime.onMessage.addListener((message: ExtensionMessage) => {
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
      if (!e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      if (isEditableTarget(e.target)) return;

      if (e.code === 'KeyP' && !e.shiftKey) {
        e.preventDefault();
        if (shouldRunAction('create')) void createPin();
      } else if (e.code === 'KeyP' && e.shiftKey) {
        e.preventDefault();
        if (shouldRunAction('toggle')) pill.toggle();
      } else if (e.code === 'KeyN' && !e.shiftKey) {
        e.preventDefault();
        if (shouldRunAction('next')) nextPin();
      } else if (e.code === 'KeyB' && e.shiftKey) {
        e.preventDefault();
        if (shouldRunAction('back')) jumpBack();
      }
    },
    true,
  );

  // Handle SPA route changes
  const checkUrlChange = () => {
    const nextNorm = normalizeUrl(window.location.href);
    if (nextNorm !== currentNormalizedUrl) {
      returnStack.clear();
      cycleIndex = -1;
      void loadPins();
    }
  };

  window.addEventListener('popstate', checkUrlChange);
  window.addEventListener('hashchange', checkUrlChange);
  window.setInterval(checkUrlChange, 1000);
}

initPinItContent();
