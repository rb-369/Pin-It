# Project State & Implementation Ledger

> **Notice for Any Agent Starting a Session:**
> 1. Read this file first before touching any code.
> 2. Identify the next unblocked ticket marked `[ ]`.
> 3. Read the linked spec files in `specs/` declared on that ticket.
> 4. Implement only that ticket as a vertical slice.
> 5. Verify with tests/build before marking it `[x]`, commit in small parts, and push.

## Active Tickets

- [x] **T-01: Project Scaffolding & Base Tooling**
  - **Type:** Scaffolding
  - **Blocked by:** None
  - **Read before starting:** `specs/architecture.md`
  - **Acceptance Criteria:**
    - `package.json`, `tsconfig.json`, `vite.config.ts`, `manifest.json`, and extension icons created.
    - Vitest + `jsdom` configured and running cleanly.
    - `npm run build` produces a valid MV3 `dist/` bundle loadable in Chrome.
  - **Status:** Done

- [x] **T-02: Shared Types, URL Normalization & Storage Service**
  - **Type:** Core Logic (Vertical Slice)
  - **Blocked by:** T-01
  - **Read before starting:** `specs/data-and-sync.md`
  - **Acceptance Criteria:**
    - `src/shared/types.ts`, `src/shared/url.ts`, and `src/shared/storage.ts` implemented.
    - Unit tests cover URL normalization (tracking params, hash routing, trailing slashes) and CRUD operations (add, rename, delete, clear page, list pages) via injectable storage adapter.
    - `npm test` passes.
  - **Status:** Done

- [x] **T-03: DOM Anchoring Engine & Ephemeral Return Stack**
  - **Type:** Core Logic (Vertical Slice)
  - **Blocked by:** T-02
  - **Read before starting:** `specs/data-and-sync.md`, `specs/use-cases.md`
  - **Acceptance Criteria:**
    - `src/content/anchoring.ts` captures selection pins and top-third viewport pins with auto-labeling from nearest heading/snippet.
    - Multi-strategy restore (CSS selector + text validation -> text quote search -> scroll ratio fallback -> clamped `scrollY`) works reliably.
    - `src/content/return-stack.ts` enforces max depth (20) and duplicate threshold (80px).
    - Unit tests using `jsdom` verify capture, restore fallbacks, and return stack behavior.
  - **Status:** Done

- [x] **T-04: Background Service Worker & Shortcuts**
  - **Type:** Extension Runtime (Vertical Slice)
  - **Blocked by:** T-02
  - **Read before starting:** `specs/architecture.md`, `specs/data-and-sync.md`
  - **Acceptance Criteria:**
    - `src/background/index.ts` registers context menu item (`Pin this spot / selection`).
    - Forwards `commands` (`create-pin`, `jump-back`, `next-pin`, `toggle-pill`) to active tab content script safely.
    - Updates extension action badge text with current tab's pin count on `PINS_UPDATED` and tab changes.
  - **Status:** Done

- [x] **T-05: Shadow DOM On-Page UI (Pill, Tick Marks, Inline Badges)**
  - **Type:** Frontend (Vertical Slice)
  - **Blocked by:** T-03, T-04
  - **Read before starting:** `specs/design.md`, `specs/use-cases.md`
  - **Acceptance Criteria:**
    - Isolated Shadow DOM root mounted cleanly without mutating host CSS.
    - Collapsible floating edge pill shows count, `+`, `↩`, pin list, inline rename, dismiss, and `Clear page`.
    - Scrollbar tick marks render proportionally and jump on click with hover tooltip.
    - Inline pin badges track anchored elements on scroll/resize and trigger a smooth highlight pulse on jump.
    - SPA URL changes and `chrome.storage.onChanged` refresh UI live.
  - **Status:** Done

- [x] **T-06: Extension Toolbar Popup & Cross-Page Navigation**
  - **Type:** Frontend (Vertical Slice)
  - **Blocked by:** T-02, T-04
  - **Read before starting:** `specs/design.md`, `specs/use-cases.md`
  - **Acceptance Criteria:**
    - Popup lists all pages with active pins, sorted by most recently updated.
    - Clicking a pin opens or focuses the page's tab and sends `JUMP_TO_PIN`.
    - Supports deleting individual pins or clearing an entire page from the popup.
    - Clean empty state explaining `Alt+P`.
  - **Status:** Done

- [x] **T-07: End-to-End Verification, README & Final Release Check**
  - **Type:** Verification & Docs
  - **Blocked by:** T-05, T-06
  - **Read before starting:** `specs/use-cases.md`
  - **Acceptance Criteria:**
    - Type-check (`tsc --noEmit`), full test suite (`npm test`), and production build (`npm run build`) all pass cleanly.
    - Inspect `dist/` manifest and entry bundles to ensure valid MV3 packaging.
    - Concise `README.md` with install ("Load Unpacked") and shortcut docs.
    - Clean git history pushed to `origin main`.
  - **Status:** Done

---

## Session Handoff Log
- *2027-01-01*: Completed `/grill-me` alignment, drafted modular specs in `specs/`, and initialized `state.md` vertical-slice plan.
- *2027-01-01*: Implemented T-01 through T-07. Typecheck (`tsc --noEmit`), tests (15/15 passing), and Vite MV3 build (`dist/`) all succeed cleanly. Ready for manual Load Unpacked testing in Chrome.
