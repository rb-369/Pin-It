# Architecture — Pin It (v1)

## Core Vision
Pin It is a lightweight Chrome Extension (Manifest V3) that lets readers drop persistent pins on articles and long web pages, see where those pins live at a glance via scrollbar tick marks and a collapsible edge pill, and bounce back and forth using an automatic return stack so they never lose their place.

## Tech Stack
- **Platform:** Chrome Extension, Manifest V3
- **Language:** TypeScript (strict mode)
- **Build Tool:** Vite (multi-entry bundling for content script, service worker, and popup)
- **UI Rendering:** Vanilla DOM inside an isolated **Shadow DOM** root (`mode: 'open'`) for injected page UI — zero framework runtime overhead and complete CSS isolation from host pages
- **Persistence:** `chrome.storage.local` (local-first, zero backend, survives reloads and restarts)
- **Testing:** Vitest + `jsdom` for URL normalization, storage service, return stack, and DOM anchoring unit tests

## Module Layout
```text
src/
├── shared/
│   ├── types.ts          # Pin, PageRecord, ReturnEntry, ExtensionMessage types
│   ├── url.ts            # URL normalization for consistent per-page keying
│   └── storage.ts        # chrome.storage.local CRUD wrapper (injectable adapter for tests)
├── content/
│   ├── anchoring.ts      # Pin target capture (selection or viewport), multi-strategy restore
│   ├── return-stack.ts   # Ephemeral per-tab jump-back stack
│   ├── ui/
│   │   ├── styles.ts     # Scoped CSS injected into Shadow DOM
│   │   ├── pill.ts       # Collapsible floating edge pill + pin list + inline rename
│   │   ├── ticks.ts      # Proportional scrollbar tick marks along right edge
│   │   └── badges.ts     # Subtle inline marker badges + highlight pulse on jump
│   └── index.ts          # Content script entry, message listener, SPA URL watcher
├── background/
│   └── index.ts          # Service worker: context menu, commands forwarding, badge count
└── popup/
    ├── popup.html
    ├── popup.css
    └── popup.ts          # Toolbar popup listing all pages with active pins
```

## Permissions (Minimal)
- `storage` — persist pins in `chrome.storage.local`
- `contextMenus` — right-click `Pin this spot / selection`
- `activeTab` — interact with the active tab on command/popup action
- `host_permissions`: `<all_urls>` only for content script injection (`matches: ["http://*/*", "https://*/*"]` in `content_scripts`)

## Keyboard Shortcuts (MV3 `commands`)
Chrome limits suggested default keys to 4 commands per extension:
1. `create-pin`: `Alt+P` — pin current selection or viewport reading line
2. `jump-back`: `Alt+Shift+B` — pop and scroll back to the previous position on the return stack
3. `next-pin`: `Alt+N` — cycle to the next pin on the current page (pushing current position to return stack)
4. `toggle-pill`: `Alt+Shift+P` — expand/collapse the floating edge pill

## Non-Goals (v1)
- System-wide desktop app or VS Code companion extension.
- Drag-to-draw freeform rectangle area annotation or PDF canvas annotation.
- Cloud sync (`chrome.storage.sync`), accounts, or external servers.
