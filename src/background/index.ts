import type { ExtensionMessage } from '../shared/types';
import { PinStorageService } from '../shared/storage';

const CONTEXT_MENU_ID = 'pin-it-create';
const storage = new PinStorageService();

function isInjectableUrl(url?: string): boolean {
  return Boolean(url && (url.startsWith('http://') || url.startsWith('https://')));
}

async function ensureContentScript(tabId: number): Promise<boolean> {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js'],
    });
    return true;
  } catch {
    return false;
  }
}

async function sendToTab(tabId: number, message: ExtensionMessage, url?: string): Promise<void> {
  try {
    await chrome.tabs.sendMessage(tabId, message);
    return;
  } catch {
    // Content script isn't injected yet (e.g. tab was already open before install/reload)
  }

  if (url && !isInjectableUrl(url)) return;
  const injected = await ensureContentScript(tabId);
  if (!injected) return;

  try {
    await chrome.tabs.sendMessage(tabId, message);
  } catch {
    // Ignore if tab navigated away or is restricted
  }
}

async function updateBadgeForTab(tabId: number, url?: string): Promise<void> {
  if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
    await chrome.action.setBadgeText({ tabId, text: '' });
    return;
  }

  try {
    const pins = await storage.getPagePins(url);
    const text = pins.length > 0 ? String(pins.length) : '';
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#f59e0b' });
    await chrome.action.setBadgeTextColor?.({ tabId, color: '#18181b' });
    await chrome.action.setBadgeText({ tabId, text });
  } catch {
    // Ignore transient tab-closed errors
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: 'Pin this spot / selection',
      contexts: ['page', 'selection'],
    });
  });

  // Inject into already-open http(s) tabs so Pin It works immediately without refreshing
  void chrome.tabs.query({}).then((tabs) => {
    for (const tab of tabs) {
      if (tab.id !== undefined && isInjectableUrl(tab.url)) {
        void ensureContentScript(tab.id);
      }
    }
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === CONTEXT_MENU_ID && tab?.id !== undefined) {
    void sendToTab(tab.id, { type: 'CREATE_PIN', source: 'context-menu' }, tab.url);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  switch (command) {
    case 'create-pin':
      await sendToTab(tab.id, { type: 'CREATE_PIN', source: 'command' }, tab.url);
      break;
    case 'jump-back':
      await sendToTab(tab.id, { type: 'JUMP_BACK' }, tab.url);
      break;
    case 'next-pin':
      await sendToTab(tab.id, { type: 'NEXT_PIN' }, tab.url);
      break;
    case 'toggle-pill':
      await sendToTab(tab.id, { type: 'TOGGLE_PILL' }, tab.url);
      break;
    default:
      break;
  }
});

chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender) => {
  if (message.type === 'PINS_UPDATED' && sender.tab?.id !== undefined) {
    const text = message.count > 0 ? String(message.count) : '';
    void chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#f59e0b' });
    void chrome.action.setBadgeTextColor?.({ tabId: sender.tab.id, color: '#18181b' });
    void chrome.action.setBadgeText({ tabId: sender.tab.id, text });
  }
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    await updateBadgeForTab(tabId, tab.url);
  } catch {
    // Tab may have been closed
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' || changeInfo.url) {
    void updateBadgeForTab(tabId, changeInfo.url ?? tab.url);
  }
});
