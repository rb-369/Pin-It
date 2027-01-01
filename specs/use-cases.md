# Use Cases & Acceptance Scenarios — Pin It (v1)

## UC-01: Pin Current Reading Spot & Return Later
1. User is reading a long article and pauses in the middle.
2. User presses `Alt+P` (or clicks `+` on the floating edge pill).
3. Pin It captures the element near the top third of the viewport, derives a clean label from the nearest heading or first line of text, saves it to `chrome.storage.local`, adds a tick mark to the right-edge scrollbar track, and shows the subtle inline pin badge.
4. User scrolls to the bottom to read the conclusion.
5. User opens the floating pill (or clicks the tick mark / presses `Alt+N`) and clicks the saved pin.
6. The page smooth-scrolls to the pinned element, flashes a brief highlight pulse, and pushes the bottom scroll position onto the return stack.

## UC-02: Pin Selected Passage
1. User highlights a specific sentence or code snippet on a page.
2. User presses `Alt+P` or right-clicks and chooses `Pin this selection`.
3. Pin It creates a `selection` pin using the highlighted text snippet as its label and anchors to the selection's parent block element.

## UC-03: Bounce Back and Forth with the Return Stack
1. User is at `scrollY = 4200` and clicks a pin at `scrollY = 850`.
2. Pin It automatically saves `4200` onto the return stack before scrolling to `850`.
3. User reads the pinned section and presses `Alt+Shift+B` (or clicks the `↩` button in the floating pill).
4. Page smooth-scrolls back to `4200`.

## UC-04: Manage Pins (Rename, Dismiss, Clear Page)
1. User expands the floating edge pill.
2. User clicks the label or edit icon to rename a pin inline (persisted immediately).
3. User clicks the dismiss (`×`) button on a pin to remove it once finished.
4. User clicks `Clear page` to remove all pins on the current page in one click.

## UC-05: Reload Persistence & Cross-Page Popup
1. User closes and reopens a pinned article URL.
2. Pin It restores all pins using the multi-strategy anchor engine and re-renders the pill count, tick marks, and inline badges.
3. User clicks the Pin It toolbar icon on any tab to view all pages that currently have active pins, click a page/pin to open it in a tab and jump directly to the pin, or delete a page's pins.

## Edge Cases
- **Dynamic / SPA navigation:** Listening to `popstate`, `hashchange`, and periodic `location.href` checks ensures pins refresh when navigating within an SPA without a full reload.
- **No-op on restricted pages:** Chrome internal pages (`chrome://`, Web Store) gracefully skip injection without errors.
- **Tiny or non-scrollable pages:** Tick marks handle `scrollHeight <= innerHeight` cleanly without `NaN` or division by zero.
- **Multiple tabs open to the same URL:** `chrome.storage.onChanged` keeps tabs synchronized in real time.
