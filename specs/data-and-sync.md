# Data & Persistence — Pin It (v1)

## Storage Engine
All persistent state lives in `chrome.storage.local` under a single namespaced key (`pin_it_pages_v1`) containing a map of normalized URL -> `PageRecord`.

## URL Normalization (`src/shared/url.ts`)
- Strip hash fragments (`#section`) for standard pages.
- Preserve hash routing when the hash starts with `#/` or `#!/`.
- Strip volatile tracking query parameters (`utm_*`, `fbclid`, `gclid`, `ref`, `source`).
- Keep meaningful query parameters sorted alphabetically so `https://example.com/post?id=2&page=1` and `https://example.com/post?page=1&id=2` map to the same key.
- Strip trailing slash on non-root paths (e.g., `/article/` -> `/article`).

## Schemas (`src/shared/types.ts`)
```ts
export interface PinAnchor {
  selector: string | null;     // Compact CSS path to the target element
  textQuote: string;           // Exact trimmed text snippet (max 160 chars)
  scrollY: number;             // Absolute scrollY at creation time
  scrollRatio: number;         // scrollY / max(1, scrollHeight - innerHeight)
}

export interface Pin {
  id: string;                  // crypto.randomUUID() or fallback ID
  label: string;               // Display label (auto-generated or user-renamed)
  kind: 'selection' | 'viewport';
  anchor: PinAnchor;
  createdAt: number;           // Unix ms
  updatedAt: number;           // Unix ms
}

export interface PageRecord {
  url: string;                 // Normalized URL key
  rawUrl: string;              // Most recently seen full URL (for opening from popup)
  title: string;               // document.title snapshot
  pins: Pin[];
  updatedAt: number;
}

export interface ReturnEntry {
  scrollY: number;
  label?: string;
  timestamp: number;
}
```

## Multi-Strategy Anchoring & Restore (`src/content/anchoring.ts`)
When resolving a saved pin back to a DOM element and Y offset:
1. **CSS Selector + Text Validation:** Query `pin.anchor.selector`. If found and its normalized text includes a prefix of `pin.anchor.textQuote` (or if `textQuote` is empty), scroll to it.
2. **Text Quote Search:** Walk visible block elements (`p, h1-h6, li, blockquote, pre, article section, div`) looking for a match of `pin.anchor.textQuote` (first exact substring, then normalized whitespace prefix of first 40 chars).
3. **Scroll Ratio Fallback:** Compute `pin.anchor.scrollRatio * (document.documentElement.scrollHeight - window.innerHeight)`.
4. **Absolute `scrollY` Clamp:** Clamp final scroll coordinate to `[0, maxScrollY]`.

## Return Stack (`src/content/return-stack.ts`)
- Stored **in memory** per content script lifecycle (ephemeral per tab, never bloats storage).
- Max depth: `20` entries (oldest dropped when full).
- Pushing a position ignores duplicates within `80px` of the top entry to avoid pointless no-op jumps.
- Clicking any pin, pressing `Alt+N`, or clicking a scrollbar tick pushes the user's current `window.scrollY` before scrolling.

## Messaging Contract
Messages between Background/Popup and Content Script:
- `{ type: 'CREATE_PIN', source: 'command' | 'context-menu' }`
- `{ type: 'JUMP_BACK' }`
- `{ type: 'NEXT_PIN' }`
- `{ type: 'TOGGLE_PILL' }`
- `{ type: 'JUMP_TO_PIN', pinId: string }`
- `{ type: 'PINS_UPDATED', count: number, url: string }` (content -> background for toolbar badge)
