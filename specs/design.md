# Design Tokens & UI Contract — Pin It (v1)

## Visual Direction
**Quiet Precision (Warm Slate + Amber Pin Accent).**
The extension sits *on top* of articles the user is trying to read, so the injected UI must feel calm, crisp, editorial, and unmistakably purposeful — never loud, neon, or bloated.

## Color Tokens
```css
--pin-bg: rgba(24, 24, 27, 0.92);         /* Crisp dark charcoal glass */
--pin-bg-elevated: rgba(39, 39, 42, 0.96);
--pin-border: rgba(255, 255, 255, 0.12);
--pin-text: #f4f4f5;
--pin-text-muted: #a1a1aa;
--pin-accent: #f59e0b;                    /* Warm amber — unmistakable bookmark pin */
--pin-accent-soft: rgba(245, 158, 11, 0.18);
--pin-accent-hover: #fbbf24;
--pin-danger: #f87171;
--pin-pulse: rgba(245, 158, 11, 0.28);
```
Popup uses the same palette in a crisp light-friendly or dark-neutral card layout (clean dark slate matching the floating pill for cohesive brand identity).

## Typography
- System sans stack: `-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif`
- Pill count / badges: `11px`–`12px`, `font-weight: 600`, `tabular-nums`
- Pin snippet label: `12.5px`, `line-height: 1.35`, clamped to 2 lines
- Meta hints (shortcuts, timestamps): `10.5px`, `--pin-text-muted`

## Spacing & Shape
- Pill radius: `999px` (collapsed), `12px` (expanded panel)
- Panel width: `276px`, max-height: `380px` with subtle internal scroll
- Shadow: `0 10px 30px rgba(0, 0, 0, 0.35), 0 1px 2px rgba(0, 0, 0, 0.2)`
- Backdrop blur: `backdrop-filter: blur(12px)`
- Z-index: `2147483640` (below browser chrome, above host site navbars)

## Components
1. **Floating Edge Pill (`pill.ts`)**
   - Docked on the right edge (`right: 16px`, `top: 50%` or `bottom: 24px` — use `bottom: 24px; right: 20px` so it stays clear of right-edge scrollbar tick marks and mid-page text).
   - Collapsed state: compact pill showing Amber pin icon + count + quick `+` button (and `↩` button when return stack is non-empty).
   - Expanded state: header (`Pin It`, count, `+`, `↩`, collapse), scrollable list of pins (click to jump, inline rename on double-click or pencil button, `×` delete), footer (`Clear page` + shortcut hint `Alt+P`).
2. **Scrollbar Tick Marks (`ticks.ts`)**
   - Fixed right-edge vertical rail (`width: 10px`, `right: 2px`, `top: 6px`, `bottom: 6px`, `pointer-events: none`).
   - Individual ticks are `pointer-events: auto` amber horizontal bars (`width: 10px`, `height: 4px`, `border-radius: 2px`) positioned proportionally to `scrollRatio` with a hover tooltip showing the pin label.
3. **Inline Pin Badge (`badges.ts`)**
   - Subtle floating amber marker anchored beside each pinned element's left edge (updated via `getBoundingClientRect()` on scroll/resize inside Shadow DOM so we never mutate host DOM attributes or styles).
   - Jump highlight pulse: a temporary translucent amber overlay band fading smoothly over `1200ms`.
4. **Toolbar Popup (`popup.html`)**
   - `340px` wide, clean list of all pages with active pins, grouped by page title + hostname.
   - Each page shows pin count, `Clear` button, and expandable/visible pin rows that open the tab (or focus existing tab) and jump to that pin.
