import { PinStorageService, SettingsService, setPendingJump } from '../shared/storage';
import { getHostname, normalizeUrl } from '../shared/url';
import type { ExtensionMessage, PageRecord, Pin } from '../shared/types';

const storage = new PinStorageService();
const settingsService = new SettingsService();
const contentEl = document.getElementById('content')!;
const totalCountEl = document.getElementById('total-count')!;
const statusBannerEl = document.getElementById('status-banner')!;
const shortcutsBtn = document.getElementById('shortcuts-btn')!;

shortcutsBtn.addEventListener('click', () => {
  void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
});

async function openAndJump(page: PageRecord, pin: Pin): Promise<void> {
  const targetNorm = normalizeUrl(page.rawUrl);
  const tabs = await chrome.tabs.query({});
  const existing = tabs.find((t) => t.url && normalizeUrl(t.url) === targetNorm);

  if (existing?.id !== undefined) {
    await chrome.tabs.update(existing.id, { active: true });
    if (existing.windowId !== undefined) {
      await chrome.windows.update(existing.windowId, { focused: true });
    }
    try {
      await chrome.tabs.sendMessage(existing.id, {
        type: 'JUMP_TO_PIN',
        pinId: pin.id,
      } satisfies ExtensionMessage);
    } catch {
      await setPendingJump(page.rawUrl, pin.id);
      await chrome.tabs.reload(existing.id);
    }
  } else {
    await setPendingJump(page.rawUrl, pin.id);
    await chrome.tabs.create({ url: page.rawUrl });
  }

  window.close();
}

function renderEmpty(): void {
  const empty = document.createElement('div');
  empty.className = 'empty';
  empty.innerHTML = `No saved pins yet.<br/>Open any article and press <kbd>Alt+P</kbd> to pin your reading spot.`;
  contentEl.appendChild(empty);
}

function renderPageCard(page: PageRecord): HTMLDivElement {
  const card = document.createElement('div');
  card.className = 'page-card';

  const head = document.createElement('div');
  head.className = 'page-head';

  const meta = document.createElement('div');
  meta.className = 'page-meta';

  const title = document.createElement('div');
  title.className = 'page-title';
  title.textContent = page.title || page.rawUrl;
  title.title = page.rawUrl;

  const host = document.createElement('div');
  host.className = 'page-host';
  host.textContent = `${getHostname(page.rawUrl)} · ${page.pins.length} ${page.pins.length === 1 ? 'pin' : 'pins'}`;

  meta.append(title, host);

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'clear-page-btn';
  clearBtn.textContent = 'Clear';
  clearBtn.addEventListener('click', async () => {
    await storage.clearPage(page.rawUrl);
    await render();
  });

  head.append(meta, clearBtn);
  card.appendChild(head);

  const list = document.createElement('div');
  list.className = 'pin-list';

  page.pins.forEach((pin, idx) => {
    const item = document.createElement('div');
    item.className = 'pin-item';

    const num = document.createElement('span');
    num.className = 'pin-num';
    num.textContent = String(idx + 1);

    const jumpBtn = document.createElement('button');
    jumpBtn.type = 'button';
    jumpBtn.className = 'pin-btn';
    jumpBtn.textContent = pin.label;
    jumpBtn.title = pin.label;
    jumpBtn.addEventListener('click', () => void openAndJump(page, pin));

    const pct = document.createElement('span');
    pct.className = 'pin-pct';
    pct.textContent = `${Math.round(Math.min(1, Math.max(0, pin.anchor.scrollRatio)) * 100)}%`;

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'del-btn';
    delBtn.title = 'Delete pin';
    delBtn.textContent = '×';
    delBtn.addEventListener('click', async () => {
      await storage.deletePin(page.rawUrl, pin.id);
      await render();
    });

    item.append(num, jumpBtn, pct, delBtn);
    list.appendChild(item);
  });

  card.appendChild(list);
  return card;
}

async function renderStatusBanner(): Promise<void> {
  const settings = await settingsService.getSettings();
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const activeUrl = activeTab?.url;
  const activeHost =
    activeUrl && (activeUrl.startsWith('http://') || activeUrl.startsWith('https://'))
      ? getHostname(activeUrl).toLowerCase()
      : null;

  statusBannerEl.innerHTML = '';

  if (settings.globallyDisabled) {
    const msg = document.createElement('span');
    msg.textContent = 'Pin It is disabled on all sites.';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'enable-btn';
    btn.textContent = 'Enable';
    btn.addEventListener('click', async () => {
      await settingsService.enableAll();
      await render();
    });
    statusBannerEl.append(msg, btn);
    statusBannerEl.classList.remove('hidden');
    return;
  }

  if (activeHost && settings.disabledSites.includes(activeHost) && activeUrl) {
    const msg = document.createElement('span');
    msg.textContent = `Disabled on ${activeHost}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'enable-btn';
    btn.textContent = 'Enable';
    btn.addEventListener('click', async () => {
      await settingsService.enableForSite(activeUrl);
      await render();
    });
    statusBannerEl.append(msg, btn);
    statusBannerEl.classList.remove('hidden');
    return;
  }

  statusBannerEl.classList.add('hidden');
}

async function render(): Promise<void> {
  await renderStatusBanner();
  const pages = await storage.listPages();
  const totalPins = pages.reduce((sum, p) => sum + p.pins.length, 0);
  totalCountEl.textContent = String(totalPins);

  contentEl.innerHTML = '';
  if (pages.length === 0) {
    renderEmpty();
    return;
  }

  for (const page of pages) {
    contentEl.appendChild(renderPageCard(page));
  }
}

void render();
