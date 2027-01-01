export const SHADOW_STYLES = /* css */ `
:host {
  all: initial;
  --pin-bg: rgba(24, 24, 27, 0.92);
  --pin-bg-elevated: rgba(39, 39, 42, 0.96);
  --pin-border: rgba(255, 255, 255, 0.12);
  --pin-text: #f4f4f5;
  --pin-text-muted: #a1a1aa;
  --pin-accent: #f59e0b;
  --pin-accent-soft: rgba(245, 158, 11, 0.18);
  --pin-accent-hover: #fbbf24;
  --pin-danger: #f87171;
  --pin-pulse: rgba(245, 158, 11, 0.28);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
  color: var(--pin-text);
}

*, *::before, *::after {
  box-sizing: border-box;
}

.pin-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 2147483640;
}

/* Scrollbar tick rail */
.tick-rail {
  position: fixed;
  top: 6px;
  bottom: 6px;
  right: 2px;
  width: 12px;
  pointer-events: none;
}

.tick-mark {
  position: absolute;
  right: 0;
  width: 10px;
  height: 4px;
  border-radius: 2px;
  background: var(--pin-accent);
  box-shadow: 0 0 0 1px rgba(24, 24, 27, 0.6);
  transform: translateY(-50%);
  pointer-events: auto;
  cursor: pointer;
  border: none;
  padding: 0;
  transition: transform 140ms ease, width 140ms ease, background 140ms ease;
}

.tick-mark:hover,
.tick-mark:focus-visible {
  width: 14px;
  background: var(--pin-accent-hover);
  outline: none;
}

.tick-tooltip {
  position: fixed;
  right: 20px;
  transform: translateY(-50%);
  max-width: 220px;
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--pin-bg);
  border: 1px solid var(--pin-border);
  color: var(--pin-text);
  font-size: 11px;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
  pointer-events: none;
}

/* Inline pin badges */
.badge-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
}

.inline-badge {
  position: fixed;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--pin-accent);
  border: 1.5px solid #18181b;
  color: #18181b;
  font-size: 10px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 2px 8px rgba(245, 158, 11, 0.4), 0 1px 2px rgba(0, 0, 0, 0.35);
  pointer-events: auto;
  cursor: pointer;
  z-index: 2147483641;
  transform: translateY(-1px);
  transition: transform 140ms ease, background 140ms ease;
}

.inline-badge:hover {
  transform: translateY(-1px) scale(1.14);
  background: var(--pin-accent-hover);
}

/* Subtle persistent underline under the exact pinned word/phrase (never covers text) */
.pin-underline {
  position: fixed;
  height: 2px;
  border-radius: 2px;
  background: rgba(245, 158, 11, 0.85);
  box-shadow: 0 0 6px rgba(245, 158, 11, 0.45);
  pointer-events: none;
  z-index: 2147483640;
}

/* Highlight pulse on jump (wrapper animates fade, boxes track scroll position live) */
.pulse-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 2147483640;
}

.pulse-layer.fading {
  animation: pin-pulse-fade 1800ms ease-out forwards;
}

.jump-pulse {
  position: fixed;
  border-radius: 4px;
  background: rgba(245, 158, 11, 0.36);
  border: 1px solid rgba(245, 158, 11, 0.85);
  box-shadow: 0 0 10px rgba(245, 158, 11, 0.32);
  pointer-events: none;
}

@keyframes pin-pulse-fade {
  0% {
    opacity: 1;
  }
  70% {
    opacity: 0.72;
  }
  100% {
    opacity: 0;
  }
}

/* Floating edge pill & panel */
.dock {
  position: fixed;
  right: 20px;
  bottom: 24px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  pointer-events: none;
}

.pill {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: 999px;
  background: var(--pin-bg);
  border: 1px solid var(--pin-border);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35), 0 1px 2px rgba(0, 0, 0, 0.2);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  min-width: 28px;
  padding: 0 8px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--pin-text);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}

.pill-btn:hover {
  background: rgba(255, 255, 255, 0.1);
}

.pill-btn.accent {
  color: var(--pin-accent);
}

.pill-btn.accent:hover {
  background: var(--pin-accent-soft);
  color: var(--pin-accent-hover);
}

.pill-divider {
  width: 1px;
  height: 16px;
  background: var(--pin-border);
}

.panel {
  pointer-events: auto;
  width: 276px;
  max-height: 380px;
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  background: var(--pin-bg);
  border: 1px solid var(--pin-border);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35), 0 1px 2px rgba(0, 0, 0, 0.2);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  overflow: hidden;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 10px 8px 12px;
  border-bottom: 1px solid var(--pin-border);
}

.panel-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pin-text);
}

.count-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--pin-accent-soft);
  color: var(--pin-accent);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.header-actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--pin-text-muted);
  font-size: 13px;
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease;
}

.icon-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: var(--pin-text);
}

.icon-btn.accent {
  color: var(--pin-accent);
}

.icon-btn.accent:hover {
  background: var(--pin-accent-soft);
  color: var(--pin-accent-hover);
}

.icon-btn.danger:hover {
  background: rgba(248, 113, 113, 0.14);
  color: var(--pin-danger);
}

.pin-list {
  flex: 1;
  overflow-y: auto;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pin-list::-webkit-scrollbar {
  width: 5px;
}

.pin-list::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.14);
  border-radius: 999px;
}

.pin-row {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 7px 8px;
  border-radius: 8px;
  background: transparent;
  transition: background 120ms ease;
}

.pin-row:hover {
  background: var(--pin-bg-elevated);
}

.pin-row-index {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  margin-top: 1px;
  border-radius: 50%;
  background: var(--pin-accent-soft);
  color: var(--pin-accent);
  font-size: 10.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.pin-row-body {
  flex: 1;
  min-width: 0;
  cursor: pointer;
}

.pin-row-label {
  font-size: 12.5px;
  line-height: 1.35;
  color: var(--pin-text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}

.pin-row-meta {
  margin-top: 2px;
  font-size: 10.5px;
  color: var(--pin-text-muted);
}

.pin-row-actions {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  opacity: 0;
  transition: opacity 120ms ease;
}

.pin-row:hover .pin-row-actions,
.pin-row:focus-within .pin-row-actions {
  opacity: 1;
}

.rename-input {
  width: 100%;
  padding: 3px 6px;
  border-radius: 5px;
  border: 1px solid var(--pin-accent);
  background: rgba(9, 9, 11, 0.85);
  color: var(--pin-text);
  font-family: inherit;
  font-size: 12.5px;
  outline: none;
}

.empty-state {
  padding: 18px 14px;
  text-align: center;
  font-size: 12px;
  line-height: 1.45;
  color: var(--pin-text-muted);
}

.kbd {
  display: inline-block;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid var(--pin-border);
  font-size: 10.5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: var(--pin-text);
}

.panel-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 10px 8px 12px;
  border-top: 1px solid var(--pin-border);
  font-size: 10.5px;
  color: var(--pin-text-muted);
}

.clear-btn {
  border: none;
  background: transparent;
  color: var(--pin-text-muted);
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 5px;
  transition: background 120ms ease, color 120ms ease;
}

.clear-btn:hover {
  background: rgba(248, 113, 113, 0.14);
  color: var(--pin-danger);
}

.hidden {
  display: none !important;
}

/* Selection floating bar */
.selection-bar {
  position: fixed;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: 999px;
  background: var(--pin-bg);
  border: 1px solid var(--pin-border);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.4), 0 1px 2px rgba(0, 0, 0, 0.25);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  pointer-events: auto;
  z-index: 2147483642;
}

.sel-btn {
  border: none;
  background: transparent;
  color: var(--pin-text);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  padding: 5px 10px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 120ms ease, color 120ms ease;
}

.sel-btn:hover {
  background: rgba(255, 255, 255, 0.1);
}

.sel-btn.primary {
  color: var(--pin-accent);
}

.sel-btn.primary:hover {
  background: var(--pin-accent-soft);
  color: var(--pin-accent-hover);
}

.sel-btn.unpin {
  color: var(--pin-danger);
}

.sel-btn.unpin:hover {
  background: rgba(248, 113, 113, 0.14);
}

.sel-btn.muted {
  color: var(--pin-text-muted);
}

.sel-btn.muted:hover {
  color: var(--pin-danger);
  background: rgba(248, 113, 113, 0.12);
}

.sel-divider {
  width: 1px;
  height: 14px;
  background: var(--pin-border);
}

/* Disable confirmation modal */
.modal-backdrop {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(3px);
  -webkit-backdrop-filter: blur(3px);
  pointer-events: auto;
  z-index: 2147483645;
}

.modal-card {
  width: min(320px, 100%);
  padding: 16px;
  border-radius: 14px;
  background: var(--pin-bg);
  border: 1px solid var(--pin-border);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
  color: var(--pin-text);
}

.modal-title {
  font-size: 14.5px;
  font-weight: 600;
  margin-bottom: 6px;
}

.modal-desc {
  font-size: 12px;
  line-height: 1.45;
  color: var(--pin-text-muted);
  margin-bottom: 14px;
}

.modal-actions {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.modal-btn {
  width: 100%;
  border: 1px solid var(--pin-border);
  border-radius: 8px;
  padding: 8px 10px;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  background: var(--pin-bg-elevated);
  color: var(--pin-text);
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
}

.modal-btn.primary {
  background: var(--pin-accent-soft);
  border-color: rgba(245, 158, 11, 0.45);
  color: var(--pin-accent);
}

.modal-btn.primary:hover {
  background: rgba(245, 158, 11, 0.28);
}

.modal-btn.danger {
  color: var(--pin-danger);
}

.modal-btn.danger:hover {
  background: rgba(248, 113, 113, 0.14);
  border-color: rgba(248, 113, 113, 0.45);
}

.modal-btn.cancel {
  background: transparent;
  color: var(--pin-text-muted);
}

.modal-btn.cancel:hover {
  background: rgba(255, 255, 255, 0.06);
  color: var(--pin-text);
}
`;
