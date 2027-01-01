# Pin It

A lightweight **Chrome Extension (Manifest V3)** that lets you pin spots and passages on long articles, see where they live via scrollbar tick marks and a collapsible floating pill, and bounce back using an automatic return stack so you never lose your place.

## Features
- **Viewport & selection pinning:** Press `Alt+P` (or click `+` / right-click) to pin highlighted text or the reading line near the top third of the viewport.
- **Scrollbar tick marks:** Amber markers along the right edge show every pin proportionally with hover tooltips and click-to-jump.
- **Collapsible floating edge pill:** Shadow DOM-isolated pill showing pin count, quick `+` and `↩` controls, inline rename (double-click or edit icon), dismiss, and `Clear page`.
- **Automatic return stack:** Jumping to any pin saves your previous scroll position so you can bounce back with `Alt+Shift+B`.
- **Persistent across reloads:** Stored locally per normalized URL via `chrome.storage.local` with multi-strategy DOM anchoring (CSS selector + text validation → text quote search → scroll ratio fallback).
- **Toolbar popup:** Lists all pages with active pins so you can open and jump straight back to any saved spot.

## Keyboard Shortcuts
| Shortcut | Action |
|---|---|
| `Alt+P` | Pin current selection or viewport reading line |
| `Alt+N` | Cycle to next pin on the page |
| `Alt+Shift+B` | Jump back to previous scroll position |
| `Alt+Shift+P` | Expand / collapse floating Pin It pill |

*(Shortcuts can be customized at `chrome://extensions/shortcuts`.)*

## Development & Install
```bash
npm install
npm test
npm run typecheck
npm run build
```

To load in Chrome:
1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the `dist/` folder.
