import type { ExtensionMessage } from '../shared/types';
import { PinStorageService } from '../shared/storage';

const CONTEXT_MENU_ID = 'pin-it-create';
const storage = new PinStorageService();

async function sendToTab(tabId: number, message: ExtensionMessage): Promise<void> {
  try {
    await chrome.tabs.sendMessage(tabId, message);
  } catch {
    // Content script isn't available on chrome://, Web Store, or unloaded tabs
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
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === CONTEXT_MENU_ID && tab?.id !== undefined) {
    void sendToTab(tab.id, { type: 'CREATE_PIN', source: 'context-menu' });
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  switch (command) {
    case 'create-pin':
      await sendToTab(tab.id, { type: 'CREATE_PIN', source: 'command' });
      break;
    case 'jump-back':
      await sendToTab(tab.id, { type: 'JUMP_BACK' });
      break;
    case 'next-pin':
      await sendToTab(tab.id, { type: 'NEXT_PIN' });
      break;
    case 'toggle-pill':
      await sendToTab(tab.id, { type: 'TOGGLE_PILL' });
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
